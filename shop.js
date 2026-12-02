/* Almas — 🕐 وقت العمل. كي يتسكّر المحل (حسب الساعات اللي حدّدها الباترون) المينيو تتبدّل بصفحة
   «الماس مسكرة توا» بشكل garage. يتحمّل بعد friends.js في menu.html.
   ?preview=1 : يتجاوز التسكير (للكاسة) · ?shut=1 : يعرض الصفحة للتجربة. السيرفر يرفض الطلبات كي المحل مسكّر (boutique_fermee). */
(function () {
  const qs = new URLSearchParams(location.search);
  if (qs.get('preview') === '1') return;
  const demo = qs.get('shut') === '1';
  const fr = () => typeof lang !== 'undefined' && lang === 'fr';
  const L2 = (a, f) => (fr() ? f : a);
  let st = demo ? { open: false, mode: 0, on: 1, open_min: 360, close_min: 0, now_min: 1380, msg: '' } : null;
  let got = Date.now(), peek = false;

  const css = document.createElement('style');
  css.textContent = `
html:has(#shut){overflow:hidden!important}
#shut{position:fixed;inset:0;z-index:90;overflow-y:auto;-webkit-overflow-scrolling:touch;color:#fff;font-family:Cairo,system-ui,sans-serif;
  background:radial-gradient(120% 70% at 50% 0,#1f5bb0 0,#12396f 45%,#08193a 100%);display:flex;flex-direction:column;align-items:center;
  padding:calc(60px + env(safe-area-inset-top)) 16px calc(18px + env(safe-area-inset-bottom));animation:shFade .35s ease-out}
#shut *{box-sizing:border-box}
#shut .sh-lang{position:absolute;top:calc(10px + env(safe-area-inset-top));left:12px;z-index:3;min-width:48px;min-height:40px;padding:0 12px;border:2px solid #e7bd62;border-radius:14px;background:#07193acc;color:#ffe6a6;font:800 14px Cairo,sans-serif;cursor:pointer}
#shut .sh-board{position:relative;width:min(100%,380px);margin-top:0;padding:10px;border-radius:26px;background:linear-gradient(#fffaf0,#f1e4c4);border:3px solid #e2b64f;
  box-shadow:0 0 0 4px rgba(233,196,106,.22),0 0 42px rgba(255,214,120,.5);text-align:center}
#shut .sh-board img{display:block;width:100%;max-height:118px;object-fit:contain;border-radius:18px;background:#07193a}
#shut .sh-board::before,#shut .sh-board::after{content:"";position:absolute;top:50%;width:14px;height:14px;margin-top:-7px;border-radius:50%;background:#ffeab0;box-shadow:0 0 16px 9px rgba(255,222,140,.75)}
#shut .sh-board::before{left:-26px}#shut .sh-board::after{right:-26px}
#shut .sh-door{position:relative;width:min(100%,380px);flex:1 0 auto;min-height:440px;margin-top:12px;border-radius:6px;overflow:hidden;display:flex;flex-direction:column;align-items:center;
  padding:42px 14px 20px;box-shadow:inset 0 0 0 4px #0b2a5e,0 22px 44px -16px #000c}
#shut .sh-door::before{content:"";position:absolute;inset:0;z-index:0;transform-origin:top;animation:shRoll 1.25s cubic-bezier(.22,.8,.3,1.06) both;
  background:repeating-linear-gradient(180deg,#2c66bb 0,#2c66bb 14px,#1c4f9b 14px,#1c4f9b 19px,#0d2c61 19px,#0d2c61 21px)}
#shut .sh-door::after{content:"";position:absolute;inset:0;z-index:0;pointer-events:none;background:linear-gradient(180deg,rgba(255,226,150,.30),transparent 38%,rgba(0,0,0,.38))}
#shut .sh-door>*{position:relative;z-index:1}
#shut .sh-sign{position:relative;width:94%;display:flex;align-items:center;gap:12px;padding:14px 14px 16px;border:3px solid #d9a93f;border-radius:18px;
  background:linear-gradient(#fbf6ea,#efe2c4);box-shadow:0 12px 26px rgba(0,0,0,.5),inset 0 0 0 2px #fff9;transform-origin:50% -38px;animation:shIn .7s .85s both,shSwing 5s 1.7s ease-in-out infinite}
#shut .sh-sign::before,#shut .sh-sign::after{content:"";position:absolute;top:-40px;width:4px;height:40px;background:repeating-linear-gradient(#e2b44f 0 6px,#8c6418 6px 8px)}
#shut .sh-sign::before{left:20%;transform:rotate(5deg)}#shut .sh-sign::after{right:20%;transform:rotate(-5deg)}
#shut .sh-lock{flex:0 0 64px;height:64px;border-radius:14px;display:grid;place-items:center;background:linear-gradient(#2a62b8,#173f82);box-shadow:0 5px 10px #0006;transform:rotate(-8deg)}
#shut .sh-tx{flex:1;min-width:0;text-align:center;line-height:1.08}
#shut .t1{display:block;font:900 clamp(34px,10vw,48px) Cairo,sans-serif;color:#17367f}
#shut .t2{display:block;font:900 clamp(38px,11.5vw,56px) Cairo,sans-serif;color:#b3261e}
#shut .sh-after{width:100%;display:flex;flex-direction:column;align-items:center;text-align:center}
#shut .sh-after>*{animation:shUp .6s both}
#shut .sh-when{margin-top:28px;font:700 clamp(22px,6.4vw,30px)/1.45 Cairo,sans-serif;text-shadow:0 2px 8px #0008;animation-delay:1.15s}
#shut .sh-when b{color:#ffd263;font-size:1.25em}
#shut .sh-clock{margin-top:8px;animation-delay:1.3s}
#shut .sh-clock svg{display:block;overflow:visible}
#shut .sh-clock .bl{transform-box:fill-box;transform-origin:50% 100%;animation:shRing 1.4s ease-in-out infinite}
#shut .sh-clock .ry{animation:shPulse 1.4s ease-in-out infinite}
#shut .sh-pill{margin-top:6px;padding:9px 28px;border-radius:999px;background:linear-gradient(#ffd263,#f2b632);color:#17367f;font:900 22px Cairo,sans-serif;box-shadow:0 7px 16px -6px #000b;animation-delay:1.45s}
#shut .sh-left{margin-top:12px;font:700 14.5px Cairo,sans-serif;color:#d3e3ff;animation-delay:1.55s}
#shut .sh-msg{margin-top:12px;max-width:100%;padding:9px 14px;border:1px dashed #ffd26399;border-radius:12px;background:#ffffff1c;font:600 15px/1.5 Cairo,sans-serif;overflow-wrap:anywhere;animation-delay:1.6s}
#shut .sh-ord{margin-top:14px;min-height:44px;padding:0 20px;border:1.5px solid #ffd263;border-radius:999px;background:transparent;color:#ffd263;font:800 15px Cairo,sans-serif;cursor:pointer;animation-delay:1.65s}
#shut .sh-thx{margin-top:auto;padding:24px 0 26px;text-align:center;animation:shUp .6s 1.7s both}
#shut .sh-thx strong{display:block;font:800 clamp(20px,5.6vw,26px) Cairo,sans-serif}
#shut .sh-thx i{display:block;width:160px;height:4px;margin:6px auto 8px;border-radius:4px;background:linear-gradient(90deg,transparent,#f2b632,transparent)}
#shut .sh-thx small{font:600 15px Cairo,sans-serif;color:#e3ecff}
#shut .sh-handle{position:absolute;left:50%;bottom:8px;z-index:1;width:84px;height:12px;margin-left:-42px;border-radius:8px;background:linear-gradient(#e9eef8,#8c9bb5);box-shadow:0 2px 4px #0008,inset 0 -2px 0 #0004;animation:shUp .6s 1.8s both}
@keyframes shFade{from{opacity:0}to{opacity:1}}
@keyframes shRoll{0%{transform:scaleY(0)}68%{transform:scaleY(1.035)}84%{transform:scaleY(.995)}100%{transform:scaleY(1)}}
@keyframes shIn{from{opacity:0;transform:translateY(-16px)}to{opacity:1;transform:none}}
@keyframes shUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes shSwing{0%,100%{transform:rotate(-1.3deg)}50%{transform:rotate(1.3deg)}}
@keyframes shRing{0%,60%,100%{transform:rotate(0)}70%{transform:rotate(-9deg)}80%{transform:rotate(8deg)}90%{transform:rotate(-5deg)}}
@keyframes shPulse{0%,100%{opacity:.35}50%{opacity:1}}
@media (prefers-reduced-motion:reduce){#shut,#shut *,#shut *::before{animation:none!important}}
`;
  document.head.appendChild(css);

  const vis = id => { const e = document.getElementById(id); return !!e && !e.classList.contains('hide'); };
  const nowMin = () => (st ? (st.now_min + Math.floor((Date.now() - got) / 60000)) % 1440 : 0);
  const hh = m => { const h = Math.floor(m / 60), mm = m % 60; return mm ? h + ':' + String(mm).padStart(2, '0') : String(h); };
  const hasActive = () => typeof orders !== 'undefined' && Array.isArray(orders) && orders.some(o => o && ['nouvelle', 'acceptee', 'servie'].includes(o.status));

  function whenHtml() {
    if (!st || !st.on || st.mode === 2) return L2('نرجعولكم قريب إن شاء الله', 'Nous revenons très bientôt');
    const o = st.open_min, tomorrow = nowMin() >= o, h = Math.floor(o / 60);
    if (fr()) {
      const p = h < 12 ? 'matin' : h < 18 ? 'après-midi' : 'soir';
      return 'Ouverture ' + (tomorrow ? 'demain ' + p : h < 12 ? 'ce matin' : h < 18 ? 'cet après-midi' : 'ce soir') + ' à <b>' + hh(o) + 'h</b>';
    }
    return 'تحل ' + (tomorrow ? 'غدوة ' : '') + (h < 12 ? 'الصباح' : h < 18 ? 'العشية' : 'الليلة') + ' مع <b>' + hh(o) + '</b>';
  }
  function leftTxt() {
    if (!st || !st.on || st.mode === 2) return '';
    const d = (st.open_min - nowMin() + 1440) % 1440, h = Math.floor(d / 60), m = d % 60;
    return fr() ? '⏳ dans ' + (h ? h + ' h' : '') + (h && m ? ' ' : '') + (m || !h ? m + ' min' : '') : '⏳ بعد ' + (h ? h + ' س' : '') + (h && m ? ' ' : '') + (m || !h ? m + ' د' : '');
  }

  const LOCK = '<svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true"><path d="M15 21v-5a9 9 0 0 1 18 0v5" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><rect x="9" y="21" width="30" height="21" rx="5" fill="#fff"/><circle cx="24" cy="30" r="3.4" fill="#173f82"/><path d="M24 32v5" stroke="#173f82" stroke-width="3.4" stroke-linecap="round"/></svg>';
  const CLOCK = '<svg viewBox="0 0 100 100" width="92" height="92" aria-hidden="true"><g class="ry" stroke="#f2b632" stroke-width="4" stroke-linecap="round"><path d="M10 34l-8-5M90 34l8-5M50 8V-2"/></g><g class="bl"><circle cx="27" cy="22" r="11" fill="#f2b632"/></g><g class="bl"><circle cx="73" cy="22" r="11" fill="#f2b632"/></g><circle cx="50" cy="57" r="34" fill="#f2b632"/><circle cx="50" cy="57" r="27" fill="#fff6dc"/><g stroke="#17367f" stroke-width="4.5" stroke-linecap="round"><path d="M50 57V39"/><path d="M50 57l12 8"/></g><circle cx="50" cy="57" r="3.8" fill="#17367f"/><path d="M38 92l-7 7M62 92l7 7" stroke="#f2b632" stroke-width="5" stroke-linecap="round"/></svg>';

  function build() {
    const w = document.createElement('div');
    w.id = 'shut'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true');
    w.setAttribute('aria-label', L2('الماس مسكرة توا', 'Almas est fermé'));
    w.innerHTML = '<button type="button" class="sh-lang">' + (fr() ? 'AR' : 'FR') + '</button>'
      + '<div class="sh-board"><img src="logo.jpg" alt="Almas Salon de Thé"></div>'
      + '<div class="sh-door"><div class="sh-sign"><div class="sh-lock">' + LOCK + '</div><div class="sh-tx"><span class="t1">' + L2('الماس', 'Almas') + '</span><span class="t2">' + L2('مسكرة توا', 'fermé') + '</span></div></div>'
      + '<div class="sh-after"><div class="sh-when" id="shWhen">' + whenHtml() + '</div><div class="sh-clock">' + CLOCK + '</div><div class="sh-pill">' + L2('إن شاء الله', 'Inchallah') + '</div>'
      + '<div class="sh-left" id="shLeft">' + leftTxt() + '</div>'
      + (st && st.msg ? '<div class="sh-msg" id="shMsg"></div>' : '')
      + '<button type="button" class="sh-ord" id="shOrd" style="display:none">🧾 ' + L2('تبّع كوموندي', 'Suivre ma commande') + '</button></div>'
      + '<div class="sh-handle"></div><div class="sh-thx"><strong>' + L2('شكراً لتفهمكم', 'Merci de votre compréhension') + '</strong><i></i><small>' + L2('إدارة الماس', 'La direction Almas') + '</small></div></div>';
    document.body.appendChild(w);
    const m = w.querySelector('#shMsg'); if (m) m.textContent = st.msg;   // نصّ الباترون: textContent (بلا HTML)
    w.querySelector('.sh-lang').onclick = () => { const b = document.getElementById('lang'); if (b) b.click(); w.remove(); setTimeout(apply, 30); };
    w.querySelector('#shOrd').onclick = () => { peek = true; w.remove(); if (typeof showOrder === 'function') showOrder(); };
  }
  function tick() {
    const w = document.getElementById('shut'); if (!w) return;
    const a = w.querySelector('#shWhen'), b = w.querySelector('#shLeft'), o = w.querySelector('#shOrd'), msg = w.querySelector('#shMsg');
    const wh = whenHtml(), lf = leftTxt();
    if (a && a.innerHTML !== wh) a.innerHTML = wh;
    if (b && b.textContent !== lf) b.textContent = lf;
    if (o) o.style.display = hasActive() ? '' : 'none';
    if (msg && st && msg.textContent !== st.msg) { if (st.msg) msg.textContent = st.msg; else msg.remove(); }
  }
  function apply() {
    const w = document.getElementById('shut');
    const closed = !!st && st.open === false;
    if (closed && !peek && !vis('vOrder')) { if (w) tick(); else build(); tick(); }
    else if (w) w.remove();
  }
  async function refresh() {
    if (demo) return apply();
    try {
      const r = await rpc('shop_status', {});
      if (r && typeof r.open === 'boolean') { st = r; got = Date.now(); if (st.open) peek = false; }
    } catch (_) {}
    apply();
  }
  window.almasShopCheck = refresh;

  // كل مرة يدخل الحريف للمينيو: نرجّعو الصفحة (كان المحل مسكّر)
  if (typeof showMenuView === 'function') {
    const smv = showMenuView;
    showMenuView = function () { peek = false; const r = smv.apply(this, arguments); apply(); return r; };
  }
  refresh();
  setInterval(refresh, 45000);
  setInterval(tick, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
})();
