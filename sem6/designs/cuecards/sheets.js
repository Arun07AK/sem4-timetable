// Tall cards. He holds them up from behind, so all you see of him is the beanie, the eyes and eight fingers.
import { me, now, store, BATCHES, SECTIONS, electiveOptions, ELECTIVES, TERM, MOMENTS, setMoment, goLive, isLive, addToCalendar, formatDate, clock, isoOf, minuteOf } from '../../core/app.js';
import { ink, line, hash } from './ink.js';
import { board, fit, marker } from './card.js';
import { letter, canDraw } from './letters.js';

export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// a word in his hand, as a picture with its own size
export const hand = (text, h, { mark = false, weight = .18, cls = '' } = {}) => {
  const r = letter(text, h, { weight }), w = r.width, m = mark ? `<path class="mark" d="${marker(-h * .16, w + h * .16, h * .55, h * .7)}"/>` : '';
  return `<svg class="hand ${cls}" width="${w.toFixed(1)}" height="${h}" viewBox="0 0 ${w.toFixed(1)} ${h}" aria-hidden="true">${m}${r.paths.map(d => `<path class="ink" d="${d}"/>`).join('')}</svg>`;
};
const row = (attrs, left, right = '', cls = '') => `<li><button ${attrs} class="${cls}"><span>${left}</span>${right}</button></li>`;

export const SHEETS = {
  // which one is yours?
  elective({ group, options }) {
    const pick = store.get(group), here = Object.fromEntries((options || []).map(o => [o.pick, o])), t = me(), all = electiveOptions(group);
    const list = (options ? all.filter(o => here[o.code]) : all).sort((a, b) => a.title.localeCompare(b.title));
    const place = o => { const b = here[o.code]; if (!b) return o.scheduled ? '' : '<i>no hours yet</i>'; return `<i>${b.teacher ? esc(b.teacher) : ''}</i>${b.room ? (canDraw(b.room) ? hand(b.room, 15, { weight: .2 }) + `<b class="vh">${esc(b.room)}</b>` : esc(b.room)) : '<i>no room yet</i>'}`; };
    return { title: options ? 'Which one is yours?' : ELECTIVES[group].name, html: `<ul class="rows">${list.map(o => row(`data-pick="${group}" data-code="${o.code}"${pick === o.code ? ' aria-pressed="true"' : ''}`, esc(o.title), `<span class="end">${place(o)}</span>`)).join('')}</ul>${pick ? `<p class="foot"><button data-pick="${group}" data-code="">I haven’t picked one</button></p>` : ''}` };
  },
  // the student
  who() {
    const s = store.get('section'), name = g => { const c = store.get(g); return c ? esc(electiveOptions(g).find(o => o.code === c)?.title || c) : 'Not picked yet'; };
    const kind = g => (me().unscheduled.includes(g) ? 'no hours yet' : esc(ELECTIVES[g].name));
    const digits = (from, n, at) => `<p class="digits">${Array.from({ length: n }, (_, i) => `<button data-${from}="${i + 1}" aria-label="${from === 'batch' ? 'Batch' : 'Section'} ${i + 1}"${at === i + 1 ? ' aria-pressed="true"' : ''}>${hand(String(i + 1), 30, { mark: at === i + 1, weight: .17 })}</button>`).join('')}</p>`;
    return { title: 'Your section', big: s, html: `<p class="term">${esc(TERM.name)}</p>${digits('batch', 3, +s[2])}${digits('section', 5, +s[3])}<ul class="rows">${row('data-open="elective" data-group="PE"', name('PE'), `<span class="end"><i>${kind('PE')}</i></span>`)}${row('data-open="elective" data-group="GE"', name('GE'), `<span class="end"><i>${kind('GE')}</i></span>`)}</ul><ul class="rows">${row('data-do="calendar"', 'Put every class in my calendar')}${row('data-do="picture"', 'Save this week as a picture')}</ul>` };
  },
  // the classes are last semester's, for now
  sample() {
    const when = m => { const iso = isoOf(m.t), c = clock(minuteOf(m.t)); return `${formatDate(iso, { day: 'numeric', month: 'short' })}, ${c.text}`; };
    return { title: TERM.sample?.short || 'Try another moment', html: `<p class="text">${esc(TERM.sample?.long || '')}</p><ul class="rows tight">${isLive() ? '' : row('data-live', 'Back to now', '', 'strong')}${MOMENTS.map((m, i) => row(`data-moment="${i}"`, esc(m.name), `<span class="end"><i>${when(m)}</i></span>`)).join('')}</ul>` };
  },
};
export function buildSheet(name, args, W) {
  const s = SHEETS[name](args || {}), el = document.createElement('section'); el.className = 'sheet'; el.dataset.name = name; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', s.title); el.style.width = W + 'px';
  el.innerHTML = `<svg class="bg" aria-hidden="true"><path class="paper"/><path class="edge"/></svg><div class="top"><h2 tabindex="-1">${s.big ? hand(s.big, 62) + `<b class="vh">${s.big}</b>` : esc(s.title)}</h2><button class="close" data-close>Close</button></div><div class="body">${s.html}</div>`;
  return el;
}
export function outline(el, W, H) { const b = board(el.dataset.name, W, H), [paper, edge] = el.querySelector('.bg').children; paper.setAttribute('d', line(b)); edge.setAttribute('d', ink(b, 3, { seed: hash(el.dataset.name), life: .8 })); }
