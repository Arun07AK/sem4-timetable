import { me, now, timetable, onChange, setMoment, goLive, isLive, MOMENTS, TERM, clock, duration, formatDate, daysBetween, isoOf, minuteOf, mondayOf, buzz } from '../../../core/app.js';
import { opening, value, onDraw, redraw, after, drag } from '../../../core/motion.js';

const $ = id => document.getElementById(id), c = $('c'), g = c.getContext('2d');
let table = me() || timetable({ section: '3Q11', PE: 'UCS551', GE: 'UMA069' });
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), soft = u => { u = clamp(u); return u * u * (3 - 2 * u); }, mix = (a, b, u) => a + (b - a) * u;

// ---------- colour: the field ripens from January to Vaisakhi ----------
const GROUND = '#24443a', TEXT = '#f1ecd9';
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mixc = (a, b, u) => 'rgb(' + rgb(a).map((v, i) => Math.round(mix(v, rgb(b)[i], u))).join() + ')';
let tones = [];
function ripen(iso) { const u = clamp(daysBetween('2027-01-04', iso) / 100), up = [['#a9c48a', '#d8b765'], ['#dce5b4', '#f6e3ab'], ['#7f9f78', '#b39a5c']].map(([a, b]) => mixc(a, b, u)); // standing, catching the light as it goes over, lying down
  const hex = s => '#' + s.match(/\d+/g).map(v => (+v).toString(16).padStart(2, '0')).join(''), [s, l, d] = up.map(hex); tones = Array.from({ length: 9 }, (_, i) => (i < 5 ? mixc(s, l, i / 4) : mixc(l, d, (i - 4) / 4))); }

// ---------- the page, in numbers ----------
let w = 0, h = 0, s = {};
function measure() {
  w = innerWidth; h = innerHeight; const dpr = Math.min(3, devicePixelRatio || 1); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const safeB = parseFloat(getComputedStyle($('week')).bottom) - 8 || 0, safeT = parseFloat(getComputedStyle($('top')).top) - 6 || 0;
  if (w >= 900) { const x = Math.round(w * .0667); s = { wide: true, x, W: w - 2 * x, room: Math.min(150, h * .165), num: Math.min(310, h * .34), small: 21, cap: 20, base: h * .3, y0: h * .3 + 60, y1: h - 150, foot: 34, cell: 132 }; }
  else { const k = clamp((h - 560) / 284, .72, 1); s = { x: 24, W: w - 48, room: 92 * k, num: 150 * k, small: k < .9 ? 17.5 : 19, cap: k < .9 ? 16.5 : 18, band: k < .9 ? 25 : 32, base: safeT + 52 + 106 * k, y0: safeT + 52 + 106 * k + 44, y1: h - 84 - safeB, foot: 18 + safeB, cell: (w - 24) / 5 }; }
}

// ---------- a day as rows of blades ----------
function rowsOf(iso) {
  const d = table.day(iso), out = []; let m = null;
  for (const b of d.blocks) { if (m !== null && b.start > m) out.push({ kind: 'free', start: m, end: b.start, n: b.start - m, next: b }); out.push({ kind: 'class', start: b.start, end: b.end, n: b.end - b.start, block: b }); m = b.end; }
  return out;
}
let iso = null, rows = [], week = [];
// f: the minute the wave has reached. L: which row is the big one. big: 1 when one row leads, 0 when all are equal.
// run: how far ahead of f the wave still is while the field gets up. It hurries through free time, where there is nothing to lift.
const f = value(0), run = value(0), L = value(0), big = value(1), fig = value(1), turn = value(1), head = value(1);
let live = true, touched = false, num = ['', ''], word = '', text = null, before = null, was = '';

