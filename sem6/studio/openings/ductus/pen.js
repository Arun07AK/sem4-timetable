// Lettering drawn with one pen. Every sign is a single unbroken stroke, described as a wire: the direction and length
// of each small piece. Between two signs the directions turn, so a stroke bends from one into the other, keeps its
// length and never thins to nothing. The pen is a flat oval held level: upright strokes come out thick, level ones thin.

// y runs down: 0 is the top of the letters, 100 the line they stand on. [width, tight form, loose form]
const SIGNS = {
  0: [58, 'M29,0 C11,0 0,19 0,50 C0,81 11,100 29,100 C47,100 58,81 58,50 C58,19 47,0 29,0', 'M43,5 C34,-4 20,-2 11,13 C3,26 0,40 0,55 C0,82 11,100 29,100 C48,100 58,80 58,50 C58,26 50,6 34,0'],
  1: [27, 'M0,18 C9,14 18,8 22,0 L22,100', 'M0,22 C11,18 21,10 25,0 C23,20 22,44 22,64 C22,80 22,90 24,100'],
  2: [54, 'M2,24 C3,9 12,0 27,0 C42,0 52,10 52,25 C52,40 42,51 28,65 C14,79 5,88 1,100 L54,100', 'M1,22 C5,7 15,0 28,0 C43,0 52,11 51,26 C50,43 36,56 22,71 C13,81 2,96 7,100 C14,105 32,96 58,98'],
  3: [53, 'M2,17 C5,6 13,0 26,0 C40,0 49,9 49,23 C49,37 40,46 22,46 C42,46 53,56 53,72 C53,89 42,100 26,100 C12,100 3,93 0,81', 'M3,14 C8,4 16,0 27,0 C41,0 49,9 48,22 C47,37 33,42 23,47 C16,51 24,50 30,51 C45,53 53,61 53,74 C53,90 41,100 25,100 C12,100 4,95 0,85'],
  4: [62, 'M62,72 L0,72 L44,0 L44,100', 'M64,70 C44,75 20,76 8,74 C-3,72 1,61 8,50 C18,34 30,10 40,3 C47,-2 46,10 45,24 C43,50 43,78 44,100'],
  5: [54, 'M49,0 L9,0 L5,47 C11,40 18,37 28,37 C44,37 54,49 54,68 C54,88 43,100 26,100 C13,100 4,94 0,83', 'M54,-2 C40,3 22,0 14,4 C6,9 6,26 6,36 C6,45 18,37 29,38 C45,40 54,51 54,68 C54,88 42,100 25,100 C13,100 4,95 0,86'],
  6: [57, 'M50,5 C45,2 40,0 34,0 C12,0 0,24 0,58 C0,86 11,100 29,100 C46,100 57,88 57,68 C57,49 46,38 30,38 C13,38 1,50 0,66', 'M49,0 C29,8 2,30 0,64 C-1,87 12,100 29,100 C46,100 57,88 57,70 C57,54 46,43 32,43 C20,43 9,50 4,62'],
  7: [52, 'M0,0 L52,0 C36,28 20,62 15,100', 'M-2,6 C10,-3 30,5 44,1 C55,-2 54,4 48,13 C35,34 20,64 18,100'],
  8: [56, 'M28,46 C43,42 52,35 52,22 C52,9 43,0 28,0 C13,0 4,9 4,22 C4,35 13,42 28,46 C45,50 56,59 56,74 C56,90 45,100 28,100 C11,100 0,90 0,74 C0,59 11,50 28,46', 'M36,41 C48,35 53,27 52,18 C51,6 41,0 28,0 C14,0 5,9 5,21 C5,37 20,43 32,49 C46,56 56,64 56,77 C56,91 44,100 28,100 C12,100 0,91 0,77 C0,62 16,54 30,45'],
  9: [57, 'M57,34 C56,50 44,62 27,62 C11,62 0,51 0,32 C0,12 11,0 28,0 C46,0 57,14 57,42 C57,76 45,100 23,100 C17,100 12,98 7,95', 'M55,29 C55,48 43,60 26,60 C10,60 0,49 0,31 C0,12 12,0 28,0 C45,0 55,11 55,32 C55,62 42,86 20,104'],
  L: [46, 'M0,0 L0,100 L46,100', 'M4,0 C3,28 1,54 0,78 C0,92 2,101 12,101 C24,101 36,98 52,94'],
  T: [56, 'M0,0 L56,0 L28,0.02 L28,100', 'M-3,5 C16,-2 38,3 60,-2 C49,1 38,1.5 27.4,1.9 C26,40 26,76 29,101'],
  F: [46, 'M46,0 L0,0 L0,49 L39,49 L0,49.02 L0,100', 'M52,-2 C38,3 18,-2 8,5 C0,11 1,30 1,49 C14,49.5 28,48 41,45 C28,48.6 14,49.8 2.2,49.5 C1,66 0,84 2,100'],
  P: [51, 'M0,100 L0,0 L24,0 C41,0 51,10 51,28 C51,46 41,56 24,56 L0,56', 'M2,100 C0,74 -1,36 2,16 C4,2 14,0 25,0 C42,0 52,11 51,28 C50,46 34,58 8,55'],
  E: [48, 'M48,0 L0,0 L0,48 L41,48 L0,48.02 L0,100 L48,100', 'M50,0 C36,3 18,-2 8,4 C0,10 1,30 1,48 C14,48.5 28,47 42,44 C28,47.6 14,48.8 2.2,48.5 C1,60 0,68 0,78 C0,94 4,101 16,100 C28,99 38,97 52,95'],
  B: [53, 'M0,48 L26,48 C41,48 48,37 48,24 C48,9 39,0 24,0 L0,0 L0,100 L26,100 C43,100 53,90 53,74 C53,58 43,48 26,48', 'M6,47 C16,49 22,49 30,47 C43,44 49,36 48,23 C47,8 37,0 24,0 C6,0 1,8 1,24 C1,46 0,62 0,80 C0,96 8,100 24,100 C43,100 53,90 53,74 C53,60 42,50 24,49'],
  Q: [60, 'M29,100 C48,100 58,80 58,50 C58,20 48,0 29,0 C10,0 0,20 0,50 C0,79 9,99 27,99 C40,99 48,103 66,107', 'M27,101 C47,101 58,80 58,48 C58,19 47,-1 28,0 C9,1 0,22 0,52 C0,82 10,98 27,97 C41,96 50,105 70,103'],
};
export const has = ch => ch in SIGNS;
export const N = 72; // pieces in a stroke

