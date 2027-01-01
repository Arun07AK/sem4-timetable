import { now, isLive, isPreview, goLive, setMoment, MOMENTS, store, me, onChange, addToCalendar, shareCanvas, buzz, TERM, isoOf, minuteOf, mondayOf, addDays, daysBetween } from '../../core/app.js';
import { value, onDraw, redraw, after, drag, opening } from '../../core/motion.js';
import { makeField, freeze, depth, Stand } from './field.js';
import { light, css } from './light.js';
import * as views from './views.js';
import { Words, Big, Line, measure, baseline } from './words.js';

const $ = id => document.getElementById(id), params = new URLSearchParams(location.search), fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const field = makeField($('field'), { plain: params.has('flat') });
const U = value(1, .0005), F = value(0, .02), B = value(0, .001), P = value(0, .004), K = value(1, .004); // how far between two views, the minute on the field, the brush of a hand, its weight, the light
const hand = [0, 0, 46, 0], HOME = { mode: 'day', iso: null, front: null };
let at = HOME, V = null, size = {}, C = null, C0 = null, C1 = null, paired = false, lastMinute = null;
const words = new Words({ rows: $('rows'), bar: $('bar'), top: $('top') }, act), room = new Big($('room'), false), fig = new Big($('fig'), true), title = new Line($('title')), note = new Line($('note'), t => `<u>${t}</u>`), word = new Line($('word')), end = new Line($('end'));

// ---------- making a view ----------
const missed = () => new Set(store.get('missed', []));
function build(s) {
  const table = me(), base = { ...size, measure, t: now(), table, missed: missed(), dpr: size.dpr }; if (!table) return views.choose({ ...base, batch: s.batch });
  const ask = { ...base, ...s }; if (s.mode === 'day') return views.day(ask);
  return views[s.mode](ask);
}
// Put a view on the field. Blades that belong to the same class walk over, the others stand up or lie down.
function show(next, { duration = 760, quick = false, hold = false } = {}) {
  const v = build(next), from = V && (U.moving || U.x < 1 ? freeze(field.data, field.n, U.x) : V.st), u = U.x; at = next; field.grow(from, v.st); paired = !!from; words.set([...v.words, ...topWords(v)], u); V = v;
  if (quick) { U.set(1); } else { U.set(0); if (!hold) U.to(1, { duration, bounce: 0 }); }
  if (!hold) { paintHead(v, quick); tell(v); } time(); redraw();
}
function topWords(v) {
  const L = v.L, t = me(), y = L.top, out = [], s = L.wide ? 19 : 16, hit = (x, text) => [x - 12, y - 30, measure([[text, 450]], s) + 24, 46], away = !isLive() && !isPreview, home = at.mode === 'day' && !at.iso && !at.front && !away, who = !t ? '' : home ? `${TERM.name}, ${t.who.section}` : 'Back to now';
  if (who) out.push({ k: 'who', in: 'top', x: L.m, y, s, parts: [[who, 450]], hit: hit(L.m, who), act: home ? ['term'] : [away ? 'live' : 'home'], aria: home ? `${who}. See the whole semester` : who });
  if (TERM.sample) { const text = TERM.sample.short, w = measure([[text, 450]], s), x = L.W - L.m - w; out.push({ k: 'note', in: 'top', x, y, s, parts: [[text, 450]], hit: [x - 12, y - 30, w + 24, 46], act: ['about'] }); }
  return out;
}
function paintHead(v, quick, rise = false) {
  const L = v.L, h = v.head, max = (L.low ? L.x0 - L.m - 8 : L.wide ? L.tx - L.m - 48 : L.W - L.m * 2 + 4), full = measure([[h.room, 380]], 1, 'I'), rs = Math.round(Math.min(L.rs, max / full));
  const put = (el, x, y) => { el.style.transform = `translate(${x}px,${y}px)`; };
  const ry = L.ry - (L.rs - rs) * .06, dx = rs * .016;
  $('room').style.cssText = `left:${-dx}px;top:${-baseline('I', rs)}px;`; $('title').style.top = L.ty - ry - baseline('Y', L.md) + 'px';
  $('sky').style.cssText = `width:${Math.min(max, Math.max(full * rs, measure([[h.title, 450]], L.md))) + 8}px;height:0;transform:translate(${L.m}px,${ry}px)`; $('sky').style.setProperty('--up', rs * .72 + 4 + 'px'); $('sky').style.setProperty('--down', L.ty - ry + 8 + 'px');
  room.at(ry - baseline('I', rs)); room.set(h.room, rs, { quick, rise }); title.at(L.ty); title.set(h.title, L.md, quick); const noteSize = L.sm; $('note').hidden = !h.note;
  note.html = h.noteAct ? t => `<u>${t}</u>` : null; note.at(L.ty); note.set(h.note || '', noteSize, quick); $('note').disabled = !h.noteAct; $('note').style.cssText = `height:44px;width:${measure([[h.note || '', 450]], noteSize) + 24}px;transform:translate(${L.m - 12}px,${L.ty + (L.wide ? 32 : 26) - baseline('Y', noteSize) - 14}px)`; $('note').style.padding = '14px 12px';
  put($('ground'), L.m, L.base); fig.at(L.base - baseline('I', h.fs) - h.lift); fig.set(h.fig, h.fs, { quick, rise }); $('fig').style.cssText = `left:${-h.fs * .03}px;top:${-baseline('I', h.fs) - h.lift - 1}px`;
  $('word').style.top = L.sm + 6 - baseline('Y', L.sm) + 'px'; word.at(L.base); word.set(h.word, L.sm, quick); $('end').style.cssText = `left:${L.W - L.m * 2 - measure([[h.end || '', 450]], L.sm)}px;top:${L.sm + 6 - baseline('Y', L.sm)}px`; end.at(L.base); end.set(h.end, L.sm, quick);
  $('sky').disabled = !h.act; room.fresh = fig.fresh = true;
}
function tell(v) { const h = v.head, live = at === HOME; const said = [h.room, h.title].filter(Boolean).join(', '), rest = [[h.fig, h.word].filter(Boolean).join(' '), h.end].filter(Boolean).join(', '); $('sky').setAttribute('aria-label', said); $('told').textContent = rest; if (v.id !== told) { told = v.id; $('say').textContent = [live ? 'Now' : '', said, h.note, rest].filter(Boolean).join(', '); } }
let told = null;

