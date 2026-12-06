/* Service Worker — إشعارات أكاديمية ركن القرآن */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', event => {
  let d = {title: 'أكاديمية ركن القرآن', body: 'فيه حركة جديدة من المعلمات', tag: 'qc', url: '/'};
  try { if (event.data) d = Object.assign(d, event.data.json()); } catch (e) {}
  event.waitUntil((async () => {
    const clientsList = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
    clientsList.forEach(c => c.postMessage({type: 'qc-push', payload: d}));
    await self.registration.showNotification(d.title, {
      body: d.body, tag: d.tag || 'qc', renotify: true, dir: 'rtl', lang: 'ar',
      icon: '/icon-192.png', badge: '/icon-192.png',
      data: {url: d.url || '/'}
    });
  })());
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil((async () => {
    const list = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
    for (const c of list) {
      if (c.url.indexOf(self.location.origin) === 0) { try { await c.focus(); } catch (e) {} return; }
    }
    return self.clients.openWindow(url);
  })());
});
