// The week as a picture for a story, 1080 by 1920: the same six leaves, pinned under the same strip of tin.
import { shareCanvas, addDays, formatDate, TERM } from '../../core/app.js';
import { createPaper } from './paper.js';
import { flatPaper } from './flat.js';
import { typesetSmall } from './sheet.js';
import { shadow } from './block.js';
import { leafFor, pageOf, isDate, BOOK } from './words.js';
import { lightAt, css, readable } from './light.js';
import { momentOf } from '../../core/app.js';

export function weekRange(monday) { const end = addDays(monday, 5), a = formatDate(monday, { month: 'long' }), b = formatDate(end, { month: 'long' }); return a === b ? `${+monday.slice(8)} to ${+end.slice(8)} ${b}` : `${formatDate(monday)} to ${formatDate(end)}`; }
export function drawWeek(table, t, monday) {
  const W = 540, H = 960, d = 2, gl = document.createElement('canvas'), P = createPaper(gl) || flatPaper(gl), L = lightAt(momentOf(monday, 660)), tmp = document.createElement('canvas'); P.resize(W, H, d); P.begin();
  const x0 = 36, y0 = 118, gap = 16, w = (W - 2 * x0 - gap) / 2, h = (H - y0 - 84 - 2 * gap) / 3, never = { ...t, iso: '2000-01-01' }, sh = P.texture(shadow(w, h, 30, 11, 7, .3, 1)), rows = Math.max(6, ...Array.from({ length: 6 }, (_, i) => table.day(addDays(monday, i)).blocks.length));
  for (let i = 0; i < 6; i++) { const p = pageOf(addDays(monday, i)); if (!isDate(p)) continue; const r = [x0 + (i % 2) * (w + gap), y0 + Math.floor(i / 2) * (h + gap), w, h]; typesetSmall(tmp, leafFor(table, p, never), w, h, d, rows); const tex = P.texture(tmp); P.pic(sh, [r[0] - 30, r[1] - 30, w + 60, h + 60], { z: i }); P.leaf({ print: tex, rect: r, bend: null, move: [0, 0, 0, i + .5], light: L }); }
  const out = Object.assign(document.createElement('canvas'), { width: W * d, height: H * d }), c = out.getContext('2d'); c.fillStyle = css(L.board); c.fillRect(0, 0, out.width, out.height); c.drawImage(gl, 0, 0); c.scale(d, d); c.fillStyle = css(readable(L)); c.textBaseline = 'alphabetic';
  c.font = '44px Rozha'; c.fillText(table.who.section, x0, 84); c.font = '500 20px Anek'; c.textAlign = 'right'; c.fillText(TERM.name, W - x0, 58); c.fillText(weekRange(monday), W - x0, 84);
  if (TERM.sample) { c.textAlign = 'left'; c.font = '400 17px Anek'; c.fillText(`${TERM.sample.short} until ${TERM.name}’s are out`, x0, H - 42); }
  P.gl?.getExtension('WEBGL_lose_context')?.loseContext(); return out;
}
export const shareWeek = (table, t, monday) => shareCanvas(drawWeek(table, t, monday), `${table.who.section}-${monday}.png`);
