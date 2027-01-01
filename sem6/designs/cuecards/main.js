import { me, now, store, onChange, TERM, MOMENTS, setMoment, goLive, isLive, addToCalendar, buzz, isSection, reducedMotion, addDays, mondayOf, formatDate, timetable, SECTIONS, electiveOptions } from '../../core/app.js';
import { opening, drag, project, rubber, after, redraw, value, layer } from '../../core/motion.js';
import { present, visit, stop, dayName, ask, longDate } from './day.js';
import { POSES } from './acts.js';
import * as st from './stage.js';
import { sayNow, sayLook, pick } from './lines.js';
import { buildSheet, outline } from './sheets.js';
import * as W from './wall.js';
import { play } from './opening.js';

const { el, C, V, L, show, flags, clamp } = st;
let pin = null, got = [], sheet = null, said = '', opens = 1, away = 0;
const poseOf = d => POSES[d.pose]({ p: d.p, n: d.done });
const describe = () => (!me() ? ask(got) : pin ? visit(pin.iso, pin.i, pin.after) : present());
const descFor = iso => { const live = present(); return live.deckIso === iso && live.deck.length ? live : visit(iso); };

// ---------- words ----------
let sayTimer;
export function say(text, hold) {
  if (text === said) return; said = text; clearTimeout(sayTimer);
  if (hold) sayTimer = setTimeout(() => words(show.desc), hold);
  el.say.classList.add('out'); after(reducedMotion() ? 0 : 110, () => { el.say.textContent = `“${said}”`; el.say.classList.remove('out'); });
}
function words(d, quiet) {
  const t = me(), live = d.live;
  el.date.textContent = d.head; el.note.textContent = d.note; el.who.textContent = store.get('section') || ''; el.who.setAttribute('aria-label', `Section ${store.get('section')}. Change section, electives and more`);
  el.who.hidden = !t; el.term.textContent = TERM.name; el.sample.hidden = !TERM.sample; el.sample.textContent = TERM.sample?.short || '';
  const nx = t && stop(d.deckIso, 1); el.week.hidden = !t || L.wide; el.today.hidden = live || W.wall.open; el.today.textContent = d.iso === d.S.iso ? 'Now' : 'Today'; el.next.hidden = !nx || W.wall.open; if (nx) el.next.textContent = dayName(nx, d.S.iso);
  el.week.textContent = W.wall.open ? 'Back' : 'Week'; el.pile.hidden = !canLift(d);
  const s = !t ? pick('first') : live ? sayNow(d.S, { table: t, opens, awayDays: away }) : sayLook(d, t);
  if (quiet) { said = s; el.say.textContent = `“${s}”`; } else say(s);
}

// Before the semester he sits on all of it: one layer a day, as thick as the day is long.
const wholeSemester = () => { const t = me() || timetable({ section: SECTIONS[0] }), by = new Map(); for (const { iso, block } of t.semester()) by.set(iso, (by.get(iso) || 0) + block.hours); return [...by.values()].reverse(); };
show.behind = () => (flags.pose.pile ? st.heap(wholeSemester(), L.pile) : null);

// ---------- left alone ----------
// He blinks, looks off to one side, takes a better hold of the card. After half a minute of nobody touching him he
// stands still, and the page does nothing at all until the next minute.
const AWAKE = ['hold', 'lean', 'wake', 'empty', 'pile'];
let idles = 0, stopIdle = () => {};
function idle(n = 6) { stopIdle(); idles = n; if (n && !reducedMotion()) stopIdle = after(2600 + Math.random() * 3800, () => { stir(); idle(n - 1); }); }
function stir() {
  if (!AWAKE.includes(show.desc?.pose) || sheet || W.wall.open || busy || C.walk.x || C.turn.target || document.hidden) return; const r = Math.random();
  const blink = at => { st.act({ eye: 0 }, { duration: 55 }, at); st.unact(['eye'], { duration: 110 }, at + 95); };
  if (r < .6) blink(0); else if (r < .85) { const d = r < .72 ? -9 : 9; st.act({ fx: d }, { duration: 170 }); blink(900); st.unact(['fx'], { duration: 190 }, 1700); } else if (flags.pose.left?.side) { const y = flags.pose.card.y; C.y.to(y - 4 * L.s, { duration: 240 }); C.y.to(y, { duration: 420, bounce: .2, delay: 260 }); } else blink(0);
}

