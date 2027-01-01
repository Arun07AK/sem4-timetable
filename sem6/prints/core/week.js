// One student's ordinary week, with nothing in it that goes out of date: no today, no dates on the days, no live state.
// Every picture is drawn from this and only this.
import { TERM, SLOT_START, SLOT_MINS, clock, duration, timetable, addDays, formatDate, isoOf } from '../../core/engine.js';

const KEYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], cap = s => s[0].toUpperCase() + s.slice(1);
// 530 is '8:50'. Classes run from 8 in the morning to 7:40 in the evening, so no hour appears twice and am and pm are not needed.
export const at = m => clock(m).text;

export function weekOf(who, { site = '', rooms } = {}) {
  const table = timetable(who), plain = {};
  for (const [a, b] of TERM.teaching) for (let d = a; d <= b; d = addDays(d, 1)) { const x = table.day(d); if (x.runs && !x.swapped) plain[x.runs] ??= x.blocks; }
  const swap = b => (rooms && b.room in rooms ? { ...b, room: rooms[b.room] } : b);
  const days = KEYS.map((key, i) => {
    const blocks = (plain[key] || []).map(swap).map((b, n) => ({ ...b, n, day: i, mins: b.end - b.start, from: at(b.start), to: at(b.end), kind: b.lab ? 'lab' : 'lecture' }));
    // A place is a stretch of the day spent in one room without a break. Two or three classes are often one place.
    const places = []; for (const b of blocks) { const p = places.at(-1); if (p && p.room && p.room === b.room && p.end === b.start) { p.end = b.end; p.to = b.to; p.blocks.push(b); } else places.push({ room: b.room, start: b.start, end: b.end, from: b.from, to: b.to, blocks: [b] }); }
    const gaps = blocks.flatMap((b, n) => (n && b.start > blocks[n - 1].end ? [{ start: blocks[n - 1].end, end: b.start, mins: b.start - blocks[n - 1].end, text: duration(b.start - blocks[n - 1].end) }] : []));
    return { key, i, name: cap(key), short: cap(key).slice(0, 3), letter: cap(key)[0], blocks, places, gaps, start: blocks[0]?.start ?? null, end: blocks.at(-1)?.end ?? null };
  }).filter((d, i) => i < 5 || d.blocks.length);
  const all = days.flatMap(d => d.blocks), subjects = new Map(), halls = new Map();
  for (const b of all) {
    const id = b.base || b.elective; if (!subjects.has(id)) subjects.set(id, { id, base: b.base, title: b.title, short: b.short, tiny: b.tiny, elective: b.elective, undecided: !!b.undecided, lectures: 0, labs: 0, mins: 0, teachers: new Set(), rooms: new Set(), blocks: [] });
    const s = subjects.get(id); s[b.lab ? 'labs' : 'lectures']++; s.mins += b.mins; if (b.teacher) s.teachers.add(b.teacher); if (b.room) s.rooms.add(b.room); s.blocks.push(b); if (b.room) halls.set(b.room, (halls.get(b.room) || 0) + 1);
  }
  const from = Math.min(...days.map(d => d.start ?? 1e9)), to = Math.max(...days.map(d => d.end ?? 0)), slots = [];
  for (let m = SLOT_START; m < to; m += SLOT_MINS) if (m >= from) slots.push({ start: m, end: m + SLOT_MINS, text: at(m) });
  const list = [...subjects.values()].map((s, order) => ({ ...s, order, teachers: [...s.teachers], rooms: [...s.rooms] })).sort((a, b) => b.mins - a.mins || a.order - b.order), home = [...halls].sort((a, b) => b[1] - a[1]);
  return {
    who, section: who.section, batch: who.section.slice(0, 3), term: TERM.name, sample: TERM.sample?.short || '', site,
    days, slots, from, to, subjects: list, subject: b => list.find(s => s.id === (b.base || b.elective)),
    rooms: home.map(([room, count]) => ({ room, count })), home: home[0] && home[0][1] >= all.length * .4 ? home[0][0] : null,
    count: all.length, labs: all.filter(b => b.lab).length, unscheduled: table.unscheduled || [],
    // Dates that stay true all semester. Optional: use them only if they earn their place.
    dates: { first: TERM.teaching[0][0], last: TERM.teaching.at(-1)[1], holidays: Object.entries(TERM.holidays).map(([iso, name]) => ({ iso, name })), swaps: Object.entries(TERM.swaps).map(([iso, runs]) => ({ iso, runs })), exams: TERM.exams, breaks: TERM.breaks, format: formatDate },
  };
}

// Six students that every picture has to survive.
export const STUDENTS = {
  usual: { who: { section: '3Q11', PE: 'UCS551', GE: 'UMA069' } },
  dense: { who: { section: '3Q33', PE: 'UCS668', GE: 'UMA069' } },
  long: { who: { section: '3Q35', PE: 'UCS539', GE: 'UHU018' } },
  home: { who: { section: '3Q21', PE: 'UCS534', GE: 'UCS002' } },
  undecided: { who: { section: '3Q24', PE: '', GE: '' } },
  odd: { who: { section: '3Q11', PE: 'UMC513', GE: 'UHU017' }, rooms: { LT401: 'B-107', LT402: 'Seminar Hall', L104: 'CSED Lab 3', F201: null, L401: 'K201', L312: null } },
};
