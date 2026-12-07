/* Bouton « الرئيسية » : ramène au lanceur (home.html) depuis la caisse, le serveur ou le livreur.
   Visible seulement si l'app a été ouverte depuis le lanceur ou installée (mode standalone). */
(function () {
  var fromHome = false;
  try { fromHome = sessionStorage.getItem('almas_from_home') === '1'; } catch (e) {}
  var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
  if (!fromHome && !standalone) return;

  var inLivreur = /\/Livreur(\/|$)/i.test(location.pathname);
  var HOME = (inLivreur ? '../' : './') + 'home.html';

  var css = document.createElement('style');
  css.textContent =
    '.almas-home-btn{flex:0 0 auto;width:38px;height:38px;border-radius:12px;border:1px solid rgba(255,255,255,.22);' +
    'background:rgba(255,255,255,.12);color:#ffe5b7;display:grid;place-items:center;text-decoration:none;margin-inline-end:10px;-webkit-tap-highlight-color:transparent}' +
    '.almas-home-btn svg{width:20px;height:20px}' +
    '.almas-home-link{position:fixed;z-index:99999;top:calc(10px + env(safe-area-inset-top));right:12px;display:flex;align-items:center;gap:6px;' +
    'padding:8px 12px;border-radius:999px;background:rgba(0,0,0,.28);color:#fff;font:700 12px system-ui,Tahoma,sans-serif;text-decoration:none;backdrop-filter:blur(6px)}' +
    '.almas-home-link svg{width:16px;height:16px}';
  document.head.appendChild(css);

  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/><path d="M10 19.5v-5h4v5"/></svg>';

  function mk(cls, label) {
    var a = document.createElement('a');
    a.href = HOME; a.className = cls; a.setAttribute('aria-label', 'الرئيسية');
    a.innerHTML = ICON + (label ? '<span>' + label + '</span>' : '');
    return a;
  }

  function init() {
    // 1) dans l'en-tête de l'app
    var h = document.querySelector('header');
    if (h) {
      var row = h.querySelector('.wrap, .hd, .top') || h;
      row.insertBefore(mk('almas-home-btn'), row.firstChild);
    }
    // 2) sur l'écran de connexion (avant que l'en-tête n'apparaisse)
    var login = document.getElementById('splash') || document.getElementById('login');
    if (login) login.insertBefore(mk('almas-home-link', 'الرئيسية'), login.firstChild);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
