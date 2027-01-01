import { me, now, timetable, onChange, clock, formatDate, isoOf, minuteOf, mondayOf, weekdayOf, addDays, buzz, isPreview, reducedMotion, TERM } from '../../../core/app.js';
import { opening, value, onDraw, redraw, after, drag, project, rubber, time } from '../../../core/motion.js';
import { figure, side } from './figure.js';
import { thread, truth, wordOf, say, full } from './day.js';

const $ = id => document.getElementById(id), body = $('body'), list = $('list'), roll = $('roll'), floor = $('floor'), root = document.documentElement;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k, at = m => clock(m).text;
const el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; parent?.append(e); return e; };

let table, walk, live;
function student() { table = me() || timetable({ section: '3Q11', PE: 'UCS551', GE: 'UMA069' }); walk = thread(table); live = truth(table, walk, now()); }
// How it holds itself. The more time you have, the lower it sits, and the more you see over its head.
function posture(t) {
  const { mood, a } = t;
  if (mood === 'done' || mood === 'late' || mood === 'weekend' || mood === 'over') return 2;
  if (mood === 'gap' || mood === 'free' || mood === 'morning') return a.until <= 10 ? 0 : 1;
  return mood === 'before' ? 1 : 0;
}

// ---------- sizes ----------
let W, H, wide, listTop = 0, g = {}, span = [480, 1030];
function measure() {
  W = innerWidth; H = innerHeight; wide = W >= 900; const short = H < 700, safe = parseFloat(getComputedStyle(document.querySelector('header')).top) - (short ? 16 : 22);
  const all = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'].flatMap(d => table.weekday(d)); span = [Math.min(...all.map(b => b.start)), Math.max(...all.map(b => b.end))];
  if (wide) {
    const F = H - 148, top = Math.round(H * .36), m = 48, k = (W - 2 * m) / (span[1] - span[0]), s = Math.min(W * .25, 370);
    g = { w: W, h: H, floor: F, top, shoulder: s, wide, over: s * .39 - 24, spread: s * .36, notch: .33, sitTop: F - 232, sitShoulder: s * .86, sitFoot: s * 1.06, lieTop: F - 108, lieShoulder: s * 1.5, lieFoot: s * 1.52, lift: 40, prop: 90, k, m,
      size: Math.min(H * .225, W * .14), word: s * 1.22, base: top + Math.min(H * .2, W * .125), pitch: s * 2.1, left: -s * .61, half: .5, close: 0 };
  } else {
    const q = clamp(H / 844, .74, 1.06), F = H - (short ? 104 : 136), top = (short ? 64 : 76) + safe;
    g = { w: W, h: H, floor: F, top, shoulder: W / 2 + 44, sitTop: F - 252 * (short ? .84 : 1), sitShoulder: W / 2 - 22, sitFoot: W / 2 - 8, lieTop: F - 100, lieShoulder: W / 2 + 8, lieFoot: W / 2 + 8, lift: 42 * q, prop: 120 * q, spread: W * .3, notch: .47, k: 2.46 * W / 390, m: 24,
      size: 196 * q, word: W - 46, base: top + 180 * q, pitch: W * 1.02, left: -W / 2 + 23, half: .47, close: W * .5 };
  }
  g.sitBase = g.floor - (short ? 96 : 116); g.lieBase = g.floor - 24;
  $('line').style.transform = `translateY(${g.floor}px)`; const r = list.style; listTop = wide ? 84 : g.top - 2; $('about').style.top = (wide ? listTop - 4 : g.top - 6) + 'px'; r.top = listTop + 'px'; r.height = g.floor - listTop + 'px';
  $('days').style.top = g.floor + (short ? 42 : 62) + 'px';
}
const halfOf = item => (item.block ? clamp((item.block.end - item.block.start) * g.k / 2, 44, W * .46) : g.w * (wide ? .06 : item.off === 'exam' ? .2 : .12));
const spot = item => (!wide ? W / 2 : item.block ? g.m + ((item.block.start + item.block.end) / 2 - span[0]) * g.k : W / 2);

