// Paper Flight. He crouches on a folded timetable, pushes off, goes round behind the campus with the printed side leaning towards us,
// comes back through the turn and finds his balance. Then the plane keeps breathing under him and his knees answer it.
import { V, Q, clamp, mix, ramp, rad, TAU, smooth } from '../math.js';
import { Sim, STEP, dice, Blinks, curve, path } from '../motion.js';
import { DAY, light } from '../light.js';
import { plane, view } from '../props.js';
import { look, gaze, softBits, plant, aim, palm } from './body.js';

const TOP = .0075;
const on = (t, from, a, hold, b) => ramp(t - from, 0, a) * (1 - ramp(t - from, a + hold, a + hold + b));
const nose = (yaw, up, bank) => Q.mul(Q.mul(Q.axis([0, 1, 0], yaw), Q.axis([1, 0, 0], -up)), Q.axis([0, 0, 1], bank)); // bank > 0: his left wing goes up

// ---- the first two seconds
// where the plane is, in the scene
const WAY = path([[0, .34, .165, .44], [.16, .325, .158, .45], [.34, .44, .185, .42], [.58, .66, .33, .10], [.82, .90, .375, -.18], [1.08, 1.10, .31, -.14], [1.34, 1.215, .145, .18], [1.60, 1.20, .135, .27], [1.95, 1.18, .165, .28], [2.4, 1.18, .155, .28]]);
const YAW = curve([[0, rad(78)], [.2, rad(80)], [.5, rad(94)], [.8, rad(80)], [1.1, rad(60)], [1.4, rad(67)], [1.75, rad(78)], [2.3, rad(75)]]);
const UP = curve([[0, 0], [.17, rad(-2)], [.36, rad(18)], [.60, rad(21)], [.85, rad(3)], [1.10, rad(-9)], [1.36, rad(7)], [1.62, rad(16)], [1.95, rad(10)], [2.3, rad(12)]]);
const BANK = curve([[0, rad(12)], [.16, rad(13)], [.36, rad(8)], [.5, rad(9)], [.78, rad(44)], [1.02, rad(42)], [1.34, rad(8)], [1.62, rad(25)], [1.9, rad(17)], [2.2, rad(19)]]);
// the body over it: hips above the paper, how low he sits, how far he leans
const HIPS = path([[0, .02, .098, -.08], [.14, .02, .082, -.095], [.30, 0, .185, .02], [.46, 0, .150, .01], [.80, 0, .112, .0], [1.08, 0, .118, .0], [1.36, 0, .078, -.01], [1.66, 0, .158, .0], [1.95, 0, .124, -.015], [2.3, 0, .134, -.015]]);
const FOLD = curve([[0, rad(61)], [.14, rad(69)], [.30, rad(20)], [.5, rad(26)], [.85, rad(34)], [1.1, rad(28)], [1.34, rad(36)], [1.66, rad(8)], [2.0, rad(17)], [2.3, rad(13)]]);      // chest over the knees
const SIDE = curve([[0, rad(-4)], [.3, 0], [.62, rad(-4)], [.84, rad(10)], [1.06, rad(8)], [1.36, rad(-9)], [1.62, rad(6)], [1.92, rad(-2)], [2.3, 0]]);                        // into the turn
const TURN = curve([[0, rad(-66)], [.14, rad(-66)], [.3, rad(-52)], [.6, rad(-62)], [1.0, rad(-52)], [1.5, rad(-50)], [2.3, rad(-50)]]);                                          // hips, seen from the nose
const LEAD = curve([[0, rad(34)], [.05, rad(54)], [.45, rad(56)], [.62, rad(34)], [.95, rad(-2)], [1.3, rad(22)], [1.62, rad(46)], [1.9, rad(20)], [2.1, rad(8)], [2.6, rad(9)]]), LEAP = curve([[0, rad(4)], [.06, rad(16)], [.5, rad(10)], [.8, rad(-4)], [1.1, rad(-8)], [1.5, rad(6)], [2, rad(2)]]); // where the eyes go
const FL = [.03, 0, .245], FR = [-.035, 0, -.235], BASE = rad(19), BACK = rad(-96), KNEE = [-.4, .8, .6]; // the back foot and knee turn out along the leg
// where the arms point in the picture: one ahead, one trailing, always clear of the body. [right, up, towards us]
const AHEAD = path([[0, .8, -.5, .3], [.2, .8, -.35, .3], [.36, .93, .26, .14], [.6, .97, .20, .10], [.85, .98, .06, .10], [1.08, .97, .20, .08], [1.36, .84, .50, .06], [1.6, .98, -.10, .12], [1.9, .97, .22, .08], [2.3, .98, .15, .08]]);
const TRAIL = path([[0, -.97, .02, .16], [.15, -.93, .30, .08], [.34, -.80, -.58, .14], [.6, -.97, .12, .06], [.85, -.92, .36, .0], [1.08, -.95, .26, .0], [1.36, -.90, .42, .08], [1.62, -.86, -.50, .10], [1.92, -.97, -.20, .10], [2.3, -.95, -.30, .10]]);
const OUT = 1.03; // as long as his arms really are, a hair over

