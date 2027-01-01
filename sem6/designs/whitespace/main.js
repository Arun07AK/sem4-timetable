import { me, now, onChange, store, isLive, TERM, buzz, mondayOf, addDays, daysBetween, weekdayOf, SLOT_START, reducedMotion } from '../../core/app.js';
import { value, onDraw, redraw, opening, drag, project, rubber } from '../../core/motion.js';
import { View, layout, edges, dodge, laneX } from './view.js';
import { INKS, tint } from './inks.js';
import { forget, widthOf, CAP } from './type.js';
import { friends, setOn, readLink, together, closed, endOf, lastMinute, saved } from './people.js';
import { pagesOf, pageAt, scene, weeksOf, time, list, LETTERS, pageTitle, friendly } from './days.js';
import * as panels from './panels.js';
import { startPicker } from './first.js';

const $ = s => document.querySelector(s), stage = $('#stage'), view = new View($('#ink')), hits = $('#hits'), names = $('#names'), say = $('#say');
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), EASE = { duration: 520, bounce: 0 };

// ---------- what is on the page ----------
const p = value(0, .0005), z = value(0, .0005), wk = value(0, .0005), T = value(0, .002);
const cE = value(0, .3), cN = value(0, .3), here = value(1, .003), fresh = value(1, .003), wash = value(0, .003), cover = value(0, .3), intro = value(1, .003), shared = value(1, .003);
const press = value(0, .01), shift = { here: value(0), note: value(0), unit: value(0) };
const m = { intro: 1, cover: 0, z: 0, p: 0, wk: 0, col: 0, tone: 1, feet: [], corner: [], still: true, figure: '', was: '', hereFoot: false, onWas: [], onIs: [], press: { what: '', k: 0 }, paper: '#ffffff', here, fresh, shared, shift: { here: 0, note: 0, unit: 0 } };
let L = null, level = 0, table = null, flipKey = '', fast = false, pace = { n: 0, at: 0 }, target = { E: 0, N: 0 }, ready = false;
export const model = m;
export const isWide = () => L?.wide;

const dayMinute = t => ((t + 198e5) % 864e5) / 6e4;
function compute() { // after the student, the friends or the size of the screen changed
  table = me(); m.table = table; m.ink = INKS[store.get('ink', 'petrol')] || INKS.petrol;
  document.documentElement.style.setProperty('--ink', m.ink.ink); document.documentElement.style.setProperty('--text', m.ink.text); document.documentElement.style.setProperty('--deep', m.ink.deep);
  if (!table) return;
  m.friends = friends(m.ink); m.sample = TERM.sample?.short || ''; m.imprint = `${table.who.section}, ${TERM.name}`;
  const cs = getComputedStyle(stage), st = parseFloat(cs.paddingTop) || 0, sb = parseFloat(cs.paddingBottom) || 0, W = stage.clientWidth, H = stage.clientHeight;
  L = m.L = layout(W, H, st, sb, { last: lastMinute([table, ...m.friends.map(f => f.table)]), friends: m.friends.length });
  view.size(W, H, Math.min(devicePixelRatio || 1, 3));
  m.onIs = m.friends.filter(f => f.on); if (!m.onWas) m.onWas = m.onIs;
  cache.clear(); m.weeks = weeksOf(table); moment(true);
}
const cache = new Map(), memo = (k, fn) => { if (!cache.has(k)) cache.set(k, fn()); return cache.get(k); };
const idOf = on => on.map(f => f.name + f.section + f.PE + f.GE).join();
m.baysOf = (iso, on) => memo('b' + iso + idOf(on), () => together([table, ...on.map(f => f.table)], iso).map(b => ({ ...b, s: b.mins < 60 ? String(b.mins) : `${Math.floor(b.mins / 60)}h${b.mins % 60 ? ' ' + String(b.mins % 60).padStart(2, '0') : ''}` })));
m.closedOf = (iso, on) => memo('c' + iso + idOf(on), () => closed(table, on, iso, m.baysOf(iso, on)).map(g => ({ ...g, s: `${list(g.busy)} ${g.busy.length > 1 ? 'have' : 'has'} class` })));
m.groupEnd = iso => endOf([table, ...m.onIs.map(f => f.table)], iso);

