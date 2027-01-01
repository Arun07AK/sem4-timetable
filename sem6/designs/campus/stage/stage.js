// createStage(canvas, { act, model, quality }): one canvas, one scene, one Bruno.
import { M, clamp } from './math.js';
import { Gl, lightView } from './gl.js';
import { Bruno } from './bruno.js';
import { STEP } from './motion.js';

const LEVELS = [{ dpr: 3, size: 1024, taps: [20, 40, 18] }, { dpr: 2, size: 1024, taps: [14, 28, 14] }, { dpr: 1.5, size: 512, taps: [10, 18, 8] }, { dpr: 1, size: 512, taps: [8, 12, 5] }];

export function createStage(canvas, { act, model, quality = 'auto', rate = 1, still = false, frame = null, onLost = () => {}, lean = null } = {}) {
  const gl = new Gl(canvas), bruno = new Bruno(gl, model), auto = quality === 'auto', ctx = { gl, bruno, rig: bruno.rig };
  let level = auto ? 0 : clamp(+quality || 0, 0, LEVELS.length - 1), cw = 0, ch = 0, t = 0, steps = 0, raf = 0, last = 0, running = false, dead = false, slow = 0, seen = 0, taps = [], view = null;
  // Springs begin where they want to be, not at zero.
  const begin = () => { act.start(ctx); act.sim.begin(); act.step(0, ctx); if (act.tails) { place(0, 1); act.tails.step(act.sim, bruno.rig); } act.sim.calm(); steps = 0; t = 0; };

  function size() {
    cw = canvas.clientWidth || canvas.width; ch = canvas.clientHeight || canvas.height; const L = LEVELS[level], d = Math.min(L.dpr, globalThis.devicePixelRatio || 1);
    const w = Math.round(cw * d), h = Math.round(ch * d); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } gl.size = L.size; gl.taps = L.taps;
    // The camera looks straight ahead and is shifted like a view camera, exactly as in the stills: the plane z = 0 lands on the picture by plain scaling.
    look();
  }
  // The camera may also be a function of the time; then the picture is framed anew for every drawing.
  function look() {
    const { eye: [ex, ey, ez], box } = typeof act.camera === 'function' ? act.camera(t) : act.camera, [x0, y0, x1, y1] = (frame || act.frame)(cw, ch, box);
    view = { m: M.mul(M.persp((x0 - ex) / ez, (x1 - ex) / ez, (y0 - ey) / ez, (y1 - ey) / ez, ez * .5, ez * 2.2), M.look([ex, ey, ez], [1, 0, 0], [0, 1, 0], [0, 0, 1])), eye: [ex, ey, ez], box: [x0, y0, x1, y1] };
  }
  // Time moves in fixed steps; what is drawn lies between the last two, so motion is smooth at any screen rate.
  function goTo(to) { const n = Math.ceil(to / STEP - 1e-6); while (steps < n) { const at = steps * STEP; while (taps.length && taps[0].t <= at) act.tap?.(at, taps.shift().at, ctx); act.sim.begin(); act.step(at, ctx); steps++; if (act.tails) { place(steps * STEP, 1); act.tails.step(act.sim, bruno.rig); } } t = to; }
  const place = (t, a) => { const r = bruno.rig; r.clear(); bruno.reset(); act.pose(ctx, t, a); if (act.tails) r.tails = () => act.tails.pose(act.sim, r, a); r.solve(); };
  function draw() {
    if (dead) return; const a = clamp(t / STEP - steps + 1); place(t, a); if (typeof act.camera === 'function') look(); act.after?.(ctx, t, a);
    const L = act.light(t), s = { view: view.m, eye: view.eye, light: { ...L.key, view: lightView(L.key.dir, L.key.centre, L.key.reach, L.key.deep) }, sky: L.sky, gain: L.gain, balls: [...bruno.balls(), ...(act.balls?.() || [])], solids: [...bruno.solids(), ...(act.solids?.() || [])], catchers: act.catchers?.() || [], plates: act.plates?.() || [], after: act.over, softScale: level > 1 ? .75 : 1 };
    gl.draw(s, cw, ch);
  }
  function tick(now) {
    if (!running) return; raf = requestAnimationFrame(tick); const dt = last ? (now - last) / 1000 : 0; last = now; if (document.hidden) return;
    if (auto && dt > 0 && dt < .5 && ++seen > 20) { slow = slow * .95 + (dt > .0245 ? .05 : 0); if (slow > .55 && level < LEVELS.length - 1) { level++; slow = seen = 0; size(); lighter(); } }
    goTo(t + Math.min(dt, .1) * rate); draw();
  }
  // lean: brings the light body. Asked for at the first sign of a slow phone, because that is the one saving nobody sees; he changes between two drawings.
  let asked = false; const lighter = () => { if (!lean || asked) return; asked = true; lean().then(m => { if (!dead) bruno.wear(m); }).catch(() => {}); };
  const lost = e => { e.preventDefault(); stage.pause(); dead = true; onLost(); }; canvas.addEventListener('webglcontextlost', lost);
  const watch = new ResizeObserver(() => { if (canvas.clientWidth !== cw || canvas.clientHeight !== ch) { size(); draw(); } }); watch.observe(canvas);
  const stage = {
    act, bruno, gl, lighter, get time() { return t; }, get level() { return level; }, get view() { return view; }, draw,
    resume() { if (running || dead || still) return; running = true; last = 0; raf = requestAnimationFrame(tick); },
    pause() { running = false; cancelAnimationFrame(raf); },
    // Show exactly this moment. Going back replays from the start, so it is always the same picture. log: taps to replay, [{ t, at }]
    seek(to, log = null) { if (to < t || log) { begin(); taps = log ? log.map(x => ({ ...x })) : []; } goTo(to); draw(); },
    tap(x, y) { if (!still) taps.push({ t, at: [x, y] }); },
    rate(r) { rate = r; },
    // Change the performance without loading anything again.
    play(next) { act = next; stage.act = act; taps = []; begin(); size(); draw(); },
    // One composed picture: the moment the act calls its rest.
    poster(type = 'image/webp') { stage.pause(); stage.seek(act.rest || 0, []); draw(); return new Promise(ok => canvas.toBlob(ok, type, .92)); },
    destroy() { stage.pause(); watch.disconnect(); canvas.removeEventListener('webglcontextlost', lost); gl.destroy(); dead = true; },
  };
  begin(); size(); goTo(act.still ?? 0); draw(); return stage;
}
