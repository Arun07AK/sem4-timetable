// The Campus picture: one student's ordinary week, Monday to Friday, on one page. A new composition, leaner than the first:
// the week has the page, the head has one line, and Bruno appears once, small, at the corner where hours and days meet.
//
//   phone   the picture for the gallery, upright          lock   the same week below a phone's clock and above its buttons
//   wide    the same week on its side, for a laptop
//
// How a tile speaks: the name leads (it is what differs from tile to tile), the room stands below it, as dark and nearly as large but not
// bold. A lab is charcoal and has its icon and its own name at the foot, or on its side at the right. A lecture has neither. All names of a day, or of an hour, stand on one level.
import { COLOUR as C, LIGHT, LABEL, LEAN as T, label, room, time, icon } from '../../designs/campus/week/tokens.js';
import { electiveOptions } from '../../core/engine.js';
import BRUNO from './bruno.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), WIDTHS = [100, 86, 72], CAP = .716;
const rgb = s => s.startsWith('#') ? [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)).concat(1) : s.match(/[\d.]+/g).map(Number);
const mix = (a, b, t) => { const p = rgb(a), q = rgb(b), v = p.map((x, i) => x + (q[i] - x) * clamp(t)); return `rgba(${v.slice(0, 3).map(x => x.toFixed(1)).join(',')},${v[3].toFixed(3)})`; };
// A blend drawn as flat lines of one pixel, which keeps a PNG of this size small. Between two shades the lines take turns in a fixed order of eight,
// each channel at its own place in it: a large screen would show the border between two flat bands, even if they are only one shade apart.
// from and to are where the blend starts and ends, in pixels of the file; the steps lie across the page, or stand up when it runs sideways.
const TURN = [0, 4, 2, 6, 1, 5, 3, 7].map(n => (n + .5) / 8);
function steps(g, colours, from, to, { side = false, first = from, last = to } = {}) {
  const W = g.canvas.width, H = g.canvas.height, at = y => { const t = clamp((y + .5 - from) / (to - from)), n = Math.max(1, colours.findIndex(([a]) => a >= t)), [a, p] = colours[n - 1], [b, q] = colours[n]; return rgb(p).slice(0, 3).map((v, i) => Math.floor(v + (rgb(q)[i] - v) * (t - a) / (b - a) + TURN[(y + i * 3) % 8])).join(); };
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); for (let a = Math.max(0, Math.floor(first)), b = a, end = Math.min(side ? W : H, Math.ceil(last)), c = at(a); b++ < end;) { const n = b < end ? at(b) : ''; if (n === c) continue; g.fillStyle = `rgb(${c})`; side ? g.fillRect(a, 0, b - a, H) : g.fillRect(0, a, W, b - a); a = b; c = n; } g.restore();
}
// A corner that eases into its sides, as a moulded key's does, instead of a quarter circle.
const box = (x, y, w, h, r) => { const p = new Path2D(), q = Math.min(r * 1.3, w / 2, h / 2), k = q * .37; p.moveTo(x + q, y); p.lineTo(x + w - q, y); p.bezierCurveTo(x + w - k, y, x + w, y + k, x + w, y + q); p.lineTo(x + w, y + h - q); p.bezierCurveTo(x + w, y + h - k, x + w - k, y + h, x + w - q, y + h); p.lineTo(x + q, y + h); p.bezierCurveTo(x + k, y + h, x, y + h - k, x, y + h - q); p.lineTo(x, y + q); p.bezierCurveTo(x, y + k, x + k, y, x + q, y); p.closePath(); return p; };
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const term = ({ dates }) => { const [y, a] = dates.first.split('-'), [, b] = dates.last.split('-'); return `${MONTH[a - 1]} to ${MONTH[b - 1]} ${y}`; };
// An elective that the timetable has no hours for must not vanish without a word.
const without = week => week.unscheduled.map(g => `${electiveOptions(g).find(o => o.code === week.who[g]).tiny} has no hours yet`).join(', ');

