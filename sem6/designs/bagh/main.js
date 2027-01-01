import { me, timetable, store, now, onChange, TERM, isoOf, minuteOf, momentOf, mondayOf, addDays, daysBetween, weekdayOf, formatDate, clock, electiveOptions, ELECTIVES, MOMENTS, setMoment, goLive, isLive, isPreview, isSection, addToCalendar, shareCanvas, buzz, reducedMotion } from '../../core/app.js';
import { opening, value, onDraw, redraw, after, project, rubber, time as motionTime } from '../../core/motion.js';
import { garden, plotAt, clothTime, T0, DAYS, CW, CORE, rowsOf } from './garden.js';
import { createCloth } from './cloth.js';
import { weekOf, ems, bound } from './week.js';
import { gestures } from './hand.js';
import { meSheet, askSheet, sampleSheet } from './sheets.js';
import { sayNow, pagesOf, name, short, when, weekday, date } from './words.js';

const $ = id => document.getElementById(id), root = document.documentElement;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const cloth = createCloth($('cloth'));

// ---------- what is true now ----------
const DEMO = { section: '3Q11', PE: 'UCS551', GE: 'UMA069' };
let rows = 11, table, plots, pages, a, said, missed = new Set(store.get('missed', []));
let view = 'now', page = 0, subject = null, ring = -1, from = 'now'; // where the student is
let G; // the measurements of this screen

const todayPage = () => { const i = pages.findIndex(p => a.iso >= p.iso && a.iso <= p.to); return i < 0 ? Math.max(0, pages.findIndex(p => p.iso > a.iso)) : i; };
// The day laid out beside the cloth on a wide screen: today, or the next day with classes when today has none left.
const home = () => { const i = G.wide && a.nextIso && a.nextIso !== a.iso && !a.current ? pages.findIndex(p => p.iso === a.nextIso) : -1; return i < 0 ? todayPage() : i; };
// The week under the dates, and the views that show it. A Saturday with classes gets a sixth column, with the lozenges of the day it runs.
let wk = null;
const dated = v => v === 'week' || G.wide && v === 'now';
const saturday = () => wk?.days[5]?.iso || null, satCol = () => wk?.days[5]?.src ?? -1;
const spot = (plot, iso) => (dated(view) && iso && iso === saturday() ? 5 : plot.col);
const due = () => (a.current ? a.iso : a.nextIso); // the date of the class the light follows
function layWeek(none) { const was = `${satCol()} ${wk?.empty} ${wk?.why}`, s = satCol(); wk = none ? null : weekOf(table || demoTable, weekIso()); if (satCol() !== s) { cloth.plan(plots, satCol()); sown++; } const changed = was !== `${satCol()} ${wk?.empty} ${wk?.why}`; if (G && changed) measure(); return changed; }
const colOf = p => (p.day.runs ? DAYS.indexOf(p.day.runs) : p.kind === 'holiday' && weekdayOf(p.iso) < 6 ? weekdayOf(p.iso) - 1 : 9);
const plotOf = b => plots.find(p => p.block === b) || null;
// How many rings a class has by a moment, and which comes next.
const ringsBy = (p, t) => { let n = 0; while (n < p.rings.length && p.rings[n].end <= t) n++; return n; };

const who = () => ['section', 'PE', 'GE'].map(k => store.get(k, '')).join(); let known = '';
function learn() {
  table = me(); known = who(); const t = table || demo();
  plant(garden(t, missed));
  pages = pagesOf(t, isoOf(now()));
  look();
}
let demoTable = null;
let sown = 0;
function plant(next) { plots = next; cloth.plan(plots, satCol()); sown++; const n = rowsOf(plots); if (n !== rows) { rows = n; if (G) measure(); } }
const demo = (s = DEMO) => (demoTable = timetable(s));
function look() { a = (table || demoTable).at(now()); said = sayNow(a, table || demoTable); }

// ---------- measurements ----------
function measure() {
  const W = innerWidth, H = innerHeight, cs = getComputedStyle(root), sa = k => parseFloat(cs.getPropertyValue('--s' + k)) || 0;
  const wide = W >= 1000 && H >= 600, land = !wide && W > H * 1.2, m = wide ? Math.round(W * .05) : W >= 700 ? 48 : W < 350 ? 18 : 24;
  const top = sa('t'), bottom = sa('b'), nav = wide ? 0 : 52 + bottom;
  const g = { W, H, wide, land, m, top, bottom, nav }, n = wk?.days.length || 5; // six columns stand in the width of five
  const big = land ? Math.min(H * .24, 92) : wide ? Math.min(W * .074, H * .135, 150) : Math.min(W * .226, H * .118, 150);
  g.big = Math.round(big);
  if (wide) {
    const y = Math.round(H * .115), h = H - y - Math.round(Math.max(118, H * .14)), rh = (h - (n > 5 || wk?.empty ? 20 : 0)) / rows, cw = Math.min(W * .08, h / rows * 1.9), x = Math.round(W * .32);
    g.words = { x: m, y: Math.round(y + h * .44) };
    g.stand = { x, y, cw, rh }; g.week = g.names = { x, y, cw: cw * 5 / n, rh }; g.day = { x: Math.round(x + cw * 5 + W * .04), y, cw, rh };
    g.near = { x: x + cw * 2.5, y: y + h / 2, w: Math.min(cw * 2.9, h * .44), w1: Math.min(cw * 3.6, h * .6), h: h };
  } else {
        if (land) {
      g.words = { x: W * .5, y: Math.round(H * .22) };
      g.near = { x: W * .25, y: H * .47, w: Math.min(W * .24, H * .4), w1: Math.min(W * .3, H * .62), h: H * .84 };
      const rh = (H - top - 62 - nav) / rows, y = top + 58;
      g.day = { x: m + 62 + sa('l'), y, cw: 96, rh }; g.week = g.names = { x: m + sa('l'), y, cw: (W * .64 - m) / n, rh: (H - top - 62 - nav) / rows }; g.stand = { x: m + sa('l'), y: top + 50, cw: (W * .5 - m - 40) / 5, rh: (H - top - nav - 62) / rows };
    } else {
      const wordsY = Math.round(H - nav - Math.max(g.big + 128, H * .262)); g.words = { x: m, y: wordsY };
      const region = wordsY - top - 62, w = Math.min(W * .54, region * .47, 330); g.near = { x: W * .5, y: top + 46 + region * .5, w, w1: Math.min(W * .66, region * .6, 420), h: region };
      const y = top + Math.round(Math.max(94, H * .122)), rh = Math.min((H - nav - y - 10) / rows, 74), cw = clamp(rh * 1.14, 44, 96);
      g.day = { x: m + (W < 700 ? 53 : 58), y, cw, rh };
      const wy = top + Math.round(Math.max(100, H * .124)), wcw = Math.min((W - 2 * m) / 5, 130); const all = n > 5 && W < 350 ? W - 16 : wcw * 5; g.week = { x: (W - all) / 2, y: wy, cw: all / n, rh: Math.min((H - nav - wy - (wk?.empty && ems(wk.why) * 17 > W - 2 * m ? 166 : 138)) / rows, 84) }; // two lines of reasons need room
      g.names = { ...g.week, rh: Math.min((H - nav - wy - (n > 5 ? 96 : 72) + (H < 700 ? 14 : 0)) / rows, 84) }; // with the names showing, the thread makes way
      g.stand = { x: (W - wcw * 5) / 2, y: top + 54, cw: wcw, rh: (wordsY - top - 54 - 44) / rows };
    }
  }
  const set = (k, v) => root.style.setProperty('--' + k, v + 'px');
  set('vh', H); set('m', m); set('big', g.big); set('wx', g.words.x); set('wy', g.words.y); set('rh', g.day.rh); set('dy', g.day.y); set('dx', g.day.x); set('dw', g.day.cw);
  set('ky', g.week.y); set('kx', g.week.x); set('kw', g.week.cw); set('kt', g.week.cw * n);
  document.body.className = `${wide ? 'wide' : land ? 'land' : 'tall'}${(wide ? turned : names) ? ' turned' : ''}`; set('nh', g.names.rh);
  const widest = Math.max(...(plots || []).map(p => ems(p.block.undecided ? '?' : p.block.tiny)), 1), nm = Math.min(W >= 700 && H >= 600 ? 20 : 17, g.names.rh * .42, (g.week.cw - 3) / widest), rm = Math.min(W >= 700 && H >= 600 ? 17 : 15, Math.max(12, g.names.rh * .335), (g.week.cw - 3) / 3.1);
  g.type = { name: nm, room: rm }; set('fn', nm.toFixed(1)); set('fr', rm.toFixed(1)); g.n = n; G = g;
}

