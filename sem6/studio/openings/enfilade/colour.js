// Every weekday is one colour, painted from deep to light: the first room of the day is the deepest, the last is nearly
// daylight. Worked out in OKLCH so that equal steps look equal.
const lin = (L, C, h) => { h *= Math.PI / 180; const a = C * Math.cos(h), b = C * Math.sin(h), l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(x => Math.max(0, Math.min(1, x))); };
const gamma = x => Math.round(255 * (x <= .0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - .055));
const lum = ([r, g, b]) => .2126 * r + .7152 * g + .0722 * b;
const made = new Map();
export function oklch(L, C, h) { const key = `${L.toFixed(3)},${C.toFixed(4)},${h.toFixed(1)}`; let v = made.get(key); if (!v) { const c = lin(L, C, h); v = { css: `rgb(${c.map(gamma).join()})`, y: lum(c), L, C, h }; if (made.size > 4000) made.clear(); made.set(key, v); } return v; }
export const contrast = (a, b) => (Math.max(a.y, b.y) + .05) / (Math.min(a.y, b.y) + .05);
export const shift = (c, d) => oklch(Math.max(0, Math.min(1, c.L + d)), c.C, c.h);
//              deep hue, light hue, strength
const HUES = { 1: [262, 232, 1], 2: [226, 158, 1], 3: [338, 392, .8], 4: [36, 72, 1.12], 5: [128, 102, .8], 6: [290, 300, .7] };
// t: 0 deep to 1 light. night: 0 to 1
export function room(weekday, t, night = 0) {
  const [a, b, s] = HUES[weekday] || HUES[1], l = .315 + .60 * t, L = l < .595 ? .315 + (l - .315) * .215 / .28 : .655 + (l - .595) * .265 / .325, // no wall is ever the middle grey on which neither ink reads
    k = Math.sin(Math.PI * Math.min(1, t * 1.05 + .16));
  return oklch(L < .6 ? L * (1 - .2 * night) + .01 * night : L - .005 * night, (.034 + .052 * k) * s * (1 - .25 * t) * (1 - .2 * night), a + (b - a) * Math.pow(t, .8));
}
export const wall = night => oklch(.935 - .735 * night, .006 + .016 * night, 235 + 35 * night);
export function ink(on, weekday) { const h = (HUES[weekday] || HUES[1]), light = oklch(.982, .01, h[1]), dark = oklch(.18, .035, h[0]); return contrast(on, light) >= Math.min(5.2, contrast(on, dark)) ? light : dark; }
