// Packs the converter's timetable files into one small module the designs bundle.
//   node tools/pack-data.mjs ../3q1_timetable.json ../3q2_timetable.json ../3q3_timetable.json
// When the new workbook arrives: run scripts/xlsx_to_json.py on it, run this on its output,
// then set `sample: null` in core/term.js.
import { readFileSync, writeFileSync } from 'node:fs';

const files = process.argv.slice(2);
if (!files.length) throw new Error('Pass the timetable JSON files to pack');
const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const entries = [], index = new Map(), sections = {};

// One row per distinct entry; a section's week is then just slot numbers and row numbers.
function row(e) {
  const one = o => [o.Code, o.Room, o.Instructor, o.Note || '', o.Parts || 0, o.Base || ''];
  const r = e.Options
    ? { g: e.Group, lab: e.Kind === 'lab' ? 1 : 0, o: e.Options.map(one) }
    : { lab: e.Type === 'lab' ? 1 : 0, c: one(e), ...(e.OnlyIf ? { g: e.OnlyIf.Group, if: e.OnlyIf.Base } : {}) };
  const key = JSON.stringify(r);
  if (!index.has(key)) { index.set(key, entries.length); entries.push(r); }
  return index.get(key);
}
for (const f of files) {
  const data = JSON.parse(readFileSync(f, 'utf8'));
  for (const [section, week] of Object.entries(data)) {
    sections[section] = DAYS.map(day => Object.entries(week[day] || {})
      .filter(([, e]) => e)
      .map(([slot, e]) => [Number(slot.slice(4)), row(e), e.Part || 1]));
  }
}
const titles = {};
for (const f of files) {
  const walk = e => { if (!e || typeof e !== 'object') return; if (e.Code && e.Course) titles[e.Code] ??= e.Course; Object.values(e).forEach(walk); };
  walk(JSON.parse(readFileSync(f, 'utf8')));
}
const out = new URL('../data/timetable.js', import.meta.url);
writeFileSync(out, `// Made by tools/pack-data.mjs. Do not edit by hand.\nexport default ${JSON.stringify({ sections, entries, titles })};\n`);
console.log(`${Object.keys(sections).length} sections, ${entries.length} distinct entries, ${(readFileSync(out).length / 1024).toFixed(1)} KB`);
