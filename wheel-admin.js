/* Almas — 🎡 عجلة الحظ : واجهة صاحب القهوة / الكاسة
   window.almasWheelAdmin.open()     → تعديل الجوائز والنسب (مجموع كل عجلة = 100%)
   window.almasWheelAdmin.rewards()  → هدايا الحرفاء الجديدة : الكاشير يأكّد الاستعمال */
(function () {
  'use strict';
  if (window.almasWheelAdmin) return;
  const sb = () => window.almasSb;
  const tt = m => { try { typeof toast === 'function' ? toast(m) : console.log(m); } catch (_) {} };
  const NS = [16, 8, 8];
  const RAR = {none: ['لاشيء', '#8b95b5'], common: ['عادية', '#e6c06a'], important: ['مهمة', '#5b8cff'], legendary: ['أسطورية', '#ff7a1c']};
  const KINDS = {item: 'هدية (أرتيكل)', pct: 'تخفيض %', points: 'نقاط', gift: 'مفاجأة', balance: 'رصيد (دينار)', none: 'لا شيء'};
  const MSG = {total_invalide: 'مجموع النسب لازم يكون 100% في كل عجلة', type_rarete_incoherent: '«لاشيء» لازم يمشي مع «لا شيء»', valeur_invalide: 'قيمة جائزة غالطة', nom_invalide: 'اسم جائزة غالط (1 حتى 30 حرف)',
    icone_invalide: 'أيقونة غالطة', chance_invalide: 'نسبة العجلة الإضافية من 0 حتى 100', duree_invalide: 'مدة الصلوحية من 1 حتى 365 يوم', pourcentage_invalide: 'نسبة ربح غالطة',
    deja_utilise: 'الهدية مستعملة من قبل', expire: 'الهدية انتهت صلوحيتها', introuvable: 'ما لقيناهاش', config_invalide: 'الإعدادات غالطة'};
  const errMsg = e => { const m = String((e && e.message) || e || ''); const k = Object.keys(MSG).find(x => m.indexOf(x) >= 0); return k ? MSG[k] : 'ما تمّتش العملية. عاود جرّب'; };
  const clone = o => JSON.parse(JSON.stringify(o));
  const el = (t, props, kids) => { const n = Object.assign(document.createElement(t), props || {}); (kids || []).forEach(k => n.append(k)); return n; };
  const CSS = `
#wlAdm{position:fixed;inset:0;z-index:90;background:var(--bg,#f5f0e8);overflow:auto;padding:calc(12px + env(safe-area-inset-top,0px)) 12px 40px;direction:rtl;text-align:start}
#wlAdm .in{max-width:620px;margin:0 auto}
#wlAdm h2{margin:6px 0 10px;color:var(--dark,#392518);font-size:20px}
#wlAdm .btn{width:auto;margin:0;padding:0 14px;min-height:42px;border-radius:12px;font-size:14px;line-height:1.2;cursor:pointer}
#wlAdm .btn.sq{width:42px;padding:0;font-size:18px;flex:none}
#wlAdm .hd{display:flex;align-items:center;gap:10px;margin:0 0 6px}
#wlAdm .hd h2{flex:1;margin:0}
#wlAdm .ar{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0;align-items:center}
#wlAdm .ar .grow{flex:1}
#wlAdm .box{background:#fff;border:1px solid var(--line,#e9dfd1);border-radius:14px;padding:10px;margin-bottom:10px}
#wlAdm label.f{display:flex;gap:8px;align-items:center;margin:6px 0;font-size:14px;flex-wrap:wrap}
#wlAdm input,#wlAdm select{border:1px solid var(--line,#e9dfd1);border-radius:9px;background:#fff;color:var(--ink,#30251b);font:inherit;font-size:14px;min-height:38px;padding:0 8px}
#wlAdm input.n{width:84px;text-align:center}
#wlAdm .tabs{display:flex;gap:6px;margin:8px 0}
#wlAdm .tabs button{flex:1;min-height:42px;border-radius:12px;border:1px solid var(--line,#e9dfd1);background:#faf5ec;font:inherit;font-weight:700;cursor:pointer}
#wlAdm .tabs button.on{background:var(--dark,#392518);color:#ffe5b7;border-color:var(--dark,#392518)}
#wlAdm .tot{padding:4px 12px;border-radius:20px;font-weight:800;background:#28784c;color:#fff;font-size:14px}
#wlAdm .tot.bad{background:#b9443b}
#wlAdm .rs{display:flex;flex-wrap:wrap;gap:6px;font-size:12px;margin-bottom:8px}
#wlAdm .rs span{padding:2px 10px;border-radius:12px;color:#fff;font-weight:700}
#wlAdm .row{background:#fff;border:1px solid var(--line,#e9dfd1);border-radius:14px;padding:8px;margin-bottom:8px;display:grid;grid-template-columns:26px 54px 1fr;gap:6px;align-items:center}
#wlAdm .row .r2{grid-column:1/-1;display:grid;grid-template-columns:1fr 1.2fr 1fr .8fr;gap:5px}
#wlAdm .row input,#wlAdm .row select{width:100%;min-width:0;padding:0 5px;font-size:13px}
#wlAdm .row b{text-align:center;color:var(--muted,#8b7b68)}
#wlAdm .l{font-size:11px;color:var(--muted,#8b7b68);display:block}
#wlAdm .err{background:#fdeceb;color:#b9443b;border-radius:10px;padding:8px 12px;margin-bottom:8px;font-weight:700}
#wlAdm .rw{background:#fff;border:1px solid var(--line,#e9dfd1);border-radius:14px;padding:12px;margin-bottom:10px;display:grid;grid-template-columns:46px 1fr auto;gap:6px 10px;align-items:start}
#wlAdm .rw .ic{font-size:34px;line-height:1.1;text-align:center}
#wlAdm .rw .mid{min-width:0;display:flex;flex-direction:column;gap:2px}
#wlAdm .rw .mid b{font-size:16px;color:var(--dark,#392518)}
#wlAdm .rw .who{font-size:14px;color:var(--ink,#30251b)}
#wlAdm .rw small{color:var(--muted,#8b7b68);font-size:12px}
#wlAdm .rw .full{grid-column:1/-1;margin-top:4px;width:100%}
#wlAdm .sum{display:flex;gap:8px;margin:6px 0}
#wlAdm .sum div{flex:1;background:#fff;border:1px solid var(--line,#e9dfd1);border-radius:12px;padding:8px;text-align:center;font-size:12px;color:var(--muted,#8b7b68)}
#wlAdm .sum b{display:block;font-size:20px;color:var(--dark,#392518)}
#wlAdm .chipr{display:inline-block;border-radius:10px;padding:2px 10px;font-size:12px;color:#fff;font-weight:700;white-space:nowrap}`;
  function css() { if (document.getElementById('wlAdmCss')) return; const s = document.createElement('style'); s.id = 'wlAdmCss'; s.textContent = CSS; document.head.appendChild(s); }
  const btn = (t, f, cls) => el('button', {className: 'btn ' + (cls || 'light'), textContent: t, onclick: f, type: 'button'});
  function shell(title) {
    css(); const old = document.getElementById('wlAdm'); if (old) old.remove();
    const root = el('div', {id: 'wlAdm'}), inn = el('div', {className: 'in'}); root.append(inn); document.body.appendChild(root);
    const close = () => root.remove(); inn.append(el('div', {className: 'hd'}, [el('h2', {textContent: title}), btn('✕', close, 'light sq')]));
    return {root, inn, close};
  }
  // القيمة في الواجهة ↔ في السيرفر (الرصيد : دينار ↔ مليم)
  const toUi = p => { const q = clone(p); if (q.kind === 'balance') q.val = (Number(q.val) || 0) / 1000; return q; };
  const toSrv = p => { const q = {i: String(p.i).trim(), t: String(p.t).trim(), p: Number(p.p) || 0, r: p.r, kind: p.kind};
    if (p.kind === 'none') q.val = ''; else if (p.kind === 'balance') q.val = Math.round(Number(p.val) * 1000);
    else if (p.kind === 'pct' || p.kind === 'points') q.val = Number(p.val); else q.val = String(p.val == null ? '' : p.val).trim(); return q; };
  const srv = cfg => { const o = clone(cfg); o.wheels.forEach(w => { w.prizes = w.prizes.map(toSrv); }); o.expire_days = Number(o.expire_days); o.chain = o.chain.map(Number); return o; };
  function validate(cfg) {
    const ex = Number(cfg.expire_days); if (!(Number.isInteger(ex) && ex >= 1 && ex <= 365)) return 'مدة الصلوحية من 1 حتى 365 يوم';
    for (const c of cfg.chain) if (!(c >= 0 && c <= 100)) return 'نسبة العجلة الإضافية من 0 حتى 100';
    for (let w = 0; w < 3; w++) {
      let tot = 0; const ps = cfg.wheels[w].prizes;
      for (let k = 0; k < ps.length; k++) {
        const p = ps[k], at = 'العجلة ' + (w + 1) + ' · القطعة ' + (k + 1) + ' : ';
        if (!p.t || p.t.length > 30) return at + 'اسم الجائزة (1 حتى 30 حرف)';
        if (!p.i || p.i.length > 8) return at + 'الأيقونة غالطة';
        if ((p.kind === 'none') !== (p.r === 'none')) return at + '«لاشيء» لازم يمشي مع «لا شيء»';
        if (!(p.p >= 0 && p.p <= 100)) return at + 'نسبة الربح من 0 حتى 100';
        if (p.kind === 'pct' && !(p.val >= 1 && p.val <= 100)) return at + 'نسبة التخفيض من 1 حتى 100';
        if (p.kind === 'points' && !(Number.isInteger(p.val) && p.val >= 1 && p.val <= 100000)) return at + 'عدد النقاط (عدد صحيح)';
        if (p.kind === 'balance' && !(Number.isInteger(p.val) && p.val >= 1 && p.val <= 1000000)) return at + 'قيمة الرصيد غالطة';
        if ((p.kind === 'item' || p.kind === 'gift') && String(p.val).length > 40) return at + 'الوصف طويل (40 حرف على الأكثر)';
        tot += p.p;
      }
      if (Math.abs(tot - 100) > 0.05) return 'مجموع نسب العجلة ' + (w + 1) + ' = ' + Math.round(tot * 10) / 10 + '% (لازم 100%)';
    }
    return '';
  }

  async function open() {
    const r = await sb().rpc('owner_wheel_get'); if (r.error) return tt('ما تحمّلتش إعدادات العجلة');
    const cfg = clone(r.data); cfg.wheels.forEach(w => { w.prizes = w.prizes.map(toUi); });
    let tab = 0, msg = '';
    const S = shell('🎡 عجلة الحظ');
    function render() {
      S.inn.querySelectorAll(':scope > .x').forEach(n => n.remove()); const add = n => { n.classList.add('x'); S.inn.append(n); };
      if (msg) add(el('div', {className: 'err', textContent: msg}));
      const en = el('input', {type: 'checkbox', checked: !!cfg.enabled, style: 'width:20px;height:20px'}); en.onchange = () => { cfg.enabled = en.checked; render(); };
      const ex = el('input', {type: 'number', className: 'n', min: 1, max: 365, value: cfg.expire_days}); ex.oninput = () => { cfg.expire_days = Number(ex.value); };
      const mkc = i => { const c = el('input', {type: 'number', className: 'n', min: 0, max: 100, step: 1, value: cfg.chain[i]}); c.oninput = () => { cfg.chain[i] = Number(c.value); }; return c; };
      add(el('div', {className: 'box'}, [
        el('label', {className: 'f'}, [en, cfg.enabled ? '🟢 العجلة تخدم للحرفاء' : '🔴 العجلة مسكّرة (الحرفاء ما يشوفوهاش)']),
        el('label', {className: 'f'}, ['⏳ صلوحية الهدايا بالأيام:', ex]),
        el('label', {className: 'f'}, ['🎡 حظ ظهور العجلة 2 بعد العجلة 1:', mkc(0), '%']),
        el('label', {className: 'f'}, ['🎡 حظ ظهور العجلة 3 بعد العجلة 2:', mkc(1), '%']),
        el('div', {className: 'l', textContent: 'الحريف يلعب مرة في النهار (بتوقيت تونس). العجلات الإضافية تظهر بالحظ المكتوب هنا.'})]));
      add(el('div', {className: 'tabs'}, NS.map((n, j) => el('button', {type: 'button', className: j === tab ? 'on' : '', textContent: 'العجلة ' + (j + 1) + ' (' + n + ')', onclick: () => { tab = j; msg = ''; render(); }}))));
      const ps = cfg.wheels[tab].prizes, tot = el('span', {className: 'tot'}), rs = el('div', {className: 'rs'});
      const upd = () => { const t = ps.reduce((a, p) => a + (Number(p.p) || 0), 0); tot.textContent = 'المجموع: ' + Math.round(t * 10) / 10 + '%'; tot.classList.toggle('bad', Math.abs(t - 100) > 0.05);
        rs.innerHTML = ''; Object.keys(RAR).forEach(k => { const s = ps.filter(p => p.r === k).reduce((a, p) => a + (Number(p.p) || 0), 0); rs.append(el('span', {textContent: RAR[k][0] + ' ' + Math.round(s * 10) / 10 + '%', style: 'background:' + RAR[k][1]})); }); };
      const equal = () => { const n = ps.length, base = Math.floor(1000 / n), rem = 1000 - base * n; ps.forEach((p, k) => { p.p = (base + (k < rem ? 1 : 0)) / 10; }); render(); };
      const norm = () => {   // يطبّع لـ 100 بالضبط (الباقي من التقريب يمشي لأكبر جائزة)
        const t = ps.reduce((a, p) => a + (Number(p.p) || 0), 0); if (!t) return equal();
        ps.forEach(p => { p.p = Math.round((Number(p.p) || 0) / t * 1000) / 10; });
        const d = Math.round((100 - ps.reduce((a, p) => a + p.p, 0)) * 10) / 10;
        if (d) { let m = 0; ps.forEach((p, i) => { if (p.p > ps[m].p) m = i; }); ps[m].p = Math.round((ps[m].p + d) * 10) / 10; }
        render(); };
      add(el('div', {className: 'ar'}, [tot, btn('طبّع لـ 100%', norm), btn('وزّع بالتساوي', equal)])); add(rs);
      ps.forEach((p, k) => {
        const ic = el('input', {value: p.i, maxLength: 8, style: 'text-align:center;font-size:20px'}); ic.oninput = () => { p.i = ic.value; };
        const tx = el('input', {value: p.t, maxLength: 30, placeholder: 'اسم الجائزة'}); tx.oninput = () => { p.t = tx.value; };
        const rsel = el('select'); Object.keys(RAR).forEach(x => rsel.append(el('option', {value: x, textContent: RAR[x][0], selected: p.r === x})));
        rsel.onchange = () => { p.r = rsel.value; if (p.r === 'none') { p.kind = 'none'; p.val = ''; } else if (p.kind === 'none') { p.kind = 'item'; p.val = ''; } render(); };
        const ksel = el('select'); Object.keys(KINDS).forEach(x => ksel.append(el('option', {value: x, textContent: KINDS[x], selected: p.kind === x})));
        ksel.onchange = () => { p.kind = ksel.value; if (p.kind === 'none') { p.r = 'none'; p.val = ''; } else if (p.r === 'none') p.r = 'common'; if (p.kind === 'pct' || p.kind === 'points' || p.kind === 'balance') p.val = ''; render(); };
        const ph = {pct: 'مثلا 10', points: 'عدد النقاط', balance: 'بالدينار', item: 'وصف (اختياري)', gift: 'وصف (اختياري)', none: '—'}[p.kind];
        const vl = el('input', {value: p.val == null ? '' : p.val, placeholder: ph, disabled: p.kind === 'none', inputMode: ['pct', 'points', 'balance'].includes(p.kind) ? 'decimal' : 'text'});
        vl.oninput = () => { p.val = ['pct', 'points', 'balance'].includes(p.kind) ? (vl.value === '' ? '' : Number(String(vl.value).replace(',', '.'))) : vl.value; };
        const pc = el('input', {type: 'number', min: 0, max: 100, step: .5, value: p.p}); pc.oninput = () => { p.p = pc.value === '' ? 0 : Number(pc.value); upd(); };
        const lab = (t, n) => el('div', {}, [el('span', {className: 'l', textContent: t}), n]);
        add(el('div', {className: 'row'}, [el('b', {textContent: k + 1}), ic, tx, el('div', {className: 'r2'}, [lab('النوع', rsel), lab('الجائزة', ksel), lab('القيمة', vl), lab('الربح %', pc)])]));
      });
      upd();
      add(el('div', {className: 'ar'}, [
        btn('💾 سجّل', async () => {
          const out = srv(cfg); msg = validate(out); if (msg) { render(); S.root.scrollTo({top: 0}); return; }
          const q = await sb().rpc('owner_wheel_set', {p: out}); if (q.error) { msg = errMsg(q.error); render(); S.root.scrollTo({top: 0}); return; }
          tt('✅ تسجّلت العجلة'); S.close();
        }, 'gold grow'),
        btn('👁️ معاينة', () => {
          const pv = srv(cfg), bad = validate(pv); if (bad) { msg = bad; render(); S.root.scrollTo({top: 0}); return; }
          if (window.AlmasWheel) window.AlmasWheel.preview({cfg: pv, lang: 'ar', logo: './icon-192.png'}); else tt('ملف العجلة ما تحمّلش');
        }), btn('إلغاء', S.close)]));
    }
    render();
  }

  async function rewards() {
    let all = false; const S = shell('🎁 هدايا العجلة');
    async function render() {
      S.inn.querySelectorAll(':scope > .x').forEach(n => n.remove()); const add = n => { n.classList.add('x'); S.inn.append(n); };
      const r = await sb().rpc('owner_wheel_rewards', {p_all: all}); if (r.error) return add(el('div', {className: 'err', textContent: 'ما تحمّلتش الهدايا'}));
      const L = r.data || [], wait = L.filter(x => x.status === 'new').length;
      add(el('div', {className: 'sum'}, [el('div', {}, [el('b', {textContent: wait}), 'تستنى الكاشير']), el('div', {}, [el('b', {textContent: L.length}), all ? 'الكل (آخر 200)' : 'الجديدة'])]));
      add(el('div', {className: 'ar'}, [btn(all ? '🔴 الجديدة كان' : '🗂️ الكل', () => { all = !all; render(); }, 'light grow'), btn('🔄 حدّث', render, 'light grow')]));
      if (!L.length) add(el('div', {className: 'box', textContent: all ? 'ما فما حتى هدية' : 'ما فما حتى هدية تستنى 👌', style: 'text-align:center'}));
      L.forEach(x => {
        const who = ((x.first_name || '') + ' ' + (x.last_name || '')).trim() || 'حريف', st = x.status;
        const stl = st === 'used' ? ['مستعملة', '#8b95b5'] : st === 'expired' ? ['منتهية', '#b9443b'] : ['جاهزة', '#28784c'];
        const kind = {item: 'هدية', pct: 'تخفيض ' + (x.val || '') + '%', gift: 'مفاجأة'}[x.kind] || x.kind, d = v => new Date(v).toLocaleDateString('fr-FR');
        const row = el('div', {className: 'rw'}, [el('div', {className: 'ic', textContent: x.i}),
          el('div', {className: 'mid'}, [el('b', {textContent: x.t}), el('span', {className: 'who', textContent: '👤 ' + who}), el('small', {textContent: '📞 ' + (x.phone || '—')}),
            el('small', {textContent: kind + ' · العجلة ' + x.level + ' · ' + d(x.at)}), x.until && st === 'new' ? el('small', {textContent: '⏳ تنتهي ' + d(x.until)}) : ''].filter(Boolean)),
          el('span', {className: 'chipr', textContent: stl[0], style: 'background:' + stl[1]})]);
        if (st === 'new') row.append(btn('✅ استعملت', async () => {
          if (typeof askConfirm === 'function' && !(await askConfirm('تأكيد الاستعمال', x.t + ' — ' + who + '\nهالهدية تتسجّل كمستعملة ولا ترجعش.', 'أكّد'))) return;
          const q = await sb().rpc('owner_wheel_use', {p_id: x.id}); tt(q.error ? errMsg(q.error) : '✅ تسجّلت'); render();
        }, 'gold full'));
        add(row);
      });
    }
    render();
  }
  window.almasWheelAdmin = {open, rewards};
})();