// ---------- changing what is on stage ----------
function go(desc, how, o) { st.put(desc, how); C.mark.set(desc.mark); if (how !== 'set') slideSky(desc.sky); else C.sky.set(desc.sky); st.pose(poseOf(desc), o); words(desc); wallNow(); }
function slideSky(m, ms = 900) { const a = C.sky.target, d = ((m - a) % 1440 + 2160) % 1440 - 720; C.sky.to(a + d, { duration: ms }); }
function refresh() {
  if (!show.desc) return; const old = show.desc, d = describe();
  if (!me()) return go(d, 'set');
  if (C.walk.x || busy) { later = true; return; }
  const a = old.deck[old.i], b = d.deck[d.i];
  if (a?.key === b.key && old.pose === d.pose) { st.put(d, 'tick'); C.mark.to(d.mark, { duration: 900 }); slideSky(d.sky); if (!sheet && !W.wall.open) { st.pose(poseOf(d), { quick: 2 }); if (AWAKE.includes(d.pose) && a.num !== b.num) { st.act({ fy: 6 }, { duration: 180 }); st.unact(['fy'], { duration: 220 }, 620); } } words(d); wallNow(); }
  else if (old.live && d.live && old.deckIso === d.deckIso && d.i === old.i + 1 && !W.wall.open) go(d, 'drop');
  else if (old.live && d.live && a?.key === b.key) { st.put(d, 'tick'); slideSky(d.sky); st.pose(poseOf(d)); words(d); }
  else go(d, 'set');
}
let busy = false, later = false;
const settle = () => { busy = false; if (later) { later = false; refresh(); } };

const nextCard = d => (d.i < d.deck.length - 1 ? { iso: d.deckIso, i: d.i + 1 } : (n => (n && d.deck[d.i].kind === 'class' ? { iso: n.iso, i: 0, after: d.deckIso } : null))(me()?.nextDay(d.deckIso)));
const prevCard = d => (d.i > 0 ? { iso: d.deckIso, i: d.i - 1 } : d.after ? { iso: d.after, i: me().day(d.after).blocks.length - 1 } : d.live && d.done && d.deckIso !== d.S.iso ? { iso: d.S.iso, i: d.done - 1 } : null);
const canLift = d => !!me() && !!prevCard(d) && d.done > 0;
const at = p => { const live = present(); if (live.deckIso === p.iso && live.i === p.i) { pin = null; return live; } pin = p; return visit(p.iso, p.i, p.after); };
function dropCard() { arriveNow(); const d = show.desc, n = me() && nextCard(d); if (!n) return false; unturn(); W.wall.follow = null; go(at(n), 'drop'); return true; }
function pickCard() { arriveNow(); const d = show.desc, n = canLift(d) && prevCard(d); if (!n) return false; unturn(); W.wall.follow = null; buzz(5); const e = at(n); go(e, 'pick'); return true; }
function backToNow() { arriveNow(); const d = show.desc; closeWall(); if (!pin) return; pin = null; const live = present(); if (live.deckIso === d.deckIso) { live.i < d.i ? go(live, 'pick') : go(live, live.i === d.i + 1 ? 'drop' : 'set'); } else walk(live.deckIso > d.deckIso ? 1 : -1, live); }

