// The light in the room. It follows the sun over Patiala: low and from the left in the morning, from above at noon,
// from the right before evening, then a lamp, then the lamp is off. Everything on screen is lit by it.
import { minuteOf, isoOf } from '../../core/app.js';
import { sun } from './almanac.js';

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
// board, paper, ink, red, shade (what paper turns into in shadow), cover, tin, text on the board
const KEY = {
  day: { board: '#8fa5ad', paper: '#eef0ef', ink: '#172a3c', red: '#c03d2b', shade: '#8ba1ad', cover: '#22394b', coverInk: '#dfe7e9', tin: '#dfe4e4', say: '#13222e', deep: 1.1 },
  low: { board: '#98a8ab', paper: '#edeeeb', ink: '#1a2a3b', red: '#bd3c2b', shade: '#8f9ea6', cover: '#24394a', coverInk: '#e0e6e6', tin: '#dfe2e0', say: '#14222c', deep: 1.35 },
  lamp: { board: '#66787f', paper: '#e3e3de', ink: '#15232f', red: '#b43626', shade: '#77868c', cover: '#1c2e3c', coverInk: '#d3dada', tin: '#c3c9c9', say: '#f0f4f4', deep: 1.2 },
  dark: { board: '#1d2a33', paper: '#a3b0b6', ink: '#0c1720', red: '#8a2015', shade: '#44545e', cover: '#14222d', coverInk: '#a3b2b8', tin: '#64737a', say: '#a9b8be', deep: 1.15 },
};
const mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k), smooth = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const parsed = Object.fromEntries(Object.entries(KEY).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([n, c]) => [n, typeof c === 'string' ? hex(c) : c]))]));
const blend = (a, b, k) => Object.fromEntries(Object.keys(a).map(n => [n, Array.isArray(a[n]) ? mix(a[n], b[n], k) : a[n] + (b[n] - a[n]) * k]));
export const css = c => `rgb(${c.map(x => Math.round(x * 255)).join(' ')})`;

export function lightAt(t) {
  const m = minuteOf(t), s = sun(isoOf(t));
  // night until an hour before sunrise, low sun for an hour and a half each side of the day, lamp from sunset, dark after 11
  let c = parsed.dark;
  c = blend(c, parsed.lamp, smooth(s.up - 95, s.up - 50, m));
  c = blend(c, parsed.low, smooth(s.up - 45, s.up + 5, m));
  c = blend(c, parsed.day, smooth(s.up + 30, s.up + 110, m));
  c = blend(c, parsed.low, smooth(s.down - 110, s.down - 30, m));
  c = blend(c, parsed.lamp, smooth(s.down - 5, s.down + 45, m));
  c = blend(c, parsed.dark, smooth(1365, 1395, m));
  // The sun crosses from left to right, and is low at both ends. A lamp stands at the top left.
  const k = (m - s.up) / (s.down - s.up), day = smooth(-.06, .04, k) * (1 - smooth(.96, 1.06, k)), a = Math.max(0, Math.min(1, k));
  const sunDir = [-Math.cos(a * Math.PI) * .8, -.3 - .45 * Math.sin(a * Math.PI), .72 + .3 * Math.sin(a * Math.PI)], lamp = [-.45, -.6, .9];
  return { ...c, dir: mix(lamp, sunDir, day) };
}

// Words on the board: the dark or the light ink, whichever stands out more as the room changes.
const lum = c => { const [r, g, b] = c.map(x => (x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b; };
const DARK = hex('#0d1a24'), LIGHT = hex('#eef3f3');
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
export const readable = L => { const d = contrast(DARK, L.board), l = contrast(LIGHT, L.board); return d > l ? DARK : l > 9 ? L.say : LIGHT; };
