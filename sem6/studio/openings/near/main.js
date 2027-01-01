import { onChange, reducedMotion } from '../../../core/app.js';
import { opening, value, onDraw, redraw, drag, project, rubber } from '../../../core/motion.js';
import { makeFilm } from './film.js';
import { student, places, words, heading, between, moment, at, isoAt, mondayOf, weekdayOf, addDays, dayOf, TERM, isoOf, now } from './days.js';

const $ = id => document.getElementById(id), root = document.documentElement;
const stage = $('stage'), list = $('items'), status = $('status'), days = $('days'), back = $('back'), sample = $('sample'), about = $('about'), who = $('who');
const film = makeFilm($('film')); if (!film) root.classList.add('plain');
const WEIGHT = 560, TRACK = -.045, face = px => `${WEIGHT} ${px}px Funnel`;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, f) => a + (b - a) * f;

// ---------- everything that can move ----------
const clock = () => moment() + .99; // a minute counts once it has begun, so a class lets go on the minute it ends
const S = value(0, .2), T = value(clock(), .3);         // where in the semester we are looking, and the time
const lift = value(0, .12), reach = value(1500, 8);            // how high the film is held, how far its contact has spread
const push = value(0), px = value(0, .1), py = value(0, .1); // a finger: how hard, and the spot still stuck behind it
const finger = { x: 0, y: 0 }; let touch = { x: 0, y: 0 };  // where the film touched first

let table = student(), all = places(table), W = 0, H = 0, wide = false, M = 22, fs = 100, cap = 67, mid = 240, home = 0, stops = [], shown = new Map(), inks = [0, 0, 0], ready = false;
const metrics = new Map(), pen = document.createElement('canvas').getContext('2d');

