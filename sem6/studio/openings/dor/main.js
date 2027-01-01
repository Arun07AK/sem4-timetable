import { me, now, timetable, onChange, clock, formatDate, isoOf, minuteOf, mondayOf, weekdayOf, addDays, buzz, store, isPreview, reducedMotion, TERM } from '../../../core/app.js';
import { opening, value, onDraw, redraw, after, drag, project, rubber, time } from '../../../core/motion.js';
import { hang, depth, Ring, held } from './string.js';
import { thread, truth, weigh, wordOf, say } from './day.js';

const $ = id => document.getElementById(id), canvas = $('c'), g = canvas.getContext('2d'), canvas2 = $('d'), g2 = canvas2.getContext('2d'), // one sheet for the big string, one for the week, so each is only touched when it moves
  stage = $('stage'), rowsEl = $('rows'), root = document.documentElement;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k, ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const el = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; parent?.append(e); return e; };

let table, string, live; // string: every class of the semester in order
function student() { table = me() || timetable({ section: '3Q11', PE: 'UCS551', GE: 'UMA069' }); string = thread(table); live = truth(table, string, now()); }

// ---------- sizes ----------
const OUT = 40; // the string is fixed this far outside the screen
let W, H, L, wide, page = {}, colour = {};
function measure() {
  W = innerWidth; H = innerHeight; wide = W >= 900; L = W + 2 * OUT;
    const short = H < 700, safe = parseFloat(getComputedStyle(document.querySelector('header')).top) - (short ? 16 : 22);
  page = wide
    ? { size: Math.min(W * .2, H * .33), line: H * .455, w: Math.min(W * .5, 860), pitch: W * .66, left: 0, sag: H * .0011 * 1.15, cap: 46, rows: H * .7, gap: H * .062, half: .64, x0: 132, x1: W - 64, tiny: 15 }
    : { size: short ? 118 : Math.min(158, H * .18), line: (short ? 174 : H * .305) + safe * .6, w: W - 48, pitch: W * 1.06, left: 24, sag: H / 844, cap: short ? 32 : 46, rows: short ? H - 250 : H - 330, gap: short ? 54 : 66, half: .47, x0: 76, x1: W - 22, tiny: 13 };
  const k = Math.min(2.5, devicePixelRatio || 1), cut = page.cut = Math.round(page.rows - page.gap * .55);
  for (const [c, q, y, h] of [[canvas, g, 0, cut], [canvas2, g2, cut, H - cut]]) { c.width = W * k; c.height = h * k; c.style.top = y + 'px'; c.style.height = h + 'px'; q.setTransform(k, 0, 0, k, 0, -y * k); q.lineJoin = q.lineCap = 'round'; }
  grid(); const s = getComputedStyle(root); for (const k of ['ground', 'ink', 'soft', 'string']) colour[k] = s.getPropertyValue('--' + k).trim();
}

