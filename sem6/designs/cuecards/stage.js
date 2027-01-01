// The stage: one field, one line, Bruno, and the card in his hands. Everything that moves is a spring, and
// all of it is drawn together in one place, so his fingers never leave the edge of the card.
import { me, buzz } from '../../core/app.js';
import { value, onDraw, redraw, after } from '../../core/motion.js';
import { makeBruno, beanie } from './bruno.js';
import { Card } from './card.js';
import { shape, stroke, hash, random } from './ink.js';
import { sky } from './sky.js';

const $ = id => document.getElementById(id);
export const el = Object.fromEntries(['stage', 'behind', 'cards', 'floor', 'wall', 'sheets', 'infront', 'date', 'note', 'who', 'term', 'sample', 'say', 'pile', 'week', 'today', 'next'].map(k => [k, $(k)]));
const rig = makeBruno();
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;

// ---------- where things go ----------
export const L = { vw: 390, vh: 844, W: 326, H: 250, s: 1.36, x: 195, floor: 716, top: 80, wide: false, pile: 0 };
export function measureStage() {
  const r = el.stage.getBoundingClientRect(), nav = document.querySelector('nav').getBoundingClientRect().top - r.top, head = el.date.getBoundingClientRect().bottom - r.top;
  L.vw = r.width; L.vh = r.height; L.head = head; L.nav = nav;
  const low = L.vh < 460; L.wide = L.vw >= (low ? 640 : 900) && L.vw > L.vh; L.low = low;
  const roomy = clamp((L.vh - 660) / 200, 0, 1);
  L.W = Math.round(low ? Math.min(290, L.vw * .36) : L.wide ? Math.min(L.vw * .3, L.vh * .5, 480) : Math.min(L.vw - 64, 520, L.vh * .62));
  L.floor = Math.round(nav - (low ? 10 : 66 + roomy * 22));
  L.top = low ? 12 : L.wide ? head + 20 : Math.max(20, head - 2);
  L.s = Math.min((L.floor - L.top) / 332, L.W / 236);
  L.H = Math.round(Math.min(208 * L.s - 24, L.W * .8));
  L.side = low ? 20 : L.wide ? 56 : 24;
  L.home = L.wide && !me() ? Math.round(L.vw / 2) : low && L.wide ? Math.round(L.W / 2 + 40) : L.wide ? Math.round(Math.max(L.W / 2 + 72, L.vw * .24)) : L.vw / 2; L.x = L.home;
  const st = el.stage.style; st.setProperty('--cx', L.home + 'px'); st.setProperty('--wx', (me() ? wallX() : L.side) + 'px'); st.setProperty('--cw', L.W + 'px'); st.setProperty('--floor', L.floor + 'px'); st.setProperty('--sayy', L.floor + 15 + roomy * 6 + 'px');
  st.setProperty('--side', L.side + 'px'); el.stage.classList.toggle('wide', L.wide); el.stage.classList.toggle('low', low);
  L.k = clamp(L.W / 326, 1, 1.35); st.setProperty('--k', L.k.toFixed(3)); st.setProperty('--s', L.s.toFixed(3));
  L.hang = 31 * L.s + 25; L.pile = low ? L.hang : Math.round(clamp(L.floor - L.top - 322 * L.s + L.hang - (L.wide ? 26 : 32), 34, 210));
  fitCanvas(); hatMemo = null;
  const sw = Math.min(L.vw - 28, 440); Object.assign(L, { sheetW: sw, sheetX: low ? Math.min(L.vw - sw / 2 - 14, L.home - L.W / 2 + sw / 2 - 8) : L.home, peekX: L.home, peekW: low ? L.W : sw, sheetTop: Math.round(low ? 84 : Math.max(20 + 92 * L.s, Math.min(L.vh * .2, 50 + 92 * L.s))) });
}
export const wallX = () => Math.round(L.home + L.W / 2 + (L.low ? 46 : Math.max(70, L.vw * .06)));
export const thick = () => (L.low ? 2.6 : 5.6 * Math.min(1.25, L.W / 326));
const slabTop = n => L.floor - n * thick();
// the card's top edge: p runs from just lifted (0) to too tired to hold it (1)
export const held = p => L.floor - 272 * L.s + (17 + 46 * p) * L.s;
export const standing = n => slabTop(n) - L.H + 1;

