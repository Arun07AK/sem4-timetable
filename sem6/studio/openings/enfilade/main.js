import { me, now, store, SECTIONS, onChange, buzz, clock, duration, addDays, daysBetween, mondayOf, weekdayOf, formatDate as setDate, TERM } from '../../../core/app.js';
import { opening, value, onDraw, redraw, after, drag, project } from '../../../core/motion.js';
import { oklch, room as roomTone, wall as wallTone, ink, shift } from './colour.js';
import glyphs, { kern } from './glyphs.js';
import { moment, name, at, when, dayAndDate, dayName } from './moment.js';

const memo = new Map(), once = (key, make) => { let v = memo.get(key); if (v === undefined) memo.set(key, v = make()); return v; }, formatDate = (d, o) => once(d + Object.values(o || {}), () => setDate(d, o)), dayOf = iso => once('day' + iso, () => me().day(iso));
const $ = id => document.getElementById(id), canvas = $('view'), g = canvas.getContext('2d', { alpha: false });
const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, ln = Math.log;
const words1 = n => ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'][n] || n, classes = n => `${words1(n)} class${n === 1 ? '' : 'es'}`;

// ---------- the building ----------
// Every day with classes is a row of rooms. Every door is on one axis and ends at one vanishing point, so walking is one
// number: how deep you are. Past the last door of a day is the outside, and there the next day's door is already waiting.
let days = [], index = new Map(), here = null, spot = { n: 0, j: -1 };
function build() {
  memo.clear();
  const t = me(); days = []; index = new Map(); if (!t) return;
  for (let d = TERM.teaching[0][0]; d <= TERM.teaching.at(-1)[1]; d = addDays(d, 1)) {
    const x = t.day(d); if (!x.blocks.length) continue;
    const spaces = []; x.blocks.forEach((b, i) => { const p = x.blocks[i - 1]; if (p && b.start > p.end) spaces.push({ kind: 'gap', start: p.end, end: b.start, next: b }); spaces.push({ kind: 'room', b, start: b.start, end: b.end }); });
    const m = spaces.length; spaces.forEach((s, j) => { s.t = m > 1 ? lerp(.02, .68, j / (m - 1)) : .3; if (s.kind === 'gap') s.t = Math.min(.9, s.t + .3); });
    index.set(d, days.length); days.push({ iso: d, d: x, wd: weekdayOf(d), spaces });
  }
}
// How wide the next door looks from inside a space: longer classes are deeper rooms. In the room you are in, it grows
// as the minutes go, because you are walking towards it.
const WIDE = () => W >= 900 && W > H, far = wide => (wide ? .74 : WIDE() ? .55 : Math.min(.62, (H - 92 - 213 * U) / (H * 1.045))); // on a phone the door stops below the last line of writing
const still = (mins, wide) => { const k = ln(mins / 20) / ln(3); return wide ? clamp(.72 - .12 * k, .5, .68) : WIDE() ? clamp(.58 - .13 * k, .38, .52) : clamp(.67 - .17 * k, .42, .6); };
function doorIn(n, j, wide) {
  const day = days[n], live = n === spot.n && j === spot.j, F = far(wide);
  if (j < 0) { if (!live || !here?.next) return F - (wide ? .14 : .06); const left = Math.max(0, (daysBetween(here.s.iso, here.s.nextIso) * 1440 + here.next.start) - clk.x); return clamp(F - .06 * Math.log2(1 + left / 30), wide ? .38 : .25, F); }
  const s = day.spaces[j], a = still(s.end - s.start, wide); return live ? lerp(a, F, clamp((clk.x - s.start) / (s.end - s.start), 0, 1)) : a;
}
// On a wide screen the next door stands close in the room you are in, and further off in the rooms beyond.
const doorway = (n, j, z = 1) => (WIDE() ? lerp(doorIn(n, j, false), doorIn(n, j, true), smooth(.86, 1, z)) : doorIn(n, j, false));
const entry = n => ln(1 / cell(n).z); // depth at which the first room fills the screen
function depth(n, j) { let d = entry(n); if (j < 0) return d + ln(doorway(n, -1)); for (let i = 0; i < j; i++) d -= ln(doorway(n, i)); return d; }
const exit = n => depth(n, days[n].spaces.length); // standing outside again, the next day's door ahead

