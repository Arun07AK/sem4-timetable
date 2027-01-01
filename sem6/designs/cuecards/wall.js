// The week: the same cards, put up on the wall by day and hour, with him underneath looking up at them.
import { me, now, TERM, clock, formatDate, weekdayOf, mondayOf, addDays, daysBetween, SLOT_START, SLOT_MINS } from '../../core/app.js';
import { layer, value, redraw, after } from '../../core/motion.js';
import { ink, line, hash } from './ink.js';
import { board, marker, measure } from './card.js';
import { letter, canDraw } from './letters.js';
import { L, C, el, show, wallX } from './stage.js';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
export const wall = { on: false, monday: null, panels: new Map(), slide: value(0), box: null };

// One card, small. The room in his hand, the class underneath.
export function miniSVG(b, key, W, H, { now: p = 0, past = false, wide = false } = {}) {
  const q = board(key, W, H).map(c => c.map((v, i) => (i ? v * .7 + (i % 2 ? (v > W / 2 ? W * .3 : 0) : (v > H / 2 ? H * .3 : 0)) : v)));
  const pad = wide ? Math.min(11, W * .09) : Math.max(5, W * .09), slim = H < 40, text = b.undecided ? '?' : b.room, k = text && canDraw(text) ? letter(text, 100, { weight: .2 }) : null, most = k ? Math.min((W - pad * 2) / k.width * 100, wide ? 32 : 15, H * (slim ? .56 : .36)) : 0, can = most > 7.5; // smaller than that nobody can read his hand
  const size = can ? most : 0, r = can ? letter(text, size, { weight: .2 }) : null, snug = wide && H < 48, y = slim ? H * .22 : snug ? 6 : Math.min(pad * (wide ? 1 : 1.25), H * .16), typed = text && !can, name = typed ? text : wide && measure(b.short + (b.lab ? ' lab' : ''), 15) < W - pad * 1.9 ? b.short : b.tiny, oneLine = wide || H < 62, room = W - pad * 1.5, long = Math.max(...(typed && !slim ? name.split(' ') : [b.undecided ? 'Pick one' : name]).map(n => measure(n, wide ? 15 : 14))), small = long > room ? `font-size:${((wide ? 15 : 14) * room / long).toFixed(1)}px;` : '';
  return `<svg width="${W}" height="${H}" aria-hidden="true"><path class="${past ? 'field' : 'paper'}" d="${line(q)}"/>${p ? `<path class="mark" d="${marker(pad - 3, pad - 3 + (r ? r.width + 6 : 20) * p, y + size * .55, size * .7)}"/>` : ''}${r ? `<g class="ink" transform="translate(${pad} ${y})">${r.paths.map(d => `<path d="${d}"/>`).join('')}</g>` : ''}<path class="edge" d="${ink(q, past ? 1.2 : 1.7, { seed: hash(key), life: .7 })}"/></svg><i style="left:${pad}px;top:${y + size + (snug ? 1 : wide ? 4 : 3)}px;${typed && !slim ? 'white-space:normal;' : ''}${slim && !typed ? 'display:none;' : ''}${small}width:${W - pad * 1.2}px">${esc(b.undecided ? (wide ? 'Pick one' : 'Pick') : name)}${b.lab && !b.undecided && !typed ? (wide ? ' lab' : oneLine ? '' : '<br>lab') : ''}</i>`;
}
// Where a week's cards go inside the box.
export function planWeek(monday, box) {
  const t = me(), days = t.week(monday).filter(d => weekdayOf(d.iso) % 6 || d.blocks.length), n = days.length, gap = box.gap, axis = box.axis, w = (box.w - axis - gap * (n - 1)) / n;
  const last = Math.max(9, ...days.flatMap(d => d.blocks.map(b => b.slots.at(-1)))), slot = Math.min(box.slot || 99, (box.h - box.head) / last);
  return { days, w, slot, last, x: i => axis + i * (w + gap), y: m => box.head + (m - SLOT_START) / SLOT_MINS * slot, cards: days.flatMap((d, i) => d.blocks.map(b => ({ iso: d.iso, day: d, b, i, key: `${d.iso}@${b.slots[0]}`, x: axis + i * (w + gap), y: box.head + (b.start - SLOT_START) / SLOT_MINS * slot, w, h: (b.end - b.start) / SLOT_MINS * slot - (box.wide ? 7 : 4) }))) };
}
function boxOf() {
  if (L.low) { const x = wallX(); return { x, y: 46, w: L.vw - x - 20, h: L.floor - 50, axis: 32, gap: 5, head: 24 }; }
  if (L.wide) { const x = wallX(), y = L.head + 34; return { x, y, w: L.vw - x - 56, h: L.floor - y - 34, axis: 48, gap: 10, head: 34, wide: true, slot: 92 }; }
  return { x: 14, y: L.head + 30, w: L.vw - 28, h: L.floor - L.head - 30 - 62 * L.s, axis: 34, gap: 5, head: 30 };
}
function panel(monday, box) {
  const S = me().at(now()), plan = planWeek(monday, box), node = document.createElement('div'); node.className = 'week'; node.style.cssText = `width:${box.w}px;height:${box.h}px`;
  const marks = [...new Set(plan.cards.map(c => c.b.start))].sort((a, b) => a - b);
  let html = marks.map(m => `<b class="hour" style="top:${plan.y(m).toFixed(1)}px">${clock(m).text}</b>`).join('');
  html += plan.days.map((d, i) => { const today = d.iso === S.iso, dd = Number(d.iso.slice(8)); return `<button class="day${today ? ' now' : ''}" data-day="${d.iso}" style="left:${plan.x(i).toFixed(1)}px;width:${plan.w.toFixed(1)}px" aria-label="${formatDate(d.iso, { weekday: 'long', day: 'numeric', month: 'long' })}">${today ? `<svg aria-hidden="true"><path class="mark" d="${marker(0, measure(`${DAYS[weekdayOf(d.iso)]} ${dd}`, box.wide ? (L.low ? 14 : 17) : L.vw >= 700 ? 19 : 15) + 7, 12, 15)}"/></svg>` : ''}<span>${DAYS[weekdayOf(d.iso)]} ${dd}</span></button>${d.blocks.length || d.kind === 'exam' ? '' : `<p class="off" style="left:${plan.x(i).toFixed(1)}px;width:${plan.w.toFixed(1)}px;top:${box.head}px">${esc(d.label)}</p>`}`; }).join('');
  const ex = plan.days.find(d => d.exam), span = ex ? plan.days.filter(d => d.exam === ex.exam) : [];
  if (ex) { const i = plan.days.indexOf(span[0]), W = span.length * (plan.w + box.gap) - box.gap, size = Math.min(W / 2.6, 110), r = letter(ex.exam.id, size); html += `<p class="exam" style="left:${plan.x(i)}px;top:${box.head + 24}px;width:${W}px"><svg width="${r.width}" height="${size}" aria-hidden="true">${r.paths.map(d => `<path class="ink" d="${d}"/>`).join('')}</svg><span>${esc(ex.exam.name)}, till ${formatDate(ex.exam.to)}</span></p>`; }
  node.innerHTML = html;
  const cards = plan.cards.map(c => {
    const past = c.iso < S.iso || (c.iso === S.iso && c.b.end <= S.minute), on = c.iso === S.iso && S.current === c.b, e = document.createElement('button');
    e.className = 'mini' + (past ? ' past' : ''); e.style.cssText = `width:${c.w.toFixed(1)}px;height:${c.h.toFixed(1)}px`; e.dataset.key = c.key; e.dataset.day = c.iso; e.dataset.i = c.day.blocks.indexOf(c.b);
    const draw = now => miniSVG(c.b, c.key, c.w, c.h, { past, now, wide: box.wide }); e.innerHTML = draw(on ? Math.max(.08, S.progress) : 0);
    e.setAttribute('aria-label', `${DAYS[weekdayOf(c.iso)]} ${clock(c.b.start).text}, ${c.b.title}${c.b.room ? ', room ' + c.b.room : ''}`); node.append(e);
    return { ...c, e, on, draw, l: layer(e, { x: c.x, y: c.y }) };
  });
  return { node, cards, plan, monday };
}
const weeks = { first: mondayOf(TERM.teaching[0][0]), last: mondayOf(TERM.exams.at(-1).to) };
export const weekOk = m => m >= weeks.first && m <= weeks.last;
const clampWeek = m => (m < weeks.first ? weeks.first : m > weeks.last ? weeks.last : m);
function need(m) { if (!weekOk(m)) return null; if (!wall.panels.has(m)) { const p = panel(m, wall.box); wall.panels.set(m, p); p.node.style.visibility = 'hidden'; el.wall.append(p.node); } return wall.panels.get(m); }
const drop = p => { p.cards.forEach(c => c.l.remove()); p.node.remove(); wall.panels.delete(p.monday); };
export function clearWall() { [...wall.panels.values()].forEach(drop); }