// ---------- the numbers that move ----------
const FACE = ['fx', 'fy', 'eye', 'lid', 'brow', 'browTilt', 'mouthW', 'mouthC', 'mouthS', 'mouthO'], HEAD = ['headX', 'headY', 'tilt', 'cap', 'knot', 'hat'], BODY = ['x', 'up', 'hipX', 'hipY', 'lean', 'torso'], LEGS = ['lfx', 'lfy', 'rfx', 'rfy', 'lk', 'rk'];
const REST = { eye: 1, mouthW: 13, hipY: -126, torso: 105, lfx: -19, rfx: 19 };
export const V = Object.fromEntries([...FACE, ...HEAD, ...BODY, ...LEGS].map(k => [k, value(REST[k] || 0)]));
export const C = {
  y: value(400), r: value(0), pull: value(0), mark: value(0, .0005), turn: value(0, .001), walk: value(0, .0008), sky: value(600, .05), slabs: value(0, .004),
  sheet: value(2000), wall: value(0, .0006), line: value(1, .0008), hop: value(0), shift: value(0), hands: value(1, .001),
};
export const flags = { pose: {}, hands: { left: null, right: null }, from: {} };
const SPEED = { face: { duration: 200 }, head: { duration: 380, bounce: .1 }, body: { duration: 440, bounce: .04 }, legs: { duration: 380 }, card: { duration: 460, bounce: .12 } };

// Move him into a pose. Eyes go first, then the head, then the rest of him.
export function pose(target, { at = 0, quick = 1, now: instant = false } = {}) {
  const go = (k, sp, delay) => { const v = target[k] ?? REST[k] ?? 0; if (instant) V[k].set(v); else if (Math.abs(V[k].target - v) > 1e-4) V[k].to(v, { ...sp, duration: sp.duration * quick, delay: at + delay }); };
  flags.pose = target;
  FACE.forEach(k => go(k, SPEED.face, 0)); HEAD.forEach(k => go(k, SPEED.head, 40)); BODY.forEach(k => go(k, SPEED.body, 60)); LEGS.forEach(k => go(k, SPEED.legs, 60));
  grip(target.left ?? null, target.right ?? null, target.fold || 0, { at: at + 30, quick, instant });
  if (target.card) for (const k of ['y', 'r']) { const v = target.card[k] ?? 0; if (instant) C[k].set(v); else C[k].to(v, { ...SPEED.card, duration: SPEED.card.duration * quick, delay: at + 30 }); }
}
// A small thing on top of a pose, and back to the pose again.
export function act(parts, sp = SPEED.face, delay = 0) { for (const k in parts) V[k].to(parts[k], { ...sp, delay }); }
export function unact(keys, sp = SPEED.head, delay = 0) { for (const k of keys) V[k].to(flags.pose[k] ?? REST[k] ?? 0, { ...sp, delay }); }

// A hand holds on to something: { side: .45 } down the edge of the card, { top: -.4 } along its top, { sheet: .6 } along the
// top of a tall card, { ledge: .5 } on the floor line, or { at: [x, y] } in his own units. Letting go of one thing for
// another, it travels, and its shape changes halfway.
function grip(left, right, fold, { at = 0, quick = 1, instant } = {}) {
  const want = JSON.stringify([left, right, fold]); if (want === flags.grip && !instant) return;
  flags.grip = want;
  if (instant) C.hands.set(1); else regrip(at, quick);
  flags.hands = { left, right }; flags.fold = fold;
}
export function regrip(at = 0, quick = 1) { flags.from = { left: handNow(-1), right: handNow(1), fold: flags.fold }; C.hands.set(0).to(1, { duration: 300 * quick, bounce: .06, delay: at }); }