// ---------- words ----------
// Heavy when there is a lot of the class left, a hairline when there is none of it yet.
const weight = load => Math.round(clamp(250 + 64 * Math.sqrt(load), 250, 880) / 10) * 10;
const pool = new Map(), ruler = el('div', 'word', stage); ruler.style.visibility = 'hidden';
function word(text, load) {
  const key = `${text}|${weight(load)}|${page.size | 0}|${page.w | 0}`; if (pool.has(key)) return pool.get(key);
  const e = el('div', 'word', stage), feet = el('b', '', e); e.setAttribute('aria-hidden', 'true'); feet.style.cssText = 'display:inline-block;width:0;height:0';
  const letters = [...text].map(ch => { const i = el('i', '', e); i.textContent = ch; return i; });
  Object.assign(e.style, { fontSize: page.size + 'px', fontWeight: weight(load), fontStretch: '100%', letterSpacing: '-.012em' });
  // Same height for every room, so the width of the letters does the fitting.
  let st = 100; for (let i = 0; i < 3; i++) { st = clamp(st * (page.w / e.getBoundingClientRect().width) ** 1.25, 75, 125); e.style.fontStretch = st + '%'; }
  const over = page.w / e.getBoundingClientRect().width, grow = Math.min(1.12, over); if (grow !== 1) e.style.fontSize = page.size * grow + 'px';
  const base = feet.getBoundingClientRect(), size = grow * page.size, w = e.getBoundingClientRect().width;
  const o = { e, w, size, base: base.bottom, letters: letters.map(i => { const r = i.getBoundingClientRect(); i.style.transformOrigin = `50% ${base.bottom - r.top}px`; return { i, x: r.left + r.width / 2 - w / 2, half: r.width * (/[10T]/.test(i.textContent) ? .17 : .33) }; }) };
  e.style.visibility = 'hidden'; pool.set(key, o); if (pool.size > 14) { const [k, old] = pool.entries().next().value; old.e.remove(); pool.delete(k); }
  return o;
}
const caps = new Map();
function caption(item) {
  const key = item.i; if (caps.has(key)) return caps.get(key); const t = say(item, live, string.items);
  const e = el('div', 'cap', stage); ['b', 'span', 'em'].forEach((tag, i) => { if (t[i]) el(tag, '', e).textContent = t[i]; });
  e.style.visibility = 'hidden'; const o = { e, text: t }; caps.set(key, o); if (caps.size > 14) { const [k, old] = caps.entries().next().value; old.e.remove(); caps.delete(k); }
  return o;
}

// ---------- where we are on the string ----------
// s counts stops. Neighbours are one stop apart; a jump to a far day is also one stop, so nothing flies past.
const s = value(0, .0005), trail = value(0, .0005), places = new Map([[0, 0]]); let goal = 0; // the words below follow a moment later
const ride = (n, o) => { s.to(n, o); trail.to(n, { ...o, duration: o.duration * (o.duration > 100 ? 1.22 : 1), ...(o.velocity === undefined ? {} : { velocity: o.velocity }) }); };
const itemAt = n => { if (places.has(n)) return places.get(n); let best = null; for (const k of places.keys()) if (best === null || Math.abs(k - n) < Math.abs(best - n)) best = k; return places.get(best) + n - best; };
const there = n => string.items[itemAt(n)];
const step = n => { const a = there(n), b = there(n + 1); return a && b && a.run === b.run ? 0 : 1; }; // the same room twice: the word stays put
const loadNow = item => over.get(item.i) ?? (item.i === live.i ? live.load : weigh(item, live.t)); const over = new Map(); // over: what it weighed when you last looked
const springy = { duration: 430, bounce: 0 };
function jump(i, opts = springy) {
  if (i === itemAt(goal)) return; const from = itemAt(goal), dir = Math.sign(i - from), c = goal;
  if (Math.abs(i - from) > 1) { for (const k of [...places.keys()]) if (Math.abs(k - c) > 2 || Math.sign(k - c) === dir) places.delete(k); for (let k = -1; k <= 1; k++) if (k !== dir) places.set(c + k, clamp(from + k, 0, string.items.length - 1)); places.set(c + dir, i); }
  goal = c + dir; ride(goal, opts); chosen();
}

