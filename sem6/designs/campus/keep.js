// Keeping the picture. What is on show is the file itself, so holding a finger on it saves it in any app.
import { shelf, picture, save } from '../../prints/core/shelf.js';
import { TERM, buzz } from '../../core/app.js';
import { show } from './sheet.js';

const ours = shelf.find(s => s.id === 'campus') || shelf[0], ua = navigator.userAgent;
const apple = /iP(hone|ad|od)/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1), inside = /; wv\)|FBA[NV]|Instagram|Line\//.test(ua), phone = apple || /Android/.test(ua);
const verb = inside ? 'Hold the picture to save it' : apple ? 'Save to Photos' : phone ? 'Save to gallery' : 'Save the picture';
const SAID = {
  saved: apple ? 'Saved in Files, under Downloads.' : phone ? 'Saved. Look in your gallery, under Downloads.' : 'Saved in your downloads.',
  shared: 'Done. It is in Photos if you chose Save Image.', cancelled: 'Not saved yet.', hold: 'Hold the picture to save it.', failed: 'That did not work. Hold the picture to save it.',
};
const hint = apple && !inside ? 'Then choose Save Image.' : '';
let who = null, ready = null, done = null;
const wanted = () => ({ id: ours.id, who, size: 'phone' });
const ratio = () => { const [w, h] = ours.sizes.phone; return `${w} / ${h}`; };

// Made quietly once the page has settled, so the button can answer during the tap.
export function prepare() { done = null; const key = JSON.stringify(who); ready = picture(wanted()).then(p => { if (JSON.stringify(who) === key) { done = p; for (const i of document.querySelectorAll('.print img')) put(i, p); } return p; }); ready.catch(() => {}); }
export const prepareOnce = () => { if (!ready) prepare(); };
const put = (img, p) => { img.src = p.url; img.hidden = false; for (const b of document.querySelectorAll('.save')) b.removeAttribute('aria-disabled'); const n = img.closest('.sheet')?.querySelector('.note'); if (n?.textContent === BUSY) n.textContent = inside ? verb : hint; };
const BUSY = 'Drawing your week.';
const alt = () => `Your week as a picture: ${who.section}, ${TERM.name}`;
async function press(e) {
  const root = e.target.closest('.sheet, #gift'), note = root.querySelector('.note');
  if (!ready) prepare(); if (!done) { note.textContent = BUSY; try { await ready; } catch { note.textContent = 'The picture could not be made. Try again in a moment.'; ready = null; return; } note.textContent = hint; if (apple) return; }
  let r; try { r = await save(done); } catch { r = 'failed'; } buzz(); note.textContent = SAID[r] || ''; if (r === 'hold' && root.id === 'gift') open(e.target);
}
export function gift(el, student) {
  who = student; ready = done = null; // drawn a little later, or at once when it is asked for
  el.innerHTML = `<button type="button" class="print" style="--ar:${ratio()}" aria-label="Look at the picture"><img alt="" hidden></button><div><h2 id="gift-title">Keep your week as a picture</h2><p>The whole week, in your gallery, without signal.</p><button type="button" class="do save" aria-disabled="true">${inside ? 'See the picture' : verb}</button><p class="note" role="status">${hint}</p></div>`;
  el.querySelector('.print').onclick = e => open(e.currentTarget); el.querySelector('.do').onclick = inside ? e => open(e.target) : press; if (done) put(el.querySelector('img'), done);
}
export function open(from) {
  if (!ready) prepare();
  const el = show({ name: 'keeping', modal: true, from, html: `<h2 class="sr">Your week as a picture</h2><div class="print" style="--ar:${ratio()}"><img alt="${alt()}" hidden></div>${inside ? '' : `<button type="button" class="do save" ${done ? '' : 'aria-disabled="true"'}>${verb}</button>`}<p class="note${inside ? ' loud' : ''}" role="status">${!done ? BUSY : inside ? verb : hint}</p>` });
  if (done) put(el.querySelector('img'), done); el.querySelector('.do')?.addEventListener('click', press); el.querySelector('.print').style.touchAction = 'auto';
}
