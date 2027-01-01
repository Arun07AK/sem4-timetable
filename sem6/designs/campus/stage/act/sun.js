// Pocket Sun. He rolls the morning's sun in from the right, hand over hand, small quick steps. It is a lens: the campus bends inside it.
// It rocks once past its place and comes to rest against his palms. The light that comes through falls on the week below.
import { V, Q, M, clamp, mix, smooth, ramp, rad, TAU } from '../math.js';
import { Sim, dice, Blinks, curve } from '../motion.js';
import { DAY, light } from '../light.js';
import { paint } from '../bruno.js';
import { surface, ellipsoid } from '../shapes.js';
import { look, gaze, softBits, plant, palm } from './body.js';

const R = .40, END = .60, FROM = 2.42, STEP = .22, HELD = .585, LIME = paint('#c2e414');
const VS = '#version 300 es\nprecision highp float;' + `layout(location=0) in vec3 aP; layout(location=5) in vec2 aU; uniform mat4 uView, uModel; out vec3 vP; out vec2 vU; void main(){ vec4 p=uModel*vec4(aP,1.); vP=p.xyz; vU=aU; gl_Position=uView*p; }`;
const FS = '#version 300 es\nprecision highp float;' + `in vec3 vP; in vec2 vU; out vec4 o; uniform sampler2D uMap; uniform vec4 uBox; uniform vec3 uPaper, uMid, uEye; uniform float uSide, uHas;
vec2 flat2(vec3 p){ return uEye.xy+(p.xy-uEye.xy)*uEye.z/(uEye.z-p.z); }
void main(){ float r=length(vU); if(r>1.) discard; vec2 c=flat2(uMid), d=flat2(vP)-c, s=c+d*(.60+.62*pow(r,5.)); vec2 uv=vec2((s.x-uBox.x)/(uBox.z-uBox.x),1.-(s.y-uBox.y)/(uBox.w-uBox.y));
  vec4 t=uHas>.5&&uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.?texture(uMap,uv):vec4(0.); vec3 b=uPaper*(1.-t.a)+t.rgb; float floorY=smoothstep(.0,-.05,s.y); b*=1.-.05*floorY;
  vec3 tint=mix(vec3(.985,1.,.80),vec3(.88,.98,.26),clamp(.10+.60*pow(r,4.)+.28*(-vU.y),0.,1.)); vec3 col=b*tint;
  float a=atan(vU.y,vU.x), edge=smoothstep(.86,1.,r); col=mix(col,vec3(.66,.84,.04),edge*.55);
  float glint=smoothstep(.80,.84,r)*(1.-smoothstep(.87,.91,r))*smoothstep(.55,.95,cos(a-2.25)); col=mix(col,vec3(1.),glint*.85); float low=smoothstep(.70,.9,r)*(1.-smoothstep(.93,1.,r))*smoothstep(.2,1.,cos(a+.95)); col+=vec3(.20,.20,.02)*low;
  float sweep=smoothstep(.16,.0,abs(vU.x*.8+vU.y*.45+.28-uSide))*.16*(1.-r); col+=sweep; o=vec4(min(col,1.),1.); }`;

