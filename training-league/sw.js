// NGL Training League app: opens without signal. Fresh files first, saved copy if the network fails.
// Only ever touches its own cache (the Club Hub on this address keeps its own, ngl-app-v1).
const CACHE = 'ngl-tl-v1';
const FILES = ['./', 'challenges.js', 'profile-card.js', 'manifest.webmanifest', '../css/app.css', '../css/family-recreational.css', '../css/family-general.css', '../img/brand/ngl-logo-full.png', '../img/icon-192.png'];
const FONTS = /^https:\/\/(fonts\.(googleapis|gstatic)\.com|www\.gstatic\.com\/firebasejs)\//;
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('ngl-tl-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const r = e.request, font = FONTS.test(r.url);
  if (r.method !== 'GET' || !(font || r.url.startsWith(self.location.origin))) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), hit = await c.match(r, {ignoreSearch: !font});
    if (font && hit) return hit;
    try { const n = await fetch(r); if (n.ok || n.type === 'opaque') c.put(r, n.clone()); return n; }
    catch (err) { if (hit) return hit; throw err; }
  })());
});
