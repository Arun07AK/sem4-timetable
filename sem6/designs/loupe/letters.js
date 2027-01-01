// An alphabet with no fixed proportions. Every letter is built inside whatever box it is given:
// stems keep one thickness, curves keep one corner, and only the distances between them stretch.
// A font's width axis runs out long before a timetable cell does.

// Letters draw in a box of w by h, with vertical stems v thick and horizontal bars b thick.
const WIDE = { M: 1.38, W: 1.45, 1: 0.62, I: 0.34, L: 0.84, T: 0.94, F: 0.88, E: 0.9, J: 0.86, ':': 0.36, '–': 0.7, '-': 0.5, ' ': 0.36, '.': 0.34, "’": 0.34 };

// Parts may overlap freely: each one is printed on its own. g is a press (see press.js).
function pen(g, x, y, w, h, v, b) {
  const R = Math.min(w / 2, h / 2, v * 1.35), r = Math.max(0, R - Math.min(v, b) * 0.92); // outer and inner corner
  const p = {
    r, // inner corner
    rect: (x0, y0, x1, y1) => g.rect(x + x0, y + y0, x + x1, y + y1),
    stem: (x0, y0 = 0, y1 = h) => p.rect(x0, y0, x0 + v, y1),
    bar: (y0, x0 = 0, x1 = w) => p.rect(x0, y0, x1, y0 + b),
    // A diagonal with level ends, as thick across as a stem.
    slash: (x0, y0, x1, y1, k = 1) => g.slash(x + x0, y + y0, x + x1, y + y1, Math.min(Math.abs(x1 - x0) + v, v * k * Math.hypot(1, (x1 - x0) / (y1 - y0)))),
    flag: (x0, y0, x1, y1, t) => g.flag(x + x0, y + y0, x + x1, y + y1, t),
    // A loop between x0..x1 and y0..y1. Corners from the top left, clockwise; 0 is square. open: 'top' or 'bottom' leaves that side out.
    bowl: (x0, y0, x1, y1, tl = 1, tr = 1, br = 1, bl = 1, open, cut) => {
      const O = Math.min(R, (x1 - x0) / 2, open ? 1e9 : (y1 - y0) / 2), iy0 = open === 'top' ? y0 - 1 : y0 + b, iy1 = open === 'bottom' ? y1 + 1 : y1 - b, iw = x1 - x0 - 2 * v, ih = iy1 - iy0, hollow = iw > 0.3 && ih > 0.3;
      g.ring([x + x0, y + y0, x + x1, y + y1], [tl, tr, br, bl], O, hollow && [x + x0 + v, y + iy0, x + x1 - v, y + iy1], hollow ? Math.min(r, iw / 2, open ? 1e9 : ih / 2) : 0, cut);
    },
    // A loop with a window cut in one side, which is how C, S, 2, 3, 5, 6 and 9 open up while their curves stay whole.
    loop: (y0, y1, side, from, to, wide = Math.max(v, R), corners = [1, 1, 1, 1], open) => p.bowl(0, y0, w, y1, ...corners, open, side === 'left' ? [x - 1, y + from, x + wide, y + to] : [x + w - wide, y + from, x + w + 1, y + to]),
  };
  return p;
}