// ---------- this moment ----------
function moment(quiet) {
  const t = now(), sc = scene(table, t, m.friends), was = m.today, iso = sc.iso;
  m.scene = sc;
  if (m.iso !== iso || quiet) {
    m.iso = iso; m.pages = pagesOf(table, iso); m.today = m.pages[pageAt(m.pages, iso)];
    if (!was) { p.set(m.today.i); wk.set(weekOf(iso)); } else if (Math.abs(p.target - was.i) < .01) p.set(m.today.i);
  }
  if (!fast) { const x = sc.minute; if (quiet || Math.abs(x - T.target) > 3 || x < T.target) T.set(x); else T.to(x, { duration: 1100, bounce: 0 }); }
  const e = edges(L.N, sc, fast ? sc.minute : T.target); target = e;
  if (quiet && ready) { cE.set(0); cN.set(0); }
  if (sc.figure !== m.figure) { if (quiet || fast || !m.figure) m.was = sc.figure; else { const turn = `${sc.a.phase}|${sc.iso}|${sc.current?.id}|${sc.next?.iso}${sc.next?.block.id}` !== flipKey; m.turning = turn; m.was = m.figure; fresh.set(0).to(1, { duration: turn ? 1000 : 420, bounce: 0 }); } m.figure = sc.figure; }
  const key = `${sc.a.phase}|${sc.iso}|${sc.current?.id}|${sc.next?.iso}${sc.next?.block.id}`;
  if (flipKey && key !== flipKey && !quiet) flip(sc, e); flipKey = key;
  const N = L.N; for (const [k, y] of [['here', N.hy + N.subGap], ['note', N.hy + N.subGap * 2], ['unit', N.unitY]]) { const d = dodge(y, N.sub, e); if (quiet) shift[k].set(d); else if (fast || Math.abs(d - shift[k].target) > 12) shift[k].to(d, { duration: fast ? 160 : 320, bounce: 0 }); else if (d !== shift[k].target) shift[k].to(d, { duration: 1100, bounce: 0 }); }
  document.querySelector('meta[name=theme-color]').content = sc.ends != null && level === 0 && !L.wide ? m.ink.ink : '#ffffff';
  if (fast && performance.now() - lately < 500) return; lately = performance.now(); speak(); sync(); redraw();
}
let lately = 0;
// One class gives way to the next, or to free time.
function flip(sc, e) {
  m.still = false; const q = fast ? .3 : 1, d = { duration: 1000 * q, bounce: 0 }, h = L.N.h, jump = !fast && Math.abs(sc.minute - T.target) > 3;
  if (jump) { curtain('return'); return; }
  if (sc.ends != null) {
    if (e.joined || e.N > h) { cE.set(h - e.E).to(0, d); cN.set(e.joined ? h - e.E : 0).to(0, d); } else { cE.set(h - e.E).to(0, d); cN.set(h - e.N).to(0, d); }
    m.hereFoot = true; here.set(0).to(1, { duration: 760 * q, bounce: 0 }); wash.set(wasJoined ? 1 : 0).to(0, { duration: 600 * q });
  } else { m.hereFoot = false; here.set(0).to(1, { duration: 500 * q, bounce: 0, delay: 80 * q }); cE.set(0); const was = m.edge?.N ?? e.N; cN.set(clamp(was - e.N, -h, h)).to(0, d); }
}
let wasJoined = false;

// ---------- the opening ----------
// The page starts as solid ink with the answer printed on it. Then the ink lifts, like a blind, to where the time is,
// and the white opens to exactly the size of your free time. Friends’ films slide into register around it.
let picked = false; const OFF = 70;
function curtain(visit) {
  const e = target, h = L.N.h, first = visit === 'first', hand = picked ? 300 : first ? 60 : 0, d = { duration: first ? 920 : 500, bounce: 0, delay: hand }; picked = false;
  m.hereFoot = false; here.set(1); fresh.set(1); wash.set(0); intro.set(1);
  if (hand > 100) intro.set(0).to(1, { duration: 320, bounce: 0, delay: 130 });
  const from = e.joined ? h : Math.min(e.N, h);
  m.still = true; m.was = m.figure = m.scene.figure;
  cE.set(from - e.E).to(e.E > 0 ? 0 : -OFF, d); cN.set(e.joined ? from - e.N : 0).to(0, d); if (L.wide) cover.set(h).to(-OFF, d); else cover.set(-OFF);
  m.friends.forEach((f, i) => { if (!f.on) { f.film.set(0); return; } f.film.set(0).to(1, { duration: first ? 860 : 460, bounce: 0, delay: hand + (first ? 240 : 70) + i * (first ? 90 : 50) }); });
}

