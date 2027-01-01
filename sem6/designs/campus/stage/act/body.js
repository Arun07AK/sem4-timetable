// The parts of acting every scene shares: standing on something that moves, arms that travel in arcs, eyes before head,
// and soft things that arrive late.
import { V, Q, clamp, mix, rad } from '../math.js';

// Ears, pack: a point on a string. It wants to be where the body puts it, and gets there late.
// hz: how stiff. z: how soon it calms down. most: the furthest it may bend, in radians.
export class Tails {
  constructor(list) { this.list = list.map(([bone, tip, hz, z, gain = 1, most = .7]) => ({ bone, tip, hz, z, gain, most })); }
  aim(r, b) { const i = r.at[b.bone], p = r.bones[i].parent; return V.add(r.P[i], Q.turn(r.G[p], V.sub(b.tip, r.bones[i].pos))); } // where the tip would be if it were stiff
  step(S, r) { for (const b of this.list) { S.spring3('tail' + b.bone, this.aim(r, b), b.hz, b.z); } }
  pose(S, r, a) {
    for (const b of this.list) {
      const i = r.at[b.bone], p = r.bones[i].parent, to = this.aim(r, b); r.G[i] = r.q[i] ? Q.mul(r.G[p], r.q[i]) : r.G[p]; if (!(('tail' + b.bone + 'x') in S.names)) continue;
      const was = V.sub(to, r.P[i]), now = V.add(was, V.mul(V.sub(S.get3('tail' + b.bone, a), to), b.gain)), axis = V.cross(was, now), s = V.len(axis); if (s < 1e-9) continue;
      r.G[i] = Q.mul(Q.axis(V.mul(axis, 1 / s), b.most * Math.tanh(Math.atan2(s, V.dot(was, now)) / b.most)), r.G[i]);
    }
  }
}
// Ears: late, past the mark once, then still. The right one is a little quicker, so they never move as a pair.
export const softBits = (rig, k = 1) => new Tails([...['L', 'R'].map((s, i) => ['ear' + s, V.add(rig.rest('ear' + s), [0, .1, 0]), 2.7 + i * .25, .46, k, .62]), ...('pack' in rig.at ? [['pack', V.add(rig.rest('chest'), [0, -.12, -.16]), 5, .35, .5 * k, .16]] : [])]);

// In AK's acting drawings his arms are a quarter longer than on the standing sheet, and all of it is bare forearm. One length for a whole scene: it never changes while he moves.
export const arms = (rig, [upper, fore] = [1.08, 1.48]) => { for (const k of ['L', 'R']) { rig.s[rig.at['upperArm' + k]] = upper; rig.s[rig.at['forearm' + k]] = fore; } };

