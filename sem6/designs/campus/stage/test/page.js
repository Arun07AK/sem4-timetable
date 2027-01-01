// Puts one of the three openings into the real page, for comparing them. ACT is filled in by tools/page.mjs. Never shipped.
import { mount as real } from '../index.js';
const q = new URLSearchParams(location.search), all = s => [...document.querySelectorAll(s)];
const campus = () => { const i = all('#opening img[data-name=campus]:not([data-shadow])')[0]; return i && { src: i.currentSrc || i.src, box: ['--x0', '--z0', '--x1', '--z1'].map(k => +i.style.getPropertyValue(k)) }; };
export async function mount(el, o) {
  if (o.scene === 'terrace') { const b = await real(el, o); await b.ready; window.live_terrace = b; return b; }
  const more = {}, panes = () => all('#days .pane:last-child .key'), today = Math.max(0, panes().findIndex(k => k.classList.contains('today')));
  if (ACT === 'sun') {
    all('#opening img[data-name=sun]').forEach(i => (i.style.visibility = 'hidden')); const pool = document.createElement('div'); pool.style.cssText = 'position:absolute;inset:0;pointer-events:none;mix-blend-mode:multiply;z-index:3'; document.getElementById('week').append(pool);
    more.onLight = (x, k) => { const a = el.getBoundingClientRect(), b = pool.getBoundingClientRect(), t = panes()[today]?.getBoundingClientRect(), at = t ? t.left + t.width / 2 : a.left + x * a.width, from = a.left + x * a.width, now = from + (at - from) * k; pool.style.background = `radial-gradient(70px 150px at ${now - b.left}px 20px, rgba(216,251,44,${.55 * k}), rgba(216,251,44,0))`; };
  }
  if (ACT === 'keys') {
    document.head.append(Object.assign(document.createElement('style'), { textContent: '#opening{z-index:5}.key{transition:none!important;will-change:transform}' }));
    more.keys = () => { const a = el.getBoundingClientRect(); return panes().map(k => { const r = k.getBoundingClientRect(); return { left: r.left - a.left, width: r.width, top: r.top - a.bottom + 3 - (new DOMMatrix(getComputedStyle(k).transform)).m42 }; }); };
    more.onKey = (i, d) => { const k = panes()[i]; if (k) { k.style.transform = `translateY(${(d * 4.4).toFixed(2)}px)`; k.style.filter = `brightness(${1 - .06 * Math.max(0, Math.min(1.3, d))})`; } }; more.today = today; more.last = q.has('last') ? +q.get('last') : q.get('visit') === 'return' ? Math.max(0, today - 1) : null;
    addEventListener('click', e => { const i = panes().findIndex(k => k.contains(e.target)); if (i >= 0) window.live_opening?.stage.act.go(i); });
  }
  const b = await real(el, { ...o, act: ACT, visit: q.get('visit') || 'first', rate: +(q.get('rate') || 1), campus: campus(), ...more }); await b.ready; window.live_opening = b; return b;
}