// The gallery can run the clock at many times its speed. Then the page follows it frame by frame.
function beat() {
  const t = now(), P = performance.now(), dP = P - pace.at; if (dP < 12) { if (fast) requestAnimationFrame(beat); return; }
  const r = (t - pace.n) / dP, was = fast; if (pace.at) fast = r > 4 && r < 1e6 && !isLive(); pace = { n: t, at: P };
  if (fast) { if (Math.floor(dayMinute(t)) !== Math.floor(m.scene.minute) || Math.abs(t - m.scene.a.t) > 6e4) moment(); redraw(); requestAnimationFrame(beat); } else if (was) { T.set(m.scene.minute); moment(true); }
}

// After nine at night the paper loses its glare, and gets it back with the morning.
const paperAt = q => { const k = q > 720 ? clamp((q - 1230) / 90, 0, 1) : 1 - clamp((q - 360) / 60, 0, 1); return k ? tint(m.ink.ink, .13 * k) : '#ffffff'; };

// ---------- drawing ----------
onDraw(() => {
  if (!table || !L) return;
  m.T = fast ? dayMinute(now()) : T.x; m.paper = paperAt(dayMinute(now())); m.z = L.wide ? 0 : z.x; m.p = p.x; m.wk = wk.x; m.wash = wash.x; m.cover = L.wide ? cover.x : 0; m.intro = intro.x; m.press.k = press.x;
  const e = edges(L.N, m.scene, m.T); wasJoined = !!e.joined; m.edge = { E: e.E + cE.x, N: e.N + cN.x };
  for (const k in shift) m.shift[k] = shift[k].x;
  const zv = L.wide ? z.x : z.x < 1 ? z.x + (1 - z.x) * Math.min(1, Math.abs(m.p - m.today.i)) : z.x; if (L.wide) m.z = z.x;
  corners(zv); feet(zv);
  view.draw(m);
  names.style.opacity = L.wide ? (m.cover > L.H - 60 ? 0 : 1) * clamp((2.6 - zv) * 2.5, 0, 1) : clamp((zv - .5) * 2.4, 0, 1) * clamp((2.6 - zv) * 2.5, 0, 1);
});
const wordDay = () => (table.day(m.iso).blocks.length ? 'Day' : m.scene.next ? friendly(m.scene.next.iso) : 'Semester');
// Which words stand in the corner at each distance, from the right: [word, where it goes].
const ways = lv => (L.wide ? (lv === 3 ? [['Week', 'level:2']] : [['Semester', 'level:3'], ...(Math.round(wk.target) !== weekOf(m.iso) ? [['This week', 'home']] : [])])
  : lv === 0 ? [[wordDay(), 'closer']] : lv === 1 ? [['Week', 'level:2'], ['Now', 'level:0']] : lv === 2 ? [['Semester', 'level:3'], ['Day', 'level:1']] : [['Week', 'level:2']]);
const place = lv => { let x = L.W - (L.wide ? L.K.M : L.M); const y = L.wide ? L.K.title : lv === 0 ? L.N.hy - (L.N.room - L.cornerSize) * CAP : L.D.title; // level with the top of the room, well clear of “till”
  return ways(lv).map(([s, go]) => { const w = widthOf(s, L.cornerSize, 500), o = { s, go, x, y, w }; x -= w + (L.W < 350 ? 16 : 22); return o; }); };
function corners(zv) { m.corner = []; for (let lv = Math.max(L.wide ? 2 : 0, Math.floor(zv)); lv <= Math.min(3, Math.ceil(zv)); lv++) { const a = clamp(1 - Math.abs(zv - lv) * 2.4, 0, 1); if (a > .01) for (const k of place(lv)) m.corner.push({ ...k, a }); } }
function feet(zv) {
  const a = L.wide ? clamp((2.6 - zv) * 2.5, 0, 1) : clamp((zv - .5) * 2.4, 0, 1) * clamp((2.5 - zv) * 2.5, 0, 1), y = L.H - L.sb - (L.low ? 50 : 58);
  m.feet = a < .01 ? [] : L.wide ? m.friends.map((f, i) => ({ x: L.K.x + L.K.M + 92 + i * 104, y: L.H - (L.low ? 48 : 54), w: 10 + 78 * f.film.x, colour: f.colour, a })) : m.friends.map((f, i) => { const x = laneX(L.D.ink, L.W, i + 1, L.lanes), w = (L.W - L.D.ink) / L.lanes; return { x, y, w: 10 + (w - 18) * f.film.x, colour: f.colour, a }; });
}