// ---------- the camera ----------
// It is described by what you see: how wide and tall a cell is, where the middle column stands, how far apart the
// columns are (a day at a time, or sewn together), and the height of one row that it holds on to.
const V = {}; for (const [k, x, eps] of [['cw', 4, .0004], ['rh', 4, .0004], ['pitch', 6, .0004], ['X', 0, .03], ['Y', 0, .03], ['now', 1, .004], ['day', 0, .004], ['week', 0, .004], ['one', 0, .004], ['sheet', 0, .004], ['solo', 1, .004], ['veil', 0, .004], ['lx', 0, .5], ['ly', 0, .5], ['pool', 1, .01], ['flip', 0, .002], ['time', 0, .002], ['pull', 0, .002], ['mark', 1, .01], ['light', 1, .004], ['plan', 0, .004], ['u', 0, .0015], ['fresh', 0, .01], ...[0, 1, 2, 3, 4, 5].map(i => [`o${i}`, i > 4 ? 1 : 0, .004])]) V[k] = value(x, eps);
let col = 0, slot = 0, leaf = 0, sewn = false, hold = 0, weave = 0, soloPlot = -1, pick = [-1, -1], turned = false, scrub = null, names = store.get('names', true); // names: how the week is left lying, words up or silk up

const END = clothTime(momentOf(TERM.teaching.at(-1)[1], 1439));
// Where the camera wants to be. Every place is a full set of numbers, so a finger can stand anywhere between two.
function near(p, k) { // close enough to see the thread: the rings so far fill the space, whatever the week
  const n = clamp(k, 0, p.rings.length), b = p.before || 1, rest = Math.max(1, p.rings.length - p.before);
  const f = n <= b ? (n + CORE) / (b + CORE) : 1, w = p.hours > 1 ? G.near.w : G.near.w1, tall = w * 1.06 * p.hours, fit = Math.min(1, G.near.h / tall);
  const cw = w * fit / f, rh = cw * 1.06;
  return { cw: Math.log(cw), rh: Math.log(rh), pitch: Math.log(Math.max(G.W, cw * 1.2)), X: G.near.x, at: p.row + p.hours / 2, Y: G.near.y, solo: 1, veil: 0, plan: 0, mark: 1, lx: -G.W * .2, ly: -G.H * .36, pool: 1 };
}
// The whole week, drawn back to around whatever you were looking at, so that it shrinks into its own place.
const far = r => { const c = col < (r === G.stand ? 5 : G.n) ? col : 2, at = hold || rows / 2; return { c, cw: Math.log(r.cw), rh: Math.log(r.rh), pitch: Math.log(r.cw), X: r.x + (c + .5) * r.cw, at, Y: r.y + at * r.rh, solo: 0, veil: 0, plan: .55, mark: 0 }; };
const seen = { now: 0, day: 0, week: 0, one: 0, sheet: 0 };
function places(v, i = page) {
  const none = { ...seen };
  if (v === 'now') {
    const s = target();
    if (G.wide) return { page: null, ...far(G.week), ...(wk.empty ? { plan: 0 } : {}), ...none, now: 1, day: 1, week: 1, ...lit(G.week) };
    if (said.near && s.plot) return { c: spot(s.plot, due()), page: pages.findIndex(p => p.iso === (a.current ? a.iso : a.nextIso)), ...near(s.plot, s.ring + 1), ...none, now: 1 };
    return { page: null, ...far(G.stand), ...lit(G.stand), ...none, now: 1 };
  }
  if (v === 'pick') return { page: null, ...far(G.stand), ...none, plan: 0, lx: -G.W * .3, ly: -G.H * .3, pool: .35, sheet: 1 };
  if (v === 'sheet') return { c: col, page: slot, ...Object.fromEntries(KEYS.map(k => [k, V[k].target])), at: hold, ...none, veil: 1, solo: 0, plan: 0, sheet: 1 };
  if (v === 'one') return { c: view === 'one' ? col : spot(subject, subject.rings[ring]?.iso), page: null, ...near(subject, Math.max(ringsBy(subject, clothTime(now())), ring + 1)), ...none, one: 1 };
  if (v === 'week') { const r = names ? G.names : G.week; return { page: null, ...far(r), ...none, week: 1, ...lit(r), ...(names || wk.empty ? { plan: 0 } : {}) }; }
  const p = pages[i], c = dated(view) && p.iso === saturday() ? 5 : colOf(p);
  return { c, page: i, cw: Math.log(G.day.cw), rh: Math.log(G.day.rh), pitch: Math.log(G.W), X: G.day.x + G.day.cw / 2, at: hold || rows / 2, Y: G.day.y + (hold || rows / 2) * G.day.rh, solo: 0, plan: .55, mark: 0, veil: p.day.blocks.length ? 0 : 1, lx: G.day.x - G.W / 2, ly: -G.H * .1, pool: .5, ...none, day: 1 };
}
function lit(r) {
  const s = target(), p = pages[page], c = p.iso === saturday() ? 5 : colOf(p), at = s.plot && due() === saturday() ? 5 : s.plot?.col;
  if (G.wide && p.iso !== a.iso && c < 6) return { lx: r.x + (c + .5) * r.cw - G.W / 2, ly: r.y + 3 * r.rh - G.H / 2, pool: 1 };
  return s.plot ? { lx: r.x + (at + .5) * r.cw - G.W / 2, ly: r.y + (s.plot.row + s.plot.hours / 2) * r.rh - G.H / 2, pool: 1 } : { lx: 0, ly: -G.H * .3, pool: .6 };
}
// The class the light follows: the one that is on, or the next one.
function target() {
  const b = a.current || a.next, plot = b && plotOf(b); if (!plot) return { near: false, plot: null, ring: 0 };
  const t = clothTime(a.t); let k = plot.rings.findIndex(r => r.end > t); if (k < 0) k = plot.rings.length - 1;
  return { near: !!said.near, plot, ring: k };
}
const KEYS = ['cw', 'rh', 'pitch', 'X', 'Y', 'plan', 'mark', 'solo', 'veil', 'lx', 'ly', 'pool', 'now', 'day', 'week', 'one', 'sheet'];
// Renumber the columns so that column c is the middle one, k places along from the old one.
function recentre(c, k) { if (k) { const pitch = Math.exp(V.pitch.x); weave += k * pitch / Math.exp(V.cw.x) * CW; shift(V.X, k * pitch); } col = c; }
// Hold on to another row without anything moving on screen.
function grip(at) { shift(V.Y, (at - hold) * Math.exp(V.rh.x)); hold = at; }
function shift(v, by) { for (const p of v.plan) p.target += by; }

