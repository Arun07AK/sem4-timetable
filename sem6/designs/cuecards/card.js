// One card: a piece of board with a room on it. Everything on a card that matters is lettered by hand.
import { ink, line, hash, random } from './ink.js';
import { letter, canDraw, strokesIn } from './letters.js';
import { value } from '../../core/motion.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ctx = typeof document === 'object' ? document.createElement('canvas').getContext('2d') : null;
export const measure = (text, size, style = '') => { ctx.font = `${style} ${size}px Caslon, serif`; return ctx.measureText(text).width; };

// how many lines a text needs at this size
const linesOf = (text, size, w) => text.split('\n').reduce((n, p) => { let line = '', k = 1; for (const word of p.split(' ')) { const next = line ? line + ' ' + word : word; if (line && measure(next, size) > w) { k++; line = word; } else line = next; } return n + k; }, 0);

// slightly out of square, the same way every time
export function board(key, W, H) {
  const j = i => (random(key, i) - .5) * 2.6;
  return [['M', j(1), j(2)], ['L', W + j(3), j(4)], ['L', W + j(5), H + j(6)], ['L', j(7), H + j(8)], ['Z']];
}
// the widest the lettering can be inside w by h
export function fit(text, w, h, o) { const r = letter(text, 100, o), k = Math.min(w / r.width, h / 100); return { ...letter(text, 100 * k, o), height: 100 * k }; }
export const marker = (x0, x1, y, h) => ink([['M', x0, y], ['L', x1, y - 1.2]], h, { seed: 21, ends: 0, life: .45 });

const NUM = { weight: .175, seed: 'n' };
// c: { key, big, title, sub, num, text, spent, label, back }
export function layoutCard(c, W, H) {
  if (c.kind === 'ask') return askCard(c, W, H);
  const k = Math.min(W / 326, H / 246), pad = Math.round(Math.max(24, W * .104)), w = W - pad * 2, out = { k, pad, w, letters: [], lines: [], mark: null };
  const size = 21 * k, lead = 25 * k, foot = H - 30 * k;
  const words = c.title || '', rows = Math.max(1, linesOf(words, size, w - 2));
  if (c.big && canDraw(c.big)) {
    const maxH = H - (30 + 22 + 40 + 40) * k - rows * lead, r = fit(c.big, w, Math.min(maxH, 104 * k)), y = 30 * k;
    out.letters.push({ x: pad, y, paths: r.paths });
    if (c.big !== '?' && c.kind === 'class') out.mark = { x0: pad - 5 * k, x1: pad + r.width + 5 * k, y: y + r.height * .56, h: r.height * .56 };
    out.lines.push({ x: pad, y: y + r.height + 15 * k, size, lead, w, text: words });
  } else { // no room yet, or a room in letters he can't write: then it is typeset, never left out
    const head = c.big || words, sub = c.big ? words : c.sub, big = k * ([37, 32, 27].find(s => linesOf(head, s * k, w - 2) < 3) || 24), n = linesOf(head, big, w - 2);
    out.lines.push({ x: pad, y: 26 * k, size: big, lead: big * 1.08, w, text: head, tight: 1 });
    if (sub) out.lines.push({ x: pad, y: 26 * k + n * big * 1.08 + 10 * k, size: 18 * k, lead: 23 * k, w, text: sub });
  }
  if (c.num) {
    let h = 36 * k, r = letter(c.num, h, NUM), gap = 9 * k, t = 20 * k;
    const total = r.width + gap + measure(c.text, t); if (total > w + 4 * k) { const q = Math.max(.72, w / total); h *= q; t *= q; gap *= q; r = letter(c.num, h, NUM); }
    out.num = out.letters.length; out.letters.push({ x: pad, y: foot - h, h, paths: r.paths });
    out.lines.push({ x: pad + r.width + gap, y: foot - t * 1.02, size: t, lead: t * 1.2, w: W, text: c.text, one: 1 });
  } else if (c.text) out.lines.push({ x: pad, y: foot - 20 * k, size: 20 * k, lead: 24 * k, w, text: c.text, one: 1 });
  return out;
}
// The first card anybody gets: 3Q and two blanks.
function askCard(c, W, H) {
  const k = Math.min(W / 326, H / 246), pad = Math.round(Math.max(24, W * .104)), w = W - pad * 2, size = fit('3Q00', w, 104 * k).height, y = 30 * k, a = letter('3Q', size), cell = size * .69, gap = size * .16;
  const out = { k, pad, w, letters: [{ x: pad, y, paths: a.paths }], lines: [{ x: pad, y: y + size + 13 * k, size: 21 * k, lead: 25 * k, w, text: c.title }], mark: null, blanks: [] };
  [0, 1].forEach(i => {
    const x = pad + a.width + gap + i * (cell + gap), d = c.got[i];
    if (d) { const r = letter(String(d), size); out.letters.push({ x: x + (cell - r.width) / 2, y, paths: r.paths }); }
    else { out.letters.push({ x, y, paths: [ink([['M', 2, size * .97], ['L', cell - 2, size * .965]], size * .05, { seed: 31 + i, ends: 0 })] }); if (!out.blanks.length) out.blanks.push({ x0: x + 2, x1: x + cell - 2, y: y + size * .47, h: size * .8 }); }
  });
  const n = c.got[0] ? 5 : 3, step = w / 5, h = 36 * k;
  out.digits = Array.from({ length: n }, (_, i) => { const r = letter(String(i + 1), h, { weight: .175 }); return { n: i + 1, x: pad + i * step + (step - r.width) / 2 - (step - 20 * k) / 2, y: H - 30 * k - h, w: r.width, h, step, paths: r.paths }; });
  return out;
}
const textHTML = l => `<span style="left:${l.x.toFixed(1)}px;top:${l.y.toFixed(1)}px;width:${l.w.toFixed(0)}px;font-size:${l.size.toFixed(2)}px;line-height:${l.lead.toFixed(2)}px${l.one ? ';white-space:nowrap' : l.text.includes('\n') ? ';white-space:pre-line' : ''}${l.tight ? ';letter-spacing:-.018em' : ''}">${esc(l.text)}</span>`;