// ---------- the view ----------
const whole = z => { const f = shape(1); return { ...f, w: f.w * z, h: f.h * z, u: f.u * z, room: f.room * z }; }; // the outside wall keeps the shape of the screen
// A wall at scale z: 1 is the room you stand in. On a wide screen a door is still a tall door, and opens out into the
// whole wall as you go through it. fx, fy: where the vanishing point lies within it.
let W = 0, H = 0, D = 1, U = 1, FY = .875, VX = 0, VY = 0;
const FX = .67;
function shape(z) {
  if (!WIDE()) return { w: W * z, h: H * z, fx: FX, fy: FY, u: U * z, c: 1, room: (W - 44 * U) * z };
  const t = smooth(.75, .98, z), w = lerp(H * z / 1.7, W * z, t), u = lerp(w / 390, U * z, t); return { w, h: H * z, fx: lerp(.6, .775, t), fy: FY, u, c: lerp(1, .7, t), room: lerp(w - 44 * u, W * .5 * z, t) };
}
const cam = { n: 0, d: value(0, .0012), side: value(0, .0005), row: value(0, .001) }, clk = value(0, .01), dark = value(0, .002);
let ghost = null, open = false, told = ''; // ghost: the day being left sideways. open: looking at the wall of days
const FIRST = mondayOf(TERM.teaching[0][0]), six = iso => index.has(addDays(mondayOf(iso), 5));
const board = () => (WIDE() ? { x: W - 88 - 5 * 152, pitch: 152, z: 172 / H, top: 118, row: 222 } : { x: 15, pitch: (W - 30) / 5, z: (W - 30) / 5 * .78 / W, top: H < 700 ? 124 : 146, row: (W - 30) / 5 * .78 * H / W + 34 });
// A day's place on the wall of days. A week with a working Saturday stands a little closer together.
function cellAt(iso) {
  const b = board(), wd = (weekdayOf(iso) + 6) % 7, wk = Math.round(daysBetween(FIRST, mondayOf(iso)) / 7), k = six(iso) ? 5 / 6 : 1, z = b.z * k, f = shape(z), full = shape(b.z), p = b.pitch * k;
  return { x: b.x + (p - f.w) / 2 + wd * p, y: b.top + (wk - cam.row.x) * b.row + full.h - f.h, w: f.w, h: f.h, z, f, wk };
}
const cell = n => cellAt(days[n].iso);
function size() {
  W = innerWidth; H = innerHeight; D = Math.min(devicePixelRatio || 1, 2.5); canvas.width = Math.round(W * D); canvas.height = Math.round(H * D);
  U = WIDE() ? Math.min(W / 800, H / 500) : Math.min(W / 390, H / 740); FY = 1 - (WIDE() ? 62 : 78) / (H * (1 - far(WIDE()))); VX = shape(1).fx * W; VY = FY * H;
  if (here) { const j = target.j, out = open ? 0 : depth(cam.n, target.n === cam.n ? j : -1); if (!cam.d.moving) cam.d.set(out); else if (Math.abs(cam.d.target - out) > .003) cam.d.to(out, { duration: 500 }); } redraw();
}

// ---------- drawing ----------
// Every word is one outline, set once and then only scaled, so it is sharp at any size and costs one fill.
const words_ = new Map(), glyph = {};
function word(s) {
  let w = words_.get(s); if (w) return w; const path = new Path2D(); let pen = 0;
  for (let i = 0; i < s.length; i++) { const ch = s[i], q = glyphs[ch]; if (ch === ' ' || !q) { pen += 200; continue; } path.addPath(glyph[ch] ||= new Path2D(q[1]), { a: 1, b: 0, c: 0, d: 1, e: pen, f: 0 }); pen += q[0] + (kern[ch + s[i + 1]] || 0) - 14; }
  w = { path, em: (pen + 14) / 1000, in: s[0] === '1' ? 30 : 62 }; if (words_.size > 300) words_.clear(); words_.set(s, w); return w;
}
const ems = s => word(s).em;
function big(s, x, y, size, color) { const w = word(s), e = D * size / 1000; g.fillStyle = color; g.setTransform(e, 0, 0, e, D * (x + off) - w.in * e, D * y); g.fill(w.path); g.setTransform(D, 0, 0, D, D * off, 0); }
// Small lines keep one font size and are scaled, so nothing is set twice.
const SET = 32; function small(s, x, y, size, weight, room) { g.font = `${weight} ${SET}px Ysabeau`; const e = D * Math.min(size, room * SET / once(weight + s, () => g.measureText(s).width)) / SET; g.setTransform(e, 0, 0, e, D * (x + off), D * y); g.fillText(s, 0, 0); g.setTransform(D, 0, 0, D, D * off, 0); }
let off = 0; // sideways shift of everything being drawn
const quad = (c, ...p) => { g.fillStyle = c; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.fill(); };

