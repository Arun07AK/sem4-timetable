// Type that can be any weight at any letter. The outlines of Labrada at its thinnest, its regular and its blackest are
// kept as numbers and mixed here, one letter at a time, because asking the browser to do it means laying the page out again.
import { GLYPHS, KERN, SPACE, A } from './type.js';
const HALF = A.length >> 1, CODE = Object.fromEntries([...A].map((c, i) => [c, i]));
function numbers(s) { const out = []; for (let i = 0; i < s.length;) { let u = 0, k = 1, c; while ((c = CODE[s[i++]]) >= HALF) { u += (c - HALF) * k; k *= HALF; } u += c * k; out.push(u & 1 ? -(u + 1) / 2 : u / 2); } return out; }
const open = {}; // letters are unpacked the first time they are wanted
function glyph(ch) {
  if (open[ch]) return open[ch]; const [a, b, c, moves, packed] = GLYPHS[ch] || GLYPHS['-'], v = numbers(packed), n = v.length / 3, r = Float32Array.from(v.slice(0, n)); for (let i = 2; i < n; i++) r[i] += r[i - 2];
  return (open[ch] = { w: [a, b, c], moves, r, thin: Float32Array.from(v.slice(n, 2 * n)), black: Float32Array.from(v.slice(2 * n)) });
}
const pairs = {}, pair = k => (pairs[k] ??= KERN[k] ? numbers(KERN[k]) : 0), mix = (w, t) => (t < 0 ? w[1] + (w[1] - w[0]) * t : w[1] + (w[2] - w[1]) * t);
export const GONE = -1.34; // the weight at which the thickest stroke of the hairline has thinned to nothing
export const advance = (ch, t) => (ch === '^:' ? .55 * advance(':', t) : mix(glyph(ch).w, t));
export const kern = (a, b, t) => { const k = pair(a + b); return k ? mix(k, t) : 0; };
export const SPACE_ = SPACE[1];
// Adds one letter to a path. t: -1 hairline, 0 regular, 1 black.
export function letter(path, ch, x, y, s, t) {
  if (ch === '^:') { ch = ':'; y -= s * .345; s *= .55; }
  const { moves, r, thin, black } = glyph(ch), d = t < 0 ? thin : black, k = t < 0 ? -t : t, m = s / 1000;
  for (let i = 0, j = 0; i < moves.length; i++) {
    const o = moves.charCodeAt(i); if (o === 90) continue; const a = x + (r[j] + d[j] * k) * m, b = y - (r[j + 1] + d[j + 1] * k) * m; j += 2;
    if (o === 77) path.moveTo(a, b); else if (o === 76) path.lineTo(a, b); else { path.quadraticCurveTo(a, b, x + (r[j] + d[j] * k) * m, y - (r[j + 1] + d[j + 1] * k) * m); j += 2; }
  }
}
// A word is a run of letters that stays together. '^' in front of a figure asks for the raised one.
export function word(text, extra) { const ls = []; for (let i = 0; i < text.length; i++) { const up = text[i] === '^'; if (up) i++; ls.push({ ch: up ? '^' + text[i] : text[i], t: 0, i: 0 }); } return { text, ls, x: 0, glue: 0, ...extra }; }
const step = (ch, t) => (ch === ' ' ? SPACE_ : advance(ch, t));
export function width(w, t) { let x = 0, was = ''; for (const l of w.ls) { x += step(l.ch, t) + kern(was, l.ch, t); was = l.ch; } return x; }

// Break words into lines so that no word ever has to jump to another line, whatever is being read: every line has room for
// its heaviest moment. Returns null if one word alone is too wide.
function breakLines(words, W, s, light) {
  const em = W / s * 1000, units = []; for (const w of words) { w.lw ??= width(w, light); w.more ??= width(w, w.top ?? .95) - w.lw; if (w.glue) units.at(-1).push(w); else units.push([w]); }
  const lines = []; let line = [], base = 0, heavy = new Map();
  for (const u of units) {
    let uw = 0; const more = new Map(); for (const w of u) { uw += w.glue + w.lw; more.set(w.p, (more.get(w.p) || 0) + w.more); }
    const fresh = line.length && u[0].fresh, sp = line.length ? SPACE_ : 0, h = new Map(heavy); for (const [p, v] of more) h.set(p, (h.get(p) || 0) + v);
    if (!fresh && base + sp + uw + Math.max(...h.values()) <= em) { line.push(...u); base += sp + uw; heavy = h; continue; }
    if (line.length) lines.push(line); if (uw + Math.max(...more.values()) > em) return null; line = [...u]; base = uw; heavy = more;
  }
  if (line.length) lines.push(line); return lines;
}
// The largest size at which the words fill the box and no more. A full day is set small, an easy one large.
export function fit(words, W, H, { max = 62, min = 14, lead = 1.17, loose = 1.3, light = -.5 } = {}) {
  let lo = min, hi = max, best = null; for (let i = 0; i < 12; i++) { const s = i ? (lo + hi) / 2 : max, l = breakLines(words, W, s, light); if (l && l.length * s * lead <= H) { best = { s, lines: l }; if (!i) break; lo = s; } else hi = s; }
  best ||= { s: min, lines: breakLines(words, W * 1.2, min, light) || [words] }; const n = best.lines.length; best.lead = Math.min(best.s * loose, n > 1 ? H / n : 1e9); best.lines.forEach((l, i) => l.forEach(w => { w.line = i; })); return best;
}