export class Card {
  constructor(spec, W, H) {
    const el = this.el = document.createElement('div'); el.className = 'card';
    el.innerHTML = '<svg aria-hidden="true"><path class="paper"/><path class="mark"/><g class="ink"></g><path class="edge"/></svg><div class="front"></div><div class="back" hidden></div><p class="strip"></p><button class="tap"></button>';
    [this.paper, this.mark, this.g, this.edge] = el.querySelector('svg').children; this.front = el.children[1]; this.back = el.children[2]; this.strip_ = el.children[3]; this.tap = el.children[4];
    this.update(spec, W, H);
  }
  update(spec, W, H) {
    const sig = JSON.stringify(spec) + W + 'x' + H + document.fonts?.check('20px Caslon'); // measured again when the font is in
    if (sig === this.sig) return; this.sig = sig;
    if (this.W !== W || this.H !== H || this.spec.key !== spec.key) {
      Object.assign(this.el.style, { width: W + 'px', height: H + 'px' }); const b = board(spec.key, W, H);
      this.paper.setAttribute('d', line(b)); this.edge.setAttribute('d', ink(b, 3, { seed: hash(spec.key), life: .8 }));
    }
    const was = this.spec?.key === spec.key && this.H === H && !this.turned ? this.spec.num : null; this.W = W; this.H = H; this.spec = spec;
    const l = this.layout = layoutCard(spec, W, H);
    this.g.innerHTML = l.letters.map(a => `<g transform="translate(${a.x.toFixed(1)} ${a.y.toFixed(1)})">${a.paths.map(d => `<path d="${d}"/>`).join('')}</g>`).join('');
    this.front.innerHTML = l.lines.map(textHTML).join('') + (l.digits || []).map(d => `<button class="digit" data-digit="${d.n}" aria-label="${d.n}" style="left:${d.x - 14}px;top:${d.y - 12}px;width:${d.step}px;height:${d.h + 24}px"><svg style="left:14px;top:12px;width:${d.w}px;height:${d.h}px">${d.paths.map(q => `<path class="ink" d="${q}"/>`).join('')}</svg></button>`).join('');
    this.tap.hidden = !!l.digits; l.digits ? this.front.removeAttribute('aria-hidden') : this.front.setAttribute('aria-hidden', 'true'); // the button under it says the same
    this.label();
    this.el.classList.toggle('spent', !!spec.spent);
    this.progress(this.done ?? 0, true);
    const soon = performance.now() - (this.wrote || -1e4) < 3000; this.wrote = performance.now(); // a clock running fast is not written out, only shown
    if (was && spec.num && was !== spec.num && !soon) { let i = 0; while (was[i] === spec.num[i]) i++; this.pen = { from: strokesIn(spec.num.slice(0, i)), v: value(0, .002).to(1, { duration: 260 + 90 * (spec.num.length - i), bounce: -.1 }) }; } else this.pen = null;
    this.write();
  }
  // a new minute is written on the card, only the figures that changed
  write() { const p = this.pen, l = this.layout; if (!p) return; const a = l.letters[l.num]; this.g.children[l.num].innerHTML = letter(this.spec.num, a.h, { ...NUM, from: p.from, progress: p.v.x }).paths.map(d => `<path d="${d}"/>`).join(''); if (!p.v.moving) this.pen = null; }
  label() { this.tap.setAttribute('aria-label', this.turned ? 'Turn the card back' : this.spec.label || this.spec.title); }
  setStrip(text) { if (this.stripText !== text) this.strip_.textContent = this.stripText = text; }
  // the marker goes over the room number as the class goes by
  progress(v, force) {
    const b = this.layout.blanks?.[0]; if (b) { this.mark.setAttribute('d', marker(b.x0, b.x1, b.y, b.h)); return; }
    if (!force && Math.abs(v - this.done) < .0008) return; this.done = v; const m = this.layout.mark;
    this.mark.setAttribute('d', m && v > .004 ? marker(m.x0, m.x0 + (m.x1 - m.x0) * Math.min(1, v), m.y, m.h) : '');
  }
  turnOver(yes) { if (yes === this.turned) return; this.turned = yes; this.front.hidden = yes; this.back.hidden = !yes; this.label(); this.g.style.display = this.mark.style.display = yes ? 'none' : ''; if (yes) this.fillBack(this.spec.backHTML?.()); }
  fillBack(b) {
    if (!b) return; const { k, pad, w } = this.layout, H = this.H, h = 50 * k, r = letter(String(b.n), h, { weight: .175 }), foot = H - 30 * k;
    const say = (y, size, text, x = pad, cls = '') => `<span class="${cls}" style="left:${x}px;top:${y}px;width:${w}px;font-size:${size}px;line-height:${size * 1.25}px">${esc(text)}</span>`;
    this.back.innerHTML = say(28 * k, 21 * k, b.title) + b.lines.map((t, i) => say((60 + i * 24) * k + (measure(b.title, 21 * k) > w - 2 ? 24 * k : 0), 17 * k, t, pad, 'soft')).join('')
      + `<svg style="left:${pad}px;top:${foot - h}px;width:${r.width}px;height:${h}px">${r.paths.map(d => `<path class="ink" d="${d}"/>`).join('')}</svg>` + `<span style="left:${pad + r.width + 11 * k}px;top:${foot - 46 * k}px;width:${112 * k}px;font-size:${17 * k}px;line-height:${21 * k}px">${b.unit}</span>`
      + (b.can ? `<button data-act="missed" data-key="${b.key}" style="right:${pad - 4}px;top:${foot - 47 * k}px;font-size:${17 * k}px;line-height:${21 * k}px">${b.on ? 'I was there<br>after all' : 'I missed<br>this one'}</button>` : b.elective ? `<button data-act="swap" style="right:${pad - 4}px;top:${foot - 47 * k}px;font-size:${17 * k}px;line-height:${21 * k}px">Not my<br>elective</button>` : '');
  }
}
