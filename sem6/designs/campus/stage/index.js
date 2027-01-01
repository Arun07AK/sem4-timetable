// What the page loads once the week is on screen: one call puts a living Bruno over a still scene.
//   const b = await mount(el, { scene: 'opening' | 'terrace', visit: 'first' | 'return', base, still, batch, days, campus, today, keys, onKey, onLight })
//   days(): five days, each a list of { start, end, lab } in minutes (or { blocks: [...] }), printed on the sheet he folds.   campus: the picture he flies behind, { src, box } in scene units.
//   frame: [x0, z0, x1], the piece of the scene the element shows.   perch: [dx, dz], where he comes to rest, seen from his usual place.
// It returns { ready, batch(code), tap(x, y), pause(), resume(), remove() }. If anything is missing the stills simply stay.
import { createStage } from './stage.js';
import { load } from './load.js';
import { terrace } from './act/terrace.js';
import { flight } from './act/flight.js';
import { sun } from './act/sun.js';
import { keys } from './act/keys.js';
import { person } from './act/person.js';
import { sheet } from './props.js';

export const ACTS = { flight, terrace, sun, keys }, OPENING = 'flight';
const V = new URL(import.meta.url).search, dayNumber = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
let model = null, slim = null; // both scenes share one body, and the light one for weak phones
export const picture = async p => { if (!p) return null; const img = p instanceof Element ? p : Object.assign(new Image(), { src: p.src }); await img.decode(); return { img, box: p.box, z: p.z ?? -.02 }; };

export async function mount(el, o = {}) {
  const name = o.act || (o.scene === 'terrace' ? 'terrace' : OPENING), base = o.base || new URL('.', import.meta.url), quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.createElement('canvas'), still = o.still || null; let stage = null, gone = false, near = false, wanted = true, live;
  canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'position:absolute;left:0;bottom:0;width:100%;height:100%;pointer-events:none;opacity:0';
  const flow = () => { if (stage) wanted && near && !document.hidden && !gone ? stage.resume() : stage.pause(); };
  const eye = new IntersectionObserver(e => { near = e.at(-1).isIntersecting; flow(); }, { rootMargin: '40px' });
  const remove = () => { if (gone) return; gone = true; eye.disconnect(); document.removeEventListener('visibilitychange', flow); stage?.destroy(); canvas.remove(); if (still) still.style.visibility = ''; };
  const printed = () => { const d = o.days?.(o.batch); return d ? sheet(d.map(x => (x?.blocks || x || []).map(b => [b.start, b.end, b.lab]))) : null; };
  const ready = (async () => {
    const [m, campus] = await Promise.all([(model ||= load(new URL('bruno.bin' + V, base)).catch(e => { model = null; throw e; })), picture(o.campus).catch(() => null)]); if (gone) return;
    const act = ACTS[name]({ seed: o.seed ?? dayNumber() % 9973, quick: o.visit === 'return', print: printed(), scenery: campus ? [campus] : [], today: o.today, keys: o.keys, onKey: o.onKey, onLight: o.onLight, last: o.last, perch: o.perch });
const foot = act.foot?.() || 0, [x0, z0, x1] = o.frame || act.camera.box; // he may leave the strip for a moment, so the canvas reaches further up than the strip
    const low = act.low || 0;
    if (act.top) canvas.style.cssText += `;height:auto;min-height:100%;aspect-ratio:${x1 - x0}/${act.top - z0 + low};margin-bottom:${-low / (x1 - x0) * 100}%`; else canvas.style.cssText += `;height:calc(${100 + (act.headroom || 0) * 100}% + ${foot}px);bottom:${-foot}px`;
    el.append(canvas); stage = createStage(canvas, { act, model: m, quality: o.quality ?? 'auto', still: quiet, rate: o.rate ?? 1, frame: o.frame || act.top ? (w, h) => [x0, z0 - low, x1, z0 - low + h * (x1 - x0) / w] : null, onLost: remove, lean: () => (slim ||= load(new URL('bruno-small.bin' + V, base)).catch(e => { slim = null; throw e; })) }); live = act;
    if (quiet) stage.seek(act.rest || 0); canvas.style.opacity = 1; if (still) still.style.visibility = 'hidden'; eye.observe(canvas); document.addEventListener('visibilitychange', flow);
  })().catch(e => { remove(); throw e; });
  return {
    ready, canvas, get stage() { return stage; }, remove, tap(x, y) { stage?.tap(x, y); }, pause() { wanted = false; flow(); }, resume() { wanted = true; flow(); },
    batch(code = o.batch) { o.batch = code; const p = printed(); if (p) live?.print?.(p); },
  };
}
export { createStage, load, sheet, person };
