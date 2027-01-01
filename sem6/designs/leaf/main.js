// Leaf. A semester is a block of paper with one leaf for every day. This file knows what is on screen and why;
// scene.js draws it, sheet.js sets the type, words.js writes it.
import { me, now, onChange, store, TERM, SECTIONS, ELECTIVES, MOMENTS, electiveOptions, setMoment, goLive, isLive, isPreview, isoOf, addDays, daysBetween, mondayOf, formatDate, addToCalendar, buzz } from '../../core/app.js';
import { opening, redraw, drag, after } from '../../core/motion.js';
import { createPaper } from './paper.js';
import { createScene } from './scene.js';
import { fontsReady } from './sheet.js';
import { BOOK, pageOf, isDate, isRed, leafFor, coverFor, askCover, spoken, longDate, at, edition } from './words.js';
import { lightAt, css, readable } from './light.js';
import { shareWeek, weekRange } from './share.js';
import { flatPaper } from './flat.js';

const $ = id => document.getElementById(id), LAST = BOOK.length - 1, root = document.documentElement;
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; };
let T = me(), t = null, typed = '3Q', picked = null, pickedAt = 0, view = 'leaf', monday = null, tried = false, box = null;

// ---------- what each page of the block says ----------
// In the edge of the block only holidays are red, so you can count the ones still to come.
const marks = BOOK.slice(1, -1).map(iso => (TERM.holidays[iso] ? 'red' : TERM.exams.some(e => iso >= e.from && iso <= e.to) ? 'exam' : ''));
const digits = () => [...new Set(SECTIONS.filter(s => s.startsWith(typed) && s !== typed).map(s => s[typed.length]))];
let asked = false;
const asking = () => !T || typed !== '3Q' || asked;
const specFor = page => {
  if (page === 0) return asking() ? askCover(typed, digits()) : t.iso < BOOK[1] ? coverFor(T, t) : askCover(T.who.section, []);
  return T ? leafFor(T, page, t, picked?.page === page ? picked.key : null) : blank(page);
};
// Under the cover, before it is anyone's: a date and nothing else.
const blank = page => ({ page, numeral: String(+BOOK[page].slice(8)), head: longDate(BOOK[page]), print: isRed(BOOK[page]) ? 'red' : 'blind', items: [], foot: [], say: TERM.holidays[BOOK[page]] || '' });
const home = () => (T && !asked ? pageOf(t.iso) : 0);
// When the last class is over, today's leaf has no ink left. It lifts by itself and shows where tomorrow starts.
const restOf = page => (T && page === home() && isDate(page) && page + 1 < LAST && T.day(BOOK[page]).blocks.length && t.minute >= T.day(BOOK[page]).end ? scene.rolledOver(page) : null);

const canvas = $('paper'), P = createPaper(canvas) || flatPaper(canvas);
const scene = createScene(P, { specFor, smallFor: page => (T ? leafFor(T, page, t) : blank(page)), days: marks, lastPage: LAST, restOf });

const idle = window.requestIdleCallback || (fn => setTimeout(fn, 60)); let warming = 0;
function warm(wait = 900) { clearTimeout(warming); warming = setTimeout(() => idle(() => { if (!document.hidden && !scene.air.length && !scene.held && scene.warm()) warm(80); }), wait); }

// ---------- time and light ----------
function tell() {
  const n = now(); t = T ? T.at(n) : { t: n, iso: isoOf(n) };
  scene.light = lightAt(n); const L = scene.light, c = css(L.board); if (c === root.dataset.board) return; root.dataset.board = c;
  root.style.setProperty('--board', c); root.style.setProperty('--say', css(readable(L))); root.style.setProperty('--ring', css(L.ink));
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', '#' + L.board.map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join(''));
}