// A foot on a surface. at: where the ball of the foot touches, in the surface's own space. lift: heel off the ground (or toes, when negative).
export function plant(rig, k, base, at, { yaw = 0, lift = 0, tip = 0, pole = null } = {}) {
  const F = Q.mul(base.q, Q.mul(Q.euler(0, yaw, 0), Q.euler(lift, 0, tip))), toe = rig.rest('toe' + k), foot = rig.rest('foot' + k), pivot = lift >= 0 ? [toe[0], 0, toe[2]] : [foot[0], 0, foot[2] - .03], from = lift >= 0 ? [0, 0, 0] : V.sub(pivot, [toe[0], 0, toe[2]]);
  const touch = V.add(base.p, Q.turn(base.q, V.add(at, Q.turn(Q.euler(0, yaw, 0), from)))), ankle = V.add(touch, Q.turn(F, V.sub(foot, pivot)));
  rig.pin('foot' + k, ankle, F, pole || Q.turn(Q.mul(base.q, Q.euler(0, yaw, 0)), [0, .15, 1])); if (lift > 0) rig.turn('toe' + k, -lift * .9);
}
// An arm by where it points from the shoulder, in the chest's space: round 0 is ahead, 90 straight out to the side; up -90 hangs, 90 is overhead;
// reach 1 is a straight arm. Moving these makes arcs, never straight lines. hand: extra turn of the wrist.
export function arm(rig, k, { round, up, reach = .97, elbow = 0, hand = [0, 0, 0] }) {
  const s = k === 'L' ? 1 : -1, u = rig.rest('upperArm' + k), f = rig.rest('forearm' + k), h = rig.rest('hand' + k), long = r => V.len(V.sub(f, u)) * r.s[r.at['upperArm' + k]] + V.len(V.sub(h, f)) * r.s[r.at['forearm' + k]];
  const d = [Math.cos(up) * Math.sin(round) * s, Math.sin(up), Math.cos(up) * Math.cos(round)], side = [Math.cos(round) * s, 0, -Math.sin(round)], back = V.cross(d, side);
  rig.pin('hand' + k, r => { const C = r.G[r.at.chest], A = r.P[r.at['upperArm' + k]], pole = V.add(V.mul(back, -Math.cos(elbow) * s), V.mul(side, Math.sin(elbow))); return { p: V.add(A, Q.turn(C, V.mul(d, long(r) * reach))), q: G => Q.mul(G, Q.euler(hand[0], hand[1] * s, hand[2] * s)), pole: Q.turn(C, pole) }; });
}
// An arm by where it points in the picture, for poses that must read as a shape: right, up, towards us.
export function aim(rig, k, dir, { reach = 1, bend = 0, give = 1.3 } = {}) {
  const u = rig.rest('upperArm' + k), f = rig.rest('forearm' + k), h = rig.rest('hand' + k), long = r => V.len(V.sub(f, u)) * r.s[r.at['upperArm' + k]] + V.len(V.sub(h, f)) * r.s[r.at['forearm' + k]], d = V.norm(dir);
  rig.pin('hand' + k, r => { const A = r.P[r.at['upperArm' + k]], down = V.norm(V.mad([0, -1, -.35], d, -V.dot([0, -1, -.35], d))), s = k === 'L' ? 1 : -1, side = V.norm(V.cross(d, [0, 1, .001])), m = Q.basis(V.cross(d, down), d, down), was = Q.basis(V.cross([0, -1, 0], [-s, 0, 0]), [0, -1, 0], [-s, 0, 0]); return { p: V.add(A, V.mul(d, long(r) * reach)), q: () => Q.mul(Q.mul(m, Q.inv(was)), Q.euler(0, 0, 0)), pole: V.add(V.mul(down, Math.cos(bend)), V.mul(side, Math.sin(bend) * s)) }; }); rig.pins['hand' + k].give = give;
}
// Eyes are quick, the head follows, and the eyes come back to the middle as it arrives. want: [turn, lift] in the world.
export function look(S, want, { eyes = 11, head = 2.1, z = .8, share = .85 } = {}) { S.spring('eyeX', want[0], eyes, 1); S.spring('eyeY', want[1], eyes, 1); S.spring('headX', want[0] * share, head, z); S.spring('headY', want[1] * share, head, z); }
export function gaze(S, face, a, base = [0, 0]) { face.lookX = clamp((S.get('eyeX', a) - S.get('headX', a)) * .8 + base[0], -.17, .17); face.lookY = clamp((S.get('eyeY', a) - S.get('headY', a)) * .8 + base[1], -.15, .15); }
export const sum = (...a) => a.reduce((p, q) => p.map((x, i) => x + q[i]));

// A hand turned so that the fingers point one way and the palm faces another, both in the world.
export function palm(k, fingers, face) { const s = k === 'L' ? 1 : -1, f = V.norm(fingers), p = V.norm(V.mad(face, f, -V.dot(face, f))), now = Q.basis(V.cross(f, p), f, p), was = Q.basis(V.cross([0, -1, 0], [-s, 0, 0]), [0, -1, 0], [-s, 0, 0]); return Q.mul(now, Q.inv(was)); }
