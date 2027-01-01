// The week as one picture to keep. One light crosses the page, from a white morning to the wall the sunset falls on, so the morning
// scene and the evening scene stand on the same page. Every class has a tile of its own, as tall as the class is long, with the same
// margin on all four sides. The margin is far too small to be read as minutes; a free hour is a whole empty cell.
// Upright, the hours run down and so does the light. On its side, both run from left to right over one long ground.
// Drawn in points (390 across a phone, 1440 across a laptop) from the student's own week.
import { COLOUR as C, TYPE, LIGHT, LABEL, label, room, time, icon, STROKE } from '../../designs/campus/week/tokens.js';
import { upright, across, pictures } from './scene.js';

const WIDTHS = TYPE.widths, CAP = .724, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const rgb = s => s.startsWith('#') ? [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)).concat(1) : s.match(/[\d.]+/g).map(Number);
const mix = (a, b, t) => { const p = rgb(a), q = rgb(b), v = p.map((x, i) => x + (q[i] - x) * clamp(t)); return `rgba(${v.slice(0, 3).map(x => x.toFixed(1)).join(',')},${v[3].toFixed(3)})`; };
// A blend laid down in whole steps of colour, each one even: a browser sprinkles a soft gradient with fine noise, and that noise alone was half the size of the saved file.
// from and to are where the blend starts and ends, in pixels of the file; the steps lie across the page, or stand up when it runs sideways.
function steps(g, colours, from, to, { side = false, first = from, last = to } = {}) {
  const W = g.canvas.width, H = g.canvas.height, at = y => { const t = clamp((y + .5 - from) / (to - from)), n = Math.max(1, colours.findIndex(([a]) => a >= t)), [a, p] = colours[n - 1], [b, q] = colours[n]; return rgb(p).slice(0, 3).map((v, i) => Math.round(v + (rgb(q)[i] - v) * (t - a) / (b - a))).join(); };
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); for (let a = Math.max(0, Math.floor(first)), b = a, end = Math.min(side ? W : H, Math.ceil(last)), c = at(a); b++ < end;) { const n = b < end ? at(b) : ''; if (n === c) continue; g.fillStyle = `rgb(${c})`; side ? g.fillRect(a, 0, b - a, H) : g.fillRect(0, a, W, b - a); a = b; c = n; } g.restore();
}
// A corner that eases into its sides, as a moulded key's does, instead of a quarter circle.
const box = (x, y, w, h, r) => { const p = new Path2D(), q = Math.min(r * 1.3, w / 2, h / 2), k = q * .37; p.moveTo(x + q, y); p.lineTo(x + w - q, y); p.bezierCurveTo(x + w - k, y, x + w, y + k, x + w, y + q); p.lineTo(x + w, y + h - q); p.bezierCurveTo(x + w, y + h - k, x + w - k, y + h, x + w - q, y + h); p.lineTo(x + q, y + h); p.bezierCurveTo(x + k, y + h, x, y + h - k, x, y + h - q); p.lineTo(x, y + q); p.bezierCurveTo(x, y + k, x + k, y, x + q, y); p.closePath(); return p; };

// Where everything stands. cell(day, from, to) is the whole cell; gap is what a tile leaves free around it.
function plan(size, week, type, W, H) {
  const n = week.days.length, rows = (week.to - week.from) / 50;
  if (size === 'phone') {
    const h = H / (W / 390), M = 12, hero = 126, foot = 113, key = 26, left = M + type.time.width('12:10', 13) + 6, w = (390 - M - left) / n, top = hero + key + 8, end = h - foot - 3, row = (end - top) / rows, s = Math.min(17.4, row * .345), Y = m => top + (m - week.from) / 50 * row, gap = [4, 4];
    return { k: W / 390, w: 390, h, M, hero, foot, s, gap, r: 10.5, depth: 1, light: (x, y) => clamp((y - top) / (end - top)), page: [hero, h - foot - 4], scene: upright,
      cell: (i, a, b) => [left + i * w, Y(a), w, Y(b) - Y(a)], key: i => [left + i * w + gap[0] / 2, hero, w - gap[0], key, 15.6],
      hour: m => m === week.to ? [left - 4, Y(m) + 2, 13, 'right'] : [left - 4, Y(m) + row / 2 - s * 1.15 / 2 + 13 * CAP / 2, 13, 'right'], lead: (i, m) => [left + i * w, Y(m) + row / 2 - s * 1.15 / 2, left + (i + 1) * w, null] };
  }
  const h = H / (W / 1440), M = 40, key = 92, left = M + key + 12, w = (1440 - M - 14 - left) / rows, top = 88, row = 120, s = Math.min(28.5, w * .255), X = m => left + (m - week.from) / 50 * w, gap = [7, 7];
  return { k: W / 1440, w: 1440, h, M, s, gap, r: 17, depth: 1.5, wide: true, end: top + n * row, light: x => clamp((x - left) / (1440 - M - left)), page: [0, 1440], scene: across,
    cell: (i, a, b) => [X(a), top + i * row, X(b) - X(a), row], key: i => [M, top + i * row + gap[1] / 2, key, row - gap[1], 27],
    hour: m => m === week.to ? [1440 - M, top - 12, Math.min(20, w * .18), 'right'] : [X(m) + w / 2 - gap[0] / 2, top - 12, Math.min(20, w * .18), 'center'], lead: (i, m) => [X(m) + w / 2 - gap[0] / 2, top + i * row, null, top + (i + 1) * row] };
}