// ---------- where things are ----------
function measure() {
  const W = innerWidth, H = innerHeight, s = getComputedStyle(root), top = parseFloat(s.getPropertyValue('--top')) || 0, bottom = parseFloat(s.getPropertyValue('--bottom')) || 0;
  const wide = W >= 1000 && H >= 560, flat = !wide && W > H * 1.2, k = wide ? Math.min(1.25, H / 800) : Math.min(1, H / 780), eh = Math.round(BOOK.length * .34 * (flat ? .4 : k)), foot = flat ? 46 : 54; let x, y, w, h;
  if (wide) { h = Math.min(H - eh - 150, 820); w = Math.min(h * .6, W * .31); const gap = Math.round(W * .055), rest = Math.min(W * .5, h * 1.16), all = w + gap + rest; x = Math.round((W - all) / 2); y = Math.round((H - h - eh - foot) / 2) + 4; box = { wide, x: x + w + gap, y, w: rest, h }; }
  else { const pad = Math.round(Math.max(14, W * .041)); y = Math.round(top + (flat ? 18 : 24)); h = H - y - eh - foot - bottom; w = Math.min(W - 2 * pad, flat ? 900 : h * .78); x = Math.round((W - w) / 2); box = { wide: false, x: pad, y: top + (flat ? 36 : 52), w: W - 2 * pad, h: H - top - (flat ? 36 : 52) - foot - bottom - 4, flat }; }
  const rect = [Math.round(x), y, Math.round(w), Math.round(h)];
  scene.size(W, H, Math.min(3, devicePixelRatio || 1), rect, flat ? .4 : k, wide ? 0 : y + rect[3] + eh - (top + 58));
  const m = $('leaf').style; m.left = rect[0] + 'px'; m.top = rect[1] + 'px'; m.width = rect[2] + 'px'; m.height = rect[3] + 'px';
  const b = $('bare').style; b.left = rect[0] + 24 + 'px'; b.top = rect[1] + 56 + 'px'; b.width = rect[2] - 48 + 'px';
  const f = $('foot').style; f.left = rect[0] + 'px'; f.width = (view === 'week' && wide ? rect[2] : rect[2]) + 'px'; f.top = H - bottom - foot + (foot - 44) / 2 + 'px'; if (wide) f.top = y + rect[3] + eh + 14 + 'px';
}
const slots = () => {
  const two = box.flat || box.wide ? 3 : 2, rows = 6 / two, gap = Math.round(box.wide ? 22 : 12), w = (box.w - gap * (two - 1)) / two, h = Math.min(w * 1.62, (box.h - gap * (rows - 1)) / rows);
  return i => [Math.round(box.x + (i % two) * (w + gap)), Math.round(box.y + Math.floor(i / two) * (h + gap)), Math.round(w), Math.round(h)];
};

