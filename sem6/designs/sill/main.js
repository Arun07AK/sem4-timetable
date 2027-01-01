// Sill: the sun writes your room on the wall, and sets when the class is over.
import { me, now, isLive, onChange, store, buzz, isoOf, minuteOf, momentOf, addDays, weekdayOf, daysBetween, clock, TERM, setMoment, goLive } from '../../core/app.js';
import { opening, value, onDraw, redraw, after, drag, project, rubber } from '../../core/motion.js';
import { createWall } from './wall.js';
import { plainWall } from './plain.js';
import { cut, insetOf, widthOf, FACE, WEIGHT } from './lettering.js';
import { lookAt, shade, sunAt } from './sky.js';
import { layout } from './layout.js';
import { stripOf } from './strip.js';
import { offDay, capOf, noteOf, paneName, nameOf, roomOf, weekday, date, fullDate, spoken } from './words.js';
import { createWeek } from './week.js';
import { createTerm } from './term.js';
import { createSheet } from './sheet.js';
import { el, clamp, mix, smooth, set, say, move, fade } from './dom.js';

const $ = id => document.getElementById(id), root = document.documentElement;

// ---------- what moves ----------
const X = value(0, .0005);     // along the wall, in days
const Z = value(0, .0005);     // how far back you stand: 0 the day, 1 the week, 2 the semester
const P = value(0, .0005);     // round to the side wall, where the section, electives and samples are
const lit = value(1, .008);    // the shutter: 0 closed, 1 open
const dawn = value(1, .006);   // the first visit's sunrise: 0 before first light, 1 this moment
const hop = value(0, .1);      // the sparrow, when you reach for it
let T, L, wall, panels = new Map(), origin, stops = [], held = null, unhold = () => {};
const canvas = $('wall'), week = createWeek($('week')), term = createTerm($('term')), sheet = createSheet($('sheet'));

// ---------- days in a row ----------
// Empty weekends, and every day but the first of a break or of exams, are not worth a stop on the way to the next class.
function step(iso, dir) {
  const from = T.day(iso), period = d => (d.kind === 'exam' || d.kind === 'break' ? d.label : d.kind === 'before' || d.kind === 'over' ? d.kind : null), today = isoOf(now());
  for (let d = addDays(iso, dir), i = 0; i < 160; i++, d = addDays(d, dir)) {
    const day = T.day(d); if (d === today) return d;
    if (day.kind === 'before' || day.kind === 'over') { if (dir < 0 ? day.kind === 'before' : day.kind === 'over') return null; continue; }
    if (day.kind === 'weekend' || (period(day) && period(day) === period(from))) continue;
    if (dir < 0 && period(day)) { while (period(T.day(addDays(d, -1))) === period(day)) d = addDays(d, -1); return d; }
    return d;
  }
  return null;
}
const isoAt = n => { if (n === 0) return origin; const k = n > 0 ? n - 1 : -n - 1, side = (n > 0 ? stops.on : stops.back); while (side.length <= k) { const last = side.length ? side.at(-1) : origin; side.push(last && step(last, Math.sign(n))); } return side[k]; };
const goTo = iso => { origin = iso; stops = { on: [], back: [] }; X.set(0); };
// Which week to letter on the wall: this one, or the next with classes once this one has none left.
function weekOf(iso) { if (T.day(iso).blocks.length || L.kind !== 'wide' || weekdayOf(iso) % 6) { if (T.day(iso).kind !== 'before') return iso; } return T.nextDay(iso)?.iso || iso; }
const here = () => isoAt(Math.round(X.target));
// The day the light is on by itself: today, or tomorrow once today is over and it is dark.
function homeIso() {
  const t = now(), iso = isoOf(t), n = T.at(t), hour = minuteOf(t) / 60;
  if ((n.phase === 'done' || !n.today.blocks.length) && hour > 12 && sunAt(t).alt < -.02) { const d = addDays(iso, 1); if (T.day(d).blocks.length) return d; }
  return iso;
}

