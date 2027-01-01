// The block on the board: which leaf is on top, which are in the air, how each is bent, which are laid out as a week.
// Turns fingers and plans into one picture. Every moving number is a spring from core/motion.js, so any leaf can be
// caught and sent back.
import { value, onDraw, redraw, rubber } from '../../core/motion.js';
import { typeset, typesetCover, typesetSmall, backPrint } from './sheet.js';
import { tin, edge, shadow, stubs } from './block.js';
import { css } from './light.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const EAR = 25, DAY = .34; // the corner that is always a little up; height of one day in the block's edge

export function createScene(P, { specFor, smallFor, days, lastPage, restOf }) {
  const S = {
    P, W: 0, H: 0, dpr: 1, rect: [0, 0, 1, 1], at: [0, 0, 1, 1], u: 1, light: null, cur: null, air: [], held: null, week: null, edgeOn: false, ready: false,
    up: value(0, .0005), peek: 0, sweep: value(0, .001), dawn: value(1, .008), onland: null,
  };
  const prints = new Map(), scratch = document.createElement('canvas'); let pics = {}, backTex = null;

  // ---------- prints ----------
  function set(canvas, page, low) {
    if (!S.ready) { canvas.width = canvas.height = 8; const c = canvas.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, 8, 8); return { spec: {}, hits: [], m: { u: S.u, top: S.rect[3] * .4, pad: 24 * S.u }, bands: null }; }
    const spec = specFor(page), [, , w, h] = S.rect, dpr = low ? Math.max(1, S.dpr / 2) : S.dpr;
    return { spec, ...(page === 0 ? typesetCover(canvas, spec, w, h, dpr) : typeset(canvas, spec, w, h, dpr)) };
  }
  const drop = x => { P.free(x.tex); if (x.old) P.free(x.old.tex); };
  function printOf(page, low = false) {
    let k = `${page}|`; if (low && !prints.has(k)) k += 'low';
    const hit = prints.get(k); if (hit) { prints.delete(k); prints.set(k, hit); return hit; }
    if (prints.size > 9) { const [old, x] = prints.entries().next().value; drop(x); prints.delete(old); }
    const info = set(scratch, page, low), made = { ...info, tex: P.texture(scratch), old: null, k: value(1, .002), slide: value(1, .0005) }; prints.set(k, made); return made;
  }
  S.printOf = printOf;
  S.forget = () => { for (const x of prints.values()) drop(x); prints.clear(); if (S.week) for (const l of S.week.leaves) { if (l.tex) P.free(l.tex); l.tex = null; } redraw(); };
  // The day has moved on: set the leaf again and let the ink change where it lies.
  S.refresh = (page, quick = false) => {
    for (const [k, x] of prints) if (k !== `${page}|`) { drop(x); prints.delete(k); }
    const hit = prints.get(`${page}|`); if (!hit) return redraw();
    const info = set(scratch, page, false), same = JSON.stringify(info.spec, skip) === JSON.stringify(hit.spec, skip);
    if (same) { hit.spec = info.spec; return; }
    const moved = info.bands && hit.bands && info.bands.length === hit.bands.length && info.bands.some((y, i) => Math.abs(y - hit.bands[i]) > .5);
    if (hit.old && hit.k.moving) { P.texture(scratch, hit.tex); if (hit.pairs) hit.pairs = hit.pairs.map((y, i) => (i % 2 ? info.bands?.[i >> 1] ?? y : y)); Object.assign(hit, info); return redraw(); }
    if (hit.old) P.free(hit.old.tex);
    hit.old = { tex: hit.tex }; hit.pairs = moved ? hit.bands.flatMap((y, i) => [y, info.bands[i]]) : null; hit.tex = P.texture(scratch); Object.assign(hit, info);
    hit.k.set(0); hit.slide.set(0); hit.slide.to(1, { duration: quick ? 200 : 520 }); hit.k.to(1, { duration: quick ? 120 : moved ? 420 : 300 });
  };
  const skip = (k, v) => (k === 'block' ? undefined : v);

  // ---------- leaves ----------
  const sheet = (page, lift, dir = 'rest') => ({ page, lift: value(lift, .2), dir, side: value(1, .01), slant: value(0, .001) });
  const rest = page => (page >= lastPage ? 0 : S.peek && page === S.peek ? S.rolledOver(page) : restOf(page) ?? EAR * S.u);
  // How far a leaf has to roll for the next one's first class to be in the open.
  S.rolledOver = page => { if (page + 1 >= lastPage) return S.rect[3] * .5; const p = printOf(page + 1); return S.rect[3] + S.u * 66 - (p.m.two ? p.m.pad - S.u * 13 : p.m.top); };
  const away = () => S.rect[3] + S.rect[1] + 54 * S.u * 1.6 + 90;
  S.top = () => S.air.filter(s => s.dir === 'in').sort((a, b) => a.page - b.page)[0] || S.cur;
  S.place = page => { S.air = []; S.peek = 0; S.held = null; S.cur = sheet(page, rest(page)); redraw(); };
  S.settle = (opts = { duration: 520, bounce: .06 }) => { const s = S.top(); if (s !== S.held) { s.lift.to(rest(s.page), opts); s.slant.to(0, { duration: 500 }); s.side.to(1, { duration: 400 }); } };
  // Send the top leaf over the top. velocity: speed of the hand.
  S.tear = ({ velocity = 0, duration = 560, delay = 0 } = {}) => {
    const s = S.top(); if (s.page >= lastPage) return false;
    S.peek = 0; s.dir = 'out'; s.lift.to(away(), { duration, bounce: 0, delay, ...(velocity ? { velocity } : {}) });
    if (!S.air.includes(s)) S.air.push(s);
    if (s === S.cur || S.cur.page !== s.page + 1) S.cur = sheet(s.page + 1, 0);
    S.cur.lift.to(rest(s.page + 1), { duration: 620, delay: delay + 260 });
    return true;
  };
  // Bring the leaf before it back down.
  S.untear = ({ velocity = 0, duration = 620, held = false } = {}) => {
    const page = S.top().page - 1; if (page < 0) return null; S.peek = 0;
    let s = S.air.find(x => x.dir === 'out' && x.page === page); if (!s) { s = sheet(page, away() - 60); S.air.push(s); }
    s.dir = 'in'; if (!held) { s.lift.to(rest(page), { duration, bounce: 0, ...(velocity ? { velocity } : {}) }); s.slant.to(0, { duration: 500 }); } return s;
  };
  // Go to any leaf. A long way is a short riffle: a few leaves stand for all of them.
  S.goto = (page, { quick = false, delay = 0, leaves = quick ? 2 : 5, step = quick ? 30 : 52, duration = quick ? 380 : 480 } = {}) => {
    const now = S.top().page, n = page - now; S.peek = 0; if (!n) return S.settle();
    if (Math.abs(n) === 1 && !delay) { n > 0 ? S.tear() : S.untear(); return; }
    const count = Math.min(Math.abs(n), leaves), wobble = i => ((i * 7919) % 13 - 6) / 6;
    if (n > 0) {
      const base = S.top(); S.air = S.air.filter(s => s.dir === 'out');
      for (let i = 0; i < count; i++) {
        const s = i === 0 ? base : sheet(Math.round(now + n * i / count), 0); s.low = i > 0; s.dir = 'out'; s.slant.to(wobble(i) * .09, { duration: 300, delay: delay + i * step });
        s.lift.to(away(), { duration, bounce: 0, delay: delay + i * step }); S.air.push(s);
      }
      S.cur = sheet(page, 0); S.cur.lift.to(rest(page), { duration: 620, delay: delay + count * step + 160 });
    } else for (let i = 0; i < count; i++) {
      const last = i === count - 1, p = last ? page : Math.round(now + n * (i + 1) / count), s = sheet(p, away() - 60); s.low = !last; s.dir = 'in'; s.slant.set(wobble(i) * .07); s.slant.to(0, { duration, delay: delay + i * step });
      s.lift.to(last ? rest(page) : 0, { duration, bounce: 0, delay: delay + i * step }); S.air.push(s);
    }
  };
  // One sheet goes, slowly at first, and the leaf under it is already the right one.
  S.leap = page => {
    const s = S.top(), h = S.rect[3]; s.dir = 'out'; S.air = [s]; s.lift.to(h * .36, { duration: 900 }); s.lift.to(away(), { duration: 860, bounce: 0, delay: 290 });
    S.cur = sheet(page, 0); S.cur.lift.to(rest(page), { duration: 700, delay: 980 });
  };
  // Lift the top leaf and hold it there, to read the one below. Again puts it down.
  S.look = on => { const s = S.top(); if (s.page + 1 >= lastPage) return false; S.peek = on ? s.page : 0; S.settle({ duration: on ? 560 : 480, bounce: on ? 0 : .05 }); return true; };

  // ---------- a hand on the leaf ----------
  // The point of the sheet that was taken stays under the finger. fy: how far the hand has gone along the pull.
  S.take = (x, y, back) => {
    const s = back ? S.untear({ held: true }) : S.top(); if (!s || (!back && s.page >= lastPage)) return null;
    const [rx, ry, w, h] = S.rect; S.held = s; S.peek = back ? 0 : S.peek;
    Object.assign(s, { l0: s.lift.x, gx: clamp((x - rx) / w, 0, 1) - .5, under: Math.max(0, ry + h - y), back, torn: false });
    s.lift.set(s.l0); if (!back) s.side.to(s.gx < -.08 ? -1 : 1, { duration: 180 }); return s;
  };
  S.pull = (x, y, dx, dy) => {
    const s = S.held; if (!s || s.torn) return s?.torn ? 'torn' : null; const [, ry, , h] = S.rect, u = S.u;
    if (s.back) { const go = Math.max(0, dy, dx * .8), at = mix(ry - 70 * u, Math.max(y, ry + go), smooth(0, 130 * u, go)); s.lift.set(clamp(ry + h + 40 * u - at, 0, away())); s.slant.set(clamp(s.gx * .3, -.2, .2)); return null; }
    const along = Math.max(0, Math.hypot(Math.min(0, dx), Math.min(0, dy)) || 0), want = clamp(s.gx * .5 + Math.atan2(-dx, Math.max(40, -dy)) * .35, -.5, .5); s.slant.to(want, { duration: 160 });
    let L;
    if (s.l0 > 90 * u) L = s.l0 + along;
    else { let r = 15 * u, k = along; for (let i = 0; i < 6; i++) { r = mix(15 * u, 54 * u, smooth(EAR * u, 170 * u, s.l0 + k)); k = along >= Math.PI * r ? (along + Math.PI * r) / 2 : arc(along / r) * r; } L = s.l0 + k + s.under * smooth(0, 110 * u, along); }
    // Near the tin the perforation holds. The hand goes on, the paper doesn't, and then it gives.
    const hold = h - 36 * u, over = L - hold; if (over > 0) L = hold + rubber(over, 60 * u);
    if (over > 70 * u) { s.torn = true; S.held = null; return 'tear'; }
    s.lift.set(L); return over > 0 ? 'taut' : null;
  };
  // f = s - sin(s), solved for s.
  const arc = f => { let s = Math.min(Math.PI, Math.cbrt(6 * f)); for (let i = 0; i < 5; i++) s -= (s - Math.sin(s) - f) / Math.max(.05, 1 - Math.cos(s)); return s; };
  S.release = (v) => { // v: speed of the hand along the pull, positive tears
    const s = S.held; S.held = null; if (!s) return null; const h = S.rect[3];
    if (s.back) { const down = -v; if (down > 250 || (down > -250 && s.lift.x < h * .72)) { s.lift.to(rest(s.page), { duration: 480, bounce: .04, velocity: v }); s.slant.to(0, { duration: 420 }); return 'back'; } s.dir = 'out'; s.lift.to(away(), { duration: 420, velocity: v }); return null; }
    if (v > 480 || (v > -200 && s.lift.x > h * .74)) { S.tear({ velocity: Math.max(v, 400) * 1.2, duration: 440 }); return 'tear'; }
    S.settle({ duration: 540, bounce: .1 }); return 'fall';
  };

  // ---------- geometry ----------
  function bendOf(s) {
    const L = s.lift.x; if (L < .4) return null;
    const [x, y, w, h] = S.at, u = S.u, k = smooth(EAR * u, 170 * u, L), side = s.side.x;
    const a = mix(Math.PI / 4 * side, s.slant.x, k), r = mix(15 * u, 54 * u, k), nx = Math.sin(a), ny = Math.cos(a), far = (nx >= 0 ? x + w : x) * nx + (y + h) * ny, at = far - L;
    const reach = L < Math.PI * r / 2 ? r * Math.sin(L / r) : r, up = L > Math.PI * r ? 2 * r : r * (1 - Math.cos(L / r));
    return { nx, ny, at, r, far, reach, soft: 3 + up * .55, shadow: Math.min(1, L / (30 * u)), gone: at < y - 4 };
  }

  // ---------- fixed pictures ----------
  function furniture() {
    const [, , w, h] = S.rect, d = S.dpr, L = S.light, k = S.cur.page, left = days.slice(Math.max(0, k - 1)), eh = Math.max(0, left.length * DAY * S.edgeScale);
    const c = { paper: css(L.paper), line: css(L.paper.map((p, i) => mix(p, L.shade[i], .55))), red: css(L.red), ink: css(L.ink), tin: L.tin };
    const key = [k, w, h, d, c.paper, c.tin.join()].join(); if (pics.key === key) return; pics.key = key; pics.eh = eh;
    const put = (n, cv) => { if (pics[n] && (pics[n].w !== cv.width || pics[n].h !== cv.height)) { P.free(pics[n]); pics[n] = undefined; } pics[n] = P.texture(cv, pics[n]); };
    put('edge', edge(left, w, eh, d, c)); put('tin', tin(w + 12, 14, d, L.tin)); put('stubs', stubs(k, w, 11, d, c));
    if (pics.box !== `${w},${Math.round(h + eh)}`) { pics.box = `${w},${Math.round(h + eh)}`; put('wide', shadow(w, h + eh, 70, 38, 18, .26, 1)); put('tight', shadow(w, h + eh, 24, 5, 2, .26, d)); }
  }
  const coverLight = L => ({ ...L, paper: L.cover, ink: L.coverInk, shade: L.cover.map(x => x * .55), deep: L.deep * 1.15 });
  function lit(page) {
    const L = S.light, a = S.sweep.x; let dir = L.dir;
    if (Math.abs(a) > .001) { const c = Math.cos(a), s = Math.sin(a); dir = [dir[0] * c - dir[1] * s, dir[0] * s + dir[1] * c, dir[2] * (1 - Math.min(.45, Math.abs(a) * .35))]; }
    const M = { ...L, dir }; return page === 0 ? coverLight(M) : M;
  }

  // ---------- one picture ----------
  function leafAt(s, b, above, z) {
    if (s.page >= lastPage) return;
    const [x, y, w] = S.at, line = above && Math.min((above.at - above.nx * x) / above.ny, (above.at - above.nx * (x + w)) / above.ny); // only what the leaf above leaves open
    const p = printOf(s.page, s.low), ch = p.old && (p.k.moving || p.slide.moving);
    if (p.old && !ch) { P.free(p.old.tex); p.old = null; }
    P.leaf({ print: ch ? p.old.tex : p.tex, next: ch ? p.tex : null, mix: p.k.x, slide: p.slide.x, bands: p.pairs, back: backTex, rect: S.at, bend: b, above, move: [0, 0, 0, z], torn: !!b?.gone, light: lit(s.page), from: above && !b ? line - 12 : null, dawn: s.page || !S.cur.page ? front() : null, word: b && b.far - b.at > Math.PI * b.r ? wordOf(s, p) : 0 });
  }
  // The word on the back stands in the middle of what shows of it while the leaf rests half rolled.
  function wordOf(s, p) {
    if (p.word === undefined) { const [, y, w, h] = S.rect, r = Math.PI * 54 * S.u, L = S.rolledOver(s.page), end = y + h - 2 * L + r; p.word = (w * .55 - (Math.max(0, -end) + L - r) / 2) / h; }
    return p.word;
  }
  // Where the light has got to, as a soft slanted line from left to right.
  function front() { const k = S.dawn.x; if (k > .991) return null; const [x, y, w, h] = S.at, soft = w * .9, nx = .94, ny = .34, a = x * nx + y * ny, b = (x + w) * nx + (y + h) * ny; return [nx, ny, mix(a, b + soft, k), soft]; }
  function draw() {
    if (!P || P.lost || !S.light || !S.cur) return;
    for (const s of S.air) if (s.dir === 'in' && !s.lift.moving && s !== S.held) { if (s.page < S.cur.page) { S.cur = s; s.low = false; } s.dir = 'done'; }
    S.air = S.air.filter(s => s !== S.cur && s.dir !== 'done' && !(s.dir === 'out' && !s.lift.moving && s !== S.held));
    furniture(); P.begin();
    const [x, y0, w, h] = S.rect, eh = pics.eh, y = y0 - S.up.x * S.climb; S.at = [x, y, w, h];
    const wk = S.week; if (wk && !wk.take) drawWeek(wk, -6);
    const taken = wk?.take && wk.leaves.find(l => l.page === wk.take), cur = taken && taken.k.x > 0 ? { page: S.cur.page + 1, lift: { x: 0 } } : S.cur;
    if (S.up.x < 1 || S.edgeOn) {
      if (cur.page < lastPage) { P.pic(pics.wide, [x - 70, y - 70, w + 140, h + eh + 140]); P.pic(pics.tight, [x - 24, y - 24, w + 48, h + eh + 48]); P.pic(pics.edge, [x, y + h - .5, w, eh]); }
      // From the top down to the first leaf that lies flat: what is under that one can't be seen, so it isn't drawn.
      const air = [...S.air].sort((a, b) => a.page - b.page).map(s => ({ s, b: bendOf(s) })).filter(a => !a.b || a.b.at + a.b.reach * 2 > -40), flat = air.findIndex(a => !a.b); if (flat >= 0) air.length = flat + 1;
      air.reverse(); const shade = i => { const b = air[i]?.b; return b && !b.gone ? b : null; };
      if (flat < 0) {
        const c = cur === S.cur ? cur : { ...cur, side: S.cur.side, slant: S.cur.slant }, cb = bendOf(c);
        if (cb && cur.page + 1 < lastPage) leafAt({ page: cur.page + 1, lift: { x: 0 } }, null, cb, 0);
        leafAt(c, cb, shade(0), .3);
      }
      if (cur.page > 1) P.pic(pics.stubs, [x, y - 1, w, 11], { z: 1 });
      P.pic(pics.tin, [x - 6, y - 12, w + 12, 14], { z: 2 });
      air.forEach((a, i) => leafAt(a.s, a.b, shade(i + 1), .6 + i * .25));
    }
    if (wk?.take) drawWeek(wk, 3);
  }

  // ---------- six leaves side by side ----------
  function small(l) {
    if (l.tex) return l.tex; typesetSmall(scratch, smallFor(l.page), l.rect[2], l.rect[3], S.dpr, S.week.rows); l.tex = P.texture(scratch);
    const [, , w, h] = l.rect, k = `${Math.round(w)}x${Math.round(h)}`; if (pics.smallKey !== k) { pics.smallKey = k; if (pics.small) P.free(pics.small); pics.small = P.texture(shadow(w, h, 30, 11, 7, .3, 1)); }
    return l.tex;
  }
  function drawWeek(wk, z0) {
    const [bx, by, bw, bh] = S.at;
    for (const l of [...wk.leaves].sort((a, b) => (a.page === wk.take) - (b.page === wk.take) || b.page - a.page)) {
      const k = l.k.x; if (k <= (l.page === wk.take ? .0005 : .01) && (l.page !== wk.take || !l.k.moving)) continue;
      const tex = small(l), [x, y, w, h] = l.rect, r = [mix(bx, x, k), mix(by, y, k), mix(bw, w, k), mix(bh, h, k)], m = 30 * r[2] / w, n = 30 * r[3] / h, main = l.page === wk.take;
      P.pic(pics.small, [r[0] - m, r[1] - n, r[2] + 2 * m, r[3] + 2 * n], { z: z0, alpha: Math.min(1, k * 1.5) });
      const tilt = l.tilt * Math.min(1, k), z = z0 + (z0 < 0 ? .1 : main ? 2 : 1) * Math.sin(Math.min(1, k) * Math.PI) * 30;
      if (main && k < .98) { const big = printOf(l.page); P.leaf({ print: big.tex, next: tex, mix: smooth(.25, .8, k), back: backTex, rect: r, bend: null, move: [0, 0, tilt, z], light: lit(l.page) }); }
      else P.leaf({ print: tex, back: backTex, rect: r, bend: null, move: [0, 0, tilt, z], light: lit(l.page) });
    }
  }
  // take: the page that leaves the block to lie among the others (on a phone), or 0 when the block keeps it.
  S.lay = (pages, rects, { take = 0, from = null, duration = 560 } = {}) => {
    const old = S.week; S.week = { take, rows: Math.max(6, ...pages.map(p => smallFor(p).items.length)), leaves: pages.map((page, i) => ({ page, rect: rects[i], k: value(from ? 1 : 0, .0005), tilt: ((page * 37) % 11 - 5) * .0011, tex: null })) };
    if (old) for (const l of old.leaves) if (l.tex) P.free(l.tex);
    // Those that go further take a little longer. Nobody is told to wait.
    S.week.leaves.forEach(l => { if (from) return; const d = Math.hypot(l.rect[0] - S.rect[0], l.rect[1] - S.rect[1]); l.k.to(1, { duration: duration + d * .28, bounce: 0 }); });
    redraw();
  };
  S.gather = (page, { duration = 460 } = {}) => {
    const wk = S.week; if (!wk) return; wk.take = page && wk.leaves.some(l => l.page === page) ? page : 0;
    wk.leaves.forEach(l => l.k.to(0, { duration: l.page === wk.take ? duration : duration * .8, bounce: 0 }));
  };
  S.clearWeek = () => { if (S.week) for (const l of S.week.leaves) if (l.tex) P.free(l.tex); S.week = null; redraw(); };
  S.refreshWeek = () => { if (S.week) { for (const l of S.week.leaves) { if (l.tex) P.free(l.tex); l.tex = null; } redraw(); } };

  S.size = (W, H, dpr, rect, edgeScale, climb) => {
    Object.assign(S, { W, H, dpr, rect, at: rect, u: rect[2] > rect[3] * 1.2 ? Math.min(rect[2] / 716, rect[3] / 372) : rect[2] / 358, edgeScale, climb }); if (!P) return; P.resize(W, H, dpr); S.forget();
    for (const k in pics) if (pics[k]?.w) P.free(pics[k]); pics = {}; P.far = 1500 * Math.max(1, S.u); P.eye = (rect[0] + rect[2] / 2) / W; S.turnOver();
  };
  S.turnOver = () => { if (backTex) P.free(backTex); backPrint(scratch, S.rect[2], S.rect[3], S.dpr); backTex = P.texture(scratch); };
  // The leaves on either side are set while nobody is waiting, so the first lift doesn't stumble.
  S.warm = () => { const p = S.top().page; for (const q of [p + 1, p - 1]) if (q >= 0 && q < lastPage && !prints.has(`${q}|`)) { printOf(q); return true; } return false; };
  S.edgeHeight = () => pics.eh || 0; S.restOf = rest; S.draw = draw;
  onDraw(draw);
  P.onrestore = () => { prints.clear(); pics = {}; backTex = null; if (S.week) S.week.leaves.forEach(l => { l.tex = null; }); S.size(S.W, S.H, S.dpr, S.rect, S.edgeScale, S.climb); redraw(); };
  return S;
}
