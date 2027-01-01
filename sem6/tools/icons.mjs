// Makes the home screen pictures of a design from its icon.svg:  node tools/icons.mjs loupe
import { createRequire } from 'node:module'; import { readFileSync, writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright'), b = await chromium.launch(), p = await b.newPage();
for (const name of process.argv.slice(2)) {
  const dir = fileURLToPath(new URL(`../designs/${name}/public/`, import.meta.url)), svg = readFileSync(dir + 'icon.svg', 'utf8');
  for (const s of [180, 192, 512]) { await p.setViewportSize({ width: s, height: s }); await p.setContent(`<style>body{margin:0}svg{display:block;width:${s}px;height:${s}px}</style>${svg}`); writeFileSync(`${dir}icon-${s}.png`, await p.screenshot()); }
}
await b.close();
