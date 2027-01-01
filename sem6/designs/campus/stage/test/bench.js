import { createStage } from '../stage.js';
import { standin } from './standin.js';
import * as acts from './acts.js';
const q = new URLSearchParams(location.search), box = document.getElementById('b'); box.style.cssText += `width:${q.get('w') || 390}px;height:${q.get('h') || 130}px`;
try {
  const name = q.get('act') || 'terrace', model = q.has('standin') ? standin() : await acts.model().catch(e => (console.log('stand-in: ' + e.message), standin()));
  const act = await acts.make(name, q); box.style.background = acts.ground(name);
  const c = document.createElement('canvas'); box.append(c); if (q.has('sil')) { act.plates = act.catchers = () => []; c.style.filter = 'brightness(0)'; box.style.background = '#fff'; if (q.get('sil') === 'bare') act.solids = () => []; }
  const t0 = performance.now(); const stage = createStage(c, { act, model, quality: q.get('q') || 'auto' }); window.cost = Math.round(performance.now() - t0);
  const [x0, y0, x1, y1] = stage.view.box, k = (+q.get('w') || 390) / (x1 - x0);
  for (const u of q.has('bare') || q.has('sil') ? [] : acts.under(name)) { const i = new Image(), [a, b, c2, d] = u.box; i.src = u.src; i.style.cssText = `inset:auto;left:${(a - x0) * k}px;bottom:${(b - y0) * k}px;width:${(c2 - a) * k}px;height:${(d - b) * k}px`; await i.decode().then(() => box.insertBefore(i, c), () => {}); }
  if (q.has('run')) stage.resume(); addEventListener('click', e => stage.tap(e.offsetX, e.offsetY));
  window.stage = stage;
} catch (e) { window.failed = true; console.error(e.stack || e); }
