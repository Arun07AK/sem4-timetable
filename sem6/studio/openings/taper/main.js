import { me, now, timetable, onChange, setMoment, goLive, isLive, MOMENTS, TERM, clock, duration, formatDate, daysBetween, isoOf, minuteOf, mondayOf, addDays, buzz } from '../../../core/app.js';
import { opening, value, layer, onDraw, redraw, after, drag, project, rubber } from '../../../core/motion.js';
import { world, LEAD } from './world.js';
import { palette } from './colour.js';

const $ = id => document.getElementById(id), c = $('c'), g = c.getContext('2d'), root = document.documentElement;
let table = me() || timetable({ section: '3Q11', PE: 'UCS551', GE: 'UMA069' }), W = world(table);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

// ---------- the page, in numbers ----------
let w = 0, h = 0, s = {};
function measure() {
  w = innerWidth; h = innerHeight; const dpr = Math.min(3, devicePixelRatio || 1);
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const pad = getComputedStyle($('week')), safeB = parseFloat(pad.bottom) - 10 || 0, safeT = parseFloat(getComputedStyle($('top')).top) - 4 || 0;
  if (w >= 900) {
    const num = Math.min(300, h * .3), hyC = h * .74, nx = Math.round(w * .0667), room = Math.min(76, h * .084);
    s = { nx, k: Math.min((w - nx * 2) / 420, (hyC - 54 - 22 - room - num * .65 - 32) / 100), top: 54, title: 22, room, num, small: 19, inTooth: 24, nav: 138, foot: 66, glyph: Math.min(.4, (w - nx * 2) / 5 / 640), hyC, hyF: h * .42, hyZ: h * .5, wide: true };
  } else {
    const room = Math.min(58, w * .148), num = Math.min(194, w * .495, h * .24), hyC = h - 84 - safeB - h * .135, top = (h < 700 ? 54 : 64) + safeT;
    s = { nx: 24, k: Math.min((w - 48) / 128, (hyC - top - 17 - room - num * .65 - 34) / 100), top, title: 17, room, num, small: 17, inTooth: 20, nav: 84 + safeB, foot: 46 + safeB, glyph: (w / 5 - 14) / 550, hyC, hyF: h * .385, hyZ: Math.max(200, h * .315) };
  }
  root.style.setProperty('--top', s.top - 4 + 'px'); root.style.setProperty('--nx', s.nx + 'px'); root.style.setProperty('--list', s.hyZ + (h < 700 ? 80 : 96) + 'px');
  root.style.setProperty('--row', clamp((h - s.nav - s.hyZ - (h < 700 ? 84 : 108)) / 6.4, 34, 52) + 'px');
}

// ---------- what moves ----------
// p: where now is on the horizon. rise: the day standing up, first visit only. z: 0 close, 1 the whole day in view.
// hy: the horizon when close. kF: the scale of the whole-day view. slip: what the number still has to travel after a jump.
const p = value(0), rise = value(1), z = value(0), hyN = value(0), kF = value(.6), slip = value(0), figs = value(2), swap = value(1);
let live = true, held = null, drawn = null, words = null, old = null, back = false;
const far = layer($('far'), { y: 0, opacity: 0 });

const hyFor = kind => (kind === 'free' ? s.hyF : s.hyC);
const focus = q => W.nextDay(q) || W.days.at(-1);
const away = q => { const d = focus(q); return q < d.w0 ? (s.wide ? 150 : 52) * Math.min(1, (d.w0 - q) / 210) : 0; };
const kFor = q => { const d = focus(q); return Math.min(s.wide ? s.k : .8, (w - s.nx * 2 - away(q)) / Math.max(200, d.w1 - Math.max(q, d.w0))); };
const nameOf = (b, full) => (full ? b.title : b.short) + (b.lab ? ' lab' : '');

