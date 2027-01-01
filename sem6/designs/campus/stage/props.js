// The paper plane, and the sheet it is folded from.
import { V, Q, M, clamp } from './math.js';
import { paint } from './bruno.js';

const PAPER = { col: paint('#f4efe7'), bleed: [.10, .09, .07], wrap: .12, gloss: .12, rough: .8 }, LIME = { col: paint('#b9dc10'), bleed: [.10, .12, 0], wrap: .12, gloss: .15, rough: .75 };

// Nose towards +z, the fold along z at y = 0, wings out to both sides. Three "bones": the keel and two wings, so the paper can flex.
export function plane(gl, { len = 1.34, span = .86, keel = .17, thick = .006 } = {}) {
  const sheets = { top: [], low: [] }, add = (to, grid, uv, side, flip) => { const P = [], N = [], U = [], W = [], I = [], r = grid.length, c = grid[0].length, o = sheets[to].reduce((n, s) => n + s.P.length / 3, 0);
    for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) { const p = grid[i][j], a = V.sub(grid[Math.min(r - 1, i + 1)][j], grid[Math.max(0, i - 1)][j]), b = V.sub(grid[i][Math.min(c - 1, j + 1)], grid[i][Math.max(0, j - 1)]); let n = V.norm(V.cross(a, b)); if (flip) n = V.mul(n, -1); P.push(...p); N.push(...n); U.push(...uv(i / (r - 1), j / (c - 1), p)); W.push(side ? clamp(Math.abs(p[0]) / (span / 2)) ** 1.15 : 0, side); }
    for (let i = 0; i < r - 1; i++) for (let j = 0; j < c - 1; j++) { const a = o + i * c + j, q = [a, a + c, a + c + 1, a, a + c + 1, a + 1]; I.push(...(flip ? q.reverse() : q)); } sheets[to].push({ P, N, U, W, I }); };
  const R = 15, C = 7, z = f => len / 2 - len * f, half = f => span / 2 * f, rise = (u, f) => .05 * u * f ** .6 + .012 * Math.max(0, f - .55) ** 2 * 4 * u * u;
  for (const s of [1, -1]) {
    const wing = (dy, from, to, curl = 0) => Array.from({ length: R }, (_, i) => { const f = .012 + .988 * i / (R - 1); return Array.from({ length: C }, (_, j) => { const u = from + (to - from) * j / (C - 1), lift = curl * Math.max(0, f - .3) ** 1.4 * (1 - clamp((u - from) / .5)); return [s * (half(f) * u + .004), rise(u, f) + dy + lift, z(f)]; }); });
    const uv = (i, j, p) => [.5 - p[0] / span, .5 + p[2] / len]; // across from his right tip to his left, tail to nose
    add('top', wing(thick, 0, 1), uv, s, s > 0); add('low', wing(0, 0, 1), () => [0, 0], s, s < 0);
    add('top', wing(thick * 2.2, .34, .985, .016), uv, s, s > 0); // the corner folded in, its loose edge lifting
    add('top', wing(thick, .97, 1).map((r, i) => r.map((p, j) => (j < C / 2 ? p : [p[0], p[1] - thick, p[2]]))), () => [0, 0], s, s > 0); // the edge of the paper
    add('low', Array.from({ length: R }, (_, i) => { const f = .012 + .988 * i / (R - 1); return Array.from({ length: 4 }, (_, j) => { const v = j / 3; return [s * (.004 + .024 * f * (1 - v) * Math.max(0, f - .15)), -keel * Math.min(1, f * 1.06) * v, z(f)]; }); }), () => [0, 0], 0, s < 0);
  }
  const build = k => { const a = sheets[k], cat = n => a.flatMap(s => s[n]), P = cat('P'), W = cat('W'), n = P.length / 3, joints = new Uint8Array(n * 4), weights = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const w = Math.round(W[i * 2] * 255), s = W[i * 2 + 1]; joints[i * 4 + 1] = s > 0 ? 1 : 2; weights[i * 4] = 255 - w; weights[i * 4 + 1] = w; } return gl.mesh({ count: n, pos: new Float32Array(P), nrm: new Float32Array(cat('N')), uv: new Float32Array(cat('U')), joints, weights, idx: new Uint16Array(cat('I')) }); };
  const skin = new Float32Array(36), bits = [{ mesh: build('top'), mat: { ...PAPER, two: true }, skin, map: null }, { mesh: build('low'), mat: { ...LIME, two: true }, skin, map: null }];
  return {
    len, span, bits, set print(t) { bits[0].map = t; },
    // flex: how far the wing tips bend up, in radians, left and right
    put(p, q, flex = [0, 0], size = 1) { [0, flex[0], -flex[1]].forEach((a, k) => { const m = M.from(Q.mul(q, Q.axis([0, 0, 1], a)), p, [size, size, size]); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) skin[k * 12 + r * 4 + c] = m[c * 4 + r]; }); },
  };
}

// The week itself, printed on the sheet: five columns from the tail to the nose, one tile for every class.
// days: five lists of [start, end, isLab], in minutes.
export function sheet(days, from = 480, to = 1030) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 512; c.height = 768; const w = 80, x0 = 36, top = 96, high = 600;
  days.forEach((d, i) => { const x = x0 + i * 90; g.fillStyle = '#b9dc10'; g.beginPath(); g.roundRect(x, top - 52, w, 40, 10); g.fill(); for (const [a, b, lab] of d) { const y = top + (a - from) / (to - from) * high, h = (b - a) / (to - from) * high; g.fillStyle = lab ? '#3a3836' : '#c4bbab'; g.beginPath(); g.roundRect(x, y + 3, w, h - 6, 9); g.fill(); } });
  return c;
}

// A still, standing in the scene at depth z. box is the piece of the picture plane it fills, so it lands on the same pixels at any depth.
export function view(gl, { img, box: [x0, y0, x1, y1], z = 0 }, [ex, ey, ez]) { const k = (ez - z) / ez, at = (x, y) => [ex + (x - ex) * k, ey + (y - ey) * k, z]; return { quad: gl.quad([at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)]), map: gl.texture(img, 0, 0, { mips: true }), z }; }
