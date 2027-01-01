// Keeping the picture. What is on show is the file itself, so holding a finger on it saves it in any app.
// Until the file is there the frame shows the week's own tiles, never an empty card. A finished file is kept for the next visit.
import { shelf, picture, save } from '../../prints/core/shelf.js';
import { weekOf } from '../../prints/core/week.js';
import { TERM, buzz } from '../../core/app.js';
import { show } from './sheet.js';
import { sketch } from './sketch.js';
import { come, twice } from './twice.js';

const ours = shelf.find(s => s.id === 'campus') || shelf[0], ua = navigator.userAgent;
const apple = /iP(hone|ad|od)/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1), inside = /; wv\)|FBA[NV]|Instagram|Line\//.test(ua), phone = apple || /Android/.test(ua);
const verb = inside ? 'Hold the picture to save it' : apple ? 'Save to Photos' : phone ? 'Save to gallery' : 'Save the picture';
const SAID = {
  saved: apple ? 'Saved in Files, under Downloads.' : phone ? 'Saved. Look in your gallery, under Downloads.' : 'Saved in your downloads.',
  shared: 'Done. It is in Photos if you chose Save Image.', cancelled: 'Not saved yet.', hold: 'Hold the picture to save it.', failed: 'That did not work. Hold the picture to save it.',
};
const hint = apple && !inside ? 'Then choose Save Image.' : '', BUSY = 'Drawing your week.', AGAIN = 'Ready. Tap once more to save it.';
let who = null, week = null, ready = null, done = null;

// The name of a finished picture: what is drawn, and by which version of the drawing.
const name = () => { let h = 2166136261; for (const c of ours.base + JSON.stringify(week)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return new URL(`picture/${(h >>> 0).toString(36)}`, document.baseURI).href; };
const shelfOf = () => caches.open('campus-picture');
async function kept(key) { try { const r = await (await shelfOf()).match(key); if (!r) return null; const b = await r.blob(), file = new File([b], decodeURIComponent(r.headers.get('x-name')), { type: 'image/png' }); return { file, url: URL.createObjectURL(file) }; } catch { return null; } }
async function keep(key, p) { try { const c = await shelfOf(); await c.put(key, new Response(p.file, { headers: { 'x-name': encodeURIComponent(p.file.name) } })); const old = await c.keys(); for (const r of old.slice(0, -3)) await c.delete(r); } catch { /* private window */ } }

// wait: what should come first when the picture has to be drawn, such as his flight. A kept one is there at once.
export function prepare(wait) {
  const mine = who, key = name(); done = null;
  const job = ready = (async () => { let p = await kept(key); if (!p) { await wait; if (who !== mine) return null; const student = who; p = await twice(() => picture({ id: ours.id, who: student, size: 'phone' })); keep(key, p); } if (who === mine) { done = p; await Promise.all([...document.querySelectorAll('.print img.file')].map(i => put(i, p))); } return p; })();
  job.catch(() => { if (ready === job) ready = null; }); return job;
}
// fn, once, when somebody gets near the picture
let eye = null; export function near(el, fn) { eye?.disconnect(); eye = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { eye.disconnect(); if (!ready) fn(); } }, { rootMargin: '60px' }); eye.observe(el); }
const put = (img, p) => { img.src = p.url; return img.decode().catch(() => {}).then(() => { img.hidden = false; }); };
const steady = el => { for (const i of el.querySelectorAll('.sketch img')) come(i).catch(() => i.remove()); };
const frame = alt => `${sketch(week, ours.sizes.phone)}<img class="file" alt="${alt}" hidden>`, ratio = ours.sizes.phone.join(' / ');
async function press(e) {
  const root = e.target.closest('.sheet, #gift'), note = root.querySelector('.note'), late = !done;
  if (late) { note.textContent = BUSY; try { await (ready || prepare()); } catch { note.textContent = 'The picture could not be made. Try again in a moment.'; return; } if (!done) return; if (apple && !navigator.userActivation?.isActive) { note.textContent = AGAIN; return; } }
  let r; try { r = await save(done); } catch { r = 'failed'; } buzz(); note.textContent = late && apple && r === 'failed' ? AGAIN : SAID[r] || ''; if (r === 'hold' && root.id === 'gift') open(e.target);
}
export function gift(el, student) {
  who = student; week = weekOf(who); ready = done = null;
  el.innerHTML = `<button type="button" class="print" style="--ar:${ratio}" aria-label="Look at the picture">${frame('')}</button><div><h2 id="gift-title">Keep your week as a picture</h2><p>The whole week, in your gallery, without signal.</p><button type="button" class="do">${inside ? 'See the picture' : verb}</button><p class="note" role="status">${hint}</p></div>`;
  steady(el); el.querySelector('.print').onclick = e => open(e.currentTarget); el.querySelector('.do').onclick = inside ? e => open(e.target) : press;
}
export function open(from) {
  if (!ready) prepare();
  const el = show({ name: 'keeping', modal: true, from, html: `<h2 class="sr">Your week as a picture</h2><div class="print" style="--ar:${ratio}">${frame(`Your week as a picture: ${who.section}, ${TERM.name}`)}</div>${inside ? '' : `<button type="button" class="do">${verb}</button>`}<p class="note${inside ? ' loud' : ''}" role="status">${inside ? verb : hint}</p>` });
  steady(el); if (done) put(el.querySelector('.file'), done); el.querySelector('.do')?.addEventListener('click', press); el.querySelector('.print').style.touchAction = 'auto';
}