const lean = (m, at, spread) => soft((spread - (m + .5 - at)) / (2 * spread));
const standing = new Map(), dpr = () => Math.min(3, devicePixelRatio || 1);
function stand(n, width, H, t) { // rows nobody has touched are all alike, so each kind is drawn once and kept as a picture
  const key = `${n}|${Math.round(width)}|${H.toFixed(1)}|${tones[0]}`; if (!standing.has(key)) {
    if (standing.size > 40) standing.clear(); const k = dpr(), o = document.createElement('canvas'), q = o.getContext('2d'), p = width / n; o.width = Math.ceil((width + 4) * k); o.height = Math.ceil((H + 2) * k); q.scale(k, k); q.fillStyle = tones[0]; q.beginPath();
    for (let i = 0; i < n; i++) { const x = 2 + (i + .5) * p; q.moveTo(x - t / 2, H + 1); q.lineTo(x, 1); q.lineTo(x + t / 2, H + 1); } q.fill(); standing.set(key, o);
  } return standing.get(key);
}
function field(r, x, base, width, H, at) {
  const step = width / r.n * dpr() < 3.05 ? 2 : 1, n = r.n / step, p = width / n, t = clamp(p * .34, .9, r.kind === 'free' ? 1.6 : 2.6), from = (at - r.start) / step; // never closer than three pixels of the screen: then one blade stands for two minutes
  const spread = Math.max(5, 58 / p) * (1 + Math.min(1, Math.abs(f.v + run.v) / 900)), k = dpr(); // a fast hand bends a wider patch
  if (from < -spread) { const pic = stand(n, width, H, t); g.drawImage(pic, Math.round((x - 2) * k) / k, Math.round((base - H - 1) * k) / k, pic.width / k, pic.height / k); return; }
  if (from > n + spread) { g.fillStyle = tones[8]; g.fillRect(x, base - .6, width + (s.wide ? 7 : H * .9), 1); return; }
  const paths = tones.map(() => new Path2D());
  for (let i = 0; i < n; i++) {
    const a = lean(i, from, spread), X = x + (i + .5) * p, P = paths[Math.min(8, Math.round(a * 8))];
    if (a < .004) { P.moveTo(X - t / 2, base); P.lineTo(X, base - H); P.lineTo(X + t / 2, base); continue; }
    const th = a * 1.547, sn = Math.sin(th), cs = Math.cos(th), b = Math.sin(a * Math.PI) * .22 * H, tx = X + sn * H, ty = base - cs * H, mx = (X + tx) / 2 - b * cs * .9, my = (base + ty) / 2 - b * sn * .9;
    P.moveTo(X - t / 2, base); P.quadraticCurveTo(mx - t / 2, my, tx, ty); P.quadraticCurveTo(mx + t / 2, my, X + t / 2, base);
  }
  paths.forEach((P, i) => { g.fillStyle = tones[i]; g.fill(P); });
}

// ---------- where the wave is ----------
const SLOW = .22, cost = r => (r.kind === 'free' ? SLOW : 1);
function wave() { let u = run.x, at = f.x; if (u <= 0) return at + u; for (const r of rows) { if (at >= r.end) continue; if (at < r.start) { const d = Math.min(u, r.start - at); at += d; u -= d; } const c = (r.end - at) * cost(r); if (u <= c) return at + u / cost(r); u -= c; at = r.end; } return at + u; }
const ahead = m => rows.reduce((a, r) => a + Math.max(0, r.end - Math.max(m, r.start)) * cost(r), 0) + Math.max(0, rows[0].start - m);

// ---------- where the rows are ----------
function place() {
  const z = clamp(big.x), l = L.x, out = [], room = s.y1 - s.y0;
  if (s.wide) { // one horizon for the whole day
    const a = rows[0]?.start, span = Math.max(450, (rows.at(-1)?.end ?? 0) - a), H = s.y1 - s.y0; return rows.map(r => ({ r, x: s.x + (r.start - a) / span * s.W, W: r.n / span * s.W - 7, base: s.y1 - 44, H: r.kind === 'free' ? 9 : H - 44, cap: 1, lead: 0 }));
  }
  const CAP = s.band, rest = r => (r.kind === 'free' ? 9 : 40), lie = 6; // a row is a strip of blades over a line of words; only the blades give way when it gets tight
  const lead = rows.map((_, i) => Math.max(0, 1 - Math.abs(i - l))), done = rows.map((_, i) => clamp(l - i));
  const words = rows.reduce((a, r, i) => a + (1 - lead[i]) * (1 - done[i]) * CAP, 0), blades = rows.reduce((a, r, i) => a + (1 - lead[i]) * (1 - done[i]) * rest(r), 0), flat = rows.reduce((a, r, i) => a + (1 - lead[i]) * done[i] * lie, 0);
  const least = Math.min(190, room * .42), squeeze = clamp((room - words - flat - least) / Math.max(1, blades), .22, 1), main = Math.min(480, room - words - flat - blades * squeeze);
  const unit = rows.reduce((a, r) => a + (r.kind === 'free' ? .6 : 1), 0), even = Math.min(112, room / unit);
  let y = s.y0; rows.forEach((r, i) => {
    const one = (1 - lead[i]) * mix(rest(r) * squeeze + CAP, lie, done[i]) + lead[i] * main, all = even * (r.kind === 'free' ? .6 : 1), tall = mix(all, one, z), cap = mix(1, (1 - done[i]), z), c2 = CAP * cap;
    out.push({ r, x: s.x, W: s.W, y, tall, base: y + tall - c2, H: r.kind === 'free' ? Math.max(3, Math.min(tall - c2 - 1, mix(8, 26, lead[i] * z))) : Math.max(1, tall - c2), cap, lead: lead[i] * z }); y += tall;
  });
  return out;
}

