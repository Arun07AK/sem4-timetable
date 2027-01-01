// node build.mjs            builds every design into dist/<name>
// node build.mjs leaf       builds one
// node build.mjs openings/fold   builds one opening study from studio/openings/fold
import { build } from 'esbuild';
import { readdirSync, existsSync, readFileSync, writeFileSync, mkdirSync, rmSync, cpSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const names = process.argv[2] ? [process.argv[2]] : readdirSync(join(root, 'designs')).filter(n => existsSync(join(root, 'designs', n, 'main.js')));

for (const name of names) {
  const src = join(root, name.includes('/') ? 'studio' : 'designs', name), out = join(root, 'dist', name);
  rmSync(out, { recursive: true, force: true }); mkdirSync(join(out, 'assets'), { recursive: true });
  const meta = JSON.parse(readFileSync(join(src, 'design.json'), 'utf8')); // { title, short, description, theme, background }
  const result = await build({
    entryPoints: { app: join(src, 'main.js'), style: join(src, 'style.css') },
    bundle: true, minify: true, format: 'esm', target: ['es2022', 'safari16'], outdir: join(out, 'assets'),
    entryNames: '[name]-[hash]', assetNames: '[name]-[hash]', write: true, metafile: true, logLevel: 'warning',
    loader: { '.woff2': 'file', '.glsl': 'text', '.svg': 'text', '.png': 'file', '.webp': 'file', '.avif': 'file' },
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
  writeFileSync(join(out, 'index.html'), page);
  rmSync(join(out, 'assets', js)); rmSync(join(out, 'assets', css));
  if (existsSync(join(src, 'public'))) cpSync(join(src, 'public'), out, { recursive: true });
  const icons = ['icon-192.png', 'icon-512.png'].filter(f => existsSync(join(out, f)));
  writeFileSync(join(out, 'manifest.json'), JSON.stringify({ name: meta.title, short_name: meta.short, description: meta.description, start_url: './', scope: './', display: 'standalone', background_color: meta.background, theme_color: meta.theme, icons: icons.flatMap(f => ['any', 'maskable'].map(purpose => ({ src: f, sizes: f.match(/\d+/)[0] + 'x' + f.match(/\d+/)[0], type: 'image/png', purpose }))) }));
  const keep = files.filter(f => f !== js && f !== css).map(f => 'assets/' + f);
  const version = createHash('sha1').update(page).digest('hex').slice(0, 10);
  writeFileSync(join(out, 'sw.js'), readFileSync(join(root, 'core', 'sw.js'), 'utf8').replace('__NAME__', name).replace('__VERSION__', version).replace('[/*files*/]', JSON.stringify(['./', 'manifest.json', ...keep])));
  const kb = n => (n / 1024).toFixed(0) + ' KB';
  console.log(`${name}: page ${kb(page.length)}, ${fonts.length} fonts ${kb(fonts.reduce((n, f) => n + readFileSync(join(out, 'assets', f)).length, 0))}`);
}