// Each letter: (pen, w, h, v, b). mid is where a waist bar starts.
const waist = (h, b, f = 0.5) => (h - b) * f;
const GLYPHS = {
  A: (p, w, h, v, b) => { p.bowl(0, 0, w, h, 1, 1, 0, 0, 'bottom'); p.bar(waist(h, b, 0.62), v * 0.9, w - v * 0.9); },
  B: (p, w, h, v, b) => { const m = waist(h, b, 0.48); p.bowl(0, 0, w * 0.96, m + b, 0, 1, 1, 0); p.bowl(0, m, w, h, 0, 1, 1, 0); },
  C: (p, w, h, v, b) => { const e = Math.min(h * 0.35, b + v * 0.95); p.loop(0, h, 'right', e, h - e); },
  D: (p, w, h) => p.bowl(0, 0, w, h, 0, 1, 1, 0),
  E: (p, w, h, v, b) => { p.stem(0); p.bar(0); p.bar(waist(h, b, 0.48), 0, w * 0.92); p.bar(h - b); },
  F: (p, w, h, v, b) => { p.stem(0); p.bar(0); p.bar(waist(h, b, 0.5), 0, w * 0.92); },
  G: (p, w, h, v, b) => { const m = h * 0.49; p.loop(0, h, 'right', Math.min(h * 0.32, b + v * 0.8), m); p.bar(m, w * 0.5, w - v * 0.5); },
  H: (p, w, h, v, b) => { p.stem(0); p.stem(w - v); p.bar(waist(h, b), v * 0.9, w - v * 0.9); },
  I: (p, w, h, v) => p.stem((w - v) / 2),
  J: (p, w, h, v, b) => { p.loop(h * 0.3, h, 'left', 0, h - Math.min(h * 0.36, b + v), v + 0.5, [0, 0, 1, 1], 'top'); p.stem(w - v, 0, h * 0.5); },
  K: (p, w, h, v) => { p.stem(0); p.slash(w - v * 0.56, 0, v * 1.2, h * 0.56); p.slash(w * 0.44 + v * 0.2, h * 0.38, w - v * 0.56, h); },
  L: (p, w, h, v, b) => { p.stem(0); p.bar(h - b); },
  M: (p, w, h, v) => { p.stem(0); p.stem(w - v); p.slash(v * 0.5, 0, w / 2, h * 0.72, 0.92); p.slash(w - v * 0.5, 0, w / 2, h * 0.72, 0.92); },
  N: (p, w, h, v) => { p.stem(0); p.stem(w - v); p.slash(v * 0.56, 0, w - v * 0.56, h); },
  O: (p, w, h) => p.bowl(0, 0, w, h),
  P: (p, w, h, v, b) => { p.stem(0); p.bowl(0, 0, w, waist(h, b, 0.56) + b, 0, 1, 1, 0); },
  Q: (p, w, h, v) => { p.bowl(0, 0, w, h); p.slash(w * 0.56, h * 0.66, w - v * 0.4, h); },
  R: (p, w, h, v, b) => { const m = waist(h, b, 0.52); p.stem(0); p.bowl(0, 0, w * 0.98, m + b, 0, 1, 1, 0); p.slash(w * 0.52, m + b * 0.5, w - v * 0.55, h); },
  S: (p, w, h, v, b) => { const m = waist(h, b, 0.49), e = b + (m - b) * 0.56, f = h - b - (h - b - m - b) * 0.56; p.loop(0, m + b, 'right', e, m + b + 1); p.loop(m, h, 'left', m - 1, f); },
  T: (p, w, h, v, b) => { p.bar(0); p.stem((w - v) / 2); },
  U: (p, w, h) => p.bowl(0, 0, w, h, 0, 0, 1, 1, 'top'),
  V: (p, w, h, v) => { p.slash(v * 0.55, 0, w / 2, h); p.slash(w - v * 0.55, 0, w / 2, h); },
  W: (p, w, h, v) => { p.slash(v * 0.52, 0, w * 0.28, h, 0.94); p.slash(w / 2, h * 0.12, w * 0.28, h, 0.94); p.slash(w / 2, h * 0.12, w * 0.72, h, 0.94); p.slash(w - v * 0.52, 0, w * 0.72, h, 0.94); },
  X: (p, w, h, v) => { p.slash(v * 0.56, 0, w - v * 0.56, h); p.slash(w - v * 0.56, 0, v * 0.56, h); },
  Y: (p, w, h, v) => { p.slash(v * 0.55, 0, w / 2, h * 0.56); p.slash(w - v * 0.55, 0, w / 2, h * 0.56); p.stem((w - v) / 2, h * 0.5); },
  Z: (p, w, h, v, b) => { p.bar(0); p.bar(h - b); p.slash(w - v * 0.6, b * 0.9, v * 0.6, h - b * 0.9); },
  0: (p, w, h) => p.bowl(0, 0, w, h),
  1: (p, w, h, v, b) => { p.stem(w - v); p.flag(0, b * 0.55 + Math.min(h * 0.12, v * 0.5), w - v * 0.9, b * 0.55, b * 1.1); },
  2: (p, w, h, v, b) => { const m = waist(h, b, 0.5); p.loop(0, m + b, 'left', b + (m - b) * 0.6, m + b + 1); p.loop(m, h, 'right', m - 1, h - b, undefined, [1, 1, 0, 0]); p.bar(h - b); },
  3: (p, w, h, v, b) => { const m = waist(h, b, 0.48); p.loop(0, m + b, 'left', b + (m - b) * 0.56, m + b + 1, Math.max(w * 0.34, v + p.r + 0.5)); p.loop(m, h, 'left', m - 1, h - b - (h - b - m - b) * 0.56, Math.max(w * 0.34, v + p.r + 0.5)); },
  4: (p, w, h, v, b) => { const y = waist(h, b, 0.72), s = w - v * 1.36; p.stem(s); p.bar(y); p.slash(s + v * 0.3, 0, v * 0.52, y + b * 0.4, 0.9); },
  5: (p, w, h, v, b) => { const m = waist(h, b, 0.42); p.bar(0); p.stem(0, 0, m + b); p.bar(m, 0, Math.min(w - v, w * 0.6)); p.loop(m, h, 'left', m - 1, h - b - (h - b - m - b) * 0.56); },
  6: (p, w, h, v, b) => { const m = waist(h, b, 0.44); p.loop(0, h, 'right', b + (m - b) * 0.58, h * 0.72, v + 2); p.bowl(0, m, w, h, 0, 1, 1, 1); },
  7: (p, w, h, v, b) => { p.bar(0); p.slash(w - v * 0.6, b * 0.5, w * 0.34, h); },
  8: (p, w, h, v, b) => { const m = waist(h, b, 0.48); p.bowl(w * 0.03, 0, w * 0.97, m + b); p.bowl(0, m, w, h); },
  9: (p, w, h, v, b) => { const m = waist(h, b, 0.56); p.loop(0, h, 'left', h * 0.28, h - b - (h - b - m - b) * 0.58, v + 2); p.bowl(0, 0, w, m + b, 1, 1, 0, 1); },
  ':': (p, w, h, v, b) => { const q = (w - v) / 2; p.rect(q, h * 0.3 - b / 2, q + v, h * 0.3 + b / 2); p.rect(q, h * 0.74 - b / 2, q + v, h * 0.74 + b / 2); },
  '–': (p, w, h, v, b) => p.bar(waist(h, b)),
  '-': (p, w, h, v, b) => p.bar(waist(h, b)),
  '.': (p, w, h, v, b) => p.rect((w - v) / 2, h - b, (w + v) / 2, h),
  '’': (p, w, h, v, b) => p.rect((w - v) / 2, 0, (w + v) / 2, b * 1.5),
  '&': (p, w, h, v, b) => { const m = waist(h, b, 0.46); p.bowl(w * 0.06, 0, w * 0.8, m + b); p.bowl(0, m, w * 0.86, h); p.slash(w * 0.5, h * 0.5, w - v * 0.5, h); },
  '?': (p, w, h, v, b) => { const m = waist(h, b, 0.44); p.loop(0, m + b, 'left', b + (m - b) * 0.6, m + b + 1); p.rect((w - v) / 2, m, (w + v) / 2, h * 0.7); p.rect((w - v) / 2, h - b, (w + v) / 2, h); },
  ' ': () => {},
};
export const has = s => [...s].every(c => GLYPHS[c]);