// ---------- layout ----------
function measure(word) {
  if (metrics.has(word)) return metrics.get(word);
  pen.font = face(200); if ('letterSpacing' in pen) pen.letterSpacing = TRACK * 200 + 'px';
  const m = pen.measureText(word); const r = { left: -m.actualBoundingBoxLeft / 200, wide: (m.width) / 200, base: (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 400 };
  metrics.set(word, r); return r;
}
const far = mins => 11 * (1 - 1 / (1 + (mins / 70) ** .6)) * (.35 + .65 * fs / 150); // close up every minute shows, days apart hardly differ
function layout() {
  W = innerWidth; H = innerHeight; wide = W >= 900; root.classList.toggle('wide', wide);
  const five = Math.max(...all.filter(p => p.word).map(p => measure(p.word).wide));
  if (wide) layoutWide(five); else layoutTall(five);
  const words = [...new Set(all.filter(p => p.word).map(p => p.word))], dpr = Math.min(devicePixelRatio || 1, 1.5);
  film?.size(W, H, dpr); film?.room(words, face, fs, TRACK, cap, dpr, five * fs);
  for (const el of shown.values()) el.remove(); shown.clear();
}
function layoutTall(five) {
  M = 22; fs = Math.min((W - 2 * M) / five, H * .225); cap = fs * .675; mid = Math.round(H * .225 + cap / 2);
  let y = 0, prev = null;
  for (const p of all) {
    const c = p.word ? cap : 0;
    if (prev) y += (prev.word ? cap / 2 + 20 : 0) + 24 * (prev.lines.length || 1) + 24 + (p.opens ? H * .17 : 30 + Math.min(p.free * .7, H * .09)) + c / 2;
    p.x = M; p.y = y; p.z = 1; prev = p;
  }
}
const col = (i, n = 5) => M + i * (W - 2 * M) / n;
function layoutWide(five) {
  M = 56; fs = Math.min(((W - 2 * M) / 5 - 34) / five, H * .135); cap = fs * .675;
  const monday = mondayOf(all[0].iso), six = new Set(all.filter(p => weekdayOf(p.iso) === 6).map(p => mondayOf(p.iso))); let prev = null, y = 0, most = 0;
  for (const p of all) {
    const day = weekdayOf(p.iso) - 1; p.page = Math.round((Date.parse(mondayOf(p.iso)) - Date.parse(monday)) / 6048e5);
    if (!prev || prev.iso !== p.iso) y = cap / 2; else y += cap + 16 + 21 * (prev.lines.length + 1) + 30 + clamp((p.start - prev.end) * .2, 0, 30);
    p.z = six.has(mondayOf(p.iso)) ? .8 : 1; p.x = p.page * W + (six.has(mondayOf(p.iso)) ? col(day, 6) : col(Math.min(day, 4))); p.y = y; prev = p; most = Math.max(most, y + cap / 2 + 16 + 21 * (p.lines.length + 1));
  }
  const room = H - 168 - 64, squeeze = Math.min(1, room / most); for (const p of all) p.y = 168 + p.y * squeeze;
}

// ---------- time and place are the same thing ----------
// The place at the contact line is the one that is on. Between two places, time runs from the end of one to the start of the next.
const held = p => clamp(T.x, p.start, p.end);
const LEAD = 300; // how far below the line the very first class waits before the semester
function timeAt(s) {
  if (wide) return T.x + (s - home) / W * 10080;
  let i = find(s); if (i < 0) return all[0].start - (all[0].y - s) / LEAD * 4320;
  const a = all[i], b = all[i + 1]; if (!b) return held(a) + clamp((s - a.y) / (H * .3), 0, 1) * Math.max(0, T.x - a.end);
  return mix(held(a), held(b), (s - a.y) / (b.y - a.y));
}
function find(s) { let lo = 0, hi = all.length; while (lo < hi) { const m = (lo + hi) >> 1; if (all[m].y <= s + 1e-6) lo = m + 1; else hi = m; } return lo - 1; }
function homeAt(t) {
  if (wide) { const p = all.find(p => p.end > t) || all.at(-1); return p.page * W; }
  let i = -1; while (i + 1 < all.length && all[i + 1].start <= t) i++;
  if (i < 0) return all[0].y - LEAD * clamp((all[0].start - t) / 4320, 0, 1);
  const a = all[i], b = all[i + 1]; if (t < a.end) return a.y; if (!b) return a.y + H * .3; // the semester is over: the film has moved on past the last room
  return mix(a.y, b.y, (t - a.end) / (b.start - a.end));
}
const atHome = () => Math.abs(S.target - home) < 1;

// ---------- words ----------
function place(p) {
  let el = shown.get(p); if (el) return el;
  el = document.createElement('li'); el.className = p.z < 1 ? 'place six' : 'place'; const c = p.word ? cap * p.z : 0, m = p.word && measure(p.word), f = fs * p.z;
  if ((p.opens || p.free >= 50) && !wide || p.note) el.innerHTML += `<h2></h2>`;
  if (p.word) el.innerHTML += `<b style="font-size:${f.toFixed(2)}px;letter-spacing:${TRACK}em;left:${(-m.left * f).toFixed(2)}px;top:${(c / 2 - m.base * f).toFixed(2)}px">${p.word}</b>`;
  el.innerHTML += `<dl style="top:${p.note && !wide ? 0 : c / 2 + (wide ? 14 : 18)}px"></dl>`;
  const h = el.querySelector('h2'); if (h) h.style.top = (p.note ? (wide ? -10 : -24) : -c / 2 - 40) + 'px';
  el.num = el.querySelector('b'); el.dl = el.querySelector('dl'); shown.set(p, el); write(p, el); list.append(el); return el;
}
function write(p, el) {
  const t = moment(), w = words(p, t, wide), key = JSON.stringify(w) + heading(p, t); if (el.key === key) return; el.key = key;
  const h = el.querySelector('h2'); if (h) h.textContent = p.note ? p.note : heading(p, t); if (p.note) h.classList.toggle('on', t >= p.start && t < p.end);
  el.dl.innerHTML = p.note ? `<dd class="tail">${[wide && p.to === p.iso ? '' : heading(p, t), 'No classes'].filter(Boolean).join('. ')}</dd>` : w.rows.map(r => `<dt${r.on ? ' class="on"' : ''}>${r.time}</dt><dd${r.on ? ' class="on"' : ''}>${r.name}</dd>`).join('') + (w.tail ? `<dd class="tail">${w.tail}</dd>` : '');
}
let week = '';
function weekRow(t) {
  const iso = isoAt(t), m = wide ? addDays(mondayOf(all[0].iso), Math.round(S.x / W) * 7) : mondayOf(iso), sat = table.day(addDays(m, 5)), key = m + wide; 
  if (week !== key) {
    week = key; days.innerHTML = '';
    for (let i = 0; i < (sat.blocks.length ? 6 : 5); i++) { const d = addDays(m, i), b = document.createElement('button'); b.textContent = (wide ? dayOf(d) : dayOf(d).slice(0, 3)) + (wide ? ' ' + +d.slice(8) : ''); b.dataset.d = d; b.onclick = () => goDay(d); if (wide) b.style.cssText = `left:${col(i, sat.blocks.length ? 6 : 5)}px;top:84px`; days.append(b); }
  }
  const today = wide ? isoOf(now()) : iso; for (const b of days.children) { const on = b.dataset.d === today; if (on !== b.hasAttribute('aria-current')) b.toggleAttribute('aria-current', on); }
}
function say() {
  const t = all.some(p => p.note && moment() >= p.start && moment() < p.end) ? null : between(table, moment()); status.innerHTML = t ? `${t[0]}${t[1] ? `<br><span>${t[1]}</span>` : ''}` : '';
  sample.textContent = TERM.sample?.short || ''; about.textContent = TERM.sample?.long || ''; sample.hidden = !TERM.sample; who.textContent = `${table.who.section}\u2002${TERM.name}`;
  for (const [p, el] of shown) write(p, el);
}
function light() {
  const h = ((moment() % 1440) + 1440) % 1440 / 60; root.classList.toggle('night', h >= 20 || h < 6);
  const c = getComputedStyle(root).getPropertyValue('--near').trim(); inks = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(root).getPropertyValue('--film').trim());
}