// ---------- one day's lettering ----------
function panel(iso) {
  if (panels.has(iso)) return panels.get(iso);
  const day = T.day(iso), p = { iso, day, el: el('section', 'panel'), rows: [], S: value(0, .25), off: day.blocks.length ? null : offDay(T, iso) };
  p.el.setAttribute('aria-label', fullDate(iso));
  // The light can be touched too: a room says when and who, an elective not chosen asks, and the sparrow moves over.
  const light = el('button', 'light'); light.tabIndex = -1; light.setAttribute('aria-hidden', 'true'); p.light = light; p.el.append(light);
  light.addEventListener('click', () => { const b = p.reading.item.block; if (b) tapBlock(p, b); else if (p.off && !p.off.word) hop.to(hop.target ? 0 : 44, { duration: 340, bounce: 0 }); else if (held) letGo(); });
  p.name = el('h2', 'free'); p.cap = el('p', 'cap'); p.cap.append(el('span'), el('span')); p.el.append(p.name, p.cap);
  const row = (b, i, list) => {
    const r = el('button', 'row'); r.append(el('span', 't', clock(b.start).text), el('span', 'n', nameOf(b)), el('span', 'r', roomOf(b)));
    r.setAttribute('aria-label', `${clock(b.start).text} to ${clock(b.end).text}, ${b.title}${b.lab && !b.undecided ? ' lab' : ''}, ${b.undecided ? 'choose yours' : b.room || 'room not announced'}`);
    list.push({ el: r, t: r.children[0], n: r.children[1], r: r.children[2], block: b }); p.el.append(r); return r;
  };
  day.blocks.forEach((b, i) => row(b, i, p.rows).addEventListener('click', () => tapBlock(p, b)));
  // After the last class, and on a day with none: what comes next, and when.
  p.after = []; const nextDay = p.off ? p.off.next : T.nextDay(iso);
  if (nextDay) {
    p.then = el('p', 'then', p.off?.all ? '' : daysBetween(iso, nextDay.iso) === 1 ? 'Tomorrow' : (daysBetween(iso, nextDay.iso) < 7 ? weekday : fullDate)(nextDay.iso)); p.el.append(p.then);
    (p.off?.all ? nextDay.blocks : nextDay.blocks.slice(0, 1)).forEach((b, i) => row(b, i, p.after).addEventListener('click', () => visit(nextDay.iso, b)));
  }
  panels.set(iso, p); place(p); p.S.set(rest(p)); p.reading = p.strip.read(p.S.x); $('days').append(p.el); return p;
}
// Fits a day's strip and its lines to this screen.
function place(p) {
  const off = p.off; p.sill = off && !off.word ? L.offSill : L.sill; const wide = L.kind === 'wide', words = off ? [off.word || ''] : p.day.blocks.map(b => (b.undecided ? 'Choose' : b.room || b.tiny));
  p.w = wide ? Math.max(L.cap * 2.6, ...words.map(w => w && widthOf(w, L.fit(w)))) : L.measure; p.x = wide ? Math.min(week.columnX(p.iso, L), L.W - L.m - p.w) : L.m; p.cap.style.width = p.w + 'px';
  p.paneH = off && !off.word ? L.offPane : L.pane; p.paneW = p.w; p.light.style.cssText = `left:${p.x}px;top:${p.sill - Math.max(p.paneH, L.cap) - 8}px;width:${p.w}px;height:${Math.max(p.paneH, L.cap) + 44}px`;
  p.strip = stripOf(p.day, { cap: w => L.fit(w) * .658, pane: p.paneH, gap: L.gap });
  if (off?.word) { const h = L.fit(off.word) * .658; p.strip.items[0] = { ...p.strip.items[0], kind: 'word', word: off.word, height: h, role: 'off', knots: [[0, 0], [1440, 0]], first: 0, span: 0, fixed: (off.sunk || 0) * h }; p.strip.length = 0; }
  const fit = (rows, room, most) => { const sum = rows.reduce((n, r) => n + (r.space = 1 + (r.gap || 0)), 0); return Math.min(most, room / Math.max(1, sum)); };
  p.rows.forEach((r, i) => { const before = p.rows[i - 1]; r.gap = before && r.block.start > before.block.end ? Math.min(.5, (r.block.start - before.block.end) / 200) : 0; });
  p.fits = 0; p.pitch = fit(p.rows.slice(1), L.listEnd - L.listY, 42);
  p.afterPitch = fit(p.after, L.listEnd - L.listY - (p.off?.all ? 0 : 36), 42);
}
const rest = p => { // where the light lies when nobody is touching it
  const t = now(), it = p.strip.items[0];
  if (p.iso === isoOf(t)) return p.strip.placeOf(minuteOf(t));
  return p.strip.standing(it);
};

// ---------- the light ----------
const boxes = new Map();
function wordTexture(word, cap = L.cap) {
  const size = L.fit(word, cap), key = `${word}@${size}`;
  if (!boxes.has(key)) { const c = cut(word, size, Math.min(1.5, devicePixelRatio || 1) * (size < 90 ? 1.3 : 1)); boxes.set(key, { box: c.box, inset: insetOf(word, size), size, word, width: widthOf(word, size) }); wall.addWord(key, c); }
  return key;
}
const wordSlot = (word, x, y, k, cap) => { const key = wordTexture(word, cap), { box, inset, width } = boxes.get(key); return { key, rect: [x - inset + box.x, y + box.y, box.w, box.h], k, mid: x + width / 2 }; };
const paneSlot = (x, y, w, h, k) => ({ key: null, rect: [x, y, w, h], k, mid: x + w / 2 });
// What a day's strip is showing, as at most two things: what is there and what is coming in over it.
function slotsOf(p) {
  const r = p.reading, out = [];
  const one = (it, offset, k) => it.kind === 'word' ? wordSlot(it.word, p.x, p.sill + offset + (it.fixed || 0), k) : paneSlot(p.x, p.sill - p.paneH + offset, p.paneW, p.paneH, k);
  if (p.before && p.S.x < r.item.base) { // your section number, leaving as your room comes in after it
    const c = clamp(0, 1 + (p.S.x - r.item.base) / L.gap, 1);
    out.push(one(r.item, r.offset - (1 - c) * L.gap, smooth(.02, .2, c)), wordSlot(p.before, p.x, p.sill + c * L.gap, 1 - smooth(0, .62, c))); return out;
  }
  out.push(one(r.item, r.offset, 1 - smooth(0, .62, r.change)));
  if (r.next) out.push(one(r.next, r.nextOffset, smooth(.02, .2, r.change)));
  return out;
}
// The first time, the sun comes up on the way to now: k is 0 before first light and 1 at this moment. Every colour in
// between is a real one from that morning. After dark there is no sun to wait for, so the moon gives way to the lamp.
function risen(look, k) {
  if (k >= 1) return look; const t = now(), iso = isoOf(t), m = minuteOf(t), at = x => lookAt(momentOf(iso, x), x / 60);
  if (sunAt(t).alt < -.02) return blendLook(at(210), look, k);
  const then = at(428 + Math.max(0, Math.min(m, 750) - 428) * k ** 4), near = smooth(.75, 1, k), out = { ...look };
  for (const c of ['sun', 'sky', 'far']) out[c] = then[c].map((v, i) => mix(v, look[c][i], near));
  out.slope = look.slope * mix(1.5, 1, k); out.near = mix(then.near, look.near, near); return out;
}
function lookOf(p) {
  const t = now(), hour = minuteOf(t) / 60;
  const away = p.iso === homeIso() ? smooth(0, 70, Math.abs(p.S.x - rest(p))) : 1; if (!away) return lookAt(t, hour);
  const m = p.off ? 630 : Math.max(p.reading.minute, p.strip.items[0].block ? p.strip.items[0].block.start - 12 : 0), there = lookAt(momentOf(p.iso, m), m / 60);
  const dark = smooth(-1.5, -5, sunAt(t).alt * 57.3); // after dark the lamp stays on, whichever day you look at: no one wants noon in their face at midnight
  return blendLook(lookAt(t, hour), there, away * (1 - dark));
}
const blendLook = (a, b, k) => { if (k <= 0) return a; if (k >= 1) return b; const o = {}; for (const key in a) o[key] = Array.isArray(a[key]) ? a[key].map((v, i) => mix(v, b[key][i], k)) : mix(a[key], b[key], k); o.side = k < .5 ? a.side : b.side; return o; };