// A tap or a finger during the opening takes hold of things where they are.
function seize() {
  if (V.u.target !== 0 || V.u.x <= 0) return; if (view === 'pick') { V.u.set(0); return; } const cam = camera(); V.u.set(0); sewn = true;
  for (const k of ['cw', 'rh', 'pitch']) V[k].set(Math.log(cam[k])); V.X.set(cam.X); V.Y.set(cam.Y + (hold - (target().near ? target().plot.row + target().plot.hours / 2 : hold)) * cam.rh); V.time.set(cam.time); V.time.to(clothTime(now()), { duration: 420 });
}
// How many places along the cloth it is from where we stand to there.
const along = (t, way) => (way !== undefined ? way : t.page !== null && slot !== null ? Math.sign(t.page - slot) : (t.c > 5 ? 4 : t.c) - (col > 5 ? 4 : col));
// Standing on that Saturday's classes, step over to its own column before the week comes into view.
function stepOver(next) { const iso = view === 'day' ? pages[slot ?? page]?.iso : view === 'one' ? subject.rings[ring]?.iso : due(); if (dated(next) && !dated(view) && saturday() && iso === saturday() && col === satCol()) { col = 5; V.o5.set(0); } }
function go(next, { to = page, duration = 620, bounce = 0, speed = null, way, snap = false, delay = 0, keep = false } = {}) {
  if (G.wide && (next === 'day' || next === 'week')) next = 'now';
  if (!keep) seize(); if (scrub && next !== 'week' && !(G.wide && next === 'now')) { scrub = null; byWeek = false; V.time.to(clothTime(now()), { duration }); }
  const was = view; if (was === 'pick' && next !== 'pick' && demoTable) { demoTable = null; plant(garden(table, missed)); V.time.set(clothTime(now())); }
  page = clamp(to, 0, pages.length - 1); if (next === 'pick') layWeek(true); else if (dated(next)) { layWeek(); stepOver(next); }
  const t = places(next), k = snap ? 0 : along(t, way);
  if (snap || slot === null || t.page === null) sewn = !snap;
  if (snap) { col = t.c; hold = t.at; } else { if (t.c < 6 || !sewn) recentre(t.c, k); if (t.at !== hold) grip(t.at); }
  if (slot !== null) leaf = slot; slot = t.page; view = next;
  if (next === 'one') soloPlot = subject.i; else if (t.solo) soloPlot = target().plot?.i ?? -1;
  for (const k of KEYS) { const fade = ALPHA.has(k), words = WORDS.has(k) || k === 'veil', rising = words && t[k] > V[k].x === (k !== 'veil'); if (snap) V[k].set(t[k]); else V[k].to(t[k], { duration: fade ? duration * (words && !rising ? .4 : .62) : duration, bounce: fade ? 0 : bounce, delay: delay + (rising ? duration * .3 : 0), ...(speed ? { velocity: speed[k] } : {}) }); }
  if (!G.wide) flip(next === 'week' && names, next === 'week' ? 760 : 300, next === 'week' && was !== next ? 200 : 0, snap); else if (snap) flip(next !== 'pick' && store.get('namesWide', false), 0, 0, true);
  plain(snap || was !== next && V.pitch.x > Math.log(G.W * .9) ? 0 : duration * .5);
  if (next !== 'one') lens = false;
  write(); if (was !== next) remember(next);
}
const WORDS = new Set(['now', 'day', 'week', 'one', 'sheet']), ALPHA = new Set([...WORDS, 'solo', 'veil', 'plan', 'mark']); // old words leave before new ones come

// A day off is left plain. When the whole week is off there is no day to single out: the cloth stays as it stands, and the words say why.
const bare = () => wk.empty && !(G.wide ? turned : names);
function plain(duration) { for (let i = 0; i < 6; i++) { const d = wk?.days[i], off = dated(view) ? !d || d.src < 0 && !bare() : i > 4 && col !== 5 && view !== 'day' && !(view === 'now' && said.near); if (duration) V[`o${i}`].to(+off, { duration }); else V[`o${i}`].set(+off); } }