// When the last room let go, if that was today: nothing is said about after until it is over.
const gapSince = t => { for (let i = all.length - 1; i >= 0; i--) if (all[i].word && all[i].start <= t) return isoAt(t) === all[i].iso ? all[i].end : 0; return 0; };

// A room that has just ended lets go within its last minute, or over half an hour when time is being run past it.
const letting = end => clamp(T.target - end, .5, 30);

// ---------- one frame ----------
function frame() {
  if (!ready) return;
  const s = S.x, v = Math.abs(S.v), t = timeAt(s), rows = [], skim = reducedMotion() ? 0 : clamp((v - 500) / 3000, 0, 1) * 8, up = lift.x + skim, R = reach.x; // moving fast, the film rides on air
  let gone = new Set(shown.keys());
  const see = p => {
    const x = wide ? p.x - s : p.x, y = wide ? p.y : mid + p.y - s;
    if (wide ? x < -W * .3 || x > W * 1.1 : y < -H * .35 || y > H * 1.3) return false;
    const el = place(p), ahead = p.start - t, behind = t - p.end; gone.delete(p); el.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
    if (!wide) el.style.opacity = behind > 0 ? clamp(1 - behind / (T.x >= p.end ? letting(p.end) : 30), 0, 1).toFixed(3) : 1;
    if (p.word) {
      const blur = ahead > 0 ? far(ahead) : behind > 0 ? far(wide ? Math.min(behind, 4000) : behind * 9) : 0;
      const strength = behind > 0 && !wide ? clamp(1 - behind / (T.x >= p.end ? letting(p.end) : 40), 0, 1) : behind > 0 ? .55 : 1, m = measure(p.word), f = fs * p.z, edge = Math.hypot(x + m.wide * f - touch.x, y - touch.y);
      const crisp = blur === 0 && skim < .05 && (R > edge || lift.x < .13);
      if (film) { el.num.style.opacity = crisp ? 1 : 0; if (!crisp && strength > 0 && y > -cap * 1.5 && y < H + cap * 1.5) rows.push({ word: p.word, x: x - m.left * f, y, wide: m.wide * f, size: p.z, cap: cap * p.z, blur, strength }); }
      else { const g = blur + up; el.num.style.setProperty('--r', g.toFixed(1) + 'px'); el.num.style.setProperty('--s', (strength / (1 + (g * .145) ** 2)).toFixed(3)); }
    }
    return true;
  };
  if (wide) { for (const p of all) if (Math.abs(p.page * W - s) < W * 1.05) see(p); }
  else { let i = Math.max(0, find(s)); for (let j = i; j >= 0 && see(all[j]); j--); for (let j = i + 1; j < all.length && see(all[j]); j++); }
  for (const p of gone) { shown.get(p).remove(); shown.delete(p); }
  const n = all.find(p => p.word && p.start > T.x), ny = n ? mid + n.y - s - cap / 2 - (n.opens && isoAt(n.start) !== isoAt(T.x) || n.free >= 50 && T.x < n.start - n.free ? 54 : 20) : 1e4, sy = wide ? 34 : Math.min(mid - cap / 2 + (home - s), ny - 62);
  status.style.transform = `translate3d(${wide ? M : M}px,${sy.toFixed(2)}px,0)`;
  const last = gapSince(T.x); status.style.opacity = last ? clamp((T.x - last) / letting(last) * 1.7 - .7, 0, 1).toFixed(2) : 1;
  if (film) for (const r of rows) if (!film.has(r.word)) film.set(r.word);
  film?.draw(rows, { ink: inks, land: [touch.x, touch.y, R, up], rub: [finger.x, finger.y, px.x, py.x], push: [push.x, wide ? 74 : 62, root.classList.contains('night') ? .5 : 1] });
  weekRow(t); const away = Math.abs(S.target - home) > (wide ? W * .5 : 60); if (back.hidden === away) { back.hidden = !away; who.hidden = away; }
}

