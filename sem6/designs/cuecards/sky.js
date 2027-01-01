// The one colour behind him. It follows the clock, and it is dark when it should be.
const STOPS = [
  [0, '#23253b'], [320, '#23253b'], [351, '#4c4864'], [352, '#beb2c0'], [400, '#ddd2d7'], [480, '#d5dae3'], [630, '#cfd9e2'], [780, '#d4dce2'],
  [900, '#dfd8d2'], [1020, '#e1cfc7'], [1110, '#d4bbbf'], [1182, '#bda9bd'], [1183, '#55516f'], [1260, '#36375a'], [1380, '#23253b'], [1440, '#23253b'],
].map(([m, c]) => [m, [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))]);
const hex = a => '#' + a.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');

// His jumper is wool and the marker is ink, so they are not the same lime.
const DAY = { ink: '#1b191d', card: '#fdfcf8', lime: '#cde15a', mark: '#d5f23d', blush: '#cde15a', cap: '#1b191d', rope: '#1b191d' };
const NIGHT = { ink: '#ebe6ef', card: '#3c3d5e', lime: '#b4c75a', mark: '#5c6a26', blush: '#b4c75a', cap: '#15151f', rope: '#ebe6ef' };

export function sky(minute) {
  const m = ((minute % 1440) + 1440) % 1440; let i = 1; while (STOPS[i][0] < m) i++;
  const [a, ca] = STOPS[i - 1], [b, cb] = STOPS[i], t = (m - a) / (b - a || 1);
  const field = hex(ca.map((v, j) => v + (cb[j] - v) * t)), dark = m < 352 || m > 1182;
  return { field, dark, ...(dark ? NIGHT : DAY), rim: dark ? NIGHT.ink : field, tint: dark ? '#cdc8d8' : '#413f49' };
}
// The picture people share is always drawn in the light of a Tuesday morning.
export const BASE_SKY = sky(650);
