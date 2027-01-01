// The week as a picture for a story or a lock screen: the same sheets, drawn by the same hand, 1080 by 1920.
import { me, store, shareCanvas, SLOT_START, mondayOf, addDays, weekdayOf, TERM } from '../../core/app.js';
import { put, widthOf, figures, figureWidth, CAP } from './type.js';
import { INKS } from './inks.js';
import { formatDate, LETTERS, time } from './days.js';
import { lastMinute } from './people.js';

export function drawPicture(t) {
  const table = me(), ink = INKS[store.get('ink', 'petrol')], iso = new Date(t + 198e5).toISOString().slice(0, 10), first = TERM.teaching[0][0], base = iso < first ? first : iso;
  let mon = mondayOf(weekdayOf(base) % 6 ? base : addDays(base, 2)); if (!table.week(mon).some(d => d.blocks.length)) mon = mondayOf(table.nextDay(mon)?.iso || first);
  const days = table.week(mon).filter(d => weekdayOf(d.iso) % 6 || d.blocks.length).filter(d => weekdayOf(d.iso)), cv = Object.assign(document.createElement('canvas'), { width: 1080, height: 1920 }), c = cv.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, 1080, 1920); const M = 64, n = days.length, gap = 14, w = (1080 - 2 * M - gap * (n - 1)) / n, top = 470, range = lastMinute([table]) - SLOT_START, s = (1690 - top) / range;
  c.fillStyle = ink.text; put(c, table.who.section, M - 8, 292, 150, 170, { track: -.045 });
  const a = mon, b = days.at(-1).iso, same = a.slice(0, 7) === b.slice(0, 7); put(c, `${formatDate(a, same ? { day: 'numeric' } : { day: 'numeric', month: 'short' })} to ${formatDate(b)}`, 1080 - M, 292, 38, 400, { align: 'right' });
  days.forEach((d, i) => {
    const x = M + i * (w + gap); c.fillStyle = ink.text; put(c, LETTERS[(weekdayOf(d.iso) + 6) % 7], x, top - 32, 34, 500);
    if (!d.blocks.length) { let y = top + 30, l = ''; for (const word of (d.label || '').split(' ')) { const n = l ? l + ' ' + word : word; if (l && widthOf(n, 27, 500) > w) { put(c, l, x, y, 27, 500); y += 36; l = word; } else l = n; } put(c, l, x, y, 27, 500); }
    for (const q of d.blocks) {
      const y = Math.round(top + (q.start - SLOT_START) * s), h = Math.round((q.end - q.start) * s); c.fillStyle = ink.ink; c.strokeStyle = ink.ink; c.lineWidth = 3;
      if (q.undecided) c.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3); else c.fillRect(x, y, w, h);
      c.fillStyle = q.undecided ? ink.text : '#fff'; const room = q.undecided ? 'Elective' : q.room || 'No room'; let fs = 38; while (widthOf(room, fs, 500, -.018) > w - 24) fs--; put(c, room, x + 14, y + 16 + fs * CAP, fs, 500, { track: -.018 }); if (h > 72) { const by = y + 16 + fs * CAP + 36, at = time(q.start); put(c, q.undecided ? '' : q.tiny, x + 14, by, 25, 500); if (q.undecided || widthOf(q.tiny, 25, 500) + widthOf(at, 25, 500) < w - 36) put(c, at, x + w - 14, by, 25, 500, { align: 'right' }); }
    }
    c.fillStyle = ink.ink; for (const g of d.gaps) { const f = g.mins < 60 ? String(g.mins) : `${Math.floor(g.mins / 60)}h${g.mins % 60 ? ' ' + String(g.mins % 60).padStart(2, '0') : ''}`, ht = g.mins * s, size = Math.min(104, ht * .74, (w - 4) / figureWidth(f, 190)); figures(c, f, x, top + (g.start - SLOT_START) * s + ht / 2 + size * CAP / 2, size, 190); }
    const end = d.end; if (end) { c.fillStyle = ink.text; put(c, `Free ${time(end)}`, x, top + (end - SLOT_START) * s + 42, 27, 500); }
  });
  c.fillStyle = ink.text; put(c, TERM.name + (TERM.sample ? ', sample classes' : ''), M, 1920 - 96, 30, 500); return cv;
}
export const sharePicture = t => shareCanvas(drawPicture(t), `${me().who.section}-week.png`);