// ---------- the strings ----------
const ring = new Ring(), drop = value(1, .002), extra = value(0, .05), slack = value(0, .05), kite = value(0, .001), pair = value(0, .001), room = value(0, .05), push = value(0, .05), finger = { u: .5, d: value(0, .05), row: -1 };
let air = null, run = null; // a word still falling; the string still running through its rows
let rows = [], week = '';
const minuteX = m => page.x0 + (m - span[0]) * (page.x1 - page.x0) / (span[1] - span[0]); let span = [480, 1030];
function buildRows(first) {
  const monday = mondayOf(there(goal).iso); if (!first && monday === week) return; week = monday;
  rowsEl.textContent = ''; const days = []; for (let d = 0; d < 6; d++) { const iso = addDays(monday, d); if (d < 5 || string.byDay[iso]) days.push(iso); }
  const all = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'].flatMap(d => table.weekday(d)); span = [Math.min(...all.map(b => b.start)), Math.max(...all.map(b => b.end))];
  const gap = page.gap * 5 / Math.max(5, days.length), old = rows;
  rows = days.map((iso, r) => {
    const y = page.rows + gap * r, its = (string.byDay[iso] || []).map(i => string.items[i]), b = el('button', '', rowsEl), name = formatDate(iso, { weekday: 'short' });
    el('span', '', b).textContent = name; b.style.transform = `translateY(${y - 44}px)`; b.style.width = (wide ? 110 : 64) + 'px';
    b.setAttribute('aria-label', `${formatDate(iso, { weekday: 'long' })}${its[0]?.block ? `, starts at ${clock(its[0].block.start).text}` : its[0] ? `, ${its[0].label}` : ''}`);
    b.onclick = e => { if (e.detail === 0 && its[0]) { jump(its[0].i); finger.row = -1; } };
    const row = { iso, y, b, label: b.firstChild, ring: old[r]?.ring || new Ring(), hang: value(1, .002), marks: its.map(item => {
      const e = el('span', 't', rowsEl); e.setAttribute('aria-hidden', 'true');
      e.textContent = item.block ? (wide ? item.block.short : item.block.tiny) : item.label; e.style.fontSize = page.tiny + 'px';
      const x0 = item.block ? minuteX(item.block.start) : page.x0, x1 = item.block ? minuteX(item.block.end) : page.x1; return { item, e, x0, x1 };
    }) };
    return row;
  });
  for (const r of rows) for (const m of r.marks) { m.w = m.e.offsetWidth; const i = r.marks.indexOf(m), p = r.marks[i - 1], n = r.marks[i + 1], room = m.item.block ? 2 * Math.min((m.x1 - m.x0) / 2 + (p ? (m.x0 - p.x1) / 2 : 12), (m.x1 - m.x0) / 2 + (n ? (n.x0 - m.x1) / 2 : 10)) - 2 : 1e9; m.k = Math.min(1, room / m.w); m.cx = m.item.block ? (m.x0 + m.x1) / 2 : m.x0 + m.w / 2; }
  paintRows(); if (!first) rows.forEach((r, i) => { r.hang.set(0); r.hang.to(1, { duration: 420, bounce: .35, delay: i * 34 }); });
}
function paintRows() {
  dirty = true;
  const cur = there(goal), today = isoOf(live.t), here = cur?.off && cur.i === live.i ? today : cur?.iso;
  for (const r of rows) {
    r.b.classList.toggle('past', r.iso < today); r.label.style.fontWeight = r.iso === here ? 760 : ''; r.b.setAttribute('aria-current', r.iso === here);
    for (const m of r.marks) { const on = m.item === cur && (!cur.off || r.iso === here), past = m.item.block ? m.item.to <= live.t : m.item.end < today; m.e.classList.toggle('past', past && !on); m.e.style.color = on ? colour.string : ''; m.e.style.fontWeight = on ? 800 : ''; m.load = m.item.block ? weigh(m.item, live.t) : 0; }
  }
}
// How far the big string hangs below its line, worked out once a frame every few pixels; the letters read it from there.
const riders = [], GRID = 4; let lift = 0, big = new Float32Array(1), count = 0;
const grid = () => { count = Math.ceil((W + 8) / GRID) + 2; big = new Float32Array(count); Ring.table(count, k => (k * GRID - 4 + OUT) / L); };
function sample() {
  big.fill(0); const k = drop.x, sl = 4 * slack.x, pull = finger.row < 0 ? finger.d.x : 0;
  for (const r of riders) if (r.sag) { const a = r.x - r.w / 2 + OUT, b = a + r.w, m = r.sag * k / r.deep; for (let i = 0; i < count; i++) big[i] += m * hang(i * GRID - 4 + OUT, a, b, L); }
  for (let i = 0; i < count; i++) { const u = (i * GRID - 4 + OUT) / L; big[i] += sl * u * (1 - u) + (pull ? held(u, finger.u, pull) : 0) - (lift ? lift * u ** 1.7 : 0); }
  ring.add(big);
}
const curve = x => { const k = (x + 4) / GRID, i = Math.max(0, Math.min(count - 2, Math.floor(k))); return big[i] + (big[i + 1] - big[i]) * (k - i); };
function rowSample(r) {
  const a = r.line ||= new Float32Array(count), h = (wide ? 1.5 : 1) * .105 * r.hang.x * 4, pull = rows[finger.row] === r ? finger.d.x : 0; a.fill(0);
  for (const m of r.marks) if (m.load) { const w = m.x1 - m.x0; for (let i = Math.max(0, Math.ceil((m.x0 + 4) / GRID)); i * GRID - 4 < m.x1 && i < count; i++) { const u = (i * GRID - 4 - m.x0) / w; a[i] = h * m.load * u * (1 - u); } }
  if (pull) for (let i = 0; i < count; i++) a[i] += held((i * GRID - 4 + OUT) / L, finger.u, pull);
  r.ring.add(a); return x => { const k = (x + 4) / GRID, i = Math.max(0, Math.min(count - 2, Math.floor(k))); return a[i] + (a[i + 1] - a[i]) * (k - i); };
}
const stroke = (g, a, y, end) => { g.beginPath(); g.moveTo(-4, y + a[0]); let i = 1, x = 0; for (; i < count - 1 && (x = i * GRID - 4) + GRID / 2 < end; i++) g.quadraticCurveTo(x, y + a[i], x + GRID / 2, y + (a[i] + a[i + 1]) / 2); g.stroke(); };

