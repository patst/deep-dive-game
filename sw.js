
const SCOPE = new URL(self.registration.scope).pathname;
// All games and previews of this site share one storage: only ever touch our own entries.
const OWN = 'deep-dive:' + SCOPE + ':';
const CACHE = OWN + '166cd32fde8e';
const FILES = ["assets/index-BURPZv2B.css","assets/index-D6T_YaF5.js","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","icons/icon.svg","./","manifest.webmanifest"];
const PATIENCE = 4000;
// The same file is right for everyone, whatever the server says about request headers.
const ANY = { ignoreVary: true };

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      cache.addAll(FILES.map((file) => new Request(file, { cache: 'no-cache' })))),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith(OWN) && key !== CACHE).map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  // The previews lie below the real game but are games of their own.
  if (!url.pathname.startsWith(SCOPE) || url.pathname.startsWith(SCOPE + 'pr-preview/')) return;
  event.respondWith(request.mode === 'navigate' ? page(request) : file(request));
});

// The newest version if there is a connection, otherwise the stored one.
async function page(request) {
  const stored = await (await caches.open(CACHE)).match('./', ANY);
  if (!stored) return fetch(request);
  const late = new Promise((resolve) => setTimeout(resolve, PATIENCE, stored));
  return Promise.race([fetch(request).catch(() => stored), late]);
}

// File names change with their content, so a stored one is always right.
async function file(request) {
  return (await (await caches.open(CACHE)).match(request, ANY)) ?? fetch(request);
}
