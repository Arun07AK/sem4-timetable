// For a phone without WebGL: the same paper, lit once on the processor and moved without bending.
export function flatPaper(canvas) {
  const c = canvas.getContext('2d'), lit = new WeakMap(); let W = 1, H = 1, dpr = 1;
  const b255 = a => a.map(x => x * 255);
  // Ink, red and depth become colour, with the light falling across the slopes of the pressed type.
  function light(tex, L) {
    const key = [L.paper, L.ink, L.red, L.deep.toFixed(2), L.dir.map(x => x.toFixed(1))].join(), old = lit.get(tex); if (old?.key === key) return old.cv;
    const { width: w, height: h } = tex.src, s = tex.src.getContext('2d').getImageData(0, 0, w, h).data, cv = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = cv.getContext('2d'), o = x.createImageData(w, h), d = o.data, P = b255(L.paper), I = b255(L.ink), R = b255(L.red), S = b255(L.paper.map((p, i) => p * L.shade[i])), n = Math.hypot(...L.dir), lx = L.dir[0] / n, ly = L.dir[1] / n, lz = L.dir[2] / n;
    for (let y = 0, i = 0; y < h; y++) for (let q = 0; q < w; q++, i += 4) {
      const up = y ? s[i - w * 4 + 2] : 0, dn = y < h - 1 ? s[i + w * 4 + 2] : 0, l = q ? s[i - 2] : 0, r = q < w - 1 ? s[i + 6] : 0, gx = (r - l) / 255 * L.deep, gy = (dn - up) / 255 * L.deep, k = (gx * lx + gy * ly + lz) / lz / Math.sqrt(1 + gx * gx + gy * gy), dark = Math.min(1, Math.max(0, 1 - k) * .64), hi = Math.min(1, Math.max(0, k - 1)), a = s[i] / 255, e = s[i + 1] / 255;
      for (let z = 0; z < 3; z++) { let v = P[z] + (S[z] - P[z]) * dark; v += (255 - v) * hi; v *= 1 - s[i + 2] / 255 * .05; v += (R[z] - v) * e; v += (I[z] - v) * a; d[i + z] = v; } d[i + 3] = 255;
    }
    x.putImageData(o, 0, 0); lit.set(tex, { key, cv }); return cv;
  }
  return {
    lost: false, count: 0, flat: true,
    resize(w, h, d) { W = w; H = h; dpr = d; canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); },
    texture(src, tex = {}) { const k = Object.assign(document.createElement('canvas'), { width: src.width, height: src.height }); k.getContext('2d', { willReadFrequently: true }).drawImage(src, 0, 0); Object.assign(tex, { src: k, w: src.width, h: src.height }); lit.delete(tex); return tex; },
    free() {}, begin() { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); },
    pic(tex, [x, y, w, h], { alpha = 1 } = {}) { if (w > 0 && h > 0 && tex.w) { c.globalAlpha = alpha; c.drawImage(tex.src, x, y, w, h); c.globalAlpha = 1; } },
    leaf({ print, next, mix = 0, rect: [x, y, w, h], bend, above, light: L, torn }) {
      const lift = bend ? Math.max(0, bend.far - bend.at) * (bend.far - bend.at > 60 ? 1 : 0) : 0, show = Math.max(0, h - lift); if (torn || show <= 0) return;
      const im = light(next && mix > .5 ? next : print, L), sy = im.height * lift / h; c.save(); c.beginPath(); c.rect(x, y, w, show); c.clip();
      c.drawImage(im, 0, 0, im.width, Math.min(im.height, im.width * h / w), x, y - lift, w, Math.min(im.height * w / im.width, h)); c.restore();
      if (above && above.at > y && above.at < y + h && above.far - above.at > 60) { const g = c.createLinearGradient(0, above.at, 0, above.at + 40); g.addColorStop(0, 'rgba(18,26,36,.3)'); g.addColorStop(1, 'rgba(18,26,36,0)'); c.fillStyle = g; c.fillRect(x, above.at, w, 40); }
    },
  };
}
