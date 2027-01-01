// The semester as one strip: days, each made of blocks that cannot stretch, each block made of rooms.
// Classes back to back have no free time between them, so they are one piece.
import { TERM, timetable, me, now, isoOf, minuteOf, daysBetween, addDays, mondayOf, weekdayOf, clock, duration } from '../../../core/app.js';

// Asking the browser for a date formatter takes longer than everything else at the start together, so the names are here.
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const dayOf = iso => DAYS[weekdayOf(iso)], dateOf = iso => `${+iso.slice(8)} ${MONTHS[iso.slice(5, 7) - 1]}`;
const brief = iso => dateOf(iso).replace(/( ...).*/, '$1');

const first = TERM.teaching[0][0], last = TERM.teaching.at(-1)[1];
export const student = () => me() || timetable({ section: '3Q11', PE: 'UCS551', GE: 'UMA069' });
export const at = (iso, min) => daysBetween(first, iso) * 1440 + min; // minutes since the semester began
export const moment = () => at(isoOf(now()), minuteOf(now()));
export const isoAt = m => addDays(first, Math.floor(m / 1440));

// Exercise bands are sold by colour: yellow gives easily, then red, green, blue, and black hardly gives at all. So is a day, by its hours.
export const BANDS = {
  yellow: { sheet: '#eda81c', on: '#211602', ground: '#f6e9c8', ink: '#4a3303' }, red: { sheet: '#c93420', on: '#ffffff', ground: '#f7ddd6', ink: '#8c2011' },
  green: { sheet: '#115443', on: '#ffffff', ground: '#d7e7df', ink: '#0f4a3c' }, blue: { sheet: '#2a40b4', on: '#ffffff', ground: '#dee3f4', ink: '#22348f' },
  black: { sheet: '#24282c', on: '#ffffff', ground: '#dddfe1', ink: '#24282c' },
};
const band = hours => (hours <= 3 ? 'yellow' : hours <= 5 ? 'red' : hours === 6 ? 'green' : hours === 7 ? 'blue' : 'black');

export function strip(table) {
  const out = [];
  for (let d = first; d <= last; d = addDays(d, 1)) {
    const day = table.day(d), wd = weekdayOf(d);
    if (!day.blocks.length) {
      if (wd % 6 === 0) continue;
      const name = day.kind === 'holiday' ? day.label : day.exam?.name || day.label, prev = out.at(-1);
      if (prev?.note === name) { prev.to = d; prev.end = at(d, 1440); } else out.push({ iso: d, to: d, note: name, start: at(d, 0), end: at(d, 1440), bodies: [] });
      continue;
    }
    const page = { iso: d, to: d, bodies: [], start: at(d, day.start), end: at(d, day.end), hours: day.hours, band: band(day.hours), swapped: day.swapped && day.label.replace(/^Runs /, '') };
    for (const b of day.blocks) {
      let body = page.bodies.at(-1); if (!body || body.end < at(d, b.start)) page.bodies.push(body = { page, start: at(d, b.start), places: [], free: body ? at(d, b.start) - body.end : 0 });
      let p = body.places.at(-1); if (!p || !p.room || p.room !== b.room) body.places.push(p = { body, page, room: b.room, word: b.room || b.tiny.toUpperCase(), start: at(d, b.start), lines: [] });
      p.lines.push(b); p.end = body.end = at(d, b.end);
    }
    out.push(page);
  }
  // a day off borrows the colour of the day that follows it
  for (let i = out.length - 1, t = 'black'; i >= 0; i--) t = out[i].tone = out[i].band || t;
  return out;
}

const title = (b, brief) => (b.undecided ? `${b.title}, not picked yet` : (brief || b.title.length + (b.lab ? 4 : 0) > 25 ? b.short : b.title) + (b.lab ? ' lab' : ''));
const mins = m => duration(Math.ceil(m - 1e-6));
export function words(p, T, brief) {
  const on = p.lines.find(b => T >= at(p.page.iso, b.start) && T < at(p.page.iso, b.end)), today = isoAt(T) === p.page.iso;
  const rows = p.lines.map(b => ({ on: b === on, past: today && T >= at(p.page.iso, b.end), time: b === on ? `till ${clock(b.end).text}` : clock(b.start).text, at: clock(b.start).text, name: title(b, brief) }));
  const stay = on && p.lines.find(b => b.start === on.end), tail = on ? `${mins(at(p.page.iso, on.end) - T)} left${stay ? ', then stay here' : ''}` : !p.room && !p.lines[0].undecided ? 'Room not announced' : '';
  return { rows, tail };
}
export const free = m => `${mins(m)} free`;
export const hours = b => `${clock((b.start - b.free) % 1440).text} to ${clock(b.start % 1440).text}`; // when exactly, shown once it is pulled open
export function label(page, T) {
  const d = daysBetween(isoAt(T), page.iso), wd = dayOf(page.iso);
  if (page.to !== page.iso) return `${brief(page.iso)} to ${brief(page.to)}`;
  return d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : d > 1 && d < 7 ? wd : `${wd.slice(0, 3)} ${dateOf(page.iso)}`;
}
// Every weekday a page covers, for the week side by side: which week, which column, how many columns that week has.
const week0 = mondayOf(first);
export function columns(pages) {
  const six = new Set(pages.filter(p => weekdayOf(p.iso) === 6).map(p => daysBetween(week0, mondayOf(p.iso)) / 7));
  for (const p of pages) { p.cols = []; for (let d = p.iso; d <= p.to; d = addDays(d, 1)) { const k = (weekdayOf(d) + 6) % 7; if (k > 5 || (k === 5 && p.to !== p.iso)) continue; const wk = daysBetween(week0, mondayOf(d)) / 7; p.cols.push({ iso: d, wk, k, n: six.has(wk) ? 6 : 5 }); } }
}
export function between(table, T) {
  const s = table.at(now()), day = s.today, on = dayOf;
  switch (s.phase) {
    case 'class': return null;
    case 'morning': return [`First class at ${clock(s.next.start).text}`, `in ${mins(s.until)}`];
    case 'gap': return [`Free till ${clock(s.next.start).text}`, `${mins(s.until)} left`];
    case 'done': return ['Done for today', s.nextDay && s.nextIso !== addDays(s.iso, 1) ? `Nothing till ${on(s.nextIso)}` : ''];
    case 'before': return ['Classes start', `${dayOf(first)} ${dateOf(first)}`];
    case 'weekend': return [`${day.name} off`, s.holidaySoon ? `${on(s.holidaySoon)} too` : ''];
    case 'over': return ['That was the semester', ''];
    default: return [day.label, 'No classes'];
  }
}
export { mondayOf, weekdayOf, addDays, clock, TERM, isoOf, now };
