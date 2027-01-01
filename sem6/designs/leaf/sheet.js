// Typesets one leaf. The result is a canvas the paper reads as material: red is ink, green is red ink,
// blue is how deep the type was pressed in. A finished class keeps its impression and loses its ink.

const R = 'Rozha', A = 'Anek';
export const fontsReady = () => Promise.all([document.fonts.load(`100px ${R}`, 'L104कल'), document.fonts.load(`500 20px ${A}`, 'abc'), document.fonts.load(`400 20px ${A}`, 'abc')]);

// Text set glyph by glyph when it is tracked, so spacing is the same in every browser and kerning survives.
function glyphs(c, s, track) {
  if (!track || /[^\x00-\u024f\u2000-\u206f]/.test(s)) return [[s, 0]];
  const out = []; let x = 0; const ch = [...s];
  ch.forEach((g, i) => { out.push([g, x]); const nx = ch[i + 1]; x += (nx ? c.measureText(g + nx).width - c.measureText(nx).width : 0) + track; });
  return out;
}
export function setter(c) {
  const api = {
    width(s, font, track = 0) { c.font = font; const n = [...s].length; return c.measureText(s).width + track * (n - 1); },
    ink(s, font) { c.font = font; const m = c.measureText(s); return { left: -m.actualBoundingBoxLeft, right: m.actualBoundingBoxRight, top: m.actualBoundingBoxAscent, bottom: m.actualBoundingBoxDescent, width: m.width }; },
    // deep: 0 to 1, how hard it is pressed. wall: width of the slope around it. ink, red: coverage.
    text(s, x, y, { font, track = 0, align = 'left', ink = 1, red = 0, deep = .5, wall = .8, optical = false, outline = 0 } = {}) {
      c.font = font; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
      const g = glyphs(c, s, track), w = api.width(s, font, track);
      if (align === 'right') x -= w; else if (align === 'center') x -= w / 2; else if (optical) x += c.measureText(s).actualBoundingBoxLeft;
      const each = fn => g.forEach(([t, dx]) => fn(t, x + dx));
      if (deep) { // build the slope from the outside in, each ring a little deeper
        const n = wall > 1.4 ? 5 : 2;
        for (let i = 0; i < n; i++) { const k = (i + .5) / n, v = k * k * (3 - 2 * k); c.globalCompositeOperation = 'lighten'; c.strokeStyle = `rgb(0,0,${Math.round(255 * deep * v)})`; c.lineWidth = 2 * wall * (1 - i / n); each((t, gx) => c.strokeText(t, gx, y)); }
        c.fillStyle = `rgb(0,0,${Math.round(255 * deep)})`; each((t, gx) => c.fillText(t, gx, y));
      }
      c.globalCompositeOperation = 'lighter'; c.fillStyle = c.strokeStyle = `rgb(${Math.round(255 * ink)},${Math.round(255 * red)},0)`;
      if (outline) { c.lineWidth = outline; each((t, gx) => c.strokeText(t, gx, y)); } else if (ink || red) each((t, gx) => c.fillText(t, gx, y));
      c.globalCompositeOperation = 'source-over';
      return { x, w, y };
    },
    rule(x, y, w, h, { ink = 1, deep = 0 } = {}) { c.globalCompositeOperation = 'lighter'; c.fillStyle = `rgb(${Math.round(255 * ink)},0,${Math.round(255 * deep)})`; c.fillRect(x, y, w, h); c.globalCompositeOperation = 'source-over'; },
  };
  return api;
}

export const rozha = px => `${px}px ${R}`;
export const anek = (px, w = 400) => `${w} ${px}px ${A}`;

// Sets a line at `px`, or a little smaller if it would not fit.
const fitted = (T, l, px, w, max) => { const n = T.width(l, anek(px, w)); return anek(n > max ? Math.max(px * .8, px * max / n) : px, w); };
function paperCanvas(canvas, W, H, dpr) {
  const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const c = canvas.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, W, H); return c;
}
const PRINT = { blind: { ink: 0, deep: 1 }, red: { ink: 0, red: 1, deep: 1 }, solid: { ink: 1, deep: 1 }, outline: { ink: 1, deep: 1, outline: 1.6 } };

// The date. Every numeral fills the width of the leaf if it can, and stands on the same line.
function numeral(T, s, print, { x, base, height, width, wall }) {
  const em = T.ink(s, rozha(100)), size = Math.min(height / (em.top / 100), width / ((em.right - em.left) / 100));
  T.text(s, x - em.left / 100 * size, base, { font: rozha(size), wall, ...PRINT[print] });
}