// ---------- hands ----------
let s0 = 0, way = null, t0 = 0;
const firm = () => 21, low = () => 0, high = () => (wide ? all.at(-1).page * W : Math.max(home, all.at(-1).y));
const loosen = ms => push.to(0, { duration: ms, bounce: 0 });
function press(x, y) { finger.x = x; finger.y = y; if (push.x < 1) { px.set(x); py.set(y); } else { px.to(x, { duration: 200 }); py.to(y, { duration: 200 }); } push.to(firm(), { duration: 300, bounce: 0 }); }
drag(stage, {
  start(d) { if (about.hidden === false) { explain(false); return false; } s0 = S.x; way = null; t0 = performance.now(); if (S.moving) S.set(s0); press(d.x, d.y); },
  move(d) {
    finger.x = d.x; finger.y = d.y; px.to(d.x, { duration: 240 }); py.to(d.y, { duration: 240 });
    way ||= Math.abs(d.dx) > Math.abs(d.dy) ? 'x' : 'y'; if (way !== (wide ? 'x' : 'y')) return;
    const s = s0 - (wide ? d.dx : d.dy), a = low() - (wide ? 0 : home < all[0].y ? LEAD : 0), b = high(); S.set(s < a ? a + rubber(s - a, 400) : s > b ? b + rubber(s - b, 400) : s);
  },
  end(d) {
    loosen(620);
    if (!d.moved) { if (performance.now() - t0 < 260 && !wide) { const y = d.y - mid + S.x, p = all.filter(p => shown.has(p)).sort((a, b) => Math.abs(a.y + 20 - y) - Math.abs(b.y + 20 - y))[0]; if (p && Math.abs(p.y - y) < 130) go(rest(p)); } return; }
    if (way !== (wide ? 'x' : 'y')) return;
    const v = -(wide ? d.vx : d.vy), to = project(S.x, v, .9965); go(wide ? clamp(Math.round(clamp(to, s0 - W, s0 + W) / W), 0, high() / W) * W : nearest(to), v);
  },
});
const rest = p => (T.target >= p.start && T.target < p.end ? home : p.y);
const nearest = to => [home, ...all.map(p => p.y)].reduce((a, b) => (Math.abs(b - to) < Math.abs(a - to) ? b : a));
const go = (to, velocity) => S.to(to, { duration: 560, bounce: 0, ...(velocity === undefined ? {} : { velocity }) });
function goDay(d) { const p = all.find(p => d >= p.iso && d <= p.to) || all.find(p => p.iso > d); if (!p) return; go(wide ? p.page * W : d === isoOf(now()) ? home : p.y); }
function stepTo(n) {
  if (wide) return go(clamp(Math.round(S.target / W) + n, 0, high() / W) * W);
  const i = find(S.target), exact = Math.abs(all[Math.max(i, 0)].y - S.target) < 1; go(all[clamp(n > 0 ? i + 1 : exact ? i - 1 : i, 0, all.length - 1)].y);
}
// A mouse presses the film just by being there.
addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || e.buttons || !(e.movementX || e.movementY)) return; if (e.target.closest?.('button')) return loosen(500); const was = push.target; finger.x = e.clientX; finger.y = e.clientY; if (!was) press(e.clientX, e.clientY); else { px.to(e.clientX, { duration: 260 }); py.to(e.clientY, { duration: 260 }); } });
document.addEventListener('pointerleave', () => loosen(500));
let wheelAt = 0, wheelSum = 0;
addEventListener('wheel', e => { const n = performance.now(), d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (n - wheelAt > 240) wheelSum = 0; if (wheelSum === null) { wheelAt = n; return; } wheelSum += d; wheelAt = n; if (Math.abs(wheelSum) > 40) { stepTo(Math.sign(wheelSum)); wheelSum = null; } }, { passive: true });
addEventListener('keydown', e => {
  const k = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }[e.key];
  if (e.key === 'Escape') explain(false); else if (e.key === 'Home') go(home); else if (k) { e.preventDefault(); stepTo(k); }
});
back.onclick = () => go(home);
function explain(on) { about.hidden = !on; sample.setAttribute('aria-expanded', on); root.classList.toggle('hush', on); touch = { x: M, y: H }; lift.to(on ? 15 : 0, { duration: 520 }); reach.to(on ? -200 : 1500, { duration: on ? 420 : 900 }); }
sample.onclick = () => explain(about.hidden);

