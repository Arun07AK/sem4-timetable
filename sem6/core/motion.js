// Movement for every design: springs with a closed-form answer, one clock, one frame loop.
//
// A value is a plan, not a loop. Ask it where it is at any moment and it knows, along with its speed, so
// anything can be caught halfway and sent somewhere else without a seam, and an opening can be replayed,
// slowed down or held on one frame.
//
// Times are milliseconds. Speeds are units a second. A spring is { duration, bounce }: duration is how long it
// feels (not when it ends), bounce runs from -1 (heavy) through 0 (no overshoot) to 1 (rings for ever).

// ---------- spring maths ----------
const shape = ({ duration = 500, bounce = 0 } = {}) => ({ w: 2000 * Math.PI / Math.max(duration, 1), z: bounce >= 0 ? 1 - bounce : 1 / (1 + Math.max(bounce, -.95)) });
// d: distance from the target, v: speed, s: seconds since. Returns [distance, speed].
export function solve({ w, z }, d, v, s) {
  if (s <= 0) return [d, v];
  if (Math.abs(z - 1) < 1e-4) { const e = Math.exp(-w * s), k = v + w * d; return [(d + k * s) * e, (v - w * k * s) * e]; }
  if (z < 1) {
    const r = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * s), c = Math.cos(r * s), n = Math.sin(r * s), k = (v + z * w * d) / r;
    return [e * (d * c + k * n), e * (v * c - (z * w * k + r * d) * n)];
  }
  const q = w * Math.sqrt(z * z - 1), a = -z * w + q, b = -z * w - q, A = (v - b * d) / (a - b), B = d - A, ea = Math.exp(a * s), eb = Math.exp(b * s);
  return [A * ea + B * eb, A * a * ea + B * b * eb];
}
// Seconds until nobody could see it move: the energy left is worth less than `eps` of distance.
export function settleTime(sp, d, v, eps) {
  const left = s => { const [x, u] = solve(sp, d, v, s); return Math.hypot(x, u / sp.w) > eps; };
  if (!left(0)) return 0;
  let hi = .05; while (left(hi) && hi < 20) hi *= 1.6;
  let lo = hi / 1.6; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (left(m)) lo = m; else hi = m; }
  return hi;
}

// ---------- the clock and the frame loop ----------
let t = 0, last = 0, pace = 1, held = false, raf = 0, nap = 0, step = 1000 / 60, dirty = true;
const values = new Set(), layers = new Set(), drawers = new Set();
let timers = [];
export const time = () => t;
const idleSoon = () => ![...values].some(v => v.end > t);
function draw() { dirty = false; for (const fn of drawers) fn(t); for (const l of layers) l.paint(); }
function fire(until) {
  for (;;) {
    const due = timers.filter(x => x.at <= until).sort((a, b) => a.at - b.at || a.n - b.n)[0];
    if (!due) break;
    timers.splice(timers.indexOf(due), 1); t = Math.max(t, due.at); due.fn();
  }
  t = Math.max(t, until);
}
function tick(now) {
  raf = 0;
  if (held) { draw(); return; }
  // Waking up: move on the very first frame instead of showing the start twice. After a hitch, carry on from where
  // the eye last saw things instead of jumping ahead.
  const gap = last ? now - last : step;
  if (last && gap > 4 && gap < 40) step += (gap - step) * .1;
  last = now;
  fire(t + Math.min(gap, 48) * pace);
  draw();
  if (!idleSoon()) raf ||= requestAnimationFrame(tick); // Something in fire() or draw() may have asked already.
  else {
    last = 0;
    values.clear();
    if (dirty) wake(); else if (timers.length) doze();
  }
}
function doze() { clearTimeout(nap); const next = Math.min(...timers.map(x => x.at)); nap = setTimeout(wake, Math.max(0, (next - t) / pace - step)); napFrom = performance.now(); }
let napFrom = 0, count = 0;
function wake() {
  if (nap) { clearTimeout(nap); nap = 0; if (napFrom && !held) t += Math.max(0, (performance.now() - napFrom - step) * pace); napFrom = 0; }
  raf ||= requestAnimationFrame(tick);
}
// Draw once more, even if nothing is moving (new data, a resize).
export function redraw() { dirty = true; wake(); }
// fn runs once a frame, only while something moves or after redraw(). Read values inside it, write to the screen
// inside it, and never measure the page inside it. Returns a function that removes it.
export function onDraw(fn) { drawers.add(fn); redraw(); return () => drawers.delete(fn); }
// A delay on the same clock as the springs. Returns a cancel function.
export function after(ms, fn) { const x = { at: t + ms, fn, n: count++ }; timers.push(x); wake(); return () => { timers = timers.filter(y => y !== x); }; }