// ---------- moving about ----------
const weekOf = iso => { const wd = weekdayOf(iso), d = wd === 6 && !table.day(iso).blocks.length ? addDays(iso, 2) : wd === 0 ? addDays(iso, 1) : iso; const i = m.weeks.findIndex(w => d <= w.to); return i < 0 ? m.weeks.length - 1 : i; };
const colOf = iso => { const k = (weekdayOf(iso) + 6) % 7; return k > 4 ? (table.day(iso).blocks.length ? 5 : -1) : k; };
const page = () => m.pages[clamp(Math.round(p.target), 0, m.pages.length - 1)];
const pageIso = () => { const g = page(); return g.from <= m.iso && g.to >= m.iso ? m.iso : g.from; };
export function go(lv, opts = {}) {
  lv = clamp(lv, L.wide ? 2 : 0, 3); const d = { ...EASE, ...opts };
  if (!L.wide) {
    if (lv === 0) { if (z.x < .02 || z.x > 1.02 || Math.abs(p.x - m.today.i) < .01) p.set(m.today.i); else p.to(m.today.i, d); }
    if (lv >= 2 && level < 2) { if (z.x < 1 && page() !== m.today) z.set(1); wk.set(weekOf(pageIso())); m.col = colOf(pageIso()); }
  }
  if (lv !== level) buzz(6); level = lv; z.to(lv, d); after_();
}
export function goDay(iso, opts) {
  const i = pageAt(m.pages, iso); if (L.wide) { wk.to(weekOf(iso), EASE); if (level === 3) go(2); return; }
  if (level >= 2) { wk.set(weekOf(iso)); m.col = colOf(iso); p.set(i); go(1, opts); }
  else { if (level === 0 && i !== m.today.i) { if (Math.abs(i - p.x) > 1.5) p.set(i - Math.sign(i - p.x)); p.to(i, { ...EASE, ...opts }); } else { if (Math.abs(i - p.x) > 1.5) p.set(i - Math.sign(i - p.x)); p.to(i, { ...EASE, ...opts }); } after_(); }
}
// A page beside now already stands at the distance of a day.
const stand = () => (level === 0 && !L.wide && page() !== m.today ? 1 : level);
// One step back from now. On a day without classes the nearest day worth seeing is the next one that has some.
const further = () => (table.day(m.iso).blocks.length ? go(1) : m.scene.next ? goDay(m.scene.next.iso) : go(3));
const back = () => (stand() === 0 && !L.wide ? further() : go(stand() + 1));
function turn(n, opts) { // one page or one week on
  if (level >= 2) { if (level === 3) return; wk.to(clamp(Math.round(wk.target) + n, 0, m.weeks.length - 1), { ...EASE, ...opts }); }
  else p.to(clamp(Math.round(p.target) + n, 0, m.pages.length - 1), { ...EASE, ...opts });
  after_();
}
function after_() { speak(); sync(); trail(); redraw(); document.querySelector('meta[name=theme-color]').content = m.scene.ends != null && level === 0 && !L.wide && page() === m.today ? m.ink.ink : m.paper; }
// The phone’s back button steps closer instead of leaving.
// Beside now a wide screen shows this week, or the whole semester when this week has no classes at all.
const base = () => (m.weeks[weekOf(m.iso)].any ? 2 : 3);
const framed = window.parent !== window; let pushed = false;
const away = () => panels.isOpen() || (!L?.wide && (level > 0 || page() !== m.today)) || (L?.wide && level !== base());
export function trail() { if (framed || !ready) return; if (away() && !pushed) { pushed = true; history.pushState({ away: 1 }, ''); } }
addEventListener('popstate', () => { pushed = false; if (panels.isOpen()) panels.close(); else if (away()) home(); trail(); });
export function home() { if (L.wide) { wk.to(weekOf(m.iso), EASE); go(base()); } else go(0); }