// ---------- walking to another day ----------
function aim(dir) { const d = show.desc, iso = me() && stop(d.deckIso, dir); if (!iso) { st.prepare(null); return false; } if (show.other?.desc.iso !== iso) st.prepare(descFor(iso)); return true; }
function lifted() { if (flags.pose.fold || flags.pose.pile || flags.pose.at || !flags.pose.left?.side) st.pose(POSES.hold({ p: .25 }), { quick: .7 }); }
function walk(dir, desc, velocity = 0) {
  if (!me()) return; if (sheet) closeSheet(); unturn(); if (Math.abs(C.walk.x) > .5) landed();
  if (desc) st.prepare(desc); else if (!aim(dir)) { C.walk.to(0, { duration: 300, velocity: dir * 2 }); return; }
  lifted(); C.walk.to(dir, { duration: desc && !velocity ? 620 : 560, velocity }); show.desc = { ...show.desc }; words(show.other.desc);
}
function landed() { if (!show.other) { C.walk.set(0); return; } const w = C.walk.x, o = show.other.desc; st.arrive(Math.abs(w) >= 1 ? 0 : w - Math.sign(w)); pin = o.live ? null : { iso: o.iso, i: o.i }; st.pose(poseOf(o)); words(o); wallNow(); if (o.live) C.slabs.set(o.done); if (C.walk.x) C.walk.to(0, { duration: 260 }); settle(); }
// whatever comes next, he has arrived
const arriveNow = () => { if (Math.abs(C.walk.x) > .5) landed(); };
show.landed = () => { if (Math.abs(C.walk.x) === 1) landed(); };

// ---------- turning a card over ----------
const unturn = () => { if (C.turn.target) { C.turn.to(0, { duration: 420 }); el.cards.classList.remove('turned'); } };
function tapCard() {
  arriveNow(); const d = show.desc, c = d.deck[d.i]; if (c.kind === 'ask') return;
  if (c.ask && !C.turn.target) return openSheet('elective', { group: c.ask, options: c.block.options });
  if (c.kind !== 'class') return;
  const on = C.turn.target ? 0 : 1; C.turn.to(on, { duration: 480, bounce: .08 }); buzz(5); el.cards.classList.toggle('turned', !!on);
  if (on) { say(pick('back', {}, c.key)); st.act({ fy: 5, fx: 0 }, { duration: 260 }); } else { st.unact(['fx', 'fy']); words(d); }
}
st.setTap(tapCard);

