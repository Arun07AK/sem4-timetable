// A day hangs together like this: blocks of classes that cannot stretch, joined by free time that can. Each block has
// weight (its hours) and each free stretch is a spring (the longer, the softer). The equations of motion of such a chain
// are solved once per day into its natural vibrations, so at any moment every block's place is an exact sum of a few
// springs: nothing is simulated, nothing drifts, and a hand can stop it or start it at any speed.
import { value } from '../../../core/motion.js';

// Jacobi's method for a small symmetric matrix. Returns [eigenvalues, eigenvectors by column].
function eigen(A) {
  const n = A.length, a = A.map(r => [...r]), v = a.map((_, i) => a.map((_, j) => +(i === j)));
  for (let sweep = 0; sweep < 24; sweep++) {
    let off = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += a[i][j] ** 2; if (off < 1e-12) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(a[p][q]) < 1e-14) continue;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.hypot(th, 1)), c = 1 / Math.hypot(t, 1), s = t * c;
      for (let k = 0; k < n; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; }
      for (let k = 0; k < n; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; }
      for (let k = 0; k < n; k++) { const x = v[k][p], y = v[k][q]; v[k][p] = c * x - s * y; v[k][q] = s * x + c * y; }
    }
  }
  return [a.map((r, i) => Math.max(r[i], 1e-6)), v];
}

const HOLD = 230, RUBBER = 46000, DAMP = .62; // how firmly the top is held, how stiff a pixel of rubber is, how fast it calms down

export class Chain {
  // mass: of each block. len: resting length of the free time under block i (one fewer than blocks).
  constructor(mass, len) { this.n = mass.length; this.mass = mass; this.stiff = len.map(l => RUBBER / Math.max(l, 30)); this.modes = new Map(); this.grip = -1; this.q = mass.map(() => value(0, .35)); }
  // Natural vibrations with the top hung from its place (grip -1), or with block `grip` held still by a hand.
  solve(grip) {
    if (this.modes.has(grip)) return this.modes.get(grip);
    const n = this.n, K = this.mass.map(() => Array(n).fill(0));
    this.stiff.forEach((k, i) => { K[i][i] += k; K[i + 1][i + 1] += k; K[i][i + 1] -= k; K[i + 1][i] -= k; });
    K[0][0] += grip < 0 ? HOLD * this.mass.reduce((a, b) => a + b) : 0; if (grip >= 0) K[grip][grip] += 1e6;
    const r = this.mass.map(Math.sqrt), [w2, v] = eigen(K.map((row, i) => row.map((x, j) => x / (r[i] * r[j]))));
    const out = { w: w2.map(Math.sqrt), v, r }; this.modes.set(grip, out); return out;
  }
  // Where every block is, and how fast it moves, away from rest.
  get u() { return this.sum(q => q.x); }
  get du() { return this.sum(q => q.v); }
  sum(f) { const { v, r } = this.solve(this.grip), a = this.q.map(f); return r.map((m, i) => a.reduce((s, x, k) => s + v[i][k] * x, 0) / m); }
  // Let it go from here, at these speeds.
  release(u, du = u.map(() => 0), grip = -1, opts = {}) {
    this.grip = grip; const { w, v, r } = this.solve(grip);
    this.q.forEach((q, k) => { let x = 0, s = 0; for (let i = 0; i < this.n; i++) { x += v[i][k] * r[i] * u[i]; s += v[i][k] * r[i] * du[i]; } q.set(x).to(0, { velocity: s, duration: 2000 * Math.PI / w[k] * (opts.pace || 1), bounce: 1 - (opts.damp || DAMP), delay: opts.delay || 0 }); });
  }
  put(u) { const { v, r } = this.solve(this.grip); this.q.forEach((q, k) => q.set(u.reduce((s, x, i) => s + v[i][k] * r[i] * x, 0))); }
  // The shape it takes when block g is pulled by 1 and the top gives way by `slip`.
  pull(g, slip) { const c = this.stiff.map(k => 1 / k), all = c.slice(0, g).reduce((a, b) => a + b, 0); let s = 0; return this.mass.map((_, i) => { if (i) s += c[i - 1]; return i >= g ? 1 : all ? slip + (1 - slip) * s / all : 1; }); }
}