const spin = (x, y, deg) => { const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return [x * c - y * s, x * s + y * c]; };
// Turning over and walking to another day both turn the card round its upright axis.
const facing = () => Math.cos(Math.PI * Math.abs(C.walk.x)) * Math.cos(Math.PI * C.turn.x);
const cardY = () => C.y.x + C.pull.x - C.hop.x;
const tip = y => Math.max(.02, Math.min(1, (slabTop(C.slabs.x) - y) / L.H)); // a card whose foot is on the floor tips over
function geometry() { const y = cardY(); return { x: L.x + V.x.x * L.s * .4, y, r: C.r.x, sx: Math.max(.02, Math.abs(facing())), sy: flags.pose.pile || C.wall.x > .01 ? 1 : tip(y) }; }
function anchor(d, h, g) {
  if (!h) return null;
  if (h.at) return { x: L.x + (V.x.x + h.at[0]) * L.s, y: L.floor - C.hop.x + (h.at[1] + V.up.x) * L.s, deg: h.deg || 0, grip: h.grip || 'rest' };
  if (h.sheet) return { x: L.peekX + d * h.sheet * L.peekW / 2, y: C.sheet.x, deg: 90, grip: 'edge' };
  if (h.ledge) return { x: L.x + d * h.ledge * L.s, y: L.floor, deg: 90, grip: 'edge' };
  const [lx, ly, deg] = h.side !== undefined ? [d * L.W / 2 * g.sx, h.side * L.H * g.sy, d < 0 ? 0 : 180] : [h.top * L.W / 2 * g.sx, 0, 90];
  const [x, y] = spin(lx, ly, g.r); return { x: g.x + x, y: g.y + y, deg: deg + g.r, grip: h.grip || 'edge' };
}
function handNow(d, g = geometry()) {
  const k = d < 0 ? 'left' : 'right', h = flags.hands[k], a = anchor(d, h, g), m = C.hands.x, f = flags.from[k]; if (!a) return m < .3 ? f : null;
  const out = { ...a, layer: h.layer, reach: h.reach, bend: h.bend, up: h.up };
  if (m < .999 && f) { out.x = mix(f.x, a.x, m); out.y = mix(f.y, a.y, m); let t = a.deg - f.deg; while (t > 180) t -= 360; while (t < -180) t += 360; out.deg = f.deg + t * m; if (m < .4) { out.grip = f.grip; out.layer = f.layer; } }
  return out;
}

// ---------- drawing ----------
// Three sheets of canvas: behind the cards, just in front of them, and on top of everything.
const paper = k => { const c = el[k], g = c.getContext('2d'); return { c, g, sig: null }; };
const LAYERS = { behind: paper('behind'), floor: paper('floor'), infront: paper('infront') };
let ratio = 2, colours = {};
function fitCanvas() { ratio = Math.min(3, window.devicePixelRatio || 1); for (const k in LAYERS) { const c = LAYERS[k].c, w = Math.round(L.vw * ratio), h = Math.round(L.vh * ratio); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } } }
// groups: [{ list, x, y, squash }]
function paint(layer, groups) {
  const { g, c } = layer, sig = [painted, ratio, c.width, c.height]; for (const a of groups) sig.push(a.x || 0, a.y || 0, a.squash || 1, ...a.list);
  if (layer.sig && layer.sig.length === sig.length && sig.every((v, i) => v === layer.sig[i])) return; layer.sig = sig; // nothing on this sheet moved
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
  for (const { list, x = 0, y = 0, squash = 1 } of groups) { g.setTransform(ratio, 0, 0, ratio * squash, x * ratio, y * ratio); for (const s of list) { g.fillStyle = colours[s.k] || s.k; g.fill(s.p); } }
}
// a phone may throw canvases away while the page is in a pocket
for (const e of ['visibilitychange', 'pageshow']) addEventListener(e, () => { for (const k in LAYERS) LAYERS[k].sig = null; redraw(); }, true);
const set = (card, x, y, r, sx, sy, z) => { const s = card.el.style; s.transform = `translate3d(${(x - L.W / 2).toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${r.toFixed(3)}deg) scale(${sx.toFixed(4)},${sy.toFixed(4)})`; if (card.z !== z) s.zIndex = card.z = z; if (card.off) { card.off = false; s.visibility = ''; } };
const hide = card => { if (!card.off) { card.off = true; card.el.style.visibility = 'hidden'; } };
export const penWidth = () => clamp(2.3 * L.s, 2.3, 4);

