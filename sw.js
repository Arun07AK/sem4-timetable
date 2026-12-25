// 3Q Timetable service worker — app shell + offline timetable
const CACHE = '3q-sem5-v2';
// Atomic: addAll() rejects as a whole if any URL 404s, so this stays limited to
// what has always shipped. 3q1_timetable.json is the frozen first-batch data.
const SHELL = ['./', 'index.html', '3q1_timetable.json', 'manifest.json', 'icons/icon-192.png', 'icons/icon-512.png'];
// Best-effort: a miss here must not strand anyone on the old service worker.
// The .json stale-while-revalidate rule below self-heals these on first use.
const EXTRA = ['3q2_timetable.json', '3q3_timetable.json'];
// How long an unanswered page request may keep someone waiting before the saved copy opens.
const SLOW_MS = 3000;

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

  // timetable data: stale-while-revalidate — instant open, refreshes in background.
  // If the refresh brings different data, the page is told so it can redraw.
  if (url.pathname.endsWith('.json')) {
    const work = caches.open(CACHE).then(async c => {
      const cached = await c.match(e.request);
      const before = cached && cached.clone();
      let saving;
      const fresh = fetch(e.request)
        .then(r => { if (r.ok) saving = saveAndTell(c, e, before, r.clone()); return r; })
        .catch(() => cached);
      return { cached, fresh, saved: fresh.then(() => saving) };
    });
    e.respondWith(work.then(w => w.cached || w.fresh));
    e.waitUntil(work.then(w => w.saved).catch(() => {}));
    return;
  }

  // shell: network-first so updates land immediately. The saved copy covers being offline,
  // and also a connection that is up but not answering — the late reply still refreshes it.
  const network = fetch(e.request).then(r => {
    if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); }
    return r;
  });
  const slow = new Promise(done => setTimeout(done, SLOW_MS))
    .then(() => caches.match(e.request))
    .then(m => m || (e.request.mode === 'navigate' ? caches.match('index.html') : undefined))
    .then(m => m || network);
  e.respondWith(Promise.race([network, slow])
    .catch(() => caches.match(e.request).then(m => m || caches.match('index.html'))));
  e.waitUntil(network.catch(() => {}));
});

async function saveAndTell(cache, e, before, r) {
  await cache.put(e.request, r.clone());
  if (!before || await before.text() === await r.text()) return;
  const page = await self.clients.get(e.clientId);
  if (page) page.postMessage({ timetableChanged: e.request.url });
}
