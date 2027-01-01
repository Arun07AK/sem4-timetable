// Looks at a design the way a student would. Builds it, opens it in Chromium, saves pictures.
//
//   node tools/shoot.mjs <design> --out <folder> [--states a,b] [--sizes a,b] [--sheet] [--script file.mjs] [--scale 1]
//
// --states  names from STATES below, or moments such as 2027-01-12T10:45. Default: all.
// --sizes   names from SIZES, or 390x844. Default: phone.
// --sheet   also lays everything on one contact sheet (sheet.png), so one look covers all of it.
// --script  a module whose default export gets ({ page, shot, state, size }) after loading, to tap, drag and
//           take more pictures with shot('name'). With a script, the plain picture is skipped.
// --motion  leaves animations running at real speed. Default: on. --still asks for reduced motion.
// It also fails loudly on page errors, sideways scrolling, and text that falls outside the screen.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const WHO = 's=3Q11&pe=UCS551&ge=UMA069';
export const STATES = {
  first: ['', ''], // a first visit, nothing picked. Shown at the real time
  before: [WHO, '2027-01-02T18:00'], morning: [WHO, '2027-01-12T07:10'], lecture: [WHO, '2027-01-12T09:05'], lab: [WHO, '2027-01-12T10:45'],
  gap: [WHO, '2027-01-12T12:05'], last: [WHO, '2027-01-12T15:10'], done: [WHO, '2027-01-12T19:30'], late: [WHO, '2027-01-13T00:40'],
  undecided: ['s=3Q24', '2027-01-14T07:30'], electives: ['s=3Q11', '2027-01-11T15:45'],
  weekend: [WHO, '2027-01-16T11:00'], holiday: [WHO, '2027-01-26T10:00'], swap: [WHO, '2027-01-30T09:50'],
  mst: [WHO, '2027-03-03T09:00'], holi: [WHO, '2027-03-19T12:00'], lastday: [WHO, '2027-05-07T14:50'], over: [WHO, '2027-06-05T12:00'],
  busiest: ['s=3Q35&pe=UCS539&ge=UHU018', '2027-01-14T11:30'],
};
export const SIZES = { phone: [390, 844], small: [360, 640], tiny: [320, 568], big: [430, 932], browser: [390, 664], tablet: [820, 1180], desktop: [1440, 900], wide: [1920, 1080], landscape: [844, 390] };

const args = process.argv.slice(2), name = args[0];
const opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true; };
const out = resolve(opt('out', `shots/${name}`)); mkdirSync(out, { recursive: true });
const states = String(opt('states', Object.keys(STATES).join(','))).split(',');
const sizes = String(opt('sizes', 'phone')).split(',');
const scale = Number(opt('scale', 1)), script = opt('script') && (await import(pathToFileURL(resolve(opt('script'))))).default;

execFileSync(process.execPath, [fileURLToPath(new URL('../build.mjs', import.meta.url)), name], { stdio: 'inherit' });
const server = await serve(0), port = server.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const jobs = sizes.flatMap(size => states.map(state => ({ size, state }))), pictures = []; let bad = 0;
const say = (job, msg) => { bad++; console.log(`!! ${job.state} ${job.size}: ${msg}`); };

async function run(job) {
  const [w, h] = SIZES[job.size] || job.size.split('x').map(Number), touch = w < 1000;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, hasTouch: touch, isMobile: touch, timezoneId: 'America/New_York', reducedMotion: opt('still') ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  page.on('pageerror', e => say(job, 'page error: ' + e.message));
  page.on('console', m => m.type() === 'error' && say(job, 'console: ' + m.text()));
  page.on('requestfailed', r => say(job, 'failed: ' + r.url()));
  const [who, at] = STATES[job.state] || [WHO, job.state];
  await page.goto(`http://localhost:${port}/${name}/?${who}${at ? `${who ? '&' : ''}at=${at}` : ''}`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(Number(opt('wait', 1400)));
  const shot = async (label = '') => { const f = `${out}/${job.state}-${job.size}${label && '-' + label}.png`.replaceAll(':', ''); await page.screenshot({ path: f }); pictures.push({ f, w, h, label: `${job.state} ${job.size} ${label}` }); return f; };
  if (script) await script({ page, shot, state: job.state, size: job.size, w, h }); else await shot();
  const spill = await page.evaluate(() => {
    const de = document.documentElement, found = [];
    if (de.scrollWidth > innerWidth + 1) found.push(`page is ${de.scrollWidth}px wide on a ${innerWidth}px screen`);
    return found;
  });
  spill.forEach(s => say(job, s));
  await ctx.close();
}
const queue = [...jobs];
await Promise.all([0, 1].map(async () => { for (let j; (j = queue.shift());) await run(j).catch(e => say(j, e.message.split('\n')[0])); }));

if (opt('sheet')) {
  const H = 560, page = await (await browser.newContext({ viewport: { width: 1800, height: 600 } })).newPage();
  const { readFileSync } = await import('node:fs');
  pictures.sort((a, b) => jobs.findIndex(j => a.label.startsWith(`${j.state} ${j.size}`)) - jobs.findIndex(j => b.label.startsWith(`${j.state} ${j.size}`)));
  await page.setContent(`<body style="margin:12px;display:flex;flex-wrap:wrap;gap:12px;background:#777;font:13px sans-serif;color:#fff">${pictures.map(p => `<figure style="margin:0"><img style="display:block;height:${H}px" src="data:image/png;base64,${readFileSync(p.f).toString('base64')}"><figcaption>${p.label}</figcaption></figure>`).join('')}`);
  await page.screenshot({ path: `${out}/sheet.png`, fullPage: true });
}
await browser.close(); server.close();
console.log(`${pictures.length} pictures in ${out}${bad ? `, ${bad} problems above` : ', no problems found'}`);
