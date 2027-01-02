// Opens what pack.mjs made. Returns plain typed arrays ready for the graphics card.
export async function load(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const b = new Uint8Array(await r.arrayBuffer());
  return open(b[0] === 0x1f && b[1] === 0x8b ? await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b.buffer);
}
export function open(buf) {
  const jl = new Uint32Array(buf, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, jl))), raw = new Uint8Array(buf, 4 + jl);
  // Each number is stored as the distance to a guess: the point before, the point one ring before, or both together.
  const get = ([at, s, both], c, n = 1) => { const o = new Int32Array(c * n), N = c * n; for (let j = 0; j < n; j++) for (let i = 0; i < c; i++) {
    const z = raw[at + j * c + i] | raw[at + N + j * c + i] << 8, k = i * n + j, p = i ? o[k - n] : 0, q = s > 1 && i >= s ? o[k - s * n] : p; o[k] = (((z >>> 1) ^ -(z & 1)) + (both && i > s ? p + q - o[k - s * n - n] : q)) << 16 >> 16; } return o; };
  const names = head.bones.map(b => b.name), other = names.map((n, i) => { const k = names.indexOf(/L$/.test(n) ? n.replace(/L$/, 'R') : n.replace(/R$/, 'L')); return k < 0 ? i : k; }), done = {};
  for (const m of head.meshes) {
    const c = m.count, t = m.twin && done[m.twin];
    if (t) { // the other arm, the other shoe: the same in a mirror
      m.pos = t.pos.map((v, i) => (i % 3 ? v : -v)); m.idx = t.idx.slice(); for (let i = 0; i < m.idx.length; i += 3) { const a = m.idx[i]; m.idx[i] = m.idx[i + 1]; m.idx[i + 1] = a; }
      m.ao = t.ao?.slice(); m.uv = t.uv; m.weights = t.weights; m.joints = t.joints.map((j, i) => (t.weights[i] ? other[j] : 0)); if (t.morphs) m.morphs = t.morphs.map((q, k) => ({ name: m.morphs[k].name, dp: q.dp.map((v, i) => (i % 3 ? v : -v)) }));
    } else {
      const [x, y, z, k] = m.box, mid = [x, y, z]; m.pos = new Float32Array(get(m.pos, c, 3)); for (let i = 0; i < m.pos.length; i++) m.pos[i] = m.pos[i] / m.most * k + mid[i % 3];
      if (m.ao) m.ao = new Uint8Array(get(m.ao, c).map(v => v * 2 + (v >> 6))); if (m.uv) m.uv = new Uint16Array(get(m.uv, c, 2).map(v => v * 8));
      const T = m.bones && get(m.weights, c, m.bones.length), n = m.bones?.length, one = m.bone || 0; m.joints = new Uint8Array(c * 4); m.weights = new Uint8Array(c * 4);
      for (let i = 0; i < c; i++) { if (!T) { m.joints[i * 4] = one; m.weights[i * 4] = 255; continue; } let u = 0; for (let j = 0; j < n; j++) if (T[i * n + j] && u < 4) { m.joints[i * 4 + u] = m.bones[j]; m.weights[i * 4 + u++] = T[i * n + j]; } } whole(m.weights);
      m.idx = new (c > 65535 ? Uint32Array : Uint16Array)(get(m.idx, m.tris, 3)); if (m.morphs) for (const q of m.morphs) { q.dp = new Float32Array(get(q.dp, c, 3)); for (let i = 0; i < q.dp.length; i++) q.dp[i] *= q.s / 1023; }
    }
    m.box = [0, 0, 0, 1]; m.nrm = round(m.pos, m.idx); done[m.name] = m;
  }
  head.props = head.meshes.filter(m => m.prop); head.meshes = head.meshes.filter(m => !m.prop); return head;
}
// The four weights of a point add up to exactly 255. What rounding left over goes to the largest. One part too few, and the point hangs a little on the middle
// of the world: the further he runs, the further it is pulled out of him.
export function whole(w) { for (let i = 0; i < w.length; i += 4) { let s = 0, k = i; for (let j = i; j < i + 4; j++) { s += w[j]; if (w[j] > w[k]) k = j; } if (s) w[k] += 255 - s; } return w; }
// Which way every point faces, from the faces around it. Big faces count more.
// Small functions on purpose: a browser makes a short function fast after a few calls, a long loop only much later.
export function round(P, I, N = new Float32Array(P.length)) {
  N.fill(0); for (let i = 0; i < I.length; i += 3) face(P, N, I[i] * 3, I[i + 1] * 3, I[i + 2] * 3); for (let i = 0; i < N.length; i += 3) one(N, i); return N;
}
function face(P, N, a, b, c) {
  const px = P[a], py = P[a + 1], pz = P[a + 2], ux = P[b] - px, uy = P[b + 1] - py, uz = P[b + 2] - pz, vx = P[c] - px, vy = P[c + 1] - py, vz = P[c + 2] - pz, x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
  N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z;
}
function one(N, i) { const x = N[i], y = N[i + 1], z = N[i + 2], l = Math.sqrt(x * x + y * y + z * z) || 1; N[i] = x / l; N[i + 1] = y / l; N[i + 2] = z / l; }
