// Letters as shapes. A font is turned into outlines once (tools/outline.py), so a picture looks the same on every phone:
// no font to wait for, no Safari or Android differences, any weight or width of a variable font, and sharp at any size.
export function face(font) {
  const K = font.k || {}, paths = new Map(), glyph = c => font.g[c] || font.g['\u25a1'] || font.g['?'];
  const shape = c => { let p = paths.get(c); if (!p) paths.set(c, (p = new Path2D(glyph(c)[1]))); return p; };
  const run = (s, size, track = 0) => { const k = size / font.upm, out = []; let x = 0, was = ''; for (const c of String(s)) { x += (K[was + c] || 0) * k; out.push([c, x]); x += glyph(c)[0] * k + track * size; was = c; } return { out, w: Math.max(0, x - track * size) }; };
  const f = {
    upm: font.upm, cap: font.cap / font.upm, xh: font.xh / font.upm, asc: font.asc / font.upm, desc: font.desc / font.upm,
    has: s => [...String(s)].every(c => c in font.g), // check this: a letter the font lacks must never disappear silently
    width: (s, size, track) => run(s, size, track).w,
    // The largest size at which s is no wider than w, never above size.
    fit: (s, w, size, track) => Math.min(size, size * w / Math.max(1e-6, run(s, size, track).w)),
    // Where the ink really starts and ends, for lining big letters up by eye: [left, right, top, bottom] from the pen position.
    ink(s, size, track) { const k = size / font.upm, { out } = run(s, size, track); let a = 1e9, b = -1e9, t = 1e9, l = -1e9; for (const [c, x] of out) { const q = glyph(c)[2]; if (!q) continue; a = Math.min(a, x + q[0] * k); b = Math.max(b, x + q[2] * k); t = Math.min(t, -q[3] * k); l = Math.max(l, -q[1] * k); } return [a, b, t, l]; },
    // One Path2D in canvas coordinates, for clipping, relief, gradients across a whole word, or stroking. y is the baseline.
    path(s, x, y, size, { align = 'left', track = 0, optical = false } = {}) {
      const { out, w } = run(s, size, track), k = size / font.upm, o = new Path2D(); let x0 = x - (align === 'right' ? w : align === 'center' ? w / 2 : 0);
      if (optical) { const [a, b] = f.ink(s, size, track); x0 = align === 'right' ? x - b : align === 'center' ? x - (a + b) / 2 : x - a; }
      for (const [c, dx] of out) o.addPath(shape(c), new DOMMatrix([k, 0, 0, -k, x0 + dx, y])); return o;
    },
    text(g, s, x, y, size, o = {}) {
      if (o.fill) g.fillStyle = o.fill; g.fill(f.path(s, x, y, size, o)); const w = f.width(s, size, o.track);
      globalThis.audit?.(f, g, String(s), x - (o.align === 'right' ? w : o.align === 'center' ? w / 2 : 0), y, size, o); return w;
    },
    // For words you draw with path() (relief, clipping, gradients): tell the checks they are there.
    // Letters you drew or stretched yourself: give their real box too, { box: [left, top, right, bottom] }, in the coordinates you draw in.
    note(g, s, x, y, size, o = {}) { const w = f.width(s, size, o.track); globalThis.audit?.(f, g, String(s), x - (o.align === 'right' ? w : o.align === 'center' ? w / 2 : 0), y, size, o); },
    // Breaks at spaces into at most max lines no wider than w, as even as possible. Returns null when it does not fit.
    wrap(s, w, size, max = 2, track = 0) {
      const words = String(s).split(' '), wide = a => f.width(a, size, track); if (wide(s) <= w) return [s];
      let best = null; const go = (i, lines) => { if (i === words.length) { const m = Math.max(...lines.map(wide)); if (m <= w && (!best || lines.length < best.n || (lines.length === best.n && m < best.m))) best = { n: lines.length, m, lines }; return; } if (lines.length === max) return; for (let j = i + 1; j <= words.length; j++) go(j, [...lines, words.slice(i, j).join(' ')]); };
      go(0, []); return best && best.lines;
    },
  };
  return f;
}
