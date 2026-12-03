const prefix = 'space-defender:' + self.registration.scope + ':';
const version = prefix + 'v1';
const files = [
  './', './index.html', './style.css', './manifest.json',
  './js/main.js', './js/config.js', './js/game.js', './js/renderer.js',
  './js/input.js', './js/sensor.js', './js/audio.js', './js/storage.js',
  './icons/icon-192.png', './icons/icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(version);
    await cache.addAll(files.map(file => new Request(new URL(file, self.registration.scope), { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== version) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(version);
    if (request.mode === 'navigate') {
      const url = new URL(request.url);
      const home = new URL('./', self.registration.scope);
      if (url.pathname === home.pathname || url.pathname === new URL('index.html', home).pathname) {
        const saved = await cache.match(new URL('index.html', home));
        if (saved) return saved;
      }
    }
    return await cache.match(request) || fetch(request);
  })());
});
