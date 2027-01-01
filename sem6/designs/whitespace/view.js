// Draws everything: ink, overprints, white, and type that turns over where it crosses an edge.
// One function of time, distance and place. `z` is how far back you stand: 0 now, 1 the day, 2 the week, 3 the semester.
// Every edge has a place at each distance and travels between them, so nothing is ever swapped for something else.
import { put, figures, figureWidth, widthOf, CAP } from './type.js';
import { tint } from './inks.js';
import { time, LETTERS, pageTitle, reasons, formatDate } from './days.js';
import { TERM, daysBetween, SLOT_START } from '../../core/app.js';

const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ramp = (x, a, b) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const IMG = 9999;

// ---------- where things go ----------
export function layout(W, H, st, sb, { last, friends }) {
  const wide = W >= 760 && W / H > .62, nw = wide ? Math.round(clamp(W * .292, 280, 520)) : W, low = H < 700;
  const range = last - SLOT_START, M = W < 350 ? 18 : W < 375 ? 20 : wide ? (W > 1100 ? 32 : 22) : 24;
  // now
  const short = H < 480, k = H / 84.4, band = (short ? 98 : low ? 128 : 150) + sb, room = low ? 34 : wide && W > 1100 ? 46 : 40;
  const N = { x: 0, w: nw, h: H, M, k, band, hor: H - band, room, sub: low ? 17 : 18, hy: st + (short ? 46 : low ? 54 : 82), ny: H - band + (short ? 36 : low ? 48 : 60), fig: Math.round(H * (short ? .635 : .565)), slit: low ? 52 : 68 };
  N.subGap = Math.round(N.sub * 1.55); N.foot = H - sb - (short ? 14 : low ? 18 : 24); N.unitY = N.fig + Math.round(N.sub * 1.95);
  // the day
  const top = st + (low ? 82 : 110), foot = sb + (low ? 70 : 92);
  const D = { x: 0, w: W, h: H, M, top, s: (H - top - foot) / range, ink: Math.round(W * .41), title: st + (low ? 48 : 74), foot: H - foot };
  D.h50 = D.s * 50; D.room = Math.min(27, D.h50 * .47); D.sub = clamp(D.h50 * .255, 12, 15);
  // the week. On a wide screen it stands beside now, and each day keeps its own margin for type
  const wx = wide ? nw : 0, ww = W - wx, wt = st + (wide ? (short ? 92 : low ? 116 : 158) : low ? 120 : 152), wf = sb + (wide ? (short ? 68 : low ? 74 : 92) : low ? 74 : 82);
  const K = { x: wx, w: ww, h: H, M: wide ? (W > 1100 ? 40 : 20) : M, top: wt, s: (H - wt - wf) / range, title: wide ? st + (short ? 36 : low ? 46 : 74) : D.title, gap: wide ? (ww > 800 ? 20 : 8) : 6 };
  K.col = n => (ww - 2 * K.M - (n - 1) * K.gap) / n; K.named = K.col(5) >= 130 && !short; K.line = K.named || short; K.h50 = K.s * 50;
  // the semester
  const S = { x: wx, w: ww, h: H, M: K.M, top: K.title + (wide ? 50 : 34), foot: sb + (wide && !short ? 60 : 24), lab: wide ? 88 : 62 };
  return { cornerSize: W < 350 ? 16 : 18, W, H, st, sb, wide, low, N, D, K, S, M, range, lanes: friends + 1 };
}
export const laneX = (l, r, i, n) => l + (r - l) * i / n;

// Where now puts the two edges: E, the end of this class, and N, the start of the next one.
export function edges(N, sc, T) {
  const { k, hor, h, slit } = N, none = h + 260;
  if (sc.ends != null) {
    if (sc.starts == null) return { E: Math.min((sc.ends - T) * k, h - slit - 40), N: none };
    if (sc.starts === sc.ends) { const y = Math.min((sc.ends - T) * k, hor); return { E: y, N: y, joined: true }; }
    const n = Math.min((sc.starts - T) * k, hor); return { E: Math.min((sc.ends - T) * k, n - Math.min(slit, (sc.starts - sc.ends) * k)), N: n };
  }
  return { E: 0, N: sc.starts == null ? none : sc.next.outline ? hor : Math.min((sc.starts - T) * k, hor) };
}
// Small type steps over an edge instead of being cut by it.
export function dodge(y, size, e) {
  const top = y - size * .78, bot = y + size * .3, pad = 7;
  for (const c of [e.E, e.N]) if (c > top - pad && c < bot + pad) return c > (top + bot) / 2 ? c - pad - bot : c + pad - top;
  return 0;
}

