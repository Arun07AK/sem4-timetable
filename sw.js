// 3Q Timetable service worker — app shell + offline timetable
const CACHE = '3q-sem5-v2';
// Atomic: addAll() rejects as a whole if any URL 404s, so this stays limited to
// what has always shipped. 3q1_timetable.json is the frozen first-batch data.
const SHELL = ['./', 'index.html', '3q1_timetable.json', 'manifest.json', 'icons/icon-192.png', 'icons/icon-512.png'];
// Best-effort: a miss here must not strand anyone on the old service worker.
// The .json stale-while-revalidate rule below self-heals these on first use.
const EXTRA = ['3q2_timetable.json', '3q3_timetable.json'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(SHELL).then(() => Promise.all(EXTRA.map(u => c.add(u).catch(() => {})))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;

  // timetable data: stale-while-revalidate — instant open, refreshes in background
  if (url.pathname.endsWith('.json')) {
    e.respondWith(caches.open(CACHE).then(async c => {
      const cached = await c.match(e.request);
      const fresh = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => cached);
      return cached || fresh;
    }));
    return;
  }

  // shell: network-first so updates land immediately, cache fallback when offline
  e.respondWith(
    fetch(e.request).then(r => {
      if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); }
      return r;
    }).catch(() => caches.match(e.request).then(m => m || caches.match('index.html')))
  );
});
