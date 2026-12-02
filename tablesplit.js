/* Almas — طاولة بالأسماء: كل صنف يتسجّل على اسم حريف، كل واحد يخلّص ولا يمشي كريدي.
   يتحمّل بعد paymethods.js. يعدّل: addToTable, mergeTables, renderTableDetail (والباقي يبقى كيما هو).
   كل سطر في الطاولة ينجم يكون عندو cid (id الحريف) + who (اسمو). الطاولة عندها cur (الحريف الحالي) و auto (كريدي تلقائي). */
(function () {
  const css = document.createElement('style');
  css.textContent = [
    '.pbar{display:flex;align-items:center;gap:8px;margin:8px 0;padding:8px 10px;border:1.5px solid var(--gold);border-radius:14px;background:#fff7e6}',
    '.pbar .grow small{display:block;color:var(--muted);font-size:11px}',
    '.pbar .btn{margin:0;width:auto;padding:6px 12px;min-height:40px}',
    '.pgrp{border:1.5px solid var(--gold);border-radius:14px;margin:8px 0;overflow:hidden;background:var(--white)}',
    '.pgrp.cur{box-shadow:0 0 0 2px var(--gold)}',
    '.pgh{display:flex;align-items:center;gap:8px;padding:8px 10px;background:#f3e7d2}',
    '.pgh b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.pgact{display:flex;flex-wrap:wrap;gap:6px;padding:6px 8px}',
    '.pgact .btn{margin:0;width:auto;flex:1 1 auto;padding:6px 10px;min-height:38px}',
    '.pgrp .row .mv{width:auto;margin:0 6px;padding:6px 10px;min-height:38px}'
  ].join('');
  document.head.appendChild(css);

  const tbl = id => db.tables.find(x => x.id === id);
  const ck = c => c.cid || '';
  const clientOf = cid => db.clients.find(x => x.id === cid);
  const nameOf = (cid, fb) => (clientOf(cid) || {}).name || fb || '';

  function groups(t) {
    const m = new Map();
    t.items.forEach((c, j) => {
      const k = ck(c);
      if (!m.has(k)) m.set(k, { cid: k, name: k ? nameOf(k, c.who) : '', lines: [], total: 0 });
      const g = m.get(k); g.lines.push({ c, j }); g.total += c.price * c.q;
    });
    const a = [...m.values()];
    return [...a.filter(g => g.cid), ...a.filter(g => !g.cid)];
  }

  // حريف عندو كريدي قديم: اللي ياخذو يتزاد للكريدي تلقائيا (تنجم توقّفها بالزر ⚡)
  function noteAuto(t, c) {
    t.auto = t.auto || {};
    const b = clientBal(c);
    if (b > 0 && t.auto[c.id] === undefined) {
      t.auto[c.id] = true;
      toast('⚡ ' + c.name + ' عندو كريدي ' + money(b) + ': اللي ياخذو يتزاد للكريدي تلقائيا كي تسكّر الطاولة');
    }
  }

  // ===== الزيادة على الحريف الحالي =====
  addToTable = function (id, pid) {
    const t = tbl(id), p = db.items.find(x => x.id === pid); if (!t || !p) return;
    const cur = t.cur || '';
    const e = t.items.find(c => c.pid === p.id && ck(c) === cur);
    if (!t.items.length) t.since = Date.now();
    let c = e;
    if (e) e.q++;
    else {
      c = { pid: p.id, name: p.name, price: p.price, q: 1 };
      const cl = cur && clientOf(cur); if (cl) { c.cid = cl.id; c.who = cl.name; }
      t.items.push(c);
    }
    stockAdd(c, 1); persist(); activeTable = id; renderTableDetail();
  };

  // ===== نقل / دمج طاولة: نحافظو على الأسماء =====
  mergeTables = function (fromId, toId) {
    const a = tbl(fromId), b = tbl(toId); if (!a || !b || a === b || !a.items.length) return false;
    a.items.forEach(c => {
      const e = b.items.find(x => x.pid === c.pid && x.price === c.price && ck(x) === ck(c));
      if (e) { e.q += c.q; e.sk = (e.sk || 0) + (c.sk || 0); }
      else {
        const n = { pid: c.pid, name: c.name, price: c.price, q: c.q, sk: c.sk || 0 };
        if (c.cid) { n.cid = c.cid; n.who = c.who; }
        b.items.push(n);
      }
    });
    b.auto = Object.assign({}, a.auto || {}, b.auto || {});
    a.items = []; a.cur = null; a.auto = {};
    return true;
  };

  // ===== اختيار الحريف الحالي =====
  window.tsPick = async id => {
    const t = tbl(id); if (!t) return;
    const c = await pickClient('شكون ياخذ؟ اختار حريف ولا اكتب اسم جديد (يتسجّل وحدو)');
    if (!c) return;
    t.cur = c.id; noteAuto(t, c);
    persist(); activeTable = id; renderTableDetail();
  };
  window.tsClear = id => { const t = tbl(id); if (!t) return; t.cur = null; persist(); activeTable = id; renderTableDetail(); };
  window.tsSetCur = (id, cid) => { const t = tbl(id); if (!t) return; t.cur = cid || null; persist(); activeTable = id; renderTableDetail(); };
  window.tsAuto = (id, cid) => {
    const t = tbl(id); if (!t) return;
    t.auto = t.auto || {}; t.auto[cid] = !t.auto[cid];
    persist(); activeTable = id; renderTableDetail();
  };

  // ===== تحويل وحدة من سطر لحريف آخر (مثلا 4 قهاوي على اسم واحد → كل واحد ياخذ قهوتو) =====
  window.tsMove = async (id, j) => {
    const t = tbl(id), c = t && t.items[j]; if (!c) return;
    let dst = null;
    if (c.cid) {
      const r = await dlg({
        title: 'حوّل وحدة من «' + c.name + '»', msg: 'الحريف الحالي: ' + nameOf(c.cid, c.who),
        buttons: [{ t: '👤 لحريف آخر', cls: 'gold', v: 'pick' }, { t: '🪑 بلا اسم', v: 'none' }, { t: 'إلغاء', v: null }]
      });
      if (!r || !r.v) return;
      if (r.v === 'pick') { dst = await pickClient('حوّل وحدة من «' + c.name + '» لشكون؟'); if (!dst) return; if (dst.id === c.cid) return; }
    } else {
      dst = await pickClient('«' + c.name + '» — شكون ياخذ هالوحدة؟');
      if (!dst) return;
    }
    const key = dst ? dst.id : '';
    let e = t.items.find((x, k) => k !== j && x.pid === c.pid && x.price === c.price && ck(x) === key);
    if (!e) {
      e = { pid: c.pid, name: c.name, price: c.price, q: 0, sk: 0 };
      if (dst) { e.cid = dst.id; e.who = dst.name; }
      t.items.push(e);
    }
    const nq = c.q - 1, sk = c.sk || 0, nsk = Math.min(sk, nq);
    c.q = nq; c.sk = nsk; e.q++; e.sk = (e.sk || 0) + (sk - nsk);
    if (c.q <= 0) t.items.splice(t.items.indexOf(c), 1);
    if (dst) noteAuto(t, dst);
    persist(); activeTable = id; renderTableDetail();
  };

  // ===== خلاص حريف واحد: يخلّص (كاش/كارت…) ولا كل اللي ياخذو كريدي =====
  async function payPerson(id, cid, mode, quiet) {
    const t = tbl(id); if (!t) return false;
    const cl = clientOf(cid); if (!cl) return false;
    const sel = t.items.map(c => ck(c) === cid ? c.q : 0);
    const total = t.items.reduce((s, c, j) => s + c.price * sel[j], 0);
    if (!(total > 0)) return true;
    let r;
    if (mode === 'credit') r = { paid: 0, credit: true };
    else { r = await askPayment(total, cl.name + ' — ' + tl(id)); if (!r) return false; }
    const o = applyPartPayment(id, sel, r, r.credit ? cl : null);
    if (!o) return false;
    if (!r.credit) { o.customer = cl.name; db.cash.filter(x => x.ref === o.id).forEach(x => { x.note = cl.name; }); }
    if (!t.items.length) { activeTable = null; t.cur = null; t.auto = {}; }
    persist();
    toast(r.credit ? '💳 ' + money(o.total - o.paid) + ' كريدي على ' + cl.name : '✅ تخلّص ' + cl.name + ' — ' + money(o.paid));
    if (!quiet) offerTicket(o.id);
    return true;
  }
  window.tsPayP = async (id, cid, mode) => { if (await payPerson(id, cid, mode, false)) { activeTable = tbl(id) && tbl(id).items.length ? id : null; renderTableDetail(); } };

  // ===== تسوية الطاولة: كل حريف يخلّص ولا كريدي، واللي بلا اسم في الأخير =====
  window.tsSettle = async id => {
    const t = tbl(id); if (!t || !t.items.length) return;
    const gs = groups(t), named = gs.filter(g => g.cid), rest = gs.find(g => !g.cid);
    const mode = {}; named.forEach(g => { mode[g.cid] = (t.auto || {})[g.cid] ? 'credit' : 'pay'; });
    const r = await dlg({
      title: '👥 تسوية ' + tl(id), msg: 'لكل حريف: يخلّص توّا ولا كريدي (⚡ كان عندو كريدي، يجي كريدي تلقائيا)',
      html: '<div id="tsL"></div>', buttons: [{ t: 'متابعة', cls: 'gold', v: 'ok' }, { t: 'إلغاء', v: null }],
      onMount: w => {
        const L = w.querySelector('#tsL');
        const draw = () => {
          L.innerHTML = named.map(g => '<div class="row"><div class="grow"><strong>👤 ' + safe(g.name) + '</strong><small>' + money(g.total) + '</small></div>'
            + '<button class="btn ' + (mode[g.cid] === 'pay' ? 'gold' : 'light') + '" data-m="pay" data-c="' + g.cid + '" style="width:auto;margin:0 4px">💵 يخلّص</button>'
            + '<button class="btn ' + (mode[g.cid] === 'credit' ? 'gold' : 'light') + '" data-m="credit" data-c="' + g.cid + '" style="width:auto;margin:0">💳 كريدي</button></div>').join('')
            + (rest ? '<div class="row"><div class="grow"><strong>🪑 بلا اسم</strong><small>' + money(rest.total) + ' — يتخلّص في الأخير</small></div></div>' : '');
          L.querySelectorAll('[data-m]').forEach(b => { b.onclick = () => { mode[b.dataset.c] = b.dataset.m; draw(); }; });
        };
        draw();
      }
    });
    if (!r || r.v !== 'ok') return;
    for (const g of named) {
      const ok = await payPerson(id, g.cid, mode[g.cid], true);
      if (!ok) { activeTable = id; renderTableDetail(); return toast('وقفت التسوية — الباقي على الطاولة'); }
    }
    const t2 = tbl(id);
    if (t2 && t2.items.length) return closeTable(id);   // اللي بلا اسم يتخلّص كيما العادة
    if (t2 && t2.takeaway) db.tables = db.tables.filter(x => x !== t2);
    activeTable = null; persist(); navigate('tables'); toast('تسكّرت الطاولة ✅');
  };

  // كي تفرغ الطاولة (خلاص كامل ولا جزء) نمسحو الحريف الحالي والكريدي التلقائي
  const resetIfEmpty = id => { const t = tbl(id); if (t && !t.items.length) { t.cur = null; t.auto = {}; } };
  const ct1 = closeTable;
  closeTable = async function (id) { const r = await ct1.apply(this, arguments); resetIfEmpty(id); return r; };
  const pp1 = payPart;
  payPart = async function (id) { const r = await pp1.apply(this, arguments); resetIfEmpty(id); return r; };

  // ===== عرض تفاصيل الطاولة (نفس الأصل + أسماء الحرفاء) =====
  renderTableDetail = function () {
    const t = db.tables.find(x => x.id === activeTable), box = document.getElementById('tableDetail');
    if (!box) return;
    const sh = document.getElementById('tableSheet'), bk = document.getElementById('sheetBack');
    if (!t) { sh.classList.remove('open'); bk.classList.remove('open'); return; }
    const sc = box.scrollTop, id = t.id;
    const total = (t.items || []).reduce((a, c) => a + c.price * c.q, 0);
    const gs = groups(t), hasNamed = gs.some(g => g.cid);
    const cur = t.cur || '', curName = cur ? nameOf(cur) : '';
    const line = (c, j) => '<div class="row"><div class="grow"><strong>' + safe(c.name) + '</strong><small>' + money(c.price) + ' × ' + c.q + '</small></div>'
      + '<button class="btn light mv" onclick="tsMove(' + id + ',' + j + ')" aria-label="حوّل وحدة لحريف">👤</button>'
      + '<div class="qty"><button onclick="changeTableQty(' + id + ',' + j + ',-1)">−</button><b>' + c.q + '</b><button onclick="changeTableQty(' + id + ',' + j + ',1)">+</button></div></div>';
    const grp = g => {
      const lines = g.lines.map(x => line(x.c, x.j)).join('');
      if (!g.cid) return hasNamed ? '<div class="pgrp"><div class="pgh"><b>🪑 بلا اسم</b><span>' + money(g.total) + '</span></div>' + lines + '</div>' : lines;
      const auto = !!(t.auto || {})[g.cid];
      return '<div class="pgrp' + (cur === g.cid ? ' cur' : '') + '"><div class="pgh"><b>👤 ' + safe(g.name) + '</b><span>' + money(g.total) + '</span></div>' + lines
        + '<div class="pgact"><button class="btn ' + (cur === g.cid ? 'gold' : 'light') + '" onclick="tsSetCur(' + id + ",'" + g.cid + '\')">➕ يزيد عليه</button>'
        + '<button class="btn light" onclick="tsPayP(' + id + ",'" + g.cid + '\',\'pay\')">💵 خلّص</button>'
        + '<button class="btn light" onclick="tsPayP(' + id + ",'" + g.cid + '\',\'credit\')">💳 كريدي</button>'
        + '<button class="btn ' + (auto ? 'gold' : 'light') + '" onclick="tsAuto(' + id + ",'" + g.cid + '\')">' + (auto ? '⚡ تلقائي ✓' : '⚡ تلقائي') + '</button></div></div>';
    };
    box.innerHTML = '<div class="table-detail"><div class="table-detail-head"><strong>🪑 ' + tl(id) + '</strong><button class="btn light" style="width:auto;margin:0" onclick="activeTable=null;renderTableDetail()">إغلاق</button></div>'
      + '<div class="pbar"><div class="grow"><small>اللي تزيدو يتسجّل على</small><strong>' + (cur ? '👤 ' + safe(curName) : 'بلا اسم') + '</strong></div>'
      + '<button class="btn gold" onclick="tsPick(' + id + ')">👤 اختار حريف</button>' + (cur ? '<button class="btn light" onclick="tsClear(' + id + ')" aria-label="بلا اسم">✖</button>' : '') + '</div>'
      + '<div class="category-tabs">' + categories.map(c => '<button class="' + (tableCategory === c ? 'active' : '') + '" onclick="setTableCategory(\'' + c + '\')">' + c + '</button>').join('') + '</div>'
      + '<div class="table-products">' + db.items.map((p, i) => ({ ...p, i })).filter(p => (p.category || 'Boisson chaude') === tableCategory).map(p => '<button onclick="addToTable(' + id + ',\'' + p.id + '\')">' + safe(p.name) + '<br><small>' + money(p.price) + '</small> +</button>').join('') + '</div>'
      + '<div class="title">الطلبات الحالية</div>' + (t.items.length ? gs.map(grp).join('') : '<div class="empty">الطاولة فارغة</div>')
      + '<div class="total"><span>المجموع</span><span>' + money(total) + '</span></div>'
      + (t.items.length ? (hasNamed
        ? '<button class="btn gold" onclick="tsSettle(' + id + ')">👥 تسوية الطاولة حسب الحريف</button><button class="btn light" onclick="closeTable(' + id + ')">خلاص الكل مرة وحدة وإفراغ الطاولة</button>'
        : '<button class="btn gold" onclick="closeTable(' + id + ')">خلاص وإفراغ الطاولة</button>')
        + '<div class="orderactions"><button class="btn light" onclick="payPart(' + id + ')">✂️ خلاص جزء</button><button class="btn light" onclick="splitEqual(' + id + ')">➗ قسمة</button><button class="btn light" onclick="moveTable(' + id + ')">🔀 نقل / دمج</button></div><button class="btn light" onclick="ticketTable(' + id + ')">🧾 تذكرة الحساب</button>' : '')
      + '</div>';
    box.scrollTop = sc; sh.classList.add('open'); bk.classList.add('open');
  };
})();
