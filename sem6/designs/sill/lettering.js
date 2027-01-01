// What the sun writes. The letters are cut in a shutter, so this draws a stencil: wherever a counter would fall
// out of the wood, a bridge holds it. Three blurs of the same word go in three channels; the shader picks between them.
export const FACE = '"Ysabeau Office"', WEIGHT = 640;
// Where the bridge runs, as a share of the letter's width.
const BRIDGE = { 0: .5, 4: .47, 6: .53, 8: .5, 9: .47, A: .5, B: .44, D: .48, O: .5, P: .46, Q: .5, R: .44, a: .5, b: .52, d: .46, e: .5, g: .5, o: .5, p: .52, q: .48 };
const PAD = 26; // room round the word for the blur, in CSS pixels

let pen;
const measure = size => { pen ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true }); pen.font = `${WEIGHT} ${size}px ${FACE}`; return pen; };
export const CAP = .658;  // height of a capital, as a share of the type size
export const widthOf = (word, size) => spread(measure(size), word, size).width;
// How far the ink of the first letter stands in from where it starts, so that a big L can sit on the margin like a small one.
export const insetOf = (word, size) => -measure(size).measureText(word[0]).actualBoundingBoxLeft;
// Figures all take the same width, which suits times but leaves a hole round a 1 at this size.
const narrow = (a, b) => (a === '1' ? .035 : 0) + (b === '1' ? .03 : 0) + (a === 'T' && b === '4' ? .05 : 0) + (a === 'L' && b === 'T' ? .03 : 0);
function spread(g, word, size) {
  let x = 0; const at = [];
  for (let i = 0; i < word.length; i++) { const w = g.measureText(word[i]).width; at.push([word[i], x, w]); x += w - size * (.012 + narrow(word[i], word[i + 1])); }
  const last = at.at(-1); return { at, width: last[1] + last[2] };
}
// Returns { data, w, h (texels), box: { x, y, w, h } } with the box in CSS pixels from the word's left end on its baseline.
export function cut(word, size, scale) {
  let g = measure(size); const { at, width } = spread(g, word, size);
  const deep = /[gjpqyQ,]/.test(word) ? size * .24 : 0, rise = size * .74;
  const box = { x: -PAD, y: -rise - PAD, w: width + PAD * 2, h: rise + deep + PAD * 2 };
  const w = Math.ceil(box.w * scale), h = Math.ceil(box.h * scale);
  g.canvas.width = w; g.canvas.height = h; g = measure(size); g.setTransform(scale, 0, 0, scale, PAD * scale, (rise + PAD) * scale);
  g.fillStyle = '#000'; g.fillRect(box.x, box.y, box.w, box.h); g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  for (const [ch, x] of at) g.fillText(ch, x, 0);
  g.fillStyle = '#000'; const bar = Math.max(2, size * .03);
  for (const [ch, x, cw] of at) if (BRIDGE[ch]) g.fillRect(x + cw * BRIDGE[ch] - bar / 2, box.y, bar, box.h);
  const px = g.getImageData(0, 0, w, h).data, n = w * h; g.setTransform(1, 0, 0, 1, 0, 0);
  let a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = px[i * 4];
  const data = new Uint8Array(n * 4), levels = [size * .005, size * .019, size * .046];
  let done = 0;
  levels.forEach((r, c) => { a = blur(a, w, h, Math.max(.5, Math.sqrt(r * r - done * done)) * scale); done = r; for (let i = 0; i < n; i++) data[i * 4 + c] = a[i]; });
  return { data, w, h, box };
}
// Three passes of a running average are as good as a bell curve. Fractions of a pixel are weighted, so small blurs work
// too. The margin round the word is wider than any blur, so the edges are black and can be left alone.
function blur(src, w, h, sigma) {
  const r = Math.sqrt(4 * sigma * sigma + 1) / 2 - .5, k = Math.floor(r), f = r - k, norm = 1 / (2 * r + 1);
  let a = src, b = new Float32Array(src.length);
  const run = (from, to, step, len, rows, row) => {
    for (let y = 0; y < rows; y++) {
      let i = y * row + (k + 1) * step, s = 0; const end = y * row + (len - k - 1) * step, out = (k + 1) * step, last = k * step;
      for (let j = i - last; j <= i + last; j += step) s += from[j];
      for (; i < end; i += step) { const on = from[i + out], off = from[i - out]; to[i] = (s + f * (off + on)) * norm; s += on - from[i - last]; }
    }
  };
  for (let i = 0; i < 3; i++) { run(a, b, 1, w, h, w); if (i === 0) a = new Float32Array(src.length); run(b, a, w, h, w, 1); }
  return a;
}
