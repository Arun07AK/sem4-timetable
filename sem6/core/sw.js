// Opens the timetable with no signal. The page is always fetched fresh when the network answers
// within a few seconds, so a corrected timetable shows on the first open, not the second.
const NAME = 'sem6-__NAME__-', CACHE = NAME + '__VERSION__', FILES = [/*files*/], SLOW_MS = 2500;

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(NAME) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // A picture's letters and art are kept the first time someone looks at it. Their folder is renamed whenever they change.
  const keep = url.pathname.includes('/prints/');
  if (e.request.mode !== 'navigate') return e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (keep && r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); } return r; })));
  const saved = () => caches.match('./');
  const fresh = fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put('./', copy))); } return r; });
  const slow = new Promise(r => setTimeout(r, SLOW_MS)).then(saved).then(hit => hit || fresh);
  e.respondWith(Promise.race([fresh, slow]).catch(async () => (await saved()) || Response.error()));
});