// ---------- the words ----------
const html = (el, s) => { if (el.__s !== s) { el.innerHTML = s; el.__s = s; return true; } return false; };
const button = (act, text, extra = '') => `<button data-act="${act}"${extra}>${text}</button>`;
const sample = TERM.sample ? button('sample', esc(TERM.sample.short), ' class="aside"') : ''; // wherever rooms are read
function writeNow() {
  const s = said, room = s.place && ems(s.place) - .035 * s.place.length, fit = room && (G.wide ? G.week.x - G.m - 40 : G.W - G.words.x - G.m) / room;
  html($('now'), `${sample}<div class="words"><button class="answer${s.over ? ' over' : ''}" data-act="${s.ask ? `ask:${s.ask}` : s.near ? 'open' : s.over ? 'picture' : 'next'}"><strong class="${s.place ? 'place' : 'say'}"${fit && fit < G.big ? ` style="font-size:${Math.floor(fit)}px"` : ''}>${esc(s.place || s.say.replace(' Ji', '\u00a0Ji'))}</strong><span class="what">${esc(s.what)}</span><span class="time">${esc(s.time)}</span></button>${s.then || s.aside ? `<p class="then">${s.aside ? `<em>${esc(s.aside)}</em>` : ''}${s.then ? `<span>${esc(s.then)}</span>` : ''}</p>` : ''}</div>`);
}
const shown = new Map();
function writeDays() {
  const want = new Set([page - 1, page, page + 1, ...(slot === null ? [leaf] : [])].filter(i => pages[i])); // leaf: the day whose words are on their way out
  for (const [i, el] of shown) if (!want.has(i)) { el.remove(); shown.delete(i); }
  for (const i of want) { let el = shown.get(i); if (!el) { el = document.createElement('section'); el.className = 'page'; $('days').append(el); shown.set(i, el); } html(el, pageHtml(pages[i])); el.inert = i !== page || view !== 'day' && !G.wide; }
}
function pageHtml(p) {
  const n = daysBetween(a.iso, p.iso), today = a.iso >= p.iso && a.iso <= p.to, head = today ? 'Today' : n === 1 ? 'Tomorrow' : weekday(p.iso);
  const sub = p.to !== p.iso ? `${formatDate(p.iso, { day: 'numeric', ...(p.iso.slice(5, 7) === p.to.slice(5, 7) ? {} : { month: 'long' }) })} to ${date(p.to)}` : today || n === 1 ? `${weekday(p.iso).slice(0, G.W < 380 ? 3 : 9)}, ${date(p.iso)}` : date(p.iso); // the small phones need the room beside it
  const t = a.t, rows = p.day.blocks.map((b, k) => {
    const end = momentOf(p.iso, b.end), past = end <= t, on = !past && momentOf(p.iso, b.start) <= t, gone = missed.has(`${p.iso}@${b.slots[0]}`);
    return `<li style="top:${((b.start - 480) / 50 + b.hours / 2) * G.day.rh}px" class="${past ? 'past' : on ? 'on' : ''}"><button data-act="class:${k}" aria-label="${esc(`${clock(b.start).text} ${name(b)}${b.room ? `, ${b.room}` : ''}${gone ? ', missed' : ''}`)}"><time>${clock(b.start).text}</time><span>${esc(short(b))}${gone ? '<i>missed</i>' : b.hours > 1 ? `<i>${b.lab ? 'lab ' : ''}till ${clock(b.end).text}</i>` : ''}</span><b>${esc(bound(b.room || ''))}</b></button></li>`;
  }).join('');
  const note = p.day.swapped ? `Runs ${p.day.runs[0].toUpperCase() + p.day.runs.slice(1)}’s classes` : p.kind === 'class' ? '' : p.kind === 'weekend' ? 'Nothing on' : p.kind === 'before' ? '' : p.day.label === 'No teaching' ? 'No classes' : p.day.label;
  return `${G.wide ? '' : sample}<header><h2>${esc(head)}</h2><p>${esc(sub)}${note ? `<em>${esc(note)}</em>` : ''}</p></header>${rows ? `<ol>${rows}</ol>` : gap(p)}`;
}
// A day with nothing on it says when the next class is, and nothing else.
function gap(p) { const n = pages.find(q => q.iso > p.to && q.day.blocks.length), b = n?.day.blocks[0]; return b ? `<p class="gap">${p.kind === 'before' ? 'Classes start' : 'Back'} on ${weekday(n.iso)}${daysBetween(a.iso, n.iso) > 6 ? `, ${date(n.iso).replace(' ', '\u00a0')}` : ''}<span>${clock(b.start).text}${b.room ? ` in ${esc(b.room)}` : ''}</span></p>` : ''; }
const FIRST = TERM.teaching[0][0], TAUGHT = TERM.teaching.at(-1)[1], LAST = TERM.exams.at(-1).to, inTerm = iso => (iso < FIRST ? FIRST : iso > LAST ? LAST : iso);
const shownIso = iso => scrub ?? (iso > LAST ? TAUGHT : inTerm(iso)); // once it is all over, the last week there was
const dayOf = p => (a.iso >= p.iso && a.iso <= p.to ? a.iso : p.iso); // the tests and a break are one long page, and today may be anywhere in it
const weekIso = () => mondayOf(shownIso(dayOf(pages[page])));
function writeWeek() {
  if (!wk) return;
  html($('about'), G.wide ? '' : sample);
  html($('names'), wk.days.map(({ iso, why, i }) => { const is = iso === (G.wide ? dayOf(pages[page]) : a.iso); return `<button data-act="date:${iso}" class="${is ? 'on' : ''}" aria-label="${weekday(iso)} ${date(iso)}${why ? `, ${esc(why)}` : i > 4 ? `. ${esc(wk.swap)}` : ''}"><span>${weekday(iso).slice(0, 3)}</span><b>${+iso.slice(8)}</b></button>`; }).join(''));
  html($('read'), wk.days.flatMap(d => plots.filter(p => p.col === d.src).map(p => `<div class="${p.block === a.current && d.iso === a.iso ? 'on' : ''}${cell(p)[0]}" style="left:${d.i * G.week.cw}px;top:${p.row * G.names.rh}px;height:${p.hours * G.names.rh}px${cell(p)[1]}"><b>${esc(p.block.undecided ? '?' : p.block.tiny)}</b><span>${esc(bound(p.block.room || ''))}</span></div>`)).join(''));
  // The reason stands on the plain cloth. Where a word is wider than its days, the words run down the column instead.
  const size = G.W >= 700 && G.H >= 600 ? 20 : 17, tight = s => Math.max(...s.why.replace(' Ji', '_Ji').split(' ').map(ems)) * size > s.n * G.week.cw - 4, down = wk.off.some(tight), long = Math.min(size + 2, (rows * G.week.rh - 24) / Math.max(1, ...wk.off.map(s => ems(s.why))));
  html($('off'), bare() ? '' : wk.off.map(s => `<p${down && (s.n < 3 || tight(s)) ? ' class="down"' : ''} style="left:${s.from * G.week.cw}px;width:${s.n * G.week.cw}px;font-size:${down && s.n < 3 ? long.toFixed(1) : size}px">${esc(s.why.replace(' Ji', '\u00a0Ji'))}</p>`).join('')); $('off').className = scrub ? 'new' : '';
}
// A room in a cell of the week: on one line if it fits, and if not on two, with the name and the room a little smaller where the cell is low.
// Only a single word wider than the day itself is cut, and it is whole again under a finger.
function cell(p) { const r = p.block.room, h = p.hours * G.names.rh, w = G.week.cw - 3; if (!r || ems(r) * G.type.room <= w) return ['', ''];
  const parts = bound(r).split(' '), lines = parts.length < 2 ? 1 : 2, name = Math.min(G.type.name, h * .37), size = Math.min(G.type.room, 13, (h - name * 1.06) / lines, w / Math.max(...parts.map(ems)));
  return size >= 9.2 ? [' two', `;--fn:${name.toFixed(1)}px;--fr:${size.toFixed(1)}px`] : [' cut', '']; }
