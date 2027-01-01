// What each leaf says. Turns a date (and, for today, the minute) into what the typesetter needs.
import { TERM, ELECTIVES, electiveOptions, clock, duration, formatDate, addDays, daysBetween, weekdayOf } from '../../core/app.js';
import { sunLine, moon } from './almanac.js';

// ---------- the book: a cover, one leaf for every date, then the bare board ----------
const first = TERM.teaching[0][0], last = [TERM.exams.at(-1).to, ...TERM.notes.map(n => n.to)].sort().at(-1);
export const BOOK = ['cover'];
for (let d = first; d <= last; d = addDays(d, 1)) BOOK.push(d);
BOOK.push('end');
export const pageOf = iso => (iso < first ? 0 : iso > last ? BOOK.length - 1 : 1 + daysBetween(first, iso));
export const isDate = p => p > 0 && p < BOOK.length - 1;
export const isRed = iso => !!TERM.holidays[iso] || (weekdayOf(iso) === 0 && !TERM.swaps[iso]);

// Which block this is. It stands beside the section wherever the section stands.
export const edition = section => `${TERM.name}, ${section}`;
export const numeralOfTerm = TERM.name.match(/\d+/)?.[0] || '';
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const at = m => clock(m).text;
export const weekday = iso => formatDate(iso, { weekday: 'long' });
export const longDate = iso => formatDate(iso, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
export const titleOf = b => b.title + (b.lab && !b.undecided ? ' lab' : '');
// 'Today', 'Tomorrow', 'Monday', 'Tuesday 23 March'
export function dayWord(iso, today) {
  const n = daysBetween(today, iso);
  return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n > 1 && n < 7 ? weekday(iso) : longDate(iso);
}
const wait = mins => (mins < 1 ? 'now' : mins < 1440 ? `in ${duration(mins)}` : null);
const roomOf = b => b.room || null;

// The big line of a class: the room. When it has none, the thing you still know.
function big(b) { return b.undecided ? 'Which?' : b.room || b.tiny; }

function blockItem(b, { state = 'later', drain = 0, lines, next }) {
  return { key: b.id, time: at(b.start), end: at(b.end), title: titleOf(b), short: b.short + (b.lab && !b.undecided ? ' lab' : ''), tiny: b.undecided ? 'Elective' : b.tiny + (b.lab ? ' lab' : ''), room: b.undecided ? 'Yours?' : roomOf(b), bigText: big(b), state, drain, lines, undecided: !!b.undecided, block: b, gapAfter: next && next.start > b.end ? next.start - b.end : 0 };
}

// Lines under the big room of one class. t: me().at(now()), or null on another day.
function classLines(b, iso, t, { picked } = {}) {
  const out = [titleOf(b)], noRoom = !b.room && !b.undecided;
  if (b.undecided) { out[0] = `${b.title} at ${at(b.start)}`; out.push('Tap to say which one is yours'); return out; }
  if (t && t.current === b) out.push(Math.ceil(t.left) <= 1 ? 'Ending now' : `${duration(Math.ceil(t.left))} left, till ${at(b.end)}`);
  else if (t && t.iso === iso && t.next === b && !picked) out.push(t.until < 1 ? 'Starting now' : `Starts ${at(b.start)}, ${wait(Math.ceil(t.until))}`);
  else if (picked) out.push(`${at(b.start)} to ${at(b.end)}${b.teacher ? `, with ${b.teacher}` : ''}`);
  else if (t && daysBetween(t.iso, iso) === 1) out.push(`Tomorrow at ${at(b.start)}, till ${at(b.end)}`);
  else out.push(`${at(b.start)} to ${at(b.end)}`);
  if (noRoom) out.push('The room isn’t announced yet');
  else if (picked && t && t.current === b) out.push(`From ${at(b.start)}${b.teacher ? `, with ${b.teacher}` : ''}`);
  else if (t && t.current === b && t.sameRoom && !picked) out.push('The next class is in here too');
  return out;
}

// The two lines at the foot. On a leaf that is still to come they say when the day starts, because the foot is what
// you see first when you lift the leaf above it.
function foot(table, iso, t) {
  const d = table.day(iso), today = t.iso === iso, out = [], tomorrow = table.day(addDays(iso, 1));
  if (iso < t.iso) return [sunLine(iso)];
  if (!today && d.blocks.length) {
    const b = d.blocks[0], free = b.start > 480 && daysBetween(t.iso, iso) === 1;
    // On any leaf but today's the board says Today where it said these are sample classes, so the leaf says it.
    const evening = free && t.minute >= table.day(t.iso).end;
    return [`Starts ${at(b.start)}${b.room ? ` in ${b.room}` : ''}, done by ${at(d.end)}`, TERM.sample && !evening ? TERM.sample.short : free ? 'Nothing at 8:00, so sleep in' : d.blocks.length === 1 ? 'Just the one class' : `${plural(d.blocks.length, 'class', 'classes')}`];
  }
  const sat = today && t.swapSoon, exam = TERM.exams.find(e => e.from > iso), due = exam ? daysBetween(iso, exam.from) : null;
  if (iso === TERM.teaching.at(-1)[1]) out.push('The last day of classes');
  else if (today && tomorrow.kind === 'holiday') out.push('No classes tomorrow', TERM.holidays[tomorrow.iso]);
  else if (sat) out.push(`${dayWord(t.swapSoon, iso) === 'Tomorrow' ? 'Tomorrow' : 'This Saturday'} runs ${table.day(t.swapSoon).runs[0].toUpperCase() + table.day(t.swapSoon).runs.slice(1)}’s classes`);
  else if (today && t.holidaySoon) out.push(`No classes on ${weekday(t.holidaySoon)}`, TERM.holidays[t.holidaySoon]);
  else if (due !== null && due <= 14 && d.kind !== 'exam') out.push(`${exam.name} start ${due === 1 ? 'tomorrow' : `in ${due} days`}`);
  if (today && !out.length && table.unscheduled.length) return [ELECTIVES[table.unscheduled[0]] ? electiveOptions(table.unscheduled[0]).find(o => o.code === table.who[table.unscheduled[0]]).title : '', 'has no hours in the timetable'];
  const m = moon(iso); out.push(m ? `${sunLine(iso)}. ${m === 'full' ? 'Full moon' : 'New moon'}` : sunLine(iso));
  return out.filter(Boolean).slice(0, 2);
}

// A day without classes: a sentence set large, and the next thing that matters under it.
function quiet(table, iso, t) {
  const d = table.day(iso), nx = table.nextDay(iso), b = nx?.blocks[0], rel = nx && (daysBetween(iso, nx.iso) === 1 ? (t.iso === iso ? 'Tomorrow' : weekday(nx.iso)) : daysBetween(iso, nx.iso) < 7 ? weekday(nx.iso) : longDate(nx.iso));
  const back = nx ? [`${rel} at ${at(b.start)}${b.room ? ` in ${b.room}` : ''}`, titleOf(b)] : [];
  const exam = d.exam, n = exam ? daysBetween(exam.from, iso) + 1 : 0, of = exam ? daysBetween(exam.from, exam.to) + 1 : 0;
  if (d.note) return { say: 'See your answer sheets', lines: ['End-semester tests'] };
  if (d.kind === 'holiday') return { say: TERM.holidays[iso] || (t.iso === iso ? 'No teaching today' : 'No teaching'), lines: back };
  if (d.kind === 'exam') return { say: exam.name, lines: [`Day ${n} of ${of}`, nx ? `Classes again from ${longDate(nx.iso)}` : `The last one is by ${formatDate(exam.to)}`] };
  if (d.kind === 'break') return { say: d.label, lines: back };
  if (exam === null && d.kind === 'over') return { say: 'Nothing today', lines: [] };
  // A weekend inside the exams or before them.
  return { say: t.iso === iso ? 'Nothing today' : 'No classes', lines: back };
}

// Everything printed on one leaf. picked: the key of a class the student tapped.
export function leafFor(table, page, t, picked = null) {
  const iso = BOOK[page], d = table.day(iso), today = t.iso === iso, swap = d.swapped;
  const spec = { iso, page, numeral: String(Number(iso.slice(8))), head: longDate(iso), foot: foot(table, iso, t), items: [], big: null, today, stamp: null };
  if (TERM.sample && spec.foot.at(-1) === TERM.sample.short) spec.stamp = TERM.sample.short; // the one line that stays when there is only room for one
  spec.print = isRed(iso) ? 'red' : d.kind === 'exam' ? 'solid' : swap ? 'outline' : 'blind';
  if (d.blocks.length) {
    const live = today ? t.current || (t.next && d.blocks.includes(t.next) ? t.next : null) : d.blocks[0];
    const chosen = d.blocks.find(b => b.id === picked) || live;
    spec.big = chosen?.id || null;
    spec.items = d.blocks.map((b, i) => blockItem(b, {
      next: d.blocks[i + 1], state: today && b.end <= t.minute ? 'past' : 'later', drain: today && b === t.current ? t.progress : 0,
      lines: classLines(b, iso, t.iso <= iso ? t : null, { picked: picked === b.id }),
    }));
    if (swap) spec.headNote = d.label;
    spec.used = today && !live;
  } else Object.assign(spec, quiet(table, iso, t));
  return spec;
}

// What the cover carries until the first day of classes.
export function coverFor(table, t) {
  const nx = table.nextDay(t.iso), b = nx?.blocks[0]; if (!b) return null;
  const n = daysBetween(t.iso, nx.iso), days = BOOK.slice(1, -1).filter(d => table.day(d).blocks.length).length, red = Object.keys(TERM.holidays).length;
  return { page: 0, head: TERM.name, numeral: numeralOfTerm, who: table.who.section, room: big(b), title: titleOf(b), lines: [titleOf(b), n <= 1 ? `${dayWord(nx.iso, t.iso)} at ${at(b.start)}` : `${weekday(nx.iso)} at ${at(b.start)}, in ${n} days`], foot: [`${days} days of classes and ${red} holidays`, `${formatDate(BOOK[1])} to ${formatDate(TERM.exams.at(-1).to)}`] };
}

// The cover while it is still nobody's.
export const askCover = (typed, digits) => ({ page: 0, head: TERM.name, numeral: numeralOfTerm, who: '', ask: 'Which section are you in?', typed, digits, foot: [`${formatDate(BOOK[1])} to ${formatDate(TERM.exams.at(-1).to)}`] });

// The same thing in words, for a screen reader.
export function spoken(table, page, t) {
  const iso = BOOK[page]; if (!isDate(page)) { const c = page ? null : coverFor(table, t); return page ? `${TERM.name} is over.` : c ? `${c.head}, ${c.who}. First class: ${c.lines.join('. ')}. ${c.room}. ${c.foot[0]}.` : TERM.name; }
  const s = leafFor(table, page, t), L = [`${s.head}${s.headNote ? `. ${s.headNote}` : ''}.`];
  if (s.say) L.push(s.say + '.', ...s.lines.map(x => x + '.'));
  const now = s.items.find(i => i.key === s.big); if (now && !now.undecided) L.push(`${now.room ? now.room + '. ' : ''}${now.lines.join('. ')}.`);
  return [...L, ...s.foot.map(x => x + '.')].join(' ');
}