// ---------- tall cards ----------
function openSheet(name, args) {
  if (sheet) return swapSheet(name, args);
  arriveNow(); if (W.wall.open) closeWall(); unturn(); mount(name, args); sheet.from = document.activeElement;
  C.sheet.set(L.vh + 20); C.sheet.to(sheet.top, { duration: 520, bounce: .06 });
  st.pose(peek(), { at: 60 });
  after(200, () => sheet?.el.querySelector('h2')?.focus({ preventScroll: true }));
}
const peek = () => { const p = poseOf(show.desc); return { card: p.card, up: p.up, pile: p.pile, gone: p.gone, lfx: p.lfx, rfx: p.rfx, fy: 2, left: { sheet: .6 }, right: { sheet: .6 } }; };
function mount(name, args) {
  const e = buildSheet(name, args, L.sheetW), foot = L.low ? L.vh - 12 : L.floor; if (!sheet) el.sheets.replaceChildren(); el.sheets.append(e); let h = e.offsetHeight; const top = Math.round(Math.max(L.sheetTop, Math.min(foot - h, show.desc ? poseOf(show.desc).card.y - 34 : 1e4))); h = Math.min(L.vh - 14 - top, Math.max(h, foot - top)); e.style.height = h + 'px'; outline(e, L.sheetW, h);
  sheet = { ...sheet, el: e, name, args, top }; for (const k of ['behind', 'cards']) el[k].inert = true; document.querySelector('header').inert = document.querySelector('nav').inert = true;
  el.stage.classList.toggle('full', top - 96 * L.s < L.head + 22);
  show.drawSheet = () => { if (sheet) sheet.el.style.transform = `translate3d(${(L.sheetX - L.sheetW / 2).toFixed(1)}px,${C.sheet.x.toFixed(2)}px,0)`; }; redraw();
}
function swapSheet(name, args) { const old = sheet.el; mount(name, args); old.remove(); C.sheet.to(sheet.top, { duration: 380, bounce: .05 }); sheet.el.querySelector('h2')?.focus({ preventScroll: true }); }
function closeSheet(velocity = 0) {
  if (!sheet) return; const s = sheet; sheet = null; const from = C.sheet.x; s.el.inert = true;
  document.querySelector('header').inert = document.querySelector('nav').inert = el.cards.inert = false; el.behind.inert = false;
  C.sheet.to(L.vh + 40, { duration: 420, velocity }); show.drawSheet = () => { s.el.style.transform = `translate3d(${(L.sheetX - L.sheetW / 2).toFixed(1)}px,${C.sheet.x.toFixed(2)}px,0)`; if (!C.sheet.moving) s.el.remove(); };
  el.stage.classList.remove('full'); st.pose(poseOf(show.desc)); s.from?.focus?.({ preventScroll: true });
}
el.sheets.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b || !sheet) return; const q = b.dataset;
  if ('close' in q) return closeSheet();
  if (q.open) return swapSheet(q.open, { group: q.group });
  if (q.pick) { const back = sheet.args?.options, name = b.textContent; buzz(8); store.set({ [q.pick]: q.code }); closeSheet(); if (q.code) after(260, () => say(pick(me().unscheduled.includes(q.pick) ? 'unscheduled' : 'chosen', { name: shortName(q.code) }), 6000)); return; }
  if (q.batch || q.section) { const s = store.get('section'); store.set({ section: q.batch ? `3Q${q.batch}${s[3]}` : `3Q${s[2]}${q.section}` }); buzz(5); return swapSheet('who'); }
  if (q.moment) { pin = null; closeSheet(); setMoment(MOMENTS[q.moment].t); return; }
  if ('live' in q) { pin = null; closeSheet(); goLive(); return; }
  if (q.do === 'calendar') { if (await addToCalendar() !== 'cancelled') { closeSheet(); say(pick('saved'), 6000); } }
  if (q.do === 'picture') { const { savePicture } = await import('./picture.js'); const r = await savePicture(show.desc.deckIso === 'ask' ? show.desc.iso : show.desc.deckIso); if (r !== 'cancelled') { closeSheet(); say(pick('shared'), 6000); } }
});
const shortName = code => ['PE', 'GE'].flatMap(g => electiveOptions(g)).find(o => o.code === code)?.title || '';

