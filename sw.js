// Service worker: cache-first for the app's own files (offline + install). Cross-origin requests pass straight through.
// Deletes only its own 'bb-' caches: the apps share an origin on GitHub Pages.
importScripts('version.js');
const CACHE_VERSION = 'bb-' + self.APP_VERSION;
const ASSETS = ['./', 'apps.js', 'boot-guard.js', 'index.html', 'styles.css', 'motion.css', 'glass.css', 'motion.js', 'glass.js', 'app.js', 'views/month.js', 'views/overview.js', 'views/stats.js', 'views/accounts.js', 'views/items.js',
  'views/settings.js', 'main.js', 'nav.js', 'store.js', 'i18n.js', 'install.js', 'i18n-en.js', 'version.js', 'backup.js', 'csv.js', 'manifest.webmanifest',
  'icons/icon.svg', 'docs/manual/install-android.webp', 'docs/manual/install-ios.webp', 'docs/manual/install-android-en.webp', 'docs/manual/install-ios-en.webp', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'docs/manual/manad.png', 'docs/manual/poster.png', 'docs/manual/oversikt.png', 'docs/manual/sparkonton.png', 'docs/manual/data.png'];

self.addEventListener('install', (e) => {
  // 2026-12-12: varje fil hämtas med versionen i adressen (?v=…). GitHub Pages cachar filer i upp till ~10 min, så utan den kunde
  // en ny index.html sparas ihop med gamla skript och stilar – appen fastnade då i en blandning av två versioner.
  e.waitUntil(caches.open(CACHE_VERSION).then((c) => Promise.all(ASSETS.map(async (a) => {
    const r = await fetch(new Request(a + (a.includes('?') ? '&' : '?') + 'v=' + encodeURIComponent(self.APP_VERSION), { cache: 'reload' }));
    if (!r.ok) throw new Error('Kunde inte hämta ' + a);
    await c.put(a, r);
  }))));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('bb-') && k !== CACHE_VERSION).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

// 2026-12-16 (snabbare start): leta först efter exakt adress i appens egen cache. Apparna delar origin, så caches.match utan
// cachenamn sökte i alla appars cachar, och ignoreSearch gör att hela cachen gås igenom – för varje fil vid varje start.
// Reserv som förut (t.ex. en adress med ?-parametrar).
function fromCache(req) {
  return caches.open(CACHE_VERSION).then((c) => c.match(req)).then((r) => r || caches.match(req, { ignoreSearch: true }));
}
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(fromCache(e.request).then((r) => r || fetch(e.request)));
});