// A free hour has a glass of tea on the sill, a day off a sparrow. What is past the sill is gone, unless it is a word, which has to stay readable.
function onSill(p) {
  const r = p.reading, open = r.item.kind === 'pane' ? [r.item, 1 - r.change] : r.next?.kind === 'pane' ? [r.next, r.change] : [null, 0], role = open[0]?.role;
  const size = (role === 'off' ? 62 : 54) * Math.max(1, L.cap / 122), dark = role === 'free' ? .9 : role === 'off' && !p.off?.empty ? -.9 : 0;
  return { thing: [p.x + p.paneW * (role === 'off' ? .7 : .76) + (role === 'off' ? hop.x : 0), role === 'off' ? 13 * Math.sin(Math.PI * hop.x / 44) : open[0] === r.item ? clamp(0, 1 - r.offset / p.paneH, 1) : 1, size, dark * smooth(.3, 1, open[1])], ghost: mix(.3, 0, open[1]) };
}
// A phone that cannot keep up draws the wall a little coarser while things move, and finely again the moment they stop.
let pace = 16, lastFrame = 0;
const size = ratio => { if (canvas.ratio === ratio) return; canvas.ratio = ratio; canvas.width = Math.round(L.W * ratio); canvas.height = Math.round(L.H * ratio); };
function fitPace() {
  const t = performance.now(), gap = t - lastFrame, full = Math.min(devicePixelRatio || 1, 1.5), busy = axis || X.moving || Z.moving || P.moving || lit.moving || dawn.moving || [...panels.values()].some(p => p.S.moving);
  if (busy && gap > 4 && gap < 250) pace += (gap - pace) * .12; lastFrame = t;
  size(busy && pace > 24 ? full * .6 : full);
}
function paintLight(look, slots, { sill, strength = 1, lintel, scale = 1, ghost = .3, thing = [0, 0, 1, 0], dx = 0 }) {
  const [a, b] = [slots[0], slots[1]].map(s => s || { key: null, rect: [0, 0, 1, 1], k: 0 }), focus = lit.x;
  fitPace(); const night = smooth(.12, .03, shade(look)), open = clamp(0, focus, 1), wide = Math.max(150, L.W * .3), reach = L.W + 1.4 * wide; // the shutter swings from the window's side
  const edge = look.side < 0 ? -.4 * wide + reach * open : L.W + .4 * wide - reach * open;
  wall.draw({
    uPx: 1 / canvas.ratio, uPan: [-dx, 0], uA: a.rect, uB: b.rect, uAk: [a.k, a.key ? 0 : 1], uBk: [b.k, b.key || !b.k ? 0 : 1],
    uSill: [sill, slots[0]?.mid || L.W / 2, look.slope, ghost], uLintel: [lintel, 13 * scale],
    uShutter: [edge, open < .999 ? wide * mix(.4, 1, open) : 1e-3 + wide], uSoft: [mix(1.7, look.near, open), mix(2, look.off, open), look.side], uScale: scale,
    uSun: look.sun.map(v => v * strength), uSky: look.sky, uFar: look.far, uRake: [look.rake[0], look.rake[1], look.rake[2] * mix(1, .45, night)],
    uThing: thing,
  }, a.key, b.key);
}

