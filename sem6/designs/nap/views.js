// What stands where. Every view is the same landscape: words in the sky, time on the ground, and the further off a class
// is, the nearer it stands to the horizon. The day, the week, the semester, one course and the first choice are the same
// field from different distances. Nothing here touches the page: each function returns blades and words with positions,
// so the picture to send is made by the same code.
import { Stand, twin } from './field.js';
import { TERM } from '../../core/term.js';
import { timetable, isoOf, minuteOf, momentOf, daysBetween, addDays, mondayOf, weekdayOf, clock, duration, electiveOptions, SECTIONS } from '../../core/engine.js';

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, u) => a + (b - a) * u;
const rnd = (a, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
export const START = TERM.teaching[0][0], LAST = TERM.teaching.at(-1)[1], WEEKS = Math.floor(daysBetween(START, LAST) / 7) + 1;
const abs = (iso, min) => daysBetween(START, iso) * 1440 + min, ripe = iso => { const u = clamp(daysBetween(START, iso) / daysBetween(START, LAST)); return u * u * .85 + u * .15; };
const ids = new Map(), idNames = []; export const gid = k => { let n = ids.get(k); if (n === undefined) { ids.set(k, n = ids.size); idNames.push(k); } return n; }, nameId = n => idNames[n];
export const keyOf = (iso, b) => `${iso}@${b.start}`, nameOf = (b, full = true) => (full ? b.title : b.short) + (b.lab ? ' lab' : '');
export const roomOf = b => b.room || (b.undecided ? b.title : 'Room not announced');
// The names of days and months are written out: making the browser's date formatters cost ten milliseconds of the opening.
const DAYS = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' '), MONTHS = 'January February March April May June July August September October November December'.split(' ');
const weekday = iso => DAYS[weekdayOf(iso)], month = iso => MONTHS[iso.slice(5, 7) - 1], dayMonth = iso => `${+iso.slice(8)} ${month(iso)}`, short = iso => weekday(iso).slice(0, 3), shortDate = iso => `${+iso.slice(8)} ${month(iso).slice(0, 3)}`;
const days = n => (n === 1 ? 'day' : 'days');

// ---------- the page ----------
export function frame({ W, H, sT = 0, sB = 0 }) {
  const wide = W >= 900 && H >= 600, low = H < 480 && !wide, mid = W >= 600 && !wide && !low, m = wide ? Math.round(W * .0667) : mid ? 48 : W < 350 ? 18 : 24;
  const rs = wide ? clamp(H * .29, 190, 320) : low ? 84 : clamp(Math.min(H * .218, W * .473), 104, mid ? 260 : 190), top = sT + (wide ? 50 : 34);
  const ry = top + (low ? 12 : wide ? 34 : 20 * clamp(H / 844, .5, 1)) + .717 * rs, ty = ry + (wide ? 42 : low ? 26 : 30), bar = low ? 52 : wide ? 92 : 62, base = H - sB - bar - (low ? 28 : wide ? 54 : 44);
  return { W, H, wide, low, mid, m, rs, top, ry, ty, bar, base, x0: low ? Math.round(W * .43) : 0, x1: W, rx: Math.round(low ? W * .43 : wide ? W * .415 : 0), tx: Math.round(low ? W * .43 + 12 : wide ? W * .415 : m), horizon: low ? 52 : wide ? sT + 108 : 0, floor: H - sB, fs: wide ? clamp(H * .25, 160, 270) : low ? 96 : clamp(H * .178, 84, mid ? 210 : 150), sm: wide ? (W > 1600 ? 23 : 20) : mid ? 20 : W < 350 ? 16 : 17, md: wide ? (W > 1600 ? 29 : 25) : mid ? 24 : W < 350 ? 18 : 19, k: wide ? 1.5 : mid ? 1.35 : low ? .7 : clamp(H / 844, .7, 1.1) };
}
const figWidth = (s, size) => [...s].reduce((n, c) => n + (c === ':' ? .2 : .383) * size, 0);
// Several blades a minute, no two alike: how a class looks from further away.
function stand(st, g, x, w, y, h, o) {
  const n = Math.max(2, Math.round(w / o.gap));
  for (let i = 0; i < n; i++) { const X = x + (i + .5 + (rnd(i, o.seed) - .5) * .8) / n * w; st.add(g, X, y, o.cap ? o.cap(X, h) : h, o.t, { dim: o.dim, ripe: o.ripe, wild: o.wild ?? .6, time: o.from + (o.to - o.from) * (X - x) / w, spread: o.spread || 6, rest: o.rest ?? .985, late: o.late, seed: i * 1.7 + o.seed }); }
}
// The grass keeps clear of words: under a label that ends at `right`, with room for `h`, it grows no higher.
const below = (right, h) => (x, full) => { const u = clamp((x - right) / 34); return Math.min(full, mix(Math.max(3, h), full, u * u * (3 - 2 * u))); };

// ---------- the week along the bottom ----------
function bar(L, st, words, T, iso, on, now, last) {
  const list = T.week(iso).filter(d => (d.blocks.length || !/^S/.test(weekday(d.iso)))), n = list.length + 1, x0 = L.m - 12, w = L.wide ? Math.min(760, L.W - 2 * x0) : L.W - 2 * x0, cell = w / n, gap = Math.min((cell - 12) / 13, L.wide ? 6.5 : 4.3), y = L.floor - (L.wide ? 50 : L.low ? 32 : 40), h = L.wide ? 30 : L.low ? 15 : 21;
  list.forEach((d, i) => {
    const mid = x0 + cell * (i + .5), cur = d.iso === on, r = ripe(d.iso);
    for (const b of d.blocks) for (let k = b.start; k < b.end; k += 50) st.add(twin(gid(keyOf(d.iso, b))), mid + ((k - 480) / 50 - 5.2) * gap, y, h, L.wide ? 3.2 : 2.3, { time: abs(d.iso, k + 50), spread: 8, dim: cur ? 1 : .66, ripe: r, rest: .985, sway: 0, late: .15, seed: k });
    words.push({ k: 'bar:' + d.iso, in: 'bar', x: mid, y: L.floor - (L.wide ? 22 : L.low ? 12 : 18), al: 'center', s: L.wide ? 18 : 16, parts: [[short(d.iso), cur ? 700 : 450]], soft: !cur, hit: [mid - cell / 2, L.floor - L.bar, cell, L.bar], act: ['day', d.iso], aria: `${weekday(d.iso)} ${dayMonth(d.iso)}, ${d.blocks.length ? `${d.blocks.length} ${d.blocks.length === 1 ? 'class' : 'classes'}` : d.label || 'no classes'}`, current: cur });
  });
  words.push({ k: 'bar:last', in: 'bar', x: x0 + cell * (n - .5), y: L.floor - (L.wide ? 22 : L.low ? 12 : 18), al: 'center', s: L.wide ? 18 : 16, parts: [[last[0], 450]], hit: [x0 + cell * (n - 1), L.floor - L.bar, cell, L.bar], act: last[1] });
}
// A row of plain words along the bottom, with the same gap between any two.
function actions(L, words, list, measure) {
  const ws = list.map(([t, , o = {}]) => measure([[t, o.on ? 700 : 450]], L.wide ? 18 : 16)), W = L.W - 2 * L.m, gap = L.wide ? 64 : list.length > 1 ? (W - ws.reduce((a, b) => a + b, 0)) / (list.length - 1) : 0; let x = L.m;
  list.forEach(([text, act, o = {}], i) => { const g = Math.min(gap, 64) / 2, l = i ? g : 12, r = i < list.length - 1 ? g : 12; words.push({ k: 'bar:' + text, in: 'bar', x, y: L.floor - L.bar / 2 + 6, s: L.wide ? 18 : 16, parts: [[text, o.on ? 700 : 450]], hit: [x - l, L.floor - L.bar + 4, ws[i] + l + r, L.bar - 8], act, off: o.off, aria: o.aria, current: o.on }); x += ws[i] + gap; });
}

