// Every sentence on the wall, in one place.
import { TERM, ELECTIVES, clock, duration, addDays, weekdayOf, daysBetween, mondayOf } from '../../core/app.js';

export const nameOf = b => (b.undecided ? ELECTIVES[b.elective].name : b.short + (b.lab ? ' lab' : ''));
export const roomOf = b => (b.undecided ? 'choose' : b.room || 'no room yet');
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const weekday = iso => DAYS[weekdayOf(iso)], month = iso => MONTHS[iso.slice(5, 7) - 1];
export const date = iso => `${+iso.slice(8)} ${month(iso)}`, fullDate = iso => `${weekday(iso)} ${date(iso)}`;
const days = n => (n === 1 ? 'tomorrow' : `in ${n} days`);
const till = (from, to) => (month(from) === month(to) ? `${+from.slice(8)} to ${date(to)}` : `${date(from)} to ${date(to)}`);

// What a day without classes is: what the light does, and what is lettered by it.
export function offDay(t, iso) {
  const day = t.day(iso), next = t.nextDay(iso);
  if (day.kind === 'before') { const n = daysBetween(iso, TERM.teaching[0][0]); return { word: weekday(TERM.teaching[0][0]), name: `${TERM.name} starts`, cap: [date(TERM.teaching[0][0]), days(n)], all: true, next }; }
  if (day.kind === 'exam') { const e = day.exam, i = daysBetween(e.from, iso), n = daysBetween(e.from, e.to) + 1; return { word: e.id, name: e.name, cap: [day.note || till(e.from, e.to), day.note ? '' : `day ${i + 1} of ${n}`], sunk: i / n, next }; }
  if (day.kind === 'break') { const b = TERM.breaks.find(r => iso >= r.from && iso <= r.to); return { name: day.label, cap: [b ? `till ${weekday(b.to)} ${date(b.to)}` : '', ''], next }; }
  if (day.kind === 'holiday') return { name: day.label, cap: ['No classes', ''], next };
  if (day.kind === 'over') return { name: `${TERM.name} is over`, cap: ['', ''], next: null };
  if (day.kind === 'weekend') return { name: 'Nothing on', cap: ['', ''], next };
  return { name: 'No classes for you', cap: ['', ''], next };
}
// The two small lines by the light: for what is happening to you now, for the first class of another day, or for
// anything you have moved the light to, in which case they say when it is and who takes it.
export function capOf(day, item, minute, how) {
  const b = item.block;
  if (item.kind === 'word' && b) {
    const bare = b.room || b.undecided ? '' : ', no room yet'; // the light is writing the subject instead, so say so
    if (how === 'first') return [`at ${clock(b.start).text}${bare}`, day.blocks.length === 1 ? 'the only class' : `${day.blocks.length} classes`];
    if (how === 'now') {
      if (minute < b.start) return [`at ${clock(b.start).text}${bare}`, `in ${duration(Math.ceil(b.start - minute - 1e-6))}`];
      const last = day.blocks.at(-1) === b, end = day.iso === TERM.teaching.at(-1)[1];
      return [`till ${clock(b.end).text}${bare || (last ? (end ? ', the very last' : ', last one') : '')}`, duration(Math.ceil(b.end - minute - 1e-6))];
    }
    return [`${clock(b.start).text} to ${clock(b.end).text}${bare}`, b.undecided ? '' : [b.labName, b.teacher].filter(Boolean).join(', ')];
  }
  const [from, to] = [item.knots[0][0], item.knots.at(-1)[0] + 15];
  if (item.role === 'free') return how === 'now' ? [`till ${clock(to).text}`, duration(Math.ceil(to - minute - 1e-6))] : [`${clock(from).text} to ${clock(to).text}`, duration(to - from)];
  return ['', ''];
}
export const paneName = item => (item.role === 'free' ? 'Free' : 'Done for today');

// One line under the day's name, and only when there is something a student could be caught out by.
export function noteOf(t, iso, todayIso) {
  const day = t.day(iso), away = daysBetween(todayIso, iso), tomorrow = t.day(addDays(iso, 1));
  const out = [];
  if (away === 1) out.push('Tomorrow'); else if (away === -1) out.push('Yesterday'); else if (away) out.push(date(iso));
  if (day.swapped) out.push(`${day.runs[0].toUpperCase() + day.runs.slice(1)}’s classes`);
  else if (!away) {
    const swap = Object.keys(TERM.swaps).find(d => mondayOf(d) === mondayOf(iso) && d > iso), test = TERM.exams.find(e => e.from > iso && daysBetween(iso, e.from) <= 10);
    if (day.kind !== 'holiday' && tomorrow.kind === 'holiday' && day.blocks.length) out.push(`${tomorrow.label} tomorrow`);
    else if (swap) out.push(`Saturday has ${TERM.swaps[swap][0].toUpperCase() + TERM.swaps[swap].slice(1)}’s classes`);
    else if (test && day.kind === 'class') out.push(`Tests ${days(daysBetween(iso, test.from))}`);
  }
  return out.join(', ');
}
export const weekName = days => till(days[0], days.at(-1));
// The whole of this moment as one sentence, for anyone listening instead of looking.
export function spoken(t, n) {
  const c = n.current, x = n.next, place = b => (b.undecided ? 'not chosen yet' : b.room ? `in ${b.room}` : 'room not announced');
  if (c) return `${c.title}${c.lab ? ' lab' : ''}, ${place(c)}, till ${clock(c.end).text}. ${duration(n.left, { long: true })} left.`;
  if (x) return `${n.today.label && !n.today.blocks.length ? n.today.label + '. ' : ''}Next is ${x.title}, ${place(x)}, ${n.nextIso === n.iso ? '' : fullDate(n.nextIso) + ' '}at ${clock(x.start).text}.`;
  return `${TERM.name} is over.`;
}
