/* Offline cache for Advance Tax Studio. Bump VERSION on every release. */
const VERSION = 'ats-202612041519';
const FILES = ["./", "css/app.css", "fonts/Inter_400Regular.ttf", "fonts/Inter_600SemiBold.ttf", "fonts/PlayfairDisplay_700Bold.ttf", "fonts/inter-latin-400-normal.woff2", "fonts/inter-latin-500-normal.woff2", "fonts/inter-latin-600-normal.woff2", "fonts/inter-latin-700-normal.woff2", "fonts/playfair-display-latin-600-normal.woff2", "fonts/playfair-display-latin-700-normal.woff2", "img/apple-touch.png", "img/icon192.png", "img/icon256.png", "img/icon32.png", "img/icon512.png", "img/maskable512.png", "index.html", "js/app.js", "js/bulk.js", "js/engine.js", "js/pdf.js", "js/store.js", "manifest.webmanifest", "thumb.jpg", "vendor/exceljs.min.js", "vendor/jspdf.plugin.autotable.min.js", "vendor/jspdf.umd.min.js", "vendor/jszip.min.js"];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  // network first (so updates show at once), cached copy when offline
  e.respondWith(fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(VERSION).then(c => c.put(r, cp)); } return res; }).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match('./index.html'))));
});