const shown = new Set(), FALL = 5200, PULL = 700; // pixels per second squared
let drawn = [-1, -1];
function draw() {
  // once a frame is enough, however many times the clock asks
  const t = time(), shot = document.timeline?.currentTime; if (shot !== null && shot !== undefined && drawn[0] === shot && drawn[1] === t && !dirty) return; drawn = [shot, t];
  const Y = page.line + room.x, S = s.x, Q = trail.x, lo = Math.floor(S + 1e-6), f = S - lo, two = pair.x, mid = W / 2, close = W * (wide ? .5 : .53), pitch = lerp(page.pitch, close, two), size = lerp(1, page.half, two);
  lift = kite.x * (Y + 10) / ((W * (wide ? .8 : .575) + OUT) / L) ** 1.7; ring.freeze();
  // words, one for each run of classes in the same room
  const a0 = there(lo), b0 = there(lo + 1), lo0 = a0 ? loadNow(a0) : 0, lo1 = b0 ? loadNow(b0) : lo0, sagged = .6 * page.sag * lerp(lerp(lo0, lo1, f), lo0 + lo1 * .72, two); const place = new Map(); let p = -step(lo - 1); const from = f * step(lo); riders.length = 0;
  for (let n = lo - 1; n <= lo + 2; n++) {
    const item = there(n); if (item) {
      const x = mid + (p - from) * pitch, near = Math.max(0, 1 - Math.abs(n - S)), id = item.run; let r = place.get(id);
      if (!r) place.set(id, r = { x, load: 0, near: 0, sag: 0, text: wordOf(item), lit: 0 });
      r.sag += near * loadNow(item); if (near >= r.near) { r.near = near; r.load = loadNow(item); r.item = item; }
      const cx = page.left || lerp(mid - page.w / 2, mid - close / 2 - page.w * page.half / 2, two); show(caption(item).e, `translate3d(${(cx + (n - Q) * page.pitch).toFixed(2)}px,${(Y + page.cap + sagged + push.x).toFixed(2)}px,0)`, Math.abs(n - Q) < 1.02 || wide && two < .01 && kite.x < .2 && Math.abs(n - Q) < 1.5);
    }
    p += step(n);
  }
  for (const r of place.values()) {
    if (!r.text) continue; const o = word(r.text, r.load); if (Math.abs(r.x - mid) > W * .5 + page.w * .62) continue;
     r.o = o; r.w = o.w * size; const whole = r.near > 0 ? r.sag / Math.max(r.near, .0001) : r.load;
    r.sag = (r.load ? 6 + .6 * (r.near >= 1 || place.size === 1 ? r.load : lerp(r.load, whole, .0)) : 0) * page.sag + (r.item.i === live.i ? extra.x : 0); r.deep = depth(Math.min(r.w, L * .98), L); riders.push(r);
  }
  sample();
  const fall = air ? Math.max(0, air.h - .5 * FALL * (Math.max(0, t - air.at) / 1000) ** 2) : 0, used = new Set();
  for (const r of riders) {
    used.add(r.o.e); r.o.e.style.visibility = ''; shown.add(r.o.e);
    const spread = 1 + Math.min(.075, Math.max(0, r.sag * drop.x - 14) * .0019 / size) + push.x * .0026 * 844 / H; // a deep sag tips the letters together, so they make room
    for (const l of r.o.letters) {
      const c = r.x + l.x * size * spread, h = Math.max(4, l.half * size), a = curve(c - h), b = curve(c + h), air = reducedMotion() ? 0 : fall;
      l.i.style.transform = `translate3d(${(r.x - r.o.w / 2 - l.x * (1 - size * spread)).toFixed(2)}px,${(Y - r.o.base + (a + b) / 2 - 1.2 - air).toFixed(2)}px,0) rotate(${Math.atan2(b - a, 2 * h).toFixed(4)}rad)${size < .999 ? ` scale(${size.toFixed(4)})` : ''}`;
    }
  }
  for (const e of shown) if (!used.has(e) && e.classList.contains('word')) { e.style.visibility = 'hidden'; shown.delete(e); }
  for (const e of shown) if (e.classList.contains('cap') && e._t !== frame) { e.style.visibility = 'hidden'; shown.delete(e); } frame++;
  // the strings themselves
  const all = dirty; dirty = false; g.clearRect(0, 0, W, page.cut); if (all) g2.clearRect(0, page.cut, W, H); g.strokeStyle = g2.strokeStyle = colour.string;
  const head = run ? run.long * (1 - (1 - clamp((t - run.at) / PULL, 0, 1)) ** 1.7) : 1e9, far = Math.min(W + 4, head - 4); g.lineWidth = wide ? 4 : 3;
  if (far > -4) stroke(g, big, Y, far);
  g2.lineWidth = wide ? 2 : 1.6;
  rows.forEach((r, i) => {
    const from = (i + 1) * (W + 8), through = run && head > from - 8 && !r.drawn; if (run && head > from + W + 40) r.drawn = true;
    const busy = all || through || r.ring.moving || r.hang.moving || finger.row === i || r.busy; r.busy = r.ring.moving || r.hang.moving || finger.row === i; if (!busy) return;
    if (!all) g2.clearRect(0, r.y - page.gap * .5, W, page.gap); r.ring.freeze(); const at = rowSample(r), end = Math.min(W + 4, head - (i + 1) * (W + 8));
    if (end > -4) stroke(g2, r.line, r.y, end);
    for (const m of r.marks) { const e = m.w * m.k * .44, y = r.y + Math.min(at(m.cx - e), at(m.cx + e), at(m.cx)) - page.tiny * 1.03 - 2; if (m.y !== y) { m.y = y; m.e.style.transform = `translate3d(${(m.cx - m.w / 2).toFixed(2)}px,${y.toFixed(2)}px,0)${m.k < 1 ? ` scaleX(${m.k.toFixed(3)})` : ''}`; } }
    const ly = at(38); if (r.ly !== ly) { r.ly = ly; r.label.style.transform = `translateY(${(ly - 5).toFixed(2)}px)`; }
  });
}
let frame = 0, dirty = true;
function show(e, transform, on) { if (!on) return; e._t = frame; if (!shown.has(e)) { shown.add(e); e.style.visibility = ''; } e.style.transform = transform; }

