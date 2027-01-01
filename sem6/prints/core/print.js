// How a picture gets made, on the page and in the tests. The preview on the page and the file that is saved are the same canvas.
//
// prints/<id>/print.js exports one object:
//   { id, name, line,
//     sizes: { phone: [1290, 2796], wide: [2880, 1800] },          // pixels. Any shapes you design for; never one stretched into the other
//     editions: [{ id: 'light', name: 'Light', tone: '#e9e7e2' }], // tone: the colour a page should show around it
//     says: { ERM: 'Ethics' },                                  // optional: what this picture calls a subject, where that differs from the data's short code
//     type: { big: 'type/big.json', small: 'type/small.json' },    // made by tools/outline.py
//     art: ({ size, edition, week }) => ({ ml: 'art/ml.webp' }),   // optional pictures, loaded before drawing
//     draw(g, week, { W, H, size, edition, type, art }) {} }       // g is a 2D canvas context. Same input, same picture, every time
import { face } from './type.js';
export { weekOf, STUDENTS, at } from './week.js';

const kept = new Map(), once = (k, make) => { if (!kept.has(k)) kept.set(k, make().catch(e => { kept.delete(k); throw e; })); return kept.get(k); };
const letters = url => once(url, async () => { const r = await fetch(url); if (!r.ok) throw new Error(`Could not load ${url}`); return face(await r.json()); });
const picture = url => once(url, () => new Promise((ok, no) => { const i = new Image(); i.decoding = 'async'; i.onload = () => (i.decode ? i.decode().then(() => ok(i), () => ok(i)) : ok(i)); i.onerror = () => no(new Error(`Could not load ${url}`)); i.src = url; }));
const all = async (o, load) => Object.fromEntries(await Promise.all(Object.entries(o || {}).map(async ([k, u]) => [k, await load(u)])));

// base: where the files of this picture live, ending in a slash.
export async function make(def, week, { base, size = 'phone', edition = def.editions[0].id, canvas = document.createElement('canvas') }) {
  const [W, H] = def.sizes[size], [type, art] = await Promise.all([all(def.type, u => letters(base + u)), all(def.art?.({ size, edition, week }), u => picture(base + u))]);
  canvas.width = W; canvas.height = H; const g = canvas.getContext('2d', { alpha: false }); g.textRendering = 'geometricPrecision'; g.imageSmoothingQuality = 'high';
  def.draw(g, week, { W, H, size, edition, type, art }); return canvas;
}
export const blobOf = canvas => new Promise((ok, no) => canvas.toBlob(b => (b ? ok(b) : no(new Error('The picture could not be made'))), 'image/png'));
export const fileName = (def, week, size, edition) => `${week.section} ${week.term} ${def.name}${size === 'phone' ? '' : ` ${size}`}${def.editions.length > 1 ? ` ${edition}` : ''}.png`;
