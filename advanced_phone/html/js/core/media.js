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
   GameView – renders the game frame into a canvas (CitizenFX texture hook)
   ========================================================================== */
class GameView {
  constructor(canvas) {
    this.canvas = canvas;
    this.zoom = 1;
    this.running = false;
    this.fallback = !NUI.inGame;
    if (!this.fallback) {
      try { this.setupGL(); } catch (e) { console.warn('[xphone] game view unavailable', e); this.fallback = true; }
    }
  }

  setupGL() {
    // context flags + texture call order follow the CitizenFX game-view sample exactly:
    // the game frame only replaces the texture when the "magic" sequence below is seen in this order
    const gl = this.canvas.getContext('webgl', { antialias: false, depth: false, stencil: false, alpha: false, desynchronized: true, failIfMajorPerformanceCaveat: false });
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
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 255, 255]));
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    // magic hook sequence
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    // reset
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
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

  /** crop rect so the canvas aspect ratio shows the middle of the 16:9 frame */
  crop() {
    const screenAR = window.innerWidth / window.innerHeight;
    const canvasAR = this.canvas.width / this.canvas.height;
    let w = 1, hgt = 1;
    if (canvasAR < screenAR) w = canvasAR / screenAR; else hgt = screenAR / canvasAR;
    w /= this.zoom; hgt /= this.zoom;
    return [(1 - w) / 2, (1 - hgt) / 2, w, hgt];
  }

  draw() {
    if (this.fallback) return this.drawFallback();
    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform4fv(this.cropLoc, this.crop());
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.finish();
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
    const loop = () => {
      if (!this.running) return;
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    loop();
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  /** returns a compressed data url of the current frame. aspect: portrait (3:4) | square | landscape (16:9) */
  capture({ aspect = 'portrait', maxWidth = 1080, quality = 0.82, mirror = false } = {}) {
    const sizes = { portrait: [900, 1200], square: [1080, 1080], landscape: [1600, 900] };
    const [srcW, srcH] = sizes[aspect] || sizes.portrait;
    const out = document.createElement('canvas');
    const prevW = this.canvas.width, prevH = this.canvas.height;
    // render one fresh frame at photo resolution
    this.canvas.width = srcW;
    this.canvas.height = srcH;
    this.draw();
    const scale = Math.min(1, maxWidth / srcW);
    out.width = Math.round(srcW * scale);
    out.height = Math.round(srcH * scale);
    const ctx = out.getContext('2d');
    if (mirror) { ctx.translate(out.width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(this.canvas, 0, 0, out.width, out.height);
    this.canvas.width = prevW;
    this.canvas.height = prevH;
    this.draw();
    let url = out.toDataURL('image/webp', quality);
    if (!url.startsWith('data:image/webp')) url = out.toDataURL('image/jpeg', quality);
    return url;
  }
}
