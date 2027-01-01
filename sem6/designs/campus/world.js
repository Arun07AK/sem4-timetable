// The opening above the week and the terrace below it, as layers standing in one scene. Every layer knows its box in scene units
// (Bruno is 1 tall, the floor is 0), so the page only chooses how large a unit is and where the scene's edges go; style.css does both.
// world.json lists the layers. Stills come first. When the week is on screen and the phone is idle, the living Bruno takes the place of his still.
import art from './world.json';
import { v, files } from './public/stage/files.json'; // which build of the stage this page belongs to

const $ = id => document.getElementById(id), a = art, box = (tag, cls) => Object.assign(document.createElement(tag), { className: cls });
const WIDE = matchMedia('(min-width: 1000px) and (min-height: 560px)');
const stood = l => (l?.wide && WIDE.matches ? { ...l, ...l.wide } : l);
function place(l, cls) {
  l = stood(l);
  const i = new Image(); i.alt = ''; i.decoding = 'async'; i.className = `l ${cls}`; i.dataset.name = l.name || ''; if (l.shadow) i.dataset.shadow = '';
  ['--x0', '--z0', '--x1', '--z1'].forEach((k, n) => i.style.setProperty(k, l.box[n])); i.onerror = () => i.remove(); if (l.big) i.dataset.big = l.big; i.src = l.big && (quiet || innerWidth * devicePixelRatio > 1300) ? l.big : l.src; return i;
}
// Bruno and his shadow sit in a box of their own, so they can leave together. No shadow is seen before the thing that throws it has arrived.
function scene(layers, cls) {
  const him = box('div', 'him'), out = []; for (const l of layers || []) { const i = place(l, cls); if (l.name === 'bruno') him.append(i); else out.push(i); }
  // A shadow comes after what casts it and what it falls on: the building's falls on the sun behind it.
  const made = out.filter(i => !('shadow' in i.dataset)).map(i => [i.dataset.name, i.decode()]), ready = names => Promise.all(made.filter(([n]) => names.includes(n)).map(([, d]) => d));
  for (const s of out) if ('shadow' in s.dataset) { s.style.visibility = 'hidden'; ready(s.dataset.name === 'campus' ? ['campus', 'sun'] : [s.dataset.name]).then(() => { s.style.visibility = ''; }, () => s.remove()); }
  return [...out, him];
}

let shown = null, quiet = false, go = null, opening = null, landed = null; const down = () => $('opening').classList.add('down');
const wait = ms => new Promise(ok => setTimeout(ok, ms));
export const world = {
  // ahead: what the page wants done before the 3D takes the processor
  start({ table, first, still, ahead }) {
    $('opening').append(...scene(a.morning, 'morning'));
    const live = !still && a.stage !== 0 && 'WebGL2RenderingContext' in window && !navigator.connection?.saveData; if (live && first) $('opening').classList.add('soon');
    const days = () => { const t = table(); return t && ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'].map(d => t.weekday(d)); };
    let seen = false; const see = new IntersectionObserver(e => { if (seen || !e.some(x => x.isIntersecting)) return; seen = true; see.disconnect(); $('sunset').append(...scene(a.terrace, 'evening')); keep(); if (live) idle(async () => { await ahead; alive('terrace', $('sunset')); }); }, { rootMargin: '160px' }); if (a.terrace) idle(() => see.observe($('terrace')));
    if (live && a.morning) idle(async () => { await ahead; const b = await alive('opening', $('opening'), { visit: first ? 'first' : 'return', days, campus: stood(a.morning.find(l => l.name === 'campus' && !l.shadow)), hold: first && !table() }); opening = b; $('opening').classList.remove('soon'); if (b && go) go(); else if (!first) down(); });
  },
  // A week without classes gives him the room, so his picture is needed larger.
  rest(on) { quiet = on; const i = document.querySelector('.evening[data-name=bruno]'); if (on && i && !i.src.endsWith(i.dataset.big)) i.src = i.dataset.big; },
  // The batch code as an object. It takes the place of the typed one when it has arrived, and lands.
  batch(code, still) {
    const l = a.codes?.[code]; if (code === shown) return; shown = code; document.querySelectorAll('.numeral').forEach(x => x.remove()); $('code').classList.remove('solid'); if (!l) return;
    const i = place(l, 'morning numeral'); $('batch').append(i); i.decode().then(() => { if (shown !== code) return; $('code').classList.add('solid'); if (!still) i.classList.add('drop'); keep(); }).catch(() => i.remove());
  },
  // His paper plane is folded from this week, so a new choice is printed on it again.
  print() { opening?.batch?.(); },
  // The first time a batch is chosen: he was waiting for it.
  // Resolves when he has landed, or when it is clear that he will not fly.
  takeOff() { const live = $('opening').classList.contains('soon') || opening; landed = live ? Promise.race([new Promise(ok => { go = () => { go = null; opening?.batch?.(); opening?.resume(); wait(1600).then(() => { down(); ok(); }); }; }), wait(6000)]) : wait(900); if (opening) go?.(); return landed; },
  get landed() { return landed; },
};

const idle = fn => { const f = () => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 2500 }) : setTimeout(fn, 600)); document.readyState === 'complete' ? f() : addEventListener('load', f, { once: true }); };
// The page decides where he rests (beside the campus, or above it on a wide screen). The still is there already, so its place is read, in scene units.
function perch(pad, still) { const i = still.firstElementChild, p = pad.getBoundingClientRect(), u = p.width / 4, up = WIDE.matches && a.morning.find(l => l.name === 'bruno').wide?.up || 0; return i && u ? [(i.getBoundingClientRect().right - p.left) / u - 2 - i.style.getPropertyValue('--x1'), up] : [0, 0]; }
let code = null;
async function alive(name, el, { hold, ...o } = {}) {
  const pad = box('div', `actor ${name}`), still = el.querySelector('.him'), at = n => new URL(`stage/${n}`, document.baseURI).href;
  try {
    code ||= import(at(`stage.js?v=${v}`)).then(m => { const own = files.map(f => `stage/${f}?v=${v}`); store('campus-stage', own, own); return m; });
    const m = await code; el.append(pad); const b = await m.mount(pad, { scene: name, base: at(''), still, ...(name === 'opening' ? { perch: perch(pad, still) } : { frame: [-1.9, -.6, 2.7] }), ...o }); if (hold) b.pause(); await b.ready;
    const hi = el.parentElement.querySelector('.hello'); if (hi) { hi.hidden = false; hi.onclick = () => b.tap(); } return b;
  } catch { pad.remove(); return null; } // no graphics, no signal: the still stays
}
// Kept beside the page, so he and his campus are there without signal too. Every address carries its version, because what is kept is used first;
// what this version of the page does not know any more is thrown away.
async function store(name, known, now) { try { const c = await caches.open(name), full = f => new URL(f, document.baseURI).href, all = new Set(known.map(full)), have = new Set((await c.keys()).map(r => r.url)); for (const u of have) if (!all.has(u)) await c.delete(u); for (const u of now.map(full)) if (!have.has(u)) await c.add(u); } catch { /* private window */ } }
const pictures = () => [...(a.morning || []), ...(a.terrace || []), ...Object.values(a.codes || {})].flatMap(l => [l.src, l.big, l.wide?.src, l.wide?.big]).filter(Boolean);
const keep = () => idle(() => store('campus-world', pictures(), [...document.querySelectorAll('img.l')].map(i => i.src)));
