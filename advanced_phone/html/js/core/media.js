'use strict';
/* ==========================================================================
   Media – resolving xmedia:// images, uploading photos, game view capture
   ========================================================================== */

const Media = {
  cache: {},
  pending: {},
  uploadCfg: null,
  PIXEL: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=',

  isLocal(url) { return typeof url === 'string' && url.startsWith('xmedia://'); },

  /** creates an <img> that resolves local media lazily */
  img(url, cls = '', attrs = {}) {
    const el = h('img.media-img' + (cls ? '.' + cls.split(' ').join('.') : ''), attrs);
    this.set(el, url);
    return el;
  },

  set(el, url) {
    if (!url) { el.src = this.PIXEL; return el; }
    if (!this.isLocal(url)) { el.src = url; return el; }
    const id = url.slice(9);
    if (this.cache[id]) { el.src = this.cache[id]; return el; }
    el.src = this.PIXEL;
    el.classList.add('loading');
    el.dataset.xm = id;
    this.fetch(id);
    return el;
  },

  /** for background-image usage (wallpapers, banners) */
  async resolve(url) {
    if (!this.isLocal(url)) return url;
    const id = url.slice(9);
    if (this.cache[id]) return this.cache[id];
    await this.fetch(id);
    return this.cache[id] || this.PIXEL;
  },

  fetch(id) {
    if (this.pending[id]) return this.pending[id];
    this.pending[id] = NUI.server('media:get', { id: +id }).then(data => {
      if (typeof data === 'string') {
        this.cache[id] = data;
        $$(`img[data-xm="${id}"]`).forEach(i => { i.src = data; i.classList.remove('loading'); });
      }
      delete this.pending[id];
    });
    return this.pending[id];
  },

  async config() {
    if (!this.uploadCfg) this.uploadCfg = await NUI.server('upload:config') || { method: 'local', quality: 0.82, maxWidth: 1080 };
    return this.uploadCfg;
  },

  /** uploads a data url through the server, returns the final url (http or xmedia://) */
  async upload(dataUrl) {
    // API keys never reach the client: the server stores the photo or forwards it to the upload service
    const res = await NUI.server('media:upload', { data: dataUrl });
    if (!res || res.error || !res.url) throw new Error(res && res.error ? res.error : 'server_error');
    if (res.url.startsWith('xmedia://')) this.cache[res.url.slice(9)] = dataUrl;
    return res.url;
  },
};

/* ==========================================================================
   GameView – shows what the phone camera sees
     gl    CitizenFX texture hook: the game frame is drawn straight into a canvas (smooth)
     shot  frames from screenshot-basic (works on every client, fewer frames per second)
     demo  browser preview with an animated fake scene
     none  nothing can capture the game (no hook and no screenshot-basic)
   Config.Camera.Preview = 'auto' tries the hook first and falls back to screenshot-basic
   when the canvas keeps showing its magenta placeholder (the game frame never arrived).
   ========================================================================== */
const loadImage = src => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = reject;
  img.src = src;
});

class GameView {
  constructor(canvas) {
    this.canvas = canvas;
    this.zoom = 1;
    this.running = false;
    this.frame = null;
    this.onMode = null;
    const cfg = (OS.config && OS.config.camera) || {};
    this.pref = cfg.preview || 'auto';
    this.fps = clamp(Number(cfg.fps) || 10, 2, 30);
    // screenshot-basic may start after the phone loaded: the first request tells for sure (error no_screenshot)
    this.canShot = true;
    if (!NUI.inGame) this.mode = this.pref === 'screenshot' ? 'shot' : 'demo';
    else if (this.pref === 'screenshot' || (this.pref === 'auto' && GameView.hookFailed)) this.mode = this.canShot ? 'shot' : 'none';
    else {
      try { this.setupGL(); this.mode = 'gl'; } catch (e) {
        console.warn('[xphone] camera: game view unavailable', e);
        this.mode = this.pref === 'auto' && this.canShot ? 'shot' : 'none';
      }
    }
    // until the hook is confirmed the canvas would only show its placeholder colour
    if (this.mode === 'gl' && this.pref === 'auto') this.canvas.style.visibility = 'hidden';
  }

  setSize(w, hgt) {
    this.canvas.width = w;
    this.canvas.height = hgt;
    if (this.running) this.draw();
  }

  /** a canvas keeps its first context type: going from WebGL to 2D needs a fresh canvas */
  swapCanvas() {
    const c = document.createElement('canvas');
    c.className = this.canvas.className;
    c.width = this.canvas.width;
    c.height = this.canvas.height;
    this.canvas.replaceWith(c);
    this.canvas = c;
    this.gl = null;
    this.ctx2d = null;
  }

