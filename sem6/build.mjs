// node build.mjs            builds every design into dist/<name>
// node build.mjs leaf       builds one
// node build.mjs openings/fold   builds one opening study from studio/openings/fold
// The gallery carries a live copy of every design and every opening study, and the pictures and notes from studio/.
import { build } from 'esbuild';
import qrcode from 'qrcode-generator';
import { readdirSync, existsSync, readFileSync, writeFileSync, mkdirSync, rmSync, cpSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { TERM } from './core/term.js';
const root = dirname(fileURLToPath(import.meta.url));
const json = (...p) => JSON.parse(readFileSync(join(root, ...p), 'utf8')), has = (...p) => existsSync(join(root, ...p));
const designs = readdirSync(join(root, 'designs')).filter(n => n !== 'gallery' && has('designs', n, 'main.js') && has('designs', n, 'design.json'));
const openings = has('studio', 'openings') ? readdirSync(join(root, 'studio', 'openings')).filter(n => has('studio', 'openings', n, 'main.js') && has('studio', 'openings', n, 'study.json')) : [];

// Everything the gallery shows, gathered from the folders, so the gallery can't say something the work doesn't.
const studio = {
  name: 'studio',
  setup(b) {
    b.onResolve({ filter: /^studio$/ }, () => ({ path: 'studio', namespace: 'studio' }));
    b.onLoad({ filter: /.*/, namespace: 'studio' }, () => {
      // Notes are one log.json, or one file per part when several hands made the design: print, page, stage, world.
      const parts = (...p) => ['print', 'page', 'stage', 'world'].filter(f => has('studio', ...p, `${f}.json`)).map(f => json('studio', ...p, `${f}.json`));
      const log = (...p) => (has('studio', ...p, 'log.json') ? json('studio', ...p, 'log.json') : parts(...p).reduce((a, b) => { a ??= {}; for (const k in b) a[k] = [...(a[k] || []), ...(Array.isArray(b[k]) ? b[k] : [])]; return a; }, null));
      const about = json('studio', 'gallery', 'designs.json'), qr = url => { const q = qrcode(0, 'M'); q.addData(url); q.make(); return Array.from({ length: q.getModuleCount() }, (_, y) => Array.from({ length: q.getModuleCount() }, (_, x) => +q.isDark(y, x)).join('')); };
      const data = {
        designs: about.order.filter(n => designs.includes(n)).map(n => ({ id: n, ...json('designs', n, 'design.json'), ...about.designs[n], url: `https://sem6-${n}.vercel.app`, qr: qr(`https://sem6-${n}.vercel.app`), log: log(n) })),
        openings: openings.map(n => ({ id: n, ...json('studio', 'openings', n, 'design.json'), ...json('studio', 'openings', n, 'study.json'), log: log('openings', n) })),
        verdict: has('studio', 'gallery', 'verdict.json') ? json('studio', 'gallery', 'verdict.json') : null,
      };
      return { contents: JSON.stringify(data), loader: 'json' };
    });
  },
};

// The downloadable pictures. A page that imports 'prints' gets the list, and its folder gets each picture's code, letters and art,
// under a name that changes when the picture does.
const shelfOf = async () => {
  const out = [];
  for (const id of json('prints', 'shelf.json').order.filter(n => has('prints', n, 'print.js'))) {
    const src = join(root, 'prints', id), { outputFiles: [js] } = await build({ entryPoints: [join(src, 'print.js')], bundle: true, minify: true, write: false, format: 'esm', target: ['es2022', 'safari16'], logLevel: 'warning' });
    const tmp = join(root, 'dist', `.print-${id}-${process.pid}.mjs`); mkdirSync(dirname(tmp), { recursive: true }); writeFileSync(tmp, js.text);
    const { default: def } = await import(tmp + '?' + Date.now()).finally(() => rmSync(tmp));
    const files = ['type', 'art'].filter(d => has('prints', id, d)).flatMap(d => readdirSync(join(src, d)).filter(f => /\.(json|webp|png|jpg|svg)$/.test(f)).map(f => `${d}/${f}`));
    const h = createHash('sha1').update(js.text); for (const f of files) h.update(readFileSync(join(src, f)));
    const base = `prints/${id}-${h.digest('hex').slice(0, 8)}/`;
    out.push({ id, code: js.text, files, meta: { id, name: def.name, line: def.line, sizes: def.sizes, editions: def.editions, base, module: base + 'print.js' } });
  }
  return out;
};
let shelf = null;
const prints = {
  name: 'prints',
  setup(b) {
    b.onResolve({ filter: /^prints$/ }, () => ({ path: 'prints', namespace: 'prints' }));
    b.onLoad({ filter: /.*/, namespace: 'prints' }, async () => ({ contents: `export const shelf = ${JSON.stringify((await (shelf ??= shelfOf())).map(p => p.meta))}`, loader: 'js' }));
  },
};

const all = [...designs, 'gallery'], names = process.argv[2] ? [process.argv[2]] : all;
for (const name of names) {
  await make(name, join(root, 'dist', name));
  if (name !== 'gallery') continue;
  const live = join(root, 'dist', 'gallery', 'live'), img = join(root, 'dist', 'gallery', 'img');
  for (const n of [...designs, ...openings.map(o => 'openings/' + o)]) {
    await make(n, join(live, n));
    const from = join(root, 'studio', n); if (existsSync(join(from, 'img'))) cpSync(join(from, 'img'), join(img, n), { recursive: true });
    for (const p of ['poster.webp', 'phone.webp', 'desktop.webp']) if (existsSync(join(from, p))) cpSync(join(from, p), join(img, n, p));
  }
}

async function make(name, out) {
  const src = join(root, name.includes('/') ? 'studio' : 'designs', name);
  rmSync(out, { recursive: true, force: true }); mkdirSync(join(out, 'assets'), { recursive: true });
  const meta = JSON.parse(readFileSync(join(src, 'design.json'), 'utf8')); // { title, short, description, theme, background }
  // The browser tab and the home-screen page carry the semester, as the Semester V site's did.
  if (!meta.title.includes(TERM.name)) meta.title = `${meta.short}, ${TERM.name}`;
  const result = await build({
    entryPoints: { app: join(src, 'main.js'), style: join(src, 'style.css') },
    bundle: true, minify: true, format: 'esm', target: ['es2022', 'safari16'], outdir: join(out, 'assets'),
    entryNames: '[name]-[hash]', assetNames: '[name]-[hash]', write: true, metafile: true, logLevel: 'warning',
    plugins: [studio, prints], loader: { '.woff2': 'file', '.glsl': 'text', '.svg': 'text', '.png': 'file', '.webp': 'file', '.avif': 'file' },
  });
  const files = Object.keys(result.metafile.outputs).map(f => f.split('/').pop());
  const js = files.find(f => /^app-.*\.js$/.test(f)), css = files.find(f => /^style-.*\.css$/.test(f));
  // The script and styles go inside the page: one request and the timetable is on screen.
  const code = readFileSync(join(out, 'assets', js), 'utf8').replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
  const styles = readFileSync(join(out, 'assets', css), 'utf8').replaceAll('url("./', 'url("assets/').replaceAll('url(./', 'url(assets/');
  const fonts = files.filter(f => f.endsWith('.woff2'));
  const preload = (meta.preload || []).map(p => fonts.find(f => f.startsWith(p))).filter(Boolean).map(f => `<link rel="preload" href="assets/${f}" as="font" type="font/woff2" crossorigin>`).join('');
  const head = `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${meta.title}</title><meta name="description" content="${meta.description}"><meta name="theme-color" content="${meta.theme}"><meta name="robots" content="noindex"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="${meta.statusBar || 'default'}"><meta name="apple-mobile-web-app-title" content="${meta.short}"><link rel="manifest" href="manifest.json"><link rel="icon" href="icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="icon-180.png">${preload}`;
  const page = readFileSync(join(src, 'index.html'), 'utf8')
    .replace('<!--head-->', () => `${head}<style>${styles}</style>`).replace('<!--script-->', () => `<script type="module">${code}</script>`);
  if (/Sem(ester)? VI?\b/.test(page)) console.warn(`${name}: says ${page.match(/Sem(ester)? VI?\b/)[0]} somewhere, use TERM.name (${TERM.name})`);
  writeFileSync(join(out, 'index.html'), page);
  rmSync(join(out, 'assets', js)); rmSync(join(out, 'assets', css));
  if (Object.keys(result.metafile.inputs).some(f => f.startsWith('prints:'))) for (const p of await shelf) {
    const to = join(out, p.meta.base); mkdirSync(to, { recursive: true }); writeFileSync(join(to, 'print.js'), p.code);
    for (const f of p.files) { mkdirSync(dirname(join(to, f)), { recursive: true }); cpSync(join(root, 'prints', p.id, f), join(to, f)); }
  }
  if (existsSync(join(src, 'public'))) cpSync(join(src, 'public'), out, { recursive: true });
  const icons = ['icon-192.png', 'icon-512.png'].filter(f => existsSync(join(out, f)));
  writeFileSync(join(out, 'manifest.json'), JSON.stringify({ name: meta.title, short_name: meta.short, description: meta.description, start_url: './', scope: './', display: 'standalone', background_color: meta.background, theme_color: meta.theme, icons: icons.flatMap(f => ['any', 'maskable'].map(purpose => ({ src: f, sizes: f.match(/\d+/)[0] + 'x' + f.match(/\d+/)[0], type: 'image/png', purpose }))) }));
  const keep = files.filter(f => f !== js && f !== css).map(f => 'assets/' + f);
  const version = createHash('sha1').update(page).digest('hex').slice(0, 10);
  writeFileSync(join(out, 'sw.js'), readFileSync(join(root, 'core', 'sw.js'), 'utf8').replace('__NAME__', name).replace('__VERSION__', version).replace('[/*files*/]', JSON.stringify(['./', 'manifest.json', ...keep])));
  const kb = n => (n / 1024).toFixed(0) + ' KB';
  console.log(`${name}: page ${kb(page.length)}, ${fonts.length} fonts ${kb(fonts.reduce((n, f) => n + readFileSync(join(out, 'assets', f)).length, 0))}`);
}
