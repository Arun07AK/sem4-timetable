import { me, store, now, onChange, clock, duration, TERM, MOMENTS, setMoment, goLive, isLive, addDays, daysBetween, weekdayOf, mondayOf, formatDate, minuteOf, isoOf, SECTIONS, electiveOptions, buzz, reducedMotion } from '../../../core/app.js';
import { value, layer, onDraw, redraw, after, project, rubber, opening } from '../../../core/motion.js';
import { set, align, between } from './pen.js';
import { Hand } from './hand.js';

const $ = s => document.querySelector(s), canvas = $('#word'), g = canvas.getContext('2d'), track = $('#track'), stage = $('#stage'), say = $('#say'), nav = $('#days'), foot = $('#foot');
const make = (tag, cls, html = '') => Object.assign(document.createElement(tag), { className: cls, innerHTML: html });
const esc = s => String(s).replace(/[&<]/g, c => (c === '&' ? '&amp;' : '&lt;'));
const time = m => { const c = clock(m); return `${c.h}<sup>${c.m}</sup>`; };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const hand = new Hand(), slide = value(0);

// ---------- the room there is ----------
let W, H, wide, land, col, cols = 5, box;
function measure() {
  W = innerWidth; H = innerHeight; wide = W >= 900; land = !wide && W > H;
  const m = wide ? W * .0445 : clamp(W * .0615, 20, 28), safe = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--top')) || 0;
  const h = wide ? Math.min(H * .4, W * .25) : land ? H * .42 : Math.min(134, H * .168);
  box = { x: m, y: wide ? H * .085 : land ? H * .16 : safe + Math.max(34, H * .088), w: land ? W * .42 : W - 2 * m, h, a: h * .053, b: Math.max(1, h * .0115), most: wide ? 1.7 : 1.1 };
  cols = W - 2 * m >= 1160 ? 5 : 3; col = wide ? (W - 2 * m) / cols : W;
  const d = Math.min(devicePixelRatio || 1, 3), ch = Math.ceil(box.y + h * 1.45); canvas.width = Math.round(W * d); canvas.height = Math.round(ch * d); canvas.style.width = W + 'px'; canvas.style.height = ch + 'px'; g.setTransform(d, 0, 0, d, 0, 0);
  document.body.style.setProperty('--list', box.y + box.h + 54 + 'px'); say.style.height = box.y + h * 1.2 + 'px';
}
const words = new Map();
const word = ({ text, loose }) => { if (wide) loose *= .3; /* at this size a little says enough */ const k = text + '/' + loose.toFixed(2) + '/' + W + 'x' + H; if (!words.has(k)) { if (words.size > 60) words.clear(); words.set(k, set(text, text.includes(':') ? { ...box, most: 1.04 } : box, loose)); } return words.get(k); };
const same = (a, b) => a.text === b.text && Math.abs(a.loose - b.loose) < .01;

