import { TERM, SECTIONS, SLOT_START, SLOT_MINS, MOMENTS, me, now, store, onChange, setMoment, goLive, isLive, isPreview, clock, duration, formatDate, addDays, mondayOf, weekdayOf, daysBetween, isoOf, minuteOf, electiveOptions, addToCalendar, shareCanvas, buzz } from '../../core/app.js';
import { value, onDraw, redraw, drag, opening, after } from '../../core/motion.js';
import { warp, under } from './lens.js';
import { fill, has, naturalWidth } from './letters.js';
import { pair, mixLab, css, rgb } from './ink.js';
import { press, flat } from './press.js';
import { cell, formOf, write, smooth, lerp, HEAVY, FACE } from './view.js';

const $ = id => document.getElementById(id), canvas = $('week'), ctx = $('words').getContext('2d'); // letters that stretch go on one canvas, ordinary text on the other
const g2d = press(canvas) || flat(canvas.getContext('2d', { alpha: false }));
const word = s => [...String(s || '').toUpperCase().normalize('NFKD').replace('ʼ', '’')].filter(c => has(c)).join('');
const slot = minute => (minute - SLOT_START) / SLOT_MINS;
const nudge = () => navigator.userActivation?.hasBeenActive !== false && buzz(4);
const SPRING = { duration: 430, bounce: 0 }, TALL = { duration: 500, bounce: 0 }; // across leads, down follows