// Where everything stands, in points: 390 across upright, 1440 on its side. Column and row count from the edge of a tile to the edge of
// the next, gap included; the gap is the same on all sides. An hour's label and its line stand in the middle of a gap.
// Every word of the head, of the days and of the tiles begins on the same edge: inset points inside the column. lit: how late in the day a place is.
// most: no name in this week may be larger than that. side: no word starts further inside its tile. Both come from whole().
// air: what stays free beside the longest name, left and right together.
function plan(size, week, most = 99, side = 99) {
  const n = week.days.length, hours = (week.to - week.from) / 50;
  if (size === 'wide') {
    // A row is only as tall as a name and a room need. What is left over is margin around the week and not empty tiles.
    const M = 56, gap = 6, left = 142, right = 1384, top = 200, row = Math.min(108, 600 / n), bottom = top + row * n - gap, col = (right - left + gap) / hours, z = Math.min(27, col * .235, most), lead = z * 1.16, first = (row - gap - z * CAP - lead) / 2, inset = Math.min(13, side);
    return { k: 1440, M, gap, r: 14, inset, air: col > 100 ? 22 : 20, top, bottom, left, right, tall: 1.4, sizes: { name: z, room: z * .965, lead, lab: 17, icon: 24, hour: 18, key: 19 }, wide: true, two: true, page: [0, 1440], lit: (x, y) => clamp((x - left) / (right - left)),
      cell: (i, a, b) => [left + (a - week.from) / 50 * col, top + i * row, (b - a) / 50 * col - gap, row - gap], key: (i, up) => [M, top + i * row + first - up + z * CAP / 2 - 17, 64, 34], first: up => first - up,
      hour: m => [left + (m - week.from) / 50 * col - gap / 2, top - 15, 'center'], lead: (i, m) => [left + (m - week.from) / 50 * col - gap / 2, top + i * row, row - gap],
      head: [left + inset, top - 54, 38, 18], foot1: [M, bottom + 50, 16], bruno: [M, top - 15, 92] };
  }
  const lock = size === 'lock', M = lock ? 16 : 14, left = lock ? 49 : 50, right = lock ? 376 : 378, gap = lock ? 3 : 4, top = lock ? 322 : 104, bottom = lock ? 740 : 800, col = (right - left + gap) / n, row = (bottom - top) / hours, tight = lock && row < 36;
  const sizes = !lock ? { name: 15, room: 14.5, lead: 17.4, lab: 12, icon: 15, hour: 12.5, key: 12.5 } : tight ? { name: 12, room: 11.5, lead: 13, lab: 10.8, icon: 11, hour: 11.5, key: 11.5 } : { name: 13, room: 12.5, lead: 14.8, lab: 10.8, icon: 11.5, hour: 12, key: 11.5 };
  { const f = Math.min(1, most / sizes.name); for (const k of ['name', 'room', 'lead']) sizes[k] *= f; }
  const inset = Math.min(lock ? 6.5 : 7.5, side), key = lock ? 18 : 22, air = lock ? 8 : 10, Y = m => top + (m - week.from) / 50 * row, one = row - gap, free = (one - sizes.name * CAP - sizes.lead) / 2;
  return { k: 390, M, gap, r: lock ? 7 : 9, inset, air: lock ? 11.5 : 13.5, top, bottom, left, right, tall: 1, sizes, stack: !lock, page: lock ? [0, 845] : [74, 845], sky: lock, lit: (x, y) => clamp((y - top) / (bottom - top)),
    cell: (i, a, b) => [left + i * col, Y(a) + gap / 2, col - gap, Y(b) - Y(a) - gap], key: i => [left + i * col, top - air - key, col - gap, key], first: up => Math.max(4, free - up), foot: free * .86,
    hour: m => [left - 7, Y(m) + sizes.hour * CAP / 2, 'right'], lead: (i, m) => [left + i * col, Y(m), col - gap],
    head: lock ? [left + inset, 285, 18, 11] : [left + inset, 51, 24, 12], foot1: lock ? [0, 776, 10.5] : [M, 827, 11], bruno: lock ? [16, top - 7.6, 46] : [14, top - 9.6, 57], mid: lock ? 195 : 0, two: one >= sizes.name * CAP + sizes.lead * .92 + sizes.room * .92 + 7 };
}

