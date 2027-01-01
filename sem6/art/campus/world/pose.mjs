// Writes down how Bruno stands at rest in the living stage, so that the big stills show the very same pose as the page.
//   node pose.mjs <model.bin> <out.json> [another copy of the stage folder]      Reads the stage's own acting code, changes nothing there. Axes as in the stage: y up, z towards us.
import { readFile, writeFile } from 'node:fs/promises';
const at = process.argv[4] ? new URL(process.argv[4].replace(/\/?$/, '/'), 'file:///') : new URL('../../../designs/campus/stage/', import.meta.url), get = f => import(new URL(f, at));
const { open } = await get('load.js'), { Bruno } = await get('bruno.js'), { STEP } = await get('motion.js'), { M } = await get('math.js'), { flight } = await get('act/flight.js'), { terrace } = await get('act/terrace.js'), { gunzipSync } = await import('node:zlib');
let b = await readFile(process.argv[2]); if (b[0] === 0x1f && b[1] === 0x8b) b = gunzipSync(b); const model = open(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
const gl = { mesh: () => ({}), quad: () => ({}), texture: () => ({}), refill() {} }, out = {};
const flies = !!model.props?.plane || Object.keys(model.props || {}).length > 0, morning = flies ? { opening: flight({ seed: 5 }), wide: flight({ seed: 5, perch: [0, .78] }) } : {}; if (!flies) console.log('no paper plane in this model: only the terrace');
for (const [name, act] of Object.entries({ ...morning, terrace: terrace({ seed: 5 }), kick: terrace({ seed: 5 }) })) {
  const bruno = new Bruno(gl, model), ctx = { gl, bruno, rig: bruno.rig }, r = bruno.rig; let craft = null;
  const place = (t, a) => { r.clear(); bruno.reset(); act.pose(ctx, t, a); if (act.tails) r.tails = () => act.tails.pose(act.sim, r, a); r.solve(); };
  act.start(ctx); act.sim.begin(); act.step(0, ctx); if (act.tails) { place(0, 1); act.tails.step(act.sim, r); } act.sim.calm();
  // for the picture: the moment his right foot is highest while the left one hangs
  if (name === 'kick') { act.start(ctx); let best = [-9, 0]; const S = act.sim; for (let k = 0; k < 480; k++) { S.begin(); act.step(k * STEP, ctx); const d = S.get('kR') - 1.4 * Math.abs(S.get('kL') - .1); if (d > best[0]) best = [d, k + 1]; } act.start(ctx); act.sim.begin(); act.step(0, ctx); act.sim.calm(); act.rest = best[1] * STEP; console.log('kick at', act.rest.toFixed(2), best[0].toFixed(2)); }
  const n = Math.ceil((act.rest || 0) / STEP - 1e-6); for (let k = 0; k < n; k++) { act.sim.begin(); act.step(k * STEP, ctx); if (act.tails) { place((k + 1) * STEP, 1); act.tails.step(act.sim, r); } }
  place(act.rest || 0, 1); bruno.solids(); const f = act.solids?.(), h = r.at.head * 12, eyes = Object.fromEntries(['L', 'R'].map(k => [k, [...bruno.eyes[k].slice(h, h + 12)].map(x => +x.toFixed(6))]));
  out[name] = { bones: Object.fromEntries(r.bones.map((b, i) => [b.name, { rest: b.pos, skin: [...r.skin.slice(i * 12, i * 12 + 12)].map(x => +x.toFixed(6)) }])), eyes, face: bruno.face, hand: bruno.hand, pack: bruno.packed, plane: f ? [0, 1, 2].map(k => [...f[0].skin.slice(k * 12, k * 12 + 12)].map(x => +x.toFixed(6))) : null };
}
await writeFile(process.argv[3], JSON.stringify(out, null, 1)); console.log(Object.entries(out).map(([k, v]) => [k, JSON.stringify(v.face), JSON.stringify(v.hand), JSON.stringify(v.plane?.[0])].join(' ')).join('\n'));
