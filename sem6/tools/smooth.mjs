// node tools/smooth.mjs <design or openings/id> [--visit first] [--cpu 4] [--script file.mjs]
// How hard the page works while it opens, on a phone-sized screen with the processor slowed down. This machine has no
// graphics chip and other work on it, so judge the work per frame and the layout counts, not the frame rate alone.
// A script file exports async (page) => {...} to measure an interaction instead of the opening.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { serve } from './serve.mjs';
const { chromium } = createRequire('/')('playwright');
const [name, ...rest] = process.argv.slice(2), o = {}; rest.forEach((a, i) => { if (a.startsWith('--')) o[a.slice(2)] = rest[i + 1]; });
const server = await serve(0), b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), page = await ctx.newPage();
await page.addInitScript(() => {
  const m = window.__m = { frames: [], shift: 0, long: [] }; let p = 0; const f = n => { if (p) m.frames.push(n - p); p = n; requestAnimationFrame(f); }; requestAnimationFrame(f);
  new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) m.shift += e.value; })).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver(l => l.getEntries().forEach(e => m.long.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true });
});
const cdp = await ctx.newCDPSession(page); await cdp.send('Performance.enable'); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +(o.cpu || 4) });
const get = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
const url = `http://localhost:${server.address().port}/${name}/?s=3Q11&pe=UCS551&ge=UMA069&at=2027-01-12T10:45&visit=${o.visit || 'first'}`;
await page.goto(url); await page.waitForTimeout(2500);
const first = await page.evaluate(() => ({ paint: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? -1), loaded: Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd), shift: +__m.shift.toFixed(4), long: __m.long }));
const measure = async (label, run) => {
  await page.evaluate(() => { __m.frames = []; __m.long = []; }); const a = await get(); await run(); const z = await get(), d = k => z[k] - a[k], fr = await page.evaluate(() => __m.frames), n = fr.length, s = [...fr].sort((x, y) => x - y);
  console.log(`${label}: ${n} frames, usual gap ${s[n >> 1].toFixed(1)} ms, slowest in twenty ${s[Math.floor(n * .95)].toFixed(1)} ms, worst ${s[n - 1].toFixed(0)} ms
  work per frame: script ${(d('ScriptDuration') * 1000 / n).toFixed(2)} ms, style ${(d('RecalcStyleDuration') * 1000 / n).toFixed(2)} ms, layout ${(d('LayoutDuration') * 1000 / n).toFixed(2)} ms; ${d('LayoutCount')} layouts in all
  tasks over 50 ms: ${(await page.evaluate(() => __m.long)).join(', ') || 'none'}`);
};
console.log(`${name}, processor slowed ${o.cpu || 4}x. First paint ${first.paint} ms, script done ${first.loaded} ms, layout shift ${first.shift}, tasks over 50 ms while loading: ${first.long.join(', ') || 'none'}`);
if (o.script) { const run = (await import(pathToFileURL(resolve(o.script)))).default; await measure('interaction', () => run(page)); }
else await measure('opening', async () => { const len = await page.evaluate(() => { __opening.replay(); return new Promise(r => setTimeout(() => r(__opening.length()), 60)); }); await page.waitForTimeout(Math.min(4000, len)); });
await page.waitForTimeout(400); const rest0 = await get(); await page.waitForTimeout(1500); const rest1 = await get();
console.log(`at rest: ${((rest1.ScriptDuration - rest0.ScriptDuration) * 1000 / 1.5).toFixed(1)} ms of script a second (the measuring itself costs about 1)`);
await b.close(); server.close();