// ---------- the screen ----------
let W, H, top, foot, side, K, dpr;
const box = { get h() { return H - top - foot; } };
function measure() {
  const cs = getComputedStyle(document.body), t = parseFloat(cs.paddingTop), b = parseFloat(cs.paddingBottom);
  W = innerWidth; H = innerHeight; dpr = Math.min(3, devicePixelRatio || 1); K = H < 480 ? 1 : W > 1000 ? 1.3 : W > 700 ? 1.15 : 1;
  side = W > 700 ? 20 : 4; top = t + (H < 480 ? 40 : 44 + (K - 1) * 30); foot = b + (H < 480 ? 62 : 84);
  for (const c of [canvas, $('words')]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
}
const share = () => (W > 1000 ? 0.34 : W > 700 ? 0.42 : 0.56);

// ---------- what is on a page: one week ----------
const pages = new Map();
function page(monday) {
  const t = me(), key = monday + JSON.stringify(t.who); if (pages.has(key)) return pages.get(key);
  let days = t.week(monday); days = days.slice(0, days[5].blocks.length ? 6 : 5);
  const last = Math.max(12, ...days.flatMap(d => d.blocks.map(b => slot(b.end))));
  const boxes = days.flatMap((d, i) => [
    ...d.blocks.map(b => ({ id: d.iso + b.id, i, to: i + 1, a: slot(b.start), b: slot(b.end), day: d, block: b, code: word(b.undecided ? (b.elective === 'PE' ? 'Elective' : 'Generic') : b.tiny), big: word(b.undecided ? '?' : b.room), time: clock(b.start).text, title: b.undecided ? `${b.title}, not chosen yet` : b.title, told: !b.undecided && !b.room && `${b.title}, no room yet`, short: b.undecided ? 'Not chosen yet' : b.short })),
    ...d.gaps.map(g => ({ id: `${d.iso}-free-${g.start}`, i, to: i + 1, a: slot(g.start), b: slot(g.end), day: d, gap: g, code: '', big: 'FREE', words: true, time: '', title: '' })),
  ]);
  // Holidays, tests and breaks fill their days from top to bottom, side by side days of the same kind as one.
  for (let i = 0; i < days.length; i++) {
    const d = days[i]; if (d.blocks.length || !['holiday', 'exam', 'break', 'over', 'before'].includes(d.kind)) continue;
    let to = i + 1; while (to < days.length && days[to].kind === d.kind && days[to].label === d.label && !days[to].blocks.length) to++;
    const exam = d.exam, name = exam ? exam.id : d.kind === 'over' ? 'Over' : d.kind === 'before' ? 'Soon' : d.label, run = exam || TERM.breaks.find(r => d.iso >= r.from && d.iso <= r.to);
    boxes.push({ id: d.iso + d.kind, i, to, a: 0, b: last, day: d, whole: true, words: true, code: to - i > 1 ? '' : 'HOLIDAY', big: word(name), time: '', title: exam ? exam.name : d.kind === 'over' ? `${TERM.name} is over` : d.label, short: d.label, run, off: d.kind === 'before' });
    i = to - 1;
  }
  const p = { monday, days, n: days.length, rows: last, boxes: boxes.filter(b => !b.off) }; pages.set(key, p); return p;
}

// ---------- what is true now ----------
// The place the week settles on by itself: where you are, or the next place you have to be.
function rest(t = now()) {
  const s = me().at(t), here = ['class', 'gap', 'morning'].includes(s.phase);
  const iso = here ? s.iso : s.phase === 'exam' || !s.nextIso ? s.iso : s.nextIso, p = page(mondayOf(iso)), today = b => b.day.iso === iso;
  const on = s.phase === 'class' ? p.boxes.find(b => b.block && today(b) && b.block.start === s.current.start)
    : s.phase === 'gap' ? p.boxes.find(b => b.gap && today(b) && s.minute >= b.gap.start && s.minute < b.gap.end)
      : s.next && iso === s.nextIso ? p.boxes.find(b => b.block && today(b) && b.block.start === s.next.start) : p.boxes.find(b => b.whole && iso >= b.day.iso && iso < addDays(b.day.iso, b.to - b.i)) || p.boxes.find(b => b.whole) || p.boxes[0];
  return { s, p, on, live: s.phase === 'class' || s.phase === 'gap', next: here && s.nextIso === iso ? p.boxes.find(b => b.block && today(b) && b.block.start === s.next.start) : null };
}
let R = null, focus = null, opened = false, mode = 'week', shown = null; // focus: a box the student is holding the lens over
const sheets = []; // weeks on screen: the one that stays is last

// How much ink a box gets.
function heat(b) {
  const s = R.s, at = b.day.iso === s.iso ? 0 : b.day.iso < s.iso ? -1 : 1, lit = focus || R.on;
  if (b === lit) return 1;
  if (b.gap) return 0;
  if (b.whole) return at < 0 ? 0.12 : 0.34;
  if (at < 0 || (at === 0 && b.block.end <= s.minute)) return 0.12;
  if (b === R.next) return 0.74;
  return at === 0 || b.day.iso === R.on?.day.iso ? 0.6 : 0.33;
}

// Where every line of a week should stand, as plain numbers.
function plan(p) {
  const w = W - 2 * side, h = box.h, lit = focus ? focus.p === p && focus : R.p === p && R.on, xs = [], ys = [], s = R.s;
  if (opened && lit) { xs.push([lit.i, lit.to, w]); if (!lit.whole) ys.push([lit.a, lit.b, h]); } else if (lit) {
    const cols = lit.to - lit.i; if (cols < p.n) xs.push([lit.i, lit.to, w * Math.min(0.86, share() + (cols - 1) * 0.16)]);
    if (!focus && R.live) {
      const from = slot(s.minute), gone = (from - lit.a) / (lit.b - lit.a), e = gone * gone * (3 - 2 * gone), n = R.next, first = lit.gap ? 0.3 : 0.46;
      ys.push([lit.a, from, 12 * (from - lit.a)], [from, lit.b, Math.max(h * lerp(first, lit.gap ? 0.12 : 0.17, e), 92 * K)]);
      if (n) ys.push([n.a, n.b, Math.max(h * lerp(lit.gap ? 0.26 : 0.09, 0.36, e), 64 * K)]);
    } else if (!lit.whole) ys.push([lit.a, lit.b, h * (lit.gap ? 0.3 : 0.44)]);
  }
  const X = warp(p.n, w, xs), Y = warp(p.rows, h, ys), edge = b => (b === R.on && !focus && R.live && !opened ? slot(s.minute) : b.a);
  return { x: Array.from({ length: p.n + 1 }, (_, i) => side + X(i)), y: Array.from({ length: p.rows + 1 }, (_, i) => top + Y(i)), X, Y, now: R.p === p && R.live ? top + Y(edge(R.on)) : null };
}
function sheet(p, from) {
  const g = { p, heat: new Map(), form: new Map(), head: [], x: from.x.map(v => value(v, 0.05)), y: from.y.map(v => value(v, 0.05)), now: value(from.now ?? top, 0.05), gone: null }; sheets.push(g); return g;
}
const aim = (values, to, spring) => values.forEach((v, i) => { if (Math.abs(v.target - to[i]) > 0.01) v.to(to[i], spring); });
function settle(spring = {}, quick) {
  const p = focus ? focus.p : R.p, flat = quick ? { duration: 1 } : null; let g = sheets.at(-1);
  if (!g || g.p !== p) {
    // Another week: this one is pressed flat against one edge while the other opens from the opposite one.
    const t = plan(p), back = g && p.monday < g.p.monday, fromX = back ? side : W - side;
    if (g) { for (const old of sheets) { old.gone = true; aim(old.x, old.x.map(() => (back ? W - side : side)), SPRING); } after(700, () => { while (sheets.length > 1 && sheets[0].gone) sheets.shift(); }); }
    g = sheet(p, { x: t.x.map(v => (g ? fromX : v)), y: t.y, now: t.now }); p.boxes.forEach(b => { b.still = true; }); after(480, () => p.boxes.forEach(b => { b.still = false; })); // a week that comes in is already set the way it will stand
  }
  const t = plan(p); aim(g.x, t.x, flat || { ...SPRING, ...spring }); aim(g.y, t.y, flat || { ...TALL, ...spring });
  if (t.now !== null) { if (g.hadNow) aim([g.now], [t.now], flat || { ...TALL, ...spring }); else g.now.set(t.now); } g.hadNow = t.now !== null;
  for (const b of p.boxes) { const h = heat(b), v = g.heat.get(b.id); if (!v) g.heat.set(b.id, value(h, 0.004)); else if (v.target !== h) v.to(h, flat || { duration: b === (focus || R.on) ? 260 : 420, bounce: 0, always: true }); }
  p.days.forEach((_, i) => { const o = +(t.x[i + 1] - t.x[i] >= 130); if (!g.head[i]) g.head[i] = value(o, 0.004); else if (g.head[i].target !== o) g.head[i].to(o, flat || { ...SPRING, ...spring }); });
  for (const b of p.boxes) {
    const on = b === R.on && R.live && t.now !== null, bw = t.x[b.to] - t.x[b.i] - 4, f = formOf(bw, top + t.Y(b.b) - (on ? t.now : top + t.Y(b.a)) - (b === (focus || R.on) ? extra.target : 0), K), q = g.form.get(b.id);
    if (!q) g.form.set(b.id, { open: value(f.open, 0.004), tall: value(f.tall, 0.004), roomy: value(f.roomy, 0.004), w: bw }); else { q.w = bw; for (const n in f) if (q[n].target !== f[n]) q[n].to(f[n], flat || { ...TALL, ...spring }); }
  }
  weeks.aim(p.monday, flat); tellDom(p); redraw();
}

// ---------- the weeks of the semester, along the bottom ----------
const weeks = (() => {
  const list = []; for (let d = TERM.teaching[0][0]; d <= TERM.exams.at(-1).to; d = addDays(d, 7)) { const e = TERM.exams.find(x => d >= mondayOf(x.from) && d <= x.to), m = e ? e.id : formatDate(d, { month: 'short' }).toUpperCase(); list.push({ monday: d, group: m, n: String(+d.slice(8)) }); }
  const groups = []; list.forEach((w, i) => { if (groups.at(-1)?.name === w.group) groups.at(-1).to = i + 1; else groups.push({ name: w.group, from: i, to: i + 1 }); });
  let x = null, lit = null; const open = new Map();
  const at = monday => groups.find(g => list.slice(g.from, g.to).some(w => w.monday === monday)) || (monday < list[0].monday ? groups[0] : groups.at(-1));
  // A place for each month's name and, in the open month, for each of its weeks.
  const layout = monday => {
    const g = at(monday), w = W - 2 * side, n = g.to - g.from, name = W > 700 ? 76 : 40, each = n > 1 ? Math.min(W > 700 ? 54 : 34, (w * 0.56 - name) / n) : 0, rest = Math.min(W > 700 ? 104 : 60, (w - name - each * n) / (groups.length - 1)), e = []; let px = side;
    for (const q of groups) { const m = q.to - q.from, size = q === g ? each : 0; e.push(px); px += q === g ? name : rest; for (let k = 0; k < m; k++) { e.push(px); px += size; } e.push(px); if (q === g && m > 1) px += W > 700 ? 18 : 0; } return e;
  };
  const y = () => H - foot + (H < 480 ? 5 : 16);
  return {
    list, hit: py => py > y() - 12 && py < y() + 30,
    find(px) { const t = layout(lit); let i = 0, best = list[0]; for (const g of groups) { const on = g === at(lit); if (px >= t[i]) best = on && g.to - g.from > 1 ? null : list[g.from]; if (best === null) { best = list[g.from]; for (let k = g.from; k < g.to; k++) if (px >= t[i + 1 + k - g.from]) best = list[k]; } i += g.to - g.from + 2; } return best; },
    aim(monday, flat) { lit = monday; const t = layout(monday); if (!x || flat) x = t.map(v => value(v, 0.05)); else aim(x, t, SPRING); for (const g of groups) { const o = g === at(monday) ? 1 : 0, v = open.get(g); if (!v || flat) open.set(g, value(o, 0.004)); else if (v.target !== o) v.to(o, { duration: 340, always: true }); } },
    reset() { x = null; },
    draw(tone, k) {
      if (!x) return; const e = x.map(v => v.x), h = 17 * Math.min(K, 1.15), yy = y(), past = mondayOf(isoOf(now())); let i = 0;
      for (const g of groups) {
        const n = g.to - g.from, o = open.get(g).x, w = e[i + 1] - e[i]; g2d.ink = tone(k * lerp(list[g.to - 1].monday < past ? 0.16 : 0.36, n > 1 ? 0.6 : 1, o)); fill(g2d, g.name, e[i] + 3, yy, Math.min(w - 7, 70), h, HEAVY, { n: 1 });
        if (n > 1 && o > 0.01) for (let q = 0; q < n; q++) { const wk = list[g.from + q], room = e[i + q + 2] - e[i + q + 1] - 8; g2d.ink = tone(k * o * (wk.monday === lit ? 1 : wk.monday < past ? 0.2 : 0.46)); const want = Math.min(room, wk.n.length * 13); fill(g2d, wk.n, e[i + q + 1] + 4 + (room - want) / 2, yy, want, h, HEAVY, { n: 1 }); }
        i += n + 2;
      }
    },
  };
})();

// ---------- painting ----------
let light = null, lightFrom = null, toned = new Map();
const dusk = value(1, 0.002);
const colours = () => { if (!light) return pair(720); const k = dusk.x; return k >= 1 || !lightFrom ? light : [mixLab(lightFrom[0], light[0], k), mixLab(lightFrom[1], light[1], k)]; };
function setLight(quick) {
  const next = pair(minuteOf(now())); if (light && !quick && Math.abs(light[0][0] - next[0][0]) > 0.02) { lightFrom = colours(); dusk.set(0); dusk.to(1, { duration: 900, always: true }); } else if (dusk.target === 1 && !dusk.moving) lightFrom = null; light = next;
  const r = document.documentElement.style; r.setProperty('--paper', css(next[0])); r.setProperty('--ink', css(next[1])); r.setProperty('--soft', css(mixLab(next[0], next[1], 0.72)));
  document.querySelector('meta[name=theme-color]').content = css(next[0]);
}
const extra = value(0, 0.5); // room left open under the class for what the page itself writes there
function texts(b) {
  const s = R.s, at = b.day.iso === s.iso, k = b.block;
  if (b.whole) { const r = b.run; return r ? [`${formatDate(r.from, { day: 'numeric', month: 'short' })} to ${formatDate(r.to, { day: 'numeric', month: 'short' })}`, b.to - b.i < 2 ? '' : s.iso < r.from ? away(r.from) : s.iso <= r.to ? `day ${daysBetween(r.from, s.iso) + 1} of ${daysBetween(r.from, r.to) + 1}` : ''] : [formatDate(b.day.iso), b.day.iso > s.iso ? away(b.day.iso) : '']; }
  if (b.gap) return at && s.minute >= b.gap.start && s.minute < b.gap.end ? [`till ${clock(b.gap.end).text}`, duration(b.gap.end - s.minute)] : [`${clock(b.gap.start).text} to ${clock(b.gap.end).text}`, duration(b.gap.mins)];
  const span = `${k.lab ? 'Lab, ' : ''}${clock(k.start).text} to ${clock(k.end).text}`;
  if (at && s.minute >= k.start && s.minute < k.end) return [`${k.lab ? 'Lab till' : 'till'} ${clock(k.end).text}`, duration(k.end - s.minute)];
  if (b === R.next && s.sameRoom) return [span, 'same room'];
  const first = at ? k.start - s.minute : b === R.on ? s.until : -1;
  return [span, first > 0 ? away(b.day.iso, first) : ''];
}
const away = (iso, m) => { const n = daysBetween(R.s.iso, iso); return n > 1 ? `in ${n} days` : n === 1 ? 'tomorrow' : `in ${duration(m)}`; };
function draw() {
  const [paper, ink] = colours(); if (toned.for !== light || dusk.moving) { toned = new Map(); toned.for = light; } const tone = k => { const q = Math.round(k * 200); let c = toned.get(q); if (!c) toned.set(q, (c = rgb(mixLab(paper, ink, q / 200)))); return c; };
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); g2d.start(W, H, dpr, tone(0)); picker.draw(tone);
  const k = 1 - picker.k.x;
  if (k > 0.001) for (const g of sheets) {
    const x = g.x.map(v => v.x), y = g.y.map(v => v.x), row = u => { const i = Math.min(y.length - 2, Math.floor(u)); return y[i] + (y[i + 1] - y[i]) * (u - i); };
    const hh = Math.min(22 * K, 22), hy = y[0] - hh - 9 * K;
    for (let i = 0; i < g.p.n; i++) {
      const d = g.p.days[i], w = x[i + 1] - x[i] - 4, o = g.p === target().p ? smooth(0, 1, g.head[i].x) * smooth(50, 110, w) : smooth(50, 110, w), px = lerp(Math.min(4, w * 0.1), 7, o), lit = (focus || R.on)?.day.iso === d.iso, at = d.iso < R.s.iso ? 0.16 : 0.36; if (w < 3) continue;
      const iw = w - 2 * px, x0 = x[i] + 2 + px, n = String(+d.iso.slice(8)), nw = Math.min(iw * 0.2, n.length * 17);
      if (o < 1) { g2d.ink = tone(k * at * (1 - o)); fill(g2d, word(d.name)[0], x0, hy, iw, hh, HEAVY, { n: 1 }); }
      if (o > 0) { g2d.ink = tone(k * o * (lit ? 1 : at)); const aw = Math.min(iw - nw - 10, naturalWidth(word(d.name), hh, 0.98)); fill(g2d, word(d.name), x0, hy, aw, hh, HEAVY, { n: 1 }); g2d.ink = tone(k * o * (lit ? 0.5 : at)); fill(g2d, n, x0 + aw + 10, hy, nw, hh, HEAVY, { n: 1 }); }
    }
    for (const b of g.p.boxes) {
      const h = g.heat.get(b.id).x; if (h < 0.01) continue;
      const on = b === R.on && R.live, x0 = x[b.i] + 2, w = x[b.to] - x[b.i] - 4, y0 = on ? g.now.x : row(b.a);
      cell(g2d, ctx, b, x0, y0, w, row(b.b) - y0, { say: () => texts(b), k: K, room: b === focus || (b === R.on && !focus) ? extra.x : 0, tone, heat: k * h, form: g.form.get(b.id) });
    }
  }
  weeks.draw(tone, k); g2d.finish();
}