// ---------- from a drawing to points ----------
const at = (s, t) => { const u = 1 - t; if (s.length === 2) return [s[0][0] * u + s[1][0] * t, s[0][1] * u + s[1][1] * t]; const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t; return [a * s[0][0] + b * s[1][0] + c * s[2][0] + d * s[3][0], a * s[0][1] + b * s[1][1] + c * s[2][1] + d * s[3][1]]; };
function points(d) {
  const n = d.match(/[MLC]|-?[\d.]+/g), segs = []; let i = 0, p; const g = () => [+n[i++], +n[i++]];
  while (i < n.length) { const c = n[i++]; if (c === 'M') p = g(); else { const s = c === 'L' ? [p, g()] : [p, g(), g(), g()]; segs.push(s); p = s.at(-1); } }
  const fine = [], joints = []; let len = 0;
  for (const s of segs) { const k = s.length === 2 ? 1 : 150; for (let j = fine.length ? 1 : 0; j <= k; j++) { const q = at(s, j / k), o = fine.at(-1); if (o) len += Math.hypot(q[0] - o[0], q[1] - o[1]); fine.push([...q, len]); } joints.push(len); }
  // Evenly spaced along the stroke, with a point exactly on every joint so corners stay sharp.
  const marks = Array.from({ length: N + 1 }, (_, j) => len * j / N); for (const j of joints) marks[Math.round(j / len * N)] = j;
  const X = new Float64Array(N + 1), Y = new Float64Array(N + 1); let k = 0;
  marks.forEach((m, j) => { while (k < fine.length - 2 && fine[k + 1][2] < m) k++; const a = fine[k], b = fine[k + 1], t = b[2] > a[2] ? (m - a[2]) / (b[2] - a[2]) : 0; X[j] = a[0] + (b[0] - a[0]) * t; Y[j] = a[1] + (b[1] - a[1]) * t; });
  return { X, Y };
}
const drawn = {}; const sign = (ch, loose) => (drawn[ch + loose] ??= points(SIGNS[ch][loose ? 2 : 1]));

