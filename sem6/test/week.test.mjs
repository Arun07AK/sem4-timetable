// The picture a student keeps all semester must say exactly what the timetable says.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { weekOf, STUDENTS, at } from '../prints/core/week.js';
import { SECTIONS, TERM, electiveOptions, timetable, addDays } from '../core/engine.js';

test('the week in a picture is the week in the timetable, for every section and elective pair', () => {
  const pe = ['', ...electiveOptions('PE').map(o => o.code)], ge = ['', ...electiveOptions('GE').map(o => o.code)], monday = '2027-02-08'; let classes = 0; // an ordinary week
  for (const section of SECTIONS) for (const PE of pe) for (const GE of ge) {
    const who = { section, PE, GE }, w = weekOf(who), t = timetable(who);
    for (let i = 0; i < 5; i++) { const d = t.day(addDays(monday, i)); assert.equal(d.kind, 'class', d.iso); assert.deepEqual(w.days[i].blocks.map(b => [b.start, b.end, b.code, b.room, b.lab, !!b.undecided]), d.blocks.map(b => [b.start, b.end, b.code, b.room, b.lab, !!b.undecided])); classes += d.blocks.length; }
    for (const d of w.days) { assert.equal(d.places.flatMap(p => p.blocks).length, d.blocks.length); for (const p of d.places) for (const b of p.blocks) assert.equal(b.room, p.room); for (const g of d.gaps) assert.ok(g.mins > 0 && !d.blocks.some(b => b.start < g.end && b.end > g.start)); }
    assert.equal(w.subjects.reduce((n, s) => n + s.lectures + s.labs, 0), w.count);
  }
  assert.ok(classes > 20000, String(classes));
});
test('nothing in a picture goes out of date', () => {
  const real = Date.now; const a = JSON.stringify(weekOf(STUDENTS.usual.who)); try { Date.now = () => Date.parse('2027-04-20T06:00:00Z'); assert.equal(JSON.stringify(weekOf(STUDENTS.usual.who)), a); } finally { Date.now = real; }
});
test('the words every picture needs', () => {
  const w = weekOf(STUDENTS.usual.who); assert.equal(w.section, '3Q11'); assert.equal(w.batch, '3Q1'); assert.equal(w.term, TERM.name); assert.equal(w.sample, TERM.sample ? TERM.sample.short : ''); assert.equal(at(530), '8:50'); assert.equal(at(780), '1:00');
  const odd = weekOf(STUDENTS.odd.who, { rooms: STUDENTS.odd.rooms }); assert.ok(odd.days.flatMap(d => d.blocks).some(b => b.room === 'Seminar Hall') && odd.days.flatMap(d => d.blocks).some(b => b.room === null)); assert.deepEqual(odd.unscheduled, ['GE']);
});