// ---------- choosing a section ----------
// Five sections across, three batches down. The one you press opens, and your week is inside it.
const picker = (() => {
  const k = value(0, 0.002), x = Array.from({ length: 6 }, () => value(0, 0.05)), y = Array.from({ length: 4 }, () => value(0, 0.05)); let held = null, base = null;
  const areaTop = () => top + 26 * K, areaH = () => H - areaTop() - 24 - (base ? 0 : 0);
  const at = h => { const w = W - 2 * side, X = warp(5, w, h ? [[h[0], h[0] + 1, w * (W > 700 ? 0.3 : 0.36)]] : []), Y = warp(3, areaH(), h ? [[h[1], h[1] + 1, areaH() * 0.46]] : []); return { x: [0, 1, 2, 3, 4, 5].map(i => side + X(i)), y: [0, 1, 2, 3].map(i => areaTop() + Y(i)) }; };
  const place = (t, spring) => { aim(x, t.x, spring || SPRING); aim(y, t.y, spring || TALL); };
  return {
    k, at, get held() { return held; },
    show(quick) { held = null; const t = at(null); if (quick) { t.x.forEach((v, i) => x[i].set(v)); t.y.forEach((v, i) => y[i].set(v)); k.set(1); } else { place(t); k.to(1, { duration: 360, always: true }); } redraw(); },
    hold(px, py) { const t = at(held), i = Math.max(0, Math.min(4, t.x.findLastIndex(v => v <= px))), j = Math.max(0, Math.min(2, t.y.findLastIndex(v => v <= py))); if (!held || held[0] !== i || held[1] !== j) { held = [i, j]; nudge(); place(at(held)); } },
    lit(section) { held = section ? [+section[3] - 1, +section[2] - 1] : null; place(at(held)); },
    // The chosen cell grows past the edges of the screen; the week starts inside it.
    enter(section, spring = {}) {
      const c = [+section[3] - 1, +section[2] - 1], from = { x0: x[c[0]].x, x1: x[c[0] + 1].x, y0: y[c[1]].x, y1: y[c[1] + 1].x }, big = { duration: 620, bounce: 0, ...spring };
      x.forEach((v, i) => v.to(i <= c[0] ? side - (c[0] - i) * 90 : W - side + (i - c[0] - 1) * 90, big)); y.forEach((v, i) => v.to(i <= c[1] ? top - 40 - (c[1] - i) * 120 : H + (i - c[1] - 1) * 120, big)); held = c;
      k.to(0, { duration: 420, always: true }); return from;
    },
    section: () => held && `3Q${held[1] + 1}${held[0] + 1}`,
    draw(tone) {
      if (k.x < 0.004) return; const e = x.map(v => v.x), f = y.map(v => v.x);
      for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) { const on = held && held[0] === i && held[1] === j, a = on && mode === 'week' ? k.x ** 4 : k.x; const w = e[i + 1] - e[i], h = f[j + 1] - f[j] - 12, iw = w - 14, d = (iw - 5) / 2; if (iw < 6 || h < 4) continue; g2d.ink = tone(a * (on ? 0.5 : held ? 0.14 : 0.26)); fill(g2d, String(j + 1), e[i] + 7, f[j] + 6, d, h, HEAVY, { n: 1 }); g2d.ink = tone(a * (on ? 1 : held ? 0.3 : 0.72)); fill(g2d, String(i + 1), e[i] + 12 + d, f[j] + 6, d, h, HEAVY, { n: 1 }); }
      if (base === null) { ctx.fillStyle = css(colours()[1]); const alpha = smooth(0.6, 1, k.x); write(ctx, W < 380 ? 'Which section? 3Q…' : 'Which section are you in? 3Q…', side + 7, areaTop() - 20, 19 * K, { alpha }); write(ctx, TERM.name, W - side - 7, areaTop() - 20, 19 * K, { alpha, align: 'right' }); }
    },
  };
})();

