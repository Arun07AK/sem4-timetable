// Short directions for looking at person.js: node tools/shot.mjs person-<name> ...
const wide = { camera: { eye: [0, .72, 9], box: [-2, -.24, 2, 1.2] } }, one = (how, p) => ({ script: [[.5, 'notice', p, how]] });
// the camera walks beside him
const beside = (from, to, more = {}) => ({ ...more, script: [[0, 'arrive', { from, to, face: 0 }]], camera(t) { const [x, , z] = this.hipsAt(t); return { eye: [x, .6, z + 9], box: [x - .62, -.1, x + .62, 1.14] }; } });
export const SCRIPTS = {
  side: beside([-2.3, 0], [0, 0]), quarter: beside([-1.5, -1.5], [0, 0]), front: beside([0, -2.3], [0, 0]),
  arrive: { ...wide, script: [[0, 'arrive', { from: [-2.3, 0], to: [0, 0], face: 0 }]] },
  alive: {},
  nod: one('nod', [-.3, .1, 1.6]), smile: one('smile', [.3, .1, 1.6]), surprise: one('surprise', [-.5, .3, 1.6]), lean: one('lean', [.6, .1, 1.6]), hitch: one('hitch', [0, .1, 1.6]), tilt: one('tilt', [.2, .1, 1.6]),
  coil: { script: [[.4, 'ready', 1, 1.3], [1.2, 'go', { path: [[3.6, 0]] }]] }, coilside: { face: 1.57, script: [[.4, 'ready', 1, 1.57], [1.2, 'go', { path: [[3.6, 0]] }]] },
  leap: { ...wide, at: [-1.2, 0], script: [[.3, 'ready', 1, 1.2], [1, 'go', { takeoff: .09, turn: 1.05, look: 'you', falls: [[-.25, .42, 'L', .24], [.05, .58], [.4, .73], [.75, .87], [1.1, 1]].map(([x, t, foot, top]) => ({ at: [x, 0, 0], t, foot, top })) }]] },
  ready: { script: [[.4, 'ready', .5], [.9, 'ready', .2], [1.2, 'ready', 1]] },
  go: { ...wide, at: [-1, 0], script: [[.3, 'ready', 1], [1, 'go', { path: [[2.6, 0]] }]] },
  tap: { ...wide, at: [-1, 0], script: [[.5, 'go', { path: [[2.6, 0]] }]] },
  away: { ...wide, script: [[.3, 'ready', 1], [1, 'go', { path: [[.5, -1.2], [.9, -4]] }]] },
  stones: { ...wide, at: [-1.5, 0], script: [[.3, 'ready', 1], [1, 'go', { falls: [[-.95, .1, .1], [-.35, .2, 0], { at: [.5, .1, .1], air: .34 }, { at: [1.3, 0, 0], air: .3 }], stop: true, face: 0 }]] },
  turn: { ...wide, script: [[.3, 'turn', 2.1], [.4, 'look', 'you'], [2.2, 'ready', 1], [2.9, 'go', { path: [[0, -6.5]], progress: t => 6.5 * Math.min(1, t / 1.35) ** 1.9, until: 1.35 }]] },
  // a week's keys under him, with the times the page wants
  keys: { ...wide, at: [-1.6, 0], ground: (x, z, t) => 0, script: [[.3, 'ready', 1], [1, 'go', { takeoff: .09, turn: 1.05, look: 'you', falls: [[-.65, .42, 'L', .25], [-.3, .58], [.05, .73], [.4, .87], [.75, 1]].map(([x, t, foot, top]) => ({ at: [x, 0, 0], t, foot, top })) }]] },
};
