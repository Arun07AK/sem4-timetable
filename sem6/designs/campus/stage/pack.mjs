// node pack.mjs <rig.glb> <out.bin> [plane.glb]   Turns the sculptor's Bruno and the folded plane into the small file the page loads.
// Positions in 16 bits, normals in 8, four bones a point, baked shade in 8, then gzip. Nothing is thrown away that shows at 3x.
import { readFileSync, writeFileSync } from 'node:fs'; import { gzipSync } from 'node:zlib'; import { fileURLToPath } from 'node:url';
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, TYPE = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
export function readGlb(file) {
  const b = readFileSync(file), jl = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + jl)), bin = b.subarray(20 + jl + 8);
  const acc = i => { const a = json.accessors[i], n = SIZE[a.type], C = TYPE[a.componentType], out = new Float64Array(a.count * n), max = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType];
    const fill = (view, off, count, size, CC, put) => { const v = json.bufferViews[view], st = v.byteStride || size * CC.BYTES_PER_ELEMENT, o = (v.byteOffset || 0) + off; for (let k = 0; k < count; k++) { const s = bin.buffer.slice(bin.byteOffset + o + k * st, bin.byteOffset + o + k * st + size * CC.BYTES_PER_ELEMENT); put(k, new CC(s)); } };
    if (a.bufferView !== undefined) fill(a.bufferView, a.byteOffset || 0, a.count, n, C, (k, x) => { for (let j = 0; j < n; j++) out[k * n + j] = a.normalized ? Math.max(-1, x[j] / max) : x[j]; });
    if (a.sparse) { const at = []; fill(a.sparse.indices.bufferView, a.sparse.indices.byteOffset || 0, a.sparse.count, 1, TYPE[a.sparse.indices.componentType], (k, x) => at.push(x[0])); fill(a.sparse.values.bufferView, a.sparse.values.byteOffset || 0, a.sparse.count, n, C, (k, x) => { for (let j = 0; j < n; j++) out[at[k] * n + j] = a.normalized ? x[j] / max : x[j]; }); }
    return out; };
  return { json, acc };
}
const mul = (a, b) => { const o = Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const local = n => { if (n.matrix) return n.matrix; const [x, y, z, w] = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1], t = n.translation || [0, 0, 0]; return [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0, 2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, ...t, 1]; };
export function model(file) {
  const { json, acc } = readGlb(file), N = json.nodes, up = {}; N.forEach((n, i) => (n.children || []).forEach(c => (up[c] = i)));
  const world = {}, W = i => (world[i] ??= up[i] === undefined ? local(N[i]) : mul(W(up[i]), local(N[i]))), skin = json.skins?.[0];
  const bones = (skin?.joints || []).map(j => { let p = up[j]; while (p !== undefined && !skin.joints.includes(p)) p = up[p]; return { name: N[j].name, parent: p === undefined ? -1 : skin.joints.indexOf(p), pos: W(j).slice(12, 15) }; });
  // Helpers that only exist for Blender hand their points to their parent.
  const gone = i => /^(look|neutral)/.test(bones[i].name), stay = bones.map((b, i) => i).filter(i => !gone(i)), to = bones.map((b, i) => { while (i >= 0 && gone(i)) i = bones[i].parent; return i < 0 ? 0 : stay.indexOf(i); });
  const kept = stay.map(i => ({ ...bones[i], parent: bones[i].parent < 0 ? -1 : to[bones[i].parent] }));
  const extra = {}; N.forEach((n, i) => { if (n.mesh === undefined && !skin?.joints.includes(i) && n.name) extra[n.name] = W(i).slice(12, 15); });
  const parts = [];
  N.forEach((n, ni) => { if (n.mesh === undefined) return; const me = json.meshes[n.mesh], rigid = n.skin === undefined, m = W(ni), names = me.extras?.targetNames || [];
    me.primitives.forEach((p, k) => { const a = p.attributes, pos = acc(a.POSITION), nrm = acc(a.NORMAL), c = pos.length / 3, mat = json.materials?.[p.material]; let J = a.JOINTS_0 !== undefined ? acc(a.JOINTS_0) : null, Wt = a.WEIGHTS_0 !== undefined ? acc(a.WEIGHTS_0) : null;
      if (rigid) { for (let i = 0; i < c; i++) { const q = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], v = [nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]]; for (let r = 0; r < 3; r++) { pos[i * 3 + r] = m[r] * q[0] + m[4 + r] * q[1] + m[8 + r] * q[2] + m[12 + r]; nrm[i * 3 + r] = m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2]; } } let b = ni; while (b !== undefined && !skin?.joints.includes(b)) b = up[b]; if (skin) { const bi = b === undefined ? 0 : skin.joints.indexOf(b); J = new Float64Array(c * 4); Wt = new Float64Array(c * 4); for (let i = 0; i < c; i++) { J[i * 4] = bi; Wt[i * 4] = 1; } } }
      const col = a.COLOR_0 !== undefined ? acc(a.COLOR_0) : null, cn = col ? col.length / c : 0;
      if (J) for (let i = 0; i < J.length; i++) J[i] = Wt[i] ? to[J[i]] : 0;
      parts.push({ name: n.name + (me.primitives.length > 1 ? '.' + (mat?.name || k) : ''), node: n.name, mat: mat?.name || 'ivory', base: mat?.pbrMetallicRoughness?.baseColorFactor?.slice(0, 3), rough: mat?.pbrMetallicRoughness?.roughnessFactor, count: c, pos, nrm, J, W: Wt, ao: col && Float64Array.from({ length: c }, (_, i) => col[i * cn]), rgb: col && cn >= 3 ? col : null, cn, uv: a.TEXCOORD_0 !== undefined ? acc(a.TEXCOORD_0) : sewn(a._STITCH !== undefined ? acc(a._STITCH) : null), idx: p.indices !== undefined ? acc(p.indices) : Float64Array.from({ length: c }, (_, i) => i), morphs: (p.targets || []).map((t, j) => ({ name: names[j] || 'm' + j, dp: acc(t.POSITION), dn: t.NORMAL !== undefined ? acc(t.NORMAL) : new Float64Array(c * 3) })) }); }); });
  return { bones: kept, parts, extra };
}
// Sewing: where the thread runs (0 to 1) and, in sixteenths, how many stitches there are to the next point.
const sewn = a => (a?.some(x => x) ? Float64Array.from({ length: a.length / 3 * 2 }, (_, i) => (i % 2 ? a[(i >> 1) * 3 + 1] / 16 : a[(i >> 1) * 3])) : null);
// Turns the right way out any closed piece that was exported inside out. Pieces are found by points that share a place.
export function heal(p) {
  const key = i => `${Math.round(p.pos[i * 3] * 2e4)},${Math.round(p.pos[i * 3 + 1] * 2e4)},${Math.round(p.pos[i * 3 + 2] * 2e4)}`, at = new Map(), up = Int32Array.from({ length: p.count }, (_, i) => i), find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < p.count; i++) { const k = key(i); if (at.has(k)) up[find(i)] = find(at.get(k)); else at.set(k, i); } for (let i = 0; i < p.idx.length; i += 3) { up[find(p.idx[i])] = find(p.idx[i + 1]); up[find(p.idx[i + 1])] = find(p.idx[i + 2]); }
  const mid = {}, vol = {}; for (let i = 0; i < p.count; i++) { const m = (mid[find(i)] ??= [0, 0, 0, 0]); for (let j = 0; j < 3; j++) m[j] += p.pos[i * 3 + j]; m[3]++; }
  for (let i = 0; i < p.idx.length; i += 3) { const r = find(p.idx[i]), m = mid[r], [a, b, c] = [0, 1, 2].map(k => [0, 1, 2].map(j => p.pos[p.idx[i + k] * 3 + j] - m[j] / m[3])); vol[r] = (vol[r] || 0) + a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]); }
  let n = 0; for (let i = 0; i < p.idx.length; i += 3) if (vol[find(p.idx[i])] < 0) { const t = p.idx[i + 1]; p.idx[i + 1] = p.idx[i + 2]; p.idx[i + 2] = t; n++; }
  for (let i = 0; i < p.count; i++) if (vol[find(i)] < 0) for (let j = 0; j < 3; j++) { p.nrm[i * 3 + j] *= -1; for (const m of p.morphs) m.dn[i * 3 + j] *= -1; } return n;
}
// Everything into one buffer: [length of the JSON][JSON][numbers]. Each list of numbers is stored as the distance to a guess (the point before, the point one ring
// before, or both), high and low bytes apart. His right arm, shoe and eye are the left ones in a mirror. Normals are not stored at all: load.js works them out.
const zig = v => (v << 1) ^ (v >> 31);
const entropy = (b) => { const h = new Float64Array(256); for (const x of b) h[x]++; let e = 0; for (const c of h) if (c) e -= c * Math.log2(c / b.length); return e / 8; };
export function squeeze(a, n) { // a: whole numbers, n in a row. Returns the bytes and how they were guessed.
  const c = a.length / n, code = (s, both) => { const o = new Uint8Array(a.length * 2); for (let j = 0; j < n; j++) for (let i = 0; i < c; i++) { const at = i * n + j, p = i >= 1 ? a[at - n] : 0, q = i >= s ? a[at - s * n] : p, r = i > s ? a[at - s * n - n] : p, g = s === 1 ? p : both && i > s ? p + q - r : q, z = zig(a[at] - g) & 0xffff; o[j * c + i] = z & 255; o[a.length + j * c + i] = z >> 8; } return o; };
  let best = null; for (let s = 1; s <= Math.min(c - 1, 220); s++) for (const both of s === 1 ? [0] : [0, 1]) { const o = code(s, both), e = entropy(o.subarray(0, a.length)) + entropy(o.subarray(a.length)); if (!best || e < best.e) best = { o, e, s, both }; }
  return { bytes: gzipSync(best.o).length < gzipSync(code(1, 0)).length ? best.o : ((best.s = 1), (best.both = 0), code(1, 0)), how: [best.s, best.both] };
}
export function pack({ bones, parts, extra }, { keep = () => true, bits = 14 } = {}) {
  const chunks = []; let at = 0; const put = a => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), o = at; chunks.push(b); at += b.length; return o; };
  const list = (a, n = 1) => { const { bytes, how } = squeeze(a, n); return [put(bytes), ...how]; }, M = 2 ** (bits - 1) - 1, done = [];
  const swap = s => s.replace(/L(?=\.|$)/, 'R'), other = bones.map(b => bones.findIndex(x => x.name === (/L$/.test(b.name) ? b.name.replace(/L$/, 'R') : b.name.replace(/R$/, 'L'))));
  const meshes = parts.filter(keep).map(p => {
    const o = { name: p.name, mat: p.mat, ...(p.prop ? { prop: p.prop } : {}), ...(p.base ? { paint: p.base.map(x => +x.toFixed(4)) } : {}), count: p.count, tris: p.idx.length / 3 };
    const twin = done.find(q => q.name !== p.name && swap(q.name) === p.name && q.count === p.count && p.pos.every((x, i) => Math.abs(x * (i % 3 ? 1 : -1) - q.pos[i]) < 2e-4) && p.J?.every((j, i) => !p.W[i] || (other[j] === q.J[i] && Math.abs(p.W[i] - q.W[i]) < .01)));
    if (twin) { o.twin = twin.name; if (p.morphs.length) o.morphs = p.morphs.map(m => ({ name: m.name })); return o; }
    done.push(p); let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < p.pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], p.pos[i]); hi[i % 3] = Math.max(hi[i % 3], p.pos[i]); } const mid = lo.map((x, i) => (x + hi[i]) / 2), half = Math.max(...hi.map((x, i) => (x - lo[i]) / 2)) * 1.0001 || 1;
    o.box = [...mid, half].map(x => +x.toFixed(6)); o.most = M; o.pos = list(new Int32Array(p.count * 3).map((_, i) => Math.round((p.pos[i] - mid[i % 3]) / half * M)), 3);
    if (p.ao) o.ao = list(new Int32Array(p.count).map((_, i) => Math.round(Math.min(1, p.ao[i]) * 127))); if (p.uv) o.uv = list(new Int32Array(p.count * 2).map((_, i) => Math.round(Math.max(0, Math.min(1, p.uv[i])) * 8191)), 2);
    if (p.J) { const one = p.J[0], solid = p.J.every((j, i) => i % 4 || j === one) && p.W.every((w, i) => (i % 4 ? w < .002 : w > .998)); if (solid) o.bone = one; else { const used = [...new Set([...p.J].filter((_, i) => p.W[i] > .002))].sort((a, b) => a - b); // one column of weights for every bone that takes part
      o.bones = used; const T = new Int32Array(p.count * used.length); for (let i = 0; i < p.count; i++) { let s = 0; for (let j = 0; j < 4; j++) s += p.W[i * 4 + j]; for (let j = 0; j < 4; j++) if (p.W[i * 4 + j] > .002) T[i * used.length + used.indexOf(p.J[i * 4 + j])] += Math.round(p.W[i * 4 + j] / s * 255); let sum = 0, top = i * used.length; for (let j = top; j < (i + 1) * used.length; j++) { sum += T[j]; if (T[j] > T[top]) top = j; } T[top] += 255 - sum; /* every point adds up to 255, what rounding left over goes to the largest */ } o.weights = list(T, used.length); } }
    o.idx = list(Int32Array.from(p.idx), 3);
    if (p.morphs.length) o.morphs = p.morphs.map(m => { const s = Math.max(1e-6, ...m.dp.map(Math.abs)); return { name: m.name, s: +s.toFixed(6), dp: list(new Int32Array(m.dp.length).map((_, i) => Math.round(m.dp[i] / s * 1023)), 3) }; });
    return o;
  });
  const head = Buffer.from(JSON.stringify({ bones: bones.map(b => ({ ...b, pos: b.pos.map(x => +x.toFixed(5)) })), extra, meshes }) + '   '), jl = head.length - (head.length % 4), out = Buffer.concat([Buffer.from(new Uint32Array([jl]).buffer), head.subarray(0, jl), ...chunks]);
  return { raw: out, gz: gzipSync(out, { level: 9 }), tris: meshes.reduce((n, m) => n + m.tris, 0), verts: meshes.reduce((n, m) => n + m.count, 0), meshes };
}
// The plane: nose towards +z, folded along x = 0. Its wings get two bones of their own, so the paper can bend, and the week lies on top.
export function folded(file) {
  const { parts } = model(file), half = Math.max(...parts.flatMap(p => Array.from({ length: p.count }, (_, i) => Math.abs(p.pos[i * 3])))), long = Math.max(...parts.flatMap(p => Array.from({ length: p.count }, (_, i) => Math.abs(p.pos[i * 3 + 2]))));
  return parts.map(p => { const top = p.mat !== 'lime', J = new Float64Array(p.count * 4), W = new Float64Array(p.count * 4), uv = new Float64Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { const x = p.pos[i * 3], z = p.pos[i * 3 + 2], w = Math.max(0, (Math.abs(x) - .02) / (half - .02)) ** 1.15, printed = top && !(p.uv[i * 2] === 0 && p.uv[i * 2 + 1] === 1); J[i * 4 + 1] = x > 0 ? 1 : 2; W[i * 4] = 1 - w; W[i * 4 + 1] = w; if (printed) { uv[i * 2] = .5 - x / half / 2; uv[i * 2 + 1] = .5 + z / long / 2; } }
    return { ...p, name: 'plane.' + (top ? 'top' : 'low'), prop: 'plane', J, W, uv: top ? uv : null, ao: p.ao && p.ao.map(a => .45 + .55 * a) }; });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const m0 = model(process.argv[2]), turned = m0.parts.map(p => [p.name, heal(p)]).filter(x => x[1]); if (turned.length) console.log('inside out, turned round:', turned.map(x => x.join(' ')).join(', ')); if (process.argv[4]) m0.parts.push(...folded(process.argv[4]));
  const r = pack(m0, { keep: p => !/^strapsDown/.test(p.name) }); // the loose straps belong to the bag when it stands beside him, and there it is part of the picture
  writeFileSync(process.argv[3], r.gz); console.log(`${process.argv[3]}: ${(r.gz.length / 1024).toFixed(0)} KB gzipped (${(r.raw.length / 1024).toFixed(0)} raw), ${r.tris} triangles, ${r.verts} points`); for (const m of r.meshes) console.log(`  ${m.name}  ${m.mat}  ${m.tris} tris${m.morphs ? '  morphs ' + m.morphs.map(x => x.name) : ''}`); }
