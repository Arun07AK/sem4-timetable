import { me, store, now, onChange, clock, duration, TERM, MOMENTS, setMoment, goLive, isLive, addDays, daysBetween, weekdayOf, mondayOf, formatDate, minuteOf, SECTIONS, buzz } from '../../../core/app.js';
import { value, onDraw, redraw, after, opening } from '../../../core/motion.js';
import { word, fit, letter, advance, kern, width, SPACE_, GONE } from './set.js';

const $ = s => document.querySelector(s), canvas = $('canvas'), g = canvas.getContext('2d'), stage = $('#stage'), list = $('#list'), nav = $('#days'), foot = $('#foot');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, x) => a + (b - a) * x, soft = x => x * x * (3 - 2 * x);

// ---------- the screen ----------
let W, H, M, D, wide, box, inked = null;
function measure() {
  W = innerWidth; H = innerHeight; wide = W >= 900; const safe = parseFloat(getComputedStyle(stage).paddingTop) || 0;
  M = wide ? W * .05 : clamp(W * .0615, 18, 30); const top = safe + (wide ? H * .06 : Math.max(18, H * .04)); box = { x: M, y: top, w: W - 2 * M, h: H - top - 122 };
  D = Math.min(devicePixelRatio || 1, 3); canvas.width = Math.round(W * D); canvas.height = Math.round(H * D); canvas.style.width = W + 'px'; canvas.style.height = H + 'px'; inked = null;
}

