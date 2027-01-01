// Makes the real picture the way a student gets it: in a browser, from the real data, by pressing a download link. Then looks at it
// the way a student does.
//
//   node tools/print.mjs <id> --out <folder> [--who usual,dense,long,home,undecided,odd] [--size phone,wide] [--edition light,dark]
//                        [--views] [--crop x,y,w,h] [--module path/to/print.js]
//
// For each combination it saves   <who>-<size>-<edition>.png   the downloaded file itself
// --views adds   …-gallery.png   the picture as it sits in a phone's gallery, 390x844 points at 2x, nothing zoomed
//                …-bare.png      the same at 1x: harder than any real phone. If it reads here it reads anywhere
//                …-whatsapp.jpg  after WhatsApp's ordinary compression (1600 px on the long side, JPEG)
//                …-thumb.png     a gallery thumbnail, 130 px wide
// --crop   adds …-crop.png, that part of the file at full size.  --module draws a rough that is not in prints/<id>/ yet.
// --sheet  puts all gallery views on one page, sheet.png.
// It fails loudly when a letter is missing from a font, a class, room or time is not in the picture, words leave the picture or print
// over each other, and it tells you the smallest text in points on a phone. Nothing is written to dist/, so runs never collide.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { resolve, join, normalize, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { build } from 'esbuild';
const { chromium } = createRequire('/')('playwright'), root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true; };
const id = args[0]; if (!id || id.startsWith('--')) { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).join('\n')); process.exit(0); }
const mod = resolve(opt('module', join(root, 'prints', id, 'print.js'))), home = dirname(mod), out = resolve(String(opt('out', `/tmp/print-${id}`))); mkdirSync(out, { recursive: true });
const js = (await build({ stdin: { contents: `import def from ${JSON.stringify(mod)}; import { make, weekOf, STUDENTS, blobOf, fileName } from ${JSON.stringify(join(root, 'prints/core/print.js'))}; window.P = { def, make, weekOf, STUDENTS, blobOf, fileName };`, resolveDir: root }, bundle: true, write: false, format: 'iife', loader: { '.glsl': 'text' } })).outputFiles[0].text;
const TYPES = { '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const server = createServer((q, r) => { const p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><meta charset=utf-8><script src=/app.js></script>'); if (p === '/app.js') return r.writeHead(200, { 'content-type': 'text/javascript' }).end(js); const f = join(home, normalize(p.replace(/^\/art\//, '/'))); if (p.startsWith('/art/') && existsSync(f) && statSync(f).isFile()) return r.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }).end(readFileSync(f)); r.writeHead(404).end(); });
await new Promise(ok => server.listen(0, ok)); const url = `http://localhost:${server.address().port}/`;
const b = await chromium.launch(); let page, turn = 0, bad = 0; const say = (w, t) => { bad++; console.log(`  PROBLEM ${w}: ${t}`); };
// Chrome stops a page that downloads more than ten files by itself, so every eighth picture gets a fresh one.
const fresh = async () => { await page?.context().close(); page = await (await b.newContext({ acceptDownloads: true })).newPage(); page.on('pageerror', e => say('page', e.stack.split('\n').slice(0, 3).join(' '))); await page.goto(url); };
await fresh();
const has = await page.evaluate(() => P.def && ({ sizes: P.def.sizes, editions: P.def.editions.map(e => e.id), students: Object.keys(P.STUDENTS) })); const made = [];
const pick = (k, all) => (opt(k) && opt(k) !== true ? String(opt(k)).split(',') : all);
for (const who of pick('who', ['usual'])) for (const size of pick('size', Object.keys(has.sizes))) for (const edition of pick('edition', has.editions)) {
  if (turn++ && turn % 8 === 1) await fresh();
  const name = `${who}-${size}-${edition}`, wait = page.waitForEvent('download', { timeout: 50000 });
  const found = page.evaluate(async ({ who, size, edition }) => {
    const words = [], miss = new Set(), s = P.STUDENTS[who], week = P.weekOf(s.who, { rooms: s.rooms, site: 'sem6.example' }), [W, H] = P.def.sizes[size];
    globalThis.audit = (f, g, s, x, y, k, o) => { for (const c of s) if (!f.has(c)) miss.add(c); const own = o.box, [l, r, t, d] = own ? [own[0] - x, own[2] - x, own[1] - y, own[3] - y] : f.ink(s, k, o.track); if (!(r > l)) return; const ox = own ? x : o.optical && o.align !== 'right' && o.align !== 'center' ? x - l : x, m = g.getTransform(), q = [[ox + l, y + t], [ox + r, y + t], [ox + r, y + d], [ox + l, y + d]].map(([a, b]) => [m.a * a + m.c * b + m.e, m.b * a + m.d * b + m.f]); const xs = q.map(p => p[0]), ys = q.map(p => p[1]); words.push({ s, k: k * Math.hypot(m.a, m.b), b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], see: g.globalAlpha }); };
    const t = performance.now(), canvas = await P.make(P.def, week, { base: '/art/', size, edition }), ms = performance.now() - t; globalThis.audit = null; const blob = await P.blobOf(canvas), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = P.fileName(P.def, week, size, edition); document.body.append(a); a.click();
    const said = words.map(w => w.s).join(' \u0001 '), norm = x => String(x).replace(/\s+/g, ' ').toLowerCase(), all = norm(said).replace(/ \u0001 /g, ' '), lost = [];
    for (const d of week.days) for (const c of d.blocks) { if (c.room && !all.includes(norm(c.room))) lost.push(`room ${c.room} (${d.short} ${c.from})`); if (![P.def.says?.[c.tiny], c.title, c.short, c.tiny].some(n => n && all.includes(norm(n)))) lost.push(`${c.short} (${d.short} ${c.from})`); } for (const n of [week.section, week.term, week.sample].filter(Boolean)) if (!all.includes(norm(n))) lost.push(n);
    const over = []; for (let i = 0; i < words.length; i++) for (let j = i + 1; j < words.length; j++) { const p = words[i], q = words[j]; if (p.s === q.s && Math.abs(p.b[0] - q.b[0]) < p.k * .2 && Math.abs(p.b[1] - q.b[1]) < p.k * .2) continue; const w = Math.min(p.b[2], q.b[2]) - Math.max(p.b[0], q.b[0]), h = Math.min(p.b[3], q.b[3]) - Math.max(p.b[1], q.b[1]); if (w > 2 && h > 2 && w * h > .06 * Math.min((p.b[2] - p.b[0]) * (p.b[3] - p.b[1]), (q.b[2] - q.b[0]) * (q.b[3] - q.b[1]))) over.push(`“${p.s}” and “${q.s}”`); }
    const unit = size === 'phone' || H > W ? Math.min(390 / W, 844 / H) : Math.min(844 / W, 390 / H), small = {}; for (const w of words) { const pt = w.k * unit; if (!(w.s in small) || pt < small[w.s]) small[w.s] = pt; } const least = Object.entries(small).sort((x, y) => x[1] - y[1]).slice(0, 5).map(([s, v]) => `${v.toFixed(1)} “${s}”`);
    return { ms: Math.round(ms), file: a.download, miss: [...miss], lost: [...new Set(lost)], over: [...new Set(over)], out: words.filter(w => w.b[0] < 0 || w.b[1] < 0 || w.b[2] > W || w.b[3] > H).map(w => w.s), least, words: words.length };
  }, { who, size, edition }).catch(e => ({ broke: e.message.split('\n').slice(0, 3).join(' ') })); const first = await Promise.race([found.then(r => (r.broke ? r : null)), wait.then(() => null, () => null)]);
  if (first?.broke) { say(name, first.broke); wait.catch(() => {}); continue; }
  const d = await wait, r = await found; if (r.broke) { say(name, r.broke); continue; } const file = join(out, `${name}.png`); await d.saveAs(file); made.push(file);
  console.log(`${name}: ${has.sizes[size].join('x')}, ${(statSync(file).size / 1048576).toFixed(2)} MB, drawn in ${r.ms} ms, saved as “${r.file}”. Smallest text on a phone, points: ${r.least.join(', ')}`);
  if (!r.words) say(name, 'no words were reported. Use type.text(), or type.note() for words drawn with path()'); if (r.miss.length) say(name, `letters missing from a font: ${r.miss.join(' ')}`); if (r.lost.length) say(name, `not in the picture: ${r.lost.slice(0, 8).join(', ')}`); if (r.out.length) say(name, `leaves the picture: ${r.out.slice(0, 6).join(', ')}`); if (r.over.length) say(name, `print over each other: ${r.over.slice(0, 6).join('; ')}`);
}
await b.close(); server.close();
if (made.length && (opt('views') || opt('crop') || opt('sheet'))) execFileSync('python3', [join(root, 'tools/print_views.py'), ...(opt('crop') ? ['--crop', String(opt('crop'))] : []), ...(opt('sheet') ? ['--sheet'] : []), ...made], { stdio: 'inherit' });
console.log(bad ? `${bad} problems` : `${made.length} pictures in ${out}, no problems found`); process.exitCode = bad ? 1 : 0;
