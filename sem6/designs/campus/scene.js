// Things standing in one scene. Every layer knows its box in scene units (Bruno is 1 tall, the floor is 0), so the page only chooses how large
// a unit is and where the scene's edges go; the style sheets do both. world.json lists the layers; tools/world.py writes it.
import art from './world.json';
import { v, files } from './public/stage/files.json'; // which build of the stage this page belongs to
import { come, twice } from './twice.js';

export { art };
export const WIDE = matchMedia('(min-width: 1000px) and (min-height: 560px)');
export const stood = l => (l?.wide && WIDE.matches ? { ...l, ...l.wide } : l);
export const box = (tag, cls) => Object.assign(document.createElement(tag), { className: cls });
export const idle = fn => { const f = () => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 2500 }) : setTimeout(fn, 600)); document.readyState === 'complete' ? f() : addEventListener('load', f, { once: true }); };

// i.here: ready to be seen, at the latest after a second try. What never comes is taken away.
export function put(l, cls, large = innerWidth * devicePixelRatio > 1300) {
  l = stood(l); const i = new Image(); i.alt = ''; i.decoding = 'async'; i.className = `l ${cls}`; i.dataset.name = l.name || ''; if (l.shadow) i.dataset.shadow = '';
  ['--x0', '--z0', '--x1', '--z1'].forEach((k, n) => i.style.setProperty(k, l.box[n])); if (l.big) i.dataset.big = l.big; i.src = l.big && large ? l.big : l.src;
  i.here = come(i); i.here.catch(() => i.remove()); return i;
}
// Bruno and his shadow sit in a box of their own, so they can leave together. No shadow is seen before the thing that throws it has arrived.
export function scene(layers, cls, large) {
  const him = box('div', 'him'), out = []; for (const l of layers || []) { const i = put(l, cls, large); if (l.name === 'bruno') him.append(i); else out.push(i); }
  // A shadow comes after what casts it and what it falls on: the building's falls on the sun behind it.
  const made = out.filter(i => !('shadow' in i.dataset)), ready = names => Promise.all(made.filter(i => names.includes(i.dataset.name)).map(i => i.here));
  for (const s of out) if ('shadow' in s.dataset) { s.hidden = true; ready(s.dataset.name === 'campus' ? ['campus', 'sun'] : [s.dataset.name]).then(() => { s.hidden = false; }, () => s.remove()); }
  return [...out, him];
}

// ---------- the living Bruno ----------
// He and his code are 220 KB, so he is only fetched where somebody is about to look at him, never just because the page was opened.
export const lively = still => !still && art.stage !== 0 && 'WebGL2RenderingContext' in window && !navigator.connection?.saveData;
const at = n => new URL(`stage/${n}`, document.baseURI).href; let code = null;
// Takes the place of the still when he is ready. failed: called when the first try did not work. Resolves to null if there is no graphics or no signal: the still stays.
export async function alive(name, el, { hold, failed, ...o } = {}) {
  const still = el.querySelector('.him');
  const wake = async again => {
    const pad = box('div', `actor ${name}`);
    try {
      const m = await (code ||= import(at(`stage.js?v=${v}${again ? '&again' : ''}`))); el.append(pad);
      const b = await m.mount(pad, { scene: name, base: at(''), still, ...o, ...(typeof o.perch === 'function' ? { perch: o.perch(pad, still) } : {}) }); if (hold) b.pause(); await b.ready;
      const own = files.map(f => `stage/${f}?v=${v}`); store('campus-stage', own, own); return b;
    } catch (e) { code = null; pad.remove(); if (!again) failed?.(); throw e; }
  };
  const b = await twice(wake).catch(() => null), hi = el.parentElement.querySelector('.hello'); if (b && hi) { hi.hidden = false; hi.onclick = () => b.tap(); } return b;
}

// ---------- kept for days without signal ----------
// Every address carries its version, because what is kept is used first; what this version of the page does not know any more is thrown away.
async function store(name, known, now) { try { const c = await caches.open(name), full = f => new URL(f, document.baseURI).href, all = new Set(known.map(full)), have = new Set((await c.keys()).map(r => r.url)); for (const u of have) if (!all.has(u)) await c.delete(u); for (const u of now.map(full)) if (!have.has(u)) await c.add(u); } catch { /* private window */ } }
const pictures = () => [...(art.morning || []), ...(art.terrace || []), ...Object.values(art.codes || {})].flatMap(l => [l.src, l.big, l.wide?.src, l.wide?.big]).filter(Boolean);
export const keep = () => idle(() => store('campus-world', pictures(), [...document.querySelectorAll('img.l')].map(i => i.src)));
