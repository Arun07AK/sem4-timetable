// The paper plane, and the sheet it is folded from.
import { Q, M } from './math.js';
import { paint } from './bruno.js';

const PAPER = { col: paint('#f4efe7'), bleed: [.10, .09, .07], wrap: .12, gloss: .12, rough: .8 }, LIME = { col: paint('#b9dc10'), bleed: [.10, .12, 0], wrap: .12, gloss: .15, rough: .75 };

// The folded plane from the scene file: nose towards +z, the fold along z. Three "bones": the keel and two wings, so the paper can flex.
export function plane(gl, parts) {
  const skin = new Float32Array(36), bits = parts.map(m => ({ mesh: gl.mesh(m), mat: { ...(m.mat === 'lime' ? LIME : PAPER), two: true }, skin, map: null }));
  return {
    bits, set print(t) { bits[0].map = t; },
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
