import { me, now, store, onChange, buzz, clock, minuteOf, isoOf, addDays, daysBetween, mondayOf, weekdayOf, formatDate as setDate, SECTIONS, TERM } from '../../../core/app.js';
import { opening, value, onDraw, redraw, drag, project, rubber } from '../../../core/motion.js';
import { Camera, letters, patch } from './ground.js';
import { moment, aboutBlock, aboutDay, aboutWeek, dayAndDate, name, at } from './moment.js';

const memo = new Map(), once = (key, make) => { let v = memo.get(key); if (v === undefined) memo.set(key, v = make()); return v; }, formatDate = (d, o) => once(d + Object.values(o || {}), () => setDate(d, o)), dayOf = iso => once('day' + iso, () => me().day(iso));
const $ = id => document.getElementById(id), canvas = $('ground'), g = canvas.getContext('2d', { alpha: false }), cam = new Camera();
const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const DAY0 = '2026-12-28'; // a Monday. Lanes are numbered from here, one for every date, so a weekend is two lanes wide of bare ground
const laneOf = iso => daysBetween(DAY0, iso), isoAt = i => addDays(DAY0, i), LAST = laneOf(TERM.exams.at(-1).to) + 2;

// ---------- colour: one ground, one paint, and a sky that is only seen when there is nothing left to look down at ----------
const DAY = ['#2b5596', '#234680', '#f3f5f0', '#b9d0ec', '#eef3f6'];
const TONES = [ // minute, ground, shade under what is over, paint, sky, and the sky where it meets the ground
  [0, '#14203a', '#0f1930', '#cbd3dc', '#0b1223', '#1b2a46'], [330, '#14203a', '#0f1930', '#cbd3dc', '#0b1223', '#1b2a46'], [420, '#34568a', '#2a4876', '#f2f3ef', '#93aace', '#f0d8c6'], [510, ...DAY], [1020, ...DAY],
  [1080, '#324f80', '#29426d', '#f5f0ea', '#8a9fc4', '#f2c3a6'], [1170, '#203359', '#1a2a4b', '#e2e5e6', '#40517c', '#dc9c82'], [1260, '#14203a', '#0f1930', '#cbd3dc', '#0b1223', '#1b2a46'], [1440, '#14203a', '#0f1930', '#cbd3dc', '#0b1223', '#1b2a46'],
].map(([m, ...c]) => [m, ...c.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)))]);
const rgb = c => `rgb(${c.map(Math.round).join()})`, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
function tones(minute) { let i = 1; while (i < TONES.length - 1 && TONES[i][0] < minute) i++; const a = TONES[i - 1], b = TONES[i], k = clamp((minute - a[0]) / (b[0] - a[0]), 0, 1); return [1, 2, 3, 4, 5].map(n => mix(a[n], b[n], k)); }

// ---------- the shot ----------
// x: lane under the camera. z: the minute standing on the line. pitch: how far down the head is. foot: where that line is
// on the screen. lift: 0 standing on the ground, 1 straight above the week. reach: how close the ground is.
const shot = { x: value(0, .0005), z: value(0, .01), pitch: value(45, .005), foot: value(.735, .0002), reach: value(1, .0005), lift: value(0, .0003), week: value(2, .0005), now: value(0, .01), day: value(0, .0005) };
// How the head is held in each kind of moment: [pitch, foot, reach]
const HEAD = { lecture: [46, .735, 1], lab: [47, .735, 1], gap: [37, .745, 1], morning: [35, .745, 1], last: [33, .74, 1], done: [7, .84, .8], weekend: [6, .84, .8], holiday: [32, .745, .95], break: [30, .745, .95], exam: [30, .745, .95], late: [18, .77, .9], before: [18, .77, .9], over: [6, .8, .8], free: [9, .8, .9], browse: [42, .735, .97], walk: [46, .735, 1] };
let W = 0, H = 0, D = 1, wide = false, flat = false, // flat: a phone on its side, where the words stand to the left of the lane
   KZ = .0147, top = 76, low = 190, gutter = 30;