let touched = null, over = 0, touchedOn = 0; // the class under the finger, and its column
function writeLabel() {
  if (view !== 'week' && !G.wide) return; // it keeps its words while it fades
  if ((view === 'week' || G.wide && view === 'now') && touched) { const b = touched.block; html($('label'), `<b>${esc(short(b))}${b.lab ? ' lab' : ''}</b><span>${weekday(wk.days[touchedOn].iso).slice(0, 3)} ${clock(b.start).text}${b.room ? `, ${esc(b.room)}` : ''}</span>`); return; }
  if (!wk) return; const mon = wk.mon, fri = wk.days.at(-1).iso, same = mon.slice(5, 7) === fri.slice(5, 7);
  const note = wk.swap || (bare() ? wk.why : ''), why = note ? `<em>${esc(note)}</em>` : '';
  html($('label'), scrub && !byWeek ? `<b>${weekday(scrub).slice(0, G.wide ? 9 : 3)} ${date(scrub)}</b>${button('today-week', 'Back to today')}${why}` : `<b>${+mon.slice(8)}${same ? '' : ` ${formatDate(mon, { month: 'short' })}`} to ${formatDate(fri, { day: 'numeric', month: same ? 'long' : 'short' })}</b>${scrub ? button('today-week', 'Back to today') : button('turn', (G.wide ? turned : names) ? 'Show the cloth' : 'Show the names')}${why}`);
}
// The semester as one thread: a stitch for every week, gold once it has been sewn.
function writeThread() {
  const t = table || demoTable, weeks = []; for (let d = FIRST; d <= LAST; d = addDays(d, 7)) weeks.push(d);
  const n = weeks.length, at = shownIso(a.iso), x = (daysBetween(FIRST, at) + .5) / (n * 7) * 100;
  html($('months'), weeks.map((d, i) => { const on = [0, 1, 2, 3, 4, 5].some(k => t.day(addDays(d, k)).blocks.length), m = i === 0 || weeks[i - 1].slice(5, 7) !== d.slice(5, 7); return `<i class="${on ? d <= (scrub ?? a.iso) ? 'sewn' : '' : 'bare'}" style="left:${(i + .1) / n * 100}%;width:${.72 / n * 100}%"></i>${m ? `<span style="${i > n - 2 ? 'right:0' : `left:${(i + .1) / n * 100}%`}">${formatDate(d, { month: 'short' })}</span>` : ''}`; }).join('') + `<u style="left:${x}%"></u>`);
  const w = $('when'); w.max = daysBetween(FIRST, LAST); w.value = daysBetween(FIRST, at); w.setAttribute('aria-valuetext', `${weekday(at)} ${date(at)}`);
}
function writeNav() {
  const t = todayPage(), n = pages[t + 1], d = n && daysBetween(a.iso, n.iso), next = n && (d === 1 ? 'Tomorrow' : d < 7 ? weekday(n.iso) : formatDate(n.iso, { day: 'numeric', month: 'short' }));
  const on = i => (view === 'day' || G.wide && view === 'now') && page === i && !(G.wide && i === home());
  const items = [['now', 'Now', view === 'now' && (!G.wide || page === home())], ...(G.wide && (home() === t || !pages[t].day.blocks.length) ? [] : [['today', 'Today', on(t)]]), ...(next && !(G.wide && home() === t + 1) ? [['tomorrow', next, on(t + 1)]] : []), ...(G.wide ? [] : [['week', 'Week', view === 'week']])];
  html($('nav'), !table ? '' : items.map(([k, s, on]) => button(k, s, on ? ' aria-current="true"' : '')).join(''));
}
// The cloth has a name, and the name is the way to your section and courses. It stays in one place on every view.
function writeName() { html($('name'), view === 'pick' ? `<p>${esc(TERM.name)}</p>` : button('me', `${esc(TERM.name)}, ${esc(table.who.section)}`, ` aria-label="${esc(TERM.name)}, ${esc(table.who.section)}. Your section and courses"`)); $('name').inert = view === 'sheet'; }
function write() { if (!G) return; writeName(); writeNow(); writeDays(); writeWeek(); writeLabel(); writeThread(); writeOne(); writeSheet(); writeNav(); $('now').inert = view !== 'now'; $('week').inert = $('thread').inert = $('label').inert = view !== 'week' && !G.wide; $('one').inert = view !== 'one'; $('sheet').inert = view !== 'sheet' && view !== 'pick'; document.body.dataset.view = view; redraw(); }

// One class, all its dates.
function writeOne() {
  if (!subject) return;
  const b = subject.block, r = subject.rings[ring], c = table.courses(now(), missed).find(x => x.id === (b.base || `?${b.elective}`));
  const past = r && r.start <= clothTime(now()), gone = r && missed.has(r.key), days = `${weekday(addDays(mondayOf(FIRST), subject.col))}s`;
  html($('one'), `${sample}<div class="words"><div class="answer"><span class="what">${esc(name(b))}</span><span class="time">${days}, ${clock(b.start).text} to ${clock(b.end).text}${b.room ? ` in ${esc(b.room)}` : ''}${b.teacher ? `, ${esc(b.teacher)}` : ''}</span></div>
  <div class="dates">${button('ring:-1', '<svg viewBox="0 0 24 24"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg>', ` aria-label="Earlier"${ring <= 0 ? ' disabled' : ''}`)}<output>${r ? date(r.iso) : ''}</output>${button('ring:1', '<svg viewBox="0 0 24 24"><path d="M9.5 5.5 16 12l-6.5 6.5"/></svg>', ` aria-label="Later"${ring >= subject.rings.length - 1 ? ' disabled' : ''}`)}${past ? button('miss', gone ? 'I was there' : 'I missed it', ' class="miss"') : ''}</div>
  <p class="then">${c.canMiss >= 0 ? `You can miss ${c.canMiss} more ${c.canMiss === 1 ? 'hour' : 'hours'} of it` : `${-c.canMiss} ${c.canMiss === -1 ? 'hour' : 'hours'} over what you can miss`}</p></div>`);
}