// Lettering twenty cards takes a moment, so it is done while nobody is waiting. True when they were ready already.
let made = '';
export function warm(iso) {
  const S = me().at(now()), monday = clampWeek(mondayOf(iso)), w = me().who, k = [monday, S.iso, S.current?.start, S.next?.start, L.vw, L.vh, w.section, w.PE, w.GE].join(); wall.box = boxOf(); wall.monday = monday;
  if (k === made && wall.panels.has(monday)) return true; clearWall(); need(monday); made = k; return false;
}
export function setWall(iso) { // show the week of this date, at once
  const ready = warm(iso); wall.slide.set(0); if (ready) for (const c of currentPanel().cards) if (c.on) c.e.innerHTML = c.draw(Math.max(.08, me().at(now()).progress)); else c.e.style.visibility = ''; el.wall.hidden = false; Object.assign(el.wall.style, { transform: `translate(${wall.box.x}px,${wall.box.y}px)`, width: wall.box.w + 'px', height: wall.box.h + 'px' });
  show.drawWall = drawWall; return wall.panels.get(wall.monday);
}
function drawWall() {
  const s = wall.slide.x, step = wall.box.wide ? wall.box.w + 90 : L.vw;
  for (const p of wall.panels.values()) { const off = daysBetween(wall.monday, p.monday) / 7 * step + s, out = Math.abs(off) >= step - .5; if (p.off !== off) { p.off = off; p.node.style.transform = `translate3d(${off.toFixed(2)}px,0,0)`; p.node.style.visibility = out ? 'hidden' : ''; } }
}
export const wallStep = () => (wall.box.wide ? wall.box.w + 90 : L.vw);
export function neighbours(dir) { return need(addDays(wall.monday, dir * 7)); }
export function goWeek(monday, { velocity = 0, bounce = 0 } = {}) {
  monday = clampWeek(monday); const n = daysBetween(wall.monday, monday) / 7; if (!n) { wall.slide.to(0, { duration: 420, bounce: .1, velocity }); return false; }
  const step = wallStep(), far = Math.abs(n) > 1;
  if (far) { const keep = wall.panels.get(wall.monday); for (const p of [...wall.panels.values()]) if (p !== keep) drop(p); keep.monday = addDays(monday, -7 * Math.sign(n)); wall.panels.delete(wall.monday); wall.panels.set(keep.monday, keep); }
  need(monday); wall.monday = monday; wall.slide.set(wall.slide.x + Math.sign(n) * step).to(0, { duration: 440, bounce, velocity }); return true;
}
export const currentPanel = () => wall.panels.get(wall.monday);
