// From the timetable to what is on each card.
import { me, now, store, clock, duration, formatDate, daysBetween, addDays, weekdayOf, TERM, SECTIONS, timetable } from '../../core/app.js';

const T = m => clock(m).text;
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const longDate = iso => formatDate(iso, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
export const shortDate = iso => formatDate(iso, { day: 'numeric', month: 'long' });
// how a person would name a date, seen from today
export function dayName(iso, today) {
  const d = daysBetween(today, iso);
  return d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : d === -1 ? 'Yesterday' : d > 1 && d < 7 ? WD[weekdayOf(iso)] : shortDate(iso);
}
const inDay = n => (/^(Tomorrow|Today|Yesterday)$/.test(n) ? n.toLowerCase() : 'on ' + n);

// The other side of a card: who takes it, its code, its hours, and how many more you can miss.
function backOf(key, iso, b, S) {
  const missed = new Set(store.get('missed', [])), c = b.undecided ? null : me().courses(S.t, missed).find(c => c.base === b.base), over = iso < S.iso || (iso === S.iso && b.end <= S.minute + 1 && b.start <= S.minute), on = missed.has(key), n = c ? Math.max(0, c.canMiss) : 0;
  return { title: b.title + (b.lab ? ' lab' : ''), lines: [`${T(b.start)} to ${T(b.end)}, ${duration(b.end - b.start)}`, [b.code, b.teacher && `with ${b.teacher}`].filter(Boolean).join(', ')], n, unit: `hour${n === 1 ? '' : 's'} you can still miss`, key, on, can: over || iso === S.iso, elective: b.elective && !b.undecided };
}
// mode: now, next (the one to go to), look (any other)
export function specOf(iso, b, mode, S) {
  const title = b.title + (b.lab && !b.undecided ? ' lab' : ''), key = `${iso}@${b.slots[0]}`;
  let num, text, say;
  if (mode === 'now') { num = String(Math.max(1, Math.ceil(S.left - 1e-6))); text = `min left, till ${T(b.end)}`; }
  else if (mode === 'next') { num = T(b.start); text = iso === S.iso ? (S.until < 1 ? 'now' : `in ${duration(Math.ceil(S.until - 1e-6))}`) : inDay(dayName(iso, S.iso)); }
  else { num = T(b.start); text = `till ${T(b.end)}`; }
  say = `${num} ${text}`;
  const spec = { key, kind: 'class', backHTML: () => backOf(key, iso, b, S), block: b, iso, num, text, spent: mode === 'look' && (iso < S.iso || (iso === S.iso && b.end <= S.minute)) };
  if (b.undecided) return { ...spec, big: '?', title: `${b.title}.\nWhich one is yours?`, label: `${b.title}, not picked yet. ${say}. Choose yours`, ask: b.elective };
  return { ...spec, big: b.room, title, sub: b.room ? null : 'The room isn’t announced yet.', label: `${b.room ? 'Room ' + b.room : 'Room not announced'}. ${title}. ${say}. Turn the card over` };
}
const then = b => (b ? `then ${b.undecided ? b.title : b.room || b.short} at ${T(b.start)}` : '');
// a date without classes
export function offSpec(day) {
  const names = { weekend: day.name, holiday: day.label, break: day.label, before: 'Before the semester', over: 'That’s all of them.' };
  if (day.exam) { const e = day.exam; return { key: e.id, kind: 'off', big: e.id, title: e.name, text: `till ${shortDate(e.to)}`, label: `${e.name}, till ${shortDate(e.to)}` }; }
  const till = TERM.breaks.find(b => b.name === day.label);
  return { key: day.iso + day.kind, kind: 'off', title: names[day.kind] || day.label, sub: day.kind === 'over' ? null : 'No classes.', text: day.kind === 'over' ? 'See you next semester' : till ? `till ${shortDate(till.to)}` : longDate(day.iso), label: `${day.label}. No classes` };
}

// The next date worth stopping at: skips empty weekends, and an exam season or a break is one stop.
export function stop(iso, step) {
  const t = me(), from = t.day(iso);
  for (let d = addDays(iso, step), i = 0; i < 60; d = addDays(d, step), i++) {
    const x = t.day(d); if (x.kind === 'before' || x.kind === 'over') return null;
    if (x.kind === 'weekend' || ((x.kind === 'exam' || x.kind === 'break') && (x.label === from.label || (step < 0 && t.day(addDays(d, -1)).label === x.label)))) continue;
    if (x.exam && from.exam === x.exam) continue;
    return d;
  }
  return null;
}

const stand = () => timetable({ section: SECTIONS[0] }); // before a section is picked, only for the calendar
// The first card: which section are you?
export function ask(got = []) {
  const t = stand(), S = t.at(now()), pile = S.phase === 'before';
  return { S, live: true, ask: true, iso: S.iso, head: longDate(S.iso), note: '', deck: [{ key: 'ask', kind: 'ask', got, title: 'Which section are you in?', label: 'Which section are you in?' }], i: 0, deckIso: 'ask', done: 0, pose: pile ? 'pile' : 'hold', p: .3, mark: 0, sky: S.minute };
}
// Everything on the page when nobody is touching it.
export function present() {
  const t = me() || stand(), S = t.at(now()), today = S.today, out = { S, live: true, iso: S.iso, head: longDate(S.iso), note: today.kind === 'holiday' || today.kind === 'break' || today.swapped ? today.label : '', sky: S.minute, done: 0, p: .5, mark: 0 };
  const deck = (iso, mode, i) => t.day(iso).blocks.map((b, j) => specOf(iso, b, j === i ? mode : 'look', S));
  if (S.phase === 'over') return { ...out, deck: [offSpec(today)], i: 0, deckIso: S.iso, pose: 'gone' };
  if (S.phase === 'exam') return { ...out, deck: [offSpec(today)], i: 0, deckIso: S.iso, pose: 'hide' };
  if (S.current) { const i = today.blocks.indexOf(S.current); return { ...out, strip: then(today.blocks[i + 1]), deck: deck(S.iso, 'now', i), i, deckIso: S.iso, done: i, pose: 'hold', p: S.progress, mark: S.progress }; }
  if (S.nextIso === S.iso) {
    const i = today.blocks.indexOf(S.next), near = S.until <= 25;
    return { ...out, strip: near ? then(today.blocks[i + 1]) : '', deck: deck(S.iso, 'next', i), i, deckIso: S.iso, done: i, pose: near ? 'hold' : S.minute < 330 ? 'sleep' : S.phase === 'morning' ? 'wake' : 'lean', p: near ? .25 + S.until / 25 * .6 : 1 };
  }
  if (!S.nextIso) return { ...out, deck: [{ key: 'end', kind: 'off', title: 'No more classes this semester.', text: `${S.exam ? S.exam.id + ' from ' + shortDate(S.exam.from) : ''}`, label: 'No more classes this semester' }], i: 0, deckIso: S.iso, done: today.blocks.length, pose: 'empty' };
  const late = S.minute < 300 || S.minute >= 1390, pose = late && S.phase !== 'before' ? 'sleep' : S.phase === 'done' ? 'empty' : S.phase === 'before' ? 'pile' : S.phase === 'break' ? 'holi' : 'lie';
  return { ...out, deck: deck(S.nextIso, 'next', 0), i: 0, deckIso: S.nextIso, done: today.blocks.length, pose };
}
// Somewhere else in the semester.
export function visit(iso, i = 0, after = null) {
  const t = me(), S = t.at(now()), d = t.day(iso), deck = d.blocks.length ? d.blocks.map(b => specOf(iso, b, 'look', S)) : [offSpec(d)], k = Math.max(0, Math.min(i, deck.length - 1)), b = d.blocks[k];
  const n = after ? t.day(after).blocks.length : k;
  return { S, live: false, iso, head: longDate(iso), note: d.swapped ? d.label : '', strip: after ? '' : then(d.blocks[k + 1]), deck, i: k, deckIso: iso, after, done: n, pose: after ? 'empty' : d.exam && !b ? 'hide' : 'hold', p: .42, mark: deck[k].spent ? 1 : 0, sky: b ? b.start : 660 };
}
