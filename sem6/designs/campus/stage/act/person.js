// One Bruno who can be directed. He stands on solid ground with his backpack on, in any scene, and does what he is told.
//
//   const him = person({ seed: 7, at: [0, 0], face: 0 }), stage = createStage(canvas, { act: him, model });  stage.resume();
//
//   him.arrive({ from: [-2.4, 0], to: [0, 0], face: 0 })   walks in, slows, last half step, settles. Gives the plan (see below).
//   him.walk([x, z], { face })                             walks there from wherever he is. Several points make a path: [[x, z], [x, z]].
//   him.turn(face)                                         turns on the spot with real steps, for instance half away from us before he goes.
//   him.look([x, y, z], hold = 0)                          looks at a place in the scene: eyes, then head, then a little chest, as far back as over his shoulder (110 degrees).
//                                                          hold: seconds, 0 keeps looking.
//   him.look('you')   him.look(null)                       looks at the student; looks where he likes.
//   him.notice([x, y, z], how)                             an answer was given there. He looks, reacts, looks at the student. Never the same twice running.
//                                                          how: 'nod' 'smile' 'surprise' 'lean' 'hitch' 'tilt', or nothing and he chooses.
//   him.nod()  him.smile(1, 1.5)  him.surprise()  him.tilt()  him.hitch()  him.lean([x, y, z])     one thing by itself
//   him.ready(k, towards)                                  0 to 1, as often as you like: he follows your finger. Knees, both hands to the straps, eyes up.
//                                                          towards: an angle; his body already turns a little that way.
//   him.go({ path: [[x, z], ...] })                        springs off and runs along it. Or say where every foot lands: him.go({ falls: [[x, y, z], ...] }).
//       a fall may also be { at: [x, y, z], t, foot: 'L', air, top }   t: seconds after the call   air: how long the flight to it lasts   top: how high that flight goes
//       beat: .30 from one footfall to the next, air: .17 of it is flight   (for falls without t)     takeoff: seconds from the call until he leaves the ground
//       progress: t => s, until: .85   he follows your own movement along the path instead (s in units, t in seconds after the call); steps: how many
//       turn: how far his body is turned, if not along the path    look: where he looks meanwhile, for instance 'you'
//       stop: true  he lands on the last one and settles, face: the way he then looks               away from us in depth is z below 0
//   him.ground = (x, z, t) => y                            if the ground gives way under him (a key, a step). His feet and then his body go with it.
//   him.on = e => {}                                       { type: 'land' | 'lift' | 'takeoff' | 'settled' | 'gone', t, foot: 'L' | 'R', at: [x, y, z], force: 0..1 }
//
// Every plan is { start, takeoff, falls: [{ t, foot, at, air }], end }: exact times on the stage's clock and exact places, known when the call returns.
// him.hipsAt(t) and him.headAt(t) say where he will be, so that a page can follow him. him.now is the clock.
// Everything can be called at any moment. What he is doing changes from where he is, with the speed he has.
// Calls are written down in him.script ([t, name, ...args]), so stage.seek(t) shows the same moment again. person({ script: [...] }) plays one from the start.
// Units: 1 is his height without the ear. y 0 is the ground, +x is to our right, +z comes towards us. face 0 looks at us, PI / 2 to our right, in radians.
// The scene is yours: camera { eye, box } or a function of the time, frame, light, solids, plates, catchers. Left out, he gets daylight and a floor.
import { V, Q, clamp, mix, smooth, ramp, rad, TAU } from '../math.js';
import { Sim, STEP, dice, Blinks } from '../motion.js';
import { DAY, light } from '../light.js';
import { softBits, palm } from './body.js';

const HALF = .098, NARROW = .06, TOES = .067, SOLE = .045, OUTWARD = rad(8), G = 8.9, TALL = -.013, ROOM = .085; // half his stance; the same while walking; ball of the foot ahead of the hips; and ahead of the middle of the sole; gravity for someone this small; how far the hips of someone who stands at ease are below straight legs; the least height of a hip above its ankle
const SIDES = ['L', 'R'], other = k => (k === 'L' ? 'R' : 'L'), sgn = k => (k === 'L' ? 1 : -1);
// What points to `ahead` while a leg hangs straight down, after the shortest turn that brings the leg to d.
const bend = (d, ahead) => { const [x, y, z] = V.norm(d), on = x * ahead[0] + z * ahead[2], k = on / Math.max(.05, 1 - y); return [ahead[0] - k * x, on, ahead[2] - k * z]; };
const fwd = a => [Math.sin(a), Math.cos(a)], near = (a, to) => a + TAU * Math.round((to - a) / TAU); // the same angle, on the turn nearest to another

// A line through keys [time, value, slope] that knows its own speed. Before the first and after the last key it goes straight on.
const track = all => { const keys = all.filter((k, i) => !i || k[0] > all[i - 1][0] + .002);
  const at = (t, d) => {
    const n = keys.length, a = keys[0], z = keys[n - 1]; if (t <= a[0]) return d ? a[2] : a[1] + a[2] * (t - a[0]); if (t >= z[0]) return d ? z[2] : z[1] + z[2] * (t - z[0]);
    let i = 0; while (t > keys[i + 1][0]) i++; const [t0, x0, v0] = keys[i], [t1, x1, v1] = keys[i + 1], h = t1 - t0, u = (t - t0) / h, u2 = u * u, u3 = u2 * u;
    return d ? ((6 * u2 - 6 * u) * (x0 - x1)) / h + (3 * u2 - 4 * u + 1) * v0 + (3 * u2 - 2 * u) * v1 : (2 * u3 - 3 * u2 + 1) * x0 + (u3 - 2 * u2 + u) * h * v0 + (3 * u2 - 2 * u3) * x1 + (u3 - u2) * h * v1;
  };
  return { at: t => at(t, 0), v: t => at(t, 1), end: keys[keys.length - 1][0] };
};
// Slopes for keys that have none: even speed through uneven times, flat at the turning points.
const ease = keys => track(keys.map((k, i) => { if (k.length > 2) return k; const a = keys[i - 1], b = keys[i + 1]; if (!a || !b) return [...k, 0]; const p = (k[1] - a[1]) / (k[0] - a[0]), q = (b[1] - k[1]) / (b[0] - k[0]); return [...k, p * q <= 0 ? 0 : ((b[0] - k[0]) * p + (k[0] - a[0]) * q) / (b[0] - a[0])]; }));
// A path on the ground, by length.
function ground(points) {
  const P = [points[0]]; for (let i = 0; i < points.length - 1; i++) { const a = points[Math.max(0, i - 1)], b = points[i], c = points[i + 1], d = points[Math.min(points.length - 1, i + 2)]; for (let j = 1; j <= 20; j++) { const u = j / 20, f = k => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3); P.push([f(0), f(1)]); } }
  const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const at = s => { let i = 0; while (i < P.length - 2 && s > L[i + 1]) i++; const u = (s - L[i]) / (L[i + 1] - L[i] || 1); return [mix(P[i][0], P[i + 1][0], u), mix(P[i][1], P[i + 1][1], u)]; };
  return { length: L[L.length - 1], at, yaw: s => { const a = at(Math.max(0, s - .03)), b = at(Math.min(L[L.length - 1], s + .03)); return Math.atan2(b[0] - a[0], b[1] - a[1]); } };
}
// How a foot leaves, travels and arrives. toe: heel up at the push. tuck: in the air. strike: below 0 the heel comes down first. push: how long before leaving it starts.
const WALK = { toe: rad(30), tuck: rad(26), strike: rad(-15), push: .17, up: .032 }, SMALL = { toe: rad(16), tuck: rad(14), strike: rad(-3), push: .14, up: .022 }, RUN = { run: true, toe: rad(46), tuck: rad(74), strike: rad(2), push: .09, up: .075 };

