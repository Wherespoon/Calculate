// 全部從快取秒開，不等網路。網頁內容一改，建置時版本號就跟著變，瀏覽器在背景裝好新版，下次開啟生效。匯率不走這裡。
const C = 'calc-75af4ee1', F = ['./', 'more.15cfb30d.js', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('calc-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || /\.apk$/.test(u.pathname)) return;
  e.respondWith(caches.match(e.request, { cacheName: C, ignoreSearch: true }).then(r => r || fetch(e.request)));
});