// ---------- words ----------
const words = new Map(), caps = new Map(), shown = new Set();
function word(item, k) {
  const text = wordOf(item), key = text + (k & 3); if (words.has(key)) return words.get(key); // the same room twice running needs two of it
  const e = el('div', 'word', body, text), feet = el('i', '', e); feet.style.cssText = 'display:inline-block;width:0;height:0'; e.setAttribute('aria-hidden', 'true');
  let size = g.size, st = 100; e.style.fontSize = size + 'px'; for (let i = 0; i < 3; i++) { st = clamp(st * (g.word / e.getBoundingClientRect().width) ** 1.3, 62, 125); e.style.fontStretch = st + '%'; }
  const over = g.word / e.getBoundingClientRect().width; if (over < 1) { size *= over; e.style.fontSize = size + 'px'; }
  const o = { e, w: e.getBoundingClientRect().width, base: feet.getBoundingClientRect().bottom - e.getBoundingClientRect().top }; e.style.visibility = 'hidden'; words.set(key, o); return o;
}
function caption(item) {
  if (caps.has(item.i)) return caps.get(item.i); const t = say(item, live, walk.items), e = el('div', 'cap', body), lines = ['b', 'span', 'em'].map((tag, i) => t[i] && el(tag, '', e, t[i])).filter(Boolean);
  const half = halfOf(item), h = H < 700 ? 24 : 27, o = { e, w: e.offsetWidth, lines: lines.map((l, i) => ({ l, in: Math.max(0, side(g, half, g.base + 24 + h * (i + 1)) + 17 - g.left) })) };
  e.style.visibility = 'hidden'; caps.set(item.i, o); return o;
}
const clear = () => { for (const m of [words, caps]) { m.forEach(o => o.e.remove()); m.clear(); } shown.clear(); };
const show = (e, t) => { seen.add(e); if (!shown.has(e)) { shown.add(e); e.style.visibility = ''; } if (e._t !== t) { e._t = t; e.style.transform = t; } }; let seen = new Set();

// ---------- where we are on the walk ----------
// s counts classes. A jump to a far day is one step too, so nothing flies past.
const s = value(0, .0006), trail = value(0, .0006), low = value(0, .001), apart = value(0, .001), behind = value(0, .001), prop = value(0, .002), turn = value(0, .0008), whole = value(0, .0008), sway = value(0, .05), bow = value(0, .05), scroll = value(0, .1), pair = value(0, .001), room = value(0, .05);
const places = new Map([[0, 0]]); let goal = 0, rest = 0;
const itemAt = n => { if (places.has(n)) return places.get(n); let best = null; for (const k of places.keys()) if (best === null || Math.abs(k - n) < Math.abs(best - n)) best = k; return places.get(best) + n - best; };
const there = n => walk.items[itemAt(n)];
const go = (n, o) => { s.to(n, o); trail.to(n, { ...o, duration: o.duration * 1.3, bounce: o.bounce === undefined ? .1 : o.bounce + .1 }); };
const STEP = { duration: 620, bounce: 0 };
function jump(i, o = STEP) {
  if (i === itemAt(goal)) return; const from = itemAt(goal), dir = Math.sign(i - from), c = goal;
  if (Math.abs(i - from) > 1) { for (const k of [...places.keys()]) if (Math.abs(k - c) > 2 || Math.sign(k - c) === dir) places.delete(k); for (let k = -1; k <= 1; k++) if (k !== dir) places.set(c + k, clamp(from + k, 0, walk.items.length - 1)); places.set(c + dir, i); }
  goal = c + dir; go(goal, o); chosen();
}
// Take the posture this moment asks for, or the one it was put in by hand.
function settle(z, o) {
  const here = there(goal)?.i === live.i, m = live.mood, off = there(goal)?.off && there(goal).off !== 'exam'; rest = z ?? (here ? posture(live) : 0);
  low.to(rest, o || { duration: rest > low.x ? 620 : 540, bounce: rest > low.x ? .16 : .06 }); prop.to(here && m === 'weekend' ? 1 : 0, { duration: 560, bounce: .1 });
  turn.to(off && rest === 0 ? 1 : 0, { duration: 760, bounce: .08 }); for (const v of [apart, behind]) v.to(off && rest === 0 ? .62 : 0, { duration: 560, bounce: .12 });
  const two = here && m === 'pair' && rest === 0; pair.to(two ? 1 : 0, { duration: 460, bounce: 0 }); if (two) go(goal + .5, { duration: 520, bounce: 0 });
}