// ---------- a stroke as a wire ----------
// a: direction of each piece, unwrapped. l: its length. (x, y): the middle of the ink. nib: half width and half thickness of the pen.
function wire(X, Y, nib) {
  const a = new Float64Array(N), l = new Float64Array(N); let x = 0, y = 0, L = 0, was = 0;
  for (let i = 0; i < N; i++) {
    const dx = X[i + 1] - X[i], dy = Y[i + 1] - Y[i], n = Math.hypot(dx, dy); let t = n > 1e-6 ? Math.atan2(dy, dx) : was;
    if (i) { while (t - was > Math.PI + 1e-4) t -= 2 * Math.PI; while (t - was < -Math.PI - 1e-4) t += 2 * Math.PI; }
    a[i] = was = t; l[i] = n; x += (X[i] + X[i + 1]) / 2 * n; y += (Y[i] + Y[i + 1]) / 2 * n; L += n;
  }
  return { a, l, x: x / L, y: y / L, nib };
}
export const closed = w => { let x = 0, y = 0, L = 0; for (let i = 0; i < N; i++) { x += Math.cos(w.a[i]) * w.l[i]; y += Math.sin(w.a[i]) * w.l[i]; L += w.l[i]; } return Math.hypot(x, y) < L * .01; };
// The same stroke written the other way round, or (if it closes) begun somewhere else.
function turned(w, back, from) {
  const a = new Float64Array(N), l = new Float64Array(N), va = w.va && new Float64Array(N), vl = w.va && new Float64Array(N), round = Math.round((w.a[N - 1] - w.a[0]) / (2 * Math.PI)) * 2 * Math.PI;
  for (let i = 0; i < N; i++) { const j = i + from, k = j % N; a[i] = w.a[k] + (j >= N ? round : 0); l[i] = w.l[k]; if (va) { va[i] = w.va[k]; vl[i] = w.vl[k]; } }
  if (back) { a.reverse(); l.reverse(); va?.reverse(); vl?.reverse(); for (let i = 0; i < N; i++) a[i] += Math.PI; }
  return { ...w, a, l, va, vl };
}
// How to write both strokes so that the fewest pieces have to turn. Every third piece is enough to choose by.
const angle = (w, round, back, from, k) => { const j = (back ? N - 1 - k : k) + from; return w.a[j % N] + (j >= N ? round : 0) + (back ? Math.PI : 0); };
export function match(A, B) {
  const cb = closed(B) ? 12 : 1, ca = cb === 1 && (A.shut > .5 || closed(A)) ? 12 : 1, ra = Math.round((A.a[N - 1] - A.a[0]) / (2 * Math.PI)) * 2 * Math.PI, rb = Math.round((B.a[N - 1] - B.a[0]) / (2 * Math.PI)) * 2 * Math.PI; let best = 1e9, bi = 0, bj = 0, bk = 0, bo = 0;
  for (let i = 0; i < ca; i++) for (let j = 0; j < cb; j++) for (let back = 0; back < 2; back++) {
    let d = 0, dd = 0; for (let k = 1; k < N; k += 3) { const e = angle(B, rb, back, j * N / 12, k) - angle(A, ra, 0, i * N / 12, k); d += e; dd += e * e; }
    const n = N / 3, off = Math.round(d / n / (2 * Math.PI)) * 2 * Math.PI, c = dd - 2 * off * d + n * off * off; if (c < best) { best = c; bi = i; bj = j; bk = back; bo = off; }
  }
  const P = bi ? turned(A, false, bi * N / 12) : A, Q = bj || bk ? turned(B, !!bk, bj * N / 12) : B; return { A: P, B: bo ? { ...Q, a: Q.a.map(v => v - bo) } : Q, cost: Math.sqrt(Math.max(0, best) / (N / 3)) };
}
// The same sign in its two forms: written the same way round already, only the count of full turns may differ.
function level(A, B) { let d = 0; for (let k = 0; k < N; k++) d += B.a[k] - A.a[k]; const off = Math.round(d / N / (2 * Math.PI)) * 2 * Math.PI; return { A, B: off ? { ...B, a: B.a.map(v => v - off) } : B, cost: 0 }; }
// A part of a stroke, lying exactly on top of it.
function part(w, from, to) {
  const at = new Float64Array(N + 1), px = new Float64Array(N + 1), py = new Float64Array(N + 1); let L = 0, mx = 0, my = 0;
  for (let i = 0; i < N; i++) { px[i + 1] = px[i] + Math.cos(w.a[i]) * w.l[i]; py[i + 1] = py[i] + Math.sin(w.a[i]) * w.l[i]; mx += (px[i] + px[i + 1]) / 2 * w.l[i]; my += (py[i] + py[i + 1]) / 2 * w.l[i]; at[i + 1] = L += w.l[i]; }
  const one = L * (to - from) / N, a = new Float64Array(N), l = new Float64Array(N).fill(one), va = w.va && new Float64Array(N), vl = w.va && new Float64Array(N), spot = s => { let k = 0; while (k < N - 1 && at[k + 1] < s) k++; const f = w.l[k] ? (s - at[k]) / w.l[k] : 0; return [k, px[k] + (px[k + 1] - px[k]) * f, py[k] + (py[k + 1] - py[k]) * f]; }; let x = 0, y = 0;
  for (let i = 0; i < N; i++) { const [k, X, Y] = spot(L * from + one * (i + .5)); a[i] = w.a[k]; if (va) { va[i] = w.va[k]; vl[i] = w.vl[k] * (to - from); } x += X / N; y += Y / N; }
  return { ...w, a, l, va, vl, x: w.x - mx / L + x, y: w.y - my / L + y, shut: 0 };
}
const curl = w => Math.max(...w.a) - Math.min(...w.a); // how far round a stroke goes, end to end
const PARTS = [[0, .5], [.5, 1], [0, .36], [.64, 1], [.3, .7]];
// Pair up two words in reading order. Where one has more signs, a stroke turns out to have been two lying on top of each other.
export function align(S, T) {
  const n = S.length, m = T.length, M = S.map(a => T.map(b => match(a, b))), D = [], from = [], far = (i, j) => Math.abs(S[i].x - T[j].x) / 260;
  for (let i = 0; i < n; i++) { D[i] = []; from[i] = []; for (let j = 0; j < m; j++) { const c = M[i][j].cost + far(i, j), again = (q, k) => (q === k ? 2.6 : .55), o = [i && j ? D[i - 1][j - 1] : i || j ? 1e9 : 0, i ? D[i - 1][j] + again(from[i - 1][j], 1) : 1e9, j ? D[i][j - 1] + again(from[i][j - 1], 2) : 1e9], k = o.indexOf(Math.min(...o)); D[i][j] = c + o[k]; from[i][j] = k; } }
  const out = []; let i = n - 1, j = m - 1; for (;;) { out.push({ ...M[i][j], i, j }); if (!i && !j) break; const k = from[i][j]; if (k !== 2) i--; if (k !== 1) j--; }
  // Where a stroke splits, one half stays as it is and the other leaves as a hairline that thickens once it is clear: a thread drawn out of a
  // cloth. Where two meet, one thins away into the other. Two full strokes sliding over each other look like a mistake.
  const hair = w => [w.nib[1], w.nib[1]], gone = w => [w.nib[1] * .4, w.nib[1] * .4], best = (p, k) => out.every(q => q === p || q[k] !== p[k] || q.cost > p.cost || q.cost === p.cost && out.indexOf(q) > out.indexOf(p));
  const split = out.filter(p => !best(p, 'i')), meet = out.filter(p => !best(p, 'j'));
  // The thread is only as much of the old stroke as it needs: a whole 9 has to come undone before it can be an L, its tail hardly has to move.
  const spare = (p, ends) => { if (p.cost > .7) for (const q of PARTS) { const [a, b] = ends(q), c = match(a, b); if (c.cost < p.cost - .15) Object.assign(p, c); } };
  for (const p of split) { const a = S[p.i], b = T[p.j]; spare(p, q => [part(a, ...q), b]); p.A = { ...p.A, nib: hair(p.A) }; } for (const p of meet) { const a = S[p.i], b = T[p.j]; spare(p, q => [a, part(b, ...q)]); p.B = { ...p.B, nib: gone(p.B), ghost: true }; }
  // A loop that has to become something straight lets go somewhere along its length: its two sides close into the same letter, the way a 0 would if
  // you pressed it flat into a 1. Unrolling it in one piece swings it right across the screen.
  // The other way round, a 7 curling up into a 9, one unbroken stroke is the whole pleasure.
  for (const p of [...out]) if (p.cost > 1.7 && curl(S[p.i]) > curl(T[p.j])) {
    const a = S[p.i], b = T[p.j], w = p.A.nib[0], g = p.B.ghost; let best = null;
    for (const cut of [.3, .4, .5, .6, .7]) for (const k of [0, 1]) { const A = [part(a, 0, cut), part(a, cut, 1)], one = match(A[k], b); for (const q of [[0, 1], ...PARTS]) { const two = match(A[1 - k], part(b, ...q)), c = one.cost ** 2 + two.cost ** 2 * .6; if (!best || c < best.c) best = { c, one, two }; } }
    if (best.c > p.cost ** 2 * .82) continue; const { one, two } = best, nib = gone(b);
    Object.assign(p, one); p.A = { ...p.A, nib: [w, a.nib[1]] }; if (g) p.B = { ...p.B, nib, ghost: true }; out.splice(out.indexOf(p), 0, { ...two, i: p.i, j: p.j, A: { ...two.A, nib: [w, a.nib[1]] }, B: { ...two.B, nib, ghost: true } });
  }
  const most = Math.max(.6, ...out.map(p => p.cost)); for (const p of out) p.lag = p.cost / most; return out.reverse();
}
const buf = new Float64Array(N);
// Corners cannot run along a wire without bending it all the way, so in passing they go soft. r is how many pieces a corner is spread over.
function soften(a, r) {
  if (r < .05) return; const R = Math.ceil(r), f = r - R + 1;
  for (let pass = 0; pass < 2; pass++) { for (let i = 0; i < N; i++) { let s = 0, w = 0; for (let k = -R; k <= R; k++) { const j = i + k, q = k === R || k === -R ? f : 1; s += (j < 0 ? 2 * a[0] - a[-j] : j >= N ? 2 * a[N - 1] - a[2 * N - 2 - j] : a[j]) * q; w += q; } buf[i] = s / w; } a.set(buf); }
}
// A word part of the way to another. t may be a function of the pair, so heavier bends can trail.
export function between(pairs, t, soft = 6) {
  return pairs.map(p => {
    const k = typeof t === 'function' ? t(p) : t, { A, B } = p; if (k <= 0) return A; if (k === 1) return B;
    const a = new Float64Array(N), l = new Float64Array(N); for (let i = 0; i < N; i++) { a[i] = A.a[i] + (B.a[i] - A.a[i]) * k; l[i] = A.l[i] + (B.l[i] - A.l[i]) * k; }
    soften(a, soft * Math.min(1, p.cost) * 4 * Math.max(0, k * (1 - k)));
    return { a, l, x: A.x + (B.x - A.x) * k, y: A.y + (B.y - A.y) * k, nib: [A.nib[0] + (B.nib[0] - A.nib[0]) * k, A.nib[1] + (B.nib[1] - A.nib[1]) * k], ghost: B.ghost && k > .95 };
  });
}