// One short line, only when there is something worth knowing.
function aside(o, b) {
  const day = o.day.day, i = W.teeth.indexOf(o), nx = W.teeth[i + 1];
  if (day.swapped) return `${day.runs[0].toUpperCase() + day.runs.slice(1)}’s classes today`;
  if (o.kind !== 'class') return ''; if (day.blocks.at(-1) === b) return 'Last one today';
  return nx.kind === 'class' && b.room && nx.block.room === b.room ? 'Stay here for the next one' : '';
}
// What the instrument says at a place on the horizon.
function saying(q) {
  const o = W.at(q);
  if (!o) { const d = focus(q).day; return { key: 'flat' + d.iso, kind: 'flat', small: `${clock(d.start).text} to ${clock(d.end).text}`, brief: '', big: d.name, left: 0 }; }
  const b = o.kind === 'class' ? o.block : W.teeth[W.teeth.indexOf(o) + 1].block, tail = o.kind === 'free' ? ` at ${clock(b.start).text}` : '';
  return { key: b.id + o.iso, tooth: o, kind: o.kind, small: nameOf(b, true) + tail, brief: nameOf(b) + tail, big: b.room || (b.undecided ? 'Not picked' : 'No room yet'), left: o.w1 - q, word: o.kind === 'free' ? 'free' : 'left', aside: aside(o, b) };
}

// A spring creeps up on its target. Once it is close enough to touch, the instrument counts it as arrived.
const seen = () => { const x = p.x, to = p.target; return p.moving && x !== to && Math.abs(x - to) < .35 && W.at(x) !== W.at(to) ? to : x; };
const soft = u => { u = clamp(u); return u * u * (3 - 2 * u); };

// ---------- drawing ----------
const font = (size, weight = 400) => { g.font = `${weight} ${size}px F, system-ui, sans-serif`; };
const CAP = .65, ADV = .5367;
// Whatever changes here is changed the same way: a cut at the day's own angle passes through it, new above, old below.
function cut(x, y, wide, tall, f, up, a, b) {
  if (f <= 0) return a(); if (f >= 1) return b();
  const far2 = wide + tall, off = far2 * f - wide, L = x - 40, R = x + wide + 40, side = (gap, top) => { // the line y = Y0 +- (X - x)
    const Y = X => (up ? y + tall - off - (X - x) * -1 * -1 : y + off + (X - x)) + gap; g.beginPath(); g.moveTo(L, Y(L)); g.lineTo(R, Y(R)); g.lineTo(R, top ? y - 900 : y + 900); g.lineTo(L, top ? y - 900 : y + 900); g.closePath(); g.clip(); };
  g.save(); side(up ? -1.6 : 1.6, up); a(); g.restore(); g.save(); side(up ? 1.6 : -1.6, !up); b(); g.restore();
}
function number(v, x, base, size, up, alpha) {
  const cap = size * CAP, adv = size * ADV, n = figs.x, hi = Math.ceil(v - 1e-4), e = live ? .38 : .14, f = soft((hi - v - .5 + e) / (2 * e)), lo = hi - 1; font(size); g.globalAlpha = alpha; g.textAlign = 'left';
  const fig = (q, k) => { const t = String(Math.max(0, q)); return t[t.length - 1 - k] || ''; };
  for (let k = 0; k < 3; k++) { const a = fig(hi, k), b = f ? fig(lo, k) : a, X = x + (n - 1 - k) * adv; if (!a && !b) continue; const put = q => () => q && g.fillText(q, X, base); if (a === b) put(a)(); else cut(X, base - cap, adv, cap, f, up, put(a), put(b)); }
  g.globalAlpha = 1;
}
function heading(say) { font(s.title); return { small: say.brief && g.measureText(say.small).width > w - s.nx * 2 ? say.brief : say.small, big: say.big }; }
const write = o => () => { font(s.title); g.fillText(o.small, s.nx, s.top + s.title * .7); font(s.room); g.letterSpacing = '-0.02em'; g.fillText(o.big, s.nx - s.room * .05, s.top + s.title * .7 + s.room); g.letterSpacing = '0px'; };

