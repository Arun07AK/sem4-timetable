// What stands on the sill when there is no class to write: a glass of tea in a free hour, a sparrow on a day off.
// Only their shadows are ever seen. Drawn once: red is the glass, green the bird, blue the tea, which goes down as the hour does.
export function shadows(size = 144) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(size * size * 4);
  const draw = (channel, soft, paint) => {
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, size, size); g.scale(size / 100, size / 100); g.globalCompositeOperation = 'lighten'; paint();
    const px = g.getImageData(0, 0, size, size).data; let a = new Float32Array(size * size), b = new Float32Array(size * size);
    for (let i = 0; i < a.length; i++) a[i] = px[i * 4];
    for (let k = 0; k < 2; k++) { blur(a, b, size, soft, 1, size); blur(b, a, size, soft, size, 1); }
    for (let i = 0; i < a.length; i++) data[i * 4 + channel] = a[i];
  };
  const grey = k => `rgb(${k * 255} ${k * 255} ${k * 255})`;
  const shape = (k, d) => { g.fillStyle = grey(k); g.fill(new Path2D(d)); };
  // The tumbler every canteen has. Tea stops most of the light, bare glass hardly any, and the thick foot lets some through.
  draw(0, 1, () => {
    shape(.3, 'M25 22 L75 22 L68 99 Q67.5 100 66 100 L34 100 Q32.5 100 32 99 Z');
    g.strokeStyle = grey(.8); g.lineWidth = 2; g.stroke(new Path2D('M25.6 22 L32.6 99 L67.4 99 L74.4 22')); g.lineWidth = 2.6; g.stroke(new Path2D('M25 22 Q50 27 75 22 Q50 18 25 22'));
  });
  draw(2, 1, () => shape(.9, 'M26 34 L74 34 L69 88 Q50 92 31 88 Z'));
  draw(1, 2, () => {
    shape(.96, 'M14 44 C16 41 20 39.5 23.5 39 C25.5 31 32 26.5 39.5 27 C47 27.6 51.5 32.5 55 38.5 C60 45.5 67 50 73.5 56 L97 68 L96 73.5 L76 69.5 C73 79 63 86 50.5 86 C37 86 27 78 24.5 65.5 C23.2 58.5 24.6 52.5 24.4 48.4 C21 48 17 46.8 14 44 Z');
    g.strokeStyle = grey(.95); g.lineWidth = 2.6; g.lineCap = 'round'; g.stroke(new Path2D('M46 84 L44 99 M44 99 L38 99.4 M55 84 L54 99 M54 99 L48 99.4'));
  });
  return { size, data };
}
function blur(from, to, size, r, step, row) {
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let s = 0; for (let k = -r; k <= r; k++) s += from[y * row + Math.min(size - 1, Math.max(0, x + k)) * step];
    to[y * row + x * step] = s / (2 * r + 1);
  }
}