// ---------- what a day says ----------
const pen = document.createElement('canvas').getContext('2d');
const SHORTER = { 'Ethics & Risk Mitigation in AI': 'AI Ethics', 'Computer Architecture & Organization': 'Computer Architecture', 'Graph Theory & Applications': 'Graph Theory', 'Enterprise Web Application': 'Web Application', 'Introduction to Cyber Security': 'Cyber Security', 'Introductory French': 'French', 'Introduction to Corporate Finance': 'Corporate Finance', 'Finance, Accounting & Valuation': 'Finance', 'Computer & Network Security': 'Network Security', 'Linear Algebra for AI & ML': 'Linear Algebra', 'Foundation of Data Science': 'Data Science' };
function name(b, room, note = '') { // note: what the room turns into under a finger; the name leaves space for that as well
  const lab = b.lab ? ' lab' : ''; pen.font = `500 ${wide ? 17 : W < 375 ? 19 : 20.5}px Ysabeau`;
  const all = [SHORTER[b.title] || b.title, b.short, b.tiny || b.short].map(s => s + lab); if (wide) room -= Math.max(0, pen.measureText(note).width - 46); return all.find(s => pen.measureText(s).width <= room) || all.at(-1);
}
const roomOf = b => b.room || '';
function linesOf(day, t) { // one line for each thing that starts
  const out = [], today = day.iso === t.iso, min = today ? t.minute : day.iso < t.iso ? 1e5 : -1, width = wide ? col - 46 - 54 - 26 : (land ? W * .46 : W) - 2 * box.x - 52 - 66, bs = day.blocks;
  const wait = m => { const d = Math.ceil(m - min), h = Math.round(d / 30) / 2; return !today || m <= min ? '' : 'in ' + (d <= 90 ? d + ' min' : Math.floor(h) + (h % 1 ? '½' : '') + 'h'); };
  bs.forEach((b, i) => {
    const on = min >= b.start && min < b.end, room = roomOf(b);
    out.push({ key: b.id, at: b.start, end: b.end, past: min >= b.end, now: on, block: b, text: b.undecided ? b.title : name(b, width, on || !today ? '' : wait(b.start)), right: b.undecided ? 'which?' : room || 'no room yet', note: on ? duration(Math.ceil(b.end - min)) : wait(b.start), word: room ? { text: room, loose: on || !today ? 0 : .5 } : { text: clock(b.start).text, loose: .5 }, room: !!room });
    const n = bs[i + 1]; if (n && n.start > b.end) { const here = min >= b.end && min < n.start; out.push({ key: 'free' + i, at: b.end, end: n.start, past: min >= n.start, now: here, free: true, text: 'Free', right: duration(here ? Math.ceil(n.start - min) : n.start - b.end), word: n.room ? { text: n.room, loose: 1 } : { text: clock(n.start).text, loose: 1 } }); }
  });
  if (bs.length) out.push({ key: 'end', at: day.end, past: false, last: true, text: 'Done', right: '', note: wait(day.end).replace('in ', ''), word: { text: clock(day.end).text, loose: .8 } });
  return out;
}
// What the big word should say when nobody is touching it. In college that is where; at night it is when; on a day off it
// stays what it was, the time. In the last class of the day nobody asks where they are, only when it ends.
function rest(day, t, lines) {
  const today = day.iso === t.iso, cls = lines.findIndex(l => l.now), plain = (text, loose, lit = [], up = -1, on = -1) => ({ word: { text, loose }, lit, up, on });
  if (!today) return day.blocks.length ? plain(clock(day.start).text, 1, [0]) : plain('0', 1);
  if (!day.blocks.length || t.phase === 'done') return plain(clock(t.minute).text, 1);
  const left = t.current ? t.left : t.until;
  if (t.phase === 'class') {
    const b = t.current, after = t.minute - b.start;
    if (!t.next || t.nextIso !== t.iso) if (after > 10) return plain(clock(b.end).text, clamp(t.progress, .2, .9), [cls, lines.length - 1], lines.length - 1, lines.length - 1);
    return { ...plain(b.room || clock(b.end).text, 0, [cls], cls, cls) };
  }
  const first = lines.findIndex(l => l.block === t.next);
  if (t.phase === 'gap') return plain(t.next.room || clock(t.next.start).text, clamp(left / 90, .1, 1), [cls, first], -1, first);
  return left > 150 ? plain(clock(day.start).text, 1, [first]) : plain(t.next.room || clock(day.start).text, clamp(left / 90, .1, 1), [first], first, first);
}
function heading(day, t) {
  const date = formatDate(day.iso, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', ''), gap = daysBetween(t.iso, day.iso);
  if (wide && day.iso !== t.iso) return formatDate(day.iso, { weekday: 'long', day: 'numeric' }).replace(',', '') + (day.swapped ? `, ${day.runs[0].toUpperCase() + day.runs.slice(1)}’s classes` : '');
  if (day.swapped) return `${day.iso === t.iso ? 'Today' : gap === 1 ? 'Tomorrow' : date}, with ${day.runs[0].toUpperCase() + day.runs.slice(1)}’s classes`;
  return gap === 1 ? `Tomorrow, ${date}` : date;
}
function quiet(day, t) { // a day with nothing on it
  const nx = me().nextDay(day.iso), when = nx && (daysBetween(day.iso, nx.iso) === 1 ? 'tomorrow' : daysBetween(day.iso, nx.iso) < 7 ? 'on ' + nx.name : 'on ' + formatDate(nx.iso, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', ''));
  const why = day.kind === 'weekend' ? '' : day.kind === 'exam' ? `${day.exam.name} until ${formatDate(day.exam.to)}.` : day.kind === 'over' ? `${TERM.name} is over.` : day.kind === 'class' ? 'No classes for you.' : day.label === 'No teaching' || day.label === 'No classes' ? 'No classes.' : day.label + '.';
  return { text: [why, when ? (day.kind === 'weekend' ? `Nothing until ${when.replace(/^on /, '')}.` : `Back ${when}.`) : ''].filter(Boolean), next: nx };
}

// ---------- pages ----------
let isos = [], pages = new Map(), here = 0, home = 0, T;
function calendar() {
  T = me().at(now()); isos = [];
  for (let d = TERM.teaching[0][0]; d <= TERM.exams.at(-1).to; d = addDays(d, 1)) if (weekdayOf(d) % 6 || TERM.swaps[d] || d === T.iso) isos.push(d);
  if (T.iso > isos.at(-1)) isos.push(T.iso);
  const ahead = (T.phase === 'done' || T.phase === 'before') && T.nextDay; home = Math.max(0, isos.indexOf(ahead ? T.nextDay.iso : T.iso)); if (T.iso < isos[0]) home = 0;
}
function fill(p) {
  const day = me().day(p.iso), q = day.blocks.length ? null : quiet(day, T); p.day = day;
  p.lines = q ? (q.next ? [{ ...linesOf(q.next, T)[0], note: '', soon: true }] : []) : linesOf(day, T);
  p.rest = rest(day, T, p.lines); if (q) { p.rest.on = p.rest.up = -1; p.rest.lit = []; }
  const nav = wide || land ? 104 : 92, top = land ? 20 : box.y + box.h + (wide ? 60 : 34), n = p.lines.length + 1; p.row = clamp((H - nav - top) / (wide ? tallest() : n), 26, wide ? 34 : 41);
  const sig = JSON.stringify([p.iso, heading(day, T), p.row, q?.text, p.lines.map(l => [l.key, l.text, l.right, l.past])]);
  if (sig !== p.sig) {
    p.sig = sig; p.el.style.width = `${land ? W * .5 : wide ? col - 26 : col}px`;
    p.el.innerHTML = `<h2 style="height:${p.row}px">${heading(day, T)}</h2>${q ? `<p class="note">${q.text.map(x => `<span>${esc(x)}</span>`).join(' ')}</p>` : ''}<ol></ol>`;
    const ol = p.el.querySelector('ol'); p.els = p.lines.map((l, i) => {
      const b = make('button', 'line' + (l.past ? ' past' : ''), `<span class="t">${time(l.at)}</span><span class="c">${esc(l.text)}</span><span class="r"><span class="a">${esc(l.right)}</span><span class="b"></span></span>`), li = make('li', ''); li.style.height = p.row + 'px'; b.type = 'button'; b.dataset.i = i;
      b.setAttribute('aria-label', `${clock(l.at).text}, ${l.text}${l.right ? ', ' + l.right : ''}`); li.append(b); ol.append(li); return b;
    });
  }
  p.lines.forEach((l, i) => { const b = p.els[i].querySelector('.b'), s = l.note || ''; if (b.textContent !== s) b.textContent = s; });
  light(p);
}
let picked = -1, held = null; // a line somebody tapped, and the one under a finger right now
function light(p) { // ink for what is on, or for what is being touched
  const touched = p === pages.get(isos[here]) ? held ?? (picked >= 0 ? picked : null) : null;
  p.els.forEach((el, i) => { const on = touched === null ? p.rest.lit.includes(i) && !(wide && p !== pages.get(isos[here])) : i === touched, up = touched === null ? i === p.rest.up && !!p.lines[i].note : on && p.lines[i].room && !!p.lines[i].note && !p.lines[i].soon; el.classList.toggle('lit', on); el.classList.toggle('up', !!up); if (on) el.setAttribute('aria-current', 'true'); else el.removeAttribute('aria-current'); });
}
let most = [0, '']; // on a wide screen all five days share one leading, so that the same time of day reads across
function tallest() { const a = weekFrom(here), k = isos[a] + me().who.section + me().who.PE + me().who.GE; if (most[1] !== k) { const m = isos.slice(a, a + cols).map(d => { const day = me().day(d); return day.blocks.length ? linesOf(day, T).length + 1 : 5; }); most = [Math.max(...m), k]; } return most[0]; }
function page(i) {
  const iso = isos[i]; if (!iso) return null; let p = pages.get(iso);
  if (!p) { p = { iso, el: make('section', 'day') }; pages.set(iso, p); track.append(p.el); fill(p); }
  p.el.style.transform = `translateX(${(p.at = i) * col + (wide ? box.x : land ? W * .5 : 0)}px)`; return p;
}
const weekFrom = i => { const d = isos[i], m = mondayOf(d); if (!(weekdayOf(d) % 6) && !me().day(d).blocks.length) return i; return Math.max(isos.findIndex(x => x >= m), i - cols + 1); /* a working Saturday is a sixth day, so Monday makes room for it */ };
function keep() { // only the days around the one in view exist
  const a = wide ? weekFrom(here) : here - 1, b = wide ? a + cols - 1 : here + 1; for (let i = a; i <= b; i++) page(i);
  for (const [iso, p] of pages) { const i = isos.indexOf(iso); if (i < a - 5 || i > b + 5 || i < 0) { p.el.remove(); pages.delete(iso); } }
}
const shelf = i => -(wide ? weekFrom(i) : i) * col;
const cur = () => pages.get(isos[here]);

// ---------- the word ----------
const current = () => { const p = cur(); return picked >= 0 && p.lines[picked] ? p.lines[picked].word : p.rest.word; };
function speak() {
  const p = cur(), w = current(), l = picked >= 0 ? p.lines[picked] : p.lines[p.rest.on]; say.textContent = l ? `${w.text}. ${l.text}${l.note ? ', ' + l.note : ''}` : `${w.text}. ${p.el.querySelector('h2').textContent}`;
}
// What the opening still means to do. Whatever somebody does first wins.
let plans = []; const later = (ms, fn) => plans.push(after(ms, fn)), calm = () => { for (const off of plans) off(); plans = []; };
const aim = (w, spring, o) => { calm(); hand.aim(word(w), spring, w.text, o); };
function show(spring = { duration: 520, bounce: .08 }) { const w = current(); aim(w, spring); cur() && light(cur()); speak(); }
const pairs = new Map();
function half(a, b, s) { // the word between two words
  if (same(a, b) || s <= 0) return [word(a), a.text]; if (s >= 1) return [word(b), b.text];
  const k = `${a.text}/${a.loose}>${b.text}/${b.loose}/${W}x${H}`; if (!pairs.has(k)) { if (pairs.size > 40) pairs.clear(); pairs.set(k, align(word(a), word(b))); }
  return [between(pairs.get(k), s, 5), k];
}
const steep = x => { const s = clamp((x - .22) / .56); return s * s * (3 - 2 * s); };

// ---------- going somewhere ----------
function go(i, { velocity, duration = 460 } = {}) {
  i = clamp(i, 0, isos.length - 1); const was = here, far = Math.abs(shelf(i) - slide.x) / col; picked = -1; held = null; here = i; keep();
  if (!wide && far > 5) { const old = pages.get(isos[was]), side = i > was ? i - 1 : i + 1; for (const p of pages.values()) p.el.style.visibility = ''; const q = pages.get(isos[side]); if (q) q.el.style.visibility = 'hidden'; if (old) old.el.style.transform = `translateX(${side * col}px)`; slide.set(-side * col); after(700, () => { if (q) q.el.style.visibility = ''; keep(); }); }
  slide.to(shelf(i), { duration, bounce: 0, ...(velocity === undefined ? {} : { velocity }) }); show({ duration: 560, bounce: .06 }); days(); for (const p of pages.values()) light(p);
}
let weekKey = '';
function days() {
  const d = isos[here], m = mondayOf(weekdayOf(d) % 6 || me().day(d).blocks.length ? d : addDays(d, 2)), all = isos.map((iso, i) => ({ iso, i })).filter(x => x.iso >= m && x.iso < addDays(m, 7) && (weekdayOf(x.iso) % 6 || me().day(x.iso).blocks.length)), key = all.map(x => x.iso).join();
  if (key !== weekKey) { weekKey = key; nav.replaceChildren(...all.map(x => { const b = make('button', '', formatDate(x.iso, { weekday: 'short' })); b.type = 'button'; b.dataset.iso = x.iso; b.setAttribute('aria-label', formatDate(x.iso, { weekday: 'long', day: 'numeric', month: 'long' })); return b; })); }
  for (const b of nav.children) { const on = b.dataset.iso === d; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'date'); else b.removeAttribute('aria-current'); }
}
nav.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { const i = isos.indexOf(b.dataset.iso); if (i === here) back(); else go(i); } });
const back = () => { if (here !== home) go(home); else { picked = -1; held = null; show({ duration: 520, bounce: .2 }); } };
// Pressing the word asks it the other question: not where but until when. It says so for as long as it is held, and a moment longer.
let asked = 0;
const until = () => { const p = cur(), l = picked >= 0 ? p.lines[picked] : p.lines[p.rest.on] || p.lines[0], w = current(); if (!l) return null; const at = l.now || l.past || picked >= 0 && !l.last ? l.end ?? l.at : l.at, t = clock(at).text; return t === w.text ? (l.block?.room ? { text: l.block.room, loose: w.loose } : null) : { text: t, loose: w.loose }; };
say.addEventListener('pointerdown', e => { const w = !panel && until(); if (e.button || !w || here !== home) return; const k = asked = performance.now(); aim(w, { duration: 420, bounce: .06 }); const off = () => { removeEventListener('pointerup', off); removeEventListener('pointercancel', off); after(Math.max(0, 900 - (performance.now() - k)), () => { if (asked === k && !touch) { asked = 0; show({ duration: 520, bounce: .16 }); } }); }; addEventListener('pointerup', off); addEventListener('pointercancel', off); });
say.addEventListener('click', () => { if (!asked || here !== home) back(); });

