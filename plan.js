/* Almas — مخطط القاعة (plan de salle) + تبديل اسم الطاولة. يتحمّل بعد cloud.js. الـlayout محفوظ في db.layout */
(function () {
  const W = 360, H = 560, G = 10;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const snap = v => Math.round(v / G) * G, cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const TYPES = {
    wall: { n: '🧱 حيط', w: 120, h: 10, c: '#604127' },
    door: { n: '🚪 باب', w: 50, h: 12, c: '#d7ad70', i: '🚪' },
    window: { n: '🪟 شباك', w: 60, h: 8, c: '#9cc9e6' },
    placard: { n: '🗄️ بلار', w: 70, h: 28, c: '#c9b08a', i: '🗄️', l: 'بلار' },
    counter: { n: '☕ كونطوار', w: 140, h: 40, c: '#e6c58e', i: '☕', l: 'كونطوار' },
    wc: { n: '🚻 تواليت', w: 50, h: 50, c: '#dfe8f0', i: '🚻', l: 'تواليت' },
    plant: { n: '🪴 نبتة', w: 30, h: 30, c: '#d8ecd8', i: '🪴' },
    sofa: { n: '🛋️ كنبة', w: 80, h: 34, c: '#e8d3c0', i: '🛋️' },
    text: { n: '🔤 نص', w: 90, h: 24, c: 'transparent', l: 'نص' }
  };
  let mode = 'grid', edit = false, sel = null;
  try { mode = localStorage.getItem('almas_planmode') === 'plan' ? 'plan' : 'grid'; } catch (_) {}
  const items = () => { if (!db.layout || !Array.isArray(db.layout.items)) db.layout = { items: [] }; return db.layout.items; };
  const find = id => items().find(x => x.id === id);
  const nid = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const save = () => persist();
  const placedIds = () => items().filter(i => i.t === 'table').map(i => i.tid);

  // ---------- 1) Renommer une table ----------
  const tl1 = tl;
  tl = function (id) { const t = db && db.tables && db.tables.find(x => x.id === id); return (t && t.label) || tl1(id); };
  async function renameTable(id) {
    const t = db.tables.find(x => x.id === id); if (!t) return;
    const n = await askText('✏️ اسم الطاولة', 'اكتب الاسم الجديد. خلّيه فارغ باش يرجع الاسم الأصلي', t.label || '');
    if (n === null) return;
    const v = n.trim().slice(0, 24);
    if (v) t.label = v; else delete t.label;
    persist(); pushLabel(id, v); if (activeTable === id) renderTableDetail(); toast('✅ تبدّل الاسم');
  }
  // noms des tables → Supabase (pour que Telegram / Push écrivent « VIP » au lieu de « طاولة 5 »)
  async function pushLabel(id, v) {
    const sb = window.almasSb; if (!sb || id >= 100) return;
    try { if (v) await sb.from('table_labels').upsert({ no: id, label: v }); else await sb.from('table_labels').delete().eq('no', id); } catch (_) {}
  }
  window.almasSyncLabels = async () => {
    const sb = window.almasSb; if (!sb || !db || !db.tables) return;
    try {
      const yes = db.tables.filter(t => t.label && t.id < 100).map(t => ({ no: t.id, label: t.label })), no = db.tables.filter(t => !t.label && t.id < 100).map(t => t.id);
      if (yes.length) await sb.from('table_labels').upsert(yes);
      if (no.length) await sb.from('table_labels').delete().in('no', no);
    } catch (_) {}
  };
  const rd0 = renderTableDetail;
  renderTableDetail = function () {
    rd0.apply(this, arguments);
    const t = db.tables.find(x => x.id === activeTable), h = document.querySelector('#tableDetail .table-detail-head');
    if (!t || !h || h.querySelector('#tnRen')) return;
    const b = document.createElement('button');
    b.id = 'tnRen'; b.className = 'btn light'; b.style.cssText = 'width:auto;margin:0 6px;padding:0 14px'; b.textContent = '✏️ بدّل الاسم';
    b.onclick = () => renameTable(t.id);
    h.insertBefore(b, h.lastElementChild);
  };

  // ---------- 2) Plan de salle ----------
  function ui() {
    if ($('plBar') || !$('tableGrid')) return;
    $('tableGrid').insertAdjacentHTML('beforebegin',
      '<div class="panel" id="plBar"><div style="display:flex;gap:8px"><button class="btn light" id="plG" style="margin:0">🔲 شبكة</button><button class="btn light" id="plM" style="margin:0">🗺️ مخطط القاعة</button></div><div id="plTools"></div></div>');
    $('tableGrid').insertAdjacentHTML('afterend', '<div id="plWrap" class="hide"></div>');
    const set = m => { mode = m; edit = false; sel = null; try { localStorage.setItem('almas_planmode', m); } catch (_) {} render(); };
    $('plG').onclick = () => set('grid'); $('plM').onclick = () => set('plan');
  }
  function free(w, h) {   // première place libre (pour un nouvel élément)
    const L = items();
    for (let y = G; y <= H - h; y += G) for (let x = G; x <= W - w; x += G)
      if (!L.some(i => x < i.x + i.w && x + w > i.x && y < i.y + i.h && y + h > i.y)) return { x, y };
    return { x: G, y: G };
  }
  function add(t, extra) {
    const T = TYPES[t] || { w: 64, h: 64 }, w = (extra && extra.w) || T.w, h = (extra && extra.h) || T.h, p = free(w, h);
    const it = Object.assign({ id: nid(), t, x: p.x, y: p.y, w, h }, T.l ? { label: T.l } : {}, extra || {});
    items().push(it); sel = it.id; save();
  }
  async function addTable() {
    const un = db.tables.filter(t => !t.takeaway && placedIds().indexOf(t.id) < 0);
    if (!un.length) return toast('كل الطواول منزّلة في المخطط');
    let pick = un.map(t => t.id);
    if (un.length > 1) {
      const r = await dlg({ title: '➕ طاولة للمخطط', msg: 'اختار طاولة، ولا نزّل الكل', buttons: [{ t: '📥 نزّل الكل (' + un.length + ')', cls: 'gold', v: 'all' }].concat(un.map(t => ({ t: tl(t.id), v: t.id }))).concat([{ t: 'إلغاء', v: null }]) });
      if (!r || r.v == null) return;
      if (r.v !== 'all') pick = [r.v];
    }
    pick.forEach(id => add('table', { tid: id, w: 60, h: 60 }));
    sel = pick.length === 1 ? items()[items().length - 1].id : null; render();
  }
  function el(it) {
    const T = TYPES[it.t] || {}, on = edit && sel === it.id;
    let st = 'left:' + it.x + 'px;top:' + it.y + 'px;width:' + it.w + 'px;height:' + it.h + 'px;', body = '';
    if (it.t === 'table') {
      const t = db.tables.find(x => x.id === it.tid); if (!t) return '';
      const busy = t.items && t.items.length, tot = (t.items || []).reduce((a, c) => a + c.price * c.q, 0);
      st += 'background:' + (busy ? '#fff8ed' : '#f2faf5') + ';border:2px solid ' + (busy ? '#e6c58e' : '#b9dbc7') + ';border-radius:' + (it.round ? '50%' : '10px') + ';';
      body = '<div style="text-align:center;line-height:1.15;font-size:11px;font-weight:800;overflow:hidden;max-width:100%">' + (busy ? '🟠' : '🟢') + '<br>' + esc(tl(t.id)) + (busy ? '<br><span style="color:var(--green)">' + money(tot) + '</span>' : '') + '</div>';
    } else {
      st += 'background:' + (T.c || '#ddd') + ';border-radius:' + (it.t === 'plant' ? '50%' : '4px') + ';' + (it.t === 'counter' ? 'border:2px solid #8a5f2b;' : '');
      const ic = Math.min(it.w, it.h) >= 22 ? (T.i || '') : '';
      body = (ic || it.label) ? '<div style="text-align:center;font-size:11px;line-height:1.1;font-weight:700;color:#30251b;overflow:hidden;max-width:100%">' + ic + (ic && it.label ? '<br>' : '') + esc(it.label || '') + '</div>' : '';
    }
    return '<div class="pl-it" data-id="' + it.id + '" style="position:absolute;display:flex;align-items:center;justify-content:center;box-sizing:border-box;cursor:pointer;' + st + (on ? 'outline:3px solid #d7ad70;outline-offset:1px;z-index:5;' : '') + '">' + body + '</div>';
  }
  function tools() {
    const b = $('plTools'); if (!b) return;
    if (mode !== 'plan') { b.innerHTML = ''; return; }
    const bs = 'width:auto;margin:0;padding:0 10px;min-height:42px;font-size:13px';
    if (!edit) { b.innerHTML = '<button class="btn light" id="plE" style="margin:10px 0 0">✏️ عدّل المخطط (حيطان، ديكور، ترتيب)</button>'; $('plE').onclick = () => { edit = true; sel = null; render(); }; return; }
    const s = sel && find(sel), btn = (id, t, c) => '<button class="btn ' + (c || 'light') + '" data-a="' + id + '" style="' + bs + '">' + t + '</button>';
    b.innerHTML = '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px">' + btn('addT', '➕ طاولة', 'gold') + Object.keys(TYPES).map(k => btn('add:' + k, TYPES[k].n)).join('') + '</div>' +
      (s ? '<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--line)"><div class="mini" style="margin-bottom:6px">المحدّد: <strong>' + esc(s.t === 'table' ? (db.tables.find(x => x.id === s.tid) ? tl(s.tid) : '') : (s.label || TYPES[s.t].n)) + '</strong> — اسحبو بصبعك باش تبدّل بلاصتو</div><div style="display:flex;flex-wrap:wrap;gap:6px">' +
        btn('w+', '↔ ＋') + btn('w-', '↔ －') + btn('h+', '↕ ＋') + btn('h-', '↕ －') + btn('rot', '🔄 دوّر') + btn('name', '✏️ الاسم') + (s.t === 'table' ? btn('round', s.round ? '⬜ مربّعة' : '⭕ مدوّرة') : '') + btn('dup', '📄 نسخ') + btn('del', '🗑️ نحّي') + '</div></div>' : '') +
      '<button class="btn gold" id="plOk" style="margin:10px 0 0">✅ كمّلت</button>';
    $('plOk').onclick = () => { edit = false; sel = null; render(); };
    b.querySelectorAll('[data-a]').forEach(x => x.onclick = () => act(x.dataset.a));
  }
  async function act(a) {
    if (a === 'addT') return addTable();
    if (a.indexOf('add:') === 0) { add(a.slice(4)); return render(); }
    const s = sel && find(sel); if (!s) return;
    const fit = () => { s.w = cl(s.w, 10, W); s.h = cl(s.h, 8, H); s.x = cl(snap(s.x), 0, W - s.w); s.y = cl(snap(s.y), 0, H - s.h); };
    if (a === 'w+') s.w += G; else if (a === 'w-') s.w -= G; else if (a === 'h+') s.h += G; else if (a === 'h-') s.h -= G;
    else if (a === 'rot') { const cx = s.x + s.w / 2, cy = s.y + s.h / 2; const t = s.w; s.w = s.h; s.h = t; s.x = cx - s.w / 2; s.y = cy - s.h / 2; }
    else if (a === 'round') s.round = !s.round;
    else if (a === 'dup' && s.t !== 'table') { const c = Object.assign({}, s, { id: nid(), x: s.x + G, y: s.y + G }); items().push(c); sel = c.id; }
    else if (a === 'dup') return toast('الطاولة ما تتنسخش (كل طاولة ليها رقم). زيد طاولة أخرى بـ ➕');
    else if (a === 'name') {
      if (s.t === 'table') return renameTable(s.tid).then(render);
      const n = await askText('✏️ النص', 'اكتب الاسم (فارغ = بلا نص)', s.label || ''); if (n === null) return;
      s.label = n.trim().slice(0, 24);
    } else if (a === 'del') {
      if (!(await askConfirm('نحّي من المخطط', s.t === 'table' ? 'الطاولة تتنحّى من المخطط برك (تبقى موجودة في التطبيق).' : 'نحّي هالعنصر؟', 'نحّي'))) return;
      db.layout.items = items().filter(x => x.id !== s.id); sel = null;
    }
    fit(); save(); render();
  }
  function render() {
    ui(); const g = $('tableGrid'), w = $('plWrap'); if (!g || !w) return;
    const plan = mode === 'plan';
    g.classList.toggle('hide', plan); w.classList.toggle('hide', !plan);
    $('plG').classList.toggle('gold', !plan); $('plM').classList.toggle('gold', plan);
    tools(); if (!plan) return;
    const k = Math.min(1.6, (w.clientWidth || W) / W);
    w.innerHTML = '<div id="plBox" style="position:relative;width:100%;height:' + Math.round(H * k) + 'px;background-color:#fffdf9;border:2px solid var(--line);border-radius:14px;overflow:hidden;user-select:none;-webkit-user-select:none;touch-action:' + (edit ? 'none' : 'pan-y') + ';' + (edit ? 'background-image:radial-gradient(#d9cbb5 1px,transparent 1px);background-size:' + G * k + 'px ' + G * k + 'px;' : '') + '"><div style="position:absolute;left:0;top:0;width:' + W + 'px;height:' + H + 'px;transform:scale(' + k + ');transform-origin:0 0">' + items().map(el).join('') + '</div></div>' +
      (items().length ? '' : '<div class="mini" style="margin-top:8px">المخطط فارغ. اضغط «عدّل المخطط» وبعد ➕ طاولة باش تنزّل الطواول.</div>');
    const box = $('plBox');
    box.onpointerdown = e => {
      const d = e.target.closest('.pl-it'), it = d && find(d.dataset.id);
      if (!edit) { if (it && it.t === 'table') openTable(it.tid); return; }
      if (!it) { sel = null; box.querySelectorAll('.pl-it').forEach(x => x.style.outline = ''); tools(); return; }
      sel = it.id;
      box.querySelectorAll('.pl-it').forEach(x => { const on = x === d; x.style.outline = on ? '3px solid #d7ad70' : ''; x.style.zIndex = on ? 5 : ''; });
      tools();
      const sx = e.clientX, sy = e.clientY, ox = it.x, oy = it.y; let moved = false;
      try { box.setPointerCapture(e.pointerId); } catch (_) {}
      box.onpointermove = ev => {
        const dx = (ev.clientX - sx) / k, dy = (ev.clientY - sy) / k;
        if (!moved && Math.abs(dx) + Math.abs(dy) < 4) return; moved = true;
        it.x = cl(snap(ox + dx), 0, W - it.w); it.y = cl(snap(oy + dy), 0, H - it.h);
        d.style.left = it.x + 'px'; d.style.top = it.y + 'px';
      };
      box.onpointerup = box.onpointercancel = () => { box.onpointermove = box.onpointerup = box.onpointercancel = null; if (moved) save(); };
    };
  }
  const rt0 = renderTables;
  renderTables = function () { rt0.apply(this, arguments); try { render(); } catch (e) { console.error('plan', e); } };
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (mode === 'plan' && $('plWrap') && !edit) render(); }, 200); });
})();
