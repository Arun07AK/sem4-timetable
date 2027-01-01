// Today's Key. The weekday keys of the real week lie under him. He hops along them, Monday first, and every key gives under his weight.
// He stops on today, which stays down. He remembers where he stood, so tomorrow it is one hop. Tap another day and he goes there.
import { V, Q, clamp, mix, smooth, ramp, rad } from '../math.js';
import { Sim, STEP, dice, Blinks } from '../motion.js';
import { DAY, light } from '../light.js';
import { look, gaze, softBits, plant, arm } from './body.js';

const SINK = .045, on = (t, from, a, hold, b) => ramp(t - from, 0, a) * (1 - ramp(t - from, a + hold, a + hold + b));
// today: 0 to 5. last: the key he stood on last time, or null. keys(): [{ left, width, top }] in pixels, top counted down from the lower edge of the scene.
export function keys({ seed = 5, today = 0, last = null, keys: where = null, onKey = null } = {}) {
  let S, B, D, unit = 4 / 390, floor, hop, queue, here, joy, peek, next, bounce; const X0 = -2;
  const list = () => where?.() || Array.from({ length: 5 }, (_, i) => ({ left: 44 + i * 69, width: 66, top: 8 })), mid = i => { const k = list()[i]; return X0 + (k.left + k.width / 2) * unit; }, ground = () => -.24 - (list()[0].top || 0) * unit;
  const T = {
    rest: 2.6, headroom: .1, foot: () => list()[0].top + 34, camera: { eye: [0, .72, 9], box: [-2, -.24, 2, -.24 + 4 / 3] },
    frame(w, h, [x0, y0, x1]) { unit = (x1 - x0) / w; const b = y0 - T.foot() * unit; return [x0, b, x1, b + h * unit]; },
    start({ gl, rig }) {
      S = T.sim = new Sim(); T.tails = softBits(rig, 1.25); B = new Blinks(seed * 31 + 5); D = dice(seed * 17 + 8); joy = bounce = -9; peek = next = 99; hop = null;
      const from = last ?? -1; here = from; queue = []; if (from === today) queue = [[today, .3]]; else for (let i = from; i !== today;) { i += Math.sign(today - from); queue.push([i, i === today ? .34 : .24]); } // on every key if he comes from outside
      if (last !== null && queue.length > 2) queue = [[today, .55]]; T.x = here < 0 ? X0 - .35 : mid(here); S.set('squash', 0); floor ||= gl.quad([[-5, 0, 1.2], [5, 0, 1.2], [5, 0, -1.2], [-5, 0, -1.2]]); B.soon(0, 2.9);
      if (here >= 0) S.set('k' + here, 1);
    },
    step(t) {
      if (!hop && queue.length && t > .05) { const [to, h] = queue.shift(), end = !queue.length, crouch = here < 0 || end ? .10 : .055, air = Math.sqrt(h) * .50; hop = { t, to, from: T.x, x: mid(to), h, crouch, air, end, dir: Math.sign(mid(to) - T.x) }; }
      if (hop) { const u = t - hop.t; if (!hop.left && u > hop.crouch) { hop.left = true; if (here >= 0) S.kick('k' + here, -9); here = -2; S.kick('squash', -.9); }
        if (u >= hop.crouch + hop.air) { here = hop.to; T.x = hop.x; S.kick('squash', 1.25 + hop.h * 1.6); S.kick('k' + here, 16); if (hop.end) { S.kick('wob', hop.dir * 1.6); peek = Math.max(t + .42, 0); next = t + D.in(7, 11); } T.dir = hop.dir; hop = null; } }
      const u = hop ? t - hop.t : 0, low = hop && u < hop.crouch, fly = hop && !low, going = hop || queue.length;
      for (let i = 0; i < 6; i++) if (i === here || ('k' + i) in S.names) S.spring('k' + i, i === here ? 1 : 0, 6.5, .34);
      S.spring('squash', low ? .065 : fly ? -.012 : 0, 5.2, .42); S.spring('wob', 0, 2.1, .32); S.spring('up', low ? rad(-62) : fly ? rad(28) : rad(-58), fly ? 6 : 4, .62); S.spring('round', low ? rad(140) : fly ? rad(78) : rad(66), 5, .7); S.spring('yaw', going ? (hop?.dir || T.dir || 1) * rad(38) : rad(-6), 3, .8); S.spring('tuck', fly && u - hop.crouch < hop.air * .62 ? 1 : 0, 8, .8);
      if (!going) { B.step(t, t - peek > 1); if (t > next) { peek = t; next = t + D.in(8, 15); } if (t > bounce + 3.4 && t > peek + 2.4 && D() < .0016) bounce = t; }
      const us = Math.max(on(t, peek, .1, 1.6, .5), on(t, joy, .1, 1.3, .4));
      look(S, going ? [(hop?.dir || 1) * rad(52), rad(-14)] : [mix(rad(4), rad(2), us), mix(rad(-24), rad(3), us)], { eyes: 11, head: 3, z: .7 }); S.spring('cock', on(t, peek, .1, .8, .5) * rad(-7), 2.4, .6);
    },
    // A tap makes him jump for joy on his key. go(i) sends him to another day.
    tap(t) { if (hop || queue.length) return; joy = t; queue = [[here, .22], [here, .36]]; },
    go(i) { if (hop || queue.length || i === here) return; queue = [[i, .34 + Math.abs(i - here) * .05]]; },
    pose({ bruno, rig }, t, a) {
      const g = n => S.get(n, a), f = bruno.face, u = hop ? t - hop.t - hop.crouch : -1, v = hop ? clamp(u / hop.air) : 0, h = hop && u > 0 ? 4 * v * (1 - v) * hop.h * .72 : 0, sink = here >= 0 ? g('k' + here) * SINK : 0, x = hop ? mix(hop.from, hop.x, v) : T.x, q = g('squash'), wob = g('wob'), tuck = g('tuck'), yaw = g('yaw'), br = Math.sin(t * 1.55) * .5 + .5, y = ground() - sink + h, calm = hop ? 0 : 1, tapping = on(t, bounce, .1, .5, .15) * (Math.sin((t - bounce) * 21) > 0 ? 1 : 0);
      rig.t = [0, 0, 0]; rig.hips = V.sub([x + wob * .03, y + .236 - q * 1.15 + br * .002, .30 - q * .25], rig.rest('hips'));
      rig.turn('hips', q * 3.2 + tuck * rad(6), yaw, wob * -.1).turn('spine', q * 2, 0, wob * .25).turn('chest', q * 1.6 - br * rad(1.5) * calm, 0, wob * .2);
      rig.face('head', Q.euler(-g('headY') + q * 1.2, g('headX'), g('cock') + wob * .2));
      const base = { p: [x, y, .30], q: Q.euler(0, yaw * .8, 0) };
      for (const [k, s] of [['L', 1], ['R', -1]]) plant(rig, k, base, [s * .082, tuck * .055, .01 - tuck * .05], { yaw: s * rad(14), lift: tuck * rad(42) + clamp(q, 0, .1) * rad(60) - (k === 'L' ? tapping * rad(14) : 0), pole: Q.turn(base.q, [s * .25, .1, 1]) });
      for (const [k, s] of [['L', 1], ['R', -1]]) arm(rig, k, { round: g('round'), up: g('up') + s * wob * .6 + Math.sin(t * 1.55 + s) * rad(1.2) * calm, reach: .95, elbow: rad(25) }); bruno.hand.openL = bruno.hand.openR = tuck * .9;
      const glee = on(t, joy, .2, 1.1, .4), b = B.now(t); f.blinkL = f.blinkR = Math.max(b, glee); f.smile = clamp(.3 + on(t, peek, .1, 1, .5) * .5 + glee); f.oh = hop && hop.h > .3 && u > 0 ? Math.sin(v * Math.PI) * .8 * (1 - glee) : 0; gaze(S, f, a);
    },
    after(_, t, a) { if (onKey) for (let i = 0; i < 6; i++) if (('k' + i) in S.names) onKey(i, S.get('k' + i, a)); },
    get on() { return here; },
    light: () => light(DAY, [T.x || 0, .4, .2], 1.0, 4),
    catchers: () => { const y = ground() - (here >= 0 ? S.get('k' + here) * SINK : 0); if (T.fy !== y) { T.fy = y; T.move = true; } return [{ quad: T.quad(y), dark: [.45, .44, .40], deep: [.25, .24, .20], key: .34, sky: .5 }]; },
    quad(y) { const G = T.gl; G.refill(floor, 'pos', new Float32Array([-5, y, .62, 5, y, .62, 5, y, -.1, -5, y, -.1])); return floor; },
  };
  const start = T.start; T.start = c => { T.gl = c.gl; start(c); };
  return T;
}
