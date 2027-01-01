// node tools/serve.mjs [port]   serves dist/ at http://localhost:4173/<design>/
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const dist = fileURLToPath(new URL('../dist', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.mp4': 'video/mp4' };
export const serve = port => new Promise(ok => {
  const s = createServer(async (q, r) => {
    let f = join(dist, normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)));
    try { if ((await stat(f)).isDirectory()) f = join(f, 'index.html'); r.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(await readFile(f)); }
    catch { r.writeHead(404).end('not found'); }
  }).listen(port, () => ok(s));
});
if (process.argv[1] === fileURLToPath(import.meta.url)) { const port = Number(process.argv[2]) || 4173; await serve(port); console.log(`http://localhost:${port}`); }
