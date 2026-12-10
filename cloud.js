/* Almas — liaison Supabase (chargé APRÈS le script principal de index.html) */
(function () {
  // ===== À CONFIGURER (mêmes valeurs que dans menu.html) =====
  const SB_URL = 'https://rxgjfaolfznnvkqzounv.supabase.co';
  const SB_KEY = 'sb_publishable__mkqYHMSQgU0JDZH5PahKw_ugMLqOLz'; // clé "anon" uniquement
  // ===========================================================
  if (!window.supabase || SB_KEY.indexOf('VOTRE') === 0) return; // pas configuré : l'app reste 100 % locale

  // --- Stockage de la session : IndexedDB (pas limité comme localStorage, que les photos de l'app peuvent remplir)
  //     + copie dans localStorage quand c'est possible. Une session déjà enregistrée dans localStorage est reprise. ---
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (_) {}
  const idb = (() => {
    let p;
    const open = () => p || (p = new Promise((res, rej) => {
      const r = indexedDB.open('almas_cloud', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }));
    const tx = (mode, fn) => open().then(d => new Promise((res, rej) => {
      const t = d.transaction('kv', mode), q = fn(t.objectStore('kv'));
      t.oncomplete = () => res(q.result); t.onerror = t.onabort = () => rej(t.error);
    }));
    return { get: k => tx('readonly', s => s.get(k)), set: (k, v) => tx('readwrite', s => s.put(v, k)), del: k => tx('readwrite', s => s.delete(k)) };
  })();
  const store = {
    async getItem(k) {
      try { const v = await idb.get(k); if (v != null) return v; } catch (_) {}
      try { return localStorage.getItem(k); } catch (_) { return null; }
    },
    async setItem(k, v) {
      try { await idb.set(k, v); } catch (_) {}
      try { localStorage.setItem(k, v); } catch (_) {}
    },
    async removeItem(k) {
      try { await idb.del(k); } catch (_) {}
      try { localStorage.removeItem(k); } catch (_) {}
    }
  };

  const sb = supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true, storage: store, lock: (n, t, fn) => fn() } }); // lock : évite le blocage au démarrage si l'ancienne page a gardé le verrou
  window.almasSb = sb;   // utilisé par plan.js (noms de tables → Supabase)
  const $ = id => document.getElementById(id);
  let user = null, ch = null, lastSig = '', timer = null, ac;

  // --- Son + vibration (le navigateur exige un premier clic pour autoriser le son) ---
  document.addEventListener('click', () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) {} }, { once: true });
  const beep = () => {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      [880, 1175].forEach((f, i) => {
        const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .2;
        o.frequency.value = f; o.connect(g); g.connect(ac.destination);
        g.gain.setValueAtTime(.25, t); g.gain.exponentialRampToValueAtTime(.001, t + .18);
        o.start(t); o.stop(t + .19);
      });
      if (navigator.vibrate) navigator.vibrate(200);
    } catch (e) {}
  };

  // --- Sonnerie des commandes QR : bell.mp3 (cloche de boxe). Débloquée au premier clic ; sinon bip de secours ---
  const bell = new Audio('bell.mp3'); bell.preload = 'auto';
  document.addEventListener('click', () => { try { bell.muted = true; const pr = bell.play(); if (pr && pr.then) pr.then(() => { bell.pause(); bell.currentTime = 0; bell.muted = false; }).catch(() => { bell.muted = false; }); } catch (_) {} }, { once: true });
  const ring = () => { try { bell.muted = false; bell.currentTime = 0; const pr = bell.play(); if (pr && pr.catch) pr.catch(() => beep()); if (navigator.vibrate) navigator.vibrate([300, 150, 300]); } catch (_) { beep(); } };

  // --- Interface : boutons flottants + panneau de connexion dans Réglages ---
  document.head.insertAdjacentHTML('beforeend', '<style>header .wrap{flex-wrap:wrap;row-gap:10px}header .hleft{width:100%;align-items:stretch}header .hact{width:100%}header .hact .hbtn{flex:1;min-width:0;min-height:64px;justify-content:center}header .hbtn i{font-size:24px}header .hbtn em{font-size:11px;white-space:nowrap}</style>');
  document.querySelector('header .hact').insertAdjacentHTML('beforeend',
    '<div id="cl" class="hide" style="display:contents">' +
    '<button id="clO" class="hbtn"><i>📲</i><em>كوموند QR</em><b id="clN" class="cnt zero">0</b></button>' +
    '<button id="clD" class="hbtn"><i>🛵</i><em>ليفريزون</em><b id="clDN" class="cnt zero">0</b></button>' +
    '<button id="clS" class="hbtn"><i>📷</i><em>مسح QR</em></button></div>');
  const sec = $('settings');
  if (sec) sec.insertAdjacentHTML('beforeend',
    '<div class="panel"><strong>☁️ كوموندات الحرفاء بالـQR</strong><div class="mini" id="clInfo" style="margin:6px 0">… (cloud v2)</div>' +
    '<input class="field" id="clE" type="email" autocomplete="username" placeholder="Email">' +
    '<input class="field" id="clP" type="password" autocomplete="current-password" placeholder="كلمة السر">' +
    '<button class="btn gold hide" id="clIn">دخول</button><button class="btn light hide" id="clOut">خروج</button>' +
    '<button class="btn light hide" id="clBk">☁️ احفظ نسخة احتياطية توّا</button>' +
    '<button class="btn light hide" id="clRs">↩️ استرجاع نسخة من السحاب</button></div>');

  // --- Notifications Push (téléphone verrouillé / app fermée) ---
  const VAPID_PUB = 'BMg9PFxVTZ0BJ2uD1ots1KnXyxKPvSyrTdxkGM82kc3PUqsPu97We5VC56CtZNc4WmhmNz13VtT8SZhsWaLVeqA';   // clé PUBLIQUE (la privée reste dans les secrets Supabase)
  $('clBk').insertAdjacentHTML('afterend', '<button class="btn light hide" id="clPn">🔔 فعّل إشعارات الكوموندات</button>');
  const b64u = s => { const r = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };
  async function enablePush(silent) {
    if (!user) return;
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window))
      return silent || toast('هالمتصفح ما يدعمش الإشعارات (iPhone: زيد التطبيق للشاشة الرئيسية الأول)');
    try {
      if (Notification.permission !== 'granted') {
        if (silent) return;
        if (await Notification.requestPermission() !== 'granted') return toast('الإشعارات مرفوضة. فعّلها من إعدادات الموقع في المتصفح');
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(VAPID_PUB) });
      const j = sub.toJSON();
      const r = await sb.from('push_subs').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, user_id: user.id, ua: navigator.userAgent.slice(0, 120) }, { onConflict: 'endpoint' });
      if (r.error) return silent || toast('ما تسجّلتش. شغّل push.sql في Supabase');
      $('clPn').textContent = '🔔 الإشعارات شغّالة ✅';
      silent || toast('🔔 الإشعارات تفعّلت على هالتليفون');
    } catch (e) { silent || toast('ما تفعّلتش الإشعارات: ' + (e.message || e)); }
  }
  $('clPn').onclick = () => enablePush(false);

  // --- Connexion mémorisée : session persistante + reconnexion automatique si elle saute ---
  const CRED = 'almas_cl_cred';
  let manualOut = false;
  const saveCred = (e, p) => store.setItem(CRED, JSON.stringify({ e, p }));
  const loadCred = async () => { try { return JSON.parse(await store.getItem(CRED)); } catch (_) { return null; } };
  let relogging = false;
  async function autoRelogin(n) {
    n = typeof n === 'number' ? n : 0;
    if (relogging || user || manualOut) return;
    const k = await loadCred(); if (!k || user) return;
    relogging = true;
    let retry = false;
    try {
      const r = await sb.auth.signInWithPassword({ email: k.e, password: k.p });
      if (r.error) {
        if (/invalid login|invalid credentials/i.test(r.error.message || '')) store.removeItem(CRED); // mot de passe changé : on arrête
        else retry = true;                                                                              // réseau / serveur : on réessaie
      }
    } catch (_) { retry = true; }
    relogging = false;
    if (retry && n < 6) setTimeout(() => autoRelogin(n + 1), 3000 * (n + 1));
  }
  window.addEventListener('online', () => autoRelogin());

  // --- Connexion ---
  let ready = false;
  setTimeout(() => {   // si Supabase n'a rien répondu après 6 s : on affiche l'état réel et on tente la reconnexion automatique
    if (ready) return;
    $('clIn').classList.remove('hide'); $('clInfo').textContent = 'موش متصل (cloud v2)';
    autoRelogin();
  }, 6000);
  async function onUser(u) {
    ready = true;
    user = u;
    $('cl').classList.toggle('hide', !u);
    $('clOut').classList.toggle('hide', !u);
    $('clIn').classList.toggle('hide', !!u);
    $('clBk').classList.toggle('hide', !u);
    $('clRs').classList.toggle('hide', !u);
    $('clPn').classList.toggle('hide', !u);
    $('clInfo').textContent = u ? 'متصل: ' + u.email + ' (cloud v2)' : 'موش متصل (cloud v2)';
    if (u) { listen(); refreshPending(); enablePush(true); syncMenu(true); if (window.almasSyncLabels) window.almasSyncLabels(); setTimeout(() => cloudBackup(false), 8000); }
    else if (ch) { sb.removeChannel(ch); ch = null; }
  }
  sb.auth.onAuthStateChange((_e, s) => { onUser(s && s.user); if (_e === 'SIGNED_OUT' && !manualOut) setTimeout(() => autoRelogin(), 500); });
  sb.auth.getSession().then(r => { onUser(r.data.session && r.data.session.user); if (!r.data.session) autoRelogin(); });
  $('clIn').onclick = async () => {
    const em = $('clE').value.trim(), pw = $('clP').value;
    manualOut = false;
    const r = await sb.auth.signInWithPassword({ email: em, password: pw });
    if (!r.error) await saveCred(em, pw);
    $('clP').value = '';
    toast(r.error ? 'الدخول فشل: تأكد من الإيميل وكلمة السر' : 'تعمل الدخول');
  };
  $('clOut').onclick = () => { manualOut = true; store.removeItem(CRED); sb.auth.signOut(); };

  // --- Photos : base64 dans le téléphone -> Supabase Storage (l'app ne garde que le lien) ---
  const BUCKET = 'menu-photos';
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
  let migrating = false, photoOff = false;
  async function migratePhotos() {
    if (!user || migrating || photoOff || !db || !Array.isArray(db.items)) return;
    const todo = db.items.filter(p => typeof p.img === 'string' && p.img.indexOf('data:image') === 0);
    Object.keys(db.catCfg || {}).forEach(k => ((db.catCfg[k] || {}).opts || []).forEach(o => { if (typeof o.img === 'string' && o.img.indexOf('data:image') === 0) todo.push(o); }));   // photos des ingrédients / suppléments
    if (!todo.length) return;
    migrating = true;
    let n = 0;
    try {
      for (const p of todo) {
        const src = p.img;
        try {
          const blob = await (await fetch(src)).blob();
          const path = (p.id ? 'p' + String(p.id).replace(/[^\w-]/g, '') + '-' : 'o') + hash(src) + '.jpg';   // le nom change si la photo change
          const up = await sb.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' });
          if (up.error) {
            if (/bucket|row-level|policy|not found|unauthorized/i.test(up.error.message || '')) { photoOff = true; toast('شغّل photos-storage.sql في Supabase باش تتنقل التصاور للسحاب'); }
            break;   // réseau coupé : on réessaiera à la prochaine synchro
          }
          const url = sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
          if (url && p.img === src) { p.img = url; n++; }   // si la photo a changé entre-temps, on ne touche à rien
        } catch (_) { break; }
      }
    } finally { migrating = false; }
    if (n) { persist0.call(this); toast('☁️ ' + n + ' تصويرة تنقلت للسحاب'); }
  }

  // --- Prix et articles : app -> Supabase (après chaque sauvegarde locale) ---
  async function syncMenu(force) {
    if (!user || !db.items.length) return;
    await migratePhotos();
    const rows = db.items.map((p, i) => ({
      local_id: p.id, name: p.name, category: p.category || 'Boisson chaude',
      price_millimes: Math.round(Number(p.price) * 1000) || 0,
      image_url: p.img || null,
      name_fr: (p.nameFr || '').trim() || null,
      subcategory: (p.sub || '').trim() || null,
      prep_min: Math.max(0, Math.min(240, Math.round(Number(p.prep) || 0))),
      available: p.available !== false, sort: Math.max(0, categories.indexOf(p.category || 'Boisson chaude')) * 1000 + i
    }));
    // ingrédients / suppléments / piquant : rangés dans la colonne remarks sous forme « §{json} » (pas de nouvelle colonne à créer)
    const crows = categories.map((k, i) => {
      const f = (db.catCfg && db.catCfg[k]) || {}, ex = [];
      (f.opts || []).forEach(o => ex.push('§' + JSON.stringify({ k: o.k, ar: o.ar, fr: o.fr || '', e: o.e || '', img: (o.img && o.img.indexOf('data:') === 0) ? '' : (o.img || ''), on: o.on !== false, p: o.k === 's' ? Math.round((Number(o.price) || 0) * 1000) : 0 })));
      if (f.spice !== undefined) ex.push('§' + JSON.stringify({ k: 'c', spice: f.spice ? 1 : 0 }));
      return { name: k, sort: i, subs: f.subs || [], remarks: [...(f.remarks || []), ...ex] };
    });
    const sig = JSON.stringify([rows, crows]);
    if (!force && sig === lastSig) return;
    let up = await sb.from('menu_items').upsert(rows, { onConflict: 'local_id' });
    const drop = [];   // colonnes pas encore créées (image_url, name_fr) : on synchronise sans elles
    for (const col of ['prep_min', 'subcategory', 'name_fr', 'image_url']) {
      if (up.error && new RegExp(col).test(up.error.message || '')) {
        drop.push(col);
        up = await sb.from('menu_items').upsert(rows.map(r => { const x = { ...r }; drop.forEach(d => delete x[d]); return x; }), { onConflict: 'local_id' });
      }
    }
    if (up.error) return;
    try { for (const p of db.items) if (p.combo && p.desc) await sb.from('menu_items').update({ description: p.desc }).eq('local_id', p.id); } catch (_) {}   // 🎁 composition du combo
    await sb.from('menu_items').delete().not('local_id', 'in', '(' + rows.map(r => r.local_id).join(',') + ')');
    // types (sous-catégories) + remarques par catégorie -> table menu_cats (voir almas-v5.sql)
    const cu = await sb.from('menu_cats').upsert(crows, { onConflict: 'name' });
    if (cu.error) return;   // table pas encore créée : on réessaiera à la prochaine sauvegarde
    if (crows.length) await sb.from('menu_cats').delete().not('name', 'in', '(' + crows.map(r => '"' + r.name.replace(/"/g, '') + '"').join(',') + ')');
    lastSig = sig;
  }
  const persist0 = persist;
  persist = function () { persist0.apply(this, arguments); clearTimeout(timer); timer = setTimeout(() => syncMenu(false), 1500); };

  // --- Sauvegarde cloud : une copie par jour (30 jours gardés), jamais depuis une base vide ---
  let bkTimer = null, lastBk = 0;
  async function cloudBackup(manual) {
    if (!user || key === '__none' || !db || !Array.isArray(db.orders)) return;
    const data = JSON.parse(JSON.stringify(db));
    delete data._account;
    if (JSON.stringify(data).length > 3e6) (data.items || []).forEach(p => { delete p.img; }); // trop lourd : sans photos
    const r = await sb.from('app_backups').upsert({ day: dayKey(), data, updated_at: new Date().toISOString() }, { onConflict: 'day' });
    if (r.error) { if (manual) toast('ما تحفظتش النسخة. عاود جرّب'); return; }
    lastBk = Date.now();
    sb.from('app_backups').delete().lt('updated_at', new Date(Date.now() - 30 * 864e5).toISOString()).then(() => {});
    if (manual) toast('☁️ تحفظت النسخة الاحتياطية');
  }
  const persist1 = persist;
  persist = function () {
    persist1.apply(this, arguments);
    clearTimeout(bkTimer);
    bkTimer = setTimeout(() => { if (Date.now() - lastBk > 30 * 60 * 1000) cloudBackup(false); }, 60000);
  };
  $('clBk').onclick = () => cloudBackup(true);
  $('clRs').onclick = async () => {
    const l = await sb.from('app_backups').select('day,updated_at').order('updated_at', { ascending: false }).limit(5);
    if (l.error || !l.data.length) return toast('ما فما حتى نسخة في السحاب');
    const d = await dlg({ title: '↩️ استرجاع من السحاب', msg: 'اختار النسخة (التاريخ)', buttons: l.data.map((x, i) => ({ t: x.day, cls: i ? '' : 'gold', v: x.day })).concat([{ t: 'إلغاء', v: null }]) });
    if (!d || d.v == null) return;
    const r = await sb.from('app_backups').select('data').eq('day', d.v).single();
    if (r.error || !r.data) return toast('ما تحمّلتش النسخة');
    const n = r.data.data;
    if (!n || !Array.isArray(n.items) || !Array.isArray(n.orders)) return toast('النسخة غير صحيحة');
    if (!(await askConfirm('استرجاع', 'استرجاع نسخة ' + d.v + '؟ سيتم تعويض بيانات التطبيق الحالية.', 'استرجاع'))) return;
    if (!Array.isArray(n.tables)) n.tables = Array.from({ length: 8 }, (_, i) => ({ id: i + 1, items: [] }));
    n.items.forEach(p => { if (!p.img) { const o = db.items.find(x => x.id === p.id); if (o && o.img) p.img = o.img; } });
    db = n; normDb(); persist(); toast('تم الاسترجاع');
  };

  // --- Livraison aux bureaux : la note « 🏢 lieu | nom » devient le nom du ticket (ex. « 🏢 Ahmed — RDC — مكاتب الاستخلاص ») ---
  let LAB = {};
  try { LAB = JSON.parse(localStorage.getItem('almas_labels') || '{}') || {}; } catch (_) {}
  // 🏢 bureau · 🛵 livraison · 🚶 « نجي نهزها » : même format de note « icône lieu | nom », puis lignes 📍 adresse / 📞 téléphone
  const parseDeliv = note => { const m = /^(🏢|🛵|🚶) (.+?) \| (.+?)(?:\n([\s\S]*))?$/.exec(note || ''); return m ? { ic: m[1], place: m[2], name: m[3], rest: (m[4] || '').trim() } : null; };
  // 🛵 Frais de livraison : ajoutés au total du ticket (le client les paie) mais PAS comptés dans la caisse (ils reviennent au livreur)
  let lastFee = 0; try { lastFee = Number(localStorage.getItem('almas_lastfee')) || 0; } catch (_) {}
  async function askFee(title, cur) {   // renvoie un montant (0 = sans frais) ou null si annulé
    const r = await dlg({ title: '🛵 ' + title, msg: 'Frais de livraison (بالدينار)\nيتزادو على مجموع الحريف، أما ما يدخلوش في مداخيل الكاسة (متاع الليفريور)', input: { type: 'number', value: cur || lastFee }, buttons: [{ t: 'تأكيد', cls: 'gold', v: 'ok' }, { t: 'بلا frais', v: 'no' }, { t: 'إلغاء', v: null }] });
    if (!r || r.v == null) return null;
    if (r.v === 'no') return 0;
    const f = Math.max(0, Math.round((Number(r.text) || 0) * 1000) / 1000);
    if (f) { lastFee = f; try { localStorage.setItem('almas_lastfee', String(f)); } catch (_) {} }
    return f;
  }
  const setFee = (t, f) => { t.items = t.items.filter(i => !i.fee); if (f > 0) t.items.push({ pid: null, name: '🛵 Frais de livraison', price: f, q: 1, fee: true }); };
  let INF = {};   // infos de contact (adresse, téléphone) par n° de ticket à emporter
  try { INF = JSON.parse(localStorage.getItem('almas_info') || '{}') || {}; } catch (_) {}
  const saveInf = () => { try { localStorage.setItem('almas_info', JSON.stringify(INF)); } catch (_) {} };
  function regLabel(o) {   // enregistre (ou efface) le nom du ticket à emporter n° o.table_no
    if (!o || !(o.table_no >= 100)) return null;
    const d = parseDeliv(o.note);
    if (d) {
      LAB[o.table_no] = d.ic + ' ' + d.name + ' — ' + d.place;
      if (d.ic !== '🏢') { const ph = /^📞 (.+)$/m.exec(d.rest), ad = /^📍 (.+)$/m.exec(d.rest); INF[o.table_no] = { ic: d.ic, name: d.name, phone: ph ? ph[1].trim() : '', addr: ad ? ad[1].trim() : '' }; }
      else delete INF[o.table_no];
    } else { delete LAB[o.table_no]; delete INF[o.table_no]; }
    saveInf();
    try { localStorage.setItem('almas_labels', JSON.stringify(LAB)); } catch (_) {}
    return d;
  }
  const tl0 = tl;
  tl = function (id) { const t = db && db.tables && db.tables.find(x => x.id === id); return (t && t.label) || (id >= 100 && LAB[id]) || tl0(id); };

  // --- Commandes clients en direct ---
  async function refreshPending() {
    if (!user) return;
    const r = await sb.from('orders').select('id,note').eq('status', 'nouvelle');
    let nn = (r.data || []).length;
    const dids = (r.data || []).filter(o => /^🛵/.test(o.note || '')).map(o => o.id);
    if (dids.length) { const dq = await sb.from('deliveries').select('order_id').in('order_id', dids); nn -= (dq.data || []).length; }   // livraison : elle n'entre dans la file qu'après la confirmation du client par le livreur
    $('clN').textContent = nn;
    $('clN').classList.toggle('zero', !nn);
    const dl = await delivering();
    if (window.almasLvBadge) window.almasLvBadge(); else { $('clDN').textContent = dl.length; $('clDN').classList.toggle('zero', !dl.length); }
  }
  // 🛵 Livraisons « en route » : ticket imprimé / caisse faite (statut « servie ») mais le livreur n'a pas encore rapporté l'argent.
  // Le client est « payé » (donc fidélité comptée) seulement quand on clique « خلصت من الليفريور ».
  async function delivering() {
    const r = await sb.from('orders').select('id,table_no,note,total_millimes,created_at').eq('status', 'servie').like('note', '🛵%').order('created_at');
    if (r.error) return [];
    return (r.data || []).filter(o => { const t = db.tables.find(x => x.id === o.table_no); return !(t && t.items && t.items.length); });   // ticket encore ouvert à la caisse : pas encore en route
  }
  async function showDelivering() {
    const list = await delivering();
    if (!list.length) return toast('ما فما حتى ليفريزون في الطريق');
    for (const o of list) {
      const d = parseDeliv(o.note) || {}, rest = d.rest || '';
      const ph = /^📞 (.+)$/m.exec(rest), ad = /^📍 (.+)$/m.exec(rest);
      const mins = Math.max(0, Math.round((Date.now() - new Date(o.created_at)) / 6e4));
      const r = await dlg({ title: '🛵 ' + (d.name || tl(o.table_no)), msg: (ad ? '📍 ' + ad[1].replace(/https:\/\/maps\.google\.com\/\S+/, '').trim() + '\n' : '') + (ph ? '📞 ' + ph[1] + '\n' : '') + money(o.total_millimes / 1000) + ' — من ' + mins + ' دق\n\nكان الليفريور رجّع الفلوس، اضغط تأكيد. الحريف توّا تتحسبلو بطاقة الوفاء.',
        buttons: [{ t: '✅ خلصت من الليفريور', cls: 'gold', v: 'ok' }, { t: 'بعد', v: 'skip' }, { t: 'سكّر', v: null }] });
      if (!r || r.v == null) break;
      if (r.v !== 'ok') continue;
      const u = await sb.from('orders').update({ status: 'payee' }).eq('id', o.id).eq('status', 'servie').select('id');
      if (u.error || !u.data.length) { toast('ما تبدلتش الحالة. عاود جرّب'); continue; }
      toast('✅ خلصت — الوفاء تحسب');
    }
    refreshPending();
  }
  function listen() {
    if (ch) return;
    ch = sb.channel('almas-orders').on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, p => {
      const n = p.new || {};
      if (p.eventType === 'INSERT') { regLabel(n); ring(); toast(/^🛵/.test(n.note || '') ? '🛵 ليفريزون جديدة — تستنى تأكيد الليفريور' : '📲 كوموند جديدة — ' + tl(n.table_no)); }
      else if (p.eventType === 'UPDATE' && n.bill_requested && !(p.old && p.old.bill_requested)) { beep(); toast('🧾 ' + tl(n.table_no) + ' تطلب الحساب'); }
      refreshPending();
    }).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'loyalty_cards' }, p => {
      const n = p.new || {};
      if (n.completed_at && !n.reward_sent) { beep(); toast('🎁 حريف كمّل 10 كوموندات — شوف الوفاء في الإعدادات'); }
      if (typeof lyRefresh === 'function') lyRefresh();
    }).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'waiter_calls' }, p => {
      const n = p.new || {}, w = n.staff_id && staff.find(x => x.id === n.staff_id); ring(); toast('🔔 ' + tl(n.table_no) + (w ? ' تنادي ' + w.name : ' تنادي السيرفور'));
    }).subscribe();
  }
  // 💳 طريقة الدفع اللي اختارها الحريف (orders.pay_method)
  const PAYLBL = { cash: '💵 كاش في الكاسة', driver: '🛵 يخلّص للليفريور', d17: '📱 D17', flouci: '📲 Flouci', walleti: '👛 Walleti Ooredoo' };
  const PAYFEE = 0.05, WALLETS = ['d17', 'flouci', 'walleti'];
  async function payInfoFetch(tn) {
    if (!user) return null;
    const r = await sb.from('orders').select('pay_method,pay_proof').eq('table_no', tn).in('status', ['nouvelle', 'acceptee', 'servie']).not('pay_method', 'is', null).order('created_at', { ascending: false }).limit(1);
    return r.error || !r.data || !r.data.length ? null : { k: r.data[0].pay_method, proof: r.data[0].pay_proof };
  }
  async function payPrefFetch(tn) { const i = await payInfoFetch(tn); return i ? i.k : null; }
  // frais 5% (D17 / Flouci / Walleti) : ligne dans le ticket، تتزاد / تتحيّ / تتعدّل أوتوماتيك حسب اختيار الحريف. تعيد true كان تبدّل شيء
  function syncPayFee(t, k) {
    const base = t.items.filter(i => !i.payfee).reduce((s, i) => s + i.price * i.q, 0), cur = t.items.find(i => i.payfee);
    const want = WALLETS.includes(k) && base > 0 ? Math.round(base * PAYFEE * 1000) / 1000 : 0;
    if (!want && !cur) return false;
    if (want && cur && Math.abs(cur.price - want) < 0.0005) return false;
    t.items = t.items.filter(i => !i.payfee);
    if (want) t.items.push({ pid: null, name: '💳 Frais ' + (PAYLBL[k] || '').replace(/^\S+\s/, '') + ' 5%', price: want, q: 1, payfee: true });
    return true;
  }
  window.almasPayPref = payPrefFetch;
  // Remarques du client : lignes « ※ article ×qté : r1 ، r2 » dans la note de la commande
  const REM = /^※ (.+) ×(\d+) : (.+)$/;
  const splitNote = note => { const rems = [], rest = []; String(note || '').split('\n').forEach(l => { const m = REM.exec(l); m ? rems.push({ name: m[1], q: +m[2], r: m[3] }) : rest.push(l); }); return { rems, rest: rest.join('\n').trim() }; };
  // prix des suppléments (« + جبن » dans les remarques) : lu dans la config de la caisse, jamais envoyé par le client
  const supPrice = (cat, rem) => {
    const f = (db.catCfg && db.catCfg[cat]) || {}; let s = 0;
    String(rem || '').split(/\s?،\s?/).forEach(p => { p = p.trim(); if (p.indexOf('+ ') !== 0) return; const n = p.slice(2).trim(), o = (f.opts || []).find(z => z.k === 's' && z.ar === n); if (o) s += Number(o.price) || 0; });
    return s;
  };
  const catOf = l => { const pid = l.menu_items && l.menu_items.local_id, it = pid && db.items.find(p => p.id === pid); return it ? (it.category || 'Boisson chaude') : ''; };
  let autoBusy = false;
  async function showPending(auto) {
    if (auto === true) { if (autoBusy || document.querySelector('.mwrap')) return; autoBusy = true; try { await showPending0(true); } finally { autoBusy = false; } return; }
    return showPending0(false);
  }
  async function showPending0(auto) {
    const r = await sb.from('orders')
      .select('id,table_no,note,total_millimes,loyalty_used_millimes,pack_used,pay_method,pay_proof,order_lines(name,price_millimes,qty,menu_items(local_id))')
      .eq('status', 'nouvelle').order('created_at');
    if (r.error) return auto ? null : toast('ما تحمّلتش الكوموندات');
    // 🛵 livraison : visible dans la file seulement après « Confirmé » du livreur ; une fois confirmée elle est acceptée automatiquement (préparation immédiate)
    const lids = r.data.filter(o => /^🛵/.test(o.note || '')).map(o => o.id), cfm = {};
    if (lids.length) { const dq = await sb.from('deliveries').select('order_id,confirm_status').in('order_id', lids); (dq.data || []).forEach(x => { cfm[x.order_id] = x.confirm_status; }); }
    const list = r.data.filter(o => cfm[o.id] === undefined && !auto);   // une livraison suivie dans la page « ليفريزون » ne passe jamais par une table
    if (!list.length) return auto ? null : toast('ما فماش كوموندات جدّد');
    for (const o of list) {
      const dv = regLabel(o), sp = splitNote(dv ? dv.rest : o.note), nt = sp.rest;
      const units = []; let xTot = 0;   // une ligne par article remarqué (ex. chaque sandwich avec sa remarque), les articles sans remarque restent groupés
      o.order_lines.forEach(l => {
        let left = l.qty;
        sp.rems.filter(x => x.name === l.name).forEach(x => { const q = Math.min(x.q, left); const ex = supPrice(catOf(l), x.r); xTot += ex * q; for (let k = 0; k < q; k++) units.push('• ' + l.name + (ex ? '  (+' + money(ex) + ')' : '') + '\n   ↳ ' + x.r); left -= q; });
        if (left > 0) units.push('• ' + l.name + (left > 1 ? ' × ' + left : ''));
      });
      const lu = (o.loyalty_used_millimes || 0) / 1000;
      let discName = '🎁 رصيد الوفاء';
      if (lu && o.pack_used) {   // خصم من بطاقة مسبقة الدفع : قداش من وحدة ومن أي بطاقة
        const pu = await sb.rpc('owner_order_pack_uses', { p_order: o.id });
        const w = ((!pu.error && pu.data) || []).map(u => u.units + ' ' + u.label).join(' + ');
        discName = '🎟️ من البطاقة' + (w ? ' (' + w + ')' : '');
      }
      const txt = units.join('\n') + (nt ? '\n📝 ' + nt : '') + (lu ? '\n' + discName + ': -' + money(lu) : '') + (o.pay_method ? '\n💳 ' + PAYLBL[o.pay_method] + (o.pay_proof ? ' — 🧾 فمة إثبات' : '') + (WALLETS.includes(o.pay_method) ? ' (+5% frais)' : '') : '') + '\n\n' + money(o.total_millimes / 1000 + xTot - lu) + (xTot ? '  (' + money(xTot) + ' زيادات)' : '');
      let d;
      if (cfm[o.id] === 'confirmed') d = { v: 'ok' };
      else for (;;) {
        d = await dlg({ title: '📲 ' + tl(o.table_no), msg: txt, buttons: [{ t: 'قبول وزيد للطاولة', cls: 'gold', v: 'ok' }, { t: 'رفض', v: 'no' }, { t: 'بعد', v: null }] });
        if (d && d.v === 'no') {
          // confirmation avant de refuser (évite le refus par erreur) : « لا » ou clic à côté = retour à la commande
          const c = await dlg({ title: '⚠️ ' + tl(o.table_no), msg: 'مثبت تحب ترفض هذي الكوموند؟', buttons: [{ t: 'نعم، رفض', v: 'y' }, { t: 'لا', cls: 'gold', v: 'n' }] });
          if (!c || c.v !== 'y') continue;
        }
        break;
      }
      if (!d || d.v == null) break;
      const st = d.v === 'ok' ? 'acceptee' : 'annulee';
      // le statut ne change que si la commande est encore "nouvelle" : évite un double ajout
      const u = await sb.from('orders').update({ status: st }).eq('id', o.id).eq('status', 'nouvelle').select('id');
      if (u.error || !u.data.length) continue;
      if (d.v === 'ok') {
        let t = db.tables.find(x => x.id === o.table_no);
        if (!t && o.table_no >= 100) { t = { id: o.table_no, items: [], takeaway: true, label: LAB[o.table_no] }; db.tables.push(t); } // ticket à emporter
        if (t && INF[o.table_no]) t.info = INF[o.table_no];   // livraison / pickup : adresse + téléphone affichés dans le détail du ticket
        if (!t) { toast('طاولة ' + o.table_no + ' موش موجودة في التطبيق'); continue; }
        if (!t.items.length) t.since = Date.now();
        o.order_lines.forEach(l => {
          const pid = (l.menu_items && l.menu_items.local_id) || null, price = l.price_millimes / 1000;
          const add = (rem, q, ex) => {
            const pr = price + (ex || 0), e = pid && t.items.find(c => c.pid === pid && c.price === pr && (c.rem || '') === rem);
            let c = e; if (e) e.q += q; else { c = { pid, name: rem ? l.name + ' (' + rem + ')' : l.name, price: pr, q, rem, prep: ((db.items.find(p => p.id === pid) || {}).prep || 0), at: Date.now() }; t.items.push(c); }
            if (pid) stockAdd(c, q);   // stock décompté dès l'acceptation
          };
          let left = l.qty;
          sp.rems.filter(x => x.name === l.name).forEach(x => { const q = Math.min(x.q, left); if (q > 0) { add(x.r.replace(/ ، /g, '، '), q, supPrice(catOf(l), x.r)); left -= q; } });
          if (left > 0) add('', left);
        });
        if (dv && dv.ic === '🛵' && !t.items.some(i => i.fee)) { const f = await askFee(tl(o.table_no)); if (f > 0) setFee(t, f); }   // frais de livraison demandés à l'acceptation
        if (o.loyalty_used_millimes > 0) t.items.push({ pid: null, name: discName, price: -o.loyalty_used_millimes / 1000, q: 1, loy: true });   // remise choisie par le client, déjà déduite côté serveur
        persist();
      }
    }
    refreshPending();
  }

  // --- Bouton « تخدمت » dans le détail d'une table : les commandes acceptées passent à "servie" ---
  const renderDetail0 = renderTableDetail;
  renderTableDetail = function () {
    renderDetail0.apply(this, arguments);
    const t = db.tables.find(x => x.id === activeTable), box = $('tableDetail');
    const wrap = box && box.querySelector('.table-detail');
    if (t && t.info && wrap) {   // 🛵 / 🚶 : coordonnées du client + appel + WhatsApp
      const f = t.info, tel = telLink(f.phone), isL = f.ic === '🛵';
      const wa = waLink(f.phone, isL ? 'السلام ' + f.name + '، كوموندك من Almas في الطريق 🛵' : 'السلام ' + f.name + '، كوموندك من Almas قريب تكون جاهزة. تنجم تجي تهزها 🚶');
      const p = document.createElement('div'); p.className = 'panel';
      p.innerHTML = '<strong>' + (isL ? '🛵 توصيل' : '🚶 باش يهزها') + ' — ' + safe(f.name) + '</strong>' +
        (f.addr ? '<div style="margin:6px 0">📍 ' + safe(f.addr).replace(/(https:\/\/maps\.google\.com\/\S+)/, '<a href="$1" target="_blank" rel="noopener">🗺️ الخريطة</a>') + '</div>' : '') +
        '<div style="margin:6px 0;direction:ltr;text-align:right">📞 ' + safe(f.phone) + '</div>' +
        (tel ? '<a class="btn gold" style="display:block;text-align:center;text-decoration:none;line-height:50px" href="' + tel + '">📞 اتصل بالحريف</a>' : '') +
        (wa ? '<a class="btn light" style="display:block;text-align:center;text-decoration:none;line-height:50px" target="_blank" rel="noopener" href="' + wa + '">' + (isL ? '💬 قولو الليفريور خرج' : '💬 قولو يجي يهزها') + '</a>' : '');
      if (isL) {
        const fi = t.items.find(i => i.fee), tn0 = t.id, fb = document.createElement('button');
        fb.className = 'btn light'; fb.textContent = fi ? '🛵 Frais de livraison: ' + money(fi.price) + ' — بدّل' : '🛵 زيد frais de livraison';
        fb.onclick = async () => {
          const tt = db.tables.find(x => x.id === tn0); if (!tt) return;
          const cur = tt.items.find(i => i.fee), f = await askFee(tl(tn0), cur && cur.price);
          if (f == null) return;
          setFee(tt, f); persist(); activeTable = tn0; renderTableDetail();
        };
        p.appendChild(fb);
      }
      wrap.insertBefore(p, wrap.firstChild);
    }
    if (user && t && wrap && t.items.length) payInfoFetch(t.id).then(inf => {   // 💳 الحريف اختار كيفاش يخلّص
      const tn0 = t.id, tt = db.tables.find(x => x.id === tn0), k = inf && inf.k;
      if (!tt || !tt.items.length) return;
      if (syncPayFee(tt, k)) { persist(); if (activeTable === tn0) renderTableDetail(); return; }   // frais تبدّلو : نعاودو نرسمو بالمجموع الجديد
      if (!k || !wrap.isConnected) return;
      const d = document.createElement('div'); d.className = 'panel';
      d.innerHTML = '<strong>💳 الحريف اختار: ' + safe(PAYLBL[k] || k) + '</strong>' + (WALLETS.includes(k) ? '<div class="mini">زادت frais 5% في المجموع. ' + (inf.proof ? 'بعث إثبات ✅' : 'ما بعثش إثبات بعد') + ' — تأكّد الفلوس وصلت قبل ما تخلّص</div>' : '');
      if (WALLETS.includes(k) && inf.proof) {
        const pb = document.createElement('button'); pb.className = 'btn light'; pb.textContent = '🧾 شوف الإثبات';
        pb.onclick = async () => {
          const w = window.open('', '_blank'), r = await sb.storage.from('pay-proofs').createSignedUrl(inf.proof, 300);
          if (r.error || !r.data) { if (w) w.close(); return toast('ما لقيناش الإثبات'); }
          if (w) w.location = r.data.signedUrl; else window.open(r.data.signedUrl, '_blank');
        };
        d.appendChild(pb);
      }
      const tot = wrap.querySelector('.total'); tot ? wrap.insertBefore(d, tot) : wrap.appendChild(d);
    });
    if (!user || !t || !t.items.length || !wrap) return;
    const b = document.createElement('button');
    b.className = 'btn gold hide'; b.id = 'clServed';
    const g = wrap.querySelector('.btn.gold:not(#clServed)');
    g ? wrap.insertBefore(b, g) : wrap.appendChild(b);
    const tn = t.id;
    sb.from('orders').select('id', { count: 'exact', head: true }).eq('table_no', tn).eq('status', 'acceptee').then(r => {
      if (!b.isConnected || r.error || !r.count) return;
      b.textContent = '✅ تخدمت (' + r.count + ')';
      b.classList.remove('hide');
    });
    b.onclick = async () => {
      b.disabled = true;
      const u = await sb.from('orders').update({ status: 'servie' }).eq('table_no', tn).eq('status', 'acceptee').select('id');
      if (u.error) { b.disabled = false; return toast('ما تبدلتش الحالة. عاود جرّب'); }
      toast('✅ ' + tl(tn) + ': تخدمت');
      { const tt = db.tables.find(x => x.id === tn); if (tt) { tt.items.forEach(i => { if (i.at && !i.done) i.done = Date.now(); }); persist(); if (activeTable === tn) renderTableDetail(); } }
      b.remove();
    };
    // 🎁 Solde cadeau : si un client connecté de cette table a du solde, bouton pour le déduire de l'addition
    if (!t.items.some(i => i.loy)) {
      sb.from('orders').select('customer_id').eq('table_no', tn).in('status', ['acceptee', 'servie']).not('customer_id', 'is', null).then(async r => {
        if (r.error || !r.data || !r.data.length) return;
        for (const id of [...new Set(r.data.map(x => x.customer_id))].slice(0, 3)) {
          const x = await sb.rpc('owner_customer_info', { p_customer: id });
          if (x.error || !x.data || !(x.data.balance > 0)) continue;
          const w2 = $('tableDetail') && $('tableDetail').querySelector('.table-detail');
          if (!w2 || activeTable !== tn || $('clLoy' + id)) continue;
          const lb = document.createElement('button');
          lb.className = 'btn light'; lb.id = 'clLoy' + id;
          lb.textContent = '🎁 رصيد ' + x.data.first + ': ' + fmtM(x.data.balance) + ' — خصم';
          const cg = w2.querySelector('[onclick^="closeTable"]');
          cg ? w2.insertBefore(lb, cg) : w2.appendChild(lb);
          lb.onclick = () => redeemOnTable(tn, id, x.data);
        }
      });
    }
  };
  async function redeemOnTable(tn, cid, info) {
    const t = db.tables.find(x => x.id === tn); if (!t) return;
    const max = Math.min(info.balance / 1000, t.items.reduce((s, c) => s + c.price * c.q, 0));
    if (!(max > 0)) return toast('مجموع الطاولة صفر');
    const r = await dlg({ title: '🎁 خصم رصيد الوفاء', msg: info.first + ' ' + info.last + '\nالرصيد: ' + fmtM(info.balance) + '\nقدّاش تخصم من هالحساب؟', input: { type: 'number', value: max }, buttons: [{ t: 'خصم', cls: 'gold', v: 'ok' }, { t: 'إلغاء', v: null }] });
    if (!r || r.v !== 'ok') return;
    const mm = Math.round(Math.min(Number(r.text) || 0, max) * 1000);
    if (mm <= 0) return;
    const u = await sb.rpc('owner_redeem', { p_customer: cid, p_amount: mm, p_table: tn });
    if (u.error) return toast(/solde/.test(u.error.message) ? 'الرصيد ما يكفيش' : 'ما تخصمش. عاود جرّب');
    const t2 = db.tables.find(x => x.id === tn); if (!t2) return;
    t2.items.push({ pid: null, name: '🎁 رصيد الوفاء — ' + info.first, price: -mm / 1000, q: 1, loy: true });
    persist(); activeTable = tn; renderTableDetail(); toast('🎁 تخصم ' + fmtM(mm));
  }

  // 🎁 Remise sans table : le solde est déduit de la SALE en cours (panier de vente), le client paie le reste
  async function redeemOnCart(cid, info) {
    const tot = cart.reduce((s, c) => s + c.price * c.q, 0);
    const max = Math.min(info.balance / 1000, tot);
    if (!(max > 0)) return toast('السلة فارغة');
    const r = await dlg({ title: '🎁 خصم رصيد الوفاء', msg: info.first + ' ' + info.last + '\nالرصيد: ' + fmtM(info.balance) + '\nمجموع السلة: ' + money(tot) + '\nقدّاش تخصم؟', input: { type: 'number', value: max }, buttons: [{ t: 'خصم', cls: 'gold', v: 'ok' }, { t: 'إلغاء', v: null }] });
    if (!r || r.v !== 'ok') return;
    const mm = Math.round(Math.min(Number(r.text) || 0, max) * 1000);
    if (mm <= 0) return;
    const u = await sb.rpc('owner_redeem', { p_customer: cid, p_amount: mm, p_table: null });
    if (u.error) return toast(/solde/.test(u.error.message) ? 'الرصيد ما يكفيش' : 'ما تخصمش. عاود جرّب');
    cart.push({ pid: null, name: '🎁 رصيد الوفاء — ' + info.first, price: -mm / 1000, q: 1, loy: true });
    renderCart(); toast('🎁 تخصم ' + fmtM(mm) + ' — الباقي للدفع: ' + money(tot - mm / 1000));
  }
  const quantity0 = quantity;
  quantity = function (j) { if (cart[j] && cart[j].loy) return toast('الخصم تسجّل. كمّل الكوموند'); return quantity0.apply(this, arguments); };

  // --- Paiement : quand une table est soldée, ses commandes cloud passent à "payée" ---
  // Au paiement : les frais sont affichés dans le total à payer, mais retirés de la commande enregistrée (donc hors caisse / stats)
  let feeNow = 0;
  const askPayment0 = askPayment;
  askPayment = async function (total, title) {
    const F = feeNow;
    if (!F) return askPayment0.apply(this, arguments);
    const r = await askPayment0.call(this, total + F, title + ' — 🛵 ' + money(F) + ' livraison');
    if (!r) return r;
    const p = Math.max(0, r.paid - F);   // le client paie d'abord les frais
    return { paid: p, credit: !!r.credit && p < total };
  };
  const orderTicket0 = orderTicket;
  orderTicket = function (id) {   // le tickets imprimé / WhatsApp montre la ligne frais de livraison et le total complet
    const T = orderTicket0.apply(this, arguments), o = T && db.orders.find(x => x.id === id);
    if (o && o.fee > 0) { T.items = T.items.concat([{ name: '🛵 Frais de livraison', q: 1, price: o.fee }]); T.total += o.fee; T.paid += o.fee; }
    return T;
  };
  // Annulation à la caisse : si on vide un ticket (articles retirés un par un), les commandes cloud passent à « annulée » → le client le voit tout de suite
  const changeTableQty0 = changeTableQty;
  changeTableQty = function (id) {
    changeTableQty0.apply(this, arguments);
    const t = db.tables.find(x => x.id === id);
    if (user && t && !t.items.some(i => !i.fee && !i.loy && !i.payfee)) {
      if (t.items.length) { t.items = t.items.filter(i => i.loy); persist(); }   // frais de livraison orphelins retirés
      sb.from('orders').update({ status: 'annulee' }).eq('table_no', id).in('status', ['acceptee', 'servie']).then(refreshPending);
    }
  };
  // Déplacement / fusion de table : les commandes cloud suivent le ticket (sinon elles restent « acceptées » sur une table vide)
  const moveTable0 = moveTable;
  moveTable = async function (id) {
    const qty = t => (t.items || []).reduce((s, c) => s + c.q, 0), before = new Map(db.tables.map(t => [t.id, qty(t)]));
    await moveTable0.apply(this, arguments);
    const src = db.tables.find(x => x.id === id);
    if (!user || (src && src.items.length)) return;
    const to = db.tables.find(t => t.id !== id && qty(t) > (before.get(t.id) || 0));
    if (to) sb.from('orders').update({ table_no: to.id }).eq('table_no', id).in('status', ['acceptee', 'servie']).then(refreshPending);
  };
  // ⏳ Quand une commande « غير خالصة » est enfin payée : les commandes cloud de ce ticket passent à « payée » (la case de fidélité se coche)
  const paid0 = paid;
  paid = async function (id) {
    const r = await paid0.apply(this, arguments);
    const o = db.orders.find(x => x.id === id);
    if (user && o && o.cloudTable != null && o.paid >= o.total) {
      const tn = o.cloudTable; delete o.cloudTable; persist();
      sb.from('orders').update({ status: 'payee' }).eq('table_no', tn).eq('status', 'servie').lte('created_at', o.date).then(refreshPending);
    }
    return r;
  };
  const closeTable0 = closeTable;
  closeTable = async function (id) {
    const isLiv = !!(INF[id] && INF[id].ic === '🛵');   // livraison : le client ne passe « payé » qu'au retour du livreur
    const t0 = db.tables.find(x => x.id === id), fees = t0 ? t0.items.filter(i => i.fee) : [];
    const strip = fees.length > 0 && t0.items.length > fees.length, before = db.orders[0] && db.orders[0].id;
    const F = strip ? fees.reduce((s, i) => s + i.price * i.q, 0) : 0;
    if (strip) { t0.items = t0.items.filter(i => !i.fee); feeNow = F; }
    try { await closeTable0.apply(this, arguments); }
    finally {
      feeNow = 0;
      if (strip) {
        if (t0.items.length && db.tables.includes(t0)) t0.items.push(...fees);   // paiement annulé : on remet les frais
        else { const o = db.orders[0]; if (o && o.id !== before) { o.fee = F; persist(); } }
      }
    }
    const t = db.tables.find(x => x.id === id);
    if (!t || !t.items.length) { delete INF[id]; saveInf(); }
    const no = db.orders[0], unpaid = !!(no && no.id !== before && no.paid < no.total && !no.credit);   // ⏳ commande « غير خالصة » : la fidélité ne compte qu'une fois payée
    if (unpaid) { no.cloudTable = id; persist(); }
    if (user && (!t || !t.items.length))
      sb.from('orders').update({ status: (isLiv || unpaid) ? 'servie' : 'payee' }).eq('table_no', id).in('status', ['acceptee', 'servie']).then(refreshPending);
  };

  // --- Scan du QR de l'addition (téléphone du client) ---
  async function payScan(ids) {
    const r = await sb.from('orders').select('id,table_no,status,total_millimes').in('id', ids);
    const os = r.data || [];
    if (!os.length) return toast('الكود موش معروف');
    const live = os.filter(o => o.status !== 'annulee');
    const open = live.filter(o => o.status !== 'payee');
    if (!open.length) return toast(live.length ? 'هالحساب خالص من قبل' : 'الكوموندات ملغاة');
    const pend = open.filter(o => o.status === 'nouvelle').length;
    if (pend === open.length) return toast('الكوموندات ما تقبلتش بعد. اقبلها الأول من 📲');
    const tn = os[0].table_no, t = db.tables.find(x => x.id === tn);
    const tot = t ? t.items.reduce((s, c) => s + c.price * c.q, 0) : 0;
    const cloud = open.reduce((s, o) => s + o.total_millimes, 0);
    const d = await dlg({
      title: '🧾 ' + tl(tn),
      msg: 'كوموندات الحريف (' + open.length + '): ' + money(cloud / 1000) + '\nمجموع الطاولة: ' + money(tot) + (pend ? '\n⚠️ ' + pend + ' كوموند ما تقبلتش بعد (اقبلها من 📲)' : ''),
      buttons: [{ t: 'خلاص الطاولة', cls: 'gold', v: 'ok' }, { t: 'إلغاء', v: null }]
    });
    if (d && d.v === 'ok') closeTable(tn);
  }
  async function scan() {
    if (!('BarcodeDetector' in window)) return toast('هالمتصفح ما يدعمش مسح QR. استعمل Chrome على أندرويد');
    let s;
    try { s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); }
    catch (e) { return toast('الكاميرا ما تحلّتش'); }
    const det = new BarcodeDetector({ formats: ['qr_code'] });
    const w = document.createElement('div');
    w.style.cssText = 'position:fixed;inset:0;z-index:95;background:#000;display:flex;flex-direction:column';
    w.innerHTML = '<video autoplay playsinline muted style="flex:1;min-height:0;object-fit:cover"></video><button class="btn light" style="margin:12px;width:auto">إلغاء</button>';
    document.body.appendChild(w);
    const v = w.querySelector('video'); v.srcObject = s;
    const stop = () => { s.getTracks().forEach(t => t.stop()); w.remove(); };
    w.querySelector('button').onclick = stop;
    const loop = async () => {
      if (!w.isConnected) return;
      try {
        const r = await det.detect(v), m = r[0] && /^almas:([0-9a-f-]{36}(?:,[0-9a-f-]{36})*)$/.exec(r[0].rawValue);
        if (m) { stop(); return payScan(m[1].split(',')); }
      } catch (e) {}
      setTimeout(loop, 300);
    };
    loop();
  }

  // 📷 photo réduite (256 px, JPEG) → data-URL, pour les serveurs
  window.almasPhoto = file => new Promise((ok, ko) => {
    const fr = new FileReader();
    fr.onerror = () => ko(new Error('read'));
    fr.onload = () => {
      const im = new Image();
      im.onerror = () => ko(new Error('img'));
      im.onload = () => {
        const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
        const m = Math.min(im.width, im.height), sx = (im.width - m) / 2, sy = (im.height - m) / 2;
        c.getContext('2d').drawImage(im, sx, sy, m, m, 0, 0, S, S);
        ok(c.toDataURL('image/jpeg', 0.72));
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
  const stAv = (ph, sz) => ph ? '<img src="' + ph + '" alt="" style="width:' + sz + 'px;height:' + sz + 'px;border-radius:50%;object-fit:cover;flex:none;margin-inline-end:8px">' : '<span style="width:' + sz + 'px;height:' + sz + 'px;border-radius:50%;background:#0002;display:inline-grid;place-items:center;flex:none;margin-inline-end:8px">🧑‍🍳</span>';
  window.almasStAv = stAv;
  // --- Serveurs : fiches (nom, code, téléphone, email), WhatsApp, rappel > 1 h ---
  const LIMIT = 60 * 60 * 1000;
  let staff = [];
  const alerted = new Set();
  const telLink = ph => { let d = String(ph || '').replace(/\D/g, ''); if (d.length === 8) d = '216' + d; return d ? 'tel:+' + d : ''; };
  const waLink = (ph, msg) => { let d = String(ph || '').replace(/\D/g, ''); if (d.length === 8) d = '216' + d; return d ? 'https://wa.me/' + d + '?text=' + encodeURIComponent(msg) : ''; };
  if (sec) sec.insertAdjacentHTML('beforeend',
    '<div class="panel hide" id="stP"><strong>👥 السيرفورات</strong><div id="stList" style="margin:6px 0"></div>' +
    '<button class="btn gold" id="stAdd">➕ زيد سيرفور</button><button class="btn light" id="stChk">⏰ كوموندات/طواول فوق الساعة</button></div>');
  async function loadStaff() {
    const r = await sb.from('staff').select('id,name,phone,email,active,photo').or('active.is.null,active.eq.true').order('name');
    if (r.error) { $('stList').innerHTML = '<div class="mini" style="color:var(--red)">ما تحمّلتش القائمة: ' + safe(r.error.message) + '</div>'; return; }
    staff = r.data || [];
    $('stList').innerHTML = staff.length ? staff.map(s => '<div class="row">' + stAv(s.photo, 40) + '<div class="grow"><strong>' + safe(s.name) + '</strong><small>' + safe([s.phone, s.email].filter(Boolean).join(' · ') || 'بلا رقم') + '</small></div>' +
      '<button class="btn light" style="width:auto;margin:0" data-ph="' + s.id + '">📷</button><button class="btn light" style="width:auto;margin:0 0 0 6px" data-wa="' + s.id + '">💬</button><button class="btn light" style="width:auto;margin:0 0 0 6px;color:var(--red)" data-del="' + s.id + '">🗑️</button></div>').join('') : '<div class="mini">ما فما حتى سيرفور</div>';
    $('stList').querySelectorAll('[data-ph]').forEach(b => b.onclick = () => {
      const s = staff.find(x => x.id === b.dataset.ph), inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*';
      inp.onchange = async () => {
        const f = inp.files && inp.files[0]; if (!f) return;
        try {
          const url = await window.almasPhoto(f), q = await sb.rpc('owner_set_staff_photo', { p_staff: s.id, p_photo: url });
          toast(q.error ? 'ما تسجّلتش التصويرة' : '📷 تسجّلت تصويرة ' + s.name); loadStaff();
        } catch (_) { toast('ما نجمتش نقرا التصويرة'); }
      };
      inp.click();
    });
    $('stList').querySelectorAll('[data-wa]').forEach(b => b.onclick = () => {
      const s = staff.find(x => x.id === b.dataset.wa), l = waLink(s && s.phone, 'السلام ' + s.name);
      l ? window.open(l, '_blank') : toast('ما عندوش رقم تلفون');
    });
    $('stList').querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      const s = staff.find(x => x.id === b.dataset.del);
      if (!(await askConfirm('نحّي السيرفور', s.name + ' ما يعاودش يدخل للتطبيق. متأكد؟', 'نحّي'))) return;
      const u = await sb.from('staff').update({ active: false }).eq('id', s.id);
      toast(u.error ? 'ما تنحاش. عاود جرّب' : 'تنحّى ' + s.name); loadStaff();
    });
  }
  sb.auth.onAuthStateChange((_e, s) => { $('stP').classList.toggle('hide', !(s && s.user)); if (s && s.user) loadStaff(); });
  sb.auth.getSession().then(r => { const u = r.data.session && r.data.session.user; $('stP').classList.toggle('hide', !u); if (u) loadStaff(); });
  $('stAdd').onclick = async () => {
    let f = {};
    const r = await dlg({
      title: '➕ سيرفور جديد', msg: 'الإسم والكود باش يدخل بيهم للتطبيق',
      html: '<input class="field" id="sN" placeholder="الإسم"><input class="field" id="sC" inputmode="numeric" placeholder="الكود السري (4 أرقام على الأقل)"><input class="field" id="sT" type="tel" placeholder="رقم التلفون (WhatsApp)"><input class="field" id="sE" type="email" placeholder="Email (اختياري)">',
      buttons: [{ t: 'تسجيل', cls: 'gold', v: 'ok' }, { t: 'إلغاء', v: null }],
      onMount: w => { f = { n: w.querySelector('#sN'), c: w.querySelector('#sC'), t: w.querySelector('#sT'), e: w.querySelector('#sE') }; }
    });
    if (!r || r.v !== 'ok') return;
    const name = f.n.value.trim(), pin = f.c.value.trim();
    if (!name || pin.length < 4) return toast('الإسم والكود (4 على الأقل) مطلوبين');
    const x = await sb.rpc('add_staff', { p_name: name, p_pin: pin, p_phone: f.t.value.trim() || null, p_email: f.e.value.trim() || null });
    if (x.error) return toast(/duplicate|unique/i.test(x.error.message) ? 'الإسم موجود من قبل' : 'ما تسجّلش. تأكد أنك دخلت ملفات SQL');
    toast('تسجّل ' + name); loadStaff();
  };
  async function overdue() {
    const now = Date.now(), out = [];
    db.tables.forEach(t => { if (t.items && t.items.length && t.since && now - t.since > LIMIT) out.push({ k: 't' + t.id, txt: tl(t.id) + ' — ' + Math.floor((now - t.since) / 6e4) + ' دق' }); });
    if (user) {
      const r = await sb.from('staff_orders').select('id,table_label,created_at,staff_id').eq('status', 'open').lt('created_at', new Date(now - LIMIT).toISOString());
      if (!staff.length) await loadStaff();
      (r.data || []).forEach(o => {
        const s = staff.find(x => x.id === o.staff_id) || {}, m = Math.floor((now - new Date(o.created_at)) / 6e4);
        out.push({ k: 'o' + o.id, txt: (s.name || '?') + ' · ' + o.table_label + ' — ' + m + ' دق', wa: waLink(s.phone, 'السلام ' + (s.name || '') + '، ' + o.table_label + ' محلولة من ' + m + ' دقيقة. تأكد من الخلاص أو الحساب.') });
      });
    }
    return out;
  }
  $('stChk').onclick = async () => {
    const out = await overdue();
    if (!out.length) return toast('ما فما حتى حاجة فوق الساعة ✅');
    const d = await dlg({ title: '⏰ فوق الساعة', msg: 'اضغط على سيرفور باش تبعثلو تذكير WhatsApp', buttons: out.map((x, i) => ({ t: (x.wa ? '💬 ' : '') + x.txt, v: i })).concat([{ t: 'سكّر', v: null }]) });
    if (d && d.v != null && out[d.v].wa) window.open(out[d.v].wa, '_blank');
  };
  setInterval(async () => {
    const out = await overdue(), fresh = out.filter(x => !alerted.has(x.k));
    if (fresh.length) { fresh.forEach(x => alerted.add(x.k)); beep(); toast('⏰ ' + fresh.length + ' فوق الساعة: ' + fresh[0].txt); }
  }, 5 * 60 * 1000);

  // --- Fidélité : 10 commandes payées = 10 % du total. Le client reçoit le message sur WhatsApp (tu appuies sur envoyer). ---
  if (sec) sec.insertAdjacentHTML('beforeend',
    '<div class="panel hide" id="lyP"><strong>🎁 الوفاء (Fidélité)</strong><div class="mini" id="lyInfo" style="margin:6px 0"></div>' +
    '<button class="btn gold" id="lyRw">🎁 مكافآت تستنى</button><button class="btn light" id="lyCl">👥 الحرفاء المسجلين</button><button class="btn light" id="lyBd">🎂 أعياد ميلاد (7 أيام)</button></div>');
  const fmtM = m => money((Number(m) || 0) / 1000);
  async function lyPending() {
    const r = await sb.from('loyalty_cards')
      .select('id,total_millimes,reward_millimes,completed_at,customers(first_name,last_name,phone)')
      .not('completed_at', 'is', null).eq('reward_sent', false).order('completed_at');
    return r.error ? null : r.data;
  }
  async function lyRefresh() {
    if (!user || !$('lyInfo')) return;
    const d = await lyPending();
    $('lyInfo').textContent = d == null ? 'ما تحمّلتش. شغّل fidelite.sql في Supabase' : d.length ? '🎁 ' + d.length + ' مكافأة تستنى الإرسال' : 'ما فما حتى مكافأة تستنى ✅';
    $('lyRw').textContent = '🎁 مكافآت تستنى' + (d && d.length ? ' (' + d.length + ')' : '');
    const bd = await lyBirthdays();
    if (bd && bd.length) { $('lyInfo').textContent += ' · 🎂 ' + bd.length + ' عيد ميلاد في 7 أيام'; $('lyBd').textContent = '🎂 أعياد ميلاد (' + bd.length + ')'; }
  }
  // anniversaires des 7 prochains jours (la date de naissance est déjà enregistrée à l'inscription)
  async function lyBirthdays() {
    const r = await sb.from('customers').select('first_name,last_name,phone,birth_date').limit(2000);
    if (r.error) return null;
    const t0 = new Date(); t0.setHours(0, 0, 0, 0);
    return r.data.map(c => {
      const p = String(c.birth_date || '').split('-').map(Number); if (p.length < 3) return null;
      let n = new Date(t0.getFullYear(), p[1] - 1, p[2]); if (n < t0) n = new Date(t0.getFullYear() + 1, p[1] - 1, p[2]);
      return { c, days: Math.round((n - t0) / 864e5), age: n.getFullYear() - p[0], d: p[2] + '/' + p[1] };
    }).filter(x => x && x.days <= 7).sort((a, b) => a.days - b.days);
  }
  $('lyBd').onclick = async () => {
    const l = await lyBirthdays();
    if (l == null) return toast('ما تحمّلتش. تأكد أنك شغّلت fidelite.sql');
    if (!l.length) return toast('ما فما حتى عيد ميلاد في 7 أيام 🎂');
    const d = await dlg({ title: '🎂 أعياد ميلاد', msg: 'اضغط على حريف باش تبعثلو تهنئة WhatsApp', buttons: l.map((x, i) => ({ t: (x.days === 0 ? '🎉 اليوم · ' : x.d + ' · ') + x.c.first_name + ' ' + x.c.last_name + ' (' + x.age + ')', cls: x.days === 0 ? 'gold' : '', v: i })).concat([{ t: 'سكّر', v: null }]) });
    if (!d || d.v == null) return;
    const x = l[d.v].c, w = waLink(x.phone, 'عيد ميلاد سعيد ' + x.first_name + ' 🎂🎉\nكل عام وانت بخير. فريق Almas يستناك باش نحتفلو معاك ☕');
    w ? window.open(w, '_blank') : toast('ما عندوش رقم تلفون');
  };
  const lyShow = u => { $('lyP').classList.toggle('hide', !u); const g = $('gfP'); if (g) g.classList.toggle('hide', !u); const hp = $('hhP'); if (hp) hp.classList.toggle('hide', !u); const kp = $('pkP'); if (kp) kp.classList.toggle('hide', !u); const pp = $('ptP'); if (pp) pp.classList.toggle('hide', !u); const rp = $('rtP'); if (rp) rp.classList.toggle('hide', !u); const whp = $('whP'); if (whp) whp.classList.toggle('hide', !u); const op = $('ofP'); if (op) op.classList.toggle('hide', !u); const bp = $('bdP'); if (bp) bp.classList.toggle('hide', !u); const trp = $('trP'); if (trp) trp.classList.toggle('hide', !u); const sp = $('soP'); if (sp) sp.classList.toggle('hide', !u); const tp = $('tmP'); if (tp) tp.classList.toggle('hide', !u); const sfp = $('shfP'); if (sfp) sfp.classList.toggle('hide', !u); const hp2 = $('shP'); if (hp2) hp2.classList.toggle('hide', !u); if (u) { lyRefresh(); if (window.almasPkRefresh) window.almasPkRefresh(); if (window.almasHH) window.almasHH(); if (window.almasOffers) window.almasOffers(); if (window.almasBday) window.almasBday(); if (window.almasTier) window.almasTier(); if (window.almasSold) window.almasSold(); if (window.almasPrep) window.almasPrep(); if (window.almasShifts) window.almasShifts(); if (window.almasShop) window.almasShop(); } };
  sb.auth.onAuthStateChange((_e, s) => lyShow(s && s.user));
  sb.auth.getSession().then(r => lyShow(r.data.session && r.data.session.user));
  $('lyRw').onclick = async () => {
    const d = await lyPending();
    if (d == null) return toast('ما تحمّلتش. تأكد أنك شغّلت fidelite.sql');
    if (!d.length) return toast('ما فما حتى مكافأة تستنى ✅');
    const r = await dlg({ title: '🎁 مكافآت الوفاء', msg: 'اختار حريف باش تبعثلو رسالة WhatsApp', buttons: d.map((x, i) => ({ t: x.customers.first_name + ' ' + x.customers.last_name + ' — ' + fmtM(x.reward_millimes), cls: i ? '' : 'gold', v: i })).concat([{ t: 'سكّر', v: null }]) });
    if (!r || r.v == null) return;
    const x = d[r.v], c = x.customers;
    const msg = 'مبروك ' + c.first_name + ' 🎉\nكمّلت 10 كوموندات في Almas وربحت ' + fmtM(x.reward_millimes) + ' (10% من ' + fmtM(x.total_millimes) + ').\nتنجم تستعملها في زيارتك الجاية. وتحلّتلك بطاقة جديدة 🎁';
    const l = waLink(c.phone, msg);
    if (!l) return toast('ما عندوش رقم تلفون');
    window.open(l, '_blank');
    if (await askConfirm('المكافأة', 'تبعثت الرسالة لـ ' + c.first_name + '؟ نسجّلها كمبعوثة.', 'إيه، تبعثت')) {
      const u = await sb.from('loyalty_cards').update({ reward_sent: true, reward_sent_at: new Date().toISOString() }).eq('id', x.id);
      toast(u.error ? 'ما تسجّلتش. عاود جرّب' : 'تسجّلت ✅'); lyRefresh();
    }
  };
  $('lyCl').onclick = async () => {
    const r = await sb.from('customers').select('id,first_name,last_name,phone', { count: 'exact' }).order('created_at', { ascending: false }).limit(60);
    if (r.error) return toast('ما تحمّلتش. تأكد أنك شغّلت fidelite.sql');
    if (!r.data.length) return toast('ما فما حتى حريف مسجّل بعد');
    const d = await dlg({ title: '👥 الحرفاء (' + (r.count || r.data.length) + ')', msg: 'اضغط على حريف: كاشيات، رصيد، WhatsApp', buttons: r.data.map((x, i) => ({ t: x.first_name + ' ' + x.last_name + ' · ' + x.phone, v: i })).concat([{ t: 'سكّر', v: null }]) });
    if (d && d.v != null) clientActions(r.data[d.v]);
  };
  // ===== 🎁 Cadeaux / bons : outils communs =====
  const fD = d => d ? new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
  const dIso = (v, end) => v ? new Date(v + (end ? 'T23:59:59' : 'T00:00:00')).toISOString() : null;
  const vTxt = (f, u) => f && u ? 'من ' + fD(f) + ' إلى ' + fD(u) : u ? 'إلى ' + fD(u) : f ? 'من ' + fD(f) : 'بلا تاريخ (ما ينتهيش)';
  const ST = { general: 'عادي', active: 'صالح', upcoming: 'يبدا لاحقا', expired: 'انتهى' };
  const DEF_TITLE = '🎁 هدية من الماس', DEF_MSG = 'مرحبا بيك في الماس 💎\nفرحنا بيك وزدناك رصيد تستعملو عندنا';
  const giftErr = m => /date_invalide/.test(m) ? 'التواريخ غالطة (تاريخ النهاية فات ولا قبل البداية)' : /montant_invalide/.test(m) ? 'المبلغ غالط' : /nombre_invalide/.test(m) ? 'عدد الـ bons غالط' : /titre_vide/.test(m) ? 'اكتب عنوان' : /aucun_client/.test(m) ? 'ما فما حتى حريف' : /deja_utilise/.test(m) ? 'هالرصيد تستعمل جزء منو، ما ينجمش يتنحى' : 'ما تمّتش العملية. تأكد أنك دخلت cadeaux SQL في Supabase';
  const stampsHtml = n => '<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin:8px 0;direction:rtl">' +
    Array.from({ length: 10 }, (_, i) => '<span style="aspect-ratio:1/1;border-radius:50%;display:grid;place-items:center;font-weight:800;' +
      (i < n ? 'background:#28784c;color:#fff;border:2px solid #28784c;font-size:18px' : 'border:2px dashed #d7ad70;color:#8b7b68') + '">' + (i < n ? '✓' : i + 1) + '</span>').join('') + '</div>';
  const remOf = c => c.state === 'general' ? c.amount : c.amount - c.used;   // reste d'un crédit

  // ===== Fiche client : carte de fidélité + solde + crédits + actions =====
  async function clientActions(x) {
    const [i, cr, ck] = await Promise.all([
      sb.rpc('owner_customer_info', { p_customer: x.id }),
      sb.rpc('owner_credits', { p_customer: x.id }),
      sb.from('loyalty_cards').select('completed_at,total_millimes,reward_millimes,reward_sent').eq('customer_id', x.id).not('completed_at', 'is', null).order('completed_at', { ascending: false }).limit(3)
    ]);
    const inf = i.data || {}, credits = cr.data || [], done = ck.data || [], n = Math.min(10, Number(inf.stamps) || 0);
    const live = credits.filter(c => (c.state === 'active' || c.state === 'upcoming') && remOf(c) > 0 || (c.state === 'general' && c.amount > 0));
    const html =
      '<div style="background:#fffdf9;border:1.5px solid #d7ad70;border-radius:14px;padding:10px;margin:8px 0">' +
      '<div style="display:flex;justify-content:space-between;font-weight:800"><span>🎁 بطاقة الوفاء</span><span>' + n + '/10</span></div>' + stampsHtml(n) +
      '<div class="mini">كي تكمّل 10 كوموندات يربح 10% من المبلغ الكل</div>' +
      (done.length ? '<div class="mini" style="margin-top:6px">' + done.map(k => '🏆 ' + fD(k.completed_at) + ' — ' + fmtM(k.reward_millimes) + (k.reward_sent ? ' ✅ تبعثت' : ' ⏳ تستنى')).join('<br>') + '</div>' : '') +
      '</div>' +
      '<div style="background:#e8f3ec;color:#28784c;border-radius:12px;padding:9px 11px;font-weight:800;margin:6px 0">🎁 الرصيد المتاح توّا: ' + fmtM(inf.balance || 0) + '</div>' +
      '<div style="background:#fff3d6;color:#7a4a12;border-radius:12px;padding:9px 11px;font-weight:800;margin:6px 0">🎟️ رصيد البطاقات: ' + (inf.cups > 0 ? inf.cups + ' وحدة باقية' : 'ما عندوش') + '</div>' +
      (credits.length ? '<div style="margin:6px 0;font-size:12px;line-height:1.8"><strong>🎁 أرصدة الهدية</strong>' + credits.slice(0, 8).map(c =>
        '<div style="border-top:1px solid #e9dfd1;padding:4px 0;' + (c.state === 'expired' ? 'opacity:.5' : '') + '">' + fmtM(c.amount) + (c.state === 'general' ? '' : ' (الباقي ' + fmtM(remOf(c)) + ')') +
        ' · ' + safe(c.gift || c.note || 'هدية') + '<br><span style="color:#8b7b68">' + ST[c.state] + ' — ' + (c.state === 'general' ? 'بلا تاريخ' : vTxt(c.valid_from, c.valid_until)) + '</span></div>').join('') + '</div>' : '');
    const d = await dlg({
      title: x.first_name + ' ' + x.last_name, msg: '📞 ' + x.phone, html,
      buttons: [{ t: '➕ زيد كاشي', cls: 'gold', v: 'add' }, { t: '➖ نحّي آخر كاشي', v: 'rm' }, { t: '🎁 زيد رصيد هدية', v: 'bal' }]
        .concat(live.length ? [{ t: '🗑️ نحّي رصيد هدية', v: 'del' }] : [])
        .concat([{ t: '🎟️ بيع بطاقة', v: 'pack' }, { t: '🗂️ بطاقاتو (شوف / بدّل / نحّي)', v: 'cards' }, { t: '⭐ نقاطو', v: 'pts' }])
        .concat([{ t: '🎁 استعمل الرصيد', v: 'use' }, { t: '💬 WhatsApp', v: 'wa' }, { t: 'سكّر', v: null }])
    });
    if (!d || !d.v) return;
    if (d.v === 'wa') { const l = waLink(x.phone, 'السلام ' + x.first_name); return l && window.open(l, '_blank'); }
    if (d.v === 'bal') await addBalanceDlg(x, inf);
    else if (d.v === 'del') await removeCreditDlg(x, live);
    else if (d.v === 'pack') await pkSell(x);
    else if (d.v === 'cards') await pkCards(x);
    else if (d.v === 'pts') await ptCustomer(x);
    else if (d.v === 'use') {
      if (!(inf.balance > 0)) toast('ما عندوش رصيد هدية');
      else {
        const open = (db.tables || []).filter(t => t.items && t.items.length);
        const cartTot = cart.reduce((s, c) => s + c.price * c.q, 0);
        const opts = [];
        if (cart.length && cartTot > 0) opts.push({ t: '🛒 السلة الحالية (بلا طاولة) — ' + money(cartTot), cls: 'gold', k: 'cart' });
        open.forEach(t => opts.push({ t: tl(t.id) + ' — ' + money(t.items.reduce((s, c) => s + c.price * c.q, 0)), k: t.id }));
        if (!opts.length) toast('زيد الحاجة للسلة (بيع) ولا لطاولة الأول، وبعد اخصم الرصيد');
        else {
          const p = await dlg({ title: '🎁 استعمل الرصيد — ' + x.first_name, msg: 'الرصيد: ' + fmtM(inf.balance) + '\nاختار وين يتخصّم', buttons: opts.map((o, j) => ({ t: o.t, cls: o.cls, v: j })).concat([{ t: 'إلغاء', v: null }]) });
          if (p && p.v != null) { if (opts[p.v].k === 'cart') await redeemOnCart(x.id, inf); else await redeemOnTable(opts[p.v].k, x.id, inf); }
        }
      }
    } else if (d.v === 'add') {
      const a = await dlg({ title: '➕ كاشي لـ ' + x.first_name, msg: 'مبلغ الكوموند بالدينار (يدخل في حساب الـ10%). اكتب 0 كان ما تحبش', input: { type: 'number', value: 0 }, buttons: [{ t: 'زيد', cls: 'gold', v: 'ok' }, { t: 'إلغاء', v: null }] });
      if (a && a.v === 'ok') {
        const mm = Math.max(0, Math.round((Number(a.text) || 0) * 1000));
        const r = await sb.rpc('owner_add_stamp', { p_customer: x.id, p_amount: mm });
        toast(r.error ? 'ما تزادتش. عاود جرّب' : r.data.completed ? '🎉 تكمّلت الفيش! الرصيد: ' + fmtM(r.data.info.balance) : '✅ تزاد كاشي (' + r.data.info.stamps + '/10)');
      }
    } else if (d.v === 'rm') {
      if (await askConfirm('نحّي كاشي', 'نحّي آخر كاشي من فيش ' + x.first_name + '؟', 'نحّي')) {
        const r = await sb.rpc('owner_remove_stamp', { p_customer: x.id });
        toast(r.error ? (/aucune_case/.test(r.error.message) ? 'ما فما حتى كاشي في الفيش الحالية' : 'ما تنحّاش. عاود جرّب') : 'تنحّى كاشي (' + r.data.info.stamps + '/10)');
      }
    }
    lyRefresh();
    return clientActions(x);   // on rouvre la carte mise à jour
  }

  // 🔔 Web Push aux clients abonnés (Edge Function « notify-customers », réservée au patron connecté)
  async function pushGift(title, body, ids) {
    try {
      const r = await sb.functions.invoke('notify-customers', { body: { title, body: body || '', customer_ids: ids || null } });
      return r.error ? null : (r.data && r.data.sent) || 0;
    } catch (_) { return null; }
  }

  // ➕ Solde cadeau : montant + message + dates de validité (facultatives) + notification au client
  async function addBalanceDlg(x, inf) {
    let f = {};
    const r = await dlg({
      title: '🎁 رصيد هدية لـ ' + x.first_name, msg: 'الرصيد الحالي: ' + fmtM(inf.balance || 0),
      html: '<input class="field" id="gA" type="number" inputmode="decimal" step="any" placeholder="المبلغ بالدينار">' +
        '<input class="field" id="gT" placeholder="العنوان" value="' + DEF_TITLE + '">' +
        '<textarea class="field" id="gM" rows="3">' + DEF_MSG + '</textarea>' +
        '<div class="mini">صالح من (اختياري)</div><input class="field" id="gF" type="date">' +
        '<div class="mini">صالح إلى (اختياري — بعدها الرصيد يتلغى)</div><input class="field" id="gU" type="date">' +
        '<label class="yrow"><input type="checkbox" id="gN" checked style="width:auto"> ابعثلو إشعار</label>',
      buttons: [{ t: 'زيد', cls: 'gold', v: 'ok' }, { t: 'إلغاء', v: null }],
      onMount: w => { f = { a: w.querySelector('#gA'), t: w.querySelector('#gT'), m: w.querySelector('#gM'), f: w.querySelector('#gF'), u: w.querySelector('#gU'), n: w.querySelector('#gN') }; }
    });
    if (!r || r.v !== 'ok') return;
    const mm = Math.round((Number(f.a.value) || 0) * 1000);
    if (mm <= 0) return toast('المبلغ غالط');
    const from = dIso(f.f.value), until = dIso(f.u.value, true);
    const q = f.n.checked
      ? await sb.rpc('owner_send_gift', { p_kind: 'grant', p_title: f.t.value.trim() || DEF_TITLE, p_message: f.m.value.trim(), p_amount: mm, p_from: from, p_until: until, p_max: null, p_customers: [x.id] })
      : await sb.rpc('owner_add_balance', { p_customer: x.id, p_amount: mm, p_note: f.t.value.trim() || null, p_from: from, p_until: until });
    if (q.error) return toast(giftErr(q.error.message));
    const ps = f.n.checked ? await pushGift(f.t.value.trim() || DEF_TITLE, f.m.value.trim() + '\n' + fmtM(mm) + ' — ' + vTxt(from, until), [x.id]) : null;
    toast('🎁 تزاد ' + fmtM(mm) + (f.n.checked ? ' + إشعار في تطبيقو' + (ps ? ' + 🔔 push' : '') : '') + (until ? ' — صالح ' + vTxt(from, until) : ''));
  }

  // 🗑️ Retirer un solde cadeau (la partie déjà utilisée reste utilisée)
  async function removeCreditDlg(x, live) {
    const d = await dlg({
      title: '🗑️ نحّي رصيد هدية', msg: 'اختار الرصيد الي تحب تنحيه من ' + x.first_name,
      buttons: live.map((c, j) => ({ t: fmtM(remOf(c)) + ' · ' + (c.gift || c.note || 'هدية') + ' · ' + (c.state === 'general' ? 'بلا تاريخ' : vTxt(c.valid_from, c.valid_until)), v: j })).concat([{ t: 'رجوع', v: null }])
    });
    if (!d || d.v == null) return;
    const c = live[d.v];
    if (!(await askConfirm('نحّي الرصيد', 'نحّي ' + fmtM(remOf(c)) + ' من رصيد ' + x.first_name + '؟' + (c.state !== 'general' && c.used > 0 ? '\n(الجزء الي تستعمل يبقى مستعمل)' : ''), 'نحّي'))) return;
    const r = await sb.rpc('owner_remove_credit', { p_credit: c.id });
    toast(r.error ? giftErr(r.error.message) : '🗑️ تنحّى الرصيد — الرصيد توّا: ' + fmtM((r.data && r.data.balance) || 0));
  }

  // ===== 🎁 Panneau « هدايا و Bons » : envoi à tous ou à une sélection, valable sur une période =====
  if (sec) sec.insertAdjacentHTML('beforeend',
    '<div class="panel hide" id="gfP"><strong>🎁 هدايا و Bons للحرفاء</strong><div class="mini" style="margin:6px 0">ابعث رصيد هدية (لكل حريف) ولا Bon (عدد محدود، الأوائل يستعملوه) مع إشعار يوصل للحريف</div>' +
    '<button class="btn gold" id="gfNew">🎁 ابعث هدية / Bon</button><button class="btn light" id="gfList">📊 الهدايا المبعوثة</button></div>');
  $('gfNew').onclick = giftNew;
  $('gfList').onclick = giftList;

  // ===== ☕ بطاقات القهاوي (Packs prépayés) : عروض بالأسعار، طلبات الحرفاء، بيع مباشر =====
  if (sec) sec.insertAdjacentHTML('beforeend',
    '<div class="panel hide" id="pkP"><strong>🎟️ بطاقات القهاوي والأرتيكلات (5 / 10 / 20…)</strong><div class="mini" style="margin:6px 0">الحريف يشري بطاقة بسعر أقل (قهاوي ولا كريب ولا بيتزا…)، وفي كل كوموند يختار قداش من وحدة يستعمل. أنت تحدّد العروض والأسعار هنا، والحريف يطلب من المنيو (🎟️) وانت تفعّل كي يخلّص.</div>' +
    '<div class="mini" id="pkInfo" style="margin:6px 0;font-weight:700">…</div>' +
    '<button class="btn gold" id="pkReq">⏳ طلبات الشراء</button><button class="btn light" id="pkAll">🗂️ بطاقات الحرفاء</button><button class="btn light" id="pkOff">⚙️ عروض البطاقات والأسعار</button></div>');
  const toMm = v => Math.round(Number(String(v).replace(',', '.')) * 1000);
  const PM = [['cash', '💵 كاش'], ['card', '💳 كارت'], ['d17', '📱 D17'], ['flouci', '📲 Flouci'], ['walleti', '👛 Walleti']];
  const pkMsg = m => /date_invalide/.test(m) ? 'مدة ولا تاريخ الصلوحية غالط' : /carte_introuvable/.test(m) ? 'البطاقة ما لقيناهاش. حدّث القايمة' : /nombre_invalide/.test(m) ? 'العدد غالط (من 1 حتى 100، والباقي ما يفوتش الجملة)' : /montant_invalide/.test(m) ? 'المبلغ غالط' : /portee_invalide/.test(m) ? 'نوع الأرتيكل غالط' : /demande_introuvable/.test(m) ? 'الطلب تبدّل ولا تلغى. حدّث القايمة' : /client_introuvable/.test(m) ? 'الحريف ما لقيناهش' : 'ما تمّتش العملية. عاود جرّب';
  let pkLast = null;
  async function pkRefresh() {
    if (!user || !$('pkInfo')) return;
    const r = await sb.rpc('owner_pack_requests'), n = r.error ? null : (r.data || []).length;
    $('pkInfo').textContent = n == null ? 'ما تحمّلتش. حدّث الصفحة' : n ? '⏳ ' + n + ' طلب بطاقة يستنى القبض' : 'ما فما حتى طلب يستنى';
    $('pkReq').textContent = '⏳ طلبات الشراء' + (n ? ' (' + n + ')' : '');
    if (n != null) {   // طلب جديد وصل والتطبيق محلول : جرس + رسالة (النوتيفيكاسيون الخارجية تجي من notify-pack)
      if (pkLast != null && n > pkLast) { try { ring(); } catch (_) {} toast('🎟️ طلب بطاقة جديد يستنى القبض'); }
      pkLast = n;
    }
  }
  window.almasPkRefresh = pkRefresh;
  setInterval(() => { if (user) pkRefresh(); }, 20000);
  // الدفعة تتسجّل في الصندوق بالطريقة اللي اختارها الكاشي
  async function pkPay(price) {
    const d = await dlg({ title: '💳 كيفاش خلّص؟', msg: 'المبلغ ' + fmtM(price), buttons: PM.map((m, i) => ({ t: m[1], cls: i === 0 ? 'gold' : 'light', v: m[0] })).concat([{ t: 'إلغاء', v: null }]) });
    return d && d.v ? d.v : null;
  }
  function pkBook(price, method, note, ref) {
    const n = db.cash.length; recordIn(price / 1000, note, ref);
    for (let i = n; i < db.cash.length; i++) if (db.cash[i].type === 'in') db.cash[i].method = method;
    persist();
  }
  const pkIcon = c => /chaude/i.test(c) ? '☕' : /froide/i.test(c) ? '🥤' : /cr[eê]pe/i.test(c) ? '🥞' : /sandwich/i.test(c) ? '🥪' : /pizza/i.test(c) ? '🍕' : /petit/i.test(c) ? '🥐' : /box|offre/i.test(c) ? '🎁' : '🎟️';
  const pkScope = o => o.kind === 'cat' ? 'كل أرتيكلات «' + o.val + '»' : o.kind === 'item' ? 'أرتيكل واحد معيّن' : 'أي أرتيكل في الكوموند';
  const pkTitle = o => (o.icon || '☕') + ' ' + o.cups + ' ' + (o.label || 'قهاوي');
  const pkDays = n => n ? 'صالحة ' + n + ' يوم' : 'بلا تاريخ انتهاء';
  const pkYmd = d => d ? new Date(d).toLocaleDateString('en-CA') : '';   // AAAA-MM-JJ (heure locale)
  const pkAfter = n => n ? pkYmd(Date.now() + n * 864e5) : '';
  // تاريخ الصلوحية : يرجّع { until } (null = بلا تاريخ)، ولا null كان تلغى
  async function pkAskUntil(title, cur) {
    let inp;
    const d = await dlg({ title, msg: 'البطاقة تبقى صالحة حتى آخر النهار الي تختارو',
      html: '<input class="field" id="pkD" type="date" min="' + pkYmd(Date.now()) + '" value="' + safe(cur || '') + '">',
      buttons: [{ t: '✅ أكّد التاريخ', cls: 'gold', v: 'ok' }, { t: '♾️ بلا تاريخ انتهاء', v: 'none' }, { t: 'إلغاء', v: null }],
      onMount: w => { inp = w.querySelector('#pkD'); } });
    if (!d || !d.v) return null;
    if (d.v === 'none') return { until: null };
    if (!inp.value) { toast('اختار تاريخ'); return pkAskUntil(title, cur); }
    if (inp.value < pkYmd(Date.now())) { toast('التاريخ فات'); return pkAskUntil(title, cur); }
    return { until: dIso(inp.value, true) };
  }
  async function pkOffers() {
    const r = await sb.rpc('owner_pack_offers'); if (r.error) return toast('ما تحمّلتش العروض');
    const L = r.data || [];
    const d = await dlg({ title: '⚙️ عروض البطاقات', msg: L.length ? 'اضغط على عرض باش تبدّلو. الحرفاء يشوفو كان الـ ▶️ في المنيو' : 'ما فما حتى عرض. زيد الأول (مثلا 5 / 10 / 20 قهوة، ولا 5 كريب…)',
      buttons: L.map((o, i) => ({ t: (o.active ? '▶️ ' : '⏸️ ') + pkTitle(o) + ' — ' + fmtM(o.price) + (o.valid_days ? ' · ⏳ ' + o.valid_days + ' يوم' : ''), v: i })).concat([{ t: '➕ عرض جديد', cls: 'gold', v: 'new' }, { t: 'سكّر', v: null }]) });
    if (!d || d.v == null) return pkRefresh();
    await pkEdit(d.v === 'new' ? null : L[d.v]);
    return pkOffers();
  }
  const pkSave = (o, x) => sb.rpc('owner_save_pack_offer', { p_id: o ? o.id : null, p_cups: x.cups, p_price: x.price, p_cup_value: x.cup_value, p_active: x.active, p_label: x.label, p_icon: x.icon, p_kind: x.kind, p_val: x.val, p_valid_days: x.valid_days || null });
  async function pkEdit(o) {
    if (o) {
      const a = await dlg({ title: pkTitle(o) + ' — ' + fmtM(o.price), msg: pkScope(o) + '\nقيمة الوحدة: ' + fmtM(o.cup_value) + ' · ' + pkDays(o.valid_days) + ' · ' + (o.active ? 'ظاهر للحرفاء' : 'موقّف'), buttons: [{ t: '✏️ بدّل', cls: 'gold', v: 'edit' }, { t: o.active ? '⏸️ وقّف' : '▶️ فعّل', v: 'tog' }, { t: '🗑️ نحّي', v: 'del' }, { t: 'رجوع', v: null }] });
      if (!a || !a.v) return;
      if (a.v === 'tog') { const r = await pkSave(o, Object.assign({}, o, { active: !o.active })); return r.error && toast(pkMsg(r.error.message)); }
      if (a.v === 'del') { if (await askConfirm('نحّي العرض', 'البطاقات الي تباعت ما تتأثّرش.', 'نحّي')) { const r = await sb.rpc('owner_delete_pack_offer', { p_id: o.id }); if (r.error) toast(pkMsg(r.error.message)); } return; }
    }
    // 1) شنوة تغطّي البطاقة ؟
    const k = await dlg({ title: '🎯 شنوة تغطّي البطاقة؟', msg: 'الحريف في كل كوموند يستعمل وحدة من البطاقة على صنف من هالنوع', buttons: [{ t: '🍽️ أي أرتيكل في الكوموند', cls: 'gold', v: 'any' }, { t: '📂 كل أرتيكلات catégorie (كريب، بيتزا…)', v: 'cat' }, { t: '🎯 أرتيكل واحد معيّن', v: 'item' }, { t: 'إلغاء', v: null }] });
    if (!k || !k.v) return;
    let kind = k.v, val = null, icon = '☕', def = 'قهاوي';
    if (kind === 'cat') {
      const rc = await sb.from('menu_cats').select('name').order('sort'); const cs = (rc.data || []).map(x => x.name);
      if (!cs.length) return toast('ما لقيناش catégories');
      const c = await dlg({ title: '📂 اختار الـ catégorie', buttons: cs.map((n, i) => ({ t: pkIcon(n) + ' ' + n, v: i })).concat([{ t: 'إلغاء', v: null }]) });
      if (!c || c.v == null) return; val = cs[c.v]; icon = pkIcon(val); def = val;
    } else if (kind === 'item') {
      const ri = await sb.from('menu_items').select('id,name,category').order('sort'); const its = ri.data || [];
      if (!its.length) return toast('ما لقيناش أرتيكلات');
      const c = await dlg({ title: '🎯 اختار الأرتيكل', buttons: its.map((n, i) => ({ t: pkIcon(n.category) + ' ' + n.name, v: i })).concat([{ t: 'إلغاء', v: null }]) });
      if (!c || c.v == null) return; val = its[c.v].id; icon = pkIcon(its[c.v].category); def = its[c.v].name;
    }
    if (o && o.kind === kind && (kind === 'any' || o.val === val)) def = o.label || def;
    // 2) الاسم والعدد والأسعار
    const lb = await askText('🏷️ اسم الوحدة', 'يظهر للحريف (مثلا: قهاوي، كريب، بيتزا)', def);
    if (lb === null) return; const label = lb.trim().slice(0, 24) || def;
    const c = await askText('🔢 العدد', 'كم وحدة في البطاقة؟ (مثلا 5 أو 10 أو 20)', o ? String(o.cups) : '');
    if (c === null) return; const cups = parseInt(c, 10);
    if (!(cups >= 1 && cups <= 100)) return toast('عدد غالط');
    const cv = await askText('💵 قيمة الوحدة الواحدة بالدينار', 'أقصى مبلغ تغطّيه الوحدة الواحدة (عادة سعر الأرتيكل العادي، مثلا 2.5). كان الحريف طلب أغلى، يخلّص الفرق.', o ? String(o.cup_value / 1000) : '');
    if (cv === null) return; const cvm = toMm(cv);
    if (!(cvm > 0)) return toast('المبلغ غالط');
    const pr = await askText('💰 سعر البطاقة كاملة بالدينار', cups + ' × ' + fmtM(cvm) + ' = ' + fmtM(cups * cvm) + ' بالسعر العادي. اكتب السعر المخفّض (مثلا ' + ((cups * cvm * 0.85) / 1000).toFixed(3) + ')', o ? String(o.price / 1000) : '');
    if (pr === null) return; const prm = toMm(pr);
    if (!(prm >= 0) || isNaN(prm)) return toast('المبلغ غالط');
    const vd = await askText('⏳ مدة الصلوحية بالأيام', 'قداش من يوم تبقى البطاقة صالحة من نهار الخلاص؟ (مثلا 30). خليها فارغة ولا 0 = بلا تاريخ انتهاء', o && o.valid_days ? String(o.valid_days) : '');
    if (vd === null) return; const days = vd.trim() === '' ? 0 : Number(vd.trim());
    if (!(Number.isInteger(days) && days >= 0 && days <= 1825)) return toast('المدة غالطة (من 0 حتى 1825 يوم)');
    const r = await pkSave(o, { cups, price: prm, cup_value: cvm, active: o ? o.active : true, label, icon, kind, val, valid_days: days || null });
    toast(r.error ? pkMsg(r.error.message) : '✅ تسجّل العرض');
  }
  async function pkRequests() {
    const r = await sb.rpc('owner_pack_requests'); if (r.error) return toast('ما تحمّلتش الطلبات');
    const L = r.data || []; pkRefresh();
    if (!L.length) return toast('ما فما حتى طلب يستنى');
    const d = await dlg({ title: '⏳ طلبات شراء البطاقات', msg: 'الحريف يخلّص في الكاسة وانت تفعّل', buttons: L.map((x, i) => ({ t: x.first + ' ' + x.last + ' — ' + (x.icon || '☕') + ' ' + x.cups + ' ' + (x.label || 'قهاوي') + ' — ' + fmtM(x.price), v: i })).concat([{ t: 'سكّر', v: null }]) });
    if (!d || d.v == null) return;
    const x = L[d.v];
    const money = x.gift_kind === 'balance';   // 💵 هدية رصيد لصاحب : ما فماش بطاقة ولا صلوحية
    const a = await dlg({ title: x.first + ' ' + x.last, msg: '📞 ' + x.phone + '\n' + (money ? (x.icon || '💵') + ' ' + x.label + ' بـ ' + fmtM(x.price) : (x.icon || '☕') + ' ' + x.cups + ' ' + (x.label || 'قهاوي') + ' بـ ' + fmtM(x.price) + '\n⏳ ' + pkDays(x.valid_days) + (x.valid_days ? ' (حتى ' + fD(pkAfter(x.valid_days)) + ')' : '') + '\nتنجم تبدّل التاريخ بعد من «بطاقات الحرفاء»'), buttons: [{ t: money ? '✅ قبضت الفلوس — عدّي الرصيد' : '✅ قبضت الفلوس — فعّل البطاقة', cls: 'gold', v: 'ok' }, { t: '🗑️ إلغاء الطلب', v: 'no' }, { t: 'رجوع', v: null }] });
    if (a && a.v === 'ok') {
      const m = await pkPay(x.price); if (!m) return pkRequests();
      const q = await sb.rpc('owner_confirm_pack_request', { p_request: x.id });
      if (q.error) toast(pkMsg(q.error.message));
      else { pkBook(x.price, m, (x.icon || '☕') + (money ? ' ' : ' بطاقة ') + (x.label || 'قهاوي') + ' — ' + x.first + ' ' + x.last + (money ? '' : ' (' + x.cups + ')'), 'pack-' + x.id); toast(money ? '✅ تعدّى الرصيد وتسجّلت الفلوس في الصندوق' : '✅ تفعّلت البطاقة وتسجّلت الفلوس في الصندوق'); }
    } else if (a && a.v === 'no' && await askConfirm('إلغاء الطلب', 'نلغي طلب ' + x.first + '؟', 'إلغاء')) {
      const q = await sb.rpc('owner_cancel_pack_request', { p_request: x.id }); toast(q.error ? pkMsg(q.error.message) : 'تلغى الطلب');
    }
    return pkRequests();
  }
  // بيع مباشر من فيش الحريف (بلا طلب)
  async function pkSell(x) {
    const g = await sb.rpc('owner_pack_offers'); if (g.error) return toast('ما تحمّلتش العروض');
    const L = (g.data || []).filter(o => o.active);
    const d = await dlg({ title: '🎟️ بيع بطاقة — ' + x.first_name, msg: L.length ? 'اختار العرض' : 'ما فما حتى عرض. زيدو من الإعدادات', buttons: L.map((o, i) => ({ t: pkTitle(o) + ' — ' + fmtM(o.price), cls: i === 0 ? 'gold' : 'light', v: i })).concat([{ t: 'إلغاء', v: null }]) });
    if (!d || d.v == null) return;
    const o = L[d.v], v = await pkAskUntil('⏳ صالحة حتى وقتاش؟', pkAfter(o.valid_days)); if (!v) return;
    const m = await pkPay(o.price); if (!m) return;
    const r = await sb.rpc('owner_sell_pack', { p_customer: x.id, p_cups: o.cups, p_cup_value: o.cup_value, p_price: o.price, p_title: o.label, p_until: v.until, p_icon: o.icon, p_kind: o.kind, p_val: o.val });
    if (r.error) return toast(pkMsg(r.error.message));
    pkBook(o.price, m, (o.icon || '☕') + ' بطاقة ' + o.label + ' — ' + x.first_name + ' ' + x.last_name + ' (' + o.cups + ')', 'pack-' + Date.now().toString(36));
    toast('✅ تفعّلت البطاقة وتسجّلت الفلوس في الصندوق');
  }
  // ===== 🗂️ بطاقات الحرفاء : شوف، بدّل، نحّي (x = حريف واحد، ولا الكل) =====
  const PK_ST = { active: '🟢', empty: '⚪ كملت', expired: '🔴 انتهت' };
  const pkUntilTxt = p => p.until ? 'حتى ' + fD(p.until) : 'بلا تاريخ';
  async function pkCards(x, all, q) {
    const r = await sb.rpc('owner_all_packs', { p_customer: x ? x.id : null, p_all: !!all });
    if (r.error) return toast('ما تحمّلتش البطاقات');
    const norm = t => String(t || '').toLowerCase();
    const L = (r.data || []).filter(p => !q || norm(p.first + ' ' + p.last + ' ' + p.phone).includes(norm(q)));
    const btns = L.map((p, i) => ({ t: PK_ST[p.state] + ' ' + (x ? '' : p.first + ' ' + p.last + ' — ') + (p.icon || '☕') + ' ' + p.label + ' ' + p.left + '/' + p.total + ' · ' + pkUntilTxt(p), v: i }));
    if (!x) btns.push({ t: q ? '✖️ نحّي البحث «' + q + '»' : '🔎 لوّج على حريف', v: 'find' });
    btns.push({ t: all ? '🟢 الصالحة برك' : '📜 ورّي الكل (الكاملة والمنتهية)', v: 'all' }, { t: 'رجوع', v: null });
    const d = await dlg({ title: x ? '🗂️ بطاقات ' + x.first_name : '🗂️ بطاقات الحرفاء (' + L.length + ')', msg: L.length ? 'اضغط على بطاقة باش تبدّلها ولا تنحيها' : all ? 'ما فما حتى بطاقة' : 'ما فما حتى بطاقة صالحة', buttons: btns });
    if (!d || d.v == null) return;
    if (d.v === 'all') return pkCards(x, !all, q);
    if (d.v === 'find') {
      if (q) return pkCards(x, all);
      const t = await askText('🔎 البحث', 'الإسم ولا اللقب ولا التلفون', '');
      return pkCards(x, all, t || undefined);
    }
    await pkCard(L[d.v]);
    return pkCards(x, all, q);
  }
  async function pkCard(p) {
    const a = await dlg({ title: (p.icon || '☕') + ' ' + p.label + ' — ' + p.first + ' ' + p.last,
      msg: '📞 ' + p.phone + '\nالباقي: ' + p.left + ' من ' + p.total + '\nالصلوحية: ' + pkUntilTxt(p) + (p.state === 'expired' ? ' (انتهت)' : '') + '\nقيمة الوحدة: ' + fmtM(p.cup_value) + '\nتشرات: ' + fD(p.created) + ' بـ ' + fmtM(p.price),
      buttons: [{ t: '🔢 بدّل العدد', cls: 'gold', v: 'num' }, { t: '📅 بدّل تاريخ الصلوحية', v: 'date' }, { t: '🗑️ نحّي البطاقة', v: 'del' }, { t: 'رجوع', v: null }] });
    if (!a || !a.v) return;
    let r;
    if (a.v === 'del') {
      if (!(await askConfirm('نحّي البطاقة', 'نحّي بطاقة «' + p.label + '» متاع ' + p.first + '؟' + (p.left > 0 ? '\n' + p.left + ' وحدة باقية باش تضيع.' : '') + '\nالفلوس ما ترجعش أوتوماتيك: كان رجّعتهالو سجّلها في الصندوق.', 'نحّي'))) return;
      r = await sb.rpc('owner_delete_pack', { p_pack: p.id });
    } else if (a.v === 'num') {
      const t = await askText('🔢 جملة الوحدات في البطاقة', 'من 1 حتى 100', String(p.total)); if (t === null) return;
      const total = Number(t); if (!(Number.isInteger(total) && total >= 1 && total <= 100)) return toast('عدد غالط');
      const l = await askText('🔢 قداش باقي للحريف؟', 'من 0 حتى ' + total, String(Math.min(p.left, total))); if (l === null) return;
      const left = Number(l); if (l.trim() === '' || !(Number.isInteger(left) && left >= 0 && left <= total)) return toast('عدد غالط');
      r = await sb.rpc('owner_update_pack', { p_pack: p.id, p_left: left, p_total: total, p_until: null, p_set_until: false });
    } else {
      const v = await pkAskUntil('📅 صالحة حتى وقتاش؟', pkYmd(p.until)); if (!v) return;
      r = await sb.rpc('owner_update_pack', { p_pack: p.id, p_left: p.left, p_total: p.total, p_until: v.until, p_set_until: true });
    }
    toast(r.error ? pkMsg(r.error.message) : a.v === 'del' ? '🗑️ تنحّات البطاقة' : '✅ تبدّلت البطاقة');
  }
  $('pkReq').onclick = pkRequests;
  $('pkAll').onclick = () => pkCards(null);
  $('pkOff').onclick = pkOffers;

  // ===== ⭐ الدعوة والنقاط : صاحب القهوة يحدّد النقاط والهدايا ; الحريف يبدّلهم وحدو من المنيو =====
  if (sec) sec.insertAdjacentHTML('beforeend',
    '<div class="panel hide" id="ptP"><strong>⭐ دعوة الأصحاب والنقاط</strong><div class="mini" style="margin:6px 0">الحريف يعزم صاحبو، وكي الصاحب يسجّل ويخلّص أول كوموند من المنيو، الحريف يربح نقاط ويبدّلهم بالهدايا الي تحدّدها هنا.</div>' +
    '<button class="btn gold" id="ptSet">⚙️ إعدادات النقاط</button><button class="btn light" id="ptRw">🎁 الهدايا بالنقاط</button><button class="btn light" id="ptCl">👥 نقاط الحرفاء</button></div>');
  // ===== 🎡 عجلة الحظ : صاحب القهوة يحدّد الجوائز والنسب ; الكاشير يأكّد استعمال الهدايا =====
  if (sec) sec.insertAdjacentHTML('beforeend',
    '<div class="panel hide" id="whP"><strong>🎡 عجلة الحظ</strong><div class="mini" style="margin:6px 0">الحريف المتصل يدوّر مرة في النهار ويربح جوائز (النقاط والرصيد يتزادو وحدهم، والهدايا والتخفيضات يوريهم للكاشير). هنا تحدّد الجوائز والنسب وتفعّل العجلة.</div>' +
    '<button class="btn gold" id="whSet">⚙️ إعدادات العجلة</button><button class="btn light" id="whRw">🎁 هدايا للتأكيد (الكاشير)</button></div>');
  if ($('whSet')) { $('whSet').onclick = () => window.almasWheelAdmin ? window.almasWheelAdmin.open() : toast('ملف العجلة ما تحمّلش'); $('whRw').onclick = () => window.almasWheelAdmin ? window.almasWheelAdmin.rewards() : toast('ملف العجلة ما تحمّلش'); }
  // ===== ⭐ تقييمات الحرفاء : التقييمات الضعيفة (3 نجوم وأقل) باش صاحب القهوة يعالجها =====
  if (sec) sec.insertAdjacentHTML('beforeend',
    '<div class="panel hide" id="rtP"><strong>⭐ تقييمات الحرفاء</strong><div class="mini" style="margin:6px 0">التقييمات الضعيفة (3 نجوم وأقل) باش تعالجها. نفس التقييم يوصلك زادة في Telegram.</div>' +
    '<button class="btn gold" id="rtNew">🔴 التقييمات الجديدة</button><button class="btn light" id="rtAll">🗂️ الكل (فيهم المعالجين)</button></div>');
  const rtStars = n => '★'.repeat(n) + '☆'.repeat(5 - n);
  const rtWhere = x => (x.note && /^(🏢|🛵|🚶)/.test(x.note)) ? x.note.split('\n')[0] : x.table_no >= 100 ? '🥡 رقم ' + x.table_no : (x.label || 'طاولة ' + x.table_no);
  async function rtOne(x) {
    const lines = (x.lines || []).map(l => l.name + ' ×' + l.qty).join('، ');
    const d = await dlg({ title: rtStars(x.stars) + ' — ' + rtWhere(x),
      msg: [x.customer ? '👤 ' + x.customer : '', '🕒 ' + new Date(x.created_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }), '🧾 ' + fmtM(x.total_millimes) + (lines ? ' · ' + lines : ''), x.comment ? '💬 ' + x.comment : '(من غير تعليق)'].filter(Boolean).join('\n'),
      buttons: (x.handled ? [] : [{ t: '✅ تعالجت', cls: 'gold', v: 'ok' }]).concat([{ t: 'رجوع', v: null }]) });
    if (d && d.v === 'ok') { const r = await sb.rpc('owner_rating_handled', { p_order: x.order_id }); toast(r.error ? 'ما تمّتش العملية. عاود جرّب' : '✅ تسجّلت كمعالجة'); }
  }
  async function rtList(all) {
    const r = await sb.rpc('owner_ratings', { p_all: !!all }); if (r.error) return toast('ما تحمّلتش التقييمات');
    const L = r.data || [];
    const d = await dlg({ title: all ? '🗂️ كل التقييمات الضعيفة' : '🔴 تقييمات جديدة', msg: L.length ? 'اضغط على تقييم باش تشوف التفاصيل' : 'ما فما حتى تقييم ضعيف 👌',
      buttons: L.map((x, i) => ({ t: (x.handled ? '✅ ' : '🔴 ') + rtStars(x.stars) + ' · ' + rtWhere(x) + (x.comment ? ' — ' + (x.comment.length > 25 ? x.comment.slice(0, 25) + '…' : x.comment) : ''), v: i })).concat([{ t: 'سكّر', v: null }]) });
    if (!d || d.v == null) return;
    await rtOne(L[d.v]);
    return rtList(all);
  }
  if ($('rtNew')) { $('rtNew').onclick = () => rtList(false); $('rtAll').onclick = () => rtList(true); }

  const ptMsg = m => /points_insuffisants/.test(m) ? 'النقاط ما تكفيش' : /message_invalide/.test(m) ? 'الرسالة فارغة ولا طويلة (600 حرف على الأكثر)' : /montant_invalide|invalid input|violates check/.test(m) ? 'العدد غالط' : 'ما تمّتش العملية. عاود جرّب';
  // عدد صحيح بين min و max ؛ null = تلغى
  async function ptInt(title, msg, def, min, max) {
    const v = await askText(title, msg, def == null ? '' : String(def)); if (v === null) return null;
    const n = Number(v.trim());
    if (v.trim() === '' || !(Number.isInteger(n) && n >= min && n <= max)) { toast('اكتب عدد من ' + min + ' حتى ' + max); return null; }
    return n;
  }
  async function ptSettings() {
    const r = await sb.rpc('owner_points_settings'); if (r.error) return toast('ما تحمّلتش الإعدادات');
    const c = r.data;
    const d = await dlg({ title: '⚙️ إعدادات النقاط', msg: (c.enabled ? '🟢 البرنامج يخدم' : '🔴 البرنامج مسكّر (الحرفاء ما يشوفوهش)') + '\nتعزمو: ' + c.invited + ' · خلّصو أول كوموند: ' + c.joined,
      buttons: [{ t: c.enabled ? '⏸️ سكّر البرنامج' : '▶️ حلّ البرنامج', cls: 'gold', v: 'enabled' },
        { t: '🤝 نقاط على كل صاحب جديد: ' + c.per_friend, v: 'per_friend' }, { t: '👋 نقاط ترحيب للصاحب الجديد: ' + c.welcome, v: 'welcome' },
        { t: '🧾 أقل مبلغ لأول كوموند: ' + fmtM(c.min_order), v: 'min_order' }, { t: '🔢 أقصى عدد أصحاب يتحسبو: ' + (c.max_friends || 'بلا حد'), v: 'max_friends' },
        { t: '💬 رسالة الدعوة (خدمات القهوة)', v: 'message' }, { t: 'سكّر', v: null }] });
    if (!d || !d.v) return;
    let val = null;
    if (d.v === 'enabled') {
      if (!c.enabled) { const g = await sb.rpc('owner_point_rewards'); if (!g.error && !(g.data || []).some(x => x.active) && !(await askConfirm('ما فما حتى هدية', 'الحرفاء باش يجمعو نقاط وما عندهمش بشنوة يبدلوهم. تحب تحلّو توّا؟', 'حلّو'))) return ptSettings(); }
      val = c.enabled ? 0 : 1;
    } else if (d.v === 'per_friend') val = await ptInt('🤝 نقاط على كل صاحب جديد', 'قداش من نقطة يربح الحريف على كل صاحب جابو؟', c.per_friend, 0, 100000);
    else if (d.v === 'welcome') val = await ptInt('👋 نقاط الترحيب', 'قداش من نقطة يربح الصاحب الجديد على أول كوموند؟ (0 = حتى شي)', c.welcome, 0, 100000);
    else if (d.v === 'max_friends') val = await ptInt('🔢 أقصى عدد أصحاب', 'بعد هالعدد الحريف ما عادش يربح نقاط على الدعوة (0 = بلا حد)', c.max_friends, 0, 100000);
    else if (d.v === 'min_order') {
      const v = await askText('🧾 أقل مبلغ بالدينار', 'أول كوموند متاع الصاحب لازم تكون على الأقل بهالمبلغ (الجزء المدفوع بالبطاقة ولا الرصيد ما يتحسبش)', String(c.min_order / 1000));
      if (v !== null) { const mm = toMm(v); if (v.trim() !== '' && mm >= 0 && mm <= 1000000) val = mm; else toast('المبلغ غالط'); }
    } else if (d.v === 'message') {
      let ta;
      const m = await dlg({ title: '💬 رسالة الدعوة', msg: 'تتبعث مع الرابط كي الحريف يعزم صاحبو. عرّف فيها بخدمات القهوة.', html: '<textarea class="field" id="ptM" rows="7" maxlength="600">' + safe(c.message) + '</textarea>',
        buttons: [{ t: 'سجّل', cls: 'gold', v: 'ok' }, { t: 'إلغاء', v: null }], onMount: w => { ta = w.querySelector('#ptM'); } });
      if (m && m.v === 'ok') val = ta.value.trim();
    }
    if (val !== null) { const q = await sb.rpc('owner_points_settings', { p: { [d.v]: val } }); toast(q.error ? ptMsg(q.error.message) : '✅ تسجّل'); }
    return ptSettings();
  }
  const ptWhat = o => o.kind === 'balance' ? 'رصيد ' + fmtM(o.amount) + ' يشري بيه الي يحب' : o.pack_kind === 'item' && o.cups === 1 ? 'أرتيكل بلاش (حتى ' + fmtM(o.cup_value) + ')' : o.cups + ' وحدة (' + pkScope({ kind: o.pack_kind, val: o.val }) + ') · حتى ' + fmtM(o.cup_value) + ' للوحدة';
  async function ptRewards() {
    const r = await sb.rpc('owner_point_rewards'); if (r.error) return toast('ما تحمّلتش الهدايا');
    const L = r.data || [];
    const d = await dlg({ title: '🎁 الهدايا بالنقاط', msg: L.length ? 'اضغط على هدية باش تبدّلها. الحرفاء يشوفوهم في بوتون 🎁 في المنيو' : 'ما فما حتى هدية. اختار أرتيكل واكتب قداش من نقطة يلزمو',
      buttons: L.map((o, i) => ({ t: (o.active ? '▶️ ' : '⏸️ ') + o.icon + ' ' + o.label + ' — ' + o.cost + ' نقطة', v: i })).concat([{ t: '➕ أرتيكل هدية', cls: 'gold', v: 'item' }, { t: '➕ بطاقة ولا رصيد هدية', v: 'new' }, { t: 'سكّر', v: null }]) });
    if (!d || d.v == null) return;
    if (d.v === 'item') await ptAddItem(); else await ptEdit(d.v === 'new' ? null : L[d.v]);
    return ptRewards();
  }
  const ptSave = o => sb.rpc('owner_save_point_reward', { p: o });
  // الطريقة السريعة : catégorie ← أرتيكل ← النقاط
  async function ptAddItem() {
    const ri = await sb.from('menu_items').select('id,name,category,price_millimes').order('sort'), all = (ri.data || []).filter(z => z.price_millimes > 0);
    if (!all.length) return toast('ما لقيناش أرتيكلات');
    const cs = Array.from(new Set(all.map(z => z.category)));
    const c = await dlg({ title: '📂 منين الأرتيكل؟', buttons: cs.map((n, i) => ({ t: pkIcon(n) + ' ' + n, v: i })).concat([{ t: 'إلغاء', v: null }]) });
    if (!c || c.v == null) return;
    const its = all.filter(z => z.category === cs[c.v]);
    const a = await dlg({ title: '🎯 اختار الأرتيكل', buttons: its.map((z, i) => ({ t: z.name + ' — ' + fmtM(z.price_millimes), v: i })).concat([{ t: 'رجوع', v: 'back' }]) });
    if (!a || a.v == null) return;
    if (a.v === 'back') return ptAddItem();
    const it = its[a.v];
    const cost = await ptInt('⭐ ' + it.name, 'قداش من نقطة يلزم الحريف باش ياخذو بلاش؟', '', 1, 1000000); if (cost === null) return;
    const r = await ptSave({ id: null, kind: 'pack', pack_kind: 'item', val: it.id, cups: 1, cup_value: it.price_millimes, label: it.name.slice(0, 40), icon: pkIcon(it.category), cost, valid_days: null, active: true });
    toast(r.error ? ptMsg(r.error.message) : '✅ ' + it.name + ' = ' + cost + ' نقطة');
  }
  async function ptEdit(o) {
    if (o) {
      const a = await dlg({ title: o.icon + ' ' + o.label + ' — ' + o.cost + ' نقطة', msg: ptWhat(o) + '\n⏳ ' + pkDays(o.valid_days) + ' · ' + (o.active ? 'ظاهرة للحرفاء' : 'موقّفة'),
        buttons: [{ t: '⭐ بدّل النقاط', cls: 'gold', v: 'cost' }, { t: '✏️ بدّل الكل', v: 'edit' }, { t: o.active ? '⏸️ وقّف' : '▶️ فعّل', v: 'tog' }, { t: '🗑️ نحّي', v: 'del' }, { t: 'رجوع', v: null }] });
      if (!a || !a.v) return;
      if (a.v === 'cost') { const n = await ptInt('⭐ ' + o.label, 'قداش من نقطة؟', o.cost, 1, 1000000); if (n !== null) { const r = await ptSave(Object.assign({}, o, { cost: n })); toast(r.error ? ptMsg(r.error.message) : '✅ تبدّلت النقاط'); } return; }
      if (a.v === 'tog') { const r = await ptSave(Object.assign({}, o, { active: !o.active })); return r.error && toast(ptMsg(r.error.message)); }
      if (a.v === 'del') { if (await askConfirm('نحّي الهدية', 'الي بدّلو نقاطهم قبل ما يتأثّروش.', 'نحّي')) { const r = await sb.rpc('owner_delete_point_reward', { p_id: o.id }); if (r.error) toast(ptMsg(r.error.message)); } return; }
    }
    const k = await dlg({ title: '🎁 شنوة الهدية؟', buttons: [{ t: '🎟️ بطاقة (قهاوي، كريب… ولا أرتيكل)', cls: 'gold', v: 'pack' }, { t: '💰 رصيد بالدينار يشري بيه الي يحب', v: 'balance' }, { t: 'إلغاء', v: null }] });
    if (!k || !k.v) return;
    const x = { id: o ? o.id : null, kind: k.v, active: o ? o.active : true };
    if (k.v === 'balance') {
      const v = await askText('💰 قيمة الرصيد بالدينار', 'مثلا 5', o && o.amount ? String(o.amount / 1000) : ''); if (v === null) return;
      x.amount = toMm(v); if (!(x.amount > 0)) return toast('المبلغ غالط');
      x.icon = '💰';
    } else {
      const s = await dlg({ title: '🎯 شنوة تغطّي؟', buttons: [{ t: '🍽️ أي أرتيكل', cls: 'gold', v: 'any' }, { t: '📂 catégorie كاملة', v: 'cat' }, { t: '🎯 أرتيكل واحد معيّن', v: 'item' }, { t: 'إلغاء', v: null }] });
      if (!s || !s.v) return;
      x.pack_kind = s.v; x.val = null; x.icon = '🎟️'; let price = o && o.cup_value;
      if (s.v === 'cat') {
        const rc = await sb.from('menu_cats').select('name').order('sort'), cs = (rc.data || []).map(z => z.name);
        if (!cs.length) return toast('ما لقيناش catégories');
        const c = await dlg({ title: '📂 اختار الـ catégorie', buttons: cs.map((n, i) => ({ t: pkIcon(n) + ' ' + n, v: i })).concat([{ t: 'إلغاء', v: null }]) });
        if (!c || c.v == null) return; x.val = cs[c.v]; x.icon = pkIcon(x.val);
      } else if (s.v === 'item') {
        const ri = await sb.from('menu_items').select('id,name,category,price_millimes').order('sort'), its = ri.data || [];
        if (!its.length) return toast('ما لقيناش أرتيكلات');
        const c = await dlg({ title: '🎯 اختار الأرتيكل', buttons: its.map((n, i) => ({ t: pkIcon(n.category) + ' ' + n.name, v: i })).concat([{ t: 'إلغاء', v: null }]) });
        if (!c || c.v == null) return; x.val = its[c.v].id; x.icon = pkIcon(its[c.v].category); price = price || its[c.v].price_millimes;
      }
      x.cups = await ptInt('🔢 العدد', 'قداش من وحدة؟ (1 = أرتيكل واحد هدية)', o && o.cups ? o.cups : 1, 1, 100); if (x.cups === null) return;
      const cv = await askText('💵 قيمة الوحدة بالدينار', 'أقصى مبلغ تغطّيه الوحدة (عادة سعر الأرتيكل)', price ? String(price / 1000) : ''); if (cv === null) return;
      x.cup_value = toMm(cv); if (!(x.cup_value > 0)) return toast('المبلغ غالط');
    }
    const lb = await askText('🏷️ اسم الهدية', 'يظهر للحريف', o ? o.label : x.kind === 'balance' ? 'رصيد ' + fmtM(x.amount) : x.cups + ' ' + (x.pack_kind === 'cat' ? x.val : 'هدية'));
    if (lb === null) return; if (!lb.trim()) return toast('اكتب إسم'); x.label = lb.trim();
    x.cost = await ptInt('⭐ بقداش من نقطة؟', 'الحريف يلزمو هالعدد من النقاط باش ياخذها', o ? o.cost : '', 1, 1000000); if (x.cost === null) return;
    const days = await ptInt('⏳ مدة الصلوحية بالأيام', 'من نهار التبديل. 0 = بلا تاريخ انتهاء', o && o.valid_days ? o.valid_days : 0, 0, 1825); if (days === null) return;
    x.valid_days = days || null;
    const r = await ptSave(x); toast(r.error ? ptMsg(r.error.message) : '✅ تسجّلت الهدية');
  }
  async function ptCustomers() {
    const r = await sb.rpc('owner_points_customers'); if (r.error) return toast('ما تحمّلتش');
    const L = r.data || [];
    if (!L.length) return toast('ما فما حتى حريف عندو نقاط ولا دعوة. تنجم تزيد نقاط من فيش الحريف');
    const d = await dlg({ title: '👥 نقاط الحرفاء', msg: 'اضغط على حريف', buttons: L.map((x, i) => ({ t: x.first + ' ' + x.last + ' — ⭐ ' + x.points + ' · 🤝 ' + x.joined + '/' + x.invited, v: i })).concat([{ t: 'سكّر', v: null }]) });
    if (!d || d.v == null) return;
    const x = L[d.v]; await ptCustomer({ id: x.id, first_name: x.first, last_name: x.last });
    return ptCustomers();
  }
  async function ptCustomer(x) {
    const r = await sb.rpc('owner_customer_points', { p_customer: x.id }); if (r.error) return toast('ما تحمّلتش');
    const c = r.data;
    const d = await dlg({ title: '⭐ ' + x.first_name + ' — ' + c.points + ' نقطة', msg: '🤝 عزم ' + c.invited + ' · منهم خلّصو ' + c.joined,
      html: '<div style="max-height:35vh;overflow:auto;font-size:13px;line-height:1.9">' + (c.history || []).map(h => '<div style="border-top:1px solid #e9dfd1"><b dir="ltr">' + (h.points > 0 ? '+' : '') + h.points + '</b> · ' + safe(h.reason) + ' <span style="color:#8b7b68">' + fD(h.created_at) + '</span></div>').join('') + '</div>',
      buttons: [{ t: '➕ زيد نقاط', cls: 'gold', v: 1 }, { t: '➖ نحّي نقاط', v: -1 }, { t: 'رجوع', v: null }] });
    if (!d || !d.v) return;
    const n = await ptInt(d.v > 0 ? '➕ زيد نقاط' : '➖ نحّي نقاط', 'قداش من نقطة؟', '', 1, d.v > 0 ? 1000000 : Math.max(1, c.points)); if (n === null) return ptCustomer(x);
    const q = await sb.rpc('owner_adjust_points', { p_customer: x.id, p_points: n * d.v, p_note: null });
    toast(q.error ? ptMsg(q.error.message) : '✅ تبدّلت النقاط');
    return ptCustomer(x);
  }
  $('ptSet').onclick = ptSettings;
  $('ptRw').onclick = ptRewards;
  $('ptCl').onclick = ptCustomers;

  // ===== 📣 عروض اليوم : رسالة تطلع في نافذة عايمة عند كل حريف يحل المينيو (مرة في النهار لكل عرض) =====
  if (sec) sec.insertAdjacentHTML('beforeend',
    '<div class="panel hide" id="ofP"><strong>📣 عروض اليوم</strong><div class="mini" style="margin:6px 0">تكتب عرض قصير (مثلا «كريب + قهوة بـ 7 د»)، ويطلع في نافذة عايمة أول ما الحريف يحل المينيو</div>' +
    '<div class="mini" id="ofSt" style="margin:6px 0;font-weight:700;white-space:pre-line">…</div>' +
    '<button class="btn gold" id="ofGo">➕ عرض جديد / إدارة العروض</button>' +
    '<button class="btn gold" id="ofCb" style="margin-top:6px">🎁 كومبو (2 أرتيكل أو أكثر بسوم واحد)</button></div>');
  async function ofRefresh() {
    const el = $('ofSt'); if (!el) return;
    const r = await sb.from('daily_offers').select('title,ends_at').eq('active', true).order('created_at', { ascending: false }).limit(10);
    const now = Date.now();
    const live = (r.data || []).filter(o => !o.ends_at || new Date(o.ends_at).getTime() > now);
    el.textContent = r.error ? 'ما تحمّلتش العروض' : live.length ? '🟢 ' + live.length + ' عرض شغّال: ' + live.map(o => o.title).join(' · ') : '⚪ ما فما حتى عرض شغّال';
  }
  async function ofOpen() {
    let f = {};
    let ofMi = []; try { const q = await sb.from('menu_items').select('id,name,category').order('sort'); ofMi = q.data || []; } catch (_) {}
    const draw = async w => {
      const box = w.querySelector('#ofL'); if (!box) return;
      const r = await sb.from('daily_offers').select('*').order('created_at', { ascending: false }).limit(15);
      const now = Date.now();
      box.innerHTML = (r.data || []).map(o => {
        const live = o.active && (!o.ends_at || new Date(o.ends_at).getTime() > now);
        return '<div class="yrow" style="display:flex;gap:6px;align-items:center;padding:6px"><span style="flex:1;min-width:0">' + (live ? '🟢 ' : '⚪ ') + safe(o.icon) + ' <b>' + safe(o.title) + '</b>' + (o.target ? ' 🎯' : '') + (o.ends_at ? '<br><small>' + new Date(o.ends_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) + '</small>' : '') + '</span>' +
          '<button class="btn light" data-ofd="' + o.id + '" style="width:auto;margin:0;padding:6px 10px">🗑</button></div>';
      }).join('') || '<div class="mini">ما فما حتى عرض</div>';
      box.querySelectorAll('[data-ofd]').forEach(b => b.onclick = async () => {
        b.disabled = true;
        const d = await sb.from('daily_offers').delete().eq('id', b.dataset.ofd);
        toast(d.error ? 'ما تنحاش: ' + d.error.message : '🗑 العرض تنحّى');
        draw(w); ofRefresh();
      });
    };
    const r = await dlg({
      title: '📣 عروض اليوم',
      html: '<div class="mini">العروض الحالية</div><div id="ofL" style="max-height:24vh;overflow:auto;border:1px solid var(--line);border-radius:10px;background:#fff;margin-bottom:8px">…</div>' +
        '<div class="mini">عرض جديد</div>' +
        '<input class="field" id="ofI" maxlength="4" value="🎉" style="max-width:80px;text-align:center">' +
        '<input class="field" id="ofT" maxlength="80" placeholder="العنوان (مثلا: كريب + قهوة بـ 7 د)">' +
        '<textarea class="field" id="ofB" rows="2" maxlength="300" placeholder="تفاصيل (اختياري)"></textarea>' +
        '<div class="mini">🎯 كي الحريف يضغط على العرض يمشيلو لـ</div><select class="field" id="ofX"><option value="">— بلا رابط (رسالة برك) —</option>' +
          (categories || []).map(k => '<option value="cat:' + safe(k) + '">📂 قسم: ' + safe(k) + '</option>').join('') +
          (ofMi || []).map(p => '<option value="item:' + safe(String(p.id)) + '">🍽 ' + safe(p.name) + '</option>').join('') + '</select>' +
        '<div class="mini">مدة العرض</div><select class="field" id="ofD"><option value="today">حتى نهاية اليوم</option><option value="24">24 ساعة</option><option value="72">3 أيام</option><option value="168">أسبوع</option><option value="0">بلا حد (حتى تنحّيه)</option></select>' +
        '<label class="yrow" style="padding:6px 4px"><input type="checkbox" id="ofN" style="width:auto" checked> 📣 ابعث إشعار للحرفاء</label>',
      buttons: [{ t: '📣 انشر', cls: 'gold', v: 'ok' }, { t: 'سكّر', v: null }],
      onMount: w => { f.i = w.querySelector('#ofI'); f.t = w.querySelector('#ofT'); f.b = w.querySelector('#ofB'); f.d = w.querySelector('#ofD'); f.x = w.querySelector('#ofX'); f.n = w.querySelector('#ofN'); draw(w); }
    });
    ofRefresh();
    if (!r || r.v !== 'ok') return;
    const title = f.t.value.trim();
    if (!title) return toast('اكتب عنوان للعرض');
    let ends = null;
    if (f.d.value === 'today') { const e = new Date(); e.setHours(23, 59, 59, 0); ends = e.toISOString(); }
    else if (Number(f.d.value) > 0) ends = new Date(Date.now() + Number(f.d.value) * 3600e3).toISOString();
    const body = f.b.value.trim() || null, icon = f.i.value.trim() || '🎉';
    const xv = f.x ? f.x.value : '', xi = xv.indexOf(':');
    const ins = await sb.from('daily_offers').insert({ title, body, icon, ends_at: ends, target_kind: xi > 0 ? xv.slice(0, xi) : null, target: xi > 0 ? xv.slice(xi + 1) : null });
    if (ins.error) return toast('ما تنشرش: ' + ins.error.message);
    toast('📣 العرض تنشر');
    ofRefresh();
    if (f.n.checked) {
      const ps = await pushGift(icon + ' ' + title, body || 'اكتشف عرض اليوم في المينيو', null);
      toast(ps ? '📣 إشعار تبعث لـ ' + ps + ' حريف' : ps === 0 ? 'ما فما حتى حريف مفعّل الإشعارات' : 'الإشعار ما تبعثش');
    }
  }
  if ($('ofGo')) $('ofGo').onclick = ofOpen;
  window.almasOffers = ofRefresh;
  window.almasAutoAccept = () => showPending(true);

  // ===== 🎁 كومبو : 2 أرتيكل أو أكثر بسوم واحد. يطلع في كاتيغوري «عروض اليوم» ويتباع من الحريف والسيرفور والكاسة، والمخزون ينقص من مكوّناتو =====
  const CB_CAT = 'عروض اليوم';
  const cbList = () => (db.items || []).filter(p => Array.isArray(p.combo) && p.combo.length);
  async function cbNew() {
    const base = (db.items || []).filter(p => !p.combo);
    const st = { t: '', p: '', q: {}, d: 'today', n: true };
    for (;;) {
      const rows = base.map(p => '<div class="yrow cbrow" data-s="' + safe((p.name + ' ' + (p.category || '')).toLowerCase()) + '" style="display:flex;gap:8px;align-items:center;padding:6px 8px"><span style="flex:1;min-width:0"><b>' + safe(p.name) + '</b><br><small>' + safe(p.category || '') + ' · ' + money(p.price) + '</small></span>' +
        '<input type="number" min="0" max="20" inputmode="numeric" data-q="' + safe(String(p.id)) + '" value="' + (st.q[String(p.id)] || 0) + '" style="width:56px;padding:6px;text-align:center;border:1px solid var(--line);border-radius:8px;font:inherit"></div>').join('');
      let w0;
      const r = await dlg({
        title: '🎁 كومبو جديد',
        html: '<input class="field" id="cbT" maxlength="60" placeholder="إسم الكومبو (مثلا: قهوة + كرواسون)" value="' + safe(st.t) + '">' +
          '<input class="field" id="cbP" type="number" inputmode="decimal" step="any" min="0" placeholder="سوم الكومبو بالدينار (مثلا 7)" value="' + safe(st.p) + '">' +
          '<div class="mini" style="margin:4px 0">اختار الأرتيكلات والكمية (0 = ما يدخلش). لازم 2 أو أكثر</div>' +
          '<input class="field" id="cbQ" placeholder="🔍 قلّب على أرتيكل" autocomplete="off">' +
          '<div id="cbL" style="max-height:28vh;overflow:auto;border:1px solid var(--line);border-radius:10px;background:#fff;margin-top:6px">' + (rows || '<div class="mini" style="padding:8px">ما فما حتى أرتيكل</div>') + '</div>' +
          '<div class="mini" id="cbS" style="margin:8px 0;font-weight:700"></div>' +
          '<div class="mini">مدة العرض</div><select class="field" id="cbD"><option value="today">حتى نهاية اليوم</option><option value="24">24 ساعة</option><option value="72">3 أيام</option><option value="168">أسبوع</option><option value="0">بلا حد (حتى تنحّيه)</option></select>' +
          '<label class="yrow" style="padding:6px 4px"><input type="checkbox" id="cbN" style="width:auto"' + (st.n ? ' checked' : '') + '> 📣 انشر نافذة وإشعار للحرفاء</label>',
        buttons: [{ t: '🎁 انشر الكومبو', cls: 'gold', v: 'ok' }, { t: 'إلغاء', v: null }],
        onMount: w => {
          w0 = w; w.querySelector('#cbD').value = st.d;
          const sum = () => {
            let tot = 0, n = 0; w.querySelectorAll('input[data-q]').forEach(i => { const q = Math.max(0, Math.min(20, Math.round(Number(i.value) || 0))), p = base.find(x => String(x.id) === i.dataset.q); if (q && p) { tot += p.price * q; n += q; } });
            const pr = Number(String(w.querySelector('#cbP').value).replace(',', '.')) || 0;
            w.querySelector('#cbS').textContent = n ? 'المجموع العادي: ' + money(tot) + ' (' + n + ' أرتيكل)' + (pr > 0 ? (pr < tot ? ' · الحريف يوفّر ' + money(tot - pr) : ' · ⚠️ السوم أكبر من المجموع العادي') : '') : '';
          };
          w.querySelectorAll('input[data-q]').forEach(i => { i.oninput = sum; }); w.querySelector('#cbP').oninput = sum; sum();
          const q = w.querySelector('#cbQ'); q.oninput = () => { const s = q.value.trim().toLowerCase(); w.querySelectorAll('.cbrow').forEach(e => { e.style.display = !s || e.dataset.s.includes(s) ? '' : 'none'; }); };
        }
      });
      if (w0) {   // نحفظو اللي كتبو باش ما يضيعش كان فما غلطة
        st.t = w0.querySelector('#cbT').value.trim(); st.p = w0.querySelector('#cbP').value; st.d = w0.querySelector('#cbD').value; st.n = w0.querySelector('#cbN').checked;
        st.q = {}; w0.querySelectorAll('input[data-q]').forEach(i => { const q = Math.max(0, Math.min(20, Math.round(Number(i.value) || 0))); if (q) st.q[i.dataset.q] = q; });
      }
      if (!r || r.v !== 'ok') return;
      const price = Number(String(st.p).replace(',', '.')), comps = base.filter(p => st.q[String(p.id)]).map(p => ({ pid: p.id, q: st.q[String(p.id)] }));
      if (!st.t) { toast('اكتب إسم الكومبو'); continue; }
      if (!(price > 0)) { toast('اكتب سوم صحيح'); continue; }
      if (comps.reduce((s, k) => s + k.q, 0) < 2) { toast('اختار 2 أرتيكل على الأقل'); continue; }
      let ends = null;
      if (st.d === 'today') { const e = new Date(); e.setHours(23, 59, 59, 0); ends = e.getTime(); }
      else if (Number(st.d) > 0) ends = Date.now() + Number(st.d) * 3600e3;
      const desc = comps.map(k => { const p = base.find(x => x.id === k.pid); return (p ? p.name : '') + (k.q > 1 ? ' ×' + k.q : ''); }).join(' + ');
      if (!categories.includes(CB_CAT)) { categories.unshift(CB_CAT); saveCats(); }
      db.items.push({ id: uid(), name: st.t, price, category: CB_CAT, img: '', sub: '', combo: comps, desc, comboEnds: ends });
      persist();
      toast('🎁 الكومبو تنشر في «' + CB_CAT + '»');
      if (st.n) {
        const endIso = ends ? new Date(ends).toISOString() : null;
        const ins = await sb.from('daily_offers').insert({ title: st.t, body: desc + ' — ' + money(price), icon: '🎁', ends_at: endIso, target_kind: 'cat', target: CB_CAT });
        if (ins.error) toast('النافذة ما تنشرتش: ' + ins.error.message);
        else { try { await pushGift('🎁 ' + st.t, desc + ' — ' + money(price), null); } catch (_) {} ofRefresh(); }
      }
      return;
    }
  }
  async function cbOpen() {
    for (;;) {
      const L = cbList();
      const r = await dlg({
        title: '🎁 الكومبوات (عروض اليوم)',
        html: L.length ? '<div style="max-height:40vh;overflow:auto">' + L.map(p => '<div class="yrow" style="padding:6px 8px"><b>' + safe(p.name) + '</b> · ' + money(p.price) + '<br><small>' + safe(p.desc || '') + (p.comboEnds ? ' · حتى ' + new Date(p.comboEnds).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : ' · بلا حد') + '</small></div>').join('') + '</div>' : '<div class="mini">ما فما حتى كومبو</div>',
        buttons: [{ t: '➕ كومبو جديد', cls: 'gold', v: 'new' }].concat(L.map(p => ({ t: '🗑 نحّي ' + p.name, v: { del: p.id } }))).concat([{ t: 'سكّر', v: null }])
      });
      if (!r || !r.v) break;
      if (r.v === 'new') { await cbNew(); continue; }
      if (r.v.del) { db.items = db.items.filter(p => p.id !== r.v.del); persist(); toast('🗑 الكومبو تنحّى'); }
    }
  }
  if ($('ofCb')) $('ofCb').onclick = cbOpen;
  // الكومبو يتنحّى وحدو كي تخلص مدّتو
  setInterval(() => { try { const n = db.items.length; db.items = db.items.filter(p => !(p.combo && p.comboEnds && p.comboEnds < Date.now())); if (db.items.length !== n) persist(); } catch (_) {} }, 60000);

  // ===== 🎂 هدية عيد الميلاد : الباترون يتحكم في المبلغ، المدة، الشروط والرسالة =====
  if (sec) sec.insertAdjacentHTML('beforeend',
    '<div class="panel hide" id="bdP"><strong>🎂 هدية عيد الميلاد</strong><div class="mini" style="margin:6px 0">تتحكم في مبلغ الهدية ومدتها وشروطها، وتشوف شكون عندو عيد ميلاد في 14 يوم الجاية</div>' +
    '<div class="mini" id="bdSt" style="margin:6px 0;font-weight:700;white-space:pre-line">…</div>' +
    '<button class="btn gold" id="bdGo">⚙️ إعدادات الهدية</button></div>');
  const bdLine = d => (Number(d.enabled) === 1 ? '🟢 شغّالة' : '⚪ موقوفة') + ' · ' + fmtM(d.amount) + ' · ' + d.valid_days + ' أيام · ' + d.claims_year + ' هدية هالعام';
  async function bdRefresh() {
    const el = $('bdSt'); if (!el) return;
    const r = await sb.rpc('owner_bday_settings');
    el.textContent = r.error ? 'ما تحمّلتش الإعدادات' : bdLine(r.data);
  }
  async function bdOpen() {
    const r0 = await sb.rpc('owner_bday_settings'); if (r0.error) return toast('ما تحمّلتش الإعدادات');
    const d = r0.data, f = {};
    const up = (d.upcoming || []).map(u => '<div class="yrow" style="padding:4px 6px;font-size:13px">' + (u.days === 0 ? '🎂 <b>اليوم</b>' : u.bdate.slice(8, 10) + '/' + u.bdate.slice(5, 7) + ' (بعد ' + u.days + ' ي)') + ' · ' + safe(u.first_name + ' ' + u.last_name) + ' · ' + safe(u.phone || '') + (u.qualifies ? ' ✅' : ' ⏳') + '</div>').join('') || '<div class="mini" style="padding:6px">ما فما حتى عيد ميلاد في 14 يوم الجاية</div>';
    const num = (id, lbl, v, extra) => '<div class="mini" style="margin-top:6px">' + lbl + '</div><input class="field" id="' + id + '" inputmode="decimal" value="' + v + '" ' + (extra || '') + '>';
    const r = await dlg({
      title: '🎂 هدية عيد الميلاد',
      html: '<label class="yrow" style="padding:6px 4px"><input type="checkbox" id="bdE" style="width:auto"' + (Number(d.enabled) === 1 ? ' checked' : '') + '> الهدية شغّالة</label>' +
        num('bdA', 'مبلغ الهدية (د.ت)', (d.amount / 1000).toFixed(3)) +
        num('bdV', 'صلاحية الهدية (أيام)', d.valid_days) +
        num('bdM', 'عمر الحساب الأدنى (أيام) — ضد الغش', d.min_age_days) +
        num('bdO', 'عدد الكوموندات المخلّصة الأدنى', d.min_orders) +
        '<div class="mini" style="margin-top:6px">رسالة تطلع للحريف (اختياري)</div><textarea class="field" id="bdT" rows="2" maxlength="300" placeholder="كان فارغة: تطلع الرسالة العادية">' + safe(d.message || '') + '</textarea>' +
        '<div class="mini" style="margin-top:8px">عيد ميلاد قريب (✅ مؤهّل · ⏳ ما زالش ما استوفاش الشروط)</div><div style="max-height:22vh;overflow:auto;border:1px solid var(--line);border-radius:10px;background:#fff">' + up + '</div>',
      buttons: [{ t: '💾 سجّل', cls: 'gold', v: 'ok' }, { t: 'سكّر', v: null }],
      onMount: w => { ['bdE', 'bdA', 'bdV', 'bdM', 'bdO', 'bdT'].forEach(i => f[i] = w.querySelector('#' + i)); }
    });
    if (!r || r.v !== 'ok') return;
    const n = x => parseFloat(String(x.value).replace(',', '.'));
    const p = {
      enabled: f.bdE.checked ? 1 : 0, amount: Math.round(n(f.bdA) * 1000), valid_days: Math.round(n(f.bdV)),
      min_age_days: Math.round(n(f.bdM)), min_orders: Math.round(n(f.bdO)), message: f.bdT.value.trim()
    };
    if (Object.values(p).some(v => typeof v === 'number' && !Number.isFinite(v))) return toast('تأكد من الأرقام');
    const q = await sb.rpc('owner_bday_settings', { p });
    toast(q.error ? 'القيم غير صالحة (المبلغ 0.100–100 د.ت، الصلاحية 1–365 يوم)' : '✅ تسجّل');
    bdRefresh();
  }
  if ($('bdGo')) $('bdGo').onclick = bdOpen;
  window.almasBday = bdRefresh;

  // ===== 🏅 مستويات الوفاء (برونز / فضّة / ذهب) : الباترون يحدّد العتبات حسب مجموع خلاص الحريف =====
  if (sec) sec.insertAdjacentHTML('beforeend',
    '<div class="panel hide" id="trP"><strong>🏅 مستويات الوفاء</strong><div class="mini" style="margin:6px 0">برونز ثم فضّة ثم ذهب، حسب مجموع اللي خلّصو الحريف. يشوف مستواه وشريط التقدّم في بطاقة الوفاء</div>' +
    '<div class="mini" id="trSt" style="margin:6px 0;font-weight:700;white-space:pre-line">…</div>' +
    '<button class="btn gold" id="trGo">⚙️ إعدادات المستويات</button></div>');
  const trLine = d => (Number(d.enabled) === 1 ? '🟢 شغّالة' : '⚪ موقوفة') + ' · 🥈 من ' + fmtM(d.silver) + ' · 🥇 من ' + fmtM(d.gold) + '\n🥉 ' + d.bronze_n + ' · 🥈 ' + d.silver_n + ' · 🥇 ' + d.gold_n + ' حريف';
  async function trRefresh() {
    const el = $('trSt'); if (!el) return;
    const r = await sb.rpc('owner_tier_settings');
    el.textContent = r.error ? 'ما تحمّلتش الإعدادات (شغّل migration المستويات)' : trLine(r.data);
  }
  async function trOpen() {
    const r0 = await sb.rpc('owner_tier_settings'); if (r0.error) return toast('ما تحمّلتش الإعدادات');
    const d = r0.data, f = {};
    const num = (id, lbl, v) => '<div class="mini" style="margin-top:6px">' + lbl + '</div><input class="field" id="' + id + '" inputmode="decimal" value="' + v + '">';
    const r = await dlg({
      title: '🏅 مستويات الوفاء',
      html: '<label class="yrow" style="padding:6px 4px"><input type="checkbox" id="trE" style="width:auto"' + (Number(d.enabled) === 1 ? ' checked' : '') + '> المستويات شغّالة</label>' +
        num('trS', '🥈 الفضّة تبدا من مجموع (د.ت)', (d.silver / 1000).toFixed(3)) +
        num('trG', '🥇 الذهب يبدا من مجموع (د.ت)', (d.gold / 1000).toFixed(3)) +
        '<div class="mini" style="margin-top:8px">التوزيع توا: 🥉 ' + d.bronze_n + ' · 🥈 ' + d.silver_n + ' · 🥇 ' + d.gold_n + '</div>',
      buttons: [{ t: '💾 سجّل', cls: 'gold', v: 'ok' }, { t: 'سكّر', v: null }],
      onMount: w => { ['trE', 'trS', 'trG'].forEach(i => f[i] = w.querySelector('#' + i)); }
    });
    if (!r || r.v !== 'ok') return;
    const n = x => parseFloat(String(x.value).replace(',', '.'));
    const p = { enabled: f.trE.checked ? 1 : 0, silver: Math.round(n(f.trS) * 1000), gold: Math.round(n(f.trG) * 1000) };
    if (Object.values(p).some(v => !Number.isFinite(v))) return toast('تأكد من الأرقام');
    if (p.silver >= p.gold) return toast('عتبة الذهب لازم تكون أكبر من الفضّة');
    const q = await sb.rpc('owner_tier_settings', { p });
    toast(q.error ? 'القيم غير صالحة' : '✅ تسجّل');
    trRefresh();
  }
  if ($('trGo')) $('trGo').onclick = trOpen;
  window.almasTier = trRefresh;

  // ===== 📒 حركات الطواول : بطاقة تبيّن شكون حلّ / خلّص / فرّغ / نظّف طاولة، وتتفرّغ كي تسكّر النهار (recette) =====
  const TL_IC = { open: '🔴', sv_pay: '💰', free: '🪑', dirty: '🔵', clean: '✨', transfer: '🔁', take: '🙋', collect_other: '💰', cancel_ok: '✅', cancel_no: '🚫' };
  const tlDayStart = () => { const h = Number(db.settings && db.settings.dayStart); const hh = Number.isFinite(h) ? h : 6; const d = new Date(Date.now() - hh * 36e5); d.setHours(0, 0, 0, 0); return d.getTime() + hh * 36e5; };
  function tlogAdd(e) {
    if (!db) return false;
    db.tlog = db.tlog || [];
    const t = e.t ? new Date(e.t).getTime() : Date.now();
    if (t < Math.max(db.tlogCut || 0, tlDayStart())) return false;   // قبل إغلاق النهار : ما يتسجّلش
    if (e.id && db.tlog.some(x => x.id === e.id)) return false;
    db.tlog.push({ id: e.id || ('l' + t + Math.random().toString(36).slice(2, 6)), t, no: e.no == null ? null : e.no, k: e.k, by: e.by || '', amt: e.amt || 0, txt: e.txt || '' });
    if (db.tlog.length > 400) db.tlog.splice(0, db.tlog.length - 400);
    try { localStorage.setItem(key, JSON.stringify(db)); } catch (_) {}
    return true;
  }
  let tlPrev = null, tlPrevKey = null, tlOpen = false, svReq = [], svReqSeen = new Set();
  function tlogWatch() {   // نقارنو حالة الطواول بين مرّة ومرّة : تحلّت / تفرّغت / تحتاج نظافة / تنظّفت
    if (!db || !db.tables) return;
    const cur = {};
    db.tables.forEach(t => { if (t.takeaway || t.id >= 100) return; cur[t.id] = { busy: !!(t.items && t.items.length), dirty: !!t.dirty }; });
    if (tlPrev && tlPrevKey === key) {
      let add = false;
      Object.keys(cur).forEach(k => {
        const a = tlPrev[k], b = cur[k], n = +k; if (!a) return;
        if (!a.busy && b.busy) add = tlogAdd({ no: n, k: 'open', txt: tl(n) + ' تحلّت' }) || add;
        if (a.busy && !b.busy) {
          const recent = (db.tlog || []).some(x => x.no === n && x.k === 'sv_pay' && Date.now() - x.t < 60000);
          if (!recent) {
            const o = db.orders && db.orders[0], now = !!o && Date.now() - new Date(o.date).getTime() < 15000;
            add = tlogAdd({ no: n, k: 'free', by: 'الكاسة', amt: now ? Math.round((Number(o.paid) || 0) * 1000) : 0, txt: tl(n) + ' تفرّغت' + (now ? ' — خلاص من الكاسة' : '') }) || add;
          }
        }
        if (!a.dirty && b.dirty) add = tlogAdd({ no: n, k: 'dirty', txt: tl(n) + ' تحتاج نظافة' }) || add;
        if (a.dirty && !b.dirty) add = tlogAdd({ no: n, k: 'clean', txt: tl(n) + ' تنظّفت' }) || add;
      });
      if (add) tlRender();
    }
    tlPrev = cur; tlPrevKey = key;
  }
  const tlHm = t => new Date(t).toLocaleTimeString('fr-TN', { hour: '2-digit', minute: '2-digit' });
  function tlRender() {
    const g = document.getElementById('tableGrid'); if (!g || !db) return;
    let p = document.getElementById('tlogP');
    if (!p) {
      p = document.createElement('div'); p.className = 'panel'; p.id = 'tlogP'; g.parentNode.insertBefore(p, g);
      p.addEventListener('click', ev => {
        const q0 = ev.target.closest('[data-rq]');
        if (q0) {   // 🙋 موافقة / رفض طلب استلام طاولة
          const [a0, id0] = q0.dataset.rq.split(':'), r0 = svReq.find(x => x.id === id0); q0.disabled = true;
          sb.rpc('owner_sv_request_resolve', { p_id: id0, p_approve: a0 === 'ok' }).then(q => {
            if (q.error) toast('ما تسجّلتش: ' + q.error.message);
            else if (r0) {
              toast(a0 === 'ok' ? '✅ ' + tl(r0.table_no) + ' تعدّات لـ ' + r0.staff : '🚫 الطلب تّرفض');
              tlogAdd({ id: 'rq:' + id0, no: r0.table_no, k: a0 === 'ok' ? 'take' : 'cancel_no', by: r0.staff, txt: a0 === 'ok' ? r0.staff + ' استلم ' + tl(r0.table_no) + ' (وافقت الكاسة)' : 'رفضت طلب ' + r0.staff + ' على ' + tl(r0.table_no) });
            }
            svReq = svReq.filter(x => x.id !== id0); tlRender(); try { shfRefresh(); } catch (_) {}
          });
          return;
        }
        const b = ev.target.closest('[data-tl]'); if (!b) return;
        if (b.dataset.tl === 'more') tlOpen = !tlOpen;
        if (b.dataset.tl === 'auto') { db.settings.svAuto = db.settings.svAuto === false; try { localStorage.setItem(key, JSON.stringify(db)); } catch (_) {} toast(db.settings.svAuto === false ? 'التسجيل التلقائي توقّف — تسجّل يدوياً من الورديات' : '🟢 التسجيل التلقائي مشغّل'); if (db.settings.svAuto !== false) try { shfRefresh(); } catch (_) {} }
        tlRender();
      });
    }
    const L = (db.tlog || []).slice().sort((a, b) => b.t - a.t);
    const c = k => L.filter(x => x.k === k).length, sv = L.filter(x => x.k === 'sv_pay');
    const chip = (t, bg) => '<span style="background:' + bg + ';border-radius:999px;padding:3px 10px;font-size:12px;font-weight:800;white-space:nowrap">' + t + '</span>';
    const rows = (tlOpen ? L.slice(0, 80) : L.slice(0, 6)).map(x => '<div class="row" style="padding:6px 0"><span style="font-size:17px">' + (TL_IC[x.k] || '•') + '</span><div class="grow"><strong style="font-size:13px">' + safe(x.txt) + '</strong>' + (x.amt ? '<small>' + money(x.amt / 1000) + '</small>' : '') + '</div><small style="margin:0">' + tlHm(x.t) + '</small></div>').join('');
    const rqh = svReq.length ? '<div style="border:2px solid var(--gold);background:#fff7e8;border-radius:12px;padding:8px;margin-bottom:8px"><strong>🙋 طلبات استلام طاولات (' + svReq.length + ')</strong>' + svReq.map(x => '<div style="padding:6px 0;border-top:1px solid var(--line)"><div style="font-size:13px"><b>' + safe(x.staff) + '</b> يطلب <b>' + safe(tl(x.table_no)) + '</b>' + (x.owner ? ' (عند ' + safe(x.owner) + ')' : '') + ' · ' + tlHm(x.at) + '</div><div class="orderactions"><button class="btn gold" style="min-height:40px" data-rq="ok:' + x.id + '">✅ وافق وعدّيها</button><button class="btn light" style="min-height:40px" data-rq="no:' + x.id + '">🚫 ارفض</button></div></div>').join('') + '</div>' : '';
    p.innerHTML = rqh + '<div class="row" style="border:0;padding:0 0 6px"><strong class="grow">📒 حركات الطواول — اليوم</strong><small style="margin:0">' + L.length + '</small></div>'
      + '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:6px">' + chip('🔴 تحلّو ' + c('open'), '#fdeceb') + chip('💰 سيرفور ' + sv.length + ' · ' + money(sv.reduce((s, x) => s + x.amt, 0) / 1000), '#fff2c9') + chip('🪑 تفرّغو ' + (c('free') + sv.filter(x => /تفرّغت/.test(x.txt)).length), '#e3f2e8') + chip('✨ تنظّفو ' + c('clean'), '#eaf1fc') + '</div>'
      + (rows || '<div class="mini" style="padding:8px 0">ما فما حتى حركة بعد. تظهر هنا كي طاولة تتحل ولا تتخلّص ولا تتنظّف.</div>')
      + (L.length > 6 ? '<button class="btn light" data-tl="more" style="min-height:38px">' + (tlOpen ? 'أقلّ ▴' : 'الكل (' + L.length + ') ▾') + '</button>' : '')
      + '<button class="btn light" data-tl="auto" style="min-height:38px;font-size:12px">' + (db.settings && db.settings.svAuto === false ? '⚪ تسجيل خلاص السيرفور تلقائياً: مطفي' : '🟢 تسجيل خلاص السيرفور تلقائياً: مشغّل') + '</button>'
      + '<div class="mini" style="margin-top:4px">البطاقة تتفرّغ كي تسكّر النهار وتاخذ الـ recette.</div>';
  }
  function tlTag() {   // على الطاولة الزرقاء : شكون خلّصها
    if (!db) return;
    document.querySelectorAll('#tableGrid .table-card.dirty').forEach(el => {
      const m = /openTable\((\d+)\)/.exec(el.getAttribute('onclick') || ''); if (!m || el.querySelector('.tltag')) return;
      const n = +m[1], x = (db.tlog || []).filter(z => z.no === n && (z.k === 'sv_pay' || z.k === 'free')).sort((a, b) => b.t - a.t)[0]; if (!x) return;
      el.insertAdjacentHTML('beforeend', '<small class="tltag" style="color:#173f82;font-weight:800">' + (x.k === 'sv_pay' ? '💰 خلّصها ' + safe(x.by) : '✅ خلصت من الكاسة') + ' · ' + tlHm(x.t) + '</small>');
    });
  }
  { const rt0 = renderTables; renderTables = function () { rt0.apply(this, arguments); try { tlRender(); tlTag(); } catch (_) {} }; }

  // ===== 🟢🔴🔵 حالة الطواول (خضراء فارغة ونظيفة · حمراء فيها كوموندات · زرقاء تحتاج نظافة) تتبعث للسيرفور =====
  let tsTimer = null, tsBusy = false;
  async function tsSync() {
    if (!user || tsBusy || !db || !db.tables) return;
    tsBusy = true;
    try {
      db.tables.forEach(t => { if (t.caisse && !(t.items && t.items.length)) t.caisse = false; });   // « عند الكاسة » ينتهي كي تتفرّغ الطاولة
      const arr = db.tables.filter(t => !t.takeaway && t.id < 100).map(t => {
        const busy = !!(t.items && t.items.length);
        return { no: t.id, busy, since: t.since || null, caisse: busy && !!t.caisse,
          items: busy ? t.items.map(c => ({ name: c.name, q: c.q, p: Math.round((Number(c.price) || 0) * 1000) })) : [] };   // السيرفور يشوف أرتيكلات الكاسة
      });
      const r = await sb.rpc('owner_table_sync', { p: arr });
      if (r.error || !Array.isArray(r.data)) return;
      const m = {}; r.data.forEach(x => { m[x.no] = x.state; });
      let ch = false;
      db.tables.forEach(t => { if (t.takeaway || t.id >= 100) return; const d = m[t.id] === 'dirty'; if (!!t.dirty !== d) { t.dirty = d; ch = true; } });
      if (ch) { try { localStorage.setItem(key, JSON.stringify(db)); } catch (_) {} renderTables(); }
    } catch (_) {} finally { tsBusy = false; try { tlogWatch(); } catch (_) {} }
  }
  // 🧑‍🍳 كوموندات السيرفورات تبان في نفس الطاولة في الكاسة (نفس الطواول في القهوة)
  let svOrd = {}, svSig = '';
  window.svTable = no => svOrd[no] || [];
  async function svOrdLoad() {
    if (!user) return;
    const r = await sb.from('staff_orders').select('id,table_label,items,total_millimes,paid_millimes,created_at,staff_id').eq('status', 'open');
    if (r.error) return;
    if (!staff.length) await loadStaff();
    const m = {};
    (r.data || []).forEach(o => {
      const x = /^طاولة (\d+)$/.exec(o.table_label || ''); if (!x) return;
      const no = +x[1], s = staff.find(z => z.id === o.staff_id);
      (m[no] = m[no] || []).push({ id: o.id, by: s ? s.name : '؟', items: Array.isArray(o.items) ? o.items : [], total: o.total_millimes || 0, due: Math.max(0, (o.total_millimes || 0) - (o.paid_millimes || 0)), at: o.created_at });
    });
    const sig = JSON.stringify(m);
    if (sig !== svSig) { svSig = sig; svOrd = m; try { renderTables(); renderTableDetail(); } catch (_) {} }
  }
  setInterval(svOrdLoad, 10000); setTimeout(svOrdLoad, 3000);
  const tsLater = () => { clearTimeout(tsTimer); tsTimer = setTimeout(tsSync, 1500); };
  { const persistTs = persist; persist = function () { const r = persistTs.apply(this, arguments); tsLater(); return r; }; }
  setInterval(tsSync, 15000);
  window.almasClean = async id => {
    const r = await sb.rpc('owner_clean_table', { p_no: id });
    if (r.error) return toast('ما تنظفتش. عاود جرّب');
    const t = db.tables.find(x => x.id === id); if (t) t.dirty = false;
    try { localStorage.setItem(key, JSON.stringify(db)); } catch (_) {}
    renderTables(); toast('✨ ' + tl(id) + ' نظيفة'); tsSync();
  };

  // ===== 💼 ورديات السيرفورات v2 : أنت اللي تحل الوردية وتسكّرها من الكاسة =====
  // السيرفور يخلّص الحرفاء بإسمو (طاولات + emporter + ليفريزون…) وأنت تحاسبو في الآخر.
  if (sec) sec.insertAdjacentHTML('beforeend',
    '<div class="panel hide" id="shfP"><strong>💼 ورديات السيرفورات</strong><div class="mini" style="margin:6px 0">أنت اللي تحل الوردية وتسكّرها. السيرفور يخلّص الحرفاء بإسمو، وفي الآخر تحاسبو: تعدّ الفلوس وتشوف الفارق</div>' +
    '<div class="mini" id="shfSt" style="margin:6px 0;font-weight:700">…</div><button class="btn gold" id="shfGo">💼 الورديات والمحاسبة</button></div>');
  const shfM = v => money((Number(v) || 0) / 1000);
  const shfT = d => new Date(d).toLocaleTimeString('fr-TN', { hour: '2-digit', minute: '2-digit' });
  // « 1-4, 7 » => [1,2,3,4,7]
  const parseTables = txt => {
    const out = new Set();
    String(txt || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).split(/[,،;\s]+/).forEach(p => {
      const m = /^(\d+)(?:-(\d+))?$/.exec(p); if (!m) return;
      const a = +m[1], b = m[2] ? +m[2] : a;
      for (let i = Math.min(a, b); i <= Math.max(a, b) && i < 100; i++) out.add(i);
    });
    return [...out];
  };
  let shfSeen = null;
  // ===== ⏸ بوز + 💵 تسليم الفلوس : الكاسة تشوف التحركات وتتنبّه كي سيرفور تفوت مداخيلو 100/200/300... د =====
  const CASH_STEP = 100000;   // 100 د (بالميليم)
  let svLive = null, cashLvl = new Map(), pzSeen = null;
  async function shfLive() { try { const r = await sb.rpc('owner_sv_live'); return r.error ? null : r.data; } catch (_) { return null; } }
  const owedOf = s => Math.max(0, (Number(s.collected) || 0) - (Number(s.handed) || 0));
  function liveWatch(lv) {
    svLive = lv; if (!lv) return;
    (lv.open || []).forEach(s => {   // 💵 فلوس تعدّات 100/200/300/400/500...
      const lvl = Math.floor(owedOf(s) / CASH_STEP), prev = cashLvl.get(s.shift);
      cashLvl.set(s.shift, lvl);
      if (prev !== undefined && lvl > prev && lvl >= 1) { beep(); toast('💵 ' + s.staff + ' عندو ' + shfM(owedOf(s)) + ' — اطلبو يجي يسلّمك الفلوس (يبقى عندو fond)'); }
    });
    const ids = new Set((lv.open || []).map(s => s.shift)); [...cashLvl.keys()].forEach(k => { if (!ids.has(k)) cashLvl.delete(k); });
    const cur = new Set((lv.open || []).filter(s => s.pause).map(s => s.shift + '|' + s.pause.status));
    if (pzSeen) (lv.open || []).forEach(s => {   // ⏸ بوز جديد
      if (s.pause && !pzSeen.has(s.shift + '|' + s.pause.status)) { toast(s.pause.status === 'active' ? '⏸ ' + s.staff + ' خذا بوز — طاولاتو تتفكّ وتنجم تخدم فيها' : '⏳ ' + s.staff + ' طلب بوز وهو في الدور'); }
    });
    pzSeen = cur;
  }
  async function shfData() { const r = await sb.rpc('owner_sv_overview'); return r.error ? null : r.data; }
  async function shfBoard() { const r = await sb.rpc('owner_sv_board'); return r.error ? { tables: [], claims: [], events: [], cancels: [] } : r.data; }
  let cxSeen = null, lateSeen = new Set(), shfFilter = '';
  let shfBusy = false;
  async function shfRefresh() { if (shfBusy) return; shfBusy = true; try { await shfRefresh0(); } finally { shfBusy = false; } }
  async function shfRefresh0() {
    const el = $('shfSt'); if (!el || !user) return;
    const d = await shfData();
    if (!d) { el.textContent = 'ما تحمّلتش الورديات. شغّل sv-v2.sql في Supabase'; return; }
    try {   // 🙋 طلبات السيرفورات لاستلام طاولات الكاسة
      const rq = await sb.rpc('owner_sv_requests');
      if (!rq.error && Array.isArray(rq.data)) {
        const nw = rq.data.filter(x => !svReqSeen.has(x.id));
        nw.forEach(x => svReqSeen.add(x.id));
        svReq = rq.data;
        if (nw.length) { beep(); toast('🙋 ' + nw[0].staff + ' يطلب ' + tl(nw[0].table_no) + (nw.length > 1 ? ' (+' + (nw.length - 1) + ')' : '')); }
        tlRender();
      }
    } catch (_) {}
    liveWatch(await shfLive());
    const op = d.open || []; let pend = d.pending || [], autoDone = false;
    // 💰 السيرفور خلّص → نسجّلو في الكاسة توّا : الأرتيكلات تتنحّى، الطاولة تتفرّغ وتولّي زرقاء (تحتاج نظافة)
    if (pend.length && db && db.settings && db.settings.svAuto !== false) {
      const list = pend.slice();
      if (await applyPending(list)) {
        autoDone = true; pend = []; const out = [];
        list.forEach(c => {
          const n = Number(c.table_no), isT = n > 0 && n < 100, t = isT && db.tables.find(x => x.id === n), empt = !!t && !(t.items && t.items.length), lab = isT ? tl(n) : (c.label || '');
          tlogAdd({ id: 'pay:' + c.id, no: isT ? n : null, k: 'sv_pay', by: c.staff, amt: Number(c.amount) || 0, txt: c.staff + ' خلّص ' + lab + (isT ? (empt ? ' — الطاولة تفرّغت' : ' — جزء برك، مازال فيها أرتيكلات') : '') });
          out.push('💰 ' + c.staff + ' خلّص ' + lab + ' — ' + shfM(c.amount) + (empt ? '\n🪑 تفرّغت وتستنى النظافة' : ''));
        });
        beep(); toast(out[0] + (out.length > 1 ? ' (+' + (out.length - 1) + ')' : ''));
        try { tlRender(); renderTables(); } catch (_) {} tsSync();
      }
    }
    el.textContent = (op.length ? '💼 ' + op.length + ' وردية مفتوحة: ' + op.map(x => x.staff).join(' · ') : 'ما فما حتى وردية مفتوحة') + (pend.length ? ' · 💰 ' + pend.length + ' خلاص يستنى التسجيل' : '');
    if (shfSeen && !autoDone) {   // تنبيه كي سيرفور يخلّص حريف أو طاولة
      const fresh = pend.filter(x => !shfSeen.has(x.id));
      if (fresh.length) { beep(); toast('💰 ' + fresh[0].staff + ' خلّص ' + fresh[0].label + ' — ' + shfM(fresh[0].amount) + (fresh.length > 1 ? ' (+' + (fresh.length - 1) + ')' : '')); }
    }
    shfSeen = new Set(pend.map(x => x.id));
    const bd = await shfBoard(), cx = bd.cancels || [];
    (bd.events || []).forEach(e => { if (e && e.id != null && TL_IC[e.kind] && !/^(open|sv_pay|free|dirty|clean)$/.test(e.kind)) tlogAdd({ id: 'ev:' + e.id, t: e.at, no: e.table_no == null ? null : Number(e.table_no), k: e.kind, txt: e.text || e.label || '' }); });
    try { tlRender(); } catch (_) {}
    if (cxSeen) {   // طلب إلغاء جديد من سيرفور
      const nw = cx.filter(x => !cxSeen.has(x.id));
      if (nw.length) { beep(); toast('❌ ' + nw[0].by + ' يطلب إلغاء ' + nw[0].label + (nw.length > 1 ? ' (+' + (nw.length - 1) + ')' : '')); }
    }
    cxSeen = new Set(cx.map(x => x.id));
    const late = (bd.tables || []).filter(t => t.due > 0 && Date.now() - new Date(t.since) > 60 * 6e4 && !lateSeen.has(t.no + '|' + t.since));
    if (late.length) {   // طاولة محلولة من فوق الساعة ومازالت ما تخلّصتش
      late.forEach(t => lateSeen.add(t.no + '|' + t.since));
      if (lateSeen.size > 1 || cxSeen) { beep(); toast('⏰ طاولة ' + late[0].no + ' فوق الساعة' + (late[0].owner ? ' عند ' + late[0].owner : ' (بلا مسؤول)') + (late.length > 1 ? ' (+' + (late.length - 1) + ')' : '')); }
    }
    const nTot = pend.length + cx.length;
    const b = $('shfGo'); if (b) b.textContent = '💼 الورديات والمحاسبة' + (nTot ? ' (' + nTot + ')' : '') + (cx.length ? ' ❌' + cx.length : '');
  }
  // نسجّل خلاص السيرفور في الكاسة : ننحّي الأرتيكلات من تذكرة الطاولة ونزيدو الكوموند للإحصائيات (الفلوس عند السيرفور، تدخل الكاسة كي نحاسبو)
  function applyColl(c) {
    const t = db.tables.find(x => x.id === c.table_no);
    if (t && Array.isArray(t.items)) {
      (c.items || []).forEach(it => {
        let left = it.q;
        t.items.filter(x => !x.fee && !x.loy && !x.payfee && (x.name === it.name || String(x.name).indexOf(it.name + ' (') === 0)).forEach(x => {
          if (left <= 0) return; const k = Math.min(x.q, left); x.q -= k; left -= k;
        });
        t.items = t.items.filter(x => x.q > 0);
      });
      if (!t.items.some(x => !x.fee && !x.loy && !x.payfee)) {
        t.items = []; delete t.since;
        if (t.takeaway) db.tables = db.tables.filter(x => x !== t);
      }
    }
    const amt = (Number(c.amount) || 0) / 1000;
    db.orders.unshift({ id: newOrderId(), date: new Date().toISOString(), day: dayKey(), customer: c.label + ' · ' + c.staff,
      items: (c.items || []).map(i => ({ pid: null, name: i.name, price: (Number(i.p) || 0) / 1000, q: i.q })),
      total: amt, paid: amt, credit: false, by: c.staff });
  }
  async function applyPending(list) {
    if (!list.length) return true;
    const r = await sb.rpc('owner_sv_applied', { p_ids: list.map(c => c.id) });
    if (r.error) { toast('ما تسجّلتش: ' + r.error.message); return false; }
    list.forEach(applyColl); persist();
    return true;
  }
  async function shfOpen() {
    for (;;) {
      const d = await shfData();
      if (!d) return toast('ما تحمّلتش الورديات. شغّل sv-v2.sql في Supabase');
      const bo = await shfBoard(), bt = (bo.tables || []).filter(t => !shfFilter || String(t.no) === shfFilter || String(t.owner || '').toLowerCase().includes(shfFilter.toLowerCase())), bcl = bo.claims || [], bev = bo.events || [], cxl = bo.cancels || [];
      const op = d.open || [], pend = d.pending || [], rec = d.recent || [], cl = d.closed || [];
      const lv = await shfLive(); if (lv) svLive = lv;
      const lmap = {}; ((lv && lv.open) || []).forEach(x => { lmap[x.shift] = x; });
      op.forEach(s => { const x = lmap[s.id]; s.handed = x ? Number(x.handed) || 0 : 0; s.pause = x ? x.pause : null; s.pused = x ? x.used : 0; s.owed = Math.max(0, (Number(s.collected) || 0) - s.handed); s.expected = (Number(s.expected) || 0) - s.handed; });
      const fmtP = iso => iso ? shfT(iso) : '';
      const lvh = lv ? '<div class="mini" style="margin-top:8px;font-weight:700">💵 الفلوس والبوز (البوز المتاح: ' + (lv.max || 1) + ' مع بعضهم)</div>' + (op.length ? op.map(s => '<div class="mini" style="padding:3px 0"><b>' + safe(s.staff) + '</b> · عندو ' + shfM(s.owed) + (s.handed ? ' (سلّم ' + shfM(s.handed) + ')' : '') + (s.owed >= CASH_STEP ? ' 🔔' : '') + ' · بوز ' + s.pused + '/2' + (s.pause ? (s.pause.status === 'active' ? ' · ⏸ في بوز حتى ' + fmtP(s.pause.ends_at) : ' · ⏳ في الدور') : '') + '</div>').join('') : '<div class="mini">ما فما حتى وردية</div>') + ((lv.pauses || []).length ? '<div class="mini" style="margin-top:4px;font-weight:700">⏸ آخر البوزات</div>' + lv.pauses.slice(0, 10).map(p => '<div class="mini" style="padding:2px 0">' + safe(p.staff) + ' · ' + fmtP(p.from) + ' → ' + (p.to ? fmtP(p.to) : '…') + (p.status === 'active' ? ' ⏸' : ' ✅') + '</div>').join('') : '') : '';
      const ago = t => { const m = Math.max(0, Math.floor((Date.now() - new Date(t)) / 6e4)); return m < 60 ? m + ' دق' : Math.floor(m / 60) + 'س' + String(m % 60).padStart(2, '0'); };
      const cxh = cxl.length ? '<div class="mini" style="margin-top:8px;font-weight:700;color:#b9443b">❌ طلبات إلغاء تستنى قرارك</div>' + cxl.map(c => '<div class="mini" style="padding:3px 0">' + shfT(c.at) + ' · ' + safe(c.text || (c.by + ' — ' + c.label)) + '</div>').join('') : '';
      const tbh = '<div class="mini" style="margin-top:8px;font-weight:700">🪑 الطواول المحلولة (' + bt.length + ') — عند شكون' + (shfFilter ? ' · 🔎 ' + safe(shfFilter) : '') + '</div>' + (bt.length ? bt.map(t => '<div class="mini" style="padding:3px 0">طاولة <b>' + t.no + '</b> · ' + (t.owner ? '👤 ' + safe(t.owner) + (t.locked ? ' 🔒' : '') : '⚠️ بلا مسؤول') + ' · ' + t.n + ' كوموند · ' + shfM(t.due) + ' · ' + ago(t.since) + (t.moved ? ' · 🔁 من ' + safe(t.moved.from || '?') + ' ← ' + safe(t.moved.to || '?') : '') + '</div>').join('') : '<div class="mini">ما فما حتى طاولة محلولة</div>')
        + (bcl.length ? '<div class="mini" style="margin-top:6px;font-weight:700">🥡 Emporter/ليفريزون عند سيرفور</div>' + bcl.map(c => '<div class="mini" style="padding:3px 0">' + safe((/\| ([^\n]+)/.exec(c.note || '') || [])[1] || ('#' + c.table_no)) + ' · 👤 ' + safe(c.owner) + (c.locked ? ' 🔒' : '') + ' · ' + shfM(c.total) + '</div>').join('') : '');
      const evi = { transfer: '🔁', collect_other: '💰', lock: '🔒', unlock: '🔓', take: '🙋', cancel_ok: '✅', cancel_no: '🚫' };
      const evh = bev.length ? '<div class="mini" style="margin-top:8px;font-weight:700">🔁 آخر التحويلات والخلاصات بين السيرفورات</div>' + bev.slice(0, 12).map(e => '<div class="mini" style="padding:3px 0">' + shfT(e.at) + ' · ' + (evi[e.kind] || '•') + ' ' + safe(e.text || e.label || '') + '</div>').join('') : '';
      const rows = op.map(s => '<div class="yrow" style="padding:8px 4px"><div style="display:flex;align-items:center">' + stAv(s.photo, 44) + '<div><b>' + safe(s.staff) + '</b> · بدا ' + shfT(s.started_at) + '<br><small>fond ' + shfM(s.fond) + ' + مقبوض ' + shfM(s.collected) + '</small><br><small>🪑 ' + ((s.tables || []).length ? s.tables.join('، ') : 'بلا طواول محدّدة') + '</small><br><b>لازم يكون في الكاسة: ' + shfM(s.expected) + '</b></div></div></div>').join('') || '<div class="mini" style="padding:8px">ما فما حتى وردية مفتوحة</div>';
      const pn = pend.length ? '<div class="mini" style="margin-top:8px;font-weight:700">💰 خلاص يستنى التسجيل في الكاسة</div>' + pend.map(c => '<div class="mini" style="padding:3px 0">' + safe(c.staff) + ' · ' + safe(c.label) + ' · ' + shfM(c.amount) + '</div>').join('') : '';
      const rc = rec.length ? '<div class="mini" style="margin-top:8px;font-weight:700">آخر الخلاصات (شكون خلّص شنوّة)</div>' + rec.slice(0, 10).map(c => '<div class="mini" style="padding:3px 0">' + shfT(c.at) + ' · ' + safe(c.staff) + ' · ' + safe(c.label) + ' · ' + shfM(c.amount) + (c.applied ? ' ✅' : ' ⏳') + '</div>').join('') : '';
      const hist = cl.length ? '<div class="mini" style="margin-top:8px;font-weight:700">آخر المحاسبات</div>' + cl.map(s => '<div class="mini" style="padding:3px 0">' + safe(s.staff) + ' · لازم ' + shfM(s.expected) + ' · عدّيت ' + shfM(s.counted) + ' · الفارق ' + shfM(s.diff) + '</div>').join('') : '';
      const btns = [{ t: '➕ حل وردية', cls: 'gold', v: { a: 'new' } }];
      cxl.forEach(c => { btns.push({ t: '✅ وافق على إلغاء ' + c.label + ' (' + c.by + ')', cls: 'gold', v: { a: 'cx_ok', c } }); btns.push({ t: '🚫 ارفض إلغاء ' + c.label, v: { a: 'cx_no', c } }); });
      if (pend.length) btns.push({ t: '✅ سجّل الخلاص في الكاسة (' + pend.length + ')', cls: 'gold', v: { a: 'apply' } });
      op.forEach(s => {
        if (s.owed > 0) { btns.push({ t: '💵 استلمت فلوس من ' + s.staff + ' (' + shfM(s.owed) + ')', cls: s.owed >= CASH_STEP ? 'gold' : '', v: { a: 'hand', s } }); btns.push({ t: '📣 اطلب الفلوس من ' + s.staff, v: { a: 'ask', s } }); }
        if (s.pause) btns.push({ t: (s.pause.status === 'active' ? '▶️ سكّر بوز ' : '❌ لغي طلب بوز ') + s.staff, v: { a: 'pend', s } });
      });
      op.forEach(s => { btns.push({ t: '🏁 حاسب ' + s.staff, cls: 'gold', v: { a: 'close', s } }); btns.push({ t: '🪑 طواول ' + s.staff, v: { a: 'tables', s } }); });
      btns.push({ t: shfFilter ? '🔎 نحّي البحث (' + shfFilter + ')' : '🔎 ابحث على طاولة / سيرفور', v: { a: 'find' } });
      btns.push({ t: '📊 تقرير اليوم لكل سيرفور', v: { a: 'report' } });
      btns.push({ t: 'سكّر', v: null });
      const r = await dlg({ title: '💼 الورديات', html: '<div style="max-height:52vh;overflow:auto">' + cxh + lvh + tbh + rows + pn + evh + rc + hist + '</div>', buttons: btns });
      if (!r || !r.v) break;
      const a = r.v.a;
      if (a === 'apply') { if (await applyPending(pend)) toast('✅ تسجّلت في الكاسة'); continue; }
      if (a === 'find') {
        if (shfFilter) { shfFilter = ''; continue; }
        const f = await askText('🔎 ابحث', 'رقم الطاولة ولا إسم السيرفور', ''); shfFilter = f ? String(f).trim() : ''; continue;
      }
      if (a === 'report') {
        const q = await sb.rpc('owner_sv_report', {});
        if (q.error) { toast('ما تحمّلش التقرير: ' + q.error.message); continue; }
        const rp = q.data || {}, ss = rp.staff || [], tot = ss.reduce((m, x) => m + (x.total || 0), 0);
        const body = ss.length ? ss.map(x => '<div class="yrow" style="padding:8px 4px"><b>' + safe(x.name) + '</b> · ' + shfM(x.total) + '<br><small>' + x.ops + ' خلاص · ' + x.tables + ' طاولة/كوموند · متوسط ' + shfM(x.avg) + '</small>'
          + (x.on_others || x.by_others ? '<br><small>💰 خلّص على غيرو ' + x.on_others + ' مرّة · غيرو خلّص عليه ' + shfM(x.by_others) + '</small>' : '')
          + (x.sent || x.cancels ? '<br><small>🔁 بعث ' + x.sent + ' · ❌ طلبات إلغاء ' + x.cancels + '</small>' : '')
          + (x.diff ? '<br><small>الفارق في المحاسبة: ' + shfM(x.diff) + '</small>' : '') + '</div>').join('') : '<div class="mini">ما فما حتى خلاص اليوم</div>';
        await dlg({ title: '📊 تقرير ' + (rp.day || 'اليوم'), html: '<div style="max-height:52vh;overflow:auto">' + body + '<div class="mini" style="margin-top:8px;font-weight:700">المجموع: ' + shfM(tot) + '</div></div>', buttons: [{ t: 'سكّر', v: null }] });
        continue;
      }
      if (a === 'cx_ok' || a === 'cx_no') {
        const c = r.v.c, ok = a === 'cx_ok';
        const q = await sb.rpc('owner_sv_cancel_resolve', { p_event: c.id, p_approve: ok });
        if (q.error) { toast('ما تسجّلتش: ' + q.error.message); continue; }
        if (ok) {
          if (c.ref_kind === 'table') {   // نفرّغو تذكرة الطاولة في الكاسة زادة
            const t = db.tables.find(x => x.id === Number(c.table_no));
            if (t) { t.items = []; delete t.since; if (t.takeaway) db.tables = db.tables.filter(x => x !== t); persist(); }
          }
          toast('✅ تلغات ' + c.label + (c.ref_kind === 'table' ? '' : ' — شوف تذكرة الطاولة في الكاسة كان مازالت'));
        } else toast('🚫 الإلغاء تّرفض — السيرفور تعلّم');
        continue;
      }
      if (a === 'new') {
        const free = (d.staff || []).filter(x => !op.some(o => o.staff === x.name));
        if (!free.length) { toast('كل السيرفورات عندهم وردية (ولا ما فما سيرفور مسجّل)'); continue; }
        const p = await dlg({ title: '➕ حل وردية', msg: 'اختار السيرفور', buttons: free.map(x => ({ t: x.name, v: x.id })).concat([{ t: 'إلغاء', v: null }]) });
        if (!p || p.v == null) continue;
        const sv = free.find(x => x.id === p.v);
        const fv = await askText('💼 fond الكاسة — ' + sv.name, 'قداش fond تعطيه؟ (بالدينار)', '0.000'); if (fv == null) continue;
        const fond = Math.round(parseFloat(String(fv).replace(',', '.')) * 1000);
        if (!(fond >= 0)) { toast('مبلغ غالط'); continue; }
        const tv = await askText('🪑 الطواول متاعو', 'اكتب أرقام الطواول (مثال: 1-4, 7). فارغ = من غير تقسيم', ''); if (tv == null) continue;
        const q = await sb.rpc('owner_sv_open', { p_staff: sv.id, p_fond: fond, p_tables: parseTables(tv) });
        if (q.error) toast('ما تحلّتش: ' + q.error.message); else toast('✅ تحلّت وردية ' + sv.name);
        continue;
      }
      const s = r.v.s;
      if (a === 'hand') {
        const v = await askText('💵 تسليم فلوس — ' + s.staff, 'قداش استلمت منو؟ (عندو ' + shfM(s.owed) + ')', (s.owed / 1000).toFixed(3)); if (v == null) continue;
        const mm = Math.round(parseFloat(String(v).replace(',', '.')) * 1000);
        if (!(mm > 0)) { toast('مبلغ غالط'); continue; }
        const q = await sb.rpc('owner_sv_handover', { p_shift: s.id, p_amount: mm });
        if (q.error) { toast('ما تسجّلتش: ' + q.error.message); continue; }
        recordIn(mm / 1000, '💵 ' + s.staff); persist();
        toast('✅ استلمت ' + shfM(mm) + ' من ' + s.staff + ' — بقى عندو fond');
        continue;
      }
      if (a === 'ask') {
        const q = await sb.rpc('owner_sv_ask_cash', { p_shift: s.id });
        toast(q.error ? 'ما بعثتش: ' + q.error.message : '📣 بعثت لـ ' + s.staff + ' يجي يسلّمك الفلوس');
        continue;
      }
      if (a === 'pend') {
        if (!s.pause) continue;
        const q = await sb.rpc('owner_sv_pause_end', { p_id: s.pause.id });
        toast(q.error ? 'ما تسكّرش: ' + q.error.message : '▶️ البوز تسكّر متاع ' + s.staff);
        continue;
      }
      if (a === 'tables') {
        const tv = await askText('🪑 طواول ' + s.staff, 'اكتب أرقام الطواول (مثال: 1-4, 7)', (s.tables || []).join(', ')); if (tv == null) continue;
        const q = await sb.rpc('owner_sv_assign', { p_shift: s.id, p_tables: parseTables(tv) });
        toast(q.error ? 'ما تسجّلتش: ' + q.error.message : '✅ تسجّلت الطواول');
        continue;
      }
      if (a === 'close') {
        const mine = pend.filter(c => c.shift === s.id);
        if (mine.length && !(await applyPending(mine))) continue;   // نسجّل خلاصو في الكاسة قبل المحاسبة
        let toShift = null;
        const others = op.filter(x => x.id !== s.id);
        if (others.length) {   // طواول السيرفور اللي يسكّر تمشي لسيرفور آخر
          const p = await dlg({ title: '🔁 طواول ' + s.staff, msg: 'تحب تبعث طواولو وكوموندانو لسيرفور آخر قبل ما تسكّر؟', buttons: others.map(x => ({ t: x.staff, v: x.id })).concat([{ t: 'لا، ما نبعثش', v: 'none' }, { t: 'إلغاء', v: null }]) });
          if (!p || p.v == null) continue;
          if (p.v !== 'none') toShift = p.v;
        }
        const v = await askText('🏁 محاسبة ' + s.staff, 'قداش عدّيت في الكاسة؟ (لازم ' + shfM(s.expected) + ')', (s.expected / 1000).toFixed(3)); if (v == null) continue;
        const mm = Math.round(parseFloat(String(v).replace(',', '.')) * 1000);
        if (!(mm >= 0)) { toast('مبلغ غالط'); continue; }
        const q = await sb.rpc('owner_sv_close', { p_shift: s.id, p_counted: mm, p_note: null, p_to_shift: toShift });
        if (q.error) { toast('ما تسكّرتش الوردية: ' + q.error.message); continue; }
        const x = q.data || {};
        if (x.moved_to) toast('🔁 الطواول مشاو لـ ' + x.moved_to);
        const net = Math.max(0, (x.counted || 0) - (x.fond || 0));
        if (net > 0) { recordIn(net / 1000, '💼 ' + x.name); persist(); }   // الفلوس اللي سلّمهالك السيرفور تدخل كاستك
        await dlg({ title: '✅ تسكّرت وردية ' + x.name, msg: 'لازم: ' + shfM(x.expected) + '\nعدّيت: ' + shfM(x.counted) + '\nالفارق: ' + shfM(x.diff) + (x.diff === 0 ? ' ✅' : x.diff < 0 ? ' (ناقص)' : ' (زايد)') + (x.open_orders > 0 ? '\n⚠️ عندو ' + x.open_orders + ' كوموند مفتوحة ما تخلّصتش' : ''), buttons: [{ t: 'باهي', cls: 'gold', v: 'ok' }] });
      }
    }
    shfRefresh();
  }
  if ($('shfGo')) $('shfGo').onclick = shfOpen;
  window.almasShifts = shfRefresh;
  setTimeout(shfRefresh, 4000); setInterval(shfRefresh, 10000);

  // ===== ⏱ وقت التحضير : الباترون يحدّد لكل أرتيكل كم دقيقة يتحضّر (السيرفور والحريف والكاسة يشوفو العدّاد) =====
  if (sec) sec.insertAdjacentHTML('beforeend',
    '<div class="panel hide" id="tmP"><strong>⏱ وقت التحضير</strong><div class="mini" style="margin:6px 0">تحدّد لكل أرتيكل كم دقيقة يتحضّر. 0 = من غير عدّاد. الحريف يشوفو في المينيو، والسيرفور والكاسة يشوفو العدّاد التنازلي</div>' +
    '<div class="mini" id="tmSt" style="margin:6px 0;font-weight:700">…</div>' +
    '<button class="btn gold" id="tmGo">⏱ ضبط الأوقات</button></div>');
  function tmRefresh() {
    const el = $('tmSt'); if (!el) return;
    const n = (db.items || []).filter(p => Number(p.prep) > 0).length;
    el.textContent = n ? '⏱ ' + n + ' أرتيكل عندو وقت تحضير' : 'ما حدّدتش حتى وقت توّا';
  }
  async function tmOpen() {
    let box;
    const rows = (db.items || []).map((p, i) => '<div class="yrow tmrow" data-s="' + safe((p.name + ' ' + (p.nameFr || '') + ' ' + (p.category || '')).toLowerCase()) + '" style="display:flex;gap:8px;align-items:center;padding:7px 8px"><span style="flex:1;min-width:0"><b>' + safe(p.name) + '</b><br><small>' + safe(p.category || '') + '</small></span>' +
      '<input type="number" min="0" max="240" inputmode="numeric" data-tm="' + i + '" value="' + (Number(p.prep) || 0) + '" style="width:64px;padding:6px;text-align:center;border:1px solid var(--line);border-radius:8px;font:inherit"><small>دق</small></div>').join('');
    const r = await dlg({
      title: '⏱ وقت التحضير',
      html: '<input class="field" id="tmQ" placeholder="🔍 قلّب على أرتيكل" autocomplete="off"><div id="tmL" style="max-height:52vh;overflow:auto;border:1px solid var(--line);border-radius:10px;background:#fff;margin-top:6px">' + (rows || '<div class="mini" style="padding:8px">ما فما حتى أرتيكل</div>') + '</div>',
      buttons: [{ t: '💾 سجّل', cls: 'gold', v: 'ok' }, { t: 'سكّر', v: null }],
      onMount: w => {
        box = w.querySelector('#tmL');
        const q = w.querySelector('#tmQ');
        q.oninput = () => { const s = q.value.trim().toLowerCase(); box.querySelectorAll('.tmrow').forEach(e => { e.style.display = !s || e.dataset.s.includes(s) ? '' : 'none'; }); };
      }
    });
    if (!r || r.v !== 'ok' || !box) return;
    let ch = 0;
    box.querySelectorAll('input[data-tm]').forEach(inp => {
      const p = db.items[Number(inp.dataset.tm)]; if (!p) return;
      const v = Math.max(0, Math.min(240, Math.round(Number(inp.value) || 0)));
      if ((Number(p.prep) || 0) !== v) { p.prep = v; ch++; }
    });
    if (ch) { persist(); if (typeof syncMenu === 'function') syncMenu(true); }
    toast(ch ? '✅ تسجّلت أوقات التحضير' : 'ما تبدّل شي'); tmRefresh();
  }
  if ($('tmGo')) $('tmGo').onclick = tmOpen;
  window.almasPrep = tmRefresh;

  // ===== 🚫 المخلّص : ضغطة وحدة تخلّص أرتيكل (يتحط عليه شريط «خلص» في مينيو الحرفاء ويتمنع الطلب) =====
  if (sec) sec.insertAdjacentHTML('beforeend',
    '<div class="panel hide" id="soP"><strong>🚫 الأرتيكلات المخلّصة</strong><div class="mini" style="margin:6px 0">كي يخلص أرتيكل، اضغط عليه هنا: يتحط عليه شريط «خلص» عند الحرفاء ما ينجموش يطلبوه. كي يرجع، اضغط مرة أخرى</div>' +
    '<div class="mini" id="soSt" style="margin:6px 0;font-weight:700;white-space:pre-line">…</div>' +
    '<button class="btn gold" id="soGo">🚫 إدارة المخلّص</button></div>');
  function soRefresh() {
    const el = $('soSt'); if (!el) return;
    const off = (db.items || []).filter(p => p.available === false);
    el.textContent = off.length ? '🚫 ' + off.length + ' مخلّص: ' + off.slice(0, 6).map(p => p.name).join(' · ') + (off.length > 6 ? ' …' : '') : '✅ كل الأرتيكلات موجودة';
  }
  function soOpen() {
    const draw = w => {
      const q = (w.querySelector('#soQ').value || '').trim().toLowerCase(), box = w.querySelector('#soL');
      const rows = (db.items || []).map((p, i) => ({ p, i })).filter(x => !q || (x.p.name + ' ' + (x.p.nameFr || '') + ' ' + (x.p.category || '')).toLowerCase().includes(q))
        .sort((a, b) => (a.p.available === false ? 0 : 1) - (b.p.available === false ? 0 : 1));
      box.innerHTML = rows.map(x => { const off = x.p.available === false;
        return '<div class="yrow" style="display:flex;gap:8px;align-items:center;padding:7px 8px' + (off ? ';background:#fdeceb' : '') + '"><span style="flex:1;min-width:0"><b>' + safe(x.p.name) + '</b><br><small>' + safe(x.p.category || '') + '</small></span>' +
          '<button class="btn ' + (off ? 'gold' : 'light') + '" data-so="' + x.i + '" style="width:auto;margin:0;padding:6px 12px;white-space:nowrap">' + (off ? '🚫 خلص' : '✅ موجود') + '</button></div>'; }).join('') || '<div class="mini" style="padding:8px">ما لقيت حتى أرتيكل</div>';
      box.querySelectorAll('[data-so]').forEach(b => b.onclick = () => { toggleAvail(Number(b.dataset.so)); draw(w); soRefresh(); });
    };
    dlg({
      title: '🚫 الأرتيكلات المخلّصة',
      html: '<input class="field" id="soQ" placeholder="🔍 قلّب على أرتيكل" autocomplete="off"><div id="soL" style="max-height:50vh;overflow:auto;border:1px solid var(--line);border-radius:10px;background:#fff;margin-top:6px"></div>',
      buttons: [{ t: 'سكّر', v: null }],
      onMount: w => { w.querySelector('#soQ').oninput = () => draw(w); draw(w); }
    });
  }
  if ($('soGo')) $('soGo').onclick = soOpen;
  window.almasSold = soRefresh;

  // ===== 🕐 وقت العمل : وقتاش يحل ووقتاش يسكّر (توقيت تونس). كي يسكّر، المينيو تولّي «الماس مسكرة توا» والسيرفر يرفض الطلبات =====
  if (sec) sec.insertAdjacentHTML('beforeend',
    '<div class="panel hide" id="shP"><strong>🕐 وقت العمل</strong><div class="mini" style="margin:6px 0">تحدّد وقتاش يحل ووقتاش يسكّر. وقت التسكير، المينيو تتبدّل بصفحة «الماس مسكرة توا» وتعرض وقتاش تحل، ومحدّش ينجم يبعث كوموند</div>' +
    '<div class="mini" id="shSt" style="margin:6px 0;font-weight:700;white-space:pre-line">…</div>' +
    '<button class="btn gold" id="shGo">⚙️ ضبط وقت العمل</button><button class="btn light" id="shPv" style="margin-top:6px">👁 شوف صفحة «مسكرة توا»</button></div>');
  const shT = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const shM = v => { const a = String(v || '').split(':'); const h = Number(a[0]), m = Number(a[1] || 0); return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : NaN; };
  async function shRefresh() {
    const el = $('shSt'); if (!el) return;
    const r = await sb.rpc('owner_shop_settings');
    if (r.error) { el.textContent = 'ما تحمّلتش وقت العمل'; return; }
    const d = r.data;
    el.textContent = (d.open ? '🟢 مفتوح توّا' : '🔴 مسكّر توّا') + ' · ' + (d.on ? shT(d.open_min) + ' → ' + shT(d.close_min) : 'الساعات موقوفة (مفتوح دايما)') +
      (d.mode === 1 ? '\n⚠️ مفتوح استثنائيا (تتجاهل الساعات)' : d.mode === 2 ? '\n⚠️ مسكّر يدويا' : '');
  }
  async function shOpen() {
    const r0 = await sb.rpc('owner_shop_settings'); if (r0.error) return toast('ما تحمّلتش الإعدادات');
    const d = r0.data, f = {};
    const r = await dlg({
      title: '🕐 وقت العمل',
      html: '<label class="yrow" style="padding:6px 4px"><input type="checkbox" id="shE" style="width:auto"' + (d.on ? ' checked' : '') + '> نشغّل الساعات (وقت التسكير تتسكّر المينيو وحدها)</label>' +
        '<div class="mini" style="margin-top:6px">يحل على الساعة</div><input class="field" type="time" id="shO" value="' + shT(d.open_min) + '">' +
        '<div class="mini" style="margin-top:6px">يسكّر على الساعة</div><input class="field" type="time" id="shC" value="' + shT(d.close_min) + '">' +
        '<div class="mini" style="margin-top:4px">توقيت تونس. كان وقت التسكير أصغر من وقت الفتح (مثلا 18:00 ← 02:00) معناها يعدّي نص الليل</div>' +
        '<div class="mini" style="margin-top:8px">الحالة اليدوية</div><select class="field" id="shM"><option value="0"' + (d.mode === 0 ? ' selected' : '') + '>تلقائي (حسب الساعات)</option><option value="1"' + (d.mode === 1 ? ' selected' : '') + '>مفتوح توّا (نتجاهل الساعات)</option><option value="2"' + (d.mode === 2 ? ' selected' : '') + '>مسكّر توّا</option></select>' +
        '<div class="mini" style="margin-top:8px">رسالة تطلع للحرفاء وقت التسكير (اختياري)</div><input class="field" id="shG" maxlength="80" placeholder="مثلا: مسكّرين لصلاة الجمعة" value="' + safe(d.msg || '') + '">',
      buttons: [{ t: '💾 سجّل', cls: 'gold', v: 'ok' }, { t: 'سكّر', v: null }],
      onMount: w => { ['shE', 'shO', 'shC', 'shM', 'shG'].forEach(i => f[i] = w.querySelector('#' + i)); }
    });
    if (!r || r.v !== 'ok') return;
    const o = shM(f.shO.value), cl = shM(f.shC.value);
    if (!Number.isFinite(o) || !Number.isFinite(cl)) return toast('اختار الساعات');
    const q = await sb.rpc('owner_shop_settings', { p: { on: f.shE.checked ? 1 : 0, open_min: o, close_min: cl, mode: Number(f.shM.value), msg: f.shG.value.trim() } });
    toast(q.error ? 'ما تسجّلتش: ' + q.error.message : '✅ تسجّل — ' + (q.data.open ? 'المحل مفتوح توّا' : 'المحل مسكّر توّا'));
    shRefresh();
  }
  if ($('shGo')) $('shGo').onclick = shOpen;
  if ($('shPv')) $('shPv').onclick = () => window.open('menu.html?shut=1', '_blank');
  window.almasShop = shRefresh;

  // ===== 🎉 Happy Hour : manuel (avec durée) ou programmé (jours + heures, heure de Tunis) ; le serveur applique le prix aux commandes QR =====
  if (sec) sec.insertAdjacentHTML('beforeend',
    '<div class="panel hide" id="hhP"><strong>🎉 Happy Hour</strong><div class="mini" style="margin:6px 0">خصم ولا أسعار خاصة في مينيو الحرفاء (QR). تشغّلو بيدك بمدة، ولا تبرمجو أوتوماتيك لأيام وساعات</div>' +
    '<div class="mini" id="hhSt" style="margin:6px 0;font-weight:700;white-space:pre-line">…</div>' +
    '<button class="btn gold" id="hhGo">⚙️ شغّل / طفّي (يدوي)</button><button class="btn light" id="hhSc">📅 برمجة أوتوماتيك</button></div>');
  const hhTime = d => new Date(d).toLocaleTimeString('ar-TN', { hour: '2-digit', minute: '2-digit' });
  const HH_DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const hhDesc = h => h.mode === 'items' ? 'أسعار خاصة لـ ' + Object.keys(h.items || {}).length + ' منتوج' : 'خصم ' + h.percent + '%' + (h.mode === 'cats' ? ' على ' + (h.cats || []).join('، ') : ' على كل المينيو');
  async function hhRefresh() {
    const [g, n] = await Promise.all([sb.rpc('happy_hour_get'), sb.from('happy_hour_schedule').select('id', { count: 'exact', head: true })]);
    const el = $('hhSt'); if (!el) return;
    const h = g.data;
    let t = g.error ? 'ما تحمّلتش الحالة' : (!h || !h.active) ? '⚪ مطفي'
      : '🟢 شغّال' + (h.src === 'schedule' ? ' (برمجة)' : '') + (h.secs ? ' · ينتهي على ' + hhTime(Date.now() + h.secs * 1000) : ' · بلا حد (حتى تطفيه)') + ' — ' + hhDesc(h);
    if (!n.error && n.count) t += '\n📅 ' + n.count + ' برمجة أوتوماتيك';
    el.textContent = t;
  }
  window.almasHH = hhRefresh;
  // envoi d'un message Telegram (rapport de fin de journée, alerte stock) : le token reste côté serveur
  window.almasTg = async text => { if (!user) return false; try { const r = await sb.rpc('owner_telegram', { p_text: String(text || '') }); return !r.error && r.data === true; } catch (_) { return false; } };

  // formulaire commun (type d'offre + % / catégories / produits) pour le mode manuel et les programmes
  const hhFormHtml = (cats, menu, cur) =>
    '<div class="mini">نوع العرض</div><select class="field" id="hM"><option value="all">خصم % على كل المينيو</option><option value="cats">خصم % على أقسام نختارها</option><option value="items">سعر خاص لمنتوجات نختارها</option></select>' +
    '<div id="hPW"><div class="mini">نسبة الخصم %</div><input class="field" id="hP" type="number" inputmode="numeric" min="1" max="90" value="' + (cur.percent || 20) + '"></div>' +
    '<div id="hCW" class="hide"><div class="mini">الأقسام</div><div id="hC" style="max-height:28vh;overflow:auto;border:1px solid var(--line);border-radius:10px;background:#fff;padding:4px">' +
    cats.map(c => '<label class="yrow" style="padding:5px 6px;margin:0"><input type="checkbox" value="' + safe(c) + '" style="width:auto"' + ((cur.cats || []).indexOf(c) >= 0 ? ' checked' : '') + '> ' + safe(c) + '</label>').join('') + '</div></div>' +
    '<div id="hIW" class="hide"><div class="mini">المنتوجات + السعر الجديد (بالدينار)</div><div id="hI" style="max-height:36vh;overflow:auto;border:1px solid var(--line);border-radius:10px;background:#fff;padding:4px">' +
    menu.map(x => '<div class="yrow" style="padding:5px 6px;margin:0;display:flex;gap:6px;align-items:center"><input type="checkbox" data-id="' + x.id + '" style="width:auto"' + ((cur.items || {})[x.id] != null ? ' checked' : '') + '><span style="flex:1">' + safe(x.name) + ' <small>(' + fmtM(x.price_millimes) + ')</small></span><input class="field" type="number" inputmode="decimal" step="any" style="width:80px;margin:0" value="' + ((cur.items || {})[x.id] != null ? cur.items[x.id] / 1000 : '') + '"></div>').join('') + '</div></div>';
  const hhFormMount = (w, cur) => {
    const q = x => w.querySelector(x), f = { m: q('#hM'), p: q('#hP'), c: q('#hC'), i: q('#hI') };
    f.m.value = cur.mode || 'all';
    const sh = () => { q('#hPW').classList.toggle('hide', f.m.value === 'items'); q('#hCW').classList.toggle('hide', f.m.value !== 'cats'); q('#hIW').classList.toggle('hide', f.m.value !== 'items'); };
    f.m.onchange = sh; sh();
    return f;
  };
  // lit le formulaire : { mode, percent, cats, items } ou { err }
  const hhFormRead = (f, menu) => {
    const mode = f.m.value, o = { mode, percent: null, cats: null, items: null };
    if (mode !== 'items') {
      const pc = parseInt(f.p.value, 10);
      if (!(pc >= 1 && pc <= 90)) return { err: 'النسبة من 1 لـ 90' };
      o.percent = pc;
    }
    if (mode === 'cats') {
      o.cats = [...f.c.querySelectorAll('input:checked')].map(i => i.value);
      if (!o.cats.length) return { err: 'اختار قسم على الأقل' };
    }
    if (mode === 'items') {
      const it = {};
      for (const d of f.i.querySelectorAll('.yrow')) {
        const cb = d.querySelector('input[type=checkbox]'); if (!cb.checked) continue;
        const mm = Math.round((Number(d.querySelector('input.field').value) || 0) * 1000), old = (menu.find(x => x.id === cb.dataset.id) || {}).price_millimes;
        if (mm <= 0 || mm >= old) return { err: 'السعر الجديد لازم يكون أقل من القديم وأكبر من 0' };
        it[cb.dataset.id] = mm;
      }
      if (!Object.keys(it).length) return { err: 'اختار منتوج على الأقل' };
      o.items = it;
    }
    return o;
  };
  async function hhMenu() {
    const mi = await sb.from('menu_items').select('id,name,category,price_millimes').eq('available', true).order('category').order('sort');
    return mi.error ? null : mi.data;
  }

  // --- يدوي : شغّل بمدة / طفّي ---
  async function hhOpen() {
    const cr = await sb.from('happy_hour').select('*').eq('id', 1).maybeSingle(), cur = cr.data || {};
    const menu = await hhMenu();
    if (!menu || !menu.length) return toast('ما تحمّلتش المينيو');
    const cats = [...new Set(menu.map(x => x.category))];
    let f = {};
    const r = await dlg({
      title: '🎉 Happy Hour (يدوي)', msg: ($('hhSt') && $('hhSt').textContent.split('\n')[0]) || '',
      html: '<div class="mini">المدة</div><select class="field" id="hD"><option value="30">30 دقيقة</option><option value="60" selected>ساعة</option><option value="120">ساعتين</option><option value="180">3 ساعات</option><option value="c">مدة نختارها (بالدقائق)</option><option value="0">بلا حد (نطفيه بيدي)</option></select>' +
        '<div id="hDW" class="hide"><input class="field" id="hDC" type="number" inputmode="numeric" min="1" max="1440" placeholder="عدد الدقائق (مثلا 90)"></div>' +
        '<label class="yrow" style="padding:6px 4px"><input type="checkbox" id="hN" style="width:auto"> 📣 ابعث إشعار للحرفاء كي تبدا</label>' + hhFormHtml(cats, menu, cur),
      buttons: [{ t: '🟢 شغّل', cls: 'gold', v: 'on' }, { t: '🔴 طفّي', v: 'off' }, { t: 'إلغاء', v: null }],
      onMount: w => {
        f = hhFormMount(w, cur); f.d = w.querySelector('#hD'); f.dc = w.querySelector('#hDC'); f.n = w.querySelector('#hN');
        f.d.onchange = () => w.querySelector('#hDW').classList.toggle('hide', f.d.value !== 'c');
      }
    });
    if (!r || !r.v) return;
    if (r.v === 'off') {
      const u = await sb.rpc('owner_hh_off');
      toast(u.error ? 'ما تطفاش: ' + u.error.message : '🔴 Happy Hour تطفّى');
      return hhRefresh();
    }
    const mins = f.d.value === 'c' ? parseInt(f.dc.value, 10) : parseInt(f.d.value, 10);
    if (f.d.value === 'c' && !(mins >= 1 && mins <= 1440)) return toast('المدة من 1 لـ 1440 دقيقة');
    const o = hhFormRead(f, menu);
    if (o.err) return toast(o.err);
    const u = await sb.rpc('owner_hh_on', { p_mode: o.mode, p_percent: o.percent, p_cats: o.cats, p_items: o.items, p_minutes: mins || 0 });
    if (u.error) return toast('ما تشغّلش: ' + u.error.message);
    toast('🟢 Happy Hour شغّال' + (u.data ? ' حتى ' + hhTime(u.data) : ''));
    if (f.n.checked) {
      const ps = await pushGift('🎉 Happy Hour بدات!', hhDesc(o) + (u.data ? ' · حتى ' + hhTime(u.data) : ''), null);
      toast(ps ? '📣 إشعار تبعث لـ ' + ps + ' حريف' : ps === 0 ? 'ما فما حتى حريف مفعّل الإشعارات' : 'الإشعار ما تبعثش');
    }
    hhRefresh();
  }
  $('hhGo').onclick = hhOpen;

  // --- أوتوماتيك : برمجة أيام وساعات (توقيت تونس) ---
  async function hhSchedAdd() {
    const menu = await hhMenu();
    if (!menu || !menu.length) return toast('ما تحمّلتش المينيو');
    const cats = [...new Set(menu.map(x => x.category))];
    let f = {};
    const r = await dlg({
      title: '📅 برمجة جديدة', msg: 'توقيت تونس. إذا الساعة الأخيرة أصغر من الأولى، يكمّل بعد نص الليل',
      html: '<div class="mini">الأيام</div><div id="hSD" style="display:flex;flex-wrap:wrap;gap:4px">' +
        HH_DAYS.map((n, i) => '<label class="yrow" style="padding:4px 8px;margin:0"><input type="checkbox" value="' + i + '" style="width:auto"> ' + n + '</label>').join('') + '</div>' +
        '<div class="mini">من الساعة</div><input class="field" id="hSA" type="time" value="16:00"><div class="mini">إلى الساعة</div><input class="field" id="hSB" type="time" value="18:00">' +
        '<label class="yrow" style="padding:6px 4px"><input type="checkbox" id="hSN" style="width:auto" checked> 📣 ابعث إشعار للحرفاء كي تبدا</label>' + hhFormHtml(cats, menu, {}),
      buttons: [{ t: '💾 سجّل', cls: 'gold', v: 'ok' }, { t: 'رجوع', v: null }],
      onMount: w => { f = hhFormMount(w, {}); f.d = w.querySelector('#hSD'); f.a = w.querySelector('#hSA'); f.b = w.querySelector('#hSB'); f.n = w.querySelector('#hSN'); }
    });
    if (!r || r.v !== 'ok') return false;
    const days = [...f.d.querySelectorAll('input:checked')].map(i => parseInt(i.value, 10));
    if (!days.length) { toast('اختار يوم على الأقل'); return false; }
    if (!f.a.value || !f.b.value || f.a.value === f.b.value) { toast('اختار ساعتين مختلفين'); return false; }
    const o = hhFormRead(f, menu);
    if (o.err) { toast(o.err); return false; }
    const u = await sb.rpc('owner_hh_sched_add', { p_days: days, p_start: f.a.value, p_end: f.b.value, p_mode: o.mode, p_percent: o.percent, p_cats: o.cats, p_items: o.items, p_notify: f.n.checked });
    if (u.error) { toast('ما تسجّلتش: ' + u.error.message); return false; }
    toast('📅 البرمجة تسجّلت');
    return true;
  }
  async function hhSched() {
    for (;;) {
      let lw = null;
      const r0 = await sb.from('happy_hour_schedule').select('*').order('id');
      if (r0.error) return toast('ما تحمّلتش البرمجة');
      const rows = r0.data;
      const r = await dlg({
        title: '📅 برمجة Happy Hour', msg: rows.length ? 'تخدم وحدها في الأيام والساعات هذي (توقيت تونس)' : 'ما فما حتى برمجة. زيد وحدة',
        html: '<div style="max-height:42vh;overflow:auto">' + rows.map(x => '<label class="yrow" style="padding:6px;display:block"><input type="checkbox" value="' + x.id + '" style="width:auto"> <b>' + safe(x.days.map(d => HH_DAYS[d]).join('، ')) + '</b><br><small>' + String(x.start_time).slice(0, 5) + ' → ' + String(x.end_time).slice(0, 5) + ' · ' + safe(hhDesc(x)) + (x.notify ? ' · 📣' : '') + '</small></label>').join('') + '</div>',
        buttons: [{ t: '➕ برمجة جديدة', cls: 'gold', v: 'add' }].concat(rows.length ? [{ t: '🗑 فسّخ المختارة', v: 'del' }] : []).concat([{ t: 'سكّر', v: null }]),
        onMount: w => { lw = w; }
      });
      if (!r || !r.v) break;
      if (r.v === 'add') { await hhSchedAdd(); continue; }
      if (r.v === 'del') {
        const ids = lw ? [...lw.querySelectorAll('input[type=checkbox]:checked')].map(i => parseInt(i.value, 10)).filter(Boolean) : [];
        if (!ids.length) { toast('اختار برمجة وحدة على الأقل'); continue; }
        const d = await sb.from('happy_hour_schedule').delete().in('id', ids);
        toast(d.error ? 'ما تفسخش: ' + d.error.message : '🗑 تفسخت');
      }
    }
    hhRefresh();
  }
  $('hhSc').onclick = hhSched;
  async function giftNew() {
    const cs = await sb.from('customers').select('id,first_name,last_name,phone').order('first_name').limit(1000);
    if (cs.error) return toast('ما تحمّلتش الحرفاء');
    if (!cs.data.length) return toast('ما فما حتى حريف مسجّل');
    let f = {};
    const r = await dlg({
      title: '🎁 هدية جديدة', msg: 'الحرفاء المسجلين: ' + cs.data.length,
      html: '<div class="mini">النوع</div><select class="field" id="gK"><option value="grant">💰 رصيد مباشر (يتزاد لكل حريف)</option><option value="bon">🎟️ Bon (الأوائل يقبضوه)</option></select>' +
        '<input class="field" id="gT" placeholder="العنوان" value="' + DEF_TITLE + '">' +
        '<textarea class="field" id="gM" rows="3">' + DEF_MSG + '</textarea>' +
        '<input class="field" id="gA" type="number" inputmode="decimal" step="any" placeholder="قيمة الرصيد لكل حريف (بالدينار)">' +
        '<div id="gXW" class="hide"><input class="field" id="gX" type="number" inputmode="numeric" placeholder="عدد الـ bons (مثلا 20) — كي يوفى ما يزيدش يتقبّض"></div>' +
        '<div class="mini">صالح من (اختياري)</div><input class="field" id="gF" type="date">' +
        '<div class="mini">صالح إلى (اختياري)</div><input class="field" id="gU" type="date">' +
        '<div class="mini">لمن؟</div><select class="field" id="gW"><option value="all">كل الحرفاء (' + cs.data.length + ')</option><option value="sel">نختار منهم</option></select>' +
        '<div id="gLW" class="hide"><input class="field" id="gS" placeholder="🔍 ابحث بالإسم ولا الرقم">' +
        '<div id="gL" style="max-height:30vh;overflow:auto;border:1px solid var(--line);border-radius:10px;background:#fff;padding:4px">' +
        cs.data.map(c => '<label class="yrow" style="padding:5px 6px;margin:0" data-s="' + safe((c.first_name + ' ' + c.last_name + ' ' + c.phone).toLowerCase()) + '"><input type="checkbox" value="' + c.id + '" style="width:auto"> ' + safe(c.first_name + ' ' + c.last_name) + ' · ' + safe(c.phone) + '</label>').join('') +
        '</div><div class="mini" id="gC"></div></div>',
      buttons: [{ t: '📤 ابعث', cls: 'gold', v: 'ok' }, { t: 'إلغاء', v: null }],
      onMount: w => {
        const q = s => w.querySelector(s);
        f = { k: q('#gK'), t: q('#gT'), m: q('#gM'), a: q('#gA'), x: q('#gX'), f: q('#gF'), u: q('#gU'), w: q('#gW'), l: q('#gL') };
        const cnt = () => { q('#gC').textContent = 'المختارين: ' + f.l.querySelectorAll('input:checked').length; };
        f.k.onchange = () => { q('#gXW').classList.toggle('hide', f.k.value !== 'bon'); q('#gA').placeholder = f.k.value === 'bon' ? 'قيمة الـ bon الواحد (بالدينار)' : 'قيمة الرصيد لكل حريف (بالدينار)'; };
        f.w.onchange = () => { q('#gLW').classList.toggle('hide', f.w.value !== 'sel'); cnt(); };
        f.l.onchange = cnt;
        q('#gS').oninput = e => { const v = e.target.value.trim().toLowerCase(); f.l.querySelectorAll('label').forEach(l => l.classList.toggle('hide', !!v && l.dataset.s.indexOf(v) < 0)); };
      }
    });
    if (!r || r.v !== 'ok') return;
    const kind = f.k.value, mm = Math.round((Number(f.a.value) || 0) * 1000), max = kind === 'bon' ? parseInt(f.x.value, 10) : null;
    const ids = f.w.value === 'sel' ? [...f.l.querySelectorAll('input:checked')].map(i => i.value) : null;
    if (mm <= 0) return toast('اكتب المبلغ');
    if (kind === 'bon' && !(max > 0)) return toast('اكتب عدد الـ bons');
    if (ids && !ids.length) return toast('اختار حريف على الأقل');
    const from = dIso(f.f.value), until = dIso(f.u.value, true), nb = ids ? ids.length : cs.data.length;
    const sum = (kind === 'bon' ? '🎟️ ' + max + ' bon × ' + fmtM(mm) + '\nالأوائل الي يقبضوه يربحوه' : '💰 ' + fmtM(mm) + ' لكل حريف (' + fmtM(mm * nb) + ' مجموع)') + '\n📅 ' + vTxt(from, until) + '\n👥 إشعار لـ ' + nb + ' حريف';
    if (!(await askConfirm('تأكيد الإرسال', sum, 'ابعث'))) return;
    const g = await sb.rpc('owner_send_gift', { p_kind: kind, p_title: f.t.value.trim() || DEF_TITLE, p_message: f.m.value.trim(), p_amount: mm, p_from: from, p_until: until, p_max: max, p_customers: ids });
    if (g.error) return toast(giftErr(g.error.message));
    const ps = await pushGift(f.t.value.trim() || DEF_TITLE, f.m.value.trim() + '\n' + (kind === 'bon' ? '🎟️ ' + max + ' bon × ' : '💰 ') + fmtM(mm) + ' — ' + vTxt(from, until), g.data.customer_ids);
    toast('✅ تبعثت لـ ' + g.data.sent + ' حريف' + (ps ? ' · 🔔 ' + ps + ' إشعار push' : ps === 0 ? ' (ما فما حتى حريف مفعّل الإشعارات، يشوفوها كي يحلو التطبيق)' : ''));
  }
  async function giftList() {
    const r = await sb.rpc('owner_gifts');
    if (r.error) return toast('ما تحمّلتش. تأكد أنك دخلت cadeaux SQL في Supabase');
    if (!r.data.length) return toast('ما بعثت حتى هدية بعد');
    await dlg({
      title: '📊 الهدايا المبعوثة',
      html: '<div style="max-height:55vh;overflow:auto">' + r.data.map(g => {
        const now = Date.now(), ended = g.valid_until && new Date(g.valid_until) < now, full = g.kind === 'bon' && g.claimed >= g.max_claims;
        return '<div style="background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px;margin:6px 0">' +
          '<strong>' + (g.kind === 'bon' ? '🎟️ ' : '💰 ') + safe(g.title) + '</strong> — ' + fmtM(g.amount) +
          '<div class="mini">' + vTxt(g.valid_from, g.valid_until) + ' · ' + fD(g.created_at) + '</div>' +
          '<div class="mini">' + (g.kind === 'bon' ? '🎟️ تقبّضوا: ' + g.claimed + '/' + g.max_claims + (full ? ' — ساليت ✅' : ended ? ' — فات الوقت' : '') : '💰 تزاد لـ ' + g.claimed + ' حريف') + ' · وصل الإشعار لـ ' + g.sent + '</div></div>';
      }).join('') + '</div>',
      buttons: [{ t: 'سكّر', v: null }]
    });
  }

  $('clO').onclick = showPending;
  $('clD').onclick = showDelivering;
  $('clS').onclick = scan;
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshPending(); });
})();