// ---------- the day ----------
export function walk(T, t, iso) {
  const today = isoOf(t), at = T.at(t), min = minuteOf(t), list = (d, out = []) => { let end = null; for (const b of d.blocks) { if (end !== null && b.start > end) out.push({ kind: 'free', iso: d.iso, start: end, end: b.start, key: `${d.iso}~${end}` }); out.push({ kind: 'class', iso: d.iso, start: b.start, end: b.end, block: b, key: keyOf(d.iso, b) }); end = b.end; } return out; };
  const d = T.day(iso), rows = list(d);
  if (iso !== today) return { rows, auto: 0, at, day: d };
  const next = at.next, first = d.blocks[0], last = d.blocks.at(-1);
  if (first && min < first.start) { rows.unshift({ kind: 'wait', iso, start: Math.min(min, 300), end: first.start, key: iso + '~am' }); return { rows, auto: 0, at, day: d }; }
  if (last && min < last.end) return { rows, auto: rows.findIndex(r => min < r.end), at, day: d };
  if (!next) return { rows, auto: rows.length, at, day: d, long: true };
  const far = daysBetween(today, at.nextIso), wait = { kind: 'wait', iso, start: last ? last.end : 0, end: next.start + far * 1440, key: iso + '~pm' };
  if (far > 4 || (at.phase === 'before' && far > 1)) return { rows, auto: rows.length, at, day: d, long: true };
  const auto = rows.length; rows.push(wait, ...list(T.day(at.nextIso))); return { rows, auto, at, day: d, over: at.nextIso };
}
export const stops = w => w.rows.map((r, i) => i).filter(i => w.rows[i].kind === 'class' || i === w.auto);