// ---------- drawing ----------
const quick = Object.values(V), still = quick.filter(v => v !== V.time && v !== V.fresh); let lapse = 0, whole = '', wholeAt = 0, sharp = 1, slow = 0, lastFrame = 0;
// The whole semester is unpicked back to this minute while we come close enough to see one class. It is one
// movement: how near we are follows from how many rings are left.
function approach(u, cam) {
  const t = clothTime(now()), time = t + (END - t) * u ** 2.6, s = target(); cam.time = time;
  if (!said.near || !s.plot || G.wide) return;
  const p = s.plot, e = (1 - u) ** 2.4, b = p.before || 1, n = p.rings.findIndex(r => r.end > time), i = n < 0 ? p.rings.length : n, prev = i ? p.rings[i - 1].end : t, k = Math.max(s.ring + 1, i + (n < 0 ? 0 : clamp((time - prev) / (p.rings[i].end - prev), 0, 1)));
  const f = k => (k >= b ? 1 : (k + CORE) / (b + CORE)), size = Math.exp(lerp(Math.log(G.stand.cw), Math.log(cam.cw * f(s.ring + 1)), e));
  const shape = lerp(G.stand.rh / G.stand.cw, cam.rh / cam.cw, e), cw = size / f(k);
  cam.X = lerp(G.stand.x + (p.col + .5) * G.stand.cw, cam.X, e); cam.Y = lerp(G.stand.y + (p.row + p.hours / 2) * G.stand.rh, cam.Y, e); cam.cw = cam.pitch = cw; cam.rh = cw * shape;
}
function camera() { const cam = { cw: Math.exp(V.cw.x), rh: Math.exp(V.rh.x), pitch: Math.exp(V.pitch.x), X: V.X.x, Y: V.Y.x, time: V.time.x }; if (V.u.x > 0) { if (view === 'pick') cam.time = lerp(END, sewFrom, V.u.x); else approach(V.u.x, cam); } return cam; }
let sewFrom = 0;
function sewAll(from, duration) { sewFrom = from; V.time.set(END); V.u.set(1); V.u.to(0, { duration }); } // from there to the last day of the semester
onDraw(() => {
  if (!G) return;
  if (lapse) { V.time.set(clothTime(now())); }
  const cam = camera();
  const { cw, rh, pitch, X, Y } = cam, z = cw / CW, moving = still.some(v => v.moving) || held || lapse;
  if (sewn && slot !== null && !held && !V.pitch.moving && !V.X.moving) { sewn = false; if (view === 'day') col = colOf(pages[page]); }
  if (col === 5 && !dated(view) && !held && !V.pitch.moving && !V.X.moving && pitch > G.W * .9) col = satCol(); // and back into the weekday it runs
  const c = col, L = pages[slot - 1], R = pages[slot + 1], s = target();
  const v = {
    z, cellH: rh / z, pitch: pitch / z, col: c, left: sewn || slot === null ? c - 1 : L ? colOf(L) : 9, right: sewn || slot === null ? c + 1 : R ? colOf(R) : 9,
    x: c * pitch / z + CW / 2 - (X - G.W / 2) / z, y: hold * rh / z - (Y - G.H / 2) / z, drift: weave - c * pitch / z,
    time: cam.time, light: [V.lx.x, V.ly.x, V.pool.x], slant: lean, flip: V.flip.x, plan: V.plan.x * (1 - V.flip.x),
    veil: V.veil.x, off: [V.o0.x, V.o1.x, V.o2.x, V.o3.x, V.o4.x, V.o5.x], focus: soloPlot >= 0 && V.solo.x > .002 ? [soloPlot, V.solo.x, view === 'one' && lens ? ring : -2] : [-5, 0, -2],
    pick: [...pick, V.pull.x], mark: [s.plot?.i ?? -1, s.ring, V.mark.x, V.light.x],
    fresh: V.fresh.x, dpr: Math.min(devicePixelRatio || 1, 2) * (moving ? sharp : 1), ss: moving || G.W * G.H > 6e5 && devicePixelRatio > 1.5 ? 1 : 2,
  };
  if (view === 'one' && ring >= 0) v.mark = [subject.i, ring, 1, V.light.x];
  // A phone that cannot keep up draws fewer pixels while things move, and all of them once they stand.
  const clock = performance.now(), gap = clock - lastFrame; lastFrame = clock;
  if (moving && gap < 200) { slow = gap > 25 ? slow + 1 : Math.max(0, slow - .5); if (slow > 5 && sharp > .6) { sharp *= .8; slow = 0; } }
  // When only the minutes pass, only the class that is on is sewn again: same light, same sharpness, a few threads.
  const sign = moving ? '' : [z, v.cellH, v.pitch, c, v.left, v.right, v.x, v.y, v.drift, ...v.light, v.flip, v.plan, v.veil, ...v.off, ...v.focus, ...v.pick, ...v.mark, sown, G.W, G.H].join(), jump = Math.abs(v.time - wholeAt);
  if (sign && sign === whole && jump < 40 && !(saturday() && dated(view))) { if (s.plot && (jump || V.fresh.moving)) cloth.draw({ ...v, clip: [X + (s.plot.col - c) * pitch - cw / 2, Y + (s.plot.row - hold) * rh, cw, rh * s.plot.hours] }, G.W, G.H); }
  else { cloth.draw(v, G.W, G.H); whole = sign; wholeAt = v.time; }
  // the words ride on the cloth
  const near1 = V.now.x, day = V.day.x, base = G.day.x + G.day.cw / 2;
  put($('now'), near1, view === 'now' ? 0 : 0, 0); put($('one'), V.one.x, 0, 0); put($('week'), V.week.x, 0, 0); put($('sheet'), V.sheet.x, 0, 0);
  $('label').style.opacity = clamp(V.week.x, 0, 1); $('off').style.opacity = clamp(V.week.x * 5 - 4, 0, 1); // the reasons are written once the cloth lies still
  $('thread').style.opacity = clamp(V.week.x - (G.names === G.week ? 0 : V.flip.x * 2), 0, 1);
  for (const [i, el] of shown) put(el, day, G.wide ? (i === page ? 0 : 1e4) : (sewn || slot === null ? 0 : X - base) + (i - (slot ?? leaf)) * Math.max(pitch, G.W), 0);
  const turn1 = sewn || slot === null || G.wide ? 0 : Math.abs(X - base) % Math.max(pitch, G.W), off = Math.min(turn1, Math.max(pitch, G.W) - turn1); const named = (view === 'day' || held ? 1 - clamp(off / 40, 0, 1) * clamp(V.day.x * 4 - 3, 0, 1) : 1) * (view === 'pick' ? 1 : clamp(1 - V.sheet.x * 2.5, 0, 1)); $('name').style.opacity = named; $('name').style.visibility = named < .01 ? 'hidden' : ''; // it steps aside while the days go past
  const f = V.flip.x; if (f > .01) { const r = G.names; $('read').style.transform = `translate3d(${(X - (c + .5) * cw - r.x).toFixed(2)}px,${(Y - hold * rh - r.y).toFixed(2)}px,0) scale(${(cw / r.cw).toFixed(4)},${(rh / r.rh).toFixed(4)})`; }
  if (f !== flipWas) { flipWas = f; $('read').style.opacity = clamp(f * 3.2 - 2.1, 0, 1); }
});
let flipWas = -1, lens = false, held = false, lean = [-.05, -.95];
const put = (el, alpha, x, y) => { const k = clamp(alpha, 0, 1); el.style.opacity = k.toFixed(3); el.style.visibility = k < .01 ? 'hidden' : ''; el.style.transform = `translate3d(${x.toFixed(2)}px,${y}px,0)`; };

// ---------- moving about ----------
function remember(v) { if (isPreview || window.parent !== window) return; if (v !== 'now' && history.state?.v === undefined) history.pushState({ v }, ''); }
addEventListener('popstate', () => { if (table && view !== 'now') acts.now(); });
function open(p, iso = null) { // one class, close enough to touch its rings
  if (p.block.undecided) return ask(p.block.elective, p.block);
  subject = p; const t = clothTime(now()); ring = iso ? p.rings.findIndex(r => r.iso === iso) : -1; if (ring < 0) { ring = p.rings.findLastIndex(r => r.start <= t); if (ring < 0) ring = 0; }
  from = view; go('one');
}
function flip(on, duration, delay = 0, snap = false) { if (on === turned && !snap) return; turned = on; if (G.wide) document.body.classList.toggle('turned', on); if (snap) V.flip.set(+on); else V.flip.to(+on, { duration, delay }); }
function turn(on) { if (G.wide) store.set({ namesWide: on }); else { names = on; store.set({ names }); document.body.classList.toggle('turned', on); } flip(on, 900); if (view === 'week' || wk.empty) go(view, { duration: 700 }); else write(); }
// A week along the thread.
function weekBy(d) { const mon = addDays(weekIso(), 7 * d), to = addDays(mon, TERM.swaps[addDays(mon, 5)] ? 5 : 4); if (mon < mondayOf(FIRST) || mon > LAST) return; buzz(4); const mine = mondayOf(a.iso > LAST ? TAUGHT : inTerm(a.iso)) === mon; seekDate(mine ? a.iso : to); byWeek = true; writeLabel(); }
let byWeek = false;
function seekDate(iso) { byWeek = false; scrub = iso === a.iso ? null : iso; V.time.to(iso === a.iso ? clothTime(now()) : clothTime(momentOf(iso, 1439)), { duration: 420 }); if (layWeek()) go(view, { duration: 420, keep: true }); else { plain(300); writeWeek(); writeLabel(); writeThread(); } }
const acts = {
  now: () => go('now', { to: home() }), today: () => go('day', { to: todayPage() }), tomorrow: () => go('day', { to: Math.min(pages.length - 1, todayPage() + 1) }),
  next: () => go('day', { to: Math.max(0, pages.findIndex(p => p.iso === a.nextIso)) }),
  week: () => { scrub = null; go('week', { to: todayPage() }); }, open: () => open(target().plot, a.current ? a.iso : a.nextIso), turn: () => turn(!turned),
  date: iso => { const i = pages.findIndex(p => iso >= p.iso && iso <= p.to); scrub = null; if (i >= 0) { go('day', { to: i }); V.time.to(clothTime(now()), { duration: 900 }); } },
  class: (k, el) => { const i = [...shown].find(([, x]) => x.contains(el))[0], p = pages[i], b = p.day.blocks[+k]; if (b.undecided) return ask(b.elective, b); open(plotOf(b), p.iso); },
  ring: d => { ring = clamp(ring + +d, 0, subject.rings.length - 1); lens = true; go('one', { duration: 420 }); },
  miss: () => {
    const r = subject.rings[ring], gone = missed.has(r.key); gone ? missed.delete(r.key) : missed.add(r.key); store.set({ missed: [...missed] });
    plant(garden(table, missed)); subject = plots[subject.i]; pick = [subject.i, ring]; V.pull.set(gone ? 1 : 0); V.pull.to(gone ? 0 : 1, { duration: 900 }); if (gone) glint(1200, 200); buzz(gone ? 10 : 6); lens = false; write();
  },
  sample: () => sheet('sample'), me: () => sheet('me'), ask: g => ask(g), picture: kind => picture(kind || 'cloth'),
  'today-week': () => { scrub = null; V.time.to(clothTime(now()), { duration: 700 }); go(view); },
  elect: v => { const [g, code] = v.split(':'); buzz(8); store.set({ [g]: code }); if (from === 'sheet') sheet('me'); else acts.now(); },
  calendar: () => addToCalendar(table), change: () => choosing(),
  moment: i => { trying = true; setMoment(MOMENTS[+i].t); V.time.set(clothTime(now())); acts.now(); }, real: () => { trying = false; goLive(); V.time.set(clothTime(now())); acts.now(); },
  digit: d => { picked = picked === d ? '' : d; if (picked) replant(`3Q${picked}1`); writePick(); }, section: d => settle(`3Q${picked}${d}`),
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; const [k, ...v] = b.dataset.act.split(':'); acts[k]?.(v.join(':'), b); });