let ink, shown = ''; const bar = document.querySelector('meta[name=theme-color]');
function frame() {
  const q = seen(), zz = clamp(z.x), kf = kF.x, k = s.k * (1 - zz) + kf * zz, hy = hyN.x * (1 - zz) + s.hyZ * zz, up = rise.x;
  const say = held || saying(q), near = s.wide && say.kind !== 'flat' ? 1 : Math.max(0, 1 - zz * 2.2), fd = focus(q), off = away(q);
  const X = a => s.nx + (a - q) * s.k * (1 - zz) + (off ? off + (a - fd.w0) * kf : (a - q) * kf) * zz;
  ink = palette(now(), live && !W.at(q) && W.at(p.target) === null ? now() : W.toT(q));
  g.fillStyle = ink.ground; g.fillRect(0, 0, w, h);
  const vis = []; for (let i = W.index(q); i < W.teeth.length && X(W.teeth[i].w0) < w; i++) if (W.teeth[i].w1 > q) vis.push(W.teeth[i]);
  const lift = x => (up >= 1 ? 1 : clamp(up * 1.9 - (x - s.nx) / w * .9, 0, 1));
  const light = new Path2D(), dark = new Path2D();
  for (const o of vis) { if (o.lead && (zz > .01 || q < o.w0 - 1)) continue; const a = Math.max(o.w0, q), x = X(a), d = (o.w1 - a) * k * lift(x), e = o.kind === 'class' ? d : -d, P = o.kind === 'class' ? dark : light; P.moveTo(x, hy); P.lineTo(x, hy - e); P.lineTo(x + d, hy); P.closePath(); }
  g.fillStyle = ink.free; g.fill(light);
  // Words are drawn dark, then the classes over them, then the same words again in light wherever a class covers them.
  const talk = () => {
    if (near > .01 && words) { g.textAlign = 'left'; g.globalAlpha = near; if (old && swap.x < 1) cut(s.nx - 6, s.top - 4, s.room * 4.6, s.room + s.title + 8, back ? 1 - swap.x : swap.x, say.kind === 'free', write(back ? words : old), write(back ? old : words)); else write(words)(); g.globalAlpha = 1; }
    if (say.kind === 'flat' || near < .01) return;
    const left = held ? Math.max(0, held.end - q) : say.left, size = s.num * (1 - .14 * clamp(figs.x - 2)), cap = size * CAP, y = standing(say.kind, left, hy, cap) + slip.x;
    number(held ? held.show : say.left, s.nx - size * .045, y, size, say.kind === 'free', near);
    font(s.small); g.globalAlpha = near; g.fillText('min ' + say.word, s.nx + figs.x * size * ADV + 6, say.kind === 'class' ? y - cap + s.small * .7 : y); // on the side away from the horizon, where nothing crosses it
    if (say.aside) g.fillText(say.aside, s.nx, say.kind === 'class' ? hy + s.small * 2.9 : y + s.small * 2.2); g.globalAlpha = 1;
  };
  g.fillStyle = ink.text; talk(); font(s.small);
  for (const o of vis) { // the hours, in the empty corner beside each meeting point
    if ((zz > .5 && !s.wide) || (o.lead && q < o.w0 - 1)) continue; const x1 = X(o.w1), nx = W.teeth[W.teeth.indexOf(o) + 1], up2 = nx && Math.abs(nx.w0 - o.w1) < 1 && nx.kind === 'class', a = s.wide ? 1 : near;
    g.globalAlpha = up < 1 ? a * clamp(lift(x1) * 2) : a; if (x1 < w) g.fillText(clock(o.to).text, x1 + 7, up2 ? hy + s.small * 1.2 : hy - s.small * .5);
    if (o.kind === 'free' && !o.lead && o !== say.tooth) { const room = (o.w1 - o.w0) * k; g.globalAlpha = a * clamp((room - 112) / 14) * (up < 1 ? clamp(lift(x1 - room) * 3 - 2) : 1); g.fillStyle = ink.onFree; g.fillText('Free', x1 - room + 10, hy + s.small * 1.5); g.fillText(duration(o.to - o.from), x1 - room + 10, hy + s.small * 2.75); g.fillStyle = ink.text; }
  }
  g.globalAlpha = 1; g.fillStyle = ink.cls; g.fill(dark);
  const top = vis.reduce((t, o) => (o.kind === 'class' ? Math.min(t, hy - (o.w1 - Math.max(o.w0, q)) * k) : t), hy), low = say.kind === 'class' ? standing('class', held ? Math.max(0, held.end - q) : say.left, hy, s.num * CAP) + slip.x + 8 : s.top + s.title + s.room + 8;
  g.save(); g.clip(dark); g.fillStyle = ink.onCls; if (top < low) talk();
  for (const o of vis) if (o.kind === 'class') {
    const full = (o.w1 - o.w0) * k, a = clamp((full - 84) / 30) * (o === say.tooth && near > .5 ? 0 : 1) * (up < 1 ? clamp(lift(X(o.w0)) * 5 - 4) : 1); if (!a) continue; const x0 = X(o.w0) + s.inTooth * .5;
    g.globalAlpha = a; font(s.inTooth); g.fillText(o.block.room || '', x0, hy - s.inTooth * .55); font(s.small * .95); if (full > 110) g.fillText(s.wide && full > 250 ? nameOf(o.block) : o.block.tiny, x0, hy - s.inTooth * 1.6); g.globalAlpha = 1;
  }
  g.restore();
  g.fillStyle = ink.text; g.fillRect(0, hy - .5, w, 1);
  glyphs(q, up);
}
// Where the number stands: on top of the class, or hanging under the free time.
const standing = (kind, left, hy, cap) => (kind === 'class' ? Math.max(s.top + s.title + s.room + cap + 26, Math.min(hy - left * s.k - s.num * .065, hy - s.small * 2.1)) : Math.min(h - s.nav - 18, Math.max(hy + left * s.k + s.num * .085, hy + s.small * 2.2) + cap));