// ---------- the page around the canvas ----------
function tellDom(p) {
  $('who').hidden = mode !== 'week'; $('who').textContent = `${me().who.section}, ${TERM.name}`; $('who').ariaLabel = `Section ${me().who.section}. Change section or electives`;
  $('sample').hidden = !TERM.sample || mode !== 'week'; if (TERM.sample) $('sample').textContent = TERM.sample.short; $('back').hidden = !focus || opened || mode !== 'week' || (mouse && p === R.p);
  const n = mode === 'week' && $('back').hidden && !opened ? news() : null; $('news').hidden = !n; if (n) { $('news').textContent = n.text; $('news').onclick = () => showWeek(mondayOf(n.iso), n.iso); }
  const lit = focus || R.on, [l, r] = lit ? texts(lit) : ['', ''], line = lit ? [lit.title || 'Free', lit.block && (lit.block.room ? `room ${lit.block.room}` : 'room not announced'), `${lit.day.name} ${formatDate(lit.day.iso)}`, l, r].filter(Boolean).join(', ') : '';
  if ($('say').textContent !== line) $('say').textContent = line;
  $('heading').textContent = `Timetable of section ${me().who.section}, ${TERM.name}`;
  if (shown !== p) { shown = p; $('list').replaceChildren(...p.boxes.filter(b => !b.gap).map(b => { const e = document.createElement('button'), q = b.block; e.textContent = `${b.day.name} ${formatDate(b.day.iso)}: ${q ? `${clock(q.start).text} to ${clock(q.end).text}, ${b.title}, ${q.room || 'room not announced'}` : b.title}`; e.onfocus = () => { if (!opened) hold(p, b); }; e.onclick = () => openBox(p, b); return e; })); }
}

