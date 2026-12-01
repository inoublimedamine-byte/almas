/* Almas — طرق الدفع (كاش / كارت / D17 / Flouci). يتحمّل بعد cloud.js و plan.js
   كل خلاص يتسجّل في الصندوق بالـmethod متاعو. الحساب والتقارير (index.html) تقرا method من db.cash.
   القديم بلا method يتحسب كاش. */
(function () {
  const METHODS = [['cash', '💵 كاش'], ['card', '💳 كارت'], ['d17', '📱 D17'], ['flouci', '📲 Flouci'], ['walleti', '👛 Walleti']];
  let pm = 'cash', multi = false, hint = null;   // hint = الطريقة اللي اختارها الحريف (cash / driver / d17 / flouci / walleti)
  const hintKey = h => h === 'driver' ? 'cash' : h;   // يخلّص للليفريور = كاش
  const HINT_LBL = { cash: '💵 كاش في الكاسة', driver: '🛵 يخلّص للليفريور (كاش)', d17: '📱 D17', flouci: '📲 Flouci', walleti: '👛 Walleti Ooredoo' };
  const prefOf = async id => { try { return window.almasPayPref ? await window.almasPayPref(id) : null; } catch (_) { return null; } };

  async function pick(amount) {
    const r = await dlg({
      title: '💳 كيفاش باش يخلّص؟',
      msg: (amount > 0 ? 'المبلغ ' + money(amount) : 'اختار طريقة الدفع') + (hint ? '\n💡 الحريف اختار: ' + (HINT_LBL[hint] || hint) : ''),
      buttons: METHODS.map((m, i) => ({ t: (hint && m[0] === hintKey(hint) ? '⭐ ' : '') + m[1], cls: (hint ? m[0] === hintKey(hint) : i === 0) ? 'gold' : 'light', v: m[0] })).concat([{ t: 'إلغاء', v: null }])
    });
    return r && r.v ? r.v : null;
  }

  // 1) نخزّنو الطريقة في حركة الصندوق
  const ri0 = recordIn;
  recordIn = function () {
    const n = db.cash.length, r = ri0.apply(this, arguments);
    for (let i = n; i < db.cash.length; i++) if (db.cash[i].type === 'in') db.cash[i].method = pm;
    if (!multi) pm = 'cash';
    return r;
  };

  // 2) كوموند جديدة / سكّر طاولة / خلاص جزء : نسقسيو بعد ما يكتب المبلغ
  const ap0 = askPayment;
  askPayment = async function () {
    pm = 'cash'; multi = false;
    const r = await ap0.apply(this, arguments);
    if (!r) return r;
    if (r.paid > 0) {
      const m = await pick(r.paid);
      if (!m) return null;
      pm = m;
    }
    return r;
  };

  // 2b) سكّر طاولة / خلاص جزء : نجيبو اختيار الحريف (إلا عمل) ونبرزوه في الاختيار
  const ct0 = closeTable;
  closeTable = async function (id) { hint = await prefOf(id); try { return await ct0.apply(this, arguments); } finally { hint = null; } };
  const pp0 = payPart;
  payPart = async function (id) { hint = await prefOf(id); try { return await pp0.apply(this, arguments); } finally { hint = null; } };

  // 3) تسجيل خلاص كوموند / خلاص كريدي
  const p0 = paid;
  paid = async function (id, amount) {
    const o = db.orders.find(x => x.id === id);
    if (!o || o.total - o.paid <= 0) return p0.apply(this, arguments);
    const m = await pick(amount === undefined ? 0 : o.total - o.paid);
    if (!m) return;
    pm = m; multi = true;
    try { return await p0.apply(this, arguments); } finally { pm = 'cash'; multi = false; }
  };
  const pc0 = payCredit;
  payCredit = async function () {
    const m = await pick(0);
    if (!m) return;
    pm = m; multi = true;
    try { return await pc0.apply(this, arguments); } finally { pm = 'cash'; multi = false; }
  };
})();
