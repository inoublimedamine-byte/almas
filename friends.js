/* Almas — 👥 الأصحاب : demande d'ami، رسائل، هدايا بين الحرفاء + بطاقة وفاء مصغّرة.
   يتحمّل في آخر menu.html (بعد السكريبت الرئيسي). */
(function () {
  const L2 = (ar, fr) => lang === 'fr' ? fr : ar;
  let lcOpen = false, data = null, badge = {unread: 0, incoming: 0}, chatTimer = 0;

  document.head.insertAdjacentHTML('beforeend', '<style>' +
    '.lchead{width:100%;display:flex;align-items:center;gap:8px;background:none;border:0;padding:2px 0;font:inherit;color:inherit;cursor:pointer;text-align:start;min-height:34px}' +
    '.lchead b{flex:1;min-width:0}.lchead .n{font-weight:800;color:var(--brown)}.lchead .g{color:var(--green);font-weight:800;font-size:12px}' +
    '.lchead .u{background:var(--red);color:#fff;border-radius:99px;padding:0 7px;font:800 11px/18px Cairo,sans-serif}' +
    '.lchead i{font-style:normal;transition:transform .2s}.lcard.open .lchead i{transform:rotate(180deg)}' +
    '.lcbody{display:none}.lcard.open .lcbody{display:block}' +
    '.frc{border:1px solid var(--gold);margin:6px 0;padding:8px}' +
    '.frg{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}' +
    '.frg button{position:relative;min-height:54px;border:1.5px solid var(--gold);border-radius:12px;background:#fff;color:var(--dark);font:800 11.5px/1.25 Cairo,sans-serif;padding:4px 2px;cursor:pointer}' +
    '.frg button span{display:block;font-size:19px;line-height:1.2}' +
    '.frg button b{position:absolute;top:-6px;inset-inline-end:-4px;min-width:19px;height:19px;border-radius:10px;background:#d33;color:#fff;font:800 11px/19px Cairo,sans-serif;padding:0 4px}' +
    '#pkw .fav{flex:0 0 42px;width:42px;height:42px;border-radius:50%;display:grid;place-items:center;background:#07193a;color:#ffe6a6;font:800 18px Cairo,sans-serif}' +
    '#pkw .finp{width:100%;box-sizing:border-box;border:1.5px solid #e1cfa6;border-radius:14px;padding:12px;font:inherit;background:#fff;color:#0b1a36;margin:6px 0}' +
    '#pkw .fmsgs{height:42vh;overflow:auto;display:flex;flex-direction:column;gap:6px;padding:8px 2px}' +
    '#pkw .fm{max-width:80%;padding:8px 12px;border-radius:16px;background:#fff;border:1px solid #ecdcb8;align-self:flex-start;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.5}' +
    '#pkw .fm.me{align-self:flex-end;background:#07193a;color:#fff3d6;border-color:#07193a}#pkw .fm small{display:block;font-size:10px;opacity:.65}' +
    '#pkw .fsend{display:flex;gap:6px;align-items:center}#pkw .fsend .finp{flex:1;min-width:0;margin:0}' +
    '#pkw .fpick{width:100%;text-align:start;font:inherit;color:inherit;cursor:pointer}' +
    'header.hasacct #hd{display:none}' +
    'html:has(#pkw),body:has(#pkw),html:has(#ofw),body:has(#ofw){overflow:hidden!important;overscroll-behavior:none}' +
    '#ofw{position:fixed;inset:0;z-index:70;background:rgba(4,21,58,.72);-webkit-backdrop-filter:blur(5px);backdrop-filter:blur(5px);display:grid;place-items:center;padding:18px;touch-action:none;animation:ofF .2s ease-out}' +
    '#ofw .ofc{width:100%;max-width:340px;box-sizing:border-box;text-align:center;background:linear-gradient(180deg,#fffaf0,#f7ecd3);color:#0b1a36;border:2px solid #e7bd62;border-radius:26px;padding:22px 18px 16px;box-shadow:0 20px 50px -12px rgba(0,0,0,.65);animation:ofP .28s cubic-bezier(.2,1.2,.4,1)}' +
    '#ofw .ofi{width:68px;height:68px;margin:-56px auto 8px;border-radius:50%;display:grid;place-items:center;font-size:34px;background:radial-gradient(circle at 30% 30%,#fff1c4,#dcaa49);border:3px solid #07193a;box-shadow:0 6px 16px rgba(0,0,0,.4)}' +
    '#ofw h3{margin:6px 0 4px;font:800 20px/1.35 Cairo,sans-serif;color:#07193a}' +
    '#ofw p{margin:4px 0 12px;font:600 15px/1.6 Cairo,sans-serif;color:#5b4a33;white-space:pre-line;overflow-wrap:anywhere}' +
    '#ofw button{display:block;width:100%;min-height:46px;margin-top:8px;border-radius:14px;font:800 16px Cairo,sans-serif;cursor:pointer}' +
    '#ofw .ofb{border:1.5px solid #fff1c4;background:linear-gradient(#ffe6a6,#dcaa49);color:#07193a;box-shadow:0 4px 10px -4px rgba(176,117,42,.7)}' +
    '#ofw .ofn{border:1.5px solid #e1cfa6;background:transparent;color:#5b4a33;font-weight:700;min-height:40px}' +
    '@keyframes ofF{from{opacity:0}to{opacity:1}}@keyframes ofP{from{transform:translateY(24px) scale(.94);opacity:0}to{transform:none;opacity:1}}' +
    '@media (prefers-reduced-motion:reduce){#ofw,#ofw .ofc{animation:none}}' +
    '#pkw{overscroll-behavior:contain;touch-action:none}' +
    '#pkw .pks{overscroll-behavior:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch;max-height:90vh;max-height:90dvh}' +
    '#acct{display:flex;align-items:center;gap:8px;box-sizing:border-box;width:100%;max-width:340px;margin:8px auto 0;padding:5px 8px;border:1.5px solid var(--gold);border-radius:14px;background:linear-gradient(160deg,#0f2b5f,#07193a);color:#fff;text-align:start}' +
    '#acct .aav{flex:0 0 30px;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 30% 30%,#fff1c4,#dcaa49);color:#07193a;font:800 15px/1 Cairo,sans-serif}' +
    '#acct .tx{flex:1;min-width:0}' +
    '#acct .nm{display:block;font:800 13px/1.3 Cairo,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#acct small{display:block;font:700 11.5px/1.2 Cairo,sans-serif;color:#ffe6a6;letter-spacing:.5px}' +
    '#acct button{flex:0 0 auto;min-height:30px;margin:0;padding:0 11px;border:1.5px solid #e7bd62;border-radius:999px;background:transparent;color:#ffe6a6;font:800 11.5px Cairo,sans-serif;cursor:pointer;white-space:nowrap}#acct button:active{background:#e7bd6233}' +
    '</style>');

  const plain = f => ((f && f.first || '') + ' ' + (f && f.last || '')).trim();
  const name = f => safe(plain(f));
  const av = f => '<div class="fav">' + safe(String(f.first || '?').charAt(0)) + '</div>';
  const errMsg = m => /deja_amis/.test(m) ? L2('إنتوما صحاب ديجا.', 'Vous êtes déjà amis.')
    : /demande_existante/.test(m) ? L2('فما طلب معلّق ديجا.', 'Une demande est déjà en attente.')
    : /pas_ami/.test(m) ? L2('ما عادكمش صحاب.', 'Vous n’êtes plus amis.')
    : /solde_insuffisant/.test(m) ? L2('رصيدك ما يكفيش.', 'Solde insuffisant.')
    : /aucune_carte/.test(m) ? L2('البطاقة هذي ما عادش صالحة.', 'Cette carte n’est plus valable.')
    : /trop_de_demandes/.test(m) ? L2('عندك برشة طلبات معلّقة.', 'Trop de demandes en attente.')
    : /trop_de_messages/.test(m) ? L2('استنى دقيقة قبل ما تبعث من جديد.', 'Patientez une minute avant de renvoyer.')
    : /montant_invalide/.test(m) ? L2('المبلغ لازم يكون بين 1 و100 دينار.', 'Le montant doit être entre 1 et 100 dinars.')
    : /donnees_invalides/.test(m) ? L2('تأكد من المعطيات: اسم ولقب (حرفين على الأقل)، نمرة من 8 أرقام، وكلمة سر 4 أحرف على الأقل.', 'Vérifiez les champs : nom, prénom, téléphone à 8 chiffres, mot de passe de 4 caractères minimum.')
    : /telephone_existe/.test(m) ? L2('النمرة هذي مستعملة عند حريف آخر.', 'Ce numéro est déjà utilisé.')
    : /anniversaire_indisponible/.test(m) ? L2('الهدية هذي ما عادش متاحة.', 'Ce cadeau n’est plus disponible.')
    : /recherche_invalide/.test(m) ? L2('اكتب الاسم واللقب برك.', 'Tapez seulement le nom et le prénom.')
    : /demande_introuvable|client_introuvable/.test(m) ? L2('الطلب ما عادش موجود.', 'Demande introuvable.')
    : packErr(m);
  const call = (fn, body) => rpc(fn, Object.assign({p_token: getTok()}, body || {}));
  const sorry = e => amsg({kind: 'sorry', msg: errMsg(String(e && e.message || ''))});
  const ask = (icon, msg) => amsg({kind: 'ask', icon, title: L2('تأكيد', 'Confirmer'), msg, yes: L2('إيه', 'Oui'), no: L2('لا', 'Non')});

  // ===== بطاقة الوفاء المصغّرة + كارطة الأصحاب =====

  // ===== بطاقة الحريف في الهيدر: الاسم + النمرة + Réglages =====
  function paintAcct() {
    const hdr = document.querySelector('header'), me = !bureau && appMode && cust && cust.me;
    let box = $('acct');
    if (!me) { if (box) box.remove(); if (hdr) hdr.classList.remove('hasacct'); return; }
    if (!hdr) return;
    const ph = String(me.phone || ''), html = '<span class="aav">' + safe(String(me.first || '?').charAt(0)) + '</span><div class="tx"><span class="nm">' + safe(plain(me)) + '</span>' + (ph ? '<small>' + safe(ph) + '</small>' : '') + '</div>'
      + '<button type="button" data-acset>⚙️ Réglages</button>';
    if (!box) { box = document.createElement('div'); box.id = 'acct'; const lg = hdr.querySelector('.logo'); if (lg) lg.after(box); else hdr.appendChild(box); }
    if (box.dataset.sig !== html) { box.dataset.sig = html; box.innerHTML = html; }
    hdr.classList.add('hasacct');
  }

  // ⚙️ Réglages : تبديل الاسم، النمرة، كلمة السر
  function openSettings() {
    const me = cust && cust.me; if (!me) return;
    const lab = t => '<div class="pksec">' + t + '</div>';
    const w = sheet('⚙️ Réglages',
      '<form autocomplete="off">'
      + lab(L2('الاسم', 'Prénom')) + '<input class="finp" name="f" maxlength="40" value="' + safe(me.first || '') + '">'
      + lab(L2('اللقب', 'Nom')) + '<input class="finp" name="l" maxlength="40" value="' + safe(me.last || '') + '">'
      + lab(L2('نمرة التلفون (8 أرقام)', 'Téléphone (8 chiffres)')) + '<input class="finp" name="p" inputmode="numeric" maxlength="12" dir="ltr" value="' + safe(me.phone || '') + '">'
      + lab(L2('كلمة سر جديدة (اختياري)', 'Nouveau mot de passe (facultatif)')) + '<input class="finp" name="n" type="password" autocomplete="new-password" minlength="4" maxlength="60">'
      + '<div class="pnote" data-need style="display:none">' + L2('باش تبدّل النمرة ولا كلمة السر، اكتب كلمة السر الحالية.', 'Pour changer le téléphone ou le mot de passe, saisissez le mot de passe actuel.') + '</div>'
      + '<input class="finp" name="o" type="password" autocomplete="current-password" maxlength="60" style="display:none" placeholder="' + L2('كلمة السر الحالية', 'Mot de passe actuel') + '">'
      + '<button type="submit" class="pb pw">' + L2('سجّل', 'Enregistrer') + '</button></form>'
      + '<button type="button" class="pl" data-out>🚪 ' + L2('اخرج من الحساب', 'Se déconnecter') + '</button>');
    w.querySelector('[data-out]').onclick = async () => {
      if (!(await ask('🚪', L2('تخرج من حسابك؟', 'Vous déconnecter ?')))) return;
      const a = document.createElement('a'); a.dataset.lo = ''; a.style.display = 'none'; document.body.appendChild(a); a.click();
    };
    const form = w.querySelector('form'), need = w.querySelector('[data-need]');
    const dg = v => String(v || '').replace(/\D/g, '').slice(-8);
    const sync = () => {
      const on = dg(form.p.value) !== dg(me.phone) || form.n.value.length > 0;
      need.style.display = form.o.style.display = on ? '' : 'none';
    };
    form.p.oninput = form.n.oninput = sync;
    form.onsubmit = async e => {
      e.preventDefault();
      const b = form.querySelector('button'); if (b.disabled) return;
      const ph = dg(form.p.value);
      b.disabled = true;
      try {
        const r = await call('customer_update_profile', {p_first: form.f.value.trim(), p_last: form.l.value.trim(), p_phone: ph, p_old: form.o.value || null, p_new: form.n.value || null});
        if (!r || !r.ok) {
          b.disabled = false;
          return amsg({kind: 'sorry', msg: r && r.err === 'locked' ? L2('الحساب مسكّر 5 دقايق، عاود بعد.', 'Compte bloqué 5 minutes, réessayez plus tard.') : L2('كلمة السر الحالية غالطة.', 'Mot de passe actuel incorrect.')});
        }
        try { localStorage.setItem('almas_cust_ph', ph); } catch (_) {}
        w.remove(); await loadMe(); paintCard(); paintAcct();
        amsg({kind: 'ok', icon: '✅', msg: L2('معطياتك تبدّلت ✅', 'Vos informations ont été mises à jour ✅')});
      } catch (er) { b.disabled = false; sorry(er); }
    };
  }

  // يزيد كارطة الأصحاب + يصغّر بطاقة الوفاء. idempotent: يتعاود في أي وقت من غير ما يتكرّر.
  function decorate() {
    paintAcct();
    const me = !bureau && cust && cust.me; if (!me) return;
    ['lcM', 'lcO'].forEach(id => {
      const root = $(id), card = root && root.querySelector('.lcard');
      if (!card || card.dataset.fr || !card.querySelector('.lhead')) return;
      card.dataset.fr = '1';
      const body = document.createElement('div'); body.className = 'lcbody';
      while (card.firstChild) body.appendChild(card.firstChild);
      const title = body.querySelector('.lhead > b'); if (title) title.remove();
      const n = Math.min(10, Number(me.stamps) || 0), un = Number(me.unread) || 0;
      card.classList.toggle('open', lcOpen);
      card.insertAdjacentHTML('afterbegin', '<button type="button" class="lchead" data-lc aria-expanded="' + lcOpen + '"><b>🎁 ' + t('loyalTitle') + '</b>'
        + (me.balance > 0 ? '<span class="g">' + money(me.balance) + '</span>' : '') + '<span class="n" dir="ltr">' + n + '/10</span>'
        + (un ? '<span class="u">' + un + '</span>' : '') + '<i>▾</i></button>');
      card.appendChild(body);
      card.insertAdjacentHTML('afterend', friendsCard());
    });
  }
  const paintCard0 = paintCard;
  paintCard = function () { paintCard0.apply(this, arguments); decorate(); };
  // menu.html يستعمل loadMe().then(paintCard) وقت التحميل (قبل friends.js) = مرجع قديم يمسح الكارطة.
  // المراقب هذا يرجّعها في كل مرة تتبدّل lcM / lcO مهما كان شكون رسمها.
  const mo = new MutationObserver(decorate);
  ['lcM', 'lcO'].forEach(id => { const r = $(id); if (r) mo.observe(r, {childList: true}); });
  function friendsCard() {
    const b = (act, ic, ar, fr, n) => '<button type="button" data-fr="' + act + '"><span>' + ic + '</span>' + L2(ar, fr) + (n ? '<b>' + n + '</b>' : '') + '</button>';
    return '<div class="box frc"><div class="frg">'
      + b('list', '👥', 'أصحابي', 'Mes amis', badge.incoming)
      + b('search', '🔎', 'لوّج وزيد صاحب', 'Ajouter un ami')
      + b('chat', '💬', 'رسائل', 'Messages', badge.unread)
      + b('cups', '☕', 'اعزم صاحبك', 'Offrir un café')
      + b('money', '💵', 'خلّص عليه', 'Lui payer')
      + b('pack', '🎟️', 'اشريلو بطاقة', 'Offrir une carte')
      + '</div></div>';
  }
  async function loadBadge() {
    if (bureau || !getTok() || !(cust && cust.me) || document.hidden) return;
    try {
      const r = await call('friend_badge');
      if (r.unread !== badge.unread || r.incoming !== badge.incoming) { badge = r; paintCard(); }
    } catch (_) {}
  }

  // ===== النافذة =====
  function sheet(title, html) {
    const old = $('pkw'), top = old && old.dataset.sh === title ? old.firstChild.scrollTop : 0;
    if (old) old.remove();
    clearInterval(chatTimer);
    const w = document.createElement('div'); w.id = 'pkw'; w.dataset.sh = title;
    w.innerHTML = '<div class="pks" role="dialog" aria-modal="true"><div class="pkh"><small>A L M A S</small><h3>' + title + '</h3><button type="button" class="pkx" data-x aria-label="close">✕</button></div>'
      + html + '<button type="button" class="pl" data-x>' + L2('سكّر', 'Fermer') + '</button></div>';
    document.body.appendChild(w);
    if (old) { w.style.animation = w.firstChild.style.animation = 'none'; w.firstChild.scrollTop = top; }
    w.addEventListener('click', e => { if (e.target === w || e.target.closest('[data-x]')) { clearInterval(chatTimer); w.remove(); loadBadge(); } });
    return w;
  }
  const empty = (ic, msg) => '<div class="pempty">' + ic + '<br>' + msg + '</div>';
  const row = (f, sub, right) => '<div class="po">' + av(f) + '<div class="po-m"><b>' + name(f) + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div><div class="po-r">' + (right || '') + '</div></div>';
  const btn = (attr, label) => '<button type="button" class="pb" ' + attr + '>' + label + '</button>';

  async function loadList() {
    try { data = await call('friend_list'); } catch (e) { sorry(e); return null; }
    const n = {unread: data.friends.reduce((s, f) => s + f.unread, 0), incoming: data.incoming.length};
    if (n.unread !== badge.unread || n.incoming !== badge.incoming) { badge = n; paintCard(); }
    return data;
  }

  // 👥 أصحابي
  async function openList() {
    const d = await loadList(); if (!d) return;
    let h = '';
    if (d.incoming.length) h += '<div class="pksec">' + L2('طلبات جاوك', 'Demandes reçues') + '</div>'
      + d.incoming.map(f => row(f, '', btn('data-yes="' + f.req + '"', L2('اقبل', 'Accepter')) + '<button type="button" class="pl" data-no="' + f.req + '">' + L2('لا', 'Refuser') + '</button>')).join('');
    h += '<div class="pksec">' + L2('أصحابي', 'Mes amis') + '</div>';
    h += d.friends.length ? d.friends.map(f => row(f, '', btn('data-open="' + f.id + '"', '💬' + (f.unread ? ' ' + f.unread : '')) + '<button type="button" class="pl" data-del="' + f.id + '">' + L2('نحّيه', 'Retirer') + '</button>')).join('')
      : empty('👥', L2('مازال ما عندك حتى صاحب.', 'Vous n’avez pas encore d’amis.')) + btn('data-go style="width:100%"', '🔎 ' + L2('لوّج على صاحبك', 'Chercher un ami'));
    if (d.outgoing.length) h += '<div class="pksec">' + L2('طلبات بعثتهم', 'Demandes envoyées') + '</div>'
      + d.outgoing.map(f => row(f, '⏳ ' + L2('يستنى', 'En attente'), '<button type="button" class="pl" data-undo="' + f.id + '">' + L2('إلغاء', 'Annuler') + '</button>')).join('');
    if (d.gifts_pending.length) h += '<div class="pksec">' + L2('هدايا تستنى الخلاص', 'Cadeaux à payer') + '</div>'
      + d.gifts_pending.map(g => row(g, safe(g.icon) + ' ' + safe(g.label) + ' · ' + money(g.price) + '<br>' + L2('امشي للكاسة وخلّص', 'Payez à la caisse'), '<button type="button" class="pl" data-gc="' + g.id + '">' + L2('إلغاء', 'Annuler') + '</button>')).join('');
    const w = sheet('👥 ' + L2('أصحابي', 'Mes amis'), h);
    w.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      const s = b.dataset;
      if ('go' in s) return openSearch();
      if (s.open) return openChat(d.friends.find(f => f.id === s.open));
      let job;
      if (s.yes) job = ['friend_respond', {p_id: s.yes, p_accept: true}];
      else if (s.no) job = ['friend_respond', {p_id: s.no, p_accept: false}];
      else if (s.undo) job = ['friend_remove', {p_friend: s.undo}];
      else if (s.gc) job = ['friend_cancel_gift', {p_id: s.gc}];
      else if (s.del) {
        const f = d.friends.find(x => x.id === s.del);
        if (!(await ask('👥', L2('تنحّي ' + plain(f) + ' من صحابك؟', 'Retirer ' + plain(f) + ' de vos amis ?')))) return;
        job = ['friend_remove', {p_friend: s.del}];
      } else return;
      b.disabled = true;
      try { await call(job[0], job[1]); } catch (er) { await sorry(er); }
      openList();
    });
  }

  // 🔎 لوّج وابعث demande d'ami
  function openSearch() {
    const w = sheet('🔎 ' + L2('لوّج على صاحبك', 'Chercher un ami'),
      '<form><input class="finp" name="q" maxlength="60" autocomplete="off" placeholder="' + L2('الاسم ولا اللقب ولا الزوز', 'Prénom, nom ou les deux') + '"><button type="submit" class="pb pw">' + L2('لوّج', 'Chercher') + '</button></form>'
      + '<div data-res><div class="pnote">' + L2('اكتب على الأقل 3 حروف، كيف ما سجّل بيهم صاحبك.', 'Au moins 3 lettres, comme votre ami s’est inscrit.') + '</div></div>');
    const box = w.querySelector('[data-res]'), form = w.querySelector('form');
    let list = [], seq = 0;
    const paint = () => {
      box.innerHTML = list.length ? list.map(f => row(f, '',
        f.rel === 'friends' ? '<small>✅ ' + L2('صاحبك', 'Ami') + '</small>'
          : f.rel === 'sent' ? '<small>⏳ ' + L2('تبعث', 'Envoyée') + '</small>'
          : btn('data-add="' + f.id + '"', f.rel === 'received' ? L2('اقبل', 'Accepter') : '📨 ' + L2('ابعث', 'Inviter')))).join('')
        : empty('🔎', L2('ما لقينا حتى حد بالاسم هذا.', 'Aucun résultat.'));
    };
    form.onsubmit = async e => {
      e.preventDefault();
      const q = form.q.value.trim(), mine = ++seq;
      if (q.length < 3) { box.innerHTML = '<div class="pnote">' + L2('اكتب على الأقل 3 حروف.', 'Au moins 3 lettres.') + '</div>'; return; }
      box.innerHTML = '<div class="pnote">⏳</div>';
      try { const r = await call('friend_search', {p_q: q}); if (mine !== seq) return; list = r || []; paint(); }
      catch (er) { box.innerHTML = ''; sorry(er); }
    };
    box.addEventListener('click', async e => {
      const b = e.target.closest('[data-add]'); if (!b || b.disabled) return;
      b.disabled = true;
      try {
        const r = await call('friend_request', {p_to: b.dataset.add});
        const f = list.find(x => x.id === b.dataset.add); f.rel = r.status === 'accepted' ? 'friends' : 'sent'; paint();
      } catch (er) { b.disabled = false; sorry(er); }
    });
    form.q.focus();
  }

  // اختيار صاحب (رسائل / هدايا)
  async function pickFriend(title, next) {
    const d = await loadList(); if (!d) return;
    const h = d.friends.length ? '<div class="pksec">' + L2('اختار صاحبك', 'Choisissez un ami') + '</div>' + d.friends.map(f =>
      '<button type="button" class="po fpick" data-f="' + f.id + '">' + av(f) + '<span class="po-m"><b>' + name(f) + '</b>' + (next === openChat && f.last_msg ? '<small>' + safe(f.last_msg.slice(0, 40)) + '</small>' : '') + '</span>'
      + (next === openChat && f.unread ? '<span class="po-save">' + f.unread + '</span>' : '') + '</button>').join('')
      : empty('👥', L2('لازمك صاحب الأول.', 'Ajoutez d’abord un ami.')) + btn('data-go style="width:100%"', '🔎 ' + L2('لوّج على صاحبك', 'Chercher un ami'));
    const w = sheet(title, h);
    w.addEventListener('click', e => {
      if (e.target.closest('[data-go]')) return openSearch();
      const b = e.target.closest('[data-f]'); if (b) next(d.friends.find(f => f.id === b.dataset.f));
    });
  }

  // 💬 رسائل
  function openChat(f) {
    if (!f) return;
    const w = sheet('💬 ' + name(f), '<div class="fmsgs"><div class="pnote">⏳</div></div><form class="fsend"><input class="finp" name="m" maxlength="500" autocomplete="off" placeholder="' + L2('اكتب رسالة…', 'Votre message…') + '"><button type="submit" class="pb">' + L2('ابعث', 'Envoyer') + '</button></form>');
    const box = w.querySelector('.fmsgs'), form = w.querySelector('form');
    let sig = null, busy = false;
    const load = async () => {
      if (!w.isConnected) return clearInterval(chatTimer);
      if (busy || document.hidden) return;
      busy = true;
      try {
        const m = (await call('friend_thread', {p_friend: f.id, p_after: 0})).msgs, s = JSON.stringify(m);
        if (s !== sig) {
          const bottom = sig === null || box.scrollHeight - box.scrollTop - box.clientHeight < 60;
          sig = s;
          box.innerHTML = m.length ? m.map(x => '<div class="fm' + (x.mine ? ' me' : '') + '">' + safe(x.body) + '<small>' + new Date(x.at).toLocaleTimeString('fr-FR', {hour: '2-digit', minute: '2-digit'}) + (x.mine ? (x.seen ? ' ✓✓' : ' ✓') : '') + '</small></div>').join('')
            : empty('💬', L2('ابدا الحكاية 👋', 'Dites bonjour 👋'));
          if (bottom) box.scrollTop = box.scrollHeight;
        }
      } catch (er) { if (/pas_ami|session_invalide/.test(er.message)) { clearInterval(chatTimer); w.remove(); sorry(er); } }
      busy = false;
    };
    form.onsubmit = async e => {
      e.preventDefault();
      const text = form.m.value.trim(), b = form.querySelector('button'); if (!text || b.disabled) return;
      b.disabled = true;
      try { await call('friend_send_message', {p_friend: f.id, p_body: text}); form.m.value = ''; sig = null; await load(); }
      catch (er) { sorry(er); }
      b.disabled = false;
    };
    load(); chatTimer = setInterval(load, 4000);
  }

  // بعد هدية : نحدّثو الرصيد والبطاقات
  async function after(msg) {
    const w = $('pkw'); if (w) w.remove();
    await loadMe(); paintCard(); refresh();
    return amsg({kind: 'ok', icon: '🎁', msg});
  }
  const paidMsg = (r, f) => r.mode === 'pending'
    ? L2('الطلب تبعث ✅\nامشي للكاسة وخلّص، وهديتك توصل لـ ' + plain(f) + '.', 'Demande envoyée ✅\nPayez à la caisse et ' + plain(f) + ' recevra votre cadeau.')
    : L2('هديتك وصلت لـ ' + plain(f) + ' ✅', plain(f) + ' a reçu votre cadeau ✅');
  const payBtns = price => {
    const bal = Number(cust && cust.me && cust.me.balance) || 0;
    return '<div class="pksec">' + L2('كيفاش تخلّص؟', 'Paiement') + '</div>'
      + '<button type="button" class="pb pw" data-pay="balance"' + (price > 0 && price <= bal || price === 0 ? '' : ' disabled') + '>🎁 ' + L2('من رصيدي', 'Avec mon solde') + ' (' + money(bal) + ')</button>'
      + '<button type="button" class="pl" data-pay="cashier"' + (price === null ? ' disabled' : '') + '>🏧 ' + L2('نخلّص في الكاسة', 'Payer à la caisse') + '</button>';
  };

  // ☕ اعزم صاحبك من بطاقتك
  async function giftCups(f) {
    await loadMe();
    const packs = (cust && cust.packs) || [], qty = {};
    const draw = () => {
      const h = '<div class="pwait"><span>☕</span><div>' + L2('اعطي ' + safe(plain(f)) + ' وحدات من بطاقتك.', 'Offrez à ' + safe(plain(f)) + ' des unités de votre carte.') + '</div></div>'
        + (packs.length ? packs.map(p => {
          const n = qty[p.id] = Math.min(qty[p.id] || 1, Math.min(p.left, 20));
          return '<div class="po"><div class="po-ic">' + safe(p.icon || '☕') + '</div><div class="po-m"><b>' + safe(p.label) + '</b><small>' + L2('عندك ', 'Solde : ') + p.left + '</small></div>'
            + '<div class="po-r"><div class="pq" dir="ltr"><button type="button" data-m="' + p.id + '">−</button><strong>' + n + '</strong><button type="button" data-p="' + p.id + '">+</button></div>' + btn('data-send="' + p.id + '"', L2('اعزمو', 'Offrir')) + '</div></div>';
        }).join('') : empty('🎟️', L2('ما عندك حتى بطاقة. اشري بطاقة، ولا «اشريلو بطاقة».', 'Vous n’avez pas de carte.')) + btn('data-buy style="width:100%"', '🎟️ ' + L2('اشريلو بطاقة', 'Lui offrir une carte')));
      const w = sheet('☕ ' + L2('اعزم صاحبك', 'Offrir un café'), h);
      w.addEventListener('click', async e => {
        const b = e.target.closest('button'); if (!b || b.disabled) return;
        const s = b.dataset;
        if ('buy' in s) return giftPack(f);
        if (s.m) { qty[s.m] = Math.max(1, qty[s.m] - 1); return draw(); }
        if (s.p) { qty[s.p] = qty[s.p] + 1; return draw(); }
        if (!s.send) return;
        const p = packs.find(x => String(x.id) === s.send), n = qty[p.id];
        b.disabled = true;
        if (!(await ask(p.icon || '☕', L2('تعطي ' + n + ' ' + p.label + ' لـ ' + plain(f) + '؟', 'Offrir ' + n + ' ' + p.label + ' à ' + plain(f) + ' ?')))) { b.disabled = false; return; }
        try { await call('friend_gift_cups', {p_friend: f.id, p_pack: p.id, p_units: n}); }
        catch (er) { await sorry(er); return giftCups(f); }
        usePk = {}; pkAsked = '';
        after(paidMsg({mode: 'done'}, f));
      });
    };
    draw();
  }

  // 💵 خلّص عليه (رصيد)
  async function giftMoney(f) {
    await loadMe();
    const w = sheet('💵 ' + L2('خلّص على صاحبك', 'Payer pour un ami'),
      '<div class="pwait"><span>💵</span><div>' + L2('المبلغ يتزاد في رصيد ' + safe(plain(f)) + ' ويستعملو في أي كوموند.', safe(plain(f)) + ' reçoit ce montant en solde, utilisable sur toute commande.') + '</div></div>'
      + '<div style="display:flex;gap:6px">' + [3, 5, 10, 20].map(v => '<button type="button" class="pl" data-v="' + v + '">' + v + '</button>').join('') + '</div>'
      + '<input class="finp" inputmode="decimal" data-amt placeholder="' + L2('المبلغ بالدينار (1 → 100)', 'Montant en dinars (1 → 100)') + '"><div data-paybox></div>');
    const inp = w.querySelector('[data-amt]'), box = w.querySelector('[data-paybox]');
    const mm = () => { const v = Math.round(Number(inp.value.trim().replace(',', '.')) * 1000); return v >= 1000 && v <= 100000 ? v : null; };
    const upd = () => { box.innerHTML = payBtns(mm()); };
    inp.oninput = upd; upd();
    w.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.v) { inp.value = b.dataset.v; return upd(); }
      const pay = b.dataset.pay, a = mm(); if (!pay || !a) return;
      b.disabled = true;
      if (!(await ask('💵', L2('تخلّص ' + money(a) + ' على ' + plain(f) + (pay === 'balance' ? ' من رصيدك؟' : ' في الكاسة؟'), money(a) + ' pour ' + plain(f) + (pay === 'balance' ? ' avec votre solde ?' : ', à payer à la caisse ?'))))) { b.disabled = false; return; }
      let r;
      try { r = await call('friend_gift_balance', {p_friend: f.id, p_amount: a, p_pay: pay}); }
      catch (er) { b.disabled = false; return sorry(er); }
      useBal = false; after(paidMsg(r, f));
    });
  }

  // 🎟️ اشريلو بطاقة
  async function giftPack(f) {
    await loadMe();
    let offers;
    try { offers = await rpc('customer_pack_offers', {}) || []; } catch (e) { return sorry(e); }
    const w = sheet('🎟️ ' + L2('اشريلو بطاقة', 'Offrir une carte'),
      '<div class="pwait"><span>🎁</span><div>' + L2('هدية لـ ', 'Cadeau pour ') + name(f) + '</div></div>'
      + (offers.length ? offers.map(o => '<button type="button" class="po fpick" data-o="' + o.id + '"><span class="po-ic">' + safe(o.icon || '☕') + '</span><span class="po-m"><b>' + o.cups + ' ' + safe(o.label) + '</b>' + (o.valid_days ? '<small>⏳ ' + L2('صالحة ' + o.valid_days + ' يوم', 'Valable ' + o.valid_days + ' jours') + '</small>' : '') + '</span><span class="po-save">' + money(o.price) + '</span></button>').join('') + '<div data-paybox></div>'
        : empty('🎟️', L2('ما فما حتى بطاقة معروضة توّا.', 'Aucune carte disponible.'))));
    let sel = null;
    w.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.o) {
        sel = offers.find(o => String(o.id) === b.dataset.o);
        w.querySelectorAll('[data-o]').forEach(x => x.classList.toggle('best', x === b));
        const box = w.querySelector('[data-paybox]'); box.innerHTML = payBtns(Number(sel.price)); box.scrollIntoView({block: 'nearest'});
        return;
      }
      const pay = b.dataset.pay; if (!pay || !sel) return;
      b.disabled = true;
      const what = sel.cups + ' ' + sel.label + ' (' + money(sel.price) + ')';
      if (!(await ask(sel.icon || '🎟️', L2('تشري ' + what + ' لـ ' + plain(f) + (pay === 'balance' ? ' من رصيدك؟' : ' وتخلّص في الكاسة؟'), what + ' pour ' + plain(f) + (pay === 'balance' ? ' avec votre solde ?' : ', à payer à la caisse ?'))))) { b.disabled = false; return; }
      let r;
      try { r = await call('friend_gift_buy', {p_friend: f.id, p_offer: sel.id, p_pay: pay}); }
      catch (er) { b.disabled = false; return sorry(er); }
      useBal = false; after(paidMsg(r, f));
    });
  }


  // ===== 🎂 هدية عيد الميلاد + 📣 عروض اليوم : نوافذ عايمة وقت يحل الحريف المينيو =====
  function popup(o) {
    return new Promise(res => {
      const w = document.createElement('div'); w.id = 'ofw';
      w.innerHTML = '<div class="ofc" role="dialog" aria-modal="true"><div class="ofi">' + safe(o.icon) + '</div><h3>' + safe(o.title) + '</h3>'
        + (o.body ? '<p>' + safe(o.body) + '</p>' : '') + '<button type="button" class="ofb" data-y>' + safe(o.btn) + '</button>'
        + (o.no ? '<button type="button" class="ofn" data-n>' + safe(o.no) + '</button>' : '') + '</div>';
      document.body.appendChild(w);
      const done = v => { w.remove(); res(v); };
      w.addEventListener('click', e => { if (e.target.closest('[data-y]')) done(true); else if (e.target === w || e.target.closest('[data-n]')) done(false); });
    });
  }
  const dayKey = () => new Date().toLocaleDateString('en-CA');
  const seenGet = () => { try { return JSON.parse(localStorage.getItem('almas_offer_seen') || '{}'); } catch (_) { return {}; } };
  const seenSet = o => { try { const k = dayKey(), n = {}; Object.keys(o).forEach(i => { if (o[i] === k) n[i] = k; }); localStorage.setItem('almas_offer_seen', JSON.stringify(n)); } catch (_) {} };
  let welcomed = false;
  async function welcome(tries) {
    if (welcomed || bureau) return;
    if (document.hidden || document.querySelector('.mwrap,#pkw,#ofw')) { if ((tries || 0) < 25) setTimeout(() => welcome((tries || 0) + 1), 1500); return; }
    welcomed = true;
    if (getTok() && cust && cust.me) {
      try {
        const b = await call('customer_birthday_check');
        if (b && b.eligible) {
          const ok = await popup({icon: '🎂', title: L2('عيد ميلاد سعيد ' + plain(cust.me) + ' 🎉', 'Joyeux anniversaire ' + plain(cust.me) + ' 🎉'),
            body: b.message || L2('عندنا هدية ليك: ' + money(b.amount) + ' في رصيدك، تستعملها في أي كوموند خلال ' + (b.valid_days || 7) + ' أيام.', 'Un cadeau vous attend : ' + money(b.amount) + ' sur votre solde, utilisable pendant ' + (b.valid_days || 7) + ' jours.'),
            btn: '🎁 ' + L2('هزّ هديتك', 'Récupérer mon cadeau'), no: L2('بعد', 'Plus tard')});
          if (ok) {
            try { await call('customer_birthday_claim'); await loadMe(); paintCard(); amsg({kind: 'ok', icon: '🎂', msg: L2('الهدية تزادت في رصيدك ✅', 'Cadeau ajouté à votre solde ✅')}); }
            catch (er) { sorry(er); }
          }
        }
      } catch (_) {}
    }
    try {
      const offers = (await rpc('customer_offers_get', {})) || [], seen = seenGet(), k = dayKey();
      for (const o of offers) {
        if (seen[o.id] === k) continue;
        seen[o.id] = k; seenSet(seen);
        await popup({icon: o.icon || '🎉', title: o.title, body: o.body, btn: L2('تمام 👍', 'Super 👍')});
      }
    } catch (_) {}
  }
  { let n = 0; const t = setInterval(() => { n++; if (getTok() && !(cust && cust.me) && n < 8) return; clearInterval(t); welcome(0); }, 1000); }

  document.addEventListener('click', e => {
    if (e.target.closest('[data-lc]')) { lcOpen = !lcOpen; return paintCard(); }
    if (e.target.closest('#bLoy') && getTok()) { lcOpen = true; if (cust && cust.me) paintCard(); return; }   // « كارت الوفاء » يحلّها
    if (e.target.closest('[data-acset]') && getTok()) return openSettings();
    const b = e.target.closest('[data-fr]'); if (!b || !b.closest('.frc') || !getTok()) return;
    const a = b.dataset.fr;
    if (a === 'list') openList();
    else if (a === 'search') openSearch();
    else if (a === 'chat') pickFriend('💬 ' + L2('رسائل', 'Messages'), openChat);
    else if (a === 'cups') pickFriend('☕ ' + L2('اعزم صاحبك', 'Offrir un café'), giftCups);
    else if (a === 'money') pickFriend('💵 ' + L2('خلّص عليه', 'Payer pour un ami'), giftMoney);
    else if (a === 'pack') pickFriend('🎟️ ' + L2('اشريلو بطاقة', 'Offrir une carte'), giftPack);
  });
  setInterval(loadBadge, 20000);
  setTimeout(loadBadge, 3000);
  if (cust && cust.me) paintCard();
})();
