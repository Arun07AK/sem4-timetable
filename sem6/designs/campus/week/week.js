// The week on the page: which week is shown, turning to another one, opening a class, moving through it with keys.
// view.js draws one week; this file decides which, and answers to hands and keys.
import { now, me, electiveOptions, TERM, isoOf, mondayOf, addDays, weekdayOf, reducedMotion } from '../../../core/app.js';
import { layer, drag, rubber, project } from '../../../core/motion.js';
import * as view from './view.js';
import { span } from '../words.js';
import { classSheet } from '../details.js';
import { isOpen, above } from '../sheet.js';

const $ = id => document.getElementById(id), FIRST = mondayOf(TERM.teaching[0][0]), LAST = mondayOf(TERM.exams.at(-1).to);
let shown = null, wide = 0, gap = 4, tall = 47, film = null, on = { rest() {} };

// The week worth showing: this one, or the next once Friday is over and no Saturday class is left.
export function current() {
  const iso = isoOf(now()); let m = mondayOf(iso); const t = me();
  if (t && weekdayOf(iso) % 6 === 0 && !t.day(iso).blocks.length) m = weekdayOf(iso) ? addDays(m, 7) : mondayOf(addDays(iso, 1));
  return m < FIRST ? FIRST : m > LAST ? LAST : m;
}
const clampWeek = m => (m < FIRST || m > LAST ? null : m);

// ---------- drawing ----------
export function size() { const cs = getComputedStyle($('week')); wide = $('days').clientWidth - 4 - (parseFloat(cs.getPropertyValue('--side')) || 8); gap = view.space(wide); document.documentElement.style.setProperty('--gap', gap.toFixed(2) + 'px'); const h = [...$('hours').children].slice(0, 2).map(e => parseFloat(getComputedStyle(e).top)); tall = h[1] - h[0] || 47; }
function make(monday) { const p = view.pane(me(), monday, now()); view.fit(p, wide, gap, tall); return p; }
// how: 'change' lets a class that has just been chosen land by itself, 'still' moves nothing
export function draw({ monday = shown || current(), how } = {}) {
  shown = monday; if (side) { side.layer.remove(); side = null; } film?.layer.remove(); const p = make(monday); $('days').replaceChildren(p); film = { el: p, layer: layer(p, { x: 0 }) }; label(); arrive(p, how); film.home = current();
}
// The same hours for every week of one student, also before anybody has chosen.
export function hours() { const t = me(), rows = t ? view.rowsOf(t) : 11; document.documentElement.style.setProperty('--rows', rows); $('hours').innerHTML = view.hours(rows); size(); }
export function empty() { $('days').innerHTML = `<div class="pane empty" style="--cols:5">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((d, i) => `<div class="day" style="--c:${i}"><div class="key">${d}</div></div>`).join('')}</div>`; }
export const refit = () => { view.forget(); if (film) view.fit(film.el, wide, gap, tall); }; // the typeface has arrived: measure again
// What was not there a moment ago lands: the whole week the first time, afterwards only the class that changed.
let had = null;
function arrive(p, how) {
  const key = x => x.dataset.iso + x.dataset.id + x.textContent, is = new Set([...p.querySelectorAll('.t')].map(key));
  if (how !== 'still') if (!had) p.classList.add('land'); else for (const x of p.querySelectorAll('.t')) if (how === 'change' && !had.has(key(x))) x.classList.add('new');
  had = is;
}
const stretch = () => span(shown, addDays(shown, me().day(addDays(shown, 5)).blocks.length ? 5 : 4));
function label() {
  $('page').classList.toggle('rest', film.el.rest); on.rest(film.el.rest);
  const home = current(), away = shown !== home; $('when').firstElementChild.innerHTML = `<span class="sr">${away ? 'Back to this week. Showing ' : ''}</span>${stretch()}`; $('when').disabled = !away; const sat = me().day(addDays(shown, 5)); $('aside').textContent = away && !sat.swapped ? 'Back to this week' : sat.swapped ? `${sat.name} ${sat.label.toLowerCase().replace(/(mon|fri|tues|wednes|thurs)day/, d => d[0].toUpperCase() + d.slice(1))}` : '';
  $('prev').disabled = !clampWeek(addDays(shown, -7)); $('next').disabled = !clampWeek(addDays(shown, 7)); $('turn').classList.toggle('away', away);
  $('none').textContent = me().unscheduled.map(g => `${electiveOptions(g).find(o => o.code === me().who[g]).tiny} has no hours yet`).join(', ');
}
// The clock has moved. Only draw the week again when something in it changes; whoever stands on a class keeps standing there.
let last = null, minute = null;
const stamp = () => { const n = me().at(now()); return [n.iso, n.current?.id, n.previous?.id, current()].join(); };
export function tick() {
  const m = Math.floor(now() / 6e4), far = minute === null || Math.abs(m - minute) > 720, state = stamp(); minute = m; if (!far && state === last) return; last = state;
  if (film && (far || film.home !== current())) shown = current(); const f = document.activeElement?.closest?.('.t')?.dataset; draw(); if (f) film.el.querySelector(`[data-iso="${f.iso}"][data-id="${f.id}"]`)?.focus({ preventScroll: true });
}
export const settled = () => { last = stamp(); minute = Math.floor(now() / 6e4); };
// For a movement that leads here: the things it may aim at. They lie in their final places, also while nobody can see them.
export const parts = () => ({ page: $('page'), code: $('code'), info: $('info'), hours: [...$('hours').children], keys: [...film.el.querySelectorAll('.key')], tiles: [...film.el.querySelectorAll('.t')], days: [...film.el.querySelectorAll('.day')], pane: film.el });