// The week along the bottom is the same drawing, small.
let week = [];
function glyphs(q, up) {
  const n = week.length, cw = (w - (s.wide ? s.nx * 2 : 24)) / n, left = s.wide ? s.nx : 12, base = h - s.foot, here = W.isoAt(q), T = now(), today = isoOf(T), light = new Path2D(), dark = new Path2D(), day = W.at(q) ? here : focus(q).day.iso;
  week.forEach((d, i) => {
    const span = 550 * s.glyph, x0 = left + cw * i + (s.wide ? 0 : (cw - span) / 2), o0 = W.dayOf(d.iso), on = d.iso === day, from = d.iso < today ? 1e9 : d.iso === today ? (on ? q : W.toW(T)) : on ? q : -1;
    g.fillStyle = ink.text; g.globalAlpha = on ? 1 : .84; g.fillRect(x0, base - .5, span, 1);
    font(s.wide ? 18 : 15, on ? 700 : 400); g.textAlign = s.wide ? 'left' : 'center'; g.fillText(s.wide ? d.name : d.name.slice(0, 3), s.wide ? x0 : x0 + span / 2, base + (s.wide ? 46 : 28)); g.textAlign = 'left'; g.globalAlpha = 1;
    if (o0) for (const o of o0.teeth) { if (o.lead) continue; const a = Math.max(o.w0, from); if (a >= o.w1) continue; const x = x0 + (o.from + (a - o.w0) - 480) * s.glyph, e = (o.w1 - a) * s.glyph * up, P = o.kind === 'class' ? dark : light; P.moveTo(x, base); P.lineTo(x, base - e * (o.kind === 'class' ? 1 : -1)); P.lineTo(x + e, base); P.closePath(); }
  });
  g.fillStyle = ink.free; g.fill(light); g.fillStyle = ink.cls; g.fill(dark);
}

onDraw(() => { if (!held) react(saying(seen())); frame(); });
// What has to move on its own when the finger or the clock carries us into something new.
function react(say) {
  const n = say.left > 99 ? 3 : say.left > 9 ? 2 : 1; if (say.kind !== 'flat' && n !== figs.target) figs.to(n, { duration: 340 });
  if (!drawn) { drawn = say; words ||= heading(say); return; }
  if (drawn.tooth !== say.tooth) {
    const hy = hyN.x, cap = s.num * CAP;
    if (say.kind !== 'flat') { if (hyN.target !== hyFor(say.kind)) hyN.to(hyFor(say.kind), { duration: 640 }); if (drawn.kind !== 'flat') slip.set(standing(drawn.kind, drawn.left, hy, cap) + slip.x - standing(say.kind, say.left, hy, cap)).to(0, { duration: 560 }); }
    if (drawn.key !== say.key) { old = words; words = heading(say); back = !!(say.tooth && drawn.tooth && say.tooth.w0 < drawn.tooth.w0); swap.set(0).to(1, { duration: 460 }); }
    else { const a = heading(say); if (a.small !== words.small) { old = words; words = a; back = false; swap.set(0).to(1, { duration: 460 }); } }
  }
  drawn = say;
}