// ---------- the week ----------
const heldRect = () => ({ x: L.x - L.W / 2 - W.wall.box.x, y: C.y.target - W.wall.box.y });
function fly(cards, home, sp) { const r = heldRect(); for (const c of cards) { const t = home ? { x: r.x + 8, y: r.y + 8, scaleX: (L.W - 16) / c.w, scaleY: (L.H - 16) / c.h } : { x: c.x, y: c.y, scaleX: 1, scaleY: 1 }; sp ? c.l.to(t, sp) : c.l.set(t); } }
const GO = { duration: 520, bounce: .06 };
show.place = (card, i, g) => {
  const w = C.wall.x; if (w < .002) return false; if (i) { if (!card.off) { card.off = true; card.el.style.visibility = 'hidden'; } return true; }
  if (L.wide && !W.wall.take) return false;
  const c = W.currentPanel()?.cards.find(c => c.key === card.spec.key), B = W.wall.box; if (w > .998 && !C.wall.moving && !L.wide) { if (!card.off) { card.off = true; card.el.style.visibility = 'hidden'; } if (c) c.e.style.visibility = ''; return true; }
  if (c) c.e.style.visibility = 'hidden';
  const tx = c ? B.x + c.x + c.w / 2 : L.x, ty = c ? B.y + c.y : L.floor + 30, sx = c ? c.w / L.W : .3, sy = c ? c.h / L.H : .3;
  const s = card.el.style; s.transform = `translate3d(${(st.mix(g.x, tx, w) - L.W / 2).toFixed(2)}px,${st.mix(g.y, ty, w).toFixed(2)}px,0) rotate(${(g.r * (1 - w)).toFixed(2)}deg) scale(${st.mix(g.sx, sx, w).toFixed(4)},${st.mix(1, sy, w).toFixed(4)})`; s.zIndex = card.z = 30; if (card.off) { card.off = false; s.visibility = ''; } return true;
};
function openWall() {
  if (W.wall.open || !me() || L.wide) return; arriveNow(); if (sheet) closeSheet(); unturn(); const d = show.desc; W.wall.open = true;
  const p = W.setWall(d.deck[d.i].iso || d.iso); fly(p.cards, true); fly(p.cards, false, GO); el.wall.inert = false; el.wall.classList.add('in'); C.wall.to(1, GO);
  st.pose({ up: 248, ledge: 1, fy: -7, fx: 0, brow: 1.5, left: { ledge: 74 }, right: { ledge: 74 }, card: { y: C.y.target } }, { quick: .95 }); words(d); weekMoved(); el.say.hidden = true;
}
function closeWall(to) {
  if (!W.wall.open) return; W.wall.open = false; const p = W.currentPanel(); document.getElementById('months')?.remove(); el.say.hidden = false; el.wall.inert = true;
  C.wall.to(0, GO); st.pose(poseOf(show.desc), { quick: .95 }); fly(p.cards, true, { duration: 430 }); el.wall.classList.remove('in'); words(show.desc);
  after(reducedMotion() ? 0 : 430, () => { if (!W.wall.open && !L.wide) { el.wall.hidden = true; show.drawWall = null; } });
}
// On a big screen the week is always up. The card he holds is missing from it.
function wallNow(force) {
  if (!L.wide || !me()) return; const d = show.desc, iso = d.deck[d.i]?.iso || d.iso, key = d.deck[d.i]?.key;
  if (force || !W.wall.box || W.wall.monday === null || (mondayOf(iso) !== W.wall.monday && W.wall.follow !== iso)) { W.setWall(iso); W.wall.follow = iso; } else if (!W.wall.slide.moving) { const m = W.wall.monday; W.setWall(m); }
  for (const c of W.currentPanel().cards) c.e.classList.toggle('held', c.key === key); el.wall.inert = false; el.wall.classList.add('in'); months(W.wall.monday);
}
function takeFromWall(b) {
  const iso = b.dataset.day, i = Number(b.dataset.i || 0), desc = at({ iso, i });
  if (L.wide) { C.sky.to(C.sky.x, { duration: 1 }); st.put(desc, 'set'); C.mark.set(desc.mark); slideSky(desc.sky, 500); st.pose(poseOf(desc)); W.wall.follow = iso; words(desc); wallNow(); W.wall.take = true; C.wall.set(1).to(0, GO); st.regrip(0, 1.2); after(900, () => (W.wall.take = false)); return; }
  st.put(desc, 'set'); C.mark.set(desc.mark); slideSky(desc.sky, 500); closeWall();
}
function months(iso) {
  document.getElementById('months')?.remove(); const p = document.createElement('p'); p.id = 'months'; const m = iso.slice(5, 7);
  p.innerHTML = [['01', 'January', '2027-01-04'], ['02', 'February', '2027-02-01'], ['03', 'March', '2027-03-01'], ['04', 'April', '2027-04-05'], ['05', 'May', '2027-05-03']].map(([k, n, d]) => `<button data-month="${d}"${addDays(mondayOf(iso), 4).slice(5, 7) === k ? ' aria-current="true"' : ''}>${n.slice(0, L.wide ? 9 : 3)}</button>`).join(''); el.stage.insertBefore(p, el.sheets);
  p.addEventListener('click', e => { const d = e.target.dataset?.month; if (d) { W.goWeek(mondayOf(d)); weekMoved(); } });
}
function weekMoved() { const m = W.wall.monday; months(m); if (!L.wide) el.date.textContent = `${formatDate(m, { day: 'numeric' })} to ${formatDate(addDays(m, 4))}`; }
el.wall.addEventListener('click', e => { const b = e.target.closest('button'); if (b && !dragged) takeFromWall(b); });