// ---------- a frame ----------
function letter(p, dx, show) {
  const home = p.iso === homeIso(), live = p.iso === isoOf(now());
  p.reading = p.strip.read(p.before ? Math.max(p.S.x, p.strip.read(p.S.target).item.base) : p.S.x);
  p.atRest = home && !p.S.moving && Math.abs(p.S.x - p.S.target) < .5 && !held;
  const { item, next, change } = p.reading, c = smooth(.12, .9, change);
  move(p.el, dx, 0); fade(p.el, show);
  if (L.kind !== 'wide') {
    let y = L.listY, lifted = [];
    for (const r of p.rows) {
      const past = r.block.end <= (item.block?.start ?? item.knots[0][0]);
      const a = item.block === r.block ? 1 + change : next?.block === r.block ? c : past ? 2 : 0;
      const up = Math.min(1, a), h = p.pitch * r.space;
      if (r !== p.rows[0] && up < 1) y += (p.pitch * (r.space - 1)) * (1 - up) * (lifted.length || y > L.listY ? 1 : 0);
      move(r.el, L.listX + (L.m - L.listX) * up, mix(y, L.nameY, up) - 8 * Math.max(0, a - 1));
      const s = mix(2 / 3, 1, up); move(r.n, 58 * (1 - up), 0, s); fade(r.t, 1 - up * 2.6); fade(r.r, 1 - up * 2.6);
      fade(r.el, a > 1 ? 1 - smooth(0, .42, a - 1) : 1); set(r.el, 'pointerEvents', a > 1.3 ? 'none' : 'auto');
      if (up < 1) { y += p.pitch * (1 - up); lifted.push(r); }
    }
    const end = item.role === 'done' ? 1 - change : next?.role === 'done' ? c : p.off ? 1 : 0;
    let ay = p.off && !p.off.word ? L.offSill + (L.kind === 'low' ? 0 : L.H * .055) : L.listY; if (L.kind === 'low') ay = L.listY;
    if (p.then) { move(p.then, L.listX, ay + 2); fade(p.then, p.off?.all ? 0 : end); if (!p.off?.all) ay += 34; }
    for (const r of p.after) { move(r.el, L.listX, ay); move(r.n, 58, 0, 2 / 3); fade(r.el, end); set(r.el, 'pointerEvents', end > .5 ? 'auto' : 'none'); ay += p.afterPitch; }
  }
  // The name over an open window, and the two small lines.
  const shown = change < .5 || !next ? item : next, calm = next ? Math.abs(1 - 2 * change) : 1;
  const wide = L.kind === 'wide', title = p.off ? p.off.name : shown.block ? (wide ? nameOf(shown.block) : '') : paneName(shown);
  if (title) say(p.name, title);
  const atName = p.off ? 1 : wide ? smooth(.3, 1, calm) : shown.block ? 0 : smooth(.3, 1, calm);
  if (p.off && !p.fits) p.fits = Math.min(1, p.w / (p.name.offsetWidth || 1)); // a long holiday is lettered smaller, never cut short
  move(p.name, p.x, L.nameY + (1 - (p.fits || 1)) * 24, p.fits || 1); fade(p.name, atName);
  const m = minuteOf(now()), how = held === p ? 'look' : live ? (shown === p.strip.read(p.strip.placeOf(m)).item ? 'now' : 'look') : shown === p.strip.items[0] ? 'first' : 'look';
  const lines = p.off ? p.off.cap : capOf(p.day, shown, m, how);
  say(p.cap.children[0], lines[0]); say(p.cap.children[1], lines[1]); move(p.cap, p.x, L.capY); fade(p.cap, smooth(.35, 1, calm));
  // The light itself is only a button for someone who has to choose.
  const ask = !!shown.block?.undecided; if (p.ask !== ask) { p.ask = ask; p.light.tabIndex = ask ? 0 : -1; p.light.setAttribute('aria-hidden', !ask); p.light.setAttribute('aria-label', ask ? `Choose your ${nameOf(shown.block)}` : ''); }
}

let ink = '', steady = false; // steady: the light stays where it is while the wall behind it changes
onDraw(() => {
  if (!L || !wall) return;
  if (!T) { sheet.draw(L, 1, 0); paintSheet(0); return; }
  const x = X.x, n = Math.floor(x + 1e-4), f = x - n, z = Z.x, side = clamp(-.2, P.x, 1.2);
  const a = panel(isoAt(n)), b = f > .001 && isoAt(n + 1) ? panel(isoAt(n + 1)) : null, span = L.W;
  const near = 1 - smooth(0, .55, z);
  for (const p of panels.values()) if (p !== a && p !== b) fade(p.el, 0);
  const wide = L.kind === 'wide';
  letter(a, (wide ? 0 : -f * span) - side * span, near * (wide ? 1 - smooth(.1, .5, f) : 1)); if (b) letter(b, (wide ? 0 : (1 - f) * span) - side * span, near * (wide ? smooth(.5, .9, f) : 1));
  const p = b && f > .5 ? b : a, turn = b ? 1 - Math.abs(1 - 2 * f) : 0;
  week.draw(L, { z, side, panel: p, f, T, now: now(), wide });
  term.draw(L, { z, side });
  sheet.draw(L, side, span);
  if (side > .5 && !steady) return paintSheet(1 - Math.abs(1 - 2 * side));
  // The light of the day in view.
  let look = lookOf(p); const round = steady ? 0 : Math.max(turn, 1 - Math.abs(1 - 2 * clamp(0, side, 1)));
  look = risen(look, dawn.x);
  if (round > .001) look = dim(look, smooth(0, 1, round));
  if (wall.blind) { setInk(look); return ground(look); }
  let slots = slotsOf(p), sill = p.sill, scale = 1, lintel = sill - Math.max(p.paneH, L.cap) - 16, { thing, ghost } = onSill(p);
  if (!wide && z > .001) ({ slots, sill, scale, lintel, ghost } = week.light(L, { z, slots, sill, lintel, panel: p, now: now() }, paneSlot));
  if (z > 1.001 || (wide && z > .001)) ({ slots, sill, scale, lintel, ghost } = term.light(L, { z, slots, sill, lintel, scale, ghost, wide }, paneSlot));
  thing[3] *= 1 - smooth(0, .3, z);
  setInk(look);
  paintLight(look, slots, { sill, scale, lintel, ghost, thing, strength: 1 - smooth(0, .8, round), dx: (wide ? 0 : -x * span) - side * span });
});
function paintSheet(turn) {
  const t = now(); let look = lookAt(t, minuteOf(t) / 60); look = risen(look, dawn.x);
  if (turn) look = dim(look, smooth(0, 1, turn));
  if (wall.blind) { setInk(look); return ground(look); }
  const s = sheet.light(), pick = sheet.kind === 'pick', y = pick ? L.sill : L.sheetSill, slots = s.words.map(([w, k]) => wordSlot(w, L.m, y, k, pick ? L.cap : L.sheetCap));
  setInk(look); paintLight(look, slots, { sill: y + 200, lintel: y - (pick ? L.cap : L.sheetCap) - 60, strength: 1 - smooth(0, .8, turn), dx: -L.W });
}
// Between two walls the light goes, but never so far that the lettering has to change colour on the way.
const dim = (look, k) => { const floor = shade(look) > .166 ? .78 : .7; const d = mix(1, floor, k); return { ...look, sky: look.sky.map((v, i) => v * mix(d, 1, i * .12)), far: look.far.map((v, i) => v * mix(d, 1, i * .12)) }; };
function setInk(look) {
  const want = shade(look) > .166 ? 'dark' : 'pale'; if (want === ink) return;
  ink = want; root.dataset.ink = want;
}
const ground = look => { document.body.style.background = `linear-gradient(165deg, ${toHex(look.sky.map(v => v * .89))}, ${toHex(look.far.map(v => v * .89))})`; };
const toHex = c => '#' + c.map(v => Math.round(255 * clamp(0, v <= .0031 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055, 1)).toString(16).padStart(2, '0')).join('');
function tintBar() { const t = now(), look = T ? lookOf(panel(homeIso())) : lookAt(t, minuteOf(t) / 60); const c = toHex(look.sky.map(v => v * .89)); document.querySelector('meta[name=theme-color]')?.setAttribute('content', c); root.style.setProperty('--wall', c); }

