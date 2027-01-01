// A string between two fixed ends, done the way physics does it.
// Where it hangs: the exact curve of a light string under even loads (straight outside a load, a parabola under it).
// How it rings: the sum of its natural modes, each a damped spring with a closed-form answer, so any moment can be held.
import { value } from '../../../core/motion.js';

// The curve under one load of total weight 1 resting evenly on [a, b], ends at 0 and L. Loads simply add up.
export function hang(x, a, b, L) {
  a = Math.max(.01, Math.min(L - .02, a)); b = Math.max(a + .01, Math.min(L - .01, b));
  const q = 1 / (b - a), left = (L - (a + b) / 2) / L;
  return left * x - (x <= a ? 0 : x <= b ? q * (x - a) ** 2 / 2 : q * ((x - a) ** 2 - (x - b) ** 2) / 2);
}
// How deep the middle of that curve is when the load sits in the middle, to turn "sag in pixels" into weight.
export const depth = (w, L) => L / 4 - w / 8;

const N = 9, table = [];
export class Ring {
  constructor() { this.q = Array.from({ length: N }, () => value(0, .09)); }
  // time: how long one slow swing takes, in ms. life: nearer 1 rings on, nearer 0 dies at once.
  go(i, time, life, v) { const n = i + 1; this.q[i].to(0, { duration: time / n ** .86, bounce: Math.max(.08, life - .035 * i), ...(v === undefined ? {} : { velocity: v }) }); }
  // A knock at u (0 to 1 along the string), in pixels a second.
  strike(u, v, time = 330, life = .6) { this.q.forEach((q, i) => this.go(i, time, life, q.v + v * Math.sin((i + 1) * Math.PI * u) / (i + 1) ** .55)); }
  // Let go of a string held d pixels away from rest at u.
  pluck(u, d, time = 330, life = .68) { u = Math.max(.04, Math.min(.96, u)); this.q.forEach((q, i) => { const n = i + 1; q.set(q.x + 2 * d * Math.sin(n * Math.PI * u) / (n * n * Math.PI * Math.PI * u * (1 - u))); this.go(i, time, life); }); }
  still() { for (const q of this.q) q.set(0); }
  get moving() { return this.q.some(q => q.moving); }
  freeze() { this.now = this.q.map(q => q.x); this.quiet = this.now.every(v => Math.abs(v) < .02); }
  add(a) { if (this.quiet) return; for (let m = 0; m < N; m++) { const q = this.now[m], t = table[m]; if (Math.abs(q) > .01) for (let i = 0; i < a.length; i++) a[i] += q * t[i]; } }
  static table(n, u) { for (let m = 0; m < N; m++) { table[m] = new Float32Array(n); for (let i = 0; i < n; i++) { const x = u(i); table[m][i] = x <= 0 || x >= 1 ? 0 : Math.sin((m + 1) * Math.PI * x); } } }
}
// The shape of a string pulled to d at u by one finger: two straight lines.
export const held = (x, u, d) => d * (x < u ? x / u : (1 - x) / (1 - u));
