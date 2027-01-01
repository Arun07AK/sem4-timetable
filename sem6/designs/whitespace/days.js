// The semester as a run of pages. A day with classes is a page; days off that touch each other are one white page,
// so a long weekend shows itself. And what to say about this moment.
import { TERM, clock, addDays, daysBetween, weekdayOf, mondayOf, isoOf } from '../../core/app.js';

// Dates in plain English, written by hand: the browser's own date formatter takes 16 ms to wake up, a whole frame.
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const cut = (s, how) => (how === 'short' ? s.slice(0, 3) : s);
export const formatDate = (iso, { weekday, day, month } = { day: 1, month: 'long' }) => [weekday && cut(DAYS[weekdayOf(iso)], weekday), day && String(+iso.slice(8)), month && cut(MONTHS[+iso.slice(5, 7) - 1], month)].filter(Boolean).join(' ');

export const time = m => clock(m).text;
export const LETTERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const words = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
export const count = (n, one, many = one + 's') => `${words[n] || n} ${n === 1 ? one : many}`;
export const list = a => (a.length < 2 ? a[0] || '' : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));

export function pagesOf(table, today) {
  const first = TERM.teaching[0][0], last = TERM.exams.at(-1).to, out = [];
  out.push({ kind: 'before', from: today < first ? today : addDays(first, -1), to: addDays(first, -1) });
  for (let d = first; d <= last; d = addDays(d, 1)) {
    const day = table.day(d), exam = TERM.exams.find(r => d >= r.from && d <= r.to), prev = out.at(-1);
    if (day.blocks.length) { out.push({ kind: 'day', from: d, to: d }); continue; }
    const kind = exam ? 'exam' : 'off';
    if (prev.kind === kind && daysBetween(prev.to, d) === 1) prev.to = d; else out.push({ kind, from: d, to: d, exam });
  }
  out.push({ kind: 'over', from: addDays(last, 1), to: '2099-12-31' });
  out.forEach((p, i) => { p.i = i; p.days = daysBetween(p.from, p.to) + 1; });
  return out;
}
export const pageAt = (pages, iso) => Math.max(0, pages.findIndex(p => iso <= p.to));

export function pageTitle(p) {
  if (p.kind === 'before') return 'Before the semester'; if (p.kind === 'over') return 'Semester over';
  if (p.from === p.to) return formatDate(p.from, { weekday: 'long', day: 'numeric', month: 'long' });
  const same = p.from.slice(0, 7) === p.to.slice(0, 7), f = o => formatDate(p.from, o), g = o => formatDate(p.to, o);
  return p.days > 6 ? `${f(same ? { day: 'numeric' } : { day: 'numeric', month: 'long' })} to ${g({ day: 'numeric', month: 'long' })}`
    : `${f(same ? { weekday: 'short', day: 'numeric' } : { weekday: 'short', day: 'numeric', month: 'short' })} to ${g({ weekday: 'short', day: 'numeric', month: same ? 'long' : 'short' })}`;
}
// Why these days are off.
export function reasons(table, p) {
  if (p.kind === 'exam') return [p.exam.name];
  const out = []; for (let d = p.from; d <= p.to && out.length < 9; d = addDays(d, 1)) { const x = table.day(d); if (x.kind !== 'weekend' && x.label && !out.includes(x.label)) out.push(x.label); }
  return out;
}
export const friendly = iso => formatDate(iso, { weekday: 'long' });

// The weeks for the last step back. Weeks without a single class fold into one row.
export function weeksOf(table) {
  const out = [], end = mondayOf(TERM.exams.at(-1).to);
  for (let m = mondayOf(TERM.teaching[0][0]); m <= end; m = addDays(m, 7)) {
    const days = table.week(m), any = days.some(d => d.blocks.length), prev = out.at(-1);
    if (!any && prev && !prev.any) { prev.to = addDays(m, 6); continue; }
    out.push({ monday: m, to: addDays(m, 6), any, days, label: any ? '' : days.find(d => d.exam)?.exam.name || days[0].label });
  }
  return out;
}

