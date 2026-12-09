// Service worker « Almas Livraison » (portée : dossier /livreur/) : cache de l'app + notifications push des missions
const CACHE = 'almas-liv-v3';
const SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './notif-icon.png', './badge-96.png', './scooter-anim.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); } return res; }).catch(() => caches.match(r).then(m => m || caches.match('./index.html'))));
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  e.waitUntil((async () => {
    const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    cs.forEach(c => c.postMessage({ type: 'push', kind: d.kind, order_id: d.order_id }));
    await self.registration.showNotification(d.title || 'Almas Livraison', {
      body: d.body || '', tag: d.tag || 'almas-liv', renotify: true, requireInteraction: true,
      vibrate: [300, 150, 300, 150, 300], icon: './notif-icon.png', badge: './badge-96.png', data: { url: d.url || './', order_id: d.order_id || null }
    });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => new URL(x.url).pathname.startsWith(new URL('./', self.location.href).pathname));
    if (c) return c.focus();
    return self.clients.openWindow(url);
  }));
});
