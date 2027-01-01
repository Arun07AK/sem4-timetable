import test from 'node:test';
import assert from 'node:assert/strict';
let frame = null, clock = 1000;
let asked = 0;
globalThis.requestAnimationFrame = fn => { asked++; frame = fn; return 1; };
globalThis.cancelAnimationFrame = () => { frame = null; };
const run = (ms, dt = 1000 / 60) => { for (let s = 0; s < ms && frame; s += dt) { const f = frame; frame = null; clock += dt; f(clock); } };
const { solve, settleTime, value, after, time, project, rubber, onDraw } = await import('../core/motion.js');
const sp = (duration, bounce) => ({ w: 2000 * Math.PI / duration, z: bounce >= 0 ? 1 - bounce : 1 / (1 + bounce) });

test('the closed form agrees with stepping the same spring by hand', () => {
  for (const b of [-.4, 0, .15, .5]) for (const v0 of [0, 900, -1500]) {
    const s = sp(480, b); let d = -120, v = v0; const h = 1e-5;
    for (let i = 0; i < 30000; i++) { const a = x => u => -s.w * s.w * x - 2 * s.z * s.w * u; const am = a(d)(v), vm = v + am * h / 2, dm = d + v * h / 2; v += a(dm)(vm) * h; d += vm * h; }
    const [x, u] = solve(s, -120, v0, .3); assert.ok(Math.abs(x - d) < .02 && Math.abs(u - v) < .5, `${b} ${v0}: ${x} ${d} ${u} ${v}`);
  }
});
test('nothing visible is left after the settle time', () => {
  for (const b of [-.5, 0, .3, .7]) { const s = sp(400, b), T = settleTime(s, 300, 2000, .05); for (let k = 0; k < 50; k++) assert.ok(Math.abs(solve(s, 300, 2000, T + k * .01)[0]) <= .051); }
});
test('a value caught halfway keeps its place and its speed', () => {
  const x = value(0); x.to(300, { duration: 500 }); run(150); const a = x.x, v = x.v; assert.ok(a > 20 && a < 280 && v > 0);
  x.to(-50, { duration: 400, bounce: .1 }); assert.ok(Math.abs(x.x - a) < 1e-9 && Math.abs(x.v - v) < 1e-9); run(4000); assert.ok(Math.abs(x.x + 50) < .05); assert.equal(x.moving, false);
});
test('a plan made in advance runs in order, and the loop sleeps when it is over', () => {
  let draws = 0; const off = onDraw(() => draws++), y = value(0), seen = []; const t0 = time();
  y.to(100, { duration: 200 }); y.to(0, { duration: 200, delay: 600 }); after(300, () => seen.push(Math.round(time() - t0)));
  run(400); assert.ok(y.x > 99); run(3000); assert.ok(Math.abs(y.x) < .05); assert.deepEqual(seen, [300]); assert.equal(frame, null);
  const n = draws; run(500); assert.equal(draws, n); off();
});
test('flicks and edges', () => { assert.ok(Math.abs(project(0, 1000) - 499) < 1); assert.ok(rubber(100, 800) < 60 && rubber(1e6, 800) < 800 && rubber(-100, 800) < 0); });
test('timers that start springs never run a second loop beside the first', () => {
  const springs = Array.from({ length: 8 }, () => value(0)); springs.forEach((v, i) => after(40 + i * 40, () => v.to(100, { duration: 500 }))); value(0).to(900, { duration: 900 }); let frames = 0;
  for (let i = 0; i < 40 && frame; i++) { frames++; const f = frame; frame = null; asked = 0; clock += 1000 / 60; f(clock); assert.ok(asked <= 1, `frame ${i} asked for ${asked} more`); } assert.equal(frames, 40); run(4000);
});
