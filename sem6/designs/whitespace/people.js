// Friends. All fifteen sections are in the page already, so a friend is only a name, a section and two electives,
// and they travel in the part of a link after #, which never leaves the phone.
import { store, timetable, isSection, electiveOptions, isPreview, freeTogether, weekdayOf, addDays } from '../../core/app.js';
import { value } from '../../core/motion.js';
import { line } from './inks.js';

export const MOST = 4;
const params = new URLSearchParams(location.search);
// Made-up friends, for previews only. &with=2 opens with the first two already on the page.
const DEMO = [{ name: 'Riya', section: '3Q24', PE: 'UCS531', GE: 'UTD004' }, { name: 'Kabir', section: '3Q13', PE: 'UCS542', GE: 'UHU016' }, { name: 'Meher', section: '3Q32', PE: 'UCS542', GE: 'UHU016' }];
export const demo = isPreview && !params.has('alone');
if (demo) store.set({ friends: DEMO.map((f, i) => ({ ...f, on: i < (+params.get('with') || 0) })) });

const films = new Map(); // by name: how far their film is over the page, 0 to 1
const pick = (g, v) => (electiveOptions(g).some(o => o.code === v) ? v : '');
export const saved = () => store.get('friends', []);
let made = null, madeOf = '';
export function friends(ink) {
  const list = saved(), key = JSON.stringify(list) + ink.name; if (key === madeOf) return made; madeOf = key;
  return (made = list.slice(0, MOST).map((f, i) => {
    if (!films.has(f.name)) films.set(f.name, value(f.on ? 1 : 0, .0005));
    return { ...f, i, film: films.get(f.name), colour: ink.films[i], line: line(ink.films[i], ink.ink), table: timetable({ section: f.section, PE: pick('PE', f.PE), GE: pick('GE', f.GE) }) };
  }));
}
export const save = list => store.set({ friends: list });
export const setOn = (name, on) => save(saved().map(f => (f.name === name ? { ...f, on } : f)));
export const remove = name => { films.delete(name); save(saved().filter(f => f.name !== name)); };
export function add(f) {
  const list = saved(), i = list.findIndex(x => x.name.toLowerCase() === f.name.toLowerCase());
  if (i >= 0) list[i] = { ...list[i], ...f }; else { if (list.length >= MOST) return false; list.push(f); films.set(f.name, value(0, .0005)); }
  save([...list]); return true;
}

export const linkOf = who => `${location.origin}${location.pathname}#${[who.name, who.section, who.PE || '-', who.GE || '-'].map(encodeURIComponent).join('/')}`;
export function readLink(hash = location.hash) {
  const [name, section, PE, GE] = hash.slice(1).split('/').map(s => { try { return decodeURIComponent(s); } catch { return ''; } });
  return name && isSection(section) ? { name: name.trim().slice(0, 14), section, PE: pick('PE', PE), GE: pick('GE', GE) } : null;
}

// White shared by everyone in `who`, between the first class of the group and the last. An undecided elective counts as
// busy here: the page would rather promise too little.
export function together(tables, iso) {
  const all = tables.map(t => t.day(iso).blocks).filter(b => b.length); if (!tables[0].day(iso).blocks.length) return [];
  const from = Math.min(...all.map(b => b[0].start)), to = Math.max(...all.map(b => b.at(-1).end));
  return freeTogether(tables, iso, { from, to, least: 30 });
}
// Your own gaps that somebody on the page closes: who is in class then, and who is still free with you.
export function closed(me, on, iso, shared) {
  return me.day(iso).gaps.filter(g => g.mins >= 30 && !shared.some(b => b.start < g.end && b.end > g.start)).map(g => { const busy = on.filter(f => f.table.day(iso).blocks.some(b => b.start < g.end && b.end > g.start)); return { start: g.start, end: g.end, mins: g.mins, busy: busy.map(f => f.name), free: on.filter(f => !busy.includes(f)).map(f => f.name) }; });
}
export const endOf = (tables, iso) => Math.max(0, ...tables.map(t => t.day(iso).end || 0));
export const lastMinute = tables => { let m = 1030; for (const t of tables) for (const d of ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']) m = Math.max(m, t.weekday(d).at(-1)?.end || 0); return m; };
