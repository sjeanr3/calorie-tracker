// sw.js — the "service worker".
// It runs in the background and lets the app open with no internet:
// the first visit saves a copy of our files; later visits load that copy.
// It deliberately does NOT touch USDA API requests (those need the network).

// Bump this number whenever you change any app file, so phones fetch the new version.
const CACHE = 'calorie-tracker-v1';

const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/styles.css',
  'js/app.js',
  'js/api.js',
  'js/storage.js',
  'js/nutrition.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];

// Install: save all the files.
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
  self.skipWaiting();
});

// Activate: delete caches left over from older versions.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Fetch: for our own files, answer from the saved copy first (fast + offline),
// falling back to the network.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return; // ignore USDA API etc.

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req))
  );
});