// ---------- the list it uncovers, and the floor ----------
let from = '', rows = [], marks = new Map(), topDay = '';
const line = () => (H < 700 ? 27 : 30);
function buildList() {
  const mon = mondayOf(there(goal).iso); if (mon === from) return; from = mon; roll.textContent = ''; rows = []; let y = 0; const L = line();
  for (let d = 0, n = 0; n < (wide ? 5 : 11) && d < 30; d++) {
    const iso = addDays(mon, d), its = (walk.byDay[iso] || []).map(i => walk.items[i]); if (weekdayOf(iso) % 6 === 0 && !its.length) continue;
    let host = roll; if (wide) { host = el('div', '', roll); host.style.cssText = `position:absolute;top:0;left:${g.m + n * (W - 2 * g.m) / 5}px;width:${(W - 2 * g.m) / 5 - 24}px`; y = 0; } n++;
    const h = el('h2', '', host, formatDate(iso, { weekday: 'long', day: 'numeric', month: 'long' })); h.style.top = y + 'px'; rows.push({ iso, y, h }); y += L;
    for (const item of its) {
      if (!item.block) { const p = el('button', '', host); if (!wide) el('span', '', p, item.off === 'exam' ? 'Exams' : 'Off'); el('span', wide ? 'all' : '', p, item.label); p.style.top = y + 'px'; p.dataset.i = item.i; rows.push({ iso, y, e: p, item }); y += L; continue; }
      const b = el('button', '', host); el('span', '', b, at(item.block.start)); el('span', '', b, wide ? item.block.short : full(item.block)); if (!wide) el('span', '', b, item.block.room || ''); b.style.top = y + 'px'; b.dataset.i = item.i; rows.push({ iso, y, e: b, item }); y += L;
    }
    y += L * .6;
  }
  paintList();
}
function paintList() { const cur = there(goal); for (const r of rows) if (r.e) { r.e.classList.toggle('on', r.item === cur); r.e.classList.toggle('past', r.item !== cur && (r.item.block ? r.item.to <= live.t : r.item.end < isoOf(live.t))); } }
const lineOf = iso => rows.find(r => r.h && r.iso >= iso)?.y ?? 0;
function buildDays() {
  const cur = there(goal), mon = mondayOf(cur.iso), today = isoOf(live.t), here = cur.off && cur.i === live.i ? today : cur.iso, box = $('days'); box.textContent = '';
  for (let d = 0; d < 6; d++) { const iso = addDays(mon, d), its = walk.byDay[iso]; if (!its && d > 4) continue; const b = el('button', iso === here ? 'on' : '', box, formatDate(iso, { weekday: 'short' })); b.setAttribute('aria-label', formatDate(iso, { weekday: 'long' })); if (iso === here) b.setAttribute('aria-current', 'date'); b.onclick = () => { if (its && !its.includes(itemAt(goal))) { buzz(5); jump(its[0]); settle(rest === 0 ? 0 : rest); } }; }
}
function mark(item) {
  if (marks.has(item.i)) return marks.get(item.i); const b = item.block, o = { a: el('div', 'm', floor), z: null }; marks.set(item.i, o);
  if (wide) { if (b) { el('b', '', o.a, at(b.start)); el('span', '', o.a, b.short); el('span', '', o.a, b.room || ''); } o.a.style.visibility = 'hidden'; return o; }
  const gap = item.i === live.i && (live.mood === 'gap' || live.mood === 'free') && live.a.today.blocks.filter(x => x.end <= live.a.minute).at(-1);
  if (b) { o.a.textContent = gap ? at(gap.end) : at(b.start); o.z = el('div', 'm', floor, gap ? at(b.start) : at(b.end)); o.w = o.z.offsetWidth; if (item.i === live.i) { const f0 = gap ? gap.end : b.start, f1 = gap ? b.start : b.end, k = (live.a.minute - f0) / (f1 - f0); if (isoOf(live.t) === item.iso && k >= 0 && k <= 1) o.k = k; } }
  for (const e of [o.a, o.z]) if (e) e.style.visibility = 'hidden'; // until show() has given it a place
  return o;
}
const unmark = () => { marks.forEach(o => { o.a.remove(); o.z?.remove(); }); marks.clear(); };