// The one thing ahead that could catch someone out.
function news() {
  const s = R.s, day = iso => formatDate(iso, { weekday: 'long' });
  if (s.today.swapped) return { iso: s.iso, text: `${s.today.runs[0].toUpperCase() + s.today.runs.slice(1)}’s classes today` };
  if (s.swapSoon) return { iso: s.swapSoon, text: `${day(s.swapSoon)} is a working day` };
  if (s.examIn !== null && s.examIn <= 14 && s.phase !== 'exam') return { iso: s.exam.from, text: `${s.exam.id} ${s.examIn === 1 ? 'tomorrow' : `in ${s.examIn} days`}` };
  if (s.holidaySoon) return { iso: s.holidaySoon, text: `${day(s.holidaySoon)} is off` };
  return null;
}

// ---------- moving the lens ----------
let idle, mouse = false; // mouse: the lens is only hovering
const rested = () => { clearTimeout(idle); if (focus && !opened) idle = setTimeout(() => { if (!opened && mode === 'week') letGo(); }, 30e3); };
function hold(p, b, spring) { if (!b || (focus === b && sheets.at(-1)?.p === p)) return; b.p = p; if (b === R.on && p === R.p && !b.gap) { letGo(); return; } focus = b; nudge(); settle(spring); rested(); }
function letGo(spring) { focus = null; settle(spring); }
const target = () => sheets.at(-1);
function boxAt(px, py) {
  const g = target(), t = plan(g.p), i = Math.max(0, Math.min(g.p.n - 1, t.x.findLastIndex(v => v <= px))), u = under(t.Y, g.p.rows, py - top), mine = g.p.boxes.filter(b => b.i <= i && b.to > i);
  return mine.find(b => u >= b.a && u < b.b) || mine.sort((a, b) => Math.min(Math.abs(u - a.a), Math.abs(u - a.b)) - Math.min(Math.abs(u - b.a), Math.abs(u - b.b)))[0] || null;
}
function goWeek(step) { const i = weeks.list.findIndex(w => w.monday === target().p.monday) + step; if (weeks.list[i]) showWeek(weeks.list[i].monday, step > 0); }
function showWeek(monday, first = true) { const p = page(monday); if (typeof first === 'string') { const q = p.boxes.find(b => !b.gap && first >= b.day.iso && first < addDays(b.day.iso, b.to - b.i)); if (q) { hold(p, q); return; } } if (R.p.monday === monday) { letGo(); return; } const list = p.boxes.filter(b => !b.gap); hold(p, first ? list.sort((a, b) => a.i - b.i || a.a - b.a)[0] : list.sort((a, b) => b.i - a.i || a.a - b.a)[0]); }

