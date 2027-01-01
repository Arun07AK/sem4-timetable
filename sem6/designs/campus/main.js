import { now, me, onChange, electiveOptions, TERM, isoOf, mondayOf, addDays, weekdayOf, SLOT_START, isPreview, reducedMotion } from '../../core/app.js';
import { layer, drag, rubber, project } from '../../core/motion.js';
import * as view from './week/view.js';
import { answer, span } from './words.js';
import { batch, elective, missing, onType } from './pick.js';
import { classSheet, about, sample } from './details.js';
import { isOpen, above } from './sheet.js';
import * as keep from './keep.js';
import { world } from './world.js';

const $ = id => document.getElementById(id), FIRST = mondayOf(TERM.teaching[0][0]), LAST = mondayOf(TERM.exams.at(-1).to);
const HEAD = '3Q';
let shown = null, wide = 0, gap = 4, tall = 47, film = null, said = '', student = null, minute = null, open = null;

// The week worth showing: this one, or the next once Friday is over and no Saturday class is left.
function current() {
  const iso = isoOf(now()); let m = mondayOf(iso); const t = me();
  if (t && weekdayOf(iso) % 6 === 0 && !t.day(iso).blocks.length) m = weekdayOf(iso) ? addDays(m, 7) : mondayOf(addDays(iso, 1));
  return m < FIRST ? FIRST : m > LAST ? LAST : m;
}
const clampWeek = m => (m < FIRST || m > LAST ? null : m);

// ---------- drawing ----------
function size() { const cs = getComputedStyle($('week')); wide = $('days').clientWidth - 4 - (parseFloat(cs.getPropertyValue('--side')) || 8); gap = view.space(wide); document.documentElement.style.setProperty('--gap', gap.toFixed(2) + 'px'); const h = [...$('hours').children].slice(0, 2).map(e => parseFloat(getComputedStyle(e).top)); tall = h[1] - h[0] || 47; }
function make(monday) { const p = view.pane(me(), monday, now()); view.fit(p, wide, gap, tall); return p; }
function week(monday = shown || current()) {
  shown = monday; film?.layer.remove(); const p = make(monday); $('days').replaceChildren(p); film = { el: p, layer: layer(p, { x: 0 }) }; label(); arrive(p);
}
// What was not there a moment ago lands: the whole week the first time, afterwards only the class that changed.
let had = null;
function arrive(p) {
  const key = x => x.dataset.iso + x.dataset.id + x.textContent, is = new Set([...p.querySelectorAll('.t')].map(key));
  if (!had) p.classList.add('land'); else for (const x of p.querySelectorAll('.t')) if (fresh && !had.has(key(x))) x.classList.add('new');
  had = is; fresh = false;
}
let fresh = false;
const stretch = () => span(shown, addDays(shown, me().day(addDays(shown, 5)).blocks.length ? 5 : 4));
function label() {
  $('page').classList.toggle('rest', film.el.rest); world.rest(film.el.rest);
  const home = current(), away = shown !== home; $('when').firstElementChild.innerHTML = `<span class="sr">${away ? 'Back to this week. Showing ' : ''}</span>${stretch()}`; $('when').disabled = !away; const sat = me().day(addDays(shown, 5)); $('aside').textContent = away && !sat.swapped ? 'Back to this week' : sat.swapped ? `${sat.name} ${sat.label.toLowerCase().replace(/(mon|fri|tues|wednes|thurs)day/, d => d[0].toUpperCase() + d.slice(1))}` : '';
  $('prev').disabled = !clampWeek(addDays(shown, -7)); $('next').disabled = !clampWeek(addDays(shown, 7)); $('turn').classList.toggle('away', away);
}
function line() { const a = answer(me(), now(), !me().week(current()).some(d => d.blocks.length)); $('answer').firstElementChild.textContent = a.a; $('answer').lastElementChild.textContent = a.b; for (const e of $('answer').children) { e.style.fontStretch = ''; if (e.scrollWidth > e.clientWidth) e.style.fontStretch = '76%'; } $('answer').disabled = !a.block; $('answer').link = a; if (a.a !== said) { if (said) $('say').textContent = `${a.a}. ${a.b}`; said = a.a; } }
let dropping = false; // the solid code lands when it has just been chosen, and is simply there otherwise
function title(code) { $('opening').classList.toggle('front', code.length < 4); $('code').innerHTML = code.length < 4 ? `${code}<i>${'00'.slice(code.length - 2)}</i>` : code; $('batch').setAttribute('aria-label', me() ? `${me().who.section}. Change batch` : 'Choose your batch'); world.batch(code.length < 4 ? '' : code, !dropping); }
function all() {
  const t = me(); document.documentElement.classList.toggle('new', !t); $('term').firstElementChild.textContent = `Thapar / CSE / ${TERM.name}`; $('range').textContent = TERM.range.replace('January', 'Jan');
  $('sample').hidden = !TERM.sample || !t; $('sample').textContent = TERM.sample?.short || '';
  for (const id of ['answer', 'keep', 'info', 'turn', 'gift']) $(id).classList.toggle('wait', !t);
  const rows = t ? view.rowsOf(t) : 11; document.documentElement.style.setProperty('--rows', rows); $('hours').innerHTML = view.hours(rows); size();
  if (!t) { title(HEAD); $('days').innerHTML = `<div class="pane empty" style="--cols:5">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((d, i) => `<div class="day" style="--c:${i}"><div class="key">${d}</div></div>`).join('')}</div>`; return; }
  title(t.who.section); line(); week(); $('keep').textContent = missing().length ? 'Choose electives' : 'Save picture';
  $('none').textContent = t.unscheduled.map(g => `${electiveOptions(g).find(o => o.code === t.who[g]).tiny} has no hours yet`).join(', ');
  const key = JSON.stringify(t.who); if (key !== student) { student = key; keep.gift($('gift'), t.who); drawn = keep.prepare(calm()); }
}
// The picture is drawn when nobody is choosing and he is not in the air. On later visits it is there already.
let drawn = null; const pause = ms => new Promise(ok => setTimeout(ok, ms)), idle = () => new Promise(ok => (window.requestIdleCallback ? requestIdleCallback(ok, { timeout: 1000 }) : setTimeout(ok, 300)));
async function calm() { const mine = student; await world.landed; if (open) await pause(600); while (isOpen()?.name === 'picking' && mine === student) await pause(300); await idle(); }

