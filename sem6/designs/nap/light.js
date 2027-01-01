// The light over the field. Six slow stops between night and night: the same grass, a little cooler at seven, a little
// warmer at six, darker once the sun has gone. Nothing here changes faster than an eye could follow outdoors.
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
//             minute  ground     standing   in light   fallen     ripe       ripe lit
const STOPS = [
  [0,    '#15302c', '#83a587', '#d3dfbe', '#55786b', '#b0965c', '#e6d5a5'],
  [330,  '#15302c', '#83a587', '#d3dfbe', '#55786b', '#b0965c', '#e6d5a5'],
  [430,  '#20433f', '#9cbd92', '#e6e9c6', '#6c917b', '#cdae68', '#f3e3b4'],
  [660,  '#274a3a', '#adca88', '#e2ebb4', '#82a476', '#dcb95f', '#f8e6ab'],
  [930,  '#274a3a', '#adca88', '#e2ebb4', '#82a476', '#dcb95f', '#f8e6ab'],
  [1080, '#2b4333', '#afbf80', '#f1e2a6', '#87976b', '#dcb058', '#fbe0a0'],
  [1200, '#15302c', '#83a587', '#d3dfbe', '#55786b', '#b0965c', '#e6d5a5'],
  [1440, '#15302c', '#83a587', '#d3dfbe', '#55786b', '#b0965c', '#e6d5a5'],
].map(([m, ...c]) => [m, ...c.map(hex)]);
const NAMES = ['ground', 'stand', 'light', 'lie', 'ripe', 'gold'];
export function light(minute) {
  let i = 1; while (STOPS[i][0] < minute) i++;
  const a = STOPS[i - 1], b = STOPS[i], u = (minute - a[0]) / (b[0] - a[0]), v = u * u * (3 - 2 * u);
  return Object.fromEntries(NAMES.map((n, k) => [n, a[k + 1].map((x, j) => x + (b[k + 1][j] - x) * v)]));
}
export const css = c => `rgb(${c.map(x => Math.round(x * 255)).join(' ')})`;
export const TEXT = '#f1ecd9';
