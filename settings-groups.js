/* Almas — الإعدادات مرتّبة في 5 مجموعات مسكّرة (تتحل بالضغطة). ما تبدّل حتى وظيفة: نلمّو البطاقات الموجودة برك. */
(function () {
  const st = document.getElementById('settings');
  if (!st) return;
  const css = document.createElement('style');
  css.textContent = `
.sgrp{background:#fff;border:1px solid var(--line);border-radius:14px;margin-bottom:8px;overflow:hidden}
.sgrp>summary{list-style:none;display:flex;align-items:center;gap:8px;padding:13px 14px;font-weight:800;font-size:15px;color:var(--dark);cursor:pointer;min-height:48px}
.sgrp>summary::-webkit-details-marker{display:none}
.sgrp>summary::after{content:'▾';color:var(--muted);font-size:14px}
.sgrp[open]>summary::after{content:'▴'}
.sgrp>summary .sgn{flex:1}
.sgrp>summary .sgc{background:#efe5d7;border-radius:999px;padding:0 9px;font-size:12px;font-weight:700;min-width:22px;text-align:center}
.sgb{padding:0 8px 8px;border-top:1px solid var(--line)}
.sgb>.panel{margin:8px 0 0}
.sgrp.risk{border-color:var(--red)}
.sgrp.risk>summary{color:var(--red)}
.sgrp.risk>summary .sgc{background:#fdeceb}`;
  document.head.appendChild(css);

  const G = [
    { id: 'sgShop', ic: '🏪', t: 'المحل (اليومي)', m: ['shP', 'soP', 'tmP', 'prepP', 'hhP', 'ofP'] },
    { id: 'sgCust', ic: '🎁', t: 'الحرفاء والوفاء', m: ['lyP', 'gfP', 'pkP', 'ptP', 'whP', 'bdP', 'rtP'] },
    { id: 'sgTeam', ic: '👥', t: 'الفريق والكاسة', m: ['stP', 'shfP', '@المحل', '@الطواول', '@بداية اليوم', '@المخزون'] },
    { id: 'sgData', ic: '💾', t: 'الحساب والبيانات', m: ['@الحساب', '@البيانات', 'updPanel'] },
    { id: 'sgRisk', ic: '⚠️', t: 'منطقة الخطر', m: ['rkP'], risk: true }
  ];

  const byTitle = t => [...st.querySelectorAll('.panel')].find(p => { const s = p.querySelector(':scope > strong'); return s && s.textContent.trim() === t; });
  const find = k => (k[0] === '@' ? byTitle(k.slice(1)) : document.getElementById(k));

  function ensureRisk() {   // أزرار المسح تتفصل من بطاقة «البيانات» لبطاقة وحدها في «منطقة الخطر»
    if (document.getElementById('rkP')) return;
    const bt = [...st.querySelectorAll('button')].filter(b => /clearSales\(|resetAll\(/.test(b.getAttribute('onclick') || ''));
    if (!bt.length) return;
    const p = document.createElement('div');
    p.className = 'panel'; p.id = 'rkP';
    p.innerHTML = '<strong>مسح البيانات</strong><div class="mini" style="margin:6px 0">هاذم الأزرار يمسحو بيانات ما ترجعش. اعمل نسخة احتياطية قبل.</div>';
    bt.forEach(b => p.appendChild(b));
    st.appendChild(p);
  }

  function run() {
    ensureRisk();
    G.forEach(g => {
      let d = document.getElementById(g.id);
      if (!d) {
        d = document.createElement('details');
        d.id = g.id; d.className = 'sgrp' + (g.risk ? ' risk' : '');
        d.innerHTML = '<summary><span class="sgn">' + g.ic + ' ' + g.t + '</span><span class="sgc">0</span></summary><div class="sgb"></div>';
        const title = st.querySelector(':scope > .title');
        const gs = st.querySelectorAll(':scope > .sgrp');
        if (gs.length) gs[gs.length - 1].after(d); else if (title) title.after(d); else st.prepend(d);
      }
      const body = d.querySelector('.sgb');
      g.m.forEach(k => { const p = find(k); if (p && p.parentNode !== body) body.appendChild(p); });
      // الترتيب كيما في القايمة
      g.m.forEach(k => { const p = find(k); if (p && p.parentNode === body) body.appendChild(p); });
      const n = [...body.children].filter(p => !p.classList.contains('hide')).length;
      const c = d.querySelector('.sgc');
      if (c.textContent !== String(n)) c.textContent = n;
      if (d.hidden !== !n) d.hidden = !n;
    });
  }

  let tm = null;
  const later = () => { clearTimeout(tm); tm = setTimeout(run, 120); };
  new MutationObserver(later).observe(st, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  run();
  setInterval(run, 3000);   // أمان: كان بطاقة جات متأخّرة
})();
