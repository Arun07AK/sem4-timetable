import DATA from 'studio';
import { h, screen, closeAll, ribbon, setClock, watch, state, STUDENT, stamp, DAY } from './frames.js';

const $ = id => document.getElementById(id), main = $('main'), PHONE = [390, 844], DESK = [1440, 900], small = matchMedia('(max-width: 860px)');
const D = DATA.designs, V = DATA.verdict, O = DATA.openings, by = id => D.find(d => d.id === id), img = (owner, f) => `img/${owner}/${f}`;
const store = { get: () => { try { return JSON.parse(localStorage.picks || '{}'); } catch { return {}; } }, set(v) { try { localStorage.picks = JSON.stringify({ ...store.get(), ...v }); } catch { /* private window */ } } };
const para = t => String(t || '').split('\n').filter(Boolean).map(p => h('p', {}, p));
const list = (items, cls = '') => h('ul', { className: cls }, (items || []).map(t => h('li', {}, t)));
const pic = (owner, f, alt = '') => h('img', { src: img(owner, f), alt, loading: 'lazy', decoding: 'async', onclick: () => big(owner, [[f, alt]], 0) });

const COUNT = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'][D.length], HOME = `${COUNT} timetables for Semester 6`;

// ---------- all of them at once ----------
function six() {
  const cards = D.map(d => {
    const s = screen({ id: d.id, size: PHONE, poster: img(d.id, 'phone.webp'), tone: d.theme, title: d.name });
    return { d, s, el: h('li', {}, h('a', { href: `#/${d.id}`, ariaLabel: `${d.name}. ${d.line}` }, s.el, h('div', {}, h('h2', {}, d.name), h('p', {}, d.line)))) };
  });
  const row = h('ul', { className: 'six' }, cards.map(c => c.el)), page = h('div', { className: 'home' }, row, ribbon()); main.append(page);
  const fit = () => {
    const W = innerWidth, H = innerHeight, m = small.matches, n = D.length, one = W > 1100;
    const cols = Math.ceil(n / 2), room = H - 296, w = m ? Math.min(W * 0.78, room * PHONE[0] / PHONE[1]) : one ? Math.min((W - 80 - (cols - 1) * 40) / cols * 0.56, (H - 56 - 126 - 28 - 32) / 2 * PHONE[0] / PHONE[1]) : (W - 80 - 48) / 3; row.style.setProperty('--cols', cols); row.style.setProperty('--w', `${w}px`); cards.forEach(c => c.s.fit(w));
  };
  fit(); let look;
  if (small.matches) { look = new IntersectionObserver(es => es.forEach(e => { const c = cards.find(q => q.el === e.target); if (e.isIntersecting) { if (!c.s.wanted) c.s.load(); } else c.s.rest(); }), { root: row, rootMargin: '0px 30% 0px 30%' }); cards.forEach(c => look.observe(c.el)); } else cards.forEach(c => c.s.load());
  addEventListener('resize', fit); return () => { removeEventListener('resize', fit); look?.disconnect(); };
}