// ---------- telling the rest of the page ----------
function chosen() {
  const item = there(goal), at = item.i === live.i, iso = at && live.mood !== 'before' ? isoOf(live.t) : item.iso; if (!item) return;
  $('date').textContent = formatDate(iso, { weekday: 'long', day: 'numeric', month: 'long' }); $('now').hidden = at;
  buildRows(); paintRows(); const t = say(item, live, string.items), w = wordOf(item); $('say').textContent = [item.block?.room ? `Room ${w}` : '', ...t].filter(Boolean).join('. ');
}
function sky() { const m = minuteOf(live.t), k = m < 330 || m >= 1125 ? 'night' : m >= 990 ? 'dusk' : 'day'; if (root.dataset.sky !== k) root.dataset.sky = k; }
// How the string is strung at this moment. Taut when you have to be somewhere, loose when you don't.
const tune = mood => ({ class: [330, .58], pair: [330, .5], gap: [460, .66], free: [460, .66], morning: [380, .5], done: [560, .62], late: [800, .3], weekend: [760, .5], before: [620, .45], holiday: [700, .4], break: [700, .4], exam: [300, .4], over: [760, .5] })[mood] || [400, .5];
const rest = mood => ({ done: 11, weekend: 20, over: 24, before: 9, late: 12, gap: -6, free: -6 })[mood] || 0;
function settle(opts) {
  const m = live.mood, there_ = there(goal)?.i === live.i; slack.to(there_ ? rest(m) * H / 844 : 0, opts || { duration: tune(m)[0] * 1.3, bounce: .25 });
  kite.to(there(goal)?.off && there(goal).off !== 'exam' ? 1 : 0, opts || { duration: 900, bounce: .12 }); pair.to(there_ && m === 'pair' ? 1 : 0, { duration: 460, bounce: 0 });
  if (there_ && m === 'pair') s.to(goal + .5, { duration: 460, bounce: 0 });
}
const knock = (u, v) => { const [d, b] = tune(live.mood); ring.strike(u, v * H / 844, d, b); };