function sayings(n, j) { // what is written on the wall of a space
  const live = n === spot.n && j === spot.j, day = days[n];
  if (live) return here.wall; const own = j < 0 ? (day.out ||= {}) : day.spaces[j]; return (own.say ||= saying(day, j));
}
function saying(day, j) {
  if (j < 0) return { big: dayName(day.iso), title: classes(day.d.blocks.length), line: `${at(day.d.start)} to ${at(day.d.end)}`, then: day.d.swapped ? day.d.label : '' };
  const s = day.spaces[j]; if (s.kind === 'gap') return { big: duration(s.end - s.start), title: 'Free', line: `${at(s.start)} to ${at(s.end)}`, then: '' };
  const b = s.b; return { big: b.room || b.tiny, title: name(b), line: `${at(b.start)} to ${at(b.end)}`, then: b.room ? (b.teacher ? `With ${b.teacher}` : '') : b.undecided ? 'Tap to say which one is yours' : 'Room not announced' };
}
function lettering(w, x, y, f, tone, a = 1) { // f: the shape of the wall it is written on
  const u = f.u, show0 = smooth(26, 42, f.w) * a; if (show0 < .01) return;
  const size = Math.min(126 * u, f.room / ems(w.big)), mx = x + 22 * u, base = y + 118 * u;
  g.globalAlpha = show0; big(w.big, mx, base, size, tone.css);
  const t = 25 * u * f.c, l = 20.5 * u * f.c, show = smooth(6.5, 9.5, l) * a;
  if (show > .01 && w.title) { const b = base + 14 * u; g.globalAlpha = show; small(w.title, mx + u, b + 1.12 * t, t, 520, f.room); if (w.line) small(w.line, mx + u, b + 1.12 * t + 1.36 * l, l, 510, f.room); if (w.then) small(w.then, mx + u, b + 1.12 * t + 2.64 * l, l, 400, f.room); }
  g.globalAlpha = 1;
}
const spaceTone = (n, j, nt) => (j < 0 ? wallTone(nt) : roomTone(days[n].wd, days[n].spaces[j].t, nt));
// The colours of a space and of the thickness of the wall around its door: near edge in shade, the rest catching light
// from the room beyond. Worked out once, and again only when night falls.
function paint(n, j) {
  const day = days[n], s = j < 0 ? (day.out ||= {}) : day.spaces[j], nt = Math.round(dark.x * 50) / 50; if (s.paint?.nt === nt) return s.paint;
  const tone = spaceTone(n, j, nt), next = j === day.spaces.length - 1 ? wallTone(nt) : spaceTone(n, j + 1, nt), mix = (k, d = 0) => oklch(clamp(lerp(tone.L, next.L, k) + d, 0, 1), lerp(tone.C, next.C, k), tone.h).css;
  return (s.paint = { nt, tone, ink: ink(tone, day.wd), jamb: [shift(tone, tone.L > .6 ? -.085 : -.06).css, mix(.2, .025), mix(.38), mix(.6)] });
}
function jamb([a, b, c, d], x, y, w, h, fx, fy) {
  const e = .045, ox = x - fx * w * e, oy = y - fy * h * e, ow = w * (1 + e), oh = h * (1 + e); if (w < 26) { g.fillStyle = a; g.fillRect(ox, oy, x - ox, oh); g.fillStyle = b; g.fillRect(ox, oy, ow, y - oy); return; }
  quad(a, ox, oy, x, y, x, y + h, ox, oy + oh); quad(b, ox, oy, ox + ow, oy, x + w, y, x, y); quad(c, ox + ow, oy, ox + ow, oy + oh, x + w, y + h, x + w, y); quad(d, ox, oy + oh, ox + ow, oy + oh, x + w, y + h, x, y + h);
}
// Rooms within rooms, from the one that fills the screen to the last one you can still make out.
function rooms(n, px, py, z, { stop = false, most = 12 } = {}) {
  const nt = dark.x; let j = 0;
  for (let k = 0; k < most; k++) {
    const day = days[n], f = shape(z), x = px - f.fx * f.w, y = py - f.fy * f.h; if (f.w < (stop ? 5 : 2.5)) return;
    if (!day) { g.fillStyle = wallTone(nt).css; g.fillRect(x, y, f.w, f.h); return; }
    const zn = z * (j < day.spaces.length ? doorway(n, j, z) : 1), q = shape(zn), nx = px - q.fx * q.w, ny = py - q.fy * q.h;
    if (!(nx <= 0 && ny <= 0 && nx + q.w >= W && ny + q.h >= H)) { // nothing of it is left once its door fills the screen
      const c = paint(n, j); g.fillStyle = c.tone.css; g.fillRect(x, y, f.w, f.h);
      if (stop && j < 0) return;
      if (q.w > 9) jamb(c.jamb, nx, ny, q.w, q.h, q.fx, q.fy);
      if (f.w > 26) lettering(sayings(n, j), x, y, f, c.ink);
    }
    z = zn; j++; if (j >= day.spaces.length) { n++; j = -1; }
  }
}
function view(n, d) { // one day, seen from depth d
  const c = cell(n), out = depth(n, -1), far = d / out, k = smooth(0, 1, far), px = lerp(c.x + c.f.fx * c.w, VX, k), py = lerp(c.y + c.f.fy * c.h, VY, k), zoom = Math.exp(d), z = c.z * zoom, nt = dark.x, f = shape(z), x0 = px - f.fx * f.w, y0 = py - f.fy * f.h;
  if (!(x0 <= 0 && y0 <= 0 && x0 + f.w >= W && y0 + f.h >= H)) {
    const wt = wallTone(nt), col = ink(wt, days[n].wd), head = 1 - smooth(.04, .3, far), others = 1 - smooth(.3, .66, far), b = board(); g.fillStyle = wt.css; g.fillRect(0, 0, W, H);
    if (others > .002) { // the other days on the wall
      const ox = c.x + c.f.fx * c.w, oy = c.y + c.f.fy * c.h, r0 = Math.floor(cam.row.x) - 1, rows = Math.ceil(H / b.row) + 2;
      for (let r = r0; r < r0 + rows; r++) for (let wd = 0; wd < 6; wd++) {
        const iso = addDays(FIRST, r * 7 + wd); if (iso < TERM.teaching[0][0] || iso > TERM.exams.at(-1).to) continue; const i = index.get(iso); if (wd === 5 && i === undefined) continue;
        const q = cellAt(iso), fq = shape(q.z * zoom), cx = px + (q.x + q.f.fx * q.w - ox) * zoom, cy = py + (q.y + q.f.fy * q.h - oy) * zoom, x = cx - fq.fx * fq.w, y = cy - fq.fy * fq.h; if (x > W || y > H || x + fq.w < 0 || y + fq.h < -40) continue;
        const past = iso < here.s.iso;
        if (i === undefined) { const info = dayOf(iso); g.globalAlpha = others; g.fillStyle = shift(wt, nt > .5 ? .03 : -.035).css; g.fillRect(x, y, fq.w, fq.h); g.globalAlpha = 1; if (info.kind === 'exam') lettering({ big: info.exam.id, title: '' }, x, y, fq, col, others * (past ? .5 : .8)); tag(iso, x, y + fq.h, head, col, WIDE() && info.kind !== 'exam' ? info.label : ''); }
        else { if (i !== n) { rooms(i, cx, cy, q.z * zoom, { stop: true, most: 4 }); const veil = 1 - others * (past ? .38 : 1); if (veil > .01) { g.globalAlpha = veil; g.fillStyle = wt.css; g.fillRect(x - 1, y - 1, fq.w + 2, fq.h + 2); g.globalAlpha = 1; } } tag(iso, x, y + fq.h, head, col, ''); }
      }
      if (head > .002) { // the month, and a clear strip above and below
        const mid = addDays(FIRST, (Math.round(cam.row.target) + 1) * 7 + 2), m = told || formatDate(mid, { month: 'long' }); g.globalAlpha = head; g.fillStyle = wt.css;
        g.fillRect(0, 0, W, b.top - (WIDE() ? 20 : 14)); if (!WIDE()) g.fillRect(0, H - 78, W, 78);
        headline(m, col.css); g.fillStyle = col.css; g.globalAlpha = head; g.font = `560 ${WIDE() ? 16 : 14}px Ysabeau`;
        for (let i = 0; i < 5; i++) g.fillText(['Mon', 'Tue', 'Wed', 'Thu', 'Fri'][i], b.x + i * b.pitch + (b.pitch - shape(b.z).w) / 2, b.top - (WIDE() ? 30 : 22)); g.globalAlpha = 1;
      }
    }
    const zo = z / doorway(n, -1), fo = whole(zo), a = smooth(.56, .86, far); if (a > .004) lettering(sayings(n, -1), px - fo.fx * fo.w, py - fo.fy * fo.h, fo, col, a);
    if (f.w > 6) { g.globalAlpha = smooth(.1, .5, far); jamb(paint(n, -1).jamb, x0, y0, f.w, f.h, f.fx, f.fy); g.globalAlpha = 1; }
  }
  rooms(n, px, py, z);
}
const headAt = () => ({ x: 22 * (WIDE() ? U : 1), y: WIDE() ? 118 * U : H < 700 ? 66 : 80, size: WIDE() ? 126 * U * .8 : 66 });
function headline(s, color) { const h = headAt(), lines = WIDE() && ems(s) * h.size > W * .36 ? s.split(' ') : [s]; lines.forEach((l, i) => big(l, h.x, h.y + i * h.size * .8, Math.min(h.size, (WIDE() ? W * .36 : W - 2 * h.x) / ems(l)), color)); }
function tag(iso, x, y, fade, col, note) { if (fade < .01) return; const today = iso === here.s.iso; g.globalAlpha = fade * (iso < here.s.iso ? .62 : 1); g.fillStyle = col.css; g.font = `${today ? 760 : 540} ${WIDE() ? 16 : 13.5}px Ysabeau`; const d = formatDate(iso, { day: 'numeric' }); g.fillText(d, x, y + (WIDE() ? 21 : 17)); if (note) { const w = g.measureText(d + ' ').width; g.font = `500 ${WIDE() ? 15 : 12}px Ysabeau`; g.fillText(note.split(' ').slice(0, WIDE() ? 2 : 1).join(' ').replace(/,$/, ''), x + w + 2, y + (WIDE() ? 21 : 17)); } g.globalAlpha = 1; }
function draw() {
  if (!days.length) return; g.textBaseline = 'alphabetic'; if ('textRendering' in g) g.textRendering = 'geometricPrecision';
  const y = cam.side.x, one = (n, d, dx) => { off = dx; g.save(); g.setTransform(D, 0, 0, D, D * dx, 0); g.beginPath(); g.rect(0, 0, W, H); g.clip(); view(n, d); g.restore(); off = 0; };
  if (cam.far !== (cam.far = (!open && cam.d.x < depth(cam.n, -1) * .9) || Math.abs(cam.d.x - cam.d.target) > .3 || Math.abs(y) > .02)) document.body.classList.toggle('far', cam.far);
  if (Math.abs(y) < .0004) { g.setTransform(D, 0, 0, D, 0, 0); view(cam.n, cam.d.x); return; }
  // Sideways: through the wall between two days, like a set with its side cut away.
  const thick = 26, span = W + thick, dir = Math.sign(y), other = ghost || { n: clamp(cam.n + dir, 0, days.length - 1), d: null };
  g.setTransform(D, 0, 0, D, 0, 0); const outside = target.j < 0 && (ghost ? ghost.d <= exit(ghost.n) + .01 && ghost.out : false); g.fillStyle = outside ? wallTone(dark.x).css : oklch(.17, .02, 250).css; g.fillRect(0, 0, W, H);
  one(cam.n, cam.d.x, -y * span); if (other.n !== cam.n) one(other.n, other.d ?? depth(other.n, -1), (dir - y) * span);
}