// ---------- drawing ----------
function draw() {
  const S = s.x, n = Math.floor(S + 1e-6), f = Math.max(0, S - n), A = there(n) || there(n + 1), B = there(n + 1) || A, two = pair.x, z = low.x, sit = clamp(z, 0, 1), lie = Math.max(0, z - 1);
  const xa = spot(A), xb = spot(B), sameDay = A.iso === B.iso; let far = wide ? xb - xa : lerp(sameDay && B.block && A.block ? clamp((B.block.start - A.block.end) * g.k + W * .56, W * .5, W * .9) : W * .9, g.close, two);
  if (!wide && Math.abs(places.size && itemAt(n + 1) - itemAt(n)) > 1) far = W * .9; if (!wide) far = lerp(far, W * .96, sit * (1 - two)); // sitting takes more floor
  const x = wide ? lerp(xa, xb, f) : W / 2, lag = (trail.x - S) * Math.min(Math.abs(far), W * .9) * .5 * Math.sign(far || 1) + sway.x, cap = h => (wide ? h : Math.min(h, lerp(1e3, W * .2, two)));
  const { p, chest: cx } = figure(g, { x, f, far, a: cap(halfOf(A)), b: cap(halfOf(B)), low: z, lag, apart: apart.x, behind: behind.x, prop: prop.x, turn: turn.x, whole: whole.x, bow: bow.x, room: room.x });
  body.style.clipPath = `polygon(${p.map(q => `${q[0].toFixed(1)}px ${q[1].toFixed(1)}px`).join()})`;
  list.style.clipPath = wide ? `inset(${Math.max(0, room.x - 8).toFixed(1)}px 0 0 0)` : z < .02 || turn.x ? 'inset(0 0 100% 0)' : `polygon(0 ${Math.max(0, room.x).toFixed(1)}px,${W}px ${Math.max(0, room.x).toFixed(1)}px,${W}px ${(p[1][1] - listTop + 1).toFixed(1)}px,${p[1][0].toFixed(1)}px ${(p[1][1] - listTop + 1).toFixed(1)}px,${p[0][0].toFixed(1)}px ${(p[0][1] - listTop + 1).toFixed(1)}px,0 ${(p[0][1] - listTop + 1).toFixed(1)}px)`; // you only ever see what is over its shoulders
  // words belong to the classes; the figure passes over them
  seen = new Set(); const t = turn.x, size = lerp(lerp(lerp(1, g.half, two), .7, sit), .37, lie) * lerp(1, .78, t), base = lerp(lerp(g.base, g.sitBase, sit), g.lieBase, lie) + t * (g.floor - g.base) * .46 + bow.x * .6 + room.x * (1 - sit) * (wide ? .6 : 1 - t * .35), pitch = lerp(g.pitch * (wide ? 1 + .7 * lie : 1), wide ? g.word * .55 : g.close, two);
  for (let k = n - 1; k <= n + 2; k++) {
    const item = there(k); if (!item) continue; const dx = (k - S) * pitch, o = word(item, k), c = caption(item); if (Math.abs(k - S) >= 1.3) continue;
    const left = lerp(lerp(lerp(g.left, -o.w * size / 2, two), wide ? -g.sitShoulder + 60 : -W / 2 + 42, sit), wide ? -g.lieShoulder + 56 : -W / 2 + 24, lie);
    show(o.e, `translate3d(${(cx + dx + left).toFixed(2)}px,${(base - o.base * size).toFixed(2)}px,0) scale(${size.toFixed(4)})`);
    const q = lerp(k - trail.x, 0, two), beside = (u => u * u * (3 - 2 * u))(clamp(lie / .4, 0, 1)), lx = (wide ? -g.lieShoulder + 74 : -W / 2 + 40) + o.w * size, cs = lerp(1, Math.min(.86, ((wide ? g.lieShoulder : W / 2) - 20 - lx) / c.w), lie), mx = cx + q * g.pitch * (wide ? 1 + .7 * lie : 1) + lerp(lerp(g.left, wide ? -g.sitShoulder + 62 : -W / 2 + 44, sit), lx, beside), my = lerp(lerp(g.base + 22, g.sitBase + 12, sit) + base - lerp(g.base, g.sitBase, sit), g.lieBase - 62, lie) + 30 * Math.sin(Math.PI * clamp(lie / .7, 0, 1));
    if (two > .01 ? k === goal : Math.abs(q) < 1.05) { show(c.e, `translate3d(${mx.toFixed(2)}px,${my.toFixed(2)}px,0) scale(${cs.toFixed(3)})`); const inn = (1 - sit) * (1 - t); if (c.inn !== inn) { c.inn = inn; for (const l of c.lines) l.l.style.transform = `translateX(${(l.in * inn).toFixed(2)}px)`; } }
  }
  for (const e of shown) if (!seen.has(e) && e.parentNode === body) { e.style.visibility = 'hidden'; shown.delete(e); }
  // the floor slides under it
  const live_ = marks.get(live.i); let tick = null;
  if (wide) for (const i of walk.byDay[(f > .5 ? B : A).iso] || []) { const m = mark(walk.items[i]), b = walk.items[i].block; if (b) show(m.a, `translate3d(${(g.m + (b.start - span[0]) * g.k).toFixed(1)}px,${g.floor + 16}px,0)`); }
  else { let end = null; for (const [item, d] of [[A, 0], [B, 1]]) {
    if (!item.block || d && !f) continue; const m = mark(item), c = x + (d - f) * far, h = lerp(cap(halfOf(item)), W / 2 - 24, sit * Math.max(0, 1 - 2 * Math.abs(d - f))), l = c - h, r = c + h;
    // one class ending and the next beginning are the same moment, so they share one label and it crosses from foot to foot
    const shared = d && sameDay && end && end.text === m.a.textContent; if (!d && f && B.block && sameDay && mark(B).a.textContent === m.z.textContent) end = { text: m.z.textContent, x: r - m.w };
    show(m.a, `translate3d(${(shared ? lerp(end.x, l, f) : l).toFixed(1)}px,${g.floor + 12}px,0)`); if (d || !end) show(m.z, `translate3d(${(r - m.w).toFixed(1)}px,${g.floor + 12}px,0)`); if (m.k !== undefined) tick = l + (r - l) * m.k;
  } }
  if (wide && isoOf(live.t) === (f > .5 ? B : A).iso && live.a.minute >= span[0] && live.a.minute <= span[1]) tick = g.m + (live.a.minute - span[0]) * g.k;
  for (const e of shown) if (!seen.has(e) && e.parentNode === floor) { e.style.visibility = 'hidden'; shown.delete(e); }
  $('tick').style.transform = tick === null ? 'translateX(-20px)' : `translate3d(${(tick - 1.5).toFixed(1)}px,${g.floor}px,0)`;
  const given = Math.max(0, room.x); roll.style.transform = `translate3d(0,${(given - (wide ? 0 : scroll.x)).toFixed(1)}px,0)`; $('about').style.clipPath = given ? `inset(0 0 calc(100% - ${Math.max(0, given - 6).toFixed(1)}px) 0)` : 'inset(0 0 100% 0)';
}