export function day(s) {
  const L = frame(s), st = new Stand(), words = [], T = s.table, t = s.t, today = isoOf(t), iso = s.iso || today, now = abs(today, minuteOf(t)), w = walk(T, t, iso), { rows, at } = w;
  if (w.long && !s.front) return far(s, L, w);
  if (!rows.length) return empty(s, L, w);
  let i = s.front ? rows.findIndex(r => r.key === s.front) : w.auto; if (i < 0 || !rows[i]) i = Math.min(w.auto, rows.length - 1);
  const row = rows[i], waiting = row.kind !== 'class', ahead = rows.slice(i + 1), next = waiting ? ahead.shift() : null, b = (next || row).block, live = i === w.auto && iso === today, bi = (next || row).iso, left = row.end - minuteOf(t);
  // the words in the sky
  const head = { room: roomOf(b), title: b.undecided ? 'The room depends on your choice' : nameOf(b), act: b.undecided ? ['pick', bi, b.start] : ['course', b.base, keyOf(bi, b)] }, mins = live && left < 100;
  head.fig = mins ? String(Math.max(0, Math.round(left))) : clock((next || row).start).text;
  const near = !waiting && ahead[0]?.kind === 'class' && ahead[0].block.room === b.room && b.room;
  if (live && !waiting) { head.word = 'min left'; head.end = clock(row.end).text; }
  else if (live && mins) { head.word = row.kind === 'free' ? 'min free' : 'min until class'; head.end = clock(next.start).text; }
  else if (live && row.key.endsWith('~am')) { head.word = b.start > 480 && minuteOf(t) < 480 ? 'No 8:00 class today' : 'First class today'; head.end = ''; }
  else if (live && row.kind === 'free') { head.word = `Free for ${duration(Math.round(left))}`; head.end = ''; }
  else if (live) { head.word = { done: 'Done for today', free: 'Done for today', weekend: `${weekday(today)}, no classes`, holiday: `${at.today.label}, no classes`, before: 'Classes start tomorrow' }[at.phase] || at.today.label || 'No classes today'; head.end = at.phase === 'before' ? weekday(bi) : daysBetween(today, bi) === 1 ? 'Tomorrow' : weekday(bi); }
  else { const wait = abs(row.iso, row.start) - now; head.word = row.iso === today ? (wait > 0 ? `In ${duration(Math.round(wait))}` : 'Over') : daysBetween(today, row.iso) === 1 ? 'Tomorrow' : `${weekday(row.iso)} ${dayMonth(row.iso)}`; head.end = `until ${clock(row.end).text}`; }
  // one quiet line, only when it matters
  if (b.undecided) { head.note = 'Choose it'; head.noteAct = head.act; }
  else if (!live) { head.note = b.teacher ? `With ${b.teacher}` : ''; }
  else if (w.day.swapped && !w.over) head.note = w.day.label;
  else if (near) head.note = 'Stay put, the next class is here too';
  else if (today === LAST && !w.over) head.note = 'Last day of classes';
  else if (at.holidaySoon && daysBetween(today, at.holidaySoon) <= 2) { const h = T.day(at.holidaySoon); head.note = `${weekday(h.iso)} is off, ${h.label}`; if (s.measure([[head.note, 450]], L.sm) > L.W - 2 * L.m) head.note = head.note.replace(' is off', ''); }
  else if (at.swapSoon) { const d = typeof at.swapSoon === 'string' ? at.swapSoon : at.swapSoon.iso; head.note = `${weekday(d)} ${T.day(d).label.replace(/^R/, 'r')}`; }
  else if (at.exam && at.examIn > 0 && at.examIn <= 10) head.note = `Tests start in ${at.examIn} ${days(at.examIn)}`;
  if (!live && w.day.swapped) head.note = w.day.label;
  else if (!live && iso === LAST) head.note = 'Last day of classes';
  // the ground
  const fs = head.fig.length > 2 ? L.fs * (waiting ? .8 : .68) : L.fs * (waiting ? .88 : 1), lift = waiting ? 27 * L.k : 0, x1 = L.x1, x0 = L.low ? L.x0 : L.m + figWidth(head.fig, fs) + 14 * L.k, tw = x1 - L.rx, top = L.ty + (head.note ? 26 : 0) + 20, rl = L.tx;
  const beyond = T.nextDay?.((ahead.at(-1) || next || row).iso, 1), more = [], nd = ahead.length;
  if (beyond && (nd <= 5 || L.wide) && !L.low) { let d = typeof beyond === 'string' ? T.day(beyond) : beyond; for (let j = 0; d && j < (L.wide ? clamp(Math.floor((L.base - L.horizon - L.H * .27) / 72) - nd, 0, 4) : 1); j++) { more.push(d); const n = T.nextDay(d.iso, 1); d = typeof n === 'string' ? T.day(n) : n; } }
  const all = [...ahead.map((r, j) => ({ r, z: 1 / (1 + .2 * j), u: r.kind === 'free' ? .42 + .3 * clamp((r.end - r.start) / 200) : 1 })), ...more.map((d, j) => ({ d, z: 1 / (1 + .2 * (nd + j + .6)), u: .8 }))], skyTop = L.horizon || top, total = L.base - skyTop, low = Math.max(L.H * (L.low ? .2 : .17), L.low ? 0 : fs * .72 + lift + 4);
  // where the ground is short the breaks give up their rows first, the shortest before the longer ones: the times still tell
  for (;;) { if (all.length * (L.sm + 17) < total - low - L.sm - 9) break; const f = all.filter(a => a.r?.kind === 'free').sort((p, q) => p.r.end - p.r.start - q.r.end + q.r.start)[0]; if (!f) break; all.splice(all.indexOf(f), 1); }
  const sum = all.reduce((n, a) => n + a.z * a.u, 0);
  const fh = Math.max(clamp(total - sum * 84 * L.k - 30, low, L.H * (all.length ? .27 : .36)), low), line = L.sm + 9;
  const least = L.sm + 7; let space = total - fh - line, pool = sum; for (const a of [...all].sort((p, q) => p.z * p.u - q.z * q.u)) { const want = a.z * a.u / pool * space; a.sp = Math.max(least, Math.min(want, 106 * L.k * a.z * a.u)); pool -= a.z * a.u; space -= Math.max(least, want); }
  let y = L.base - fh - line; all.forEach(a => { a.y = y; y -= a.sp; });
  const said = []; for (let j = all.length - 1; j >= 0; j--) { // painted from the horizon forward, read from now on
    const { r, d, z, sp } = all[j], Y = all[j].y, up = all[j + 1], room = up ? Y - up.y - line : Y - skyTop + 8, h = Math.min(room + line, 78 * L.k * z) , late = clamp((j + 1) / (all.length + 1)), dim = mix(.66, .26, j / Math.max(3, all.length - 1));
    const text = d ? [[daysBetween(today, d.iso) === 1 ? 'Tomorrow' : weekday(d.iso), 450], [clock(d.blocks[0].start).text, 450], [roomOf(d.blocks[0]), 700]] : r.kind === 'free' ? [[clock(r.start).text, 450], [`free for ${duration(r.end - r.start)}`, 450]] : [[clock(r.start).text, 450], [roomOf(r.block), 700], [r.block.undecided ? 'which is yours?' : nameOf(r.block), 450]];
    const aria = text.map(p => p[0]).join(', '); if (!d && r.block && !r.block.undecided) for (const name of [nameOf(r.block, false), r.block.tiny, '']) { if (s.measure(text, L.sm) <= x1 - rl - (L.low ? 24 : L.m)) break; text[2][0] = name; }
    all[j].right = s.measure(text, L.sm) + 12;
    const upper = up ? below(rl + all[j + 1].right, room - 2) : null;
    if (d) { const n = d.blocks.at(-1).end - 480; for (const b of d.blocks) stand(st, gid(keyOf(d.iso, b)), L.rx + (b.start - 480) / n * tw, (b.end - b.start) / n * tw - 3, Y, h * .8, { gap: 3 * (L.wide ? 1.6 : 1), t: 1.3 * L.k, dim: dim * .9, ripe: ripe(d.iso), from: abs(d.iso, b.start), to: abs(d.iso, b.end), cap: upper, late, seed: b.start }); }
    else if (r.kind === 'class') stand(st, gid(r.key), L.rx, tw, Y, h, { gap: 2.5 * (L.wide ? 2.1 : L.mid ? 1.5 : 1) * (r.end - r.start > 60 ? 1 : 1.9), t: mix(1.2, 2, z) * L.k, dim, ripe: ripe(r.iso), from: abs(r.iso, r.start), to: abs(r.iso, r.end), cap: upper, late, seed: r.start / 10 });
    said.unshift({ k: d ? 'day:' + d.iso : r.key, in: 'rows', x: rl, y: Y + L.sm + 2, s: L.sm, parts: text, late, hit: [rl - 12, Y - Math.max(12, Math.min(h, a44(sp, line))), x1 - rl, Math.max(24, Math.min(h, a44(sp, line))) + line], act: d ? ['day', d.iso] : r.kind === 'free' ? null : r.block.undecided ? ['pick', r.iso, r.start] : ['front', r.iso, r.key], aria });
  }
  words.push(...said); const ripeNow = ripe(row.iso);
  if (waiting) {
    const split = mix(L.low ? L.x0 : 0, x1, L.wide ? .8 : .74), from = L.low ? L.x0 : 0, n = Math.round((split - from) / (L.wide ? 5 : 3)), D = row.end - row.start, a = abs(row.iso, row.start), g = gid(row.key);
    for (let j = 0; j < n; j++) st.add(g, from + (j + .5) / n * (split - from), L.base, 19 * L.k, 1.25 * L.k, { time: a + (j + .5) / n * D, spread: D / n * 9, dim: .55, ripe: ripeNow, wild: .25, late: 0, seed: j });
    stand(st, gid(next.key), split, x1 - split + 6, L.base, fh * (all.length ? 1 : 1.25), { gap: (next.end - next.start > 60 ? 5 : 7) * L.k, t: 2.4 * L.k, dim: .62, ripe: ripe(next.iso), wild: .18, from: abs(next.iso, next.start), to: abs(next.iso, next.end), late: .1, seed: 3 });
  } else {
    const n = row.end - row.start, pitch = (x1 - x0) / n, per = pitch * (s.dpr || 2) < 2.6 ? .5 : Math.max(1, Math.round(pitch / (L.wide ? 6.4 : 6 * L.k))), m = Math.round(n * per), p = (x1 - x0) / m, spread = Math.max(5, 58 * L.k / pitch), a = abs(row.iso, row.start), g = gid(row.key), th = clamp(p * .36, .9, 3 * L.k);
    for (let j = 0; j < m; j++) st.add(g, x0 + (j + .5) * p, L.base, fh, th, { time: a + (j + .5) / per, spread, dim: live ? .5 : .62, ripe: ripeNow, wild: .12, late: 0, seed: j });
  }
  const shown = waiting && w.over ? next.iso : iso; bar(L, st, words, T, shown, shown, now, ['Week', ['week', mondayOf(shown)]]);
  return { L, st, words, head: { ...head, fs, lift }, now, iso, shown, row: row.key, at, id: `day ${iso} ${row.key}` };
}
const a44 = (space, line) => Math.max(44, space) - line;