const reduce = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

// ---------- a value ----------
// const x = value(0);  x.to(200, { duration: 420, bounce: .12 });  x.x, x.v
export class Value {
  constructor(x, eps = .01) { this.eps = eps; this.plan = [{ at: -1e9, d: 0, v: 0, target: x, sp: null }]; this.end = -1; }
  state(when = t) {
    let i = this.plan.length - 1; while (i > 0 && this.plan[i].at > when) i--;
    const p = this.plan[i]; if (!p.sp || when >= p.end) return [p.target, 0]; // at the end it stands exactly on the target, so type stays sharp
    const [d, v] = solve(p.sp, p.d, p.v, (when - p.at) / 1000); return [p.target + d, v];
  }
  get x() { return this.state()[0]; }
  get v() { return this.state()[1]; }
  get target() { return this.plan[this.plan.length - 1].target; }
  get moving() { return this.end > t; }
  // opts: { duration, bounce, delay, velocity (defaults to the speed it already has), always (move even with reduced motion) }
  to(target, opts = {}, seen = t) {
    const at = t + (opts.delay || 0), [x, v] = at > t ? this.state(at) : this.state(seen);
    this.plan = this.plan.filter((p, i) => p.at < at && (i === 0 || p.at > t - 2e4));
    if (reduce.matches && !opts.always) { this.plan.push({ at, d: 0, v: 0, target, sp: null }); this.end = Math.max(at, t); }
    else {
      const sp = shape(opts), d = x - target, u = opts.velocity ?? v, end = at + 1000 * settleTime(sp, d, u, this.eps);
      this.plan.push({ at, d, v: u, target, sp, end }); this.end = end;
    }
    values.add(this); wake(); return this;
  }
  // Put it somewhere at once: under a finger, or before it has been seen.
  set(x) { this.plan = [{ at: -1e9, d: 0, v: 0, target: x, sp: null }]; this.end = -1; redraw(); return this; }
}
export const value = (x = 0, eps) => new Value(x, eps);

