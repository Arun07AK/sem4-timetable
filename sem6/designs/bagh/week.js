// What each dated column of a week really holds. The week draws nothing under a date without asking this first.
import { addDays } from '../../core/app.js';
import { DAYS } from './garden.js';

const say = iso => { const d = DAYS[new Date(iso + 'T00:00Z').getUTCDay() - 1] || 'saturday'; return d[0].toUpperCase() + d.slice(1); };

// days: five of them, and a sixth when that Saturday has classes. src: the weekday whose classes run, or -1.
// off: the days without classes, neighbours with the same reason together. empty: nothing runs all week.
export function weekOf(table, mon) {
  const days = [0, 1, 2, 3, 4, 5].map(i => {
    const iso = addDays(mon, i), day = table.day(iso), src = day.blocks.length ? DAYS.indexOf(day.runs) : -1;
    return { i, iso, day, src, why: src >= 0 ? '' : day.runs || day.label === 'No teaching' ? 'No classes' : day.label };
  });
  if (days[5].src < 0) days.pop();
  const off = [];
  for (const d of days) if (d.src < 0) { const last = off.at(-1); if (last && last.why === d.why && last.from + last.n === d.i) last.n++; else off.push({ from: d.i, n: 1, why: d.why, iso: d.iso }); }
  const empty = days.every(d => d.src < 0), [a, b, c] = off;
  const swap = days[5] ? `Saturday runs ${say(addDays(mon, days[5].src))}’s classes` : '';
  const why = !empty ? '' : !b ? a.why : c ? `${a.why}, ${b.why} on ${say(b.iso)}` : `${a.why} till ${say(addDays(b.iso, -1))}, then ${b.why}`;
  return { mon, days, off, empty, swap, why };
}

// How wide words are in Gotu, in ems, so that a room nobody has met yet can be given its size before it is on the page.
const W = '26 30 38 71 63 87 80 20 35 35 49 59 23 38 22 41 66 46 61 64 63 62 63 55 63 61 22 24 50 52 50 53 95 68 68 70 77 63 61 77 78 30 31 70 58 92 77 82 65 82 68 64 63 76 72 100 68 67 64 34 39 34 55 47 35 57 64 55 63 56 40 57 64 27 27 57 27 96 63 63 64 62 48 52 43 62 56 86 55 57 50 34 29 34 60'.split(' ').map(Number);
// A short last word stays with the one before it, so that a room never breaks as CSED Lab, 3.
export const bound = s => String(s).replace(/ (\S{1,2})$/, '\u00a0$1');
export const ems = s => [...String(s)].reduce((n, c) => n + (W[c.charCodeAt(0) - 32] ?? 62), 0) / 100;