// ---------- telling the rest of the page ----------
function chosen(quiet) {
  const item = there(goal), here = item.i === live.i, iso = here && live.mood !== 'before' ? isoOf(live.t) : item.iso;
  $('date').textContent = formatDate(iso, { weekday: 'long', day: 'numeric', month: 'long' }); $('now').hidden = here;
  buildList(); paintList(); buildDays(); if (wide) marks.forEach((m, i) => m.a.classList.toggle('past', walk.items[i].to <= live.t));
  const y = lineOf(item.iso) + line() - 2; if (quiet || low.x < .1) scroll.set(y); else scroll.to(y, { duration: 480, bounce: 0 });
  const t = say(item, live, walk.items); $('say').textContent = [item.block?.room ? `Room ${wordOf(item)}` : '', ...t].filter(Boolean).join('. ');
}
function sky() { const m = minuteOf(live.t), k = m < 330 || m >= 1125 ? 'night' : m >= 990 ? 'dusk' : 'day'; if (root.dataset.sky !== k) root.dataset.sky = k; document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(root).getPropertyValue('--ground').trim()); }
function tick(reason) {
  const was = live; if (reason === 'student') { student(); sign(); layout(); places.clear(); places.set(goal, live.i); }
  live = truth(table, walk, now()); sky(); caps.forEach(o => o.e.remove()); caps.clear(); unmark(); shown.forEach(e => e.isConnected || shown.delete(e));
  const home = itemAt(goal) === was.i; if (home && live.i !== was.i) jump(live.i); if (home && (live.i !== was.i || live.mood !== was.mood || posture(live) !== posture(was))) settle(); chosen(); redraw();
}