// ---------- time ----------
function time(jump) {
  const t = now(), m = minuteOf(t); F.to(V.now, { duration: jump ? 700 : 900, bounce: 0 });
  if (m !== lastMinute) { const far = lastMinute === null || Math.abs(m - lastMinute) > 20; lastMinute = m; C0 = C || light(m); C1 = light(m); if (!C) C = C1; else if (far) K.set(0).to(1, { duration: 900, bounce: 0, always: true }); else { K.set(1); C = C1; } const g = css(C1.ground); document.documentElement.style.setProperty('--g', g); document.querySelector('meta[name=theme-color]')?.setAttribute('content', g); }
}
function tick() {
  if (!me()) { if (V && at.mode !== 'choose') show({ mode: 'choose' }); return; }
  if (!V || dragging) return; const v = build(at); if (v.id !== V.id || v.head.fig.length !== V.head.fig.length || !!v.head.note !== !!V.head.note) show(at, { duration: 900 }); else { V.now = v.now; V.head = v.head; paintHead(V); time(); tell(V); }
}

// ---------- drawing ----------
onDraw(() => {
  if (!V) return; const u = U.x; if (K.moving || C !== C1) { const k = K.x; C = k >= 1 ? C1 : Object.fromEntries(Object.keys(C1).map(n => [n, C0[n].map((x, i) => x + (C1[n][i] - x) * k)])); }
  if (paired && u >= 1 && !U.moving) { paired = false; depth.lag = 1.6; field.grow(null, V.st); }
  hand[3] = P.x; field.paint(u, F.x, B.x * 1.5, hand, C); words.draw(u); room.draw(); fig.draw();
  if (B.x || leaned) { const b = B.x; leaned = b !== 0; for (const el of [$('sky'), $('ground'), $('note')]) el.style.translate = b ? `${(b * 46).toFixed(1)}px 0` : ''; for (const el of [$('room'), $('fig')]) el.style.transform = b ? `skewX(${(-b * 24).toFixed(2)}deg)` : ''; const o = Math.abs(b) > .3 ? String(Math.max(0, 1 - (Math.abs(b) - .3) * 2).toFixed(3)) : ''; for (const el of [$('sky'), $('ground'), $('note'), $('rows')]) el.style.opacity = o; }
});
let leaned = false;

