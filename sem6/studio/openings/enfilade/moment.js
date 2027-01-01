// This minute, in words and as one of a few kinds of moment. No drawing in here.
import { me, now, clock, duration, formatDate, daysBetween, addDays, weekdayOf, TERM } from '../../../core/app.js';

const at = m => clock(m).text;
const name = b => b.title + (b.lab && !b.undecided ? ' lab' : '');
const where = b => b.room || 'a room not announced yet';
const inRoom = b => (b.room ? `in ${b.room}` : 'room not announced');
export const dayName = iso => formatDate(iso, { weekday: 'long' });
export const dayAndDate = iso => formatDate(iso, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
// 'tomorrow', 'on Monday', 'on Monday 4 January'
export const when = (iso, from) => { const n = daysBetween(from, iso); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n < 7 ? `on ${dayName(iso)}` : `on ${formatDate(iso, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '')}`; };
const cap = s => s[0].toUpperCase() + s.slice(1);
const count = n => ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'][n] || n;

// What to say about one class someone is looking at.
export const aboutBlock = b => ({ title: name(b), line: `${at(b.start)} to ${at(b.end)}, ${inRoom(b)}`, then: b.undecided ? 'You haven’t said which one is yours' : b.teacher ? `With ${b.teacher}` : '' });
// What to say about a whole day.
export function aboutDay(d) {
  if (d.blocks.length) return { title: `${count(d.blocks.length)} class${d.blocks.length > 1 ? 'es' : ''}, ${at(d.start)} to ${at(d.end)}`, line: d.swapped ? d.label : d.gaps.length ? `${duration(d.gaps.reduce((n, g) => n + g.mins, 0))} free in between` : 'Back to back', then: '' };
  return { title: d.kind === 'weekend' || d.kind === 'class' ? 'No classes' : d.label, line: d.kind === 'exam' ? 'No classes during the tests' : d.kind === 'weekend' ? '' : 'No classes', then: '' };
}

// kind: lecture, lab, last, gap, morning, late, done, weekend, holiday, break, exam, before, over
export function moment() {
  const t = me(); if (!t) return null;
  const s = t.at(now()), { today, current: c, next: n, minute } = s, late = minute < 300;
  const first = n && s.nextIso !== s.iso ? n : null;
  const start = first ? `${cap(when(s.nextIso, s.iso))} starts at ${at(n.start)} in ${where(n)}` : '';
  let kind = s.phase, title, line, then = '';
  const warn = s.swapSoon && daysBetween(s.iso, s.swapSoon) <= 2 ? `Saturday runs ${dayNameOf(t.day(s.swapSoon).runs)}’s classes` : s.holidaySoon && daysBetween(s.iso, s.holidaySoon) === 1 ? `Tomorrow is off. ${t.day(s.holidaySoon).label}` : s.examIn !== null && s.examIn <= 7 ? `${s.exam.name} start ${when(s.exam.from, s.iso)}` : '';
  if (c) {
    const last = s.remaining === 1; kind = last ? 'last' : c.lab ? 'lab' : 'lecture';
    const m = Math.max(1, Math.ceil(s.left - 1e-6));
    title = name(c); line = `${duration(m)} left, until ${at(c.end)}`;
    then = last ? 'Nothing after this' : s.sameRoom ? `Stay here for ${n.short}` : s.freeAfter ? `Then ${duration(s.freeAfter)} free, back in ${where(n)}` : `Then straight to ${where(n)}`;
  } else if (kind === 'gap') {
    title = `Free until ${at(n.start)}`; line = `${duration(Math.ceil(s.until - 1e-6))}, then ${where(n)}`; then = name(n);
  } else if (kind === 'morning') {
    if (late) { kind = 'late'; title = `${at(n.start)} in ${where(n)}`; line = `${name(n)}, after some sleep`; then = ''; }
    else { title = `${at(n.start)} in ${where(n)}`; line = `Starts in ${duration(Math.ceil(s.until - 1e-6))}`; then = name(n); }
  } else if (kind === 'done') { title = 'Done for today'; line = start; then = first ? name(first) : ''; }
  else if (kind === 'weekend') { title = today.name; line = start; then = first ? name(first) : ''; }
  else if (kind === 'before') { title = `${TERM.name} starts ${when(s.nextIso, s.iso)}`; line = `${at(n.start)} in ${where(n)}`; then = name(n); }
  else if (kind === 'over') { title = `${TERM.name} is over`; line = 'Nothing left to attend'; }
  else if (kind === 'free') { title = 'No classes today'; line = start; }
  else { title = today.label; line = start || ''; then = kind === 'exam' && first ? 'Classes stop for the tests' : ''; } // holiday, break, exam
  if (warn && !c) then = warn;
  return { kind, title, line, then, s, today, current: c, next: n, focus: c || (s.nextIso === s.iso ? n : null), night: minute >= 1170 || minute < 330 };
}
const dayNameOf = w => w[0].toUpperCase() + w.slice(1);
export { name, at, where };
