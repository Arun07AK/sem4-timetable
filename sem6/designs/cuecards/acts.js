// How he stands. Numbers are in his own units (his head is 100 wide, the floor is 0). Each pose also says
// where the card is, because what the card does and what he does are one thing.
import { L, held, standing, thick } from './stage.js';

const sides = { left: { side: .47, reach: 150 }, right: { side: .47, reach: 150 }, fold: 0 };
const chin = n => 190 + (n * thick()) / L.s - (190 - L.H / L.s); // how high the card's top edge is, in his units
export const POSES = {
  // in class: p is how much of it is over. His arms get tired and the card comes down.
  hold: ({ p = .5 }) => ({ ...sides, card: { y: held(p), r: p > .6 ? (p - .6) * 2.2 : 0 }, hipX: p * 5, tilt: p * 3.4, headY: p * 5, lid: p > .55 ? 1 : 0, fx: p > .3 ? -5 : 0, mouthS: p > .5 ? 1 : 0, lk: -p * 6 }),
  // time to spare: the card stands on the floor and he folds his arms on it
  lean: ({ n = 0 }) => ({ fold: 1, card: { y: standing(n) }, torso: chin(n) + 30 - 126 + 41 - 41, hipX: 2, headX: -6, headY: 0, tilt: -6, fx: 7, fy: 1, left: null, right: null }),
  wake: ({ n = 0 }) => ({ fold: 1, card: { y: standing(n) }, torso: chin(n) + 24 - 126, headX: 4, tilt: 4, lid: 1.15, eye: .9, cap: .2, mouthW: 9, left: null, right: null }),
  sleep: ({ n = 0 }) => ({ fold: 1, card: { y: standing(n) }, torso: chin(n) + 20 - 126, headX: 14, headY: 4, tilt: 24, eye: 0, cap: .42, mouthW: 8, mouthC: .6, headFront: true, left: null, right: null }),
  // nothing left in his hands
  empty: ({ n = 0 }) => ({ fold: 0, card: { y: standing(n) }, torso: (L.low ? 88 : 105) + (n * thick()) / L.s, tilt: -5, fy: -2, brow: 2.5, left: { at: [-88, -240 - (n * thick()) / L.s], grip: 'open', deg: -24, reach: 88 }, right: { at: [88, -240 - (n * thick()) / L.s], grip: 'open', deg: 24, reach: 88 } }),
  lie: ({ n = 0 }) => ({ ...POSES.sleep({ n }), headX: -16, tilt: -28, cap: 1 }),
  hide: () => ({ ...sides, card: { y: held(0) - 50 * L.s }, fy: 3, brow: 2 }),
  pile: () => ({ ...sides, card: { y: L.floor - L.pile - L.H + 2 }, up: (L.hang - L.pile) / L.s, lfx: -24, rfx: 24, lk: -3, rk: -3, pile: 1 }),
  holi: ({ n = 0 }) => ({ ...POSES.lean({ n }), fx: 0, lid: 1.1, holi: 1 }),
  gone: () => ({ gone: 1, pile: 1, fold: 0, left: null, right: null, card: { y: L.floor - L.pile - L.H + 2, r: -.6 } }),
};