// A day without classes that somebody walked to: open ground, and its name.
function empty(s, L, w) {
  const st = new Stand(), words = [], T = s.table, iso = s.iso || isoOf(s.t), d = w.day, now = abs(isoOf(s.t), minuteOf(s.t)), n = Math.round(L.W / (L.wide ? 5 : 3)), g = gid('bare');
  for (let j = 0; j < n; j++) st.add(g, (j + .5) / n * L.W, L.base, 19 * L.k, 1.25 * L.k, { time: abs(iso, j / n * 1440), spread: 60, dim: .5, ripe: ripe(iso), wild: .25, seed: j });
  const shown = iso < START ? START : iso > LAST ? LAST : iso; bar(L, st, words, T, shown, iso, now, ['Week', ['week', mondayOf(shown)]]);
  return { L, st, words, now, iso, shown, row: null, at: w.at, id: 'day ' + iso, head: { room: 'No classes', title: d.label || 'A free day', fig: '', word: `${weekday(iso)} ${dayMonth(iso)}`, end: '', fs: L.fs, lift: 0 } };
}

// ---------- the semester, one furrow for each week ----------
function furrows(st, T, L, { from = 0, top, base, persp, h0, first = 0, per = 4, dim = [.86, .46], straw = 0, clear = 0, over = 0 }) {
  const list = Array.from({ length: WEEKS }, () => ({})), rows = []; for (const { iso, block } of T.semester()) { const n = daysBetween(START, iso); (list[Math.floor(n / 7)][n % 7] ??= []).push([iso, block]); }
  const n = WEEKS - from, end = 1 / (1 + persp); for (let k = n - 1; k >= 0; k--) {
    const wk = from + k, u = n > 1 ? k / (n - 1) : 0, z = 1 / (1 + u * persp), v = (z - end) / (1 - end || 1), y = k && over ? mix(top, base - over, v / (1 / (1 + persp / (n - 1)) - end) * (1 - end)) : mix(top, base, n > 1 ? v : 1), h = h0 * Math.pow(z, .85), c = Math.max(1, Math.round(per * Math.pow(z, .75) * (L.wide ? 2.2 : L.mid ? 1.5 : 1))), x0 = k === 0 && first ? Math.max(first, L.x0) : L.wide && y - h < clear ? L.rx + 26 * Math.sin(k * 1.9) : L.x0, D = list[wk][5] ? 6 : 5, w = (L.x1 - x0) / D;
    for (let d = 0; d < D; d++) { const day = list[wk][d]; if (!day) continue; const m = day.length * c; day.forEach(([iso, b], i) => { for (let j = 0; j < c * b.hours ** .5; j++) { const seed = wk * 50 + d * 9 + i * 3.1 + j * .7; st.add(gid(keyOf(iso, b)), x0 + (d + (i * c + j + .5 + (rnd(seed, 9) - .5) * .7) / m) * w, y, h, mix(1, 2.5, z) * L.k, { time: abs(iso, b.end), spread: 10, dim: mix(dim[1], dim[0], Math.pow(v, .6)), ripe: Math.max(straw, ripe(iso)), wild: .55, rest: .9 + .08 * rnd(seed, 4), late: u, seed }); } }); }
    rows.unshift({ week: wk, y, h, z, D, x0, x1: L.x1 });
  }
  return rows;
}
function far(s, L, w) {
  const st = new Stand(), words = [], T = s.table, t = s.t, today = isoOf(t), now = abs(today, minuteOf(t)), at = w.at, next = at.next, exam = at.exam, soon = exam && exam.from > today && (!next || exam.from < at.nextIso) ? exam : null, during = exam && exam.from <= today && at.phase === 'exam' ? exam : at.phase === 'exam' ? TERM.exams.find(e => e.from <= today && today <= e.to) : null;
  const target = soon ? soon.from : next ? at.nextIso : during ? during.to : null, n = target ? daysBetween(today, target) + (during && !next ? 1 : 0) : 0, h = { lift: 0, note: at.today?.note || '' };
  if (at.phase === 'before') Object.assign(h, { room: roomOf(next), title: next.undecided ? 'The room depends on your choice' : nameOf(next), act: next.undecided ? ['pick', at.nextIso, next.start] : ['course', next.base, keyOf(at.nextIso, next)], note: next.undecided ? 'Choose it' : '', noteAct: next.undecided ? ['pick', at.nextIso, next.start] : null, fig: String(n), word: `${days(n)} until ${weekday(target)}`, end: `${shortDate(target)}, ${clock(next.start).text}` });
  else if (during) Object.assign(h, { room: 'Tests', title: `${during.name}, until ${dayMonth(during.to)}`, fig: String(n), word: next ? `${days(n)} until classes` : `${days(n)} left`, end: next ? `${`${short(target)} ${shortDate(target)}`}, ${clock(next.start).text}` : '' });
  else if (soon) Object.assign(h, { room: 'Tests', title: `${soon.name} start on ${weekday(soon.from)}`, fig: String(n), end: shortDate(soon.from) });
  else if (next) Object.assign(h, { room: at.today.label || 'No classes', title: `Classes again on ${weekday(at.nextIso)} ${dayMonth(at.nextIso)}`, fig: String(n), word: `${days(n)} to go`, end: `${clock(next.start).text}, ${roomOf(next)}` });
  else Object.assign(h, { room: 'Over', title: 'Every class is done', fig: String(T.semester().length), word: `classes since ${dayMonth(START)}`, end: '' });
  if (soon) h.word = `${days(n)} until tests`;
  const from = next ? clamp(Math.floor(daysBetween(START, at.nextIso) / 7), 0, WEEKS - 1) : 0, x0 = L.low ? L.x0 : L.m + figWidth(h.fig, L.fs) + 14, top = L.horizon ? L.horizon + 12 : L.ty + (h.note ? 26 : 0) + 40 * L.k;
  const rows = furrows(st, T, L, { from, top, base: L.base, persp: next ? 7 : 4, h0: L.H * (next ? .2 : .1), first: x0, per: L.low ? 6 : 5, straw: next ? 0 : .9, clear: L.ty + (h.note ? 60 : 30), over: next || L.low ? 0 : L.fs * .72 + 16 });
  const shown = next ? at.nextIso : LAST; if (next) bar(L, st, words, T, shown, null, now, ['Week', ['week', mondayOf(shown)]]); else actions(L, words, [['The semester', ['term']], ['Week', ['week', mondayOf(shown)]], ['Attendance', ['courses']]], s.measure);
  return { L, st, words, head: { ...h, fs: L.fs }, now, iso: today, shown, row: 'far', at, rows, id: `far ${at.phase} ${from} ${h.room}` };
}
export function term(s) {
  const L = frame(s), st = new Stand(), words = [], T = s.table, today = isoOf(s.t), now = abs(today, minuteOf(s.t)), all = T.semester(), past = all.filter(c => momentOf(c.iso, c.block.end) <= s.t).length, l = { ...L, rs: L.rs * .6 }; l.ry = L.top + (L.wide ? 34 : 18) + .717 * l.rs; l.ty = l.ry + (L.wide ? 38 : 28);
  const top = L.horizon ? L.horizon + 20 : l.ty + 60 * L.k, base = L.floor - L.bar - 12, rows = furrows(st, T, L, { top, base, persp: 2.1, h0: L.H * .115, per: L.low ? 3 : 4, dim: [.95, .62], clear: 1e4 });
  const fits = L.tx;
  // open ground has room for words: tests, the break
  const gap = (a, b) => (rows[a].y + rows[b].y - rows[b].h * .2) / 2; let hole = -1; for (let i = 1; i < WEEKS; i++) if (!T.semester().some(c => Math.floor(daysBetween(START, c.iso) / 7) === i) && hole < 0) hole = i;
  if (hole > 0) { let e = hole; while (e < WEEKS && !all.some(c => Math.floor(daysBetween(START, c.iso) / 7) === e)) e++; const mid = (rows[hole - 1].y - rows[hole - 1].h + rows[Math.min(e, WEEKS - 1)].y) / 2; const ex = TERM.exams[0], br = TERM.breaks[0]; words.push({ k: 'hole', in: 'rows', x: fits, y: mid + 7, s: L.sm, parts: [[`${ex.name}, then ${br.name || br.label || 'the break'}`, 450]], late: .6 }); }
  const sel = s.pick && T.day(s.pick), head = sel ? { room: `${shortDate(s.pick)}`, title: `${weekday(s.pick)}, ${sel.blocks.length ? `${sel.blocks.length} ${sel.blocks.length === 1 ? 'class' : 'classes'} from ${clock(sel.blocks[0].start).text}` : sel.label || 'no classes'}` } : { room: TERM.name, title: past === 0 ? `${all.length} classes, all ahead` : past === all.length ? `${all.length} classes, all done` : `${past} classes done, ${all.length - past} to go` };
  actions(L, words, [['Attendance', ['courses']], ['Calendar', ['calendar'], { aria: 'Add every class to your calendar' }], ['Picture', ['picture'], { aria: 'Send your week as a picture' }], ['Section', ['choose'], { aria: 'Change section' }]], s.measure);
  return { L: l, st, words, head: { ...head, fig: '', word: '', end: '', fs: L.fs, lift: 0 }, now, rows, id: 'term', hit: (x, y) => { let best = rows[0]; for (const r of rows) if (Math.abs(r.y - r.h * .35 - y) < Math.abs(best.y - best.h * .35 - y)) best = r; return addDays(START, best.week * 7 + clamp(Math.floor((x - best.x0) / (L.x1 - best.x0) * best.D), 0, best.D - 1)); } };
}