// ---------- hands ----------
let mode = null, dragged = false, pressed = false;
const inCard = (x, y) => Math.abs(x - L.x) < L.W / 2 + 10 && y > C.y.x - 6 && y < C.y.x + L.H + 6;
drag(el.stage, {
  slop: 7,
  start(i) {
    idle(); dragged = false; mode = null; const t = i.e.target, b = t.closest('button');
    if (t.closest('.sheet')) return t.closest('.body') ? false : void (mode = 'sheet');
    if (sheet) { mode = 'shut'; return; }
    if (b && !b.classList.contains('tap') && !b.closest('#wall') && !b.closest('#pile')) return false;
    arriveNow();
    if (me() && !W.wall.open && inCard(i.x, i.y)) { pressed = true; C.pull.to(3.5, { duration: 140 }); }
    return undefined;
  },
  move({ dx, dy, x, y }) {
    dragged = true; if (!me()) return;
    if (!mode) {
      const side = Math.abs(dx) > Math.abs(dy);
      if (W.wall.open || (L.wide && x > L.x + L.W / 2 + 40)) mode = side ? 'weeks' : dy > 0 && !L.wide ? 'down' : 'none';
      else if (side) { mode = 'walk'; busy = true; unturn(); lifted(); } else if (dy > 0) { mode = 'drop'; unturn(); } else if (canLift(show.desc)) { mode = 'lift'; busy = true; const n = prevCard(show.desc); st.liftLast(visit(n.iso, n.i)); } else mode = 'up';
    }
    if (mode === 'walk') { const to = dx < 0 ? 1 : -1, ok = aim(to), w = -dx / (L.vw * .82); C.walk.set(ok ? clamp(w, -.995, .995) : rubber(w, .16)); }
    if (mode === 'drop') C.pull.set(nextCard(show.desc) ? Math.max(0, dy) : rubber(Math.max(0, dy), 90));
    if (mode === 'up') C.pull.set(rubber(Math.min(0, dy), 60));
    if (mode === 'lift' && show.lift) show.lift.y.set(Math.min(st.standing(show.desc.done) + L.H, st.standing(show.desc.done) + L.H + Math.min(0, dy)));
    if (mode === 'sheet') C.sheet.set(sheet.top + (dy > 0 ? dy : rubber(dy, 40)));
    if (mode === 'weeks') { const dir = dx < 0 ? 1 : -1, ok = W.neighbours(dir); W.wall.slide.set(ok ? dx : rubber(dx, 90)); }
  },
  end({ x, y, dx, dy, vx, vy, moved, cancelled }) {
    const m = mode; mode = null; if (pressed) { pressed = false; if (m !== 'drop' && m !== 'up') C.pull.to(0, { duration: 320, bounce: .3 }); } if (m === 'shut' && !moved) return closeSheet();
    if (!moved) { if (!cancelled) tap(x, y); return; }
    if (!me()) return; const c = cancelled;
    if (m === 'walk') { const to = -project(dx, vx) / L.vw, dir = C.walk.x > 0 ? 1 : -1; if (!c && show.other && Math.abs(to) > .36 && Math.sign(to) === dir) { C.walk.to(dir, { duration: 520, velocity: -vx / (L.vw * .82) }); words(show.other.desc); } else { C.walk.to(0, { duration: 420, bounce: .1, velocity: -vx / (L.vw * .82) }); st.pose(poseOf(show.desc)); after(300, settle); } }
    if (m === 'drop') { if (c || project(dy, vy) < L.H * .34 || !dropCard()) C.pull.to(0, { duration: 420, bounce: .2, velocity: vy }); }
    if (m === 'up') C.pull.to(0, { duration: 380, bounce: .2 });
    if (m === 'lift') { busy = false; if (!c && -project(dy, vy) > L.H * .4) pickCard(); else st.letLiftFall(); }
    if (m === 'sheet') { if (!c && project(dy, vy) > 130) closeSheet(vy); else C.sheet.to(sheet.top, { duration: 420, bounce: .1, velocity: vy }); }
    if (m === 'down' && dy > 60) closeWall();
    if (m === 'weeks') { const n = project(dx, vx); if (!c && Math.abs(n) > W.wallStep() * .38 && W.neighbours(n < 0 ? 1 : -1)) { W.goWeek(addDays(W.wall.monday, n < 0 ? 7 : -7), { velocity: vx }); weekMoved(); } else W.goWeek(W.wall.monday, { velocity: vx }); }
  },
});
function tap(x, y) {
  if (W.wall.open || sheet) return; if (!me()) return;
  if (L.wide && x > L.x + L.W / 2 + 40) return;
  if (y > C.y.x + L.H - 4 && y < L.floor + 8 && canLift(show.desc) && Math.abs(x - L.x) < L.W / 2) return void pickCard();
  if (inCard(x, y)) { if (show.deck[0]?.strip && nextCard(show.desc) && y > C.y.x + L.H + 2) return void dropCard(); return tapCard(); }
  if (flags.head && Math.hypot(x - flags.head[0], y - flags.head[1]) < 56 * L.s) poke(x);
}
let pokes = 0;
function poke(x) { if (V.knot.moving) return; const d = Math.sign(flags.head[0] - x) || 1; V.knot.to(d * 34, { duration: 130 }); V.knot.to(0, { duration: 620, bounce: .55, delay: 130 }); V.tilt.to((flags.pose.tilt || 0) + d * 5, { duration: 160 }); st.act({ eye: 0 }, { duration: 60 }); st.unact(['eye'], { duration: 120 }, 150); st.unact(['tilt'], { duration: 500, bounce: .2 }, 200); buzz(4); if (++pokes % 2) say(pick('poke', {}, String(pokes)), 2600); }