// ---------- for anyone listening ----------
const tell = text => say($('said'), text), sayBlock = b => `${nameOf(b)}, ${b.undecided ? 'not chosen yet' : b.room ? `in ${b.room}` : 'room not announced'}`;
const tellDay = p => tell(`${fullDate(p.iso)}. ${p.off ? p.off.name : `${p.day.blocks.length === 1 ? 'One class' : `${p.day.blocks.length} classes`}. First ${sayBlock(p.day.blocks[0])}, at ${clock(p.day.blocks[0].start).text}`}.`);

// ---------- getting about ----------
const SETTLE = { duration: 620, bounce: 0 }, TURN = { duration: 480, bounce: 0 };
function labels() {
  if (!T) { say($('today').children[0], ''); say($('today').children[1], ''); for (const id of ['today', 'who', 'back', 'mid', 'next']) $(id).hidden = true; return; }
  $('today').hidden = false;
  const iso = here(), today = isoOf(now()), onSide = P.target === 1, z = Z.target, home = iso === homeIso() && !held;
  say($('today').children[0], onSide ? 'Back' : z === 2 ? TERM.name : z === 1 ? week.title(L) : weekday(iso));
  say($('today').children[1], onSide || z ? '' : noteOf(T, iso, today)); $('today').tabIndex = onSide ? 0 : -1;
  // The semester stands beside the section, except where the whole semester is on the wall and its name is already the title.
  say($('who').children[0], z === 2 ? '' : TERM.name); say($('who').children[1], T.who.section); $('who').setAttribute('aria-label', `${TERM.name}, section ${T.who.section}, change`); $('who').hidden = onSide;
  const next = isoAt(Math.round(X.target) + 1), wide = L.kind === 'wide';
  const put = (id, text, label) => { const b = $(id); b.hidden = !text; if (text) { say(b, text); b.setAttribute('aria-label', label || text); } };
  put('back', onSide ? '' : z === 2 ? (wide ? 'Week' : '') : z === 1 || wide ? 'Semester' : 'Week', z === 2 ? 'Go closer, to the week' : z === 1 || wide ? 'Step back to the semester' : 'Step back to the whole week');
  put('mid', onSide ? '' : home && !z && !away ? TERM.sample?.short : 'Back to now');
  const nd = next && T.day(next);
  put('next', onSide || z === 2 ? '' : z === 1 ? 'Next week' : nd ? (daysBetween(iso, next) < 7 ? weekday(next) : date(next)) : '', nd && z === 0 ? `Next day: ${fullDate(next)}` : '');
}
function turn(dir) {
  const to = Math.round(X.target) + dir; if (!isoAt(to)) { X.to(Math.round(X.target), { duration: 420, bounce: .25, velocity: dir * 1.6 }); return; }
  letGo(); const p = panel(isoAt(to)); p.S.set(rest(p)); X.to(to, TURN); if (L.kind === 'wide') week.show(T, weekOf(isoAt(to)), L); labels(); tellDay(p); buzz(5);
}
function home(opts = SETTLE) {
  if (!T) return;
  letGo(false); P.to(0, TURN); Z.to(0, { duration: 560, bounce: 0 }); const iso = homeIso(), p = panel(iso);
  if (here() === iso) p.S.to(rest(p), opts);
  else { let n = 0; for (const d of [1, -1, 2, -2]) if (isoAt(d + Math.round(X.target)) === iso) { n = d; break; } p.S.set(rest(p)); if (n && !Z.x) X.to(Math.round(X.target) + n, TURN); else { goTo(iso); } }
  if (L.kind === 'wide') week.show(T, weekOf(iso), L); labels(); trail();
}
function letGo(back = true) { unhold(); if (!held) return; const p = held; held = null; if (back) p.S.to(rest(p), SETTLE); labels(); }
// Hold the light on something. On today's wall it slides back to now by itself after a while.
function hold(p, s, opts = SETTLE) {
  unhold(); held = p; p.S.to(s, opts); labels(); const b = p.strip.read(s).item.block; if (b) tell(`${sayBlock(b)}, ${clock(b.start).text} to ${clock(b.end).text}`);
  if (p.iso === homeIso()) { const id = setTimeout(() => { if (held === p) letGo(); }, 7000); unhold = () => clearTimeout(id); }
}
function tapBlock(p, b) {
  if (b.undecided) return openSheet({ kind: 'elective', group: b.elective, block: b, iso: p.iso });
  const it = p.strip.itemOf(b), on = p.reading.item === it;
  if (on && held === p) return letGo();
  buzz(6); hold(p, on ? p.S.target : p.strip.standing(it));
}
function visit(iso, block) { // walk up to a date
  letGo(false); const from = here(); goTo(iso); const p = panel(iso); p.S.set(rest(p));
  if (block && !block.undecided && p.strip.itemOf(block) !== p.strip.items[0]) hold(p, p.strip.standing(p.strip.itemOf(block)));
  if (Z.target || Z.x > .01) Z.to(0, { duration: 560, bounce: 0 }); else if (from !== iso) { X.set(iso > from ? -.999 : .999); stops = { on: [], back: [] }; origin = iso; const other = { iso: from }; stops[iso > from ? 'back' : 'on'] = [other.iso]; X.to(0, TURN); }
  if (L.kind === 'wide') week.show(T, weekOf(iso), L); labels(); trail();
}
function stepBack() { const z = L.kind === 'wide' ? (Z.target ? 0 : 2) : Math.min(2, Z.target + 1); letGo(false); if (z === 1) week.show(T, weekOf(here()), L); if (z === 2) term.show(T, now(), here(), L); Z.to(z, { duration: 620, bounce: 0 }); labels(); trail(); }
function openSheet(what) { if (!T) return; letGo(false); sheet.show(what, { T, L, done: home, pick: chosen, open: openSheet, refresh, glimmer, moment }); P.to(1, TURN); labels(); trail(); }
// Another moment of the semester, for trying the samples, and the way back from it.
let away = false;
function moment(t) { away = t !== null; if (away) setMoment(t); else goLive(); home(); }
// The first digit already lets a little more light in.
const glimmer = () => { if (!T) dawn.to(.09, { duration: 700, bounce: 0 }); };
function chosen(patch, first, from) {
  store.set(patch); if (first) return begin(); buzz(10);
  if (!from) return openSheet({ kind: 'who' });
  // Asked at the slot, answered at the slot: back to that class, where the light now writes its room.
  const p = (goTo(from.iso), panel(from.iso)), b = p.day.blocks.find(x => x.start === from.block.start); p.S.set(rest(p));
  if (b && p.iso !== homeIso()) hold(p, p.strip.standing(p.strip.itemOf(b))); P.to(0, TURN); if (L.kind === 'wide') week.show(T, weekOf(from.iso), L); labels(); trail();
}

