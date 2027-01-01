// Questions a student really asks a timetable, with the right answers worked out from the data.
//   node tools/lookup.mjs <who> [--seed 1]      prints twelve questions for the reader, and keeps the answers in a file it names
//   node tools/lookup.mjs <who> --seed 1 --key  prints the answers
// Give someone who has not seen the design only the picture (the …-gallery.png or …-bare.png view) and the questions.
import { weekOf, STUDENTS, at } from '../prints/core/week.js'; import { duration } from '../core/engine.js';
const args = process.argv.slice(2), s = STUDENTS[args[0]], seed = Number(args[args.indexOf('--seed') + 1]) || 1, w = weekOf(s.who, { rooms: s.rooms });
let r = seed * 7919; const pick = a => a[(r = (r * 48271) % 2147483647) % a.length], D = w.days.filter(d => d.blocks.length), name = b => `${b.title} (${b.tiny})`, room = b => b.room || 'not announced';
const day = [...D].sort(() => 0); const a = pick(day), b1 = pick(a.blocks), c = pick(day.filter(d => d !== a)), d2 = pick(day.filter(d => d.gaps.length)), e = pick(day), lab = pick(day.flatMap(d => d.blocks).filter(b => b.lab)), long = day.flatMap(d => d.gaps.map(g => ({ d, g }))).sort((x, y) => y.g.mins - x.g.mins), sub = pick(w.subjects), early = Math.min(...D.map(d => d.start)), f = D.find(d => d.key === 'friday') || D.at(-1), g = pick(day), g1 = pick(g.blocks);
const Q = [
  [`${a.name}, ${b1.from}. Which room do you go to?`, room(b1)],
  [`When does ${c.name}'s first class begin?`, at(c.start)],
  [`When are you free between classes on ${d2.name}? Give every stretch.`, d2.gaps.map(x => `${at(x.start)} to ${at(x.end)}`).join(', ')],
  ['Which day has the longest break between classes, and how long is it?', `${long.filter(x => x.g.mins === long[0].g.mins).map(x => x.d.name).join(' or ')}, ${duration(long[0].g.mins)}`],
  [`When does your last class on ${e.name} finish?`, at(e.end)],
  ['Which classes are laboratories? List day and subject.', day.flatMap(d => d.blocks.filter(b => b.lab).map(b => `${d.short} ${b.tiny}`)).join(', ')],
  [`What does ${f.name} look like? List every class in order with its start time and room.`, f.blocks.map(b => `${b.from} ${b.tiny} ${room(b)}`).join(', ')],
  [`Where and when is the ${lab.title} lab?`, `${w.days[lab.day].name} ${lab.from} to ${lab.to}, ${room(lab)}`],
  ['On which days can you sleep past the 8:00 class?', D.filter(d => d.start > 480).map(d => d.name).join(', ') || 'none'],
  [`How many times a week do you have ${sub.title}, labs included, and on which days?`, `${sub.blocks.length}: ${sub.blocks.map(b => w.days[b.day].short).join(', ')}`],
  [`${g.name}: what comes straight after ${name(g1)} at ${g1.from}?`, (n => (n ? (n.start > g1.end ? `a break, then ${n.tiny} at ${n.from} in ${room(n)}` : `${n.tiny}, ${n.room === g1.room ? 'same room' : room(n)}`) : 'nothing, you are done'))(g.blocks[g1.n + 1])],
  [`Which day finishes earliest?`, (m => D.filter(d => d.end === m).map(d => d.name).join(' or '))(Math.min(...D.map(d => d.end)))],
];
Q.forEach(([q, k], i) => console.log(`${i + 1}. ${args.includes('--key') ? k : q}`));