// One finger: along is time, up and down is distance. It follows the hand and keeps its speed when let go.
let axis = null, from = null;
drag(stage, {
  start: i => { if (!table || panels.isOpen() || i.e.target.closest('#names button')) return false; axis = null; },
  move: i => {
    if (!axis) { axis = Math.abs(i.dx) > Math.abs(i.dy) * 1.1 ? 'x' : 'y'; from = axis === 'x' ? { v: level >= 2 ? wk.x : p.x, at: Math.round(level >= 2 ? wk.target : p.target), dx: i.dx } : { v: z.x, at: level, dy: i.dy }; if (axis === 'y' && !L.wide && level < 2) { if (z.x < 1 && page() !== m.today) z.set(1), from.v = 1, from.at = 1, level = 1; wk.set(weekOf(pageIso())); m.col = colOf(pageIso()); } }
    const ends = (x, a, b, s) => (x < a ? a + rubber(x - a, s) : x > b ? b + rubber(x - b, s) : x);
    if (axis === 'x') { if (level === 3) return; const v = level >= 2 ? wk : p, W = level >= 2 ? L.K.w : L.W; v.set(ends(from.v - (i.dx - from.dx) / W, 0, (level >= 2 ? m.weeks : m.pages).length - 1, .5)); }
    else z.set(ends(from.v - (i.dy - from.dy) / (L.H * .46), L.wide ? 2 : 0, 3, .35));
  },
  end: i => {
    if (!axis) return; const done = axis; axis = null; stage.dataset.moved = '1'; setTimeout(() => delete stage.dataset.moved, 0);
    if (done === 'x') { if (level === 3) return; const v = level >= 2 ? wk : p, W = level >= 2 ? L.K.w : L.W, speed = -i.vx / W, to = clamp(Math.round(v.x + project(0, speed, .992)), from.at - 1, from.at + 1); v.to(clamp(to, 0, (level >= 2 ? m.weeks : m.pages).length - 1), { duration: 440, bounce: 0, velocity: speed }); if (to !== from.at) buzz(6); after_(); }
    else { const speed = -i.vy / (L.H * .46); go(clamp(Math.round(z.x + project(0, speed, .992)), from.at - 1, from.at + 1), { duration: 460, velocity: speed }); }
  },
});
// Two fingers: pinch to step back, spread to come closer.
const touches = new Map(); let pinch = null;
stage.addEventListener('pointerdown', e => { touches.set(e.pointerId, e); if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); } });
stage.addEventListener('pointermove', e => { if (!touches.has(e.pointerId)) return; touches.set(e.pointerId, e); if (pinch && touches.size === 2) { const [a, b] = [...touches.values()], k = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinch; if (k < .72 || k > 1.4) { pinch = null; k < 1 ? back() : go(stand() - 1); } } });
for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, e => { touches.delete(e.pointerId); pinch = null; });
let wheel = 0; stage.addEventListener('wheel', e => { e.preventDefault(); if (!table || panels.isOpen() || performance.now() < wheel) return; if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { if (Math.abs(e.deltaX) < 12) return; turn(Math.sign(e.deltaX)); } else { if (Math.abs(e.deltaY) < 12) return; e.deltaY > 0 ? back() : go(stand() - 1); } wheel = performance.now() + 460; }, { passive: false });

addEventListener('keydown', e => {
  if (!table || e.metaKey || e.ctrlKey || e.altKey || /INPUT/.test(e.target.tagName)) return;
  if (e.key === 'Escape') { if (panels.isOpen()) panels.close(); else if (level > (L.wide ? 2 : 0) && level !== (L.wide ? base() : 0)) go(level - 1); else home(); return; }
  if (panels.isOpen()) return;
  const k = { ArrowRight: () => turn(1), ArrowLeft: () => turn(-1), ArrowUp: back, ArrowDown: () => go(stand() - 1), n: home, t: home, s: () => go(level === 3 ? 2 : 3), y: () => panels.you() }[e.key] || (/^[1-4]$/.test(e.key) && (() => toggle(m.friends[+e.key - 1])));
  if (k) { e.preventDefault(); k(); }
});