function draw(g, week, { W, H, size, type, art }) {
  const P = plan(size, week, type, W, H), { k, s, gap: [gx, gy], r, depth } = P, days = week.days; g.scale(k, k);
  const shade = (c, b, x, y) => { g.shadowColor = c; g.shadowBlur = b * k; g.shadowOffsetX = x * k; g.shadowOffsetY = y * k; }, clear = () => { g.shadowColor = 'transparent'; g.shadowBlur = g.shadowOffsetX = g.shadowOffsetY = 0; };
  // A word as wide as it likes, then with narrower letters, and only after that smaller.
  const word = (kind, t, x, y, z, w, fill, align = 'center') => { const q = WIDTHS.find(q => type[kind + q].width(t, z) <= w) || 62, f = type[kind + q]; f.text(g, t, x, y, f.fit(t, w, z), { fill, align, optical: true }); };

  steps(g, LIGHT.page, P.page[0] * k, P.page[1] * k, { side: P.wide, first: 0, last: P.wide ? W : H });
  P.scene(g, week, { art, type, P, CAP });

  // Hours, each with a hairline to the last class that starts then. It crosses open page only and stops at every tile.
  const busy = (i, m) => !!days[i]?.blocks.some(b => b.start <= m && b.end > m);
  for (let m = week.from; m <= week.to; m += 50) { const [x, y, z, align] = P.hour(m); type.time.text(g, time(m), x, y, z, { align, optical: true, fill: C.ink }); if (m === week.to) continue;
    days.forEach((d, i) => { if (busy(i, m) || !days.some((e, j) => j > i && e.blocks.some(b => b.start === m))) return; const [x1, y1, x2, y2] = P.lead(i, m), a = i && !busy(i - 1, m) ? 0 : 3.5 * depth, b = busy(i + 1, m) ? 3.5 * depth : 0, t = .5 * depth; g.fillStyle = mix(...LIGHT.hair, P.light(x1, y1)); x2 ? g.fillRect(x1 + a, y1 - t / 2, x2 - x1 - a - b, t) : g.fillRect(x1 - t / 2, y1 + a, t, y2 - y1 - a - b); }); }

  // Tiles. All the shadows first, so that no tile throws one over its neighbour.
  const tiles = days.map((d, i) => { const [x, y, w, h, z] = P.key(i); return { x, y, w, h, z, skin: 'lime', day: d }; });
  days.forEach((d, i) => d.blocks.forEach(b => { const [x, y, w, h] = P.cell(i, b.start, b.end); tiles.push({ x: x + (P.wide ? 0 : gx / 2), y: y + gy / 2, w: w - gx, h: h - gy, skin: b.lab ? 'dark' : 'pale', i, block: b }); }));
  for (const q of tiles) { q.path = box(q.x, q.y, q.w, q.h, r); const t = P.light(q.x + q.w / 2, q.y + q.h / 2); g.fillStyle = mix(...LIGHT[q.skin].low, t); for (const { colour, blur, x, y } of [LIGHT.soft, LIGHT.close]) { const at = ([a, b]) => (a + b * t) * depth; shade(mix(...colour, t), at(blur), at(x), at(y)); g.fill(q.path); } clear(); }
  for (const q of tiles) { const c = LIGHT[q.skin], a = P.light(q.x, q.y), b = P.light(q.x + q.w, q.y + q.h), none = s => s.replace(/[\d.]+\)$/, '0)');
    g.save(); g.clip(q.path); steps(g, [[0, mix(...c.top, P.wide ? (a + b) / 2 : a)], [1, mix(...c.low, P.wide ? (a + b) / 2 : b)]], q.y * k, (q.y + q.h) * k); const u = Math.min(q.w, q.h), e = P.wide ? g.createLinearGradient(q.x, q.y, q.x + u * .5, q.y + q.h) : g.createLinearGradient(q.x, q.y, q.x + u * .8, q.y + q.h); e.addColorStop(0, mix(...c.rim, a)); e.addColorStop(.3, none(mix(...c.rim, a))); e.addColorStop(.72, none(mix(...c.edge, b))); e.addColorStop(1, mix(...c.edge, b)); g.strokeStyle = e; g.lineWidth = 1.5 * depth; g.stroke(q.path); g.restore();
    if (q.day) word('name', q.day.short, q.x + q.w / 2, q.y + q.h / 2 + q.z * CAP / 2, q.z, q.w, C.ink); else klass(q.block, q); }

  // Name and room are the same size. A room of several words takes two smaller lines; a room or a choice still to come does too, more quietly.
  // Every stack sits in the true middle of its tile, measured from its first capital to its last baseline. Two hours without a lab
  // keep the lab's lines, and on its side the lab stands below its icon, so that the words of neighbours are always level.
  function klass(b, q) { const dark = q.skin === 'dark', ink = dark ? C.labWord : C.ink, [cx, cy, cw, ch] = P.cell(q.i, b.start, b.end), x = P.wide ? cx + cw / 2 - gx / 2 : q.x + q.w / 2, mid = cy + ch / 2, inner = (P.wide ? cw - gx : q.w) - 5.4 * depth, where = room(b), kind = dark ? 'lit' : 'room', quiet = b.room ? ink : dark ? '#cfcfca' : C.quiet, long = b.mins > 75, tag = dark ? (b.labName ? `${b.labName} lab` : 'Lab') : '', ic = icon(b);
    const side = P.wide && long, tight = !long && !P.wide, zT = P.wide ? s * .66 : 12.2, col = side ? Math.max(s * 1.6, tag ? type.name92.width(tag, zT) : 0) : 0, room1 = side ? inner - col - s * 1.05 : inner, slim = type[kind + 62], over = where.includes(' ') && slim.width(where, s) > room1, one = over && tight ? slim.fit(where, inner - 3, s) : 0, two = over && one < s * .63, less = two && tight, zN = less ? s * .83 : s, zR = two ? s * (less ? .68 : .78) : one || s, lines = two ? type[kind + 76].wrap(where, room1 - 2, zR) || slim.wrap(where, room1, zR) || [where] : [where], drop = lines.length > 1 ? zN * .36 + zR * CAP : s * 1.15, step = lines.length > 1 ? zR * (less ? 1 : 1.03) : 0;
    const draw = (x, y, z) => { g.save(); g.translate(x, y); g.scale(z / 24, z / 24); g.strokeStyle = g.fillStyle = dark ? C.lime : C.ink; g.lineWidth = STROKE; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(ic.line)); if (ic.dot) g.fill(new Path2D(ic.dot)); g.restore(); };
    const words = (x, y, w) => { word('name', label(b), x, y, zN, w, ink); lines.forEach((t, i) => word(kind, t, x, y + drop + i * step, zR, w, quiet)); if (tag && !side) word('name', tag, x, y + drop + step + s * .42 + zT * CAP, zT, w, C.lime); }, stack = zN * CAP + drop + step + (long ? s * .42 + zT * CAP : 0);
    if (!long) return words(x, mid - stack / 2 + zN * CAP, inner);
    if (side) { const z = s * 1.6, two = zN * CAP + drop + step, below = tag ? s * .3 + zT * CAP : 0, wide = Math.min(room1, Math.max(type.name92.width(label(b), zN), ...lines.map(t => type[kind + 92].width(t, zR)))), l = x - (col + s * .55 + wide) / 2, c = l + col / 2, y = mid - (z * .86 + below) / 2; draw(c - z / 2, y - z * .07, z); if (tag) word('name', tag, c, y + z * .86 + below, zT, col, C.lime); return words(l + col + s * .55 + wide / 2, mid - two / 2 + zN * CAP, room1); }
    const z = s * 1.32, head = z * .86 + s * .42, top = mid - (head + stack) / 2; draw(x - z / 2, top - z * .07, z); words(x, top + head + zN * CAP, inner); }
}

export default {
  id: 'campus', name: 'Campus', line: 'Your week on one page, from morning to sunset.', sizes: { phone: [1680, 3640], wide: [2880, 1800] }, editions: [{ id: 'light', name: 'Light', tone: '#fbf3e8' }], says: LABEL,
  type: Object.fromEntries([...['name', 'room', 'lit'].flatMap(n => WIDTHS.map(w => n + w)), 'time', 'line'].map(n => [n, `type/${n}.json`])),
  art: ({ week }) => pictures(week), draw,
};
