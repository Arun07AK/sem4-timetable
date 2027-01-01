// The two scenes around the week. Every object is its own picture with its own shadow, and the page itself is the floor and the wall,
// so nothing here has an edge. Sizes are in points, positions in the sets' units: 1 = Bruno, 0 = the ground or the ledge.
import LAYERS from './layers.js';
import { electiveOptions } from '../../core/engine.js';
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const term = ({ dates }) => { const [y, a] = dates.first.split('-'), [, b] = dates.last.split('-'); return `${MONTH[a - 1]} to ${MONTH[b - 1]} ${y}`; };
// An elective that the timetable has no hours for must not vanish without a word.
export const without = week => week.unscheduled.map(g => `${electiveOptions(g).find(o => o.code === week.who[g]).tiny} has no hours yet`).join(', ');
const INK = '#1b1c1a', QUIET = '#5c605a', DUSK = '#3a2a1a';

export const pictures = week => Object.fromEntries([...['morning', 'terrace'].flatMap(s => Object.keys(LAYERS[s]).map(n => [`${s}-${n}`, `art/${s}-${n}.webp`])), ...(LAYERS.code[week.section] ? [['code', `art/${week.section}.webp`]] : [])]);

// A stand is where 0, 0 of a set lands on the page and how many points one unit takes.
const show = (g, art, set, name, { x, y, u }) => { const b = LAYERS[set][name], im = art[`${set}-${name}`]; if (b) g.drawImage(im, x + b[0] * u, y - b[3] * u, (b[2] - b[0]) * u, (b[3] - b[1]) * u); };
const into = ([a, b, c, d], { left, right, top, w, h }) => { const u = Math.min(w / (c - a), h / (d - b)); return { u, x: left != null ? left - a * u : right - c * u, y: top + d * u }; };
// The section, as large as its width allows, standing on the ground.
const code = (g, week, { art, type, CAP }, x, y, w) => { const c = LAYERS.code[week.section]; if (!c) return type.name92.text(g, week.section, x, y, type.name92.fit(week.section, w, 999), { fill: '#2b2b2b', optical: true }); const u = w / c.width, [a, b, r, t] = c.box; g.drawImage(art.code, x + (a - c.left) * u, y - t * u, (r - a) * u, (t - b) * u); type.name92.note(g, week.section, x, y, type.name92.fit(week.section, w, 999)); };
function morning(g, week, kit, { ground, left, width, campus, sun, bruno }) {
  const { art } = kit, B = LAYERS.morning, c = campus && { ...into(B.campus, { ...campus, top: 0, h: 999 }), y: ground };
  const s = B.sun, u = sun[2] * 2 / (s[2] - s[0]); show(g, art, 'morning', 'sun', { u, x: sun[0] - (s[0] + s[2]) / 2 * u, y: sun[1] + (s[1] + s[3]) / 2 * u });
  if (c) for (const n of ['campus-shadow', 'campus']) show(g, art, 'morning', n, c); code(g, week, kit, left, ground, width);
  const b = into(B.bruno, bruno); for (const n of ['bruno-shadow', 'bruno']) show(g, art, 'morning', n, b);
}
// The ledge is a lit top and a front, drawn here so that it runs as far as the page does.
function terrace(g, { art, P: { w, h } }, { ledge, u, x, from = 0, fade = 0 }) {
  const band = (y, to, a, b) => { const f = g.createLinearGradient(0, y, 0, to); f.addColorStop(0, a); f.addColorStop(1, b); return f; }, lip = .0415 * u;
  const paint = (y, to, c) => { g.fillStyle = c; g.fillRect(from, y, w - from, to - y); };
  if (fade) { const side = (a, b) => { const f = g.createLinearGradient(from, 0, from + fade, 0); f.addColorStop(0, a.replace(/[\d.]+\)$/, '0)')); f.addColorStop(1, b); return f; }; paint(ledge - lip, ledge, side('rgba(255,222,186,1)', 'rgba(255,222,186,1)')); paint(ledge, ledge + 2.2, side('rgba(206,150,98,.5)', 'rgba(206,150,98,.5)')); }
  else { paint(ledge - lip, ledge, '#ffe0bc'); paint(ledge, h, band(ledge, h, '#efcba4', '#f4d6b5')); paint(ledge - .3, ledge + .5, 'rgba(190,130,80,.45)'); }
  for (const n of ['sun', 'campus', 'birds', 'props', 'bruno']) show(g, art, 'terrace', n + '-shadow', { u, x, y: ledge }); for (const n of ['sun', 'campus', 'birds', 'props', 'bruno']) show(g, art, 'terrace', n, { u, x, y: ledge });
}

export function upright(g, week, kit) {
  const { type, P: { M, h, hero } } = kit, z = 12.4;
  morning(g, week, kit, { ground: hero - 13, left: M, width: 180, campus: { left: 170, w: 166 }, sun: [309, 47, 42], bruno: { right: 387, top: 3, w: 150, h: 121 } });
  terrace(g, kit, { ledge: h - 35, u: 92, x: 188 });
  const t = `Thapar / CSE / ${week.term}`, no = without(week), y = no ? 17 : 20; type.line.text(g, t, M, y, z, { fill: INK }); if (week.sample) type.line.text(g, week.sample, M + type.line.width(t, z) + 8, y, z, { fill: QUIET }); if (no) type.line.text(g, no, M, 31, z, { fill: INK });
  type.line.text(g, term(week), M, h - 13, z, { fill: DUSK }); type.line.text(g, 'by arun ak', 200, h - 13, z, { fill: DUSK });
}

export function across(g, week, kit) {
  const { type, P: { M, h } } = kit, ground = h - 50, z = 18;
  // One ground and one campus: Bruno leaves the morning on the left and is already sitting there in the evening on the right.
  terrace(g, kit, { ledge: ground, u: 138, x: 1198, from: 700, fade: 260 });
  morning(g, week, kit, { ground, left: M, width: 352, sun: [604, ground - 92, 60], bruno: { right: 746, top: ground - 152, w: 260, h: 172 } });
  const no = without(week); let x = M; for (const [t, fill] of [[`Thapar / CSE / ${week.term}`, INK], [week.sample, QUIET], [no, INK]]) if (t) { type.line.text(g, t, x, 38, z, { fill }); x += type.line.width(t, z) + 14; }
  type.line.text(g, 'by arun ak', 1440 - M, 38, z, { fill: DUSK, align: 'right' }); type.line.text(g, term(week), 1440 - M - type.line.width('by arun ak', z) - 24, 38, z, { fill: DUSK, align: 'right' });
}
