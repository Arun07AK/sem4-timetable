// The first visit. The page is all ink and there is one question: two digits. Each digit you touch travels to its place
// in your section, and when the second lands the ink lifts off your own day.
import { store, buzz, TERM } from '../../core/app.js';
import { layer, after } from '../../core/motion.js';
import { released } from './panels.js';

const root = document.querySelector('#pick');
export function startPicker(done) {
  root.hidden = false; let batch = '', busy = false, L = [];
  const W = innerWidth, H = innerHeight, wide = W >= 760, size = Math.min(W * (wide ? .2 : .43), H * (wide ? .42 : .26)), M = W < 350 ? 18 : W < 375 ? 20 : wide ? 64 : 24;
  const y0 = H * (wide ? .3 : .33), rowY = H * (wide ? .72 : .64), cell = Math.min((W - 2 * M) / 5, 132), ch = Math.max(56, Math.min(H * .15, 124)), adv = { 3: .561, Q: .72 };
  root.innerHTML = `<h1 style="left:${M}px">Which section are you in?</h1><div class="big" aria-hidden="true" style="top:${y0}px;height:${size}px;font-size:${size}px"><span class="q" style="left:${M - size * .03}px">3Q</span></div><div class="row_" role="group" aria-label="Section digits"></div><p style="left:${M}px">${TERM.name}</p>`;
  const big = root.querySelector('.big'), row = root.querySelector('.row_'), qw = big.querySelector('.q').getBoundingClientRect().width, slot = i => M - size * .03 + qw + i * size * .5;
  // Small enough to fit any screen: 3Q and two figures.
  const k = Math.min(1, (W - 2 * M) / (slot(2) + size * .1 - M)); if (k < 1) { big.style.fontSize = size * k + 'px'; }
  const s = size * k, place = i => M - s * .03 + qw * k + i * s * .5;
  const ask = (n, label) => {
    L = []; row.innerHTML = Array.from({ length: n }, (_, i) => `<button style="left:${M + i * cell - (cell - s * .3) / 2 + (cell - s * .3) / 2 - 8}px;top:${rowY}px;width:${cell}px;height:${ch}px;font-size:${Math.min(ch * .92, 84)}px;line-height:${ch}px;text-align:left;padding-left:8px" aria-label="${label}${i + 1}">${i + 1}</button>`).join('') + (batch ? `<button class="back" style="left:${M}px;top:${Math.min(rowY + ch + 14, H - 110)}px">Back</button>` : '');
    for (const b of row.querySelectorAll('button:not(.back)')) b.onclick = () => take(b, n);
    const b = row.querySelector('.back'); if (b) b.onclick = () => { batch = ''; big.querySelectorAll('.d').forEach(x => x.remove()); ask(3, '3Q'); };
  };
  function take(b, n) {
    if (busy) return; busy = true; buzz(8); const d = b.textContent, first = n === 3, i = first ? 0 : 1, r = b.getBoundingClientRect(), fs = parseFloat(getComputedStyle(b).fontSize);
    const f = document.createElement('span'); f.className = 'd'; f.textContent = d; f.style.left = place(i) + 'px'; big.append(f); b.style.visibility = 'hidden';
    const sc = fs / s, l = layer(f, { x: r.left + 8 - place(i), y: r.top + (ch - fs) / 2 - y0, scale: sc }); l.to({ x: 0, y: 0, scale: 1 }, { duration: 460, bounce: .1 });
    const others = [...row.querySelectorAll('button')].filter(x => x !== b).map(x => layer(x, { opacity: 1 })); others.forEach(o => o.to({ opacity: 0 }, { duration: 160 }));
    if (first) after(200, () => { batch = d; ask(5, `3Q${d}`); row.querySelectorAll('button').forEach(x => layer(x, { opacity: 0 }).to({ opacity: 1 }, { duration: 220 })); row.querySelector('button').focus({ preventScroll: true }); busy = false; });
    else after(430, () => { store.set({ section: `3Q${batch}${d}` }); root.classList.add('leaving'); done(); layer(root, { opacity: 1 }).to({ opacity: 0 }, { duration: 170 }); after(520, () => { root.hidden = true; root.innerHTML = ''; }); released(); });
  }
  ask(3, '3Q');
}