// ---------- the week, one furrow for each day ----------
export function week(s) {
  const L = frame(s), st = new Stand(), words = [], T = s.table, today = isoOf(s.t), now = abs(today, minuteOf(s.t)), list = T.week(s.week).filter(d => (d.blocks.length || !/^S/.test(weekday(d.iso)))), l = { ...L, rs: L.rs * .6 }; l.ry = L.top + (L.wide ? 34 : 18) + .717 * l.rs; l.ty = l.ry + (L.wide ? 38 : 28);
  const a = list[0].iso, z = list.at(-1).iso, h = { room: `${+a.slice(8)}–${+z.slice(8)}`, title: (month(a) === month(z) ? month(a) : `${month(a)} and ${month(z)}`) + (mondayOf(today) === s.week ? ', this week' : ''), note: swapIn(list), fig: '', word: '', end: '', fs: L.fs, lift: 0 };
  grid(st, words, L, s, list, { top: L.horizon ? L.horizon - 20 : l.ty + (h.note ? 40 : 18), base: L.floor - L.bar - (L.low ? 20 : 34), now, today });
  const last = mondayOf(LAST), step = n => addDays(s.week, n * 7); actions(L, words, [['Earlier', ['week', step(-1)], { off: s.week <= mondayOf(START), aria: 'Earlier week' }], ['Later', ['week', step(1)], { off: s.week >= last, aria: 'Later week' }], ['Semester', ['term']]], s.measure);
  return { L: l, st, words, head: h, now, id: 'week ' + s.week };
}
export const swapIn = list => { const d = list.find(d => d.swapped); return d ? `${weekday(d.iso)} ${d.label.replace(/^R/, 'r')}` : ''; };
// The free hours are lower grass, from 8:00 to the edge of the ground, so that a day is one furrow and not a row of bars.
const walkFree = (d, edge) => [[480, d.blocks[0].start], ...d.blocks.slice(1).map((b, i) => [d.blocks[i].end, b.start]), [d.blocks.at(-1).end, edge]].filter(r => r[1] > r[0]);
export function grid(st, words, L, s, list, { top, base, now, today, s2 = L.wide ? 17 : L.mid ? 17 : 14.5, rooms = false }) {
  const n = list.length, zs = list.map((d, j) => (d.blocks.length ? 1 : .55) / (1 + .13 * j)), sum = zs.reduce((a, b) => a + b, 0), label = L.wide ? 130 : L.mid ? 96 : 46, x0 = L.tx + label, x1 = L.x1 - (L.wide ? L.m : L.mid ? 48 : 8), end = Math.max(930, ...list.flatMap(d => d.blocks.map(b => b.end))), px = (x1 - x0) / (end - 480); let y = base;
  // one size for every name, the largest that fits where two classes touch. On a phone they stand in the narrow face of the rooms.
  const F = L.wide || L.mid ? 'Y' : 'I', wt = F === 'I' ? 480 : 450, big = F === 'I' ? 20 : s2, len = (t, z) => s.measure([[t, wt]], z, F);
  const nameFor = (b, room) => (b.undecided ? '?' : L.wide && len(b.short, s2) < room ? b.short : b.tiny), space = (d, i) => ((d.blocks[i + 1] ? x0 + (d.blocks[i + 1].start - 480) * px : L.x1) - x0 - (d.blocks[i].start - 480) * px) - 6;
  let sz = big; for (const d of list) d.blocks.forEach((b, i) => { const r = space(d, i), t = nameFor(b, r); if (t.length < 6) while (sz > 12.5 && len(t, sz) > r) sz -= .25; });
  // On the picture room codes share one size. A long name breaks in two where that leaves the shortest lines, and only it may get smaller.
  const said = b => b.room || (b.undecided ? 'not chosen' : 'no room yet'); let rz = 16.5; if (rooms) for (const d of list) d.blocks.forEach((b, i) => { while (b.room?.length < 7 && rz > 11 && len(b.room, rz) > space(d, i)) rz -= .25; });
  const two = (t, r) => { if (t.length < 7 || len(t, rz) <= r) return [t]; const cuts = [...t.matchAll(/ /g)].map(m => [t.slice(0, m.index), t.slice(m.index + 1)]); return cuts.length ? cuts.reduce((a, c) => (Math.max(len(c[0], rz), len(c[1], rz)) < Math.max(len(a[0], rz), len(a[1], rz)) ? c : a)) : [t]; }, deep = d => (rooms && d?.blocks.some((b, i) => two(said(b), space(d, i)).length > 1) ? 13 : 0);
  list.forEach((d, j) => {
    const sp = zs[j] / sum * (base - top), h = Math.min(sp - s2 - (rooms ? 24 + deep(list[j + 1]) : 10), 96 * L.k), Y = y, late = j / n; y -= sp; const on = d.iso === today;
    words.push({ k: 'bar:' + d.iso, in: 'rows', x: L.tx, y: Y, s: L.sm, parts: [[L.wide ? weekday(d.iso) : short(d.iso), on ? 700 : 450]], hit: [L.tx - 12, Y - Math.max(28, h), label, Math.max(28, h) + 16], act: ['day', d.iso], late, aria: `${weekday(d.iso)} ${dayMonth(d.iso)}${d.blocks.length ? ', from ' + clock(d.start).text : ''}${d.blocks.length ? '' : ', ' + (d.label || 'no classes')}`, current: on });
    if (!d.blocks.length) words.push({ k: 'none:' + d.iso, in: 'rows', x: x0, y: Y, s: L.sm, parts: [[d.label || 'No classes', 450]], late });
    if (d.blocks.length) words.push({ k: 'from:' + d.iso, in: 'rows', x: L.tx, y: Y + s2 + 3, s: s2, parts: [[clock(d.start).text, 450]], soft: true, late });
    if (d.blocks.length) for (const r of walkFree(d, 480 + (L.x1 - x0) / px)) { const X = x0 + (r[0] - 480) * px, w = (r[1] - r[0]) * px; stand(st, gid(`${d.iso}~${r[0]}`), X - 1, w, Y, h * .27, { gap: L.wide ? 4.5 : 3, t: 1.3 * L.k, dim: .42, ripe: ripe(d.iso), wild: .7, from: abs(d.iso, r[0]), to: abs(d.iso, r[1]), rest: .95, late, seed: r[0] / 10 }); }
    d.blocks.forEach((b, i) => {
      const X = x0 + (b.start - 480) * px, w = (b.end - b.start) * px - (L.wide ? 5 : 2.5); stand(st, gid(keyOf(d.iso, b)), X, w, Y, h, { gap: (L.wide ? 4.2 : L.mid ? 3.8 : 2.6) * (b.lab ? .85 : 1.1), t: mix(2.1, 1.7, late) * L.k, dim: mix(.85, .5, late), ripe: ripe(d.iso), wild: .8, from: abs(d.iso, b.start), to: abs(d.iso, b.end), rest: .95, late, seed: b.start / 10 + j });
      const R = space(d, i), t = nameFor(b, R); if (rooms) { const ls = two(said(b), R); let z = rz; while (z > 8 && ls.some(l => len(l, z) > R)) z -= .25; ls.forEach((l, n) => words.push({ k: `ro${b.start}-${n}`, x: X, y: Y + s2 + 5 + rz + n * (z + 2), s: z, f: F, parts: [[l, wt]] })); }
      let z = sz; while (z > 10 && len(t, z) > R + 1) z -= .25; // one long name gets smaller alone
      words.push({ k: 'cl:' + keyOf(d.iso, b), in: 'rows', x: X, y: Y + s2 + 3, s: z, f: F, parts: [[t, wt]], late, hit: [X - 1, Y - Math.max(h, 24), w + 3, Math.max(h, 24) + s2 + 8], act: b.undecided ? ['pick', d.iso, b.start] : ['front', d.iso, keyOf(d.iso, b)], aria: `${weekday(d.iso)} ${clock(b.start).text}, ${nameOf(b)}, ${roomOf(b)}` });
    });
  });
}

