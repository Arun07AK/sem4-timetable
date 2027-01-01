// Simple solids made in code: used for the stand-in body and for props.
import { V, TAU, PI } from './math.js';
// A surface from a function f(u, v) -> [x, y, z], u round, v along. Normals come from the surface itself.
export function surface(nu, nv, f, { closed = true, flip = false, uv = null } = {}) {
  const pos = [], nrm = [], tex = [], idx = [], e = 1e-4, W = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, p = f(u, v), v0 = Math.max(0, v - e), v1 = Math.min(1, v + e);
    let n = V.cross(V.sub(f(u + e, v), f(u - e, v)), V.sub(f(u, v1), f(u, v0)));
    if (V.len(n) < 1e-12) { const q = Math.min(1 - 4 * e, Math.max(4 * e, v)); n = V.cross(V.sub(f(u + e, q), f(u - e, q)), V.sub(f(u, q + e), f(u, q - e))); }
    n = V.norm(n); if (flip) n = V.mul(n, -1); pos.push(...p); nrm.push(...n); if (uv) tex.push(...uv(u, v));
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i, q = [a, a + 1, a + W + 1, a, a + W + 1, a + W]; idx.push(...(flip ? q.reverse() : q)); }
  return { count: pos.length / 3, pos: new Float32Array(pos), nrm: new Float32Array(nrm), ...(uv ? { uv: new Float32Array(tex) } : {}), idx: new Uint16Array(idx) };
}
export const ellipsoid = (c, r, nu = 32, nv = 20, pow = 1) => surface(nu, nv, (u, v) => { const a = u * TAU, b = (v - .5) * PI, k = Math.sign(Math.cos(b)) * Math.abs(Math.cos(b)) ** pow; return [c[0] + r[0] * k * Math.sin(a), c[1] + r[1] * Math.sin(b), c[2] + r[2] * k * Math.cos(a)]; });
// A limb from a to b with its own thickness at each end and round caps.
export function capsule(a, b, ra, rb, nu = 20, nv = 18) {
  const y = V.norm(V.sub(b, a)), x = V.norm(V.cross(Math.abs(y[2]) > .9 ? [1, 0, 0] : [0, 0, 1], y)), z = V.cross(x, y), L = V.len(V.sub(b, a));
  return surface(nu, nv, (u, v) => { const t = u * TAU, s = v < .25 ? v / .25 : v > .75 ? 1 : 1, k = (v - .25) / .5; let h, r; if (v < .25) { const g = (1 - v / .25) * PI / 2; h = -Math.sin(g) * ra; r = Math.cos(g) * ra; } else if (v > .75) { const g = (v - .75) / .25 * PI / 2; h = L + Math.sin(g) * rb; r = Math.cos(g) * rb; } else { h = L * k; r = ra + (rb - ra) * k; } r *= s; const c = V.add(V.mul(x, Math.sin(t) * r), V.mul(z, Math.cos(t) * r)); return V.add(V.mad(a, y, h), c); });
}
export function tube(pts, r, nu = 10) { const n = pts.length - 1; return surface(nu, n, (u, v) => { const q = Math.min(n - 1e-6, Math.max(0, v * n)), i = Math.floor(q), k = q - i, p = V.mix(pts[i], pts[i + 1], k), d = V.norm(V.sub(pts[Math.min(n, i + 1)], pts[i])), x = V.norm(V.cross(d, [0, 0, 1])), z = V.cross(x, d), t = u * TAU, rr = r * Math.sin(Math.min(1, Math.min(v, 1 - v) * n * 1.2 + .02) * PI / 2); return V.add(p, V.add(V.mul(x, Math.sin(t) * rr), V.mul(z, Math.cos(t) * rr))); }); }