let strip = false, before = null, downAt = 0, lift = 0, dwell;
drag(canvas, {
  slop: 6,
  start({ x, y, e }) {
    downAt = e.timeStamp; mouse = e.pointerType === 'mouse'; lift = e.pointerType === 'touch' ? 26 : 0;
    if (mode === 'pick') { picker.hold(x, y); return true; }
    strip = weeks.hit(y); before = focus || R.on; if (opened) return true;
    if (!strip && e.pointerType !== 'mouse') { const b = y < top ? null : boxAt(x, y); if (b && b !== before) hold(target().p, b); }
  },
  move({ x, y }) {
    if (mode === 'pick') { picker.hold(x, y - lift); return; } if (opened) return;
    if (strip) { clearTimeout(dwell); const w = weeks.find(x).monday; if (w !== target().p.monday) dwell = setTimeout(() => showWeek(w), 70); return; }
    const b = boxAt(x, y - lift); if (b && b !== (focus || R.on)) hold(target().p, b);
  },
  end({ x, y, dx, dy, vx, vy, moved, cancelled, e }) {
    clearTimeout(dwell); if (cancelled) return;
    if (mode === 'pick') { choose(picker.section()); return; }
    if (opened) { closeBox(); return; }
    if (strip) { showWeek(weeks.find(x).monday); return; }
    // A quick flick turns the week; a slow slide only moves the lens.
    if (moved && (e?.timeStamp ?? downAt) - downAt < 320 && Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy) && Math.abs(vx) > 350) { goWeek(vx < 0 ? 1 : -1); return; }
    if (!moved) { const b = y < top ? null : boxAt(x, y); if (!b) return; if (b === before) openBox(target().p, b); else hold(target().p, b); }
  },
});
canvas.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || e.buttons || opened) return; if (mode === 'pick') { picker.hold(e.clientX, e.clientY); return; } if (weeks.hit(e.clientY) || e.clientY < top) return; const b = boxAt(e.clientX, e.clientY); if (b && b !== (focus || R.on)) { mouse = true; hold(target().p, b); } });
canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && focus && !opened && mode === 'week' && target().p === R.p) letGo({ duration: 620 }); });
addEventListener('keydown', e => {
  if (!$('page').hidden) { if (e.key === 'Escape') closePage(); return; } if (mode !== 'week' || e.metaKey || e.ctrlKey || e.altKey) return;
  const g = target(), b = focus || R.on, list = i => g.p.boxes.filter(q => !q.gap && q.i <= i && q.to > i).sort((p, q) => p.a - q.a), near = i => list(i).sort((p, q) => Math.abs(p.a - b.a) - Math.abs(q.a - b.a))[0];
  const side2 = d => { for (let i = (d > 0 ? b.to : b.i - 1); i >= 0 && i < g.p.n; i += d) { const q = near(i); if (q) return hold(g.p, q); } goWeek(d); };
  const keys = { ArrowRight: () => side2(1), ArrowLeft: () => side2(-1), ArrowDown: () => { const l = list(b.i), i = l.findIndex(q => q.a > b.a); if (i >= 0) hold(g.p, l[i]); }, ArrowUp: () => { const l = list(b.i).filter(q => q.a < b.a); if (l.length) hold(g.p, l.at(-1)); }, PageDown: () => goWeek(1), PageUp: () => goWeek(-1), Home: () => letGo(), Escape: () => (opened ? closeBox() : letGo()), Enter: () => openBox(g.p, b) };
  if (e.target instanceof HTMLButtonElement && e.key === 'Enter') return; if (keys[e.key] && (!opened || e.key === 'Escape')) { e.preventDefault(); keys[e.key](); }
});