// ---------- hands ----------
// Down the lines, the word bends from one to the next under the thumb, and springs back when it is let go.
// Across them, the next day comes. A tap leaves the word where it was put.
let touch = null;
const lineAt = (p, y) => { const r = p.top; return (y - r) / p.row - .5; };
stage.addEventListener('pointerdown', e => {
  if (e.button || touch || panel) return; const p = wide ? pages.get([...pages.values()].find(q => q.el.contains(e.target))?.iso) : cur(); if (!p) return;
  const ol = p.el.querySelector('ol').getBoundingClientRect(); p.top = ol.top; const inside = e.clientY > ol.top - 4 && e.clientY < ol.bottom + 4 && !!p.lines.length;
  touch = { id: e.pointerId, x: e.clientX, y: e.clientY, p, mode: null, inside, from: slide.x, trail: [[e.clientX, performance.now()]], t: performance.now() };
  if (inside && !wide) touch.hold = setTimeout(() => { if (touch && !touch.mode) { touch.mode = 'lines'; try { stage.setPointerCapture(touch.id); } catch { /* gone */ } under(e.clientY); } }, 130);
});
function under(y) {
  const p = touch.p, n = p.lines.length, f = clamp(lineAt(p, y), 0, n - 1), i = Math.min(Math.floor(f), Math.max(0, n - 2)), s = n > 1 ? steep(f - i) : 0, near = clamp(Math.round(f), 0, n - 1);
  const [shape, key] = half(p.lines[i].word, (p.lines[i + 1] || p.lines[i]).word, s); calm(); hand.aim(shape, { duration: 150 }, key, { kick: 0, steady: true });
  if (held !== near) { if (held !== null && touch.moved) buzz(4); held = near; light(p); }
}
stage.addEventListener('pointermove', e => {
  if (!touch || e.pointerId !== touch.id) { if (!touch && wide && e.pointerType === 'mouse') hover(e); return; }
  const dx = e.clientX - touch.x, dy = e.clientY - touch.y; touch.trail.push([e.clientX, performance.now()]); while (touch.trail.length > 2 && performance.now() - touch.trail[0][1] > 70) touch.trail.shift();
  if (!touch.mode && Math.hypot(dx, dy) > 7) { clearTimeout(touch.hold); touch.mode = Math.abs(dx) > Math.abs(dy) || !touch.inside ? (wide ? 'none' : 'days') : 'lines'; touch.from = slide.x - dx; try { stage.setPointerCapture(e.pointerId); } catch { /* gone */ } picked = -1; }
  if (touch.mode === 'lines') { touch.moved = true; under(e.clientY); }
  if (touch.mode === 'days') {
    let x = touch.from + dx; const lo = -(isos.length - 1) * col; if (x > 0) x = rubber(x, col); if (x < lo) x = lo + rubber(x - lo, col); slide.set(x);
    const f = clamp(-x / col, 0, isos.length - 1), i = Math.min(Math.floor(f), isos.length - 2), a = page(i), b = page(i + 1); if (a && b) { const [shape, key] = half(a.rest.word, b.rest.word, f - i); calm(); hand.aim(shape, { duration: 130 }, key, { kick: 0, steady: true }); }
  }
});
function lift(e) {
  if (!touch || e.pointerId !== touch.id) return; clearTimeout(touch.hold); const k = touch; touch = null;
  if (k.mode === 'days') { const [x0, t0] = k.trail[0], [x1, t1] = k.trail.at(-1), v = performance.now() - t1 > 90 || t1 - t0 < 4 ? 0 : (x1 - x0) / (t1 - t0) * 1000, start = Math.round(-k.from / col), went = -project(slide.x, v, .9955) / col - start, to = start + (Math.abs(went) > .33 ? Math.sign(went) : 0); go(to, { velocity: v, duration: 420 }); return; }
  held = null;
  if (k.mode === 'lines') { if (k.moved || k.p !== cur()) { picked = -1; show({ duration: 560, bounce: .22 }); } else choose(k.p, clamp(Math.round(lineAt(k.p, k.y)), 0, k.p.lines.length - 1)); }
  else if (!k.mode && e.type === 'pointerup') { if (k.inside) choose(k.p, clamp(Math.round(lineAt(k.p, k.y)), 0, k.p.lines.length - 1)); else if (picked >= 0) back(); }
}
stage.addEventListener('pointerup', lift); stage.addEventListener('pointercancel', lift);
function choose(p, i) {
  const l = p.lines[i]; if (!l) return; if (l.block?.undecided) return ask(l.block); if (l.soon) return go(isos.indexOf(me().nextDay(p.iso).iso));
  const j = isos.indexOf(p.iso); if (j !== here) { here = j; days(); }
  picked = picked === i ? -1 : i; show({ duration: 460, bounce: .1 }); for (const q of pages.values()) light(q);
}
// With a mouse there is no need to press.
let over = null;
function hover(e) { const b = e.target.closest?.('.line'), p = b && [...pages.values()].find(q => q.el.contains(b)), i = b ? +b.dataset.i : -1, k = b ? p.iso + i : null; if (k === over) return; over = k; if (b) { const l = p.lines[i]; aim(l.word, { duration: 420, bounce: .05 }); for (const q of pages.values()) q.els.forEach((el, j) => el.classList.toggle('on', q === p && j === i)); } else unhover(); }
function unhover() { over = null; for (const q of pages.values()) q.els.forEach(el => el.classList.remove('on')); show({ duration: 620, bounce: .12 }); }
stage.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && over) unhover(); });
addEventListener('keydown', e => {
  if (panel) { if (e.key === 'Escape') shut(); return; } if (e.metaKey || e.ctrlKey || e.altKey) return;
  const p = cur(), step = d => { const at = picked >= 0 ? picked : p.rest.on; picked = clamp(at + d, 0, p.lines.length - 1); show({ duration: 420 }); };
  if (e.key === 'ArrowRight') go(here + 1); else if (e.key === 'ArrowLeft') go(here - 1); else if (e.key === 'ArrowDown') step(1); else if (e.key === 'ArrowUp') step(-1);
  else if (e.key === 'Escape' || e.key === 'Home') back(); else if (e.key === 'PageDown') go(here + 5); else if (e.key === 'PageUp') go(here - 5); else return; e.preventDefault();
});
track.addEventListener('click', e => { if (e.detail === 0) { const b = e.target.closest('.line'), p = b && [...pages.values()].find(q => q.el.contains(b)); if (p) choose(p, +b.dataset.i); } }); // Enter on a focused line