// ---------- where a tap leads ----------
const home = opts => go(HOME, opts);
function go(next, opts) { if (next.mode !== 'day') next = { ...next }; const was = at; if (!isPreview && was === HOME && next !== HOME) history.pushState(1, ''); show(next, opts); }
addEventListener('popstate', () => { if (at !== HOME && me()) show(HOME); });
function act(a) {
  if (!a || (brushing && a[0] !== 'day')) return; const [what, x, y, z] = a, today = isoOf(now());
  if (what === 'home') home();
  else if (what === 'live') { quiet = true; goLive(); quiet = false; at === HOME ? show(HOME) : home(); }
  else if (what === 'about') about();
  else if (what === 'day') toDay(x);
  else if (what === 'front') go({ mode: 'day', iso: x === today ? null : x, front: y });
  else if (what === 'week') go({ mode: 'week', week: x });
  else if (what === 'term') go({ mode: 'term' });
  else if (what === 'courses') go({ mode: 'courses' });
  else if (what === 'course') go({ mode: 'course', course: x, session: y });
  else if (what === 'session') { const q = V.step(x); show({ mode: 'course', course: at.course, session: views.keyOf(q.iso, q.block) }, { duration: 340 }); }
  else if (what === 'miss') { const m = missed(); m.has(x) ? m.delete(x) : m.add(x); buzz(); const keep = at; quiet = true; store.set({ missed: [...m] }); quiet = false; show(keep, { duration: 420 }); }
  else if (what === 'pick') go({ mode: 'pick', iso: x, slot: y, group: z });
  else if (what === 'elect') { buzz(); const iso = at.iso, slot = at.slot; quiet = true; store.set({ [x]: y }); quiet = false; if (iso) go({ mode: 'day', iso: iso === today ? null : iso, front: `${iso}@${slot}` }); else go({ mode: 'courses' }); }
  else if (what === 'choose') show({ mode: 'choose' });
  else if (what === 'batch') show({ mode: 'choose', batch: x });
  else if (what === 'section') { buzz(); const tail = '#' + x; for (let i = 0; i < V.st.n; i++) { const n = views.nameId(V.st.g[i]); if (n?.endsWith(tail)) V.st.g[i] = views.gid(n.slice(0, -tail.length)); } quiet = true; store.set({ section: x }); quiet = false; show(HOME, { duration: 1100 }); }
  else if (what === 'calendar') addToCalendar(me()).catch(() => {});
  else if (what === 'picture') import('./picture.js').then(p => p.send({ table: me(), missed: missed(), t: now(), measure, iso: V.shown || today, shareCanvas }));
}
let quiet = false, dragging = false, brushing = false;

// ---------- the brush: one stroke and it is another day ----------
function toDay(iso) { const today = isoOf(now()); if (at.mode !== 'day') return go(stateOf(iso)); if (iso === V.shown && at !== HOME) return; const from = V.shown || today; if (iso === from && at === HOME) { if (V.at?.phase !== 'class' && iso !== today) go({ mode: 'day', iso, front: null }); return; } brush(iso > from ? -1 : 1, stateOf(iso)); }
function stateOf(iso) { const today = isoOf(now()); if (iso !== today) return { mode: 'day', iso, front: null }; const w = views.walk(me(), now(), iso); return w.over && w.rows[0]?.iso === today && w.rows[0].kind === 'class' ? { mode: 'day', iso: null, front: w.rows[0].key } : HOME; }
function neighbour(d) { const from = V.shown || at.iso || isoOf(now()), n = me().nextDay(from, d); return n ? (typeof n === 'string' ? n : n.iso) : null; }
function brush(side, next) {
  brushing = true; B.to(side * 1.04, { duration: 200, bounce: 0 }); const wait = Math.abs(B.x - side) < .2 ? 60 : 130;
  after(wait, () => {
    if (!isPreview && at === HOME && next !== HOME) history.pushState(1, '');
    const v = build(next); at = next; V = v; field.grow(null, v.st); paired = false; U.set(1); words.set([...v.words, ...topWords(v)], 1); for (const w of words.map.values()) { w.fresh = false; w.oo = 1; }
    paintHead(v, true); tell(v); time(); brushing = false; B.set(side).to(0, { duration: 640, bounce: .16 });
  });
}
const walkTo = d => { if (at.mode !== 'day' || !V.row) return null; const t = me(), iso = at.iso || isoOf(now()), w = views.walk(t, now(), iso), list = views.stops(w), i = list.findIndex(i => w.rows[i].key === V.row), k = list[i + d]; if (i < 0 || k === undefined) return null; return k === w.auto && !at.iso ? HOME : { mode: 'day', iso: at.iso, front: w.rows[k].key }; };

