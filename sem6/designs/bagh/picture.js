// Two pictures at story size. 'week': the names of your classes on bare cloth, with the silk worked round them.
// 'cloth': your own cloth as it stands today, misses and all.
import { TERM, isoOf, clock } from '../../core/app.js';
import { ems, bound } from './week.js';
import { COLS, CW, DAYS, clothTime, garden } from './garden.js';
const INK = '#f3e6cf', SOFT = '#cfab8f';
export async function paint(kind, { table, plots, missed, t, createCloth }) {
  const W = 1080, H = 1920, gl = document.createElement('canvas'), cloth = createCloth(gl), out = Object.assign(document.createElement('canvas'), { width: W, height: H }), c = out.getContext('2d');
  const week = kind === 'week', first = plots.reduce((m, p) => Math.min(m, p.row), 11), last = plots.reduce((m, p) => Math.max(m, p.row + p.hours), 0), rows = last - first;
  const m = 84, x0 = week ? 158 : m, cw = (W - x0 - m) / COLS, top = week ? 330 : 300, rh = Math.min(128, (H - top - 210) / rows);
  await document.fonts.load('40px Gotu');
  c.fillStyle = '#3f181c'; c.fillRect(0, 0, W, H);
  {
    await cloth.begun;
    // For the week the lozenges stay bare and only the corners between them are sewn.
    cloth.plan(week ? garden(table, new Set()).map(p => ({ ...p, bare: true, rings: p.rings.map((r, i) => ({ ...r, start: i < p.before ? 1e8 : -9, end: i < p.before ? 1e8 + 1 : -8 })) })) : garden(table, missed));
    cloth.draw({ x: (W / 2 - x0) / (cw / CW), y: (first * rh - top + H / 2) / (cw / CW), z: cw / CW, cellH: rh / (cw / CW), time: clothTime(t), light: [-160, -420, .9], slant: [-.05, -.95], focus: [-1, 0, -2], pick: [-1, -1, 0], mark: [-1, -1, 0, 1], plan: week ? 0 : .5, dpr: 1, ss: 3 }, W, H);
    c.drawImage(gl, 0, 0); gl.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  const text = (s, x, y, size, color = INK, align = 'left', fit = 0) => { c.font = `${size}px Gotu`; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic'; if (fit) { const w = c.measureText(s).width; if (w > fit) c.font = `${size * fit / w}px Gotu`; } c.fillText(s, x, y); };
  c.letterSpacing = '-3px'; text(table.who.section, m - 6, 178, 120); c.letterSpacing = '0px';
  text(TERM.name, W - m, 132, 44, INK, 'right'); text(TERM.range, W - m, 178, 32, SOFT, 'right');
  DAYS.forEach((d, i) => text(d[0].toUpperCase() + d.slice(1, 3), x0 + (i + .5) * cw, top - 34, 34, SOFT, 'center'));
  if (week) for (let r = 0; r < rows; r++) text(clock(480 + (first + r) * 50).text, m - 6, top + (r + .5) * rh + 9, 26, SOFT);
  if (week) for (const p of plots) {
    const x = x0 + (p.col + .5) * cw, y = top + (p.row - first + p.hours / 2) * rh, b = p.block;
    const parts = b.room && ems(b.room) * 20 > cw * .5 ? bound(b.room).split(' ') : [b.room || ''], head = parts.pop(), two = parts.length; // a long room takes two lines, and the name moves up for it
    text(b.undecided ? b.short : b.tiny, x, y - (two ? 14 : 1), two ? 34 : 38, INK, 'center', cw * .62); if (two) text(parts.join(' '), x, y + 13, 23, SOFT, 'center', cw * .56); if (head) text(head, x, y + (two ? 36 : 30), two ? 23 : 27, SOFT, 'center', cw * .5);
  } else {
    const met = table.semester().filter(s => clothTime(t) >= plots.find(p => p.block === s.block).rings.find(r => r.key === s.key).end), held = met.filter(s => !missed.has(s.key)).length;
    text(held ? `${held} ${held === 1 ? 'class' : 'classes'}${met.length < table.semester().length ? ' so far' : ''}` : 'Ready for the first stitch', m, H - 96, 40, INK);
  }
  if (TERM.sample) text(TERM.sample.short, W - m, H - 96, 30, SOFT, 'right');
  return out;
}
