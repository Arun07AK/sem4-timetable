// The shelf of pictures a page can offer. The list is made by build.mjs from prints/shelf.json and the folders themselves.
// The preview a page shows is the file itself: one PNG, put in an <img>. So what is seen is what is saved, and on any phone,
// in any app, holding a finger on it saves it too.
import { shelf } from 'prints';
import { make, weekOf, blobOf, fileName } from './print.js';
export { shelf }; // [{ id, name, line, sizes: { phone: [w, h], wide: [w, h] }, editions: [{ id, name, tone }], base, module }]

const at = p => new URL(p, document.baseURI).href, open = new Map(), made = new Map(), KEEP = 8;
const load = s => { if (!open.has(s.id)) open.set(s.id, import(at(s.module)).then(m => m.default).catch(e => { open.delete(s.id); throw e; })); return open.get(s.id); };

// who: { section, PE, GE }. Resolves to { file, url, width, height }. Asking twice for the same picture gives the same file.
// Pictures are drawn one after another, so a shelf of previews never fights the page for the processor.
let line = Promise.resolve();
export function picture({ id, who, size = 'phone', edition, site = '', rooms }) {
  const s = shelf.find(x => x.id === id), ed = s.editions.some(e => e.id === edition) ? edition : s.editions[0].id, key = JSON.stringify([id, who.section, who.PE, who.GE, size, ed, site, rooms]);
  if (made.has(key)) { const hit = made.get(key); made.delete(key); made.set(key, hit); return hit; }
  const job = line.then(async () => {
    const def = await load(s), week = weekOf(who, { site, rooms }), canvas = await make(def, week, { base: at(s.base), size, edition: ed }), blob = await blobOf(canvas), { width, height } = canvas;
    canvas.width = canvas.height = 0; // iPhones keep very little memory for canvases; give it back at once
    const file = new File([blob], fileName(def, week, size, ed), { type: 'image/png' }); return { id, size, edition: ed, file, url: URL.createObjectURL(file), width, height };
  });
  line = job.catch(() => {}); made.set(key, job); job.catch(() => made.delete(key));
  // Only addresses nobody has used for a while are let go. Keep a picture on screen by asking for it again.
  for (const [k, old] of [...made].slice(0, Math.max(0, made.size - KEEP))) { made.delete(k); old.then(p => URL.revokeObjectURL(p.url), () => {}); }
  return job;
}

const ua = navigator.userAgent, apple = /iP(hone|ad|od)/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1), inside = /; wv\)|FBA[NV]|Instagram|Line\//.test(ua);
const share = async (file, text) => { if (!navigator.canShare?.({ files: [file] })) return null; try { await navigator.share({ files: [file], ...(text ? { text } : {}) }); return 'shared'; } catch (e) { return e.name === 'AbortError' ? 'cancelled' : null; } };
// Call these straight from the tap, with a picture that is already made: a browser only opens its share sheet during a tap.
// save: 'saved' (it is in the downloads, and in the gallery on Android), 'shared' (an iPhone's sheet, where "Save Image" is),
//       'cancelled', or 'hold' (this app cannot save files: say "Hold the picture to save it").
export async function save(p) {
  if (apple) { const r = await share(p.file); if (r) return r; }
  if (inside) return 'hold';
  const a = Object.assign(document.createElement('a'), { href: p.url, download: p.file.name }); document.body.append(a); a.click(); a.remove(); return 'saved';
}
export const canSend = () => !!navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] });
export const send = (p, text) => share(p.file, text);
