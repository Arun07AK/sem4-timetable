// The body: which material each part has, how the face changes, and the round shapes that shade their neighbours.
import { V, Q, M, clamp, mix, smooth, ramp } from './math.js';
import { Rig } from './rig.js';
import { round } from './load.js';

export const paint = h => [1, 3, 5].map(i => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
// col: paint. bleed: which colours creep round into the shade (light inside vinyl). wrap: how far light reaches past the edge.
// grain: size of the fibres, their relief, how flecked the colour is, and the shade of the sewing (0: none).
export const LOOKS = {
  ivory: { col: paint('#f4e6d8'), bleed: [.13, .10, .05], wrap: .12, gloss: .06, rough: .62, sheen: .10, grain: [6, .05, .035, 0], skin: true },
  hood: { col: paint('#272423'), bleed: [.05, .04, .03], wrap: .10, gloss: .10, rough: .72, sheen: .5, sheenCol: [.22, .20, .185], grain: [8, .09, .09, 0], two: true, under: 6000 }, // the cloth runs on under the face shell and must not prick through it
  tee: { col: paint('#cbda0a'), bleed: [.08, .10, 0], wrap: .08, gloss: .05, rough: .88, sheen: .22, grain: [6, .12, .09, .68], two: true },
  shorts: { col: paint('#292725'), bleed: [.05, .04, .03], wrap: .08, gloss: .10, rough: .8, sheen: .3, sheenCol: [.28, .26, .24], grain: [7, .13, .16, 1.28], two: true },
  shoe: { col: paint('#eeeae5'), bleed: [.16, .10, .06], wrap: .11, gloss: .16, rough: .55, grain: [4, .04, .02, 0], two: true },
  sole: { col: paint('#eae5df'), bleed: [.16, .10, .06], wrap: .1, gloss: .12, rough: .62, grain: [0, 0, 0, -.45], two: true },
  sock: { col: paint('#ece8e3'), bleed: [.16, .10, .06], wrap: .1, gloss: .05, rough: .92, sheen: .2, grain: [7, .10, .06, 0] },
  lime: { col: paint('#d0e004'), bleed: [.08, .10, 0], wrap: .1, gloss: .10, rough: .55 },
  gloss: { col: paint('#090808'), bleed: [0, 0, 0], wrap: .1, gloss: 1.5, rough: .2, two: true },
  glint: { col: [1, 1, 1], bleed: [0, 0, 0], wrap: .6, gloss: 0, rough: .5, glow: 1 },
  pack: { col: paint('#2a2827'), bleed: [.05, .04, .03], wrap: .08, gloss: .12, rough: .74, sheen: .3, sheenCol: [.28, .26, .24], grain: [6, .20, .28, 1.7] },
  buckle: { col: paint('#1b1a1a'), bleed: [0, 0, 0], wrap: .08, gloss: .7, rough: .42 },
  metal: { col: paint('#c9c9ca'), bleed: [0, 0, 0], wrap: .1, gloss: 2.5, rough: .28 },
};

// Which bone, where at rest, how big, what colour it throws, how strongly, and for limbs the bone it reaches to.
const LEG = [.05, .047, .043], SKIN = [.72, .62, .50], PALE = [.70, .65, .58];
const ROUND = [
  ['head', [0, .78, 0], .2, [.22, .19, .16], .85], ['chest', [0, .44, -.01], .135, [.66, .88, 0], 1, 'hips', [0, .37, -.01]], ['hips', [0, .30, 0], .115, [.03, .028, .026], 1],
  ['thighL', null, .055, LEG, .8, 'shinL'], ['thighR', null, .055, LEG, .8, 'shinR'], ['shinL', null, .045, SKIN, .6, 'footL'], ['shinR', null, .045, SKIN, .6, 'footR'],
  ['footL', [.0825, .045, -.01], .045, PALE, .8, 'footL', [.0825, .04, .11]], ['footR', [-.0825, .045, -.01], .045, PALE, .8, 'footR', [-.0825, .04, .11]],
  ['upperArmL', null, .036, SKIN, .7, 'forearmL'], ['upperArmR', null, .036, SKIN, .7, 'forearmR'], ['forearmL', null, .038, SKIN, .8, 'handL'], ['forearmR', null, .038, SKIN, .8, 'handR'],
  ['handL', null, .044, SKIN, .9], ['handR', null, .044, SKIN, .9], ['pack', null, .1, [.03, .03, .03], .9], ['ears', [0, .99, -.09], .07, SKIN, .5],
];
// How far the shorts and the shirt follow a thigh, worked out from where it points (seen from the hips): a step, a seat, out to the side, across the other leg, knee up high. Measured by the sculptor.
const AIMS = [[.0413, -.9907, -.1297], [.0413, -.7815, .6225], [.1639, -.0757, .9836], [.7854, -.6052, -.1297], [-.4974, -.657, .5665], [.4602, .4902, .7403], [.0413, -.6494, -.7593]];
const WAYS = ['step', 'sit', 'wide', 'across', 'deep'], MIXES = [[.4343, -1.6036, .4522, .275, .6653, -.0708, -.1524, -.0695], [.0277, .4522, -1.3898, .0507, .3083, .7257, -.1748, .0926], [.3708, .275, .0507, -1.017, -.3434, .2942, .3696, .0049], [.289, .6653, .3083, -.3434, -1.1808, .0432, .2184, .1687], [-.1949, -.0708, .7257, .2942, .0432, -.8369, .0396, .3727]];
const folds = d => { const a = AIMS.map(w => Math.acos(clamp(V.dot(w, d), -1, 1))); a.push(1); return MIXES.map(k => clamp(k.reduce((s, v, i) => s + v * a[i], 0))); };
const NUDGE = { foot: [0, -.03, .03], hand: [0, -.03, 0], pack: [0, -.02, -.06] };

// How much of the sky a point keeps when the round shapes stand around it. The same sum as around() in gl.js.
function free(B, x, y, z, nx, ny, nz) {
  let open = 1;
  for (let b = 0; b < B.length; b += 9) {
    let dx = B[b] - x, dy = B[b + 1] - y, dz = B[b + 2] - z; const ex = B[b + 3], ey = B[b + 4], ez = B[b + 5], r = B[b + 7], t = -(dx * ex + dy * ey + dz * ez) / B[b + 6], u = t < 0 ? 0 : t > 1 ? 1 : t; dx += ex * u; dy += ey * u; dz += ez * u;
    const a = nx * dx + ny * dy + nz * dz; if (a <= 0) continue; const l = Math.max(Math.sqrt(dx * dx + dy * dy + dz * dz), r * .98); open *= 1 - Math.min(1, Math.min(1, a / l * .5 * (1 + r / l)) * r * r / (l * l)) * B[b + 8]; }
  return open;
}
export class Bruno {
  constructor(gl, model) {
    this.gl = gl; this.model = model; const r = (this.rig = new Rig(model.bones));
    this.round = ROUND.filter(b => b[0] in r.at).map(([bone, p, rad, c, k, to, end]) => {
      const i = r.at[bone], j = model.bones[i].pos, n = NUDGE[bone.replace(/[LR]$/, '')];
      return { bone, rest: p || (n ? V.add(j, n) : j), to: to && to in r.at ? to : '', end: to && to in r.at ? end || model.bones[r.at[to]].pos : null, r: rad, c, k };
    });
    this.wear(model);
    this.skull = [0, .78, 0]; this.eyes = { L: new Float32Array(r.skin.length), R: new Float32Array(r.skin.length) }; this.reset();
  }
  // Another body with the same bones and shapes, such as the light one. Works at any moment: the pose lives in the rig, so the next drawing simply has other triangles.
  wear(model) {
    if (this.model === model && this.parts) return; this.model = model; const gl = this.gl, kept = (this.bodies ||= new Map()); if (!model.eased) { model.eased = true; model.meshes.forEach(m => m.ao && this.#ease(m)); }
    if (!kept.has(model)) kept.set(model, model.meshes.map(m => ({ mesh: gl.mesh(m), mat: { ...(LOOKS[m.mat] || LOOKS.ivory), ...(m.paint && m.mat !== 'glint' ? { col: m.paint } : {}) }, src: m, group: m.group || (/^(pack|straps)/i.test(m.name) ? 'pack' : /^(eye|glint)/i.test(m.name) ? (/^[a-z]+R/i.test(m.name) && /R(\.|$)/.test(m.name) ? 'eyeR' : 'eyeL') : '') })));
    this.parts = kept.get(model);
  }
  // The baked shade already holds what the round shapes do at rest. Take that out, so that only the real creases stay baked.
  #ease(m) {
    const k = m.box?.[3] ?? 1, [mx, my, mz] = m.box || [0, 0, 0], f = k / (m.pos instanceof Float32Array ? 1 : 32767), g = m.nrm instanceof Float32Array ? 1 : 1 / 127, n = m.pos.length / m.count, kind = m.name.match(/^(legs|pack|face)/)?.[1], R = this.round.filter(b => b.bone !== 'pack');
    const B = new Float32Array(R.flatMap(b => { const e = b.end ? V.sub(b.end, b.rest) : [0, 0, 0]; return [...b.rest, ...e, V.dot(e, e) || 1, b.r, b.k]; })); if (kind === 'legs') m.uv ||= new Uint16Array(m.count * 2);
    for (let i = 0; i < m.count; i++) { // plain numbers only: there are 26,000 points, and a slow phone is waiting
      const q = i * n, x = m.pos[q] * f + mx, y = m.pos[q + 1] * f + my, z = m.pos[q + 2] * f + mz, nx = m.nrm[q] * g, ny = m.nrm[q + 1] * g, nz = m.nrm[q + 2] * g;
      const raw = m.ao[i]; let v = Math.min(255, raw / Math.max(.25, free(B, x, y, z, nx, ny, nz)));
      if (kind === 'legs') { v *= .88; m.uv[i * 2] = 65535 * smooth((y - .095) / .03); } // the part of the leg that hides in the trousers when he stands comes out when he sits
      else if (kind === 'pack') v = 255 - (255 - v) * .45; // its flat sides have few points, so a deep shade there would show their triangles
      else if (kind === 'face') v = y < .59 && x * x + z * z < .0081 ? 100 : raw < 90 ? raw * .4 : Math.max(v, 255 * smooth((z - .10) / .06)) * (.86 + .14 * smooth((y - .58) / .10)); // the neck shows when he lifts his chin; the front of the face is smooth; only its rim stays shaded
      m.ao[i] = v;
    }
  }
  reset() { this.face = { blinkL: 0, blinkR: 0, lidL: 0, lidR: 0, wide: 0, smile: 0, oh: 0, lookX: 0, lookY: 0 }; this.hand = {}; this.tug = {}; this.cloth = {}; this.lap = 0; this.packed = true; }
  // After rig.solve(): morph what changed and hand back everything to draw.
  solids() {
    const f = this.face, r = this.rig; f.oh = smooth(clamp((f.oh - .28) / .24)); f.smile *= 1 - f.oh; // a line or a round mouth, hardly ever something between
    f.unsure = clamp(-f.smile / .3); f.smile = clamp(f.smile); for (const k of ['L', 'R']) { const b = clamp(f['blink' + k]), shut = smooth((b - .30) / .70); f['lid' + k] = Math.max(clamp(f['lid' + k]), smooth(b / .5)) * (1 - shut); f['blink' + k] = shut; } // the lid comes down first, then the eye closes into an arc
    this.#follow(); const head = r.at.head * 12, out = [], c = r.place('head', this.skull);
    for (const k of ['L', 'R']) { // eyes slide over the face, turning about the middle of the head
      const E = this.eyes[k], s = this.skull; E.set(r.skin); const m = M.from(Q.mul(r.G[r.at.head], Q.euler(-f.lookY, f.lookX, 0)), [0, 0, 0]), q = this.model.standin ? 1 - .92 * clamp(f['blink' + k]) : 1;
      for (let i = 0; i < 3; i++) { const o = head + i * 4; E[o] = m[i]; E[o + 1] = m[4 + i] * q; E[o + 2] = m[8 + i]; E[o + 3] = c[i] - m[i] * s[0] - m[4 + i] * (s[1] - .79 * (1 - q)) - m[8 + i] * s[2]; }
    }
    for (const p of this.parts) {
      if (p.group === 'pack' && !this.packed) continue;
      p.skin = p.group === 'eyeL' ? this.eyes.L : p.group === 'eyeR' ? this.eyes.R : r.skin;
      if (/^legs/.test(p.src.name)) { p.bare = clamp(this.cloth.sit); p.over = [-.006, .14, .17]; } if (/^tee/.test(p.src.name)) p.over = [.016 * clamp(this.cloth.sit), .44, .38]; if (p.src.morphs) this.#morph(p); out.push(p);
    }
    this.gl.soles = this.#soles(); return out;
  }
  // Where the soles are: heel to ball and ball to tip of each shoe, for the dark line they press into the floor.
  #soles() { const r = this.rig, o = []; for (const [k, s] of [['L', 1], ['R', -1]]) { if (!('toe' + k in r.at)) continue; const b = r.bones[r.at['toe' + k]].pos[2], p = (n, x, z, w) => o.push([...r.place(n + k, [x * s, .002, z]), w]); p('foot', .0845, -.026, .058); p('foot', .0985, b - .02, .081); p('toe', .0995, b - .01, .082); p('toe', .1015, .100, .077); } return o; }
  // The cloth goes where the thighs go: lap, side, or one knee up high. lap: at least this much, for a seat: there only the lap counts.
  #follow() {
    const r = this.rig, back = Q.inv(r.G[r.at.hips]), C = this.cloth, lap = [];
    for (const k of ['L', 'R']) { const d = V.norm(Q.turn(back, V.sub(r.P[r.at['shin' + k]], r.P[r.at['thigh' + k]]))); if (k === 'R') d[0] = -d[0]; const w = folds(d).map((v, i) => mix(v, i === 1 ? Math.max(v, 1) : 0, this.lap)); lap.push(Math.min(1, .25 * w[0] + w[1] + w[4]));
      // A low crouch: thigh level, shin folded back under it. There the trouser leg hangs straight down over the knee, whatever the thigh alone would say.
      const s = V.norm(Q.turn(back, V.sub(r.P[r.at['foot' + k]], r.P[r.at['shin' + k]]))); if (k === 'R') s[0] = -s[0]; const f = ramp(-V.dot(d, s), .03, .36) * ramp(d[2], .78, .93) * (1 - this.lap);
      WAYS.forEach((n, i) => (C[n + k] = w[i] * (i === 3 ? 1 : 1 - f))); C['fold' + k] = f * Math.min(1, w[0] + w[1] + w[2] + w[4]); }
    C.sit = Math.max((lap[0] + lap[1]) / 2, .75 * Math.max(...lap));
  }
  #morph(p) {
    const want = p.src.morphs.map(m => clamp(this.cloth[m.name] ?? this.tug[m.name] ?? this.face[m.name] ?? this.hand[m.name + p.src.name.match(/[LR](?=\.|$)/)?.[0]] ?? 0, -.3, 1.2)); if (p.was && want.every((w, i) => Math.abs(w - p.was[i]) < .002)) return; p.was = want;
    const a = (p.at ||= new Float32Array(p.src.pos.length)); a.set(p.src.pos); p.src.morphs.forEach((m, k) => { const w = want[k]; if (w) for (let i = 0; i < a.length; i++) a[i] += m.dp[i] * w; });
    if (/^mouth/.test(p.src.name) && this.face.oh) for (let i = 2; i < a.length; i += 3) a[i] += .012 * Math.min(1, this.face.oh * 5); // the small round mouth sits on the face, not in it
    this.gl.refill(p.mesh, 'pos', a); this.gl.refill(p.mesh, 'nrm', round(a, p.src.idx, (p.to ||= new Float32Array(a.length))));
  }
  balls() { const r = this.rig; return this.round.filter(b => b.bone !== 'pack' || this.packed).map(b => ({ p: r.place(b.bone, b.rest), to: b.to ? r.place(b.to, b.end) : null, r: b.r, c: b.c, k: b.k })); }
}