// ---------- what there is to read ----------
const SHORTER = { 'Ethics & Risk Mitigation in AI': 'AI Ethics', 'Computer Architecture & Organization': 'Computer Architecture', 'Graph Theory & Applications': 'Graph Theory', 'Enterprise Web Application': 'Web Application', 'Introduction to Cyber Security': 'Cyber Security', 'Introductory French': 'French', 'Introduction to Corporate Finance': 'Corporate Finance', 'Finance, Accounting & Valuation': 'Finance', 'Computer & Network Security': 'Network Security', 'Linear Algebra for AI & ML': 'Linear Algebra', 'Foundation of Data Science': 'Data Science' };
const up = m => { const c = clock(m); return [...`${c.h}:${c.m}`].map(x => '^' + x).join(''); }, weekday = iso => formatDate(iso, { weekday: 'long' }), dated = iso => formatDate(iso, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
const cap = s => s[0].toUpperCase() + s.slice(1), named = b => SHORTER[b.title] || b.title;
let T; const look = () => (T = me().at(now()));
const wait = m => { const d = Math.ceil(m), h = Math.round(d / 30) / 2; return d <= 90 ? d + ' min' : Math.floor(h) + (h % 1 ? '½' : '') + 'h'; };
// A phrase: key, kind, text, tail (stays heavy to the end), time (raised in front of it), at and end in minutes, cost (how much
// reading lies in it, which decides how heavy the next one already is), go (what a tap does).
function phrasesOf(iso, opened) {
  const day = me().day(iso), today = iso === T.iso, min = today ? T.minute : iso < T.iso ? 1e5 : -1, out = [], gap = daysBetween(T.iso, iso), near = mondayOf(iso) === mondayOf(T.iso);
  const name = wide ? weekday(iso) + (near ? '' : ' ' + +iso.slice(8)) : gap === 1 && (T.phase === 'done' || T.phase === 'before') ? 'Tomorrow' : near || gap > 0 && gap < 7 ? weekday(iso) : dated(iso);
  out.push({ key: iso, kind: 'head', text: day.swapped ? `${name}, with ${cap(day.runs)}’s classes` : day.blocks.length ? name : name + '.', at: 0, end: day.start ?? 0, cost: .35, iso });
  if (!day.blocks.length) {
    const nx = me().nextDay(iso), when = nx && (daysBetween(iso, nx.iso) === 1 ? 'tomorrow' : daysBetween(iso, nx.iso) < 7 ? 'on ' + nx.name : 'on ' + dated(nx.iso));
    const why = day.kind === 'weekend' ? '' : day.kind === 'exam' ? `${day.exam.name} until ${formatDate(day.exam.to)}.` : day.kind === 'over' ? `${TERM.name} is over.` : day.kind === 'class' ? 'No classes for you.' : day.label === 'No teaching' || day.label === 'No classes' ? 'No classes.' : day.label + '.';
    out.push({ key: iso + 'quiet', kind: 'say', text: [why, when ? (day.kind === 'weekend' ? `Nothing until ${when.replace(/^on /, '')}` : `Back ${when}`) + '.' : ''].filter(Boolean).join(' '), at: 0, end: 1440, cost: .2 });
    if (nx && !wide) { const b = nx.blocks[0]; out.push({ key: iso + 'next', kind: 'go', text: [named(b) + (b.lab ? ' lab' : ''), b.room].filter(Boolean).join(' '), time: b.start, at: 1440, end: 1441, cost: 1, go: () => visit(nx.iso) }); }
    return out;
  }
  day.blocks.forEach((b, i) => {
    const on = min >= b.start && min < b.end, key = b.id + iso, full = opened === key, title = (full ? b.title : named(b)) + (b.lab ? ' lab' : '');
    out.push({ key, kind: 'class', text: b.undecided ? `${b.title}, which?` : [title, b.room || 'no room yet', full && b.teacher ? `with ${b.teacher}` : ''].filter(Boolean).join(' '), tail: on ? `for ${duration(Math.ceil(b.end - min))}` : full ? `till ${clock(b.end).text}` + (today && b.start > min ? `, in ${wait(b.start - min)}` : '') : '', time: b.start, at: b.start, end: b.end, cost: 1, block: b });
    const n = day.blocks[i + 1]; if (n && n.start > b.end) { const here = min >= b.end && min < n.start; out.push({ key: 'free' + i + iso, kind: 'free', text: 'free', tail: here ? `for ${duration(Math.ceil(n.start - min))}` : '', time: b.end, at: b.end, end: n.start, cost: .35 }); }
  });
  out.push({ key: 'done' + iso, kind: 'done', text: 'done', time: day.end, at: day.end, end: 1440, cost: .5 }); return out;
}
// Set some phrases as one paragraph.
function setAs(key, ps, max) {
  const words = []; ps.forEach((p, k) => {
    const mine = []; if (p.time != null) mine.push(word(up(p.time), { p: k, raised: true })); const n0 = mine.length;
    let w0 = ''; for (const w of p.text.split(' ')) { mine.push(word(w, { p: k, glue: /^\d+$/.test(w0) && /^[A-Z]/.test(w) || /^\d+$/.test(w) && (w0 === 'Semester' || wide && /day$/.test(w0)) ? SPACE_ : 0 })); w0 = w; } p.n = mine.slice(n0).reduce((s, w) => s + w.ls.length, 0);
    if (p.tail) { let was = ''; for (const w of p.tail.split(' ')) { mine.push(word(w, { p: k, glue: was && !was.endsWith(',') ? SPACE_ : 0 })); was = w; } }
    for (const w of mine) w.top = p.kind === 'note' || p.kind === 'say' ? 0 : p.kind === 'head' ? .35 : .95; // the heaviest it will ever be
    if (n0 && mine[1]) mine[1].glue = 105; let i = 0; for (const w of mine.slice(n0)) for (const l of w.ls) l.i = i++; p.words = mine; mine[0].fresh = p.fresh;
    const seen = {}; for (const w of mine) w.key = p.key + '/' + w.text + '/' + (seen[w.text] = (seen[w.text] || 0) + 1); words.push(...mine);
  });
  let c = 0; const cum = ps.map(p => { const x = c; c += p.cost; return x; }); cum.push(c);
  return { key, ps, words, cum, head: value(0, .003), rest: 0, floor: -.86, ...fit(words, box.w, box.h, { max, lead: wide ? 1.2 : 1.17 }) };
}
// Where in some phrases a minute of the day falls. Before the first class that is somewhere in the name of the day.
function readAt(ps, m) {
  if (m < ps[0].end) return 1 - clamp((ps[0].end - m) / 150, .12, 1); const k = ps.findIndex((p, i) => i && m >= p.at && m < p.end); return k < 0 ? ps.length - .001 : k + clamp((m - ps[k].at) / (ps[k].end - ps[k].at), 0, .999);
}
let opened = null, asked = 0;
function hold(P) { const o = P.ps.findIndex(p => p.key === opened); if (o >= 0) P.rest = o + .06; P.head.set(P.rest); return P; }
function dayOf(iso) {
  const ps = phrasesOf(iso, opened), P = setAs(iso, ps, me().day(iso).blocks.length ? 62 : 78); P.iso = iso; if (iso < T.iso) P.floor = -.62;
  P.rest = !me().day(iso).blocks.length ? 1.72 : iso > T.iso ? 0 : iso < T.iso ? ps.length - .001 : readAt(ps, T.minute); return hold(P);
}
const weekDays = monday => [0, 1, 2, 3, 4, 5, 6].map(i => addDays(monday, i)).filter(d => weekdayOf(d) % 6 || me().day(d).blocks.length || d === T.iso);
function weekOf(monday) {
  const isos = weekDays(monday), ps = isos.flatMap(iso => phrasesOf(iso, opened).map((p, i) => ({ ...p, day: iso, fresh: i === 0 }))), P = setAs(monday, ps, 74); P.iso = monday; P.week = isos; let at = .3;
  for (const iso of isos) { const from = ps.findIndex(p => p.day === iso), mine = ps.filter(p => p.day === iso); if (iso < T.iso) at = from + mine.length; else if (iso === T.iso) at = from + (me().day(iso).blocks.length ? readAt(mine, T.minute) : 1.72); }
  if (at >= ps.length) { at = ps.length - .001; P.floor = -.62; } P.rest = at; return hold(P);
}
const pageOf = iso => (wide ? weekOf(mondayOf(iso)) : dayOf(iso));

// ---------- how heavy ----------
// One number, P.head, says how far the reading has got. Everything on the page takes its weight from that: what is being read
// is black, letter by letter it goes quiet as it is spoken, what comes next gathers, and what is past is a hairline.
function weigh(P) {
  const r = P.head.x, k = clamp(Math.floor(r), 0, P.ps.length - 1), f = clamp(r - k), c = r < 0 ? r : P.cum[k] + P.ps[k].cost * f; // below nothing, the day is still further off
  for (const w of P.words) {
    const j = w.p, p = P.ps[j]; let base = null, level = 0, edge = 0;
    if (p.kind === 'head') base = P.week ? (p.iso === T?.iso ? .35 : -.05) : -.42;
    else if (p.kind === 'say') base = P.week && r > j + 1 ? P.floor : -.72 + .7 * Math.sin(Math.PI * clamp(r - j, 0, .72)); // one breath in, and half of it out again
    else if (p.kind === 'pick') base = lerp(-.12, .92, clamp(1.15 - Math.abs(r - j - .5))); else if (p.kind === 'note') base = -.5;
    else if (j < k) { const gone = soft(clamp((c - P.cum[j + 1]) / .3)); base = lerp(-.42, P.floor, gone); level = lerp(.92, P.floor, gone); } // level is for how long there was: that stayed black to the very end
    else if (j === k) { level = lerp(.6, .92, clamp(f / .05)); edge = f * (p.n + 3.4); }
    else base = -.5 + 1.1 * Math.exp(-(P.cum[j] - c) * 1.15) + (w.raised ? .08 : 0);
    const time = w.raised ? lerp(level, -.42, soft(clamp((f - .7) / .3))) : 0; // the hour a class began lets go as the class runs out
    for (const l of w.ls) l.t = base !== null ? (j < k && p.tail && !w.raised && l.i >= p.n ? level : base) : w.raised ? time : l.i >= p.n ? level : clamp(level + .42 * (l.i - edge), -.42, level);
  }
}
// Where everything stands. Letters push the rest of their line along as they get heavier, and nothing else moves.
function place(P) {
  weigh(P); const s = P.s;
  P.lines.forEach((line, n) => { let x = box.x; const y = box.y + s * .8 + n * P.lead; line.forEach((w, i) => { if (i) x += (w.glue || SPACE_) * s / 1000; w.x = x; w.y = y; let was = ''; for (const l of w.ls) { x += kern(was, l.ch, l.t) * s / 1000; l.x = x - w.x; x += advance(l.ch, l.t) * s / 1000; was = l.ch; } w.end = x; }); });
}

// ---------- drawing ----------
let A = null, B = null, twins = null, way = 0, ink = '#fff', touch = null; const turn = value(0, .001);
// How much of each letter is there: 1 all of it, 0 thinned away to nothing. A letter thins about its own middle, so its line
// does not draw in. The last of it also fades, in five steps, because a stroke thinner than nothing turns inside out.
const shades = [.15, .35, .55, .78, 1]; let inks;
function draw(w, x, y, s, here) {
  for (const l of w.ls) {
    const p = here ? here(x + l.x, y) : 1; if (p <= .01) continue; if (p >= 1) { letter(pot(4), l.ch, x + l.x, y, s, l.t); continue; }
    const t = GONE + (l.t - GONE) * p; letter(pot(Math.min(4, Math.floor(p * 9))), l.ch, x + l.x + (advance(l.ch, l.t) - advance(l.ch, t)) * s / 2000, y, s, t);
  }
}
const fresh = () => { inks = shades.map(() => null); }, pour = () => { inks.forEach((p, i) => { if (p) { g.globalAlpha = shades[i]; g.fill(p); } }); g.globalAlpha = 1; };
const pot = i => (inks[i] ??= new Path2D());
// A line is drawn again only when something in it has changed by more than an eye could see.
function lines(P, all, here) {
  if (all) P.ink = []; P.lines.forEach((line, n) => {
    let h = 7; for (const w of line) for (const l of w.ls) h = (h * 31 + Math.round(l.t * 50) + (here ? Math.round(here(w.x + l.x, w.y) * 24) * 997 : 23928)) | 0;
    if (P.ink[n] === h) return; P.ink[n] = h; g.clearRect(0, line[0].y - P.s * .86, W, P.s * 1.15); fresh(); for (const w of line) draw(w, w.x, w.y, P.s, here); pour();
  });
}
// One paragraph gives way to another along a front: what is ahead of it thins away, what is behind it thickens. The front runs
// down the page in reading order, or across it with the finger.
const BAND = .4, front = (m, lag) => { const at = m * (1 + 2 * BAND) - lag; return (x, y) => soft(clamp((at - (way > 0 ? 1 - x / W : way < 0 ? x / W : clamp((y - box.y) / box.h + x / W * .07)) * 1) / BAND)); };
onDraw(() => {
  if (!A) return; g.setTransform(D, 0, 0, D, 0, 0); g.fillStyle = ink;
  if (B && turn.x >= .999 && !touch) { const clean = A.blank; A = B; B = twins = null; turn.set(0); if (!clean) inked = null; } const m = turn.x;
  place(A);
  if (!B || A.blank) { // nothing is going: draw only the lines that changed
    const P = B || A, all = inked !== P; if (all) { g.clearRect(0, 0, W, H); inked = P; } if (B) place(B); rows(m, all); lines(P, all, B && front(m, BAND));
    return;
  }
  place(B); inked = null; g.clearRect(0, 0, W, H); rows(m, true); const e = soft(clamp(m / .75)), out = front(m, 0), had = twins && new Set(twins.values()), stays = twins ? () => 1 - soft(clamp(m / .35)) : (x, y) => 1 - out(x, y), come = twins ? () => soft(clamp((m - .5) / .5)) : front(m, BAND);
  for (const line of A.lines) { fresh(); for (const w of line) { // words the two share slide from one place to the other
    const t = twins?.get(w); if (!t) { draw(w, w.x, w.y, A.s, stays); continue; }
    const s = lerp(A.s, B.s, e); w.ls.forEach((l, i) => { l.t = lerp(l.t, t.ls[i].t, e); l.x = lerp(l.x / A.s, t.ls[i].x / B.s, e) * s; }); draw(w, lerp(w.x, t.x, e), lerp(w.y, t.y, e), s);
  } pour(); }
  for (const line of B.lines) { fresh(); for (const w of line) if (!had?.has(w)) draw(w, w.x, w.y, B.s, come); pour(); }
});
// The two rows at the foot of the page are the same type under the same rule: near is heavy.
let days = [], ends = [], rowKey = '';
function rows(m, force) {
  const ia = days.findIndex(d => d.iso === A.iso), ib = B ? days.findIndex(d => d.iso === B.iso) : ia, hide = (A.ask ? 1 - m : 0) + (B?.ask ? m : 0), at = ib < 0 ? ia : ia < 0 ? ib : lerp(ia, ib, m), key = [at, hide, W].join(); if (!force && key === rowKey) return; rowKey = key;
  g.clearRect(0, H - 104, W, 104); const path = new Path2D(), here = soft(clamp(1 - hide * 2));
  if (here > 0) days.forEach((d, i) => { for (const l of d.w.ls) l.t = lerp(-.3, .8, at < 0 ? 0 : clamp(1 - Math.abs(i - at))); run(path, d.w, d.x, H - 74, 20, here); });
  ends.forEach(d => { for (const l of d.w.ls) l.t = -.05; run(path, d.w, d.x, H - 26, FOOT, 1); }); g.fill(path);
}
const FOOT = 16;
function run(path, w, x, y, s, here) { let was = ''; for (const l of w.ls) { x += kern(was, l.ch, l.t) * s / 1000; if (l.ch === ' ') { x += SPACE_ * s / 1000; was = ''; continue; } letter(path, l.ch, x, y, s, here < 1 ? GONE + (l.t - GONE) * here : l.t); x += advance(l.ch, l.t) * s / 1000; was = l.ch; } }

// ---------- turning to another paragraph ----------
function pair() { twins = null; if (!A || !B || way) return; const old = new Map(A.words.map(w => [w.key, w])); twins = new Map(); place(A); place(B); for (const w of B.words) { const o = old.get(w.key); if (o && Math.abs(o.y - w.y) < A.s * .62) twins.set(o, w); } if (twins.size < B.words.length * .4) twins = null; }
function to(P, dir = 0, spring = { duration: 560 }) {
  if (B) { const m = turn.x; if (m > .5) { A = B; turn.set(1 - m); } } // whichever of the two has thinned away can be swapped without anyone seeing
  B = P; way = dir; pair(); rail(); turn.to(1, spring); tell();
}
const shown = () => B || A;
function rail() { // the days of the week, or on a wide screen the weeks around this one
  const P = B && !B.ask ? B : A && !A.ask ? A : null; if (!P) { days = []; nav.replaceChildren(); return; }
  const mon = mondayOf(P.iso), isos = wide ? [-2, -1, 0, 1, 2].map(i => addDays(mon, 7 * i)).filter(d => d >= TERM.teaching[0][0] && d <= TERM.exams.at(-1).to || d === mon) : weekDays(mon); if (days.map(d => d.iso).join() === isos.join()) return;
  days = isos.map(iso => ({ iso, w: word(wide ? formatDate(iso) : formatDate(iso, { weekday: 'short' })) })); const wd = days.map(d => width(d.w, .3) * .02), span = wide ? Math.min(W - 2 * M, 640) : W - 2 * M, free = span - wd.reduce((a, b) => a + b, 0); let x = M; days.forEach((d, i) => { d.x = x; d.wd = wd[i]; x += wd[i] + free / Math.max(1, days.length - 1); }); rowKey = '';
  nav.replaceChildren(...days.map(d => { const b = document.createElement('button'); b.type = 'button'; b.dataset.iso = d.iso; b.textContent = wide ? `Week of ${formatDate(d.iso)}` : dated(d.iso); b.style.cssText = `left:${d.x - 12}px;width:${d.wd + 24}px`; return b; }));
}
function footer() {
  const asks = shown()?.ask, left = asks ? (me() ? 'Back' : '') : `${TERM.name}, ${me()?.who.section}`, right = !asks && TERM.sample ? TERM.sample.short : '';
  ends = [[left, 0], [right, 1]].filter(x => x[0]).map(([t, end]) => { const w = word(t), wd = width(w, -.05) * FOOT / 1000; return { w, x: end ? W - M - wd : M, wd }; }); rowKey = ''; nav.inert = !!asks;
  foot.replaceChildren(...ends.map((d, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = d.w.text; b.style.cssText = `left:${d.x - 12}px;width:${d.wd + 24}px`; b.onclick = asks ? close : i ? about : who; if (!i && !asks) b.setAttribute('aria-label', `${d.w.text}. Change section`); return b; }));
}
// For screen readers and keyboards the paragraph is a list of buttons, each lying over its own words. Reaching one reads it out.
function tell() {
  const P = shown(); footer(); list.replaceChildren(...P.ps.filter(p => p.text.trim()).map(p => {
    const i = P.ps.indexOf(p), li = document.createElement('li'), live = p.go || p.block, b = document.createElement(live ? 'button' : 'span'); b.textContent = `${p.time != null ? clock(p.time).text + ', ' : ''}${p.text}${p.tail ? ', ' + p.tail : ''}`;
    if (live) { b.type = 'button'; b.onclick = () => choose(P, i); b.onfocus = () => { if (b.matches(':focus-visible')) P.head.to(i + (P.ask ? .5 : .06), { duration: 420 }); }; b.onblur = () => P.head.to(P.rest, { duration: 500 }); } if (Math.floor(P.rest) === i && !P.ask) b.setAttribute('aria-current', 'true');
    const ys = p.words.map(w => w.line); b.style.top = box.y + Math.min(...ys) * P.lead + 'px'; b.style.height = (Math.max(...ys) - Math.min(...ys) + 1) * P.lead + 'px'; li.append(b); return li;
  }));
  for (const b of nav.children) { if (b.dataset.iso === P.iso) b.setAttribute('aria-current', 'date'); else b.removeAttribute('aria-current'); }
}

// ---------- hands ----------
// The finger is the reader. Wherever it is, that is what is being read; let go, and the reading runs back to now.
function under(P, x, y) {
  const n = clamp(Math.floor((y - box.y) / P.lead), 0, P.lines.length - 1), line = P.lines[n], w = line.find(w => x < w.end) || line.at(-1), p = P.ps[w.p], all = p.words.reduce((s, v) => s + v.end - v.x, 0); let f = 0;
  for (const v of p.words) { if (v === w) { f += clamp(x - v.x, 0, v.end - v.x); break; } f += v.end - v.x; } return { j: w.p, f: clamp(f / all), on: y > box.y - 10 && y < box.y + P.lines.length * P.lead + 10 };
}
const ends_ = [addDays(mondayOf(TERM.teaching[0][0]), 0), TERM.exams.at(-1).to];
function neighbour(d) { const P = shown(); if (wide) { const m = addDays(P.iso, 7 * d); return m >= ends_[0] && m <= ends_[1] ? m : null; } let i = P.iso; for (let n = 0; n < 9; n++) { i = addDays(i, d); if (weekdayOf(i) % 6 || me().day(i).blocks.length || i === T.iso) break; } return i >= ends_[0] && i <= ends_[1] || i === T.iso ? i : null; }
function read(P, e) {
  const u = under(P, e.clientX, e.clientY), s = soft(clamp((u.f - .72) / .28)), r = P.ask ? u.j + .5 : u.j + .06 + (u.j < P.ps.length - 1 ? .9 * s : 0); P.head.to(Math.min(r, P.ps.length - .001), { duration: 190 });
  if (touch && touch.j !== u.j) { if (touch.j !== undefined) buzz(3); touch.j = u.j; } return u;
}
const back = (P, duration = 620) => P.head.to(P.rest, { duration });
stage.addEventListener('pointerdown', e => {
  if (e.button || touch || !A) return; if (B) { if (turn.x < .6) return; A = B; B = twins = null; turn.set(0); inked = null; } const P = A; place(P);
  touch = { id: e.pointerId, x: e.clientX, y: e.clientY, P, mode: null, t: performance.now(), trail: [[0, performance.now()]] }; try { stage.setPointerCapture(e.pointerId); } catch { /* gone */ }
  touch.hold = setTimeout(() => { if (touch && !touch.mode) { touch.mode = 'read'; read(P, e); } }, 110);
});
stage.addEventListener('pointermove', e => {
  if (!touch) { if (e.pointerType !== 'mouse' || !A || B) return; const u = under(A, e.clientX, e.clientY), k = A.ps[u.j].kind; if (u.on && k !== 'note' && k !== 'head' && k !== 'say') { A.hover = true; read(A, e); } else if (A.hover) { A.hover = false; back(A); } return; }
  if (e.pointerId !== touch.id) return; const dx = e.clientX - touch.x, dy = e.clientY - touch.y; touch.trail.push([dx, performance.now()]); if (touch.trail.length > 5) touch.trail.shift();
  if (!touch.mode && Math.hypot(dx, dy) > 8) { clearTimeout(touch.hold); touch.mode = Math.abs(dx) > Math.abs(dy) * 1.2 && !touch.P.ask ? 'turn' : 'read'; touch.x0 = dx; if (touch.mode === 'turn') back(touch.P, 300); }
  if (touch.mode === 'read') { touch.moved ||= Math.hypot(dx, dy) > 8; read(touch.P, e); }
  if (touch.mode === 'turn') { const d = dx - touch.x0, dir = d < 0 ? 1 : -1; if (dir !== touch.dir) { touch.dir = dir; B = null; const iso = neighbour(dir); opened = null; B = iso ? pageOf(iso) : null; way = dir; twins = null; rail(); } turn.set(B ? clamp(Math.abs(d) / (W * .72), 0, .999) : 0); }
});
function lift(e) {
  if (!touch || e.pointerId !== touch.id) return; clearTimeout(touch.hold); const k = touch; touch = null;
  if (k.mode === 'turn') {
    const [x0, t0] = k.trail[0], [x1, t1] = k.trail.at(-1), v = t1 > t0 && performance.now() - t1 < 80 ? (x1 - x0) / (t1 - t0) : 0; if (!B) return;
    if (turn.x > .34 || v * -k.dir > .35) { turn.to(1, { duration: 420, velocity: Math.min(4, Math.abs(v) * 1000 / (W * .72)) }); tell(); } else { turn.to(0, { duration: 360 }); after(400, () => { if (!touch && turn.x < .01) { B = null; turn.set(0); inked = null; rail(); redraw(); } }); } return;
  }
  const P = k.P, u = under(P, e.clientX, e.clientY); if (e.type === 'pointerup' && u.on && (P.ask ? P.ps[u.j].go : !k.moved && performance.now() - k.t < 500)) return choose(P, u.j); back(P);
}
stage.addEventListener('pointerup', lift); stage.addEventListener('pointercancel', lift); stage.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && A?.hover && !touch) { A.hover = false; back(A); } });
// A tap asks for the whole sentence: full title, who teaches it, until when. The paragraph makes room for it and everything else moves up.
function choose(P, j) {
  const p = P.ps[j]; if (p.go) { P.head.to(j + (P.ask ? .5 : .06), { duration: 200 }); return p.go(); } if (p.block?.undecided) return which(p.block, P.iso);
  if (!p.block && !opened) return back(P); const was = P.head.x; opened = !p.block || opened === p.key ? null : p.key; asked = performance.now(); const Q = pageOf(P.iso); Q.head.set(was); back(Q, 420); to(Q);
}
function visit(iso) { opened = null; const P = shown(), d = wide ? mondayOf(iso) : iso; to(pageOf(iso), !P || P.ask || d === P.iso ? 0 : d > P.iso ? 1 : -1); }
nav.addEventListener('click', e => { const b = e.target.closest('button'); if (b) visit(b.dataset.iso); });
// Which page is now: once the day is done, that is tomorrow.
function homeOf(t = T) { if ((t.phase === 'done' && !wide || t.phase === 'before') && t.nextDay) return t.nextDay.iso; if (wide && weekdayOf(t.iso) % 6 === 0 && t.nextDay && !me().day(t.iso).blocks.length && daysBetween(t.iso, t.nextDay.iso) < 4) return t.nextDay.iso; return t.iso; }
const pageKey = iso => (wide ? mondayOf(iso) : iso);
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey || !A || !me()) return; const P = shown(); if (e.key === 'Escape') { if (P.ask) close(); else visit(homeOf()); } else if (!P.ask && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { const n = neighbour(e.key === 'ArrowRight' ? 1 : -1); if (n) visit(n); } });