// ---------- what lies on top for fingers, keys and screen readers ----------
function overlay() {
  const page = scene.top().page, rows = $('rows'), [, , w, h] = scene.rect; rows.textContent = '';
  $('date').textContent = isDate(page) ? longDate(BOOK[page]) : page ? `${TERM.name} is over` : TERM.name; $('leaf').hidden = view !== 'leaf' && !box.wide;
  const say = T ? spoken(T, page, t) : 'Which section are you in?'; if ($('says').textContent !== say) $('says').textContent = say;
  if (page < LAST) for (const r of scene.printOf(page).hits) {
    if (r.h < 1) continue; const it = r.item, b = el('button', { type: 'button' }), y = r.h < 44 ? r.y : r.y; Object.assign(b.style, { left: r.x + 'px', top: y + 'px', width: r.w + 'px', height: r.h + 'px' });
    b.setAttribute('aria-label', it ? `${it.time} to ${it.end}, ${it.undecided ? `${it.block.title}, not chosen yet` : `${it.title}, ${it.room || 'room not announced'}`}` : typed.length === 2 ? `3Q${r.key}` : typed + r.key);
    b.onclick = () => (it ? pick(page, it) : type(r.key)); rows.append(b);
  }
  const c = $('corner'), s = scene.u * 64; c.hidden = page >= LAST - 1 || asking(); Object.assign(c.style, { left: w - s + 'px', top: h - s + 'px', width: s + 'px', height: s + 'px' });
  c.setAttribute('aria-label', scene.peek ? 'Let the leaf fall back' : `Lift the leaf to see ${page === home() && page ? 'tomorrow' : 'the next day'}`);
  const e = $('edge'), eh = Math.max(44, scene.edgeScale * .34 * (LAST - page)); e.hidden = asking() || page >= LAST; Object.assign(e.style, { left: 0, top: h - 4 + 'px', width: '100%', height: eh + 'px' });
  e.setAttribute('aria-valuemax', LAST); e.setAttribute('aria-valuenow', page); e.setAttribute('aria-valuetext', $('date').textContent);
  const g = $('range'), W = $('weeks'); W.hidden = !(box.wide && T && (view !== 'leaf' || monday)); g.hidden = view !== 'week' && (W.hidden || view !== 'leaf'); if (!g.hidden) { g.replaceChildren(...[weekRange(monday), ...(box.wide ? [] : [edition(T.who.section)])].map(x => el('span', { textContent: x }))); g.style.width = box.w - 4 + 'px'; g.style.left = box.x + 2 + 'px'; g.style.top = box.y - (box.flat ? 29 : 33) + 'px'; }
  if (!W.hidden) { W.style.cssText = `left:${box.x}px;width:${box.w}px;top:${$('foot').style.top}`; W.replaceChildren(...view !== 'leaf' ? [link('Done', () => close())] : [link('Earlier', () => week(-7)), link('Save as picture', picture), link('Later', () => week(7))]); }
  bare(page); foot(page); if (scene.ready) warm();
}
function bare(page) {
  const b = $('bare'); b.hidden = page !== LAST || view !== 'leaf'; if (b.hidden || !T) return;
  const n = T.semester().length; b.replaceChildren(el('p', { textContent: `That was ${TERM.name}` }), el('span', { textContent: `${n} classes, and every leaf is off.` }), el('span', { textContent: 'Pull one down if you want to look back.' }));
}
const link = (text, fn, label) => { const x = el('button', { type: 'button', textContent: text, onclick: fn }); if (label) x.setAttribute('aria-label', label); return x; };
function foot(page = scene.top().page) {
  const f = $('foot'), b = link;
  const sample = () => (tried ? b('Back to now', back) : page !== home() && T && !asked ? b('Today', () => goto(home())) : TERM.sample ? b(TERM.sample.short, () => open('sample')) : null);
  let kids;
  const keep = () => { asked = false; typed = '3Q'; scene.refresh(0, true); goto(home()); };
  if (T && asked && view === 'leaf') kids = [b(`Keep ${T.who.section}`, keep)];
  else if (view === 'leaf' || box.wide) kids = T ? [b(page ? edition(T.who.section) : T.who.section, () => open('you'), `${edition(T.who.section)}. Change your section or electives`), !box.wide && b('Week', () => open('week')), sample()] : [sample()];
  if (view === 'week') kids = [b('Earlier', () => week(-7)), b('Save as picture', picture), b('Later', () => week(7))];
  else if (view !== 'leaf' && !box.wide) kids = [b('Done', () => close())];
  f.replaceChildren(...kids.filter(Boolean));
}

// ---------- doing things ----------
function goto(page, opts) { forgetPick(); scene.goto(Math.max(0, Math.min(LAST, page)), opts); follow(); overlay(); }
// On a wide screen the week beside the block is always the week of the leaf on top.
function follow(quiet) { if (!box.wide || view !== 'leaf' || (T && asking())) return; const p = T ? scene.top().page : pageOf(t.iso), m = mondayOf(isDate(p) ? BOOK[p] : p ? BOOK[LAST - 1] : BOOK[1]); if (m !== monday || !scene.week) layWeek(m, monday && scene.week && !quiet ? 'flip' : false); }
const forgetPick = () => { if (picked) { const p = picked.page; picked = null; scene.refresh(p, true); } };
function step(n) { forgetPick(); if (n > 0) { if (scene.tear()) buzz(9); } else scene.untear(); follow(); overlay(); }
function pick(page, it) {
  if (it.undecided && it.key === scene.printOf(page).spec.big) return open('choose', it.block);
  picked = picked?.key === it.key && picked.page === page ? null : { page, key: it.key }; pickedAt = now(); scene.refresh(page); overlay();
}
function type(d) {
  typed += d; buzz(8);
  if (SECTIONS.includes(typed)) { const s = typed; scene.refresh(0); overlay(); after(360, () => { typed = '3Q'; asked = false; store.set({ section: s }); }); } else { scene.refresh(0); overlay(); $('rows').querySelector('button')?.focus({ preventScroll: true }); }
}
function back() { tried = false; goLive(); }
const inFrame = window.parent !== window;
function open(name, arg) {
  if (view === name) return close(); if (view === 'leaf' && !inFrame) history.pushState({ leaf: name }, ''); const was = view; view = name;
  scene.look(false); scene.edgeOn = name !== 'week';
  if (name === 'week') { board(null); if (!box.wide) { layWeek(mondayOf(isDate(scene.top().page) ? BOOK[scene.top().page] : scene.top().page ? BOOK[LAST - 1] : BOOK[1])); scene.up.to(1, { duration: 620 }); } }
  else { board(name, arg); if (box.wide) scene.gather(0); else { scene.up.to(1, { duration: 560 }); if (was === 'week') scene.gather(0); } }
  overlay();
}
function close(page) {
  if (view === 'leaf') return; const was = view; view = 'leaf'; if (!inFrame && history.state?.leaf) history.back(); board(null);
  if (was === 'week' && !box.wide) { const p = typeof page === 'number' ? page : scene.top().page; if (p !== scene.top().page) scene.place(p); scene.gather(p); }
  scene.up.to(0, { duration: 520 }); if (box.wide) { scene.clearWeek(); follow(true); } overlay();
}
addEventListener('popstate', () => { if (view !== 'leaf') close(); });

