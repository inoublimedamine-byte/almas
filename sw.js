const CACHE='almas-v43';
const SHELL=['./','./home.html','./homebtn.js','./logo.jpg','./index.html','./serveur.html','./manifest.webmanifest','./manifest-serveur.webmanifest','./icon-192.png','./icon-512.png','./badge-96.png','./bell.mp3','./friends.js','./menu.html','./suivi.html','./cloud.js','./shop.js','./updates.js','./tablesplit.js','./plan.js','./prep.js','./paymethods.js','./settings-groups.js','./wheel.js','./wheel-admin.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;
  if(r.method!=='GET')return;
  const u=new URL(r.url);
  // App pages: network first (gets updates), fall back to cache when offline
  if(r.mode==='navigate'||u.origin===location.origin){
    e.respondWith(fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(CACHE).then(c=>c.put(r,cp))}return res}).catch(()=>caches.match(r).then(m=>m||(/\/(menu|suivi)\.html$/.test(u.pathname)?caches.match(r,{ignoreSearch:true}):caches.match('./index.html')))));
    return;
  }
  // Product photos from other sites: cache after first load
  if(r.destination==='image'){
    e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{const cp=res.clone();caches.open(CACHE).then(c=>c.put(r,cp));return res}).catch(()=>m)));
  }
});

// ===== Notifications Push : caisse (commande QR / addition) + clients (cadeaux, bons), même app fermée =====
self.addEventListener('push',e=>{
  let d={};try{d=e.data?e.data.json():{}}catch(_){d={body:e.data&&e.data.text()}}
  const gift=d.kind==='gift'||/menu\.html/.test(d.url||'');   // client (cadeau / bon) : on affiche toujours la notification
  if(gift&&d.url&&!/inbox=/.test(d.url))d.url+=(d.url.indexOf('?')<0?'?':'&')+'inbox=1';
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    if(!gift&&d.kind!=='wheel'&&cs.some(c=>c.visibilityState==='visible'&&(d.kind!=='staff'||/serveur\.html/.test(c.url))))return; // app ouverte à l'écran : la cloche/alerte in-app sonne déjà
    return self.registration.showNotification(d.title||(gift?'🎁 Almas':'📲 كوموند جديدة'),{
      body:d.body||'',tag:d.tag||(gift?'almas-gift':'almas-order'),renotify:true,requireInteraction:!gift,
      vibrate:gift?[200,100,200]:[300,150,300,150,300],icon:'./icon-192.png',badge:'./badge-96.png',
      data:{url:d.url||(gift?'./menu.html?app=1&inbox=1':'./index.html')}
    });
  }));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const url=(e.notification.data&&e.notification.data.url)||'./index.html';
  const page=new URL(url,self.location.href).pathname.split('/').pop()||'index.html';
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    const c=cs.find(x=>new URL(x.url).pathname.endsWith(page))||(page==='index.html'?cs.find(x=>x.url.endsWith('/'))||cs[0]:null);
    if(c){ if(page==='menu.html'&&'navigate' in c)return c.navigate(url).then(n=>(n||c).focus()).catch(()=>c.focus()); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
