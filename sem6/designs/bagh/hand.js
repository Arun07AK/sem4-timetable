// One finger moves between days and steps back from the cloth. Two fingers pinch. Nothing here knows what a class is.
export function gestures(el, h) {
  const fingers = new Map(); let sx, sy, since = 0, axis = null, trail = [], started = null, pinch = null, last = null;
  const speed = k => { const a = trail[0], b = trail.at(-1); return trail.length < 2 || b.t - a.t < 4 || performance.now() - b.t > 90 ? 0 : (b[k] - a[k]) / (b.t - a.t) * 1000; };
  const note = e => { const t = performance.now(); trail.push({ x: e.clientX, y: e.clientY, t }); while (trail.length > 2 && t - trail[0].t > 70) trail.shift(); };
  const gap = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  // Which way this movement leads, and how far along it the finger is.
  function plan(dx, dy) {
    if (axis === 'x') { const way = dx < 0 ? 1 : -1, step = h.turnTo(way); return step ? { ...step, f: Math.abs(dx) / h.W } : { f: Math.abs(dx) / h.W, edge: way }; }
    const step = h.stepBack(dy < 0 ? 1 : -1); return step ? { ...step, f: Math.abs(dy) / (h.H * .4) } : { f: Math.abs(dy) / h.H, edge: 0 };
  }
  el.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button || e.target.closest('input')) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) { if (axis === 'touch') h.touch(null); pinch = { gap: gap() }; axis = 'pinch'; trail = []; return; }
    if (fingers.size > 2) return;
    [sx, sy] = [e.clientX, e.clientY]; since = performance.now(); axis = null; trail = []; started = e.target; note(e); last = null;
    if (!e.target.closest('button') && h.grab(sx, sy)) { axis = 'touch'; el.setPointerCapture(e.pointerId); }
  });
  el.addEventListener('pointermove', e => {
    if (!fingers.has(e.pointerId)) { if (e.pointerType === 'mouse') h.hover(e.clientX, e.clientY); return; }
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (axis === 'pinch') { if (fingers.size < 2) return; const r = gap() / pinch.gap, step = h.stepBack(r < 1 ? 1 : -1); last = step && { ...step, f: Math.min(1, Math.abs(Math.log2(r)) * 1.3) }; if (last) h.between(last); return; }
    note(e); const dx = e.clientX - sx, dy = e.clientY - sy;
    if (axis === 'touch') { h.touch(e.clientX, e.clientY); return; }
    if (!axis) { if (Math.hypot(dx, dy) < 7) return; if (h.wide) { axis = 'none'; return; } axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; try { el.setPointerCapture(e.pointerId); } catch { /* gone */ } sx += Math.sign(dx) * Math.min(7, Math.abs(dx)) * (axis === 'x'); sy += Math.sign(dy) * Math.min(7, Math.abs(dy)) * (axis === 'y'); }
    if (axis === 'none') return;
    last = plan(e.clientX - sx, e.clientY - sy); h.between(last);
  });
  const up = e => {
    if (!fingers.delete(e.pointerId)) return;
    if (axis === 'pinch') { if (fingers.size) return; finish(last ? last.f > .4 : false, 0); return; }
    if (axis === 'touch') { // a flick across the cloth is a flick; anything slower was reading it
      const dx = e.clientX - sx, dy = e.clientY - sy, far = Math.max(Math.abs(dx), Math.abs(dy)), quick = performance.now() - since < 320 && far > 44 && e.type === 'pointerup' && e.pointerType !== 'mouse';
      axis = null; h.lift(e.type === 'pointerup' && !quick); if (quick) Math.abs(dx) > Math.abs(dy) ? h.flick(dx < 0 ? 1 : -1, 0) : h.flick(0, dy < 0 ? 1 : -1); return;
    }
    if (axis === 'x' || axis === 'y') {
      const v = axis === 'x' ? speed('x') : speed('y'), dir = axis === 'x' ? Math.sign(e.clientX - sx) : Math.sign(e.clientY - sy), rate = v * dir / (axis === 'x' ? h.W : h.H * .4);
      finish(last && !('edge' in last) && e.type !== 'pointercancel' && last.f + rate * .16 > .42, rate);
    } else if (!axis && e.type === 'pointerup' && !started?.closest('button')) h.tap(e.clientX, e.clientY);
    axis = null;
  };
  function finish(done, rate) { axis = null; h.release(done ? last : null, rate); last = null; }
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', e => e.pointerType === 'mouse' && h.hover(null));
}
