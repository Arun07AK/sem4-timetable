// npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { timetable, SECTIONS, ELECTIVES, momentOf, weekdayOf, addDays, freeTogether, calendarFile, clock, duration, isoOf, TERM } from '../core/engine.js';

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
const PE = ['', ...ELECTIVES.PE.codes], GE = ['', ...ELECTIVES.GE.codes];
const A = { section: '3Q11', PE: 'UCS551', GE: 'UMA069' };
const t = (iso, hhmm) => { const [h, m] = hhmm.split(':'); return momentOf(iso, h * 60 + +m); };

// The Semester V site's own reading of its own files, kept here as the answer key.
function oldSlot(entry, chosen) {
  if (!entry) return null;
  if (entry.OnlyIf) return chosen[entry.OnlyIf.Group] === entry.OnlyIf.Base ? entry : null;
  if (!entry.Options) return entry;
  const pick = chosen[entry.Group];
  if (!pick) return { undecided: entry.Group, n: entry.Options.length };
  const o = entry.Options.find(x => x.Base === pick);
  return !o || (o.Parts && entry.Part > o.Parts) ? null : o;
}
const bare = v => (/^(TBA|\(-+\))$/.test(v) ? null : v);

test('every section, elective pair, day and slot agrees with the Semester V site', { skip: !TERM.sample && 'the sample classes are gone' }, () => {
  let slots = 0;
  for (const batch of ['3q1', '3q2', '3q3']) {
    const file = JSON.parse(readFileSync(new URL(`../../${batch}_timetable.json`, import.meta.url)));
    for (const section of Object.keys(file)) for (const pe of PE) for (const ge of GE) {
      const table = timetable({ section, PE: pe, GE: ge });
      for (const d of DAYS) for (let s = 1; s <= 14; s++) {
        const old = oldSlot(file[section][d]['slot' + s], { PE: pe, GE: ge });
        const mine = table.weekday(d).find(b => b.slots.includes(s)) || null;
        slots++;
        const where = `${section} ${pe}/${ge} ${d} ${s}`;
        if (!old) { assert.equal(mine, null, where); continue; }
        assert.ok(mine, where);
        if (old.undecided) { assert.equal(mine.elective, old.undecided, where); assert.equal(mine.options.length, old.n, where); continue; }
        assert.equal(mine.code, old.Code, where);
        assert.equal(mine.labName ? `${mine.labName}(${mine.room})` : mine.room, bare(old.Room), where);
        assert.equal(mine.teacher, bare(old.Instructor), where);
        assert.ok(mine.start <= 480 + (s - 1) * 50 && mine.end >= 480 + s * 50, where);
      }
    }
  }
  assert.equal(slots, 15 * 12 * 7 * 5 * 14);
});

test('the calendar: holidays, swapped Saturdays, exams and edges', () => {
  const T = timetable(A), kind = d => T.day(d).kind;
  assert.equal(kind('2027-01-01'), 'before');
  assert.equal(kind('2027-01-04'), 'class');
  for (const d of Object.keys(TERM.holidays)) { assert.equal(kind(d), 'holiday', d); assert.equal(T.day(d).blocks.length, 0); }
  for (const d of TERM.noTeaching) assert.equal(T.day(d).label, 'No teaching');
  assert.deepEqual(T.day('2027-01-30').blocks, T.weekday('monday'));
  assert.deepEqual(T.day('2027-04-24').blocks, T.weekday('friday'));
  assert.equal(weekdayOf('2027-01-30'), 6); assert.equal(weekdayOf('2027-04-24'), 6);
  assert.equal(kind('2027-01-16'), 'weekend');
  assert.equal(kind('2027-02-26'), 'class'); assert.equal(kind('2027-03-01'), 'exam'); assert.equal(kind('2027-03-17'), 'exam');
  assert.equal(kind('2027-03-18'), 'break'); assert.equal(kind('2027-03-23'), 'class'); assert.equal(kind('2027-05-07'), 'class');
  assert.equal(kind('2027-05-08'), 'weekend'); assert.equal(kind('2027-05-26'), 'exam'); assert.equal(kind('2027-05-27'), 'over');
  assert.equal(T.nextDay('2027-02-26').iso, '2027-03-23');
  assert.equal(T.nextDay('2027-05-07'), null);
  // A no-teaching weekday is made up by exactly one swapped Saturday.
  const count = {}; for (const { iso } of T.semester()) (count[T.day(iso).runs] ??= new Set()).add(iso);
  assert.deepEqual(DAYS.map(d => count[d].size), [14, 14, 14, 14, 14]);
});

