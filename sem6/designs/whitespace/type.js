// Type on a canvas, set the way it would be on paper: tracking by size, kerned pairs, and large figures lined up with
// the margin by their ink, not by the empty space a font puts beside them.
const FACE = 'Commissioner', cache = new Map();
let probe;
function glyph(s, w) {
  const k = s + w; let g = cache.get(k); if (g) return g;
  probe ||= document.createElement('canvas').getContext('2d'); probe.font = `${w} 1000px ${FACE}`;
  const m = probe.measureText(s); g = { w: m.width / 1000, l: -m.actualBoundingBoxLeft / 1000, r: m.actualBoundingBoxRight / 1000 }; cache.set(k, g); return g;
}
export const forget = () => cache.clear();
// Rounded so that a weight in motion costs a dozen measurements, not a hundred.
const wt = w => Math.min(700, Math.round(w / 10) * 10);
export const widthOf = (s, size, w, track = 0) => (glyph(s, wt(w)).w + track * s.length) * size;
export function fit(s, size, w, room, track = 0) { const n = widthOf(s, size, w, track); return n <= room ? s : null; }

// Small and middling type. y is the baseline.
export function put(c, s, x, y, size, w, { align = 'left', track = size > 30 ? -.018 : size > 22 ? -.01 : 0 } = {}) {
  if (!s) return; const width = widthOf(s, size, w, track);
  c.font = `${wt(w)} ${size.toFixed(2)}px ${FACE}`; if ('letterSpacing' in c) c.letterSpacing = `${(track * size).toFixed(2)}px`;
  const g = glyph(s[0], wt(w)), e = glyph(s.at(-1), wt(w)); // flush by the ink of the letters, not by the space around them
  c.textAlign = 'left'; c.fillText(s, align === 'right' ? x - width + (track + e.w - e.r) * size : align === 'center' ? x - width / 2 : x - g.l * size, y);
}
// Figures. '35', '1h 40'. Returned width is from ink to ink.
const SPACE = .17, TIGHT = -.045;
export function figureWidth(s, w) { // at size 1
  w = wt(w); const cs = [...s]; let x = 0;
  cs.forEach((ch, i) => { if (ch === ' ') { x += SPACE; return; } const g = glyph(ch, w); x += g.w + TIGHT + (i && cs[i - 1] !== ' ' ? kern(cs[i - 1], ch, w) : 0); });
  const first = glyph(cs[0], w), last = glyph(cs.at(-1), w); return x - TIGHT - first.l - (last.w - last.r);
}
const kern = (a, b, w) => glyph(a + b, w).w - glyph(a, w).w - glyph(b, w).w;
export function figures(c, s, x, y, size, w, align = 'left') {
  w = wt(w); c.font = `${w} ${size.toFixed(2)}px ${FACE}`; if ('letterSpacing' in c) c.letterSpacing = '0px'; c.textAlign = 'left';
  const cs = [...s]; if (align === 'center') x -= figureWidth(s, w) * size / 2; if (align === 'right') x -= figureWidth(s, w) * size;
  let at = x - glyph(cs[0], w).l * size;
  cs.forEach((ch, i) => { if (ch === ' ') { at += SPACE * size; return; } if (i && cs[i - 1] !== ' ') at += kern(cs[i - 1], ch, w) * size; c.fillText(ch, at, y); at += (glyph(ch, w).w + TIGHT) * size; });
}
export const CAP = .713;