// ---------- turning the page: the hours stay, the days slide ----------
function bring(d) { const m = clampWeek(addDays(shown, d * 7)); if (!m) return null; const p = make(m); $('days').append(p); return { el: p, monday: m, d, layer: layer(p, { x: d * (wide + 24) }) }; }
let side = null;
const step = () => wide + 24;
function turn(d, v) {
  const n = side?.d === d ? side : bring(d); if (!n) return false; if (side && side !== n) { side.layer.remove(); side.el.remove(); } side = null;
  const old = film, o = { duration: 440, bounce: 0, ...(v ? { velocity: v } : {}) }; n.layer.to({ x: 0 }, o); old.layer.to({ x: -d * step() }, o); old.el.inert = true; setTimeout(() => { old.layer.remove(); old.el.remove(); }, reducedMotion() ? 0 : 520);
  film = n; film.home = old.home; shown = n.monday; label(); $('say').textContent = `${stretch()}. ${$('aside').textContent}`; return true;
}
export function go(monday) { if (monday === shown) return; const d = monday > shown ? 1 : -1; if (addDays(shown, d * 7) === monday) { turn(d); return; } const p = make(monday); $('days').append(p); side = { el: p, monday, d, layer: layer(p, { x: d * step() }) }; turn(d); }
let axis = null, moved = false;
drag($('days'), {
  slop: 8,
  start: () => { axis = null; moved = false; return !!me() && !document.querySelector('.pick'); },
  move: g => {
    axis ||= Math.abs(g.dx) > Math.abs(g.dy) ? 'x' : 'y'; if (axis === 'y') return; moved = true;
    const d = g.dx < 0 ? 1 : -1; if (side && side.d !== d) { side.layer.remove(); side.el.remove(); side = null; } side ||= bring(d);
    const x = side ? g.dx : rubber(g.dx, 120); film.layer.set({ x }); side?.layer.set({ x: x + d * step() });
  },
  end: g => {
    if (axis !== 'x') return; const d = side?.d, far = d && !g.cancelled && Math.abs(project(g.dx, g.vx)) > wide * .45 && Math.sign(g.vx || g.dx) === Math.sign(g.dx);
    if (far) turn(d, g.vx); else { const o = { duration: 380, bounce: .1, velocity: g.vx }; film.layer.to({ x: 0 }, o); if (side) { const s = side; side = null; s.layer.to({ x: s.d * step() }, o); setTimeout(() => { s.layer.remove(); s.el.remove(); }, 420); } }
    setTimeout(() => { moved = false; }, 0);
  },
});
$('prev').onclick = () => turn(-1); $('next').onclick = () => turn(1); $('when').onclick = () => go(current());

// ---------- opening a class ----------
export function openClass(iso, id, from) {
  const day = me().day(iso), b = day.blocks.find(x => x.id === id); if (!b) return; if (b.undecided) { classSheet(day, b); return; }
  light(b.base || b.elective); classSheet(day, b, { from, onClose: () => light(null) });
  const r = film.el.querySelector(`[data-iso="${iso}"][data-id="${id}"]`)?.getBoundingClientRect(); if (r) above(r.bottom + 16, r.top - 8); // the class itself stays in sight
}
function light(sub) { $('week').classList.toggle('pick', !!sub); for (const t of document.querySelectorAll('.t')) t.classList.toggle('same', t.dataset.sub === sub); }
$('days').addEventListener('click', e => {
  if (moved) return; const t = e.target.closest('.t'), next = e.target.closest('[data-go]'); if (t) { openClass(t.dataset.iso, t.dataset.id, t); return; }
  if (next) { const keys = next.matches(':focus-visible'); go(mondayOf(next.dataset.go)); if (keys) film.el.querySelector('.t')?.focus({ preventScroll: true }); return; }
  const s = $('seat'), r = s.getBoundingClientRect(); if (film?.el.rest && !s.hidden && e.clientX > r.left && e.clientX < r.right && e.clientY > r.top) s.click(); // in a quiet week he sits behind the page that turns
});

// ---------- keys ----------
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || !me() || $('page').inert) return; const t = document.activeElement?.closest?.('.t'), d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!d || (isOpen() && !t)) return;
  if (!t) { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); turn(d); } return; }
  e.preventDefault(); const days = [...film.el.querySelectorAll('.day')].map(x => [...x.querySelectorAll('.t')]), i = days.findIndex(x => x.includes(t));
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { days[i][days[i].indexOf(t) + d]?.focus(); return; }
  const y = t.getBoundingClientRect().top; for (let k = i + d; days[k]; k += d) if (days[k].length) { days[k].reduce((a, b) => (Math.abs(b.getBoundingClientRect().top - y) < Math.abs(a.getBoundingClientRect().top - y) ? b : a)).focus(); return; }
});

// A new width: everything is measured again, in place.
export function resize() { size(); if (!me()) return; const open = isOpen()?.name === 'class'; draw(); if (!open) light(null); }
// rest(on): told whenever a week without classes comes or goes
export const start = hooks => { on = hooks; };