// The minute turned, or the clock jumped.
function tick(reason) {
  const was = live; if (reason === 'student') { student(); sign(); rows = []; week = ''; places.clear(); places.set(goal, live.i); pool.forEach(o => o.e.remove()); pool.clear(); }
  live = truth(table, string, now()); sky(); measureColours(); caps.forEach(o => o.e.remove()); caps.clear();
  const home = itemAt(goal) === was.i; over.clear();
  if (home && live.i !== was.i) { over.set(was.i, was.load); jump(live.i); after(180, () => knock(.5, live.load ? 420 : -380)); }
  settle(); chosen(); redraw();
}
function measureColours() { const c = getComputedStyle(root); for (const k of ['ground', 'ink', 'soft', 'string']) colour[k] = c.getPropertyValue('--' + k).trim(); document.querySelector('meta[name=theme-color]')?.setAttribute('content', colour.ground); }

// ---------- hands ----------
const rowAt = y => { let b = -1, d = 1e9; rows.forEach((r, i) => { const k = Math.abs(y - 8 - r.y); if (k < d) { d = k; b = i; } }); return b; };
let mode = null, s0 = 0;
function touchRow(x, y) {
  const i = rowAt(y), r = rows[i]; if (i !== finger.row) { release(); finger.row = i; finger.d.set(0); }
  finger.u = clamp((x + OUT) / L, .03, .97); finger.d.to(clamp(y - 8 - r.y, -page.gap * .42, page.gap * .42), { duration: 70, bounce: 0 });
  let best = null, d = 1e9; for (const m of r.marks) { const k = x < m.x0 ? m.x0 - x : x > m.x1 ? x - m.x1 : 0; if (k < d) { d = k; best = m; } }
  if (best && best.item.i !== itemAt(goal)) { buzz(5); jump(best.item.i, { duration: 340, bounce: 0 }); settle(); }
}
function release() { const d = finger.d.x; if (push.target) push.to(0, { duration: 380, bounce: .28 }); if (Math.abs(d) > .5) { const r = finger.row < 0 ? ring : rows[finger.row]?.ring; finger.d.set(0); const [t, b] = tune(live.mood); r?.pluck(finger.u, d, finger.row < 0 ? t : 260, finger.row < 0 ? b + .08 : .62); } else finger.d.set(0); }
drag(document.body, {
  slop: 3,
  start({ y, x, e }) { if (e.target.closest('#now, #note')) return false; about(false); if (y > page.rows - page.gap * .72) { mode = 'rows'; touchRow(x, y); } else { mode = 'wait'; s0 = s.x; } },
  move({ x, y, dx, dy }) {
    if (mode === 'rows') return touchRow(x, Math.max(y, page.rows - page.gap * .6));
    if (mode === 'wait') { if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return; mode = Math.abs(dx) >= Math.abs(dy) ? 'ride' : 'pull'; if (mode === 'ride') { s0 = s.x + dx / page.pitch; pair.to(0, { duration: 260 }); } }
    if (mode === 'ride') { let v = s0 - dx / page.pitch; const a = itemAt(Math.floor(v)), end = string.items.length - 1; if (a < 0) v = s0 - rubber(dx, W) / page.pitch; ride(v, { duration: 30, bounce: 0 }); const n = Math.round(v); if (n !== goal && there(n)) { goal = n; buzz(5); chosen(); settle(); } }
    else { finger.row = -1; finger.u = clamp((x + OUT) / L, .05, .95); const d = rubber(dy, H * .07); finger.d.to(d, { duration: 40, bounce: 0 }); push.to(Math.max(0, d) * .8, { duration: 60, bounce: 0 }); } // a tight string: it gives a little, then hardly at all
  },
  end({ x, y, vx, moved, cancelled }) {
    if (mode === 'rows') { if (Math.abs(finger.d.x) < 6) finger.d.set(9); release(); }
    else if (mode === 'ride') { const n = clamp(Math.round(s0 - 0 + (s.target - s0) + project(0, -vx / page.pitch, .994)), goal - 1, goal + 1); if (there(n) && !cancelled) goal = n; ride(goal, { duration: 420, bounce: .08, velocity: -vx / page.pitch }); chosen(); settle(); after(150, () => knock(.5, Math.min(360, 90 + Math.abs(vx) * .2))); }
    else if (mode === 'pull') release();
    else if (!moved && y > page.line - page.size && y < page.line + 60) { ring.pluck(clamp((x + OUT) / L, .05, .95), 15 * H / 844, ...tune(live.mood)); buzz(6); }
    mode = null;
  },
});
const home = () => { jump(live.i); settle(); after(170, () => knock(.5, 260)); };
$('now').onclick = home;
const about = open => { if (open !== $('about').hidden) return; $('about').hidden = !open; $('note').setAttribute('aria-expanded', open); const a = $('about').getBoundingClientRect().bottom; room.to(open && !wide ? Math.max(0, a + 4 - page.line + page.size * .76) : 0, { duration: 420, bounce: 0 }); };
$('note').textContent = TERM.sample?.short || ''; const sign = () => { $('term').textContent = `${TERM.name}, ${table.who.section}`; }; $('about').textContent = TERM.sample?.long || ''; $('note').onclick = () => about($('about').hidden);
addEventListener('keydown', e => {
  const i = itemAt(goal), cur = there(goal); let to = null;
  if (e.key === 'ArrowRight') to = i + 1; else if (e.key === 'ArrowLeft') to = i - 1; else if (e.key === 'Escape' || e.key === 'Home') return home();
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { const d = e.key === 'ArrowDown' ? 1 : -1; for (let iso = addDays(d > 0 && cur.end || cur.iso, d), n = 0; n < 30; n++, iso = addDays(iso, d)) if (string.byDay[iso]) { const L = string.byDay[iso], m = cur.block?.start ?? 480; to = L.reduce((a, b) => (Math.abs((string.items[b].block?.start ?? 480) - m) < Math.abs((string.items[a].block?.start ?? 480) - m) ? b : a), L[0]); break; } }
  if (to === null || !string.items[to]) return; e.preventDefault(); jump(to); settle(); after(150, () => knock(.5, 240));
});

