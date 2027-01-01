// The timetable itself: what runs on a date, what is on at a minute, how long is left.
// No DOM in here. Every design draws from this, so they can never disagree about the facts.
import data from '../data/timetable.js';
import { TERM, COURSES, ELECTIVES, SLOT_START, SLOT_MINS, SLOTS } from './term.js';

export { TERM, ELECTIVES, SLOT_START, SLOT_MINS, SLOTS };

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const DAY_MS = 864e5;
const IST = 330 * 60e3; // India is UTC+5:30 all year

export const SECTIONS = Object.keys(data.sections);
export const BATCHES = [...new Set(SECTIONS.map(s => s.slice(0, 3)))];
export const isSection = s => SECTIONS.includes(s);

// ---------- dates ----------
// A date is 'YYYY-MM-DD'. A moment is a real timestamp. India's clock decides both.
export const isoOf = t => new Date(t + IST).toISOString().slice(0, 10);
export const minuteOf = t => { const d = new Date(t + IST); return d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60 + d.getUTCMilliseconds() / 6e4; };
export const momentOf = (iso, minute = 0) => Date.parse(iso + 'T00:00:00Z') - IST + minute * 6e4;
export const addDays = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * DAY_MS).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / DAY_MS);
export const weekdayOf = iso => new Date(iso + 'T00:00:00Z').getUTCDay(); // 0 is Sunday
export const mondayOf = iso => addDays(iso, -((weekdayOf(iso) + 6) % 7));
const within = (iso, r) => iso >= r.from && iso <= r.to;

