// Everything the page says about a moment, a day or a class. Plain words, no markup.
import { TERM, clock, duration, formatDate, daysBetween, addDays, weekdayOf } from '../../core/engine.js';
import { label, time } from './week/tokens.js';

export { time, clock, duration, addDays };
export const nameOf = b => (b.undecided ? 'Elective' : label(b));
export const roomOf = b => (b.undecided ? 'choose' : b.room || 'no room yet');
export const long = b => `${b.title}${b.lab && !/lab$/i.test(b.title) ? ' lab' : ''}`;
export const labOf = b => (b.labName ? `${b.labName} lab` : 'Lab');
const what = b => (b.undecided ? 'Your elective' : `${nameOf(b)}${b.lab ? ' lab' : ''}`);
const where = b => (b.undecided || !b.room ? '' : ` in ${b.room}`);
export const weekday = iso => formatDate(iso, { weekday: 'long' });
export const dated = iso => formatDate(iso, { weekday: 'long', day: 'numeric', month: 'long' });
export function dayWord(iso, today) {
  const n = daysBetween(today, iso);
  return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n > 1 && n < 7 ? weekday(iso) : formatDate(iso, { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
}
// '11 to 15 January', '29 March to 2 April'
export function span(a, b) {
  if (a === b) return formatDate(a);
  return a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8)} to ${formatDate(b)}` : `${formatDate(a)} to ${formatDate(b)}`;
}

// The one line under the title: where to go next. a is the answer, b what goes with it.
// resting: the whole week has no classes and says so itself, so this line looks ahead.
export function answer(table, t, resting) {
  const n = table.at(t), { phase, current, next, nextIso, today } = n, go = b => `${what(b)}${where(b)} at ${time(b.start)}`;
  if (phase === 'over') return { a: 'The semester is over', b: 'Have a good break' };
  const tail = next && !next.undecided && !next.room ? 'No room yet' : '';
  const link = next && { block: next, iso: nextIso };
  if (next && nextIso === n.iso) {
    const first = !n.previous && !current;
    return { a: go(next), b: [tail, first ? 'Your first class today' : !current ? `Free till then, ${duration(n.until)}` : n.sameRoom ? 'Next, in the same room' : n.freeAfter ? `After a free ${duration(n.freeAfter)}` : 'Straight after this one'].filter(Boolean).join('. '), ...link };
  }
  const day = next && dayWord(nextIso, n.iso), soon = next && `${day}: ${go(next)}`;
  if (current) return { a: `Last class today, till ${time(current.end)}`, b: next ? soon : 'The last one of the semester', ...(link || {}) };
  if (!next) return { a: today.label || 'No more classes', b: n.exam && n.exam.from > n.iso ? `${n.exam.name} from ${formatDate(n.exam.from)}` : '' };
  // A day that should have had classes says first why it has none.
  if (resting) return { a: `Next class on ${formatDate(nextIso)}`, b: `${weekday(nextIso)}: ${go(next)}`, ...link };
  if (['holiday', 'exam', 'break'].includes(phase)) return { a: today.label === 'No teaching' ? 'No teaching today' : today.label, b: soon, ...link };
  return { a: go(next), b: phase === 'before' ? `Your first class, ${day}` : phase === 'done' ? `Done for today. Next, ${day.toLowerCase() === 'tomorrow' ? 'tomorrow' : day}` : day, ...link };
}

// What a run of days without classes says inside the week.
export function quiet(d) {
  if (d.kind === 'exam') return { a: d.exam.name, b: span(d.exam.from, d.exam.to) };
  if (d.kind === 'break') { const r = TERM.breaks.find(x => d.iso >= x.from && d.iso <= x.to); return { a: d.label, b: r ? span(r.from, r.to) : 'No classes' }; }
  if (d.kind === 'holiday') return d.label === 'No teaching' ? { a: 'No teaching', b: '' } : { a: d.label, b: 'No classes' };
  if (d.kind === 'before') return { a: 'Not started yet', b: '' };
  if (d.kind === 'over') return { a: 'Semester over', b: '' };
  return { a: 'No classes', b: '' };
}

// After this class: stay, walk, or free.
export function after(day, b) {
  const i = day.blocks.findIndex(x => x.id === b.id), n = day.blocks[i + 1]; if (!n) return 'Your last class of the day.';
  const free = n.start - b.end, place = n.undecided || !n.room ? '' : n.room;
  if (free) return `Then free for ${duration(free, { long: true })}, till ${time(n.start)}.`;
  return place && place === b.room ? `Then ${what(n)} in the same room.` : place ? `Then walk to ${place} for ${what(n)}.` : `Then ${what(n).replace('Your', 'your')}.`;
}
// Dates worth knowing, in order: what is still to come.
export function dates(today) {
  const out = [];
  for (const [iso, name] of Object.entries(TERM.holidays)) if (weekdayOf(iso) % 6 && !TERM.exams.some(e => iso >= e.from && iso <= e.to) && !TERM.breaks.some(e => iso >= e.from && iso <= e.to)) out.push({ from: iso, to: iso, name });
  for (const iso of TERM.noTeaching) out.push({ from: iso, to: iso, name: 'No teaching' });
  for (const [iso, runs] of Object.entries(TERM.swaps)) out.push({ from: iso, to: iso, name: `Saturday with ${runs[0].toUpperCase() + runs.slice(1)}’s classes` });
  for (const e of [...TERM.exams, ...TERM.breaks]) out.push(e);
  out.push({ from: TERM.teaching.at(-1)[1], to: TERM.teaching.at(-1)[1], name: 'Last day of classes' });
  return out.filter(d => d.to >= today).sort((a, b) => a.from.localeCompare(b.from));
}