// ---------- setting a word ----------
// text: a room such as LT401, or a time such as 9:40, which is set the way railway timetables used to: hours full size, minutes raised.
// box: { x, y, w, h, a, b }. loose: 0 (drawn to attention) to 1 (at ease).
export function set(text, box, loose = 0) {
  const { x, y, w, h, a, b } = box, [main, small = ''] = text.split(':'), gap = h * .125, out = [];
  const wide = [...main].reduce((s, c) => s + SIGNS[c][0], 0) * h / 100 + (small ? [...small].reduce((s, c) => s + SIGNS[c][0], 0) * h * .44 / 100 : 0);
  const pens = 2 * a * main.length + 2 * a * .62 * small.length, gaps = gap * (main.length - 1) + (small ? gap * .9 + gap * .5 : 0), k = Math.min(box.most || 1.02, (w - pens - gaps) / wide);
  let cx = x;
  const put = (c, H, A, B, g) => { const t = sign(c, 0), o = sign(c, 1), X = new Float64Array(N + 1), Y = new Float64Array(N + 1), px = v => cx + A + v * H / 100 * k, py = v => y + B + v * (H - 2 * B) / 100;
    const make = s => { for (let i = 0; i <= N; i++) { X[i] = px(s.X[i]); Y[i] = py(s.Y[i]); } return wire(X, Y, [A, B]); };
    const tight = make(t); out.push(loose ? between([level(tight, make(o))], loose, 0)[0] : tight); cx += SIGNS[c][0] * H / 100 * k + 2 * A + g; };
  [...main].forEach((c, i) => put(c, h, a, b, i < main.length - 1 ? gap : gap * .9)); [...small].forEach(c => put(c, h * .44, a * .62, b * .8, gap * .5));
  return out;
}