const slabMemo = {};
function slabs(id, seed, n) { // finished classes, lying flat on the floor, seen from the side
  const k = [seed, n.toFixed(2), L.W].join(); if (slabMemo[id]?.k === k) return slabMemo[id].v;
  const h = thick(), v = [];
  for (let i = 0; i < Math.ceil(n - .02); i++) {
    const a = (random(seed + i, 1) - .5) * 26, b = (random(seed + i, 2) - .5) * 1.1, x0 = a - L.W / 2, y = -(i + 1) * h + 1 + (i + 1 > n ? (i + 1 - n) * h : 0);
    const q = [['M', x0, y - b], ['L', x0 + L.W, y + b], ['L', x0 + L.W, y + h + b], ['L', x0, y + h - b], ['Z']];
    v.push(shape('card', q), stroke('ink', q, 2.1, { seed: hash(seed + i), life: .7 }));
  }
  slabMemo[id] = { k, v }; return v;
}
// Every card of the semester in one heap, a layer for each day, as thick as the day is long. Drawn up from the floor.
let heapMemo = {};
export function heap(days, height) {
  const k = [days.length, height, L.W].join(); if (heapMemo.k === k) return heapMemo.v;
  const total = days.reduce((a, b) => a + b, 0), left = [], right = [], lines = new Path2D(), top = []; let y = 0;
  days.forEach((n, i) => {
    const h = height * n / total, a = (random('heap' + i, 1) - .5) * (i % 9 === 4 ? 22 : 11), x0 = a + 9 - L.W / 2, x1 = x0 + L.W - 18 + (random('heap' + i, 2) - .5) * 5; y -= h;
    left.push([x0, y + h], [x0, y]); right.push([x1, y + h], [x1, y]); const row = [['M', x0, y], ['L', x1, y + (random('heap' + i, 3) - .5) * .8]];
    lines.addPath(stroke('', row, i === days.length - 1 ? 2 : Math.min(1.5, h * .46), { seed: i * 77 + 5, life: 1.3 }).p);
  });
  const path = a => a.map((p, i) => [i ? 'L' : 'M', ...p]);
  const v = [shape('card', [...path([...left, ...right.slice().reverse()]), ['Z']]), { p: lines, k: 'ink' }, stroke('ink', path(left), 2, { seed: 5, life: .3 }), stroke('ink', path(right), 2, { seed: 6, life: .3 })];
  heapMemo = { k, v }; return v;
}
let floorMemo = {};
function floorLine(part = 1) { const k = [L.vw, part].join(); if (floorMemo.k !== k) floorMemo = { k, v: [stroke('ink', [['M', -12, 0], ['L', -12 + (L.vw + 24) * part, 0]], penWidth(), { seed: 7919 })] }; return floorMemo.v; }
let maskMemo = {};
function below() { const k = [L.vw, L.vh].join(); if (maskMemo.k !== k) maskMemo = { k, v: [shape('field', [['M', -20, 0], ['L', L.vw + 20, 0], ['L', L.vw + 20, L.vh], ['L', -20, L.vh], ['Z']])] }; return maskMemo.v; }