// ---------- words that are not in the picture ----------
const longName = b => { font(17); return g.measureText(nameOf(b, true)).width > w - s.nx * 2 - 138 ? nameOf(b) : nameOf(b, true); };
function tell() {
  const t = now(), a = table.at(t), q = p.target, d = focus(q), iso = isoOf(t), day = d.day, n = daysBetween(iso, day.iso), flat = live && !W.at(q);
  const when = n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n > 1 && n < 7 ? day.name : formatDate(day.iso, { day: 'numeric', month: 'short' });
  const why = { done: 'Done for today', weekend: a.today.name, holiday: a.today.label, break: a.today.label, exam: a.today.label, before: 'Before the semester', over: 'The semester is over', morning: '' }[a.phase] || '';
  $('why').textContent = (flat && (why || (n === 0 && `${day.blocks.length} classes, until ${clock(day.end).text}`))) || `${day.swapped ? day.label : n === 0 ? 'Today' : formatDate(day.iso)}, ${n === 0 && q > d.w0 ? '' : clock(day.start).text + ' '}to ${clock(day.end).text}`;
  $('day').textContent = flat && a.phase === 'over' ? 'Done' : flat ? `${when} ${clock(day.start).text}` : n === 0 && q > d.w0 ? 'Rest of today' : day.name;
  const rows = flat && a.phase === 'over' ? [] : day.blocks.filter(b => n !== 0 || q < d.w0 || d.w0 + b.end - day.start > q);
  $('list').replaceChildren(...rows.map(b => { const li = document.createElement('li'), bt = document.createElement('button'); for (const x of [clock(b.start).text, b.room || '', longName(b)]) { const e = document.createElement('span'); e.textContent = x; bt.append(e); } bt.onclick = () => look(d.w0 + b.start - day.start); li.append(bt); return li; }));
  const say = saying(here()); $('say').textContent = say.kind === 'flat' ? `${why || 'No class now'}. Next: ${when} at ${clock(day.start).text}, ${day.blocks[0].title}, ${day.blocks[0].room || 'room not announced'}.` : `${Math.round(say.left)} minutes ${say.word}. ${say.small}, ${say.big}.`;
  const at = clock(W.minuteAt(q)); if (!live) $('back').textContent = isoOf(W.toT(q)) === iso && !flat ? `${at.text} ${at.ap}, back to now` : 'Back to now'; $('back').hidden = live; $('who').hidden = !live;
  // the words outside the picture take the colour of where we are going, not of the last frame drawn
  const to = palette(t, flat ? t : W.toT(q)), key = to.text + to.ground; if (key !== shown) { shown = key; root.style.setProperty('--g', to.ground); root.style.setProperty('--ink', to.text); root.style.setProperty('--l', to.free); bar?.setAttribute('content', to.ground); }
}
function nav() {
  const q = p.target, iso = W.at(q) ? W.isoAt(q) : focus(q).day.iso, mon = mondayOf(iso); if (week[0]?.iso === mon) return;
  week = table.week(mon).filter((d, i) => i < 5 || d.blocks.length);
  $('week').replaceChildren(...week.map(d => { const b = document.createElement('button'); b.setAttribute('aria-label', `${d.name}, ${d.blocks.length ? d.blocks.length + ' classes' : d.label}`); b.onclick = () => openDay(d.iso); return b; }));
}