// ---------- attendance: the same classes, gathered by course ----------
export function courses(s) {
  const L = frame(s), st = new Stand(), words = [], T = s.table, today = isoOf(s.t), now = abs(today, minuteOf(s.t)), list = T.courses(s.t, s.missed), l = { ...L, rs: L.rs * .6 }; l.ry = L.top + (L.wide ? 34 : 18) + .717 * l.rs; l.ty = l.ry + (L.wide ? 38 : 28);
  const x = L.tx, line = L.sm + 9, extra = (T.unscheduled || []).map(g => electiveOptions(g).find(o => o.code === T.who[g])).filter(Boolean), n = list.length + extra.length, top = L.low ? 42 : L.horizon ? L.horizon - 24 : l.ty + 26, base = L.floor - L.bar - (L.low ? 12 : 34), sp = Math.min((base - top) / n, 96 * L.k), y0 = top + sp - line, by = {}; for (const c of T.semester()) (by[c.block.base || `?${c.block.elective}`] ??= []).push(c);
    list.forEach((c, j) => {
    const Y = y0 + j * sp, h = Math.min(sp - line, 58 * L.k), m = by[c.id], w = L.x1 - L.rx, per = clamp(Math.round(w / m.length / (L.wide ? 4.4 : 2.7)), 1, 7), late = j / n;
    m.forEach((q, i) => { const gone = s.missed.has(q.key); for (let k = 0; k < per; k++) st.add(gid(keyOf(q.iso, q.block)), L.rx + (i + (k + .5 + (rnd(i * 3.3 + k, j) - .5) * .8) / per) / m.length * w, Y, gone ? 3 : h, 1.9 * L.k, { time: abs(q.iso, q.block.end), spread: 10, dim: gone ? .3 : .68, ripe: ripe(q.iso), wild: .7, rest: .93, late, seed: i * 3.3 + k + j * 7 }); });
    const right = c.undecided ? 'Which one is yours?' : c.missed ? `missed ${c.missed} of ${c.held}` : '';
    words.push({ k: 'co:' + c.id, in: 'rows', x, y: Y + L.sm + 2, s: L.sm, parts: [[s.measure([[c.title, 450]], L.sm) > w - 24 - (right ? 130 : 0) ? c.short : c.title, 450]], right, rx: L.x1 - (L.low ? 24 : L.m), late, hit: [x - 12, Y - Math.max(h, 44 - line), w + 12 - L.m + 12, Math.max(h, 44 - line) + line], act: c.undecided ? ['pick', null, null, c.elective] : ['course', c.id], aria: `${c.title}, ${right || 'no classes held yet'}` });
  });
  extra.forEach((o, j) => { const Y = y0 + (list.length + j) * sp; words.push({ k: 'co:' + o.code, in: 'rows', x, y: Y + L.sm + 2, s: L.sm, parts: [[o.title, 450]], right: 'no hours yet', rx: L.x1 - L.m, late: .9, hit: [x - 12, Y - 20, L.x1 - x, 20 + line], act: ['pick', null, null, T.who.PE === o.code ? 'PE' : 'GE'], aria: `${o.title}, no hours in the timetable yet` }); });
  actions(L, words, [['Semester', ['term']], ['Week', ['week', mondayOf(today < START ? START : today > LAST ? LAST : today)]]], s.measure);
  return { L: l, st, words, now, id: 'courses', head: { room: 'Attendance', title: list.some(c => c.missed) ? `${list.reduce((a, c) => a + c.missed, 0)} hours missed so far` : 'Tap a course to say what you missed', fig: '', word: '', end: '', fs: L.fs, lift: 0 } };
}
export function course(s) {
  const L = frame(s), st = new Stand(), words = [], T = s.table, today = isoOf(s.t), now = abs(today, minuteOf(s.t)), c = T.courses(s.t, s.missed).find(c => c.id === s.course), all = T.semester().filter(q => (q.block.base || `?${q.block.elective}`) === s.course), past = q => momentOf(q.iso, q.block.end) <= s.t;
  let i = all.findIndex(q => keyOf(q.iso, q.block) === s.session); if (i < 0) { i = all.findIndex(q => !past(q)); if (i < 0) i = all.length - 1; }
  // One course, a furrow for each month: the first is in front, the last at the horizon. What was missed is mown.
  const tight = !L.low && L.H < 620 ? -L.rs * .34 : 0; L.rs += tight; L.ry += tight * .717; L.ty += tight * .434;
  const q = all[i], b = q.block, gone = s.missed.has(q.key), fig = String(Math.abs(c.canMiss)), x = L.m, fs = L.fs * .8, y = (L.ty += tight * .283) + (L.wide ? 82 : L.mid ? 72 : L.H < 620 ? 56 : 61), months = []; all.forEach((p, j) => { const m = p.iso.slice(0, 7); if (months.at(-1)?.m !== m) months.push({ m, list: [] }); months.at(-1).list.push([p, j]); });
  const n = months.length, top = L.horizon ? L.horizon + 26 : y + 62 * L.k, over = L.low ? 0 : fs * .72 + 12, lb = L.sm + 9, first = L.low ? L.x0 : L.m + Math.max(figWidth(fig, fs), 1) + 20 * L.k, zs = months.map((_, j) => 1 / (1 + .3 * j)), sum = zs.reduce((a, b) => a + b, 0) - 1, fh = Math.max(over - 4, L.H * .12); let Y = L.base;
  months.forEach((r, j) => {
    const sp = j ? (L.base - over - 4 - top) * zs[j] / sum : 0; if (j === 1) Y = L.base - over - 4 - lb; else if (j) Y -= (L.base - over - 4 - top) * zs[j - 1] / sum; const h = j ? Math.min(sp - lb - 2, L.H * .13) : fh, x0 = j === 0 ? first : L.wide && Y - h < y + 20 ? L.rx : L.x0, step = (L.x1 - x0) / r.list.length, per = clamp(Math.round(step / (L.wide ? 6.4 : 3.5)), 1, 30), late = j / n; r.y = Y; r.h = h; r.x0 = x0; r.step = step;
    r.list.forEach(([p, k], o) => { const miss = s.missed.has(p.key), on = k === i, room = on ? .76 : .93; for (let e = 0; e < per; e++) st.add(gid(keyOf(p.iso, p.block)), x0 + (o + .5 + ((e + .5 + (rnd(e, k) - .5) * .9) / per - .5) * room) * step, Y, miss ? 4 : h * (on ? 1 : .84), 1.8 * L.k, { time: on && !past(p) ? 1e7 : abs(p.iso, p.block.end), spread: 10, dim: on ? 1 : mix(.62, .42, late), ripe: ripe(p.iso), wild: .9, rest: .94, late: Math.abs(j - months.findIndex(m => m.m === q.iso.slice(0, 7))) / n, seed: k * 3.3 + e }); });
    if (j) words.push({ k: 'mo' + r.m, in: 'rows', x: L.wide ? Math.max(x0, L.m) : L.low ? L.tx : L.m, y: Y + L.sm + 3, s: L.sm - 1, parts: [[month(r.m + '-01'), 450]], soft: true, late });
  });
  words.push({ k: 'ses', in: 'rows', x, y, s: L.sm, parts: [[`${`${short(q.iso)} ${shortDate(q.iso)}`}, ${clock(b.start).text}`, 700], [roomOf(b), 450], [past(q) ? (gone ? 'you missed it' : 'you were there') : q.iso === today ? 'today' : 'still to come', 450]] });
  const word = c.canMiss < 0 ? `${c.canMiss === -1 ? 'hour' : 'hours'} short of 75 percent` : `more ${c.canMiss === 1 ? 'hour' : 'hours'} you can miss`, pc = c.percent === null ? '' : `${c.percent} percent`, end = pc && s.measure([[word + pc + ' so far', 450]], L.sm) + 24 < L.W - 2 * L.m ? pc + ' so far' : pc;
  const el = b.elective; actions(L, words, [['Earlier', ['session', -1], { off: i === 0, aria: 'Earlier class' }], ['Later', ['session', 1], { off: i === all.length - 1, aria: 'Later class' }], ...(past(q) ? [[gone ? 'I was there' : 'I missed it', ['miss', q.key], { on: true }]] : []), ['All', ['courses'], { aria: 'All courses' }]], s.measure);
  return { L, st, words, now, id: 'course ' + s.course + past(q), session: keyOf(q.iso, b), step: d => all[clamp(i + d, 0, all.length - 1)], at: null, hit: (X, Z) => { let r = months[0]; for (const m of months) if (Math.abs(m.y - m.h * .4 - Z) < Math.abs(r.y - r.h * .4 - Z)) r = m; return r.list[clamp(Math.floor((X - r.x0) / r.step), 0, r.list.length - 1)][0]; },
    head: { room: c.tiny, title: c.title, note: el ? 'Change this elective' : c.teachers.length ? `With ${c.teachers.join(', ')}` : '', noteAct: el ? ['pick', null, null, el] : null, fig, word, end, fs, lift: 0 } };
}