// ---------- films ----------
export function toggle(f, on = !f?.on, opts = {}) {
  if (!f) return; m.onWas = m.friends.filter(x => x.on); setOn(f.name, on);
  const g = m.friends.find(x => x.name === f.name); g.film.to(on ? 1 : 0, { duration: on ? 620 : 480, bounce: 0, ...opts }); shared.set(0).to(1, { duration: 620, bounce: 0, delay: on ? 0 : 90 }); buzz(8);
}
// A name too long for its lane is cut like a nickname: Siddharth, Siddh.
const nick = (s, w, size) => { while (s.length > 2 && widthOf(s, size, 500) > w) s = s.slice(0, -1); return s.trim(); };
function nameRow() {
  const wide = L.wide, lanes = L.lanes, btn = (cls, text, left, width, label, extra = '') => `<button class="${cls}" style="font-size:${width < 54 ? 14 : 16}px;left:${left}px;width:${width}px" ${extra} aria-label="${label}">${text}</button>`;
  const x0 = wide ? L.K.x + L.K.M : L.M;
  names.innerHTML = btn('you', 'You', x0 - 10, 74, `You, section ${table.who.section}. Change section, electives and ink`)
    + (m.friends.length ? m.friends.map((f, i) => { const x = wide ? x0 + 92 + i * 104 : laneX(L.D.ink, L.W, i + 1, lanes), w = wide ? 96 : (L.W - L.D.ink) / lanes; return btn('friend', nick(f.name, w - 4, w < 54 ? 14 : 16).replace(/[<&]/g, ''), x, w, `${f.name}’s classes`, `data-f="${i}" aria-pressed="${!!f.on}"`); }).join('') : btn('invite', 'Add a friend', wide ? x0 + 92 - 10 : L.D.ink - 10, 140, 'Add a friend'));
}
names.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.dataset.moved) return; if (b.className === 'you') panels.you(); else if (b.className === 'invite') panels.addFriend(); else toggle(m.friends[b.dataset.f]); });
// Pull a friend’s film over the page by their name.
let held = null;
drag(names, {
  start: i => { const b = i.e.target.closest('.friend'); if (!b) return false; held = { f: m.friends[b.dataset.f], b }; held.from = held.f.film.x; },
  move: i => { const f = held.f, w = L.wide ? 160 : L.W - laneX(L.D.ink, L.W, f.i + 1, L.lanes); const k = held.from - i.dx / w; f.film.set(k > 1 ? 1 + rubber(k - 1, .25) : Math.max(0, k)); const on = f.film.x > .5; if (on !== !!m.friends[f.i].on) { m.onWas = m.friends.filter(x => x.on); setOn(f.name, on); shared.set(0).to(1, { duration: 560, bounce: 0 }); buzz(6); } },
  end: i => { const f = m.friends[held.f.i], b = held.b; if (!i.moved) return; for (const x of names.children) x.dataset.moved = 1; setTimeout(() => { for (const x of names.children) delete x.dataset.moved; }, 0); const w = L.wide ? 160 : L.W - laneX(L.D.ink, L.W, f.i + 1, L.lanes), k = f.film.x - i.vx / w * .12, on = k > .5; if (on !== !!f.on) toggle(f, on, { velocity: -i.vx / w }); else f.film.to(on ? 1 : 0, { duration: 420, bounce: 0, velocity: -i.vx / w }); },
});