// ---------- hands ----------
let finger = null, mode = null, used = 0, target = null, origin = null, suppress = false;
const press = (x, y, w, o) => { hand[0] = x; hand[1] = y; hand[2] = 46 * (V?.L.k || 1) + 8; P.to(w, o); };
drag($('land'), {
  slop: 7,
  start: g => { if (!V) return false; finger = g.e.pointerId; mode = null; used = 0; target = null; suppress = false; press(g.x, g.y, .75, { duration: 260, bounce: 0 }); },
  move: g => {
    if (pinching) return; hand[0] = g.x; hand[1] = g.y; redraw(); const m = at.mode;
    if (!mode) { mode = m === 'term' || (m === 'course' && V.hit) ? 'scrub' : Math.abs(g.dx) > Math.abs(g.dy) ? 'brush' : 'walk'; suppress = true; if (m === 'choose' || m === 'courses' || m === 'pick' || (m === 'week' && mode === 'walk')) mode = 'none'; dragging = true; }
    if (mode === 'scrub') { if (m === 'term') { const iso = V.hit(g.x, g.y); if (iso !== at.pick) { at = { ...at, pick: iso }; const v = build(at); V.head = v.head; paintHead(V, true); } } else { const q = V.hit(g.x, g.y), k = views.keyOf(q.iso, q.block); if (k !== V.session) { show({ ...at, session: k }, { duration: 240 }); } } }
    else if (mode === 'brush') B.set(Math.max(-.85, Math.min(.85, g.dx / size.W * 1.1)));
    else if (mode === 'walk') {
      const dy = g.dy - used, d = Math.sign(dy) || 1; if (target?.d !== d) { const n = walkTo(d); if (target && origin) { at = origin.at; } if (n) { origin = { at }; target = { d, n, from: V }; begin(target); } else target = { d, n: null }; }
      if (target.n) { const k = Math.min(1, Math.abs(dy) / 128); U.set(Math.max(.001, k)); if (k >= 1) { settle(target); used = g.dy; target = null; } }
    }
  },
  end: g => {
    P.to(0, { duration: 760, bounce: .3 }); dragging = false; setTimeout(() => { suppress = false; }, 0); if (pinching) { mode = target = null; return; }
    if (mode === 'brush') { const far = Math.abs(g.dx) > size.W * .26 || Math.abs(g.vx) > 420, d = g.dx < 0 ? 1 : -1; let next = null; if (far && !g.cancelled) { if (at.mode === 'week') { const w = addDays(at.week, d * 7); if (w >= mondayOf(views.START) && w <= mondayOf(views.LAST)) next = { mode: 'week', week: w }; } else { const iso = neighbour(d); if (iso) next = stateOf(iso); } } if (next) { buzz(); brush(-d, next); } else B.to(0, { duration: 520, bounce: .22, velocity: g.vx / size.W }); }
    else if (mode === 'walk' && target?.n) { const k = U.x; if (k > .4 || (g.vy * target.d > 300)) { settle(target, true); } else { const back = target.from; U.to(1, { duration: 1 }); show(origin.at, { duration: 420 }); } target = null; }
    else if (mode === 'scrub' && at.mode === 'term' && at.pick) { const iso = at.pick; go(stateOf(iso)); }
    else if (!mode && g.e.type === 'pointerup' && !g.e.target.closest('button')) tap(g);
    tick();
  },
});
function begin(t) { const v = build(t.n), from = V.st, was = at; field.grow(from, v.st); paired = true; at = t.n; words.set([...v.words, ...topWords(v)], 1); at = was; t.v = v; t.old = V; V = v; U.set(.001); }
function settle(t, soft) { at = t.n; V = t.v; if (soft) U.to(1, { duration: 420, bounce: 0 }); else U.set(1); paintHead(V); tell(V); buzz(5); }
function tap(g) { if (at.mode === 'term') { go(stateOf(V.hit(g.x, g.y))); } else if (at.mode === 'course') { const q = V.hit(g.x, g.y); show({ ...at, session: views.keyOf(q.iso, q.block) }, { duration: 340 }); } else if (at.mode === 'day' && V.head.act && g.y > V.L.base - V.L.H * .2 && g.y < V.L.base) act(V.head.act); }
addEventListener('click', e => { if (suppress) { e.stopPropagation(); e.preventDefault(); } }, true);
if (fine) { $('land').addEventListener('pointermove', e => { if (dragging || e.pointerType !== 'mouse' || !V) return; const on = e.clientY < V.L.floor - V.L.bar && e.clientY > V.L.top + 20; hand[0] = e.clientX; hand[1] = e.clientY; hand[2] = 60 * V.L.k; if (on && P.target < .4) P.to(.42, { duration: 420 }); if (!on && P.target) P.to(0, { duration: 700 }); redraw(); if (at.mode === 'term' && on) { const iso = V.hit(e.clientX, e.clientY); if (iso !== at.pick) { at = { ...at, pick: iso }; V.head = build(at).head; paintHead(V, true); } } }); document.addEventListener('pointerleave', () => P.to(0, { duration: 700 })); }
$('sky').addEventListener('click', () => act(V.head.act)); $('note').addEventListener('click', () => act(V.head.noteAct));
let pinch = null, pinching = false; const two = e => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
addEventListener('touchstart', e => { if (e.touches.length === 1) pinching = false; if (e.touches.length !== 2) return; pinch = two(e); pinching = suppress = true; try { $('land').setPointerCapture(finger); } catch { /* it has gone */ } P.to(0, { duration: 300 }); B.to(0, { duration: 300 }); if (mode === 'walk' && target?.n) { V = target.old; show(origin.at, { duration: 300 }); } mode = target = null; }, { passive: true });
for (const k of ['touchend', 'touchcancel']) addEventListener(k, e => { if (!e.touches.length) setTimeout(() => { pinching = false; suppress = false; dragging = false; }, 30); }, { passive: true });
addEventListener('touchmove', e => { if (pinch && e.touches.length === 2 && me()) { const r = two(e) / pinch; if (r < .72) { pinch = null; out(); } else if (r > 1.4) { pinch = null; closer(); } } }, { passive: true });
const weekOf = () => mondayOf(V?.shown || at.week || isoOf(now())); // one step back, one step closer
function out() { if (at.mode === 'day') go({ mode: 'week', week: weekOf() }); else if (at.mode === 'week') go({ mode: 'term' }); }
function closer() { if (at.mode === 'term') { const t = isoOf(now()); go({ mode: 'week', week: mondayOf(t < views.START ? views.START : t > views.LAST ? views.LAST : t) }); } else if (at.mode !== 'day') home(); }
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || $('about').open) return; const k = e.key;
  if (!me() || at.mode === 'choose') { if (/^[1-5]$/.test(k)) { if (!at.batch && k <= '3') act(['batch', k]); else if (at.batch) act(['section', `3Q${at.batch}${k}`]); return; } if (k === 'Escape' || k === 'Backspace') { if (at.batch) act(['choose']); else if (me()) home(); return; } if (!me()) return; }
  const side = { ArrowLeft: -1, ArrowRight: 1 }[k], up = { ArrowUp: 1, ArrowDown: -1 }[k];
  if (side) { e.preventDefault(); if (at.mode === 'week') { const w = addDays(at.week, side * 7); if (w >= mondayOf(views.START) && w <= mondayOf(views.LAST)) brush(-side, { mode: 'week', week: w }); } else if (at.mode === 'course') act(['session', side]); else if (at.mode === 'day') { const iso = neighbour(side); if (iso) brush(-side, stateOf(iso)); } }
  else if (up && at.mode === 'day') { e.preventDefault(); const n = walkTo(up); if (n) go(n, { duration: 560 }); }
  else if (k === 'w') act(['week', weekOf()]); else if (k === 's') act(['term']); else if (k === 'a') act(['courses']); else if (k === 't' || k === 'Escape') home(); else if (k === 'p') act(['picture']); else if (k === '-') out(); else if (k === '+' || k === '=') closer(); else if (k === '?') about();
});