// ---------- asking ----------
// Questions are asked in the same place and the same way as everything else: lines of type that bend the word.
let panel = null; const aside = value(0);
function open(head, note, items, rest) {
  const first = !panel, el = make('section', 'day ask'), born = performance.now() /* the tap that asked must not also answer */; const n = items.length + 1, row = clamp((H - 92 - box.y - box.h - 34 - (note ? 110 : 0)) / n, 30, wide ? 36 : 44);
  el.innerHTML = `<h2 style="height:${row}px">${esc(head)}</h2>${note ? `<p class="note">${esc(note)}</p>` : ''}<ol></ol>`; el.style.width = wide ? '440px' : land ? W * .5 + 'px' : W + 'px';
  const ol = el.querySelector('ol'); const els = items.map(it => { const b = make('button', 'line', `<span class="t">${it.t || ''}</span><span class="c">${esc(it.c)}</span><span class="r"><span class="a">${esc(it.r || '')}</span></span>`), li = make('li', ''); if (!it.t) b.style.gridTemplateColumns = '1fr auto'; b.querySelector('.t').hidden = !it.t; li.style.height = row + 'px'; b.type = 'button'; li.append(b); ol.append(li); b.addEventListener('click', () => { if (performance.now() - born > 320) it.go(); }); return b; });
  const old = panel; panel = { el, items, els, rest, row }; stage.append(el); el.style.transform = `translateX(${wide ? box.x : land ? W * .5 : 0}px)`;
  const l = layer(el, { x: W * .3, opacity: 0 }); l.to({ x: wide ? box.x : land ? W * .5 : 0, opacity: 1 }, { duration: 420 }); panel.layer = l; old?.layer.to({ x: -W * .3, opacity: 0 }, { duration: 300 }); if (old) after(320, () => { old.layer.remove(); old.el.remove(); });
  let down = false; const at = y => clamp(Math.floor((y - ol.getBoundingClientRect().top) / row), 0, items.length - 1), look = y => { const i = at(y); els.forEach((b, j) => b.classList.toggle('on', j === i)); if (items[i].word) aim(items[i].word, { duration: 320 }); };
  ol.addEventListener('pointerdown', e => { down = true; look(e.clientY); }); ol.addEventListener('pointermove', e => { if (down || e.pointerType === 'mouse') look(e.clientY); });
  const off = () => { down = false; els.forEach(b => b.classList.remove('on')); if (panel?.el === el && rest) aim(rest, { duration: 500, bounce: .15 }); }; ol.addEventListener('pointerup', () => { down = false; }); ol.addEventListener('pointerleave', off); ol.addEventListener('pointercancel', off);
  if (rest) aim(rest, { duration: 520 }); if (first) aside.to(1, { duration: 380 }); nav_(); track.inert = true; nav.inert = true;
}
const nav_ = () => { nav.style.pointerEvents = panel ? 'none' : ''; footer(); };
function shut() { const p = panel; if (!p || !me()) return; panel = null; p.layer.to({ x: W * .3, opacity: 0 }, { duration: 300 }); after(320, () => { p.layer.remove(); p.el.remove(); }); aside.to(0, { duration: 420 }); track.inert = false; nav.inert = false; nav_(); calendar(); rebuild(); show({ duration: 560 }); }
const sec = s => ({ text: s, loose: .4 });
function askBatch() { open(me() ? 'Which section are you in?' : TERM.name, me() ? '' : 'Which section are you in?', [1, 2, 3].map(n => ({ c: `3Q${n}1 to 3Q${n}5`, word: sec(`3Q${n}`), go: () => askSection(n) })), sec('3Q')); }
function askSection(n) { open(`3Q${n}, and then?`, '', SECTIONS.filter(s => s[2] === String(n)).map(s => ({ c: s, word: sec(s), go: () => { store.set({ section: s, PE: '', GE: '' }); weekKey = ''; if (panel) shut(); } })), sec(`3Q${n}`)); }
function ask(b) { // an elective hour nobody has claimed yet
  const seen = new Set(), here = b.options.filter(o => !seen.has(o.pick) && seen.add(o.pick)), title = o => SHORTER[o.title] || o.title;
  open('Which of these is yours?', '', here.map(o => ({ c: title(o), r: o.room || '', word: o.room ? { text: o.room, loose: .3 } : null, go: () => { store.set({ [b.elective]: o.pick }); shut(); } })).concat({ c: 'None of these, or not sure', go: shut }), { text: clock(b.start).text, loose: .6 });
}
function about() {
  const live = { c: 'Back to the real time', go: () => { goLive(); shut(); replay('return'); } };
  open(TERM.sample.short, TERM.sample.long, [{ c: 'Try another moment', go: moments }, ...(isLive() ? [] : [live])], { text: clock(minuteOf(now())).text, loose: 1 });
}
function moments() { open('Another moment', '', MOMENTS.map(m => ({ t: time(minuteOf(m.t)), c: m.name, word: { text: clock(minuteOf(m.t)).text, loose: .3 }, go: () => { setMoment(m.t); shut(); replay('return'); } })), { text: clock(minuteOf(now())).text, loose: 1 }); }
function footer() {
  const a = make('button', '', panel ? (me() ? 'Back' : '') : me() ? `${TERM.name}, ${me().who.section}` : ''), b = make('button', '', TERM.sample && !panel && me() ? TERM.sample.short : ''); a.type = b.type = 'button'; a.onclick = panel ? shut : askBatch; b.onclick = about; if (a.textContent && !panel) a.setAttribute('aria-label', `Section ${a.textContent}. Change`);
  foot.replaceChildren(...[a, b].filter(x => x.textContent));
}