// ---------- going places ----------
const here = () => W.toW(Math.floor(now() / 6e4) * 6e4);
const release = () => { if (held) { drawn = null; held = null; } };
function go(to, wide, { velocity } = {}) {
  release(); const trip = Math.abs(to - p.x) * s.k > w * 1.6 && !velocity, ms = trip ? 860 : 560, o = W.at(to);
  p.to(to, { duration: ms, velocity }); kF.to(kFor(to), { duration: ms }); if (o) hyN.to(hyFor(o.kind), { duration: 640 });
  if (!wide && trip && !s.wide) { z.to(Math.max(z.x, .85), { duration: 380 }); z.to(0, { duration: 640, delay: 340 }); } else z.to(wide, { duration: 560 });
  sheet(wide); tell(); nav();
}
function sheet(f) { $('far').classList.toggle('on', !!f); far.to({ opacity: f ? 1 : 0, y: f ? 0 : 40 }, { duration: f ? 440 : 220, delay: f ? 80 : 0 }); }
const look = q => { live = false; go(q, s.wide && !W.at(q) ? 1 : 0); };
function openDay(iso) {
  const d = W.dayOf(iso), today = isoOf(now()); if (iso === today && (!live || z.target === 1 && W.at(here()))) return home();
  if (!d) { const e = W.empties.find(x => x.day.iso === iso); if (e) { live = false; go(e.w, 1); } return; }
  live = iso === today; go(live ? Math.max(here(), d.w0) : d.w0, s.wide ? 0 : 1);
}
function home() { live = true; if (isLive() === false && !new URLSearchParams(location.search).has('at') && wandered) { goLive(); wandered = false; } const to = here(); go(to, W.at(to) ? 0 : 1); }
let wandered = false, axis = null, p0 = 0, z0 = 0;
drag(document.body, {
  start: ({ e }) => { if (e.target.closest('dialog')) return false; axis = null; },
  move({ dx, dy }) {
    if (!axis) { axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; release(); p0 = p.x; z0 = z.x; p.set(p0); if (axis === 'x' && live) { live = false; $('back').textContent = 'Back to now'; $('back').hidden = false; $('who').hidden = true; } }
    if (axis === 'x') { const q = p0 - dx / (z.x > .5 ? kF.x : s.k); p.set(q < 0 ? rubber(q, 200) : q > W.end - 1 ? W.end + rubber(q - W.end, 200) : q); }
    else if (!s.wide) { z.set(clamp(z0 - dy / 300, -.06, 1.06)); far.set({ opacity: clamp(z.x * 2.6 - 1.6), y: 40 * (1 - z.x) }); $('far').classList.toggle('on', z.x > .6); }
  },
  end({ vx, vy, moved }) {
    if (!moved || !axis) return; const k = z.x > .5 ? kF.x : s.k;
    if (axis === 'y') { if (s.wide) return; const f = z.x - vy / 900 > .5 ? 1 : 0; if (z0 < .5) kF.set(kFor(p.x)); z.to(f || !W.at(p.x) ? 1 : 0, { duration: 460, velocity: -vy / 300 }); sheet(z.target); tell(); return; }
    let to = clamp(project(p.x, -vx / k, .9965), 0, W.end - 1); // flicks come to rest, and prefer to rest where a class begins
    const near = W.teeth.reduce((a, o) => (o.kind === 'class' && Math.abs(o.w0 - to) < Math.abs(a - to) ? o.w0 : a), 1e9), snap = Math.abs(near - to) < 9; to = snap ? near : Math.round(to);
    p.to(to, { duration: 620, velocity: -vx / k }); if (snap) after(300, () => buzz(6)); if (z.target > .5) kF.to(kFor(to), { duration: 620 }); else if (!W.at(to)) { kF.set(kFor(to)); } tell(); nav();
  },
});
$('back').onclick = home; $('note').onclick = () => $('about').showModal();
const sign = () => { $('who').textContent = document.title = `${TERM.name}, ${table.who.section}`; $('note').textContent = TERM.sample?.short || ''; $('note').hidden = !TERM.sample; }; sign();
$('shut').onclick = () => $('about').close();
addEventListener('keydown', e => {
  if ($('about').open || e.metaKey || e.ctrlKey || e.altKey) return; const q = p.target, to = { ArrowRight: () => W.teeth.find(o => o.kind === 'class' && o.w0 > q + .5), ArrowLeft: () => W.teeth.findLast(o => o.kind === 'class' && o.w0 < q - .5) }[e.key];
  if (to) { const o = to(); if (o) { live = false; go(o.w0, s.wide ? 0 : z.target); } } else if (e.key === 'ArrowUp' && !s.wide) go(q, 1); else if (e.key === 'ArrowDown' && !s.wide) go(q, W.at(q) ? 0 : 1);
  else if (e.key === 'Escape' || e.key === 'Home') home(); else if (week[+e.key - 1]) openDay(week[+e.key - 1].iso); else return; e.preventDefault();
});
if (TERM.sample) {
  $('long').textContent = TERM.sample.long;
  $('moments').replaceChildren(...[...MOMENTS, { name: 'Right now' }].map(m => { const li = document.createElement('li'), b = document.createElement('button'); b.textContent = m.name; b.onclick = () => { $('about').close(); live = true; if (m.t) { wandered = true; setMoment(m.t); } else goLive(); home(); }; li.append(b); return li; }));
}

