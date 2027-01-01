// The semester as one long horizon. Inside a day, a minute is a minute. Nights, weekends and holidays are
// squeezed, because nobody needs to drag through Sunday in real time.
import { momentOf, isoOf, minuteOf, addDays, TERM } from '../../../core/app.js';

export const LEAD = 110, EVE = 36, NIGHT = 64, EMPTY = 70;
export function world(table) {
  const first = TERM.teaching[0][0], last = TERM.exams.at(-1).to, days = [], t = [], w = [], teeth = [], empties = [];
  const pin = (T, W) => { t.push(T); w.push(W); };
  let W = 0, run = [], end = momentOf(addDays(first, -7));
  pin(end, 0);
  const close = to => { // the quiet stretch between one day of classes and the next
    const width = Math.min(NIGHT + run.length * EMPTY, 300), from = end;
    for (const d of run) empties.push({ day: d, w: W + width * (momentOf(d.iso, 720) - from) / (to - from) });
    W += width; pin(to, W); run = [];
  };
  for (let iso = addDays(first, -3); iso <= addDays(last, 3); iso = addDays(iso, 1)) {
    const d = table.day(iso); if (!d.blocks.length) { run.push(d); continue; }
    const at = m => momentOf(iso, m); close(at(d.start - LEAD));
    const w0 = W + LEAD, x = m => w0 + m - d.start, day = { day: d, w0, w1: x(d.end), teeth: [] };
    const add = (kind, a, b, block = null) => { const o = { kind, w0: x(a), w1: x(b), from: a, to: b, block, iso, day }; teeth.push(o); day.teeth.push(o); };
    add('free', d.start - LEAD, d.start); let m = d.start;
    for (const b of d.blocks) { if (b.start > m) add('free', m, b.start); add('class', b.start, b.end, b); m = b.end; }
    day.teeth[0].lead = true; W = day.w1 + EVE; end = at(d.end + EVE); pin(end, W); days.push(day);
  }
  close(momentOf(addDays(last, 4)));
  const find = (a, v) => { let lo = 0, hi = a.length - 1; while (hi - lo > 1) { const c = (lo + hi) >> 1; if (a[c] <= v) lo = c; else hi = c; } return lo; };
  const map = (a, b) => v => { const i = find(a, v); return b[i] + (b[i + 1] - b[i]) * Math.max(0, Math.min(1, (v - a[i]) / (a[i + 1] - a[i]))); };
  const starts = teeth.map(x => x.w0);
  return {
    days, teeth, empties, toW: map(t, w), toT: map(w, t), end: W,
    // the tooth standing at w, or null on flat ground; and the first one after it
    at(p) { if (p < starts[0]) return null; const i = find([...starts, Infinity], p), o = teeth[i]; return p >= o.w0 && p < o.w1 - 1e-6 ? o : null; },
    index(p) { return p < starts[0] ? 0 : find([...starts, Infinity], p); },
    dayOf: iso => days.find(d => d.day.iso === iso), nextDay: p => days.find(d => d.w1 > p + 1e-6),
    isoAt: p => isoOf(map(w, t)(p)), minuteAt: p => minuteOf(map(w, t)(p)),
  };
}