// ---------- where you are ----------
const nightAt = m => Math.max(1 - smooth(375, 440, m), smooth(1085, 1145, m));
function wallWords(m) {
  const s = m.s, n = m.next, left = n ? duration(Math.ceil(s.until - 1e-6)) : '', first = !n ? '' : daysBetween(s.iso, s.nextIso) < 7 ? `${when(s.nextIso, s.iso).replace(/^on /, '').replace(/^t/, 'T')} starts at ${at(n.start)}` : `Classes are back ${when(s.nextIso, s.iso)} at ${at(n.start)}`;
  switch (m.kind) {
    case 'lecture': case 'lab': case 'last': return { big: m.current.room || m.current.tiny, title: m.title, line: m.line, then: m.then };
    case 'gap': return { big: left, title: `Free until ${at(n.start)}`, line: '', then: '' };
    case 'morning': return { big: at(n.start), title: `First class in ${left}`, line: `${classes(m.today.blocks.length)}, done by ${at(m.today.end)}`, then: '' };
    case 'late': return { big: at(n.start), title: 'First class, after some sleep', line: `${classes(m.today.blocks.length)}, done by ${at(m.today.end)}`, then: '' };
    case 'done': return { big: 'Done', title: first, line: '', then: m.then && m.then !== name(n) ? m.then : '' };
    case 'before': return { big: dayName(s.nextIso), title: `${TERM.name} starts`, line: `First class at ${at(n.start)}`, then: '' };
    case 'over': return { big: 'Over', title: 'Nothing left to attend', line: '', then: '' };
    case 'exam': return { big: m.today.exam.id, title: `${m.today.exam.name}, until ${formatDate(m.today.exam.to)}`, line: first, then: '' };
    default: return { big: plain(m.today.label), title: first, line: '', then: m.then && n && m.then !== name(n) ? m.then : '' };
  }
}
function look(first) {
  here = moment(); if (!here) return; here.wall = wallWords(here);
  const s = here.s, old = spot; let n, j = -1;
  if (here.current || here.kind === 'gap') { n = index.get(s.iso); j = days[n].spaces.findIndex(x => s.minute >= x.start && s.minute < x.end); } else n = s.nextIso ? index.get(s.nextIso) : days.length - 1;
  const was = cam.n === old.n && !open && Math.abs(cam.d.target - depth(old.n, old.j)) < .01 && !first;
  const m = s.minute; if (first || Math.abs(clk.target - m) > 30) clk.set(m); else clk.to(m, { duration: 600 });
  const nt = nightAt(m); if (first) dark.set(nt); else dark.to(nt, { duration: 900 });
  if (first) { spot = { n, j }; return; }
  const moved = n !== old.n || j !== old.j;
  if (was && moved) { // the door has reached you: walk through it, then take the new room as where you are
    const to = n === old.n && j > old.j ? depth(n, j) : n === old.n + 1 && j < 0 ? exit(old.n) : null;
    spot = { n, j }; if (to === null) { cam.n = n; cam.d.set(depth(n, j)); target = { n, j }; } else { const d0 = cam.d.x; cam.d.set(d0); fly(n, j, { duration: 800 }); }
  } else { spot = { n, j }; if (was) { const d = depth(n, j); if (!cam.d.moving) cam.d.set(d); else if (Math.abs(cam.d.target - d) > .003) cam.d.to(d, { duration: 500 }); } } // a new minute never cuts a walk short
  words(); remember();
}
// Depth of a space as measured from the day the camera is in now.
function depthFrom(n, j) { if (n === cam.n) return depth(n, j); let d = exit(cam.n); for (let i = cam.n + 1; i < n; i++) d += exit(i) - depth(i, -1); return d + depth(n, j) - depth(n, -1); }
function settle() { // once outside, the next day becomes the day we are in
  while (cam.n < days.length - 1 && cam.d.x >= exit(cam.n) - .0015 && cam.d.target >= exit(cam.n) - .0015) { const e = exit(cam.n), x = cam.d.x - e, v = cam.d.v, t = cam.d.target - e; cam.n++; const o = depth(cam.n, -1); cam.d.set(Math.max(o, o + x)); if (Math.abs(t - x) > .002) cam.d.to(o + t, { duration: 420, velocity: v }); }
}
let cancel = null, target = { n: 0, j: -1 };
function fly(n, j, opts = {}) {
  const o = { duration: 560, bounce: 0, ...opts }; cancel?.(); settle(); target = { n, j }; open = false;
  if (n < cam.n || n > cam.n + 1 || (n !== cam.n && cam.d.x < entry(cam.n) - .2)) { if (cam.d.x < .05) { cam.n = n; } else return slide(n, j, opts); }
  cam.d.to(depthFrom(n, j), o); cancel = after(o.duration * 2.4, settle); words();
}
function slide(n, j = -1, { v, duration: ms = 520 } = {}) { // sideways to another day
  cancel?.(); const dir = Math.sign(n - cam.n) || 1, y = cam.side.x; ghost = { n: cam.n, d: cam.d.x, dir }; cam.n = n; cam.d.set(depth(n, j)); cam.side.set(y - dir); cam.side.to(0, { duration: ms, bounce: 0, velocity: v }); target = { n, j }; open = false;
  cancel = after(ms * 2.2, () => { ghost = null; }); words();
}
function wallView(opts = {}) { settle(); open = true; told = ''; cancel?.(); const wk = Math.round(daysBetween(FIRST, mondayOf(days[cam.n].iso)) / 7); cam.row.set(rowFor(wk)); cam.d.to(0, { duration: 680, bounce: 0, ...opts }); words(); }
const rowFor = wk => clamp(wk - 1, 0, 15);
const isHome = () => !open && target.n === spot.n && target.j === spot.j;
function home(o) { if (open) { cam.n = spot.n; } fly(spot.n, spot.j, { duration: open ? 900 : 560, ...o }); }