// ---------- turning the page: the hours stay, the days slide ----------
function bring(d) { const m = clampWeek(addDays(shown, d * 7)); if (!m) return null; const p = make(m); $('days').append(p); return { el: p, monday: m, d, layer: layer(p, { x: d * (wide + 24) }) }; }
let side = null;
const step = () => wide + 24;
function turn(d, v) {
  const n = side?.d === d ? side : bring(d); if (!n) return false; if (side && side !== n) { side.layer.remove(); side.el.remove(); } side = null;
  const old = film, o = { duration: 440, bounce: 0, ...(v ? { velocity: v } : {}) }; n.layer.to({ x: 0 }, o); old.layer.to({ x: -d * step() }, o); old.el.inert = true; setTimeout(() => { old.layer.remove(); old.el.remove(); }, reducedMotion() ? 0 : 520);
  film = n; shown = n.monday; label(); $('say').textContent = `${stretch()}. ${$('aside').textContent}`; return true;
}
function go(monday) { if (monday === shown) return; const d = monday > shown ? 1 : -1; if (addDays(shown, d * 7) === monday) { turn(d); return; } const p = make(monday); $('days').append(p); side = { el: p, monday, d, layer: layer(p, { x: d * step() }) }; turn(d); }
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
function openClass(iso, id, from) {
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
$('answer').onclick = () => { const { block, iso } = $('answer').link; go(mondayOf(iso)); openClass(iso, block.id, $('answer')); };
$('info').onclick = () => (me() ? about(me(), { from: $('info') }) : batch({ first: true })); $('sample').onclick = () => me() && sample(me(), $('sample'));
$('keep').onclick = () => { const g = missing(); if (g.length) elective(g[0], { run: true }); else keep.open($('keep')); }; $('batch').onclick = () => batch({ first: !me() });
onType(d => { dropping = true; if (d === null) { title(me()?.who.section || HEAD); return; } title(HEAD + d); });

// ---------- keys ----------
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || !me()) return; const t = document.activeElement?.closest?.('.t'), d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!d || (isOpen() && !t)) return;
  if (!t) { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); turn(d); } return; }
  e.preventDefault(); const days = [...film.el.querySelectorAll('.day')].map(x => [...x.querySelectorAll('.t')]), i = days.findIndex(x => x.includes(t));
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { days[i][days[i].indexOf(t) + d]?.focus(); return; }
  const y = t.getBoundingClientRect().top; for (let k = i + d; days[k]; k += d) if (days[k].length) { days[k].reduce((a, b) => (Math.abs(b.getBoundingClientRect().top - y) < Math.abs(a.getBoundingClientRect().top - y) ? b : a)).focus(); return; }
});

// ---------- time ----------
onChange(why => {
  if (why === 'student') { if (had) world.print(); else ask(); fresh = true; shown = shown || current(); all(); return; } if (!me()) return;
  const m = Math.floor(now() / 6e4), iso = isoOf(now()), far = minute === null || Math.abs(m - minute) > 720; line();
  const state = stamp(); if (far || state !== last) { last = state; if (far || film?.home !== current()) shown = current(); const f = document.activeElement?.closest?.('.t')?.dataset; week(); if (f) film.el.querySelector(`[data-iso="${f.iso}"][data-id="${f.id}"]`)?.focus({ preventScroll: true }); film.home = current(); } minute = m;
});
// The first time: the week, then his flight, and only then the question about the electives. Whoever starts using the page before that is left alone: the button asks.
function ask() {
  const busy = new AbortController(), o = { passive: true, signal: busy.signal }; for (const e of ['pointerdown', 'wheel', 'keydown', 'touchmove']) addEventListener(e, () => busy.abort(), o);
  world.takeOff().then(() => { if (!busy.signal.aborted && !isOpen() && missing().length) elective(missing()[0], { run: true }); busy.abort(); }); $('say').textContent = 'Your week is here.';
}
let last = null; // only draw the week again when something in it changes
const stamp = () => { const n = me().at(now()); return [n.iso, n.current?.id, n.previous?.id, current()].join(); };

let w0 = 0; addEventListener('resize', () => { if (innerWidth === w0) return; w0 = innerWidth; size(); if (me()) { const open = isOpen()?.name === 'class'; week(); if (!open) light(null); } });
all(); w0 = innerWidth; if (me()) last = stamp(); if (film) film.home = current(); minute = Math.floor(now() / 6e4);
document.fonts.load('700 16px G').then(() => { view.forget(); if (film) view.fit(film.el, wide, gap, tall); });
if (!me()) batch({ first: true });
world.start({ table: me, first: !me(), still: reducedMotion(), ahead: me() && Promise.race([drawn.catch(() => {}), pause(4000)]) });
open = true;
