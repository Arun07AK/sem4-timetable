// The figure: seven corners. Two shoulders, two feet with two corners each, and the place where the legs meet.
// Everything it does comes from a few numbers: how far along the walk it is, how low it sits, and which way up it is.
const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

// g: sizes of the place. f: how far between two classes (0 to 1). far: the distance between them. a, b: half the length of each on the floor.
// low: 0 standing, 1 sitting, 2 lying. lag: how far the shoulders trail. apart: legs held apart. prop: up on one elbow.
// turn: 0 upright to 1 on its hands. whole: 1 when it still fills the screen.
export function figure(g, { x, f, far, a, b, low, lag, apart, behind, prop, turn, whole, bow, room }) {
  const sit = Math.min(1, low), lie = Math.max(0, low - 1), F = g.floor;
  // The front foot goes first, the back one follows once it has landed. Backwards is the same walk the other way.
  const stepF = clamp(f / .46, 0, 1), stepB = clamp((f - .5) / .4, 0, 1), front = ease(stepF), back = ease(stepB), cam = f * far, up = g.lift * (1 - .7 * sit);
  const pf = x + front * far - cam + apart * g.spread, pb = x + back * far - cam - behind * g.spread;
  const broad = half => lerp(lerp(half, g.sitFoot, sit), g.lieFoot, lie), hb = broad(lerp(a, b, back)), hf = broad(lerp(a, b, front));
  const held = (k, v) => up * .8 * Math.sin(Math.PI * clamp(k, 0, 1)) * (v ? 1 - turn : 0), lf = up * Math.sin(Math.PI * stepF) + held(apart, apart < 1), lb = up * Math.sin(Math.PI * stepB) + held(behind, behind < 1);
  const half = lerp(lerp(g.shoulder, g.sitShoulder, sit), g.lieShoulder, lie), top = lerp(lerp(g.top, g.sitTop, sit), g.lieTop, lie) + bow + room * (1 - sit) * (1 - turn) + g.lift * .55 * Math.sin(Math.PI * f) * Math.min(1, far / g.w) * (1 - lie);
  const slope = lerp(lerp(0, 11, sit), 9, lie), mid = g.wide ? clamp(x, half - g.over * (1 - sit), g.w - half + g.over * (1 - sit)) : x, chest = mid + lag;
  const gap = pf - pb, rise = Math.max(0, Math.min((F - top) * g.notch * (1 - .8 * sit), gap * 1.3));
  let p = [
    [chest - half, top + slope], [chest + half, top - slope - prop * g.prop * lie],
    [pf + hf + (mid - x) * sit, F - lf * 1.3], [pf, F - lf * .7], [(pf + pb) / 2, F - rise - Math.min(lf, lb)], [pb, F - lb * 1.3], [pb - hb + (mid - x) * sit, F - lb * .7],
  ];
  if (turn) { const t = turn * Math.PI, c = Math.cos(t), s = Math.sin(t), cx = x, cy = (g.top + F) / 2; p = p.map(([u, v]) => [cx + (u - cx) * c - (v - cy) * s, cy + (u - cx) * s + (v - cy) * c]); }
  if (turn && room) for (let i = 2; i < 7; i++) p[i][1] += room * turn;
  if (whole) { const W = g.w + 60, H = g.h + 60, full = turn > .5 ? [[W, H], [-60, H], [-60, -60], [x, -60], [x, -60], [x, -60], [W, -60]] : [[-60, -60], [W, -60], [W, H], [x, H], [x, H], [x, H], [-60, H]]; p = p.map((q, i) => [lerp(q[0], full[i][0], whole), lerp(q[1], full[i][1], whole)]); }
  return { p, chest: mid };
}
// Where the left side of a standing figure is at height y, so lines of words can follow it.
export const side = (g, half, y) => { const k = (y - g.top) / (g.floor - g.top); return -lerp(g.shoulder, half, k); };