// ---------- hands, keyboards and screen readers ----------
// Real buttons lie over the picture wherever it can be pressed.
let hitKey = '';
function sync() {
  if (!L || !table) return; const out = [], W = L.wide ? L.N.w : L.W, { N, D, K, S } = L, sc = m.scene;
  const b = (x, y, w, h, label, act, cls = '') => out.push(`<button style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px" aria-label="${label.replace(/"/g, '')}" data-do="${act}" class="${cls}"></button>`);
  // Every class and every white gap of one date answers to a touch.
  const ofDay = (iso, x0, w, top, s, on = '') => {
    const Y = q => top + (q - SLOT_START) * s;
    table.day(iso).blocks.forEach((x, i) => b(x0, Y(x.start), w, Math.max(30, (x.end - x.start) * s), `${on}${time(x.start)} to ${time(x.end)}, ${x.title}${x.lab ? ' lab' : ''}, ${x.undecided ? 'choose which one is yours' : x.room || 'room not announced'}`, x.undecided ? `pick:${iso}:${i}` : `class:${iso}:${i}`));
    m.baysOf(iso, m.onIs).forEach(x => b(x0, Y(x.start), w, x.mins * s, `${on}Free ${time(x.start)} to ${time(x.end)}. Tell someone`, `bay:${iso}:${x.start}:${x.end}`));
    m.closedOf(iso, m.onIs).forEach(x => b(x0, Y(x.start), w, x.mins * s, `${on}You’re free ${time(x.start)} to ${time(x.end)}. ${x.s}`, `bay:${iso}:${x.start}:${x.end}:${x.free.join('|')}`));
  };
  const words = lv => { for (const k of place(lv)) b(k.x - k.w - 11, k.y - 28, k.w + 22, 44, k.s === 'Day' ? 'The whole day' : k.s === 'Week' ? 'The whole week' : k.s === 'Semester' ? 'The whole semester' : k.s, k.go, 'word'); };
  const atNow = L.wide || (level === 0 && page() === m.today);
  if (atNow) {
    if (!L.wide) b(0, 0, W, L.H, 'See the whole day', 'closer', 'bg');
    if (sc.here.outline) b(0, N.hy - 40, W - 90, 76, 'Choose your elective', 'pick:now');
    if (sc.goes) b(0, N.hy + N.subGap + 8, W, 44, sc.note, `day:${sc.goes}`);
    if (sc.next) b(0, N.hor, W, N.band - 40, sc.next.outline ? 'Choose your elective' : `Next: ${sc.next.title}, ${sc.next.room}, ${sc.next.when}`, sc.next.outline ? 'pick:next' : sc.next.iso === m.iso ? 'level:1' : `day:${sc.next.iso}`, 'band');
    b(0, N.foot - 27, W / 2, 44, `${m.imprint}. Change section, electives and ink`, 'you', 'foot'); if (m.sample) b(W / 2, N.foot - 27, W / 2, 44, TERM.sample.short, 'sample', 'foot');
    if (!L.wide) words(0);
  }
  if (!L.wide && level <= 1 && !atNow) {
    const pg = page(); if (pg.kind === 'day') ofDay(pg.from, 0, L.W, D.top, D.s);
    words(1);
  }
  if (level === 2) {
    const w = m.weeks[Math.round(wk.target)]; if (w.any) { const days = w.days.filter(d => d.weekday !== 'sunday' && (d.weekday !== 'saturday' || d.blocks.length)), cw = K.col(Math.max(5, days.length)); if (L.wide) days.forEach((d, j) => ofDay(d.iso, K.x + K.M + j * (cw + K.gap) - 3, cw + 6, K.top, K.s, `${d.name}, `)); else days.forEach((d, j) => b(K.x + K.M + j * (cw + K.gap) - 3, K.top - (K.line ? 50 : 62), cw + 6, L.H - K.top - (L.low ? 0 : 6) + (K.line ? 0 : 12) - 18, `${d.name} ${+d.iso.slice(8)}: ${d.blocks.length ? d.blocks.map(x => `${time(x.start)} ${x.short} ${x.undecided ? '' : x.room || ''}`).join(', ') : d.label}`, `day:${d.iso}`)); }
    words(2);
  }
  if (level === 3) { const rh = (S.h - S.top - S.foot) / m.weeks.length; m.weeks.forEach((w, i) => b(S.x, S.top + i * rh - 3, S.w, rh, w.any ? `Week of ${+w.monday.slice(8)} ${['', 'January', 'February', 'March', 'April', 'May'][+w.monday.slice(5, 7)]}` : w.label, `row:${i}`)); words(3); }
  const key = out.join(''); if (key !== hitKey) { const f = document.activeElement?.dataset?.do; hits.innerHTML = key; hitKey = key; if (f) hits.querySelector(`[data-do="${CSS.escape(f)}"]`)?.focus({ preventScroll: true }); }
  const showNames = (L.wide && level < 3) || (level >= 1 && level < 3) || (level === 0 && page() !== m.today); names.inert = !showNames; names.style.visibility = ''; nameRow();
}
hits.addEventListener('click', e => {
  const el = e.target.closest('button'); if (!el || stage.dataset.moved) return; const [act, a, b, c, d] = el.dataset.do.split(':');
  if (act === 'level') go(+a); else if (act === 'closer') further(); else if (act === 'home') home(); else if (act === 'day') goDay(a); else if (act === 'sample') panels.sample(); else if (act === 'you') panels.you();
  else if (act === 'pick') panels.elective(a === 'now' ? m.scene.current : a === 'next' ? m.scene.next.block : table.day(a).blocks[+b]);
  else if (act === 'class') panels.about(table.day(a).blocks[+b], a); else if (act === 'bay') panels.tell(a, +b, +c, d === undefined ? m.onIs : m.onIs.filter(f => d.split('|').includes(f.name)));
  else if (act === 'row') { const w = m.weeks[+a], S = L.S, j = e.clientX ? clamp(Math.floor((e.clientX - S.x - S.M - S.lab) / ((S.w - 2 * S.M - S.lab) / 6)), -1, 5) : -1; if (w.any && j >= 0 && !L.wide && (j < 5 || w.days[5].blocks.length)) goDay(addDays(w.monday, j)); else { wk.set(+a); m.col = 0; go(2); } }
});
const pressed = (e, k = 1) => { const d = e.target.closest?.('button')?.dataset.do; if (!d) return; const [act, a, b] = d.split(':'); m.press.what = act === 'class' || act === 'pick' || act === 'bay' ? `${a}:${b}` : act === 'day' ? (e.target.closest('button').classList.contains('band') ? 'next' : a) : e.target.closest('button').classList.contains('band') ? 'next' : d; press.to(k, { duration: k < 1 ? 260 : 140, bounce: 0 }); };
hits.addEventListener('pointerdown', e => pressed(e)); hits.addEventListener('pointerover', e => { if (e.pointerType === 'mouse' && !e.buttons) pressed(e, .5); }); hits.addEventListener('pointerout', e => { if (e.pointerType === 'mouse' && press.target) press.to(0, { duration: 420, bounce: 0 }); });
 for (const n of ['pointerup', 'pointercancel', 'pointerleave']) addEventListener(n, () => { if (press.target) press.to(0, { duration: 420, bounce: 0 }); });