// ---------- asking ----------
// A question is one more paragraph, and the answers are words in it.
let from = null;
function ask(key, ps) { const P0 = shown(); if (P0 && !P0.ask) from = P0.iso; opened = null; const P = setAs(key, ps, wide ? 64 : 46); P.ask = true; P.iso = null; P.head.set(-2); P.rest = -2; to(P); }
const pick = (key, text, go, time = null, fresh) => ({ key, kind: 'pick', text, go, time, at: 0, end: 1, cost: 1, fresh }), note = (key, text) => ({ key, kind: 'note', text, at: 0, end: 1, cost: 1 });
function who() { ask('who', [note('q', `${TERM.name}. Which section are you in?`), ...SECTIONS.map((s, i) => pick(s, s, () => { store.set({ section: s, PE: '', GE: '' }); look(); const P = pageOf(homeOf()); aloud(P, true); to(P); }, null, i % 5 === 0))]); }
function which(b, iso) { const seen = new Set(), all = b.options.filter(o => !seen.has(o.pick) && seen.add(o.pick)); ask('which', [note('q', 'Which of these is yours?'), ...all.map(o => pick(o.pick, [named(o), o.room].filter(Boolean).join(' ') + ',', () => { store.set({ [b.elective]: o.pick }); visit(iso); })), pick('none', 'or none of them.', close)]); }
function about() { ask('about', [note('n', TERM.sample.long + ' Hear another moment:'), ...MOMENTS.map(m => pick(m.at, m.name, () => { setMoment(m.t); window.__opening.replay('return'); }, minuteOf(m.t))), ...(isLive() ? [] : [pick('live', 'Now', () => { goLive(); window.__opening.replay('return'); }, realMinute())])]); }
const realMinute = () => { const d = new Date(Date.now() + 198e5); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
function close() { if (!me()) return; look(); visit(from || homeOf()); }

// ---------- the opening ----------
// The page is read aloud from where you left it to where the day has got to.
const KEY = 'aloud'; let last = null; try { last = JSON.parse(localStorage.getItem(KEY)); } catch { /* private */ }
const blank = iso => Object.assign(setAs('blank', [note('b', ' ')], 20), { iso, blank: true });
function aloud(P, whole) {
  const start = P.week ? Math.max(0, P.ps.findIndex(p => p.iso === T.iso)) : 0, was = last && last.iso === T.iso ? last.r : P.rest - 1.7, quiet = !me().day(T.iso).blocks.length && P.rest % 1 > .7;
  if (quiet) { P.head.set(Math.floor(P.rest)); P.head.to(P.rest, { duration: 1500 }); return; } // a day with nothing in it takes one slow breath
  P.head.set(whole && P.rest > start + 1 ? start : clamp(was, Math.max(-1.6, P.rest - 4), Math.max(-1.6, P.rest - .6 - (P.rest < 1 ? 1 : 0))));
  P.head.to(P.rest, whole ? { duration: 820, delay: 120 } : { duration: T.minute < 300 ? 900 : 500 });
}
function play(kind) {
  measure(); ink = getComputedStyle(document.body).color; opened = touch = null; A = B = twins = null; turn.set(0); way = 0; days = []; const first = kind === 'first';
  if (!me()) { A = Object.assign(blank(null), { ask: true }); who(); turn.set(.4); turn.to(1, { duration: 620 }); return; }
  look(); const iso = homeOf(), P = pageOf(iso);
  if (T.phase === 'done' && !wide && T.nextDay) { const old = dayOf(T.iso); old.head.set(old.ps.length - 1.5); old.head.to(old.ps.length - .001, { duration: 300 }); A = old; to(P, 0, { duration: first ? 1000 : 520 }); } // the last words of today, then a breath, then tomorrow
  else {
    if (first) { A = blank(P.iso); B = P; turn.set(.38); turn.to(1, { duration: 700 }); } else A = P; rail(); tell();
    aloud(P, first);
  }
  try { localStorage.setItem(KEY, JSON.stringify({ iso: T.iso, r: P.rest })); } catch { /* private */ }
}
onChange(why => { // a minute has passed
  if (!me() || !A || why === 'student') return; const was = T; look(); const P = shown(); if (P.ask || touch) return; if (performance.now() - asked > 2e4) opened = null; if (was && P.iso === pageKey(homeOf(was)) && P.iso !== pageKey(homeOf())) return visit(homeOf());
  const Q = pageOf(P.iso); Q.head.set(P.head.x); back(Q, 900); to(Q);
});
addEventListener('resize', () => { if (innerWidth === W && innerHeight === H || !A) return; const P = shown(), iso = P.ask ? null : P.iso; measure(); days = []; B = twins = null; turn.set(0); if (!me()) { A = Object.assign(blank(null), { ask: true }); return who(); } A = pageOf(iso && P.week === undefined && !wide || iso && P.week && wide ? iso : homeOf()); rail(); tell(); redraw(); });
opening(play);