// ---------- go ----------
function layout() { measure(); pool.forEach(o => o.e.remove()); pool.clear(); caps.forEach(o => o.e.remove()); caps.clear(); shown.clear(); rows = []; week = ''; buildRows(true); chosen(); redraw(); }
student(); sign(); sky(); places.set(0, live.i); layout(); onDraw(draw);
document.fonts.load('600 20px Dor').then(layout);

// ---------- opening ----------
const LAST = 'dor-last';
let seenAt = null; try { seenAt = isPreview ? null : Number(localStorage.getItem(LAST)) || null; } catch { /* private mode */ }
// For a look from the gallery there is no last time, so make it five minutes before the last thing that changed.
function before() {
  if (seenAt) return seenAt; const a = live.a, bs = a.today.blocks; if (live.mood === 'late' || live.mood === 'morning' || live.mood === 'before') return live.t - 36e5;
  const edges = bs.flatMap(b => [b.start, b.end]).filter(m => m <= a.minute); if (edges.length) return live.t - (a.minute - edges.at(-1) + 5) * 6e4;
  const prev = string.items.filter(i => i.block && i.to < live.t).at(-1); return prev ? prev.to - 5 * 6e4 : live.t - 36e5;
}
opening(visit => {
  live = truth(table, string, now()); sky(); measureColours(); over.clear(); ring.still(); air = run = null; mode = null; finger.row = -1; finger.d.set(0); extra.set(0); push.set(0); drop.set(1); rows.forEach(r => { r.hang.set(1); r.ring.still(); });
  const m = live.mood, slackAt = rest(m) * H / 844, off = there(0) && string.items[live.i].off && string.items[live.i].off !== 'exam', [T, B] = tune(m);
  places.clear(); goal = 0; places.set(0, live.i); s.set(0); trail.set(0); pair.set(0); kite.set(0); slack.set(slackAt); chosen();
  if (visit === 'first' && !reducedMotion()) {
    // One string runs through the whole week. Everything was already there, waiting for it.
    const n = rows.length + 1; dirty = true; rows.forEach(r => { r.drawn = false; }); run = { at: 0, long: n * (W + 8) + 8 }; const passes = (i, k) => PULL * (1 - (1 - (i + 1 + k) / n) ** (1 / 1.7)); // a pull of the hand: quick, then easing off
    slack.set(0); rows.forEach((r, i) => { r.hang.set(0); r.hang.to(1, { duration: 380, bounce: .45, delay: passes(i, .5) }); });
    if (!off) { const h = (live.load ? 46 : 16) * H / 844, g0 = live.load ? 70 : 90; air = { h, at: g0 }; drop.set(0); const hit = g0 + Math.sqrt(2 * h / FALL) * 1000; after(hit, () => { drop.to(1, { duration: 400, bounce: .7 }); ring.strike(.44, (live.load ? 760 : 420) * H / 844, T * .9, .72); slack.to(slackAt, { duration: T * 1.6, bounce: .3 }); }); }
    else { kite.to(1, { duration: 1150, bounce: .16, delay: 110 }); }
    rows.forEach((r, i) => after(passes(i, .6), () => r.ring.strike(.3, 70, 260, .55))); after(PULL + 20, () => { run = null; dirty = true; }); if (m === 'pair') settle();
    return;
  }
  const t0 = before(), past = truth(table, string, t0);
  if (past.i !== live.i) { // something ended since: it rides off the way the day goes, and the next thing rides in
    places.set(0, past.i); places.set(1, live.i); over.set(past.i, past.load); slack.set(0); goal = 1; chosen(); ride(1, { duration: 440, bounce: 0 }); slack.to(slackAt, { duration: Math.min(680, T * 1.5), bounce: .24, delay: 90 });
    after(150, () => ring.strike(live.load ? .6 : .4, (live.load ? 420 : -460) * H / 844, T, B)); if (off) kite.to(1, { duration: 620, bounce: .14, delay: 60 }); if (m === 'pair') { s.to(1.5, { duration: 460 }); pair.to(1, { duration: 460 }); }
  } else if (past.load > live.load) { extra.set((past.load - live.load) * .6 * page.sag); extra.to(0, { duration: T * 1.5, bounce: .45 }); } // lighter than you left it
  else if (m === 'morning') { slack.set(30 * H / 844); slack.to(0, { duration: 420, bounce: .34 }); after(40, () => ring.strike(.5, -120, T, B)); } // pulled tight for the day
  else { slack.set(slackAt - 7); slack.to(slackAt, { duration: T * 1.2, bounce: .2 }); if (off) { kite.set(.9); kite.to(1, { duration: 900, bounce: .3 }); } }
});

onChange(tick); addEventListener('resize', layout);
document.addEventListener('visibilitychange', () => { if (document.hidden && !isPreview) try { localStorage.setItem(LAST, now()); } catch { /* private mode */ } });