// Every subject of a week has the same size and the same letters, so that none looks less important or like another typeface. The longest name
// decides for all: normal letters if that costs next to nothing in size, otherwise slightly narrower ones for the whole week. It decides the left
// edge of the words as well: it stands in the middle of its tile, and all the others begin where it begins.
const TIGHT = -.01, whole = (P, week, type) => {
  const names = week.days.flatMap((d, i) => d.blocks.map(b => [label(b), P.cell(i, b.start, b.end)[2]])), ink = (c, t) => { const [l, r] = type[`name${c}`].ink(t, 1, TIGHT); return r - l; };
  const size = c => Math.min(P.sizes.name, ...names.map(([t, w]) => (w - P.air) / ink(c, t))), c = WIDTHS.find(c => size(c) >= P.sizes.name * { 100: .94, 86: .88, 72: 0 }[c]), z = size(c);
  return [`name${c}`, z, Math.min(...names.map(([t, w]) => (w - z * ink(c, t)) / 2))];
};

function draw(g, week, { W, H, size, type, art }) {
  const [NAME, most, side] = whole(plan(size, week), week, type), P = plan(size, week, most, side), k = W / P.k, { gap, sizes: S, inset, tall } = P, days = week.days; g.scale(k, k);
  // A word as wide as it likes, then with narrower letters, and only after that smaller. Subjects are not set this way, they all look the same.
  const word = (kind, t, x, y, z, w, fill) => { const q = WIDTHS.find(q => type[kind + q].width(t, z) <= w) || 72, f = type[kind + q]; f.text(g, t, x, y, f.fit(t, w, z), { fill, optical: true }); };
  const say = (t, x, y, z, fill, align = 'left') => type.quiet100.text(g, t, x, y, z, { fill, align, optical: true });
  steps(g, P.sky ? T.sky : LIGHT.page, P.page[0] * k, P.page[1] * k, { side: P.wide, first: 0, last: P.wide ? W : H });

  // The head: one line of words on one baseline, and he stands where the days begin.
  const [hx, hy, big, small] = P.head, none = without(week), [bx, by, tallness] = P.bruno;
  type.code.text(g, week.section, hx, hy, big, { fill: C.ink, optical: true }); if (week.sample) say(week.sample, hx + type.code.width(week.section, big) + small * .9, hy, small, T.quiet); say(week.term, P.right, hy, small, P.wide ? T.dusk : T.quiet, 'right'); // on its side, evening is at the right
  const s = g.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [a, o] of [[0, .34], [.5, .136], [1, 0]]) s.addColorStop(a, `rgba(60,62,56,${o})`); g.save(); g.translate(bx + tallness * .27, by - .6 * tall); g.scale(tallness * .32, tallness * .06); g.fillStyle = s; g.fillRect(-1, -1, 2, 2); g.restore();
  g.drawImage(art.bruno, bx, by - tallness, tallness * BRUNO.ratio, tallness);
  const [fx, fy, fz] = P.foot1; if (P.mid) { say('by arun ak', P.mid, fy, fz, T.dusk, 'center'); if (none) say(none, P.mid, fy - 15, fz, T.duskInk, 'center'); } // between the two buttons of a lock screen
  else { say(term(week), fx, fy, fz, T.dusk); say('by arun ak', P.right, fy, fz, T.dusk, 'right'); if (none) say(none, fx + type.quiet100.width(term(week), fz) + fz * 1.4, fy, fz, T.duskInk); }

  // Every hour is one line from its time to the last day, like the ruling of a sheet of paper on which the classes lie. It shows on open page and
  // in the gaps between two classes, so the eye can follow it to Friday. Only a class that goes on through that hour covers it.
  const on = (i, m) => !!days[i]?.blocks.some(b => b.start < m && b.end > m);
  for (let m = week.from; m <= week.to; m += 50) { const [x, y, align] = P.hour(m); type.lit86.text(g, time(m), x, y, S.hour, { align, optical: true, fill: T.hour });
    days.forEach((d, i) => { if (on(i, m)) return; const [x, y, l] = P.lead(i, m), a = i && !on(i - 1, m) ? gap : 0, t = .5 * tall; g.fillStyle = mix(...T.hair, P.lit(x, y)); P.wide ? g.fillRect(x - t / 2, y - a, t, l + a) : g.fillRect(x - a, y - t / 2, l + a, t); }); }

  const tiles = days.flatMap((d, i) => d.blocks.map(b => { const [x, y, w, h] = P.cell(i, b.start, b.end); return { x, y, w, h, b, path: box(x, y, w, h, P.r), skin: LIGHT[b.lab ? 'dark' : 'pale'] }; }));
  // When a room somewhere needs two lines, every name of the week moves up by the same amount, so that all still stand on one level.
  const inner = q => q.w - inset * 1.7, kind = b => (b.lab ? 'lit' : 'room'), halves = q => P.two && !!q.b.room && q.b.room.includes(' ') && type[`${kind(q.b)}72`].width(q.b.room, S.room) > inner(q), up = tiles.some(q => q.b.mins < 75 && halves(q)) ? S.room * .456 : 0;
  // The days lie flat on the page, the classes stand on it. All the shadows first, so that no tile throws one over its neighbour.
  days.forEach((d, i) => { const [x, y, w, h] = P.key(i, up); g.fillStyle = T.key; g.fill(box(x, y, w, h, Math.min(P.r, h * .34))); type.name100.text(g, d.short, x + (P.wide ? 13 : inset), y + h / 2 + S.key * CAP / 2, S.key, { fill: C.ink, optical: true }); });
  for (const q of tiles) { const t = P.lit(q.x + q.w / 2, q.y + q.h / 2); g.fillStyle = mix(...q.skin.low, t); for (const { colour, blur, x, y } of [LIGHT.soft, LIGHT.close]) { const at = ([a, b]) => (a + b * t) * tall * T.depth * k; g.shadowColor = mix(...colour, t); g.shadowBlur = at(blur); g.shadowOffsetX = at(x); g.shadowOffsetY = at(y); g.fill(q.path); } g.shadowColor = 'transparent'; g.shadowBlur = g.shadowOffsetX = g.shadowOffsetY = 0; }
  for (const q of tiles) { const c = q.skin, a = P.lit(q.x, q.y), b = P.lit(q.x + q.w, q.y + q.h), mid = (a + b) / 2, gone = s => s.replace(/[\d.]+\)$/, '0)'), u = Math.min(q.w, q.h), e = g.createLinearGradient(q.x, q.y, q.x + u * .8, q.y + q.h);
    g.save(); g.clip(q.path); steps(g, [[0, mix(...c.top, P.wide ? mid : a)], [1, mix(...c.low, P.wide ? mid : b)]], q.y * k, (q.y + q.h) * k); e.addColorStop(0, mix(...c.rim, a)); e.addColorStop(.3, gone(mix(...c.rim, a))); e.addColorStop(.72, gone(mix(...c.edge, b))); e.addColorStop(1, mix(...c.edge, b)); g.strokeStyle = e; g.lineWidth = 1.1 * tall; g.stroke(q.path); g.restore(); }

  // The names of the labs are one kind of word, so they too share one width of letters: the widest in which all of them fit.
  const tagOf = b => (b.labName ? `${b.labName} lab` : 'Lab'), LAB = `lit${P.wide ? 100 : WIDTHS.find(c => tiles.every(q => !q.b.lab || type[`lit${c}`].width(tagOf(q.b), S.lab) <= q.w - inset * 1.75 - (P.stack ? 0 : S.icon * 1.17))) || 72}`;
  const beside = q => inner(q) - (P.wide && q.b.lab ? type[LAB].width(tagOf(q.b), S.lab) + 20 : 0); // what the lab's name leaves for the room
  tiles.forEach(klass);

  function klass(q) {
    const { b } = q, dark = b.lab, x = q.x + inset, y = q.y + P.first(up) + S.name * CAP, open = !b.room && !P.wide && b.mins > 75, two = halves(q) || open, where = room(b), R = b.room || dark ? kind(b) : 'quiet', z = two ? S.room * .86 : b.room ? S.room : Math.max(S.room * .82, P.foot1[2]);
    const i = S.icon, tag = dark ? tagOf(b) : '', w = inner(q), line = b.room ? beside(q) : Math.min(...tiles.filter(t => !t.b.room && t.b.lab === b.lab).map(beside)); // “no room yet” looks the same wherever it stands
    const lines = open ? [where.slice(0, where.lastIndexOf(' ')), where.slice(where.lastIndexOf(' ') + 1)] : two ? type[`${R}86`].wrap(where, w, z) || type[`${R}72`].wrap(where, w, z) || [where] : [where], ink = b.room ? (dark ? T.roomLit : T.room) : dark ? T.softLit : T.quiet;
    type[NAME].text(g, label(b), x, y, S.name, { fill: dark ? C.labWord : C.ink, optical: true, track: TIGHT }); lines.forEach((t, i) => word(R, t, x, y + S.lead * (two ? .92 : 1) + i * z * 1.06, z, line, ink));
    // Only a lab has an icon and a name of its own: on a pale tile an icon looked like a lab to every reader. Upright, both share the foot of the tile.
    // On its side there is no foot: the icon ends the line of the subject, and the lab's name the line of the room.
    if (!dark || (!P.wide && b.mins <= 75)) return; const ic = icon(b), base = q.y + q.h - P.foot, edge = q.x + q.w - inset, [ix, iy] = P.wide ? [edge - i * .92, y - S.name * CAP / 2 - i / 2] : [x - i * .1, P.stack ? base - S.lab * CAP - i * 1.25 : base - i * .93];
    g.save(); g.translate(ix, iy); g.scale(i / 24, i / 24); g.strokeStyle = g.fillStyle = C.lime; g.lineWidth = T.stroke; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(ic.line)); if (ic.dot) g.fill(new Path2D(ic.dot)); g.restore();
    type[LAB].text(g, tag, ...(P.wide ? [edge, y + S.lead] : P.stack ? [x, base] : [x + i * 1.17, base - i * .43 + S.lab * CAP / 2]), S.lab, { fill: T.labLit, align: P.wide ? 'right' : 'left', optical: true });
  }
}

export default {
  id: 'campus', name: 'Campus', line: 'Your week on one page, from morning to sunset.', sizes: { phone: [1680, 3640], lock: [1680, 3640], wide: [2880, 1800] }, editions: [{ id: 'light', name: 'Light', tone: '#fbf3e8' }], says: LABEL,
  type: Object.fromEntries([...['name', 'room', 'lit', 'quiet'].flatMap(n => WIDTHS.map(w => n + w)), 'code'].map(n => [n, `type/${n}.json`])),
  art: () => ({ bruno: 'art/bruno.webp' }), draw,
  // For the check: the box he fills, in points.
  figure(size, week) { const [x, y, h] = plan(size, week).bruno; return [x, y - h, x + h * BRUNO.ratio, y]; },
};
