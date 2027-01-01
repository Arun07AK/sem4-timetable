// Turns a student's timetable into the plan of a cloth.
//
// The cloth is the week: five columns for the days, a row for every hour slot from 8:00.
// Every class of the week is one lozenge. Each time that class meets, its lozenge gains a ring, and the ring is
// laid stitch by stitch while the class is on. Rings before the mid-semester tests build the lozenge itself; rings
// after Holi fill the corners around it with stitches that run the other way, until neighbours meet.
import { TERM, momentOf } from '../../core/app.js';

export const COLS = 5, ROWS = 14, CW = 180, CORE = 1.6; // CW: threads across one cell
export const ROW_MINS = 50, FIRST = 480;
export const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
export const T0 = momentOf(TERM.teaching[0][0]); // the cloth counts minutes from here
export const clothTime = t => (t - T0) / 6e4;
const HALF = TERM.teaching[0][1]; // the last teaching day before the tests

// How each course lies on the cloth. One silk, one colour: a course is known by which way its stitches run.
// 0 and 1 run one way throughout, 2 and 3 are quartered, 4 and 5 are crossed, 6 and 7 are halved.
const MOTIFS = [0, 1, 4, 3, 5, 2, 6, 7];

export function garden(table, missed) {
  const courses = table.courses(), index = new Map(courses.map((c, i) => [c.id, i]));
  const plots = [], byBlock = new Map();
  DAYS.forEach((name, col) => {
    for (const block of table.weekday(name)) {
      const course = index.get(block.base || `?${block.elective}`) ?? 0;
      const p = { i: plots.length, col, row: block.slots[0] - 1, hours: block.hours, block, day: name, course, motif: MOTIFS[course % 8], rings: [], before: 0 };
      plots.push(p); byBlock.set(block, p);
    }
  });
  for (const { iso, key, block } of table.semester()) {
    const p = byBlock.get(block); if (!p) continue;
    const start = clothTime(momentOf(iso, block.start));
    p.rings.push({ iso, key, start, end: start + block.end - block.start, missed: missed.has(key) });
    if (iso <= HALF) p.before++;
  }
  return plots;
}
export const plotAt = (plots, col, row) => plots.find(p => p.col === col && row >= p.row && row < p.row + p.hours) || null;
// Nearly everyone is done by 17:10, eleven rows. One elective runs to 18:50.
export const rowsOf = plots => plots.reduce((n, p) => Math.max(n, p.row + p.hours), 11);
