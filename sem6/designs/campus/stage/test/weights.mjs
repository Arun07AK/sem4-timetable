// Proves that every point of his body hangs on his bones with its whole weight.  node test/weights.mjs [model.bin ...]
// The four weights of a point are whole numbers that stand for parts of 255. If they add up to 254 or 256, the point is pulled 1/255 of the way
// to the middle of the world (or pushed away from it), so the further he runs, the longer the teeth at his sleeves get.
import { readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib'; import { open } from '../load.js'; import { pack } from '../pack.mjs';
const unpack = f => { const raw = readFileSync(f), b = raw[0] === 0x1f ? gunzipSync(raw) : raw; return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const off = m => { let n = 0; for (let i = 0; i < m.count; i++) { let s = 0; for (let j = 0; j < 4; j++) s += m.weights[i * 4 + j]; if (s !== 255) n++; } return n; };
let wrong = 0; const say = (name, n, of) => { wrong += n; console.log(`${n ? 'WRONG' : 'right'}  ${name}  ${n} of ${of} points do not add up to 255`); };
// 1. as the page gets him
const given = process.argv.slice(2), files = given.length ? given : ['bruno.bin', 'bruno-small.bin'].map(f => new URL('../../public/stage/' + f, import.meta.url));
for (const f of files) { const m = open(unpack(f)), on = m.meshes.filter(q => q.weights), bad = on.map(q => [q.name, off(q)]).filter(x => x[1]); say(String(f).split('/').pop() + ', opened', bad.reduce((n, x) => n + x[1], 0), on.reduce((n, q) => n + q.count, 0)); if (bad.length) console.log('       ' + bad.map(x => x.join(' ')).join(', ')); }
// 2. as he is packed: weights that do not round to 255 by themselves, read back as they stand in the file (one column for every bone)
const W = [[.5, .5, 0, 0], [.5, .3, .2, 0], [.25, .25, .25, .25], [.1, .2, .3, .4], [.0979, .9021, 0, 0], [.0015, .4985, .5, 0], [1, 0, 0, 0], [1 / 3, 1 / 3, 1 / 3, 0], [.499, .499, .0019, .0001]], c = W.length, flat = W.flat();
const bones = ['a', 'b', 'c', 'd'].map((name, i) => ({ name, parent: i - 1, pos: [0, i, 0] })), part = { name: 'rag', mat: 'ivory', count: c, pos: Float64Array.from({ length: c * 3 }, (_, i) => Math.sin(i)), nrm: new Float64Array(c * 3), J: Float64Array.from(flat, (_, i) => i % 4), W: Float64Array.from(flat), ao: null, uv: null, idx: Float64Array.from({ length: (c - 2) * 3 }, (_, i) => Math.floor(i / 3) + i % 3), morphs: [] };
const { raw } = pack({ bones, parts: [part], extra: {} }), jl = raw.readUInt32LE(0), rag = JSON.parse(raw.subarray(4, 4 + jl)).meshes[0], [at, s, both] = rag.weights, n = rag.bones.length, N = c * n, o = new Int32Array(N), d = raw.subarray(4 + jl);
for (let j = 0; j < n; j++) for (let i = 0; i < c; i++) { const z = d[at + j * c + i] | d[at + N + j * c + i] << 8, k = i * n + j, p = i ? o[k - n] : 0, q = s > 1 && i >= s ? o[k - s * n] : p; o[k] = (((z >>> 1) ^ -(z & 1)) + (both && i > s ? p + q - o[k - s * n - n] : q)) << 16 >> 16; }
say('pack.mjs, in the file', W.filter((_, i) => o.slice(i * n, i * n + n).reduce((a, b) => a + b, 0) !== 255).length, c);
if (wrong) process.exitCode = 1;