// ---------- drawing ----------
let fillStyle = '#000'; const replay = v => window.__opening?.replay(v);
function dusk() { const h = T ? T.minute / 60 : 12, night = h >= 19 || h < 6; document.documentElement.classList.toggle('night', night); fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim(); document.querySelector('meta[name=theme-color]')?.setAttribute('content', night ? '#24090f' : '#e6d2ce'); }
let inked = ''; // what the canvas already shows, so that a list sliding past does not redraw a word that is standing still
onDraw(() => {
  const show = hand.still ? [hand.name, hand.at, W, H, fillStyle].join() : ''; if (!show || show !== inked) { inked = show; g.clearRect(0, 0, W, canvas.height); const path = new Path2D(); hand.draw(path); g.fillStyle = fillStyle; g.fill(path); }
  if (lifts.length) { for (const l of lifts) l.draw(); if (lifts.every(l => l.v.x > .999)) lifts = []; }
  const s = aside.x; track.style.transform = `translate3d(${(slide.x - s * W * (wide ? .12 : .3)).toFixed(2)}px,0,0)`; if (!lifts.length) track.style.opacity = nav.style.opacity = s ? clamp(1 - s * 1.6).toFixed(3) : '';
});
function rebuild() { for (const p of pages.values()) p.el.remove(); pages.clear(); weekKey = ''; here = clamp(home, 0, isos.length - 1); picked = -1; held = null; keep(); slide.set(shelf(here)); days(); footer(); dusk(); speak(); }

