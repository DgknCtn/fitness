const CACHE = 'spor-v4';
const ASSETS = ['./', './index.html', './manifest.json', './icon.svg',
  './icon-180.png', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];
const NET_TIMEOUT = 2500; // zayıf sinyalde bu süreden sonra önbellekten aç

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
  ));
  self.clients.claim();
});

function fromCache(req) {
  return caches.match(req).then(r => r || caches.match('./index.html'));
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  // HTML → önce ağ (yeni sürüm görünsün), 2,5 sn'de yanıt yoksa önbellek; ağ yanıtı gelince önbelleği günceller
  const isHTML = req.mode === 'navigate' ||
    (req.headers.get('accept') || '').includes('text/html');

  if (isHTML) {
    const network = fetch(req).then(res => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
      }
      return res;
    });
    e.waitUntil(network.catch(() => {}));
    e.respondWith(new Promise(resolve => {
      let done = false;
      const useCache = () => fromCache(req).then(r => {
        if (done) return;
        if (r) { done = true; resolve(r); }
      });
      const timer = setTimeout(useCache, NET_TIMEOUT);
      network.then(res => { if (!done) { done = true; clearTimeout(timer); resolve(res); } })
        .catch(() => { clearTimeout(timer); fromCache(req).then(r => { if (!done) { done = true; resolve(r || Response.error()); } }); });
    }));
    return;
  }

  // Diğer statikler → stale-while-revalidate
  e.respondWith(
    caches.match(req).then(cached => {
      const network = fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});

// Sayfa kapansa bile bildirim göster
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'NOTIFY') {
    self.registration.showNotification(e.data.title, {
      body: e.data.body,
      icon: './icon-192.png',
      badge: './icon-192.png',
      vibrate: [200, 100, 200],
    });
  }
});