// ---------- one design ----------
function qr(d) { const n = d.qr.length; let p = ''; d.qr.forEach((r, y) => [...r].forEach((c, x) => { if (c === '1') p += `M${x} ${y}h1v1h-1z`; })); const e = h('div', { className: 'qr' }); e.innerHTML = `<svg viewBox="-3 -3 ${n + 6} ${n + 6}" role="img" aria-label="Code that opens ${d.name} on your phone"><path fill="#fff" d="M-3-3h${n + 6}v${n + 6}h-${n + 6}z"/><path d="${p}"/></svg>`; return e; }
function room(d) {
  const phone = screen({ id: d.id, size: PHONE, touch: !small.matches, poster: img(d.id, 'phone.webp'), tone: d.theme, title: `${d.name} on a phone` }), desk = screen({ id: d.id, size: DESK, touch: !small.matches, poster: img(d.id, 'desktop.webp'), tone: d.theme, title: `${d.name} on a laptop` });
  const i = D.indexOf(d), full = h('a', { className: 'open', href: d.url, target: '_blank', rel: 'noopener' }, `Open ${d.name}`);
  const live = h('a', { className: 'cover', ariaLabel: `Open ${d.name} full screen` }); const aim = () => { const s = state(); live.href = `live/${d.id}/?${s.other === '' ? '' : STUDENT + '&'}at=${s.other || stamp(s.m)}`; }; watch(aim); aim();
  const head = h('div', { className: 'about' }, h('h1', {}, d.name), h('p', { className: 'line' }, d.line), para(d.philosophy), h('p', { className: 'acts' }, full, pickButton('design', d.id, d.name)), !small.matches && h('div', { className: 'scan' }, qr(d), h('p', {}, 'Point your phone here. The real thing is made for a hand.')));
  main.append(h('div', { className: 'room' },
    h('div', { className: 'pair' }, h('div', { className: 'ph' }, phone.el, small.matches && live), h('div', { className: 'side' }, desk.el, !small.matches && head)), small.matches && head, ribbon(),
    h('div', { className: 'notes' },
      d.special && h('section', { className: 'wide' }, h('h2', {}, 'What only this one does'), h('p', { className: 'say' }, d.special)),
      h('section', {}, h('h2', {}, 'Try this'), list(d.try)), h('section', {}, h('h2', {}, 'Good at'), list(d.good)), h('section', {}, h('h2', {}, 'Not good at'), list(d.weak))),
    V && scores(d), V && voices(d), d.log && made(d.id, d.log, d.name),
    h('nav', { className: 'next', ariaLabel: 'Other designs' }, [D[(i + D.length - 1) % D.length], D[(i + 1) % D.length]].map(q => h('a', { href: `#/${q.id}` }, q.name)))));
  const fit = () => { const W = innerWidth, H = innerHeight; if (small.matches) { phone.fit(Math.min(W - 72, 330)); desk.fit(W - 32); } else { const ph = Math.min(H - 210, 780), pw = ph * PHONE[0] / PHONE[1]; phone.fit(pw); desk.fit(Math.min(W - 80 - 48 - pw, (ph - 250) * DESK[0] / DESK[1])); } };
  fit(); phone.load(); desk.load(); addEventListener('resize', fit); return () => removeEventListener('resize', fit);
}
const scores = d => h('section', { className: 'scores' }, h('h2', {}, 'Marks out of ten'), h('ul', {}, V.criteria.map((c, k) => { const n = V.scores[d.id]?.[k]; return n === undefined ? null : h('li', {}, h('span', {}, c), h('i', { style: `--n:${n}` }), h('b', {}, String(n))); })));
const voices = d => { const v = (V.voices || []).filter(q => q.about === d.id); return v.length ? h('section', { className: 'voices' }, h('h2', {}, 'What the reviewers said'), h('ul', {}, v.map(q => h('li', {}, h('p', {}, q.said), h('span', {}, q.who))))) : null; };

