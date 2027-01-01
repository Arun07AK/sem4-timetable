// The live screens. Each one is the real design in a small window, and all of them run on one clock.
export const h = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props || {})) { if (v === undefined || v === null || v === false) continue; if (k === 'style') e.style.cssText = v; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v === true ? '' : v); } e.append(...kids.flat(9).filter(k => k !== null && k !== undefined && k !== false)); return e; };

// Tuesday 12 January 2027, a full day of section 3Q11, in minutes from midnight; and some other days by name.
export const DAY = '2027-01-12', FROM = 420, TO = 1470, CLASSES = [[480, 680], [780, 930]], STUDENT = 's=3Q11&pe=UCS551&ge=UMA069';
export const OTHER = [['First visit', ''], ['Saturday', '2027-01-16T11:00'], ['A holiday', '2027-01-26T10:00'], ['Saturday with classes', '2027-01-30T09:50'], ['Mid-sem test', '2027-03-03T09:00'], ['Semester over', '2027-06-05T12:00']];
const pad = n => String(n).padStart(2, '0');
export const stamp = m => `${m >= 1440 ? '2027-01-13' : DAY}T${pad(Math.floor(m / 60) % 24)}:${pad(Math.floor(m % 60))}`;
export const say = m => `${Math.floor(m / 60) % 12 || 12}:${pad(Math.floor(m % 60))}`;

const clock = { m: 645, other: null, rate: 1, since: performance.now() }, live = new Set(), watchers = new Set();
export const now = () => Math.min(TO, clock.m + (clock.rate > 1 ? (performance.now() - clock.since) / 60000 * clock.rate : 0));
export const state = () => ({ ...clock, m: now() });
const where = () => (clock.other ? clock.other : stamp(now()));
const tell = s => s.frame?.contentWindow?.postMessage({ tt: 'clock', at: where(), rate: clock.rate }, '*');
let last = 0, later = 0;
function spread() { const t = performance.now(); clearTimeout(later); if (t - last < 90) { later = setTimeout(spread, 90 - (t - last)); return; } last = t; for (const s of live) if (s.ready) tell(s); }
export function setClock(next) {
  const first = clock.other === '', m = now(); Object.assign(clock, { m, since: performance.now() }, next); const nowFirst = clock.other === '';
  if (first !== nowFirst) for (const s of live) s.load(); else spread(); for (const w of watchers) w();
}
export const watch = f => { watchers.add(f); return () => watchers.delete(f); };
addEventListener('message', e => { for (const s of live) if (s.frame && e.source === s.frame.contentWindow) s.hear(e.data || {}); });

// One at a time: the next screen starts loading when the one before has drawn itself.
let queue = [], busy = null;
const next = () => { if (busy || !queue.length) return; busy = queue.shift(); if (!busy.wanted) { busy = null; next(); return; } const s = busy; s.open(); s.giveUp = setTimeout(() => { if (busy === s) { busy = null; next(); } }, 4000); };

// screen({ id, size: [390, 844], visit, touch, at, poster, onopening }) gives { el, fit(width), load(), post(), close() }.
export function screen({ id, size: [w, hh], visit = 'return', touch = false, own = false, poster, tone, title, onopening }) {
  const el = h('div', { className: 'screen', style: `--w:${w};--h:${hh};background:${tone || '#888'}` }, poster && h('img', { src: poster, alt: '', onerror() { this.remove(); } }));
  const s = {
    el, frame: null, ready: false, wanted: false, visit,
    fit(width) { el.style.width = `${width}px`; el.style.height = `${width * hh / w}px`; el.style.setProperty('--k', width / w); return s; },
    url() { const first = clock.other === ''; return `live/${id}/?${first ? '' : STUDENT + '&'}at=${first ? '2027-01-12T10:45' : where()}&visit=${s.visit}`; },
    load() { s.wanted = true; s.ready = false; if (!queue.includes(s)) queue.push(s); next(); return s; },
    open() { s.frame?.remove(); s.frame = h('iframe', { src: s.url(), title: title || id, loading: 'eager', tabIndex: touch ? 0 : -1, style: touch ? '' : 'pointer-events:none' }); el.append(s.frame); },
    hear(m) {
      if (m.tt === 'ready' && !s.ready) { s.ready = true; if (!own) tell(s); setTimeout(() => el.classList.add('on'), 60); if (busy === s) { clearTimeout(s.giveUp); busy = null; setTimeout(next, 120); } }
      if (m.tt === 'opening') onopening?.(m);
    },
    post(m) { s.frame?.contentWindow?.postMessage(m, '*'); },
    rest() { s.wanted = false; s.ready = false; s.frame?.remove(); s.frame = null; el.classList.remove('on'); },
    close() { s.rest(); live.delete(s); queue = queue.filter(q => q !== s); if (busy === s) { busy = null; next(); } },
  };
  live.add(s); return s;
}
export function closeAll() { for (const s of [...live]) s.close(); watchers.clear(); }

// The day as a line you can drag. Everything on the page follows it.
export function ribbon() {
  const pos = m => (m - FROM) / (TO - FROM) * 100, hand = h('i', { className: 'hand' }), time = h('b', { className: 'time' }), play = h('button', { className: 'play', type: 'button' });
  const line = h('div', { className: 'line', role: 'slider', tabIndex: 0, ariaLabel: 'Time of day on Tuesday 12 January', ariaValueMin: FROM, ariaValueMax: TO }, CLASSES.map(([a, b]) => h('u', { style: `left:${pos(a)}%;width:${pos(b) - pos(a)}%` })), hand);
  const days = h('div', { className: 'days' }, h('button', { type: 'button', onclick: () => setClock({ other: null, rate: 1 }) }, 'Tuesday'), OTHER.map(([n, at]) => h('button', { type: 'button', value: at, onclick: () => setClock({ other: at, rate: 1 }) }, n)));
  const el = h('section', { className: 'ribbon', ariaLabel: 'Clock for every screen' }, h('div', { className: 'run' }, play, time, line), days); let raf = 0;
  const paint = () => {
    const s = state(), tue = s.other === null, run = s.rate > 1 && s.m < TO; if (s.rate > 1 && s.m >= TO) { setClock({ m: TO, rate: 1 }); return; }
    hand.style.left = pos(s.m) + '%'; time.textContent = tue ? say(s.m) : ''; line.ariaValueNow = Math.round(s.m); line.ariaValueText = say(s.m); el.classList.toggle('away', !tue); play.textContent = run ? 'Stop' : 'Play the day';
    [...days.children].forEach((b, i) => { b.ariaPressed = String(i === 0 ? tue : s.other === OTHER[i - 1][1]); }); cancelAnimationFrame(raf); if (run) raf = requestAnimationFrame(paint);
  };
  play.onclick = () => { const s = state(); setClock(s.rate > 1 ? { rate: 1 } : { other: null, rate: 900, m: s.m >= TO - 5 || s.other !== null ? FROM : s.m }); };
  const go = e => { const r = line.getBoundingClientRect(); setClock({ other: null, rate: 1, m: Math.round((FROM + Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * (TO - FROM)) / 5) * 5 }); };
  line.onpointerdown = e => { line.setPointerCapture(e.pointerId); go(e); }; line.onpointermove = e => { if (line.hasPointerCapture(e.pointerId)) go(e); };
  line.onkeydown = e => { const d = { ArrowRight: 5, ArrowLeft: -5, PageUp: 60, PageDown: -60 }[e.key]; if (d) { e.preventDefault(); setClock({ other: null, rate: 1, m: Math.min(TO, Math.max(FROM, state().m + d)) }); } };
  watch(paint); paint(); return el;
}