export const show = { desc: null, deck: [], other: null, lift: null, loose: [], seed: '', drawWall: null, landed: null };
let painted = '', themeTimer, hatMemo = null;
const DUSK = 1181, DAWN = 354;
function skyNow() { // walking to tomorrow, the evening, the night and the morning go by
  const w = C.walk.x, a = C.sky.x; if (!show.other || !w) return a;
  const b = show.other.desc.sky, t = Math.abs(w), am = ((a % 1440) + 1440) % 1440, night = am < DAWN || am > DUSK, [e0, e1] = w > 0 ? [DUSK, DAWN] : [DAWN, DUSK];
  if (t <= .4) return night ? am : mix(am, e0, t / .4); if (t < .6) return 60; return mix(e1, b, (t - .6) / .4);
}
function draw() {
  const c = sky(skyNow()), key = c.field + c.dark;
  if (key !== painted) { painted = key; colours = { ...c, pink: '#e77fa6' }; const r = document.documentElement.style; for (const k of ['field', 'ink', 'card', 'lime', 'mark', 'blush', 'cap', 'rope', 'rim', 'tint']) r.setProperty('--' + k, c[k]); clearTimeout(themeTimer); themeTimer = setTimeout(() => document.querySelector('meta[name=theme-color]')?.setAttribute('content', c.field), 120); }
  L.x = L.home + C.shift.x; // on a big screen he starts in the middle and makes room for the week
  const { deck, other, desc } = show, g = geometry(), w = C.walk.x, walking = Math.abs(w) > .003 && Math.abs(w) < .997, dir = Math.sign(w), P = flags.pose;
  // a tall card comes up under his chin and takes him along
  const sheet = C.sheet.x, lift = Math.min(0, (sheet - 20 * L.s - (L.floor + (V.up.x - 272) * L.s)) / L.s);
  const p = { s: L.s, w: penWidth(), from: -12, to: L.vw + 12, behind: P.behind || 0, holi: P.holi || 0, headFront: P.headFront && lift === 0 };
  for (const k in V) p[k] = V[k].x;
  p.hat = Math.max(0, V.hat.x - C.hop.x) / L.s; // the beanie falls at its own speed
  p.x = L.x + V.x.x * L.s; p.y = L.floor + V.up.x * L.s - C.hop.x;
  const back = [], front = [], floorList = [];
  const air = P.pile || P.ledge || Math.abs(V.up.x) > .5 || C.hop.x > .5;
  if (lift < 0) { p.torso += -lift; if (lift < -4) { p.headX = mix(p.headX, 0, Math.min(1, -lift / 40)) + (L.peekX - L.x) / L.s; } }
  if (walking) { // his legs follow your finger
    const q = Math.sin(Math.PI * Math.abs(w)), a = Math.abs(w) * Math.PI * 5;
    p.lfy -= Math.max(0, Math.sin(a)) * 16 * q; p.rfy -= Math.max(0, -Math.sin(a)) * 16 * q; p.lfx += dir * 6 * Math.cos(a) * q; p.rfx -= dir * 6 * Math.cos(a) * q;
    p.hipY += Math.abs(Math.sin(a)) * 3.5 * q; p.lean += dir * 3 * q; p.fx = mix(p.fx, dir * 12, q); p.tilt += dir * 2.5 * q; p.knot -= dir * 18 * q;
  }
  if (air || P.gone) { p.from = p.to = null; back.push({ list: floorLine(C.line.x), y: L.floor }); }
  const under = show.behind?.(g); if (under) back.push({ list: under, x: L.x, y: L.floor, squash: 1 + C.hop.x / L.pile }); // paper gives under him
  if (flags.fold && C.hands.x > .55) p.fold = { x: g.x + (P.slide || 0) * L.s, y: g.y, deg: g.r }; else if (flags.from.fold && C.hands.x <= .55 && C.hands.x > 0) p.fold = { x: g.x, y: g.y, deg: g.r };
  p.left = p.fold ? null : handNow(-1, g); p.right = p.fold ? null : handNow(1, g);
  if (!P.gone) { const b = rig(p); back.push({ list: b.back, x: b.x, y: b.y }); front.push({ list: b.front, x: b.x, y: b.y }); flags.head = b.head; } else front.push({ list: (hatMemo ||= beanie(0, 0, L.s * .94, 5, penWidth())), x: g.x + L.W * .3, y: g.y - 1 });
  if (P.ledge || C.wall.x > .002 && !L.wide) { floorList.push({ list: below(), y: L.floor }, { list: floorLine(), y: L.floor }); }
  else if (C.sheet.x > L.vh || C.sheet.moving || L.wide) { floorList.push({ list: slabs(0, show.seed, C.slabs.x), x: L.x - w * L.vw, y: L.floor }); if (other && w) floorList.push({ list: slabs(1, other.desc.deckIso, other.desc.done), x: L.x + (dir - w) * L.vw, y: L.floor }); }
  paint(LAYERS.behind, back); paint(LAYERS.floor, floorList); paint(LAYERS.infront, front);
  // the cards in his hands
  const far = Math.abs(w) >= .5 && other, showing = far ? other.cards : deck, hiding = far ? deck : other?.cards || [], flip = C.turn.x > .5;
  showing.forEach((card, i) => {
    const d = card.depth.x, step = Math.min(1, d);
    if (show.place?.(card, i, g)) return;
    if (i === 0) card.turnOver(flip);
    if (i && (flip || (card.strip && i > 1))) return hide(card);
    const y = i === 0 ? g.y : C.y.x - C.hop.x;
    set(card, g.x + d * 6 * g.sx, y + (card.strip ? step * 27 * L.k * g.sy + Math.max(0, d - 1) * 6 : 0) + (card.strip ? 0 : 0), g.r * (i ? .5 : 1), g.sx, i === 0 ? g.sy : 1, 9 - i);
  });
  hiding.forEach(hide);
  showing[0]?.progress(far ? other.desc.mark : C.mark.x); showing[0]?.write();
  if (show.lift) { const y = show.lift.y.x; set(show.lift.card, g.x, y, 0, 1, tip(y), 20); }
  show.loose = show.loose.filter(f => { const y = f.y.x; if (!f.y.moving) { f.card.el.remove(); f.done?.(); return false; } set(f.card, L.x, y, f.r.x, 1, Math.max(.02, Math.min(1, (f.to - y) / L.H)), 21); return true; });
  show.drawWall?.(g); show.drawSheet?.();
  if (Math.abs(w) === 1 && !C.walk.moving) after(0, () => show.landed?.());
}
onDraw(draw);

