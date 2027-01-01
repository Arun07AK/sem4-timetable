import { onChange } from '../../../core/app.js';
import { opening, value, onDraw, redraw, drag, project, rubber } from '../../../core/motion.js';
import { makeSheet, width } from './sheet.js';
import { Chain } from './chain.js';
import { student, strip, columns, words, free, hours, label, between, moment, isoAt, dayOf, clock, BANDS, TERM } from './days.js';

const $ = id => document.getElementById(id), root = document.documentElement, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, f) => a + (b - a) * f;
const stage = $('stage'), list = $('list'), weekBtn = $('week'), sample = $('sample'), who = $('who'), about = $('about'), sheet = makeSheet($('sheet'));
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), blend = (a, b, f) => a.map((x, i) => mix(x, b[i], f)), ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
for (const k in BANDS) { const b = BANDS[k]; Object.assign(b, { c: rgb(b.sheet), g: rgb(b.ground) }); b.t = blend(b.g, b.c, .17); }

let table = student(), pages = strip(table), W = 0, H = 0, wide = false, T0 = 0, S = 0, home = 0, ready = false;
const E = value(1, .002);  // how far the ends of the day have drawn in to a thread
const V = value(0, .0005);  // 0: one day fills the screen. 1: the week hangs side by side
const X = value(0, .0005);  // which week
const Q = value(0, .05);    // how far the strip has been moved aside, to read what is behind it
const C = value(1, .0005);  // the colour passing from one day to another
let hot = null, was = null;  // the day whose colour it is, and the one before
const coming = t => pages.find(p => p.end > t && p.chain) || null; // the strip that is on, or the next one to hang
const page0 = t => pages.find(p => p.end > t) || pages.at(-1);
const M = 22, CAP = .7, THREAD = .022;
const em = new Map(), pen = document.createElement('canvas').getContext('2d');
const metric = w => { if (!em.has(w)) { pen.font = '600 200px Rubik'; if ('letterSpacing' in pen) pen.letterSpacing = '-10px'; const m = pen.measureText(w); em.set(w, { w: m.width / 200, l: -m.actualBoundingBoxLeft / 200, b: (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 400 }); } return em.get(w); };

// ---------- where everything hangs when nobody touches it ----------
const soft = m => 1 - Math.exp(-(m - 50) / 50), waist = m => (wide ? .2 : .26) + (wide ? .3 : .34) * Math.exp(-(m - 50) / 70);
const gapFall = m => H * (.17 + .28 * (1 - Math.exp(-m / 80))), nightFall = m => H * (.2 + .36 * (1 - Math.exp(-m / 90)));
const PAD = { top: c => c * .3 + 6, text: c => c * .09 + 12, end: c => c * .26 + 6 };
let bigD = 97, capW = 20, lineW = 24, scaleW = 1, GUT = 4;
function layout(t) {
  const five = Math.max(...pages.flatMap(p => p.bodies.flatMap(b => b.places.map(q => metric(q.word).w))));
  // one day on the screen
  bigD = Math.min((W - 2 * M) / five * CAP, H * .115); let y = 0;
  for (const page of pages) {
    const all = page.bodies.flatMap(b => b.places), today = t >= page.start && t < page.end, rest = today ? all.filter(p => p.end > t) : all, on = today && all.find(p => t >= p.start && t < p.end), n = rest.length, lines = rest.reduce((s, p) => s + p.lines.length, 0) + (on ? 1 : 0);
    const wait = today && !on && n ? gapFall(rest[0].start - t) : 0, head = on ? 0 : wait || H * (n > 2 ? .125 : .2); page.head = H * (n > 2 && !today ? .125 : .2); const tail = H * (n > 2 ? .07 : .16);
    const len = b => H * (n > 2 ? .1 : .135) + H * .1 * soft(b.free), open = page.bodies.filter(b => rest.length && b.start > rest[0].start).reduce((s, b) => s + len(b), 0), first = p => on && p === rest[0] ? Math.max(0, (page.swapped ? 92 : 68) - PAD.top(p.cap)) : 0;
    let k = 1; const need = k => { let s = lines * 24 + (on ? page.swapped ? 64 : 40 : 0); rest.forEach((p, i) => { const c = bigD * k * (today && i && n < 4 ? .8 : 1); s += PAD.top(c) + c + PAD.text(c) + PAD.end(c); }); return s; }, room = H - head - tail - open;
    while (k > .42 && need(k) > room) k -= .01; const spare = clamp((room - need(k)) * .4 / Math.max(n, 1), 0, 36);
    page.y = y; y += page.bodies.length ? page.head : H * .86;
    page.bodies.forEach((b, i) => {
      if (i) { b.len = len(b); if (t >= b.start - b.free && t < b.start) b.len = Math.max(b.len, wait + 70); y += b.len; }
      b.y = y; let z = 0; for (const p of b.places) { const i = rest.indexOf(p); p.cap = bigD * k * (today && i && n < 4 ? .8 : 1); p.top = PAD.top(p.cap) + first(p) + spare * .5; p.y = z; p.h = p.top + p.cap + PAD.text(p.cap) + 24 * (p.lines.length + (p === on ? 1 : 0)) + PAD.end(p.cap) + spare * .5; z += p.h; } b.h = z; y += z;
    });
    if (page.bodies.length) { y += tail; page.chain = new Chain(page.bodies.map(b => b.h / 100), page.bodies.slice(1).map(b => b.len)); }
  }
  // before a day begins there has to be enough thread for it to hang at its distance
  const i = pages.findIndex(p => p.start > t); if (i >= 0 && !pages.some(p => t >= p.start && t < p.end)) { const more = H * 1.25; for (let j = i; j < pages.length; j++) { pages[j].y += more; for (const b of pages[j].bodies) b.y += more; } }
  home = homeAt(t);
  // the week, side by side
  const cw = W / 5, TOP = wide ? 168 : Math.max(104, H * .15), LOW = H - (wide ? 72 : 110); GUT = wide ? 12 : 4; lineW = wide ? 24 : 19; scaleW = wide ? 1 : .6;
  let air = 0; const gapW = b => (wide ? 58 : 26) + (wide ? 58 : 54) * soft(b.free), dropW = p => clamp((p.start % 1440 - 480) * (wide ? .34 : .42), 0, H * .2);
  const tall = (p, c) => air + (wide ? c * .28 + 6 : 9) + c + (wide ? c * .1 + 12 : 9) + lineW * (p.lines.length + (wide && t >= p.start && t < p.end ? 1 : 0)) + (wide ? c * .24 + 8 : 10), heavy = c => Math.max(...pages.map(p => dropW(p) + p.bodies.reduce((s, b, i) => s + (i ? gapW(b) : 0) + b.places.reduce((n, q) => n + tall(q, c), 0), 0)));
  capW = (cw - GUT - (wide ? 40 : 13)) / five * CAP; while (capW > 12 && TOP + heavy(capW) > LOW) capW -= .5; air = clamp((LOW - TOP - heavy(capW)) * .8 / Math.max(...pages.map(p => p.bodies.reduce((n, b) => n + b.places.length, 0))), 0, wide ? 26 : 36);
  for (const page of pages) { let z = TOP + dropW(page); page.bodies.forEach((b, i) => { if (i) z += b.wlen = gapW(b); b.wy = z; let q = 0; for (const p of b.places) { p.wy = q; p.wtop = air * .45 + (wide ? capW * .28 + 6 : 9); q += p.wh = tall(p, capW); } b.wh = q; z += q; }); }
}
const stopOf = page => (page.bodies.length ? page.bodies[0].y - page.head : page.y);
function homeAt(t) {
  const on = pages.find(p => t >= p.start && t < p.end);
  if (on) { if (!on.bodies.length) return stopOf(on); const p = on.bodies.flatMap(b => b.places).find(p => p.end > t); return p.start <= t ? p.body.y + p.y : p.body.y - gapFall(p.start - t); }
  const next = pages.find(p => p.start > t); if (!next) return stopOf(pages.at(-1)) + H;
  if (!next.bodies.length) return stopOf(next) - H * .3;
  // no number may be cut in two by the bottom of the screen
  const all = next.bodies.flatMap(b => b.places), cut = f => all.some(p => { const y = f + p.body.y - next.bodies[0].y + p.y + p.top; return y < H + 4 && y + p.h - p.top > H; }); let f = nightFall(next.start - t); for (let d = 0; d < H * .16; d += 6) { if (!cut(f - d)) { f -= d; break; } if (!cut(f + d * .5)) { f += d * .5; break; } }
  return next.bodies[0].y - f;
}
const near = (p, d) => { let i = pages.indexOf(p) + d; while (pages[i] && !pages[i].bodies.length) i += d; return pages[i]; }; // the strip before or after
const pageAt = s => { let i = 0; while (i + 1 < pages.length && stopOf(pages[i + 1]) <= s + H * .55) i++; return i; };
const weekOf = p => p.cols[0].wk;

// ---------- words ----------
const shown = new Map();
function make(key, cls, html) { let el = shown.get(key); if (!el) { el = document.createElement('div'); el.className = cls; el.innerHTML = html; list.append(el); shown.set(key, el); } return el; }
const colour = (el, c) => { if (el.c !== c) { el.c = c; el.style.color = c; } }, fade = (el, o) => { o = clamp(o, 0, 1); o = o < .01 ? 0 : o > .99 ? 1 : +o.toFixed(2); if (el.o !== o) { el.o = o; el.style.opacity = o; el.style.visibility = o ? '' : 'hidden'; } };
const move = (el, x, y, k) => { el.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)` + (k ? ` scale(${k.toFixed(4)})` : ''); };
const rows = (w, brief) => w.rows.map(r => { const c = r.on ? ' class="on"' : r.past ? ' class="past"' : ''; return `<dt${c}>${brief ? r.at : r.time}</dt>${brief ? '' : `<dd${c}>${r.name}</dd>`}`; }).join('') + (w.tail && !brief ? `<dd class="tail">${w.tail}</dd>` : '');
function placeEl(p) {
  let el = shown.get(p); if (el) return el; el = make(p, p.page.cols[0].n === 6 ? 'place six' : 'place', `<b>${p.word}</b><dl class="d"></dl><dl class="w"></dl>` + (!wide && p.page.swapped && p === p.body.places.find(q => q.end > T0) && p.start <= T0 ? `<p>${p.page.swapped}</p>` : '')); [el.num, el.d, el.w] = el.children; write(p, el); return el;
}
function write(p, el) {
  const w = words(p, T0, wide), key = JSON.stringify(w); if (el.key === key) return; el.key = key; el.d.innerHTML = wide ? '' : rows(w); el.w.innerHTML = rows(w, !wide);
  el.d.style.top = p.cap + PAD.text(p.cap) + 'px'; if (el.children[3]) el.children[3].style.top = 46 - p.top + 'px'; el.w.style.top = capW + (wide ? capW * .1 + 12 : 9) + 'px'; el.size = 0; // the numbers of a day gone by stay, quietly
}
const clearWords = () => { for (const el of shown.values()) el.remove(); shown.clear(); };
let status = null; const widths = new Map();

// ---------- one frame ----------
function frame() {
  if (!ready) return;
  const next = coming(T0), U = new Map(), uOf = p => {
    let u = U.get(p); if (u) return u; U.set(p, u = p.chain.u); if (V.x === 1) return u; const B = p.bodies, n = B.length - 1, d = pages.indexOf(p) - pages.indexOf(lead);
    if (d > 0) { const a = near(p, -1), b = a?.bodies.at(-1); if (a && pages.indexOf(a) >= i0) u[0] = Math.max(u[0], b.y + b.h + uOf(a).at(-1) - B[0].y); }
    for (let k = 1; k <= n; k++) u[k] = Math.max(u[k], u[k - 1] + B[k - 1].y + B[k - 1].h - B[k].y);
    if (d < 0) { const z = near(p, 1); if (z && pages.indexOf(z) <= i1) u[n] = Math.min(u[n], z.bodies[0].y + uOf(z)[0] - B[n].y - B[n].h); for (let k = n; k > 0; k--) u[k - 1] = Math.min(u[k - 1], u[k] + B[k].y - B[k - 1].y - B[k - 1].h); }
    return u;
  }; // every spring is asked once a frame, and two blocks can touch but never overlap
  const v = V.x, e = E.x, wk = X.x, parts = [], after = [], live = new Set(), i0 = Math.max(0, pageAt(S) - 2), i1 = Math.min(pages.length - 1, i0 + 5), lead = pages[pageAt(S)], view = new Set();
  if (v < 1) for (let i = i0; i <= i1; i++) view.add(pages[i]); if (v > 0) for (const p of pages) if (p.cols.some(c => Math.abs(c.wk - wk) < 1)) view.add(p);
  // whose colour it is
  const h1 = BANDS[hot?.tone || 'black'], h0 = BANDS[was?.tone || hot?.tone || 'black'], heat = p => (p === hot ? C.x : p === was ? 1 - C.x : 0), tint = blend(h0.t, h1.t, C.x), inkW = (C.x > .5 ? h1 : h0).ink;
  const lag = lead.chain ? uOf(lead)[0] : 0, s = S - lag, rest = stopFor(lead), f = pages[clamp(pages.indexOf(lead) + (s > rest ? 1 : -1), 0, pages.length - 1)], A = BANDS[lead.tone], B = BANDS[f.tone], far = Math.abs(stopFor(f) - rest) || 1, back = blend(A.g, B.g, ease((Math.abs(s - rest) / far - .3) / .4)), ground = blend(back, blend(h0.g, h1.g, C.x), v), ink = v > .5 ? inkW : A.ink;
  let low = H - 104; const y0 = (b, k) => b.y - S + uOf(b.page)[k], edge = (p, last) => { const k = last ? p.bodies.length - 1 : 0; return y0(p.bodies[k], k) + (last ? p.bodies[k].h : 0); };
  
  let tone = null; const aside = Q.x; if (list.at !== aside) { list.at = aside; list.style.transform = aside ? `translate3d(${-aside.toFixed(2)}px,0,0)` : ''; }
  const part = (x, w, a, b, o) => { x -= aside; if (b > -2 && a < H + 2 && b - a > .05 && x < W && x + w > 0) parts.push({ x, w, y0: a, y1: b, from: 0, to: 1, L: 1, ws: 1, ell: 1, thin: 0, on: tone, ...o }); };
  const hc = hot?.cols[0] || { wk: 0, k: 0, n: 5 }, hx = (hc.wk - wk + hc.k / hc.n) * W; // the other days part sideways around the one in hand
  const side = (c, w) => (v === 1 ? (c.wk - wk + c.k / c.n) * W : hx * v + ((c.wk - hc.wk) * c.n + c.k - hc.k) * (w + GUT * v) * ease(v * 2));
  for (const p of view) {
    const c = p.cols.find(c => Math.abs(c.wk - wk) < 1) || p.cols[0], cw = W / c.n, w = mix(W, cw - GUT, v), x = side(c, w), ell = w * .14, warm = heat(p);
    if (!p.bodies.length) { note(p, v, side, w, wk, s, e, tint, inkW, part, live, low); continue; }
    const band = BANDS[p.band], u = uOf(p), col = blend(band.c, blend(tint, band.c, warm), v), on = v < .5 || warm > .5 ? band.on : inkW, thread = Math.max(1 - (1 - THREAD) * e, Math.min(1, 4 / w)); tone = on;
    const ys = p.bodies.map((b, k) => mix(b.y - S, b.wy, v) + u[k] * mix(1, scaleW, v)), hs = p.bodies.map(b => mix(b.h, b.wh, v)), last = p.bodies.length - 1, bottom = ys[last] + hs[last], a = near(p, -1), z = near(p, 1);
    // a night: both halves of the neck meet at one seam, and share one stretch
    const night = (a, z) => { const e0 = edge(a, 1), e1 = edge(z), r0 = a.bodies.at(-1).y + a.bodies.at(-1).h, r1 = z.bodies[0].y, o = pages[pages.indexOf(z) - 1], f = clamp((e1 - e0) / (r1 - r0), 0, 1); return { at: (e0 + e1) / 2 + (o.note ? (o.y - 30 - (r0 + r1) / 2) * f : 0), ws: v === 0 && z !== next ? Math.max(Math.min(1, 4 / w), 1 - (1 - THREAD) * f ** 1.2) : thread }; };
    const over = a && v < 1 && night(a, p), under = z && v < 1 && night(p, z), up = mix(over ? edge(p) - over.at : H * 1.2, p.bodies[0].wy + u[0] * scaleW, v), down = mix(under ? under.at - edge(p, 1) : H * 1.2, H - bottom + 20, v), wu = over ? over.ws : thread, wd = under ? under.ws : thread;
    part(x, w, ys[0] - up, ys[0], { end: 1, from: .5, L: 2 * up, ws: wu, ell: Math.min(ell, up * .8 + 1), c0: col, c1: col }); part(x, w, bottom, bottom + down, { end: 1, to: .5, L: 2 * down, ws: wd, ell: Math.min(ell, down * .8 + 1), c0: col, c1: col });
    p.bodies.forEach((b, k) => {
      const y = ys[k], h = hs[k]; part(x, w, y, y + h, { c0: col, c1: col });
      if (k) { const a = ys[k - 1] + hs[k - 1], L = Math.max(0, y - a), pull = L / Math.max(1, mix(b.len, b.wlen, v)), here = T0 >= b.start - b.free && T0 < b.start, ws = clamp(1 - (here && !wide ? Math.min(1, e) : 1) * (1 - waist(b.free)) * (pull > 1 ? 1 + (pull - 1) * .6 : pull ** 1.3), .03, 1);
        part(x, w, a, y, { L, ws, ell: Math.min(ell * 1.5, L * .55 + 1), thin: clamp((pull - 1) * .5, 0, .5), c0: col, c1: col });
        const right = mix(M, 12, v); if (a < H && y > -30 && (wide || v < 1)) { const el = make('f' + b.start, 'free', `<i>${free(b.free)}</i><span>${hours(b)}</span>`), my = (a + y) / 2; fade(el.lastChild, Math.min((pull - 1.22) * 6, (L - 76) / 12)); colour(el, BANDS[p.band].ink); live.add('f' + b.start); move(el, x + w - right, my - 12); fade(el, here && !wide ? 0 : clamp((L - (wide ? 24 : 40)) / (wide ? 12 : 30), 0, 1) * (wide ? 1 : clamp(1 - v * 3, 0, 1) * clamp((Math.abs(my - H + 44) - 36) / 6, 0, 1))); after.push([el.firstChild, x + w - right, my, v > .5 ? inkW : BANDS[p.band].ink]); } }
      for (const q of b.places) {
        const qy = y + mix(q.y, q.wy, v), qh = mix(q.h, q.wh, v); if (qy > H || qy + qh < 0 || x > W || x + w < 0) continue; const el = placeEl(q); live.add(q); const size = v === 1 ? capW : q.cap, m = metric(q.word);
        if (el.size !== size) { el.size = size; const fs = size / CAP; el.num.style.cssText = `font-size:${fs.toFixed(2)}px;left:${(-m.l * fs).toFixed(2)}px;top:${(size - m.b * fs).toFixed(2)}px;transform-origin:${(m.l * fs).toFixed(2)}px ${(m.b * fs - size).toFixed(2)}px`; }
        move(el, x + mix(M, wide ? 18 : 7, v), qy + mix(q.top, q.wtop, v)); el.num.style.transform = size === q.cap && v > 0 && v < 1 ? `scale(${mix(1, capW / q.cap, v).toFixed(4)})` : ''; fade(el.d, 1 - v * 3); fade(el.w, wide ? 1 : v * 5 - 4); colour(el, on); fade(el.num, v > .5 && q.end <= T0 ? .66 : 1);
      }
    });
    after.push([p, c, x, w, ys[0]]);
  }
  // where the strip ends at a height, and whether a day hint has open ground there
  const edgeAt = (q, y) => q.x + q.w * width(q.from + (q.to - q.from) * clamp((y - q.y0) / (q.y1 - q.y0 || 1), 0, 1), q.L, q.ws, q.ell), under = y => { const q = parts.find(q => y >= q.y0 && y < q.y1); return !q || (q.end && edgeAt(q, y) < W - 130); };
  // a word half on the strip and half beside it changes colour exactly along the edge
  const split = (el, right, y, ink, wide) => {
    if (!wide) wide = widths.get(el.textContent) || (widths.set(el.textContent, el.offsetWidth), el.offsetWidth);
    const at1 = y => parts.find(q => y >= q.y0 && y < q.y1 && right - 2 >= q.x && right - 2 < q.x + q.w), q1 = at1(y - 9), q2 = at1(y + 9), q = q1 || q2, left = right - wide, a = q1 ? edgeAt(q1, y - 9) - left : -1, b = q2 ? edgeAt(q2, y + 9) - left : -1, q0 = at1(y), m = q0 ? edgeAt(q0, y) - left : -1;
    const key = !q || Math.max(a, b, m) < 0 ? ink : Math.min(a, b, m) > wide ? q.on : null; if (key) { if (el.cut) { el.cut = ''; el.style.background = ''; } return colour(el, key); }
    const dx = 18, dy = a - b, n = Math.hypot(dx, dy), sx = dx / n, sy = dy / n, len = Math.abs(wide * sx) + Math.abs(24 * sy), at = (m - wide / 2) * sx + len / 2, cut = `linear-gradient(${(Math.atan2(sx, -sy) * 180 / Math.PI).toFixed(1)}deg,${q.on} ${at.toFixed(1)}px,${ink} ${(at + .7).toFixed(1)}px) text`;
    if (el.cut !== cut) { el.cut = cut; el.style.background = cut; } colour(el, 'transparent');
  };
  for (const a of after) if (a.length === 5 && a[0].bodies) low = dayLabel(a[0], a[1], v, a[2], a[3], e, a[4], ink, inkW, live, low, under); else split(a[0], a[1] - aside, a[2], a[3]);
  // one line about now, where the free time is
  if (status && !wide) { const el = make('status', 'free status', status), y = home - s + statusY; live.add('status'); colour(el, BANDS[page0(T0).tone].ink); move(el, W - M, y); fade(el, y < -50 || y > H ? 0 : (e - .5) * 3 * (1 - v * 3)); }
  for (const [key, el] of shown) if (!live.has(key)) { el.remove(); shown.delete(key); }
  sheet.draw(parts, ground);
  // the few fixed words step aside while the strip runs
  const still = wide ? 1 : 1 - Math.min(Math.abs(s - home), Math.abs(s - rest), Math.abs(s - stopFor(f)), 62) / 50 + .24 + v;
  fade(sample, wide || aside > 1 ? 1 : still - v * 3); fade(weekBtn, wide ? 1 : Math.min(still, e * 4 - 2.6) - aside / 60); fade(who, wide ? 1 : still - v * 3 - aside / 60); const words = [sample, weekBtn, who]; fixed ||= words.map(el => el.firstChild.getBoundingClientRect()); words.forEach((el, i) => { const r = fixed[i]; if (r.width) split(el.firstChild, r.right, r.top + r.height / 2, ink, r.width); });
  colour(about, ink); about.style.opacity = clamp((aside / (wide ? W / 5 : W - 30) - .35) * 2, 0, 1);
}
let fixed = null;
let statusY = 0;
const dayName = iso => (wide ? `${dayOf(iso)} ${+iso.slice(8)}` : `${dayOf(iso).slice(0, 3)}<br>${+iso.slice(8)}`);
// The name of a day hangs on the thread above it. The next one waits at the bottom of the screen until it is pulled up.
function dayLabel(p, c, v, x, w, e, top, ink, inkW, live, low, under) {
  if (v < .5) {
    if (!low || top < 0 || (p.start <= T0 && p.end > T0)) return low; const d = label(p, T0); if (d === 'Today' && status && S === home) return low;
    const n = top - Math.min(H * .115, p.head * .72), y = Math.min(n, low), el = make(p, 'day', `<button>${d}</button>` + (p.swapped ? `<span>${p.swapped}</span>` : '')); live.add(p); el.firstChild.onclick ||= () => open(p);
    colour(el, n > low ? ink : BANDS[p.tone].ink); move(el, W - 10, y - 10); fade(el, (e - .55) * 3.5 * (1 - v * 3) * (under(y + 12) ? 1 : 0)); return n > low || low - y < 70 ? 0 : low;
  }
  const today = pages.find(p => p.iso === isoAt(T0)), key = 'w' + p.iso, el = make(key, 'day w', `<button>${dayName(p.iso)}</button>` + (wide && status && p === (today || page0(T0)) ? `<span>${status}</span>` : '')); live.add(key); el.firstChild.onclick ||= () => (wide ? choose(p) : open(p)); el.firstChild.toggleAttribute('aria-current', p.iso === isoAt(T0));
  colour(el, inkW); move(el, x + w, wide ? 26 : 22); fade(el, v * 3 - 2); return low;
}
function note(p, v, side, w, wk, s, e, tint, inkW, part, live, low) {
  const cols = v > 0 ? p.cols.filter(c => Math.abs(c.wk - wk) < 1) : []; for (const c of cols) part(side(c, w), Math.max(4, W / c.n * THREAD) * ease(v * 3 - 2), 0, H, { c0: tint, c1: tint });
  if (v < .5) { const y = p.y - s + H * .1; if (y < -90 || y > low) return; const el = make(p, 'day', `<button>${label(p, T0)}</button><span>${p.note}</span><span>No classes</span>`); live.add(p); el.firstChild.onclick ||= () => open(p); colour(el, BANDS[p.tone].ink); move(el, W - 10, y); fade(el, (e - .5) * 3 * (1 - v * 3)); }
  else cols.forEach((c, i) => { const key = 'w' + c.iso, el = make(key, 'day w', `<button>${dayName(c.iso)}</button>` + (!i || cols[i - 1].wk !== c.wk ? `<span class="why">${p.note}</span>` : '')); live.add(key); el.firstChild.onclick ||= () => (wide ? 0 : open(p)); colour(el, inkW); move(el, side(c, w) + w, wide ? 26 : 22); fade(el, v * 3 - 2); });
}

// ---------- hands ----------
let hand = null;
const lowest = () => Math.min(stopOf(pages[0]), home), highest = () => Math.max(stopOf(pages.at(-1)), home);
const around = () => { if (V.target === 1) { const w = Math.round(X.target); return pages.filter(p => p.chain && Math.abs(weekOf(p) - w) < 1); } const i = pageAt(S); return pages.slice(Math.max(0, i - 2), i + 4).filter(p => p.chain); };
// Rest somewhere else on the strip. Nothing jumps: what was there is now simply away from rest, and springs there.
function settle(to, v = 0, opts = {}) { const d = to - S, keep = new Map(); for (const p of around()) keep.set(p, [p.chain.u, p.chain.du]); S = to; for (const p of around()) { const [u, du] = keep.get(p) || [p.chain.u, p.chain.du]; p.chain.release(u.map(x => x + d), du.map(x => x + v), -1, opts); } redraw(); }
const stopFor = p => (p === page0(T0) ? home : stopOf(p));
const stops = () => { const i = pageAt(S); return [home, ...pages.slice(Math.max(0, i - 2), i + 3).map(stopFor)].sort((a, b) => a - b).filter((x, i, a) => !i || x !== a[i - 1]); };
const choose = p => { if (p === hot || !p.bodies.length) return; was = hot; hot = p; C.set(0).to(1, { duration: 420 }); };
// From one day to the week and back: it is the same strip, hung side by side.
function open(p) { explain(false); if (V.target === 1 && !wide) { was = null; hot = p; S = stopFor(p); V.to(0, { duration: 560, bounce: .06 }); mark(); redraw(); } else settle(stopFor(p)); }
function showWeek() { explain(false); const p = pages[pageAt(S)]; was = null; hot = p; C.set(1); X.set(p.cols.length ? weekOf(p) : 0); V.to(1, { duration: 620, bounce: .06 }); mark(); }
const mark = () => { const on = V.target === 1; fixed = null; weekBtn.firstChild.textContent = wide ? 'This week' : on ? 'Day' : 'Week'; weekBtn.hidden = wide && Math.round(X.target) === weekOf(page0(T0)); weekBtn.setAttribute('aria-pressed', on); };
weekBtn.onclick = () => { if (wide) { X.to(weekOf(page0(T0)), { duration: 560 }); mark(); } else if (V.target === 1) open(pages[pageAt(S)]); else showWeek(); };
function turn(n, v) { const w = clamp(Math.round(X.target) + n, 0, weekOf(pages.at(-1))); X.to(w, { duration: 520, ...(v === undefined ? {} : { velocity: v }) }); mark(); }
function step(n) { if (V.target === 1) return turn(n); const s = stops(), i = s.reduce((a, x, i) => (Math.abs(x - S) < Math.abs(s[a] - S) ? i : a), 0); explain(false); settle(s[clamp(i + n, 0, s.length - 1)]); }
function grab(x, y) { // which block is under the finger
  const v = V.target; let best = null; const look = v === 1 ? pages.filter(p => p.chain && p.cols.some(c => Math.abs(c.wk - X.x) < .5 && x >= (c.wk - X.x + c.k / c.n) * W && x < (c.wk - X.x + (c.k + 1) / c.n) * W)) : around();
  for (const p of look) { const u = p.chain.u; p.bodies.forEach((b, i) => { const a = v === 1 ? b.wy + u[i] * scaleW : b.y - S + u[i], h = v === 1 ? b.wh : b.h, far = y < a ? a - y : y > a + h ? y - a - h + 1 : 0; if (!best || far < best.far) best = { far, p, i }; }); } return best;
}
drag(stage, {
  start(d) {
    if (Q.target > 0) { explain(false); return false; } if (d.e.target.closest('button')) return false;
    const best = grab(d.x, d.y); hand = { ...best, s0: S, x0: X.x, way: '', k: V.target === 1 ? scaleW : 1 }; if (V.target === 1 && X.moving) X.set(X.x);
    for (const p of best ? around() : []) p.chain.release(p.chain.u, p.chain.du.map((v, i) => (p === best.p && i === best.i ? 0 : v)), p === best.p ? best.i : -1);
  },
  move(d) {
    const { p, i, s0 } = hand, D = d.dy, wk = V.target === 1; if (wk) { hand.way ||= Math.abs(d.dx) > Math.abs(d.dy) ? 'x' : 'y'; if (hand.way === 'x') { const x = hand.x0 - d.dx / W, b = weekOf(pages.at(-1)); X.set(x < 0 ? rubber(x, 1) : x > b ? b + rubber(x - b, 1) : x); return; } if (!p) return; }
    if (D <= 0 && !wk) { // pulling the strip up: the block in the hand comes along at once, the rest as fast as the free time lets it
      const a = S, b = highest(), want = s0 - D; S = want > b ? b + rubber(want - b, 300) : want; const by = S - a;
      for (const q of around()) { const u = q.chain.u, du = q.chain.du; q.chain.release(u.map((x, k) => (q === p && k === i ? 0 : x + by * (q === p ? .7 : .25))), du, q === p ? i : -1); }
    } else { // pulling down: the top holds on, and only the free time in between gives
      const slip = .3, give = p.chain.pull(i, slip), stiff = give[0] === 1, n = D / hand.k, max = H * .3 / hand.k, reach = D <= 0 ? 0 : stiff ? rubber(n, H * .22) : n < max ? n : max + rubber(n - max, max);
      if (!wk) S = s0 - reach * slip; for (const q of wk ? [p] : around()) { q.chain.grip = -1; q.chain.put(q.chain.u.map((_, k) => (q !== p ? 0 : wk ? reach * give[k] * (stiff ? .6 : 1) : reach * (give[k] - slip) * (stiff ? .3 : 1)))); }
    }
    redraw();
  },
  end(d) {
    if (!hand) return; const { p, i, s0, way } = hand, wk = V.target === 1; hand = null;
    if (!d.moved) { if (!p) return; const u = p.chain.u; if (wk && !wide) return open(p); if (wk) choose(p); p.chain.release(u, p.chain.du.map((v, k) => v + (k >= Math.max(i, 1) ? 420 : wk ? 200 : 0))); return; } // a tap sets it trembling
    if (wk) { if (way === 'x') return turn(clamp(Math.round(project(X.x, -d.vx / W, .996)) - Math.round(X.target), -1, 1), -d.vx / W); if (p) p.chain.release(p.chain.u, p.chain.u.map(() => 0)); return; }
    const s = stops(), here = s.reduce((a, b) => (Math.abs(b - s0) < Math.abs(a - s0) ? b : a)), n = s.indexOf(here); let to = here;
    if (d.dy < 0) { const aim = project(s0 - d.dy, -d.vy, .996); if (aim - here > H * .28) to = s[Math.min(n + 1, s.length - 1)]; }
    else if (d.vy > 900 || d.dy > H * .38) to = s[Math.max(n - 1, 0)];
    settle(to, d.vy * (d.dy < 0 ? 1 : .4));
  },
});
let wheelAt = 0, wheelSum = 0;
addEventListener('wheel', e => { const n = performance.now(); if (n - wheelAt > 240) wheelSum = 0; wheelAt = n; if (wheelSum === null) return; wheelSum += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX; if (Math.abs(wheelSum) > 40) { step(Math.sign(wheelSum)); wheelSum = null; } }, { passive: true });
addEventListener('keydown', e => { const k = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }[e.key]; if (e.key === 'Escape') explain(false); else if (e.key === 'Home') { if (V.target === 1) { X.to(weekOf(page0(T0)), { duration: 560 }); mark(); } else settle(home); } else if (k) { e.preventDefault(); step(k); } });
// Asked what the sample is, the strip moves aside and the answer is on the ground behind it.
function explain(on) { if ((Q.target > 0) === on) return; about.hidden = !on; sample.setAttribute('aria-expanded', on); Q.to(on ? (wide ? W / 5 : W - 30) : 0, { duration: on ? 520 : 400, bounce: on ? .08 : 0 }); }
sample.onclick = () => explain(!Q.target);

// ---------- the minute turns ----------
function say() {
  const t = pages.some(p => p.note && T0 >= p.start && T0 < p.end) ? null : between(table, T0); if (t && wide && !pages.some(p => p.iso === isoAt(T0))) { const b = page0(T0).bodies[0]; t[0] = b ? `Next class at ${clock(b.start % 1440).text}` : ''; t[1] = ''; } status = t ? `${t[0]}${t[1] ? `<br>${t[1]}` : ''}` : null;
  const p = page0(T0), b = p.bodies.find(b => b.end > T0); statusY = b ? Math.max(68, (b.y - home) * (b === p.bodies[0] ? .36 : .47) - 24) : H * .3;
  sample.firstChild.textContent = TERM.sample?.short || ''; sample.hidden = !TERM.sample; who.firstChild.textContent = `${table.who.section}\u2002${TERM.name}`; about.textContent = TERM.sample?.long || '';
  for (const [p, el] of shown) if (p.lines) write(p, el); mark();
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', BANDS[wide ? hot.tone : pages[pageAt(S)].tone][wide ? 'ground' : 'sheet']);
}
function tick(quiet) {
  const wasHome = Math.abs(S - home) < 1, before = new Map(), k = V.target === 1 ? scaleW : 1, at = (b, i, u) => (V.target === 1 ? b.wy : b.y - S) + u[i] * k;
  if (!quiet) for (const p of around()) { const u = p.chain.u, du = p.chain.du; p.bodies.forEach((b, i) => before.set(b, [at(b, i, u), du[i]])); }
  T0 = moment(); const old = S - home; layout(T0); S = quiet || wasHome ? home : home + old; clearWords(); fixed = null; if (quiet || !hot) { hot = pages.find(p => p.end > T0 && (p.band || !wide)) || pages.at(-1); was = null; C.set(1); if (quiet) X.set(weekOf(page0(T0))); } say();
  for (const p of pages) if (p.chain && before.has(p.bodies[0])) p.chain.release(p.bodies.map((b, i) => (before.get(b)[0] - at(b, i, p.bodies.map(() => 0))) / k), p.bodies.map(b => before.get(b)[1]));
  redraw();
}

// ---------- the opening ----------
// It starts shut: one solid piece in the colour of the day, with the answer on it. Then it is let go, and everything in
// it that is free opens. A heavy day hardly moves. A day off draws back to a thread.
function play(visit) {
  explain(false); Q.set(0); V.set(wide ? 1 : 0); tick(true); const first = visit === 'first', shut = first ? 0 : .6, hold = first ? 140 : 0;
  E.set(shut); E.to(1, { duration: first ? 1000 : 430, bounce: first ? .1 : .04, delay: hold });
  let packed = 0, last = null; // every free stretch shut, tonight included: tomorrow starts right against today
  for (const p of around()) {
    const now = p === coming(T0), from = wide ? 0 : p.bodies.findIndex(b => b.end > T0), on = p.bodies[from]?.start <= T0; if (!wide && last && p.start > T0 && !now) packed -= (p.bodies[0].y - last.bodies.at(-1).y - last.bodies.at(-1).h) * (1 - shut); let u = packed;
    const start = p.bodies.map((b, i) => { if (wide) u -= (i ? b.wlen : b.wy * .35) * (1 - shut); else if (i === from && !on && now) u -= (b.y - home - 20) * (1 - shut) * (i ? 1 : .8); else if (i > from && from >= 0) u -= b.len * (1 - shut); return i < from ? 0 : u; });
    if (!wide && p.end > T0) { packed = u; last = p; }
    p.chain.release(start, undefined, -1, { pace: first ? 1.06 : .62, damp: first ? .64 : .84, delay: hold });
  }
}
function size() { W = innerWidth; H = innerHeight; wide = W >= 900; root.classList.toggle('wide', wide); sheet.size(W, H, Math.min(devicePixelRatio || 1, 2)); }
function start() {
  ready = true; size(); onDraw(frame); opening(play); setTimeout(remember, 2500);
  onChange(why => { if (why === 'student') { table = student(); pages = strip(table); columns(pages); hot = null; } tick(); });
  addEventListener('resize', () => { if (innerWidth === W && innerHeight === H) return; size(); V.set(wide ? 1 : 0); tick(true); });
  $('sheet').addEventListener('gone', () => location.reload());
}
// The next visit's first pixel: remember what colour the screen will be until when.
const remember = () => { const day0 = Date.parse(TERM.teaching[0][0] + 'T00:00+05:30'); try { localStorage.setItem('give.first', JSON.stringify(pages.filter(p => p.end > T0).slice(0, 15).map(p => [day0 + p.end * 6e4, BANDS[p.tone][wide ? 'ground' : 'sheet']]))); } catch { /* private mode */ } };
columns(pages); document.fonts.load('600 20px Rubik', 'L0').then(start, start);