const formats = new Map();
export function formatDate(iso, options = { day: 'numeric', month: 'long' }) {
  const key = JSON.stringify(options); // Making a formatter is slow (16 ms on a slow phone), using one is not.
  if (!formats.has(key)) formats.set(key, new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options }));
  return formats.get(key).format(new Date(iso + 'T00:00:00Z'));
}
// 585 -> { h: '9', m: '45', ap: 'am', text: '9:45' }
export function clock(minute) {
  const t = Math.floor(minute + 1e-6) % 1440, h24 = Math.floor(t / 60);
  const h = String(h24 % 12 || 12), m = String(t % 60).padStart(2, '0');
  return { h, m, ap: h24 < 12 ? 'am' : 'pm', text: `${h}:${m}` };
}
// 100 -> '1h 40m', 50 -> '50 min'
export function duration(mins, { long = false } = {}) {
  const t = Math.max(0, Math.round(mins)), h = Math.floor(t / 60), m = t % 60;
  if (long) return [h && `${h} hour${h > 1 ? 's' : ''}`, (m || !h) && `${m} minute${m === 1 ? '' : 's'}`].filter(Boolean).join(' ');
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m} min`;
}

// ---------- entries ----------
const clean = v => (v && !/^(TBA|\(-+\))$/.test(v) ? v : null);
function course(code) {
  const base = code.replace(/[LPT]$/, '');
  const raw = (data.titles[code] || base).replace(/ LAB$/, '');
  const nice = raw.toLowerCase().replace(/(^|[\s&-])([a-z])/g, (_, a, b) => a + b.toUpperCase());
  const [title, short, tiny] = COURSES[base] || [nice, nice, raw.split(/[\s&]+/).map(w => w[0]).join('').slice(0, 4)];
  return { base, title, short, tiny };
}
// 'SE1(L104)' is lab SE1 in room L104.
function place(raw) {
  const m = /^(.+)\((.+)\)$/.exec(clean(raw) || '');
  return m ? { room: m[2], labName: m[1] } : { room: clean(raw), labName: null };
}
function describe([code, room, teacher, note], lab) {
  return { code, ...course(code), ...place(room), teacher: clean(teacher), note: note || null, lab };
}

export function electiveOptions(group) {
  const scheduled = new Set(data.entries.flatMap(e => (e.o || []).map(o => o[5]).concat(e.if || [])));
  return ELECTIVES[group].codes.map(code => ({ ...course(code), code, scheduled: scheduled.has(code) }));
}

// What one printed slot means for one student. null is a free slot.
function resolve(rowNo, part, picks) {
  const e = data.entries[rowNo], lab = !!e.lab;
  if (e.if) return picks[e.g] === e.if ? { ...describe(e.c, lab), elective: e.g } : null;
  if (!e.o) return { ...describe(e.c, lab), elective: null };
  const pick = picks[e.g];
  if (!pick) {
    return {
      undecided: true, elective: e.g, lab, code: null, base: null, room: null, labName: null, teacher: null, note: null,
      title: ELECTIVES[e.g].name, short: e.g === 'PE' ? 'Elective-I' : 'Generic El.', tiny: e.g,
      options: e.o.map(o => ({ ...describe(o, /P$/.test(o[0])), pick: o[5] })),
    };
  }
  const o = e.o.find(x => x[5] === pick);
  if (!o || (o[4] && part > o[4])) return null;
  return { ...describe(o, lab && !/L$/.test(o[0])), elective: e.g };
}

// ---------- the timetable of one student ----------
// who: { section: '3Q11', PE: 'UCS551' | '', GE: 'UMA069' | '' }
export function timetable(who) {
  const picks = { PE: who.PE || '', GE: who.GE || '' };
  const printed = data.sections[who.section];
  if (!printed) throw new Error('Unknown section ' + who.section);

  // Blocks of a weekday, 'monday' to 'friday'. Back-to-back slots of one class are one block.
  const weekCache = {};
  function weekday(name) {
    if (weekCache[name]) return weekCache[name];
    const blocks = [];
    for (const [slot, rowNo, part] of printed[WEEKDAYS.indexOf(name) - 1] || []) {
      const c = resolve(rowNo, part, picks);
      if (!c) continue;
      const start = SLOT_START + (slot - 1) * SLOT_MINS, end = start + SLOT_MINS, last = blocks.at(-1);
      const same = last && last.end === start && !!last.undecided === !!c.undecided && last.lab === c.lab
        && (c.undecided ? last.elective === c.elective : last.code === c.code && last.room === c.room && last.teacher === c.teacher);
      if (same) { last.end = end; last.hours++; last.slots.push(slot); } else blocks.push({ id: `${name}-${slot}`, ...c, start, end, hours: 1, slots: [slot] });
    }
    return (weekCache[name] = blocks);
  }

  // What a calendar date is, and what runs on it.
  const dayCache = {};
  function day(iso) {
    if (dayCache[iso]) return dayCache[iso];
    const wd = weekdayOf(iso), name = WEEKDAYS[wd];
    const first = TERM.teaching[0][0], last = TERM.exams.at(-1).to;
    const exam = TERM.exams.find(r => within(iso, r)) || null;
    const brk = TERM.breaks.find(r => within(iso, r)) || null;
    const holiday = TERM.holidays[iso] || null;
    const swap = TERM.swaps[iso] || null;
    let kind, label = null, runs = null;
    if (iso < first) { kind = 'before'; label = 'Before the semester'; }
    else if (iso > last) { kind = 'over'; label = 'Semester over'; }
    else if (swap) { kind = 'class'; runs = swap; label = `Runs ${swap[0].toUpperCase() + swap.slice(1)}’s classes`; }
    else if (holiday) { kind = 'holiday'; label = holiday; }
    else if (TERM.noTeaching.includes(iso)) { kind = 'holiday'; label = 'No teaching'; }
    else if (exam) { kind = 'exam'; label = exam.name; }
    else if (brk) { kind = 'break'; label = brk.name; }
    else if (wd === 0 || wd === 6) { kind = 'weekend'; label = wd ? 'Saturday' : 'Sunday'; }
    else if (TERM.teaching.some(([a, b]) => iso >= a && iso <= b)) { kind = 'class'; runs = name; }
    else { kind = 'break'; label = 'No classes'; }
    const blocks = runs ? weekday(runs) : [];
    return (dayCache[iso] = {
      iso, kind, label, runs, swapped: !!swap, exam, weekday: name, name: name[0].toUpperCase() + name.slice(1),
      blocks, gaps: gapsOf(blocks), start: blocks[0]?.start ?? null, end: blocks.at(-1)?.end ?? null,
      hours: blocks.reduce((n, b) => n + b.hours, 0),
      note: TERM.notes.find(r => within(iso, r))?.name || null,
    });
  }
  const week = iso => { const m = mondayOf(iso); return Array.from({ length: 7 }, (_, i) => day(addDays(m, i))); };
  function nextDay(iso, step = 1) { // the next (or previous) date that has classes
    for (let i = 1, d = iso; i < 200; i++) { d = addDays(d, step); if (day(d).blocks.length) return day(d); if (day(d).kind === (step > 0 ? 'over' : 'before')) return null; }
    return null;
  }

  // Everything a screen needs to know about one moment.
  function at(t) {
    const iso = isoOf(t), minute = minuteOf(t), today = day(iso), bs = today.blocks;
    const i = bs.findIndex(b => minute >= b.start && minute < b.end);
    const current = i >= 0 ? bs[i] : null;
    const nextToday = bs.find(b => b.start > minute) || null;
    const previous = bs.filter(b => b.end <= minute).at(-1) || null;
    const following = nextDay(iso);
    const next = nextToday || following?.blocks[0] || null;
    const nextIso = nextToday ? iso : following?.iso || null;
    let phase;
    if (current) phase = 'class';
    else if (bs.length) phase = !previous ? 'morning' : nextToday ? 'gap' : 'done';
    else phase = today.kind; // before, weekend, holiday, break, exam, over (or class, with nothing on)
    if (phase === 'class' && !current) phase = 'free';
    return {
      t, iso, minute, today, phase, current, previous, next, nextIso,
      nextDay: following, // the next date with classes after today
      left: current ? current.end - minute : null, // minutes until this class ends
      progress: current ? (minute - current.start) / (current.end - current.start) : null,
      until: next ? daysBetween(iso, nextIso) * 1440 + next.start - minute : null, // minutes until the next class starts
      // Free minutes straight after the current class, before the next one today. 0 means go straight there.
      freeAfter: current && nextToday ? nextToday.start - current.end : null,
      sameRoom: !!(current && nextToday && nextToday.start === current.end && current.room && nextToday.room === current.room),
      dayProgress: bs.length ? Math.min(1, Math.max(0, (minute - today.start) / (today.end - today.start))) : null,
      remaining: bs.filter(b => b.end > minute).length, // classes not finished yet today, this one included
      exam: TERM.exams.find(e => e.from > iso) || null, // the next exams to come
      examIn: TERM.exams.find(e => e.from > iso) ? daysBetween(iso, TERM.exams.find(e => e.from > iso).from) : null,
      swapSoon: Object.keys(TERM.swaps).find(d => d > iso && daysBetween(iso, d) <= 6) || null, // a Saturday with classes this week
      holidaySoon: Object.keys(TERM.holidays).concat(TERM.noTeaching).sort().find(d => d > iso && daysBetween(iso, d) <= 6 && !['weekend', 'exam', 'break'].includes(day(d).kind) && weekdayOf(d) % 6) || null,
    };
  }

  // Every class of the semester in order. One item is one block on one date.
  let all;
  function semester() {
    if (all) return all;
    all = [];
    for (let d = TERM.teaching[0][0]; d <= TERM.teaching.at(-1)[1]; d = addDays(d, 1)) for (const b of day(d).blocks) all.push({ iso: d, key: `${d}@${b.slots[0]}`, block: b });
    return all;
  }
  // Attendance counts contact hours: a lecture slot is 1, a double lab slot is 2.
  // missed: a Set of semester() keys. Hours and limits assume the calendar runs as published.
  function courses(t = Infinity, missed = new Set()) {
    const out = new Map();
    for (const { iso, key, block: b } of semester()) {
      const id = b.base || `?${b.elective}`;
      if (!out.has(id)) out.set(id, { id, base: b.base, title: b.title, short: b.short, tiny: b.tiny, elective: b.elective, undecided: !!b.undecided, rooms: new Set(), teachers: new Set(), total: 0, held: 0, missed: 0, sessions: 0 });
      const c = out.get(id);
      c.total += b.hours; c.sessions++;
      if (momentOf(iso, b.end) <= t) c.held += b.hours;
      if (missed.has(key)) c.missed += b.hours;
      if (b.room) c.rooms.add(b.room);
      if (b.teacher) c.teachers.add(b.teacher);
    }
    return [...out.values()].map(c => ({
      ...c, rooms: [...c.rooms], teachers: [...c.teachers],
      canMiss: Math.floor(c.total * (1 - TERM.attendance) + 1e-9) - c.missed, // hours still spare over the whole semester
      percent: c.held ? Math.round(100 * (c.held - Math.min(c.missed, c.held)) / c.held) : null,
    }));
  }

  return { who: { section: who.section, ...picks }, weekday, day, week, nextDay, at, semester, courses, undecided: ['PE', 'GE'].filter(g => !picks[g]), unscheduled: ['PE', 'GE'].filter(g => picks[g] && !electiveOptions(g).find(o => o.code === picks[g])?.scheduled) };
}

export function gapsOf(blocks) {
  const out = [];
  for (let i = 1; i < blocks.length; i++) if (blocks[i].start > blocks[i - 1].end) out.push({ start: blocks[i - 1].end, end: blocks[i].start, mins: blocks[i].start - blocks[i - 1].end, after: blocks[i - 1], before: blocks[i] });
  return out;
}

// Stretches of a date when every one of these students is free, from 8:00 or `from` to `to`.
export function freeTogether(tables, iso, { from = SLOT_START, to = SLOT_START + SLOTS * SLOT_MINS, least = 20 } = {}) {
  const busy = tables.flatMap(t => t.day(iso).blocks).sort((a, b) => a.start - b.start);
  const out = []; let at = from;
  for (const b of busy) { if (b.start - at >= least) out.push({ start: at, end: b.start, mins: b.start - at }); at = Math.max(at, b.end); }
  if (to - at >= least) out.push({ start: at, end: to, mins: to - at });
  return out;
}

// The whole semester for the phone's own calendar: real dates, rooms, and an alert before each class.
export function calendarFile(table, { alertMins = 10 } = {}) {
  const stamp = t => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const esc = s => String(s).replace(/([\\;,])/g, '\\$1');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//sem6 timetable//EN', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${esc(table.who.section + ' classes')}`];
  for (const { iso, key, block: b } of table.semester()) {
    const title = b.title + (b.lab ? ' lab' : '');
    lines.push('BEGIN:VEVENT', `UID:${key.replace('@', '-')}-${table.who.section}@sem6`, `DTSTAMP:${stamp(momentOf(TERM.teaching[0][0]))}`, `DTSTART:${stamp(momentOf(iso, b.start))}`, `DTEND:${stamp(momentOf(iso, b.end))}`,
      `SUMMARY:${esc(title)}`, `LOCATION:${esc(b.room || 'Room not announced')}`, `DESCRIPTION:${esc([b.code, b.teacher, TERM.sample && TERM.sample.short].filter(Boolean).join(' · '))}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(`${title}${b.room ? ', ' + b.room : ''}`)}`, `TRIGGER:-PT${alertMins}M`, 'END:VALARM', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  // The format caps a line at 75 bytes; longer ones continue on the next line after a space.
  const enc = new TextEncoder();
  const fold = l => { const out = []; let cur = '', n = 0; for (const ch of l) { const w = enc.encode(ch).length; if (n + w > 74) { out.push(cur); cur = ' '; n = 1; } cur += ch; n += w; } return out.concat(cur).join('\r\n'); };
  return lines.map(fold).join('\r\n') + '\r\n';
}
