// Everything around the leaves: the tin along the top, the cut edge of the block underneath, stubs of torn
// leaves, the shadow on the board. Small pictures, drawn once and reused.

const canvas = (w, h, dpr) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * dpr)); c.height = Math.max(1, Math.round(h * dpr)); const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); return [c, x]; };
const noise = seed => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const rgb = (c, k = 0) => `rgb(${c.map(x => Math.round(255 * (k >= 0 ? x + (1 - x) * k : x * (1 + k)))).join(' ')})`;
// A folded strip of tin with two staples through it.
export function tin(w, h, dpr, metal) {
  const [c, x] = canvas(w, h, dpr), g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, rgb(metal, .5)); g.addColorStop(.12, rgb(metal, .12)); g.addColorStop(.55, rgb(metal)); g.addColorStop(.86, rgb(metal, -.06)); g.addColorStop(1, rgb(metal, -.3));
  x.fillStyle = g; x.beginPath(); x.roundRect(0, 0, w, h, 1.2); x.fill();
  for (const k of [.25, .75]) { const a = w * k - 9; x.fillStyle = rgb(metal, -.34); x.beginPath(); x.roundRect(a, h / 2 + .1, 18, 1.7, .8); x.fill(); x.fillStyle = rgb(metal, .55); x.beginPath(); x.roundRect(a, h / 2 - .9, 18, 1.4, .7); x.fill(); }
  return c;
}

// The days that are left, seen from below as a stack of cut edges. Each day is a line: red days are printed to the
// edge, and so are the weeks of exams.
export function edge(days, w, h, dpr, { paper, line, red, ink }) {
  const n = days.length, rows = Math.round(h * dpr), [c, x] = canvas(w, Math.max(h, 1), dpr), rnd = noise(5); if (!n || !rows) return c;
  const px = 1 / dpr;
  for (let r = 0; r < rows; r++) {
    const from = r / rows * n, to = (r + 1) / rows * n, deep = r / rows, inset = .6 + deep * 3.4 + rnd() * .45; let reds = 0, exams = 0;
    for (let d = Math.floor(from); d < Math.min(n, Math.ceil(to)); d++) { const part = Math.min(to, d + 1) - Math.max(from, d); if (days[d] === 'red') reds += part; if (days[d] === 'exam') exams += part; }
    x.globalAlpha = 1; x.fillStyle = paper; x.fillRect(inset, r * px, w - inset * 2, px);
    x.globalAlpha = .18 + rnd() * .4; x.fillStyle = line; x.fillRect(inset, r * px, w - inset * 2, px);
    if (exams) { x.globalAlpha = .2 * exams / (to - from); x.fillStyle = ink; x.fillRect(inset, r * px, w - inset * 2, px); }
    if (reds) { x.globalAlpha = .8 * reds / (to - from); x.fillStyle = red; x.fillRect(inset, r * px, w - inset * 2, px); }
  }
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-atop'; const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(20,30,40,.2)'); g.addColorStop(Math.min(.3, 4 / h), 'rgba(20,30,40,.03)'); g.addColorStop(1, 'rgba(20,30,40,.24)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  return c;
}

// A soft shadow for a box of w by h, in a picture with `m` of room on every side.
export function shadow(w, h, m, blur, dy, alpha, dpr = 1) {
  const [c, x] = canvas(w + 2 * m, h + 2 * m, dpr); x.shadowColor = `rgba(18,26,36,${alpha})`; x.shadowBlur = blur * dpr; x.shadowOffsetX = 5000 * dpr; x.shadowOffsetY = dy * dpr; x.fillStyle = '#000'; x.fillRect(m - 5000, m, w, h); return c;
}

// What the perforation keeps: the ragged strips of every leaf torn so far.
export function stubs(count, w, h, dpr, { paper, line }) {
  const [c, x] = canvas(w, h, dpr), layers = Math.min(5, Math.ceil(count / 4)); if (!count) return c;
  for (let l = 0; l < layers; l++) {
    const rnd = noise(31 + l * 77 + count), deep = h - 3 - (layers - 1 - l) * .9; x.beginPath(); x.moveTo(0, 0); let y = deep;
    for (let i = 0; i <= w; i += 2.5) { y += (rnd() - .5) * 2.2; y += (deep - y) * .35; x.lineTo(i, Math.max(1, y + (rnd() > .94 ? 1.6 : 0))); }
    x.lineTo(w, 0); x.closePath(); x.shadowColor = 'rgba(18,26,36,.28)'; x.shadowBlur = 2 * dpr; x.shadowOffsetY = .8 * dpr; x.fillStyle = l % 2 ? line : paper; x.fill();
  }
  return c;
}

// Where the block hung all semester the wall kept its colour.
export function patch(w, h, dpr, alpha) { const [c, x] = canvas(w, h, dpr); x.fillStyle = `rgba(10,26,36,${alpha})`; x.fillRect(0, 0, w, h); return c; }
