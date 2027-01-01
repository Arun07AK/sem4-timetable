// node tools/film.mjs <design or openings/id> [--visit first|return] [--from 0] [--to 1600] [--step 100] [--at 2027-01-12T10:45] [--size 390x844] [--cols 8] [--out file.png] [--query s=3Q11] [--dark]
// Holds the opening on one moment after another and lays the frames out like a strip of film. The moments are exact
// however slow this machine is. Needs the page to use opening() from core/motion.js.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { serve } from './serve.mjs';
const { chromium } = createRequire('/')('playwright');
const [name, ...rest] = process.argv.slice(2), o = {}; rest.forEach((a, i) => { if (a.startsWith('--')) o[a.slice(2)] = rest[i + 1]?.startsWith('--') || rest[i + 1] === undefined ? true : rest[i + 1]; });
const [w, h] = (o.size || '390x844').split('x').map(Number), step = +(o.step || 100), visit = o.visit || 'first', cols = +(o.cols || 8), out = o.out || `film-${name.replace('/', '-')}-${visit}.png`;
const server = await serve(0), b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 800, isMobile: w < 800, colorScheme: o.dark ? 'dark' : 'light' }), page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
const query = o.query || 's=3Q11&pe=UCS551&ge=UMA069', at = o.at || '2027-01-12T10:45';
await page.goto(`http://localhost:${server.address().port}/${name}/?${visit === 'first' && !o.query ? query : query}&at=${at}&visit=${visit}&hold=0`); await page.evaluate(() => document.fonts.ready);
if (!await page.evaluate(() => !!window.__opening)) { console.log('This page does not call opening() from core/motion.js.'); process.exit(1); }
await page.evaluate(() => __opening.seek(0));
const length = Math.ceil(await page.evaluate(() => __opening.length())), from = +(o.from || 0), to = +(o.to || Math.min(length, 2400)), shots = [];
for (let ms = from; ms <= to + 1e-6; ms += step) {
  await page.evaluate(ms => { __opening.seek(ms); return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }, ms);
  shots.push({ ms, src: 'data:image/png;base64,' + (await page.screenshot()).toString('base64') });
}
const sheet = await ctx.newPage(), cw = Math.round(1560 / cols) - 8; await sheet.setViewportSize({ width: 1560, height: 800 });
await sheet.setContent(`<body style="margin:0;background:#777;font:11px monospace;color:#fff;display:flex;flex-wrap:wrap;gap:8px;padding:4px">${shots.map(s => `<div><img src="${s.src}" width="${cw}"><br>${s.ms} ms</div>`).join('')}`);
if (out.includes('/')) mkdirSync(dirname(out), { recursive: true });
await sheet.screenshot({ path: out, fullPage: true });
console.log(`${name} ${visit}: everything has settled by ${length} ms, ${shots.length} frames in ${out}${errors.length ? '\nERRORS ' + errors.join('\n') : ''}`);
await b.close(); server.close();