let view = null; // { iso, block, live }
let feet = 0, capTop = 0; // where the line lands on the screen, and where the words begin
const overWords = (y, x = 0) => (wide || (flat && x > W * .46) ? 1 : 1 - smooth(capTop + 6, capTop + 44, y) * (flat ? 1 - smooth(W * .36, W * .46, x) : 1)); // paint thins out before it would pass behind them
let here = null; // what this minute is

const zOf = minute => (minute - 480) * KZ;
function size() {
  W = innerWidth; H = innerHeight; D = Math.min(devicePixelRatio || 1, 2.5); flat = H < 500 && W > H; wide = W >= 1000 && !flat;
  canvas.width = Math.round(W * D); canvas.height = Math.round(H * D); g.setTransform(D, 0, 0, D, 0, 0);
  low = flat ? 12 : wide ? 236 : H < 700 ? 196 : 206; top = flat ? 40 : wide ? 76 : H < 700 ? 52 : 66; gutter = wide || flat ? 0 : 30;
  const t = me(); if (t) { let b = 930; for (const d of ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']) b = Math.max(b, t.weekday(d).at(-1)?.end || 0); KZ = Math.min(.0158, (H - low - top) / ((b - 480 + 8) * aboveScale())); }
  redraw();
}
const aboveScale = () => (flat ? W * .54 : wide ? W * .62 : W - gutter - 12) / (5 + (view ? sixth(view.iso) : 0));
const sixth = iso => (me()?.day(addDays(mondayOf(iso), 5)).blocks.length ? 1 : 0); // a Saturday with classes widens the week
const weekOf = day => { const iso = day < TERM.teaching[0][0] ? TERM.teaching[0][0] : day, d = me().day(iso), m = mondayOf(weekdayOf(iso) % 6 || d.blocks.length ? iso : addDays(iso, 7)); return { iso: m, mid: laneOf(m) + 2 + sixth(m) * .5 }; };
function aim() {
  const u = shot.lift.x, k = clamp(u, 0, 1), f = H * (wide || flat ? .95 : .83), x = shot.x.x;
  const mStand = (flat ? H * .86 : wide ? Math.min(W * .46, H * .82) : (W - 28) / .9) * shot.reach.x, mAbove = aboveScale();
  // The camera drops first and lifts its head last, the way an operator lands a crane shot. Whatever is under your feet
  // goes to its place on the screen in one line, without a detour.
  const th = lerp(shot.pitch.x, 90, Math.pow(k, .72)), c = flat ? W * .68 : wide ? W / 2 : gutter + (W - gutter - 12) / 2;
  const p = { th: th * Math.PI / 180, x, z: zOf(shot.z.x), m: Math.exp(lerp(Math.log(mStand), Math.log(mAbove), u)) };
  p.ax = lerp(flat ? c : W / 2, c + (x - shot.week.x) * mAbove, k); p.ay = lerp(shot.foot.x * H * (flat ? 1.22 : H < 700 ? .925 : .985), H - low - p.z * mAbove, k);
  const a = (H / 2 - p.ay) / f; if (p.th < Math.atan(a) + .02) p.th = Math.atan(a) + .02; // never below the ground
  cam.aim(W, H, f, p); feet = p.ay; return k;
}

// ---------- drawing ----------
const labels = [];
const say = (text, x, y, a, align = 'left', size = 13, weight = 460) => { if (a > .02) labels.push({ text, x, y, a, align, size, weight }); };
function pxPer(Z) { cam.put(cam.x, Z); const y = cam.sy; cam.put(cam.x, Z + .01); return (y - cam.sy) / .01; } // screen pixels for one unit of ground ahead
function draw() {
  const t = me(); if (!t) return drawPick();
  const u = aim(), fy = feet, minute = shot.now.x, [ground, shade, paint, sky, glow] = tones(clamp(((minute % 1440) + 1440) % 1440, 0, 1440));
  labels.length = 0;
  g.fillStyle = rgb(ground); g.fillRect(0, 0, W, H);
  const hz = cam.horizon;
  if (hz > 0) { const v = g.createLinearGradient(0, hz - H * .42, 0, hz); v.addColorStop(0, rgb(sky)); v.addColorStop(.55, rgb(mix(sky, glow, .36))); v.addColorStop(1, rgb(glow)); g.fillStyle = v; g.fillRect(0, 0, W, Math.min(H, hz)); }
  const today = shot.day.x, nowZ = zOf(minute), P = a => rgb(mix(ground, paint, a));
  // What is over lies in shade: everything behind the line on today's lane.
  const td = dayOf(isoAt(Math.round(today))), running = td.blocks.length && minute > td.start - 90 && minute < td.end + 4;
  if (running) { g.fillStyle = rgb(shade); patch(g, cam, today - .5, today + .5, zOf(lerp(-1200, 476, smooth(.78, 1, u))), nowZ); }
  // Lanes
  const mid = Math.round(cam.x), span = hz > 0 ? 12 : 5;
  const thin = .0045; capTop = H - (wide ? 244 : H < 700 ? 196 : 206); const q = cam.pick(W / 2, capTop), clear = q ? q.Z / KZ + 480 : 480; // the lines stop short of the words
  for (let i = mid - span; i <= mid + span; i++) {
    const wd = ((i % 7) + 7) % 7; if (i < 0 || i > LAST) continue;
    const iso = isoAt(i), d = dayOf(iso), on = Math.abs(i - today) < .5, away = Math.abs(i - shot.x.x), lane = clamp(1 - away, 0, 1);
    const a0 = lerp(Math.max(480, shot.z.x, clear), 480, smooth(.1, .6, u)), b0 = lerp(2600, 1030, smooth(0, .5, u));
    if (wd < 5 || d.blocks.length) { g.fillStyle = P(.26); for (const e of wd === 4 || d.swapped ? [-.5, .5] : [-.5]) { cam.put(i + e, zOf(a0)); const a1 = flat && u < .5 && cam.sx > W * .4 ? Math.max(480, shot.z.x) : a0; if (flat && u > .5 && cam.sx < W * .4) continue; const w = Math.max(thin, .55 / (cam.f / Math.max(cam.d, .01))); if (b0 > a1) patch(g, cam, i + e - w, i + e + w, zOf(a1), zOf(b0)); } }
    const strength = lerp(lerp(.2, 1, lane), on ? 1 : .74, u);
    if (!d.blocks.length) { if (!inView(i)) continue; if (d.kind === 'holiday' || d.kind === 'exam' || d.kind === 'break') paintDay(d, i, lerp(lerp(.14, .5, lane), .4, u), P); continue; }
    if (!inView(i)) continue;
    for (const b of d.blocks) paintBlock(b, i, on ? minute : -1, strength, u, lane, P, fy);
  }
  // The line you are standing on
  if (running) { cam.put(today, nowZ); if (cam.sy < (flat || u > .4 ? H : capTop + 8)) { const w = 1.1 / Math.max(pxPer(nowZ), 1); g.fillStyle = P(1); patch(g, cam, today - .5, today + .5, nowZ - w, nowZ + w); } }
  // Distance takes the colour out of the ground just before the horizon.
  if (hz > -H * .16) { const y = Math.max(0, hz), far = g.createLinearGradient(0, hz, 0, hz + H * .16), c = mix(ground, glow, .4).map(Math.round).join(); far.addColorStop(0, `rgba(${c},1)`); far.addColorStop(1, `rgba(${c},0)`); g.fillStyle = far; g.fillRect(0, y, W, H * .16 + Math.min(0, hz)); }
  if (u > .3) {
    const a = smooth(.55, 1, u), wk = Math.round(shot.week.x);
    for (let i = wk - 8; i <= wk + 8; i++) { if (i < 0 || i > LAST || (((i % 7) + 7) % 7 > 4 && !dayOf(isoAt(i)).blocks.length)) continue; cam.put(i, zOf(480)); if (flat && cam.sx < W * .4) continue; const iso = isoAt(i); say(formatDate(iso, { weekday: 'short' }), cam.sx, top - 30, a * (Math.abs(i - today) < .5 ? 1 : .8), 'center', 14, Math.abs(i - today) < .5 ? 640 : 480); say(formatDate(iso, { day: 'numeric' }), cam.sx, top - 13, a * .8, 'center', 13); }
    for (let m = 480; m <= 1140; m += 60) { cam.put(cam.x, zOf(m)); if (cam.sy > top && cam.sy < H - low + 12) say(clock(m).h, flat ? W * .41 - 10 : wide ? W * .19 - 18 : gutter - 10, cam.sy + 4, a * .76, 'right', 12.5); }
  }
  g.textBaseline = 'alphabetic';
  for (const l of labels) { g.fillStyle = P(l.a); g.textAlign = l.align; g.font = `${l.weight} ${l.size}px Anek`; if ('fontStretch' in g) g.fontStretch = 'normal'; g.fillText(l.text, l.x, l.y); }
}
// Is any of this lane on the screen? Checked at the near edge and far up ahead.
function inView(i) { const pts = [cam.pick(W / 2, H), cam.pick(W / 2, Math.max(cam.horizon + 30, 0))]; let l = false, r = false; for (const q of pts) { if (!q) return true; cam.put(i - .5, q.Z); if (cam.sx < W) l = true; cam.put(i + .5, q.Z); if (cam.sx > 0) r = true; } return l && r; }
const WIDE = .9;
function paintBlock(b, i, minute, strength, u, lane, P, fy) {
  const over = minute >= b.end, a = minute > b.start ? Math.min(minute, b.end) : b.start, full = zOf(b.end) - zOf(b.start);
  let za = zOf(a), zb = zOf(b.end); const pad = .03;
  if (over) { za = zOf(b.start); const back = 1 - smooth(zOf(b.start) + .02, zOf(b.end), zOf(shot.z.x)); strength *= Math.max(.4 * smooth(.8, 1, u), .62 * back * (1 - u)); if (strength < .01) return; } // in the shade, and only there when you walk back to it
  const live = minute > b.start && !over, px = pxPer(Math.max(za, cam.z + .02)), tall = (zb - za) * px;
  cam.put(i, za); if (tall < 2 || cam.depth(zb) < cam.near || cam.sy < 0) return;
  if (!flat && (!wide || shot.pitch.x < 24) && u < 1) strength *= 1 - smooth(fy + 2, fy + 46, cam.sy) * (1 - smooth(.8, 1, u)); // nothing passes behind the words
  const fade = flat && u > .5 ? smooth(W * .38, W * .42, cam.sx) : overWords(cam.sy, cam.sx); strength *= fade; if (strength < .01) return;
  // Under the letters: when it starts and what it is. It keeps its size, and only appears where there is room for it.
  const wantLabel = live ? u : Math.max(u, lane), size = wide ? 14.5 : 12.5, need = size + 5, room = smooth(need * 1.9, need * 2.7, tall) * wantLabel, strip = need / px * room, legible = smooth(.72, 1, room);
  za += pad * .6 + strip; zb -= pad;
  if (zb - za < .02) return;
  g.fillStyle = P(strength); letters(g, cam, b.room || b.tiny.toUpperCase().slice(0, 6), i, WIDE, za, zb);
  if (legible > .03) { cam.put(i - WIDE / 2, za); const x = cam.sx, w = cam.f * WIDE / cam.d, text = u > .5 ? (wider(b.short, size) <= w ? b.short : b.tiny) : `${clock(b.start).text}  ${b.short}`; say(fitText(text, w, size), x, cam.sy + size + 1.5, legible * Math.max(strength * .88, over ? .7 * smooth(.85, 1, u) * fade : u > .5 ? .8 * fade : 0), 'left', size, 480); }
}
// The name of a holiday or a test, painted in capitals the way a road says SLOW.
function paintDay(d, i, a0, P) { const s = d.kind === 'exam' ? d.exam.id : d.label.replace(/’s birthday$/, ''), words = s.toUpperCase().replace(/[^A-Z0-9 -]/g, '').split(' '), a = 500, h = Math.min(190, 500 / words.length); words.reverse().forEach((w, j) => { cam.put(i, zOf(a + j * h)); const k = a0 * (flat && shot.lift.x > .5 ? smooth(W * .38, W * .42, cam.sx) : overWords(cam.sy, cam.sx)); if (k < .01) return; g.fillStyle = P(k); letters(g, cam, w, i, .9, zOf(a + j * h), zOf(a + j * h + h - 16)); }); }
const widths = new Map();
function wider(s, size) { let m = widths.get(s); if (m === undefined) { g.font = '480 20px Anek'; m = g.measureText(s).width / 20; if (fontsReady) widths.set(s, m); } return m * size; }
function fitText(s, w, size) { if (wider(s, size) <= w) return s; g.font = `480 ${size}px Anek`; let c = s; while (c.length > 2 && g.measureText(c + '…').width > w) c = c.slice(0, -1); return c.trim() + '…'; }
let fontsReady = false; document.fonts.ready.then(() => { fontsReady = true; widths.clear(); redraw(); });
// Nobody yet: the fifteen sections are painted where the week will be, and you step on yours.
function pickBoard() { const m = (flat ? W * .54 : wide ? W * .62 : W - 28) / 5, rows = (H - low - top) / 3; cam.aim(W, H, H * .83, { th: Math.PI / 2, x: 2, z: 0, m, ax: flat ? W * .68 : W / 2, ay: H - low }); return { m, row: rows / m }; }
function drawPick() {
  const { row } = pickBoard(), [ground, , paint] = tones(600); g.fillStyle = rgb(ground); g.fillRect(0, 0, W, H);
  g.fillStyle = rgb(mix(ground, paint, .26)); for (let i = 0; i <= 5; i++) patch(g, cam, i - .505, i - .495, 0, 3 * row);
  g.fillStyle = rgb(paint); SECTIONS.forEach((s, i) => letters(g, cam, s, i % 5, .84, (2 - (i / 5 | 0)) * row + row * .2, (3 - (i / 5 | 0)) * row - row * .2));
}
function whichSection() {
  const { m, row } = pickBoard(), el = $('pick'); el.className = 'ground'; el.hidden = false; put('title', 'Which section are you in?'); for (const id of ['line', 'then', 'date', 'crane', 'sample']) put(id, ''); put('name', TERM.name);
  el.replaceChildren(...SECTIONS.map((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', s); cam.put(i % 5 - .5, (3 - (i / 5 | 0)) * row); Object.assign(b.style, { left: cam.sx + 'px', top: cam.sy + 'px', width: m + 'px', height: row * m + 'px' }); b.onclick = () => { el.hidden = true; buzz(5); store.set({ section: s }); }; return b; })); redraw();
}
function choose(b) { // which elective is yours
  const el = $('pick'), seen = new Set(), h = document.createElement('h2'), line = (text, room, go) => { const q = document.createElement('button'), i = document.createElement('span'); q.type = 'button'; q.textContent = text; i.textContent = room; q.append(i); q.onclick = () => { el.hidden = true; go?.(); }; return q; };
  h.textContent = 'Which one is yours?'; el.className = 'list'; el.style.background = rgb(tones(here.s.minute)[1]);
  el.replaceChildren(h, ...b.options.filter(o => !seen.has(o.pick) && seen.add(o.pick)).map(o => line(o.title, o.room || '', () => store.set({ [b.elective]: o.pick }))), line('Not sure yet', '')); el.hidden = false;
}

// ---------- where to stand ----------
const stand = m => { // the minute under your feet when this minute is real
  const d = m.today; return d.blocks.length ? clamp(m.s.minute, d.start - 62, m.kind === 'done' ? d.end + 90 : d.end) : m.kind === 'weekend' ? 1100 : 476;
};
function pose() { // where the camera wants to be for the current view
  if (view.live) { const h = HEAD[here.kind]; return { x: laneOf(here.kind === 'before' ? here.s.nextIso : here.s.iso), z: here.kind === 'before' ? here.next.start - 60 : stand(here), pitch: h[0], foot: h[1], reach: h[2] }; }
  const d = me().day(view.iso), h = view.block ? HEAD.walk : d.blocks.length ? HEAD.browse : HEAD.holiday;
  return { x: laneOf(view.iso), z: view.block ? view.block.start : d.blocks.length ? d.start - 8 : 470, pitch: h[0], foot: h[1], reach: h[2] };
}
function fly(opts = {}, lift) {
  const p = pose(), o = { duration: 560, bounce: 0, ...opts };
  shot.x.to(p.x, { ...o, ...(opts.vx !== undefined ? { velocity: opts.vx } : {}) }); shot.z.to(p.z, { ...o, duration: o.duration * 1.06 }); shot.pitch.to(p.pitch, { ...o, duration: o.duration * 1.12 }); shot.foot.to(p.foot, o); shot.reach.to(p.reach, o); shot.week.to(weekOf(view.iso).mid, { ...o, ...(opts.vw !== undefined ? { velocity: opts.vw } : {}) });
  if (lift !== undefined) shot.lift.to(lift, { ...o, duration: o.duration * 1.1, ...(opts.vu !== undefined ? { velocity: opts.vu } : {}) });
  words();
}
let lifted = false, note = false; // note: the words about the sample are showing
const go = (v, opts, lift = 0) => { note = false; view = v; lifted = lift > .5; fly(opts, lift); };
const home = opts => go({ iso: here.s.iso, block: null, live: true }, opts);

// ---------- words ----------
const put = (id, s) => { const el = $(id); if (el.textContent !== s) el.textContent = s; el.hidden = !s; };
function words() {
  const d = me().day(view.iso), w = note ? { title: TERM.sample.short, line: TERM.sample.long, then: '' } : view.live ? here : lifted ? aboutWeek(me().week(weekOf(view.iso).iso)) : view.block ? aboutBlock(view.block) : aboutDay(d);
  put('title', w.title); put('line', w.line); put('then', w.then);
  put('date', dayAndDate(view.iso)); put('crane', lifted ? 'Come down' : view.live ? 'Whole week' : 'Back to now');
  put('name', `${TERM.name}, ${me().who.section}`); put('sample', !TERM.sample ? '' : note ? 'Close' : TERM.sample.short); $('sample').setAttribute('aria-expanded', note); document.body.classList.toggle('note', note); list(d);
  const [ground, shade, paint] = tones(here.s.minute), st = document.body.style; st.setProperty('--paint', rgb(paint)); st.setProperty('--dim', rgb(mix(paint, shade, .2)));
}

function list(d) { const s = d.blocks.map(b => `${at(b.start)} to ${at(b.end)}, ${name(b)}, ${b.room || 'room not announced'}`).join('|') || 'No classes'; if ($('day').dataset.s !== s) { $('day').dataset.s = s; $('day').replaceChildren(...s.split('|').map(x => Object.assign(document.createElement('li'), { textContent: x }))); } }

// ---------- the minute turns ----------
function look(first) {
  here = moment(); if (!here) return;
  const lane = laneOf(here.s.iso), m = here.s.minute;
  if (first) { view = { iso: here.s.iso, block: null, live: true }; shot.now.set(m); shot.day.set(lane); return; }
  if (Math.abs(shot.day.target - lane) > .5) { shot.day.set(lane); shot.now.set(m); } else if (Math.abs(shot.now.target - m) > .01) shot.now.to(m, { duration: 954, bounce: 0 }); // in step with the camera, so the line stays under your feet
  if (!view.live) return words();
  view.iso = here.s.iso; const p = pose(), off = Math.abs(shot.z.target - p.z) + 20 * Math.abs(shot.x.target - p.x) + Math.abs(shot.pitch.target - p.pitch);
  if (off < .001 || (shot.z.moving && off < 1.5)) words(); else fly({ duration: 900 }); // a new minute never cuts a movement short
}

// ---------- hands ----------
let from = null;
drag(canvas, {
  slop: 6,
  start() { from = { x: shot.x.x, w: shot.week.x, u: shot.lift.x, axis: null }; },
  move(p) {
    from.axis ||= Math.abs(p.dx) > Math.abs(p.dy) ? 'x' : 'y';
    if (from.axis === 'x') { if (lifted) shot.week.set(clamp(from.w - p.dx / aboveScale(), 1, LAST)); else shot.x.set(clamp(from.x - p.dx / (W * .78), -.4, LAST + .4)); }
    else { let u = from.u + p.dy / (H * .46); if (u < 0) u = rubber(u, .5); if (u > 1) u = 1 + rubber(u - 1, .3); shot.lift.set(u); }
  },
  end(p) {
    if (!p.moved) return tap(p);
    if (from.axis === 'x') {
      if (lifted) {
        const v = -p.vx / aboveScale(), gone = project(shot.week.x, v, .994) - from.w, step = Math.abs(gone) > 1.1 ? Math.sign(gone) : 0, wk = mondayOf(weekOf(view.iso).iso);
        const to = addDays(wk, step * 7), mine = weekOf(here.s.iso).iso === to; if (step) buzz(5);
        return go({ iso: laneOf(to) < 0 || laneOf(to) > LAST ? view.iso : mine ? here.s.iso : to, block: null, live: mine }, { vw: v, duration: 520 }, 1);
      }
      const v = -p.vx / (W * .78); let step = Math.round(clamp(project(shot.x.x, v, .994) - from.x, -1, 1)); if (Math.abs(shot.x.x - from.x) > .3 && !step) step = Math.sign(shot.x.x - from.x);
      turn(step, v);
    } else { const v = p.vy / (H * .46), to = project(shot.lift.x, v, .994) > .5 ? 1 : 0; lifted = to === 1; fly({ duration: 520, vu: v }, to); if (to !== Math.round(from.u)) buzz(6); }
  },
});
function turn(step, v) { // to the next day that has something on it
  const t = me(), at = Math.round(from ? from.x : shot.x.target); let i = at;
  if (step) { i += step; while (i > 0 && i < LAST && t.day(isoAt(i)).kind === 'weekend') i += step; i = clamp(i, 0, LAST); }
  const iso = isoAt(i); if (step) buzz(5);
  if (iso === here.s.iso) return go({ iso, block: null, live: true }, { vx: v, duration: 480 });
  go({ iso, block: null, live: false }, { vx: v, duration: 480 });
}
function tap(p) {
  aim(); const q = cam.pick(p.x, p.y); if (!q) return lifted ? null : home();
  const i = Math.round(q.X), minute = q.Z / KZ + 480, d = me().day(isoAt(clamp(i, 0, LAST)));
  const b = d.blocks.find(b => minute >= b.start && minute < b.end);
  if (lifted) { if (d.iso === here.s.iso && (!b || b === here.current)) return home({ duration: 760 }); return go({ iso: d.iso, block: b || null, live: false }, { duration: 760 }); }
  if (d.iso === here.s.iso && b && b === here.current) return home();
  if (b) { buzz(5); if (b.undecided && view.block?.id === b.id) return choose(b); return go({ iso: d.iso, block: b, live: false }); }
  home();
}
$('crane').onclick = () => { if (lifted) { lifted = false; fly({ duration: 760 }, 0); } else if (!view.live) home(); else { lifted = true; fly({ duration: 820 }, 1); } };
$('date').onclick = () => { lifted = !lifted; fly({ duration: 800 }, lifted ? 1 : 0); };
$('sample').onclick = () => { note = !note; words(); };
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || !me()) return; const k = e.key; from = null;
  if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); const s = k === 'ArrowRight' ? 1 : -1; if (lifted) { from = { x: shot.x.target }; go({ iso: isoAt(clamp(Math.round(shot.x.target) + s, 0, LAST)), block: null, live: false }, {}, 1); if (view.iso === here.s.iso) view.live = true; words(); } else turn(s); }
  if (k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); const d = me().day(view.iso), bs = d.blocks; if (!bs.length) return; const cur = view.block || here.focus, i = bs.findIndex(b => b.id === cur?.id), n = bs[clamp(i + (k === 'ArrowUp' ? 1 : -1), 0, bs.length - 1)]; if (n) go({ iso: d.iso, block: n, live: d.iso === here.s.iso && n === here.current }); }
  if (k === ' ' && e.target === document.body) { e.preventDefault(); $('date').click(); }
  if (k === 'Escape' || k === 'Home') home();
});
let wheel = 0; addEventListener('wheel', e => { e.preventDefault(); const t = performance.now(); if (t - wheel < 420 || Math.abs(e.deltaY) < 4 || !me()) return; wheel = t; const up = e.deltaY > 0; if (up === lifted) return; lifted = up; fly({ duration: 760 }, up ? 1 : 0); }, { passive: false });