// ---------- the sample note ----------
function about() {
  const d = $('about'), s = TERM.sample; $('ah').textContent = s ? s.short : 'Keys'; $('long').textContent = s?.long || ''; $('moments').replaceChildren(...(s ? [...(isLive() ? [] : [['Back to now', () => goLive()]]), ...MOMENTS.map(m => [m.name, () => setMoment(m.t)])] : []).map(([n, fn]) => { const li = document.createElement('li'), b = document.createElement('button'); b.textContent = n; b.onclick = () => { at = HOME; quiet = true; fn(); quiet = false; show(HOME, { quick: true }); d.close(); }; li.append(b); return li; }));
  $('keys').textContent = 'Keys: left and right for days, up and down for classes, W week, S semester, A attendance, T now.'; B.to(-1.04, { duration: 220, bounce: 0 }); d.showModal(); d.scrollTop = 0;
}
$('shut').onclick = () => $('about').close(); $('about').addEventListener('close', () => B.set(-1).to(0, { duration: 700, bounce: .16 }));

// ---------- start ----------
function measurePage() { const cs = getComputedStyle(document.documentElement), px = n => parseFloat(cs.getPropertyValue(n)) || 0; size = { W: innerWidth, H: innerHeight, sT: px('--st'), sB: px('--sb'), dpr: Math.min(devicePixelRatio || 1, 3) }; field.size(size.W, size.H, size.dpr); }
function arrive(visit) {
  const t = now(), key = 'nap-last'; let last = 0; try { last = +localStorage.getItem(key) || 0; if (!isPreview) localStorage.setItem(key, t); } catch { /* private mode */ }
  at = me() ? HOME : { mode: 'choose' }; V = null; lastMinute = null; C = null; const v = build(at); V = v; B.set(0); P.set(0); K.set(1); words.set([...v.words, ...topWords(v)], 1); for (const w of words.map.values()) w.oo = 1;
  for (const x of [room, fig, title, word, end, note]) x.clear();
  time(); const first = visit === 'first' || !me();
  if (first) { field.grow(new Stand(1), v.st); paired = true; for (const w of words.map.values()) { w.fresh = true; w.oo = 0; w.ox = w.x; w.oy = w.y; } depth.lag = 4; U.set(0).to(1, { duration: 1180, bounce: 0, velocity: 2.2 }); F.set(v.now); paintHead(v, false, true); }
  else { field.grow(null, v.st); paired = false; U.set(1); paintHead(v, true); const gap = last ? (t - last) / 6e4 : 25, back = Math.max(12, Math.min(44, gap)); F.set(v.now - back).to(v.now, { duration: 460, bounce: 0 }); for (const w of words.map.values()) w.fresh = false; }
  tell(v); document.documentElement.classList.add('on'); redraw();
}
addEventListener('resize', () => { measurePage(); if (V) show(at, { quick: true }); });
field.onback = () => { if (V) { field.grow(null, V.st); paired = false; U.set(1); redraw(); } };
onChange(why => { if (quiet || !V) return; if (why === 'student') { show(HOME); return; } tick(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
const ready = Promise.all([document.fonts.load('380 40px I'), document.fonts.load('450 17px Y'), document.fonts.load('700 17px Y')]);
Promise.race([ready, new Promise(r => setTimeout(r, 1500))]).then(() => { measurePage(); opening(arrive); });