const plain = s => s.replace(/ Ji’s birthday$/, '').replace(/’s birthday$/, '').replace(', ', ' ');
function tell(s, iso) { told = plain(s); put('title', `${s}, ${dayAndDate(iso)}`); redraw(); } // what a closed door is, written where the month was

// ---------- words for the buttons, and for anyone who listens instead of looks ----------
const put = (id, s) => { const el = $(id); if (el.textContent !== s) el.textContent = s; };
function words() {
  const s = sayings(target.n, target.j), day = days[target.n], live = isHome();
  put('title', `${s.big}. ${s.title}`); put('line', s.line || ''); put('then', s.then || '');
  put('date', open ? 'Back to now' : dayAndDate(live ? here.s.iso : day.iso)); put('move', open ? '' : live ? 'All days' : 'Back to now'); $('move').hidden = open;
  put('name', `${TERM.name}, ${me().who.section}`); put('sample', TERM.sample ? TERM.sample.short : ''); aside(false);
  const on = open || target.j < 0 ? wallTone(nightAt(here.s.minute)) : spaceTone(target.n, target.j, nightAt(here.s.minute)); document.body.style.setProperty('--ink', ink(on, day.wd).css); document.body.style.setProperty('--wall', on.css);
  const list = days[target.n].d.blocks.map(b => `${at(b.start)} to ${at(b.end)}, ${name(b)}, ${b.room || 'room not announced'}`).join('|'); if ($('day').dataset.s !== list) { $('day').dataset.s = list; $('day').replaceChildren(...list.split('|').map(x => Object.assign(document.createElement('li'), { textContent: x }))); }
}