// ===== Bouton « retour » du téléphone : ferme la fenêtre / la table ouverte ou revient à la page précédente, au lieu de quitter l'app =====
(function () {
  const nav0 = window.navigate;
  if (typeof nav0 !== 'function') return;
  const stack = [];
  let cur = (document.querySelector('.page.active') || {}).id || 'start';
  window.navigate = function (id) {
    if (id !== cur) { stack.push(cur); cur = id; if (stack.length > 30) stack.shift(); }
    return nav0.apply(this, arguments);
  };
  function goBack() {
    const ws = document.querySelectorAll('.mwrap');
    if (ws.length) { ws[ws.length - 1].click(); return true; }   // fenêtre (paiement, ticket…) : fermée comme un clic à côté
    const vid = document.querySelector('body > div video');
    if (vid) { const b = vid.parentElement.querySelector('button'); if (b) { b.click(); return true; } }   // scanner QR
    if (typeof activeTable !== 'undefined' && activeTable != null) { activeTable = null; renderTableDetail(); return true; }
    if (stack.length) { cur = stack.pop(); nav0(cur); return true; }
    return false;
  }
  try {
    history.replaceState({al: 0}, ''); history.pushState({al: 1}, '');
    addEventListener('popstate', () => {
      if (goBack()) { history.pushState({al: 1}, ''); return; }
      toast('اضغط على الرجوع مرة أخرى باش تخرج');
      setTimeout(() => { try { history.pushState({al: 1}, ''); } catch (_) {} }, 2000);
    });
  } catch (_) {}
})();

