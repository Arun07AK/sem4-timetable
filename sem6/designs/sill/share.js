// Your week on the same wall, as a picture for the lock screen or the class group. 1080 by 1920.
import { TERM, clock, mondayOf, addDays, shareCanvas } from '../../core/app.js';
import { createWall } from './wall.js';
import { cut, insetOf, widthOf, FACE, WEIGHT, CAP } from './lettering.js';
import { lookAt } from './sky.js';

const W = 390, H = W * 16 / 9, K = 1080 / W, M = 26;
// The fullest kind of week there is, so that no holiday leaves a hole in a picture meant to last.
function plainWeek(T) {
  let best = null, most = -1;
  for (let d = mondayOf(TERM.teaching[0][0]); d <= TERM.teaching.at(-1)[1]; d = addDays(d, 7)) { const days = [0, 1, 2, 3, 4].map(i => T.day(addDays(d, i))), n = days.reduce((a, x) => a + x.blocks.length, 0); if (n > most) { most = n; best = days; } }
  return best;
}
export function drawWeek(T) {
  const out = document.createElement('canvas'); out.width = 1080; out.height = 1920; const g = out.getContext('2d'), look = lookAt(Date.UTC(2027, 1, 9, 5, 0), 10.5);
  const word = T.who.section, sill = 158, size = Math.min(96 / CAP, (W - 2 * M) / (widthOf(word, 100) / 100)), glass = document.createElement('canvas'); glass.width = 1080; glass.height = 1920;
  let wall = null; try { wall = createWall(glass); } catch { /* plain wall below */ }
  if (wall) {
    const c = cut(word, size, K), x = M - insetOf(word, size), r = [x + c.box.x, sill + c.box.y, c.box.w, c.box.h]; wall.addWord('w', c);
    wall.draw({ uPx: 1 / K, uPan: [310, 120], uA: r, uB: [0, 0, 1, 1], uAk: [1, 0], uBk: [0, 0], uSill: [sill + 400, W / 2, look.slope, 0], uLintel: [-200, 10], uShutter: [W * 3, 10], uSoft: [look.near, look.off, look.side], uScale: 1, uSun: look.sun, uSky: look.sky, uFar: look.far, uRake: look.rake, uThing: [0, 0, 1, 0] }, 'w', null);
    g.drawImage(glass, 0, 0); glass.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
  } else { g.fillStyle = '#93a0a9'; g.fillRect(0, 0, 1080, 1920); }
  g.scale(K, K); g.textBaseline = 'alphabetic';
  const text = (s, x, y, px, weight, tone = 1, align = 'left') => { g.font = `${weight} ${px}px ${FACE}`; g.fillStyle = `rgba(7,10,14,${.93 * tone})`; g.textAlign = align; g.fillText(s, x, y); };
  if (!wall) { g.fillStyle = '#f6eddb'; g.font = `${WEIGHT} ${size}px ${FACE}`; g.fillText(word, M, sill); }
  const days = plainWeek(T), all = days.flatMap(d => d.blocks), lo = Math.min(...all.map(b => b.start)), hi = Math.max(...all.map(b => b.end));
  const top = 236, left = M + 40, col = (W - M - left) / 5 + 2, per = Math.min((H - 50 - top) / (hi - lo), .92), y = m => top + (m - lo) * per;
  days.forEach((d, i) => {
    text(d.name.slice(0, 3), left + i * col, top - 22, 15, 620);
    for (const b of d.blocks) { text(b.undecided ? (b.elective === 'PE' ? 'El.-I' : 'Gen. El.') : b.tiny, left + i * col, y(b.start) + 11, b.tiny.length > 6 ? 13.5 : 15.5, 580); text(b.undecided ? '' : `${b.room || ''}${b.lab ? ' lab' : ''}`, left + i * col, y(b.start) + 24, 11.5, 520, .88); }
  });
  for (const m of [...new Set(all.map(b => b.start))]) text(clock(m).text, M, y(m) + 11, 12, 500, .86);
  text(TERM.sample ? `${TERM.name}, with sample classes` : TERM.name, M, H - 22, 12, 520, .88);
  return out;
}
export const sharePicture = T => shareCanvas(drawWeek(T), `${T.who.section} week.png`, '');