test('moments of a Tuesday', () => {
  const T = timetable(A), at = h => T.at(t('2027-01-12', h));
  let s = at('07:10'); assert.equal(s.phase, 'morning'); assert.equal(Math.round(s.until), 50); assert.equal(s.next.base, 'UCS421');
  s = at('08:50'); assert.equal(s.current.base, 'UCS420'); assert.equal(s.left, 50); assert.equal(s.previous.base, 'UCS421');
  s = at('08:10'); assert.equal(s.sameRoom, true); assert.equal(s.freeAfter, 0);
  s = at('10:45'); assert.equal(s.current.room, 'L104'); assert.equal(s.current.labName, 'SE1'); assert.equal(Math.round(s.left), 35); assert.equal(s.freeAfter, 100);
  s = at('12:05'); assert.equal(s.phase, 'gap'); assert.equal(Math.round(s.until), 55);
  s = at('15:30'); assert.equal(s.phase, 'done'); assert.equal(s.nextIso, '2027-01-13'); assert.equal(s.next.start, 580);
  s = T.at(t('2027-01-16', '11:00')); assert.equal(s.phase, 'weekend'); assert.equal(s.nextIso, '2027-01-18');
  s = T.at(t('2027-01-01', '12:00')); assert.equal(s.phase, 'before'); assert.equal(s.nextIso, '2027-01-04');
  s = T.at(t('2027-05-07', '23:00')); assert.equal(s.phase, 'done'); assert.equal(s.next, null);
  s = T.at(t('2027-06-20', '11:00')); assert.equal(s.phase, 'over'); assert.equal(s.until, null);
  assert.equal(T.at(t('2027-01-26', '10:00')).swapSoon, '2027-01-30');
  assert.equal(T.at(t('2027-01-12', '10:00')).holidaySoon, '2027-01-15');
});

test('never two classes at once, and nothing breaks at any quarter hour of the semester', () => {
  for (const section of ['3Q11', '3Q23', '3Q35']) for (const who of [{ section }, { section, PE: 'UCS539', GE: 'UHU018' }]) {
    const T = timetable(who);
    for (let d = '2027-01-01'; d < '2027-06-02'; d = addDays(d, 1)) for (let m = 0; m < 1440; m += 25) {
      const s = T.at(momentOf(d, m)), on = s.today.blocks.filter(b => m >= b.start && m < b.end);
      assert.ok(on.length <= 1); assert.equal(s.current, on[0] || null); assert.equal(s.iso, d); assert.ok(s.phase);
      if (s.until !== null) assert.ok(s.until > 0);
    }
  }
});

test('attendance counts contact hours per course', () => {
  const T = timetable(A), all = T.semester(), C = T.courses();
  assert.equal(C.reduce((n, c) => n + c.total, 0), all.reduce((n, x) => n + x.block.hours, 0));
  const se = C.find(c => c.base === 'UCS503');
  assert.equal(se.total, 14 * 5); assert.equal(se.canMiss, 17); // Mon, Tue and Fri lectures and a double lab, 14 weeks; 25% of 70 is 17.5
  const key = all.find(x => x.block.base === 'UCS503' && x.block.lab).key;
  assert.equal(T.courses(Infinity, new Set([key])).find(c => c.base === 'UCS503').canMiss, 15);
});

test('free time shared by several sections', () => {
  const tables = ['3Q11', '3Q12', '3Q24'].map(section => timetable({ section, PE: 'UCS551', GE: 'UMA069' }));
  for (let d = '2027-01-04'; d < '2027-01-09'; d = addDays(d, 1)) for (const g of freeTogether(tables, d)) for (const T of tables)
    assert.ok(!T.day(d).blocks.some(b => b.start < g.end && b.end > g.start), d);
});

test('the phone calendar file', () => {
  const T = timetable(A), ics = calendarFile(T);
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, T.semester().length);
  assert.ok(ics.split('\r\n').every(l => Buffer.byteLength(l) <= 75));
  assert.ok(ics.includes('DTSTART:20270104T041000Z')); // Monday 9:40 in India
  assert.ok(!/DTSTART:20270115|DTSTART:20270126/.test(ics));
  assert.equal(new Set(ics.match(/UID:.*/g)).size, T.semester().length);
});

test('small words', () => {
  assert.deepEqual([clock(780).text, clock(780).ap, clock(480).text, clock(1).text], ['1:00', 'pm', '8:00', '12:01']);
  assert.deepEqual([duration(100), duration(50), duration(120), duration(61, { long: true })], ['1h 40m', '50 min', '2h', '1 hour 1 minute']);
  assert.equal(isoOf(Date.parse('2027-01-03T19:00:00Z')), '2027-01-04');
  assert.equal(SECTIONS.length, 15);
});