export function flight({ seed = 5, quick = false, print = null, scenery = [], perch = [0, 0] } = {}) {
  let S, B, D, craft, views, ink, flip, flips, floor, peek, next;
  const REST = 2.9, START = quick ? REST : 0; // repeat visits begin exactly where the still is: a small gust, his knees take it, a wink
  // perch moves the place where he comes to rest, for wide screens where he flies above the campus
  const way = t => { const k = quick ? 1 : ramp(t, .4, 1.5), w = WAY(t); return [w[0] + perch[0] * k, w[1] + perch[1] * k, w[2]]; };
  const gust = t => { const u = t - START - .22; return quick && u > 0 && u < 2.5 ? Math.exp(-3.1 * u) * Math.sin(8.2 * u) : 0; };
  const hover = t => [Math.sin(t * 1.31) * .6 + Math.sin(t * .83 + 1) * .4, Math.sin(t * 1.07 + .6) * .55 + Math.sin(t * 1.73) * .45, Math.sin(t * .91 + 2) * .6 + Math.sin(t * 1.47) * .4];
  const F = {
    length: quick ? 1.6 : 2.3, rest: REST - START, top: 1.5 + Math.max(0, perch[1]), low: .2, camera: { eye: [perch[0], .72, 9], /* the eye goes along, so he is seen from where his still was taken */ box: [-2, -.24, 2, -.24 + 4 / 3] }, still: 0,
    frame: (w, h, [x0, y0, x1]) => [x0, y0, x1, y0 + h * (x1 - x0) / w],
    start({ gl, rig, bruno }) {
      ink = gl;
      S = F.sim = new Sim(); F.tails = softBits(rig, 1.15); B = new Blinks(seed * 31 + 3); D = dice(seed * 17 + 1); B.soon(0, quick ? 2.6 : 2.9); flip = -9; flips = 0; peek = 1.72; next = 7;
      if (quick) { for (let t = -REST; t < 0; t += STEP) F.step(t); peek = REST - .2; B = new Blinks(seed * 31 + 3); D = dice(seed * 17 + 1); B.soon(0, 2.6); } // the first visit, unseen, so that he starts in the very pose of the still
      craft ||= plane(gl, bruno.model.props); if (print) craft.print = gl.texture(print, 0, 0, { mips: true }); floor ||= gl.quad([[-5, 0, 3], [5, 0, 3], [5, 0, -5], [-5, 0, -5]]);
      views ||= scenery.map(v => view(gl, v, F.camera.eye));
    },
    step(t0) {
      const t = t0 + START, u = t - flip, tricks = u < 1.5;
      if (!tricks) B.step(t0, t - peek > 1); if (t > next) { peek = t; next = t + D.in(8, 15); }
      const us = Math.max(on(t, peek, .1, 1.4, .5), on(t, flip, .1, 1.6, .4)), live = ramp(t, 2, 2.8);
      look(S, [mix(LEAD(t), rad(6), us) + live * (1 - us) * rad(16) * Math.sin(t * .37), mix(LEAP(t), rad(3), us) - live * (1 - us) * rad(5)], { eyes: 11, head: 2.3, z: .72 });
      S.spring('cock', on(t, peek, .1, .75, .5) * rad(6) * (t < 3 ? 1 : .6), 2.4, .6);
      S.spring('flex', clamp(-WAY(t + .02)[1] * 0 + (WAY(Math.min(t, 2.4) + .03)[1] - 2 * WAY(Math.min(t, 2.4))[1] + WAY(Math.max(0, Math.min(t, 2.4) - .03))[1]) / .0009 * .012, -.2, .28), 4.5, .28);
    },
    tap(t0) { const t = t0 + START; if (t < 1.9 || t - flip < 1.7) return; flip = t; flips++; next = t + D.in(7, 12); B.soon(t0, t0 + 2.6); },
    pose({ bruno, rig }, t0, a) {
      const t = t0 + START, live = ramp(t, 1.9, 3), h = hover(t), u = t - flip, g = n => S.get(n, a), f = bruno.face;
      // the trick: he springs up, the plane rolls once under him, he lands on the printed side again
      const load = on(u, 0, .12, .02, .12), air = clamp((u - .2) / .5), up = u > .2 && u < .7 ? 4 * air * (1 - air) * .2 : 0, spin = smooth((u - .2) / .46) * (u < .7 ? 1 : 0), give = Math.exp(-Math.max(0, u - .7) * 5.5) * Math.sin(Math.max(0, u - .7) * 15) * (u > .7 ? 1 : 0), tuck = on(u, .24, .12, .2, .14);
      const w = way(t), gu = gust(t), p = [w[0] + live * h[0] * .008, w[1] + live * h[1] * .012 - gu * .075 - load * .02 - give * .05 - tuck * .03, w[2]], pitch = UP(t) + live * h[2] * rad(1.6) + gu * rad(9) - give * rad(4), bank = BANK(t) + live * h[0] * rad(1.8) - gu * rad(7), q = nose(YAW(t), pitch, bank), base = { p, q: nose(YAW(t), pitch, bank) };
      const flex = g('flex') + live * h[1] * .02 + give * .12; craft.put(p, Q.mul(q, Q.axis([0, 0, 1], spin * TAU)), [flex, flex]);
      // body
      const s = HIPS(t), lift = up - load * .05 - give * .055 + gu * .055; rig.t = base.p; rig.r = base.q;
      const calm = 1 - .55 * live, hp = [s[0], s[1] + TOP + lift - live * h[1] * .007, s[2]]; rig.hips = V.sub(hp, rig.rest('hips'));
      rig.turn('hips', FOLD(t) * .35 + load * rad(10) + pitch * .45 * calm, TURN(t), SIDE(t) * .4 - (bank - BASE) * .3 - BASE * .5); rig.turn('spine', FOLD(t) * .3 + load * rad(8), rad(6), SIDE(t) * .3 - bank * .2); rig.turn('chest', FOLD(t) * .35 + load * rad(8), rad(8), SIDE(t) * .3 - bank * .15);
      const breathe = Math.sin(t * 1.55) * .5 + .5; rig.turn('chest', -breathe * rad(1.4) * live);
      rig.face('head', Q.euler(-g('headY') + load * rad(8) - tuck * rad(6), g('headX'), rad(7) * ramp(t, 1.5, 2.2) + g('cock') + (bank - BASE) * .3 + live * h[0] * rad(1)));
      // legs: soles stay on the paper, or tuck up while it rolls
      const pushing = on(t, .2, .1, .0, .14);
      plant(rig, 'L', base, V.add(FL, [0, TOP + up + tuck * .05, 0]), { yaw: rad(-22), lift: tuck * rad(24), pole: Q.turn(q, KNEE) });
      plant(rig, 'R', base, V.add(FR, [0, TOP + up + tuck * .05, 0]), { yaw: BACK, lift: Math.max(pushing * rad(38), tuck * rad(30), on(t, 1.36, .1, .05, .2) * rad(10)), pole: Q.turn(q, [Math.sin(BACK), .25, Math.cos(BACK)]) });
      for (const k of ['thighL', 'shinL', 'thighR', 'shinR']) rig.s[rig.at[k]] = 1.38;
      // arms: a wide, honest balance. The air gets under them when he drops.
const air2 = d => V.add(d, [0, gu * .55 - load * .7 + up * 3.4 + give * .45, 0]); aim(rig, 'L', V.add(air2(AHEAD(t)), [0, h[0] * .05 * live, 0]), { reach: OUT - load * .15, bend: .5, give: 1.05 }); aim(rig, 'R', V.add(air2(TRAIL(t)), [0, -h[0] * .05 * live, 0]), { reach: OUT - load * .15, bend: .5, give: 1.05 });
      if (t < .36) { const away = ramp(t, .155, .27), touch = V.add(p, Q.turn(q, [-.115, TOP + .094, .12])); if (away < 1) { const was = rig.pins.handL; rig.pin('handL', r => { const o = was(r), q0 = palm('L', Q.turn(q, [-.35, -1, .1]), Q.turn(q, [1, -.3, 0])); return { p: V.mix(touch, o.p, away), q: G => Q.slerp(q0, o.q(G), away), pole: V.mix([.9, .2, -.4], o.pole, away) }; }); } }
      bruno.hand.pointL = ramp(t, 1.5, 1.9) * (1 - tuck);  bruno.hand.openR = 1 - .3 * live; const spread = on(t, .3, .1, 1.05, .2) * (1 - tuck); bruno.hand.openL = Math.max(spread * (1 - bruno.hand.pointL), .8 * (1 - ramp(t, .18, .3)));
      // face
      const wink = quick ? on(t, REST + .78, .08, .34, .26) : t < REST ? on(t, 1.84, .08, .34, .26) : 0, joy = on(u, .62, .1, .9, .35), b = B.now(t0); f.blinkR = Math.max(b, wink, joy); f.blinkL = Math.max(b, joy); f.smile = clamp(.35 + on(t, 1.6, .2, .9, .6) * .6 + joy); f.oh = on(u, .2, .08, .3, .12) * .9 + on(t, 1.22, .1, .14, .2) * .6; gaze(S, f, a);
    },
    print(p) { craft.print = ink.texture(p, 0, 0, { mips: true }); },
    light: () => light(DAY, [.75 + perch[0] * .5, .45 + perch[1] * .5, 0], 1.45 + Math.abs(perch[1]) * .5, 5 + Math.abs(perch[1])),
    solids: () => craft.bits,
    plates: () => views,
    catchers: () => [{ quad: floor, dark: [.60, .59, .57], deep: [.36, .35, .33], key: .42, sky: .5 }],
  };
  return F;
}
