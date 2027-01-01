// Proves with numbers that a planted foot never moves and that nothing jumps when he is interrupted.  node test/feet.mjs [model.bin] [-v]
import { readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib';
import { open } from '../load.js'; import { Rig } from '../rig.js'; import { V } from '../math.js'; import { STEP } from '../motion.js'; import { person } from '../act/person.js';
const file = process.argv.slice(2).find(a => !a.startsWith('-')) || new URL('../../public/stage/bruno.bin', import.meta.url), raw = readFileSync(file), b = raw[0] === 0x1f ? gunzipSync(raw) : raw, model = open(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
const wide = process.argv.includes('-v'), PX = 200; // he is about 200 px tall on a phone
// The same loop as stage.js, without a picture.
export function play(act, until, { from = 0, calls = [], each } = {}) {
  const rig = new Rig(model.bones), bruno = { model, rig, face: {}, hand: {}, cloth: {} }, ctx = { gl: { quad: () => ({}) }, rig, bruno }, place = (t, a) => { rig.clear(); act.pose(ctx, t, a); rig.solve(); };
  act.start(ctx); act.sim.begin(); act.step(0); place(0, 1); act.tails?.step(act.sim, rig); act.sim.calm(); const todo = [...calls]; let n = 0;
  for (; n < until / STEP; n++) { const t = n * STEP; while (todo.length && todo[0][0] <= t) todo.shift()[1](act); act.sim.begin(); act.step(t); for (const a of [.5, 1]) { place((n + a) * STEP, a); if (a === 1) act.tails?.step(act.sim, rig); if ((n + a) * STEP >= from) each?.((n + a) * STEP, rig, act, bruno); } }
}
const BONES = ['hips', 'chest', 'head', 'handL', 'handR', 'footL', 'footR', 'shinL', 'shinR', 'forearmL', 'forearmR'];
export function measure(name, opts, until, calls = []) {
  const act = person(opts), stood = {}, seen = {}, was = {}, out = { slide: 0, under: 0, stretch: 0, hand: 0, step: 0, at: {} }; let lastV = {}, falls = 0; act.on = e => { if (e.type === 'land') falls++; };
  const worst = (k, x, t) => { if (x > out[k]) { out[k] = x; out.at[k] = t; } };
  play(act, until, { calls, each(t, rig, act) {
    for (const k of ['L', 'R']) {
      const f = act.feet[k], toe = rig.P[rig.at['toe' + k]], ank = rig.rest('foot' + k), ball = rig.rest('toe' + k), heel = rig.place('foot' + k, [ank[0], 0, ank[2] - .03]), tip = rig.place('toe' + k, [ball[0], 0, ball[2] + .03]);
      if (f.on) worst('stretch', (rig.gave['foot' + k] || 0) - 1, t); worst('hand', (rig.gave['hand' + k] || 0) - 1, t);
      // what touches the ground stays where it came down: the heel while he rolls on, from then on the toes
      const mode = !f.on ? 'air' : f.h < 0 ? 'heel' : 'toe', at = mode === 'heel' ? [heel] : [toe, tip]; if (mode !== 'air') { worst('under', Math.max(0, f.p[1] - .0006 - Math.min(heel[1], tip[1])), t); if (stood[k]?.mode === mode) at.forEach((p, i) => worst('slide', V.len(V.sub(p, stood[k].at[i])), t)); else stood[k] = { mode, at }; } else stood[k] = null;
    }
    for (const b of BONES) { const p = rig.P[rig.at[b]], v = was[b] && V.mul(V.sub(p, was[b]), 2 / STEP), a = lastV[b] && v ? V.len(V.sub(v, lastV[b])) : 0; if (a > (seen[b]?.[0] || 0)) seen[b] = [a, t]; if (v) { lastV[b] = v; if (V.len(v) * STEP / 2 > out.step) { out.step = V.len(v) * STEP / 2; out.at.step = t; out.what = b; } } was[b] = [...p]; }
  } });
  const top = Object.entries(seen).sort((a, b) => b[1][0] - a[1][0]).slice(0, 3); // the largest change of speed from one drawing to the next, 240 times a second
  if (name) console.log(name.padEnd(22), 'foot moves', (out.slide * PX).toFixed(3) + ' px', ' legs longer', (Math.max(0, out.stretch) * 100).toFixed(2) + ' %', ' arms', (Math.max(0, out.hand) * 100).toFixed(2) + ' %', ' below ground', (out.under * PX).toFixed(2) + ' px', ' falls', falls, ' fastest', (out.step * PX).toFixed(1), ' sharpest', top.map(([b, [a, t]]) => `${b} ${a.toFixed(2)} at ${t.toFixed(2)}`).join(', '), wide ? JSON.stringify(out.at) : '');
  return { ...out, sharp: top[0][1][0] };
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const go = { path: [[1.6, 0]] }, run = [[1, a => a.go(go)]];
  measure('stands for two minutes', { seed: 3 }, 120); measure('arrives', {}, 6, [[0, a => a.arrive({ from: [-2.3, 0] })]]); measure('arrives from behind', {}, 7, [[0, a => a.arrive({ from: [-1.5, -3] })]]);
  measure('turns round', {}, 4, [[.3, a => a.turn(2.1)], [.5, a => a.look('you')], [2.4, a => a.turn(0)]]);
  measure('ready and goes', { at: [-1, 0] }, 3, [[.3, a => a.ready(1)], ...run]); measure('goes at once', { at: [-1, 0] }, 3, run);
  measure('goes away from us', {}, 3, [[.3, a => a.ready(1)], [1, a => a.go({ path: [[0, -6.5]], progress: t => 6.5 * Math.min(1, t / 1.35) ** 1.9, until: 1.35 })]]);
  measure('leaps over stones', { at: [-1.5, 0] }, 5, [[.3, a => a.ready(1)], [1, a => a.go({ falls: [[-.95, .1, .1], [-.35, .2, 0], { at: [.5, .1, .1], air: .34 }, { at: [1.3, 0, 0], air: .3 }], stop: true, face: 0 })]]);
  measure('follows a finger', {}, 4, Array.from({ length: 60 }, (_, i) => [.3 + i * .05, a => a.ready(.5 + .5 * Math.sin(i * .7))]));
  const worst = { slide: 0, stretch: 0, under: 0, step: 0 }, d = (i => () => (i = (i * 16807) % 2147483647) / 2147483647)(91); // interrupted anywhere, in the middle of any step
  const bad = []; for (let n = 0; n < 80; n++) {
    let t = 0; const calls = [[0, a => a.arrive({ from: [-2.3, 0] })]], said = []; while ((t += .1 + d() * 1.1) < 6) { const r = d(), x = d() * 2 - 1, z = d() * 1.5 - 1, [what, f] = r < .3 ? ['walk', a => a.walk([x, z], { face: r * 6 - 1 })] : r < .5 ? ['go' + (r < .4 ? ' stop' : ''), a => a.go({ path: [[x * 2, z * 2]], stop: r < .4 })] : r < .7 ? ['ready', a => a.ready(x)] : ['notice', a => a.notice([x, .2, 1.5])]; calls.push([t, f]); said.push(`${t.toFixed(2)} ${what}`); }
    const m = measure('', {}, 7, calls); for (const k of ['slide', 'stretch', 'under', 'step']) if (m[k] > worst[k]) { worst[k] = m[k]; worst['in ' + k] = [n, +m.at[k].toFixed(2)]; } if (m.slide > 1e-5 || m.stretch > .001 || m.step * PX > 6) bad.push(`${n}: fastest ${(m.step * PX).toFixed(1)} ${m.what} at ${m.at.step.toFixed(2)}, slide ${(m.slide * PX).toFixed(2)} at ${m.at.slide?.toFixed(2)}, stretch ${(m.stretch * 100).toFixed(1)} at ${m.at.stretch?.toFixed(2)}   ${said.join(', ')}`);
  }
  { // the same calls, played again from what he wrote down, give the same life
    const run = (act, calls) => { const all = []; play(act, 9, { calls, each: (t, rig) => all.push(rig.P.flat()) }); return all; }, him = person({});
    const one = run(him, [[0, a => a.arrive({ from: [-2.3, 0] })], [1.31, a => a.notice([.4, .1, 1.5])], [4.2, a => a.notice([.4, .1, 1.5])], [4.9, a => a.ready(1, 1.2)], [5.4, a => a.go({ path: [[2, 0]] })], [5.91, a => a.walk([0, .3], { face: 0 })], [7.4, a => a.notice([-.4, .1, 1.5])]]);
    for (const [name, two] of [['played again', run(him, [])], ['by someone new', run(person({ script: him.script.map(x => [...x]) }), [])]]) console.log(name.padEnd(22), 'differs by', (one.reduce((m, r, i) => Math.max(m, ...r.map((v, j) => Math.abs(v - two[i][j]))), 0) * PX).toFixed(6), 'px in 9 seconds');
  }
  if (wide) console.log(bad.join('\n'));
  console.log('80 lives, interrupted about 9 times each:  foot moves', (worst.slide * PX).toFixed(3), 'px  legs longer', (worst.stretch * 100).toFixed(2), '%  below ground', (worst.under * PX).toFixed(2), 'px  fastest', (worst.step * PX).toFixed(1), 'px in 1/240 s', JSON.stringify(worst));
}
