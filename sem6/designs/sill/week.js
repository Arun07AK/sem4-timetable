// The week, lettered side by side. On a phone it is what you see when you step back. On a wide screen it is the wall.
import { addDays, mondayOf, weekdayOf, minuteOf, isoOf, clock, daysBetween, SLOT_START, SLOT_MINS, TERM } from '../../core/app.js';
import { value, redraw } from '../../core/motion.js';
import { el, clamp, mix, smooth, set, move, fade, say } from './dom.js';
import { nameOf, roomOf, weekName, fullDate } from './words.js';

export function createWeek(root) {
  const at = value(0, .0005); let page = null, old = null, count = 0;
  const api = { onPick: () => {} };
  const columns = (T, monday) => Array.from({ length: 6 }, (_, i) => addDays(monday, i)).filter((d, i) => i < 5 || T.day(d).blocks.length);

  function build(T, monday, L) {
    const p = { monday, T, L, n: count, el: el('div', 'page'), cells: [], heads: [], times: [] };
    p.cols = columns(T, monday); const days = p.cols.map(T.day), busy = days.filter(d => d.blocks.length);
    const lo = Math.min(SLOT_START, ...busy.map(d => d.start)), hi = Math.max(SLOT_START + 9 * SLOT_MINS, ...busy.map(d => d.end)), wide = L.kind === 'wide';
    p.left = wide ? L.m + L.gutter : L.m + (L.kind === 'low' ? 60 : 37); p.colW = wide && p.cols.length === 5 ? L.colW : (L.W - L.m - p.left) / p.cols.length;
    p.top = wide ? L.colTop + 34 : L.top + (L.kind === 'low' ? 94 : 128); p.end = wide ? L.colEnd : L.H - L.bottom - (L.kind === 'low' ? 60 : 68);
    p.per = Math.min((p.end - p.top) / (hi - lo), wide ? 1.15 : 1.3); p.y = m => p.top + (m - lo) * p.per; p.slot = p.per * SLOT_MINS;
    // Two lines where the rows are tall enough, one where they are not.
    const one = p.slot < (wide ? 36 : 30), terse = !wide || p.colW < (one ? 190 : 140); let size;
    if (one) size = clamp(14, p.slot * .71, Math.min(20, terse ? 16 : (p.colW - 22) / 12.1)); else size = wide ? Math.min(clamp(15, p.slot * .4, 18), terse ? 18 : (p.colW - 10) / 9.2) : Math.min(clamp(14, p.slot * .34, p.colW > 110 ? 20 : 17), p.colW / 3.3);
    p.el.style.setProperty('--size', size.toFixed(1) + 'px'); p.el.classList.toggle('one', one); p.size = size;
    days.forEach((d, i) => {
      const head = el('button', 'head'), x = p.left + i * p.colW; head.append(el('span', '', wide && p.colW > 130 ? d.name : d.name.slice(0, 3)), el('span', 'date', String(+d.iso.slice(8)))); head.dataset.iso = d.iso;
      head.setAttribute('aria-label', fullDate(d.iso) + (d.blocks.length ? `, ${d.blocks.length} classes` : `, ${d.label}`));
      head.addEventListener('click', () => api.onPick(d.iso)); p.heads.push({ el: head, x, y: p.top - (wide ? 40 : L.kind === 'low' ? 34 : 58), iso: d.iso }); p.el.append(head);
      if (!d.blocks.length) { const off = el('p', 'off', d.kind === 'class' ? '' : d.label); off.style.width = p.colW - 10 + 'px'; p.el.append(off); p.cells.push({ el: off, x, y: p.top + 2, iso: d.iso, col: i, block: null }); }
      for (const b of d.blocks) {
        const c = el('button', 'cell'); c.append(el('span', 'n', !terse ? nameOf(b) : b.undecided ? (b.elective === 'PE' ? 'El.-I' : 'Gen. El.') : b.tiny), el('span', 'r', b.undecided ? '?' : b.room || ''));
        const h = (b.end - b.start) * p.per; c.style.cssText = `width:${p.colW - (wide ? 22 : one ? 16 : 4)}px;height:${Math.max(wide || one ? 20 : 30, h - 2)}px`;
        c.setAttribute('aria-label', `${d.name} ${clock(b.start).text}, ${b.title}${b.lab && !b.undecided ? ' lab' : ''}, ${roomOf(b)}`);
        c.addEventListener('click', () => api.onPick(d.iso, b)); p.cells.push({ el: c, x, y: p.y(b.start), iso: d.iso, col: i, block: b }); p.el.append(c);
      }
    });
    if (!wide || L.gutter) for (const m of [...new Set(busy.flatMap(d => d.blocks.map(b => b.start)))].sort((a, b) => a - b)) { const t = el('span', 'time', clock(m).text); p.times.push({ el: t, x: L.m, y: p.y(m) }); p.el.append(t); }
    root.append(p.el); return p;
  }
  api.show = (T, iso, L, dir = 0) => {
    const monday = mondayOf(iso); if (page && page.monday === monday && page.T === T && page.L === L) return;
    const same = page && page.T === T && page.L === L; if (!dir && same) dir = Math.sign(daysBetween(page.monday, monday));
    old?.el.remove(); old = null;
    if (page) { if (dir && same && !root.hidden) { old = page; count += dir; } else { page.el.remove(); } }
    page = build(T, monday, L); page.n = count; if (old) at.to(count, { duration: 520, bounce: 0 }); else at.set(count);
  };
  api.clear = () => { page?.el.remove(); old?.el.remove(); page = old = null; };
  api.title = () => (page ? weekName(page.cols) : '');
  api.step = (T, dir) => { for (let i = 1, m = page.monday; i < 12; i++) { m = addDays(m, 7 * dir); if (m < mondayOf(TERM.teaching[0][0]) || m > TERM.teaching.at(-1)[1]) return null; const d = columns(T, m).find(x => T.day(x).blocks.length); if (d) return d; } return null; };
  // Where a date's lettering and light start from on the wide wall.
  api.columnX = (iso, L) => { const i = page && iso < page.monday ? 0 : (weekdayOf(iso) + 6) % 7; return i > 4 ? L.m + L.gutter + 4 * L.colW : L.m + L.gutter + i * L.colW; };
  api.light = (L, { z, slots, sill, lintel, panel, now }, paneSlot) => {
    const k = smooth(0, 1, Math.min(z, 1)), i = page ? page.cols.indexOf(panel.iso) : -1; if (i < 0) return { slots: slots.map(s => ({ ...s, k: s.k * (1 - smooth(0, .5, z)) })), sill, scale: 1, lintel, ghost: .3 };
    const r = panel.reading, it = r.item, b = it.block;
    const from = b ? b.start : panel.off ? SLOT_START : it.knots[0][0], to = b ? b.end : panel.off ? SLOT_START + 250 : it.role === 'free' ? it.knots.at(-1)[0] + 15 : from + 100;
    const x = page.left + i * page.colW - 7, y = page.y(from) - 5, w = page.colW - (i === page.cols.length - 1 ? 0 : 3) + 4, h = (to - from) * page.per + 2;
    const s = slots[0], shrink = mix(1, page.colW / L.measure, k), sx = mix(s.rect[0], x, k), sy = mix(s.rect[1], y, k);
    const small = { ...s, rect: [sx, sy, s.rect[2] * shrink, s.rect[3] * shrink], k: s.k * (1 - smooth(.1, .55, z)), mid: mix(s.mid, x + w / 2, k) };
    const a = s.key ? [panel.x, panel.sill - panel.paneH, panel.paneW, panel.paneH] : [s.rect[0], s.rect[1], s.rect[2], Math.max(0, panel.sill - s.rect[1])]; // only the part still in the light comes along
    const open = paneSlot(mix(a[0], x, k), mix(a[1], y, k), mix(a[2], w, k), mix(a[3], h, k), smooth(.2, .85, z));
    if (!s.key) { small.k = 0; open.k = 1; }
    return { slots: [open, small].map(q => ({ ...q, mid: small.mid })), sill: mix(sill, y + h + 60, k), lintel: mix(lintel, y - 40, k), scale: mix(1, .42, k), ghost: .3 };
  };
  api.draw = (L, { z, side, panel, T, now, wide }) => {
    const on = wide ? z < .98 : z > .002 && z < 1.98; if (root.hidden === on) root.hidden = !on; if (!on || !page) return;
    const iso = isoOf(now), minute = minuteOf(now), pos = at.x, far = wide ? 1 - smooth(.05, .6, z) : z <= 1 ? 1 : 1 - smooth(1, 1.55, z);
    if (old && !at.moving) { old.el.remove(); old = null; }
    for (const p of old ? [old, page] : [page]) {
      move(p.el, (p.n - pos) * L.W - side * L.W, 0); fade(p.el, far);
      const cur = p.cols.indexOf(panel.iso), item = panel.reading?.item;
      for (const c of p.cells) {
        const past = c.iso < iso || (c.iso === iso && c.block && c.block.end <= minute), lit = c.iso === panel.iso && c.block && c.block === item?.block;
        set(c.el, 'fontWeight', lit ? '640' : ''); const bright = String(!wide && lit && z > .6 && z < 1.5); if (c.el.dataset.lit !== bright) c.el.dataset.lit = bright; if (c.el.dataset.past !== String(past)) c.el.dataset.past = past;
        if (wide) { move(c.el, c.x, c.y); continue; }
        const k = smooth(0, 1, Math.min(1, z)), back = Math.max(0, z - 1), mine = c.iso === panel.iso;
        const fy = mine ? L.nameY + (c.y - p.top) * 1.1 : c.y, fx = mine ? L.m + 40 : c.x + (c.col - cur) * L.W * .5;
        move(c.el, mix(fx, c.x, k), mix(mix(fy, c.y, k), L.H * .4, back * .5), mix(mine ? 1.5 : 1.25, 1, k)); fade(c.el, mine ? smooth(.3, .8, z) : smooth(.15, .7, z));
      }
      for (const h of p.heads) { if (h.el.dataset.now !== String(h.iso === panel.iso)) h.el.dataset.now = h.iso === panel.iso; if (wide) move(h.el, h.x, h.y); else { const k = smooth(0, 1, Math.min(1, z)); move(h.el, mix(h.x + (p.heads.indexOf(h) - cur) * L.W * .5, h.x, k), h.y); fade(h.el, smooth(.3, .9, z)); } }
      for (const t of p.times) { move(t.el, t.x, t.y); if (!wide) fade(t.el, smooth(.4, 1, z)); }
    }
  };
  return api;
}
