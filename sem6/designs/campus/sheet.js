// One sheet for everything that opens: it comes up from the bottom, follows the finger down and goes away.
import { layer, drag, rubber } from '../../core/motion.js';
import { isPreview, reducedMotion } from '../../core/app.js';

const IN = { duration: 430, bounce: .1 }, OUT = { duration: 320, bounce: 0 };
let open = null;
export const isOpen = () => open;
// Scroll the page so that it can be read down to `bottom` above the open sheet, but never past `most`. When the sheet goes, the page comes back, unless someone has moved it.
export function above(bottom, most) {
  const s = open; if (!s || innerWidth >= 1000) return; const over = Math.min(bottom - (innerHeight - s.el.offsetHeight), most); if (over <= 4) return;
  s.came ??= scrollY; s.went = Math.round(scrollY + over); scrollTo({ top: s.went, behavior: calm() });
}
const calm = () => (reducedMotion() ? 'auto' : 'smooth');
// name: what kind of sheet, content: an element or HTML, modal: the page behind waits, keep: cannot be dismissed
export function show({ name, html, modal = false, keep = false, long = false, onClose, from }) {
  const again = open && open.name === name ? open : null, held = !again && open?.pushed; if (open && !again) close({ quiet: true, hold: true }); // one step back closes whatever is open
  const el = again?.el || document.createElement('div'), before = again ? el.offsetHeight : 0;
  el.className = `sheet ${name}`; el.setAttribute('role', 'dialog'); el.setAttribute('aria-labelledby', 'sheet-title'); if (modal) el.setAttribute('aria-modal', 'true'); else el.removeAttribute('aria-modal');
  el.innerHTML = `<div class="grab"></div>${keep ? '' : '<button type="button" class="shut" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>'}<div class="body${long ? ' long' : ''}">${html}</div>`;
  const h2 = el.querySelector('h2'); if (h2) { h2.id = 'sheet-title'; h2.tabIndex = -1; }
  if (!again) {
    document.body.append(el); const veil = modal ? document.body.appendChild(Object.assign(document.createElement('div'), { id: 'veil' })) : null;
    open = { name, el, veil, from: from || document.activeElement, move: layer(el, { y: el.offsetHeight }), dim: veil && layer(veil, { opacity: 0 }) };
    if (held) open.pushed = true; else if (!isPreview) { history.pushState({ sheet: name }, ''); open.pushed = true; }
    hands(open); veil?.addEventListener('click', () => close());
    if (modal) document.getElementById('page').inert = true;
  } else { const grow = el.offsetHeight - before; if (grow) { open.move.set({ y: open.move.get('y')[0] + grow }); } }
  open.onClose = onClose; open.keep = keep; open.move.to({ y: 0 }, IN); open.dim?.to({ opacity: .34 }, { duration: 400 });
  el.querySelector('.shut')?.addEventListener('click', () => close()); h2?.focus({ preventScroll: true });
  return el;
}
function hands(s) {
  let zone = true;
  drag(s.el, {
    slop: 6,
    start: g => { const body = g.e.target.closest('.body.long'); zone = !body; return zone ? undefined : false; },
    move: g => { s.move.set({ y: g.dy > 0 ? (s.keep ? rubber(g.dy, 160) : g.dy) : rubber(g.dy, 40) }); if (s.dim) s.dim.set({ opacity: .34 * Math.max(0, 1 - Math.max(0, g.dy) / s.el.offsetHeight) }); },
    end: g => { if (!g.moved) return; if (!s.keep && !g.cancelled && (g.dy > s.el.offsetHeight * .35 || g.vy > 500)) close({ v: g.vy }); else { s.move.to({ y: 0 }, { ...IN, velocity: g.vy }); s.dim?.to({ opacity: .34 }, IN); } },
  });
  // a drag must not also press the button under it
  let moved = false; s.el.addEventListener('pointerdown', e => { moved = false; s.y0 = e.clientY; }, true); s.el.addEventListener('pointermove', e => { if (e.buttons && Math.abs(e.clientY - s.y0) > 8) moved = true; }, true); s.el.addEventListener('click', e => { if (moved && !e.target.closest('.long')) { e.stopPropagation(); e.preventDefault(); } }, true);
}
export function close({ v, quiet, popped, hold } = {}) {
  const s = open; if (!s) return; open = null; document.getElementById('page').inert = false;
  const gone = () => { s.move.remove(); s.dim?.remove(); s.el.remove(); s.veil?.remove(); }; s.el.style.pointerEvents = 'none'; s.el.inert = true;
  s.move.to({ y: s.el.offsetHeight }, { ...OUT, ...(v ? { velocity: v } : {}) }); s.dim?.to({ opacity: 0 }, OUT); setTimeout(gone, 460);
  if (s.pushed && !popped && !hold) { ours++; history.back(); }
  if (!quiet && s.came != null && Math.abs(scrollY - s.went) < 4) scrollTo({ top: s.came, behavior: calm() });
  s.onClose?.(); if (!quiet && s.from?.isConnected) s.from.focus({ preventScroll: true });
}
let ours = 0;
addEventListener('popstate', () => { if (ours) { ours--; return; } if (open && !open.keep) close({ popped: true }); });
addEventListener('keydown', e => { if (e.key === 'Escape' && open && !open.keep) { e.preventDefault(); close(); } });