// How tall the parts of a leaf are. Short screens first lose air, then the numeral, then the finished classes.
// A wide, short leaf (a phone on its side) has the date on the left and the day on the right.
function measure(spec, W, H) {
  const two = W > H * 1.2, CW = two ? W / 2 : W, unit = two ? Math.min(CW / 358, H / 372) : W / 358, n = spec.items.length, big = spec.items.find(i => i.key === spec.big);
  for (let squeeze = 0; ; squeeze++) {
    const u = two ? unit * [1, .94, .88, .82, .76, .7][squeeze] : unit, m = { u, two, x: two ? W / 2 : 0, pad: 24 * u, line: [34, 31, 28, 27, 27, 27][squeeze] * u, gap: [24, 18, 12, 8, 4, 0][squeeze] * u, air: [1, .85, .7, .6, .5, .4][squeeze], feet: two || squeeze < 3 ? spec.foot.length : squeeze < 5 ? 1 : 0, hidePast: squeeze >= (two ? 2 : 4), note: spec.headNote ? 1 : 0 };
    m.room = 118 * u * [1, 1, .94, .86, .8, .74][squeeze]; m.cap = m.room * .58;
    const rows = spec.items.reduce((a, i) => a + (i.key === spec.big ? 0 : i.state === 'past' && m.hidePast ? 0 : m.line) + (i.gapAfter && !(i.state === 'past' && m.hidePast) ? m.gap : 0), 0);
    m.bigH = lines => 22 * u * m.air + m.cap + 31 * u + 26 * u * (lines - 1) + 16 * u * m.air;
    const head = m.pad + 13 * u + m.note * 22 * u + 24 * u * m.air, day = rows + (big ? m.bigH(big.lines.length) : 0) + (spec.say ? 150 * u : 0), feet = m.feet ? m.feet * 22 * u + m.pad + 14 * u * m.air : m.pad * .5;
    if (two) { m.nh = Math.min(H - head - feet - 14 * u, 190 * u); m.top = m.pad - 10 * u; if (day <= H - m.pad * 1.4 || squeeze === 5) return m; continue; }
    m.nh = Math.min(H - head - 20 * u * m.air - day - feet, (spec.say ? 250 : 206) * u, H * (spec.say ? .36 : .31));
    if (m.nh >= [150, 130, 112, 96, 80, -1e9][squeeze] * u) return m;
  }
}

