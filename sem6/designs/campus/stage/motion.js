// Things that move by themselves: springs, a seeded dice, curves drawn by hand, a clock for blinking.
// Everything advances in fixed steps, so the same moment always looks the same and any frame can be inspected.
import { clamp, mix, TAU } from './math.js';
export const STEP = 1 / 120;

export class Sim {
  constructor() { this.names = {}; this.x = []; this.was = []; this.v = []; }
  #i(n, x0) { return (this.names[n] ??= (this.x.push(x0), this.was.push(x0), this.v.push(0), this.x.length - 1)); }
  begin() { for (let i = 0; i < this.x.length; i++) this.was[i] = this.x[i]; }
  calm() { for (let i = 0; i < this.x.length; i++) { this.was[i] = this.x[i]; this.v[i] = 0; } }
  get(n, a = 1) { const i = this.names[n]; return i === undefined ? 0 : mix(this.was[i], this.x[i], a); }
  vel(n) { return this.v[this.names[n]] || 0; }
  set(n, x, v = 0) { const i = this.#i(n, x); this.x[i] = x; this.v[i] = v; }
  kick(n, dv) { this.v[this.#i(n, 0)] += dv; }
  // A spring towards `to`. hz: how fast it answers. z: 1 settles without passing, .4 swings a few times.
  spring(n, to, hz, z, push = 0) { const i = this.#i(n, to), w = TAU * hz; this.v[i] = (this.v[i] + STEP * (w * w * (to - this.x[i]) + push)) / (1 + 2 * z * w * STEP); this.x[i] += this.v[i] * STEP; return this.x[i]; }
  spring3(n, p, hz, z, push = [0, 0, 0]) { return [this.spring(n + 'x', p[0], hz, z, push[0]), this.spring(n + 'y', p[1], hz, z, push[1]), this.spring(n + 'z', p[2], hz, z, push[2])]; }
  get3(n, a) { return [this.get(n + 'x', a), this.get(n + 'y', a), this.get(n + 'z', a)]; }
}

// A dice that always falls the same way for the same seed.
export const dice = seed => { let a = seed >>> 0; const f = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.in = (a, b) => a + (b - a) * f(); f.pick = a => a[Math.floor(f() * a.length)]; return f; };

// A curve through keys [time, value, slope?]. Without a slope the curve is smooth through the key, and flat at peaks and ends,
// the way an animator would leave it. slope 'l' makes a straight arrival.
export function curve(keys) {
  const n = keys.length, T = keys.map(k => k[0]), X = keys.map(k => k[1]), S = keys.map((k, i) => {
    if (typeof k[2] === 'number') return k[2]; if (!i || i === n - 1) return 0;
    const a = (X[i] - X[i - 1]) / (T[i] - T[i - 1]), b = (X[i + 1] - X[i]) / (T[i + 1] - T[i]); return a * b <= 0 ? 0 : 2 * a * b / (a + b);
  });
  return t => {
    if (t <= T[0]) return X[0]; if (t >= T[n - 1]) return X[n - 1]; let i = 0; while (t > T[i + 1]) i++;
    const h = T[i + 1] - T[i], u = (t - T[i]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * X[i] + (u3 - 2 * u2 + u) * h * S[i] + (3 * u2 - 2 * u3) * X[i + 1] + (u3 - u2) * h * S[i + 1];
  };
}
// Several curves that share their times: path([[0, x, y, z], ...])(t) gives [x, y, z]
export const path = keys => { const c = keys[0].slice(1).map((_, k) => curve(keys.map(r => [r[0], r[k + 1]]))); return t => c.map(f => f(t)); };

// One blink, by the clock: a quick close, a moment shut, a softer opening. Returns how shut the eye is.
const SHUT = .075, HOLD = .035, OPEN = .2;
export const blinkAt = t => (t < 0 || t > SHUT + HOLD + OPEN ? 0 : t < SHUT ? (t / SHUT) ** 1.6 : t < SHUT + HOLD ? 1 : (1 - (t - SHUT - HOLD) / OPEN) ** 2.2);
export class Blinks {
  constructor(seed) { this.d = dice(seed); this.at = -9; this.next = this.d.in(.9, 2.4); }
  step(t, calm = true) { if (t >= this.next) { this.at = t; const g = this.d(); this.next = t + (g < .12 ? .34 : mix(1.9, 6.4, this.d() ** 1.4)); if (!calm) this.next = Math.max(this.next, t + 1); } }
  now(t) { return blinkAt(t - this.at); }
  soon(t, when = t) { this.at = -9; this.next = when; }
  turn(t) { if (t - this.at > .5) this.at = t + .05; this.next = Math.max(this.next, t + 1.6); } // the eyes close while the head turns, then stay open to look
}