// Free, in class or uncertain, for a friend right now.
export function standing(table, t) {
  const a = table.at(t); if (a.current?.undecided) return { unsure: true };
  if (a.current) return { busy: true, till: a.current.end, room: a.current.room, code: a.current.code };
  return { free: true, till: a.nextIso === a.iso ? a.next.start : null };
}
// When a friend who is in class gets out for good: the end of this unbroken run.
const outAt = a => { let end = a.current.end; for (const b of a.today.blocks) if (b.start === end) end = b.end; return end; };
// The next friend to come free, if that happens before your own next class.
function soon(friends, t, before) {
  const busy = friends.filter(f => f.on).map(f => ({ n: f.name, a: f.table.at(t) })).filter(x => x.a.current && !x.a.current.undecided).map(x => ({ n: x.n, end: outAt(x.a) })), first = Math.min(...busy.map(x => x.end));
  return busy.length && first < before ? `${list(busy.filter(x => x.end === first).map(x => x.n))} free at ${time(first)}` : '';
}

// Everything the opening screen says. ends: when this stretch stops; starts: when the next class begins (minutes of today).
export function scene(table, t, friends) {
  const a = table.at(t), { today, current, next } = a, sameDay = next && a.nextIso === a.iso, notes = [];
  const wk = iso => LETTERS[(weekdayOf(iso) + 6) % 7], s = { a, iso: a.iso, minute: a.minute, kind: today.kind, current, next: null, ends: null, starts: null, ground: 'white' };
  if (next) s.next = { block: next, iso: a.nextIso, room: next.undecided ? next.title : next.room || 'No room yet', title: next.undecided ? 'Which one is yours?' : next.title + (next.lab ? ' lab' : ''), short: next.undecided ? 'Which one is yours?' : next.short + (next.lab ? ' lab' : ''), when: sameDay ? time(next.start) : `${wk(a.nextIso)} ${time(next.start)}`, outline: !!next.undecided };
  if (next) s.starts = sameDay ? next.start : a.minute + a.until;

  if (current) {
    const left = Math.ceil(a.left - 1e-4), after = a.freeAfter, x = s.next;
    const then = sameDay ? (after ? `then ${say(after)} free` : next.undecided ? `then ${next.title}` : a.sameRoom ? 'then stay put' : `then ${x.room}`) : next ? 'then you’re done' : 'then no more classes';
    s.ends = current.end; s.figure = figure(left); s.unit = (left < 60 ? (left === 1 ? 'minute left, ' : 'minutes left, ') : 'left, ') + then;
    s.here = { room: current.undecided ? current.title : current.room || 'No room yet', title: current.undecided ? 'Which one is yours?' : current.title + (current.lab ? ' lab' : ''), short: current.undecided ? 'Which one is yours?' : current.short + (current.lab ? ' lab' : ''), when: `till ${time(current.end)}`, outline: !!current.undecided, block: current };
    const with_ = friends.filter(f => f.on).filter(f => { const o = f.table.at(t).current; return o && !o.undecided && o.code === current.code && o.room === current.room && o.room; }).map(f => f.name);
    if (with_.length) notes.push(`${list(with_)} ${with_.length > 1 ? 'are' : 'is'} here too`);
  } else {
    const d = next ? daysBetween(a.iso, a.nextIso) : 0, mins = next ? Math.ceil(a.until - 1e-4) : 0;
    s.figure = !next ? null : mins < 1440 ? figure(mins) : String(d);
    s.unit = !next ? '' : (mins < 60 ? (mins === 1 ? 'minute' : 'minutes') + ' till class' : mins < 1440 ? 'till class' : 'days till class');
    const date = formatDate(a.iso), late = next && d === 1 && next.start > 480, sleep = late ? 'No 8 o’clock tomorrow' : null;
    const left = today.blocks.filter(b => b.start > a.minute), rest = left.length ? `${left.length === 1 ? 'One class' : count(left.length, 'class', 'classes').replace(' classes', ' more')} to go, done by ${time(today.end)}` : '', near = friends.filter(f => f.on).map(f => ({ n: f.name, ...standing(f.table, t) })).filter(f => f.free), mine = sameDay ? next.start : 1440;
    const all = near.filter(f => (f.till ?? 1440) >= mine).map(f => f.n), some = near.filter(f => (f.till ?? 1440) < mine).sort((x, y) => x.till - y.till), free = near.map(f => f.n);
    const too = [all.length ? `${list(all)} too` : '', ...[...new Set(some.map(f => f.till))].slice(0, all.length ? 9 : 1).map(t => `${list(some.filter(f => f.till === t).map(f => f.n))} ${all.length ? '' : 'too, '}till ${time(t)}`)].filter(Boolean).join(', ');
    const H = (room, title, when = '') => ({ room, title, short: title, when });
    s.here = a.phase === 'gap' ? { ...H('Free', free.length ? too : rest), short: free.length ? `${list(free)} too` : rest }
      : a.phase === 'morning' ? H(today.name, date) : a.phase === 'done' ? H('Done', !next ? 'That was the last class' : sleep || count(today.blocks.length, 'class', 'classes') + ' today')
      : a.phase === 'weekend' ? H(today.name, d <= 1 && sleep ? sleep : date) : a.phase === 'holiday' ? H(today.label === 'No teaching' ? 'No teaching' : 'Holiday', today.label === 'No teaching' ? date : today.label)
      : a.phase === 'exam' || today.exam ? H('Tests', `till ${formatDate(today.exam.to)}`) : a.phase === 'break' ? H('Break', today.label) : a.phase === 'before' ? H('Free', `till ${formatDate(TERM.teaching[0][0], { weekday: 'long', day: 'numeric', month: 'long' })}`)
      : a.phase === 'over' ? H('Over', `${TERM.name} is done`) : H(today.name, date);
    if (today.exam) { s.ground = 'tint'; if (!next) { const n = daysBetween(a.iso, today.exam.to) + 1; s.figure = String(n); s.unit = n === 1 ? 'day of tests left' : 'days of tests left'; } }
    if (a.phase === 'over') { s.figure = String(table.semester().length); s.unit = 'classes, and not one left'; }
    else if (!next && !today.exam) { s.figure = a.exam ? String(a.examIn) : null; s.unit = a.exam ? 'days till the end-semester tests' : ''; }
    if (today.note) notes.push(today.note);
    if (a.phase === 'gap' || a.phase === 'done') { const w = soon(friends, t, mine); if (w) notes.push(w); }
  }
  // Things that matter only now and then.
  if (!current || a.left < 15) {
    if (today.swapped) notes.push(today.label);
    if (a.swapSoon) notes.push(`${friendly(a.swapSoon)} runs ${table.day(a.swapSoon).runs.replace(/^./, c => c.toUpperCase())}’s classes`);
    if (a.holidaySoon && daysBetween(a.iso, a.holidaySoon) <= 2) { const x = table.day(a.holidaySoon); const w = `${daysBetween(a.iso, a.holidaySoon) === 1 ? 'Tomorrow' : friendly(a.holidaySoon)} is off`; notes.push(x.label === 'No teaching' ? w : [`${w}, ${x.label}`, w]); }
    if (a.exam && a.examIn <= 10 && !today.exam && next) notes.push(`${a.exam.name} in ${a.examIn === 1 ? '1 day' : a.examIn + ' days'}`);
  } else if (today.swapped) notes.push(today.label);
  if (a.phase === 'morning' && !notes.length) notes.push(`${count(today.blocks.length, 'class', 'classes')}, done by ${time(today.end)}`);
  s.notes = [].concat(notes[0] || ''); s.note = s.notes[0]; s.goes = !current && a.swapSoon && !today.swapped ? a.swapSoon : null;
  return s;
}
export const figure = mins => (mins < 60 ? String(mins) : `${Math.floor(mins / 60)}h${mins % 60 ? ' ' + String(mins % 60).padStart(2, '0') : ''}`);
export const say = mins => (mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)}h${mins % 60 ? ` ${mins % 60}m` : ''}`);
export { isoOf };
