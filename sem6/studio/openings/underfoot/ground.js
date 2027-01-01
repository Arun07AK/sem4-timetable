// The ground: one flat plane, one camera, and lettering that is geometry rather than text, so it is sharp from any
// distance and there before any font has loaded.
import glyphs from './glyphs.js';

// ---------- lettering ----------
// Every glyph exists at two widths with matching points. A word is set at whichever width makes it fill its lane with
// stems of the same thickness, so L104 is wide and LT401 is narrow, and neither is stretched sideways.
const TRACK = 26, REF = 2520, cache = new Map();
function word(str) {
  let w = cache.get(str); if (w) return w;
  const size = t => { let pen = 0, a = 1e9, b = -1e9; for (const ch of str) { if (ch === ' ') { pen += 210; continue; } const g = glyphs.g[ch]; if (!g) continue; for (let i = 0; i < g[2].length; i += 2) { const x = pen + g[2][i] + (g[4][i] - g[2][i]) * t; if (x < a) a = x; if (x > b) b = x; } pen += g[1] + (g[3] - g[1]) * t + TRACK; } return [a, b]; };
  const fit = s => { const [a, b] = size(s); return b - a; };
  const n0 = fit(0), n1 = fit(1), t = Math.max(0, Math.min(1, (REF - n0) / (n1 - n0))), [a, b] = size(t), k = 1 / (b - a);
  let ops = ''; const xy = []; let pen = 0;
  for (const ch of str) { if (ch === ' ') { pen += 210; continue; } const g = glyphs.g[ch]; if (!g) continue; ops += g[0]; for (let i = 0; i < g[2].length; i += 2) xy.push((pen + g[2][i] + (g[4][i] - g[2][i]) * t - a) * k - .5, (g[2][i + 1] + (g[4][i + 1] - g[2][i + 1]) * t) / glyphs.cap); pen += g[1] + (g[3] - g[1]) * t + TRACK; }
  w = { ops, xy: Float32Array.from(xy) }; cache.set(str, w); return w;
}

// ---------- the camera ----------
// A shot is described the way a director would: this spot on the ground (x, z) sits at this height on the screen (ay),
// one lane is this many pixels wide there (m), and the camera is pitched down by this much (th).
export class Camera {
  aim(W, H, f, { x, z, ax, ay, m, th }) {
    const s = Math.sin(th), c = Math.cos(th), a = (H / 2 - ay) / f, d = f / m;
    this.W = W; this.H = H; this.f = f; this.s = s; this.c = c; this.ax = ax; this.x = x; this.z = z - d * (c + a * s); this.h = d * (s - a * c);
    this.near = .04 * d; this.horizon = c < 1e-4 ? -1e9 : H / 2 - f * s / c;
  }
  // Where a point of the ground lands on the screen. Anything behind the lens is held at the lens.
  put(X, Z) { let d = (Z - this.z) * this.c + this.h * this.s, r = Z - this.z; if (d < this.near) { d = this.near; r = (d - this.h * this.s) / Math.max(this.c, 1e-6); } this.sx = this.ax + this.f * (X - this.x) / d; this.sy = this.H / 2 - this.f * (r * this.s - this.h * this.c) / d; this.d = d; return this; }
  depth(Z) { return (Z - this.z) * this.c + this.h * this.s; }
  // And back: which spot of the ground is under a finger.
  pick(px, py) { const v = (this.H / 2 - py) / this.f, q = this.s - v * this.c; if (q < 1e-3) return null; const r = this.h * (this.c + v * this.s) / q; if (this.depth(this.z + r) < 0) return null; return { X: this.x + (px - this.ax) * this.depth(this.z + r) / this.f, Z: this.z + r }; }
}

export function letters(g, cam, str, x, w, za, zb) {
  const { ops, xy } = word(str), dz = zb - za, { f, s, c, h, ax, near } = cam, x0 = x - cam.x, z0 = za - cam.z, mid = cam.H / 2, hs = h * s, hc = h * c; let i = 0, sx, sy;
  const put = () => { let r = z0 + xy[i + 1] * dz, d = r * c + hs; if (d < near) { d = near; r = (d - hs) / (c || 1e-6); } const k = f / d; sx = ax + k * (x0 + xy[i] * w); sy = mid - k * (r * s - hc); i += 2; };
  g.beginPath();
  for (let n = 0; n < ops.length; n++) {
    const o = ops.charCodeAt(n); if (o === 90) { g.closePath(); continue; }
    put(); if (o === 77) g.moveTo(sx, sy); else if (o === 76) g.lineTo(sx, sy); else { const px = sx, py = sy; put(); g.quadraticCurveTo(px, py, sx, sy); }
  }
  g.fill();
}
export function patch(g, cam, xa, xb, za, zb) {
  g.beginPath(); cam.put(xa, za); g.moveTo(cam.sx, cam.sy); cam.put(xb, za); g.lineTo(cam.sx, cam.sy); cam.put(xb, zb); g.lineTo(cam.sx, cam.sy); cam.put(xa, zb); g.lineTo(cam.sx, cam.sy); g.fill();
}