// ---------- cards coming and going ----------
let onTap = () => {}; export const setTap = fn => (onTap = fn);
function fresh(spec, depth, first) { const c = new Card(spec, L.W, L.H); c.depth = value(depth); c.off = true; c.el.style.visibility = 'hidden'; c.el.inert = !first; el.cards.append(c.el); c.tap.addEventListener('click', e => { if (e.detail === 0) onTap(c); }); return c; } // fingers go through drag()
const wipe = list => list.forEach(c => c.el.remove());
const wants = desc => desc.deck.slice(desc.i, desc.i + 3);
export const makeDeck = desc => wants(desc).map((spec, i) => strip(fresh(spec, i, !i), desc, i));
function strip(c, desc, i) { const on = desc.strip && i > 0; c.strip = !!desc.strip; c.el.inert = i > 0; c.setStrip(on && i === 1 ? desc.strip : ''); return c; }

function sync(desc) {
  const next = wants(desc).map((spec, i) => { let c = show.deck.find(c => c.spec.key === spec.key); if (!c) c = fresh(spec, i + .8, false); c.update(spec, L.W, L.H); strip(c, desc, i); c.depth.to(i, { duration: 340, bounce: .08 }); return c; });
  wipe(show.deck.filter(c => !next.includes(c))); show.deck = next; redraw();
}
// how: set (at once), tick (same cards, new minute), drop (let go of the first), pick (take the last one back)
export function put(desc, how = 'set') {
  const old = show.desc; show.desc = desc;
  if (how === 'drop' && show.deck[0]) {
    const card = show.deck.shift(), to = slabTop(C.slabs.target), y = value(cardY()), far = Math.max(40, to - y.x);
    card.el.inert = true; if (old?.live) card.progress(1, true);
    y.to(to, { duration: 330 + far * .35, velocity: Math.max(260, C.pull.v), bounce: 0 }); const r = value(C.r.x).to((random(card.spec.key, 9) - .5) * 3, { duration: 160 }); r.to(0, { duration: 200, delay: 170 });
    show.loose.push({ card, y, r, to }); regrip(0, .9); C.pull.set(0); C.slabs.to(desc.done, { duration: 60, delay: 300 }); after(290, () => buzz(6));
    sync(desc);
  } else if (how === 'pick') {
    const l = show.lift || { card: fresh(desc.deck[desc.i], 0, true), y: value(slabTop(C.slabs.target)) }; show.lift = null;
    l.card.depth = value(0); show.deck.unshift(l.card); C.slabs.to(desc.done, { duration: 90 }); regrip(0, .9); sync(desc); C.pull.set(l.y.x - C.y.x).to(0, { duration: 420, bounce: .1, velocity: l.y.v });
  } else if (how === 'tick' && show.deck.length) { sync(desc); C.slabs.to(desc.done, { duration: 200 }); }
  else { wipe(show.deck); show.deck = makeDeck(desc); C.slabs.set(desc.done); show.seed = desc.deckIso + (desc.live ? desc.S.iso : ''); }
  return old;
}
export function liftLast(desc) { const card = fresh(desc.deck[desc.i], 0, true); return (show.lift = { card, y: value(slabTop(C.slabs.x)) }); }
export function letLiftFall() { const l = show.lift; if (!l) return; show.lift = null; const to = slabTop(C.slabs.target); l.y.to(to, { duration: 320 }); show.loose.push({ card: l.card, y: l.y, r: value(0), to }); }
export function prepare(desc) { if (show.other?.desc.iso === desc?.iso) return; if (show.other) wipe(show.other.cards); show.other = desc ? { desc, cards: makeDeck(desc) } : null; }
// He has walked to another day. That day is now the one on stage; `w` is how far he still has to go.
export function arrive(w = 0) { const o = show.other; if (!o) return; const old = { desc: show.desc, cards: show.deck }; show.deck = o.cards; show.desc = o.desc; show.other = w ? old : null; if (!w) wipe(old.cards); C.slabs.set(show.desc.done); C.mark.set(show.desc.mark); C.sky.set(show.desc.sky); show.seed = show.desc.deckIso; C.walk.set(w); }
export function refit() { measureStage(); for (const c of [...show.deck, ...(show.other?.cards || [])]) c.update(c.spec, L.W, L.H); redraw(); }
