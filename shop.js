/* Almas — 🕐 وقت العمل. كي يتسكّر المحل (حسب الساعات اللي حدّدها الباترون) تتسكّر المنيو برك:
   بانر صغير «الماس مسكرة توا» في أعلى الصفحة، والحساب + الأصحاب + بطاقة الوفاء يبقاو خدّامين.
   يتحمّل بعد friends.js في menu.html.
   ?preview=1 : يتجاوز التسكير (للكاسة) · ?shut=1 : يعرض البانر للتجربة. السيرفر يرفض الطلبات كي المحل مسكّر (boutique_fermee). */
(function () {
  const qs = new URLSearchParams(location.search);
  if (qs.get('preview') === '1') return;
  const demo = qs.get('shut') === '1';
  const fr = () => typeof lang !== 'undefined' && lang === 'fr';
  const L2 = (a, f) => (fr() ? f : a);
  let st = demo ? { open: false, mode: 0, on: 1, open_min: 360, close_min: 0, now_min: 1380, msg: '' } : null;
  let got = Date.now(), builtLang = null;

  const css = document.createElement('style');
  css.textContent = `
#shutb{margin:0 0 10px;color:#fff;font-family:Cairo,system-ui,sans-serif}
#shutb *{box-sizing:border-box}
#shutb .sb-door{position:relative;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;align-items:center;padding:22px 12px 18px;box-shadow:inset 0 0 0 3px #0b2a5e,0 10px 22px -12px #000a}
#shutb .sb-door::before{content:"";position:absolute;inset:0;z-index:0;transform-origin:top;background:repeating-linear-gradient(180deg,#2c66bb 0,#2c66bb 12px,#1c4f9b 12px,#1c4f9b 16px,#0d2c61 16px,#0d2c61 18px)}
#shutb.anim .sb-door::before{animation:sbRoll 1s cubic-bezier(.22,.8,.3,1.06) both}
#shutb .sb-door::after{content:"";position:absolute;inset:0;z-index:0;pointer-events:none;background:linear-gradient(180deg,rgba(255,226,150,.26),transparent 40%,rgba(0,0,0,.3))}
#shutb .sb-door>*{position:relative;z-index:1}
#shutb .sb-sign{width:92%;display:flex;align-items:center;gap:12px;padding:10px 12px 12px;border:3px solid #d9a93f;border-radius:16px;background:linear-gradient(#fbf6ea,#efe2c4);box-shadow:0 8px 18px rgba(0,0,0,.45),inset 0 0 0 2px #fff9}
#shutb.anim .sb-sign{animation:sbIn .6s .6s both}
#shutb .sb-lock{flex:0 0 54px;height:54px;border-radius:13px;display:grid;place-items:center;background:linear-gradient(#2a62b8,#173f82);box-shadow:0 4px 8px #0006}
#shutb .sb-tx{flex:1;min-width:0;text-align:center;line-height:1.1}
#shutb .t1{display:block;font:900 clamp(26px,8vw,34px) Cairo,sans-serif;color:#17367f}
#shutb .t2{display:block;font:900 clamp(30px,9.5vw,40px) Cairo,sans-serif;color:#b3261e}
#shutb .sb-when{margin-top:16px;font:700 clamp(18px,5.4vw,22px)/1.45 Cairo,sans-serif;text-align:center;text-shadow:0 2px 8px #0008}
#shutb .sb-when b{color:#ffd263;font-size:1.25em}
#shutb .sb-pill{margin-top:8px;padding:7px 24px;border-radius:999px;background:linear-gradient(#ffd263,#f2b632);color:#17367f;font:900 17px Cairo,sans-serif;box-shadow:0 6px 14px -6px #000b}
#shutb .sb-left{margin-top:8px;font:700 13.5px Cairo,sans-serif;color:#d3e3ff;text-align:center}
#shutb .sb-left:empty{display:none}
#shutb .sb-msg{margin-top:10px;max-width:100%;padding:8px 12px;border:1px dashed #ffd26399;border-radius:12px;background:#ffffff1c;font:600 14px/1.5 Cairo,sans-serif;text-align:center;overflow-wrap:anywhere}
#shutb .sb-ord{margin-top:10px;min-height:42px;padding:0 18px;border:1.5px solid #ffd263;border-radius:999px;background:#07193a99;color:#ffd263;font:800 14.5px Cairo,sans-serif;cursor:pointer}
#shutb .sb-note,#shutf{margin:10px 4px 0;text-align:center;font:600 13px/1.5 Cairo,sans-serif;color:var(--muted,#8a7a66)}
#shutf{margin:14px 4px 6px}
@keyframes sbRoll{0%{transform:scaleY(0)}68%{transform:scaleY(1.035)}84%{transform:scaleY(.995)}100%{transform:scaleY(1)}}
@keyframes sbIn{from{opacity:0;transform:translateY(-12px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){#shutb,#shutb *,#shutb *::before{animation:none!important}}

/* ===== المحل مسكّر: المنيو برك تتخبّى ===== */
body.shopclosed #vMenu #svRow,
body.shopclosed #vMenu #svInfo,
body.shopclosed #vMenu #bInstall,
body.shopclosed #vMenu #cartBox,
body.shopclosed #vMenu #dvEditLn,
body.shopclosed #vMenu #cats,
body.shopclosed #vMenu #subs,
body.shopclosed #vMenu #hint,
body.shopclosed #vMenu #catTitle,
body.shopclosed #vMenu #list,
body.shopclosed #vMenu #note,
body.shopclosed #vMenu #err,
body.shopclosed #vMenu #sign,
body.shopclosed #cbBk,
body.shopclosed #fabCart,
body.shopclosed #fabWaiter,
body.shopclosed #fabPack,
body.shopclosed #bar .in{display:none!important}
/* الشريط السفلي يولّي شفّاف (يبقى برك زر هدية عيد الميلاد كان موجود) */
body.shopclosed #bar{background:transparent!important;border:0!important;padding:0!important;pointer-events:none}
body.shopclosed #bar #fabGift{pointer-events:auto}
body.shopclosed{padding-bottom:calc(24px + env(safe-area-inset-bottom))!important}
/* أزرار الهدية (دفع/بطاقة) تتخبّى كي المحل مسكّر */
body.shopclosed .frc [data-fr="cups"],
body.shopclosed .frc [data-fr="money"],
body.shopclosed .frc [data-fr="pack"]{display:none!important}
/* بوتون اللغة يبقى ديما ظاهر */
body.shopclosed #lang{display:block!important;visibility:visible!important;opacity:1!important}
/* شبكة الحساب: بطاقة الوفاء كاملة + 4 أزرار (2×2) */
body.shopclosed #lcM{display:grid;grid-template-columns:1fr 1fr;gap:10px}
body.shopclosed #lcM>*{margin:0}
body.shopclosed #lcM>.lcard{grid-column:1/-1}
body.shopclosed #lcM .frc,body.shopclosed #lcM .frg{display:contents}
body.shopclosed #lcM .frg button,body.shopclosed #lcM .ptsbtn{min-height:62px;margin:0;padding:8px 12px;border:2px solid #d9b26a;border-radius:16px;background:#fffdf8;color:#0b1a36;font:700 15px/1.3 Cairo,sans-serif;display:flex;align-items:center;justify-content:flex-start;gap:10px;text-align:start;box-shadow:none}
body.shopclosed #lcM .frg button span{display:inline;font-size:22px}
body.shopclosed #lcM .ptsbtn{justify-content:space-between}
body.shopclosed #lcM .ptsbtn b{font-size:12px;color:#8a5a12}
body.shopclosed #lcM [data-fr="list"]{order:1}
body.shopclosed #lcM [data-fr="chat"]{order:2}
body.shopclosed #lcM [data-fr="search"]{order:3}
body.shopclosed #lcM .ptsbtn{order:4}
`;
  document.head.appendChild(css);

  const $$ = id => document.getElementById(id);
  const vis = id => { const e = $$(id); return !!e && !e.classList.contains('hide'); };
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

  const LOCK = '<svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true"><path d="M15 21v-5a9 9 0 0 1 18 0v5" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><rect x="9" y="21" width="30" height="21" rx="5" fill="#fff"/><circle cx="24" cy="30" r="3.4" fill="#173f82"/><path d="M24 32v5" stroke="#173f82" stroke-width="3.4" stroke-linecap="round"/></svg>';

  function build(animate) {
    remove();
    const host = $$('vMenu'); if (!host) return;
    const w = document.createElement('div');
    w.id = 'shutb'; w.setAttribute('role', 'status');
    if (animate) w.className = 'anim';
    w.innerHTML = '<div class="sb-door"><div class="sb-sign"><div class="sb-lock">' + LOCK + '</div><div class="sb-tx"><span class="t1">' + L2('الماس', 'Almas') + '</span><span class="t2">' + L2('مسكرة توا', 'fermé') + '</span></div></div>'
      + '<div class="sb-when" id="shWhen">' + whenHtml() + '</div><div class="sb-pill">' + L2('إن شاء الله', 'Inchallah') + '</div>'
      + '<div class="sb-left" id="shLeft">' + leftTxt() + '</div>'
      + (st && st.msg ? '<div class="sb-msg" id="shMsg"></div>' : '')
      + '<button type="button" class="sb-ord" id="shOrd" style="display:none">🧾 ' + L2('تبّع كوموندي', 'Suivre ma commande') + '</button></div>'
      + '<div class="sb-note">' + L2('الحساب والأصحاب يبقاو خدّامين', 'Votre compte et vos amis restent disponibles') + '</div>';
    host.prepend(w);
    const m = w.querySelector('#shMsg'); if (m) m.textContent = st.msg;   // نصّ الباترون: textContent (بلا HTML)
    w.querySelector('#shOrd').onclick = () => { if (typeof showOrder === 'function') showOrder(); };
    const f = document.createElement('div');
    f.id = 'shutf';
    f.textContent = L2('ما فما أقسام ولا سلة ولا «ابعث الكوموند»', 'Pas de catégories, de panier ni d’envoi de commande pour le moment');
    host.appendChild(f);
    builtLang = fr();
    tick();
  }
  function remove() {
    const a = $$('shutb'), b = $$('shutf');
    if (a) a.remove(); if (b) b.remove();
    builtLang = null;
  }
  function tick() {
    const w = $$('shutb'); if (!w) return;
    const a = w.querySelector('#shWhen'), b = w.querySelector('#shLeft'), o = w.querySelector('#shOrd'), msg = w.querySelector('#shMsg');
    const wh = whenHtml(), lf = leftTxt();
    if (a && a.innerHTML !== wh) a.innerHTML = wh;
    if (b && b.textContent !== lf) b.textContent = lf;
    if (o) o.style.display = hasActive() ? '' : 'none';
    if (msg && st && msg.textContent !== st.msg) { if (st.msg) msg.textContent = st.msg; else msg.remove(); }
  }
  function apply() {
    const closed = !!st && st.open === false;
    if (closed && vis('vMenu')) {
      document.body.classList.add('shopclosed');
      const w = $$('shutb');
      if (!w) build(true);
      else if (builtLang !== fr()) build(false);   // تبدّلت اللغة: نعاودو نبنيو البانر بلا حركة
      else tick();
    } else {
      document.body.classList.remove('shopclosed');
      remove();
    }
  }
  async function refresh() {
    if (demo) return apply();
    try {
      const r = await rpc('shop_status', {});
      if (r && typeof r.open === 'boolean') { st = r; got = Date.now(); }
    } catch (_) {}
    apply();
  }
  window.almasShopCheck = refresh;

  // كل مرة يدخل الحريف للمينيو ولا يبدّل اللغة ولا يمشي لتتبّع الكوموند: نعاودو نحسبو
  if (typeof showMenuView === 'function') {
    const smv = showMenuView;
    showMenuView = function () { const r = smv.apply(this, arguments); apply(); return r; };
  }
  if (typeof showOrder === 'function') {
    const so = showOrder;
    showOrder = function () { const r = so.apply(this, arguments); apply(); return r; };
  }
  if (typeof applyLang === 'function') {
    const al = applyLang;
    applyLang = function () { const r = al.apply(this, arguments); apply(); return r; };
  }
  refresh();
  setInterval(refresh, 45000);
  setInterval(tick, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
})();
