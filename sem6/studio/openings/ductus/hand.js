// The hand that holds the word. Every piece of every stroke has its own angle and its own speed, so the word can be
// sent somewhere else at any moment, half bent, and carries on without a seam.
import { solve, settleTime, time, value, reducedMotion as _ } from './kit.js';
import { N, align, match, ink, closed } from './pen.js';

const wave = ({ duration = 500, bounce = 0 }) => ({ w: 2000 * Math.PI / duration, z: bounce >= 0 ? 1 - bounce : 1 / (1 + bounce) });
const zero = () => new Float64Array(N);
export class Hand {
  constructor() { this.s = []; this.at = 0; this.clock = value(0); this.name = null; }
  // Put a word down at once.
  put(strokes, name) { this.s = strokes.map(t => ({ t, sp: wave({}), da: zero(), va: zero(), dl: zero(), vl: zero(), dx: 0, vx: 0, dy: 0, vy: 0, dn: 0, vn: 0, soft: [0, 0], thin: [0, 0], loop: closed(t), shut: 0 })); this.at = time(); this.name = name; this.clock.set(0); this.len = 0; return this; }
  // Where everything is now, and how fast it is going.
  sample(when = time()) {
    const sec = (when - this.at) / 1000;
    return this.s.map(k => {
      if (sec * 1000 >= this.len) return { a: k.t.a, l: k.t.l, x: k.t.x, y: k.t.y, nib: k.t.nib, soft: [0, 0], thin: [0, 0], ghost: k.t.ghost, shut: k.loop ? 1 : 0 };
      const [f, df] = solve(k.sp, 1, 0, sec), [g, dg] = solve(k.sp, 0, 1, sec), a = zero(), l = zero(), va = zero(), vl = zero();
      for (let i = 0; i < N; i++) { a[i] = k.t.a[i] + k.da[i] * f + k.va[i] * g; va[i] = k.da[i] * df + k.va[i] * dg; l[i] = Math.max(0, k.t.l[i] + k.dl[i] * f + k.vl[i] * g); vl[i] = k.dl[i] * df + k.vl[i] * dg; }
      const one = (t, d, v) => [t + d * f + v * g, d * df + v * dg], [x, vx] = one(k.t.x, k.dx, k.vx), [y, vy] = one(k.t.y, k.dy, k.vy), [n, vn] = one(k.t.nib[0], k.dn, k.vn);
      const near = Math.min(1, Math.max(0, (.5 - f) / .45)), shut = k.loop ? k.shut + (1 - k.shut) * near * near * (3 - 2 * near) : k.shut * Math.max(0, f);
      return { shut, ghost: k.t.ghost && sec * 1000 > this.len * .5, a, l, va, vl, x, vx, y, vy, nib: [n, k.t.nib[1]], vn, soft: solve(k.sp, ...k.soft, sec), thin: solve(k.slow, ...k.thin, sec) };
    });
  }
  // Send the word towards another. steady: the same strokes as last time in a slightly different place (under a finger), so there is nothing to pair up.
  aim(strokes, spring = {}, name = null, { kick = 1, steady = false } = {}) {
    if (_()) return this.put(strokes, name);
    const all = this.sample(), now = all.filter(s => !s.ghost); let to = strokes, from = all, lag = null;
    if (!steady || name !== this.name || strokes.length !== all.length) {
      const pairs = align(now, strokes); from = pairs.map(p => p.A); to = pairs.map(p => p.B); lag = pairs.map(p => p.lag); this.cost = pairs.map(p => Math.min(1, p.cost));
    } else { const pairs = all.map((s, i) => match(s, strokes[i])); from = pairs.map(p => p.A); to = pairs.map(p => p.B); } // a loop may have been begun somewhere else last time
    this.s = from.map((s, i) => {
      const t = to[i], sp = wave({ ...spring, duration: (spring.duration || 500) * (lag ? .88 + .24 * lag[i] : 1) }), da = zero(), dl = zero(); for (let k = 0; k < N; k++) { da[k] = s.a[k] - t.a[k]; dl[k] = s.l[k] - t.l[k]; }
      const push = lag ? kick * this.cost[i] : 0;
      return { t, sp, loop: closed(t), shut: s.shut || 0, slow: { w: sp.w * .7, z: 1 }, da, dl, va: s.va || zero(), vl: s.vl || zero(), dx: s.x - t.x, vx: s.vx || 0, dy: s.y - t.y, vy: s.vy || 0, dn: s.nib[0] - t.nib[0], vn: s.vn || 0,
        soft: [s.soft[0], s.soft[1] + push * 4.5 * sp.w * Math.E], thin: [s.thin[0], s.thin[1] + push * .3 * sp.w * .7 * Math.E] };
    });
    this.at = time(); this.name = name; this.len = 1000 * Math.max(...this.s.map(k => Math.max(settleTime(k.sp, 1, 0, .0015), settleTime(k.slow, ...k.thin, .004))));
    this.clock.set(0); this.clock.to(1, { duration: this.len, always: true }); this.clock.end = this.at + this.len; // keeps the frame loop awake exactly as long as needed
    return this;
  }
  get still() { return time() - this.at >= this.len; }
  draw(path) { const still = this.still; for (const s of this.sample()) if (!still || !s.ghost) ink(path, s, 1 - Math.min(.5, Math.max(0, s.thin[0])), Math.max(0, s.soft[0]), still); }
}
