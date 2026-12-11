/* Almas — 🎡 عجلة الحظ (واجهة الحريف) — الحظ يتحدّد في السيرفر (customer_wheel_spin) ; هنا العرض كان.
   AlmasWheel.open({rpc, token, lang, logo, onClose})   → الحريف
   AlmasWheel.preview({cfg, lang, logo})                 → معاينة للأدمين (محلّية، ما تسجّل شيء) */
(function () {
  'use strict';
  if (window.AlmasWheel) return;
  const DUR = 5000, NS = [16, 8, 8];
  const RL = [[1, 1, 1], [.75, 1, 1], [.6, .8, 1]], HR = [.26, .2, .17], SC = [1, .75, .8], AY = [.0842, .0473, .0473], HOLE = [0, 348, 371];
  const RAR = {
    none: {ar: 'لاشيء', fr: 'Rien', c: '#8b95b5'}, common: {ar: 'عادية', fr: 'Commune', c: '#e6c06a'},
    important: {ar: 'مهمة', fr: 'Importante', c: '#5b8cff'}, legendary: {ar: 'أسطورية', fr: 'Légendaire', c: '#ff7a1c'}
  };
  const TX = {
    ar: {title: 'عجلة الحظ', close: 'سكّر', ok: 'باهي', next: 'كمل', mine: '🎁 مكافآتي', list: '📋', done: 'دوّرتها اليوم. رجّع غدوة 🌙',
      win: 'مبروك! ربحت ', lose: 'يا خسارة', loseMsg: 'ما كانش الحظ اليوم. عاود غدوة!', loseMsg2: 'ما كانش الحظ هالمرة.', more: '🎡 خرجتلك عجلة إضافية حواليها!',
      voucher: 'وري الهدية للكاشير قبل ', points: 'تزادو في نقاطك.', balance: 'تزاد في رصيدك.', none: 'ما ربحت حتى حاجة بعد. دوّر العجلة وجرّب حظك!',
      prizes: '📋 الجوائز', wheel: 'العجلة ', err: 'ما تمّتش العملية. عاود جرّب', session: 'سجّل دخولك باش تلعب', off: 'العجلة مسكّرة توّا',
      preview: 'معاينة — ما يتسجّل شيء', st: {new: 'جاهزة للاستعمال', used: 'مستعملة', expired: 'منتهية', auto: 'تمّت', preview: 'معاينة'}, until: 'قبل ', push: '🎁 هدية جديدة من ألماس', loading: '…'},
    fr: {title: 'Roue de la chance', close: 'Fermer', ok: 'OK', next: 'Continuer', mine: '🎁 Mes cadeaux', list: '📋', done: 'Déjà jouée aujourd’hui. Revenez demain 🌙',
      win: 'Bravo ! Vous gagnez ', lose: 'Dommage', loseMsg: 'Pas de chance aujourd’hui. Revenez demain !', loseMsg2: 'Pas de chance cette fois.', more: '🎡 Une roue bonus apparaît autour !',
      voucher: 'Montrez ce cadeau au caissier avant le ', points: 'Ajoutés à vos points.', balance: 'Ajouté à votre solde.', none: 'Aucun cadeau pour l’instant. Tentez votre chance !',
      prizes: '📋 Les cadeaux', wheel: 'Roue ', err: 'Échec, réessayez', session: 'Connectez-vous pour jouer', off: 'La roue est fermée pour le moment',
      preview: 'Aperçu — rien n’est enregistré', st: {new: 'À utiliser', used: 'Utilisé', expired: 'Expiré', auto: 'Ajouté', preview: 'Aperçu'}, until: 'avant le ', push: '🎁 Nouveau cadeau Almas', loading: '…'}
  };
  const mod = x => ((x % 360) + 360) % 360;

  const CSS = `
#wlRoot{--navy:#0a1a44;--navy2:#13307a;--gold:#e8b94a;--gold2:#fff0b0;--gold3:#a9741a;--ink:#fff3d0;position:fixed;inset:0;z-index:100001;color:var(--ink);font-family:"Cairo","Segoe UI",Tahoma,sans-serif;text-align:center;direction:rtl;overflow:hidden;
background:radial-gradient(circle at 20% 15%,#ffffff18 0 1.5px,transparent 2px) 0 0/90px 90px,radial-gradient(circle at 70% 60%,#e8b94a22 0 1.5px,transparent 2px) 0 0/130px 130px,radial-gradient(120% 70% at 50% 0%,#1f44a0 0%,#0a1a44 58%,#040b20 100%)}
#wlRoot{animation:wlin .35s ease-out}@keyframes wlin{from{opacity:0;transform:scale(.96)}to{opacity:1;transform:none}}
#wlRoot *{box-sizing:border-box}
#wlRoot button{font:inherit;color:inherit}
#wlRoot .wl-main{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:calc(8px + env(safe-area-inset-top,0px)) 10px calc(8px + env(safe-area-inset-bottom,0px))}
#wlRoot .wl-head{display:flex;align-items:center;gap:10px}
#wlRoot .wl-head img{width:54px;height:54px;border-radius:50%;filter:drop-shadow(0 3px 8px #000a)}
#wlRoot h1{margin:0;font-size:28px;font-weight:800;line-height:1.3;background:linear-gradient(180deg,#fff0b0,#e8b94a 55%,#a9741a);-webkit-background-clip:text;background-clip:text;color:transparent}
#wlRoot .wl-x{position:absolute;top:calc(10px + env(safe-area-inset-top,0px));inset-inline-start:12px;width:42px;height:42px;border-radius:50%;border:1px solid #e8b94a99;background:#ffffff14;font-size:20px;cursor:pointer;display:grid;place-items:center}
#wlRoot .wl-badge{position:absolute;top:calc(14px + env(safe-area-inset-top,0px));inset-inline-end:12px;background:#7a1f1f;border:2px solid var(--gold);border-radius:20px;padding:3px 12px;font-size:12px}
#wlRoot .wl-stage{--s:min(calc(100vw - 20px),calc(100dvh - 205px),520px);--hr:.26;--ay:.0842;position:relative;width:var(--s);height:var(--s);margin:calc(var(--s)*.11) auto 6px;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab}
#wlRoot .wl-wh{--w:1;position:absolute;top:50%;left:50%;width:calc(var(--s)*var(--w));aspect-ratio:1;transform:translate(-50%,-50%);transition:width .95s cubic-bezier(.3,1.1,.3,1),transform .95s cubic-bezier(.2,1.15,.3,1),opacity .5s,filter .6s}
#wlRoot .wl-wh.pre{opacity:0;transform:translate(-50%,-50%) scale(var(--sc,.5));pointer-events:none}
#wlRoot .wl-wh.ring{filter:drop-shadow(0 0 12px #000c)}
#wlRoot .wl-wh.idle{filter:brightness(.72) saturate(.9)}
#wlRoot .wl-wh.ring.idle{filter:drop-shadow(0 0 12px #000c) brightness(.72) saturate(.9)}
#wlRoot .wl-wh:nth-child(1){z-index:1}#wlRoot .wl-wh:nth-child(2){z-index:2}#wlRoot .wl-wh:nth-child(3){z-index:3}
#wlRoot .wl-rim{position:absolute;inset:0;border-radius:50%;background:conic-gradient(#a9741a,#fff0b0,#e8b94a,#a9741a,#fff0b0,#e8b94a,#a9741a);box-shadow:0 10px 30px #000c,0 0 28px #e8b94a55}
#wlRoot .wl-wh.ring .wl-rim{-webkit-mask:radial-gradient(closest-side,transparent 96%,#000 97%);mask:radial-gradient(closest-side,transparent 96%,#000 97%)}
#wlRoot .wl-face{position:absolute;inset:6%;border-radius:50%;overflow:hidden;background:var(--navy);box-shadow:inset 0 0 0 3px #a9741a,inset 0 0 18px #000}
#wlRoot .wl-wh.ring .wl-face{inset:3%;background:none;box-shadow:none}
#wlRoot .wl-face canvas{width:100%;height:100%;display:block;will-change:transform}
#wlRoot .wl-bulb{position:absolute;width:2.8%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#fff0b0 45%,#e8b94a);box-shadow:0 0 8px 2px #ffe08a;transform:translate(-50%,-50%);animation:wlblink 1.3s infinite;pointer-events:none}
#wlRoot .wl-bulb:nth-child(even){animation-delay:.65s}
@keyframes wlblink{50%{opacity:.35;box-shadow:0 0 2px #ffe08a}}
#wlRoot .wl-hub{position:absolute;left:50%;top:50%;width:calc(var(--s)*var(--hr));aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;padding:0;background:var(--navy);border:3px solid var(--gold);box-shadow:0 0 0 2px #a9741a,0 6px 16px #000c;overflow:hidden;z-index:5;cursor:pointer;transition:width .95s cubic-bezier(.3,1.1,.3,1)}
#wlRoot .wl-hub img{width:100%;height:100%;display:block;pointer-events:none}
#wlRoot .wl-hub.ready{animation:wlpulse 1.8s infinite}
@keyframes wlpulse{0%,100%{box-shadow:0 0 0 2px #a9741a,0 0 0 0 #ffe08acc,0 6px 16px #000c}50%{box-shadow:0 0 0 2px #a9741a,0 0 0 12px #ffe08a00,0 6px 16px #000c}}
#wlRoot .wl-hub .wl-lock{position:absolute;inset:0;display:none;place-items:center;background:#040b20cc;font-size:24px}
#wlRoot .wl-hub.off .wl-lock{display:grid}
#wlRoot .wl-pin{position:absolute;z-index:6;left:50%;width:calc(var(--s)*.105);margin-left:calc(var(--s)*-.0525);aspect-ratio:2/3;top:calc(var(--s)*(var(--ay) - .155));transform-origin:50% 33%;pointer-events:none;filter:drop-shadow(0 4px 5px #000b);transition:top .95s cubic-bezier(.3,1.1,.3,1)}
#wlRoot .wl-pin svg{width:100%;height:100%;display:block;overflow:visible}
#wlRoot .wl-note{min-height:22px;color:#fff0b0;font-size:14px}
#wlRoot .wl-bar{display:flex;gap:8px;justify-content:center;margin-top:4px}
#wlRoot .wl-gh{border:1px solid #e8b94a99;background:#ffffff14;border-radius:24px;min-height:42px;padding:0 16px;font-size:14px;font-weight:600;cursor:pointer}
#wlRoot .wl-gh b{display:inline-block;min-width:22px;padding:0 6px;margin-inline-start:6px;border-radius:12px;background:#e8b94a;color:#0a1a44}
#wlRoot button:focus-visible{outline:3px solid #fff;outline-offset:2px}
#wlRoot .wl-ov{position:absolute;inset:0;background:#030a1ccc;display:none;align-items:center;justify-content:center;padding:20px;z-index:10}
#wlRoot .wl-ov.on{display:flex}
#wlRoot .wl-box{--rc:#e8b94a;width:100%;max-width:340px;border:3px solid var(--rc);border-radius:24px;padding:18px;background:linear-gradient(180deg,#13307a,#0a1a44);box-shadow:0 0 40px color-mix(in srgb,var(--rc) 60%,transparent);animation:wlpop .35s ease-out}
#wlRoot .wl-box.leg{animation:wlpop .35s ease-out,wlglow 1.4s infinite alternate}
@keyframes wlglow{to{box-shadow:0 0 70px var(--rc)}}
@keyframes wlpop{from{transform:scale(.8);opacity:0}to{transform:none;opacity:1}}
#wlRoot .wl-box img{width:64px;height:64px;border-radius:50%}
#wlRoot .wl-big{font-size:52px;line-height:1.2}
#wlRoot .wl-box h3{margin:4px 0;font-size:23px;color:var(--rc)}
#wlRoot .wl-chip{display:inline-block;padding:2px 12px;border-radius:14px;font-size:13px;font-weight:800;color:#0a1a44;background:var(--rc)}
#wlRoot .wl-box p{margin:8px 0 14px;line-height:1.8;white-space:pre-line}
#wlRoot .wl-btn{width:100%;min-height:48px;border:0;border-radius:30px;font-weight:800;font-size:17px;color:#0a1a44;cursor:pointer;background:linear-gradient(180deg,#fff0b0,#e8b94a 55%,#a9741a)}
#wlRoot .wl-rw{max-height:58vh;overflow:auto;text-align:start;margin:10px 0 14px}
#wlRoot .wl-rw div{display:flex;align-items:center;gap:10px;background:#ffffff12;border:1px solid #e8b94a55;border-radius:12px;padding:8px 10px;margin-bottom:6px;font-size:14px}
#wlRoot .wl-rw .wl-ic{font-size:26px}#wlRoot .wl-rw small{display:block;color:#c9d3f5;font-size:12px}
#wlRoot .wl-rw .wl-chip{margin-inline-start:auto;font-size:12px;flex:none}
#wlRoot .wl-rw .wl-h{font-weight:800;color:#e8b94a;background:none;border:0;padding:4px 2px}
#wlRoot .wl-push{position:absolute;top:calc(10px + env(safe-area-inset-top,0px));left:50%;width:min(94vw,420px);transform:translate(-50%,-170%);transition:transform .45s ease;z-index:30;display:flex;gap:10px;align-items:center;text-align:start;background:#f6e3adf5;color:#0a1a44;border-radius:18px;padding:10px 12px;box-shadow:0 10px 30px #000a;border:2px solid #e8b94a}
#wlRoot .wl-push.on{transform:translate(-50%,0)}
#wlRoot .wl-push img{width:46px;height:46px;border-radius:12px;flex:none}
#wlRoot .wl-push b{display:block;font-size:15px}#wlRoot .wl-push span{font-size:13px;line-height:1.5}
@media (prefers-reduced-motion:reduce){#wlRoot .wl-bulb,#wlRoot .wl-hub.ready{animation:none}#wlRoot .wl-box{animation:none}#wlRoot .wl-push{transition:none}}`;

  const MINI_CSS = `
.wl-mini{position:relative;display:flex;align-items:center;gap:12px;width:100%;margin-top:8px;padding:10px 12px;border:2px solid #e8b94a;border-radius:16px;background:radial-gradient(120% 140% at 0% 0%,#1f44a0,#0a1a44 70%);color:#fff3d0;font:inherit;text-align:start;cursor:pointer;box-shadow:0 4px 14px #0a1a4455;overflow:hidden;-webkit-tap-highlight-color:transparent}
.wl-mini:active{transform:scale(.985)}
.wl-mini .wl-w{position:relative;width:64px;height:64px;flex:none;margin-top:4px}
.wl-mini .wl-d{position:absolute;inset:0;border-radius:50%;border:3px solid #e8b94a;box-shadow:0 0 0 2px #a9741a,0 3px 10px #000a;animation:wlmspin 14s linear infinite}
.wl-mini .wl-p{position:absolute;top:-6px;left:50%;margin-left:-6px;width:0;height:0;border-inline:6px solid transparent;border-top:12px solid #e8b94a;z-index:3;filter:drop-shadow(0 1px 1px #0009)}
.wl-mini .wl-l{position:absolute;left:50%;top:50%;width:38%;aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;border:2px solid #e8b94a;overflow:hidden;background:#0a1a44;z-index:2}
.wl-mini .wl-l img{width:100%;height:100%;display:block}
.wl-mini .wl-t{flex:1;min-width:0}
.wl-mini .wl-t b{display:block;font-size:17px;font-weight:800;line-height:1.3;color:#fff0b0}
.wl-mini .wl-t small{display:block;font-size:12.5px;opacity:.88;margin-top:2px}
.wl-mini .wl-nw{position:absolute;top:8px;inset-inline-end:10px;background:#c0392b;color:#fff;border-radius:10px;padding:1px 9px;font-size:11px;font-weight:800;animation:wlmpulse 1.6s infinite}
.wl-mini .wl-go{font-size:22px;color:#e8b94a;flex:none}
.wl-mini.off .wl-d{animation:none;filter:grayscale(.55) brightness(.8)}
@keyframes wlmspin{to{transform:rotate(360deg)}}
@keyframes wlmpulse{50%{transform:scale(1.12)}}
@media (prefers-reduced-motion:reduce){.wl-mini .wl-d,.wl-mini .wl-nw{animation:none}}`;
  const MINI_TX = {ar: {t: 'عجلة الحظ', go: 'دوّر وربح هدية اليوم 🎁', off: 'دوّرتها اليوم · رجّع غدوة 🌙', nw: 'جديد'}, fr: {t: 'Roue de la chance', go: 'Tentez de gagner un cadeau 🎁', off: 'Déjà jouée · revenez demain 🌙', nw: 'Nouveau'}};
  // عجلة صغيرة تتحط في بطاقة الوفاء ; الضغط عليها (data-wheel) يحلّ صفحة العجلة
  function mini(o) {
    if (!document.getElementById('wlMiniCss')) { const s = document.createElement('style'); s.id = 'wlMiniCss'; s.textContent = MINI_CSS; document.head.appendChild(s); }
    const L = o && o.lang === 'fr' ? 'fr' : 'ar', X = MINI_TX[L], can = !!(o && o.can), logo = (o && o.logo) || './icon-192.png';
    const pal = ['#fff3cc', '#14308f', '#fff3cc', '#5b8cff', '#fff3cc', '#14308f', '#ff8a1c', '#14308f', '#fff3cc', '#5b8cff', '#fff3cc', '#14308f', '#fff3cc', '#5b8cff', '#ff8a1c', '#14308f'];
    const g = pal.map((c, k) => c + ' ' + (k * 22.5) + 'deg ' + ((k + 1) * 22.5) + 'deg').join(',');
    return '<button type="button" class="wl-mini' + (can ? '' : ' off') + '" data-wheel aria-label="' + X.t + '">' +
      '<span class="wl-w"><span class="wl-p"></span><span class="wl-d" style="background:conic-gradient(' + g + ')"></span><span class="wl-l"><img alt="" src="' + logo + '"></span></span>' +
      '<span class="wl-t"><b>' + X.t + '</b><small>' + (can ? X.go : X.off) + '</small></span>' + (can ? '<span class="wl-nw">' + X.nw + '</span>' : '') + '<span class="wl-go" aria-hidden="true">' + (L === 'ar' ? '‹' : '›') + '</span></button>';
  }

  function injectCss() {
    if (document.getElementById('wlCss')) return;
    const s = document.createElement('style'); s.id = 'wlCss'; s.textContent = CSS; document.head.appendChild(s);
    if (!document.getElementById('wlFont')) { const l = document.createElement('link'); l.id = 'wlFont'; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Cairo:wght@600;800&display=swap'; document.head.appendChild(l); }
  }

  const PIN = '<svg viewBox="0 0 60 90" aria-hidden="true"><defs><linearGradient id="wlga" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b0"/><stop offset=".5" stop-color="#e8b94a"/><stop offset="1" stop-color="#8a5a10"/></linearGradient><radialGradient id="wlgj" cx=".35" cy=".3"><stop offset="0" stop-color="#a9c0ff"/><stop offset="1" stop-color="#10286e"/></radialGradient></defs><path d="M30 89C30 89 5 54 5 30A25 25 0 0 1 55 30C55 54 30 89 30 89Z" fill="url(#wlga)" stroke="#5b3a08" stroke-width="2"/><path d="M30 80C30 80 13 53 13 31A17 17 0 0 1 47 31C47 53 30 80 30 80Z" fill="none" stroke="#fff6c8" stroke-opacity=".65" stroke-width="1.5"/><circle cx="30" cy="30" r="12" fill="url(#wlgj)" stroke="#fff0b0" stroke-width="2.5"/><circle cx="26" cy="26" r="3.2" fill="#fff" fill-opacity=".85"/></svg>';

  function open(o) {
    if (document.getElementById('wlRoot')) return;
    injectCss();
    const L = o.lang === 'fr' ? 'fr' : 'ar', T = TX[L], preview = !!o.preview, logo = o.logo || './icon-192.png';
    const root = document.createElement('div'); root.id = 'wlRoot'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', T.title);
    if (L === 'fr') root.style.direction = 'ltr';
    root.innerHTML = '<div class="wl-main"><div class="wl-head"><img alt="Almas" src="' + logo + '"><h1></h1></div>' +
      '<div class="wl-stage" id="wlStage"><button type="button" class="wl-hub" id="wlHub"><img alt="" src="' + logo + '"><span class="wl-lock">🔒</span></button><div class="wl-pin" id="wlPin">' + PIN + '</div></div>' +
      '<div class="wl-note" id="wlNote"></div><div class="wl-bar"><button type="button" class="wl-gh" id="wlRw"></button><button type="button" class="wl-gh" id="wlPz" aria-label="' + T.prizes + '">📋</button><button type="button" class="wl-gh" id="wlMu">🔊</button></div></div>' +
      '<button type="button" class="wl-x" id="wlX" aria-label="' + T.close + '">✕</button>' + (preview ? '<div class="wl-badge"></div>' : '') +
      '<div class="wl-push" id="wlPush" role="status"><img alt="" src="' + logo + '"><div><b></b><span></span></div></div>' +
      '<div class="wl-ov" id="wlOv"><div class="wl-box" id="wlBox"><img alt="" src="' + logo + '"><div class="wl-big" id="wlPi"></div><h3 id="wlPt"></h3><span class="wl-chip" id="wlPr"></span><p id="wlPm"></p><button type="button" class="wl-btn" id="wlOk"></button></div></div>' +
      '<div class="wl-ov" id="wlLs"><div class="wl-box"><h3 id="wlLt"></h3><div class="wl-rw" id="wlLl"></div><button type="button" class="wl-btn" id="wlLc"></button></div></div>';
    document.body.appendChild(root);
    const prevOverflow = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    const $ = id => root.querySelector('#' + id);
    root.querySelector('h1').textContent = T.title; $('wlRw').innerHTML = T.mine + '<b id="wlCnt">0</b>'; $('wlOk').textContent = T.ok; $('wlLc').textContent = T.close;
    if (preview) root.querySelector('.wl-badge').textContent = T.preview;
    const stage = $('wlStage'), hub = $('wlHub'), pin = $('wlPin');

    // ---- صوت ----
    let AC = null, muted = false; try { muted = localStorage.getItem('almas_wheel_mute') === '1'; } catch (_) {}
    $('wlMu').textContent = muted ? '🔇' : '🔊';
    const ac = () => { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (_) {} return AC; };
    function tone(f0, f1, d, v, type, delay) {
      const a = ac(); if (!a || muted) return; const t = a.currentTime + (delay || 0), os = a.createOscillator(), g = a.createGain();
      os.type = type || 'triangle'; os.frequency.setValueAtTime(f0, t); os.frequency.exponentialRampToValueAtTime(f1, t + d);
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); os.connect(g); g.connect(a.destination); os.start(t); os.stop(t + d + .03);
    }
    const sndTick = () => tone(1900, 750, .05, .28, 'triangle');
    const sndWin = r => ({common: [523, 659, 784], important: [523, 659, 784, 1047], legendary: [523, 659, 784, 1047, 1319, 1568, 2093]}[r] || [523, 659]).forEach((f, k) => tone(f, f * 1.01, .4, .22, 'sine', k * (r === 'legendary' ? .1 : .13)));
    const sndLose = () => tone(320, 140, .5, .2, 'sine'), sndNext = () => { tone(300, 1300, .6, .18, 'triangle'); tone(600, 2000, .6, .12, 'sine', .1); };
    $('wlMu').onclick = () => { muted = !muted; $('wlMu').textContent = muted ? '🔇' : '🔊'; try { localStorage.setItem('almas_wheel_mute', muted ? '1' : '0'); } catch (_) {} };

    // ---- الحالة ----
    let S = null;          // {wheels:[{prizes}], level (1..3|null), reached, rewards}
    let cur = 0, shown = 0, spinning = false, busyAnim = false, pendingNext = null, alive = true, fresh = true;
    const W = [];
    const canSpin = () => alive && S && S.level != null;
    const pcfg = () => (o.preview && o.preview.wheels) || null;

    function mk(i) {
      const el = document.createElement('div'); el.className = 'wl-wh' + (i > 0 ? ' pre ring' : ''); el.style.setProperty('--w', RL[0][i]); el.style.setProperty('--sc', SC[i]);
      el.innerHTML = '<div class="wl-rim"></div><div class="wl-face"><canvas width="900" height="900"></canvas></div>';
      if (i === 0) for (let k = 0; k < 24; k++) { const a = k / 24 * 2 * Math.PI, b = document.createElement('i'); b.className = 'wl-bulb'; b.style.left = (50 + 47.2 * Math.sin(a)) + '%'; b.style.top = (50 - 47.2 * Math.cos(a)) + '%'; el.appendChild(b); }
      stage.insertBefore(el, hub);
      W[i] = {el, cv: el.querySelector('canvas'), rot: 0, pegN: null, n: NS[i], seg: 360 / NS[i]};
    }
    [0, 1, 2].forEach(mk);

    function draw(i) {
      const w = W[i], x = w.cv.getContext('2d'), R = 450, n = w.n, seg = w.seg, hole = HOLE[i], prizes = S.wheels[i].prizes;
      x.setTransform(1, 0, 0, 1, R, R); x.clearRect(-R, -R, 2 * R, 2 * R);
      prizes.forEach((p, k) => {
        const mid = (k * seg - 90) * Math.PI / 180, h = seg * Math.PI / 360, a0 = mid - h, a1 = mid + h, r = p.r;
        const g = x.createRadialGradient(0, 0, hole || R * .15, 0, 0, R); let tc;
        if (r === 'none') { g.addColorStop(0, '#46527a'); g.addColorStop(1, '#1c2543'); tc = '#c3cbe6'; }
        else if (r === 'important') { g.addColorStop(0, '#5b8cff'); g.addColorStop(1, '#14308f'); tc = '#fff'; }
        else if (r === 'legendary') { g.addColorStop(0, '#ffc247'); g.addColorStop(.6, '#ff6a1c'); g.addColorStop(1, '#a6101f'); tc = '#fff'; }
        else { g.addColorStop(0, '#fff3cc'); g.addColorStop(1, '#e6c06a'); tc = '#0a1a44'; }
        x.beginPath(); if (hole) { x.arc(0, 0, R, a0, a1); x.arc(0, 0, hole, a1, a0, true); } else { x.moveTo(0, 0); x.arc(0, 0, R, a0, a1); }
        x.closePath(); x.fillStyle = g; x.fill();
        x.strokeStyle = r === 'legendary' ? '#fff0b0' : '#c9922e'; x.lineWidth = r === 'legendary' ? 6 : 4; x.stroke();
        x.save(); x.rotate(mid); const flip = Math.cos(mid) < -0.01; if (flip) x.rotate(Math.PI); const s = flip ? -1 : 1;
        x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillStyle = tc;
        if (i === 0) {
          let fs = 30; const maxW = R * .36, edge = R - 58; x.font = '800 ' + fs + 'px Cairo,Segoe UI,Tahoma,sans-serif';
          while (x.measureText(p.t).width > maxW && fs > 14) { fs -= 2; x.font = '800 ' + fs + 'px Cairo,Segoe UI,Tahoma,sans-serif'; }
          x.textAlign = flip ? 'left' : 'right'; x.fillText(p.t, s * edge, 0);
          x.textAlign = 'center'; x.font = '36px sans-serif'; x.fillText(p.i, s * R * .42, 0);
        } else { x.font = (i === 1 ? 64 : 52) + 'px sans-serif'; x.fillText(p.i, s * (hole + R - 26) / 2, 0); }
        x.restore();
      });
      if (hole) { x.beginPath(); x.arc(0, 0, hole, 0, 7); x.strokeStyle = '#c9922e'; x.lineWidth = 6; x.stroke(); }
      const pr = [14, 11, 9][i], po = i ? 15 : 25;
      for (let k = 0; k < n; k += (n === 16 ? 2 : 1)) {
        const a = ((k + .5) * seg - 90) * Math.PI / 180, px = Math.cos(a) * (R - po), py = Math.sin(a) * (R - po);
        const g = x.createRadialGradient(px - 3, py - 3, 2, px, py, pr); g.addColorStop(0, '#fff'); g.addColorStop(.4, '#ffd770'); g.addColorStop(1, '#8a5a10');
        x.beginPath(); x.arc(px, py, pr, 0, 7); x.fillStyle = g; x.shadowColor = '#000'; x.shadowBlur = 5; x.fill(); x.shadowBlur = 0;
      }
    }
    const drawAll = () => { if (S) [0, 1, 2].forEach(draw); };

    let lastTick = 0;
    function apply(i) {
      const w = W[i]; w.cv.style.transform = 'rotate(' + w.rot + 'deg)';
      const n = Math.floor((w.rot + w.seg / 2) / 45); if (w.pegN === null) w.pegN = n;
      if (n !== w.pegN) {
        const d = n > w.pegN ? 1 : -1; w.pegN = n; const t = performance.now();
        if (t - lastTick > 22) { lastTick = t; sndTick(); try { navigator.vibrate && navigator.vibrate(6); } catch (_) {} try { pin.animate([{transform: 'rotate(' + (-d * 24) + 'deg)'}, {transform: 'rotate(0deg)'}], {duration: 150, easing: 'ease-out'}); } catch (_) {} }
      }
    }
    function showLevel(l, flash) {            // l = 0..2 (آخر عجلة ظاهرة)
      const up = l > shown; shown = l; busyAnim = true; setTimeout(() => { busyAnim = false; }, 1000);
      W.forEach((w, j) => { w.el.classList.toggle('pre', j > l); w.el.classList.toggle('idle', j < l); w.el.style.setProperty('--w', RL[l][j]); });
      stage.style.setProperty('--hr', HR[l]); stage.style.setProperty('--ay', AY[l]);
      if (up && flash) setTimeout(() => { try { W[l].el.animate([{filter: 'drop-shadow(0 0 36px #ffe08a) brightness(1.7)'}, {filter: 'drop-shadow(0 0 12px #000c) brightness(1)'}], {duration: 900}); } catch (_) {} }, 250);
    }
    function paint() {
      const ok = canSpin(); hub.classList.toggle('ready', !!ok && !spinning && pendingNext === null); hub.classList.toggle('off', !ok);
      $('wlNote').textContent = S ? (ok ? '' : T.done) : T.loading;
      const c = $('wlCnt'); if (c) c.textContent = (S && S.rewards ? S.rewards.filter(r => r.status !== 'expired').length : 0);
    }

    // ---- سحب ودوران ----
    function localSpin(i) {   // معاينة الأدمين فقط
      const ps = pcfg()[i].prizes, w = ps.map(p => Math.max(0, +p.p || 0)), t = w.reduce((a, b) => a + b, 0); let r = Math.random() * t, k = 0;
      for (; k < ps.length - 1; k++) { r -= w[k]; if (r < 0) break; }
      const p = Object.assign({}, ps[k]); delete p.p; return {level: i + 1, index: k, prize: p, more: i < 2, status: 'preview'};
    }
    async function launch(dir, v0) {
      if (spinning || busyAnim || pendingNext !== null || !canSpin()) return;
      spinning = true; paint(); ac();
      const i = S.level - 1, w = W[i];
      let res = null, err = null, done = false;
      (preview ? Promise.resolve(localSpin(i)) : o.rpc('customer_wheel_spin', {p_token: o.token})).then(r => { res = r; }, e => { err = e; }).then(() => { done = true; });
      const speed = dir * Math.max(420, Math.min(1500, Math.abs(v0 || 0)));
      await new Promise(ok => { let last = performance.now(); const t0 = last; (function f(now) { if (!alive) return ok(); const dt = Math.min(.05, (now - last) / 1000); last = now; w.rot += speed * dt; apply(i); if (done || now - t0 > 9000) ok(); else requestAnimationFrame(f); })(last); });
      if (!alive) return;
      if (err || !res) { spinning = false; await onSpinError(err); return; }
      const idx = res.index, seg = w.seg, off = (Math.random() * .76 - .38) * seg, target = mod(-(idx * seg + off)), r0 = w.rot;
      const rf = dir > 0 ? r0 + mod(target - r0) + 1800 : r0 - mod(r0 - target) - 1800, t0 = performance.now();
      (function f(now) { if (!alive) return; const t = Math.min((now - t0) / DUR, 1); w.rot = r0 + (rf - r0) * (1 - Math.pow(1 - t, 4)); apply(i); if (t < 1) requestAnimationFrame(f); else finish(res); })(t0);
    }
    async function onSpinError(e) {
      const m = String((e && e.message) || '');
      if (/session_invalide/.test(m)) $('wlNote').textContent = T.session;
      else if (/roue_desactivee/.test(m)) $('wlNote').textContent = T.off;
      else $('wlNote').textContent = T.err;
      if (/deja_joue|roue_desactivee/.test(m)) await refresh();
      else { try { await refresh(); } catch (_) {} }
      paint(); if (/session_invalide|roue_desactivee/.test(m) || !canSpin()) return;
      setTimeout(() => { if (alive && !spinning) $('wlNote').textContent = ''; }, 3500);
    }
    function finish(res) {
      spinning = false;
      const p = res.prize, lose = p.kind === 'none' || p.r === 'none', win = !lose, more = !!res.more && res.level < 3;
      const rc = RAR[lose ? 'none' : p.r].c; $('wlBox').style.setProperty('--rc', rc); $('wlBox').classList.toggle('leg', win && p.r === 'legendary');
      S.reached = res.level; S.level = more ? res.level + 1 : null;
      if (more) pendingNext = res.level;     // index (0-based) of the next wheel
      let msg;
      if (lose) msg = more ? T.loseMsg2 : T.loseMsg;
      else if (res.status === 'new') msg = T.voucher + fmtDate(res.expires_at, L) + '.';
      else msg = p.kind === 'points' ? T.points : p.kind === 'balance' ? T.balance : '';
      if (more) msg += (msg ? '\n' : '') + T.more;
      $('wlPi').textContent = win ? p.i : '🌙'; $('wlPt').textContent = win ? T.win + p.t : T.lose;
      $('wlPr').textContent = lose ? '' : RAR[p.r][L]; $('wlPr').style.display = lose ? 'none' : ''; $('wlPm').textContent = msg;
      $('wlOk').textContent = more ? T.next : T.ok; $('wlOv').classList.add('on'); $('wlOk').focus();
      if (win) sndWin(p.r); else sndLose(); if (more) setTimeout(sndNext, 700);
      if (win) { const pu = $('wlPush'); pu.querySelector('b').textContent = T.push; pu.querySelector('span').textContent = T.win + p.t; setTimeout(() => { pu.classList.add('on'); setTimeout(() => pu.classList.remove('on'), 4200); }, 700); }
      paint();
      if (!preview) refresh().catch(() => {});
    }
    $('wlOk').onclick = () => { $('wlOv').classList.remove('on'); if (pendingNext !== null) { const l = pendingNext; pendingNext = null; showLevel(l, true); } paint(); };

    // سحب بالإصبع
    let drag = null;
    stage.addEventListener('pointerdown', e => {
      if (spinning || busyAnim || pendingNext !== null || !S) return; ac();
      if (!canSpin()) { $('wlNote').textContent = T.done; return; }
      const r = stage.getBoundingClientRect(), i = S.level - 1;
      drag = {i, cx: r.left + r.width / 2, cy: r.top + r.height / 2, sx: e.clientX, sy: e.clientY, moved: 0, hub: !!e.target.closest('#wlHub'), s: [{t: performance.now(), r: W[i].rot}]};
      drag.prev = Math.atan2(e.clientY - drag.cy, e.clientX - drag.cx) * 180 / Math.PI; try { stage.setPointerCapture(e.pointerId); } catch (_) {}
    });
    stage.addEventListener('pointermove', e => {
      if (!drag || spinning) return; const a = Math.atan2(e.clientY - drag.cy, e.clientX - drag.cx) * 180 / Math.PI; let d = a - drag.prev; if (d > 180) d -= 360; if (d < -180) d += 360;
      drag.prev = a; drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy));
      if (drag.moved > 8) { const w = W[drag.i]; w.rot += d; const n = performance.now(); drag.s.push({t: n, r: w.rot}); while (drag.s.length > 2 && n - drag.s[0].t > 130) drag.s.shift(); apply(drag.i); }
    });
    stage.addEventListener('pointerup', () => {
      if (!drag) return; const d = drag; drag = null; if (spinning) return;
      if (d.moved <= 8) { if (d.hub) launch(1, 0); return; }
      const a = d.s[0], b = d.s[d.s.length - 1], dt = (b.t - a.t) / 1000, v = dt > 0 ? (b.r - a.r) / dt : 0;
      if (Math.abs(v) > 140) launch(v > 0 ? 1 : -1, v);
    });
    stage.addEventListener('pointercancel', () => { drag = null; });
    hub.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); launch(1, 0); } });

    // ---- القوائم ----
    function fmtDate(iso, lang) { try { return new Date(iso).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'ar-TN', {day: '2-digit', month: '2-digit'}); } catch (_) { return ''; } }
    function openList(title, build) { $('wlLt').textContent = title; const l = $('wlLl'); l.innerHTML = ''; build(l); $('wlLs').classList.add('on'); }
    function row(l, ic, t, sub, rar, label) {
      const d = document.createElement('div'), a = document.createElement('span'), b = document.createElement('span'), s = document.createElement('small'), c = document.createElement('span');
      a.className = 'wl-ic'; a.textContent = ic; b.textContent = t; s.textContent = sub || ''; if (sub) b.appendChild(s);
      c.className = 'wl-chip'; c.textContent = label; c.style.background = RAR[rar] ? RAR[rar].c : '#e8b94a'; d.append(a, b, c); l.appendChild(d);
    }
    $('wlRw').onclick = () => openList(T.mine, l => {
      const R = (S && S.rewards) || [];
      if (!R.length) { const d = document.createElement('div'); d.textContent = T.none; l.appendChild(d); return; }
      R.forEach(r => row(l, r.i, r.t, T.wheel + r.level + ' · ' + fmtDate(r.at, L) + (r.status === 'new' && r.until ? ' · ' + T.until + fmtDate(r.until, L) : ''), r.r, T.st[r.status] || r.status));
    });
    $('wlPz').onclick = () => openList(T.prizes, l => {
      if (!S) return;
      S.wheels.forEach((w, j) => { const h = document.createElement('div'); h.className = 'wl-h'; h.textContent = T.wheel + (j + 1); l.appendChild(h); w.prizes.filter(p => p.r !== 'none').forEach(p => row(l, p.i, p.t, '', p.r, RAR[p.r][L])); });
    });
    $('wlLc').onclick = () => $('wlLs').classList.remove('on');

    // ---- تحميل ----
    async function refresh() {
      if (preview) return;
      const st = await o.rpc('customer_wheel_state', {p_token: o.token});
      if (!alive) return; S = st; if (!st || !st.enabled) { $('wlNote').textContent = T.off; }
      paint();
    }
    function close() {
      if (!alive) return; alive = false; document.removeEventListener('keydown', onKey); document.documentElement.style.overflow = prevOverflow;
      root.remove(); try { o.onClose && o.onClose(); } catch (_) {}
    }
    const onKey = e => { if (e.key === 'Escape') { if ($('wlOv').classList.contains('on') || $('wlLs').classList.contains('on')) return; close(); } };
    document.addEventListener('keydown', onKey); $('wlX').onclick = close;
    paint();

    (async () => {
      try {
        if (preview) {
          S = {enabled: true, level: 1, reached: 0, wheels: pcfg().map(w => ({prizes: w.prizes.map(p => { const q = Object.assign({}, p); delete q.p; return q; })})), rewards: []};
        } else { await refresh(); }
      } catch (e) { $('wlNote').textContent = /session_invalide/.test(String(e && e.message)) ? T.session : T.err; return; }
      if (!alive) return;
      if (!S || !S.enabled) { $('wlNote').textContent = T.off; return; }
      drawAll(); try { if (document.fonts && document.fonts.load) document.fonts.load('800 30px Cairo').then(drawAll, () => {}); } catch (_) {}
      const lv = S.level != null ? S.level : S.reached;       // آخر عجلة ظاهرة
      showLevel(Math.max(0, Math.min(2, lv - 1)), false); paint();
    })();
    return {close};
  }

  window.AlmasWheel = {
    open: o => open(o || {}),
    mini,
    preview: o => open({preview: o.cfg, lang: o.lang, logo: o.logo, onClose: o.onClose})
  };
})();
