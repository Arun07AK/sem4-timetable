// What to say at a given minute. Short, and in the order a student needs it: where, what, when, and then what.
import { TERM, clock, duration, formatDate, daysBetween, addDays, weekdayOf } from '../../core/app.js';

export const weekday = iso => formatDate(iso, { weekday: 'long' });
export const date = iso => formatDate(iso);
export const name = b => (b.undecided ? b.title : b.title + (b.lab ? ' lab' : ''));
export const short = b => (b.undecided ? b.title : b.short);
const at = m => clock(m).text;
// 'today', 'tomorrow', 'Thursday' within a week, '23 March' beyond it
export function when(iso, today) { const n = daysBetween(today, iso); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n > 0 && n < 7 ? weekday(iso) : date(iso); }
const cap = s => s[0].toUpperCase() + s.slice(1);

// { place, what, time, then, aside, near }: near is false on days with nothing to walk to, when the cloth is seen whole.
export function sayNow(a, table) {
  const { current: c, next: n, nextIso, minute, iso, phase } = a;
  const from = n && `${cap(when(nextIso, iso))} at ${at(n.start)}`;
  const nextLine = n && (n.room ? `${from} in ${n.room}` : from);
  const aside = warn(a, table);
  if (c) {
    const left = Math.ceil(c.end - minute - .02), last = a.freeAfter === null, end = last && iso === TERM.teaching.at(-1)[1];
    return {
      near: true, ...placeOf(c), time: left <= 1 ? `Ending now, at ${at(c.end)}` : `${duration(left, { long: true })} left, till ${at(c.end)}`, aside,
      then: end ? 'The last one of the semester' : last ? 'Last one today' : a.freeAfter > 0 ? `Then free till ${at(n.start)}` : a.sameRoom ? `Stay put, ${short(n)} is here too` : `Then ${short(n)}${n.room ? ` in ${n.room}` : ''}`,
    };
  }
  if (phase === 'morning' || phase === 'gap') {
    const until = Math.ceil(a.until - .02);
    const time = until <= 1 ? 'Starting now' : minute < 300 ? `At ${at(n.start)} this morning` : `At ${at(n.start)}, in ${duration(until, { long: true })}`;
    const count = a.remaining, end = at(a.today.end);
    return { near: true, ...placeOf(n), time, aside: a.today.swapped ? `A Saturday with ${weekday2(a.today.runs)}’s classes` : aside, then: count === 1 ? `Your only one left, done by ${end}` : `Done by ${end}` };
  }
  if (phase === 'done' && n && daysBetween(iso, nextIso) === 1) return { near: true, ...placeOf(n), time: `Tomorrow at ${at(n.start)}`, aside, then: 'Done for today' };

  // Days with nothing to walk to.
  if (a.exam && n && a.exam.from < nextIso && phase !== 'before') return { say: `Tests start ${when(a.exam.from, iso) === 'tomorrow' ? 'tomorrow' : `on ${weekday(a.exam.from)}`}`, what: `They run till ${date(a.exam.to)}`, time: `Classes are back on ${date(nextIso)}` };
  const what = nextLine, more = n && name(n);
  if (phase === 'before') return { say: `Classes start ${when(TERM.teaching[0][0], iso) === 'tomorrow' ? 'tomorrow' : `on ${weekday(TERM.teaching[0][0])}`}`, what: `${at(n.start)}${n.room ? ` in ${n.room}` : ''}`, time: more };
  if (phase === 'over' || !n) {
    const exam = a.exam || (a.today.exam && a.today.exam);
    if (phase === 'exam') return { say: a.today.exam.name, what: `Till ${date(a.today.exam.to)}`, time: 'Then the semester is over' };
    if (phase === 'over') return { say: 'That was the semester', what: a.today.note || `${table.semester().length} classes`, time: 'Keep the cloth as a picture', over: true };
    return { say: 'That was the last class', what: exam ? `${exam.name} start ${when(exam.from, iso) === 'tomorrow' ? 'tomorrow' : `on ${weekday(exam.from)}`}` : '', time: '', over: true };
  }
  if (phase === 'exam' || phase === 'break') {
    const r = a.today.exam || TERM.breaks.find(b => iso >= b.from && iso <= b.to);
    return { say: r ? r.name : a.today.label, what: r && phase === 'exam' ? `Till ${date(r.to)}` : `Back on ${weekday(nextIso)}, ${date(nextIso)}`, time: phase === 'exam' ? `Classes are back on ${date(nextIso)}` : `${at(n.start)}${n.room ? ` in ${n.room}` : ''}, ${more}` };
  }
  if (phase === 'holiday') return { say: a.today.label === 'No teaching' ? 'No classes today' : a.today.label, what: nextLine, time: more, aside };
  return { say: `Free till ${when(nextIso, iso)}`, what: `${at(n.start)}${n.room ? ` in ${n.room}` : ''}`, time: more, aside };
}
const weekday2 = s => s[0].toUpperCase() + s.slice(1);
const placeOf = b => (b.undecided ? { say: 'Which is yours?', what: b.title, ask: b.elective }
  : b.room ? { place: b.room, what: name(b) } : { say: name(b), what: 'The room isn’t announced yet' });

// Things that matter only sometimes, said only then.
function warn(a, table) {
  const { iso } = a, tomorrow = addDays(iso, 1);
  if (a.swapSoon && daysBetween(iso, a.swapSoon) <= 2) return `${daysBetween(iso, a.swapSoon) === 1 ? 'Saturday' : 'This Saturday'} runs ${weekday2(TERM.swaps[a.swapSoon])}’s classes`;
  if (a.holidaySoon === tomorrow) { return table.day(tomorrow).label === 'No teaching' ? 'No classes tomorrow' : 'Tomorrow is a holiday'; }
  if (a.exam && a.examIn <= 7) return `${a.exam.name} start ${a.examIn === 1 ? 'tomorrow' : a.examIn < 7 ? `on ${weekday(a.exam.from)}` : 'in a week'}`;
  return '';
}

// Every page a finger can turn to: the days with classes, the holidays, and the long gaps folded into one page each.
export function pagesOf(table, today) {
  const out = [], last = TERM.exams.at(-1).to, first = TERM.teaching[0][0];
  if (today < first) out.push({ iso: today, to: today, kind: 'before', day: table.day(today) });
  for (let d = first; d <= last; d = addDays(d, 1)) {
    const day = table.day(d), prev = out.at(-1), wd = weekdayOf(d);
    if (day.kind === 'weekend' ? d !== today : day.kind === 'holiday' && wd === 6 && d !== today) continue;
    if ((day.kind === 'exam' || day.kind === 'break') && prev?.kind === day.kind && prev.day.label === day.label || day.kind === 'holiday' && prev?.kind === 'exam' && addDays(prev.to, 1) === d) { prev.to = d; continue; }
    out.push({ iso: d, to: d, kind: day.kind, day });
  }
  if (today > last) out.push({ iso: today, to: today, kind: 'over', day: table.day(today) });
  return out;
}
