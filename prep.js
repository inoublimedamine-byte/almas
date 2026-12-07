/* Almas — 🍳 شاشة التحضير (بار / كوجينة)
   • كل أرتيكل يمشي لـ «🍹 البار» ولا «🍳 الكوجينة» (حسب الصنف، ويتبدّل أرتيكل بأرتيكل من الإعدادات).
   • كل كوموند تطلّع تيكي للبار وتيكي للكوجينة قبل الخلاص: طاولة، ليفريزون، سيرفور، QR، أو passager.
   • التيكي يظهر في شاشة «التحضير» بعدّاد؛ كي تضغط «جاهز» يوصل إشعار للسيرفور (يحتاج prep.sql مرة وحدة).
   يتحمّل بعد cloud.js و tablesplit.js */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const GAP = 5000;                                   // نستنّاو 5 ثواني باش الضغطات المتتالية تتجمّع في تيكي واحد
  const BAR_CATS = ['Boisson chaude', 'Boisson froide'];
  const ST = { bar: { ic: '🍹', n: 'البار' }, cuisine: { ic: '🍳', n: 'الكوجينة' } };
  let F = 'all', tmr = null, lastSig = '';

  const live = () => typeof db !== 'undefined' && typeof key !== 'undefined' && key !== '__none';
  function cfg() {
    if (!db.prepCfg) db.prepCfg = { on: true, print: false, sound: true, cats: {}, items: {} };
    const c = db.prepCfg; c.cats = c.cats || {}; c.items = c.items || {}; return c;
  }
  const preps = () => (db.prep = Array.isArray(db.prep) ? db.prep : []);
  const save = () => { try { (window.__persist0 || persist)(); } catch (e) { } };

  /* ---------- بار ولا كوجينة ---------- */
  const catStation = cat => cfg().cats[cat] || (BAR_CATS.includes(cat || 'Boisson chaude') ? 'bar' : 'cuisine');
  function itemStation(pid) {
    const p = (db.items || []).find(x => String(x.id) === String(pid));
    if (!p) return 'cuisine';
    return cfg().items[p.id] || catStation(p.category);
  }
  const skip = c => !c || !c.pid || c.fee || c.payfee || c.loy;
  function expand(l) {                                 // الكومبو يتفكّ لمكوّناتو، كل مكوّن لمحطّتو
    const p = (db.items || []).find(x => String(x.id) === String(l.pid));
    if (p && Array.isArray(p.combo) && p.combo.length) {
      const out = [];
      p.combo.forEach(k => {
        const s = (db.items || []).find(x => String(x.id) === String(k.pid));
        if (s) out.push({ st: itemStation(s.id), name: s.name, q: (k.q || 1) * l.q, pm: Number(s.prep) || 0, rem: '' });
      });
      if (out.length) return out;
    }
    return [{ st: itemStation(l.pid), name: l.name, q: l.q, pm: p ? Number(p.prep) || 0 : 0, rem: l.rem || '' }];
  }

  /* ---------- صنع التيكيات ---------- */
  function create(src, no, lines) {
    const g = {}, made = [];
    lines.forEach(l => expand(l).forEach(x => (g[x.st] = g[x.st] || []).push(x)));
    ['bar', 'cuisine'].forEach(st => {
      const L = g[st]; if (!L || !L.length) return;
      const M = [];
      L.forEach(x => {
        const e = M.find(y => y.name === x.name && y.rem === x.rem);
        if (e) { e.q += x.q; e.pm = Math.max(e.pm, x.pm); } else M.push({ ...x });
      });
      const tk = {
        id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(),
        src, no: no == null ? null : no, st: 'new', station: st,
        items: M.map(x => ({ name: x.name, q: x.q, rem: x.rem, pm: x.pm })),
        pm: Math.max(0, ...M.map(x => x.pm))
      };
      preps().push(tk); made.push(tk);
    });
    return made;
  }
  function announce(made) {
    if (!made.length) return;
    const C = cfg();
    if (C.sound) { try { const a = new Audio('bell.mp3'); const p = a.play(); if (p && p.catch) p.catch(() => { }); } catch (e) { } }
    toast('🍳 تيكي جديد — ' + made[0].src + ' (' + made.map(t => ST[t.station].ic).join(' ') + ')');
    if (C.print) printTk(made);
  }

  /* ---------- كشف الأرتيكلات الجداد في الطاولات (طاولة، سيرفور، QR، ليفريزون) ---------- */
  function baseline() { (db.tables || []).forEach(t => (t.items || []).forEach(c => { c.pq = c.q; })); }
  function scan() {
    if (!live()) return;
    const C = cfg();
    if (!C.since) { C.since = Date.now(); baseline(); save(); return; }   // الموجود قبل التركيب ما يتطبعش
    if (!C.on) { baseline(); return; }
    let changed = false;
    const all = [];
    (db.tables || []).forEach(t => {
      const fresh = [];
      (t.items || []).forEach(c => {
        if (skip(c)) return;
        const sent = c.pq || 0;
        if (c.q > sent) fresh.push({ pid: c.pid, name: c.name, q: c.q - sent, rem: c.rem || '' });
        if (c.pq !== c.q) { c.pq = c.q; changed = true; }
      });
      if (fresh.length) all.push(...create(t.label || tl(t.id), t.id, fresh));
    });
    const lim = Date.now() - 864e5, n0 = preps().length;
    db.prep = preps().filter(t => t.at > lim);
    if (db.prep.length !== n0) changed = true;
    if (changed) save();
    announce(all);
    draw();
  }
  const dirty = () => { clearTimeout(tmr); tmr = setTimeout(scan, GAP); };

  /* ---------- طباعة (80mm) ---------- */
  let pq = [], printing = false;
  function tkBody(t) {
    const d = new Date(t.at), s = ST[t.station];
    return '<h2 style="font-size:22px">' + s.ic + ' ' + s.n + '</h2><div class="c big" style="font-size:18px">' + safe(t.src) + '</div>' +
      '<div class="c">' + d.toLocaleTimeString('ar-TN', { hour: '2-digit', minute: '2-digit' }) + (t.pm ? ' · ⏱ ' + t.pm + ' د' : '') + '</div><hr>' +
      t.items.map(i => '<div class="ln big" style="font-size:18px"><span>' + i.q + ' × ' + safe(i.name) + '</span></div>' + (i.rem ? '<div>↳ ' + safe(i.rem) + '</div>' : '')).join('') + '<hr>';
  }
  function printTk(list) { pq.push(...list); if (!printing) nextPrint(); }
  function nextPrint() {
    const t = pq.shift();
    if (!t) { printing = false; return; }
    printing = true;
    $('printArea').innerHTML = '<div class="tk">' + tkBody(t) + '</div>';
    let st = $('pgStyle'); if (!st) { st = document.createElement('style'); st.id = 'pgStyle'; document.head.appendChild(st); }
    st.textContent = '@page{size:80mm auto;margin:3mm}';
    let done = false;
    const h = () => { if (done) return; done = true; window.onafterprint = null; st.textContent = ''; setTimeout(nextPrint, 300); };
    window.onafterprint = h;
    setTimeout(() => { try { window.print(); } catch (e) { pq = []; printing = false; toast('الطباعة ما تخدمش هنا'); return; } setTimeout(h, 4000); }, 120);
  }

  /* ---------- جاهز → إشعار للسيرفور ---------- */
  function notifyServer(t) {
    if (t.no == null || t.no >= 100) return;           // passager وليفريزون: ما فماش سيرفور
    const sb = window.almasSb; if (!sb) return;
    const txt = ST[t.station].ic + ' ' + ST[t.station].n + ' — طاولة ' + t.no + ' جاهزة ✅';
    sb.rpc('owner_prep_ready', { p_table: t.no, p_text: txt }).then(r => {
      if (r.error) toast(/owner_prep_ready|schema cache|PGRST202/i.test(r.error.message) ? '⚠️ الإشعار للسيرفور يحتاج prep.sql في Supabase' : '⚠️ الإشعار للسيرفور ما وصلش');
      else toast('🔔 وصل الإشعار للسيرفور');
    }).catch(() => { });
  }
  function ready(id) {
    const t = preps().find(x => x.id === id); if (!t || t.st !== 'new') return;
    t.st = 'done'; t.doneAt = Date.now(); save(); draw(); notifyServer(t);
  }
  function reopen(id) { const t = preps().find(x => x.id === id); if (!t) return; t.st = 'new'; delete t.doneAt; save(); draw(); }

  /* ---------- الشاشة ---------- */
  const css = document.createElement('style');
  css.textContent = `
.pchips{display:flex;gap:6px;margin:6px 0;flex-wrap:wrap}.pchips button{border:1px solid var(--line);background:#fff;border-radius:999px;padding:9px 14px;font:inherit;font-weight:800;color:var(--dark)}.pchips button.on{background:var(--gold)}
.pk{background:#fff;border:2px solid var(--line);border-radius:14px;padding:11px;margin:8px 0}.pk.bar{border-color:#6aa6d6}.pk.cuisine{border-color:#e0a050}
.pkh{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px}.pkh b{font-size:17px}
.pkt{font-weight:800;color:var(--green);font-size:16px;white-space:nowrap}.pkt.late{color:var(--red)}
.pkl>div{font-size:18px;padding:3px 0;border-top:1px dashed var(--line)}.pkl>div:first-child{border-top:0}.pkl small{display:block;font-size:13px;color:var(--muted)}
.pka{display:flex;gap:6px}.pka .btn{margin-top:8px}.pka .btn:first-child{flex:1}.pka .btn.sm{width:64px}
.pdn{font-size:13px;color:var(--muted);display:flex;justify-content:space-between;align-items:center;padding:6px 2px;border-top:1px dashed var(--line)}
.pcnt{background:var(--red);color:#fff;border-radius:999px;padding:0 6px;font-size:11px;margin-inline-start:4px}
#prepFab{position:fixed;left:12px;bottom:84px;z-index:30;background:var(--red);color:#fff;border:0;border-radius:999px;padding:12px 16px;font:inherit;font-weight:800;box-shadow:0 4px 14px #0004}
#prep:fullscreen{background:var(--bg);overflow:auto;padding:12px}`;
  document.head.appendChild(css);

  const tkHtml = t => {
    const end = t.pm > 0 ? t.at + t.pm * 6e4 : 0;
    return '<div class="pk ' + t.station + '" data-id="' + t.id + '"><div class="pkh"><b>' + ST[t.station].ic + ' ' + safe(t.src) + '</b>' +
      '<span class="pkt" data-at="' + t.at + '" data-end="' + end + '">' + timer(t) + '</span></div><div class="pkl">' +
      t.items.map(i => '<div><b>' + i.q + ' ×</b> ' + safe(i.name) + (i.rem ? '<small>↳ ' + safe(i.rem) + '</small>' : '') + '</div>').join('') +
      '</div><div class="pka"><button class="btn gold" data-a="ready">✅ جاهز</button><button class="btn light sm" data-a="print">🖨</button></div></div>';
  };
  function timer(t) {
    if (t.pm > 0) return ptTxt(t.at + t.pm * 6e4);
    return '⏱ ' + Math.floor((Date.now() - t.at) / 6e4) + ' د';
  }
  function draw() {
    if (!live()) return;
    const L = preps().filter(t => t.st === 'new'), n = L.length;
    const cb = $('prepCnt'); if (cb) { cb.textContent = n; cb.classList.toggle('hide', !n); }
    const hb = $('bdgPrep'); if (hb) hb.textContent = n;
    const fab = $('prepFab'); if (fab) { const on = $('prep') && $('prep').classList.contains('active'); fab.classList.toggle('hide', !n || on); fab.textContent = '🍳 ' + n; }
    const sec = $('prep'); if (!sec || !sec.classList.contains('active')) return;
    const sig = F + '|' + preps().map(t => t.id + t.st).join(',');
    if (sig === lastSig) return;
    lastSig = sig;
    const cnt = k => L.filter(t => t.station === k).length;
    sec.querySelectorAll('[data-f]').forEach(b => {
      const k = b.dataset.f; b.classList.toggle('on', k === F);
      b.textContent = (k === 'all' ? 'الكل' : ST[k].ic + ' ' + ST[k].n) + ' (' + (k === 'all' ? n : cnt(k)) + ')';
    });
    const P = L.filter(t => F === 'all' || t.station === F).sort((a, b) => a.at - b.at);
    $('prepList').innerHTML = P.length ? P.map(tkHtml).join('') : '<div class="panel empty">ما فما حتى تيكي في الانتظار 👌</div>';
    const D = preps().filter(t => t.st === 'done' && (F === 'all' || t.station === F)).sort((a, b) => b.doneAt - a.doneAt).slice(0, 8);
    $('prepDone').innerHTML = D.length ? '<div class="title" style="margin-top:14px">✅ اللي تخدمو</div>' + D.map(t =>
      '<div class="pdn" data-id="' + t.id + '"><span>' + ST[t.station].ic + ' ' + safe(t.src) + ' · ' + t.items.map(i => i.q + '×' + safe(i.name)).join('، ') + '</span><button class="btn light" style="width:auto;margin:0;padding:6px 10px" data-a="reopen">↩︎</button></div>').join('') : '';
  }
  function tickTimers() {
    document.querySelectorAll('#prepList .pkt').forEach(e => {
      const end = Number(e.dataset.end), at = Number(e.dataset.at);
      e.textContent = end ? ptTxt(end) : '⏱ ' + Math.floor((Date.now() - at) / 6e4) + ' د';
      e.classList.toggle('late', !!end && end < Date.now());
    });
  }
  function build() {
    if ($('prep') || !$('orders') || !$('tabs')) return;
    const sec = document.createElement('section');
    sec.id = 'prep'; sec.className = 'page';
    sec.innerHTML = '<div class="title">🍳 شاشة التحضير</div>' +
      '<div class="pchips"><button data-f="all">الكل</button><button data-f="bar">🍹 البار</button><button data-f="cuisine">🍳 الكوجينة</button>' +
      '<button id="prepFull" style="margin-inline-start:auto">⛶</button></div><div id="prepList"></div><div id="prepDone"></div>';
    $('orders').parentNode.insertBefore(sec, $('orders'));
    sec.addEventListener('click', e => {
      const f = e.target.closest('[data-f]'); if (f) { F = f.dataset.f; draw(); return; }
      if (e.target.closest('#prepFull')) { try { document.fullscreenElement ? document.exitFullscreen() : sec.requestFullscreen(); } catch (x) { } return; }
      const b = e.target.closest('[data-a]'), box = e.target.closest('[data-id]'); if (!b || !box) return;
      const id = box.dataset.id;
      if (b.dataset.a === 'ready') ready(id);
      else if (b.dataset.a === 'reopen') reopen(id);
      else if (b.dataset.a === 'print') { const t = preps().find(x => x.id === id); if (t) printTk([t]); }
    });
    // زر في شريط التنقّل + بطاقة في الرئيسية + زر عائم فيه عدد التيكيات
    const nb = document.createElement('button');
    nb.dataset.page = 'prep'; nb.innerHTML = '🍳 التحضير<span id="prepCnt" class="pcnt hide"></span>';
    nb.onclick = () => navigate('prep');
    const tb = $('tabs').querySelector('[data-page="tables"]'); tb ? tb.after(nb) : $('tabs').prepend(nb);
    const hc = $('bdgOrders') && $('bdgOrders').closest('.hcard');
    if (hc) {
      const c = document.createElement('div');
      c.className = 'hcard'; c.onclick = () => navigate('prep');
      c.innerHTML = '<span class="hb" id="bdgPrep">0</span><i>🍳</i><strong>التحضير</strong><small>بار · كوجينة</small>';
      hc.before(c);
    }
    const fab = document.createElement('button');
    fab.id = 'prepFab'; fab.className = 'hide'; fab.onclick = () => navigate('prep');
    document.body.appendChild(fab);
    // navigate يحدّث الشاشة كي نفتحوها
    const nav0 = window.navigate;
    window.navigate = function (id) { const r = nav0.apply(this, arguments); lastSig = ''; setTimeout(draw, 0); return r; };
  }

  /* ---------- الإعدادات: توزيع الأرتيكلات + خيارات ---------- */
  function buildSettings() {
    const st = $('settings');
    if (!st || $('prepP')) return;
    st.insertAdjacentHTML('beforeend',
      '<div class="panel" id="prepP"><strong>🍳 شاشة التحضير (بار / كوجينة)</strong>' +
      '<div class="mini" style="margin:6px 0">كل كوموند تطلّع تيكي للبار وتيكي للكوجينة قبل الخلاص. تحدّد وين يمشي كل أرتيكل.</div>' +
      '<div class="mini" id="prepSt" style="margin:6px 0;font-weight:700">…</div>' +
      '<button class="btn gold" id="prepMap">🍹🍳 توزيع الأرتيكلات</button>' +
      '<button class="btn light" id="prepOn"></button><button class="btn light" id="prepPr"></button><button class="btn light" id="prepSn"></button></div>');
    const lab = () => {
      const C = cfg();
      $('prepOn').textContent = C.on ? '✅ التيكيات مفعّلة (اضغط باش توقّفها)' : '⏸ التيكيات موقوفة (اضغط باش تفعّلها)';
      $('prepPr').textContent = C.print ? '🖨 طباعة أوتوماتيك: مفعّلة' : '🖨 طباعة أوتوماتيك: موقوفة';
      $('prepSn').textContent = C.sound ? '🔔 جرس التيكي: مفعّل' : '🔕 جرس التيكي: موقوف';
      const n = (db.items || []).filter(p => itemStation(p.id) === 'bar').length;
      $('prepSt').textContent = '🍹 ' + n + ' أرتيكل للبار · 🍳 ' + ((db.items || []).length - n) + ' للكوجينة';
    };
    $('prepOn').onclick = () => { const C = cfg(); C.on = !C.on; if (C.on) baseline(); save(); lab(); };
    $('prepPr').onclick = () => { const C = cfg(); C.print = !C.print; save(); lab(); };
    $('prepSn').onclick = () => { const C = cfg(); C.sound = !C.sound; save(); lab(); };
    $('prepMap').onclick = async () => {
      const C = cfg(), cats = (typeof categories !== 'undefined' ? categories : []);
      const opt = (v, cur, l) => '<option value="' + v + '"' + (cur === v ? ' selected' : '') + '>' + l + '</option>';
      const cr = cats.map(c => '<div class="yrow" style="display:flex;gap:8px;align-items:center;padding:7px 8px"><b style="flex:1">' + safe(c) + '</b><select data-cat="' + safe(c) + '" style="font:inherit;padding:6px;border-radius:8px">' +
        opt('bar', catStation(c), '🍹 بار') + opt('cuisine', catStation(c), '🍳 كوجينة') + '</select></div>').join('');
      const ir = (db.items || []).map(p => {
        const cur = C.items[p.id] || '';
        return '<div class="yrow pmrow" data-s="' + safe((p.name + ' ' + (p.category || '')).toLowerCase()) + '" style="display:flex;gap:8px;align-items:center;padding:7px 8px"><span style="flex:1;min-width:0"><b>' + safe(p.name) + '</b><br><small>' + safe(p.category || '') + '</small></span>' +
          '<select data-pid="' + safe(p.id) + '" style="font:inherit;padding:6px;border-radius:8px">' + opt('', cur, 'حسب الصنف') + opt('bar', cur, '🍹 بار') + opt('cuisine', cur, '🍳 كوجينة') + '</select></div>';
      }).join('');
      let box;
      const r = await dlg({
        title: '🍹🍳 توزيع الأرتيكلات',
        html: '<div class="mini" style="margin:4px 0">1) الأصناف:</div><div style="border:1px solid var(--line);border-radius:10px;background:#fff">' + cr + '</div>' +
          '<div class="mini" style="margin:8px 0 4px">2) أرتيكل معيّن (يغلب على الصنف):</div><input class="field" id="pmQ" placeholder="🔍 قلّب على أرتيكل" autocomplete="off">' +
          '<div id="pmL" style="max-height:38vh;overflow:auto;border:1px solid var(--line);border-radius:10px;background:#fff;margin-top:6px">' + ir + '</div>',
        buttons: [{ t: '💾 سجّل', cls: 'gold', v: 'ok' }, { t: 'سكّر', v: null }],
        onMount: w => {
          box = w; const q = w.querySelector('#pmQ');
          q.oninput = () => { const s = q.value.trim().toLowerCase(); w.querySelectorAll('.pmrow').forEach(e => { e.style.display = !s || e.dataset.s.includes(s) ? '' : 'none'; }); };
        }
      });
      if (!r || r.v !== 'ok' || !box) return;
      C.cats = {}; C.items = {};
      box.querySelectorAll('select[data-cat]').forEach(s => {
        const c = s.dataset.cat, def = BAR_CATS.includes(c) ? 'bar' : 'cuisine';
        if (s.value !== def) C.cats[c] = s.value;
      });
      box.querySelectorAll('select[data-pid]').forEach(s => { if (s.value) C.items[s.dataset.pid] = s.value; });
      save(); lab(); toast('✅ تسجّل توزيع البار والكوجينة');
    };
    lab();
    window.almasPrepLabel = lab;
  }

  /* ---------- ربط مع باقي التطبيق ---------- */
  function hook() {
    if (typeof persist === 'function' && !window.__persist0) {          // كل حفظ = ممكن أرتيكلات جداد
      const p0 = persist; window.__persist0 = p0;
      window.persist = function () { const r = p0.apply(this, arguments); dirty(); return r; };
      persist = window.persist;
    }
    if (typeof mergeTables === 'function' && !window.__merge0) {         // الدمج ما يعاودش يطلّع تيكي للموجود
      const m0 = mergeTables; window.__merge0 = m0;
      window.mergeTables = function (a, b) {
        scan(); const r = m0.apply(this, arguments);
        if (r) { const t = (db.tables || []).find(x => x.id === b); if (t) (t.items || []).forEach(c => { c.pq = c.q; }); }
        return r;
      };
      mergeTables = window.mergeTables;
    }
    if (typeof submitOrder === 'function' && !window.__submit0) {        // passager: التيكي يتطلّع قبل الخلاص
      const s0 = submitOrder; window.__submit0 = s0;
      window.submitOrder = async function () {
        let made = [];
        if (live() && cfg().on && cfg().since) {
          const lines = (typeof cart !== 'undefined' ? cart : []).filter(c => !skip(c)).map(c => ({ pid: c.pid, name: c.name, q: c.q }));
          if (lines.length) {
            const nm = ($('customer') || {}).value;
            made = create('🚶 ' + ((nm && nm.trim()) || 'Passager'), null, lines);
            save(); announce(made); draw();
          }
        }
        const top = db.orders[0] && db.orders[0].id;
        const r = await s0.apply(this, arguments);
        const placed = db.orders[0] && db.orders[0].id !== top;
        if (made.length && !placed) {                                     // الخلاص تلغى: نحّي التيكيات
          const ids = made.map(t => t.id);
          db.prep = preps().filter(t => !ids.includes(t.id)); save(); draw();
        }
        return r;
      };
      submitOrder = window.submitOrder;
    }
  }

  function init() {
    hook(); build(); buildSettings();
    if (live() && !cfg().since) scan();
    setInterval(() => { buildSettings(); if (live()) { if (!cfg().since) scan(); tickTimers(); draw(); } }, 1000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.almasPrepScan = scan;
})();
