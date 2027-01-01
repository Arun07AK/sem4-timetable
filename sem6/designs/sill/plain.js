// For a phone that cannot draw the light: the same wall in flat colour, with the sun's word as ordinary type.
import { FACE, WEIGHT } from './lettering.js';
const hex = c => `rgb(${c.map(v => Math.round(255 * Math.min(1, v <= .0031 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055))).join(' ')})`;
export function plainWall(canvas) {
  const words = [0, 1].map(() => { const s = document.createElement('span'); s.setAttribute('aria-hidden', 'true'); s.style.cssText = `position:fixed;left:0;top:0;white-space:pre;font:${WEIGHT} 10px/1 ${FACE};pointer-events:none`; canvas.after(s); return s; }), boxes = new Map();
  canvas.style.display = 'none';
  return {
    rebuild() {}, hasWord: k => boxes.has(k), addWord: (k, c) => boxes.set(k, c.box), clearWords: () => boxes.clear(),
    draw(u, a, b) {
      document.body.style.background = `linear-gradient(160deg, ${hex(u.uSky.map(v => v * .89))}, ${hex(u.uFar.map(v => v * .89))})`;
      [[a, u.uA, u.uAk], [b, u.uB, u.uBk]].forEach(([key, r, k], i) => {
        const s = words[i], sun = hex(u.uSky.map((v, j) => (v + u.uSun[j]) * .89)); s.style.opacity = k[0];
        if (!key) { s.textContent = ''; s.style.cssText += `;width:${r[2]}px;height:${r[3]}px;background:${sun};transform:translate(${r[0]}px,${r[1]}px)`; return; }
        const size = +key.split('@')[1], box = boxes.get(key); s.textContent = key.split('@')[0];
        s.style.cssText += `;width:auto;height:auto;background:none;color:${sun};font-size:${size}px;transform:translate(${r[0] - box.x}px,${r[1] - box.y - size * .8}px)`;
      });
    },
  };
}