// ---------- the quiet pages ----------
let panel = '', trying = false, asked = null;
function sheet(name) { panel = name; asked = null; from = name === 'me' ? 'sheet' : view; go('sheet'); $('sheet').scrollTop = 0; }
function ask(g, block = null) { if (view !== 'sheet') from = view; panel = 'ask'; asked = { g, block: block || a.current?.undecided && a.current.elective === g && a.current || a.next?.undecided && a.next.elective === g && a.next || null }; go('sheet'); $('sheet').scrollTop = 0; }
function writeSheet() {
  if (view === 'pick') return writePick(); if (view !== 'sheet') return;
  $('sheet').className = panel;
  html($('sheet'), panel === 'me' ? meSheet(table, table.courses(now(), missed), c => plots.find(p => (p.block.base || `?${p.block.elective}`) === c.id)?.motif ?? 0) : panel === 'ask' ? askSheet(asked.g, asked.block, table.who[asked.g]) : sampleSheet(trying));
}
async function picture(kind) { const { paint } = await import('./picture.js'); buzz(6); return shareCanvas(await paint(kind, { table, plots, missed, t: now(), createCloth }), `${table.who.section}-${kind}.png`); }

// ---------- choosing a section ----------
let picked = '';
function choosing() { picked = ''; go('pick', { snap: true }); sewAll(clothTime(now()), 1500); V.veil.set(1); V.veil.to(0, { duration: 420 }); }
function writePick() {
  $('sheet').className = 'pick';
  const digits = (n, act) => Array.from({ length: n }, (_, i) => button(`${act}:${i + 1}`, i + 1, ` aria-label="${act === 'digit' ? `3Q${i + 1}` : `3Q${picked}${i + 1}`}"`)).join('');
  html($('sheet'), `<p class="what">Which section are you in?</p><p class="place">3Q${picked ? `<button data-act="digit:${picked}" aria-label="3Q${picked}, change">${picked}</button>` : ''}</p><div class="digits">${picked ? digits(5, 'section') : digits(3, 'digit')}</div>`);
}
function replant(section) { demo({ ...DEMO, section, PE: '', GE: '' }); plant(garden(demoTable, new Set())); go('pick', { snap: true }); }
function settle(section) { buzz(10); const same = store.get('section') === section; if (!same) { missed = new Set(); store.set({ section, missed: [] }); } learn(); page = home(); shown.forEach(el => el.remove()); shown.clear(); arrive(1500); }
function arrive(duration) { V.time.set(clothTime(now())); go('now', { snap: true }); V.now.set(0); V.sheet.set(1); V.now.to(1, { duration: 380, delay: 120 }); V.sheet.to(0, { duration: 260 }); unpick(duration, 60); }
function unpick(duration, delay) { glint(900, delay + duration * .6); const solo = V.solo.target, plan = V.plan.target, mark = V.mark.target; V.u.set(1); V.u.to(0, { duration, delay }); V.solo.set(0); V.solo.to(solo, { duration: duration * .2, delay: delay + 40 }); V.plan.set(0); V.plan.to(plan, { duration, delay: delay + duration * .3 }); V.mark.set(0); V.mark.to(mark, { duration: 500, delay: delay + duration * .55 }); }

// ---------- the finger ----------
let A = null, B = null, key = '';
const keyOf = s => `${s.view}/${s.to ?? ''}`;
gestures($('stage'), {
  get wide() { return G.wide; }, get H() { return G.H; }, get W() { return G.W; },
  turnTo(way) { if (view === 'now' && !said.near) { const t = todayPage(); return pages[t + way] ? { view: 'day', to: t + way } : null; } if (view !== 'now' && view !== 'day') return null; const to = (slot ?? page) + (view === 'now' && slot !== todayPage() && way > 0 ? 0 : way); return pages[to] ? { view: 'day', to, way: Math.sign(to - slot) } : null; },
  stepBack(way) {
    if (view === 'now') return way > 0 ? { view: 'day', to: todayPage() } : null;
    if (view === 'day') return way > 0 ? { view: 'week', to: page } : page === todayPage() ? { view: 'now', to: page } : null;
    if (view === 'one') return { view: from === 'one' ? 'now' : from, to: page };
    if (view === 'week') return way < 0 ? { view: 'day', to: page } : null;
    return null;
  },
  // Stand anywhere between here and there.
  between(s) {
    if (!held) { seize(); held = true; A = Object.fromEntries(KEYS.map(k => [k, V[k].x])); key = ''; }
    if ('edge' in s) { const r = rubber(s.f * G.W, G.W) * .5; V.X.set(A.X - s.edge * r); for (const k of KEYS) if (k !== 'X') V[k].set(A[k]); B = null; key = ''; return; }
    if (keyOf(s) !== key) {
      key = keyOf(s); const t = places(s.view, s.to), k = along(t, s.way); if (slot === null || t.page === null) sewn = true;
      B = { ...t, X: t.X - k * Math.exp(t.pitch), Y: t.Y + (hold - t.at) * Math.exp(t.rh) };
      if (s.view === 'day') { const keep = page; page = s.to; writeDays(); page = keep; }
    }
    const f = Math.min(1, s.f); for (const k of KEYS) { const e = ALPHA.has(k) ? (B[k] > A[k] ? clamp(f * 1.6 - .6, 0, 1) : clamp(f * 2.2, 0, 1)) : f; V[k].set(lerp(A[k], B[k], e)); }
  },
  release(s, rate) {
    held = false; if (s && B) { const speed = Object.fromEntries(KEYS.map(k => [k, ALPHA.has(k) ? 0 : (B[k] - A[k]) * rate])); scrub = null; buzz(4); go(s.view, { to: s.to, way: s.way, duration: 440, speed }); }
    else go(view, { duration: 400 });
    A = B = null; key = '';
  },
  grab(x, y) {
    if (view === 'one') { const r = ringAt(x, y); if (r !== null) { lens = true; choose(r); return true; } return false; }
    if (view === 'week' || G.wide) { const p = under(x, y); if (p === undefined) return false; feel(p); return true; }
    return false;
  },
  touch(x, y) { if (x === null) { feel(null); return; } if (view === 'one') { const r = ringAt(x, y); if (r !== null) choose(r); } else { const p = under(x, y); feel(p || null); } },
  lift(ok) { if (view === 'one') return; const p = touched, d = wk?.days[touchedOn]; feel(null); if (ok && p) open(p, d?.iso); },
  flick(x, y) {
    if (view === 'one') return x ? acts.ring(x) : this.leave(this.stepBack(y)); if (view !== 'week') return;
    if (x) weekBy(x); else this.leave(this.stepBack(y));
  },
  leave(s) { if (s) { scrub = null; go(s.view, { to: s.to }); } },
  hover(x, y) { if (x === null || view === 'one') { feel(null); return; } if (G.wide) feel(under(x, y) || null); },
  tap(x, y) { if (view === 'now' && said.near && !G.wide && y < G.words.y) open(target().plot, a.current ? a.iso : a.nextIso); },
});
{ const th = $('thread'), to = e => { const r = th.getBoundingClientRect(), n = +$('when').max; seekDate(addDays(FIRST, Math.round(clamp((e.clientX - r.left) / r.width, 0, 1) * Math.ceil((n + 1) / 7) * 7 - .5) > n ? n : Math.max(0, Math.round(clamp((e.clientX - r.left) / r.width, 0, 1) * Math.ceil((n + 1) / 7) * 7 - .5)))); };
  th.addEventListener('pointerdown', e => { e.stopPropagation(); th.setPointerCapture(e.pointerId); to(e); }); th.addEventListener('pointermove', e => { if (th.hasPointerCapture(e.pointerId)) to(e); });
  $('when').addEventListener('input', e => seekDate(addDays(FIRST, +e.target.value))); }