// ---------- the week ----------
function layWeek(m, again = false) {
  const end = mondayOf(BOOK[LAST - 1]), start = BOOK[1]; monday = m < start ? start : m > end ? end : m;
  const at = slots(), pages = Array.from({ length: 6 }, (_, i) => pageOf(addDays(monday, i))).filter(p => isDate(p)), now = scene.top().page;
  scene.lay(pages, pages.map((_, i) => at(i)), { take: box.wide ? 0 : pages.includes(now) ? now : pages[0], from: again === 'flip' ? 1 : null }); weekButtons(pages, at);
}
function weekButtons(pages, at) {
  document.querySelectorAll('.day').forEach(n => n.remove()); if (!pages || !T) return;
  pages.forEach((p, i) => { const [x, y, w, h] = at(i), b = el('button', { type: 'button', className: 'day', onclick: () => (box.wide ? goto(p) : close(p)) }); b.setAttribute('aria-label', `Open ${longDate(BOOK[p])}. ${spoken(T, p, t)}`); Object.assign(b.style, { position: 'fixed', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' }); document.body.append(b); });
}
function week(n) { layWeek(addDays(monday, n), 'flip'); overlay(); }
function picture() { shareWeek(T, t, monday, scene.light); }

// ---------- the board behind the block ----------
function board(name, arg) {
  const b = $('board'); $('shut').hidden = !name || box.wide; document.querySelectorAll('.day').forEach(n => n.remove()); b.hidden = !name; if (!name) return;
  const row = (a, c, fn, pressed) => { const x = el('button', { type: 'button', onclick: fn }, el('span', { textContent: a }), c && el('span', { textContent: c })); if (pressed !== undefined) x.setAttribute('aria-pressed', pressed); return el('li', {}, x); };
  const two = (what, a, c, fn, pressed) => { const x = el('button', { type: 'button', className: 'two', onclick: fn }, what && el('span', { className: 'what', textContent: what }), el('b', { textContent: a }), c && el('span', { className: 'what', textContent: c })); if (pressed !== undefined) x.setAttribute('aria-pressed', pressed); return el('li', {}, x); };
  const d = el('div'), course = g => electiveOptions(g).find(o => o.code === T.who[g]);
  if (name === 'you') {
    d.append(el('ul', {},
      two(`${TERM.name}, section`, T.who.section, null, () => { asked = true; typed = '3Q'; close(); scene.refresh(0, true); goto(0); }),
      ...['PE', 'GE'].map(g => two(ELECTIVES[g].name, course(g)?.title || 'Not chosen yet', T.unscheduled.includes(g) && 'It has no hours in the timetable, so it isn’t on any leaf', () => board('choose', { elective: g })))), el('ul', {},
      two('', 'Put every class in my calendar', 'With an alert ten minutes before each one', () => addToCalendar()),
      two('', 'Save this week as a picture', null, () => { monday ||= mondayOf(isDate(home()) ? BOOK[home()] : BOOK[1]); picture(); })));
  }
  if (name === 'sample') {
    d.append(el('p', { textContent: TERM.sample.long.replaceAll(TERM.name, TERM.name.replace(' ', '\u00a0')) }), el('p', { textContent: 'See it at another moment' }), el('ul', {}, ...MOMENTS.map(m => row(m.name, `${formatDate(m.at.slice(0, 10), { day: 'numeric', month: 'short' })}, ${at(+m.at.slice(11, 13) * 60 + +m.at.slice(14))}`, () => { tried = true; close(); setMoment(m.t); }))), !isLive() && el('ul', {}, row('Back to now', null, () => { close(); back(); })));
  }
  if (name === 'choose') {
    const g = arg.elective, opts = electiveOptions(g), here = new Map((arg.options || []).map(o => [o.pick, o]));
    d.append(el('p', { textContent: arg.options ? `Which one is yours? At ${at(arg.start)} these are on:` : `${ELECTIVES[g].name}: which one is yours?` }), el('ul', {}, ...opts.sort((a, c) => here.has(c.code) - here.has(a.code)).map(o => {
      const h = here.get(o.code); return two('', o.title, h ? [h.room ? `Room ${h.room}` : 'Room not announced', h.teacher && `with ${h.teacher}`].filter(Boolean).join(', ') : o.scheduled ? null : 'No hours in the timetable', () => { buzz(8); store.set({ [g]: o.code }); close(); }, T.who[g] === o.code);
    })));
  }
  d.classList.toggle('wide', box.wide); b.replaceChildren(d); b.scrollTop = 0; if (box.wide) Object.assign(b.style, { left: box.x + 'px', top: box.y - 10 + 'px', width: box.w + 'px', height: box.h + 20 + 'px', right: 'auto', bottom: 'auto', padding: 0 }); else b.style.cssText = '';
}

// ---------- hands ----------
let mode = '', from = null, taut = false;
drag($('leaf'), {
  slop: 5,
  start: i => { if (view !== 'leaf' && !box.wide) return false; mode = i.e.target.id === 'edge' ? 'edge' : 'leaf'; from = { page: scene.top().page, x: i.x, y: i.y, last: scene.top().page, run: 0, px: i.x }; },
  move: i => {
    if (mode === 'edge') { // the thumb on the edge of the block: a day every few pixels, finer further from the edge
      from.run += (i.x - from.px) * .42 / (1 + Math.max(0, Math.abs(i.dy) - 24) / 45); from.px = i.x; const p = Math.max(pageOf(BOOK[1]), Math.min(LAST - 1, Math.round(from.page + from.run)));
      if (p !== from.last) { from.last = p; buzz(3); goto(p, { quick: true }); } return;
    }
    if (mode === 'leaf') { if (asking()) return; mode = i.dy > Math.abs(i.dx) || (i.dx > 0 && i.dx > Math.abs(i.dy)) ? 'down' : 'up'; if (!scene.take(from.x, from.y, mode === 'down')) mode = 'none'; }
    if (mode === 'up' || mode === 'down') { const was = taut, r = scene.pull(i.x, i.y, i.dx, i.dy); taut = r === 'taut'; if (taut && !was) buzz(4); if (r === 'tear') { scene.tear({ velocity: Math.max(900, -i.vy), duration: 420 }); buzz(14); mode = 'none'; overlay(); } }
  },
  end: i => { const m = mode; mode = ''; if (m === 'up' || m === 'down') { const v = Math.abs(i.dx) > Math.abs(i.dy) ? -i.vx : -i.vy; if (scene.release(i.cancelled ? 0 : v) === 'tear') buzz(12); follow(); overlay(); } },
});
for (const [e, up] of [['pointerenter', 1], ['pointerleave', 0]]) $('corner').addEventListener(e, i => { const s = scene.top(); if (i.pointerType === 'mouse' && !scene.peek && !scene.held && s.dir === 'rest' && s.lift.target < 80 * scene.u) s.lift.to(up ? 58 * scene.u : scene.restOf(s.page), { duration: 420 }); });
$('shut').onclick = () => close();
$('corner').onclick = () => { scene.look(!scene.peek); overlay(); };
let wheel = 0, wheelAt = 0;
addEventListener('wheel', e => { if (view !== 'leaf' || asking() || e.ctrlKey) return; const n = performance.now(); if (n - wheelAt > 250) wheel = 0; wheelAt = n; wheel += e.deltaY || e.deltaX; if (Math.abs(wheel) > 60) { step(Math.sign(wheel)); wheel = 0; } }, { passive: true });
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key;
  if (k === 'Escape') { if (view !== 'leaf') close(); else if (T && asked) $('foot').querySelector('button').click(); else if (scene.peek) { scene.look(false); overlay(); } return; }
  if (view === 'week') { if (k === 'ArrowLeft') week(-7); if (k === 'ArrowRight') week(7); return; }
  if (view !== 'leaf') return;
  if (asking()) { if (digits().includes(k)) type(k); else if (k === 'Backspace' && typed.length > 2) { typed = typed.slice(0, -1); scene.refresh(0); overlay(); } return; }
  const n = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, PageDown: 7, PageUp: -7 }[k];
  if (n) { e.preventDefault(); Math.abs(n) === 1 ? step(n) : goto(scene.top().page + n); }
  else if (k === 'Home' || k === 't') goto(home()); else if (k === 'End') goto(LAST - 1); else if (k === 'w') open('week');
});

// ---------- opening ----------
const seen = store.get('last'), params = new URLSearchParams(location.search);
function arrive(visit) {
  const h = home(), u = scene.u; scene.sweep.set(0); scene.dawn.set(1);
  if (visit === 'first') {
    // The cover goes over the top in one slow piece and takes the days that are gone with it. Under it the light comes
    // across from the left, and when it reaches today, the date comes up out of the blank paper.
    scene.dawn.set(h ? .02 : .12); scene.dawn.to(1, { duration: h ? 1250 : 1400, delay: h ? 430 : 0 });
    if (h && T) { scene.place(0); const s = scene.cur; s.lift.set(64 * u); s.slant.set(.24); scene.leap(h); s.slant.to(.03, { duration: 1100 }); }
    else scene.place(h);
  } else {
    const gone = Number(params.get('since')) || (seen && !isPreview ? daysBetween(seen, t.iso) : 0);
    if (gone > 0 && h > 1) { scene.place(Math.max(1, h - gone)); scene.goto(h, { step: 44, duration: 420 }); }
    else { scene.place(h); const s = scene.cur, to = s.lift.x; s.lift.set(to + 150 * u); s.slant.set(.12); s.slant.to(0, { duration: 520 }); s.lift.to(to, { duration: 520, bounce: .12 }); scene.sweep.set(-.35); scene.sweep.to(0, { duration: 520 }); }
  }
  if (box.wide) { scene.clearWeek(); monday = null; follow(true); if (visit === 'first' && T && h) scene.week?.leaves.forEach((l, i) => { l.k.set(0); l.k.to(1, { duration: 900 + i * 40, delay: 620 }); }); }
  overlay();
}

// ---------- starting, and every minute after ----------
tell(); measure(); scene.place(home()); scene.draw(); // the paper is on the board before the type has arrived
await fontsReady(); scene.ready = true; scene.forget(); scene.turnOver();
opening(arrive);
if (!isPreview) store.set({ last: t.iso });
let wasHome = home(), ended = '';
onChange(why => {
  if (why === 'time' && !T) return tell(); T = me(); const before = t.iso; tell(); if (picked && now() - pickedAt > 3e4) picked = null;
  const h = home(), on = scene.top().page, key = `${t.iso}|${t.remaining}`; if (key !== ended) { ended = key; if (why === 'time') scene.refreshWeek(); }
  if (why === 'student') { scene.forget(); if (box.wide && view === 'leaf') { monday = null; follow(true); } else scene.refreshWeek(); } else scene.refresh(on);
  if (h !== wasHome || t.iso !== before || (why === 'student' && !on && h)) { if (on === wasHome || !on) goto(h, { quick: Math.abs(h - on) === 1 ? false : Math.abs(h - on) > 40 }); wasHome = h; if (!isPreview) store.set({ last: t.iso }); } else if (!scene.held && !scene.air.length) scene.settle();
  overlay();
});
let sized = `${innerWidth}x${innerHeight}`;
addEventListener('resize', () => { const k = `${innerWidth}x${innerHeight}`; if (k === sized) return; sized = k; measure(); scene.place(scene.top().page); if (view === 'week' && box.wide) view = 'leaf'; if (box.wide) { monday = null; scene.clearWeek(); scene.up.set(0); follow(true); } else { if (view === 'week') layWeek(monday); else scene.clearWeek(); scene.up.set(view === 'leaf' ? 0 : 1); scene.edgeOn = view !== 'week'; } if (view !== 'leaf' && view !== 'week') board(view === 'choose' ? 'you' : view); overlay(); redraw(); });