// The phone's own back button steps closer before it leaves.
let deep = false;
function trail() { const want = !!(Z.target || P.target); if (want && !deep) { deep = true; history.pushState({ sill: 1 }, ''); } else if (!want && deep) { deep = false; if (history.state?.sill) history.back(); } }
addEventListener('popstate', () => { if (deep) { deep = false; if (T) home(); } });

// ---------- hands ----------
let axis = null, s0 = 0, x0 = 0, panelUnder = null, eaten = false;
drag($('room'), {
  start: g => { if (!T || g.e.target.closest('.scroll') || (g.e.target.closest('footer,header') && g.e.pointerType === 'mouse')) return false; axis = null; },
  move: g => {
    if (!axis) {
      axis = Math.abs(g.dx) > Math.abs(g.dy) ? 'x' : 'y'; eaten = true; panelUnder = panel(here());
      if (axis === 'x') { x0 = X.x + g.dx / L.W; letGo(false); } else { unhold(); held = panelUnder; s0 = panelUnder.S.x - g.dy; labels(); }
      root.classList.add('held');
    }
    if (P.target === 1) { if (axis === 'x') P.set(clamp(0, 1 - Math.max(0, g.dx) / L.W, 1)); return; }
    if (Z.target) return;
    if (axis === 'x' && L.kind !== 'wide') {
      let x = x0 - g.dx / L.W; const c = Math.round(X.target); if ((x < c && !isoAt(c - 1)) || (x > c && !isoAt(c + 1))) x = c + rubber(x - c, .5);
      const n = Math.floor(x), q = [n, n + 1].map(isoAt).filter(Boolean); for (const iso of q) { const p = panel(iso); if (!p.S.moving && p !== panelUnder) p.S.set(rest(p)); }
      X.set(clamp(c - 1, x, c + 1));
    } else if (axis === 'y') {
      const p = panelUnder, max = p.strip.length; let s = s0 + g.dy; if (s < 0) s = -rubber(-s, 120); if (s > max) s = max + rubber(s - max, 120);
      const was = p.reading.item; p.S.set(s); if (p.strip.read(s).item !== was) buzz(4);
    }
  },
  end: g => {
    root.classList.remove('held'); const axis = finish(); if (!g.moved) return; setTimeout(() => { eaten = false; }, 0);
    if (P.target === 1) { if (axis === 'x' && project(g.dx, g.vx) > L.W * .35) home(); else P.to(1, TURN); return; }
    if (Z.target) { // week and semester: a flick sideways turns the page, a flick down steps closer
      if (axis === 'x' && Z.target === 1 && Math.abs(project(g.dx, g.vx)) > 60) turnWeek(-Math.sign(g.dx)); return;
    }
    if (axis === 'x') {
      if (L.kind === 'wide') return; const c = Math.round(X.target), goal = clamp(c - 1, Math.round(X.x - (project(0, g.vx, .99)) / L.W), c + 1), to = isoAt(goal) ? goal : c;
      X.to(to, { ...TURN, velocity: -g.vx / L.W }); labels(); trail(); return;
    }
    const p = panelUnder, aim = project(p.S.x, g.vy, .992), its = p.strip.items, best = its.reduce((a, it) => (Math.abs(p.strip.standing(it) - aim) < Math.abs(p.strip.standing(a) - aim) ? it : a));
    hold(p, p.strip.standing(best), { duration: 520, bounce: 0, velocity: g.vy });
  },
});
function finish() { const was = axis; axis = null; return was; }
addEventListener('click', e => { if (eaten) { e.stopPropagation(); e.preventDefault(); eaten = false; } }, true);
// A tap on bare wall lets the light go back to now.
$('room').addEventListener('click', e => { if (held && !e.target.closest('button,.scroll')) letGo(); });
function turnWeek(dir) { const iso = week.step(T, dir); if (!iso) return; goTo(iso); const p = panel(iso); p.S.set(rest(p)); week.show(T, iso, L, dir); labels(); redraw(); }