el.cards.addEventListener('click', e => {
  const b = e.target.closest('[data-digit]'); if (b && !me()) {
    got = [...got, Number(b.dataset.digit)].slice(0, 2); buzz(6); st.act({ fy: 5 }, { duration: 160 }); st.unact(['fy'], undefined, 420);
    if (got.length === 1) { st.put(ask(got), 'tick'); return; }
    st.put(ask(got), 'tick'); const s = `3Q${got.join('')}`; after(330, () => { if (isSection(s)) { quiet = true; store.set({ section: s }); quiet = false; settleIn(); } got = []; });
    return;
  }
  const a = e.target.closest('[data-act]'); if (a) act(a.dataset);
});
let quiet = false;
// He knows who you are now. On a big screen he steps aside and the week goes up.
function settleIn() {
  const x = L.home; st.refit(); go(present(), 'drop'); if (!L.wide) return;
  C.shift.set(x - L.home).to(0, { duration: 720 }); const p = W.currentPanel(); L.x = x; fly(p.cards, true); p.cards.forEach((c, i) => c.l.to({ x: c.x, y: c.y, scaleX: 1, scaleY: 1 }, { duration: 560, bounce: .05, delay: 60 + i * 12 }));
}
function act({ act: what, key }) {
  if (what === 'missed') { const m = new Set(store.get('missed', [])); m.has(key) ? m.delete(key) : m.add(key); store.set({ missed: [...m] }); buzz(5); const c = show.deck[0]; c.turned = false; c.turnOver(true); }
  if (what === 'swap') { const c = show.desc.deck[show.desc.i]; openSheet('elective', { group: c.block.elective }); }
}
el.next.addEventListener('click', () => walk(1)); el.today.addEventListener('click', backToNow); el.week.addEventListener('click', () => (W.wall.open ? closeWall() : openWall()));
el.who.addEventListener('click', () => openSheet('who')); el.sample.addEventListener('click', () => openSheet('sample'));
el.pile.addEventListener('click', e => { if (e.detail === 0) pickCard(); });
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key;
  if (k === 'Escape') { if (sheet) closeSheet(); else if (W.wall.open) closeWall(); else if (C.turn.target) tapCard(); else backToNow(); return; }
  if (!me() && /^[1-5]$/.test(k)) { el.cards.querySelector(`[data-digit="${k}"]`)?.click(); return; }
  if (sheet || !me()) return; const onButton = document.activeElement?.closest?.('button');
  const f = { ArrowRight: () => (W.wall.open ? (W.goWeek(addDays(W.wall.monday, 7)), weekMoved()) : walk(1)), ArrowLeft: () => (W.wall.open ? (W.goWeek(addDays(W.wall.monday, -7)), weekMoved()) : walk(-1)), ArrowDown: () => dropCard(), ArrowUp: () => pickCard(), w: () => (W.wall.open ? closeWall() : openWall()), t: backToNow, n: backToNow, s: () => openSheet('who'), ...(onButton ? {} : { ' ': tapCard, Enter: tapCard }) }[k];
  if (f) { e.preventDefault(); f(); }
});

