// Takes the picture of Bruno at rest from the living stage, so the still and the living one are the same and nothing jumps when they change places.
//   node still.mjs <folder> [pixels to a unit, 300]     writes <folder>/{opening,wide,terrace}.png and still.json with their frames in scene units
import { createServer } from 'node:http'; import { createRequire } from 'node:module'; import { readFile, mkdir, writeFile } from 'node:fs/promises'; import { extname, join } from 'node:path';
const { chromium } = createRequire(new URL('../../../tools/shoot.mjs', import.meta.url))('playwright'), root = new URL('../public/', import.meta.url).pathname, out = process.argv[2]; await mkdir(out, { recursive: true });
const type = { '.js': 'text/javascript', '.json': 'application/json', '.html': 'text/html' }, server = createServer(async (q, r) => { const p = new URL(q.url, 'http://x').pathname; if (p === '/') { r.setHeader('content-type', 'text/html'); return r.end('<!doctype html><style>html,body{margin:0;background:none}#a{position:absolute;left:0;bottom:0}</style><div id="a"></div>'); } try { const b = await readFile(join(root, p)); r.setHeader('content-type', type[extname(p)] || 'application/octet-stream'); r.end(b); } catch { r.statusCode = 404; r.end(); } });
await new Promise(f => server.listen(0, f));
const ppu = +process.argv[3] || 300, S = { opening: { frame: [-2, -.24, 2], h: 1.7 }, wide: { frame: [-2, -.24, 2], h: 2.4, perch: [0, .78] }, // on a wide screen he rests higher and his shadow stays on the floor
  terrace: { frame: [-1.9, -.6, 2.7], h: 2.1 } }, browser = await chromium.launch(), info = {};
try {
  for (const [name, { frame, h, perch }] of Object.entries(S)) {
    const w = frame[2] - frame[0], scene = name === 'terrace' ? name : 'opening', page = await (await browser.newContext({ viewport: { width: Math.round(w * ppu / 2), height: Math.round(h * ppu / 2) }, deviceScaleFactor: 2, reducedMotion: 'reduce' })).newPage();
    page.on('pageerror', e => console.log('!!', e.message)); await page.goto(`http://localhost:${server.address().port}/`);
    await page.evaluate(async ({ scene, frame, perch, w, ppu }) => {
      const a = document.getElementById('a'); a.style.width = w * ppu / 2 + 'px'; a.style.height = '100vh'; const { v } = await (await fetch('stage/files.json')).json(), m = await import('/stage/stage.js?v=' + v);
      const B = (start, end, lab) => ({ start, end, lab }), week = [[B(580, 630), B(680, 780, 1), B(830, 930, 1)], [B(480, 530), B(580, 680, 1), B(780, 830)], [B(580, 630), B(630, 680)], [B(480, 530), B(680, 780)], [B(580, 630), B(680, 780, 1)]]; // a plain example week for the wings
      const b = await m.mount(a, { scene, base: location.origin + '/stage/', frame, perch, seed: 5, quality: 'high', days: () => week }); await b.ready; await new Promise(f => setTimeout(f, 900));
      a.dataset.top = b.canvas.getBoundingClientRect().height;
    }, { scene, frame, perch, w, ppu });
    await page.screenshot({ path: `${out}/${name}.png`, omitBackground: true }); info[name] = { up: perch?.[1] || 0, frame: [frame[0], frame[1], frame[2], frame[1] + h], ppu }; await page.close();
  }
} finally { await browser.close(); server.close(); }
await writeFile(`${out}/still.json`, JSON.stringify(info)); console.log(info);