addEventListener('keydown', e => {
  if (e.target.matches?.('input') || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key;
  if (k === 'Escape') { if (view === 'sheet' && panel === 'ask' && from === 'sheet') sheet('me'); else if (table) acts.now(); }
  else if (k === 'ArrowLeft' || k === 'ArrowRight') { const d = k === 'ArrowRight' ? 1 : -1; if (view === 'one') acts.ring(d); else if (view === 'week') weekBy(d); else if (view === 'day' || view === 'now') { const to = (G.wide || view === 'day' ? page : slot ?? page) + d; if (pages[to]) go('day', { to }); } }
  else if (k === 'ArrowUp' || k === 'ArrowDown') { if (G.wide || view === 'sheet' || view === 'pick') return; const o = ['now', 'day', 'week'], i = o.indexOf(view) + (k === 'ArrowDown' ? 1 : -1); if (view !== 'one' && o[i]) go(o[i], { to: o[i] === 'now' ? home() : page }); }
  else return; e.preventDefault();
});
const under = (x, y) => { const r = turned ? G.names : G.week, c = Math.floor((x - r.x) / r.cw), w = Math.floor((y - r.y) / r.rh); over = c; return !wk || c < 0 || c >= G.n || w < 0 || w >= rows ? undefined : plotAt(plots, wk.days[c].src, w); }; // nothing to take hold of on a day off
function feel(p) { if (p === touched && (!p || over === touchedOn)) return; touched = p; touchedOn = over; if (p) soloPlot = p.i; V.solo.to(p ? .6 : 0, { duration: 280 }); writeLabel(); }
function ringAt(x, y) {
  const cw = Math.exp(V.cw.x), rh = Math.exp(V.rh.x), p = subject, n = Math.abs(x - V.X.x) / (cw / 2), m = Math.abs(y - V.Y.x) / (rh * p.hours / 2), q = n + m;
  if (n > 1 || m > 1) return null; const b = p.before || 1, k = q < 1 ? q * (b + CORE) - CORE : b + (q - 1) * Math.max(1, p.rings.length - p.before);
  return k >= p.rings.length ? null : clamp(Math.floor(k), 0, p.rings.length - 1);
}
function choose(r) { if (r === ring) return; ring = r; buzz(3); writeOne(); redraw(); }

// ---------- the clock ----------
let beat = 0, quickly = 0;
function tick(reason) {
  const w = performance.now(); quickly = w - beat < 900 ? quickly + 1 : 0; beat = w; const fast = quickly > 2;
  if (reason === 'student') { if (who() === known) return; learn(); page = home(); shown.forEach(el => el.remove()); shown.clear(); if (view === 'pick') return; go(view === 'sheet' ? 'sheet' : 'now'); return; }
  const wasIso = a.iso, wasSubject = target().plot?.i; look(); if (view === 'pick') return;
  if (fast && !lapse) { lapse = 1; loop(); }
  if (!lapse && !scrub) { V.time.to(clothTime(now()), { duration: 1500 }); glint(1900); }
  if (a.iso !== wasIso) { pages = pagesOf(table || demoTable, a.iso); shown.forEach(el => el.remove()); shown.clear(); if (view !== 'sheet') page = clamp(home(), 0, pages.length - 1); }
  if (view === 'now' && (target().plot?.i !== wasSubject || a.iso !== wasIso)) go('now', { to: home(), duration: fast ? 380 : 900 }); else write();
}
// Floss that has just been pulled through catches the light, then lies down with the rest.
function glint(duration, delay = 0) { V.fresh.set(1); V.fresh.to(0, { duration, delay }); }
function loop() { if (!lapse) return; if (performance.now() - beat > 1500) { lapse = 0; V.time.set(clothTime(now())); return; } redraw(); requestAnimationFrame(loop); }
onChange(tick);

// ---------- start ----------
learn(); measure(); page = home(); layWeek(!table);
addEventListener('resize', () => { if (G && G.W === innerWidth && G.H === innerHeight) return; measure(); shown.forEach(el => { el.__s = null; }); go(view, { snap: true, keep: true }); });
cloth.onrestore = () => { whole = ''; redraw(); };
// The words are on the page before the cloth is ready; the opening begins with its first thread.
go(table ? 'now' : 'pick', { snap: true }); V.time.set(table ? clothTime(now()) : END);
cloth.begun.then(() => opening(visit => {
  whole = '';
  V.pull.set(0); page = home();
  if (!table) { view = 'pick'; go('pick', { snap: true }); sewAll(0, 1400); return; }
  V.time.set(clothTime(now()));
  if (visit === 'first') { go('now', { snap: true }); unpick(1350, 180); return; }
  go('now', { snap: true });
  const t = clothTime(now()), last = lastLook(); V.time.set(Math.min(t, last)); V.time.to(t, { duration: 620 }); glint(900, 260); V.lx.set(V.lx.target + 150); V.lx.to(V.lx.target - 150, { duration: 680 });
}));
// When this phone last showed the cloth, so that a return can sew the minutes in between.
function lastLook() { const t = clothTime(now()); if (isPreview) return t - 45; let l = 0; try { l = +localStorage.getItem('bagh-seen') || 0; } catch { /* private mode */ } return l ? clothTime(l) : t - 45; }
const noteLook = () => { if (!isPreview && isLive()) try { localStorage.setItem('bagh-seen', now()); } catch { /* private mode */ } };
document.addEventListener('visibilitychange', () => { if (document.hidden) noteLook(); }); addEventListener('pagehide', noteLook);