// ---------- time, and the start ----------
onChange(why => { if (quiet || !show.desc) return; if (why === 'student') { if (pin) { const d = visit(pin.iso, pin.i); pin.i = d.i; } const d = describe(); st.put(d, 'set'); st.pose(sheet ? peek() : poseOf(d)); C.mark.set(d.mark); words(d); wallNow(true); } else refresh(); });
const log = store.get('seen', 0), t0 = now(); away = log ? Math.floor((t0 - log) / 864e5) : 0; const hour = Math.floor(t0 / 36e5); opens = store.get('hour') === hour ? store.get('opens', 0) + 1 : 1; if (isLive()) { quiet = true; store.set({ seen: t0, hour, opens }); quiet = false; }
function start(visitKind) {
  pin = null; if (W.wall.open) { W.wall.open = false; } C.wall.set(0); C.walk.set(0); C.turn.set(0); C.pull.set(0); C.sheet.set(L.vh + 60); if (sheet) { sheet.el.remove(); sheet = null; el.stage.classList.remove('full'); }
  st.measureStage(); const d = describe(); st.put(d, 'set'); C.mark.set(d.mark); C.sky.set(d.sky); C.line.set(1); C.hop.set(0); st.pose(poseOf(d), { now: true }); words(d, true); wallNow(true);
  play(visitKind, d, { say, away });
}
opening(start); idle();
// The week is lettered ahead of time, once he has settled and nobody is touching the page.
setTimeout(() => (window.requestIdleCallback || setTimeout)(() => { if (me() && !L.wide && !W.wall.open) W.warm(show.desc.deck[show.desc.i].iso || show.desc.iso); }), 2400);
let rw; addEventListener('resize', () => { clearTimeout(rw); rw = setTimeout(() => { if (L.vw === innerWidth && Math.abs(L.vh - innerHeight) < 2) return; if (W.wall.open) closeWall(); st.refit(); st.put(show.desc, 'set'); st.pose(poseOf(show.desc), { now: true }); if (sheet) closeSheet(); else C.sheet.set(L.vh + 60); if (L.wide) wallNow(true); else if (!W.wall.open) { el.wall.hidden = true; document.getElementById('months')?.remove(); } words(show.desc); }, 60); });
document.fonts?.ready.then(() => { st.refit(); });
