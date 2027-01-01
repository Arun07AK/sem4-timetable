// The still pictures the gallery shows while a live screen loads:  node tools/posters.mjs loupe leaf
// Uses what is in dist. Writes studio/<name>/phone.webp and desktop.webp, always Tuesday 12 January 2027 at 10:45.
import { createRequire } from 'node:module'; import { mkdirSync, writeFileSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright'), s = await serve(0), b = await chromium.launch();
for (const name of process.argv.slice(2)) for (const [file, width, height, w, deviceScaleFactor] of [['phone', 390, 844, 780, 2], ['desktop', 1440, 900, 1440, 1]]) {
  const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor, hasTouch: width < 500, isMobile: width < 500 }); await p.goto(`http://localhost:${s.address().port}/${name}/?s=3Q11&pe=UCS551&ge=UMA069&at=2027-01-12T10:45&visit=return`); await p.waitForFunction(() => window.__opening?.length !== undefined, null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(3200);
  const dir = fileURLToPath(new URL(`../studio/${name}/`, import.meta.url)); mkdirSync(dir, { recursive: true }); const png = `${dir}${file}.png`; writeFileSync(png, await p.screenshot({ timeout: 90000 })); await p.close();
  execFileSync('python3', ['-c', `from PIL import Image; import os; im=Image.open(${JSON.stringify(png)}).convert('RGB'); im.resize((${w}, round(im.height*${w}/im.width)), Image.LANCZOS).save(${JSON.stringify(dir + file + '.webp')}, 'WEBP', quality=82, method=6); os.remove(${JSON.stringify(png)})`]);
}
await b.close(); s.close();