// ---------- time ----------
onChange(why => {
  if (why === 'student') { table = me() || table; W = world(table); week = []; sign(); }
  if (!live) { redraw(); return; } const to = here(); if (Math.abs(to - p.target) < 1e-6) { tell(); redraw(); return; } // the place is the same, but evening or midnight may have come
  const wide = W.at(to) ? 0 : 1; if (Math.abs(to - p.target) > 30 || wide !== z.target && !W.at(p.target) !== !W.at(to)) go(to, wide); else { release(); p.to(to, { duration: 640 }); if (z.target) kF.to(kFor(to), { duration: 640 }); tell(); nav(); }
});

// ---------- waking up ----------
// Coming back, only the time you were away goes by (between 10 and 46 minutes of it).
function sinceLast() { let m = 46; try { const v = +localStorage.getItem('taper-seen'); if (v && isLive()) m = (now() - v) / 6e4; if (isLive()) localStorage.setItem('taper-seen', now()); } catch { /* private mode */ } return clamp(m, 10, 46); }
// One movement: the clock runs from where you last looked to now, and the land under the number wears down with it.
function play(visit) {
  measure(); live = true; drawn = old = null; slip.set(0); swap.set(1);
  const to = here(), say = saying(to), flat = say.kind === 'flat', first = visit === 'first', day = W.days.find(d => d.w1 > to - 1 && d.w0 - LEAD <= to);
  const was = Math.min(to, first ? Math.max((day ? day.w0 : to) - 26, to - 640) : Math.max(0, to - sinceLast())), from = W.at(was)?.kind || 'flat';
  held = flat ? { kind: 'flat' } : { ...say, show: Math.round(say.left), end: say.tooth.w1 }; words = heading(say); figs.set(flat ? 2 : String(held.show).length);
  const ms = first ? 1180 : 620;
  p.set(was).to(to, { duration: ms, delay: first ? 160 : 0 }); kF.set(kFor(to)); hyN.set(hyFor(say.kind) + (first || from === 'flat' ? 0 : .6 * (hyFor(from) - hyFor(say.kind)))).to(hyFor(say.kind), { duration: ms });
  rise.set(first || (flat && from === 'flat') ? 0 : 1).to(1, { duration: first ? 900 : 760 });
  z.set(flat && (first || from === 'flat') ? 1 : 0); if (z.x !== +flat) z.to(+flat, { duration: ms });
  $('far').classList.toggle('on', flat); far.set(flat && !z.moving ? { opacity: 1, y: 0 } : { opacity: 0, y: 28 }); if (flat && z.moving) far.to({ opacity: 1, y: 0 }, { duration: 420 });
  ink = palette(now(), now()); tell(); nav();
}
// The opening says the answer from its first frame and keeps saying it; once everything is still the instrument takes over.
onDraw(() => { if (held && !p.moving && !rise.moving && !hyN.moving && held.kind !== 'flat') { drawn = null; held = null; redraw(); } });
addEventListener('resize', () => { measure(); hyN.set(hyFor(W.at(p.target)?.kind)); kF.set(kFor(p.target)); words = heading(saying(p.target)); redraw(); });
measure(); document.fonts.load('400 20px F').finally(() => opening(play));
