// Words on the field. Every small text is a real button or paragraph standing at an exact baseline, and it travels with
// the grass it names. The two large ones, the room and the number, lie down and stand up like the blades do.
import { value } from '../../core/motion.js';
import { clamp } from './views.js';
const BASE = { I: .85, Y: .8825 }; // where the baseline of a line-height of 1 sits in each face
const ctx = document.createElement('canvas').getContext('2d'), cache = new Map();
export function measure(parts, size, face = 'Y') {
  return parts.reduce((n, [t, wt]) => { const k = face + wt + t; let w = cache.get(k); if (w === undefined) { ctx.font = `${wt} 100px ${face}`; cache.set(k, w = ctx.measureText(t).width / 100); } return n + w * size; }, 0) + (parts.length - 1) * size * .62;
}
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
export class Words {
  constructor(hosts, tap) { this.hosts = hosts; this.tap = tap; this.map = new Map(); this.gone = []; }
  // Put a new set down. What stays walks to its new place, what is new comes up late, what is not needed goes first.
  set(list, u) {
    const keep = new Map();
    for (const w of this.map.values()) { const p = this.place(w, u); w.ox = p.x; w.oy = p.y; w.oo = p.o; }
    for (const d of list) {
      let w = this.map.get(d.k); const tag = d.act ? 'BUTTON' : 'P';
      if (w && (w.el.tagName !== tag || w.in !== d.in)) w = null;
      if (!w) { w = { el: document.createElement(tag), in: d.in, ox: null, oo: 0 }; w.el.className = 'w'; w.el.addEventListener('click', () => this.tap(w.d.act, w.d)); this.hosts[d.in].append(w.el); }
      else this.map.delete(d.k);
      const [hx, hy, hw, hh] = d.hit || [d.x, d.y - d.s, 1, d.s * 1.4], face = d.f || 'Y', width = measure(d.parts, d.s, face), lx = d.x - hx - (d.al === 'center' ? width / 2 : d.al === 'right' ? width : 0), ly = d.y - hy - BASE[face] * d.s;
      const html = d.parts.map(([t, wt], i) => `<span style="position:static;display:inline;font-weight:${wt}${i ? `;margin-left:${(d.s * .62).toFixed(1)}px` : ''}">${esc(t)}</span>`).join(''), sig = html + d.right + d.soft + [hw, hh, lx, ly, d.s].map(Math.round) + d.aria + d.off + d.current;
      if (w.sig !== sig) {
        w.sig = sig; w.el.innerHTML = `<span${d.soft ? ' class="soft"' : ''} style="left:${lx.toFixed(1)}px;top:${ly.toFixed(1)}px;font-size:${d.s}px">${html}</span>${d.right ? `<span style="right:${(hx + hw - d.rx).toFixed(1)}px;top:${ly.toFixed(1)}px;font-size:${d.s}px">${esc(d.right)}</span>` : ''}`;
        w.el.style.width = hw + 'px'; w.el.style.height = hh + 'px'; w.el.classList.toggle('i', face === 'I'); w.el.classList.toggle('off', !!d.off); if (tag === 'BUTTON') w.el.disabled = !!d.off;
        d.aria ? w.el.setAttribute('aria-label', d.aria) : w.el.removeAttribute('aria-label'); d.current ? w.el.setAttribute('aria-current', 'true') : w.el.removeAttribute('aria-current');
      }
      w.d = d; w.x = hx; w.y = hy; if (w.ox === null) { w.ox = hx; w.oy = hy; w.fresh = true; } else w.fresh = w.oo < .05;
      keep.set(d.k, w);
    }
    for (const w of this.map.values()) { w.leaving = true; w.el.disabled = true; w.el.setAttribute('aria-hidden', 'true'); this.gone.push(w); }
    this.map = keep; for (const w of keep.values()) this.hosts[w.in].append(w.el); // the reading order is the order given
  }
  place(w, u) { const e = Math.pow(u, 1 + (w.d.late || 0) * .8); return w.leaving ? { x: w.x ?? 0, y: w.y ?? 0, o: w.oo * (1 - clamp(u / .22)) } : { x: w.ox + (w.x - w.ox) * e, y: w.oy + (w.y - w.oy) * e, o: w.fresh ? clamp((u - .3 - (w.d.late || 0) * .25) / .35) : w.oo + (1 - w.oo) * e }; }
  draw(u) {
    for (const w of this.map.values()) this.put(w, u);
    if (this.gone.length) { if (u > .24) { for (const w of this.gone) w.el.remove(); this.gone = []; } else for (const w of this.gone) this.put(w, u); }
  }
  put(w, u) { const p = this.place(w, u), t = `translate(${p.x.toFixed(2)}px,${p.y.toFixed(2)}px)`, o = p.o >= .999 ? '' : p.o.toFixed(3); if (w.t !== t) w.el.style.transform = w.t = t; if (w.o !== o) w.el.style.opacity = w.o = o; }
}
// One large word or number. `slots` keeps every figure in its own place, so only the one that changes falls.
export class Big {
  constructor(el, slots) { this.el = el; this.slots = slots; this.units = []; this.old = []; this.text = null; }
  clear() { this.units = []; this.old = []; this.text = undefined; this.y = undefined; this.el.replaceChildren(); }
  // The place may move with the view. What is on its way down stays where it was.
  at(y) { this.dy = this.y === undefined ? 0 : this.y - y; this.y = y; for (const u of this.old) u.el.style.top = (u.top += this.dy) + 'px'; }
  set(text, size, { quick, rise } = {}) {
    if (text === this.text && size === this.size) return; const split = this.slots ? [...text] : text ? [text] : [], same = size === this.size && split.length === this.units.length; this.text = text; this.size = size; let x = 0;
    const next = split.map((c, i) => {
      const was = this.units[i], left = x; x += this.slots ? (c === ':' ? .2 : .383) * size : 0;
      if (same && was?.c === c) return was;
      const el = document.createElement('span'); el.className = 'big'; el.textContent = c; el.style.fontSize = size + 'px'; if (this.slots) { el.style.width = (c === ':' ? .2 : .383) * size + 'px'; el.style.textAlign = 'center'; } el.style.left = left + 'px'; this.el.append(el);
      return { c, el, way: rise ? 1 : -1, p: quick ? value(1) : value(0).to(1, { duration: rise ? 980 : 560, bounce: rise ? .08 : .1, velocity: rise ? 2.6 : 0, delay: this.units.length ? 110 : 0 }) };
    });
    for (const u of this.units) if (!next.includes(u)) { if (quick) u.el.remove(); else { u.q = value(0).to(1, { duration: 230, bounce: 0 }); u.top = this.dy || 0; u.el.style.top = u.top + 'px'; this.old.push(u); } }
    this.units = next;
  }
  draw() {
    for (const u of this.units) if (!u.stands) { this.pose(u.el, u.p.x, u.way); u.stands = !u.p.moving; } // drawn once more after the last move, so it stands exactly
    if (this.old.length) this.old = this.old.filter(u => { if (!u.q.moving) { u.el.remove(); return false; } this.pose(u.el, 1 - u.q.x, 1); return true; });
  }
  // p = 1 stands, p = 0 lies along the ground. When the time moves on a word goes down to the right and
  // the next comes up from the left, as the wave goes. In the opening it gets up from the right, with the grass.
  pose(el, p, way) { const lie = clamp(1 - p, 0, 1); el.style.transform = p === 1 ? '' : `scaleY(${Math.max(.02, 1 - lie * lie * .97 + (p > 1 ? (p - 1) * .5 : 0)).toFixed(4)}) skewX(${(way * -44 * lie).toFixed(2)}deg)`; el.style.opacity = p >= 1 ? '' : clamp(p * 2.2).toFixed(3); }
}
const fade = (el, a, b, duration, delay = 0) => el.animate([{ opacity: a }, { opacity: b }], { duration, delay, easing: 'cubic-bezier(.3,0,.3,1)', fill: 'both' });
// A small line that changes its mind quietly.
export class Line {
  constructor(el, html) { this.el = el; this.html = html; }
  clear() { this.now = this.old = null; this.text = this.y = undefined; this.el.replaceChildren(); }
  at(y) { this.dy = this.y === undefined ? 0 : this.y - y; this.y = y; }
  set(text, size, quick) {
    if (text === this.text && size === this.size) return; const was = this.text; this.text = text; this.size = size; this.old?.remove(); this.old = null;
    const el = document.createElement('span'); el.style.cssText = `position:absolute;font-size:${size}px;display:block`; el.innerHTML = this.html ? this.html(esc(text)) : esc(text); const a = this.now; this.el.append(el); this.now = el;
    if (quick || !was) { a?.remove(); if (!quick && text) fade(el, 0, 1, 260, 120); return; }
    if (a) { this.old = a; a.style.top = (this.dy || 0) + 'px'; fade(a, 1, 0, 120).onfinish = () => a.remove(); } fade(el, 0, 1, 240, 110);
  }
}
export const baseline = (face, size) => BASE[face] * size;