// ---------- hands ----------
let from = null;
const nodes = () => { const n = cam.n, out = open ? [] : [], m = days[n].spaces.length; out.push({ n, j: null, d: 0 }); for (let j = -1; j < m; j++) out.push({ n, j, d: depth(n, j) }); if (n + 1 < days.length) out.push({ n: n + 1, j: -1, d: exit(n) }); return out; };
drag(canvas, {
  slop: 6,
  start() { cancel?.(); if (!cam.side.moving) settle(); from = { d: cam.d.x, y: cam.side.x, row: cam.row.x, axis: null }; },
  move(p) {
    told = ''; from.axis ||= open ? 'wall' : Math.abs(p.dx) > Math.abs(p.dy) ? 'x' : 'y';
    if (from.axis === 'wall') cam.row.set(clamp(from.row - p.dy / board().row, -.4, 15.4));
    else if (from.axis === 'x') { ghost = null; let y = from.y - p.dx / W; if ((cam.n === 0 && y < 0) || (cam.n === days.length - 1 && y > 0)) y *= .25; cam.side.set(y); }
    else { const max = nodes().at(-1).d; let d = from.d - p.dy * 1.9 / H; if (d < 0) d = 0; if (d > max) d = max + (d - max) * .2; cam.d.set(d); }
  },
  end(p) {
    if (!p.moved) return tap(p);
    if (from.axis === 'wall') { const v = -p.vy / board().row; cam.row.to(clamp(Math.round(project(cam.row.x, v, .9965)), 0, 15), { duration: 620, velocity: v }); return after(40, redraw); }
    if (from.axis === 'x') { const v = -p.vx / W, to = clamp(Math.round(project(cam.side.x, v, .995)), -1, 1), n = clamp(cam.n + to, 0, days.length - 1); if (to && n !== cam.n) { buzz(5); return slide(n, n === spot.n ? spot.j : -1, { v }); } return cam.side.to(0, { duration: 420, velocity: v }); }
    const v = -p.vy * 1.9 / H, all = nodes(), aimAt = project(cam.d.x, v, .9945), i0 = all.reduce((b, q, i) => (Math.abs(q.d - from.d) < Math.abs(all[b].d - from.d) ? i : b), 0); let i = all.reduce((b, q, k) => (Math.abs(q.d - aimAt) < Math.abs(all[b].d - aimAt) ? k : b), 0);
    if (i === i0 && Math.abs(cam.d.x - from.d) > .16) i += Math.sign(cam.d.x - from.d); i = clamp(i, Math.max(0, i0 - 1), Math.min(all.length - 1, i0 + 2)); if (i !== i0) buzz(5);
    const q = all[i]; if (q.j === null) return wallView({ velocity: v, duration: 560 }); fly(q.n, q.j, { velocity: v, duration: 520 });
  },
});
function tap(p) {
  if (open) { for (let r = 0; r < 18; r++) for (let wd = 0; wd < 6; wd++) { const iso = addDays(FIRST, r * 7 + wd), i = index.get(iso); if (wd === 5 && i === undefined) continue; const q = cellAt(iso); if (p.x > q.x - 5 && p.x < q.x + q.w + 5 && p.y > q.y - 8 && p.y < q.y + q.h + 24) { buzz(5); if (i === undefined) { const d = me().day(iso); return tell(iso < TERM.teaching[0][0] || iso > TERM.exams.at(-1).to ? '' : d.label || 'No classes', iso); } cam.n = i; return i === spot.n ? home() : fly(i, -1, { duration: 760 }); } } return; }
  // The deepest room under the finger is the one you meant.
  let n = cam.n, j = target.n === n ? target.j : -1, z = 1, hit = null; const inside = f => p.x > VX - f.fx * f.w - 6 && p.x < VX + (1 - f.fx) * f.w + 6 && p.y > VY - f.fy * f.h - 6 && p.y < VY + (1 - f.fy) * f.h + 6;
  for (let c = 0; c < 6; c++) { z *= j < days[n].spaces.length ? doorway(n, j, z) : 1; j++; if (j >= days[n].spaces.length) { n++; j = -1; } const f = shape(z); if (!days[n] || f.w < 30 || !inside(f)) break; hit = { n, j }; }
  const b = open ? null : days[target.n].spaces[target.j]?.b; if (b?.undecided && (!hit || p.y < H * .32)) return choose(b);
  if (hit) { buzz(5); return fly(hit.n, hit.j, { duration: 620 }); }
  if (!isHome()) home();
}
function ask(title, items, cls) { // a few doors, or a few lines, to choose from
  const el = $('pick'), h = document.createElement('h2'); h.textContent = title; el.className = cls; el.replaceChildren(h, ...items.map(([label, go, note, color, on]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (note) { const i = document.createElement('span'); i.textContent = note; b.append(i); } if (color) { b.style.background = color.css; b.style.color = on.css; } b.onclick = () => { el.hidden = true; go(); }; return b; })); el.hidden = false; return el;
}
function choose(b) { const seen = new Set(), tone = spaceTone(target.n, target.j, dark.x), el = ask('Which one is yours?', b.options.filter(o => !seen.has(o.pick) && seen.add(o.pick)).map(o => [o.title, () => store.set({ [b.elective]: o.pick }), o.room || '']).concat([['Not sure yet', () => {}]]), 'list'); el.style.background = tone.css; el.style.color = ink(tone, days[target.n].wd).css; el.querySelector('button').focus({ preventScroll: true }); }
// Fifteen sections, in the places where the days will stand.
function whichSection() {
  const b = board(), f = shape(b.z), h = headAt(), el = ask('Which section?', SECTIONS.map((s, i) => { const t = roomTone(i % 5 + 1, .04 + .16 * (i / 5 | 0), 0); return [s, () => store.set({ section: s }), '', t, ink(t, i % 5 + 1)]; }), 'doors'), st = el.style;
  st.background = wallTone(0).css; st.color = ink(wallTone(0), 1).css; Object.entries({ x: b.x + (b.pitch - f.w) / 2, top: b.top, w: f.w, h: f.h, gx: b.pitch - f.w, gy: b.row - f.h, hx: h.x, hs: h.size * (WIDE() ? .72 : .78), hy: h.y }).forEach(([k, v]) => st.setProperty('--' + k, v + 'px'));
}
$('date').onclick = () => (open ? home() : wallView()); $('move').onclick = () => (isHome() ? wallView() : home());
function aside(on) { $('note').hidden = !on; $('sample').setAttribute('aria-expanded', on); if (on) put('note', TERM.sample.long); }
$('sample').onclick = () => aside($('note').hidden);
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || !days.length) return; const k = e.key;
  if (open) { if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); cam.row.to(clamp(Math.round(cam.row.target) + (k === 'ArrowDown' ? 1 : -1), 0, 15), { duration: 420 }); } if (k === 'Escape' || k === 'Enter') home(); return; }
  if (k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); settle(); const all = nodes(), i = all.findIndex(q => q.n === target.n && q.j === target.j), q = all[clamp(i + (k === 'ArrowUp' ? 1 : -1), 0, all.length - 1)]; if (q.j === null) wallView(); else fly(q.n, q.j); }
  if (k === 'ArrowLeft' || k === 'ArrowRight') { const n = clamp(cam.n + (k === 'ArrowRight' ? 1 : -1), 0, days.length - 1); if (n !== cam.n) slide(n, n === spot.n ? spot.j : -1); }
  if (k === 'Escape') (isHome() ? wallView() : home());
});
let wheel = 0; addEventListener('wheel', e => { e.preventDefault(); const t = performance.now(); if (t - wheel < 260 || Math.abs(e.deltaY) < 4 || !days.length) return; wheel = t; dispatchEvent(new KeyboardEvent('keydown', { key: (e.deltaY > 0) !== open ? 'ArrowUp' : 'ArrowDown' })); }, { passive: false });

