// The week as one picture for a phone's story, 1080 by 1920: cards up on the wall, him underneath.
import { me, shareCanvas, mondayOf, clock, weekdayOf, formatDate, TERM, now } from '../../core/app.js';
import { planWeek } from './wall.js';
import { board } from './card.js';
import { letter, canDraw } from './letters.js';
import { shape, stroke, hash } from './ink.js';
import { makeBruno } from './bruno.js';
import { BASE_SKY } from './sky.js';

export async function drawWeek(iso) {
  await document.fonts.load('40px Caslon'); await document.fonts.load('italic 40px Caslon');
  const c = Object.assign(document.createElement('canvas'), { width: 1080, height: 1920 }), g = c.getContext('2d'), k = BASE_SKY, t = me(), monday = mondayOf(iso), floor = 1640;
  const put = (s, x = 0, y = 0) => { g.save(); g.translate(x, y); g.fillStyle = k[s.k] || s.k; g.fill(s.p); g.restore(); };
  const hand = (text, h, x, y, weight = .19) => { const r = letter(text, h, { weight }); g.save(); g.translate(x, y); g.fillStyle = k.ink; r.paths.forEach(d => g.fill(new Path2D(d))); g.restore(); return r.width; };
  const say = (text, size, x, y, { italic, align = 'left', colour = k.ink } = {}) => { g.font = `${italic ? 'italic ' : ''}${size}px Caslon, serif`; g.textAlign = align; g.fillStyle = colour; g.fillText(text, x, y); };
  g.fillStyle = k.field; g.fillRect(0, 0, 1080, 1920);
  hand(t.who.section, 104, 74, 138); say(TERM.name, 40, 76, 316);
  const plan = planWeek(monday, { w: 944, h: 1030, axis: 104, gap: 14, head: 64, wide: true, slot: 112 }), X = 68, Y = 372, end = plan.days.at(-1).iso;
  say(`${Number(monday.slice(8))} ${monday.slice(5, 7) === end.slice(5, 7) ? '' : formatDate(monday, { month: 'long' }) + ' '}to ${formatDate(end)}`, 40, 1008, 316, { align: 'right' });
  [...new Set(plan.cards.map(c => c.b.start))].forEach(m => say(clock(m).text, 27, X, Y + plan.y(m) + 29));
  plan.days.forEach((d, i) => { say(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][weekdayOf(d.iso)], 36, X + plan.x(i), Y + 32); if (!d.blocks.length) wrap(g, d.label, plan.w, 30).forEach((l, j) => say(l, 30, X + plan.x(i), Y + 100 + j * 38, { italic: true })); });
  for (const q of plan.cards) {
    const x = X + q.x, y = Y + q.y, h = q.h, edge = board(q.key, q.w, h), pad = 16, text = q.b.undecided ? '?' : q.b.room;
    put(shape('card', edge), x, y); put(stroke('ink', edge, 4, { seed: hash(q.key), life: .7 }), x, y);
    const size = Math.min(38, h * .37), top = h < 100 ? h * .13 : 18; let w = 0; if (text && canDraw(text)) { const r = letter(text, size, { weight: .2 }), f = Math.min(1, (q.w - pad * 2) / r.width); w = hand(text, size * f, x + pad, y + top, .2); }
    g.font = '27px Caslon'; const fits = n => g.measureText(n).width < q.w - pad * 1.6, b = q.b, one = (b.lab ? [b.short + ' lab', b.tiny + ' lab'] : [b.short, b.tiny]).find(fits), lines = b.undecided ? ['Pick one'] : text && !canDraw(text) ? [text] : one && (h < 100 || one !== b.tiny + ' lab') ? [one] : b.lab ? [fits(b.short) ? b.short : b.tiny, 'lab'] : [b.tiny]; lines.forEach((n, k) => say(n, 27, x + pad, y + top + size + 28 + k * 31));
  }
  const s = 2.35, w = 6.4, b = makeBruno()({ s, w, x: 540, y: floor + 246 * s, from: null, to: null, fy: -7, brow: 1.5, left: { x: 540 - 80 * s, y: floor, deg: 90, grip: 'edge', reach: 300 }, right: { x: 540 + 80 * s, y: floor, deg: 90, grip: 'edge', reach: 300 } });
  b.back.forEach(q => put(q, b.x, b.y)); g.fillStyle = k.field; g.fillRect(0, floor, 1080, 300);
  put(stroke('ink', [['M', -20, floor], ['L', 1100, floor]], w, { seed: 7919 })); b.front.forEach(q => put(q, b.x, b.y));
  const n = plan.cards.length; say(n ? `“${n} cards. I carry them all.”` : '“Nothing to carry this week.”', 46, 540, floor + 132, { italic: true, align: 'center' });
  if (TERM.sample) say(TERM.sample.short, 30, 540, floor + 184, { align: 'center' });
  return c;
}
function wrap(g, text, w, size) { g.font = `italic ${size}px Caslon`; const out = []; let l = ''; for (const word of text.split(' ')) { if (l && g.measureText(l + ' ' + word).width > w) { out.push(l); l = word; } else l = l ? l + ' ' + word : word; } return [...out, l]; }
export async function savePicture(iso) { return shareCanvas(await drawWeek(iso), `${me().who.section}-week.png`); }
