// Bruno, as a rig. He is one line: the floor comes in from the left, goes up and round him, and runs on.
// A pose goes in, a list of filled shapes comes out, back to front. The same shapes draw the page, the shared
// picture and the icon, so there is only one Bruno. They are drawn from where he stands (0, 0), so moving him
// costs nothing.
// Units: his head is 100 wide and the floor is y = 0. Hands come in stage pixels, because they hold things there.
// Shapes carry the name of a colour ('ink', 'field', 'lime', 'cap', 'rim'), not the colour itself.
import { shape, stroke, flatten } from './ink.js';

export const BASE = {
  x: 0, y: 0, s: 1, w: 3,      // where he stands, his size, the pen in pixels
  from: null, to: null,        // where the floor line starts and ends, in pixels. null: no floor
  turn: 0,                     // the whole of him, for lying down
  hipX: 0, hipY: -126, lean: 0, torso: 105, wide: 1,
  headX: 0, headY: 0, tilt: 0, behind: 0,
  fx: 0, fy: 0,                // where he looks: the face slides over the head
  eye: 1, lid: 0, brow: 0, browTilt: 0,
  mouthW: 13, mouthC: 0, mouthS: 0, mouthO: 0,
  cap: 0, knot: 0, hat: 0,             // beanie pulled down, the loop on top
  lfx: -19, lfy: 0, rfx: 19, rfy: 0, lk: 0, rk: 0, sit: 0,
};
const rot = (x, y, deg) => { if (!deg) return [x, y]; const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return [x * c - y * s, x * s + y * c]; };
const K = .5523;
export const ellipse = (rx, ry, cx = 0, cy = 0) => [['M', cx - rx, cy], ['C', cx - rx, cy - ry * K, cx - rx * K, cy - ry, cx, cy - ry], ['C', cx + rx * K, cy - ry, cx + rx, cy - ry * K, cx + rx, cy], ['C', cx + rx, cy + ry * K, cx + rx * K, cy + ry, cx, cy + ry], ['C', cx - rx * K, cy + ry, cx - rx, cy + ry * K, cx - rx, cy], ['Z']];
// both sides of a limb along a curve: a wide at the start, b at the end
function sides(cmds, a, b) {
  const { pts } = flatten(cmds, 8), n = pts.length, L = [], R = [];
  pts.forEach((p, i) => { const q = pts[Math.max(0, i - 1)], r = pts[Math.min(n - 1, i + 1)], dx = r[0] - q[0], dy = r[1] - q[1], l = Math.hypot(dx, dy) || 1, k = (a + (b - a) * i / (n - 1)) / 2; L.push([p[0] + dy / l * k, p[1] - dx / l * k]); R.push([p[0] - dy / l * k, p[1] + dx / l * k]); });
  return [L, R];
}
const poly = (pts, first = 'L') => pts.map((p, i) => [i ? 'L' : first, p[0], p[1]]);

