// Where things go. Three walls: a tall one (a phone upright), a low one (a phone on its side) and a wide one, where
// the whole week is lettered across and the light falls on today.
import { widthOf, insetOf, CAP } from './lettering.js';

const clamp = (a, x, b) => Math.min(b, Math.max(a, x));
export function layout() {
  const W = innerWidth, H = innerHeight, css = getComputedStyle(document.documentElement);
  const inset = k => parseFloat(css.getPropertyValue(k)) || 0, top = inset('--top'), bottom = inset('--bottom'), low = H - bottom;
  const kind = W >= 760 && H >= 600 ? 'wide' : W > H && H < 600 ? 'low' : 'tall';
  const L = { W, H, top, bottom, kind };
  if (kind === 'tall') {
    L.m = W < 350 ? 20 : W < 480 ? 24 : 40; L.measure = Math.min(W - 2 * L.m, 460);
    L.cap = clamp(74, H * .134, 122); L.sill = Math.round(top + Math.max(H * .4, L.cap + 172));
    L.listY = L.sill + L.cap + clamp(14, H * .036, 34); L.listX = L.m; L.listW = L.measure; L.listEnd = low - 62;
    L.offPane = Math.round(H * .318); L.offSill = Math.round(top + H * .6);
    L.sheetSill = Math.round(top + clamp(150, H * .215, 200)); L.sheetCap = clamp(56, H * .088, 78);
  } else if (kind === 'low') {
    L.m = Math.max(32, inset('--left')); L.measure = W * .44 - L.m;
    L.cap = clamp(74, H * .26, 110); L.sill = Math.round(H * .64);
    L.listX = Math.round(W * .54); L.listY = 72; L.listW = W - L.listX - L.m; L.listEnd = low - 56;
    L.offPane = Math.round(H * .36); L.offSill = Math.round(H * .74);
    L.sheetSill = Math.round(H * .5); L.sheetCap = 84;
  } else {
    L.m = clamp(36, W * .045, 96); L.gutter = W < 1000 ? 0 : 64;
    L.cap = clamp(80, Math.min((H - 240) * .205, W * .11), 176);
    L.toCap = clamp(50, H * .08, 72); L.toName = clamp(44, H * .06, 54); L.sill = Math.round(clamp(60, H * .105, 140) + L.toName + L.toCap + L.cap);
    L.colTop = L.sill + L.cap + clamp(16, H * .03, 44); L.colEnd = low - clamp(62, H * .1, 120);
    L.colW = (W - 2 * L.m - L.gutter) / 5; L.measure = Math.min(W - 2 * L.m, L.cap * 3.9);
    L.offPane = L.cap + 20; L.offSill = L.sill;
    L.sheetSill = L.sill; L.sheetCap = L.cap; L.listX = L.m; L.listW = Math.min(520, W - 2 * L.m); L.listY = L.colTop; L.listEnd = L.colEnd;
  }
  L.pane = L.cap + 6;
  L.capY = L.sill - L.cap - (L.toCap || (kind === 'low' ? 42 : 58)); L.nameY = L.capY - (L.toName || 40);
  L.gap = L.cap + 56; // how far the strip travels from one thing to the next
  const sizes = {};
  // As large as the measure and the height allow, so a short room number stands as tall as it can.
  L.fit = (word, cap = L.cap) => (sizes[word + cap] ??= Math.round(Math.min(cap / CAP, L.measure / ((widthOf(word, 100) - 2 * insetOf(word, 100)) / 100))));
  return L;
}