// ---------- one class, full strength ----------
const el = (tag, text, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); if (text) e.textContent = text; e.append(...kids); return e; };
function openBox(p, b) {
  if (!b || b.gap || b.whole) return; if (b.block.undecided) { electives(b.block.elective); return; }
  if (sheets.at(-1).p !== p || (focus || R.on) !== b) hold(p, b); opened = true; const t = me(), k = b.block, missed = new Set(store.get('missed', [])), key = `${b.day.iso}@${k.slots[0]}`, c = t.courses(Infinity, missed).find(q => q.base === k.base);
  const again = page(mondayOf(b.day.iso)).boxes.filter(q => q.block && q.block.base === k.base && q !== b), held = b.day.iso < R.s.iso || (b.day.iso === R.s.iso && k.start <= R.s.minute);
  const m = $('more'); m.replaceChildren(
    el('p', [k.code, k.labName && `lab ${k.labName}`, k.teacher && `with ${k.teacher}`, !k.room && 'room not announced yet'].filter(Boolean).join(', ')),
    ...(again.length ? [el('p', 'Also this week', { className: 'soft' }), el('ul', '', {}, ...again.map(q => el('li', '', {}, el('button', `${q.day.name} ${clock(q.block.start).text}, ${q.block.room || 'room not announced'}${q.block.lab ? ', lab' : ''}`, { onclick: () => { closeBox(); hold(p, q); } }))))] : []),
    ...(c ? [el('p', c.canMiss >= 0 ? `You can miss ${c.canMiss} more hour${c.canMiss === 1 ? '' : 's'} and keep 75%.` : `${-c.canMiss} hours over the limit for 75%.`), ...(held ? [el('button', missed.has(key) ? 'I was there after all' : 'I missed this one', { onclick() { missed.has(key) ? missed.delete(key) : missed.add(key); store.set({ missed: [...missed] }); openBox(p, b); } })] : [])] : []),
    el('button', 'Close', { className: 'shut', onclick: closeBox }));
  m.hidden = false; m.style.cssText = `left:${side + 9}px;right:${side + 9}px;bottom:${foot + 4}px`; const h = m.offsetHeight; extra.to(h + 14, TALL); m.animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' }); settle();
}
function closeBox() { opened = false; $('more').hidden = true; extra.to(0, TALL); settle(); rested(); }

// ---------- full pages of text ----------
function openPage(title, ...kids) { $('page').replaceChildren(el('button', 'Close', { className: 'shut', onclick: closePage }), el('h2', title), ...kids); $('page').ariaLabel = title; if ($('page').hidden) { $('page').hidden = false; $('page').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180 }); } $('page').scrollTop = 0; $('page').querySelector('button').focus({ preventScroll: true }); }
function closePage() { $('page').hidden = true; $('who').focus({ preventScroll: true }); }
function electives(group) {
  const t = me(), cur = t.who[group]; openPage(group === 'PE' ? 'Which Elective-I is yours?' : 'Which Generic Elective is yours?', el('ul', '', { className: 'pick' }, ...electiveOptions(group).map(o => el('li', '', {}, el('button', '', { ariaPressed: String(o.code === cur), onclick: () => { pages.clear(); store.set({ [group]: o.code }); closePage(); } }, el('b', o.title), el('span', o.scheduled ? o.code : `${o.code}, no hours announced`))))));
}
function settings() {
  const t = me(), name = g => electiveOptions(g).find(o => o.code === t.who[g])?.title || 'not chosen yet';
  openPage(`Section ${t.who.section}`, el('ul', '', { className: 'pick' },
    el('li', '', {}, el('button', '', { onclick: () => { closePage(); pick(); } }, el('b', 'Change section'), el('span', 'Fifteen to choose from'))),
    ...['PE', 'GE'].map(g => el('li', '', {}, el('button', '', { onclick: () => electives(g) }, el('b', g === 'PE' ? 'Elective-I' : 'Generic Elective'), el('span', name(g))))),
    el('li', '', {}, el('button', '', { onclick: () => addToCalendar() }, el('b', 'Put classes in my calendar'), el('span', 'With an alert ten minutes before each'))),
    el('li', '', {}, el('button', '', { onclick: poster }, el('b', 'Save the week as a picture'), el('span', 'Story size, for sharing')))));
}
function about() {
  openPage(TERM.sample.short, el('p', TERM.sample.long), el('p', 'See what it looks like at other moments:'), el('ul', '', { className: 'pick small' }, ...(isLive() ? [] : [el('li', '', {}, el('button', '', { onclick: () => { goLive(); closePage(); } }, el('b', 'Back to the real time')))]), ...MOMENTS.map(m => el('li', '', {}, el('button', '', { onclick: () => { focus = null; setMoment(m.t); closePage(); } }, el('b', m.name), el('span', `${formatDate(m.at.slice(0, 10))}, ${clock(minuteOf(m.t)).text}`))))));
}
$('who').onclick = settings; $('sample').onclick = about; $('back').onclick = () => letGo();

