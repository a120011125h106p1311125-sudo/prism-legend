const CACHE = 'prism-home-pwa-v1293';
// v883：sprite／角色圖改 WebP 衍生檔並延遲載入，不再 precache 全部圖檔；
// 首次用到時由下方 fetch handler 的 runtime cache 接手，離線也能重播已看過的圖。
const CORE = [
  './',
  './index.html',
  './home.css',
  './data-monsters.js',
  './data-zones.js',
  './data-jobs.js',
  './data-equip.js',
  './utils-combat.js',
  './ui-home.js',
  './home.js',
  './ro-auto-hunt.html',
  './firebase-config.public.js',
  './cloud-save.js',
  './manifest.webmanifest',
  '../assets/title-menu-bg.webp',
  '../assets/select-plaza-bg.webp',
  '../assets/select-bg.jpg',
  '../assets/select-bg.mp4',
  '../assets/icons/icon-192.png',
  '../assets/icons/icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(CORE.map(url => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request, { cache: 'no-store' })
        .then(response => {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put('./index.html', copy));
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  const isCode = /\.(?:html|js|css|webmanifest)(?:\?|$)/.test(event.request.url);
  event.respondWith(
    fetch(event.request, isCode ? { cache: 'no-store' } : undefined)
      .then(response => {
        if (!response || response.status !== 200 || response.type !== 'basic') return response;
        const copy = response.clone();
        caches.open(CACHE).then(cache => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true }))
  );
});