// How a design came about: the rendered experiments first, words after.
function made(owner, log, name) {
  const shots = e => e.variants.filter(v => v.img).map(v => [v.img, `${v.name}. ${v.verdict}`]);
  return h('section', { className: 'made' }, h('h2', {}, `How ${name} got here`),
    (log.experiments || []).map(e => experiment(owner, e, shots(e))),
    log.five?.length ? h('div', { className: 'five' }, h('h3', {}, 'The decisions that decide it'), h('ol', {}, log.five.map(f => h('li', {}, h('b', {}, f.decision), h('p', {}, f.explored), h('p', {}, f.found))))) : null,
    log.before_after?.length ? h('div', { className: 'ba' }, log.before_after.map(b => before(owner, b))) : null,
    log.decisions?.length ? h('details', {}, h('summary', {}, `${log.decisions.length} decisions, and what they cost`), log.decisions.map(q => decision(owner, q))) : null,
    log.rejected?.length ? h('details', {}, h('summary', {}, 'Ideas that were dropped'), h('ul', { className: 'strip' }, log.rejected.map(r => h('li', {}, r.img && pic(owner, r.img, r.name), h('b', {}, r.name), h('p', {}, r.why))))) : null,
    log.defaults?.length ? h('details', {}, h('summary', {}, 'Habits that were thrown out'), h('dl', { className: 'habits' }, log.defaults.map(x => [h('dt', {}, x.was), h('dd', {}, x.now)]))) : null);
}
const experiment = (owner, e, all) => h('div', { className: 'exp' }, h('h3', {}, e.title), h('p', {}, e.question), h('ul', { className: 'strip' }, e.variants.map(v => h('li', { className: v.chosen ? 'chosen' : '' }, v.img && h('img', { src: img(owner, v.img), alt: v.name, loading: 'lazy', decoding: 'async', onclick: () => big(owner, all, all.findIndex(a => a[0] === v.img)) }), h('b', {}, v.name, v.chosen && h('em', {}, ' kept')), h('p', {}, v.verdict)))), h('p', { className: 'found' }, e.finding));
function before(owner, b) {
  const r = h('input', { type: 'range', min: 0, max: 100, value: 50, ariaLabel: `${b.title}: before and after` }), box = h('div', { className: 'wipe', style: '--x:50%' }, h('img', { src: img(owner, b.after), alt: 'After', loading: 'lazy' }), h('img', { src: img(owner, b.before), alt: 'Before', loading: 'lazy', className: 'was' }), r);
  r.oninput = () => box.style.setProperty('--x', r.value + '%'); return h('figure', {}, box, h('figcaption', {}, h('b', {}, b.title), h('p', {}, b.what)));
}
const decision = (owner, q) => h('article', { className: 'decision' }, h('h3', {}, q.title), h('p', {}, q.problem), q.options?.length ? h('ul', { className: 'strip tiny' }, [...(q.choiceImg ? [{ img: q.choiceImg, name: 'Kept', note: '' }] : []), ...q.options].map(o => h('li', {}, o.img && pic(owner, o.img, o.name), h('b', {}, o.name), h('p', {}, o.note)))) : null, h('p', { className: 'kept' }, q.choice), h('p', {}, q.why), h('p', {}, `The price: ${q.tradeoff}`));

// A picture at full size. Arrows or a swipe go through its neighbours.
function big(owner, shots, i) {
  const d = $('big'), show = k => { i = (k + shots.length) % shots.length; d.replaceChildren(h('img', { src: img(owner, shots[i][0]), alt: '' }), h('p', {}, shots[i][1], shots.length > 1 && h('span', {}, ` ${i + 1} of ${shots.length}`)), h('button', { type: 'button', onclick: () => d.close() }, 'Close')); };
  show(i); d.onkeydown = e => { if (e.key === 'ArrowRight') show(i + 1); if (e.key === 'ArrowLeft') show(i - 1); }; let x0 = 0; d.onpointerdown = e => { x0 = e.clientX; }; d.onclick = e => { if (e.target.tagName === 'BUTTON') return; const dx = e.clientX - x0; if (Math.abs(dx) > 40) show(i + (dx < 0 ? 1 : -1)); else if (shots.length > 1 && e.target.tagName === 'IMG') show(i + (e.offsetX > e.target.clientWidth / 2 ? 1 : -1)); else d.close(); }; d.showModal();
}

// ---------- two side by side ----------
function versus(a = D[0]?.id, b = D[1]?.id) {
  const pick = [a, b], slots = [0, 1].map(k => h('div', { className: 'slot' })), screens = [];
  const fill = k => { screens[k]?.close(); const d = by(pick[k]) || D[k], s = (screens[k] = screen({ id: d.id, size: PHONE, touch: !small.matches, poster: img(d.id, 'phone.webp'), tone: d.theme, title: d.name })); const sel = h('select', { ariaLabel: k ? 'Right design' : 'Left design', onchange() { pick[k] = this.value; history.replaceState(null, '', `#/versus/${pick[0]}/${pick[1]}`); fill(k); marks(); } }, D.map(q => h('option', { value: q.id, selected: q.id === d.id }, q.name))); slots[k].replaceChildren(sel, s.el, h('p', {}, d.line)); fit(); s.load(); };
  const fit = () => { const w = small.matches ? (innerWidth - 32 - 12) / 2 : Math.min((innerWidth - 480) / 2, (innerHeight - 290) * PHONE[0] / PHONE[1]); screens.forEach(s => s?.fit(w)); };
  const table = h('table', {}), marks = () => { if (!V) return; table.replaceChildren(...V.criteria.map((c, k) => { const [x, y] = pick.map(p => V.scores[p]?.[k] ?? 0); return h('tr', {}, h('td', { className: x > y ? 'more' : '' }, String(x)), h('th', { scope: 'row' }, c), h('td', { className: y > x ? 'more' : '' }, String(y))); })); };
  main.append(h('div', { className: 'versus' }, h('div', { className: 'two' }, slots[0], V && table, slots[1]), ribbon())); fill(0); fill(1); marks(); addEventListener('resize', fit); return () => removeEventListener('resize', fit);
}

