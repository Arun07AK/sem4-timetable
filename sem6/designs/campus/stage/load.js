// Opens what pack.mjs made. Returns plain typed arrays ready for the graphics card.
export async function load(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const b = new Uint8Array(await r.arrayBuffer());
  return open(b[0] === 0x1f && b[1] === 0x8b ? await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b.buffer);
}
export function open(buf) {
  const jl = new Uint32Array(buf, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, jl))), base = 4 + jl;
  const get = (C, off, count, n = 1) => { const a = new C(buf, base + off, count * n), o = new C(count * n); for (let j = 0; j < n; j++) { let w = 0; for (let i = 0; i < count; i++) o[i * n + j] = w = w + a[j * count + i]; } return o; };
  for (const m of head.meshes) {
    const c = m.count, [x, y, z, k] = m.box; let pos = padded(Int16Array, get(Int16Array, m.pos, c, 3), c), nrm = padded(Int8Array, get(Int8Array, m.nrm, c, 3), c);
    if (m.ao !== undefined) m.ao = get(Uint8Array, m.ao, c); if (m.uv !== undefined) m.uv = get(Uint16Array, m.uv, c, 2);
    if (m.bone !== undefined) { m.joints = new Uint8Array(c * 4); m.weights = new Uint8Array(c * 4); for (let i = 0; i < c; i++) { m.joints[i * 4] = m.bone; m.weights[i * 4] = 255; } } else if (m.joints !== undefined) { m.joints = get(Uint8Array, m.joints, c, 4); m.weights = get(Uint8Array, m.weights, c, 4); }
    const I = m.wide ? Uint32Array : Uint16Array, d = new I(buf, base + m.idx, m.tris * 3), idx = new I(d.length); let w = 0; for (let i = 0; i < d.length; i++) idx[i] = w = w + d[i]; m.idx = idx;
    if (m.morphs) { // faces and hands change shape on the processor, so they keep plain numbers
      const P = new Float32Array(c * 3), N = new Float32Array(c * 3); for (let i = 0; i < c; i++) for (let j = 0; j < 3; j++) { P[i * 3 + j] = pos[i * 4 + j] / 32767 * k + [x, y, z][j]; N[i * 3 + j] = nrm[i * 4 + j] / 127; }
      pos = P; nrm = N; m.box = [0, 0, 0, 1]; for (const q of m.morphs) { q.dp = Float32Array.from(get(Int16Array, q.dp, c, 3), v => v / 32767 * q.s); q.dn = Float32Array.from(get(Int8Array, q.dn, c, 3), v => v / 63.5); }
    }
    m.pos = pos; m.nrm = nrm;
  }
  head.props = head.meshes.filter(m => m.prop); head.meshes = head.meshes.filter(m => !m.prop); return head;
}
const padded = (C, a, c) => { const o = new C(c * 4); for (let i = 0; i < c; i++) { o[i * 4] = a[i * 3]; o[i * 4 + 1] = a[i * 3 + 1]; o[i * 4 + 2] = a[i * 3 + 2]; } return o; };