  setMode(mode) {
    if (this.mode === mode) return;
    if (this.mode === 'gl') this.swapCanvas();
    this.mode = mode;
    this.canvas.style.visibility = '';
    if (this.onMode) this.onMode(mode);
    if (this.running && mode === 'shot') this.shotLoop();
    else if (this.running) this.draw();
  }

  setupGL() {
    // Same context flags and texture calls as @citizenfx/three's CfxTexture, which screenshot-basic
    // uses: FiveM only swaps in the game frame when it sees exactly this call sequence
    const attrs = { alpha: false, depth: true, stencil: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'default' };
    const gl = this.canvas.getContext('webgl', attrs) || this.canvas.getContext('experimental-webgl', attrs);
    if (!gl) throw new Error('no webgl');
    this.gl = gl;
    const vs = `attribute vec2 a_position; attribute vec2 a_texcoord; uniform mat3 u_matrix; varying vec2 textureCoordinate;
      void main(){ gl_Position = vec4(a_position, 0.0, 1.0); textureCoordinate = a_texcoord; }`;
    const fs = `varying highp vec2 textureCoordinate; uniform sampler2D external_texture; uniform highp vec4 u_crop;
      void main(){ highp vec2 uv = u_crop.xy + textureCoordinate * u_crop.zw; gl_FragColor = texture2D(external_texture, uv); }`;
    const compile = (type, src) => {
      const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || 'shader');
      return sh;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
    gl.useProgram(prog);
    this.prog = prog;

    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    // 1×1 RGB placeholder; magenta so a texture the hook never replaced can be recognised
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([255, 0, 255]));
    // CitizenFX hook: WRAP_T clamp → mirrored → repeat
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    this.tex = tex;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(prog, 'a_position');
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);

    const tbuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, tbuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const tc = gl.getAttribLocation(prog, 'a_texcoord');
    gl.enableVertexAttribArray(tc);
    gl.vertexAttribPointer(tc, 2, gl.FLOAT, false, 0, 0);

    this.cropLoc = gl.getUniformLocation(prog, 'u_crop');
    gl.uniform1i(gl.getUniformLocation(prog, 'external_texture'), 0);
  }

  /** crop rect (0..1) so the canvas aspect ratio shows the middle of the 16:9 frame */
  crop() {
    const screenAR = window.innerWidth / window.innerHeight;
    const canvasAR = this.canvas.width / this.canvas.height;
    let w = 1, hgt = 1;
    if (canvasAR < screenAR) w = canvasAR / screenAR; else hgt = screenAR / canvasAR;
    w /= this.zoom; hgt /= this.zoom;
    return [(1 - w) / 2, (1 - hgt) / 2, w, hgt];
  }

  /** source rect in pixels: the middle of a srcW×srcH frame with the dstW:dstH aspect ratio */
  cropRect(srcW, srcH, dstW, dstH) {
    const srcAR = srcW / srcH, dstAR = dstW / dstH;
    let w = srcW, hgt = srcH;
    if (dstAR < srcAR) w = srcH * dstAR; else hgt = srcW / dstAR;
    w /= this.zoom; hgt /= this.zoom;
    return [(srcW - w) / 2, (srcH - hgt) / 2, w, hgt];
  }

  draw() {
    if (this.mode === 'gl') return this.drawGL();
    if (this.mode === 'shot') return this.drawShot();
    if (this.mode === 'demo') return this.drawFallback();
    const ctx = this.ctx2d || (this.ctx2d = this.canvas.getContext('2d'));
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  drawGL() {
    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform4fv(this.cropLoc, this.crop());
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  drawShot() {
    const ctx = this.ctx2d || (this.ctx2d = this.canvas.getContext('2d'));
    const { width: w, height: hgt } = this.canvas;
    if (!this.frame) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, hgt); return; }
    const [sx, sy, sw, sh] = this.cropRect(this.frame.naturalWidth, this.frame.naturalHeight, w, hgt);
    ctx.drawImage(this.frame, sx, sy, sw, sh, 0, 0, w, hgt);
  }

  /** right after a draw: is the canvas still the magenta 1×1 placeholder (no game frame)? */
  checkHook() {
    if (this.hookOk) return;
    const t = performance.now() - this.startedAt;
    if (t < 600 || t - (this.lastCheck || 0) < 200) return;
    this.lastCheck = t;
    const gl = this.gl;
    const px = new Uint8Array(4);
    const { width: w, height: hgt } = this.canvas;
    let placeholder = 0;
    for (const [fx, fy] of [[0.5, 0.5], [0.2, 0.25], [0.8, 0.3], [0.3, 0.75], [0.75, 0.8]]) {
      gl.readPixels(Math.floor(w * fx), Math.floor(hgt * fy), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      if (px[0] > 243 && px[1] < 12 && px[2] > 243) placeholder++;
    }
    if (placeholder < 5) {
      this.hookOk = true;
      this.canvas.style.visibility = '';
      return;
    }
    if (t > 1400) {
      GameView.hookFailed = true;
      console.warn('[xphone] camera: this client cannot show the game view, ' + (this.canShot ? 'using screenshot-basic' : 'and screenshot-basic is not running'));
      this.setMode(this.canShot ? 'shot' : 'none');
    }
  }

  /** browser preview: animated fake scene */
  drawFallback() {
    const ctx = this.ctx2d || (this.ctx2d = this.canvas.getContext('2d'));
    const { width: w, height: hh } = this.canvas;
    const tm = performance.now() / 4000;
    const g = ctx.createLinearGradient(0, 0, 0, hh);
    g.addColorStop(0, '#5b9bd8'); g.addColorStop(0.55, '#f2c38b'); g.addColorStop(0.56, '#40463f'); g.addColorStop(1, '#22261f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, hh);
    ctx.fillStyle = 'rgba(255,240,200,.9)';
    ctx.beginPath(); ctx.arc(w * (0.3 + Math.sin(tm) * 0.05), hh * 0.42, w * 0.08 * this.zoom, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1d211b';
    for (let i = 0; i < 9; i++) {
      const bw = w * 0.11, bh = hh * (0.12 + ((i * 37) % 23) / 100) * this.zoom;
      ctx.fillRect(i * bw * 1.15 - 10, hh * 0.56 - bh, bw, bh);
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.startedAt = performance.now();
    if (this.mode === 'shot') this.shotLoop();
    const loop = () => {
      if (!this.running) return;
      if (this.mode === 'gl' || this.mode === 'demo') {
        this.draw();
        if (this.mode === 'gl' && this.pref === 'auto') this.checkHook();
      }
      this.raf = requestAnimationFrame(loop);
    };
    loop();
  }

  stop() {
    this.running = false;
    this.loopToken = (this.loopToken || 0) + 1;
    cancelAnimationFrame(this.raf);
  }

  /** live preview from screenshot-basic: one frame at a time, at most `fps` per second */
  async shotLoop() {
    const token = this.loopToken = (this.loopToken || 0) + 1;
    while (this.running && this.mode === 'shot' && token === this.loopToken) {
      const t0 = performance.now();
      if (!this.capturing) {
        const res = await NUI.post('cameraShot', { preview: true });
        if (!this.running || this.mode !== 'shot' || token !== this.loopToken) return;
        if (res && res.image) {
          try { this.frame = await loadImage(res.image); this.draw(); } catch (e) { /* broken frame: skip */ }
        } else if (res && res.error === 'no_screenshot') {
          this.canShot = false;
          this.setMode('none');
          return;
        }
      }
      await sleep(Math.max(16, 1000 / this.fps - (performance.now() - t0)));
    }
  }

  /** compressed data url of the current picture. aspect: portrait (3:4) | square | landscape (16:9) */
  async capture({ aspect = 'portrait', maxWidth = 1080, quality = 0.82, mirror = false } = {}) {
    const sizes = { portrait: [900, 1200], square: [1080, 1080], landscape: [1600, 900] };
    const [srcW, srcH] = sizes[aspect] || sizes.portrait;
    const scale = Math.min(1, maxWidth / srcW);
    const out = document.createElement('canvas');
    out.width = Math.round(srcW * scale);
    out.height = Math.round(srcH * scale);
    const ctx = out.getContext('2d');
    if (mirror) { ctx.translate(out.width, 0); ctx.scale(-1, 1); }

    if (this.mode === 'shot') {
      // a full quality screenshot of the game, cut to the photo format
      this.capturing = true;
      try {
        const res = await NUI.post('cameraShot', { preview: false });
        if (!res || !res.image) throw new Error(res && res.error === 'no_screenshot' ? 'camera_unavailable' : 'server_error');
        const img = await loadImage(res.image);
        const [sx, sy, sw, sh] = this.cropRect(img.naturalWidth, img.naturalHeight, out.width, out.height);
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, out.width, out.height);
        this.frame = img;
        this.draw();
      } finally {
        this.capturing = false;
      }
    } else if (this.mode === 'gl' || this.mode === 'demo') {
      // render one fresh frame at photo resolution
      const prevW = this.canvas.width, prevH = this.canvas.height;
      this.canvas.width = srcW;
      this.canvas.height = srcH;
      this.draw();
      ctx.drawImage(this.canvas, 0, 0, out.width, out.height);
      this.canvas.width = prevW;
      this.canvas.height = prevH;
      this.draw();
    } else {
      throw new Error('camera_unavailable');
    }
    let url = out.toDataURL('image/webp', quality);
    if (!url.startsWith('data:image/webp')) url = out.toDataURL('image/jpeg', quality);
    return url;
  }
}
GameView.hookFailed = false;
