// The geometry. A line of n cells is laid out over `length` pixels; some stretches of it get a size of their own and
// everything else shares the rest equally. Places are counted in cells, so 2.5 is the middle of the third one.
// stretches: [[from, to, pixels], ...] in order, not overlapping.
export function warp(n, length, stretches) {
  const s = stretches.filter(([a, b, px]) => b - a > 1e-6 && px > 0), taken = s.reduce((k, x) => k + x[2], 0), covered = s.reduce((k, x) => k + x[1] - x[0], 0);
  const unit = n - covered > 1e-6 ? Math.max(0, length - taken) / (n - covered) : 0;
  const at = u => { let px = 0, from = 0; for (const [a, b, size] of s) { if (u <= a) break; px += (a - from) * unit + size * Math.min(1, (u - a) / (b - a)); from = b; if (u <= b) return px; } return px + (u - from) * unit; };
  return at;
}
// Halfway between two layouts is a layout.
export const blend = (f, g, k) => (k <= 0 ? f : k >= 1 ? g : u => f(u) * (1 - k) + g(u) * k);
// Which place is under this pixel.
export function under(at, n, px) { let lo = 0, hi = n; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (at(m) < px) lo = m; else hi = m; } return (lo + hi) / 2; }
