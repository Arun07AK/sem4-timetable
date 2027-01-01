// One pen for everything that is drawn by hand here: Bruno, his cards, the numbers on them.
// A path goes in, and the outline of a brush stroke along it comes out. The stroke swells and thins a
// little, never the same twice, and always the same for the same seed.
const TAU = Math.PI * 2;
export const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const rnd = (seed, i) => { let t = (seed + Math.imul(i + 1, 0x6d2b79f5)) | 0; t = Math.imul(t ^ (t >>> 15), 1 | t); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const random = (seed, i = 0) => rnd(hash(seed), i);

// [['M',x,y],['L',..],['Q',..],['C',..],['Z']] to points
export function flatten(cmds, step) {
  const pts = []; let x = 0, y = 0, sx = 0, sy = 0, closed = false;
  const curve = (f, len) => { const k = Math.max(2, Math.ceil(len / step)); for (let i = 1; i <= k; i++) pts.push(f(i / k)); };
  for (const c of cmds) {
    if (c[0] === 'M') { x = sx = c[1]; y = sy = c[2]; pts.push([x, y]); }
    else if (c[0] === 'L') { const [, a, b] = c, x0 = x, y0 = y; curve(t => [x0 + (a - x0) * t, y0 + (b - y0) * t], Math.hypot(a - x, b - y)); x = a; y = b; }
    else if (c[0] === 'Q') { const [, a, b, e, f] = c, x0 = x, y0 = y; curve(t => { const u = 1 - t; return [u * u * x0 + 2 * u * t * a + t * t * e, u * u * y0 + 2 * u * t * b + t * t * f]; }, Math.hypot(a - x, b - y) + Math.hypot(e - a, f - b)); x = e; y = f; }
    else if (c[0] === 'C') { const [, a, b, p, q, e, f] = c, x0 = x, y0 = y; curve(t => { const u = 1 - t, A = u * u * u, B = 3 * u * u * t, C = 3 * u * t * t, D = t * t * t; return [A * x0 + B * a + C * p + D * e, A * y0 + B * b + C * q + D * f]; }, Math.hypot(a - x, b - y) + Math.hypot(p - a, q - b) + Math.hypot(e - p, f - q)); x = e; y = f; }
    else if (c[0] === 'Z') { if (Math.hypot(x - sx, y - sy) > .5) { const x0 = x, y0 = y; curve(t => [x0 + (sx - x0) * t, y0 + (sy - y0) * t], Math.hypot(sx - x, sy - y)); } closed = true; x = sx; y = sy; }
  }
  if (closed) pts.pop();
  return { pts, closed };
}
const f1 = v => Math.round(v * 10) / 10;
// The pen can draw on a canvas (a Path2D) or write the same thing down for an SVG (this).
export class Written { d = ''; moveTo(x, y) { this.d += `M${f1(x)} ${f1(y)}`; } lineTo(x, y) { this.d += `L${f1(x)} ${f1(y)}`; } quadraticCurveTo(a, b, x, y) { this.d += `Q${f1(a)} ${f1(b)} ${f1(x)} ${f1(y)}`; } bezierCurveTo(a, b, c, d, x, y) { this.d += `C${f1(a)} ${f1(b)} ${f1(c)} ${f1(d)} ${f1(x)} ${f1(y)}`; } closePath() { this.d += 'Z'; } }
// a smooth closed line through points
function smooth(to, p) { const k = p.length, z = p[k - 1]; to.moveTo((z[0] + p[0][0]) / 2, (z[1] + p[0][1]) / 2); for (let i = 0; i < k; i++) { const a = p[i], b = p[(i + 1) % k]; to.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } to.closePath(); }

// seed: which hand. life: how uneven. to: how much of the stroke has been drawn. ends: 1 round, 0 flat as a marker.
export const ink = (cmds, w, o) => { const to = new Written(); inkOn(to, cmds, w, o); return to.d; };
export function inkOn(on, cmds, w, { seed = 1, life = 1, to = 1, ends = 1, taper = 0 } = {}) {
  const h = typeof seed === 'number' ? seed : hash(seed);
  let { pts, closed } = flatten(cmds, Math.max(w < 5 ? 4.5 : 3, w * .55));
  if (to <= 0 || pts.length < 2) return;
  if (to < 1) { pts = pts.slice(0, Math.max(2, Math.ceil(pts.length * to))); closed = false; }
  const a = rnd(h, 1) * TAU, b = rnd(h, 2) * TAU, c = rnd(h, 3) * TAU, e = rnd(h, 4) * TAU, k = pts.length, L = [], R = [];
  let s = 0;
  for (let i = 0; i < k; i++) {
    const p = pts[i], q0 = pts[closed ? (i - 1 + k) % k : Math.max(0, i - 1)], q1 = pts[closed ? (i + 1) % k : Math.min(k - 1, i + 1)];
    if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
    const dx = q1[0] - q0[0], dy = q1[1] - q0[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, u = s / w;
    const phase = closed ? i / k * TAU : 0;
    const swell = closed ? Math.sin(phase + a) * .11 + Math.sin(phase * 3 + b) * .05 : Math.sin(u * .21 + a) * .085 + Math.sin(u * .53 + b) * .05;
    const drift = (closed ? Math.sin(phase * 2 + c) * .09 + Math.sin(phase * 5 + e) * .04 : Math.sin(u * .17 + c) * .1 + Math.sin(u * .41 + e) * .045) * w * life;
    const t = k > 1 ? i / (k - 1) : 0, thin = closed || !taper ? 1 : 1 - taper * Math.pow(Math.abs(t * 2 - 1), 4);
    const r = w / 2 * (1 + swell * life) * thin;
    L.push([p[0] + nx * (r + drift), p[1] + ny * (r + drift)]); R.push([p[0] - nx * (r - drift), p[1] - ny * (r - drift)]);
  }
  if (closed) { smooth(on, L); smooth(on, R.reverse()); return; }
  const capAt = (p, q, A, B) => { // A to B around the end p, coming from q
    const dx = p[0] - q[0], dy = p[1] - q[1], l = Math.hypot(dx, dy) || 1, r = Math.hypot(A[0] - B[0], A[1] - B[1]) / 2, ux = dx / l, uy = dy / l, o = ends ? .62 : .12, g = ends ? .36 : .06;
    return [[A[0] + ux * r * g, A[1] + uy * r * g], [(A[0] * .72 + B[0] * .28) + ux * r * o * 1.35, (A[1] * .72 + B[1] * .28) + uy * r * o * 1.35], [(A[0] * .28 + B[0] * .72) + ux * r * o * 1.35, (A[1] * .28 + B[1] * .72) + uy * r * o * 1.35], [B[0] + ux * r * g, B[1] + uy * r * g]];
  };
  smooth(on, [...L, ...capAt(pts[k - 1], pts[k - 2], L[k - 1], R[k - 1]), ...R.reverse(), ...capAt(pts[0], pts[1], R[k - 1], L[0])]);
}
// the plain path, no pen
export function lineOn(on, cmds) { for (const c of cmds) { if (c[0] === 'M') on.moveTo(c[1], c[2]); else if (c[0] === 'L') on.lineTo(c[1], c[2]); else if (c[0] === 'Q') on.quadraticCurveTo(c[1], c[2], c[3], c[4]); else if (c[0] === 'C') on.bezierCurveTo(c[1], c[2], c[3], c[4], c[5], c[6]); else on.closePath(); } }
export const line = cmds => { const to = new Written(); lineOn(to, cmds); return to.d; };
// one filled shape for the stage: { p, k }, k being the name of its colour
export const shape = (k, cmds) => { const p = new Path2D(); lineOn(p, cmds); return { p, k }; };
export const stroke = (k, cmds, w, o) => { const p = new Path2D(); inkOn(p, cmds, w, o); return { p, k }; };