// ---------- the first seconds ----------
function openings(id) {
  const all = [...O.map(o => ({ ...o, path: `openings/${o.id}`, img: img(`openings/${o.id}`, o.poster || 'poster.webp') })), ...D.map(d => ({ ...d, path: d.id, img: img(d.id, 'phone.webp'), full: true, opens: d.opening }))]; let cur = all.find(o => o.path === id) || all[0], visit = 'first', speed = 1, len = 1500, from = 0, raf = 0, s = null;
  const stage = h('div', { className: 'stage' }), words = h('div', { className: 'words' }), bar = h('input', { type: 'range', min: 0, max: 1500, value: 0, step: 8, ariaLabel: 'Frame by frame' }), ms = h('output', {}, '0 ms');
  const group = (label, opts, get, set) => { const g = h('div', { className: 'seg', role: 'group', ariaLabel: label }, opts.map(([v, t]) => h('button', { type: 'button', value: v, onclick: () => { set(v); paint(); play(); } }, t))); const paint = () => [...g.children].forEach((b, i) => { b.ariaPressed = String(get() === opts[i][0]); }); paint(); return g; };
  const run = () => { const t = (performance.now() - from) * speed; bar.value = Math.min(len, t); ms.textContent = `${Math.round(Math.min(len, t))} ms`; if (t < len) raf = requestAnimationFrame(run); };
  const play = () => { if (!s?.ready) return; s.post({ tt: 'replay', visit, speed }); cancelAnimationFrame(raf); from = performance.now(); run(); };
  bar.oninput = () => { cancelAnimationFrame(raf); s.post({ tt: 'seek', ms: +bar.value, visit }); ms.textContent = `${bar.value} ms`; };
  const times = [['Before class', '2027-01-12T07:10'], ['In a lab', '2027-01-12T10:45'], ['Free', '2027-01-12T12:05'], ['Done', '2027-01-12T19:30'], ['Saturday', '2027-01-16T11:00'], ['Holiday', '2027-01-26T10:00']]; let at = times[1][1];
  const controls = h('div', { className: 'controls' }, h('div', {}, h('button', { type: 'button', className: 'replay', onclick: play }, 'Play again'), h('label', { className: 'scrub' }, bar, ms)), group('Visit', [['first', 'First visit'], ['return', 'Coming back']], () => visit, v => { visit = v; }), group('Speed', [[1, 'Real speed'], [0.5, 'Half'], [0.2, 'Slow']], () => speed, v => { speed = v; }), group('Moment', times.map(([n, t]) => [t, n]), () => at, v => { at = v; s.post({ tt: 'clock', at, rate: 1 }); }));
  const fit = () => s?.fit(small.matches ? Math.min(innerWidth - 72, (innerHeight - 330) * PHONE[0] / PHONE[1]) : Math.min(400, (innerHeight - 130) * PHONE[0] / PHONE[1]));
  const show = o => {
    cur = o; s?.close(); s = screen({ id: o.path, size: PHONE, visit, touch: !small.matches, own: true, poster: o.img, tone: o.theme, title: o.name, onopening(m) { len = Math.max(300, m.length || 1500); bar.max = Math.round(len); if (m.visit === visit) { cancelAnimationFrame(raf); from = performance.now(); run(); } } });
    const url = s.url; s.url = () => url().replace(/at=[^&]+/, `at=${at}`); stage.replaceChildren(s.el); fit(); s.load();
    words.replaceChildren(h('h1', {}, o.name), h('p', { className: 'line' }, o.line), ...[['What happens', o.opens], ['Its one moment', o.signature], ['How it moves', o.motion], ['What it knows', o.knows], ['What it becomes', o.becomes]].filter(x => x[1]).map(([t, x]) => h('section', {}, h('h2', {}, t), h('p', {}, x))), o.good?.length && !o.full ? h('section', {}, h('h2', {}, 'Good'), list(o.good)) : '', o.weak?.length && !o.full ? h('section', {}, h('h2', {}, 'Weak'), list(o.weak)) : '', h('p', { className: 'acts' }, h('a', { className: 'open', href: `live/${o.path}/?${STUDENT}&at=${at}&visit=first` }, 'Open it full screen'), pickButton('opening', o.path, o.name)), o.log && !o.full ? made(`openings/${o.id}`, o.log, o.name) : '');
    [...grid.querySelectorAll('a')].forEach(a => a.classList.toggle('on', a.dataset.p === o.path)); history.replaceState(null, '', `#/openings/${o.path}`);
  };
  const card = o => { const a = h('a', { href: `#/openings/${o.path}`, onclick(e) { e.preventDefault(); show(o); if (small.matches) scrollTo({ top: 0, behavior: 'smooth' }); } }, h('img', { src: o.img, alt: '', loading: 'lazy', style: `background:${o.theme}` }), h('b', {}, o.name)); a.dataset.p = o.path; return h('li', {}, a); };
  const grid = h('div', { className: 'pickers' }, O.length ? [h('h2', {}, `${O.length} openings made on their own`), h('ul', {}, all.filter(o => !o.full).map(card))] : null, h('h2', {}, `How the ${COUNT.toLowerCase()} open`), h('ul', {}, all.filter(o => o.full).map(card)));
  main.append(h('div', { className: 'openings' }, h('div', { className: 'left' }, stage, controls), h('div', { className: 'right' }, grid, words))); if (cur) show(cur);
  addEventListener('resize', fit); return () => { removeEventListener('resize', fit); cancelAnimationFrame(raf); };
}