// ---------- the minute turns ----------
let was = '';
function tick(quiet) {
  const t = clock(), key = (all.find(p => t >= p.start && t < p.end) || {}).start + ''; light(); say();
  const wasHome = atHome(); home = homeAt(t);
  if (quiet) { T.set(t); S.set(home); } else {
    T.to(t, { duration: 700 }); if (wasHome) S.to(home, { duration: 700 });
    if (key !== was && key !== 'undefined' && wasHome) { const p = all.find(p => p.start + '' === key); touch = { x: M + 20, y: mid }; if (p.word) { reach.set(0).to(1500, { duration: 1100 }); lift.set(7).to(0, { duration: 700 }); } }
  }
  was = key; redraw();
}

// ---------- the opening ----------
// Nothing is laid on top of the timetable. Time arrives at now, and the film comes down on what is there.
function play(visit) {
  const first = visit === 'first', t = clock(), i = all.findIndex(p => t >= p.start && t < p.end), on = all[i], s = table.at(now());
  explain(false); push.set(0); tick(true);
  const width = on?.word ? measure(on.word).wide * fs : 200; touch = wide && on ? { x: on.x - home, y: on.y } : { x: M + width * .12, y: mid + cap * .1 };
  if (on?.word) { // in class: the number is right behind the film, and contact runs across it
    lift.set(first ? 11 : 5); lift.to(0, { duration: first ? 900 : 380, delay: first ? 260 : 0 });
    const all = (wide ? 500 : W) * 1.7; reach.set(first ? -150 : 60); reach.to(all, { duration: first ? 1600 : 600, velocity: first ? 500 : 0 });
  } else if (s.phase === 'done') { // the last room lets go and sinks away
    const last = all.findLast(p => p.end <= t); T.set(last.end - .01); home = homeAt(last.end - .01); S.set(home); home = homeAt(t); touch = { x: M + 30, y: mid };
    lift.set(0); reach.set(first ? 420 : 200); reach.to(-260, { duration: first ? 860 : 330 }); lift.to(first ? 9 : 6, { duration: first ? 660 : 260 });
    const d = first ? 460 : 90; T.to(t, { duration: first ? 900 : 420, delay: d }); S.to(home, { duration: first ? 1000 : 520, delay: d - 60 }); lift.to(0, { duration: first ? 1000 : 520, delay: d + 100 });
  } else { // nothing touches: the next room comes as near as it really is, and stops there
    const back = first ? 300 : 45; T.set(Math.min(t, Math.max(t - back, gapSince(t) + 31))); T.to(t, { duration: first ? 1150 : 420 });
    lift.set(first ? 16 : 4); lift.to(0, { duration: first ? 1100 : 420 }); reach.set(-2000);
  }
}
// The numbers on the screen are set at once, the rest of the semester's one at a time when nothing moves.
function fill() { const w = film?.missing(); if (w) { if (![S, T, push, lift, reach].some(x => x.moving)) film.set(w); setTimeout(fill, 120); } }
function start() {
  ready = true; layout(); setTimeout(fill, 2600); onDraw(frame); opening(play);
  onChange(why => { if (why === 'student') { table = student(); all = places(table); layout(); } tick(); });
  addEventListener('resize', () => { if (innerWidth === W && innerHeight === H) return; layout(); tick(true); frame(); });
  $('film').addEventListener('gone', () => location.reload());
}
document.fonts.load(face(20), 'L0').then(start, start);
