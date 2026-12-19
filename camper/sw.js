/* Camper: App und Kartenkacheln offline verfügbar halten. Die Orte liegen im localStorage der Seite. */
const CACHE = 'camper-7';
const TILES = 'camper-kacheln-osm';
const SHELL = ['./', './index.html', './logo-atlas.png', './manifest.json', '../lib/leaflet/leaflet.js', '../lib/leaflet/leaflet.css'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('camper-') && k !== CACHE && k !== TILES && k !== 'camper-wandern').map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
async function trimTiles() {
  const c = await caches.open(TILES); const ks = await c.keys();
  if (ks.length > 8000) await Promise.all(ks.slice(0, ks.length - 7000).map((k) => c.delete(k)));
}
let puts = 0;
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'tile.openstreetmap.org') {          // Kacheln: einmal gesehen = offline da
    e.respondWith(caches.open(TILES).then((c) => c.match(req).then((r) => r || fetch(req).then((n) => {
      if (n.ok || n.type === 'opaque') { c.put(req, n.clone()); if (++puts % 200 === 0) trimTiles(); }
      return n;
    }))));
    return;
  }
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {   // Schriften: erst Speicher
    e.respondWith(caches.match(req).then((r) => r || fetch(req).then((n) => { const c = n.clone(); caches.open(CACHE).then((k) => k.put(req, c)); return n; })));
    return;
  }
  if (url.origin !== location.origin) return;                // Overpass, Routen: nie zwischenspeichern
  e.respondWith(fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then((r) => { const c = r.clone();  // erst Netz (für Updates), sonst Speicher
    caches.open(CACHE).then((k) => k.put(req, c)); return r; })
    .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('./index.html'))));
});