// His beanie without him, standing on something at x, y (pixels).
export function beanie(x, y, s, deg, w) {
  const P = (cmds) => cmds.map(k => { const o = [k[0]]; for (let i = 1; i < k.length; i += 2) { const [a, b] = rot(k[i], k[i + 1], deg); o.push(x + a * s, y + b * s); } return o; });
  const loop = [['M', -3, -49], ['C', -8, -68, 14, -71, 9, -50]], dome = [['M', -50, -6], ['C', -51, -37, -29, -52, 0, -52], ['C', 29, -52, 51, -37, 50, -6], ['C', 49, 2, 30, 3, 0, 2], ['C', -30, 3, -49, 2, -50, -6], ['Z']], rim = [['M', -47, -17], ['C', -33, -12, -18, -11, 0, -11], ['C', 18, -11, 33, -12, 47, -17]];
  return [stroke('rope', P(loop), 1.15 * w, { seed: 11 }), shape('cap', P(dome)), stroke('rope', P(dome), w, { seed: 12 }), stroke('rim', P(rim), .7 * w, { seed: 13 })];
}
// One Bruno on one page. Parts that did not move since the last frame are not drawn again.
export function makeBruno() {
  const memo = {};
  const part = (id, key, build) => { const k = key.map(v => (typeof v === 'number' ? Math.round(v * 20) : v)).join(); if (memo[id]?.k !== k) memo[id] = { k, v: build() }; return memo[id].v; };
  return pose => {
    const p = { ...BASE, ...pose }, s = p.s, G = [s, p.w, p.turn];
    const at = (ox, oy, deg, cmds) => cmds.map(k => { const o = [k[0]]; for (let i = 1; i < k.length; i += 2) { let [a, b] = rot(k[i], k[i + 1], deg); [a, b] = rot(ox + a, oy + b, p.turn); o.push(a * s, b * s); } return o; });
    const local = (x, y) => rot((x - p.x) / s, (y - p.y) / s, -p.turn);
    const pad = id => { const list = []; let n = id * 131; return { list, fill: (ox, oy, deg, cmds, k) => list.push(shape(k, at(ox, oy, deg, cmds))), pen: (ox, oy, deg, cmds, w = 1, k = 'ink') => list.push(stroke(k, at(ox, oy, deg, cmds), w * p.w, { seed: ++n * 7919 })) }; };

    const hip = [p.hipX, p.hipY], up = rot(0, -p.torso, p.lean), neck = [hip[0] + up[0], hip[1] + up[1]], head = [neck[0] + p.headX, neck[1] - 41 + p.headY];

    const legs = () => part('legs', [...G, ...hip, p.sit, p.lfx, p.lfy, p.rfx, p.rfy, p.lk, p.rk, p.from === null ? 'n' : p.from - p.x, p.to === null ? 'n' : p.to - p.x], () => {
      const { list, fill, pen } = pad(1);
      for (const [d, fx, fy, k, edge] of [[-1, p.lfx, p.lfy, p.lk, p.from], [1, p.rfx, p.rfy, p.rk, p.to]]) {
        if (p.sit > .5) { // soles towards you
          const sole = ellipse(15, 23), [l, r] = sides([['M', hip[0] + d * 16, hip[1] + 4], ['Q', hip[0] + d * (34 + k), hip[1] - 20, fx, fy - 26]], 30, 22);
          fill(0, 0, 0, [...poly(l, 'M'), ...poly([...r].reverse()), ['Z']], 'field'); pen(0, 0, 0, poly(l, 'M')); pen(0, 0, 0, poly(r, 'M'));
          fill(fx, fy - 23, d * 12, sole, 'field'); pen(fx, fy - 23, d * 12, sole); pen(fx, fy - 23, d * 12, [['M', -11, 7], ['L', 11, 7]], .8);
          continue;
        }
        const hx = hip[0] + d * 19, hy = hip[1], off = fy < -.8 || edge === null;
        const [l, r] = sides([['M', fx, fy - 20], ['Q', (hx + fx) / 2 + d * k, (hy + fy) / 2 - 8, hx, hy]], 21, 31), outer = d < 0 ? l : r, inner = d < 0 ? r : l;
        const toe = [['C', fx + d * 33, fy, fx + d * 36, fy - 9, fx + d * 29, fy - 12], ['C', fx + d * 22, fy - 15, fx + d * 13, fy - 15, ...outer[0]]];
        fill(0, 0, 0, [['M', fx + d * 30, fy], ...toe, ...poly(outer.slice(1)), ...poly([...inner].reverse()), ['L', fx - d * 11, fy], ['Z']], 'field');
        const e = edge === null ? 0 : local(edge, p.y)[0];
        // on the ground the floor itself turns up into his shoe; in the air he keeps his own line
        pen(0, 0, 0, [...(off ? [['M', fx - d * 9, fy]] : [['M', e, 0], ['L', fx + d * 46, 0]]), ['L', fx + d * 30, fy], ...toe, ...poly(outer.slice(1))]);
        pen(0, 0, 0, [['M', fx - d * 11, fy], ['L', fx - d * 10.5, fy - 16], ...poly(inner.slice(0, -2))]);
        if (off && edge !== null) pen(0, 0, 0, [['M', e, 0], ['L', fx - d * 9, 0]]);
      }
      return list;
    });

    const hk = h => (h ? [h.x - p.x, h.y - p.y, h.deg || 0, h.grip, h.reach || 0, h.bend ?? 9, h.up ? 1 : 0] : []);
    const sleeve = (side, h) => part('sleeve' + side, [...G, ...hip, p.lean, p.torso, ...hk(h)], () => {
      const { list, fill, pen } = pad(side < 0 ? 2 : 3);
      const [sx0, sy0] = rot(side * 24, -p.torso + 18, p.lean), sx = hip[0] + sx0, sy = hip[1] + sy0, [hx, hy] = local(h.x, h.y);
      const dx = hx - sx, dy = hy - sy, dist = Math.hypot(dx, dy) || 1, reach = h.reach || 104;
      const b = Math.sqrt(Math.max(0, reach * reach - dist * dist)) * (h.bend ?? .9);
      const mx = (sx + hx) / 2 + side * Math.abs(dy / dist) * b, my = (sy + hy) / 2 + Math.abs(dx / dist) * b * (h.up ? -1 : 1);
      const thin = Math.max(.6, Math.min(1, 150 / (dist + 40))), [l, r] = sides([['M', sx, sy], ['Q', mx, my, hx, hy]], 29, 23 * thin);
      fill(0, 0, 0, [...poly(l, 'M'), ...poly([...r].reverse()), ['Z']], 'lime');
      pen(0, 0, 0, poly(l, 'M')); pen(0, 0, 0, poly(r, 'M')); pen(0, 0, 0, [['M', ...l.at(-1)], ['L', ...r.at(-1)]], .8);
      return list;
    });
    const hand = (side, h) => part('hand' + side, [...G, ...hk(h)], () => {
      const F = pad(side < 0 ? 6 : 7), [hx, hy] = local(h.x, h.y), deg = (h.deg || 0) - p.turn;
      if (h.grip === 'edge') { // fingers come round an edge, drawn in one go; deg 0 is a left edge
        const palm = [['M', -3, -25], ['C', -20, -25, -22, 24, -3, 25]], f = [[-25, -13, 14], [-13, -.5, 18], [-.5, 12, 17.5], [12, 24, 12.5]];
        F.fill(hx, hy, deg, [...palm, ['Z']], 'field'); F.pen(hx, hy, deg, palm);
        F.fill(hx, hy, deg, [['M', -4, -25], ...f.flatMap(([a, b, l]) => [['L', l - 5, a], ['C', l + 2, a, l + 2, b, l - 5, b]]), ['L', -4, 24], ['Z']], 'field');
        F.pen(hx, hy, deg, [['M', -4, -25], ...f.flatMap(([a, b, l], i) => [['L', l - 5, a + .5], ['C', l + 2, a + .5, l + 2, b - .5, l - 5, b - .5], ...(i < 3 ? [['L', 2, b]] : [['L', -4, b]])])]);
      } else {
        const shapes = {
          open: [['M', -12, 9], ['C', -18, 2, -16, -4, -20, -8], ['C', -31, -17, -25, -24, -16, -15], ['C', -18, -28, -20, -39, -12, -39], ['C', -5, -39, -7, -28, -5, -20], ['C', -4, -32, -3, -43, 4, -42], ['C', 11, -41, 7, -28, 6, -19], ['C', 9, -28, 13, -37, 19, -34], ['C', 25, -31, 19, -18, 16, -11], ['C', 14, -3, 15, 3, 11, 10]],
          rest: [['M', -11, -6], ['C', -17, 6, -14, 21, -3, 22], ['C', 10, 23, 15, 8, 11, -6]],
          point: [['M', -11, -6], ['C', -16, 4, -12, 15, -4, 15], ['C', -5, 24, -5, 36, 1, 37], ['C', 7, 37, 7, 25, 7, 14], ['C', 13, 11, 14, 2, 11, -6]],
        }, f = (shapes[h.grip] || shapes.rest).map(k => k.map((v, i) => (i % 2 && side > 0 ? -v : v)));
        F.fill(hx, hy, deg, [...f, ['Z']], 'field'); F.pen(hx, hy, deg, f);
      }
      return F.list;
    });

    // Arms folded along the top edge of something, chin on top. f: { x, y } is the middle of that edge, in pixels.
    const folded = f => part('fold', [...G, f.x - p.x, f.y - p.y, ...head, p.lean, f.slip || 0], () => {
      const B = pad(10), F = pad(11), [ox, oy] = local(f.x, f.y), r = f.deg || 0, sh = (d) => { const a = (head[0] - ox) * .5; return [a + d * 30, -50]; }, e = f.slip || 0;
      B.fill(ox, oy, r, [['M', ...sh(-1)], ['Q', -66, -48, -84, -12], ['L', 84, -12], ['Q', 66, -48, ...sh(1)], ['Z']], 'lime'); // one piece of wool, no gaps
      for (const d of [-1, 1]) { const [l, q] = sides([['M', ...sh(d)], ['Q', d * 66, -48, d * 84, -12]], 34, 27); B.fill(ox, oy, r, [...poly(l, 'M'), ...poly([...q].reverse()), ['Z']], 'lime'); B.pen(ox, oy, r, poly(d < 0 ? q : l, 'M')); }
      const arm = (d, to, y) => { const a = [['M', d * 74, y - 14], ['L', to, y - 12.5], ['L', to, y + 12.5], ['L', d * 80, y + 13], ['C', d * 101, y + 12, d * 101, y - 12, d * 82, y - 14.5], ['Z']]; F.fill(ox, oy, r, a, 'lime'); F.pen(ox, oy, r, [['M', d * 74, y - 14], ['L', to, y - 12.5]]); F.pen(ox, oy, r, [['M', d * 84, y - 16], ['C', d * 101, y - 12, d * 101, y + 12, d * 80, y + 13], ['L', to, y + 12.5]]); };
      const hx = -38 + e, hand = [['M', hx, -19], ['C', hx - 10, -22, hx - 27, -21, hx - 31, -13], ['C', hx - 36, -4, hx - 24, 6, hx, 5]];
      arm(-1, hx - 16, -6);
      F.fill(ox, oy, r, [...hand, ['Z']], 'field'); F.pen(ox, oy, r, hand); F.pen(ox, oy, r, [['M', hx - 12, -5.5], ['L', hx - 29, -6.5]], .8);
      arm(1, hx, -6); F.pen(ox, oy, r, [['M', hx, -19], ['L', hx, 6.5]], .9);
      return [B.list, F.list];
    });

    const jumper = () => part('jumper', [...G, ...hip, p.lean, p.torso, p.wide], () => {
      const { list, fill, pen } = pad(8), T = p.torso, z = p.wide;
      const body = [['M', -38 * z, 2], ['C', -39 * z, -18, -38 * z, -32, -37 * z, -T + 42], ['C', -36 * z, -T + 20, -32, -T + 4, -15, -T], ['L', 15, -T], ['C', 32, -T + 4, 36 * z, -T + 20, 37 * z, -T + 42], ['C', 38 * z, -32, 39 * z, -18, 38 * z, 2], ['C', 26 * z, 8, -26 * z, 8, -38 * z, 2]];
      fill(...hip, p.lean, body, 'lime'); pen(...hip, p.lean, body);
      return list;
    });

    const face = () => part('head', [...G, ...head, p.tilt, p.behind, p.fx, p.fy, p.eye, p.lid, p.brow, p.browTilt, p.mouthW, p.mouthC, p.mouthS, p.mouthO, p.cap, p.knot, p.hat, p.holi || 0], () => {
      const P = pad(9), [hx, hy] = head, a = p.tilt, fill = (d, k) => P.fill(hx, hy, a, d, k), pen = (d, w, k) => P.pen(hx, hy, a, d, w, k);
      const kn = (x, y) => { const [u, v] = rot(x, y, p.knot); return [u + 2, v - 48]; };
      const skull = [['M', -49, -2], ['C', -50, -30, -28, -48, 0, -48], ['C', 28, -48, 50, -30, 49, -2], ['C', 49, 26, 29, 45, 1, 45], ['C', -29, 45, -49, 26, -49, -2], ['Z']];
      const Hp = p.hat > .3 ? p.hat : 0, H = d => (Hp ? d.map(c => c.map((v, i) => (i && i % 2 === 0 ? v - Hp : v))) : d);
      if (p.cap > -.5) pen(H([['M', ...kn(-5, 3)], ['C', ...kn(-10, -16), ...kn(12, -19), ...kn(7, 2)]]), 1.15, 'rope');
      fill(skull, 'field'); pen(skull);
      const fx = p.fx, ey = 6 + p.fy, q = Math.max(0, p.cap);
      if (p.behind < .5) {
        for (const d of [-1, 1]) fill(ellipse(7, 4.8, d * 31 + fx * .8, 19 + p.fy), 'blush');
        if (p.fy * .7 + q * 24 < 17) for (const d of [-1, 1]) { // under the beanie there is nothing to draw
          const cx = d * 16 + fx;
          if (p.eye > .2) fill(ellipse(3.6, 4 * Math.min(1.2, p.eye), cx, ey), 'ink');
          else pen([['M', cx - 6, ey - .5], ['Q', cx, ey + 3.5, cx + 6, ey - .5]]);
          if (p.lid > .05) pen([['M', cx - 7, ey - 3.8 * p.lid], ['L', cx + 7, ey - 3.8 * p.lid]]);
          if (p.brow > .05) pen([['M', cx - 7, ey - 9 - p.brow + d * p.browTilt], ['L', cx + 7, ey - 9 - p.brow - d * p.browTilt]]);
        }
        if (p.holi) for (const [x0, y0, x1, y1, ww, c] of [[-44, 27, -10, 9, 17, 'pink'], [20, 33, 40, 24, 13, 'pink']]) P.list.push(stroke(c, at(hx, hy, a, [['M', x0, y0], ['Q', (x0 + x1) / 2 - 3, (y0 + y1) / 2 - 5, x1, y1]]), ww * s, { seed: x1 * 9 + 400, ends: 0, life: 1.6 }));
        const mx = fx * 1.1, my = 25 + p.fy, mw = p.mouthW / 2;
        if (p.mouthO > .05) fill(ellipse(2 + 3 * p.mouthO, 5 * p.mouthO, mx, my), 'ink');
        else pen([['M', mx - mw, my + p.mouthS], ['Q', mx, my + p.mouthC * 2, mx + mw, my - p.mouthS]]);
      }
      if (p.cap > -.5) { // the beanie: the one dark shape on the page
        const back = p.behind >= .5, rim = back ? 20 : -15 + p.fy * .7 + q * 24, sd = back ? 8 : q * 14, cf = back ? 0 : fx * .5;
        const dome = [['M', -50, sd], ['C', -51.5, -33, -29, -50, 0, -50], ['C', 29, -50, 51.5, -33, 50, sd], ['C', 39, rim, 21 + cf, rim - 3, cf, rim - 3], ['C', -21 + cf, rim - 3, -39, rim, -50, sd], ['Z']];
        fill(H(dome), 'cap'); pen(H(dome), 1, 'rope');
        if (p.holi) P.list.push(stroke('pink', at(hx, hy, a, [['M', 8, -36], ['Q', 24, -38, 37, -25]]), 15 * s, { seed: 77, ends: 0, life: 1.8 }));
        pen(H([['M', -46, sd - 16], ['C', -33, rim - 17, -18 + cf, rim - 18, cf, rim - 18], ['C', 18 + cf, rim - 18, 33, rim - 17, 46, sd - 16]]), .7, 'rim');
      }
      return P.list;
    });

    const back = [], front = [], arms = [[-1, p.left], [1, p.right]].filter(a => a[1]), headList = face();
    back.push(...legs());
    for (const [d, h] of arms) if (h.layer !== 'front') back.push(...sleeve(d, h));
    back.push(...jumper());
    (p.headFront ? front : back).push(...headList);
    for (const [d, h] of arms) if (h.layer === 'front') front.push(...sleeve(d, h));
    if (p.fold) { const [b, f] = folded(p.fold); back.splice(back.length - headList.length, 0, ...b); front.unshift(...f); }
    for (const [d, h] of arms) (h.layer === 'back' ? back : front).push(...hand(d, h));
    const hp = at(...head, 0, [['M', 0, 0]])[0];
    return { back, front, x: p.x, y: p.y, head: [p.x + hp[1], p.y + hp[2]] };
  };
}