// spec comes from words.js. Returns where each class ended up, so that fingers and screen readers can find it.
export function typeset(canvas, spec, W, H, dpr) {
  const c = paperCanvas(canvas, W, H, dpr), T = setter(c), m = measure(spec, W, H), { u, pad, line } = m, left = m.x + pad, right = W - pad, hits = [], fs = 17 * u;
  const base = pad + 13 * u + m.note * 22 * u + 24 * u * m.air + Math.max(0, m.nh);
  if (m.nh > 40 * u) numeral(T, spec.numeral, spec.print, { x: pad - 2 * u, base, height: m.nh, width: (m.two ? W / 2 : W) - pad * 1.35, wall: 3 * u });
  T.text(spec.head, pad, pad + 13 * u, { font: anek(fs, 500), deep: .3, wall: .5 });
  if (spec.headNote) T.text(spec.headNote, pad, pad + 35 * u, { font: anek(fs, 400), deep: .3, wall: .5 });

  let y = m.two ? m.top : (m.top = base + 20 * u * m.air);
  const colon = left + T.width('12', anek(fs)), titleX = left + 58 * u;
  for (const it of spec.items) {
    const big = it.key === spec.big, past = it.state === 'past', gone = past && m.hidePast && !big, top = y, h = big ? m.bigH(it.lines.length) : gone ? 0 : line;
    if (big) {
      // Letters that hang below the line (Graphs, Physics Lab) are set a little smaller and higher, clear of the words under them.
      const hang = /[gjpqy]/.test(it.bigText), size = Math.min(m.room, (right - left) / (T.width(it.bigText, rozha(100)) / 100 - .012 * it.bigText.length)) * (hang ? .88 : 1), lift = hang * size * .12;
      const o = { font: rozha(size), track: -m.room * .012, optical: true, deep: .9, wall: 1.5 * u, ink: past ? .54 : 1 };
      const by = y + 22 * u * m.air + m.cap - lift, cut = by - m.cap * 1.02 + m.cap * 1.04 * it.drain;
      if (it.drain > 0) {
        c.save(); c.beginPath(); c.rect(0, cut, W, H); c.clip(); T.text(it.bigText, left, by, o); c.restore();
        c.save(); c.beginPath(); c.rect(0, 0, W, cut); c.clip(); T.text(it.bigText, left, by, { ...o, ink: .54 }); c.restore();
      } else T.text(it.bigText, left, by, o);
      it.lines.forEach((l, i) => T.text(l, left, by + lift + 31 * u + 26 * u * i, { font: fitted(T, l, 20.5 * u, i ? 400 : 500, right - left), deep: .35, wall: .6 }));
    } else if (!gone) {
      const by = y + line * .5 + fs * .34, o = { font: anek(fs), ink: past ? 0 : 1, deep: past ? .85 : .35, wall: past ? .7 : .5 }, [hh, mm] = it.time.split(':');
      T.text(hh, colon, by, { ...o, align: 'right' }); T.text(':' + mm, colon, by, o);
      const rw = it.room ? T.width(it.room, anek(fs, 500)) : 0, title = T.width(it.title, anek(fs)) <= right - rw - 12 * u - titleX ? it.title : it.short;
      T.text(title, titleX, by, o); if (it.room) T.text(it.room, right, by, { ...o, font: anek(fs, 500), align: 'right' });
    }
    hits.push({ key: it.key, x: m.x, y: top, w: W - m.x, h, item: it }); y += h;
    if (it.gapAfter && !gone) y += m.gap;
  }
  if (spec.say) {
    const words = wrap(T, spec.say, 40 * u, right - left); let by = y + 48 * u;
    for (const l of words) { T.text(l, left, by, { font: rozha(40 * u), track: -.3 * u, optical: true, deep: .8, wall: 1 }); by += 44 * u; }
    spec.lines.forEach((l, i) => T.text(l, left, by - 6 * u + 26 * u * i, { font: fitted(T, l, 20.5 * u, i ? 400 : 500, right - left), deep: .35, wall: .6 }));
  }
  const feet = m.feet === 1 && spec.stamp ? [spec.stamp] : spec.foot.slice(0, m.feet);
  feet.forEach((l, i) => T.text(l, pad, H - pad - (m.feet - 1 - i) * 22 * u, { font: fitted(T, l, 15.5 * u, 400, (m.two ? W / 2 : right) - pad), deep: .25, wall: .5, ink: .8 }));
  // Where each line starts, for sliding them when the day moves on. Nothing slides beside the date of a wide leaf.
  const bands = m.two ? null : [0, ...hits.map(h => h.y), y, H - pad - m.feet * 22 * u, H];
  return { hits, m, bands };
}
function wrap(T, s, size, width) { // balanced: the narrowest measure that keeps the same number of lines
  const words = s.split(' '), set = w => { const out = ['']; for (const x of words) { const t = out.at(-1) ? out.at(-1) + ' ' + x : x; if (T.width(t, rozha(size)) > w && out.at(-1)) out.push(x); else out[out.length - 1] = t; } return out; };
  const n = set(width).length; let w = width; while (w > width * .4 && set(w - 8).length === n) w -= 8; return set(w);
}