// ---------- drawing ----------
const I = (size, wt = 400) => { g.font = `${wt} ${size}px I, serif`; }, Y = (size, wt = 450) => { g.font = `${wt} ${size}px Y, system-ui, sans-serif`; };
// Words and figures change the way the field does: the old one goes over to the right, the next one comes up from the left.
function fold(u, x, base, size, old, next) {
  const put = (fn, sy, sh) => { if (sy < .02) return; g.save(); g.transform(1, 0, -sh, sy, x, base); fn(); g.restore(); };
  if (u >= 1 || !old) return put(next, 1, 0); const a = clamp(u / .55), b = clamp((u - .4) / .6);
  if (a < 1) put(old, Math.cos(a * Math.PI / 2), Math.sin(a * Math.PI / 2) * .55); if (b > 0) put(next, Math.sin(b * Math.PI / 2), -Math.cos(b * Math.PI / 2) * .16);
}
const SLOT = .383;
function figures(u, right, base, size) { // figures stand in slots of one width, so nothing beside them ever moves
  I(size, 380); g.textAlign = 'center'; const [a, b] = num, n = Math.max(a.length, b.length), W = ch => (ch === ':' ? .2 : SLOT) * size; let x = right;
  for (let i = 1; i <= n; i++) { const q = b[b.length - i] || '', o = a[a.length - i] || '', k = W(q || o); const put = ch => () => ch && g.fillText(ch, 0, 0); fold(o === q ? 1 : u, x - k / 2, base - (q === ':' || o === ':' ? size * .06 : 0), size, o && put(o), put(q)); x -= k; }
  g.textAlign = 'left'; return x;
}
function fit(a, b, width) { return g.measureText(a).width <= width ? a : b; }
let painted = '';
function frame() {
  const at = wave(), P = place(), key = [iso, w, h, c.width, num, word, why, text.room, text.title, Math.floor(now() / 6e4)].join('|'), still = key === painted && ![turn, head, fig, big, L].some(v => v.moving); painted = key;
  g.fillStyle = GROUND; if (still) g.fillRect(0, s.y0 - 3, w, s.y1 - s.y0 + (s.wide ? 50 : 6)); else g.fillRect(0, 0, w, h); // while only the wave moves, only the field is painted
  for (const q of P) {
    field(q.r, q.x, q.base, q.W, q.H, at); const a = q.cap; if (a < .05) continue;
    Y(s.cap); g.fillStyle = TEXT; g.globalAlpha = clamp(a * 1.6 - .6) * (s.wide ? 1 : mix(.62, 1, soft((q.r.end - at) / (q.r.n * .6)))); const y = q.base + s.cap * 1.18, r = q.r, t = clock(r.start).text;
    if (s.wide) { g.fillText(t, q.x, y); const k = g.measureText(t).width + 9; g.fillText(r.block ? fit(nameOf(r.block), r.block.tiny, q.W - k - 6) : fit('Free for ' + duration(r.n), 'Free', q.W - k - 6), q.x + k, y); if (r.block?.room) { I(38); g.fillText(r.block.room, q.x - 1, y + 38); } }
    else if (r.kind === 'free') { g.fillText(t, q.x, y); g.globalAlpha *= 1 - q.lead; g.fillText('Free for ' + duration(r.n), q.x + 58, y); g.globalAlpha *= 1; if (q.lead) { g.globalAlpha = mix(.62, 1, soft((r.end - at) / (r.n * .6))) * q.lead; g.textAlign = 'right'; g.fillText(clock(r.end).text, q.x + q.W, y); g.textAlign = 'left'; } }
    else { g.fillText(t, q.x, y); const A = g.globalAlpha; g.globalAlpha = A * (1 - q.lead); const b = r.block, tab = b.room ? 128 : 58, tail = b.undecided ? ', not picked yet' : b.room ? '' : ', no room yet'; if (b.room) g.fillText(b.room, q.x + 58, y); g.fillText(fit(nameOf(b, true) + tail, nameOf(b) + tail, q.W - tab), q.x + tab, y); if (q.lead) { g.globalAlpha = A * q.lead; g.textAlign = 'right'; g.fillText(clock(r.end).text, q.x + q.W, y); g.textAlign = 'left'; } }
  }
  g.globalAlpha = 1; if (still) return; g.fillStyle = TEXT;
  figures(turn.x, s.x + s.W + (s.wide ? 0 : 2), s.base, mix(s.room, s.num, fig.x));
  const room = o => o && (() => { I(s.room, 380); g.fillText(o.room, 0, 0); }), title = o => o && (() => { Y(s.small); g.fillText(o.title, 0, 0); });
  fold(before?.room === text.room ? 1 : head.x, s.x - s.room * .02, s.base, s.room, room(before), room(text)); g.save(); g.translate(s.x, s.base + s.small * 1.65); g.globalAlpha = before ? soft(head.x * 1.6 - .5) : 1; title(text)(); g.restore(); // small words do not bend
  Y(s.small); if (why) g.fillText(why, s.x, s.base - s.room * .7 - s.small * .85); g.textAlign = 'right'; g.fillText(word, s.x + s.W, s.base + s.small * 1.65); g.textAlign = 'left';
  days();
}
// The week, as the same field seen from far away: one blade for every fifty minutes of class, lying down once it is behind you.
function days() {
  const x0 = s.wide ? s.x : 12, T = now(), today = isoOf(T), m = minuteOf(T), gap = s.wide ? 6 : 4.4, W = gap * 12;
  week.forEach((d, i) => {
    const mid = x0 + s.cell * i + (s.wide ? 0 : s.cell / 2), on = d.iso === iso, x = s.wide ? mid : mid - W / 2, y = h - s.foot - (s.wide ? 26 : 22), H = s.wide ? 28 : 21, up = new Path2D(), down = new Path2D();
    g.globalAlpha = on ? 1 : .68; g.fillStyle = TEXT; Y(s.wide ? 19 : 16, on ? 700 : 450); g.textAlign = s.wide ? 'left' : 'center'; g.fillText(s.wide ? d.name : d.name.slice(0, 3), mid, h - s.foot); g.textAlign = 'left';
    for (const b of d.blocks) for (let k = b.start; k < b.end; k += 50) { const X = x + ((k - 480) / 50 + .5) * gap; if (d.iso < today || (d.iso === today && k + 50 <= m)) down.rect(X - gap / 2, y - .5, gap + 1, 1); else { up.moveTo(X - 1.25, y); up.lineTo(X, y - H); up.lineTo(X + 1.25, y); } }
    g.fillStyle = tones[0]; g.globalAlpha = on ? 1 : .75; g.fill(up); g.globalAlpha = .4; g.fill(down);
  });
  g.globalAlpha = 1;
}

