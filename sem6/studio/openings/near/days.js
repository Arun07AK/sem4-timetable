// The semester as places to be. Classes back to back in one room are one place: nothing changes until you have to move.
import { TERM, timetable, me, now, isoOf, minuteOf, daysBetween, addDays, mondayOf, weekdayOf, clock, duration } from '../../../core/app.js';

// Asking the browser for a date formatter takes longer than everything else at the start together, so the names are here.
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const dayOf = iso => DAYS[weekdayOf(iso)], dateOf = iso => `${+iso.slice(8)} ${MONTHS[iso.slice(5, 7) - 1]}`;

const first = TERM.teaching[0][0], last = TERM.teaching.at(-1)[1];
export const student = () => me() || timetable({ section: '3Q11', PE: 'UCS551', GE: 'UMA069' });
export const at = (iso, min) => daysBetween(first, iso) * 1440 + min; // minutes since the semester began
export const moment = () => at(isoOf(now()), minuteOf(now()));
export const isoAt = m => addDays(first, Math.floor(m / 1440));

export function places(table) {
  const out = [];
  for (let d = first; d <= last; d = addDays(d, 1)) {
    const day = table.day(d), wd = weekdayOf(d);
    if (!day.blocks.length) {
      if (wd === 0 || wd === 6) continue;
      const prev = out.at(-1), name = day.kind === 'holiday' ? day.label : day.exam?.name || day.label;
      if (prev?.note && prev.note === name) { prev.end = at(d, 1440); prev.to = d; } else out.push({ iso: d, to: d, note: name, start: at(d, 0), end: at(d, 1440), lines: [], opens: true });
      continue;
    }
    let p = null;
    for (const b of day.blocks) {
      if (p && p.room && p.room === b.room && p.lines.at(-1).b.end === b.start) { p.lines.push({ b }); p.end = at(d, b.end); }
      else { p = { free: p ? at(d, b.start) - p.end : 0, iso: d, to: d, room: b.room, word: b.room || b.tiny.toUpperCase(), start: at(d, b.start), end: at(d, b.end), lines: [{ b }], opens: b === day.blocks[0], swapped: day.swapped && day.label }; out.push(p); }
    }
  }
  return out;
}

const title = (b, brief) => (b.undecided ? `${b.title}, not picked yet` : (brief || b.title.length > 27 ? b.short : b.title) + (b.lab ? ' lab' : ''));
const mins = m => duration(Math.ceil(m - 1e-6));
// The words that go with a place: [time, course] rows and a last line that says how long.
export function words(p, T, brief) {
  const rows = p.lines.map(({ b }) => {
    const s = at(p.iso, b.start), e = at(p.iso, b.end), on = T >= s && T < e;
    return { on, past: T >= e, time: on ? `till ${clock(b.end).text}` : clock(b.start).text, name: title(b, brief) };
  });
  const on = p.lines.find(({ b }) => T >= at(p.iso, b.start) && T < at(p.iso, b.end))?.b, after = on && p.lines.find(({ b }) => b.start === on.end);
  let tail = '';
  if (on) tail = `${mins(at(p.iso, on.end) - T)} left${after ? ', then stay here' : ''}`;
  if (!p.room && !p.note) tail = [tail, p.lines[0].b.undecided ? '' : 'Room not announced'].filter(Boolean).join('. ');
  return { rows, tail };
}
export function heading(p, T) {
  if (!p.opens) return p.free >= 50 && !(T >= p.start - p.free && T < p.start) ? `${mins(p.free)} free` : '';
  const d = daysBetween(isoAt(T), p.iso), wd = dayOf(p.iso), full = `${wd} ${dateOf(p.iso)}`;
  if (p.to !== p.iso) return `${dateOf(p.iso)} to ${dateOf(p.to)}`;
  return [d === 0 ? '' : d === 1 ? `Tomorrow, ${wd}` : d < 7 && d > 0 ? wd : full, p.swapped].filter(Boolean).join('. ');
}
// What to say when no class is on. Null during one.
export function between(table, T) {
  const s = table.at(now()), day = s.today;
  switch (s.phase) {
    case 'class': return null;
    case 'morning': return [day.swapped ? day.label : `First class at ${clock(s.next.start).text}`, `in ${mins(s.until)}`];
    case 'gap': return [`Free till ${clock(s.next.start).text}`, `${mins(s.until)} left`];
    case 'done': return ['Done for today', s.nextDay && s.nextIso !== addDays(s.iso, 1) ? `Nothing till ${dayOf(s.nextIso)}` : ''];
    case 'before': return ['Classes start', dayOf(first) + ' ' + dateOf(first)];
    case 'weekend': return [`${day.name} off`, holiday(table, s)];
    case 'holiday': return [day.label, 'No classes'];
    case 'over': return ['That was the semester', ''];
    default: return [day.label, s.nextDay ? `Classes again ${dayOf(s.nextIso) + ' ' + dateOf(s.nextIso)}` : ''];
  }
}
const holiday = (table, s) => (s.holidaySoon ? `${dayOf(s.holidaySoon)} is a holiday` : '');
export { mondayOf, weekdayOf, addDays, clock, TERM, isoOf, now };