// The cover: the semester's own numeral, pressed in. Under it either the first class, or the question that makes the
// block yours: three figures to choose from, then five.
export function typesetCover(canvas, print, W, H, dpr) {
  const c = paperCanvas(canvas, W, H, dpr), T = setter(c), two = W > H * 1.2, CW = two ? W / 2 : W, u = two ? Math.min(CW / 358, H / 372) : Math.min(W / 358, H / 470), pad = 24 * u, left = (two ? CW : 0) + pad, right = W - pad;
  const nh = Math.min(H * (two ? .56 : .34), 236 * u), base = pad + 37 * u + nh, hits = [], top = two ? pad - 20 * u : base + 8 * u, o = { deep: .3, wall: .5 };
  numeral(T, print.numeral, 'blind', { x: pad - 2 * u, base, height: nh, width: CW - 46 * u, wall: 3 * u });
  T.text(print.head, pad, pad + 13 * u, { ...o, font: anek(17 * u, 500) });
  if (print.typed) {
    if (print.digits.length || !/\d{2}$/.test(print.typed)) T.text(print.ask, left, top + 40 * u, { ...o, font: fitted(T, print.ask, 20.5 * u, 500, right - left) });
    // What you have so far, and under it the figures that can come next, a thumb apart.
    const by = top + 40 * u + 104 * u, n = print.digits.length, step = Math.min(68 * u, (right - left + 14 * u) / Math.max(n, 1)), dy = Math.min(by + 92 * u, H - pad - 40 * u);
    T.text(print.typed, left, by, { font: rozha(112 * u), track: -1.4 * u, optical: true, deep: .9, wall: 1.5 * u });
    print.digits.forEach((d, i) => { const e = T.ink(d, rozha(58 * u)), x = left + step * i; T.text(d, x - e.left, dy, { font: rozha(58 * u), deep: .6, wall: 1 }); hits.push({ key: d, x: x - 20 * u, y: dy - 60 * u, w: step, h: 84 * u }); });
  } else {
    if (print.who) T.text(print.who, two ? right : right, pad + 13 * u, { ...o, font: anek(17 * u, 500), align: 'right' });
    const by = top + 34 * u + 68 * u;
    if (print.room) T.text(print.room, left, by, { font: rozha(Math.min(118 * u, (right - left) / (T.width(print.room, rozha(100)) / 100))), track: -1.4 * u, optical: true, deep: .9, wall: 1.5 * u });
    print.lines.forEach((l, i) => T.text(l, left, by + 31 * u + 26 * u * i, { ...o, font: fitted(T, l, 20.5 * u, i ? 400 : 500, right - left) }));
  }
  print.foot.forEach((l, i) => T.text(l, pad, H - pad - (print.foot.length - 1 - i) * 22 * u, { font: fitted(T, l, 15.5 * u, 400, CW - pad * 2), deep: .25, wall: .5, ink: .85 }));
  return { hits, m: { u, top, two }, bands: null };
}

// A leaf small enough to lie beside five others. The week at a glance: the date is pressed in, the day is a list.
// On a phone lying on its side the date is on the left and the list beside it.
export function typesetSmall(canvas, spec, W, H, dpr, rows = 6) {
  const c = paperCanvas(canvas, W, H, dpr), T = setter(c), two = W > H * 1.2, pad = Math.max(10, W * (two ? .05 : .07)), right = W - pad, u = two ? Math.min(1.35, H / 150) : Math.min(1.35, Math.max(.84, W / 171));
  const head = pad + 9 * u, left = two ? W * .36 : pad, nh = two ? Math.min(H * .46, 88 * u) : Math.min(H * (H < 170 ? .27 : .34), 88 * u), base = head + 12 * u + nh, top = two ? pad - 5 * u : base + 10 * u, room = H - top - pad + (two ? 5 : 4) * u, line = Math.min(24 * u, room / rows), fs = Math.min(14 * u, line * .78);
  numeral(T, spec.numeral, spec.print, { x: pad - 1, base, height: nh, width: two ? left - pad * 1.9 : W - pad * 1.6, wall: 1.6 * u });
  T.text(spec.head.split(' ')[0], pad, head, { font: anek(13.5 * u, 500), deep: .2, wall: .4 });
  let y = top; const colon = left + T.width('12', anek(fs));
  for (const it of spec.items) {
    const past = it.state === 'past', by = y + line * .5 + fs * .34, o = { font: anek(fs), ink: past ? 0 : 1, deep: past ? .8 : .25, wall: .4 }, [h, m] = it.time.split(':');
    T.text(h, colon, by, { ...o, align: 'right' }); T.text(':' + m, colon, by, o); T.text(it.tiny, left + 43 * u * fs / (14 * u), by, o); if (it.room) T.text(it.room, right, by, { ...o, font: anek(fs, 500), align: 'right' }); y += line;
  }
  if (spec.say) wrap(T, spec.say, 19 * u, right - left).forEach((l, i) => T.text(l, left, (two ? head + 5 * u : base + 30 * u) + 22 * u * i, { font: rozha(19 * u), deep: .5, wall: .7 }));
}

// One word on the back of every leaf. In Hindi, kal is yesterday and it is also tomorrow.
// It sits where the back shows when a leaf is turned most of the way up.
export function backPrint(canvas, W, H, dpr) {
  const d = Math.max(1, dpr / 1.5), c = paperCanvas(canvas, W, H, d), T = setter(c), s = 'कल', e = T.ink(s, rozha(100)), size = (W * .5) / ((e.right - e.left) / 100);
  T.text(s, W / 2 - (e.left + e.right) / 200 * size, W * .55 + size * .4, { font: rozha(size), deep: 0 });
}