// ---------- what it says ----------
const nameOf = (b, full) => (full ? b.title : b.short) + (b.lab ? ' lab' : '');
function saying(at) { // at: a minute of the day on screen
  const t = now(), day = table.day(iso), today = iso === isoOf(t), i = rows.findIndex(r => at < r.end), r = rows[i]; Y(s.small); const room = b => b.room || b.tiny, wide = s.W - 74, title = (pre, b) => (b.undecided ? pre + 'an elective' : b.room ? fit(pre + nameOf(b, true), pre + nameOf(b), wide) : pre + 'no room yet').replace(/^./, c => c.toUpperCase());
  if (touched) { const q = clock(at); const b = r?.block || r?.next || rows.at(-1).block; return { num: q.text, word: q.ap, room: room(b), title: r ? (r.kind === 'free' ? title('Free, then ', b) : title('', b)) : 'After the last class' }; }
  if (today && r && at >= rows[0].start - 110) { const b = r.block || r.next, inside = at >= r.start; return { num: String(Math.round((inside ? r.end : r.start) - at)), word: inside && r.kind === 'class' ? 'min left' : 'min', room: room(b), title: inside && r.kind === 'class' ? title('', b) : title('Free, then ', b) }; }
  if (table.at(t).phase === 'over' && live) return { num: '', word: '', room: 'Done', title: 'The semester is over' };
  const first = rows[0], n = daysBetween(isoOf(t), iso), name = n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n > 1 && n < 7 ? day.name : formatDate(iso), q = clock(first.start); return { num: q.text, word: q.ap, room: room(first.block), title: title(name + ', ', first.block) };
}
function speak(at, quick) {
  const a = saying(at), key = a.num; word = a.word;
  const z = key.includes(':') ? 0 : key.length > 2 ? .6 : 1; if (z !== fig.target) { if (quick && !touched) fig.set(z); else fig.to(z, { duration: 320 }); }
  if (key !== num[1]) { num = quick ? [key, key] : [num[1], key]; if (!quick) turn.set(0).to(1, { duration: 520 }); }
  if (!text || a.room !== text.room || a.title !== text.title) { before = text && { ...text }; text = { room: a.room, title: a.title }; if (before) head.set(0).to(1, { duration: 480 }); }
}
let why = ''; // one line above the room, only when the day needs explaining
const cause = () => { const a = table.at(now()), d = table.day(iso), l = a.today.label; return !live ? '' : d.swapped ? d.label : { done: 'Done for today', weekend: a.today.name, holiday: l, break: l, exam: l, before: 'Before the semester' }[a.phase] || ''; };
let stamp = '';
function listen() {
  why = cause(); stamp = isoOf(now());
  $('say').textContent = `${why ? why + '. ' : ''}${text.title}, ${text.room}, ${num[1]} ${word}`; $('rows').replaceChildren(...rows.map(r => { const li = document.createElement('li'); li.textContent = `${clock(r.start).text} to ${clock(r.end).text}, ${r.block ? nameOf(r.block, true) + ', ' + (r.block.room || 'room not announced') : 'free'}`; return li; }));
  $('back').hidden = live; $('who').hidden = !live;
}

