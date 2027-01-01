// The body: which material each part has, how the face changes, and the round shapes that shade their neighbours.
import { V, Q, M, clamp, smooth } from './math.js';
import { Rig } from './rig.js';

export const paint = h => [1, 3, 5].map(i => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
// col: paint. bleed: which colours creep round into the shade (light inside vinyl). wrap: how far light reaches past the edge.
export const LOOKS = {
  ivory: { col: paint('#f3e9dc'), bleed: [.26, .12, .04], wrap: .13, gloss: .10, rough: .72, sheen: .12 },
  hood: { col: paint('#2e2b2a'), bleed: [.05, .04, .03], wrap: .08, gloss: .26, rough: .7, sheen: .3, sheenCol: [.5, .46, .42], two: true, under: 9000 }, // the cloth runs on under the face shell and must not prick through it
  tee: { col: paint('#b4d811'), bleed: [.10, .12, 0], wrap: .08, gloss: .12, rough: .8, sheen: .35, grain: [260, .10, .10, 0], two: true },
  shorts: { col: paint('#2c2a29'), bleed: [.05, .04, .03], wrap: .08, gloss: .25, rough: .75, sheen: .4, sheenCol: [.35, .33, .3], grain: [260, .10, .1, 0], two: true },
  shoe: { col: paint('#f2ede6'), bleed: [.18, .10, .05], wrap: .12, gloss: .10, rough: .7, two: true },
  sole: { col: paint('#eee6dc'), bleed: [.18, .10, .05], wrap: .1, gloss: .08, rough: .75, two: true },
  sock: { col: paint('#f1ece6'), bleed: [.18, .10, .05], wrap: .1, gloss: .1, rough: .9, sheen: .2 },
  lime: { col: paint('#bfe312'), bleed: [.1, .12, 0], wrap: .1, gloss: .12, rough: .7 },
  gloss: { col: paint('#121010'), bleed: [0, 0, 0], wrap: .1, gloss: 1.6, rough: .24, two: true },
  glint: { col: [1, 1, 1], bleed: [0, 0, 0], wrap: .6, gloss: 0, rough: .5, glow: 1 },
  pack: { col: paint('#2a2827'), bleed: [.05, .04, .03], wrap: .08, gloss: .16, rough: .75, sheen: .35, sheenCol: [.4, .37, .34], grain: [300, .12, .1, 0] },
  buckle: { col: paint('#1b1a1a'), bleed: [0, 0, 0], wrap: .08, gloss: .7, rough: .42 },
  metal: { col: paint('#b9b4ac'), bleed: [0, 0, 0], wrap: .1, gloss: 2.5, rough: .3 },
};

// Which bone, where at rest, how big, what colour it throws, how strongly.
const ROUND = [
  ['head', [0, .78, 0], .2, [.20, .18, .16], .85], ['chest', [0, .46, 0], .105, [.42, .62, .01], 1], ['hips', [0, .32, 0], .11, [.03, .028, .026], 1],
  ['thighL', null, .055, [.06, .055, .05], .8], ['thighR', null, .055, [.06, .055, .05], .8], ['footL', null, .07, [.7, .64, .55], .8], ['footR', null, .07, [.7, .64, .55], .8],
  ['handL', null, .042, [.7, .62, .5], .9], ['handR', null, .042, [.7, .62, .5], .9], ['forearmL', null, .038, [.7, .62, .5], .7], ['forearmR', null, .038, [.7, .62, .5], .7], ['pack', null, .1, [.03, .03, .03], .9],
];
// How far the shorts, legs and shirt follow a thigh, worked out from where it points (seen from the hips). Measured by the sculptor.
const AIMS = [[.0413, -.9907, -.1297], [.1639, -.0757, .9836], [.7854, -.6052, -.1297], [.4602, .4902, .7403]];
const MIXES = [[.3107, -.9688, -.0472, .7053, .0777], [.5480, -.0472, -.7976, .2968, .1225], [-.1714, .7053, .2968, -.8307, .4043]];
const folds = d => { const a = AIMS.map(w => Math.acos(clamp(V.dot(w, d), -1, 1))); a.push(1); return MIXES.map(k => clamp(k.reduce((s, v, i) => s + v * a[i], 0))); };
const NUDGE = { foot: [0, -.03, .03], hand: [0, -.03, 0], pack: [0, -.02, -.06] };

export class Bruno {
  constructor(gl, model) {
    this.gl = gl; this.model = model; const r = (this.rig = new Rig(model.bones));
    this.round = ROUND.filter(b => b[0] in r.at).map(([bone, p, rad, c, k]) => {
      const i = r.at[bone], j = model.bones[i].pos, kid = model.bones.find(b => b.parent === i), n = NUDGE[bone.replace(/[LR]$/, '')];
      return { bone, rest: p || (n ? V.add(j, n) : V.mix(j, kid.pos, .5)), r: rad, c, k };
    });
    if (!model.eased) { model.eased = true; model.meshes.forEach(m => m.ao && this.#ease(m)); }
    this.parts = model.meshes.map(m => ({ mesh: gl.mesh(m), mat: { ...(LOOKS[m.mat] || LOOKS.ivory), ...(m.paint && m.mat !== 'glint' ? { col: m.paint } : {}) }, src: m, group: m.group || (/^(pack|straps)/i.test(m.name) ? 'pack' : /^(eye|glint)/i.test(m.name) ? (/^[a-z]+R/i.test(m.name) && /R(\.|$)/.test(m.name) ? 'eyeR' : 'eyeL') : '') }));
    this.skull = [0, .78, 0]; this.eyes = { L: new Float32Array(r.skin.length), R: new Float32Array(r.skin.length) }; this.reset();
  }
  // The baked shade already holds what the round shapes do at rest. Take that out, so that only the real creases stay baked.
  #ease(m) {
    const [x, y, z, k] = m.box, f = m.morphs ? 1 : 32767, g = m.morphs ? 1 : 127, n = m.pos.length / m.count;
    for (let i = 0; i < m.count; i++) {
      const P = [0, 1, 2].map(j => m.pos[i * n + j] / f * k + [x, y, z][j]), N = [0, 1, 2].map(j => m.nrm[i * n + j] / g); let open = 1;
      for (const b of this.round) { if (b.bone === 'pack') continue; const d = V.sub(b.rest, P), l = Math.max(V.len(d), b.r * .98); open *= 1 - Math.min(1, clamp(V.dot(N, d) / l * .5 * (1 + b.r / l)) * b.r * b.r / (l * l)) * b.k; }
      m.ao[i] = Math.min(255, m.ao[i] / Math.max(.25, open));
      if (/^legs/.test(m.name)) m.ao[i] = Math.max(m.ao[i], 255 * smooth((P[1] - .095) / .03)); // the part of the leg that hides in the trousers when he stands comes out when he sits
      if (/^face/.test(m.name)) m.ao[i] = Math.max(m.ao[i], 255 * smooth((P[2] - .06) / .07), P[1] < .59 && Math.hypot(P[0], P[2]) < .09 ? 215 : 0); // the neck shows when he lifts his chin; the front of the face is smooth; only its rim stays shaded
    }
  }
  reset() { this.face = { blinkL: 0, blinkR: 0, smile: 0, oh: 0, lookX: 0, lookY: 0 }; this.hand = {}; this.cloth = {}; this.lap = 0; this.packed = true; }
  // After rig.solve(): morph what changed and hand back everything to draw.
  solids() {
    const f = this.face, r = this.rig; f.oh = smooth(clamp((f.oh - .28) / .24)); f.smile *= 1 - f.oh; // a line or a round mouth, hardly ever something between
    this.#follow(); const head = r.at.head * 12, out = [], c = r.place('head', this.skull);
    for (const k of ['L', 'R']) { // eyes slide over the face, turning about the middle of the head
      const E = this.eyes[k], s = this.skull; E.set(r.skin); const m = M.from(Q.mul(r.G[r.at.head], Q.euler(-f.lookY, f.lookX, 0)), [0, 0, 0]), q = this.model.standin ? 1 - .92 * clamp(f['blink' + k]) : 1;
      for (let i = 0; i < 3; i++) { const o = head + i * 4; E[o] = m[i]; E[o + 1] = m[4 + i] * q; E[o + 2] = m[8 + i]; E[o + 3] = c[i] - m[i] * s[0] - m[4 + i] * (s[1] - .79 * (1 - q)) - m[8 + i] * s[2]; }
    }
    for (const p of this.parts) {
      if (p.group === 'pack' && !this.packed) continue;
      p.skin = p.group === 'eyeL' ? this.eyes.L : p.group === 'eyeR' ? this.eyes.R : r.skin;
      if (p.src.morphs) this.#morph(p); out.push(p);
    }
    return out;
  }
  // The cloth goes where the thighs go: lap, side, or one knee up high. lap: at least this much, for a seat where the thighs slope down over the edge and the hem still lies on the knees.
  #follow() {
    const r = this.rig, back = Q.inv(r.G[r.at.hips]), C = this.cloth, lap = [];
    for (const k of ['L', 'R']) { const d = V.norm(Q.turn(back, V.sub(r.P[r.at['shin' + k]], r.P[r.at['thigh' + k]]))); if (k === 'R') d[0] = -d[0]; let [sit, wide, deep] = folds(d); sit = Math.max(sit, this.lap); C['sit' + k] = sit; C['wide' + k] = wide; C['deep' + k] = deep; lap.push(Math.min(1, sit + deep)); }
    C.sit = Math.max((lap[0] + lap[1]) / 2, .75 * Math.max(...lap));
  }
  #morph(p) {
    const want = p.src.morphs.map(m => clamp(this.cloth[m.name] ?? this.face[m.name] ?? this.hand[m.name + p.src.name.match(/[LR](?=\.|$)/)?.[0]] ?? 0, -.3, 1.2)); if (p.was && want.every((w, i) => Math.abs(w - p.was[i]) < .002)) return; p.was = want;
    const a = new Float32Array(p.src.pos), n = new Float32Array(p.src.nrm); p.src.morphs.forEach((m, k) => { const w = want[k]; if (w) for (let i = 0; i < a.length; i++) { a[i] += m.dp[i] * w; n[i] += m.dn[i] * w; } });
    if (/^mouth/.test(p.src.name) && this.face.oh) for (let i = 2; i < a.length; i += 3) a[i] += .012 / (p.src.box?.[3] || 1) * Math.min(1, this.face.oh * 5); // the small round mouth sits on the face, not in it
    this.gl.refill(p.mesh, 'pos', a); this.gl.refill(p.mesh, 'nrm', n);
  }
  balls() { return this.round.filter(b => b.bone !== 'pack' || this.packed).map(b => ({ p: this.rig.place(b.bone, b.rest), r: b.r, c: b.c, k: b.k })); }
}
