// The semester as one run of things hanging on a string, and the words that go with each.
import { TERM, clock, duration, formatDate, daysBetween, addDays, weekdayOf, isoOf, minuteOf, momentOf } from '../../../core/app.js';

export const full = b => b.title + (b.lab ? ' lab' : '');
const mins = n => `${Math.ceil(n - 1e-6)} min`, at = m => clock(m).text;

export function thread(table) {
  const items = [], byDay = {}; let run = -1;
  for (let iso = TERM.teaching[0][0]; iso <= TERM.exams.at(-1).to; iso = addDays(iso, 1)) {
    const day = table.day(iso);
    if (day.blocks.length) { byDay[iso] = []; day.blocks.forEach((block, k) => {
      const p = day.blocks[k - 1]; if (!p || p.end !== block.start || !p.room || p.room !== block.room) run++;
      byDay[iso].push(items.length); items.push({ i: items.length, iso, day, block, run, from: momentOf(iso, block.start), to: momentOf(iso, block.end) });
    }); }
    else if (weekdayOf(iso) % 6) { // a weekday with nothing on: one stop for each holiday, one for a whole break or exam
      const last = items.at(-1);
      if (last?.off && last.label === day.label) { last.end = iso; byDay[iso] = [last.i]; }
      else { run++; byDay[iso] = [items.length]; items.push({ i: items.length, iso, end: iso, day, off: day.kind, label: day.label, run }); }
    }
  }
  const after = addDays(TERM.exams.at(-1).to, 1); byDay[after] = [items.length]; items.push({ i: items.length, iso: after, end: '2999-01-01', day: table.day(after), off: 'over', label: `${TERM.name} is over`, run: ++run });
  return { items, byDay };
}

// What is true at one moment: which item is on top, and how many minutes of weight it has.
export function truth(table, { items, byDay }, t) {
  const a = table.at(t), pos = (iso, block) => byDay[iso][table.day(iso).blocks.indexOf(block)], soft = u => (u < 12 ? (1 - u / 12) ** 2 : 0);
  let i, load = 0, mood;
  if (a.current) { i = pos(a.iso, a.current); load = a.left; mood = 'class'; }
  else if (a.today.blocks.length || !byDay[a.iso]) {
    if (a.next) { i = pos(a.nextIso, a.next); load = soft(a.until) * (a.next.end - a.next.start); } else i = items.length - 1;
    mood = a.phase === 'morning' || a.phase === 'done' && a.minute < 300 ? (a.minute < 300 ? 'late' : 'morning') : a.phase;
  } else { i = byDay[a.iso][0]; mood = a.phase; if (mood === 'exam') load = 60; }
  if (mood === 'class' && a.freeAfter === 0 && !a.sameRoom && a.left <= 10) mood = 'pair';
  return { t, a, i, load, mood };
}
// Minutes of a class still to sit through.
export const weigh = (item, t) => (item.off === 'exam' ? 60 : item.off ? 0 : Math.max(0, Math.min(item.block.end - item.block.start, (item.to - t) / 6e4)));
export const wordOf = item => (item.off === 'exam' ? item.day.exam.id : item.off ? '' : item.block.room || at(item.block.start));

const when = (iso, from) => { const n = daysBetween(from, iso); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n < 7 ? formatDate(iso, { weekday: 'long' }) : formatDate(iso); };
// [what, when, then]
export function say(item, live, items) {
  const { a } = live, b = item.block, on = live.i === item.i, next = items[item.i + 1];
  const stay = n => { let k = item.i, c = 1; while (items[k + 1]?.run === item.run) { k++; c++; } return c > 1 ? `${c} classes there, till ${at(items[k].block.end)}` : n; };
  if (item.off === 'over') return [item.label, 'Enjoy the summer', null];
  if (item.off) {
    const c = items.slice(item.i + 1).find(x => x.block);
    if (item.off === 'exam') return [item.label, `till ${formatDate(item.end)}`, c ? `Classes are back on ${formatDate(c.iso)}` : 'Then it’s summer'];
    return [item.label, 'No classes', c ? `${when(c.iso, on ? a.iso : item.iso)} ${at(c.block.start)}${c.block.room ? ` in ${c.block.room}` : ''}` : null];
  }
  const what = b.undecided ? b.title : full(b);
  if (!on || live.mood === 'over') return [what, `${at(b.start)} to ${at(b.end)}`, b.undecided ? 'Not picked yet, so no room' : !b.room ? 'Room not announced' : b.teacher ? `With ${b.teacher}` : null];
  if (a.current) return [what, `${mins(a.left)} left, till ${at(b.end)}`, a.freeAfter === null ? 'The last one today' : a.freeAfter ? `Then free till ${at(next.block.start)}` : a.sameRoom ? `Then ${next.block.short}, same room` : `Then ${next.block.short}${next.block.room ? ` in ${next.block.room}` : ''}`];
  if (live.mood === 'gap' || live.mood === 'free') return [`Free till ${at(b.start)}`, `${mins(a.until)}, then ${b.short}`, stay(null)];
  if (live.mood === 'morning') return [what, `${at(b.start)}, in ${duration(Math.ceil(a.until))}`, stay(null)];
  if (live.mood === 'late') return [what, `Starts at ${at(b.start)}`, `${duration(Math.round(a.until / 10) * 10, { long: true })} from now`];
  if (live.mood === 'before') { const w = when(item.iso, a.iso); return [`${TERM.name} starts ${w === 'Tomorrow' ? 'tomorrow' : 'on ' + w}`, `${at(b.start)}, ${b.short}`, null]; }
  return [live.mood === 'done' ? 'Done for today' : 'No classes today', `${when(item.iso, a.iso)} ${at(b.start)}, ${b.short}`, null];
}