// ---------- choosing ----------
export function pick(s) {
  const L = frame(s), st = new Stand(), words = [], T = s.table, now = abs(isoOf(s.t), minuteOf(s.t)), day = s.iso && T.day(s.iso), block = day?.blocks.find(b => b.start === s.slot), group = s.group || block?.elective, here = new Map((block?.options || []).map(o => [o.pick, o])), list = electiveOptions(group).map(o => ({ ...o, here: here.get(o.code) })), mine = T.who[group], l = { ...L, rs: L.rs * .5 }; l.ry = L.top + (L.wide ? 34 : 18) + .717 * l.rs; l.ty = l.ry + (L.wide ? 36 : 26);
  const n = list.length, top = L.horizon ? L.horizon - 30 : l.ty + 16, base = L.floor - L.bar - 26, sp = Math.min((base - top) / n, 92 * L.k), x = L.tx, small = sp < 40, size = small ? L.sm - 1 : L.sm, h = Math.max(6, sp - size - 9), y0 = top + sp - size - 9;
  list.forEach((o, j) => {
    const Y = y0 + j * sp, b = o.here, late = j / n, lab = b?.lab, text = [[b ? b.room || 'Room not announced' : o.scheduled ? 'Another time' : 'No hours yet', 700], [o.title, o.code === mine ? 700 : 450]].filter(p => p[0]); for (const t of [o.short, o.tiny]) if (t && s.measure(text, size) > L.x1 - x - (L.low ? 24 : L.m)) text.at(-1)[0] = t; stand(st, gid('opt' + o.code), L.rx, L.x1 - L.rx, Y, o.scheduled ? h * (o.code === mine ? 1 : .86) : 2, { gap: 3.4 * (L.wide ? 2 : 1) * (lab ? 1 : 1.4), t: 1.5 * L.k, dim: o.code === mine ? .95 : .46, ripe: day ? ripe(s.iso) : 0, from: 1e7, to: 1e7, late, seed: j * 5 });
    const t = b?.teacher; words.push({ k: 'op:' + o.code, in: 'rows', x, y: Y + size + 1, s: size, parts: text, right: t && s.measure(text, size) + s.measure([[t, 450]], size) < L.x1 - x - L.m - 20 && !L.low ? t : '', rx: L.x1 - L.m, late, hit: [x - 12, Y - h, L.x1 - x, sp], act: ['elect', group, o.code], aria: `${o.title}${b ? `, ${b.room || 'room not announced'}${t ? ', with ' + t : ''}` : ''}`, current: o.code === mine });
  });
  actions(L, words, [[mine ? 'Keep it' : 'Not sure yet', ['home']]], s.measure);
  return { L: l, st, words, now, id: 'pick ' + group, head: { room: 'Which is yours?', title: block ? `${block.title}, ${weekday(s.iso)} ${clock(block.start).text}` : group === 'PE' ? 'Elective-I' : 'Generic Elective', fig: '', word: '', end: '', fs: L.fs, lift: 0 } };
}
const sections = new Map(); const tableOf = x => { let t = sections.get(x); if (!t) sections.set(x, t = timetable({ section: x })); return t; };
export function choose(s) {
  const L = frame(s), st = new Stand(), words = [], now = abs(isoOf(s.t), minuteOf(s.t)), list = s.batch ? SECTIONS.filter(x => x[2] === s.batch) : ['1', '2', '3'], n = list.length, l = { ...L, rs: L.rs * (L.wide ? .46 : .8) }; l.ry = L.top + (L.wide ? 34 : 18) + .717 * l.rs; l.ty = l.ry + (L.wide ? 40 : 30);
  const keep = s.table || s.batch, top = L.low ? 12 : L.horizon ? L.horizon + 6 : l.ty + 40, base = L.floor - (L.low ? 16 : 26) - (keep ? L.bar - 6 : 0), sp = (base - top) / n, x = L.tx, size = Math.min(sp * .74, (s.batch ? 92 : 128) * L.k);
  list.forEach((c, j) => {
    const Y = top + (j + 1) * sp - size * .2, name = s.batch ? c : '3Q' + c, X0 = x + s.measure([[name, 380]], size, 'I') + 16 * L.k, late = j / n, T = tableOf(s.batch ? c : `3Q${c}1`), all = T.week(START).flatMap(d => d.blocks.map(b => [d.iso, b])), w = (L.x1 - X0) / all.length;
    all.forEach(([iso, b], i) => stand(st, gid(keyOf(iso, b) + '#' + c), X0 + i * w, w, Y, Math.min(sp * .9, size * 1.25, Y - L.top - 12), { gap: 2.6 * (L.wide ? 2 : 1) * (b.lab ? .75 : 1.15), t: 1.9 * L.k, dim: .62, wild: .75, from: 1e7, to: 1e7, late, seed: b.start / 10 + i * 7 + j }));
    words.push({ k: 'pick:' + name, in: 'rows', x: x - 2, y: Y, s: size, f: 'I', parts: [[name, 380]], late, hit: [x - 12, Y - sp * .84, L.x1 - x, sp], act: s.batch ? ['section', c] : ['batch', c], aria: s.batch ? `Section ${c}` : `Sections ${name}1 to ${name}5` });
  });
  if (s.batch) actions(L, words, [['Back', ['choose']]], s.measure); else if (s.table) actions(L, words, [[`Keep ${s.table.who.section}`, ['home']]], s.measure);
  return { L: l, st, words, now, id: 'choose ' + (s.batch || ''), head: { room: TERM.name, title: s.batch ? 'And your section?' : 'Which section are you in?', fig: '', word: '', end: '', fs: L.fs, lift: 0 } };
}