// ---------- the opening ----------
// It starts as the time, because that is what you read on your phone a second ago, and turns into the answer.
let lifts = [];
function play(visit) {
  calm(); for (const l of lifts) l.el.style.transform = l.el.style.opacity = ''; lifts = []; T = me()?.at(now());
  panel = null; aside.set(0); track.inert = nav.inert = false; nav.style.pointerEvents = ''; for (const el of stage.querySelectorAll('.ask')) el.remove(); const first = visit === 'first', tick = clock(minuteOf(now())).text;
  if (!me()) { dusk(); hand.put(word({ text: tick, loose: 1 }), tick); track.style.opacity = 0; if (first && !reducedMotion()) later(300, askBatch); else askBatch(); return; }
  calendar(); rebuild();
  if (reducedMotion()) { hand.put(word(current()), current().text); return; }
  const w = current(), off = w.text === tick, mins = T.current ? Math.min(T.left, T.minute - T.current.start) : T.until ?? 999, easy = w.loose > .25, wait = first ? 240 : 0, pace = first ? 640 : 300 + 130 * clamp(mins / 12);
  hand.put(word({ text: tick, loose: off || easy ? 0 : 1 }), tick);
  // In class the strokes snap to attention. With time to spare they arrive and then let go, slowly.
  const go = () => { if (off) return aim(w, { duration: 1700, bounce: .1 }, { kick: .5 }); aim(easy ? { text: w.text, loose: 0 } : w, { duration: pace }); if (easy) later(pace * .75, () => aim(w, { duration: 1500, bounce: .12 }, { kick: 0 })); };
  if (wait) later(wait, go); else go();
  if (!first) return;
  // The line you are on was there from the first pixel. The rest of the day opens out of it, up and down, like a book that is
  // let go, and how dark a line is depends only on how far it has come.
  for (const p of wide ? pages.values() : [cur()]) {
    const lines = [p.el.querySelector('h2'), ...p.el.querySelectorAll('.note'), ...p.els], skip = lines.length - p.els.length, at = p.rest.on >= 0 ? p.rest.on + skip : p.rest.lit.length ? p.rest.lit[0] + skip : Math.max(0, skip - 1); if (p === cur()) lines.push(nav, foot);
    lines.forEach((el, k) => {
      const d = k - at, far = Math.abs(d); if (!d && p === cur()) return; const gone = el === nav || el === foot ? 0 : -Math.sign(d) * p.row * (.3 + .1 * far);
      const v = value(0); v.to(1, { duration: 560 + 42 * far, delay: wait + 60 + 16 * far }); lifts.push({ v, el, draw() { const x = v.x; el.style.transform = x < .999 && gone ? `translateY(${(gone * (1 - x)).toFixed(2)}px)` : ''; el.style.opacity = x < .999 ? clamp((x - .12) / .8).toFixed(3) : ''; } });
    });
  }
}
onChange(why => {
  if (!me() || panel && why === 'time') return; const was = T; calendar(); if (!pages.size || why === 'student') { rebuild(); show(); return; }
  const moved = was && isos.indexOf(was.iso) >= 0 && here === home ? false : true; for (const p of pages.values()) fill(p); dusk();
  if (!touch && here !== home && was && (was.iso !== T.iso || was.phase !== T.phase) && picked < 0) return go(home, { duration: 900 });
  if (!touch && !over) { const before = hand.name, w = current(); if (w.text !== before || Math.abs((hand.loose ?? w.loose) - w.loose) > .03) show({ duration: 1000, bounce: 0 }); hand.loose = w.loose; } redraw();
});
addEventListener('resize', () => { if (innerWidth === W && innerHeight === H) return; measure(); words.clear(); pairs.clear(); if (me()) { rebuild(); } hand.put(word(panel?.rest || current()), current().text); redraw(); });
measure(); document.fonts.load('500 20px Ysabeau').then(() => { if (me() && pages.size && !panel) { for (const p of pages.values()) { p.sig = ''; fill(p); } } });
opening(play);