// ---------- going places ----------
const minute = () => Math.floor(now() / 6e4) * 6e4;
function target() { // which day the instrument shows by itself, and how far the wave has come
  const t = minute(), a = table.at(t), i = isoOf(t), m = minuteOf(t), busy = a.today.blocks.length && m < a.today.end;
  const day = busy ? i : (a.nextDay?.iso || table.semester().at(-1).iso); return { iso: day, at: busy ? m : a.phase === 'over' ? table.day(day).end + 60 : table.day(day).start - 60, big: busy && m >= a.today.start - 110 ? 1 : 0 };
}
const rowAt = m => Math.max(0, rows.findIndex(r => m < r.end));
function show(i) { iso = i; rows = rowsOf(i); ripen(i); const mon = mondayOf(i); if (week[0]?.iso !== mon) { week = table.week(mon).filter((d, k) => k < 5 || d.blocks.length); $('week').replaceChildren(...week.map(d => { const b = document.createElement('button'); b.setAttribute('aria-label', `${d.name}, ${d.blocks.length ? d.blocks.length + ' classes' : d.label}`); b.onclick = () => go(d.iso); return b; })); } }
let cancel = null;
function go(to, opts = {}) {
  f.set(wave()); run.set(0); const t = target(), own = to === t.iso; if (!table.day(to).blocks.length) return; live = own; touched = false; const at = own ? t.at : table.day(to).start - 60, z = own ? t.big : 0;
  if (to === iso) { f.to(at, { duration: 800 }); big.to(z, { duration: 620 }); L.to(rowAt(at), { duration: 620 }); speak(at); listen(); return; }
  // A hand passes over the field and lays it down; coming back, it raises the other day.
  const end = rows.at(-1).end; cancel?.(); f.to(end + 60, { duration: 420 });
  cancel = after(300, () => { show(to); f.set(rows.at(-1).end + 40).to(at, { duration: 760 }); L.set(rowAt(at)); big.set(z); speak(at); listen(); });
}
// A finger on the field is a finger on the day: everything before it lies down.
function under(x, y) { const P = place(); if (!P.length) return null; if (s.wide) { const q = P.find(q => x < q.x + q.W) || P.at(-1); return q.r.start + clamp((x - q.x) / q.W) * q.r.n; } const q = P.find(q => y < q.y + q.tall && q.tall > 12) || P.at(-1); return q.r.start + clamp((x - q.x) / q.W, 0, .999) * q.r.n; }
let row0 = null;
drag(document.body, {
  slop: 0,
  start({ x, y, e }) { if (e.target.closest('dialog, button') || y < s.y0 - 30 || !rows.length) return false; touched = true; cancelRise?.(); const m = under(x, y); f.set(wave()); run.set(0); row0 = rowAt(m); f.to(m, { duration: 260 }); speak(m, true); return true; },
  move({ x, y }) { const m = under(x, y), r = rowAt(m); if (r !== row0) { row0 = r; buzz(5); f.to(m, { duration: 220 }); } else if (f.moving && Math.abs(f.x - m) > 2) f.to(m, { duration: 120 }); else f.set(m); speak(Math.round(m), true); },
  end({ moved }) { if (moved) return rise(); cancelRise = after(1500, rise); }, // a tap holds the answer long enough to read it
});
let cancelRise = null;
function rise() { touched = false; const t = target(), at = live ? t.at : rows[0].start - 60; f.to(at, { duration: 900, bounce: .1 }); speak(at); }
// With a mouse there is nothing to hold down: the field gives way under the pointer.
addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || e.buttons || !s.wide || !rows.length) return; const on = e.clientY > s.y0 && e.clientY < s.y1 && !e.target.closest('dialog, button'); if (!on) { if (touched) rise(); return; } const first = !touched, m = under(e.clientX, e.clientY); if (run.x) { f.set(wave()); run.set(0); } cancelRise?.(); touched = true; if (first || f.moving && Math.abs(f.x - m) > 2) f.to(m, { duration: first ? 260 : 120 }); else f.set(m); speak(Math.round(m), true); });
document.addEventListener('pointerleave', () => touched && rise());
$('back').textContent = 'Back to today'; $('back').onclick = () => go(target().iso); $('note').onclick = () => $('about').showModal();
const sign = () => { $('who').textContent = document.title = `${TERM.name}, ${table.who.section}`; $('note').textContent = TERM.sample?.short || ''; $('note').hidden = !TERM.sample; }; sign();
$('shut').onclick = () => $('about').close();
addEventListener('keydown', e => { if ($('about').open) return; const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = table.nextDay(iso, d); if (n) go(n.iso); } else if (e.key === 'Escape' || e.key === 'Home') go(target().iso); else if (week[+e.key - 1]) go(week[+e.key - 1].iso); else return; e.preventDefault(); });
if (TERM.sample) { $('long').textContent = TERM.sample.long; $('moments').replaceChildren(...[...MOMENTS, { name: 'Right now' }].map(m => { const li = document.createElement('li'), b = document.createElement('button'); b.textContent = m.name; b.onclick = () => { $('about').close(); live = true; if (m.t) setMoment(m.t); else goLive(); }; li.append(b); return li; })); }

