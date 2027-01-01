// Bruno's skeleton. Every rotation is given in his own axes (x to his left, y up, z forward), as if every bone stood upright at rest,
// so nothing here depends on how the bones were rolled in Blender. Hands and feet can be pinned to a place and the arm or leg follows.
import { V, Q, clamp } from './math.js';

const LIMBS = { handL: ['upperArmL', 'forearmL', 'handL'], handR: ['upperArmR', 'forearmR', 'handR'], footL: ['thighL', 'shinL', 'footL'], footR: ['thighR', 'shinR', 'footR'] };

export class Rig {
  constructor(bones) {
    this.bones = bones; this.n = bones.length; this.at = Object.fromEntries(bones.map((b, i) => [b.name, i]));
    this.order = bones.map((b, i) => i).sort((a, b) => this.depth(a) - this.depth(b));
    this.off = bones.map(b => (b.parent < 0 ? b.pos : V.sub(b.pos, bones[b.parent].pos)));
    // The way each bone points: towards its first child. Ends borrow the parent's.
    this.dir = bones.map((b, i) => { const c = bones.find(x => x.parent === i && !/^ear|^pack|^thigh[LR]$/.test(x.name)) || bones.find(x => x.parent === i); return V.norm(c ? V.sub(c.pos, b.pos) : [0, 1, 0]); });
    this.P = bones.map(b => b.pos); this.G = bones.map(() => Q.id()); this.skin = new Float32Array(this.n * 12);
    this.clear();
  }
  depth(i) { let d = 0; for (let p = this.bones[i].parent; p >= 0; p = this.bones[p].parent) d++; return d; }
  rest(name) { return this.bones[this.at[name]].pos; }
  clear() { this.q = this.bones.map(() => null); this.s = new Float64Array(this.n).fill(1); this.t = [0, 0, 0]; this.r = Q.id(); this.hips = [0, 0, 0]; this.move = {}; this.pins = {}; this.abs = {}; this.tails = null; return this; }
  // Turn a bone: nod, turn, tip, in radians. Calls add up in order.
  turn(name, x = 0, y = 0, z = 0) { const i = this.at[name], q = Q.euler(x, y, z); this.q[i] = this.q[i] ? Q.mul(this.q[i], q) : q; return this; }
  // Shift a bone away from its place on its parent, in the parent's own space. For settling into a seat.
  shift(name, v) { this.move[this.at[name]] = v; return this; }
  // Hold a hand or foot: p is where the wrist or ankle goes, q its turn in the world, pole the way the elbow or knee points.
  // Instead of values, give a function of the rig that works them out once the body is in place.
  pin(name, p, q, pole) { this.pins[name] = typeof p === 'function' ? p : { p, q, pole }; return this; }
  // Turn a bone to face a fixed way in the world, whatever the body under it does.
  face(name, q) { this.abs[this.at[name]] = q; return this; }