export function person(o = {}) {
  const { seed = 7, at: home = [0, 0], face = 0 } = o;
  let S, B, D, floor, now, fresh, line, todo, cx, cz, cy, turn, feet, plan, want, goal, last, idle, spots, body, bones, heard, lastHow, prev;
  // ---- where things are
  const centre = t => [cx.at(t), cz.at(t)], gives = (p, t) => (him.ground ? him.ground(p[0], p[2], t) : 0);
  const ball = (c, yaw, k, half = HALF) => { const [fx, fz] = fwd(yaw), s = sgn(k); return [c[0] + fz * half * s + fx * TOES, 0, c[1] - fx * half * s + fz * TOES]; }; // where the ball of a foot belongs when he stands at c
  const sole = (p, yaw) => { const [x, z] = fwd(yaw); return [p[0] - x * SOLE, p[1], p[2] - z * SOLE]; };
  const move = (k, t) => { const M = feet[k]; let m = M[0]; for (const x of M) if (x.t0 <= t) m = x; return m; }, coming = (k, t) => feet[k].find(m => m.t0 > t);
  function foot(k, t) { // the ball of the foot, its turn, and whether it stands
    const m = move(k, t); if (t >= m.t1) return { p: m.p1, yaw: m.yaw1, on: true, m, give: gives(m.p1, t) };
    if (m.rel) { const u = clamp((t - m.t0) / (m.t1 - m.t0)), H = him.hipsAt(t); return { p: H.map((x, i) => x + m.rel[i].at(t)), yaw: mix(m.yaw0, m.yaw1, smooth(u)), on: false, m, u, give: mix(gives(m.p0, t), gives(m.p1, t), smooth(u)) }; }
    const h = m.t1 - m.t0, u = clamp((t - m.t0) / h), u2 = u * u, u3 = u2 * u, a = 2 * u3 - 3 * u2 + 1, b = u3 - 2 * u2 + u, c = 3 * u2 - 2 * u3, d = u3 - u2, p = [0, 1, 2].map(i => a * m.p0[i] + b * h * m.v0[i] + c * m.p1[i] + d * h * m.v1[i]);
    p[1] += m.up * Math.sin(Math.PI * u ** .85) ** 2; return { p, yaw: mix(m.yaw0, m.yaw1, smooth(u)), on: false, m, u, give: mix(gives(m.p0, t), gives(m.p1, t), smooth(u)) };
  }
  // How far the heel is up (or the toes, below 0): rolled on at the landing, pushed off at the end, folded under in the air.
  function heel(k, t) {
    const f = foot(k, t), m = f.m; if (!f.on) { const u = f.u, s = m.style; return u < .4 ? mix(s.toe, s.tuck, smooth(u / .4)) : mix(s.tuck, s.strike, smooth((u - .4) / .6)); }
    const n = coming(k, t), land = m.style ? m.style.strike * (1 - smooth((t - m.t1) / .11)) : 0; return land + (n ? n.style.toe * smooth((t - n.t0 + n.style.push) / n.style.push) : 0);
  }

  // ---- plans
  const note = (type, t, more = {}) => heard.push({ type, t, ...more }), swing = (k, t0, t1, p1, yaw1, style, more) => ({ k, t0, t1, p1, yaw1, style, up: style.up, ...more }), hipsV = t => [cx.v(t), cy.v(t), cz.v(t)];
  // How a running foot swings, seen from the hips: behind and folded, then forward with the knee, and at both ends as fast backwards as the hips go forwards, so that it stands still when it meets the ground.
  function carried(m, from, v) {
    const H0 = him.hipsAt(m.t0), H1 = him.hipsAt(m.t1), V0 = hipsV(m.t0), V1 = hipsV(m.t1), h = m.t1 - m.t0, [fx, fz] = fwd(m.yaw1), side = sgn(m.k) * NARROW * .8, at = (ahead, y) => [fx * ahead + fz * side, y, fz * ahead - fx * side], A = m.fresh ? at(.02, -.19) : at(-.075, -.17), B = at(.12, -.18);
    // in a long flight the leg that pushed stays behind, long, and the one that will land reaches ahead
    const tr = m.trail || 0, le = m.lead || 0, put = (x, to, k) => { for (let i = 0; i < 3; i++) x[i] = mix(x[i], to[i], k); }; put(A, at(-.135, -.185), tr); if (m.fresh) put(A, at(.085, -.150), le); put(B, at(.145, -.185), le);
    const R0 = V.sub(from, H0), R1 = V.sub(m.p1, H1), d0 = Math.min(.14 * h, .10 / (V.len(V0) + .1)), d1 = Math.min(.16 * h, .12 / (V.len(V1) + .1)), a = mix(m.fresh ? .30 : .40, clamp((m.behind - m.t0) / h, .25, .55), tr), b = mix(.72, clamp((m.ahead - m.t0) / h, a + .18, .80), le), U = V.sub(v, V0), off = V.add(V.mad(R0, U, d0 * .30), [0, .02, 0]), on = V.add(V.mad(R1, V1, d1 * .30), [0, .018, 0]);
    if (m.air !== undefined) { // it is in the air already: only what is left of the swing, with the knee coming through if it is still behind and there is time
      const ahead = R0[0] * fx + R0[2] * fz, pass = ahead < .04 && h > .13; return [0, 1, 2].map(i => ease([[m.t0, R0[i], U[i]], ...(pass ? [[m.t0 + .55 * h, mix(A[i], B[i], .75)]] : []), ...(h > .10 ? [[m.t1 - d1, on[i]]] : []), [m.t1, R1[i], -V1[i]]]));
    }
    return [0, 1, 2].map(i => ease([[m.t0, R0[i], U[i]], [m.t0 + d0, off[i]], [m.t0 + a * h, A[i]], [m.t0 + b * h, B[i]], [m.t1 - d1, on[i]], [m.t1, R1[i], -V1[i]]]));
  }
  // Can the leg still reach this foot, flat or on its toes?
  function reaches(k, t, p, yaw) {
    const H = him.hipsAt(t), a = turn.at(t), [fx, fz] = fwd(a), [gx, gz] = fwd(yaw); // the hips sway a little to the foot that stands, so both ends of that must be within reach
    return [bones.side, bones.side + .024].every(w => { const s = sgn(k) * w, J = [H[0] + fz * s, H[1], H[2] - fx * s]; return [0, rad(15), rad(30), rad(45), rad(62)].some(h => { const back = bones.foot * Math.cos(bones.rise + h), up = bones.foot * Math.sin(bones.rise + h) + bones.toe; return Math.hypot(p[0] - gx * back - J[0], p[1] + up - J[1], p[2] - gz * back - J[2]) < bones.leg; }); });
  }
  function commit(moves, X, Y, Z, T) { // moves: in the order of time. Each starts where the foot is then. What was planned before is forgotten, what the foot is doing now is kept.
    const held = SIDES.map(k => { const f = foot(k, now), g = foot(k, now + .002); return [f, f.on ? [0, 0, 0] : V.mul(V.sub(g.p, f.p), 500), move(k, now)]; }); cx = X; cy = Y; cz = Z; turn = T;
    SIDES.forEach((k, n) => {
      const [f, v, past] = held[n]; let p = f.p, yaw = f.yaw, air = !f.on, list = moves.filter(m => m.k === k);
      for (const m of list) { const since = Math.max(now, (list[list.indexOf(m) - 1]?.t1 ?? -9) + .08); if (!air) for (let t = since; t < m.t0; t += STEP) if (!reaches(k, t, p, yaw)) { m.t0 = t; break; } // a foot leaves the ground when the leg can no longer reach it
        if (!m.exact) { const H = him.hipsAt(m.t1), a = ball([H[0], H[2]], turn.at(m.t1), k, NARROW), p1 = m.p1; a[1] = p1[1]; for (let f = 1; f > 0 && !reaches(k, m.t1, m.p1, m.yaw1); f -= .05) m.p1 = V.mix(a, p1, f); } // and it comes down where the leg can reach
        if (air) { m.t0 = now; m.up *= (1 - f.u) * .6; m.air = f.u; } m.p0 = p; m.yaw0 = yaw; m.yaw1 = near(m.yaw1, yaw); m.v0 = air ? v : [0, 0, 0]; m.v1 = [0, 0, 0]; if (m.style.run) m.rel = carried(m, p, m.v0); p = m.p1; yaw = m.yaw1; air = false; }
      if (air) list = [{ ...f.m, air: f.u, rel: null, t0: now, t1: Math.max(f.m.t1, now + .12), p0: f.p, v0: v, v1: [0, 0, 0], yaw0: f.yaw, up: 0 }]; // a foot in the air always comes down
      feet[k] = [past, ...list];
    });
    heard = []; for (const k of SIDES) for (const m of feet[k]) { if (m.t0 >= now) note('lift', m.t0, { foot: k }); if (m.t1 > now && !m.ghost) note('land', m.t1, { foot: k, at: sole(m.p1, m.yaw1), force: m.force ?? .4 }); }
  }
  const done = p => { plan = p; heard.sort((a, b) => a.t - b.t); return plan; }, flying = () => SIDES.every(k => !foot(k, now).on), speed = () => Math.hypot(cx.v(now), cz.v(now));
  // He is running or in the air and must do something else: where and when he next comes down.
  function caught() {
    const c = centre(now), v = [cx.v(now), cz.v(now)], air = flying(), y = cy.at(now) + .034, w = cy.v(now), on = SIDES.find(k => foot(k, now).on), wait = air ? 0 : clamp((coming(on, now)?.t0 ?? now) - now, .03, .12);
    const t = air ? Math.max(.05, (w + Math.sqrt(Math.max(0, w * w + 2 * G * y))) / G) : wait + .09, next = SIDES.map(k => [k, foot(k, now).on ? 9 : foot(k, now).m.t1]).sort((a, b) => a[1] - b[1])[0][0];
    const q = ground0(c, v, t); return { off: now + wait, air, fall: { at: [q[0], 0, q[1]], t, foot: next, middle: true, yaw: speed() > .5 ? Math.atan2(...v) : turn.at(now), caught: true } };
  }
  const leap = fly => smooth(ramp(fly, .20, .32)); // how much of a flight is a leap and not a running step
  const ground0 = (c, v, t) => { const s = Math.hypot(...v), k = t + Math.min(.11, s * .05) / (s || 1); return [c[0] + v[0] * k, c[1] + v[1] * k]; };

  function walk(points, { face: look = null, stride = .215, beat = .315, speed: fast = 1 } = {}) {
    if (typeof points[0] === 'number') points = [points]; const c = centre(now), H = turn.at(now), v = [cx.v(now), cz.v(now)], moving = speed() > .12;
    if (flying() || speed() > 1.15) { const s = caught(), p = go({ falls: [s.fall], stop: true }, s); later(p.end - now - .2, () => walk(points, { face: look, stride, beat, speed: fast })); return p; } // first he comes to a stand
    beat /= fast; const P = ground([c, ...points]), len = P.length, dest = points[points.length - 1], spot = len < .05, endYaw = near(look ?? (spot ? H : P.yaw(len)), H), air = SIDES.find(k => !foot(k, now).on), fl = foot('L', now).p, fr = foot('R', now).p;
    // the steps, one after another: turn on the spot if the way is behind him, walk, turn to where he shall look. Never more than 75 degrees in one step.
    const steps = [], most = rad(75), far = (a, b) => Math.abs(near(a, b) - b), to = (a, b, k = most) => b + clamp(near(a, b) - b, -k, k); let yaw = H;
    if (spot) { if (Math.abs(endYaw - H) > .02 || SIDES.some(k => V.len(V.sub(foot(k, now).p, ball(dest, endYaw, k))) > .012)) do steps.push({ q: dest, y: (yaw = to(endYaw, yaw)), here: true }); while (far(endYaw, yaw) > .01); }
    else {
      const first = P.yaw(0), n = Math.max(1, Math.round(len / stride)), W = Array.from({ length: n }, (_, i) => (i === n - 1 && n > 1 ? .78 : i === 0 && !moving ? .88 : 1)), sum = W.reduce((a, b) => a + b); let s = 0;
      while (far(first, yaw) > most) steps.push({ q: P.at(Math.min(len * .5, .03 * (steps.length + 1))), y: (yaw = to(first, yaw)), here: true });
      for (let i = 0; i < n; i++) { s += len * W[i] / sum; const left = n - 1 - i, way = P.yaw(Math.min(s, len - .02)), end = near(endYaw, way); yaw = to(mix(end, way, left === 0 ? .12 : left === 1 ? .62 : 1), yaw); steps.push({ q: left ? P.at(s) : dest, y: yaw, left }); }
      while (far(endYaw, yaw) > most) steps.push({ q: dest, y: (yaw = to(endYaw, yaw)), here: true });
    }
    if (!steps.length) return done({ kind: 'walk', start: now, takeoff: now, falls: [], end: now });
    // the first step is made by the foot that is in the air, or behind, or on the side he goes to
    const back = fwd(H), lead = (fl[0] - fr[0]) * back[0] + (fl[2] - fr[2]) * back[1], by = near(steps[0].y, H) - H; let k = air || (Math.abs(lead) > .05 ? (lead > 0 ? 'R' : 'L') : by < 0 || (by === 0 && D() < .5) ? 'R' : 'L');
    const falls = [], moves = [], X = [[now, c[0], v[0]]], Z = [[now, c[1], v[1]]], T = [[now, H, turn.v(now)]], Y = [[now, cy.at(now), cy.v(now)]], on = foot(other(k), now); let t = now, before = sole(on.p, on.yaw); before = [mix(before[0], c[0], .5), before[2] * .5 + c[1] * .5];
    steps.forEach(({ q, y, here, left = 9 }, i) => {
      const last = i === steps.length - 1, d = (i === 0 ? (air ? .8 : moving ? .9 : 1.02) : 1) * beat * (here ? .92 : left === 0 ? 1.14 : left === 1 ? 1.05 : 1), t1 = t + d, step = Math.hypot(q[0] - before[0], q[1] - before[1]), style = here || step < .1 ? SMALL : WALK;
      moves.push(swing(k, i === 0 ? (moving ? now : now + d * .24) : t + beat * .22, t1, ball(q, y, k, here || left === 0 ? HALF : NARROW), y + sgn(k) * OUTWARD * (here || left === 0 ? 1 : .5), style, { force: here ? .2 : .35 })); falls.push({ t: t1, foot: k, air: 0 });
      X.push([t1, (before[0] + q[0]) / 2]); Z.push([t1, (before[1] + q[1]) / 2]); T.push([t1 + d * .1, y]); if (style === WALK) Y.push([t1 + d * .12, -.030], [t1 + d * .60, last ? -.012 : -.008]); before = q; t = t1; k = other(k);
    });
    const d = beat * 1.32, t1 = t + d, e = t + d * 1.12; moves.push(swing(k, t + beat * .18, t1, ball(dest, endYaw, k), endYaw + sgn(k) * OUTWARD, SMALL, { force: .2 })); falls.push({ t: t1, foot: k, air: 0 });
    X.push([e, dest[0], 0]); Z.push([e, dest[1], 0]); T.push([Math.max(e, T[T.length - 1][0] + .1), near(endYaw, T[T.length - 1][1]), 0]); Y.push([Math.max(e, Y[Y.length - 1][0] + .1), TALL, 0]);
    const on2 = Math.cos(endYaw) * (dest[0] - c[0]) - Math.sin(endYaw) * (dest[1] - c[1]), rests = spot ? D.pick([-1, 1]) : Math.sign(on2 || 1); later(t1 - now - .10, () => { goal.w = rests * .9; }); // his weight goes on a little and comes to rest on one hip
    commit(moves, ease(X), ease(Y), ease(Z), ease(T)); falls.forEach((f, i) => { f.at = sole(moves[i].p1, moves[i].yaw1); }); note('settled', t1 + .25); return done({ kind: 'walk', start: now, takeoff: now, falls, end: t1 });
  }

  function go({ path = null, falls: given = null, beat = .30, air = null, stride = .6, stop = false, face: look = null, turn: way = null, takeoff = null, first = null, progress = null, until = .85, steps = 0 } = {}, got = null) {
    const c = centre(now), H = turn.at(now), r = S.get('ready'), busy = got || (flying() || speed() > 1.15 ? caught() : null), t0 = busy ? busy.off - now : takeoff ?? .05 + .17 * (1 - clamp(r)), from = busy && !got ? [busy.fall.at[0], busy.fall.at[2]] : c, late = busy && !got ? busy.fall.t : 0, KEEP = .13, REACH = .255; let list;
    if (given) list = given.map(f => (Array.isArray(f) ? { at: f } : { ...f }));
    else { const P = ground([from, ...path]), n = progress ? steps || Math.max(2, Math.round((until - t0) / .15)) : Math.max(1, Math.round(P.length / stride)); list = Array.from({ length: n }, (_, i) => { const t = progress ? t0 + (until - t0) * (i + 1) / n : undefined, s = progress ? Math.min(P.length, progress(t)) : P.length * (i + 1) / n, q = P.at(s); return { at: [q[0], 0, q[1]], yaw: P.yaw(s), middle: true, t }; }); }
    if (busy && !got) { list = list.filter(f => !(f.t <= late + .08)); list.unshift(busy.fall); } const mid = f => [f.at[0], f.at[2]], first2 = busy?.fall.foot || first || list[0].foot, real = list.length;
    if (!stop) { const z = list[real - 1], d = real > 1 ? V.sub(z.at, list[real - 2].at) : V.sub(z.at, [c[0], 0, c[1]]); d[1] = 0; for (let i = 1; i < 8; i++) list.push({ at: V.mad(z.at, d, i), yaw: z.yaw, ghost: true, middle: z.middle }); } // some more steps after the last one
    const left = (list[0].at[0] - c[0]) * Math.cos(H) - (list[0].at[2] - c[1]) * Math.sin(H), k0 = first2 || SIDES.find(k => !foot(k, now).on) || (left > 0 ? 'L' : 'R'), off = now + t0;
    // when each foot comes down and how long it stays: the faster he is, the shorter, because a leg reaches only so far
    const run = list.map((f, i) => { const a = i ? mid(list[i - 1]) : c, b = mid(f); return Math.hypot(b[0] - a[0], b[1] - a[1]); }); let t = off;
    list.forEach((f, i) => {
      const prev = list[i - 1], own = f.t, step = own !== undefined ? now + own - t : i > 1 && f.ghost ? prev.t - list[i - 2].t : f.air !== undefined ? f.air + (i ? prev.keep : 0) : i ? beat + (air === null ? 0 : air - .17) : (air ?? .17) * 1.2; f.t = t + Math.max(.04, step); f.foot = i ? f.foot || other(prev.foot) : k0;
      const pace = run[i] / (f.t - t); f.keep = Math.min(KEEP, REACH / Math.max(pace, .1)); if (i) prev.leave = prev.t + Math.min(prev.keep, (f.t - prev.t) * .7); t = f.t;
    }); const z = list[list.length - 1]; z.leave = z.t + z.keep;
    // where the hips are then: behind the foot when it lands, past it when it leaves
    let yaw = H; list.forEach((f, i) => { const a = i ? mid(list[i - 1]) : c, n = list[i + 1], b = n ? mid(n) : mid(f), dt = (n ? n.t : f.t) - (i ? list[i - 1].t : off); f.v = [(b[0] - a[0]) / (dt || 1), (b[1] - a[1]) / (dt || 1)]; const s = Math.hypot(...f.v), dir = s > .15 ? Math.atan2(...f.v) : yaw; f.dir = s > .01 ? [f.v[0] / s, f.v[1] / s] : [0, 0]; f.yaw = yaw = near(way ?? f.yaw ?? dir, yaw); f.step = near(dir, yaw); f.step = f.yaw + clamp((f.step - f.yaw) * .6, -1, 1);
      const [fx, fz] = fwd(f.step), side = sgn(f.foot) * NARROW * .7, M = f.middle ? [f.at[0] + fz * side, f.at[2] - fx * side] : mid(f), C = f.middle ? mid(f) : [M[0] - fz * side, M[1] + fx * side], go = Math.min(REACH, s * (f.leave - f.t)), lead = go * .43;
      f.put = [M[0] + fx * SOLE, f.at[1], M[1] + fz * SOLE]; f.in = [0, 1].map(j => C[j] - f.dir[j] * lead); f.out = [0, 1].map(j => C[j] + f.dir[j] * (go - lead)); });
    const a = list[0], lift = busy ? 0 : leap(a.t - off), d0 = [a.in[0] - c[0], a.in[1] - c[1]], l0 = Math.hypot(...d0) || 1, out0 = busy ? [0, 1].map(j => c[j] + [cx, cz][j].v(now) * t0) : [0, 1].map(j => c[j] + d0[j] / l0 * Math.min(mix(.09, .125, lift), l0 * .3)), g0 = busy?.air ? 0 : foot(other(k0), now).p[1], IN = -.034, OUT = 0, TIP = .030 * lift;
    const arc = (y0, y1, a, top) => { if (!top) return [(y1 - y0) / a + G * a / 2, (y1 - y0) / a - G * a / 2]; const down = Math.max(.01, y0 + top - y1), g = 2 * ((Math.sqrt(top) + Math.sqrt(down)) / a) ** 2; return [Math.sqrt(2 * g * top), -Math.sqrt(2 * g * down)]; };
    const X = [[now, c[0], cx.v(now)]], Z = [[now, c[1], cz.v(now)]], Y = [[now, cy.at(now), cy.v(now)]], T = [[now, H, turn.v(now)], ...(busy ? [] : [[off, H + clamp((list[0].yaw - H) * .35, -.5, .5)]])], moves = []; let start = off, p0 = out0, y0 = g0 + OUT + TIP; if (busy?.air) { start = now; y0 = cy.at(now); }
    list.forEach((f, i) => {
      const fly = f.t - start, u = arc(y0, f.at[1] + IN, fly, f.top && f.top - (i ? 0 : TIP)), v = [0, 1].map(j => (f.in[j] - p0[j]) / fly); if (start > now) { X.push([start, p0[0], v[0]]); Z.push([start, p0[1], v[1]]); Y.push([start, y0, u[0]]); } X.push([f.t, f.in[0], v[0]]); Z.push([f.t, f.in[1], v[1]]); Y.push([f.t, f.at[1] + IN, u[1]]); T.push([i ? f.t : start + fly * .75, f.yaw]);
      const leaves = i > 1 ? list[i - 2].leave : i ? off : off - .06; const lead = leap(fly), trail = i ? leap(list[i - 1].fly) : 0; moves.push(swing(f.foot, Math.max(now, leaves), f.t, f.put, f.step + sgn(f.foot) * OUTWARD * .4, lead || trail ? { ...RUN, tuck: mix(mix(RUN.tuck, rad(52), trail), rad(30), lead * (i ? .3 : 1)) } : RUN, { lead, trail, behind: i ? list[i - 1].t - .30 * list[i - 1].fly : 0, ahead: start + .50 * fly, exact: true, fresh: !busy && i === 0, force: clamp(.35 + fly * 1.6), ghost: f.ghost })); f.vin = v; start = f.leave; p0 = f.out; y0 = f.at[1] + OUT; f.fly = fly;
    });
    const falls = list.map(f => ({ t: f.t, foot: f.foot, air: f.fly, ghost: f.ghost })); let end = z.leave;
    if (stop) { // he lands, his weight goes on and is caught, the other foot comes beside the first, and if he then looks another way he steps round
      const endYaw = near(look ?? z.yaw, z.yaw), by = endYaw - z.yaw, n = Math.max(1, Math.ceil(Math.abs(by) / rad(75))), [hx, hz] = fwd(endYaw), s = sgn(z.foot) * HALF, M = [z.put[0] - fwd(z.step)[0] * SOLE, z.put[2] - fwd(z.step)[1] * SOLE], dest = z.middle ? mid(z) : [M[0] - hz * s, M[1] + hx * s], way = Math.hypot(dest[0] - z.in[0], dest[1] - z.in[1]), rest = clamp(3 * way / (Math.hypot(...z.vin) || 1), .24, .6); let k = other(z.foot), t = z.t, yaw = z.yaw;
      for (let i = 1; i <= n + (Math.abs(by) > .35 ? 1 : 0); i++) { const go = i === 1 ? (real > 1 ? list[real - 2].leave : off) : t + .05,  y = z.yaw + by * Math.min(1, i / n), p = ball(dest, y, k); p[1] = z.at[1]; const t1 = t + (i === 1 ? .36 : .31); moves.push(swing(k, Math.max(now, go), t1, p, y + sgn(k) * OUTWARD, i === 1 ? RUN : SMALL, { trail: i === 1 ? leap(z.fly) : 0, behind: z.t - .30 * z.fly, force: i === 1 ? .3 : .15 })); falls.push({ t: t1, foot: k, air: 0 }); T.push([t1, y]); t = t1; k = other(k); yaw = y; }
      X.push([z.t + rest, dest[0], 0]); Z.push([z.t + rest, dest[1], 0]); Y.push([z.t + .13, z.at[1] - .062, 0], [z.t + .5, z.at[1] + TALL, 0]); end = t;
    }
    commit(moves, track(X), track(Y), track(Z), ease(T)); falls.forEach((f, i) => { f.at = sole(moves[i].p1, moves[i].yaw1); }); if (!busy?.air) note('takeoff', off); note(stop ? 'settled' : 'gone', stop ? end + .3 : list[real - 1].leave);
    const mine = done({ kind: 'go', start: now, takeoff: off, falls: falls.filter(f => !f.ghost), end, stop });
    if (!stop) { const e = list[real + 4], [x, zz] = e.v; later(e.t - now - .02, () => { if (plan !== mine) return; const c = centre(now); go({ path: [[c[0] + x * 4, c[1] + zz * 4]], beat: e.t - list[real + 3].t, turn: way }); plan = mine; }); } // he runs on until he is told otherwise
    return mine;
  }

  // ---- small things. Each only moves a goal; springs do the rest, so they may run into each other.
  const later = (d, f) => todo.push([now + d, f]), pulse = (name, x, hold, rest = 0) => { goal[name] = x; const mine = (last[name] = {}); later(hold, () => last[name] === mine && (goal[name] = rest)); };
  const does = {
    arrive({ from = [-2.4, 0], to = [0, 0], face: f = 0, ...more } = {}) {
      const a = Math.atan2(to[0] - from[0], to[1] - from[1]), [x, z] = fwd(a), v = .215 / .315 * (more.speed || 1), put = (k, d) => [{ t0: -9, t1: -9, p1: ball([from[0] + x * d, from[1] + z * d], a, k, NARROW), yaw1: a, style: WALK }];
      stand(from, a); feet = { L: put('L', .07), R: put('R', -.1) }; cx = track([[now, from[0], x * v]]); cz = track([[now, from[1], z * v]]); cy = track([[now, -.02, 0]]); for (const n in S.names) delete S.names[n]; S.x.length = S.was.length = S.v.length = 0; todo = []; idle = null; want = null; prev.v = v; springs(true);
      const p = walk([to], { face: f, ...more }), e = p.end - now; if (e > 1.6) { want = [to[0] + x * .4, .78, to[1] + z * .4 + 2.1]; } /* he looks at where he is going, and that is where we are */ later(e - .55, () => { want = 'you'; }); later(e + .45, () => pulse('smile', .9, 1.5, .3)); later(e + 1.9, () => { if (want === 'you') want = null; }); return p;
    },
    walk, turn: f => { const c = centre(now); return walk([c], { face: f }); }, go(a = {}) { want = a.look ?? null; idle = null; B.next = Math.max(B.next, now + .8); if (S.get('ready') < .6) goal.ready = 1; const p = go(a); if (p.falls.length && !goal.aim) { const q = him.hipsAt(p.falls[0].t), c = centre(now), h = turn.at(now), l = Math.hypot(q[0] - c[0], q[2] - c[1]); if (l > .05) goal.aim = clamp(near(Math.atan2(q[0] - c[0], q[2] - c[1]), h) - h, -.6, .6); } later(p.falls.length ? p.falls[0].t - now : 1, () => { goal.aim = 0; }); const off = p.takeoff - now; later(Math.max(0, off - .075), () => { goal.ready = 0; }); if (p.falls.length) later(Math.max(0, off - .045), () => pulse('long', .45 + .55 * leap(p.falls[0].air), .13)); return p; },
    look(p, hold = 0) { want = p; idle = null; const mine = (last.look = {}); if (hold) later(hold, () => last.look === mine && (want = null)); },
    ready(k, to) { if (k > .5 && goal.ready <= .5) B.next = Math.max(B.next, now + 1.6); goal.ready = clamp(k); idle = null; if (to !== undefined) goal.aim = clamp(near(to, turn.at(now)) - turn.at(now), -.6, .6); },
    nod() { goal.nod = rad(13); later(.17, () => { goal.nod = rad(-4); }); later(.34, () => { goal.nod = rad(5); }); later(.47, () => { goal.nod = 0; }); },
    smile(k = 1, hold = 1.5) { pulse('smile', k, hold, .3); },
    surprise() { B.next = Math.max(B.next, now + .95); pulse('oh', 1, .34); S.kick('sink', .28); pulse('brow', 1, .5); later(.42, () => pulse('smile', 1, 1.1, .3)); },
    tilt() { pulse('tilt', rad(9) * (D() < .5 ? -1 : 1), .9); pulse('smile', .8, 1.1, .3); },
    lean(p) { const c = centre(now), a = Math.atan2(p[0] - c[0], p[2] - c[1]) - turn.at(now); pulse('leanX', clamp(Math.sin(a) * 1.6, -1, 1), 1); pulse('leanZ', 1, 1); goal.w = clamp(Math.sin(a) * 2.5, -1, 1); },
    hitch(k = D() < .6 ? 'R' : 'L', both = false) { (both ? SIDES : [k]).forEach(k => pulse('grip' + k, 1, 1.15)); later(.30, () => pulse('tug', 1, .26)); later(.34, () => S.kick('sink', -.30)); later(.47, () => { S.kick('sink', .62); S.kick('tailpacky', 1.1); S.kick('shrug', 3.2); }); },
    notice(p, how) {
      const h = (lastHow = how || D.pick(['nod', 'smile', 'surprise', 'lean', 'hitch', 'tilt'].filter(x => x !== lastHow))), lean = h === 'lean'; idle = null; does.look(p, lean ? 1.25 : .62); B.turn(now);
      later(lean ? .1 : .30, () => (h === 'smile' ? does.smile(1, 1.3) : does[h](lean ? p : undefined))); later(lean ? 1.3 : .66, () => { if (!want) does.look('you', 1.1 + D() * .5); }); if (lean || h === 'hitch') later(1.35, () => does.smile(.8, .8)); return h;
    },
  };

  // ---- standing alive: every small thing has its own clock, thrown anew each time
  function living(t) {
    B.step(t, true); if (!(t > plan.end + .4 && goal.ready < .02 && S.get('ready') < .05)) { idle = null; return; }
    const d = D; idle ||= { weight: t + d.in(3, 6), look: t + d.in(1.8, 3.4), hitch: t + d.in(3, 6), you: t + d.in(4, 8), w: d.pick([-1, 1]) };
    if (t > idle.weight) { goal.w = d() < .22 ? d.in(-.25, .25) : (Math.sign(goal.w) || idle.w) * -d.in(.72, 1); idle.weight = t + d.in(4, 11); }
    if (!want && t > idle.look) { const r = d(); idle.at = r < .34 ? [d.in(-.25, .25), .28, 1.6] : r < .72 ? [d.pick([-1, 1]) * d.in(.45, 1.05), d.in(.55, 1.05), d.in(1.7, 2.4)] : null; idle.back = t + d.in(1.1, 3.4); idle.look = idle.back + d.in(2.2, 7.5); }
    if (idle.at && t > idle.back) idle.at = null;
    if (!want && !idle.at && t > idle.you) { idle.at = 'you'; idle.back = t + d.in(1.2, 2.4); idle.you = t + d.in(11, 24); if (d() < .6) pulse('smile', .75, 1.5, .3); }
    if (t > idle.hitch && !want) { does.hitch(undefined, d() < .2); idle.hitch = t + d.in(17, 38); idle.weight = Math.max(idle.weight, t + 2); }
  }
  function springs(first) { // every goal has a spring; where it starts it also rests
    const t = now + STEP, yaw = turn.at(t), walking = t < plan.end && plan.kind === 'walk', running = plan.kind === 'go' && t > plan.takeoff - .02 && !(plan.stop && t > plan.end), [fx, fz] = fwd(yaw), v = cx.v(t) * fx + cz.v(t) * fz, c = centre(t), L = foot('L', t), R = foot('R', t), d = clamp((L.p[0] - R.p[0]) * fx + (L.p[2] - R.p[2]) * fz, -.34, .34);
    const s = (n, x, hz, z) => (first ? (S.set(n, x), x) : S.spring(n, x, hz, z)), rdy = s('ready', goal.ready, goal.ready > S.get('ready') ? 7 : plan.kind === 'go' ? 9 : 5.5, .9);
    // his weight: on the foot that stands; when both do, where he likes it
    const need = L.on && !R.on ? 1 : R.on && !L.on ? -1 : 0, soon = coming('L', t)?.t0 - t < .12 ? -1 : coming('R', t)?.t0 - t < .12 ? 1 : 0; s('w', walking ? (need || soon) * .55 : running ? need * .3 : goal.w * (1 - clamp(rdy)), walking || running ? 3.2 : t < plan.end + 1.6 ? 1.05 : .62, t < plan.end + 1.6 ? .62 : .9);
    for (const k of SIDES) s('heel' + k, heel(k, t), 17, 1); s('d', d, 30, 1); s('swing', clamp(d / (running ? .5 : .24), -1, 1) * (walking || running ? 1 : .4), running ? 5 : 3.1, .62); s('under', L.on && !R.on ? L.give : R.on && !L.on ? R.give : (L.give + R.give) / 2, 9, .8);
    s('pace', clamp(v, 0, 3), 4, .9); s('push', first ? 0 : clamp((v - prev.v) / STEP, -6, 6), 5, .8); prev.v = v; { const q = turn.v(t), tw = first ? 0 : clamp((q - prev.q) / STEP, -60, 60); prev.q = q; const vs = cx.v(t) * fz - cz.v(t) * fx; s('pushS', first ? 0 : clamp((vs - prev.s) / STEP, -6, 6), 5, .8); prev.s = vs; s('sway', clamp(-S.get('pushS') * .065, -.22, .22), 1.5, .30); s('armZ', walking || running ? 0 : clamp(-S.get('push') * .05, -.3, .3), 1.55, .28); s('armT', clamp(-tw * .009 - q * .045, -.4, .4), 1.45, .30); } s('run', running ? 1 : 0, 5, .9); { const n = running && plan.falls.find(f => f.t > t); s('leap', n && t > n.t - n.air - .03 ? leap(n.air) * (1 - ramp(n.t - t, .08, 0)) : 0, 4, .8); } s('sink', 0, 3.1, .42); s('shrug', 0, 4, .5);
    for (const [n, hz, z] of [['nod', 4.6, .7], ['tilt', 2, .7], ['smile', 2.4, .9], ['oh', 7, .9], ['long', 7, .8], ['brow', 5, .8], ['leanX', 1.5, .8], ['leanZ', 1.5, .8]]) s(n, goal[n], hz, z); s('aim', running || walking ? 0 : goal.aim * rdy, 5, .9); for (const [k, hz] of [['L', 2.7], ['R', 2.9]]) s('grip' + k, Math.max(goal['grip' + k], ramp(rdy, .15, .75) * (running ? 0 : 1)), hz, .85); for (const k of SIDES) s('tug' + k, ramp(S.get('grip' + k), .85, 1) * Math.max(.3 * goal['grip' + k], goal.tug, rdy * .7), 3.4, .55); s('lid', want || idle?.at || goal.ready > .05 || t < plan.end + 1.2 ? 0 : 1, .7, 1);
    // where he looks: the place, as seen from his head; else ahead and a little down
    const to = want || idle?.at, p = to === 'you' ? him.eye : to; let y = yaw + (walking || running ? 0 : goal.w * -.06), x = running ? rad(3) : walking ? rad(-5) : rad(-3); if (p) { const q = V.sub(p, [c[0], .80 + cy.at(t), c[1]]); y = near(Math.atan2(q[0], q[2]), yaw); x = Math.atan2(q[1], Math.hypot(q[0], q[2])); } if (rdy > .05 && !want) x = mix(x, rad(13), clamp(rdy));
    const rel = clamp(y - yaw, rad(-110), rad(110)), far = ramp(Math.abs(rel), rad(40), rad(110)); y = yaw + rel; x = clamp(x, rad(-30), rad(28)); s('eyeX', y, 11, 1); s('eyeY', x, 11, 1); s('headX', yaw + rel * .82, running ? 4 : 2.1, .85); s('headY', x * .8, 2.3, .85); s('chestX', rel * (.16 + .16 * far), 1.5, .9);
    last.phase += STEP * TAU / last.length * (1 + .9 * clamp(rdy)); if (last.phase > TAU) { last.phase -= TAU; last.length = D.in(3.3, 4.7) / (running ? 2 : 1); } // one breath, and how long the next one takes
  }
  function stand(c, yaw) { cx = track([[now, c[0], 0]]); cz = track([[now, c[1], 0]]); cy = track([[now, TALL, 0]]); turn = track([[now, yaw, 0]]); feet = {}; for (const k of SIDES) feet[k] = [{ t0: -9, t1: -9, p1: ball(c, yaw, k), yaw1: yaw + sgn(k) * OUTWARD, style: null }]; plan = { kind: 'stand', start: now, takeoff: now, falls: [], end: now - 1 }; heard = []; }

  // An arm: hanging and swinging, or a hand on the strap, or anything between.
  function arm(rig, k, { ahead, out, side, bent, grip }) {
    const s = sgn(k), u = rig.rest('upperArm' + k), f = rig.rest('forearm' + k), h = rig.rest('hand' + k), long = V.len(V.sub(f, u)) + V.len(V.sub(h, f)), dir = V.norm([s * out + side, -Math.cos(ahead), Math.sin(ahead)]), T = him.hold, flip = v => [s * v[0], v[1], v[2]], hang = Q.euler(0, -s * rad(40), 0); // a hanging hand turns its thumb forward and a little in
    rig.pin('hand' + k, r => {
      const C = r.G[r.at.chest], A = r.P[r.at['upperArm' + k]], free = V.add(A, Q.turn(C, V.mul(dir, long * bent))), loose = [s * .55, -.1, -1]; if (grip < .002) return { p: free, q: q => Q.mul(q, hang), pole: Q.turn(C, loose), give: 1.04 };
      const held = r.place('chest', flip(T.wrist)), turned = palm(k, Q.turn(C, flip(T.fingers)), Q.turn(C, flip(T.palm))), g = smooth(grip), over = Math.sin(Math.PI * g) * .05; // round the front, never through the shirt
      return { p: V.add(V.mix(free, held, g), Q.turn(C, [s * over * .4, 0, over])), q: q => Q.slerp(Q.mul(q, hang), turned, smooth(grip * 1.15 - .1)), pole: Q.turn(C, V.mix(loose, flip(T.elbow), g)), give: 1.04 };
    });
  }
  // If a leg that stands would be too short, the hips give way towards that foot, by just as much.
  function yields(rig, t, tip) {
    const hip = rig.rest('hips'); for (let n = 0; n < 6; n++) for (const k of SIDES) {
      const f = foot(k, t); if (!f.on) continue; const toe = rig.rest('toe' + k), ank = rig.rest('foot' + k), th = rig.rest('thigh' + k), sh = rig.rest('shin' + k), long = (V.len(V.sub(sh, th)) + V.len(V.sub(ank, sh))) * .996, T = V.add(rig.t, Q.turn(rig.r, V.add(V.add(hip, rig.hips), Q.turn(tip, V.sub(th, hip))))), Y = Q.euler(0, f.yaw, 0), J = V.add(V.add(f.p, [0, f.give, 0]), Q.turn(Y, [0, toe[1], 0]));
      const off = Q.turn(Q.inv(Y), V.sub(T, J)), b = V.sub(ank, toe), rise = Math.atan2(b[1], -b[2]), h = clamp(Math.atan2(off[1], -off[2]) - rise, 0, rad(70)), A = V.add(J, Q.turn(Q.mul(Y, Q.euler(h, 0, 0)), b)), gap = V.sub(A, T), far = V.len(gap); // as far up on the toes as helps most
      if (far > long) rig.hips = V.add(rig.hips, Q.turn(Q.inv(rig.r), V.mul(gap, (far - long) / far)));
    }
  }
  // A leg: the ball of the foot is given; if the hips are too far for a flat foot the heel comes up, as it must.
  function leg(rig, k, t, a) {
    const f = foot(k, t), at = V.add(f.p, [0, f.give, 0]), wanted = S.get('heel' + k, a), toe = rig.rest('toe' + k), ank = rig.rest('foot' + k), shin = rig.rest('shin' + k), tip = [toe[0], 0, toe[2]], roll = (f.on ? 1 : mix(1, .3, ramp(f.u, 0, .4) * ramp(1 - f.u, 0, .2))), back = [ank[0], 0, ank[2] - .03], Y = Q.euler(0, f.yaw, 0), far = (V.len(V.sub(shin, rig.rest('thigh' + k))) + V.len(V.sub(ank, shin))) * .972;
    const ankle = h => { const F = Q.mul(Y, Q.euler(h, 0, 0)), pivot = h >= 0 ? toe : back; return [V.add(V.add(at, Q.turn(Y, V.sub(pivot, tip))), Q.turn(F, V.sub(ank, pivot))), F]; };
    rig.pin('foot' + k, r => { const J = V.sub(r.P[r.at['thigh' + k]], V.add(at, [0, toe[1], 0])), [gx, gz] = fwd(f.yaw), ahead = J[0] * gx + J[2] * gz, side = J[0] * gz - J[2] * gx - (ank[0] - toe[0]), back = ank[2] - toe[2], up = ank[1] - toe[1], L = Math.hypot(back, up), R = Math.hypot(ahead, J[1]);
      // in the air the heel folds up only as far as there is room under the hip
      const room = Math.asin(clamp((J[1] - ROOM) / L, -.5, 1)) - Math.atan2(up, -back), over = J[1] - ROOM < L && !f.on ? wanted - room : -1, style = wanted - Math.max(0, over + rad(8)) ** 2 / (Math.max(0, over + rad(8)) + rad(16)) * (f.m.air !== undefined ? 1 : ramp(f.u ?? 0, 0, .2));
      // how far the heel must be up so that the leg just reaches: two sides of a triangle and its angle
      const must = Math.atan2(J[1], -ahead) - Math.acos(clamp((side * side + R * R + L * L - far * far) / (2 * L * R), -1, .995)) - Math.atan2(up, -back), need = f.on ? must : Math.min(must, style + rad(20) * (1 - ramp(f.u, 0, .3))), soft = rad(5), h = Math.min(rad(70), Math.max(style, need - soft / 4) + soft / 4 * Math.max(0, 1 - Math.abs(style - need + soft / 4) / soft) ** 2); const [p, q] = ankle(h); if (h > 0) r.turn('toe' + k, -h * roll); body[k] = { h, on: f.on, p: at }; const hips = turn.at(t), knee = hips + Math.sin(f.yaw - hips) * .7; return { p, q, pole: bend(V.sub(p, r.P[r.at['thigh' + k]]), [Math.sin(knee), 0, Math.cos(knee)]), give: f.on ? 1.3 : 1 }; }); // the knee points ahead of him and turns with the leg, so it never flips over
  }

  const him = {
    hold: { wrist: [.1446, .4337, .1366], fingers: [-.85, .45, .2], palm: [-.25, -.1, -1], elbow: [.9, -.9, -.3] }, // where the closed hand sits on the strap: seen from the chest at rest, his left
    script: (o.script || []).map(x => [...x]), rest: o.rest ?? 0, still: 0, on: o.on || null, ground: o.ground || null, camera: o.camera || { eye: [0, .72, 9], box: [-1.2, -.3, 1.2, 1.5] }, frame: o.frame || ((w, h, [x0, y0, x1]) => [x0, y0, x1, y0 + h * (x1 - x0) / w]),
    get eye() { const c = him.camera; return (typeof c === 'function' ? c.call(him, now) : c).eye; }, get now() { return now; }, get plan() { return plan; }, get feet() { return body; }, hipsAt: t => [cx.at(t), .25 + cy.at(t), cz.at(t)], headAt: t => [cx.at(t), .79 + cy.at(t), cz.at(t)], yawAt: t => turn.at(t),
    start({ gl, rig, bruno }) {
      const at = n => rig.rest(n), toe = V.sub(at('footL'), at('toeL')); bones = { side: at('thighL')[0], toe: at('toeL')[1], foot: Math.hypot(toe[1], toe[2]), rise: Math.atan2(toe[1], -toe[2]), leg: (V.len(V.sub(at('shinL'), at('thighL'))) + V.len(V.sub(at('footL'), at('shinL')))) * .965 };
      now = 0; line = 0; fresh = true; todo = []; heard = []; body = {}; want = null; idle = null; lastHow = null; last = { length: 3.9, phase: 0 }; prev = { v: 0, q: 0, s: 0 }; goal = { w: 0, ready: 0, nod: 0, tilt: 0, smile: .3, oh: 0, long: 0, brow: 0, leanX: 0, leanZ: 0, gripL: 0, gripR: 0, tug: 0, aim: 0 };
      S = him.sim = new Sim(); D = dice(seed * 17 + 3); B = new Blinks(seed * 31 + 5); him.tails = softBits(rig, 1); stand(home, face); springs(true); floor ||= gl.quad([[-9, 0, 4], [9, 0, 4], [9, 0, -10], [-9, 0, -10]]); o.start?.({ gl, rig, bruno });
    },
    step(t) {
      now = t; if (fresh) { fresh = false; while (him.script[line]?.[0] <= 1e-9) { const [, name, ...args] = him.script[line++]; does[name](...args); } return; } // the stage sets him up with one step at 0 before time begins
      while (him.script[line] && him.script[line][0] <= t + 1e-9) { const [, name, ...args] = him.script[line++]; does[name](...args); }
      const due = todo.filter(x => x[0] <= t + 1e-9); if (due.length) { todo = todo.filter(x => x[0] > t + 1e-9); due.forEach(x => x[1]()); }
      living(t); springs(false); now = t + STEP; while (heard.length && heard[0].t <= now) { const e = heard.shift(); if (e.type === 'land') S.kick('sink', -.16 - .5 * e.force); him.on?.(e); }
    },
    pose({ bruno, rig }, t, a) {
      const g = n => S.get(n, a), w = g('w'), d = g('d'), rdy = g('ready'), run = g('run'), pace = clamp(g('pace') / .6), push = g('push'), br = Math.sin(last.phase - (1 - a) * STEP * TAU / last.length * (1 + .9 * clamp(rdy))), sink = clamp(g('sink'), -.07, .05), aim = g('aim'), sway = g('sway') * (1 - run), lz = g('leanZ'), lx = g('leanX'), yaw = turn.at(t), f = bruno.face, calm = 1 - pace, long = g('long'), air = g('leap');
      rig.t = [cx.at(t), 0, cz.at(t)]; rig.r = Q.euler(0, yaw, 0); const back = Math.sin(aim), dip = smooth(rdy); /* ready: he sinks, and his weight goes away from where he is going */ rig.hips = [w * .042 - back * .050, cy.at(t) + g('under') + sink - (.074 + br * .005) * dip + long * .010 - Math.abs(w) * .010 * calm, -.040 * dip * Math.cos(aim) + lz * .012];
      const lean = rad(3.5) * pace * (1 - run) + rad(13) * run + clamp(push * .035, -.12, .16);
      const tipped = [lean * .5 + rad(17) * dip + lz * rad(3), -d * (1.05 - run * .55) + aim * .5 + w * rad(6) * (1 - pace * .6), w * rad(7) * (1 - pace * .35) - back * rad(5)]; rig.turn('hips', ...tipped); yields(rig, t, Q.euler(...tipped));
      rig.turn('spine', lean * .3 + rad(10) * dip - long * rad(6) + lz * rad(4) - sink * 1.2, d * .5 - w * rad(2), -back * rad(6) - w * rad(5) * (1 - pace * .3) - lx * rad(5) - sway * .22);
      rig.turn('chest', lean * .3 + rad(7) * rdy - long * rad(7) + lz * rad(5) - br * rad(1.3) - sink * 1.2, d * (1.15 - run * .35) + aim * .5 - w * rad(8) * (1 - pace * .7) + g('chestX'), -w * rad(6) * (1 - pace * .3) - lx * rad(4) - sway * .22).shift('chest', [0, br * .0032 + long * .010, 0]);
      const hx = g('headX'), hy = g('headY'); rig.face('head', Q.euler(-hy + g('nod') + lz * rad(4) - br * rad(.35) - g('brow') * rad(5), hx, g('tilt') - w * rad(2.6) * calm - lx * rad(7) - sway * .18)); rig.shift('head', [0, sink * -.12 + g('brow') * .006 + long * .012, lz * .012]);
      for (const k of SIDES) { leg(rig, k, t, a); const s = sgn(k), sw = -s * g('swing'), grip = clamp(g('grip' + k)); rig.shift('upperArm' + k, [0, br * .0036 + g('shrug') * .02 + .010 * grip, 0]); const loose = (1 - grip) * (1 - run * .7), hang = loose * (g('armZ') + s * g('armT')); arm(rig, k, { ahead: rad(5) + hang + sw * mix(rad(24), rad(52), run) * (1 + .25 * air) - rdy * rad(10) + run * rad(12), out: .40 - .05 * pace + calm * w * s * .07 + run * .08 + air * .42 + loose * Math.abs(g('armT')) * .25, side: loose * clamp(g('sway') * 1.3, s > 0 ? -.22 : -.5, s > 0 ? .5 : .22), bent: mix(.965 - .05 * Math.max(0, sw) * pace - .04 * Math.max(0, hang), .70 + .14 * air, run), grip }); }
      const aside = .07 * smooth(ramp(Math.abs(hx), rad(22), rad(38))), lid = .16 * g('lid') + .14 * clamp((g('smile') - .5) * 2); f.blinkL = f.blinkR = B.now(t); f.lidL = f.lidR = clamp(lid - g('brow')); f.wide = clamp(g('brow')) * .8; // waiting, his lids rest a little; an answer opens them
      f.smile = clamp(g('smile') + rdy * .35 + run * .5); f.oh = g('oh'); f.lookX = clamp((g('eyeX') - hx) * .8, hx < 0 ? aside - .17 : -.17, hx > 0 ? .17 - aside : .17); f.lookY = clamp((g('eyeY') - hy) * .8 + rdy * .03, -.13, .13); // turned aside, the far eye stays clear of the rim
      for (const k of SIDES) { bruno.hand['hold' + k] = Math.max(smooth(ramp(g('grip' + k), .45, .95)), run * .55); (bruno.tug ||= {})['tug' + k] = clamp(g('tug' + k), 0, 1.1); }
    },
    light: o.light || (t => light(DAY, [cx.at(t), .45 + cy.at(t), cz.at(t)], 1.0, 4)), solids: o.solids, plates: o.plates, catchers: o.catchers || (() => [{ quad: floor, dark: [.60, .59, .57], deep: [.36, .35, .33], key: .42, sky: .5 }]), after: o.after, over: o.over, tap: o.tap,
  };
  // Every call takes effect now and is written down, so that the same moment can be shown again.
  for (const name in does) him[name] = (...args) => { him.script.length = Math.min(him.script.length, line ?? him.script.length); him.script.push([now ?? 0, name, ...args]); if (now === undefined) return null; line = him.script.length; return does[name](...args); };
  return him;
}