// ---------- time ----------
onChange(why => { if (why === 'student') { table = me() || table; iso = null; sign(); return go(target().iso); } if (!live || touched || !iso) { redraw(); return; } const t = target(); if (t.iso !== iso) return go(t.iso); if (Math.abs(t.at - f.target) < 1e-6) { if (stamp !== isoOf(now())) { speak(t.at); listen(); redraw(); } return; } const jump = Math.abs(t.at - f.target) > 20; f.to(t.at, { duration: jump ? 900 : 700 }); big.to(t.big, { duration: 620 }); if (rowAt(t.at) !== L.target) L.to(rowAt(t.at), { duration: 700 }); speak(t.at); listen(); });
onDraw(frame);

// ---------- waking up ----------
function sinceLast() { let m = 44; try { const v = +localStorage.getItem('nap-seen'); if (v && isLive()) m = (now() - v) / 6e4; if (isLive()) localStorage.setItem('nap-seen', now()); } catch { /* private mode */ } return m; }
function play(visit) {
  measure(); painted = ''; standing.clear(); live = true; touched = false; cancel?.(); cancel = null; before = null; text = null; num = ['', '']; const t = target(), first = visit === 'first'; show(t.iso); speak(t.at, true); head.set(1); turn.set(1);
  // First visit: what is left of the day stands up, from its end back to now. Coming back: the minutes since you last looked lie down.
  const r = rowAt(t.at), end = rows.at(-1).end, since = sinceLast();
  big.set(t.big); L.set(t.big ? r : 0);
  if (t.big && !first) { run.set(0); f.set(Math.max(rows[r].start - 6, t.at - Math.max(12, Math.min(44, since)))).to(t.at, { duration: 640 }); }
  else if (t.at > end) f.set(t.at); else { f.set(t.at); run.set(ahead(t.at) * (first || t.big ? 1 : .6) + 12).to(0, { duration: first ? 1250 : 820, bounce: .08 }); }
  listen();
}
addEventListener('resize', () => { measure(); painted = ''; standing.clear(); text = null; speak(f.target, true); redraw(); });
measure(); Promise.all(['400 40px I', '450 20px Y'].map(x => document.fonts.load(x))).finally(() => opening(play));