// ---------- the week as a picture ----------
function poster() {
  const cv = document.createElement('canvas'), c = cv.getContext('2d'), g = flat(c), w = (cv.width = 1080), h = (cv.height = 1920), p = page(mondayOf(R.p.monday)), [paper, ink] = pair(660); g.start(w, h, 1, rgb(paper));
  const X = warp(p.n, w - 80, []), Y = warp(p.rows, h - 420, []); g.ink = rgb(ink); fill(g, me().who.section, 48, 90, w - 96, 120, HEAVY, { n: 1 });
  p.days.forEach((d, i) => { g.ink = rgb(mixLab(paper, ink, 0.5)); fill(g, word(d.name.slice(0, 3)), 40 + X(i) + 8, 244, X(1) - 16, 30, HEAVY, { n: 1 }); });
  for (const b of p.boxes) { if (b.gap) continue; const x = 40 + X(b.i) + 8, y = 300 + Y(b.a) + 5, bw = X(b.to) - X(b.i) - 16, bh = Y(b.b) - Y(b.a) - 10; g.ink = rgb(mixLab(paper, ink, b.block?.lab ? 0.62 : 1)); fill(g, b.code || b.big, x, y, bw, bh * (b.block?.room ? 0.56 : 1), HEAVY); if (b.block?.room) { g.ink = rgb(mixLab(paper, ink, 0.45)); fill(g, b.big, x, y + bh * 0.56 + 6, bw, bh * 0.44 - 6, HEAVY, { n: 1 }); } }
  c.fillStyle = css(mixLab(paper, ink, 0.7)); c.font = `400 30px ${FACE}`; c.fillText(`${TERM.name}, CSE at Thapar${TERM.sample ? `. ${TERM.sample.short}` : ''}`, 48, h - 52); shareCanvas(cv, `${me().who.section}.png`);
}

// ---------- beginnings ----------
function pick() { mode = 'pick'; opened = false; $('more').hidden = true; extra.set(0); ['who', 'sample', 'back'].forEach(i => ($(i).hidden = true)); picker.show(!me()); $('heading').textContent = `Timetable, ${TERM.name}`; $('say').textContent = 'Which section are you in?'; shown = null; $('list').replaceChildren(...SECTIONS.map(s => el('button', s, { onfocus: () => picker.lit(s), onclick: () => choose(s) }))); }
function choose(section) { if (!section) return; buzz(10); pages.clear(); focus = null; sheets.length = 0; const same = me(); store.set({ section, ...(same ? {} : { PE: '', GE: '' }) }); arrive(section); }
// The week starts as the inside of the section's own cell and opens to the size of the screen.
function arrive(section, spring) {
  mode = 'week'; R = rest(); const c = picker.enter(section, spring), p = R.p, n = p.rows; sheets.length = 0; weeks.reset();
  const g = sheet(p, { x: Array.from({ length: p.n + 1 }, (_, i) => c.x0 + (c.x1 - c.x0) * i / p.n), y: Array.from({ length: n + 1 }, (_, i) => c.y0 + (c.y1 - c.y0) * i / n), now: c.y0 + (c.y1 - c.y0) * (R.on ? R.on.a / n : 0) }); g.hadNow = true;
  for (const b of p.boxes) { b.still = true; b.sure = b === R.on || b === R.next; g.heat.set(b.id, value(0, 0.004)); } after(760, () => p.boxes.forEach(b => { b.still = b.sure = false; })); settle({ duration: 640, ...spring }); remember();
}
const remember = () => { if (!isPreview) store.set({ seen: now() }); };
function start(visit) {
  sheets.length = 0; focus = null; opened = false; weeks.reset(); setLight(true); $('more').hidden = true; extra.set(0);
  if (!me()) { pick(); return; }
  mode = 'week'; R = rest(); picker.k.set(0);
  if (visit === 'first') { const s = me().who.section; picker.show(true); picker.lit(s); arrive(s); return; }
  // Coming back: the week is as you left it, and then catches up. The letters are pressed by the time that went by.
  const t = now(), last = store.get('seen', null), from = last && t - last < 3 * 864e5 && t > last ? last : t - 40 * 6e4, real = R; let was = null;
  try { const s0 = me().at(from); if (mondayOf(s0.iso) === R.p.monday) { R = rest(from); was = plan(R.p); } } catch { /* nothing to come back to */ } R = real;
  const g = sheet(R.p, was || plan(R.p)); g.hadNow = true; if (!was) g.y.forEach((v, i) => v.set(lerp(top + box.h * i / (g.y.length - 1), v.x, 0.72)));
  for (const b of R.p.boxes) g.heat.set(b.id, value(heat(b), 0.004)); settle({ duration: 560 }); remember();
}

measure(); addEventListener('resize', () => { measure(); weeks.reset(); if (mode === 'week') { settle({}, true); if (opened) closeBox(); } else picker.show(true); redraw(); });
onChange(why => {
  setLight(); if (mode === 'pick' || !me()) return; if (why === 'student') pages.clear(); const old = focus; R = rest();
  if (why === 'student') { focus = null; if (sheets.length) { const g = sheets.at(-1); g.p = R.p; g.heat.clear(); g.form.clear(); g.head = []; const t = plan(R.p); if (g.x.length !== t.x.length || g.y.length !== t.y.length) { sheets.length = 0; } } shown = null; }
  else if (old) focus = old; settle({ duration: 700 }); remember();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && mode === 'week' && !opened && focus) letGo(); });
document.fonts.load('500 19px Anek').then(redraw); document.fonts.load('400 16px Anek').then(redraw);
g2d.onback = redraw; opening(start); onDraw(draw);