// ---------- hands ----------
let mode = null, s0 = 0, z0 = 0, y0 = 0;
const depth = () => (low.x < 1 ? g.sitTop - g.top : g.lieTop - g.sitTop);
const covers = (x, y) => y > lerp(lerp(g.top, g.sitTop, Math.min(1, low.x)), g.lieTop, Math.max(0, low.x - 1)) - 8 && y < g.floor + 8;
drag(document.body, {
  slop: 4,
  start({ x, y, e }) { if (e.target.closest('header button, #days')) return false; about(false); mode = 'wait'; s0 = s.x; z0 = low.x; y0 = scroll.x; },
  move({ dx, dy, x, y }) {
    if (mode === 'wait') {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      mode = Math.abs(dx) > Math.abs(dy) ? 'walk' : !wide && !covers(x - dx, y - dy) ? 'list' : 'bend'; if (mode === 'walk') { pair.to(0, { duration: 260 }); s0 = s.x + dx / (W * .8); }
    }
    if (mode === 'walk') { let v = s0 - dx / (W * (wide ? .3 : .8)); if (itemAt(Math.floor(v)) < 0) v = s0 - rubber(dx, W) / W; go(v, { duration: 60, bounce: 0 }); const n = Math.round(v); if (n !== goal && there(n)) { goal = n; buzz(5); chosen(); } }
    else if (mode === 'bend') { let z = z0, left = dy; while (left) { const d = z < 1 || z === 1 && left < 0 ? g.sitTop - g.top : g.lieTop - g.sitTop, lim = left > 0 ? (z < 1 ? 1 : 2) : z > 1 ? 1 : 0, room = (lim - z) * d; if (!d || lim === z) break; if (Math.abs(left) <= Math.abs(room)) { z += left / d; left = 0; } else { z = lim; left -= room; } } low.to(clamp(z, 0, 2), { duration: 50, bounce: 0 }); bow.to(left ? rubber(left, 200) * .5 : 0, { duration: 50, bounce: 0 }); turn.to(0, { duration: 420 }); apart.to(0, { duration: 420 }); behind.to(0, { duration: 420 }); prop.to(0, { duration: 300 }); }
    else if (mode === 'list') { const end = Math.max(0, (rows.at(-1)?.y || 0) - g.floor + g.top + 120), v = y0 - dy; scroll.to(v < 0 ? rubber(v, 300) : v > end ? end + rubber(v - end, 300) : v, { duration: 40, bounce: 0 }); }
  },
  end({ x, y, e, vx, vy, moved, cancelled }) {
    if (mode === 'walk') { const n = clamp(Math.round(s.target + project(0, -vx / (W * .8), .994)), goal - 1, goal + 1); if (there(n) && !cancelled) goal = n; go(goal, { duration: 460, bounce: .04, velocity: -vx / (W * .8) }); chosen(); settle(there(goal).i === live.i ? undefined : rest > 1 ? 1 : rest); }
    else if (mode === 'bend') { const z = clamp(Math.round(low.target + project(0, vy / depth(), .994)), Math.max(0, Math.round(z0) - 2), 2); buzz(6); settle(z, { duration: 460, bounce: .18, velocity: vy / depth() }); bow.to(0, { duration: 380, bounce: .3 }); }
    else if (mode === 'list') { const end = Math.max(0, (rows.at(-1)?.y || 0) - g.floor + g.top + 120); scroll.to(clamp(y0 + (scroll.target - y0) + project(0, -vy, .9972), 0, end), { duration: 760, bounce: 0, velocity: -vy }); }
    else if (!moved) {
      const b = document.elementsFromPoint(x, y).find(q => q.closest?.('#roll button'))?.closest('button');
      if (b && !(covers(x, y) && !wide)) { const i = +b.dataset.i; buzz(5); if (i === itemAt(goal)) settle(0); else { jump(i); settle(0); } }
      else if (wide && y > g.floor) { const hit = (walk.byDay[there(goal).iso] || []).find(i => { const k = walk.items[i].block; return k && x >= g.m + (k.start - span[0]) * g.k && x < g.m + (k.end - span[0]) * g.k; }); if (hit !== undefined && hit !== itemAt(goal)) { jump(hit); settle(0); } }
      else if (covers(x, y)) { buzz(6); if (low.x > .5) settle(0); else { bow.to(0, { duration: 420, bounce: .5, velocity: 420 }); } }
    }
    mode = null;
  },
});
const home = () => { jump(live.i); settle(); chosen(); };
$('now').onclick = home; let told = false; const about = open => { if (open === told) return; told = open; $('note').setAttribute('aria-expanded', open); $('about').setAttribute('aria-hidden', !open); room.to(open ? $('about').offsetHeight : 0, { duration: 480, bounce: open ? .12 : 0 }); }; // it lowers its shoulders to make room
$('note').textContent = TERM.sample?.short || ''; const sign = () => { $('term').textContent = `${TERM.name}, ${table.who.section}`; }; $('about').textContent = TERM.sample?.long || ''; $('note').onclick = () => about(!told);
roll.addEventListener('click', e => { const b = e.detail === 0 && e.target.closest('button'); if (b) { jump(+b.dataset.i); settle(0); } });
addEventListener('keydown', e => {
  if (e.target.closest?.('button') && (e.key === 'Enter' || e.key === ' ')) return; const i = itemAt(goal);
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const to = i + (e.key === 'ArrowRight' ? 1 : -1); if (!walk.items[to]) return; jump(to, { duration: 480, bounce: 0 }); settle(walk.items[to].i === live.i ? undefined : 0); }
  else if (e.key === 'ArrowDown') settle(Math.min(2, Math.round(rest) + 1)); else if (e.key === 'ArrowUp') settle(Math.max(0, Math.round(rest) - 1)); else if (e.key === 'Escape' || e.key === 'Home') home(); else return;
  e.preventDefault();
});

