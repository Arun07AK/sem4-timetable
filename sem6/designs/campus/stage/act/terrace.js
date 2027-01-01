// The terrace: he sits on the edge at sunset and swings his legs. Nothing here repeats. Each leg is a small pendulum that he kicks
// when he feels like it, the feet follow late, and blinking, breathing and glancing each keep their own time.
import { clamp, mix, smooth, ramp, rad, TAU } from '../math.js';
import { Sim, STEP, dice, Blinks } from '../motion.js';
import { SUNSET, light } from '../light.js';
import { look, gaze, softBits, palm } from './body.js';

const on = (t, from, hold) => ramp(t - from, 0, .09) * (1 - ramp(t - from, hold, hold + .5));
// shut fast, held long enough to be read, opened slowly
const winkAt = u => (u < .07 ? 0 : ramp(u, .07, .15) * (1 - ramp(u, .52, .78)));
// in for a second and a half, out for two and a bit, never quite the same twice
const breath = t => { const w = t * .27 + .03 * Math.sin(t * .41) + .02 * Math.sin(t * .23 + 1), u = w - Math.floor(w); return u < .4 ? smooth(u / .4) : 1 - smooth((u - .4) / .6); };

export function terrace({ seed = 11, x = 1.23 } = {}) {
  let S, B, D, L, E, glance, wink, happy, next, quads;
  const seat = { y: .062, z: -.058, thigh: 1.25, shin: 1.3, slope: 66, hand: [.210, .057, -.10], nod: -2, neck: .012 };
  const head = (a = 1) => [rad(seat.nod) - S.get('headY', a) + S.get('drop', a) * 4, S.get('headX', a) + rad(13), rad(15) + S.get('tilt', a) + S.get('sway', a) * .8];
  const bout = first => { L.left = first ? 6 : 3 + Math.floor(D() * 6); L.size = first ? 1 : D.in(.55, 1.05); L.beat = D.in(.52, .62); L.both = !first && D() < .16; };
  const kick = t => {
    if (!L.left) { L.at = t + D.in(4.2, 8.5); bout(); return; }
    const k = L.foot++ % 2 ? 'R' : 'L', d = L.beat * .62, f = (28 + 8 * D()) * L.size * (L.left === 1 ? .6 : 1);
    L.kicks.push({ k, t, d, f }); if (L.both) L.kicks.push({ k: k === 'L' ? 'R' : 'L', t: t + .03, d, f: f * .95 });
    L.left--; L.at = t + L.beat * (L.both ? 2 : 1) * D.in(.94, 1.08);
  };
  const T = {
    seat, camera: { eye: [0, .72, 9], box: [-1.9, -.385, 1.9, -.385 + 3.8 / 3] },
    frame: (w, h, [x0, y0, x1]) => [x0, y0, x1, y0 + h * (x1 - x0) / w],
    start({ gl, rig }) {
      T.tails = softBits(rig);
      S = T.sim = new Sim(); B = new Blinks(seed * 7 + 1); D = dice(seed * 13 + 5); glance = wink = happy = -9; next = D.in(5, 8); E = { at: D.in(2, 3), t: -9, k: 'L' };
      L = { at: .15, left: 0, size: 1, foot: 0, beat: .56, kicks: [] }; bout(true); for (const k of ['kL', 'kR']) S.set(k, rad(3)); // a bout: a few kicks, then he lets them coast
      quads ||= { wall: gl.quad([[-6, 0, -.55], [6, 0, -.55], [6, 3, -.55], [-6, 3, -.55]]), top: gl.quad([[-6, 0, 0], [6, 0, 0], [6, 0, -.55], [-6, 0, -.55]]), face: gl.quad([[-6, -2, 0], [6, -2, 0], [6, 0, 0], [-6, 0, 0]]) };
    },
    step(t) {
      if (t >= L.at) kick(t);
      for (const k of ['L', 'R']) {
        let a = S.get('k' + k), v = S.vel('k' + k), push = 0;
        for (const q of L.kicks) if (q.k === k) { const u = (t - q.t) / q.d; if (u > 0 && u < 1) push += q.f * Math.sin(u * Math.PI) ** 2; }
        let acc = -((TAU * .86) ** 2) * Math.sin(a - rad(3)) - .62 * v + push; if (a < rad(-7)) acc += (rad(-7) - a) * 900 - v * 14; // the heel meets the wall, softly
        v += acc * STEP; S.set('k' + k, a + v * STEP, v);
        const work = clamp(push / 30); S.spring('lift' + k, work, 3, .9); S.spring('f' + k, a, 3.1, .42); S.spring('thigh' + k, work * rad(4) + Math.max(0, a) * .06, 3, .8);
      }
      L.kicks = L.kicks.filter(q => t < q.t + q.d);
      B.step(t, t - wink > 1.2); if (t > next) { glance = t; next = t + D.in(9, 19); }
      if (t > E.at) { E.t = t; E.k = D() < .5 ? 'L' : 'R'; E.at = t + D.in(2.6, 5.2); } // an ear flicks, one at a time
      // the eyes go first, the head comes after
      const us = Math.max(on(t, glance, 1.7), on(t, wink, 1.15), on(t, happy, 1.5)); look(S, [mix(rad(-9), rad(-1), us), mix(rad(-7), rad(2.5), us)], { eyes: 9, head: 1.5, z: .78 });
      S.spring('tilt', us * rad(1.5) + on(t, wink, .62) * rad(7) + on(t, happy, 1.1) * rad(-5), 2.3, .62); S.spring('drop', on(t, wink, .5) * .012 + on(t, happy, .8) * .008, 3, .6);
      S.spring('sway', (S.get('kL') - S.get('kR')) * .02 + rad(1.1) * Math.sin(t * .53 + .7) * Math.sin(t * .19), 1.6, .7); // the shoulder on the kicking side goes back a little
    },
    tap(t) {
      if (t - happy < 1.6 || t - wink < .25) return;
      if (t - wink < 2.5) { happy = t; for (const k of ['L', 'R']) L.kicks.push({ k, t: t + .12, d: .3, f: 26 }); L.at = Math.max(L.at, t + 2.4); } else wink = t;
      B.soon(t, t + D.in(2.2, 4));
    },
    pose({ bruno, rig }, t, a) {
      const g = n => S.get(n, a), f = bruno.face, br = breath(t), h = head(a), sw = g('sway'); bruno.packed = false;
      rig.shift('spine', [0, -.042, 0]).shift('chest', [0, -.041, 0]).shift('head', [0, seat.neck, 0]); // he settles into himself when he sits
      rig.t = [x, seat.y - rig.rest('hips')[1], seat.z];
      rig.turn('hips', rad(-12)).turn('spine', rad(-3) - br * rad(.8), sw * .6, rad(.8) - sw * .5).turn('chest', rad(-3) - br * rad(1.9), sw, rad(.8) + sw * .4).turn('neck', rad(9) + br * rad(1)).turn('head', h[0] + br * rad(1), h[1], h[2]);
      { const u = t - E.t, k = Math.exp(-5 * u) * Math.sin(u * 17); if (u < 1.2) rig.turn('ear' + E.k, k * rad(-7), 0, k * rad(E.k === 'L' ? -15 : 15)); }
      for (const [k, s] of [['L', 1], ['R', -1]]) {
        const knee = g('k' + k), foot = g('f' + k), th = rad(-seat.slope) - g('thigh' + k); rig.s[rig.at['thigh' + k]] = seat.thigh; rig.s[rig.at['shin' + k]] = seat.shin;
        rig.turn('thigh' + k, th + rad(5), s * rad(9), 0).turn('shin' + k, -th - knee, 0, 0);
        const droop = rad(38) * (1 - clamp(foot / rad(70)) * .9) - g('lift' + k) * rad(10); rig.turn('foot' + k, droop - (foot - knee) * .9, s * rad(4), 0).turn('toe' + k, clamp((knee - foot) * .5, rad(-14), rad(14)));
        rig.pin('hand' + k, [x + s * (seat.hand[0] - (s > 0 ? .008 : 0)), seat.hand[1], seat.hand[2]], palm(k, [s * 1, -.34, .62], [0, -1, 0]), [s * .55, -.1, -1]); rig.pins['hand' + k].give = 1.3; // palms stay; the elbow takes up what the shoulder does
      }
      bruno.hand.flatL = bruno.hand.flatR = bruno.lap = 1;
      const b = B.now(t), u = t - happy, j = ramp(u, .02, .12) * (1 - ramp(u, 1, 1.35)); f.blinkL = Math.max(b, j); f.blinkR = Math.max(b, winkAt(t - wink), j);
      f.smile = .25 + .75 * Math.max(on(t, wink, .8), on(t, happy, 1.3), .25 * on(t, glance, 1.6)); gaze(S, f, a);
    },
    light: () => light(SUNSET, [x + .12, .3, -.2], 1),
    catchers: () => [{ quad: quads.wall, dark: [.79, .62, .45], deep: [.72, .52, .35], key: .75, sky: .5 }, { quad: quads.top, dark: [.80, .62, .45], deep: [.55, .38, .25], key: .75, sky: .8 }, { quad: quads.face, dark: [.79, .60, .42], deep: [.66, .46, .30], key: .72, sky: .6 }],
  };
  return T;
}