// ---------- a layer: an element moved by the graphics chip ----------
// const card = layer(el, { y: 40, opacity: 0 });  card.to({ y: 0, opacity: 1 }, { duration: 480 })
// Position, scale, rotation and opacity run as one browser animation, so they stay smooth while the page is busy and
// use all of a 120 Hz screen. Call .to() again at any time: it carries on from where the eye sees it, at the same speed.
// If a canvas has to stay locked to the element, pass { sync: true } and it is drawn in the frame loop instead.
const EPS = { x: .05, y: .05, rotate: .01, opacity: .003, scale: .0004, scaleX: .0004, scaleY: .0004 }, REST = { x: 0, y: 0, rotate: 0, opacity: 1, scale: 1, scaleX: 1, scaleY: 1 };
export class Layer {
  constructor(el, from = {}, { sync = false } = {}) { this.el = el; this.sync = sync; this.p = {}; for (const k in from) this.p[k] = new Value(from[k], EPS[k]); layers.add(this); this.paint(true); }
  css(when = t) {
    const g = k => (this.p[k] ? this.p[k].state(when)[0] : REST[k]), sx = g('scale') * g('scaleX'), sy = g('scale') * g('scaleY'), r = g('rotate');
    return { transform: `translate3d(${g('x').toFixed(3)}px,${g('y').toFixed(3)}px,0)${r ? ` rotate(${r.toFixed(4)}deg)` : ''}${sx !== 1 || sy !== 1 ? ` scale(${sx.toFixed(5)},${sy.toFixed(5)})` : ''}`, ...(this.p.opacity ? { opacity: Math.max(0, Math.min(1, g('opacity'))).toFixed(4) } : {}) };
  }
  get seen() { const a = this.anim; return a && a.currentTime !== null ? this.from + Number(a.currentTime) : t; }
  get end() { return Math.max(-1, ...Object.values(this.p).map(v => v.end)); }
  get(k) { return this.p[k] ? this.p[k].state(this.seen) : [REST[k], 0]; }
  to(props, opts = {}) {
    const seen = this.seen;
    for (const k in this.p) if (!(k in props) && this.p[k].end > t && seen !== t && this.p[k].plan.at(-1).at <= t) { const [x, v] = this.p[k].state(seen), q = this.p[k].plan.at(-1); this.p[k].plan = [{ ...q, at: t, d: x - q.target, v }]; }
    for (const k in props) { this.p[k] ||= new Value(REST[k], EPS[k]); this.p[k].to(props[k], k === 'opacity' ? { ...opts, bounce: Math.min(0, opts.bounce || 0), always: true } : opts, seen); }
    this.queue(); return this;
  }
  set(props) { for (const k in props) { this.p[k] ||= new Value(REST[k], EPS[k]); this.p[k].set(props[k]); } this.stop(); this.paint(true); return this; }
  stop() { this.anim?.cancel(); this.anim = null; }
  // Several .to() calls in one go become one animation.
  queue() { if (!this.queued) { this.queued = true; queueMicrotask(() => { this.queued = false; this.launch(); }); } }
  launch() {
    if (this.sync || held || !this.el.animate) { this.stop(); redraw(); return; }
    const end = this.end, span = end - t; if (span <= 0) { this.stop(); this.paint(true); return; }
    const n = Math.min(160, Math.max(2, Math.ceil(span / 14))), frames = Array.from({ length: n + 1 }, (_, i) => this.css(t + span * i / n));
    const old = this.anim; Object.assign(this.el.style, this.css(end), { willChange: 'transform, opacity' });
    this.from = t; const a = this.anim = this.el.animate(frames, { duration: span, easing: 'linear', fill: 'backwards' }); a.playbackRate = pace; old?.cancel();
    a.onfinish = () => { if (this.anim === a) { this.anim = null; this.el.style.willChange = ''; } };
  }
  paint(force) { if (this.anim && !held) return; if (force || this.end >= t || held || this.wasMoving) { Object.assign(this.el.style, this.css()); this.wasMoving = this.end >= t; } }
  remove() { this.stop(); layers.delete(this); }
}
export const layer = (el, from, opts) => new Layer(el, from, opts);

