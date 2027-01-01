// For looking at a body, a hand or a light from any side. Not part of the page. ?turn=90&zoom=3&at=0.2,0.3&hand=flat&pose=...
import { Q, V, rad } from '../math.js'; import { SUNSET, DAY, light } from '../light.js'; import { Sim } from '../motion.js'; import { softBits, plant, arm } from '../act/body.js';
export function study(q) {
  const n = (k, d) => +(q.get(k) ?? d), at = (q.get('at') || '0,.52').split(',').map(Number), zoom = n('zoom', 1); let quads;
  const T = { camera: { eye: [0, .72, 9], box: [-.65 / zoom + at[0], -.1 / zoom + at[1], 0, 0] }, frame: (w, h) => { const H = 1.25 / zoom, W = H * w / h; return [at[0] - W / 2, at[1] - H / 2, at[0] + W / 2, at[1] + H / 2]; },
    start({ gl, rig }) { T.sim = new Sim(); quads ||= { floor: gl.quad([[-3, 0, 3], [3, 0, 3], [3, 0, -3], [-3, 0, -3]]) }; }, step() {},
    pose({ rig, bruno }, t) { rig.r = Q.euler(rad(n('nod', 0)), rad(n('turn', 0) + t * 90), 0); bruno.packed = q.get('pack') !== '0'; if (q.get('hand')) bruno.hand[q.get('hand') + 'L'] = bruno.hand[q.get('hand') + 'R'] = 1; Object.assign(bruno.face, { blinkL: n('bl', 0), blinkR: n('br', 0), smile: n('smile', 0), oh: n('oh', 0), lookX: n('lx', 0), lookY: n('ly', 0) });
      for (const [k, v] of q) if (k.startsWith('b.')) rig.turn(k.slice(2), ...v.split(',').map(x => rad(+x))); },
    light: () => light(q.get('sun') ? SUNSET : DAY, [0, .45, 0], 1.1, 4),
    catchers: () => [{ quad: quads.floor, dark: [.70, .69, .68], deep: [.45, .44, .43], key: .5, sky: .6 }] }; return T; }