// ===================== 📈 الربح والجباية : كلفة الأرتيكل · TVA · الفواتير · صافي الربح (يومي / شهري / سنوي) =====================
(function () {
  try {
    const $ = id => document.getElementById(id);
    const sec = $('settings'), startEl = $('start');
    if (!sec || !startEl) return;
    const DEF = () => ({ on: true, tva: 19, incl: true, tax: 0, cap: 0, ch: [{ id: 'c1', n: 'كراء', m: 0 }, { id: 'c2', n: 'كهرباء', m: 0 }, { id: 'c3', n: 'ماء', m: 0 }, { id: 'c4', n: 'خلاص العمال', m: 0 }] });
    const PF = () => { const s = db.settings; if (!s.pf || typeof s.pf !== 'object') s.pf = DEF(); if (!Array.isArray(s.pf.ch)) s.pf.ch = DEF().ch; if (s.pf.tva === 7 && !s.pf.tvaUser) s.pf.tva = 19; return s.pf; };
    const num = v => { const n = Number(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : 0; };
    const p2 = n => String(n).padStart(2, '0');

    // ---- كلفة الأرتيكل (من المخزون: سوم الوحدة ÷ عدد الحصص، ولا كلفة تكتبها بيدك، والكومبو = مجموع مكوّناتو)
    const findItem = it => (db.items || []).find(p => p.id === it.pid) || (db.items || []).find(p => p.name === it.name);
    function costOf(p) {
      if (!p) return null;
      if (Array.isArray(p.combo) && p.combo.length) { let s = 0; p.combo.forEach(k => { const c = costOf((db.items || []).find(x => x.id === k.pid)); if (c != null) s += c * k.q; }); return s > 0 ? s : null; }
      if (num(p.cost) > 0) return num(p.cost);
      let s = 0, f = false;
      (db.stock || []).forEach(x => { if (x.yield > 0 && (x.pids || []).includes(p.id) && num(x.ucost) > 0) { s += x.ucost / x.yield; f = true; } });
      return f ? s : null;
    }
    const autoCost = p => { const c = (() => { const keep = p.cost; delete p.cost; const r = costOf(p); if (keep != null) p.cost = keep; return r; })(); return c; };

    // ---- الحسبة
    function pfCalc(mode, key) {
      const pf = PF(), m = d => mode === 'day' ? d === key : String(d).startsWith(key);
      const orders = (db.orders || []).filter(o => !o.manual && o.day && m(o.day));
      let sales = 0, cogs = 0; const per = {}, unk = new Set();
      orders.forEach(o => {
        sales += num(o.total);
        (o.items || []).forEach(it => {
          const p = findItem(it), c = costOf(p), q = num(it.q), k = p ? p.id : 'n:' + it.name;
          const r = per[k] || (per[k] = { name: (p && p.combo ? '🎁 ' : '') + it.name, q: 0, rev: 0, cost: 0, unk: false });
          r.q += q; r.rev += num(it.price) * q;
          if (c == null) { r.unk = true; unk.add(it.name); } else { r.cost += c * q; cogs += c * q; }
        });
      });
      const r = pf.tva / 100; let ht, tvaDue, ttc;
      if (pf.incl) { ttc = sales; tvaDue = sales * r / (1 + r); ht = sales - tvaDue; } else { ht = sales; tvaDue = sales * r; ttc = sales + tvaDue; }
      const gross = ht - cogs;
      let f = 1;
      if (mode === 'day') { const y = +key.slice(0, 4), mo = +key.slice(5, 7); f = 1 / new Date(y, mo, 0).getDate(); } else if (mode === 'year') f = 12;
      const ch = pf.ch.map(c => ({ n: c.n, v: num(c.m) * f })), chT = ch.reduce((s, c) => s + c.v, 0);
      const pre = gross - chT, tax = Math.max(0, pre) * pf.tax / 100, net = pre - tax;
      const nMonth = mode === 'month' ? net : mode === 'year' ? net / 12 : null;
      return { mode, key, n: orders.length, sales, ht, tvaDue, ttc, cogs, gross, ch, chT, pre, tax, net, dues: tvaDue + tax, per: Object.values(per), unk: [...unk], pf,
        roi: pf.cap > 0 ? net / pf.cap * 100 : null, payback: pf.cap > 0 && nMonth > 0 ? pf.cap / nMonth : null,
        title: (mode === 'day' ? 'يوم ' : mode === 'month' ? 'شهر ' : 'عام ') + key };
    }
    const keyNow = mode => { const d = dayKey(); return mode === 'day' ? d : mode === 'month' ? d.slice(0, 7) : d.slice(0, 4); };
    function keyShift(mode, key, s) {
      if (mode === 'year') return String(+key + s);
      if (mode === 'month') { const d = new Date(+key.slice(0, 4), +key.slice(5, 7) - 1 + s, 1); return d.getFullYear() + '-' + p2(d.getMonth() + 1); }
      const d = new Date(key + 'T12:00:00'); d.setDate(d.getDate() + s); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
    }
    const pc = (a, b) => b > 0 ? Math.round(a / b * 100) + '%' : '—';
    function lines(D) {   // [label, value, cls]
      const L = [];
      L.push(['عدد الكوموندات', String(D.n)]);
      L.push(['المبيعات (TTC)', money(D.ttc), 'big']);
      L.push(['− TVA (' + D.pf.tva + '%) للقباضة', money(D.tvaDue)]);
      L.push(['= المبيعات HT', money(D.ht)]);
      L.push(['− كلفة المواد', money(D.cogs)]);
      L.push(['= الربح الخام', money(D.gross), 'big']);
      D.ch.forEach(c => L.push(['− ' + c.n + ' (' + pc(c.v, D.gross) + ' من الربح الخام)', money(c.v)]));
      L.push(['= الربح قبل الجباية', money(D.pre)]);
      if (D.pf.tax > 0) L.push(['− ضريبة على الربح (' + D.pf.tax + '%) للقباضة', money(D.tax)]);
      L.push(['✅ صافي الربح للباترون', money(D.net), 'big']);
      L.push(['مستحقّات القباضة (TVA + ضريبة)', money(D.dues)]);
      if (D.pf.cap > 0) { L.push(['رأس المال', money(D.pf.cap)]); L.push(['مردود رأس المال', D.roi.toFixed(1) + '%']); if (D.payback) L.push(['رأس المال يرجع في', D.payback.toFixed(1) + ' شهر']); }
      return L;
    }
    const body = D => '<h2>' + safe(db.settings.name) + '</h2><div class="c">📈 تيكي الربح · ' + D.title + '</div><hr>' +
      lines(D).map(([a, b, c]) => '<div class="ln' + (c ? ' ' + c : '') + '"><span>' + a + '</span><span>' + b + '</span></div>').join('') + '<hr>' +
      (D.unk.length ? '<div class="c">⚠️ ' + D.unk.length + ' أرتيكل بلا كلفة (الربح الخام أكبر من الحقيقة): ' + safe(D.unk.slice(0, 5).join('، ')) + (D.unk.length > 5 ? '…' : '') + '</div>' : '') +
      '<div class="c">TVA على الأسعار ' + (D.pf.incl ? 'شاملة' : 'غير شاملة') + ' للأداء · حسبة تقديرية</div>';
    const textOf = D => '📈 ' + db.settings.name + ' · ' + D.title + '\n' + lines(D).map(([a, b]) => a + ': ' + b).join('\n');

    // ---- نافذة التيكي
    async function pfTicket(mode) {
      let key = keyNow(mode);
      for (;;) {
        const D = pfCalc(mode, key), bt = [{ t: '◀ السابق', v: 'prev' }, { t: 'التالي ▶', v: 'next' }, { t: '🖨 طباعة', cls: 'gold', v: 'print' }, { t: '📈 الأرتيكلات (شكون يربّح)', v: 'items' }, { t: '💲 كلفة الأرتيكلات', v: 'costs' }];
        if (window.almasTg) bt.push({ t: '📲 ابعث لتيليغرام', v: 'tg' });
        bt.push({ t: 'سكّر', v: null });
        const r = await dlg({ title: '📈 ' + D.title, html: '<div class="tk" style="background:#fff;padding:10px;border-radius:10px;max-height:52vh;overflow:auto">' + body(D) + '</div>', buttons: bt });
        if (!r || !r.v) return;
        if (r.v === 'prev') key = keyShift(mode, key, -1);
        else if (r.v === 'next') key = keyShift(mode, key, 1);
        else if (r.v === 'print') printHtml(body(D));
        else if (r.v === 'items') await pfItems(D);
        else if (r.v === 'costs') await pfCosts();
        else if (r.v === 'tg') { try { await window.almasTg(textOf(D)); toast('📲 تبعث'); } catch (_) { toast('ما تبعثش'); } }
      }
    }
    async function pfItems(D) {
      const rows = D.per.map(x => Object.assign({}, x, { pr: x.rev - x.cost, mg: x.rev > 0 ? (x.rev - x.cost) / x.rev : 0 }));
      const row = x => '<div class="ln"><span>' + (x.unk ? '⚠️ ' : '') + safe(x.name) + ' ×' + x.q + '</span><span>' + (x.unk ? money(x.rev) + ' بلا كلفة' : money(x.pr) + ' · ' + Math.round(x.mg * 100) + '%') + '</span></div>';
      const byPr = rows.filter(x => !x.unk).sort((a, b) => b.pr - a.pr), byQ = rows.slice().sort((a, b) => b.q - a.q);
      const medQ = byQ.length ? byQ[Math.floor(byQ.length / 3)].q : 0;
      const weak = rows.filter(x => !x.unk && x.q >= medQ && x.q > 0 && x.mg < 0.3).sort((a, b) => b.q - a.q).slice(0, 6);
      const h = '<div class="tk" style="background:#fff;padding:10px;border-radius:10px;max-height:52vh;overflow:auto"><div class="c big">💰 الأكثر ربحا</div>' + (byPr.slice(0, 8).map(row).join('') || '<div class="c">ما فما معطيات</div>') +
        '<hr><div class="c big">🔥 الأكثر بيعا</div>' + (byQ.slice(0, 8).map(row).join('') || '<div class="c">—</div>') +
        '<hr><div class="c big">🤔 يتباع برشا وربحو شوية (&lt; 30%)</div>' + (weak.map(row).join('') || '<div class="c">ما فما</div>') + '</div>';
      await dlg({ title: '📈 الأرتيكلات · ' + D.title, html: h, buttons: [{ t: 'رجوع', v: null }] });
    }
    async function pfCosts() {
      const its = (db.items || []).filter(p => !(p.combo && p.combo.length));
      const rows = its.map(p => { const a = autoCost(p); return '<div class="yrow pfr" data-s="' + safe(p.name.toLowerCase()) + '" style="display:flex;gap:8px;align-items:center;padding:6px 8px"><span style="flex:1;min-width:0"><b>' + safe(p.name) + '</b><br><small>سوم ' + money(p.price) + (a != null ? ' · من المخزون ' + money(a) : ' · ⚠️ بلا كلفة') + '</small></span><input type="number" step="any" inputmode="decimal" data-c="' + safe(String(p.id)) + '" value="' + (num(p.cost) > 0 ? p.cost : '') + '" placeholder="' + (a != null ? a.toFixed(3) : 'كلفة') + '" style="width:82px;padding:6px;text-align:center;border:1px solid var(--line);border-radius:8px;font:inherit"></div>'; }).join('');
      let w0;
      const r = await dlg({ title: '💲 كلفة الأرتيكلات', html: '<div class="mini" style="margin-bottom:6px">اكتب كلفة القطعة بيدك كان ما تحبش تعتمد على المخزون (خليها فارغة = من المخزون). الكومبو كلفتو مجموع مكوّناتو.</div><input class="field" id="pfQ" placeholder="🔍 قلّب" autocomplete="off"><div style="max-height:44vh;overflow:auto;border:1px solid var(--line);border-radius:10px;background:#fff;margin-top:6px">' + (rows || '<div class="mini" style="padding:8px">ما فما أرتيكل</div>') + '</div>', buttons: [{ t: '💾 سجّل', cls: 'gold', v: 'ok' }, { t: 'إلغاء', v: null }], onMount: w => { w0 = w; const q = w.querySelector('#pfQ'); q.oninput = () => { const s = q.value.trim().toLowerCase(); w.querySelectorAll('.pfr').forEach(e => { e.style.display = !s || e.dataset.s.includes(s) ? '' : 'none'; }); }; } });
      if (!r || r.v !== 'ok' || !w0) return;
      w0.querySelectorAll('input[data-c]').forEach(i => { const p = its.find(x => String(x.id) === i.dataset.c); if (!p) return; const v = num(i.value); if (v > 0) p.cost = v; else delete p.cost; });
      persist(); toast('✅ تسجّلت الكلفة');
    }

    // ---- الرئيسية: أزرار التيكي
    startEl.querySelector('.start-choices').insertAdjacentHTML('beforebegin',
      '<div class="panel" id="pfHome" style="margin:0 0 10px"><strong>📈 الربح والجباية</strong><div style="display:flex;gap:6px;margin-top:8px"><button class="btn gold" id="pfD" style="flex:1;margin:0">🧾 اليوم</button><button class="btn gold" id="pfM" style="flex:1;margin:0">🧾 الشهر</button><button class="btn gold" id="pfY" style="flex:1;margin:0">🧾 العام</button></div></div>');
    $('pfD').onclick = () => pfTicket('day'); $('pfM').onclick = () => pfTicket('month'); $('pfY').onclick = () => pfTicket('year');

    // ---- الإعدادات
    sec.insertAdjacentHTML('beforeend',
      '<div class="panel" id="pfP"><strong>📈 الربح والجباية</strong><div class="mini" style="margin:6px 0">كلفة المواد تتحسب من المخزون (سوم الوحدة ÷ الحصص). النسب الجبائية قيمة تقديرية، تأكد منها مع المحاسب.</div>' +
      '<label class="switch"><input type="checkbox" id="pfOn"> نوري «الربح والجباية» في الرئيسية</label>' +
      '<label class="filelabel">رأس المال (د)</label><input id="pfCap" class="field" type="number" step="any" inputmode="decimal">' +
      '<label class="filelabel">TVA %</label><input id="pfTva" class="field" type="number" step="any" inputmode="decimal">' +
      '<label class="switch"><input type="checkbox" id="pfIncl"> أسعار المينيو شاملة TVA</label>' +
      '<label class="filelabel">ضريبة على الربح للقباضة % (0 = ما نحسبهاش)</label><input id="pfTax" class="field" type="number" step="any" inputmode="decimal">' +
      '<label class="filelabel">الفواتير والمصاريف القارّة (بالشهر)</label><div id="pfCh"></div><button class="btn light" id="pfAdd">➕ زيد فاتورة</button>' +
      '<div style="display:flex;gap:6px;margin-top:8px"><button class="btn gold" id="pfD2" style="flex:1;margin:0">🧾 اليوم</button><button class="btn gold" id="pfM2" style="flex:1;margin:0">🧾 الشهر</button><button class="btn gold" id="pfY2" style="flex:1;margin:0">🧾 العام</button></div>' +
      '<button class="btn light" id="pfCo" style="margin-top:6px">💲 كلفة الأرتيكلات</button></div>');
    const chHtml = () => PF().ch.map(c => '<div style="display:flex;gap:6px;margin-bottom:6px"><input class="field" data-n="' + c.id + '" value="' + safe(c.n) + '" style="flex:1;margin:0" placeholder="الإسم"><input class="field" data-m="' + c.id + '" type="number" step="any" inputmode="decimal" value="' + (c.m || '') + '" placeholder="د / شهر" style="width:96px;margin:0"><button class="btn light" data-x="' + c.id + '" style="margin:0;width:44px">✕</button></div>').join('');
    function fill() {
      const pf = PF(), act = document.activeElement;
      const set = (id, v) => { const e = $(id); if (e && e !== act) e.value = v; };
      set('pfCap', pf.cap || ''); set('pfTva', pf.tva); set('pfTax', pf.tax || '');
      if ($('pfOn') && $('pfOn') !== act) $('pfOn').checked = pf.on !== false; if ($('pfIncl') && $('pfIncl') !== act) $('pfIncl').checked = pf.incl !== false;
      if (!($('pfCh').contains(act) && act && act.tagName === 'INPUT')) $('pfCh').innerHTML = chHtml();
      $('pfHome').classList.toggle('hide', pf.on === false);
    }
    const save = () => { persist(); fill(); };
    $('pfOn').onchange = e => { PF().on = e.target.checked; save(); };
    $('pfIncl').onchange = e => { PF().incl = e.target.checked; save(); };
    $('pfCap').onchange = e => { PF().cap = Math.max(0, num(e.target.value)); save(); };
    $('pfTva').onchange = e => { PF().tva = Math.max(0, num(e.target.value)); PF().tvaUser = true; save(); };
    $('pfTax').onchange = e => { PF().tax = Math.min(100, Math.max(0, num(e.target.value))); save(); };
    $('pfAdd').onclick = () => { PF().ch.push({ id: uid(), n: 'فاتورة', m: 0 }); persist(); $('pfCh').innerHTML = chHtml(); };
    $('pfCh').addEventListener('change', e => { const t = e.target, pf = PF(); const n = t.dataset.n, m = t.dataset.m; if (n) { const c = pf.ch.find(x => x.id === n); if (c) c.n = t.value.trim() || 'فاتورة'; } if (m) { const c = pf.ch.find(x => x.id === m); if (c) c.m = Math.max(0, num(t.value)); } persist(); });
    $('pfCh').addEventListener('click', e => { const x = e.target.closest('[data-x]'); if (!x) return; const pf = PF(); pf.ch = pf.ch.filter(c => c.id !== x.dataset.x); persist(); $('pfCh').innerHTML = chHtml(); });
    $('pfD2').onclick = () => pfTicket('day'); $('pfM2').onclick = () => pfTicket('month'); $('pfY2').onclick = () => pfTicket('year'); $('pfCo').onclick = pfCosts;
    const rs0 = window.renderSettings; if (typeof rs0 === 'function') window.renderSettings = function () { const r = rs0.apply(this, arguments); try { fill(); } catch (_) {} return r; };
    setTimeout(() => { try { fill(); } catch (_) {} }, 600);
  } catch (e) { console.error('pf', e); }
})();

// ===================== 🖥 شاشات الرئيسية (terminal) : الطواول · الليفريزون · السيرفورات — 5 سطور، تتوسّع، والسطر يهزّك للـ action =====================
(function () {
  try {
    const $ = id => document.getElementById(id), startEl = $('start');
    if (!startEl || !startEl.querySelector('.start-choices')) return;
    const sb = () => window.almasSb || null;
    const num = v => Number(v) || 0;
    const hm = ms => { const d = new Date(ms); return isNaN(d) ? '--:--' : d.toLocaleTimeString('fr-TN', { hour: '2-digit', minute: '2-digit' }); };
    document.head.insertAdjacentHTML('beforeend', '<style>' +
      '.start-choices{display:grid!important;grid-template-columns:1fr 1fr;gap:10px}.start-choice{padding:10px 8px!important;min-height:0!important}.start-choice .choice-icon{font-size:26px!important;margin:0 0 2px!important}.start-choice strong{font-size:14px!important}.start-choice small{display:none!important}' +
      '.tmn{background:#fffdf8;border:1px solid var(--line,#e7dfd2);border-radius:14px;margin:10px 0 0;overflow:hidden}.tmh{display:flex;align-items:center;gap:8px;padding:9px 12px;background:#392518;color:#ffe5b7;font-weight:800;font-size:14px}.tmh span{flex:1}.tmc{font-size:11px;font-weight:700;background:#ffffff26;border-radius:10px;padding:2px 9px}' +
      '.tmr{display:grid;grid-template-columns:42px minmax(0,1fr) auto;gap:8px;align-items:center;padding:7px 12px;border-bottom:1px solid var(--line,#efe7da);font:12px monospace,Tahoma;cursor:pointer}.tmr:active{background:#f3e9d6}.tmr .t{color:#8a7a68}.tmr .x{color:#7a6a5a;font-size:11px}' +
      '.tmd{grid-column:1/-1;font:11px Tahoma,sans-serif;color:#7a6a5a;line-height:1.6;padding-inline-start:50px}.tmr.ex{grid-template-columns:42px minmax(0,1fr) auto}' +
      '.tmr .ok{color:#1d7a46}.tmr .no{color:#b3261e}.tmr .wa{color:#9a6a00}.tme{padding:14px;text-align:center;color:#8a7a68;font-size:12px}' +
      '.mbox p{white-space:pre-line;max-height:44vh;overflow:auto}' +
      '.tmf{display:block;width:100%;padding:9px;border:0;background:none;color:#173f82;font:700 13px inherit;cursor:pointer}</style>');
    const defs = { T: { ic: '🪑', t: 'الطواول' }, L: { ic: '🛵', t: 'ليفريزون' }, S: { ic: '👤', t: 'سيرفورات' } };
    const st = { T: { open: false, rows: [], cnt: '' }, L: { open: false, rows: [], cnt: '' }, S: { open: false, rows: [], cnt: '' } };
    startEl.querySelector('.start-choices').insertAdjacentHTML('afterend', '<div id="tmHome">' + Object.keys(defs).map(k => '<div class="tmn" id="tm' + k + '"><div class="tmh"><span>' + defs[k].ic + ' ' + defs[k].t + '</span><b class="tmc"></b></div><div class="tmb"></div><button class="tmf" type="button"></button></div>').join('') + '</div>');
    function draw(k) {
      const box = $('tm' + k), s = st[k], rows = s.rows, show = s.open ? rows.slice(0, 30) : rows.slice(0, 5);
      box.querySelector('.tmc').textContent = s.cnt;
      box.querySelector('.tmb').innerHTML = show.length ? show.map((r, i) => '<div class="tmr" data-i="' + i + '"><span class="t">' + hm(r.at) + '</span><span>' + safe(r.txt) + (r.x ? ' <span class="x">' + safe(r.x) + '</span>' : '') + '</span><span class="' + (r.cls || '') + '">' + safe(r.right || '') + '</span>' + (s.open && r.det ? '<div class="tmd">' + safe(r.det) + '</div>' : '') + '</div>').join('') : '<div class="tme">ما فما عمليات توّا</div>';
      const b = box.querySelector('.tmf'); b.style.display = rows.length > 5 ? '' : 'none'; b.textContent = s.open ? '▲ صغّر' : '▼ كل العمليات والتفاصيل (' + rows.length + ')';
    }
    Object.keys(defs).forEach(k => {
      const box = $('tm' + k);
      box.querySelector('.tmf').onclick = () => { st[k].open = !st[k].open; draw(k); };
      box.querySelector('.tmb').addEventListener('click', e => { const r = e.target.closest('.tmr'); if (!r) return; const x = (st[k].open ? st[k].rows.slice(0, 30) : st[k].rows.slice(0, 5))[+r.dataset.i]; if (x && x.act) { try { x.act(); } catch (er) { console.error(er); } } });
    });
    const goTable = id => { navigate('tables'); if (db.tables.some(t => t.id === id)) openTable(id); };

    // ---- الطواول (من الكاسة)
    function tables() {
      const rows = [];
      (db.tables || []).forEach(t => { if (t.items && t.items.length) { const tot = t.items.reduce((a, c) => a + c.price * c.q, 0); rows.push({ at: t.since || Date.now(), txt: tl(t.id), x: '· ' + t.items.reduce((a, c) => a + c.q, 0) + ' أرتيكل', right: money(tot), cls: 'wa', det: t.items.map(c => c.name + ' ×' + c.q).join('، ') + (t.since ? ' · مفتوحة من ' + hm(t.since) : ''), act: () => goTable(t.id) }); } });
      (db.orders || []).filter(o => !o.manual).slice(0, 30).forEach(o => rows.push({ at: Date.parse(o.date), txt: o.customer || 'كوموند', x: o.credit ? '· كريدي' : '', right: money(o.paid), cls: o.paid >= o.total ? 'ok' : 'no', det: (o.items || []).map(c => c.name + ' ×' + c.q).join('، ') + ' · المجموع ' + money(o.total), act: () => ticketOrder(o.id) }));
      rows.sort((a, b) => b.at - a.at);
      st.T.rows = rows; st.T.cnt = (db.tables || []).filter(t => t.items && t.items.length).length + ' مفتوحة'; draw('T');
    }

    // ---- الليفريزون
    const SM = { nouvelle: ['جديدة', 'wa'], acceptee: ['في التحضير', 'wa'], servie: ['في الطريق', 'wa'], payee: ['تسلّمت', 'ok'], annulee: ['ملغية', 'no'] };
    const pd = note => { const m = /^🛵 (.+?) \| (.+?)(?:\n([\s\S]*))?$/.exec(note || ''); if (!m) return { name: 'ليفريزون', place: '', addr: '', phone: '' }; const rest = m[3] || '', ph = /^📞 (.+)$/m.exec(rest), ad = /^📍 (.+)$/m.exec(rest); return { place: m[1], name: m[2], phone: ph ? ph[1].trim() : '', addr: ad ? ad[1].replace(/https:\/\/maps\.google\.com\/\S+/, '').trim() : '' }; };
    async function dvDlg(o) {
      const d = pd(o.note), s = SM[o.status] || [o.status, ''], lines = ['الحالة: ' + s[0], 'الوقت: ' + hm(o.created_at), 'المجموع: ' + money(num(o.total_millimes) / 1000)];
      if (d.addr) lines.push('📍 ' + d.addr); if (d.phone) lines.push('📞 ' + d.phone); lines.push('🛵 الليفريور: ' + (o.livreur || 'ما تعيّنش'));
      const bt = []; if (o.status === 'servie') bt.push({ t: '✅ خلصت من الليفريور', cls: 'gold', v: 'pay' });
      bt.push({ t: o.livreur ? '🛵 بدّل الليفريور' : '🛵 عيّن الليفريور', v: 'liv' }); if (d.phone) bt.push({ t: '📞 اتصل', v: 'call' }); bt.push({ t: 'سكّر', v: null });
      const r = await dlg({ title: '🛵 ' + d.name, msg: lines.join('\n'), buttons: bt });
      if (!r || !r.v) return;
      if (r.v === 'call') { location.href = 'tel:' + d.phone.replace(/\s/g, ''); return; }
      if (r.v === 'liv') {
        let last = ''; try { last = localStorage.getItem('almas_lastlivreur') || ''; } catch (_) {}
        const q = await dlg({ title: '🛵 الليفريور', msg: 'إسم الليفريور', input: { type: 'text', value: o.livreur || last }, buttons: [{ t: 'تأكيد', cls: 'gold', v: 'ok' }, { t: 'إلغاء', v: null }] });
        if (!q || q.v !== 'ok') return; const nm = String(q.text || '').trim().slice(0, 40); if (!nm) return;
        try { localStorage.setItem('almas_lastlivreur', nm); } catch (_) {}
        const u = await sb().from('orders').update({ livreur: nm }).eq('id', o.id); toast(u.error ? 'ما تسجّلش: ' + u.error.message : '✅ الليفريور ' + nm); refresh(); return;
      }
      if (r.v === 'pay') { const u = await sb().from('orders').update({ status: 'payee' }).eq('id', o.id).eq('status', 'servie').select('id'); toast(u.error || !(u.data || []).length ? 'ما تبدلتش الحالة. عاود جرّب' : '✅ خلصت — الوفاء تحسب'); refresh(); }
    }
    // ---- 🛵 لوحة الليفريزون (المرحلة 2): تحضير · توزيع · تفاصيل · سجل
    const PM = { nouvelle: ['جديدة', 'wa'], en_preparation: ['في التحضير', 'wa'], prete: ['حاضرة', 'ok'], remise: ['سلّمناها لليفريور', 'ok'] };
    const LM = { pending: ['بلا ليفريور', 'no'], offered: ['مبعوثة لليفريور', 'wa'], accepted: ['مؤكّدة', 'ok'], waiting_prep: ['قيد التحضير', 'wa'], to_pickup: ['حاضرة — يجي ياخذها', 'ok'], picked_up: ['استلمها الليفريور', 'wa'], on_route: ['في الطريق', 'wa'], delivered: ['وصلت — نستناو الفلوس', 'wa'], cancelled: ['ملغية', 'no'] };
    const EV = { created: 'وصلت الكوموند', prep: 'التحضير', offer: 'بعثناها لليفريور', reassign: 'بدّلنا الليفريور', unassign: 'نحّينا الليفريور', accepted: 'قبلها', refused: 'رفضها', step: 'خطوة', cancelled: 'تلغات', offer_expired: 'ما جاوبش في الوقت', no_taker: 'ما قبل حتى ليفريور', confirmed: 'الحريف أكّد', declined: 'الحريف ما أكّدش', fee: 'مصاريف التوصيل' };
    const rpc = async (fn, args) => { const r = await sb().rpc(fn, args || {}); if (r.error) throw new Error(r.error.message); return r.data; };
    const board = async () => (await rpc('owner_liv_board', { p_hours: 72 })) || [];
    const tel = p => { location.href = 'tel:' + String(p).replace(/[^\d+]/g, ''); };
    const stLabel = d => d.confirm_status === 'declined' ? ['❌ ما تأكّدتش', 'no'] : d.liv_status === 'cancelled' ? ['ملغية', 'no'] : d.liv_status === 'delivered' ? (d.order_status === 'payee' || d.settled_at ? ['خلصت ✅', 'ok'] : ['وصلت — نستناو الفلوس', 'wa']) : d.confirm_status === 'pending' ? ['⏳ تستنى تأكيد الحريف', 'wa'] : d.liv_status === 'pending' || d.liv_status === 'offered' || d.liv_status === 'accepted' || d.liv_status === 'waiting_prep' || d.liv_status === 'to_pickup' ? (d.prep_status === 'nouvelle' ? ['جديدة', 'wa'] : PM[d.prep_status] || ['', '']) : LM[d.liv_status] || ['', ''];
    async function lvPickLivreur(d) {
      const L = (await rpc('owner_liv_list')).filter(x => x.active);
      if (!L.length) { await dlg({ title: '🛵 ما فما ليفريور', msg: 'زيد حساب ليفريور من الإعدادات ← الليفريورات.', buttons: [{ t: 'باهي', v: null }] }); return; }
      const r = await dlg({ title: '👤 اختار الليفريور', msg: 'الأخضر = متاح (En ligne). الليفريور يوصلو إشعار وينجم يقبل ولا يرفض.', buttons: L.map(x => ({ t: (x.online ? '🟢 ' : '⚪ ') + x.name + ' · ' + x.active_count + ' جارية · ' + x.done_today + ' اليوم', v: x.id })).concat([{ t: 'إلغاء', v: null }]) });
      if (!r || !r.v) return;
      await rpc('owner_liv_assign', { p_order: d.order_id, p_livreur: r.v }); toast('✅ بعثنا الكوموند لليفريور');
    }
    async function lvEvents(d) {
      const E = await rpc('owner_liv_events', { p_order: d.order_id });
      await dlg({ title: '🕑 سجل #' + d.ref, msg: E.map(e => hm(e.at) + ' · ' + (e.actor === 'admin' ? 'الكاسة' : e.actor === 'livreur' ? 'الليفريور' : 'النظام') + ' · ' + (EV[e.kind] || e.kind) + (e.to_prep ? ' → ' + (PM[e.to_prep] || [e.to_prep])[0] : '') + (e.to_liv && e.kind !== 'created' ? ' → ' + (LM[e.to_liv] || [e.to_liv])[0] : '') + (e.livreur ? ' (' + e.livreur + ')' : '') + (e.note ? ' · ' + e.note : '')).join('\n') || 'ما فما سجل', buttons: [{ t: 'رجوع', v: null }] });
    }
    // ---- الأعمال (مشتركة بين الصفحة والنوافذ)
    const askDinar = async (title, msg, val) => { const q = await dlg({ title, msg, input: { type: 'text', value: val || '' }, buttons: [{ t: 'تأكيد', cls: 'gold', v: 'ok' }, { t: 'إلغاء', v: null }] }); if (!q || q.v !== 'ok') return null; const n = Math.round(Number(String(q.text || '').replace(',', '.')) * 1000); return isFinite(n) && n >= 0 ? n : (toast('مبلغ غالط'), null); };
    async function lvSettle(d) {
      const total = num(d.total_millimes), fee = num(d.fee_millimes), got = d.cash_collected_millimes != null ? num(d.cash_collected_millimes) : total + fee, back = Math.max(0, got - fee);
      const paid = await askDinar('💵 استلمت الفلوس', 'الحريف خلّص ' + money(got / 1000) + (fee ? ' (الطلب ' + money(total / 1000) + ' + توصيل ' + money(fee / 1000) + ')' : '') + '\nالليفريور يرجّع للكاسة (من غير مصاريف التوصيل): اكتب المبلغ اللي استلمتو', (back / 1000).toFixed(3));
      if (paid == null) return false;
      await rpc('owner_liv_settle', { p_order: d.order_id, p_amount: paid });
      if (!(db.orders || []).some(o => o.livId === d.order_id)) {   // تسجيل البيعة مرة وحدة برك، من غير طاولة
        const items = (d.items || []).map(i => { const p = (db.items || []).find(x => x.name === i.name); return { pid: p ? p.id : undefined, name: i.name, price: i.price_millimes != null ? i.price_millimes / 1000 : (p ? p.price : 0), q: i.qty }; });
        const o = { id: newOrderId(), date: new Date().toISOString(), day: dayKey(), customer: (d.customer_name || 'ليفريزون') + ' 🛵', items, total: total / 1000, paid: paid / 1000, livId: d.order_id, deliv: true, fee: fee / 1000 };
        db.orders.unshift(o); recordIn(paid / 1000, o.customer, o.id); consumeStock(items); persist();
      }
      toast('✅ خلصت — تسجّلت في المبيعات والصندوق'); return true;
    }
    async function lvDo(d, v) {
      try {
        if (v.startsWith('p:')) { const to = v.slice(2); await rpc('owner_liv_set_prep', { p_order: d.order_id, p_to: to }); toast(to === 'prete' ? '✅ حاضرة — الليفريور تبعثلو إشعار' : '✅ ' + PM[to][0]); }
        else if (v === 'cfm') { await rpc('owner_liv_confirm', { p_order: d.order_id, p_ok: true }); toast('✅ قيد التحضير'); }
        else if (v === 'cfmno') { const c2 = await dlg({ title: '⚠️ ألغي الكوموند؟', msg: 'الحريف ما أكّدش، الكوموند تتلغى.', buttons: [{ t: 'نعم، ألغي', v: 'y' }, { t: 'لا', cls: 'gold', v: 'n' }] }); if (c2 && c2.v === 'y') { await rpc('owner_liv_confirm', { p_order: d.order_id, p_ok: false }); toast('❌ تلغات'); } }
        else if (v === 'handover') { await rpc('owner_liv_handover', { p_order: d.order_id }); toast('🛵 الليفريور خرج بالكوموند — الحريف يشوف الخريطة'); }
        else if (v === 'settle') await lvSettle(d);
        else if (v === 'assign') await lvPickLivreur(d);
        else if (v === 'auto') { await rpc('owner_liv_set_auto', { p_order: d.order_id }); toast('🤖 رجعت للتوزيع الآلي'); }
        else if (v === 'unassign') { await rpc('owner_liv_unassign', { p_order: d.order_id, p_note: 'من الكاسة' }); toast('↩️ تنحّى الليفريور'); }
        else if (v === 'fee') { const f = await askDinar('💰 مصاريف التوصيل', 'بالدينار (مثلا 3.5). تتزاد على مجموع الحريف وتوصل لليفريور.', d.fee_millimes ? String(d.fee_millimes / 1000) : ''); if (f != null) { await rpc('owner_liv_set_fee', { p_order: d.order_id, p_fee: f }); toast('✅ تسجّلت'); } }
        else if (v === 'callc') { tel(d.customer_phone); return true; } else if (v === 'calll') { tel(d.livreur_phone); return true; }
        else if (v === 'ev') await lvEvents(d);
      } catch (e) { toast('❌ ' + e.message); }
      refresh(); return false;
    }

    // ---- 📄 صفحة الليفريزون: كل الكوموندات وكل العمليات
    document.head.insertAdjacentHTML('beforeend', '<style>#lvPg{position:fixed;inset:0;z-index:70;background:#f6f1e7;overflow:auto;direction:rtl;padding-bottom:40px}.lph{position:sticky;top:0;z-index:2;background:#392518;color:#ffe5b7;display:flex;align-items:center;gap:10px;padding:12px 14px;font-weight:800;font-size:18px}.lph b{flex:1}.lph button{background:#ffffff26;color:#ffe5b7;border:0;border-radius:12px;min-width:42px;min-height:42px;font-size:20px;cursor:pointer}' +
      '.lpt{display:flex;gap:8px;padding:12px 12px 4px}.lpt button{flex:1;min-height:44px;border:0;border-radius:12px;background:#eadfca;color:#392518;font:700 14px inherit;cursor:pointer}.lpt button.a{background:#392518;color:#ffe5b7}' +
      '.lpc{background:#fffdf8;border:1px solid #e7dfd2;border-radius:16px;margin:10px 12px;padding:12px 14px;line-height:1.7;font-size:14px}.lpc.hot{border:2px solid #c93c3c}.lpc.fl{animation:lpf 1.4s 2}@keyframes lpf{50%{box-shadow:0 0 0 8px #d9b45b88}}' +
      '.lpr1{display:flex;align-items:center;gap:8px}.lpr1 .sp{flex:1}.lpb{font-size:12px;font-weight:700;border-radius:20px;padding:3px 10px;background:#eee}.lpb.ok{background:#dcf5e9;color:#136c43}.lpb.wa{background:#fff1d6;color:#8a5a00}.lpb.no{background:#fde2e2;color:#9d2323}.lpm{font-weight:800;font-size:16px}.lpt2{color:#7a6a5a;font-size:12px}' +
      '.lpa{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.lpa button{flex:1 1 44%;min-height:44px;border:0;border-radius:12px;background:#eadfca;color:#392518;font:700 13px inherit;cursor:pointer}.lpa button.g{background:#d9b45b;color:#2b2108}.lpa button.w{background:#c93c3c;color:#fff}.lpe{text-align:center;color:#8a7a68;padding:40px 10px}' +
      '.lvHot{animation:lvB 1s infinite}@keyframes lvB{50%{box-shadow:0 0 0 7px #e53935aa}}' +
      '#lvMapBox{height:54vh;margin:10px 12px;border-radius:20px;overflow:hidden;box-shadow:0 8px 26px #39251833;background:#e6dfd0}.lmk{width:40px;height:40px;border-radius:50%;background:#392518;border:3px solid #d9b45b;display:grid;place-items:center;font-size:20px;box-shadow:0 4px 12px #0006}.lmk.old{filter:grayscale(1);opacity:.65}.lmk.d{background:#1f9d62;border-color:#fff;width:30px;height:30px;font-size:15px}.lmt{background:#392518!important;color:#ffe5b7!important;border:0!important;border-radius:8px!important;font-weight:700!important;padding:2px 8px!important;box-shadow:none!important}.lmt:before{display:none!important}' +
      '.lpl{display:flex;align-items:center;gap:10px}.lpl .av{width:44px;height:44px;border-radius:50%;background:#392518;color:#d9b45b;border:2px solid #d9b45b;display:grid;place-items:center;font-weight:900;font-size:19px}.lpl .nm{flex:1;line-height:1.5}.lpl button{min-width:46px;min-height:44px;border:0;border-radius:12px;background:#eadfca;color:#392518;font-size:17px;cursor:pointer}' +
      '.lpg{display:inline-block;width:9px;height:9px;border-radius:50%;background:#1f9d62;margin-inline-end:5px;box-shadow:0 0 0 0 #1f9d6288;animation:lvB2 1.6s infinite}.lpg.old{background:#9a8f80;animation:none}@keyframes lvB2{70%{box-shadow:0 0 0 8px #1f9d6200}}' +
      '.rpc{display:flex;gap:6px;padding:10px 12px 0;overflow:auto}.rpc button{flex:none;min-height:38px;padding:0 14px;border:0;border-radius:20px;background:#eadfca;color:#392518;font:700 13px inherit;cursor:pointer}.rpc button.a{background:#392518;color:#ffe5b7}' +
      '.rkg{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 12px}.rk{background:linear-gradient(160deg,#392518,#5b3a22);color:#ffe5b7;border-radius:18px;padding:14px;box-shadow:0 6px 18px #392518333}.rk small{display:block;opacity:.75;font-size:12px}.rk b{display:block;font-size:22px;margin-top:4px}.rk.g{background:linear-gradient(160deg,#136c43,#1f9d62)}' +
      '.rpl{display:grid;grid-template-columns:1fr 1fr;gap:4px 10px;font-size:13px;margin-top:6px}.rpl span{color:#7a6a5a}.rpl b{display:block;color:#392518;font-size:15px}.owe{background:#fde2e2;color:#9d2323;border-radius:12px;padding:8px 12px;font-weight:800;margin-top:8px}.bar2{display:flex;align-items:flex-end;gap:5px;height:86px;margin:8px 12px 0;padding:0 4px}.bar2 div{flex:1;background:#d9b45b;border-radius:6px 6px 0 0;min-height:3px;position:relative}.bar2 div i{position:absolute;bottom:100%;inset-inline:0;text-align:center;font-style:normal;font-size:10px;color:#7a6a5a}.bar2 div u{position:absolute;top:100%;inset-inline:0;text-align:center;text-decoration:none;font-size:10px;color:#7a6a5a;margin-top:2px}</style>');
    document.body.insertAdjacentHTML('beforeend', '<div id="lvPg" style="display:none"><div class="lph"><button id="lvPgX" aria-label="رجوع">→</button><b>🛵 ليفريزون</b><button id="lvPgR" aria-label="تحديث">⟳</button></div><div class="lpt"><button data-t="act" class="a">جارية</button><button data-t="done">خلصت</button><button data-t="no">ملغية</button><button data-t="map" style="flex:.6">🗺</button><button data-t="rep" style="flex:.6">📊</button></div><div id="lvPgL"></div></div>');
    let pgOpen = false, pgTab = 'act', pgData = [], pgFocus = null;
    const isNo = d => d.liv_status === 'cancelled' || d.order_status === 'annulee' || d.confirm_status === 'declined';
    const isDone = d => !isNo(d) && (d.settled_at || d.order_status === 'payee');
    const needs = d => !isNo(d) && !isDone(d) && (d.confirm_status === 'pending' || d.prep_status === 'en_preparation' || d.liv_status === 'delivered' || !num(d.fee_millimes));
    function pgCard(d) {
      const p = stLabel(d), fee = num(d.fee_millimes), tot = num(d.total_millimes), no = isNo(d), done = isDone(d);
      const tl_ = [['وصلت', d.created_at], ['أكّد', d.confirmed_at], ['بدا التحضير', d.prep_started_at], ['حاضرة', d.ready_at], ['استلمها', d.picked_up_at], ['في الطريق', d.route_at], ['وصلت', d.delivered_at], ['خلصت', d.settled_at]].filter(x => x[1]).map(x => x[0] + ' ' + hm(x[1])).join(' · ');
      const B = []; const add = (t, a, k) => B.push('<button data-a="' + a + '"' + (k ? ' class="' + k + '"' : '') + '>' + t + '</button>');
      if (!no && !done) {
        if (d.confirm_status === 'pending') { add('✅ أكّدت الحريف بيدي', 'cfm', 'g'); add('❌ الحريف ما أكّدش', 'cfmno'); }
        if (d.confirm_status === 'confirmed' && d.prep_status === 'nouvelle') add('👨‍🍳 ابدا التحضير', 'p:en_preparation', 'g');
        if (d.prep_status === 'en_preparation') add('✅ حضرت', 'p:prete', 'g');
        if (d.prep_status === 'prete' && d.livreur_id && ['waiting_prep', 'to_pickup', 'picked_up'].includes(d.liv_status)) add('📦 سلّمتها لليفريور (يخرج في الطريق)', 'handover', 'g');
        if (d.liv_status === 'delivered') add('💵 خلصت — استلمت الفلوس', 'settle', 'g');
        add(fee ? '💰 تبديل المصاريف' : '💰 حدّد مصاريف التوصيل', 'fee', fee ? '' : 'w');
        if (['pending', 'offered', 'accepted', 'waiting_prep', 'to_pickup'].includes(d.liv_status)) { add(d.livreur_id ? '🔁 بدّل الليفريور' : '👤 عيّن ليفريور', 'assign'); if (d.livreur_id) add('↩️ نحّي الليفريور', 'unassign'); }
        if (d.liv_status === 'pending' && d.auto_ok === false) add('🤖 توزيع آلي', 'auto');
      }
      if (d.customer_phone) add('📞 الحريف', 'callc'); if (d.livreur_phone) add('📞 الليفريور', 'calll');
      add('🕑 السجل', 'ev');
      return '<div class="lpc' + (needs(d) ? ' hot' : '') + '" id="lpc-' + d.order_id + '" data-id="' + d.order_id + '"><div class="lpr1"><b dir="ltr">#' + safe(d.ref) + '</b><span class="lpb ' + p[1] + '">' + safe(p[0]) + '</span><span style="flex:1"></span><span class="lpt2">' + hm(d.created_at) + '</span></div>' +
        '<div>👤 ' + safe(d.customer_name || '—') + (d.customer_phone ? ' · 📞 ' + safe(d.customer_phone) : '') + '</div><div>📍 ' + safe(d.address || '—') + (d.zone ? ' <span class="lpt2">(' + safe(d.zone) + ')</span>' : '') + '</div>' +
        '<div>🛒 ' + safe((d.items || []).map(i => i.name + ' ×' + i.qty).join('، ') || '—') + '</div>' + (d.note ? '<div>📝 ' + safe(d.note) + '</div>' : '') +
        '<div class="lpm">💰 ' + money(tot / 1000) + (fee ? ' + توصيل ' + money(fee / 1000) + ' = ' + money((tot + fee) / 1000) : ' <span class="lpt2">(بلا مصاريف توصيل)</span>') + '</div>' +
        '<div>🛵 ' + (d.livreur_name ? safe(d.livreur_name) : 'بلا ليفريور') + ' · <span class="lpt2">' + safe((LM[d.liv_status] || [''])[0]) + '</span>' + (d.cash_collected_millimes != null ? ' · قبض ' + money(num(d.cash_collected_millimes) / 1000) : '') + (d.settled_millimes != null ? ' · رجّع ' + money(num(d.settled_millimes) / 1000) : '') + '</div>' +
        '<div class="lpt2">' + safe(tl_) + '</div><div class="lpa">' + B.join('') + '</div></div>';
    }
    function pgTabs() {
      document.querySelectorAll('#lvPg .lpt button').forEach(b => { const t = b.dataset.t; b.classList.toggle('a', t === pgTab); if (t === 'map' || t === 'rep') return; const n = pgData.filter(d => t === 'act' ? !isNo(d) && !isDone(d) : t === 'done' ? isDone(d) : isNo(d)).length; b.textContent = (t === 'act' ? 'جارية' : t === 'done' ? 'خلصت' : 'ملغية') + ' (' + n + ')'; });
    }
    function pgRender() {
      pgTabs();
      if (pgTab === 'map') { if (!$('lvMapBox')) mapShow(); return; }
      if (pgTab === 'rep') { if (!$('lvRep')) repLoad(); return; }
      const L = pgData.filter(d => pgTab === 'act' ? !isNo(d) && !isDone(d) : pgTab === 'done' ? isDone(d) : isNo(d)).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
      $('lvPgL').innerHTML = L.length ? L.map(pgCard).join('') : '<div class="lpe">ما فما حتى كوموند ' + (pgTab === 'act' ? 'جارية' : pgTab === 'done' ? 'خالصة' : 'ملغية') + '</div>';
      if (pgFocus) { const e = $('lpc-' + pgFocus); if (e) { e.scrollIntoView({ block: 'center' }); e.classList.add('fl'); } pgFocus = null; }
    }
    async function pgLoad() { if (!pgOpen) return; try { pgData = await board(); pgRender(); } catch (e) { toast('ما تحمّلتش: ' + e.message); } }
    async function lvPage(focus) {
      if (!sb()) { toast('ما فماش اتصال بالسحابة'); return; }
      pgOpen = true; pgTab = 'act'; pgFocus = focus || null; $('lvPg').style.display = 'block';
      if (focus) { try { const d0 = (await board()).find(x => x.order_id === focus); if (d0) pgTab = isNo(d0) ? 'no' : isDone(d0) ? 'done' : 'act'; } catch (_) {} }
      await pgLoad();
    }
    const lvDetail = id => lvPage(id);
    window.almasLvPage = lvPage;
    $('lvPgX').onclick = () => { pgOpen = false; mapHide(); $('lvPg').style.display = 'none'; };
    $('lvPgR').onclick = pgLoad;
    document.querySelector('#lvPg .lpt').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { if (pgTab === 'map' && b.dataset.t !== 'map') mapHide(); pgTab = b.dataset.t; pgRender(); } });
    $('lvPgL').addEventListener('click', async e => { const b = e.target.closest('button[data-a]'), card = e.target.closest('.lpc'); if (!b || !card) return; const d = pgData.find(x => x.order_id === card.dataset.id); if (!d) return; b.disabled = true; await lvDo(d, b.dataset.a); await pgLoad(); });
    document.addEventListener('click', e => { if (e.target.closest('#clD')) { e.stopImmediatePropagation(); e.preventDefault(); lvPage(); } }, true);

    // ---- 🗺 خريطة مباشرة للليفريورات
    const p2 = n => String(n).padStart(2, '0');
    let lfP = null, mp = null, mpL = {}, mpD = {}, mpLn = {}, mpFit = false, mpT = null;
    function loadLeaflet() {
      if (window.L) return Promise.resolve();
      if (lfP) return lfP;
      lfP = new Promise((res, rej) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'; document.head.appendChild(l); const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'; s.onload = res; s.onerror = () => { lfP = null; rej(new Error('leaflet')); }; document.head.appendChild(s); });
      return lfP;
    }
    function addTiles(m) {   // OpenStreetMap بلا مفتاح + احتياطي
      const prim = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }); let errs = 0, alt = false;
      prim.on('tileerror', () => { if (++errs >= 4 && !alt) { alt = true; m.removeLayer(prim); L.tileLayer('https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png', { maxZoom: 19, subdomains: 'abc', attribution: '© OpenStreetMap · HOT' }).addTo(m); } });
      prim.addTo(m);
    }
    const mkI = (cls, emo, sz) => L.divIcon({ className: '', html: '<div class="lmk ' + cls + '">' + emo + '</div>', iconSize: [sz, sz], iconAnchor: [sz / 2, sz / 2] });
    const agoS = s => s < 60 ? Math.round(s) + ' ث' : s < 3600 ? Math.round(s / 60) + ' دق' : Math.round(s / 3600) + ' س';
    function distKm(a, b) { const r = x => x * Math.PI / 180, dl = r(b.lat - a.lat), dn = r(b.lng - a.lng), h = Math.sin(dl / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dn / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); }
    function mapHide() { if (mpT) { clearInterval(mpT); mpT = null; } if (mp) { try { mp.remove(); } catch (_) {} mp = null; } mpL = {}; mpD = {}; mpLn = {}; mpFit = false; }
    async function mapShow() {
      $('lvPgL').innerHTML = '<div id="lvMapBox"></div><div id="lvMapList"><div class="lpe">⏳ نحمّلو الخريطة…</div></div>';
      try { await loadLeaflet(); } catch (_) { $('lvMapBox').outerHTML = '<div class="lpe">الخريطة تحتاج إنترنت. عاود جرّب.</div>'; return; }
      if (pgTab !== 'map' || !$('lvMapBox')) return;
      mp = L.map('lvMapBox', { zoomControl: false }).setView([36.49, 8.78], 13);
      addTiles(mp);
      L.control.zoom({ position: 'bottomleft' }).addTo(mp);
      await mapLoad(); mpT = setInterval(() => { if (pgOpen && pgTab === 'map') mapLoad(); }, 5000);
    }
    async function mapLoad() {
      if (!mp) return;
      let r; try { r = await rpc('owner_liv_live'); } catch (e) { return; }
      if (!mp) return;
      const LV = r.livreurs || [], DS = (r.dests || []), seen = new Set(), seenD = new Set(), pts = [];
      LV.forEach(v => {
        const live = v.age_s <= 120, p = [v.lat, v.lng]; pts.push(p); seen.add(v.livreur_id);
        if (mpL[v.livreur_id]) { mpL[v.livreur_id].setLatLng(p); mpL[v.livreur_id].setIcon(mkI(live ? '' : 'old', '🛵', 40)); }
        else { mpL[v.livreur_id] = L.marker(p, { icon: mkI(live ? '' : 'old', '🛵', 40) }).addTo(mp).bindTooltip(v.name, { permanent: true, direction: 'bottom', offset: [0, 20], className: 'lmt' }); }
        if (v.dest_lat != null) { const dp = [v.dest_lat, v.dest_lng]; if (mpLn[v.livreur_id]) mpLn[v.livreur_id].setLatLngs([p, dp]); else mpLn[v.livreur_id] = L.polyline([p, dp], { color: '#d9b45b', weight: 3, dashArray: '6 8' }).addTo(mp); }
        else if (mpLn[v.livreur_id]) { mp.removeLayer(mpLn[v.livreur_id]); delete mpLn[v.livreur_id]; }
      });
      DS.forEach(d => { const p = [d.lat, d.lng]; pts.push(p); seenD.add(d.order_id); if (mpD[d.order_id]) mpD[d.order_id].setLatLng(p); else mpD[d.order_id] = L.marker(p, { icon: mkI('d', '🏠', 30) }).addTo(mp).bindTooltip('#' + d.ref + ' ' + (d.customer_name || ''), { direction: 'top', offset: [0, -14], className: 'lmt' }); });
      Object.keys(mpL).forEach(k => { if (!seen.has(k)) { mp.removeLayer(mpL[k]); delete mpL[k]; if (mpLn[k]) { mp.removeLayer(mpLn[k]); delete mpLn[k]; } } });
      Object.keys(mpD).forEach(k => { if (!seenD.has(k)) { mp.removeLayer(mpD[k]); delete mpD[k]; } });
      if (!mpFit && pts.length) { mpFit = true; if (pts.length === 1) mp.setView(pts[0], 15); else mp.fitBounds(L.latLngBounds(pts).pad(.25), { maxZoom: 16 }); }
      const el = $('lvMapList'); if (!el) return;
      el.innerHTML = LV.length ? LV.map(v => {
        const live = v.age_s <= 120, st = LM[v.liv_status] || [v.liv_status, ''], e = v.dest_lat != null && live ? Math.max(1, Math.round(distKm(v, { lat: v.dest_lat, lng: v.dest_lng }) / 20 * 60 + 1)) : null;
        return '<div class="lpc" data-lv="' + v.livreur_id + '"><div class="lpl"><span class="av">' + safe((v.name || 'L').slice(0, 1).toUpperCase()) + '</span><span class="nm"><b>' + safe(v.name) + '</b> <span class="lpb ' + st[1] + '">' + safe(st[0]) + '</span><br><span class="lpt2"><span class="lpg ' + (live ? '' : 'old') + '"></span>' + (live ? 'مباشر · منذ ' + agoS(v.age_s) : '⚠️ آخر موقع منذ ' + agoS(v.age_s) + ' (قديم)') + (v.speed != null && live ? ' · ' + Math.round(v.speed * 3.6) + ' كم/س' : '') + (e ? ' · يوصل في ~' + e + ' دق' : '') + '</span><br><span class="lpt2">#' + safe(v.ref || '') + ' · ' + safe(v.customer_name || '') + (v.address ? ' · ' + safe(v.address) : '') + '</span></span>' +
          (v.phone ? '<button data-tel="' + safe(v.phone) + '" aria-label="اتصل">📞</button>' : '') + '<button data-focus="' + v.order_id + '" aria-label="تفاصيل">📋</button></div></div>';
      }).join('') : '<div class="lpe">ما فما حتى ليفريور عندو توصيلة نشطة توّا.<br><span class="lpt2">الموقع يتبعث برك وقت يكون عند الليفريور مهمة.</span></div>';
    }
    document.addEventListener('click', e => {
      const t = e.target.closest('#lvMapList [data-tel]'), f = e.target.closest('#lvMapList [data-focus]'), card = e.target.closest('#lvMapList .lpc');
      if (t) { tel(t.dataset.tel); return; }
      if (f) { mapHide(); pgTab = 'act'; pgFocus = f.dataset.focus; pgRender(); return; }
      if (card && mp && mpL[card.dataset.lv]) mp.flyTo(mpL[card.dataset.lv].getLatLng(), 16);
    });

    // ---- 📊 تقارير الليفريزون
    let repRange = 'w';
    const dstr = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
    async function repLoad() {
      const to = new Date(), from = new Date();
      if (repRange === 'd') { /* اليوم */ } else if (repRange === 'w') from.setDate(to.getDate() - 6); else if (repRange === 'm') from.setDate(1); else from.setDate(to.getDate() - 29);
      $('lvPgL').innerHTML = '<div id="lvRep"><div class="rpc">' + [['d', 'اليوم'], ['w', '7 أيام'], ['m', 'هذا الشهر'], ['t', '30 يوم']].map(x => '<button data-r="' + x[0] + '"' + (x[0] === repRange ? ' class="a"' : '') + '>' + x[1] + '</button>').join('') + '</div><div id="lvRepB"><div class="lpe">⏳…</div></div></div>';
      let r; try { r = await rpc('owner_liv_report', { p_from: dstr(from), p_to: dstr(to) }); } catch (e) { $('lvRepB').innerHTML = '<div class="lpe">❌ ' + safe(e.message) + '</div>'; return; }
      const T = r.totals || {}, n = num(T.n), dl = num(T.delivered), rate = n ? Math.round(dl / n * 100) : 0, M = x => money(num(x) / 1000);
      let h = '<div class="rkg"><div class="rk"><small>🛵 توصيلات مكتملة</small><b>' + dl + ' / ' + n + '</b></div><div class="rk g"><small>✅ نسبة النجاح</small><b>' + rate + '%</b></div><div class="rk"><small>💰 مبيعات الليفريزون</small><b>' + M(T.revenue) + '</b></div><div class="rk"><small>🚚 مصاريف التوصيل</small><b>' + M(T.fees) + '</b></div></div>' +
        '<div class="lpc"><div>⏱ معدّل من التأكيد للوصول: <b>' + (T.avg_total_min != null ? T.avg_total_min + ' دق' : '—') + '</b></div><div>👨‍🍳 معدّل مدة التحضير: <b>' + (T.avg_prep_min != null ? T.avg_prep_min + ' دق' : '—') + '</b></div><div>❌ ملغية: <b>' + num(T.cancelled) + '</b> (منها الحريف ما أكّدش: ' + num(T.declined) + ')</div></div>';
      const PL = r.per_livreur || [];
      h += PL.length ? PL.map(p => '<div class="lpc"><div class="lpl"><span class="av">' + safe((p.name || 'L').slice(0, 1).toUpperCase()) + '</span><span class="nm"><b>' + safe(p.name) + '</b><br><span class="lpt2">' + num(p.delivered) + ' مسلّمة من ' + num(p.assigned) + '</span></span></div>' +
        '<div class="rpl"><div><span>رفض / ما جاوبش</span><b>' + num(p.refused) + ' / ' + num(p.missed) + '</b></div><div><span>معدّل للباب</span><b>' + (p.avg_door_min != null ? p.avg_door_min + ' دق' : '—') + '</b></div><div><span>قبضو من الحرفاء</span><b>' + M(p.collected) + '</b></div><div><span>رجّع للكاسة</span><b>' + M(p.returned) + '</b></div><div><span>مصاريف التوصيل (متاعو)</span><b>' + M(p.fees) + '</b></div><div><span>ملغية</span><b>' + num(p.cancelled) + '</b></div></div>' +
        (num(p.owed) > 0 ? '<div class="owe">💵 عندو فلوس ما رجّعهاش: ' + M(p.owed) + '</div>' : '') + '</div>').join('') : '<div class="lpe">ما فما حتى توصيلة في الفترة هذي</div>';
      const D = r.daily || [], mx = Math.max(1, ...D.map(x => num(x.n)));
      if (D.length > 1) h += '<div class="lpc" style="padding-bottom:30px"><b>📈 الكوموندات يوميا</b><div class="bar2">' + D.map(x => '<div style="height:' + Math.max(4, Math.round(num(x.n) / mx * 78)) + 'px"><i>' + num(x.n) + '</i><u>' + String(x.day).slice(8) + '</u></div>').join('') + '</div></div>';
      $('lvRepB').innerHTML = h;
    }
    document.addEventListener('click', e => { const b = e.target.closest('#lvRep .rpc [data-r]'); if (b) { repRange = b.dataset.r; repLoad(); } });
    window.almasLvBadge = async () => {
      if (!sb()) return;
      try {
        const q = await sb().from('deliveries').select('order_id,confirm_status,liv_status,prep_status,settled_at,delivery_fee_millimes,orders!inner(status)').in('orders.status', ['nouvelle', 'acceptee', 'servie']).neq('liv_status', 'cancelled').is('settled_at', null);
        const L = q.data || [], hot = L.some(x => x.confirm_status === 'pending' || x.prep_status === 'en_preparation' || x.liv_status === 'delivered' || !x.delivery_fee_millimes);
        const n = $('clDN'); if (n) { n.textContent = L.length; n.classList.toggle('zero', !L.length); } const b = $('clD'); if (b) b.classList.toggle('lvHot', hot);
      } catch (_) {}
    };

    // ---- حسابات الليفريورات
    async function lvManage() {
      for (;;) {
        let L; try { L = await rpc('owner_liv_list'); } catch (e) { toast('❌ ' + e.message); return; }
        const r = await dlg({ title: '🛵 الليفريورات', msg: L.length ? L.map(x => (x.active ? (x.online ? '🟢 ' : '⚪ ') : '⛔ ') + x.name + (x.phone ? ' · ' + x.phone : '') + ' · اليوم ' + x.done_today + ' · الجملة ' + x.done_total).join('\n') : 'ما فما حتى ليفريور. زيد الأول.', buttons: [{ t: '➕ ليفريور جديد', cls: 'gold', v: 'new' }].concat(L.map(x => ({ t: '✏️ ' + x.name, v: x.id }))).concat([{ t: 'سكّر', v: null }]) });
        if (!r || !r.v) return;
        try {
          const ask = async (title, msg, val) => { const q = await dlg({ title, msg, input: { type: 'text', value: val || '' }, buttons: [{ t: 'تأكيد', cls: 'gold', v: 'ok' }, { t: 'إلغاء', v: null }] }); return q && q.v === 'ok' ? String(q.text || '').trim() : null; };
          if (r.v === 'new') {
            const n = await ask('🛵 ليفريور جديد', 'الإسم (باش يدخل بيه)', ''); if (!n) continue;
            const ph = await ask('📞 التليفون', 'رقم الليفريور (إختياري)', ''); if (ph === null) continue;
            const pin = await ask('🔑 الكود السرّي', '4 إلى 8 أرقام. عطيه للليفريور.', ''); if (!pin) continue;
            await rpc('owner_liv_create', { p_name: n, p_phone: ph, p_pin: pin }); toast('✅ تخلق حساب ' + n);
          } else {
            const x = L.find(y => y.id === r.v); if (!x) continue;
            const m = await dlg({ title: '✏️ ' + x.name, msg: (x.active ? 'مفعّل' : 'موقوف') + (x.phone ? ' · ' + x.phone : '') + ' · ' + x.active_count + ' جارية', buttons: [{ t: '🔑 بدّل الكود', v: 'pin' }, { t: '✏️ بدّل الإسم', v: 'name' }, { t: '📞 بدّل التليفون', v: 'phone' }, { t: x.active ? '⛔ أوقفو' : '✅ فعّلو', v: 'act' }, { t: 'رجوع', v: null }] });
            if (!m || !m.v) continue;
            if (m.v === 'pin') { const p = await ask('🔑 كود جديد', '4 إلى 8 أرقام (الجلسات القديمة تتسكّر)', ''); if (p) { await rpc('owner_liv_update', { p_id: x.id, p_pin: p }); toast('✅ تبدّل الكود'); } }
            else if (m.v === 'name') { const n = await ask('✏️ الإسم', '', x.name); if (n) { await rpc('owner_liv_update', { p_id: x.id, p_name: n }); toast('✅'); } }
            else if (m.v === 'phone') { const p = await ask('📞 التليفون', '', x.phone || ''); if (p !== null) { await rpc('owner_liv_update', { p_id: x.id, p_phone: p }); toast('✅'); } }
            else if (m.v === 'act') { await rpc('owner_liv_update', { p_id: x.id, p_active: !x.active }); toast(x.active ? '⛔ توقّف' : '✅ تفعّل'); }
          }
        } catch (e) { toast('❌ ' + e.message); }
      }
    }
    async function livraison() {
      if (!sb()) { st.L.rows = []; st.L.cnt = '—'; return draw('L'); }
      const [r, bd] = await Promise.all([sb().from('orders').select('id,table_no,status,note,total_millimes,created_at,livreur').like('note', '🛵%').order('created_at', { ascending: false }).limit(30), board().catch(() => [])]);
      if (r.error) { st.L.cnt = '—'; return draw('L'); }
      const L = r.data || [], bm = {}; bd.forEach(d => { bm[d.order_id] = d; });
      st.L.rows = L.map(o => {
        const d = bm[o.id], at = Date.parse(o.created_at);
        if (d) { const p = stLabel(d); return { at, txt: d.customer_name || 'ليفريزون', x: '· ' + (d.livreur_name || 'بلا ليفريور'), right: p[0], cls: p[1], det: [d.address && '📍 ' + d.address, d.customer_phone && '📞 ' + d.customer_phone, money(num(d.total_millimes) / 1000), (PM[d.prep_status] || [''])[0] + ' / ' + (LM[d.liv_status] || [''])[0]].filter(Boolean).join(' · '), act: () => lvPage(o.id) }; }
        const pdx = pd(o.note), s = SM[o.status] || [o.status, ''];
        return { at, txt: pdx.name, x: o.livreur ? '· ' + o.livreur : '', right: s[0], cls: s[1], det: [pdx.addr && '📍 ' + pdx.addr, pdx.phone && '📞 ' + pdx.phone, money(num(o.total_millimes) / 1000)].filter(Boolean).join(' · '),
          act: () => { if (o.status === 'nouvelle' && $('clO')) $('clO').click(); else if (o.status === 'acceptee' && o.table_no >= 100) goTable(o.table_no); else dvDlg(o); } };
      });
      const act = L.filter(o => ['nouvelle', 'acceptee', 'servie'].includes(o.status)).length;
      st.L.cnt = act + ' جارية'; draw('L');
    }

    // ---- السيرفورات
    const money3 = m => money(num(m) / 1000);
    function svRow(e) {
      const at = Date.parse(e.at), tb = e.table_no ? tl(e.table_no) : '', go = () => { if (e.table_no && e.table_no < 100 && /^(pay|lock|unlock|cancel_req|cancel_ok)$/.test(e.kind)) goTable(e.table_no); else if ($('shfGo')) $('shfGo').click(); };
      const M = {
        pay: ['خلّص ' + tb, money3(e.amount), 'ok'], handover: ['سلّم للكاسة', money3(e.amount), 'ok'], shift_start: ['بدا الوردية', 'fond ' + money3(e.amount), ''], shift_end: ['سكّر الوردية', e.amount != null ? money3(e.amount) : '', ''],
        pause_start: ['بدا بوز', e.text ? 'حتى ' + e.text : '', 'wa'], pause_queued: ['طلب بوز (في الدور)', '', 'wa'], pause_end: ['رجع من البوز', '', 'ok'],
        lock: [tb + ' تسكّرت', '', ''], unlock: [tb + ' تحلّت', '', ''], cancel_req: ['طلب إلغاء ' + tb, '؟', 'no'], cancel_ok: ['إلغاء ' + tb + ' تقبّل', '', '']
      };
      const m = M[e.kind] || [e.kind, '', ''];
      return { at, txt: e.staff || '—', x: '· ' + m[0], right: m[1], cls: m[2], det: [e.to && 'إلى ' + e.to, e.text && e.kind !== 'pause_start' ? e.text : '', hm(at)].filter(Boolean).join(' · '), act: go };
    }
    async function servers() {
      if (!sb()) { st.S.rows = []; st.S.cnt = '—'; return draw('S'); }
      const [f, l] = await Promise.all([sb().rpc('owner_sv_feed', { p_limit: 40 }), sb().rpc('owner_sv_live')]);
      st.S.rows = f.error ? [] : (f.data || []).map(svRow);
      const op = !l.error && l.data && l.data.open ? l.data.open : [];
      st.S.cnt = f.error ? '—' : op.length + ' شغّالين' + (op.filter(x => x.pause && x.pause.status === 'active').length ? ' · ' + op.filter(x => x.pause && x.pause.status === 'active').length + ' في بوز' : '');
      draw('S');
    }
    let busy = false;
    async function refresh() { if (busy) return; busy = true; try { tables(); await Promise.all([livraison().catch(() => {}), servers().catch(() => {}), pgLoad().catch(() => {})]); if (window.almasLvBadge) window.almasLvBadge(); } finally { busy = false; } }
    const nav0 = window.navigate; if (typeof nav0 === 'function') window.navigate = function (id) { const r = nav0.apply(this, arguments); if (id === 'start') { try { tables(); refresh(); } catch (_) {} } if (id === 'settings') { try { lvFill(); } catch (_) {} } return r; };
    ['T', 'L', 'S'].forEach(draw);
    $('tmL').querySelector('.tmh').style.cursor = 'pointer'; $('tmL').querySelector('.tmh').onclick = () => { st.L.open = !st.L.open; draw('L'); };
    const sset = $('settings');
    if (sset) { sset.insertAdjacentHTML('beforeend', '<div class="panel" id="lvP"><strong>🛵 الليفريزون</strong><div class="mini" style="margin:6px 0">حسابات الليفريورات (الإسم + الكود السرّي) باش يدخلو لتطبيقهم.</div><label class="switch"><input type="checkbox" id="lvAuto"> 🤖 التوزيع الآلي (أول ليفريور En ligne أقل شغلا)</label><label class="filelabel">مدة الرد على المهمة (ثواني، 15 إلى 300)</label><input id="lvTmo" class="field" type="number" inputmode="numeric" min="15" max="300"><button class="btn gold" id="lvMg" style="margin:0">🛵 الليفريورات (حسابات)</button><button class="btn light" id="lvLk" style="margin:8px 0 0">📋 انسخ رابط تطبيق الليفريور</button><button class="btn light" id="lvCf" style="margin:8px 0 0">📍 حدّد موقع المحل (من موقعي توّا)</button><div class="mini" id="lvCfS" style="margin-top:4px"></div></div>'); $('lvMg').onclick = lvManage; $('lvLk').onclick = async () => { let dir = 'livreur/'; try { const r = await fetch(dir + 'manifest.json', { cache: 'no-store' }); if (!r.ok) dir = 'Livreur/'; } catch (_) { dir = 'Livreur/'; } const u = new URL(dir, location.href).href; try { await navigator.clipboard.writeText(u); toast('📋 تنسخ: ' + u); } catch (_) { await dlg({ title: '🛵 رابط تطبيق الليفريور', msg: u, buttons: [{ t: 'باهي', v: null }] }); } }; }
    async function lvFill() {
      if (!sb()) return;
      try { const c = await rpc('owner_liv_config_get'); const a = $('lvAuto'), t = $('lvTmo'); if (a && a !== document.activeElement) a.checked = !!c.auto; if (t && t !== document.activeElement) t.value = c.timeout; } catch (_) {}
      try { const cf = await rpc('owner_liv_get_cafe'); const s = $('lvCfS'); if (s) s.textContent = cf && cf.lat ? '✅ موقع المحل محدّد (' + Number(cf.lat).toFixed(5) + ', ' + Number(cf.lng).toFixed(5) + ')' : '⚠️ موقع المحل ما تحدّدش: بيه الكوموند تولّي «في الطريق» وحدها كي يخرج الليفريور.'; } catch (_) {}
    }
    const lvSave = async () => { try { const r = await rpc('owner_liv_config_set', { p_auto: $('lvAuto').checked, p_timeout: Math.round(num($('lvTmo').value)) || 60 }); $('lvTmo').value = r.timeout; toast(r.auto ? '🤖 التوزيع الآلي شغّال' : '🤖 التوزيع الآلي مسكّر'); } catch (e) { toast('❌ ' + e.message); } };
    if ($('lvAuto')) { $('lvAuto').onchange = lvSave; $('lvTmo').onchange = lvSave; }
    $('lvCf').onclick = () => {
      if (!navigator.geolocation) { toast('التليفون ما يدعمش الموقع'); return; }
      toast('⏳ نقلّبو على موقعك… كون واقف في المحل');
      navigator.geolocation.getCurrentPosition(async p => {
        const ok = await dlg({ title: '📍 موقع المحل', msg: 'تحدّد موقعك الحالي (دقّة ~' + Math.round(p.coords.accuracy) + ' م) كموقع المحل.\nكي يخرج الليفريور من المحل بالكوموند، تولّي «في الطريق» وحدها.', buttons: [{ t: '✅ حدّدو', cls: 'gold', v: 'y' }, { t: 'إلغاء', v: null }] });
        if (!ok || ok.v !== 'y') return;
        try { await rpc('owner_liv_set_cafe', { p_lat: p.coords.latitude, p_lng: p.coords.longitude }); toast('✅ تحدّد موقع المحل'); lvFill(); } catch (e) { toast('❌ ' + e.message); }
      }, () => toast('ما نجمتش نجيب الموقع. فعّل الموقع للتطبيق.'), { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
    };
    setTimeout(lvFill, 3500);
    let rtT = null;
    setTimeout(() => { try { sb() && sb().channel('lv-deliveries').on('postgres_changes', { event: '*', schema: 'public', table: 'livreur_live' }, () => { if (pgOpen && pgTab === 'map') mapLoad(); }).on('postgres_changes', { event: '*', schema: 'public', table: 'deliveries' }, p => { clearTimeout(rtT); rtT = setTimeout(refresh, 700); const n = p.new || {}; if (n.confirm_status === 'confirmed' && window.almasAutoAccept) window.almasAutoAccept(); }).subscribe(); } catch (_) {} }, 3000);
    setTimeout(refresh, 1500);
    setInterval(() => { if (!document.hidden && startEl.classList.contains('active')) refresh(); }, 15000);
    window.almasTerminals = refresh;
  } catch (e) { console.error('tm', e); }
})();
