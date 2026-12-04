'use strict';
/* ==========================================================================
   Entry point – sizing, ready signal, browser preview
   ========================================================================== */

(function start() {
  resize();
  // prevent the browser from dragging images / selecting UI text
  document.addEventListener('dragstart', e => { if (e.target.tagName === 'IMG') e.preventDefault(); });
  document.addEventListener('contextmenu', e => e.preventDefault());

  if (NUI.inGame) {
    NUI.post('ready');
    return;
  }
  // outside of the game: load the mock backend so the UI can be previewed in a browser
  const s = document.createElement('script');
  s.src = 'js/dev.js';
  s.onload = () => window.Dev && Dev.start();
  document.body.appendChild(s);
})();