addEventListener('wheel', (() => { let sum = 0, done = 0; return e => { if (!T || Z.target || P.target || e.target.closest('.scroll')) return; const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? 'x' : 'y'; if (performance.now() - done < 420) return; sum += d === 'x' ? e.deltaX : e.deltaY; if (Math.abs(sum) < 40) return; done = performance.now(); d === 'x' ? turn(Math.sign(sum)) : nudge(Math.sign(sum)); sum = 0; }; })(), { passive: true });
// Up and down the day, one thing at a time.
function nudge(dir) {
  const p = panel(here()), its = p.strip.items, r = p.strip.read(p.S.target), i = its.indexOf(r.item) + dir; if (!its[i]) return;
  hold(p, p.strip.standing(its[i]));
}
addEventListener('keydown', e => {
  if (!T || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key;
  if (k === 'Escape' || k === 'Home' || k === 't') return home();
  if (P.target) return;
  if (k === 'ArrowRight' || k === 'ArrowLeft') { const d = k === 'ArrowRight' ? 1 : -1; Z.target === 1 ? turnWeek(d) : Z.target === 0 && turn(d); }
  else if ((k === 'ArrowDown' || k === 'ArrowUp') && !Z.target) nudge(k === 'ArrowDown' ? 1 : -1);
  else if (k === '-' || k === 'w' || k === 's') stepBack();
  else if ((k === '+' || k === '=') && Z.target) { Z.to(L.kind === 'wide' ? 0 : Z.target - 1, { duration: 560, bounce: 0 }); labels(); trail(); }
  else return;
  e.preventDefault();
});
$('today').addEventListener('click', () => { if (P.target) home(); });
$('who').addEventListener('click', () => openSheet({ kind: 'who' }));
$('back').addEventListener('click', () => { if (Z.target === 2 && L.kind === 'wide') home(); else stepBack(); });
$('mid').addEventListener('click', () => { if (away) moment(null); else if (Z.target || held || here() !== homeIso()) home(); else openSheet({ kind: 'sample' }); });
$('next').addEventListener('click', () => (Z.target === 1 ? turnWeek(1) : turn(1)));
week.onPick = (iso, block) => { if (L.kind === 'wide') { if (block?.undecided) return openSheet({ kind: 'elective', group: block.elective, block, iso }); const same = iso === here(), p = panel(iso); if (!same) { p.S.set(rest(p)); walk(iso); } if (block) tapBlock(p, block); } else if (block?.undecided) openSheet({ kind: 'elective', group: block.elective, block, iso }); else visit(iso, block); };
term.onPick = iso => visit(iso);
function walk(iso) { const from = here(); if (from === iso) return; const on = iso > from; origin = iso; stops = { on: [], back: [] }; stops[on ? 'back' : 'on'] = [from]; X.set(on ? -1 : 1); X.to(0, TURN); labels(); }

// ---------- time and data ----------
function refresh(reason) {
  T = me(); if (!T || !L) { redraw(); return; }
  if (reason === 'student') { for (const p of panels.values()) p.el.remove(); panels.clear(); week.clear(); term.clear(); goTo(homeIso()); }
  const iso = homeIso();
  if (!held && !P.target && !Z.target && !X.moving && refresh.home && refresh.home !== iso && here() === refresh.home) { const p = panel(iso); p.S.set(rest(p)); if (isoAt(Math.round(X.target) + 1) === iso) X.to(Math.round(X.target) + 1, { duration: 900, bounce: 0 }); else goTo(iso); if (L.kind === 'wide') week.show(T, weekOf(iso), L); }
  refresh.home = iso;
  for (const p of panels.values()) if (p !== held && p.iso === iso) { const r = rest(p); Math.abs(r - p.S.target) > L.gap * .7 || p.S.moving ? p.S.to(r, { duration: 1100, bounce: 0 }) : p.S.set(r); }
  const line = spoken(T, T.at(now())).replace(/\d+ minutes? left\.|\d+ hours?.*left\./, ''); if ($('said')._text !== line) say($('said'), line);
  tintBar(); labels(); redraw();
}
onChange(reason => refresh(reason));

function resize() {
  L = layout(); root.dataset.wall = L.kind; for (const [k, v] of [['--m', L.m], ['--measure', L.kind === 'wide' ? Math.min(L.measure, L.colW * 1.9) : L.measure], ['--list', L.listW]]) root.style.setProperty(k, v + 'px');
  canvas.ratio = 0; size(Math.min(devicePixelRatio || 1, 1.5));
  boxes.clear(); wall.clearWords();
  for (const p of panels.values()) { place(p); p.S.set(rest(p)); }
  if (T) { if (held) { held = null; } week.show(T, weekOf(here()), L); if (Z.target === 2) term.show(T, now(), here(), L); if (L.kind === 'wide' && Z.target === 1) Z.set(0); } sheet.place(L); labels(); redraw();
}

// ---------- the opening ----------
// The tap on the last digit opens the window: daylight comes in, your section number sinks, and your room follows it down.
function begin() {
  T = me(); panels.forEach(p => p.el.remove()); panels.clear(); goTo(homeIso()); const p = panel(here()), r = rest(p), { item } = p.strip.read(r); if (L.kind === 'wide') week.show(T, weekOf(here()), L);
  steady = true; p.before = T.who.section; p.S.set(item.base - L.gap); p.S.to(r, { duration: 1100, bounce: 0, delay: 360 });
  dawn.to(1, { duration: 1500, bounce: 0 }); P.to(0, { duration: 860, bounce: 0, delay: 300 }); after(2100, () => { steady = false; p.before = null; }); labels(); buzz(12);
}
function open(visitKind) {
  T = me(); held = null; unhold(); X.set(0); Z.set(0); steady = false; panels.forEach(p => { p.before = null; }); dawn.set(1); lit.set(0);
  if (!T) { P.set(1); sheet.show({ kind: 'pick' }, { T, L, done: home, pick: chosen, open: openSheet, refresh, glimmer, moment }); labels(); dawn.set(0); lit.to(1, { duration: 900, bounce: 0, delay: 120 }); redraw(); return; }
  P.set(0); goTo(homeIso()); const p = panel(here()), r = rest(p); labels(); tintBar(); if (L.kind === 'wide') week.show(T, weekOf(here()), L);
  const first = visitKind === 'first', it = p.strip.read(r).item, seen = lastSeen(), sameDay = seen && isoOf(seen) === p.iso && seen < now();
  // Coming back: the light starts where you last saw it, and the sun moves it to where it has got to since.
  const from = first ? Math.max(it.base, r - 74) : clamp(Math.max(it.base, r - 90), sameDay ? p.strip.placeOf(minuteOf(seen)) : -1e9, Math.max(it.base, r - 26));
  p.S.set(from); p.S.to(r, first ? { duration: 1080, bounce: 0 } : { duration: 560, bounce: 0 });
  lit.to(1, { duration: first ? 980 : 520, bounce: 0 });
  if (first) { dawn.set(0); dawn.to(1, { duration: 1420, bounce: 0 }); }
  remember();
}
// When this phone last saw the wall, so that next time the light can set off from there.
const SEEN = 'sill-seen', looking = !new URLSearchParams(location.search).has('at');
const lastSeen = () => { try { return looking ? Number(localStorage.getItem(SEEN)) || 0 : 0; } catch { return 0; } };
const remember = () => { try { if (looking && isLive()) localStorage.setItem(SEEN, now()); } catch { /* private mode */ } };
document.addEventListener('visibilitychange', () => { if (document.hidden) remember(); });

// The lettering goes up first, on the wall's own colour, and the light follows as soon as there is a wall to put it on.
function start() {
  try { wall = createWall(canvas); } catch (e) { console.warn(e); }
  if (!wall) { canvas.width = canvas.width; wall = plainWall(canvas); }
  boxes.clear(); opening(open); if (T) after(2400, warm); addEventListener('resize', resize);
}
const asked = new URLSearchParams(location.search), blind = { blind: true, clearWords() {} };
document.fonts.load(`${WEIGHT} 20px ${FACE}`).catch(() => {}).then(() => {
  canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { wall.rebuild(); boxes.clear(); redraw(); });
  wall = blind; T = me(); if (T) goTo(homeIso()); else P.set(1);
  let met = asked.get('visit') === 'return'; try { met ||= !asked.has('visit') && !!localStorage.getItem('sem6-seen'); } catch { /* private mode */ }
  if (!met || !T) dawn.set(0);
  if (!T) sheet.show({ kind: 'pick' }, { T, L: layout(), done: home, pick: chosen, open: openSheet, refresh, glimmer, moment });
  resize(); refresh('time'); root.classList.add('ready'); setTimeout(() => root.classList.add('awake'), 120);
  if (asked.has('visit') || asked.has('hold')) start(); else requestAnimationFrame(() => setTimeout(start));
});
// Once everything is still, cut the letters a finger is likely to ask for next, so the first drag does not have to wait.
function warm() { for (const n of [0, 1]) { const iso = isoAt(Math.round(X.target) + n); if (iso) for (const it of panel(iso).strip.items) if (it.kind === 'word') wordTexture(it.word); } }