// ---------- the working papers ----------
function workings() {
  const logs = [...D.filter(d => d.log), ...O.filter(o => o.log).map(o => ({ ...o, owner: `openings/${o.id}`, at: `openings/openings/${o.id}` }))], exps = logs.flatMap(d => (d.log.experiments || []).map(e => ({ d, e })));
  main.append(h('div', { className: 'workings' }, h('h1', {}, 'Workings'), h('p', { className: 'lead' }, `${exps.reduce((n, x) => n + x.e.variants.length, 0)} things were drawn and compared on the way to these ${COUNT.toLowerCase()}. Tap any picture to see it large.`),
    exps.map(({ d, e }) => h('div', {}, h('p', { className: 'of' }, h('a', { href: `#/${d.at || d.id}` }, d.name)), experiment(d.owner || d.id, e, e.variants.filter(v => v.img).map(v => [v.img, `${v.name}. ${v.verdict}`])))),
    V?.disagreements?.length ? h('section', {}, h('h2', {}, 'Where the reviewers disagreed'), h('ul', { className: 'fights' }, V.disagreements.map(f => h('li', {}, h('h3', {}, f.about), h('div', {}, f.sides.map(x => h('p', {}, h('b', {}, x.who), ' ', x.says))), h('p', { className: 'found' }, f.settled))))) : null,
    h('section', { className: 'made flat' }, h('h2', {}, 'Every decision, in one place'), logs.filter(d => d.log.decisions?.length).map(d => h('details', {}, h('summary', {}, `${d.name}: ${d.log.decisions.length}`), d.log.decisions.map(q => decision(d.owner || d.id, q)))))));
}