// ---------- hands ----------
// Where a flick would come to rest, the way a phone's own lists do it.
export const project = (x, v, rate = .998) => x + (v / 1000) * rate / (1 - rate);
// Past the end, things follow the finger less and less.
export const rubber = (over, size, c = .55) => Math.sign(over) * (1 - 1 / (Math.abs(over) * c / size + 1)) * size;
// Follows one finger. start(e) may return false to leave it alone. move and end get { x, y, dx, dy, vx, vy, e }.
// Set touch-action in CSS for the axis you take (touch-action: pan-y leaves vertical scrolling to the browser).
export function drag(el, { start, move, end, slop = 4 }) {
  let id = null, sx, sy, trail, going;
  const speed = (k, t) => { const n = trail.length, a = trail[0], b = trail[n - 1]; return n < 2 || b.t - a.t < 4 || t - b.t > 90 ? 0 : (b[k] - a[k]) / (b.t - a.t) * 1000; };
  const info = e => ({ x: e.clientX, y: e.clientY, dx: e.clientX - sx, dy: e.clientY - sy, vx: speed('x', e.timeStamp), vy: speed('y', e.timeStamp), e, moved: going });
  const down = e => { if (id !== null || (e.pointerType === 'mouse' && e.button)) return; sx = e.clientX; sy = e.clientY; going = false; trail = [{ x: sx, y: sy, t: e.timeStamp }]; if (start?.(info(e)) === false) return; id = e.pointerId; };
  const go = e => {
    if (e.pointerId !== id) return; const now = e.timeStamp; trail.push({ x: e.clientX, y: e.clientY, t: now }); while (trail.length > 2 && now - trail[0].t > 70) trail.shift();
    if (!going) { if (Math.hypot(e.clientX - sx, e.clientY - sy) < slop) return; going = true; try { el.setPointerCapture(id); } catch { /* already gone */ } }
    move?.(info(e));
  };
  const up = e => { if (e.pointerId !== id) return; id = null; end?.({ ...info(e), cancelled: e.type === 'pointercancel' }); };
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', go); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  return () => { for (const [n, f] of [['pointerdown', down], ['pointermove', go], ['pointerup', up], ['pointercancel', up]]) el.removeEventListener(n, f); };
}

// ---------- openings ----------
// opening(play) runs play(visit) once at the start, visit being 'first' or 'return'. play must put everything in its
// starting place and then plan the movement, so that the gallery can replay it, slow it down and hold any frame.
// On a real phone 'first' happens once. ?visit=first|return, ?speed=.25 and ?hold=400 choose for a look.
const params = new URLSearchParams(typeof location === 'object' ? location.search : '');
let play = null, visit = null, foreign = [];
function restart() {
  for (const l of layers) l.stop();
  clearTimeout(nap); nap = 0; napFrom = 0; cancelAnimationFrame(raf); raf = 0; last = 0; timers = []; values.clear(); t = 0;
  play(visit);
}
// Animations written in CSS are held along with the rest.
const others = () => (foreign = document.getAnimations?.().filter(a => ![...layers].some(l => l.anim === a)) || []);
export function seek(ms) {
  if (!play) return;
  held = true; restart(); fire(ms); for (const l of layers) l.stop(); draw();
  for (const a of others()) { a.pause(); a.currentTime = ms; }
}
export function replay(which = visit, speed = 1) {
  if (!play) return; visit = which; pace = speed; held = false;
  for (const a of foreign) a.cancel(); foreign = [];
  restart(); wake(); tell();
}
export const openingLength = () => Math.max(0, ...[...values].map(v => v.end), ...timers.map(x => x.at));
const tell = () => { if (typeof window === 'object' && window.parent !== window) queueMicrotask(() => window.parent.postMessage({ tt: 'opening', visit, length: openingLength() }, '*')); };
export function opening(fn) {
  play = fn; const key = 'sem6-seen'; let seen = false;
  try { seen = !!localStorage.getItem(key); if (!params.has('s') && !params.has('at')) localStorage.setItem(key, '1'); } catch { /* private mode */ }
  visit = ['first', 'return'].includes(params.get('visit')) ? params.get('visit') : seen ? 'return' : 'first';
  pace = Number(params.get('speed')) || 1;
  if (params.has('hold')) seek(Number(params.get('hold'))); else { play(visit); wake(); }
  window.__opening = { seek, replay, length: openingLength, get visit() { return visit; } };
  tell();
}
if (typeof addEventListener === 'function') addEventListener('message', e => {
  const m = e.data; if (!m || !play) return;
  if (m.tt === 'replay') replay(m.visit || visit, m.speed || 1);
  if (m.tt === 'seek') { if (m.visit) visit = m.visit; seek(m.ms); }
});