// ---------- inking ----------
// The pen is a superellipse. o gets the point of its edge that faces (nx, ny).
const P = 2.5, Qe = P / (P - 1); let pa = 1, pb = 1; const o0 = [0, 0], o1 = [0, 0];
// Worked out once for 512 slopes: near 1 along the long side and near 1 along the short one, with the corner in between.
const LUT = 512, fa = new Float32Array(LUT + 2), fb = new Float32Array(LUT + 2); for (let i = 0; i <= LUT + 1; i++) { const t = (i / LUT) ** 2, d = Math.pow(1 + Math.pow(t, Qe), 1 / P); fa[i] = 1 / d; fb[i] = Math.pow(t, Qe - 1) / d; }
function face(nx, ny, o) {
  const u = Math.abs(pa * nx), v = Math.abs(pb * ny), flip = v > u, x = Math.sqrt(flip ? u / v : u ? v / u : 0) * LUT, i = x | 0, f = x - i, big = fa[i] + (fa[i + 1] - fa[i]) * f, small = fb[i] + (fb[i + 1] - fb[i]) * f;
  o[0] = (nx < 0 ? -pa : pa) * (flip ? small : big); o[1] = (ny < 0 ? -pb : pb) * (flip ? big : small);
}
const X = new Float64Array(2 * N + 1), Y = new Float64Array(2 * N + 1), U = new Float64Array(2 * N), V = new Float64Array(2 * N), RIM = 24, rim = Array.from({ length: RIM }, (_, k) => { const t = k / RIM * 2 * Math.PI, e = v => Math.sign(v) * Math.pow(Math.abs(v), 2 / P); return [e(Math.cos(t)), e(Math.sin(t))]; });
function dab(path, i) { for (let k = 0; k < RIM; k++) { const x = X[i] + rim[k][0] * pa, y = Y[i] + rim[k][1] * pb; if (k) path.lineTo(x, y); else path.moveTo(x, y); } }
// Twice as many pieces along every curve, for a word that is standing still and can be looked at. Corners stay corners.
function finer(w) {
  const a = new Float64Array(2 * N), l = new Float64Array(2 * N), bend = (i, j) => { const d = (w.a[j] ?? w.a[i]) - w.a[i]; return Math.abs(d) < .4 ? d / 4 : 0; };
  for (let i = 0; i < N; i++) { a[2 * i] = w.a[i] + bend(i, i - 1); a[2 * i + 1] = w.a[i] + bend(i, i + 1); l[2 * i] = l[2 * i + 1] = w.l[i] / 2; } return { ...w, a, l };
}
// Adds one stroke to a path. press: 1 is the full width of the pen. r: how soft its corners are for the moment.
export function ink(path, w, press = 1, r = 0, fine = false) {
  if (r > .05) { const a = w.a.slice(); soften(a, r); w = { ...w, a }; } else if (fine) w = finer(w);
  const N = w.a.length;
  let x = 0, y = 0, mx = 0, my = 0, L = 0; X[0] = Y[0] = 0;
  for (let i = 0; i < N; i++) { U[i] = Math.cos(w.a[i]); V[i] = Math.sin(w.a[i]); const l = w.l[i], nx = x + U[i] * l, ny = y + V[i] * l; mx += (x + nx) / 2 * l; my += (y + ny) / 2 * l; L += l; X[i + 1] = x = nx; Y[i + 1] = y = ny; }
  if (w.shut > 0) { const gx = (X[N] - X[0]) * w.shut, gy = (Y[N] - Y[0]) * w.shut; for (let i = 0; i <= N; i++) { X[i] -= gx * (i / N - .5); Y[i] -= gy * (i / N - .5); } } // a loop closes first and takes its shape afterwards
  const ox = w.x - mx / L, oy = w.y - my / L; for (let i = 0; i <= N; i++) { X[i] += ox; Y[i] += oy; }
  pa = w.nib[0] * press; pb = w.nib[1]; const ring = Math.hypot(X[N] - X[0], Y[N] - Y[0]) < .5, soft = .9; if (!ring) { dab(path, 0); dab(path, N); }
  for (let i = 0; i < N; i++) {
    const p = i ? i - 1 : N - 1, q = i < N - 1 ? i + 1 : 0, before = i || ring ? U[p] * U[i] + V[p] * V[i] : -1, next = i < N - 1 || ring ? U[q] * U[i] + V[q] * V[i] : -1; if (before <= soft && (i || ring)) dab(path, i);
    face(-(before > soft ? V[p] + V[i] : V[i]), before > soft ? U[p] + U[i] : U[i], o0); face(-(next > soft ? V[q] + V[i] : V[i]), next > soft ? U[q] + U[i] : U[i], o1);
    const ax = X[i] + o0[0], ay = Y[i] + o0[1], bx = X[i + 1] + o1[0], by = Y[i + 1] + o1[1], cx = X[i + 1] - o1[0], cy = Y[i + 1] - o1[1], dx = X[i] - o0[0], dy = Y[i] - o0[1];
    path.moveTo(ax, ay); if ((cx - ax) * (dy - by) - (dx - bx) * (cy - ay) >= 0) { path.lineTo(bx, by); path.lineTo(cx, cy); path.lineTo(dx, dy); } else { path.lineTo(dx, dy); path.lineTo(cx, cy); path.lineTo(bx, by); }
  }
}
