/* Almas — 🆕 نظام التحديثات (Mises à jour). يتحمّل بعد plan.js
   ➜ باش تزيد تحديث جديد: زيد كتلة في أعلى قايمة UPDATES (id لازم يكون جديد وفريد، date بصيغة YYYY-MM-DD).
   ➜ نافذة تطلع مرة وحدة بالجديد برك (كل حساب/جهاز يتذكّر شنوة شاف). الإعدادات فيها بوتون يورّي الكل بالتاريخ. */
(function () {
  const UPDATES = [
    {
      id: '2026-12-01-friends', date: '2026-12-01', title: 'الأصحاب والهدايا بين الحرفاء',
      items: [
        { i: '🎁', t: 'في المنيو بطاقة الوفاء ولّات صغيرة: الحريف يضغط عليها باش تتحل.' },
        { i: '👥', t: 'كارطة فيها 6 بوتونات: أصحابي، لوّج وزيد صاحب، رسائل، اعزم صاحبك (من بطاقتو)، خلّص عليه (رصيد) واشريلو بطاقة.' },
        { i: '🏧', t: 'الهدية تتخلّص من رصيد الحريف، ولا في الكاسة: تلقاها في «طلبات شراء البطاقات» مكتوب عليها 🎁 هدية لـ فلان، تقبض الفلوس وتفعّلها.' }
      ]
    },
    {
      id: '2026-12-01-itemratings', date: '2026-12-01', title: 'نجوم على الأرتيكلات',
      items: [
        { i: '🎲', t: 'نافذة التقييم ما عادتش تطلع في كل كوموند: توّا تطلع لكوموند وحدة من كل 10 تقريبا.' },
        { i: '⭐', t: 'كي الحريف يقيّم، النجوم تتسجّل على كل أرتيكل في الكوموند، وتبان في المنيو بجنب الأرتيكل (مثلا ★ 4.5 (12)) للحرفاء الآخرين.' }
      ]
    },
    {
      id: '2026-12-01-ratings', date: '2026-12-01', title: 'تقييم الكوموند بالنجوم',
      items: [
        { i: '⭐', t: 'كي تتخدم الكوموند، الحريف يلقى في صفحة المتابعة بطاقة يقيّم بيها من 1 لـ5 نجوم ويزيد كلمة كان حب.' },
        { i: '🔔', t: 'كان التقييم 3 نجوم ولا أقل، يوصلك إشعار Telegram فيه الطاولة والتقييم والتعليق باش تعالجها في الحين.' },
        { i: '📋', t: 'في الإعدادات قسم «تقييمات الحرفاء»: تشوف التقييمات الضعيفة بالتفاصيل (الطاولة، الحريف، الأرتيكلات، التعليق) وتعلّم عليها «تعالجت».' }
      ]
    },
    {
      id: '2026-12-01-loginbtn', date: '2026-12-01', title: 'دخول الحريف + QR عام',
      items: [
        { i: '🔑', t: 'في المنيو، كي الحريف يخرج من كونتو ولا تتسكّر الجلسة، يطلعلو بوتون «عندي حساب — ادخل» بجنب «اعمل حساب».' },
        { i: '📱', t: 'QR عام جديد في صفحة QR الطاولات: أي حريف يمسحو يعمل كونط ويستعمل التطبيق، من غير طاولة.' },
        { i: '🛒', t: 'في المنيو: Livraison و«عديلي كوموند» توّا نفس القياس، وبجنبهم بوتون السلة (السلة العايمة باقية).' },
        { i: '🔎', t: 'كان الحريف يحل المنيو من غير QR، توّا يلقى بوتونات «ادخل» و«اعمل حساب» عوض صفحة فارغة.' }
      ]
    },
    {
      id: '2026-12-01-giftbtn', date: '2026-12-01', title: 'بوتون الهدايا',
      items: [
        { i: '🎁', t: 'في المنيو بوتون عايم بجنب السلة: الحريف يشوف الهدايا وقداش من نقطة يلزمها، ورابط الدعوة والبارتاج.' },
        { i: '➕', t: 'في «الهدايا بالنقاط»: «أرتيكل هدية» تختار الأرتيكل وتكتب النقاط برك.' }
      ]
    },
    {
      id: '2026-12-01-points', date: '2026-12-01', title: 'دعوة الأصحاب والنقاط',
      items: [
        { i: '🤝', t: 'الحريف يعزم صحابو برابط وكود، وكي الصاحب الجديد يخلّص أول كوموند، يربح نقاط.' },
        { i: '🎁', t: 'يبدّل النقاط وحدو من المنيو ببطاقة (قهاوي، كريب… ولا أرتيكل) ولا برصيد يشري بيه.' },
        { i: '⚙️', t: 'في الإعدادات «دعوة الأصحاب والنقاط»: تحدّد النقاط، أقل مبلغ، رسالة الدعوة والهدايا، وتشوف نقاط الحرفاء. البرنامج مسكّر حتى تحلّو.' }
      ]
    },
    {
      id: '2026-12-01-packsmanage', date: '2026-12-01', title: 'بطاقات الحرفاء: صلوحية وتحكّم',
      items: [
        { i: '⏳', t: 'تاريخ صلوحية للبطاقات: تحدّد المدة بالأيام في كل عرض، وكي تبيع مباشرة تنجم تختار التاريخ.' },
        { i: '🗂️', t: '«بطاقات الحرفاء» (في الإعدادات وفي فيش الحريف): شوف البطاقات، بدّل العدد الباقي ولا التاريخ، ولا نحّيها.' },
        { i: '☕', t: 'الحريف ينجم يستعمل أكثر من وحدة في نفس الكوموند (مثلا 5 قهاوي). قبل ما يبعث نسألوه: قداش من البطاقة، ولا كاش.' }
      ]
    },
    {
      id: '2026-11-30-coffeepacks', date: '2026-11-30', title: 'بطاقات القهاوي',
      items: [
        { i: '🎟️', t: 'بطاقات مسبقة الدفع: الحريف يشري بطاقة (5 ولا 10 ولا 20 وحدة) بسعر أقل، وفي كل كوموند يختار يستعمل وحدة منها.' },
        { i: '🥞', t: 'البطاقة تنجم تكون لأي أرتيكل، ولا لـ catégorie كاملة (كريب، بيتزا…)، ولا لأرتيكل واحد. تحدّدها في الإعدادات.' },
        { i: '🔔', t: 'كي حريف يطلب بطاقة، يجيك إشعار (Push وTelegram)، وكان التطبيق محلول يرنّ الجرس.' },
        { i: '⚙️', t: 'في الإعدادات «بطاقات القهاوي والأرتيكلات»: العروض والأسعار، طلبات الشراء، وتنجم تبيع مباشرة من فيش الحريف.' },
        { i: '🏧', t: 'فلوس البطاقة تتسجّل في الصندوق بالطريقة اللي تختارها (كاش، كارت، D17، Flouci).' }
      ]
    },
    {
      id: '2026-11-30-popupfix', date: '2026-11-30', title: 'إصلاح نافذة التحديثات',
      items: [
        { i: '🔧', t: 'النافذة توّا تطلع وحدها كي تحل الكاسة، حتى كان فما نافذة أخرى مفتوحة (كيما تذكير النسخة الاحتياطية)، تستنّى وتطلع بعدها.' }
      ]
    },
    {
      id: '2026-11-30-paymethods', date: '2026-11-30', title: 'طرق الدفع',
      items: [
        { i: '💳', t: 'كي تخلّص أي كوموند، الكاسة تسألك: كاش، كارت، D17 ولا Flouci.' },
        { i: '🏧', t: 'في صفحة الصندوق تشوف قداش قبضت بكل طريقة، وقداه في البنك / المحفظة.' },
        { i: '💵', t: '«المفروض في الكاسة» توّا يحسب الكاش برك، باش يطابق الفلوس الي في الدرج.' },
        { i: '🧾', t: 'تذكرة إغلاق النهار فيها التوزيع بالطرق. الحركات القديمة تتحسب كاش.' }
      ]
    },
    {
      id: '2026-11-30-updates', date: '2026-11-30', title: 'نظام التحديثات',
      items: [
        { i: '🆕', t: 'كل ما نزيدو حاجة جديدة في الكاسة، تطلعلك نافذة مرة وحدة تقولك شنوة تبدّل.' },
        { i: '⚙️', t: 'في الإعدادات تلقى بوتون «شنوة الجديد»: يورّيك التحديثات القديمة، كل وحدة بتاريخها.' }
      ]
    }
  ];

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sk = () => 'almas_upd_seen_' + (typeof key === 'string' ? key : 'x');
  const seen = () => { try { return JSON.parse(localStorage.getItem(sk()) || '[]'); } catch (_) { return []; } };
  const mark = ids => { try { localStorage.setItem(sk(), JSON.stringify(Array.from(new Set(seen().concat(ids))))); } catch (_) {} };
  const fmt = d => String(d).split('-').reverse().join('/');
  const unseen = () => { const s = seen(); return UPDATES.filter(u => s.indexOf(u.id) < 0); };
  const latest = () => UPDATES.slice().sort((a, b) => b.date.localeCompare(a.date))[0];

  const block = (u, isNew) =>
    '<div style="background:#fff;border-radius:14px;padding:12px;margin:10px 0;text-align:right">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px">' +
    '<strong>' + esc(u.title) + (isNew ? ' <span style="background:#c9962f;color:#fff;border-radius:8px;padding:1px 7px;font-size:11px">جديد</span>' : '') + '</strong>' +
    '<small style="opacity:.7">📅 ' + esc(fmt(u.date)) + '</small></div>' +
    u.items.map(x => '<div style="display:flex;gap:8px;padding:5px 0;line-height:1.5"><span>' + esc(x.i || '•') + '</span><span>' + esc(x.t) + '</span></div>').join('') +
    '</div>';

  let busy = false;
  async function show(list, title, newIds) {
    busy = true;
    const sorted = list.slice().sort((a, b) => b.date.localeCompare(a.date));
    await dlg({
      title,
      html: '<div style="max-height:55vh;overflow:auto">' + sorted.map(u => block(u, newIds && newIds.indexOf(u.id) >= 0)).join('') + '</div>',
      buttons: [{ t: 'تمام 👍', cls: 'gold', v: 'ok' }]
    });
    mark(UPDATES.map(u => u.id));
    busy = false;
    badge();
  }

  function auto() {
    if (busy || document.querySelector('.mwrap')) return;   // نافذة أخرى مفتوحة : نعاودو بعد
    const n = unseen();
    if (!n.length) return;
    show(n, '🆕 تحديث جديد', n.map(u => u.id));
  }
  function history() { show(UPDATES, '🆕 شنوة الجديد', unseen().map(u => u.id)); }

  function badge() {
    const b = $('updBtnInfo'); if (!b) return;
    const l = latest(), n = unseen().length;
    b.textContent = 'آخر تحديث: ' + (l ? fmt(l.date) : '—') + (n ? ' • ' + n + ' جديد' : '');
  }
  function ui() {
    const st = $('settings'); if (!st || $('updPanel')) return;
    st.insertAdjacentHTML('beforeend',
      '<div class="panel" id="updPanel"><strong>التحديثات</strong><div class="mini" id="updBtnInfo" style="margin:6px 0"></div>' +
      '<button class="btn light" id="updBtn">🆕 شنوة الجديد</button></div>');
    $('updBtn').onclick = history; badge();
  }

  // autoLogin() يخدم قبل ما updates.js يتحمّل، يعني ما نجموش نعتمدو على startSession.
  // نراقبو كل ثانية : كان الكاسة محلولة وفما تحديث ما شفتوش وما فماش نافذة أخرى مفتوحة → نعرضوه.
  function tick() {
    try {
      if (document.body.classList.contains('app-hidden') || typeof key !== 'string' || key === '__none') return;
      ui(); badge(); auto();
    } catch (_) {}
  }
  ui(); setInterval(tick, 1000); tick();
  window.almasUpdates = { show: history, list: UPDATES };
})();