export function sun({ seed = 5, quick = false, scenery = [], paper = [.992, .992, .992], onLight = null } = {}) {
  let S, B, D, gl3, ring, dots, glass, map, pool, floor, spin, next, peek; const skin = new Float32Array(12), all = FROM - END;
  const GO = quick ? .55 : 1.42, roll = curve(quick ? [[0, .34], [GO, 0]] : [[-.34, all], [.78, all * .30], [GO, 0]]); // what is still to go, in scene units
  const rock = t => { const u = t - GO + .12; return u < 0 ? 0 : -.075 * Math.exp(-3.0 * u) * Math.sin(6.6 * u); };
  const X = t => END + roll(t) + rock(t), turned = t => -(roll(t) + rock(t)) / R;
  const foot = (k, t) => { // planted while the body goes past, then quickly to the next place
    const d = all - roll(t), off = (k === 'L' ? .10 : .60) - all / (2 * STEP), f0 = d / (2 * STEP) + off, n = Math.floor(f0), f = f0 - n, at = n => FROM + HELD - (n + .42 - off) * 2 * STEP + (k === 'L' ? 0 : .05), s = clamp((f - .62) / .38);
    return { x: mix(at(n), at(n + 1), smooth(s)), y: Math.sin(s * Math.PI) * .06, lift: s > 0 ? Math.sin(s * Math.PI) * rad(30) : smooth((f - .3) / .32) * rad(k === 'L' ? 14 : 20) };
  };
  const T = {
    length: GO + .6, rest: GO + 1.5, headroom: .12, camera: { eye: [0, .72, 9], box: [-2, -.24, 2, -.24 + 4 / 3] },
    frame: (w, h, [x0, y0, x1]) => [x0, y0, x1, y0 + h * (x1 - x0) / w],
    start({ gl, rig }) {
      gl3 = gl; S = T.sim = new Sim(); T.tails = softBits(rig, 1.1); B = new Blinks(seed * 31 + 9); D = dice(seed * 17 + 4); spin = -9; next = 6; peek = GO + .25; B.soon(0, GO + 1.4);
      if (ring) return;
      ring = gl.mesh(surface(96, 14, (u, v) => { const a = u * TAU, b = v * TAU, r = R - .020 + .020 * Math.cos(b); return [r * Math.cos(a), r * Math.sin(a), .030 * Math.sin(b)]; }));
      dots = Array.from({ length: 12 }, (_, i) => { const a = TAU / 4 - i / 12 * TAU, k = i ? 1 : 1.9; return gl.mesh(ellipsoid([(R - .021) * Math.cos(a), (R - .021) * Math.sin(a), .026], [.0062 * k, .0062 * k, .009], 10, 6)); });
      glass = gl.quad([[-R, -R, 0], [R, -R, 0], [R, R, 0], [-R, R, 0]], [[-1, -1], [1, -1], [1, 1], [-1, 1]]); gl.program('glass', VS, FS); if (scenery[0]) map = gl.texture(scenery[0].img, 0, 0, { mips: true });
      const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 128; const q = g.createRadialGradient(64, 64, 4, 64, 64, 63); q.addColorStop(0, 'rgba(214,255,20,.85)'); q.addColorStop(.45, 'rgba(206,248,30,.42)'); q.addColorStop(1, 'rgba(206,248,30,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128);
      pool = { quad: gl.quad([[-.62, .003, .34], [.62, .003, .34], [.62, .003, -.16], [-.62, .003, -.16]]), map: gl.texture(c) };
      floor = gl.quad([[-5, 0, 3], [5, 0, 3], [5, 0, -5], [-5, 0, -5]]);
    },
    step(t) {
      const u = t - spin; B.step(t, t - peek > 1 && u > 2); if (t > next) { peek = t; next = t + D.in(8, 15); }
      const us = Math.max(on(t, peek, .1, 1.5, .5), on(t, spin, .55, 1.2, .4)), wide = on(t, spin, .05, .8, .2);
      look(S, [mix(mix(rad(-62), rad(-40), ramp(t, GO - .3, GO + .3)), rad(-4), us) + wide * rad(-14), mix(rad(-3), rad(4), us)], { eyes: 11, head: 2.4, z: .7 });
      S.spring('hips', X(t) + HELD, 3.6, .42); S.spring('cock', on(t, peek, .1, .9, .5) * rad(-7), 2.4, .6); S.spring('away', on(t, spin, .1, .78, .2), 4.2, .5); S.spring('lean', ramp(t, GO + .1, GO + .9), 2, .8);
    },
    tap(t) { if (t < GO + .5 || t - spin < 1.9) return; spin = t; next = t + D.in(7, 12); B.soon(t, t + 2.4); },
    pose({ bruno, rig }, t, a) {
      const g = n => S.get(n, a), x = X(t), u = t - spin, whirl = smooth(u / 1.05) * (u < 1.05 ? 1 : 0), yaw = rad(26) + whirl * TAU, mid = [x, R + .003, .03], ang = turned(t), away = g('away'), rest = g('lean'), f = bruno.face;
      T.mid = mid; T.q = Q.mul(Q.axis([0, 1, 0], yaw), Q.axis([0, 0, 1], ang)); T.face = Math.cos(yaw); const m = (T.m = M.from(T.q, mid, [1, 1, 1])); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) skin[r * 4 + c] = m[c * 4 + r];
      // the body leans into it while it is heavy, and less once it stands
      const go = clamp((roll(t) - roll(t + .05)) / .05 / 1.3), d = (all - roll(t)) / STEP, lean = rad(mix(15, 25, go)) - away * rad(14) + (g('hips') - x - HELD) * -1.2, bob = Math.abs(Math.sin(d * Math.PI)) * .016 * go, br = Math.sin(t * 1.6) * .5 + .5;
      rig.t = [0, 0, 0]; rig.hips = V.sub([g('hips') + away * .05, .212 + bob - away * .012 + rest * .012, .10], rig.rest('hips'));
      rig.turn('hips', lean * .4, rad(-78) + rest * rad(6), 0); rig.turn('spine', lean * .35, rad(-6), 0); rig.turn('chest', lean * .35 - br * rad(1.5) * rest, Math.sin(d * Math.PI) * rad(7) * go, 0);
      rig.face('head', Q.euler(-g('headY') + lean * .12, g('headX'), g('cock') + rad(-4) * rest));
      const base = { p: [0, 0, 0], q: Q.id() };
      for (const [k, z, turn] of [['L', .20, -62], ['R', -.02, -74]]) { const p = foot(k, t); plant(rig, k, base, [p.x, p.y, z], { yaw: rad(turn), lift: p.lift, pole: [-1, .2, k === 'L' ? .25 : -.1] }); for (const b of ['thigh', 'shin']) rig.s[rig.at[b + k]] = 1.25; }
      for (const [k, z, mid0, o] of [['L', .075, .08, 0], ['R', -.045, .40, .5]]) { // hand over hand on the rim
        const s = ang / .42 + o, n = s - Math.floor(s), back = clamp((n - .66) / .34), th = mid0 + (back ? mix(.33, -.33, smooth(back)) : n - .33) * .42, off = Math.sin(back * Math.PI) * .05 + away * (k === 'L' ? .16 : .2), c = Math.cos(th), i = Math.sin(th);
        const p = [x + Math.cos(rad(26)) * R * c + (k === 'L' ? -.02 : .034) + off, mid[1] + R * i + away * .10, mid[2] + z - R * c * Math.sin(rad(26)) * 0 + away * (k === 'L' ? .08 : -.06)];
        rig.pin('hand' + k, p, palm(k, [-i * .6 - .25, c, k === 'L' ? -.25 : .1], [-c, -i, 0]), [.35, -.8, k === 'L' ? .5 : -.4]); rig.pins['hand' + k].give = 1.05; bruno.hand['open' + k] = .35 + away * .6;
      }
      const joy = on(u, .98, .12, .9, .35), b = B.now(t); f.blinkL = f.blinkR = Math.max(b, joy, on(t, GO + .55, .1, .3, .25) * (quick ? 0 : .0)); f.smile = clamp(.3 + on(t, peek, .1, 1.2, .5) * .5 + joy); f.oh = on(u, .1, .08, .55, .12); gaze(S, f, a);
    },
    after(_, t) { onLight?.((T.mid[0] - .1 + 2) / 4, ramp(t, .2, GO + .4) * Math.abs(T.face)); },
    light: () => light(DAY, [1.0, .45, 0], 1.35, 5),
    solids: () => [{ mesh: ring, skin, mat: { col: LIME, bleed: [.3, .34, 0], wrap: .5, gloss: 1.5, rough: .22, glow: .6 } }, ...dots.map((mesh, i) => ({ mesh, skin, ghost: true, mat: { col: paint(i ? '#7d9a08' : '#2b2b2b'), bleed: [0, 0, 0], wrap: .2, gloss: .6, rough: .4 } }))],
    balls: () => [{ p: [T.mid[0], .06, .03], r: .10, c: [.5, .62, .02], k: .7 }],
    plates: () => { const q = pool.quad, x = T.mid[0], k = Math.abs(T.face); T.pool = T.pool || q; gl3.refill(q, 'pos', new Float32Array([x - .62 * k - .1, .003, .36, x + .62 * k - .1, .003, .36, x + .62 * k - .1, .003, -.14, x - .62 * k - .1, .003, -.14])); return [{ quad: q, map: pool.map, fade: .9 }]; },
    over: (G, s) => { const gl = G.gl; G.extra('glass', s, u => { gl.uniformMatrix4fv(u.uModel, false, T.m); gl.uniform3fv(u.uEye, s.eye); gl.uniform3fv(u.uMid, T.mid); gl.uniform3fv(u.uPaper, paper); gl.uniform4fv(u.uBox, scenery[0]?.box || [0, 0, 1, 1]); gl.uniform1f(u.uSide, (1 - T.face) * 2); gl.uniform1f(u.uHas, map ? 1 : 0); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, map || G.white); gl.uniform1i(u.uMap, 2); G.put(glass); }); },
    catchers: () => [{ quad: floor, dark: [.60, .59, .57], deep: [.36, .35, .33], key: .42, sky: .5 }],
  };
  return T;
}
const on = (t, from, a, hold, b) => ramp(t - from, 0, a) * (1 - ramp(t - from, a + hold, a + hold + b));
