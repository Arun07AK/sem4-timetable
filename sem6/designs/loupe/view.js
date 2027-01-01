// Paints one box of the week. Nothing here knows about fingers or clocks.
import { fill, lines } from './letters.js';
import { value } from '../../core/motion.js';
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a, b, k) => a + (b - a) * k;
export const FACE = 'Anek, system-ui, sans-serif', HEAVY = 0.3;
const font = (ctx, size, weight) => { ctx.font = `${weight} ${size}px ${FACE}`; };
export function write(ctx, s, x, y, size, { weight = 500, align = 'left', alpha = 1 } = {}) {
  if (alpha <= 0.01 || !s) return; font(ctx, size, weight); ctx.textAlign = align; const a = ctx.globalAlpha; ctx.globalAlpha = a * alpha; ctx.fillText(s, x, y); ctx.globalAlpha = a;
}
const wide = (ctx, s, size, weight) => { font(ctx, size, weight); return ctx.measureText(s).width; };
const cache = new Map();
function wrap(ctx, s, size, max) {
  const key = `${s}|${size}|${Math.round(max)}`; if (cache.has(key)) return cache.get(key);
  const out = []; let l = ''; for (const q of s.split(' ')) { if (l && wide(ctx, l + ' ' + q, size, 500) > max) { out.push(l); l = q; } else l = l ? l + ' ' + q : q; }
  out.push(l); if (cache.size > 400) cache.clear(); cache.set(key, out); return out;
}
// Each box remembers how its code is broken into lines, and moves the letters over when its shape asks for another way.
function arrange(b, s, w, h, whole) {
  const a = (b.set ||= {}), key = s === b.code ? 'code' : 'big', q = (a[key] ||= { n: 0, from: 0, k: value(1, 0.01) }), n = lines(s, w, h, q.n, whole);
  if (b.still) { q.n = n; q.from = 0; } else if (n !== q.n) { q.from = q.n; q.n = n; if (q.from) { q.k.set(0); q.k.to(1, { duration: 320 }); } }
  return { n, from: q.from, k: q.k.x };
}
// What a box says at rest, from the size it will have there, so nothing ever stops halfway between two forms.
export const formOf = (w, h, k) => { const open = w >= 120, tall = open && h >= 92 * k; return { open: +open, tall: +tall, roomy: +(tall && h >= 150 * k) }; };
// The smaller the box, the less it says: a code; then a code, a room and a time; then the room as large as it will go
// with the name and the minutes under it. In between, the letters themselves travel.
// b: { code, big, title, short, time }, say() gives the two halves of the last line. k: size of the text, 1 on a phone.
// tone(x) is a colour x of the way from paper to ink, heat how much of it this box gets. Fading is always done with the
// colour and never with transparency, so crossing strokes don't show.
export function cell(g, ctx, b, x, y, w, h, { say, k = 1, room = 0, tone, heat = 1, form } = {}) {
  if (w < 3 || h < 2.5) return;
  const open = form.open.x * smooth(50, 110, w), tall = form.tall.x * open * smooth(30 * k, 84 * k, h), roomy = form.roomy.x * smooth(90 * k, 140 * k, h), o = b.sure ? 1 : open, t = b.sure ? 1 : tall, // sure: it's the answer, so it is the room from the first frame
     px = lerp(Math.min(4, w * 0.1), 7, open), ix = x + px, iw = w - 2 * px, ink = a => { g.ink = tone(heat * a); };
  const size = 19 * k, line = 21 * k, title = tall > 0 && b.title ? wrap(ctx, b.told || b.title, size, Math.max(iw, form.w - 14)) : [];
  const foot = tall * (lerp(25 * k, line * title.length + 29 * k, roomy) + room), iy = y + lerp(Math.min(5, h * 0.1), 6, tall), ih = Math.max(2, y + h - foot - lerp(Math.min(5, h * 0.1), 8 * k, tall) - iy);
  const split = b.code ? (b.big ? lerp(1, b.time ? 0.34 : 0.45, o) * (1 - t) : 1) : 0, last = b.big && b.time ? 0.24 * o * (1 - t) : 0, gap = Math.min(18, 8 + Math.max(0, h - 30) * 0.12) * o * (1 - t);
  if (b.code && split > 0.02) { const a = b.big ? 1 - smooth(0.1, 0.6, t) : 1, cw = iw * split - (b.big ? gap / 2 : 0); if (a > 0.01) { ink(a); fill(g, b.code, ix, iy, cw, ih, HEAVY, arrange(b, b.code, cw, ih)); } }
  if (b.big && o > 0.1) { const a = smooth(0.25, 0.8, o), x0 = ix + iw * split + (b.code ? gap / 2 : 0), x1 = ix + iw * (1 - last) - (last ? gap / 2 : 0); if (a > 0.01) { ink(a); fill(g, b.big, x0, iy, x1 - x0, ih, HEAVY, { ...(b.words ? arrange(b, b.big, x1 - x0, ih, true) : { n: 1 }), gapY: lerp(3, 6, tall) }); } }
  if (last > 0.01) { const a = 0.52 * smooth(0.4, 1, o) * (1 - smooth(0, 0.5, t)); if (a > 0.01) { ink(a); fill(g, b.time, ix + iw * (1 - last) + gap / 2, iy, iw * last - gap / 2, ih, HEAVY, { n: 1 }); } }
  if (tall > 0.4) {
    const [left, right] = say(), a = smooth(0.5, 1, tall), base = y + h - 8 * k - room * tall, small = 16 * k, r = smooth(0.45, 1, roomy); ctx.fillStyle = `rgb(${tone(heat).map(v => Math.round(v * 255)).join(' ')})`;
    title.forEach((l, i) => write(ctx, l, ix, base - 25 * k - line * (title.length - 1 - i), size, { alpha: a * r }));
    write(ctx, left, ix, base, small, { weight: 400, alpha: a * (b.title ? r : 1) });
    if (b.title) { const free = iw - wide(ctx, right, size, 500) - 12; write(ctx, [b.title, b.short, b.code].find(s => s && wide(ctx, s, small, 500) <= free) || '', ix, base, small, { alpha: a * (1 - smooth(0, 0.5, roomy)) }); }
    write(ctx, right, ix + iw, base, size, { weight: 500, align: 'right', alpha: a });
  }
}