// ---------- the opening ----------
// It starts where you were when you last looked and walks to where you are now, so the length of the walk is the time
// that has passed. With nothing remembered it starts one room back.
const Q = new URLSearchParams(location.search), KEY = 'enfilade-seen';
function remember() { if (!here || Q.has('at')) return; try { localStorage.setItem(KEY, `${here.s.iso} ${here.s.minute | 0}`); } catch { /* private mode */ } }
function remembered() {
  let v = Q.get('seen')?.replace('T', ' ').replace(/(\d+):(\d+)$/, (_, h, m) => h * 60 + +m); if (!v && !Q.has('at')) try { v = localStorage.getItem(KEY); } catch { /* private mode */ }
  if (!v) return null; const [iso, m] = v.split(' '); return iso === here.s.iso && +m <= here.s.minute ? +m : null;
}
function play(visit) {
  look(true); if (!here || !days.length) return; cancel?.(); cancel = null; ghost = null; open = false; cam.side.set(0); cam.n = spot.n; target = { ...spot };
  cam.row.set(rowFor(Math.round(daysBetween(FIRST, mondayOf(days[spot.n].iso)) / 7)));
  const to = depth(spot.n, spot.j), m = here.s.minute, k = here.kind; words();
  if (visit === 'first') { cam.d.set(0); cam.d.to(to * .42, { duration: 860, delay: 40 }); cam.d.to(to, { duration: 960, delay: 260 }); return; }
  const go = (from, ms) => { cam.d.set(from); cam.d.to(to, { duration: ms }); }, room = j => depth(spot.n, Math.max(-1, j));
  const then = remembered(), day = days[spot.n], now = spot.j;
  if (then !== null && here.today.blocks.length && now >= 0) {
    const j = day.spaces.findIndex(x => then < x.end); // the room you were in
    if (then >= day.spaces[0].start && j === now) { clk.set(then); clk.to(m, { duration: 620 }); return go(to - .05, 480); }
    return go(room(Math.max(now - 3, then < day.spaces[0].start ? -1 : j)), 620 + 60 * Math.min(3, now - j));
  }
  if (k === 'lecture') return go(room(now - 1), 620);
  if (k === 'lab') return go(room(now - 1) - .3, 800); // a long room, a long walk in
  if (k === 'last') { clk.set(day.spaces[now].start); clk.to(m, { duration: 900, delay: 60 }); return go(to - .12, 560); } // you stand still, the way out comes nearer
  if (k === 'gap') return go(to + .25, 720); // nobody is waiting: a step back from the next door
  if (k === 'morning') return go(Math.max(0, to - .8), 620); // picks today out of the row of days
  if (k === 'late') return go(to - .07, 1100);
  if (k === 'done' && spot.n > 0) { const n = cam.n = spot.n - 1; cam.d.set(depth(n, days[n].spaces.length - 1)); cam.d.to(exit(n), { duration: 860 }); cancel = after(1500, settle); return; } // out of the last room
  if (k === 'weekend' && spot.n > 0) { ghost = { n: spot.n - 1, d: depth(spot.n - 1, -1), out: true }; cam.d.set(to); cam.side.set(-1); cam.side.to(0, { duration: 760 }); cancel = after(1500, () => { ghost = null; }); return; } // along the outside
  go(to * .56, 900); // a holiday, a break: from among the closed doors
}
build(); addEventListener('resize', () => { if (innerWidth === W && innerHeight === H) return; size(); if (!me()) whichSection(); }); size(); onDraw(draw); if (!me()) whichSection();
document.fonts.ready.then(() => { memo.clear(); redraw(); });
onChange(r => { if (r === 'student') { const on = days.length, t = { ...target }; build(); if (on) { look(true); size(); target = t; cam.n = t.n; cam.d.set(depth(t.n, Math.min(t.j, days[t.n].spaces.length - 1))); words(); } else { $('pick').hidden = true; play('first'); } } else if (days.length) look(); });
opening(play);
