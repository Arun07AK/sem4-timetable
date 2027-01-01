// Two colours at a time: the paper and the ink. Everything on screen is some amount of the ink, and nearness in time
// decides how much. The pair moves through the day, from a cold morning to a warm afternoon to the dark.
const lin = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), gam = c => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.max(0, c) ** (1 / 2.4) - 0.055);
const lab = hex => { const [r, g, b] = [1, 3, 5].map(i => lin(parseInt(hex.slice(i, i + 2), 16) / 255)), l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
export const rgb = ([L, A, B]) => { const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3; return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(c => Math.min(1, Math.max(0, gam(c) / 255))); };
export const mixLab = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export const css = c => `rgb(${rgb(c).map(v => Math.round(v * 255)).join(' ')})`;

// [minute, paper, ink]. Between 18:40 and 18:41 the lights go out.
const DAY = [
  [300, '#1c2b40', '#eee9dc'], [359, '#31435c', '#f1ece2'], [360, '#bccad8', '#142c47'], [480, '#cdd7e0', '#142a42'], [660, '#dde2e5', '#182330'], [840, '#e2e2e4', '#211f26'],
  [1020, '#e0d2d5', '#391a28'], [1119, '#cfb9c2', '#331427'], [1120, '#4b4059', '#f8ece5'], [1200, '#333351', '#f4ece4'], [1320, '#1c2740', '#eee9dc'], [1740, '#1c2b40', '#eee9dc'],
].map(([m, p, i]) => [m, lab(p), lab(i)]);
export function pair(minute) {
  const m = minute < 300 ? minute + 1440 : minute, i = Math.max(0, DAY.findLastIndex(d => d[0] <= m)), a = DAY[i], b = DAY[Math.min(DAY.length - 1, i + 1)], k = b === a ? 0 : (m - a[0]) / (b[0] - a[0]);
  return [mixLab(a[1], b[1], k), mixLab(a[2], b[2], k)];
}