// How much of the length the letters themselves take, for working out a comfortable width.
const weightOf = s => [...s].reduce((n, c) => n + (WIDE[c] || 1), 0);
export const naturalWidth = (s, h, squeeze = 0.56) => h * squeeze * (weightOf(s) + (s.length - 1) * 0.1);

const layouts = new Map();
// The letters of s on n lines in a box of w by h. Words break at spaces first, then evenly. A letter never gets wider than it is tall.
function lay(s, w, h, n, heavy, gapY) {
  const key = s + n; let lines = layouts.get(key);
  if (!lines) {
    const words = s.split(' ');
    if (n === 1) lines = [s];
    else if (words.length >= n) { lines = []; const per = s.length / n; let cur = ''; words.forEach((q, i) => { if (cur && cur.length + q.length / 2 > per && lines.length < n - 1) { lines.push(cur); cur = q; } else cur = cur ? cur + ' ' + q : q; }); lines.push(cur); }
    else { const t = s.replaceAll(' ', ''), per = Math.ceil(t.length / n); lines = Array.from({ length: Math.ceil(t.length / per) }, (_, i) => t.slice(i * per, i * per + per)); }
    layouts.set(key, lines);
  }
  const lh = (h - gapY * (lines.length - 1)) / lines.length, out = [];
  lines.forEach((l, i) => {
    const alone = l.length === 1 && WIDE[l] < 0.7, sum = alone ? 1 : weightOf(l), unit = Math.min(w / (sum + (l.length - 1) * 0.1), lh * 1.04), room = Math.min(w, unit * (sum + (l.length - 1) * 0.1)), gap = unit * 0.1 + Math.min(1.2, w * 0.01), letter = (room - gap * (l.length - 1)) / sum, v = Math.min(letter * heavy, lh * 0.3), b = Math.min(v * 0.9, lh * 0.215);
    let x = 0; for (const c of l) { const cw = letter * (WIDE[c] || 1); if (c !== ' ') out.push({ c, x, y: i * (lh + gapY), w: cw, h: lh, v: Math.min(v, cw), b }); x += cw + gap; }
  });
  return out;
}
// The number of lines that suits the shape of a box. A break inside a word costs a little, and so does changing your mind.
export function lines(s, w, h, now = 0, whole = false) {
  const words = s.split(' ').length, cost = n => { const per = s.length / n, tall = (h / n) / (w / per); return Math.abs(Math.log(tall / 1.5)) + (n > words ? 0.34 * Math.min(2, n - words) + (s.length < 4 ? 0.3 : 0) : n > 1 ? 0.05 : 0) - (n === now ? 0.22 : 0); };
  let best = 1, least = Infinity; for (let n = 1; n <= Math.min(whole ? words : s.length, 12); n++) { const c = cost(n); if (c < least) { least = c; best = n; } } return best;
}
// Fills the box x, y, w, h with s on n lines. heavy sets how black it is. With `from`, the letters are on their way from
// that many lines to n, and k says how far along.
export function fill(g, s, x, y, w, h, heavy = 0.36, { n = 0, from = 0, k = 1, gapY = 2.5 } = {}) {
  if (w < 1.5 || h < 1.5 || !s) return;
  const A = lay(s, w, h, n || lines(s, w, h), heavy, gapY), B = k < 1 && from ? lay(s, w, h, from, heavy, gapY) : null, moving = B && B.length === A.length;
  for (let i = 0; i < A.length; i++) {
    let l = A[i]; if (moving) { const q = B[i], t = l, m = f => q[f] + (t[f] - q[f]) * k; l = { c: t.c, x: m('x'), y: m('y'), w: m('w'), h: m('h'), v: m('v'), b: m('b') }; }
    GLYPHS[l.c]?.(pen(g, x + l.x, y + l.y, l.w, l.h, l.v, l.b), l.w, l.h, l.v, l.b);
  }
}
