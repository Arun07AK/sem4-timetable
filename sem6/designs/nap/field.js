// The grass. A blade is twelve numbers (see blade.vert.glsl). `Stand` collects them, `grow` puts two stands on the
// graphics card, `paint` draws them. Without WebGL2, and for the picture to send, the same blades are drawn on a flat canvas.
import VERT from './blade.vert.glsl'; import FRAG from './blade.frag.glsl';
export const N = 12, ROW = N * 2 + 2, MOST = 6000; const R = 1.547;
export class Stand {
  constructor(most = MOST) { this.f = new Float32Array(most * N); this.g = new Int32Array(most); this.d = new Float32Array(most); this.s = new Float32Array(most); this.n = 0; }
  // g: whose blade it is (the same class keeps its blades from one view to the next). d: how late it moves, 0 to 1.
  add(g, x, y, h, t, { time = 1e7, spread = 5, dim = 1, ripe = 0, wild = 0, rest = .985, lay = 0, sway = 1, late = 0, seed = 0 }) {
    if (this.n >= this.g.length) return; const i = this.n++, f = this.f, o = i * N;
    f[o] = x; f[o + 1] = y; f[o + 2] = h; f[o + 3] = t; f[o + 4] = time; f[o + 5] = spread; f[o + 6] = dim; f[o + 7] = ripe; f[o + 8] = wild; f[o + 9] = rest; f[o + 10] = lay; f[o + 11] = sway;
    this.g[i] = g; this.d[i] = late; this.s[i] = seed;
  }
}
// How much later the far rows move than the near ones. More in the opening, so that the field gets up towards the horizon.
export const depth = { lag: 1.6 };
const ease = (u, d) => Math.pow(u, 1 + d * depth.lag);
// Pairs every blade of the next view with one of the same class in this one. Blades that belong to nobody here stand up
// out of the ground; blades nobody needs there lie down.
const GOING = -.42; // what nobody needs any more goes down well ahead of what comes
export const NOBODY = 1e9, twin = g => -g - 1;
export const owner = new Int32Array(MOST);
export function pair(from, to, data) {
  let n = 0; const has = new Map(), used = new Uint8Array(from ? from.n : 0), put = (a, ai, b, bi, s, d, g) => {
    if (n >= MOST) return;
    const o = n * ROW;
    for (let k = 0; k < N; k++) { data[o + k] = a[ai + k]; data[o + N + k] = b[bi + k]; }
    data[o + ROW - 2] = s; data[o + ROW - 1] = d; owner[n] = g; n++;
  };
  if (from) for (let i = 0; i < from.n; i++) if (from.g[i] !== NOBODY) { let l = has.get(from.g[i]); if (!l) has.set(from.g[i], l = []); l.push(i); }
  const need = new Map(); for (let i = 0; i < to.n; i++) if (to.g[i] !== NOBODY) { let l = need.get(to.g[i]); if (!l) need.set(to.g[i], l = []); l.push(i); }
  // A class has two bodies: its grass, and its mark in the week below (a negative twin). One stands in for the other
  // only when the twin isn't there itself, so the mark grows into the class and never steals its blades.
  const src = new Int32Array(to.n).fill(-1), takes = (g, l) => has.get(g) || (need.has(twin(g)) && has.has(twin(g)) ? null : has.get(twin(g)));
  for (const [g, l] of need) { const h = takes(g); if (h) l.forEach((i, j) => { const k = h[Math.floor(j * h.length / l.length)]; src[i] = k; used[k] = 1; }); }
  // Leaving blades go first, so that they are drawn behind.
  if (from) for (const [g, h] of has) { const l = need.get(g) || (has.has(twin(g)) ? null : need.get(twin(g))); h.forEach((i, j) => {
    if (used[i]) return; const a = i * N; if (l) { put(from.f, a, to.f, l[Math.floor(j * l.length / h.length)] * N, from.s[i], from.d[i] * .5, g); return; }
    put(from.f, a, from.f, a, from.s[i], GOING, NOBODY); const o = (n - 1) * ROW + N; data[o + 10] = 1; data[o + 6] = 0;
  }); }
  if (from) for (let i = 0; i < from.n; i++) if (from.g[i] === NOBODY && from.f[i * N + 6] > .02) { const a = i * N; put(from.f, a, from.f, a, from.s[i], GOING, NOBODY); const o = (n - 1) * ROW + N; data[o + 10] = 1; data[o + 6] = 0; }
  for (let i = 0; i < to.n && n < MOST; i++) {
    const b = i * N; if (src[i] >= 0) { put(from.f, src[i] * N, to.f, b, to.s[i], to.d[i] * .5, to.g[i]); continue; }
    put(to.f, b, to.f, b, to.s[i], to.d[i], to.g[i]); const o = (n - 1) * ROW; data[o + 10] = 1; data[o + 6] *= .25;
  }
  return n;
}
// Where every blade is at this moment, for turning round halfway.
export function freeze(data, n, u) {
  const st = new Stand(Math.max(n, 1)); st.n = n;
  for (let i = 0; i < n; i++) { const o = i * ROW, e = ease(u, data[o + ROW - 1]); for (let k = 0; k < N; k++) st.f[i * N + k] = data[o + k] + (data[o + N + k] - data[o + k]) * e; st.s[i] = data[o + ROW - 2]; st.d[i] = data[o + ROW - 1]; st.g[i] = owner[i]; }
  return st;
}
const soft = u => { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); }, bump = x => Math.pow(Math.max(0, 4 * x * (1 - x)), .8), fract = x => x - Math.floor(x);
const mix3 = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u], rgb = c => `rgb(${(c[0] * 255) | 0} ${(c[1] * 255) | 0} ${(c[2] * 255) | 0})`;
// The same blade on a 2D canvas.
export function flat(g, data, n, u, now, bend, hand, c) {
  const p = new Float32Array(N);
  for (let i = 0; i < n; i++) {
    const o = i * ROW, seed = data[o + ROW - 2], e = ease(u, data[o + ROW - 1]); for (let k = 0; k < N; k++) p[k] = data[o + k] + (data[o + N + k] - data[o + k]) * e;
    if (p[6] < .02) continue;
    const g0 = soft((data[o + 5] - (data[o + 4] - now)) / (2 * data[o + 5])) * data[o + 9], g1 = soft((data[o + N + 5] - (data[o + N + 4] - now)) / (2 * data[o + N + 5])) * data[o + N + 9];
    const w = g0 + (g1 - g0) * e, a = Math.max(w, p[10]), free = 1 - a, r1 = fract(Math.sin(seed * 127.1 + 311.7) * 43758.5453) - .5, r2 = fract(Math.sin(seed * 127.1 + 623.4) * 43758.5453), h = p[2] * (1 + p[8] * (r2 - .6) * .5), r3 = fract(Math.sin(seed * 127.1 + 935.1) * 43758.5453), r4 = fract(Math.sin(seed * 127.1 + 1246.8) * 43758.5453), d = p[6] * (1 - p[8] * .5 * r3);
    let push = 0; if (hand[3]) { const q = (p[0] - hand[0]) / hand[2], m = (p[1] - h * .5 - hand[1]) / Math.max(hand[2], h * .6); push = hand[3] * Math.exp(-q * q - m * m) * Math.sign(q) * (1 - Math.exp(-Math.abs(q) * 6)); }
    const th = Math.max(-R, Math.min(R, a * R + p[8] * (r1 * .16 + p[8] * .15 * Math.sin(p[0] * .019 + p[1] * .043)) * free + (bend * p[11] + push) * free)), b = Math.sign(th) * Math.sin(Math.abs(th) / R * Math.PI) * .22 * h + p[8] * r1 * .05 * h * free, sn = Math.sin(th), cs = Math.cos(th), x = p[0], y = p[1] + (r4 - .3) * p[8] * Math.min(5, h * .045), t = p[3] / 2, tx = x + sn * h, ty = y - cs * h, mx = (x + tx) / 2 - cs * b * .9, my = (y + ty) / 2 - sn * b * .9;
    const st = mix3(c.stand, c.ripe, p[7]), lt = mix3(c.light, c.gold, p[7]), ly = mix3(c.lie, c.ripe.map(v => v * .82), p[7]), base = mix3(mix3(c.ground, st, d), mix3(c.ground, ly, d * .62), a), lit = Math.min(1, bump(w) + .3 * bump(Math.max(0, p[10] - w)) + .5 * Math.abs(push) * free);
    g.fillStyle = rgb(mix3(base, mix3(c.ground, lt, Math.max(p[6], .9)), lit)); g.beginPath();
    const nx = cs * t, ny = sn * t; g.moveTo(x - nx, y - ny); g.quadraticCurveTo(mx - nx, my - ny, tx, ty); g.quadraticCurveTo(mx + nx, my + ny, x + nx, y + ny); g.fill();
  }
}
export function makeField(canvas, { plain = false } = {}) {
  const data = new Float32Array(MOST * ROW); let n = 0, W = 1, H = 1, dpr = 1, gl = null, at = null, vao, buf, prog, lost = false, g2 = null;
  const SEG = 10;
  const start = () => {
    const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src.trim()); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); return s; };
    prog = gl.createProgram(); gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog); gl.useProgram(prog);
    at = Object.fromEntries(['view', 'go', 'hand', 'ground', 'stand', 'light', 'lie', 'ripe', 'gold'].map(k => [k, gl.getUniformLocation(prog, k)]));
    vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const q = new Float32Array((SEG + 1) * 4); for (let i = 0; i <= SEG; i++) q.set([i / SEG, -1, i / SEG, 1], i * 4);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, q, gl.STATIC_DRAW); const l = gl.getAttribLocation(prog, 'q'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    ['a0', 'a1', 'a2', 'b0', 'b1', 'b2', 's'].forEach((k, i) => { const p = gl.getAttribLocation(prog, k); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, k === 's' ? 2 : 4, gl.FLOAT, false, ROW * 4, i * 16); gl.vertexAttribDivisor(p, 1); });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); if (n) gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * ROW);
  };
  if (!plain) try { gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); if (gl) start(); } catch { gl = null; }
  if (!gl) { if (!plain && canvas.parentNode) { const c = canvas.cloneNode(); canvas.replaceWith(c); canvas = c; } g2 = canvas.getContext('2d', { alpha: false }); }
  const api = {
    flat: !gl, onback: null, get n() { return n; }, data,
    size(w, h, r) { W = w; H = h; dpr = r; const a = Math.round(w * r), b = Math.round(h * r); if (canvas.width !== a || canvas.height !== b) { canvas.width = a; canvas.height = b; } },
    grow(from, to) { n = pair(from, to, data); if (gl && !lost) gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * ROW); },
    paint(u, now, bend, hand, c) {
      if (lost) return;
      if (!gl) { g2.setTransform(dpr, 0, 0, dpr, 0, 0); g2.fillStyle = rgb(c.ground); g2.fillRect(0, 0, W, H); flat(g2, data, n, u, now, bend, hand, c); return; }
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(c.ground[0], c.ground[1], c.ground[2], 1); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform3f(at.view, W, H, dpr); gl.uniform4f(at.go, u, now, bend, depth.lag); gl.uniform4f(at.hand, hand[0], hand[1], hand[2], hand[3]);
      for (const k of ['ground', 'stand', 'light', 'lie', 'ripe', 'gold']) gl.uniform3fv(at[k], c[k]);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2, n);
    },
  };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; start(); api.onback?.(); });
  return api;
}