// ---------- the opening ----------
function play(visit) {
  look(true); if (!here) return;
  const p = pose(); lifted = false; words();
  const set = o => { for (const k in o) shot[k].set(o[k]); };
  set({ x: p.x, z: p.z, pitch: p.pitch, foot: p.foot, reach: p.reach, lift: 0, week: weekOf(view.iso).mid });
  if (visit === 'first') {
    shot.lift.set(1); shot.lift.to(0, { duration: 1120, bounce: 0, delay: 90, velocity: .1 });
    return;
  }
  // A return is one turn of the head, and which way it turns says what kind of moment this is.
  const k = here.kind, ms = { lab: 760, done: 760, weekend: 820, late: 1000 }[k] || 620;
  if (k === 'lab') { set({ z: here.current.start, now: here.current.start }); shot.now.to(here.s.minute, { duration: ms * 1.06 }); fly({ duration: ms }); return; } // walks over the part of the lab that is gone
  set({
    lecture: { z: p.z - 8, pitch: p.pitch - 14 }, // was looking ahead, looks down at where it is
    gap: { pitch: p.pitch + 14 }, last: { pitch: p.pitch + 14 }, // looks up from the floor
    morning: { pitch: p.pitch - 20 }, // from the horizon down to the first class
    done: { pitch: 38 }, holiday: { pitch: 46 }, late: { pitch: p.pitch + 4 }, before: { z: p.z - 60 },
    weekend: { x: p.x - 1, pitch: 24 }, // drifts off the last lane of the week
  }[k] || { pitch: p.pitch + 10 });
  fly({ duration: ms });
}

addEventListener('resize', () => { if (innerWidth === W && innerHeight === H) return; size(); if (!me()) whichSection(); }); size(); if (!me()) whichSection();
onDraw(draw);
onChange(reason => { if (reason !== 'student') return look(); memo.clear(); size(); if (view) { const v = view; look(true); view = v.block ? { ...v, block: me().day(v.iso).blocks.find(b => b.start === v.block.start) || null } : v; fly(); } else play('first'); });
opening(play);