// ---------- what I would choose, and what you choose ----------
const watchersOfPicks = new Set();
function pickButton(kind, id, name) { const b = h('button', { type: 'button', className: 'pick' }), paint = () => { const on = store.get()[kind] === id; b.ariaPressed = String(on); b.textContent = on ? 'Your pick' : 'Make this my pick'; }; b.onclick = () => { store.set({ [kind]: store.get()[kind] === id ? null : id }); for (const f of watchersOfPicks) f(); }; watchersOfPicks.add(paint); paint(); return b; }
function verdict() {
  const asks = D.flatMap(d => (d.log?.decisions || []).filter(q => q.askAK && q.ask).map(q => ({ d, q, key: `${d.id}: ${q.title}` })));
  const name = { design: id => by(id)?.name, opening: id => O.find(o => `openings/${o.id}` === id)?.name || by(id)?.name };
  const mine = h('div', { className: 'mine' }), paint = () => { const p = store.get(), a = p.answers || {}, text = [p.design && `Design: ${name.design(p.design)}`, p.opening && `Opening: ${name.opening(p.opening)}`, ...Object.entries(a).filter(x => x[1]).map(([k, v]) => `${k}: ${v}`)].filter(Boolean).join('\n'); mine.replaceChildren(h('h2', {}, 'Your choice'), h('p', {}, text ? '' : 'Nothing chosen yet. Every design and every opening has a button for it.'), h('pre', {}, text), text ? h('button', { type: 'button', className: 'open', onclick() { navigator.clipboard?.writeText(text); this.textContent = 'Copied. Paste it in our chat'; } }, 'Copy my choice') : ''); }; watchersOfPicks.add(paint); paint();
  main.append(h('div', { className: 'verdict' }, V ? [h('h1', {}, V.title), V.recommendation.map(t => h('p', { className: 'say' }, t)),
    h('div', { className: 'tablewrap' }, h('table', { className: 'all' }, h('thead', {}, h('tr', {}, h('th', {}, ''), D.map(d => h('th', { scope: 'col' }, h('a', { href: `#/${d.id}` }, d.name))))), h('tbody', {}, V.criteria.map((c, k) => { const top = Math.max(...D.map(d => V.scores[d.id]?.[k] ?? 0)); return h('tr', {}, h('th', { scope: 'row' }, c), D.map(d => { const n = V.scores[d.id]?.[k]; return h('td', { className: n === top ? 'more' : '' }, String(n ?? '')); })); })))), h('p', {}, V.how)] : h('h1', {}, 'Not judged yet'),
    asks.length ? h('section', { className: 'asks' }, h('h2', {}, 'Questions only your taste can answer'), asks.map(({ d, q, key }) => h('article', {}, h('p', { className: 'of' }, d.name), h('h3', {}, q.ask), h('ul', { className: 'strip' }, [...(q.choiceImg ? [{ img: q.choiceImg, name: 'As it is' }] : []), ...(q.options || []).filter(o => o.img)].map(o => { const b = h('button', { type: 'button' }, h('img', { src: img(d.id, o.img), alt: '', loading: 'lazy' }), h('b', {}, o.name)); const pt = () => { b.ariaPressed = String((store.get().answers || {})[key] === o.name); }; b.onclick = () => { const a = store.get().answers || {}; store.set({ answers: { ...a, [key]: a[key] === o.name ? null : o.name } }); for (const f of watchersOfPicks) f(); }; watchersOfPicks.add(pt); pt(); return h('li', {}, b); }))))) : null, mine));
}

// ---------- finding the way ----------
const PAGES = [['', COUNT], ['versus', 'Two'], ['openings', 'Openings'], ['workings', 'Workings'], ['verdict', 'Verdict']];
let leave = null;
function go() {
  const [a = '', ...rest] = location.hash.replace(/^#\/?/, '').split('/'); leave?.(); closeAll(); watchersOfPicks.clear(); main.replaceChildren(); document.body.dataset.page = by(a) ? 'room' : a || 'home'; if (a === 'openings') setClock({ other: null, rate: 1 });
  $('nav').replaceChildren(...PAGES.filter(p => p[0] !== 'openings' || O.length || D.length).map(([p, t]) => h('a', { href: `#/${p}`, 'aria-current': (by(a) ? '' : a) === p ? 'page' : null }, t)));
  leave = by(a) ? room(by(a)) : a === 'versus' ? versus(...rest) : a === 'openings' ? openings(rest.join('/')) : a === 'workings' ? workings() : a === 'verdict' ? verdict() : six(); scrollTo(0, 0);
  document.title = by(a) ? `${by(a).name}, Semester 6` : HOME; document.querySelector('.home').textContent = HOME;
}
addEventListener('hashchange', go); small.addEventListener('change', go); go();