function speak() {
  const sc = m.scene, far = !L.wide && (level > 0 || page() !== m.today), pg = page(); const line = x => `<li>${time(x.start)} to ${time(x.end)}: ${x.title}${x.lab ? ' lab' : ''}, ${x.undecided ? 'not chosen yet' : x.room || 'room not announced'}</li>`;
  const html = `<h1>${far ? (level >= 2 ? 'Week and semester' : pageTitle(pg)) : `${sc.here.room}. ${sc.here.title} ${sc.here.when || ''}`}</h1>` + (far ? (level < 2 && pg.kind === 'day' ? `<ol>${table.day(pg.from).blocks.map(line).join('')}</ol>` : '') : `<p>${sc.figure || ''} ${sc.unit}. ${sc.note}</p><p>Section ${m.imprint}${m.sample ? `. ${m.sample}` : ''}</p>${sc.next ? `<p>Next: ${sc.next.title}, ${sc.next.room}, ${sc.next.when}</p>` : ''}`);
  if (say.innerHTML !== html) say.innerHTML = html;
}

// ---------- start ----------
export function begin(visit) { stage.hidden = false; compute(); if (L.wide) { level = base(); z.set(level); } else { level = 0; z.set(0); p.set(m.today.i); } after_(); curtain(visit); }
onChange(why => { if (!table && !me()) return; if (why === 'student') { const had = !!table, was = m.friends; compute(); if (had && was) m.friends.forEach(f => f.film.end < 0 && !was.find(x => x.name === f.name) && f.film.set(f.on ? 1 : 0)); after_(); } else { if (!fast && !isLive()) beat(); if (!fast) moment(); } });
let rs; addEventListener('resize', () => { cancelAnimationFrame(rs); rs = requestAnimationFrame(() => { if (!table) return; const was = L?.wide; compute(); if (was !== L.wide) { level = L.wide ? base() : 0; z.set(level); } after_(); }); });
document.fonts.load('300 40px Commissioner').then(() => { forget(); redraw(); });
document.fonts.ready.then(() => { forget(); if (table) { compute(); after_(); } });
panels.setup({ wide: () => L.wide, m, go, goDay, toggle, trail, begin, redraw, after: after_ });

if (me()) opening(visit => { ready = true; begin(visit); });
else startPicker(() => { ready = true; picked = true; opening(() => begin('first')); });
const visitor = () => { const f = readLink(); if (f) panels.incoming(f, () => !!me()); }; visitor(); addEventListener('hashchange', visitor);