  #one(i) {
    const b = this.bones[i], p = b.parent;
    if (p < 0) { this.P[i] = V.add(this.t, Q.turn(this.r, this.off[i])); this.G[i] = this.q[i] ? Q.mul(this.r, this.q[i]) : this.r; return; }
    let o = this.off[i]; if (b.name === 'hips') o = V.add(o, this.hips); if (this.move[i]) o = V.add(o, this.move[i]);
    const s = this.s[p]; if (s !== 1) o = V.mad(o, this.dir[p], V.dot(o, this.dir[p]) * (s - 1));
    this.P[i] = V.add(this.P[p], Q.turn(this.G[p], o)); this.G[i] = this.abs[i] || (this.q[i] ? Q.mul(this.G[p], this.q[i]) : this.G[p]);
  }
  solve() {
    for (const i of this.order) this.#one(i);
    for (const k in this.pins) this.#reach(k);
    this.tails?.(this);
    const S = this.skin;
    for (let i = 0; i < this.n; i++) {
      const [x, y, z, w] = this.G[i], p = this.P[i], j = this.bones[i].pos, s = this.s[i], d = this.dir[i], o = i * 12;
      // columns of the turn
      let a = 1 - 2 * (y * y + z * z), b = 2 * (x * y - z * w), c = 2 * (x * z + y * w), e = 2 * (x * y + z * w), f = 1 - 2 * (x * x + z * z), g = 2 * (y * z - x * w), h = 2 * (x * z - y * w), k = 2 * (y * z + x * w), l = 1 - 2 * (x * x + y * y);
      if (s !== 1) { // longer along its own length only
        const t = s - 1, u = a * d[0] + b * d[1] + c * d[2], v = e * d[0] + f * d[1] + g * d[2], q = h * d[0] + k * d[1] + l * d[2];
        a += u * d[0] * t; b += u * d[1] * t; c += u * d[2] * t; e += v * d[0] * t; f += v * d[1] * t; g += v * d[2] * t; h += q * d[0] * t; k += q * d[1] * t; l += q * d[2] * t;
      }
      S[o] = a; S[o + 1] = b; S[o + 2] = c; S[o + 3] = p[0] - a * j[0] - b * j[1] - c * j[2];
      S[o + 4] = e; S[o + 5] = f; S[o + 6] = g; S[o + 7] = p[1] - e * j[0] - f * j[1] - g * j[2];
      S[o + 8] = h; S[o + 9] = k; S[o + 10] = l; S[o + 11] = p[2] - h * j[0] - k * j[1] - l * j[2];
    }
    if ('hips' in this.at && 'root' in this.at) S.copyWithin(this.at.root * 12, this.at.hips * 12, this.at.hips * 12 + 12); // the few points left on the root follow the hips
    return this;
  }
  #reach(k) {
    const [u, f, h] = LIMBS[k].map(n => this.at[n]), pin = typeof this.pins[k] === 'function' ? this.pins[k](this) : this.pins[k], A = this.P[u], ou = V.sub(this.bones[f].pos, this.bones[u].pos), of = V.sub(this.bones[h].pos, this.bones[f].pos);
    let l1 = V.len(ou) * this.s[u], l2 = V.len(of) * this.s[f], to = V.sub(pin.p, A), d = V.len(to);
    // A toy's limbs may give a little before a planted foot or palm is allowed to slide.
    const far = d / ((l1 + l2) * .985); if (far > 1) { const k = Math.min(far, pin.give || 1.4); this.s[u] *= k; this.s[f] *= k; l1 *= k; l2 *= k; } const way = V.norm(to);
    const max = (l1 + l2) * .9985, min = Math.abs(l1 - l2) * 1.02 + 1e-4; d = clamp(d, min, max);
    // Plane of the bend: the pole with the reaching direction taken out.
    let pole = V.norm(V.mad(pin.pole, way, -V.dot(pin.pole, way)));
    const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), s = Math.sqrt(1 - c * c), knee = V.add(A, V.add(V.mul(way, l1 * c), V.mul(pole, l1 * s))), end = V.mad(A, way, d);
    const frame = (dir, pole) => { const y = V.norm(dir), x = V.norm(V.cross(y, pole)), z = V.cross(x, y); return Q.basis(x, y, z); };
    const back = k[0] === 'h' ? [0, 0, -1] : [0, 0, 1]; // elbows bend back, knees forward
    const was1 = frame(ou, back), was2 = frame(of, back), now1 = frame(V.sub(knee, A), pole), now2 = frame(V.sub(end, knee), pole);
    this.G[u] = Q.mul(now1, Q.inv(was1)); this.P[f] = knee; this.G[f] = Q.mul(now2, Q.inv(was2)); this.P[h] = end;
    this.G[h] = typeof pin.q === 'function' ? pin.q(this.G[f]) : pin.q || (this.q[h] ? Q.mul(this.G[f], this.q[h]) : this.G[f]);
    for (const i of this.order) if (this.bones[i].parent === h) this.#one(i);
    (this.miss ||= {})[k] = Math.max(0, V.len(to) - max); (this.gave ||= {})[k] = far;
  }
  // Where a point that sits at p in the rest pose, fixed to a bone, is now.
  place(name, p) { const i = this.at[name]; return V.add(this.P[i], Q.turn(this.G[i], V.sub(p, this.bones[i].pos))); }
}