const runsOf = (() => { const m = new WeakMap(); return bs => { if (m.has(bs)) return m.get(bs); const o = []; for (const b of bs) { const l = o.at(-1); if (l && l.end === b.start && !!l.out === !!b.undecided) l.end = b.end; else o.push({ start: b.start, end: b.end, out: !!b.undecided }); } m.set(bs, o); return o; }; })();

export class View {
  constructor(canvas) { this.canvas = canvas; this.c = canvas.getContext('2d', { alpha: false }); }
  size(W, H, dpr) { this.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; } }
  snap(y) { return Math.round(y * this.dpr) / this.dpr; }

  // m: everything to draw. See main.js for what goes in it.
  draw(m) {
    const { c } = this, L = m.L, ink = m.ink; this.m = m;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.fillStyle = m.paper; c.fillRect(0, 0, L.W, L.H);
    if (L.wide) {
      this.frame(0, 0, L.N.w, L.H, () => this.page(m.today, 0, 0));
      this.frame(L.K.x, 0, L.K.w, L.H, () => { this.far(m); this.corner(); }); if (m.cover > .3) { c.fillStyle = ink.ink; c.fillRect(L.K.x, 0, L.K.w, this.snap(m.cover)); }
    } else this.frame(0, 0, L.W, L.H, () => { if (m.z <= 1.0005) this.near(m); else this.far(m); this.corner(); });
    // the foot of each friend’s film, just above the name it belongs to
    c.globalCompositeOperation = 'multiply';
    for (const f of m.feet) { c.globalAlpha = f.a; c.fillStyle = f.colour; c.fillRect(f.x, this.snap(f.y), f.w, 5); }
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  }
  // One sheet: ink first, then the type twice, dark on white and white on ink.
  frame(x, y, w, h, fn) {
    const { c, m } = this; this.solid = []; this.type = [];
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); fn();
    // Dark type is printed too: over a friend’s film it overprints, so it gets darker and stays easy to read.
    c.globalCompositeOperation = m.friends.some(f => f.film.x > .01) ? 'multiply' : 'source-over';
    for (const t of this.type) this.set(t, false);
    c.globalCompositeOperation = 'source-over';
    if (this.solid.length) { c.beginPath(); for (const r of this.solid) c.rect(r[0], r[1], r[2] - r[0], r[3] - r[1]); c.clip(); for (const t of this.type) this.set(t, true); }
    c.restore(); c.globalAlpha = 1;
  }
  set(t, rev) {
    const { c, m } = this; if (t.a * m.intro <= .004) return;
    if (rev && !this.solid.some(r => r[1] < t.y + t.size * .4 && r[3] > t.y - t.size)) return;
    c.globalAlpha = t.a * m.intro; c.fillStyle = rev ? m.paper : t.ink ? m.ink.ink : m.ink.text;
    if (t.fig) figures(c, t.s, t.x, t.y, t.size, t.w, t.align); else { put(c, t.s, t.x, t.y, t.size, t.w, { align: t.align, track: t.track }); if (t.under) c.fillRect(t.x, this.snap(t.y + 5), widthOf(t.s, t.size, t.w), 1); }
  }
  t(s, x, y, size, w, o) { if (s && x < this.m.L.W + 40 && y < this.m.L.H + 400) this.type.push({ s, x, y, size, w, a: 1, ...o }); }
  ink(x0, y0, x1, y1, col, solid = true) { y0 = this.snap(y0); y1 = this.snap(y1); x0 = this.snap(x0); if (x1 <= x0 || y1 <= y0) return; this.c.fillStyle = col; this.c.fillRect(x0, y0, x1 - x0, y1 - y0); if (solid) this.solid.push([x0, y0, x1, y1]); }
  box(x0, y0, x1, y1, col, w = 1.5) { const p = w / 2; if (x1 - x0 < 3 || y1 - y0 < 3) return; this.c.strokeStyle = col; this.c.lineWidth = w; this.c.strokeRect(this.snap(x0) + p, this.snap(y0) + p, x1 - x0 - w, y1 - y0 - w); }

  // The ink of one date: yours from `l`, friends’ from their own lanes between `ll` and `r`. Y maps a minute to the page.
  // past: the minute up to which ink has bleached out.
  column(iso, Y, l, ll, r, past, fade = 1) {
    const { c, m } = this, mine = m.table.day(iso).blocks; if (r < 0 || l > m.L.W) return;
    c.globalCompositeOperation = 'source-over';
    // Friends first, multiplied together on the white. Then yours over them, and their films once more at two fifths:
    // enough to see who else is in class, never enough to muddy your own ink.
    const on = fade > .01 ? m.friends.filter(f => f.film.x > .002) : [], lay = () => { for (const f of on) { const x = laneX(ll, r, f.i + 1, m.L.lanes), dx = (1 - f.film.x) * (r - x); for (const q of runsOf(f.table.day(iso).blocks)) if (!q.out) this.ink(x + dx, Y(q.start), r, Y(q.end), f.colour, false); } };
    if (on.length) { c.globalCompositeOperation = 'multiply'; c.globalAlpha = fade; lay(); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
    for (const q of runsOf(mine)) { const a = Y(q.start), b = Y(q.end); if (q.out) { const p = Y(clamp(past, q.start, q.end)); this.box(l <= 0 ? l - 4 : l, a, r + (r >= m.L.W - 1 && !m.L.wide ? 4 : 0), b, p >= b ? tint(m.ink.ink, .35) : m.ink.ink); } else this.ink(l, a, r, b, m.ink.ink, false); }
    if (on.length) {
      c.save(); c.beginPath(); for (const q of runsOf(mine)) if (!q.out) { const a = this.snap(Y(q.start)); c.rect(l, a, r - l, this.snap(Y(q.end)) - a); } c.clip(); c.globalCompositeOperation = 'multiply'; c.globalAlpha = .4 * fade; lay(); c.restore();
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = fade;
      for (const f of on) { const x = laneX(ll, r, f.i + 1, m.L.lanes), dx = (1 - f.film.x) * (r - x), w = (r - ll) / m.L.lanes; for (const q of runsOf(f.table.day(iso).blocks)) if (q.out) this.box(x + dx + 2, Y(q.start) + 2, Math.min(r, x + dx + w) - 2, Y(q.end) - 2, f.line, 1.25); }
      c.globalAlpha = 1;
    }
    const first = mine[0]?.start ?? 0, seen = Math.max(past, 0);
    if (past > SLOT_START) { c.fillStyle = m.paper; c.globalAlpha = .8; const y0 = this.snap(Y(SLOT_START)) - 1, y1 = this.snap(Y(Math.min(past, 1440))); c.fillRect(Math.min(l, ll) - 1, y0, r - Math.min(l, ll) + 2, y1 - y0); c.globalAlpha = 1; }
    for (const q of runsOf(mine)) if (!q.out && q.end > seen) this.solid.push([this.snap(l), this.snap(Y(Math.max(q.start, seen))), r, this.snap(Y(q.end))]);
    return first;
  }

  // ---------- now and the day ----------
  near(m) { const a = Math.floor(m.p), b = Math.ceil(m.p); for (let i = a; i <= b; i++) if (m.pages[i]) this.page(m.pages[i], (i - m.p) * m.L.W, m.pages[i] === m.today ? m.z : 1); }
  page(pg, ox, z) {
    const m = this.m, { L } = m, { N, D } = L, now = pg === m.today && z < .9995, sc = m.scene;
    const e = now ? m.edge : null, W = L.wide ? N.w : L.W, T = m.T, iso = pg.from, isToday = m.iso === iso, white = pg.kind !== 'day';
    const Yd = q => D.top + (q - SLOT_START) * D.s;
    const nextLen = sc.next ? sc.next.block.end - sc.next.block.start : 50, down = now ? Math.max(N.k, (N.h + 60 - e.N) / nextLen) : 1;
    const Yn = q => (q <= T ? (q - T) * N.k : sc.ends != null && q <= sc.ends ? e.E * (q - T) / Math.max(.001, sc.ends - T) : sc.starts != null && q >= sc.starts ? e.N + (q - sc.starts) * down : Math.min((sc.ends != null ? e.E + (q - sc.ends) * N.k : (q - T) * N.k), e.N));
    const Y = now ? q => lerp(Yn(q), Yd(q), z) : Yd, l = ox + (now ? lerp(0, D.ink, z) : D.ink);

    // the ground: white is free. Test weeks are not, so they get the palest ink
    if (white && (pg.kind === 'exam')) { this.c.fillStyle = tint(m.ink.ink, .1); this.c.fillRect(ox, 0, W, N.h); }
    if (!white) this.column(iso, Y, l, ox + (L.wide ? N.w * .41 : D.ink), ox + W, isToday ? T : iso < m.iso ? 1440 : 0);
    if (now) {
      // after this class, straight into the next: the same ink, one step deeper
      if (sc.ends != null && sc.starts === sc.ends && !white) { const k = (1 - z) * m.tone; if (k > .01) { this.c.globalAlpha = k; this.ink(l, e.E, ox + W, N.h, m.ink.deep, false); this.c.globalAlpha = 1; } }
      if (m.wash > .004 && sc.ends != null) { this.c.globalAlpha = m.wash; this.c.fillStyle = m.ink.deep; this.c.fillRect(l, 0, W, e.E); this.c.globalAlpha = 1; }
      // the ink still lifting while the page opens
      if (sc.ends == null && e.E > .3) this.ink(ox, 0, ox + W, e.E, m.ink.ink);
      // a class on another date waits at the foot of the page
      const away = sc.next && sc.next.iso !== iso, yb = lerp(e.N, N.h + 30, z);
      if (away && !sc.next.outline) this.ink(ox, yb, ox + W, N.h + 40, m.ink.ink);
      if (sc.next?.outline && z < .6) { this.c.globalAlpha = 1 - z / .6; this.c.fillStyle = m.ink.ink; this.c.fillRect(ox, this.snap(yb), W, 1.5); this.c.globalAlpha = 1; }
      this.nowType(pg, ox, z, yb, W);
    }
    if (!now || z > .5) this.dayType(pg, ox, now ? z : 1, isToday ? T : iso < m.iso ? 1440 : 0, now);
  }
  nowType(pg, ox, z, yb, W) {
    const m = this.m, { L } = m, { N, D } = L, sc = m.scene, a = 1 - ramp(z, 0, .3), x = ox + N.M, R = ox + W - N.M, h = sc.here, rowOf = b => b && pg.kind === 'day' && !L.wide ? m.table.day(pg.from).blocks.indexOf(b) : -1;
    const Yd = q => D.top + (q - SLOT_START) * D.s, shift = m.shift;
    const room = (s, b, y, ra = 1, wp = 0) => { const i = rowOf(b); if (i >= 0) { const zt = ramp(z, 0, .66), size = lerp(N.room, D.room, zt); const s2 = b.undecided ? 'Elective' : s === 'No room yet' ? 'No room' : s; this.t(z > .5 ? s2 : s, x, lerp(y, Yd(b.start) + D.room * CAP, zt), b.undecided ? lerp(N.room * .72, D.room * .72, zt) : size, lerp(300, 330, zt) + wp, { a: ra }); } else this.t(s, x, y, s.length > 9 && widthOf(s, N.room, 300) > W - 2 * N.M - 40 ? N.room * .72 : N.room, 300 + wp, { a: a * ra }); };
    const H = m.here.x; // 0 while the last class’s room is still on its way up from the foot
    room(h.room, sc.current, m.hereFoot ? lerp(N.ny, N.hy, H) : N.hy, m.hereFoot ? 1 : H);
    const Ha = ramp(H, .82, 1), sy = N.hy + N.subGap + shift.here, when = h.when, wWhen = when ? widthOf(when, N.sub, 500) + 16 : 0;
    const title = widthOf(h.title, N.sub, 500) + wWhen > W - 2 * N.M ? h.short : h.title;
    this.t(title, x, sy, N.sub, 500, { a: a * Ha, under: h.outline }); if (when) this.t(when, R, sy, N.sub, 500, { a: a * Ha, align: 'right' });
    if (sc.note) this.t(sc.notes.find(n => widthOf(n, N.sub, 500) <= W - 2 * N.M) || sc.notes.at(-1), x, N.hy + N.subGap * 2 + shift.note, N.sub, 500, { a: a * Ha });
    if (sc.figure) {
      // A new minute: the old figure gives way while the size moves to fit the new one.
      const fit = f => { const w = /h|\d{3}/.test(f) ? 150 : 130; return [w, Math.min((N.fig - N.hy - N.subGap * 1.6) / CAP, N.w * .88, (W - 2 * N.M) / figureWidth(f, w))]; };
      const k = m.fresh.x, was = k < 1 && m.was && m.was !== sc.figure ? m.was : null, [w, s1] = fit(sc.figure), [w0, s0] = was ? fit(was) : [w, s1], alike = was && was.replace(/\d/g, '0') === sc.figure.replace(/\d/g, '0'), big = s => lerp(s, s1 * .62, z * z), both = lerp(s0, s1, k), fy = N.fig - z * 40, [o1, o2, i1, i2] = m.turning ? [.02, .4, .6, .96] : [.1, .75, .25, .9];
      if (was && a > 0) this.t(was, x, fy, big(alike ? both : s0), w0, { fig: 1, ink: 1, a: a * (1 - ramp(k, o1, o2)) });
      this.t(sc.figure, x, fy, big(alike ? both : s1), w, { fig: 1, ink: 1, a: a * (was ? ramp(k, i1, i2) : 1) });
    }
    this.t(sc.unit, x, N.unitY + shift.unit, N.sub, 500, { a });
    if (sc.next) {
      const off = yb - m.edge.N, lag = m.still ? 0 : Math.max(0, Math.min(m.edge.N, N.h) - N.hor), ny = N.ny + lag + off * (rowOf(sc.next.block) < 0 ? 1 : 0), b = sc.next.block, nt = ny + N.subGap, w = widthOf(sc.next.when, N.sub, 500) + 16;
      room(sc.next.room, b, ny, 1, this.press('next'));
      this.t(widthOf(sc.next.title, N.sub, 500) + w > W - 2 * N.M ? sc.next.short : sc.next.title, x, nt, N.sub, 500, { a, under: sc.next.outline }); this.t(sc.next.when, R, nt, N.sub, 500, { a, align: 'right' });
    }
    // The imprint, as at the foot of anything printed: whose page this is, which semester, and that the classes are a sample.
    const fa = a * .88 * (m.still ? 1 : 1 - clamp((m.edge.N - N.hor) / 40)); this.t(m.imprint, x, N.foot, 14, 500 + this.press('you'), { a: fa }); if (m.sample) this.t(m.sample, R, N.foot, 14, 500 + this.press('sample'), { a: fa, align: 'right' });
  }
  dayType(pg, ox, z, past, now) {
    const m = this.m, { L } = m, { N, D } = L, x = ox + D.M, a = now ? ramp(z, .6, 1) : 1, Y = q => D.top + (q - SLOT_START) * D.s, day = m.table.day(pg.from), sc = m.scene;
    if (pg.kind !== 'day') return this.off(pg, ox, a);
    this.t(pageTitle(pg), x, D.title, 19, 500, { a }); if (day.swapped) this.t(day.label, x, D.title + 24, 15, 500, { a });
    for (const b of day.blocks) {
      const y = Y(b.start), gone = b.end <= past, k = a * (gone ? .68 : 1), lerped = now && (b === sc.current || (sc.next?.iso === pg.from && b === sc.next.block)), base = y + D.room * CAP, sub = base + D.sub * 1.32;
      if (!lerped) this.t(b.undecided ? 'Elective' : b.room || 'No room', x, base, b.undecided ? D.room * .72 : D.room, (gone ? 220 : 330) + this.press(`${pg.from}:${day.blocks.indexOf(b)}`), { a: k });
      this.t(b.undecided ? 'Which one?' : b.short, x, sub, D.sub, 500, { a: k, under: b.undecided });
      this.t(time(b.start), ox + D.ink - 9, y + D.sub * CAP, D.sub, 500, { a: k, align: 'right' });
    }
    this.bays(pg.from, a, past, ox, (b, k) => {
      const ht = D.s * b.mins, size = this.bayFit(b), w = lerp(260, 160, clamp((size - 50) / 60)), base = Y(b.start) + ht / 2 + size * CAP / 2;
      this.t(b.s, x, base - (1 - k) * 0, size, lerp(w - 60, w, k) + this.press(`${pg.from}:${b.start}`), { fig: 1, ink: 1, a: a * k * (b.end <= past ? .62 : 1) });
      this.t(`${time(b.start)}–${time(b.end)}`, ox + L.W - D.M, base, D.sub, 500, { align: 'right', a: a * k * (b.end <= past ? .68 : 1) });
    });
    { const k = m.shared.x, say = (on, k) => { for (const g of m.closedOf(pg.from, on)) this.t(g.s, x, Y(g.start) + D.s * g.mins / 2 + D.sub * CAP / 2, D.sub + 1, 500, { a: a * k * (g.end <= past ? .68 : 1) }); };
      if (k < 1) say(m.onWas, 1 - ramp(k, 0, .4)); say(m.onIs, k < 1 ? ramp(k, .5, 1) : 1); }
    const end = day.end, all = m.groupEnd(pg.from), y = Y(end) + D.sub * CAP + 12;
    if (end < past) this.t('Done', x, y, D.sub + 1, 500, { a }); else this.t(`Free from ${time(end)}`, x, y, D.sub + 1, 500, { a: a * this.clear(pg.from, end) });
    if (all > end) this.t(`Together from ${time(all)}`, x, Y(all) + D.sub * CAP + 12, D.sub + 1, 500, { a });
  }
  // The line under your last class makes room when shared time starts right there and has figures of its own.
  clear(iso, end) { const m = this.m, k = m.shared.x, hit = on => m.baysOf(iso, on).some(b => b.start === end), now = hit(m.onIs) ? 0 : 1; return k < 1 ? lerp(hit(m.onWas) ? 0 : 1, now, ramp(k, .2, .8)) : now; }
  bayFit(b) { const { D, W } = this.m.L; return Math.min(D.s * b.mins * .84, 210, (W - 2 * D.M - widthOf(`${time(b.start)}–${time(b.end)}`, D.sub, 500) - 20) / figureWidth(b.s, 160)); }
  // White that everyone on the page shares, with its length. When a film comes or goes the figures fade and swell with it.
  bays(iso, a, past, ox, fn) { const m = this.m, k = m.shared.x, was = m.baysOf(iso, m.onWas), is = m.baysOf(iso, m.onIs), key = b => b.start + '-' + b.end; for (const b of is) fn(b, was.some(w => key(w) === key(b)) ? 1 : ramp(k, .3, 1)); if (k < 1) for (const b of was) if (!is.some(w => key(w) === key(b))) fn(b, 1 - ramp(k, 0, .45)); }
  off(pg, ox, a) {
    const m = this.m, { L } = m, { N } = L, x = ox + N.M, sc = m.scene, W = L.W, why = reasons(m.table, pg);
    const n = pg.kind === 'over' ? m.table.semester().length : pg.kind === 'before' ? Math.max(1, daysBetween(m.iso < pg.to ? m.iso : pg.from, pg.to) + 1) : pg.days, s = String(n);
    const big = pg.kind === 'exam' ? 'Tests' : pg.kind === 'over' ? 'Over' : pg.kind === 'before' ? 'Free' : why.some(w => /break/i.test(w)) ? 'Break' : why.length ? (n > 2 ? 'Long weekend' : 'Holiday') : 'Weekend';
    this.t(big, x, N.hy, Math.min(N.room, (W - 2 * N.M - 76) / widthOf(big, 1, 300, -.018)), 300, { a }); this.t(pg.kind === 'over' ? `${TERM.name} is done` : pg.kind === 'before' ? `Classes start on ${formatDate(TERM.teaching[0][0], { weekday: 'long', day: 'numeric', month: 'long' })}` : pageTitle(pg), x, N.hy + N.subGap, N.sub, 500, { a });
    const size = Math.min((N.fig - N.hy - N.subGap * 1.6) / CAP, W * .88, (W - 2 * N.M) / figureWidth(s, 130)); this.t(s, x, N.fig, size, 130, { fig: 1, ink: 1, a });
    this.t(pg.kind === 'over' ? 'classes, and not one left' : pg.kind === 'exam' ? 'days of tests' : pg.kind === 'before' ? (n > 1 ? 'days till class' : 'day till class') : n > 1 ? 'days off' : 'day off', x, N.unitY, N.sub, 500, { a });
    why.filter(w => w !== 'Mid-semester tests' && w !== 'End-semester tests').forEach((w, i) => this.t(w, x, N.unitY + N.subGap * (i + 1.15), N.sub, 500, { a: a * .8 }));
  }

  // ---------- the week and the semester ----------
  far(m) {
    const { L } = m, q = L.wide ? 1 : clamp(m.z - 1), r = clamp(m.z - 2), a = Math.floor(m.wk), b = Math.ceil(m.wk);
    if (r < .001) { for (let i = a; i <= b; i++) if (m.weeks[i]) this.week(m.weeks[i], i, q, 0, (i - m.wk) * L.K.w); }
    else { const c = Math.round(m.wk); m.weeks.forEach((w, i) => this.week(w, i, 1, r, 0, i - c)); this.t(TERM.name, L.S.x + L.S.M, L.K.title, L.wide && !L.low ? 24 : 19, L.wide && !L.low ? 400 : 500, { a: ramp(r, .6, 1) }); }
  }
  rowH() { const { S } = this.m.L; return (S.h - S.top - S.foot) / this.m.weeks.length; }
  week(w, i, q, r, ox, dk = 0) {
    const m = this.m, { L } = m, { D, K, S } = L, days = w.days.filter(d => d.iso.slice(0) && (d.weekday !== 'sunday') && (d.weekday !== 'saturday' || d.blocks.length)), n = Math.max(5, days.length), cw = K.col(n), i0 = m.col, rh = this.rowH();
    const ty = ox0 => ox0, sy = r ? dk * L.H * (1 - r) : 0, a = (dk && !L.wide && q > .999 && r ? 0 : 1) * (1 - ramp(r, 0, .22)), sw = (S.w - 2 * S.M - S.lab) / 6, rowY = S.top + i * rh, ss = (rh - 7) / L.range;
    if (sy > L.H * 1.1 || sy < -L.H * 1.1) return;
    const named = K.named ? .5 : 0;
    if (q > .3 || L.wide) {
      const t = !w.any ? '' : this.weekTitle(w); this.t(t, K.x + ox + K.M, K.title + sy, L.wide && !L.low ? 24 : 19, L.wide && !L.low ? 400 : 500, { a: a * ramp(q, .6, 1) });
    }
    if (r) this.t(formatDate(w.monday, { day: 'numeric', month: 'short' }), S.x + S.M, rowY + 11, 14, 500, { a: ramp(r, .78, 1) });
    if (!w.any) {
      const lx = K.x + ox + K.M, y = lerp(L.H * .5 + sy, rowY + rh / 2 + 5, r), span = `${formatDate(w.monday, { day: 'numeric', month: 'long' })} to ${formatDate(w.days[0].exam ? w.days[0].exam.to : w.to, { day: 'numeric', month: 'long' })}`;
      if (w.label) { this.c.fillStyle = tint(m.ink.ink, .1 ); this.c.globalAlpha = 1; const y0 = lerp(sy + 0, rowY, r), y1 = lerp(sy + L.H, rowY + rh - 7, r), x0 = lerp(K.x + ox, S.x + S.M + S.lab, r), x1 = lerp(K.x + ox + K.w, S.x + S.w - S.M - 6, r); this.c.fillRect(x0, y0, x1 - x0, y1 - y0); }
      this.t(w.label || '', lx, lerp(D.title + sy, rowY, r), 19, 500, { a: a * ramp(q, .6, 1) }); this.t(span, lx, D.title + 26 + sy, 15, 500, { a: a * ramp(q, .5, 1) });
      this.t(w.label, S.x + S.M + S.lab + 10, rowY + rh / 2 + 2, 14, 500, { a: ramp(r, .6, 1) });
      return;
    }
    days.forEach((d, j) => {
      const cx = K.x + ox + K.M + j * (cw + K.gap), px = (j - i0) * L.W, wd = (['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].indexOf(d.weekday));
      let l = lerp(px + D.ink, cx + cw * named, q), x1 = lerp(px + L.W, cx + cw, q), top = lerp(D.top, K.top, q) + sy, s = lerp(D.s, K.s, q);
      if (r) { const sx = S.x + S.M + S.lab + wd * sw; l = lerp(l, sx, r); x1 = lerp(x1, sx + sw - 6, r); top = lerp(top, rowY, r); s = lerp(s, ss, r); }
      const Y = t => top + (t - SLOT_START) * s, past = d.iso < m.iso ? 1440 : d.iso === m.iso ? m.T : 0, today = d.iso === m.iso;
      this.column(d.iso, Y, l, l, x1, past, 1 - ramp(r, 0, .6));
      if (d.kind === 'exam' && r) { this.c.fillStyle = tint(m.ink.ink, .1); this.c.globalAlpha = r; this.c.fillRect(l, Y(SLOT_START), x1 - l, L.range * s); this.c.globalAlpha = 1; }
      // The day you came from keeps its type: rooms and figures shrink with their ink, slide under it and turn white.
      const from = j === i0 && q < 1 && !r && !L.wide, ax = from ? 1 : a * ramp(q, .55, 1), cxm = from || q < 1 ? l - cw * named : cx, big = K.named, hy = K.top + sy - (L.low ? 21 : 27), ah = a * ramp(q, .6, 1);
      if (from) this.t(pageTitle({ from: d.iso, to: d.iso }), px + D.M, D.title, 19, 500, { a: 1 - ramp(q, 0, .4) });
      if (K.line) this.t(`${LETTERS[wd]} ${+d.iso.slice(8)}`, cx, hy, big ? 19 : 15, (today ? 650 : 500) + this.press(d.iso), { a: ah }); else { this.t(LETTERS[wd], cx, hy - 19, 15, (today ? 650 : 500) + this.press(d.iso), { a: ah }); this.t(String(+d.iso.slice(8)), cx, hy, 15, today ? 650 : 500, { a: ah * (today ? 1 : .8) }); }
      if (!d.blocks.length) { this.wrap(d.exam ? 'Tests' : d.kind === 'weekend' ? '' : d.label, cxm, Y(SLOT_START) + 13, cw, big ? 15 : 13, a * ramp(q, .55, 1)); return; }
      if (ax <= 0) return;
      const h50 = s * 50, ts = big ? 14 : cw < 58 ? 11.5 : 12.5, tx = big ? cxm + cw * named : cxm, gone_ = (d.end <= past ? .7 : 1) * ah;
      if (!big || h50 <= 51) this.t(time(d.start), tx, Y(d.start) - 5, ts, 500, { a: gone_ }); if (!big || h50 <= 51) this.t(time(d.end), tx, Y(d.end) + ts * CAP + 5, ts, 500, { a: gone_ * (big ? 1 : this.clear(d.iso, d.end)) });
      for (const b of d.blocks) {
        const gone = b.end <= past, k = ax * (gone ? .7 : 1), y = Y(b.start), name = b.undecided ? 'Elective' : b.room || 'No room';
        if (big) { const rs = clamp(h50 * .41, 15, 25), dy = clamp(h50 * .29, 15, 19); this.t(name, cx, y + rs * CAP, b.undecided ? rs * .8 : rs, (gone ? 220 : 330) + this.press(`${d.iso}:${d.blocks.indexOf(b)}`), { a: k }); const fits = widthOf(b.short, 14, 500) < cw * named - 8; if (h50 > 32) this.t(fits ? b.short : b.tiny, cx, y + rs * CAP + dy, 14, 500, { a: k, under: b.undecided }); if (h50 > 51) this.t(time(b.start), cx, y + rs * CAP + dy * 2, 14, 500, { a: k }); continue; }
        const fs = cw < 58 ? 12 : 13.5, pad = Math.min(7, h50 * .14), e = from ? q : 1, tx2 = from ? lerp(px + D.M, cx + 5, e) : cxm + 5, rs = lerp(b.undecided ? D.room * .72 : D.room, b.undecided ? 11.5 : fs, e), yb = y + lerp(D.room * CAP, fs * CAP + pad, e);
        if (h50 > 20) this.t(name, tx2, yb, rs, lerp(gone ? 220 : 330, 600, e), { a: name === 'No room' ? k * (1 - e) : k });
        const y2 = y + lerp(D.room * CAP + D.sub * 1.32, fs * CAP + pad + fs * 1.2, e);
        if (from) { this.t(b.undecided ? 'Which one?' : b.short, tx2, y2, lerp(D.sub, fs - 1, e), 500, { a: k * (1 - ramp(q, .25, .6)) }); this.t(time(b.start), lerp(px + D.ink - 9, l - 4, e), y + D.sub * CAP, D.sub, 500, { a: k * (1 - ramp(q, 0, .3)), align: 'right' }); }
        if (h50 > 38) this.t(b.undecided ? 'Which?' : b.tiny, tx2, y2, lerp(D.sub, fs - 1, e), 500, { a: from ? k * ramp(q, .5, .9) : k });
      }
      this.bays(d.iso, 1, past, 0, (b, k) => { const e = from ? q : 1, ht = s * b.mins, near = this.bayFit(b), size = lerp(near, Math.min(big ? 64 : 34, K.s * b.mins * .72, (cw - 4) / figureWidth(b.s, 220)), e); this.t(b.s, from ? lerp(px + D.M, cx, e) : cxm, Y(b.start) + ht / 2 + size * CAP / 2, size, lerp(160, 220, e) + this.press(`${d.iso}:${b.start}`), { fig: 1, ink: 1, a: ax * k * (b.end <= past ? .62 : 1) }); });
    });
  }
  wrap(s, x, y, w, size, a) { size *= Math.min(1, w / Math.max(1, ...(s || '').split(' ').map(q => widthOf(q, size, 500)))); let line = ''; for (const word of (s || '').split(' ')) { const next = line ? line + ' ' + word : word; if (line && widthOf(next, size, 500) > w) { this.t(line, x, y, size, 500, { a: a * .85 }); y += size * 1.3; line = word; } else line = next; } this.t(line, x, y, size, 500, { a: a * .85 }); }
  weekTitle(w) { const d = w.days.filter(x => x.blocks.length || (x.weekday !== 'saturday' && x.weekday !== 'sunday')), a = d[0].iso, b = d.at(-1).iso, same = a.slice(0, 7) === b.slice(0, 7); return `${formatDate(a, same ? { day: 'numeric' } : { day: 'numeric', month: 'long' })} to ${formatDate(b)}`; }

  // The way closer and the way further are plain words in the corner. They stay put while pages move under them.
  corner() { const m = this.m; for (const k of m.corner) if (k.a > .01) this.t(k.s, k.x, k.y, m.L.cornerSize, 500 + this.press(k.go) * .8, { align: 'right', ink: 1, a: k.a * (1 - .35 * (m.press.what === k.go ? m.press.k : 0)) }); }
  // What is under a finger grows heavier.
  press(what) { const m = this.m; return m.press.what === what ? m.press.k * 180 : 0; }
}
