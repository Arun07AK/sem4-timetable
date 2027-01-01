// Three tones, always: the ground in the middle, classes darker, free time lighter. What hue they are follows the sky.
import { minuteOf } from '../../../core/app.js';
const STOPS = [ // minute, ground, class, free
  [360, '#b9b5d0', '#231c45', '#f4f2f8'], [520, '#9db7dc', '#102a66', '#f5f8fe'], [880, '#97b5dc', '#0c2a68', '#f5f8fe'], [1010, '#c2b4cb', '#2d1c4b', '#f7f3f8'], [1120, '#d2b2a9', '#3d1822', '#f9f0eb'], [1170, '#c9a79f', '#3a1620', '#f6ebe6'],
];
const NIGHT = { ground: '#121b3a', text: '#dbe3f6', cls: '#b9c8ea', onCls: '#121b3a', free: '#0a1026', onFree: '#dbe3f6' };
const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }, gam = v => Math.round(255 * Math.max(0, Math.min(1, v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)));
const lab = hex => { const [r, g, b] = [1, 3, 5].map(i => lin(parseInt(hex.slice(i, i + 2), 16))), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
const hex = ([L, a, b]) => { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return '#' + [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(v => gam(v).toString(16).padStart(2, '0')).join(''); };
const LABS = STOPS.map(([m, ...c]) => [m, ...c.map(lab)]), memo = new Map();
const isNight = m => m < 330 || m >= 1170;
// `real` is the clock on the wall, `seen` the moment on screen: looking ahead to the afternoon shows its colour, but a dark room stays dark.
export function palette(real, seen) {
  if (isNight(minuteOf(real))) return NIGHT; const m = Math.round(minuteOf(seen)), t = isNight(m) ? (m < 600 ? 360 : 1168) : m;
  if (!memo.has(t)) { let i = LABS.findLastIndex(x => x[0] <= t); i = Math.max(0, Math.min(LABS.length - 2, i)); const [a, b] = [LABS[i], LABS[i + 1]], f = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))), mix = k => hex(a[k].map((v, j) => v + (b[k][j] - v) * f)); const [ground, cls, free] = [1, 2, 3].map(mix); memo.set(t, { ground, text: cls, cls, onCls: free, free, onFree: cls }); }
  return memo.get(t);
}