// ---------- go ----------
function layout() { measure(); clear(); unmark(); from = ''; chosen(true); redraw(); }
student(); sign(); sky(); places.set(0, live.i); layout(); onDraw(draw); document.fonts.load('600 20px Archivo').then(layout);

// ---------- opening ----------
const LAST = 'chaal-last'; let seenAt = null; try { seenAt = isPreview ? null : Number(localStorage.getItem(LAST)) || null; } catch { /* private mode */ }
// Where it was when you last looked. In the gallery there is no last time: make it just before the last thing that changed.
function before() {
  if (seenAt) return seenAt; const a = live.a; if (live.mood === 'late' || live.mood === 'morning' || live.mood === 'before') return live.t - 36e5;
  const edges = a.today.blocks.flatMap(b => [b.start, b.end]).filter(m => m <= a.minute); if (edges.length) return live.t - (a.minute - edges.at(-1) + 15) * 6e4;
  const prev = walk.items.filter(i => i.block && i.to < live.t).at(-1); return prev ? prev.to - 15 * 6e4 : live.t - 36e5;
}
opening(visit => {
  live = truth(table, walk, now()); sky(); mode = null; for (const v of [apart, behind, prop, turn, whole, sway, bow, pair]) v.set(0);
  const m = live.mood, z = posture(live), off = !z && walk.items[live.i].off && walk.items[live.i].off !== 'exam'; places.clear(); goal = 0; places.set(0, live.i); s.set(0); trail.set(0); rest = z;
  if (visit === 'first' && !reducedMotion()) {
    // It is the whole screen, and the answer is already on it. Then it finds its feet: one, then the other.
    low.set(z); chosen(true); whole.set(1); whole.to(0, { duration: 640, bounce: 0, delay: 60 });
    if (off) { turn.set(1); apart.set(.62); behind.set(.62); } else if (m === 'pair') settle(); else if (!z) { apart.set(1); behind.set(1); behind.to(0, { duration: 420, bounce: .06, delay: 210 }); apart.to(0, { duration: 420, bounce: .06, delay: 390 }); } prop.set(m === 'weekend' ? 1 : 0); return;
  }
  const t0 = before(), past = truth(table, walk, t0), zp = posture(past); low.set(zp);
  if (past.i !== live.i) { places.set(0, past.i); places.set(1, live.i); goal = 1; chosen(true); go(1, { duration: 430, bounce: .1 }); settle(undefined, { duration: 540, bounce: .1 }); }
  else if (m === 'morning') { low.set(Math.min(2, z + 1)); chosen(true); settle(); } // getting up
  else if (m === 'late') { low.set(2); chosen(true); bow.set(-34); bow.to(0, { duration: 1250, bounce: 0 }); } // a long breath out
  else { chosen(true); settle(); if (zp === z) { sway.set(-26); sway.to(0, { duration: 460, bounce: .32 }); bow.set(7); bow.to(0, { duration: 420, bounce: .2 }); } } // it shifts its weight
});
onChange(tick); addEventListener('resize', layout);
document.addEventListener('visibilitychange', () => { if (document.hidden && !isPreview) try { localStorage.setItem(LAST, now()); } catch { /* private mode */ } });
