// The cloth for a browser that cannot run the shader: the same plan, camera and two tones, without the thread.
import { CW, CORE } from './garden.js';
const LIGHT = '#f0b95c', DARK = '#a8721f', GROUND = '#3f181c', LINE = '#c99f86';
// Which way the stitches run in each quarter: right-top, right-bottom, left-bottom, left-top.
const tone = (motif, q, outer) => { const across = motif < 2 ? motif < 1 : motif < 4 ? (q === 1 || q === 3) === (motif < 3) : motif < 6 ? (q & 1) === motif - 4 : (q > 1) === (motif < 7); return across !== outer ? LIGHT : DARK; };
export function createFlat(canvas) {
  const c = canvas.getContext('2d'); let plots = [], sat = -1;
  const api = {
    ready: true, plan(next, saturday = -1) { plots = next; sat = saturday; }, begun: Promise.resolve(),
    draw(v, w, h) {
      if (canvas.width !== Math.round(w * v.dpr) || canvas.height !== Math.round(h * v.dpr)) { canvas.width = Math.round(w * v.dpr); canvas.height = Math.round(h * v.dpr); }
      c.setTransform(v.dpr, 0, 0, v.dpr, 0, 0); c.globalAlpha = 1; c.fillStyle = GROUND; c.fillRect(0, 0, w, h);
      const pitch = v.pitch || CW, mid = v.col ?? 2, first = Math.floor((v.x - w / 2 / v.z) / pitch), last = Math.floor((v.x + w / 2 / v.z) / pitch), turn = Math.max(0, Math.cos(1.5708 * (v.flip || 0)));
      for (let g = first; g <= last; g++) {
        const col = g === mid - 1 ? v.left ?? g : g === mid + 1 ? v.right ?? g : g, off = v.off?.[g] || 0;
        for (const p of plots) if (p.col === (col === 5 ? sat : col)) {
          const x = (g * pitch + CW / 2 - v.x) * v.z + w / 2, y = ((p.row + p.hours / 2) * v.cellH - v.y) * v.z + h / 2, X = CW * v.z / 2, Y = p.hours * v.cellH * v.z / 2;
          if (y + Y < 0 || y - Y > h) continue;
          const away = Math.max(v.veil || 0, off, p.i === v.focus[0] ? 0 : v.focus[1]), b = p.before || 1, after = Math.max(1, p.rings.length - p.before), q = k => (k <= b ? (k + CORE) / (b + CORE) : 1 + (k - b) / after);
          // one quarter of the figure out to q, kept inside its cell
          const quarter = (i, k) => { const sx = i < 2 ? turn : -turn, sy = i === 1 || i === 2 ? 1 : -1, o = Math.max(0, k - 1); c.beginPath(); c.moveTo(x, y); c.lineTo(x + sx * Math.min(1, k) * X, y); if (o) { c.lineTo(x + sx * X, y + sy * o * Y); c.lineTo(x + sx * o * X, y + sy * Y); } c.lineTo(x, y + sy * Math.min(1, k) * Y); c.closePath(); };
          c.globalAlpha = 1 - away;
          if (v.plan) { c.globalAlpha = (1 - away) * v.plan; c.strokeStyle = LINE; c.beginPath(); c.moveTo(x, y - Y); c.lineTo(x + X, y); c.lineTo(x, y + Y); c.lineTo(x - X, y); c.closePath(); c.stroke(); c.globalAlpha = 1 - away; }
          for (let k = p.rings.length - 1; k >= 0; k--) {
            const r = p.rings[k], done = Math.min(1, (v.time - r.start) / (r.end - r.start)); if (done <= 0) continue;
            for (let i = 0; i < 4 && i < Math.round(done * 4); i++) { quarter(i, q(k + 1)); c.fillStyle = r.missed ? GROUND : tone(p.motif, i, k >= b); c.fill(); if (!r.missed) { c.strokeStyle = GROUND; c.lineWidth = Math.min(1, v.z); c.stroke(); } }
          }
          if (v.flip > .5) { // turned over: bare cloth for the words, silk in the corners between them
            c.fillStyle = GROUND; c.fillRect(x - X, y - Y, 2 * X, 2 * Y); const o = p.hours * v.cellH < CW / 2 ? .7 : .44;
            for (let i = 0; i < 4; i++) { const sx = i < 2 ? X : -X, sy = i === 1 || i === 2 ? Y : -Y; c.beginPath(); c.moveTo(x + sx, y + sy * o); c.lineTo(x + sx, y + sy); c.lineTo(x + sx * o, y + sy); c.closePath(); c.fillStyle = tone(p.motif, i, true); c.fill(); }
            continue;
          }
          for (let i = 0; i < 4; i++) { quarter(i, q(0)); c.fillStyle = p.bare || p.block.undecided ? GROUND : tone(p.motif, i, false); c.fill(); }
        }
      }
      c.globalAlpha = 1;
    },
  };
  return api;
}
