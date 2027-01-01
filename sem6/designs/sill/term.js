// The semester from across the room: five months of dates, and the light on today.
import { TERM, addDays, mondayOf, weekdayOf, isoOf } from '../../core/app.js';
import { month, fullDate } from './words.js';
import { redraw } from '../../core/motion.js';
import { el, clamp, mix, smooth, set, move, fade } from './dom.js';

export function createTerm(root) {
  const api = { onPick: () => {} }, list = el('div', 'scroll'), dates = new Map(); root.append(list); let today = null, box = null, built = null, L0;
  list.addEventListener('scroll', redraw, { passive: true });
  const days = (T, from, to) => { const out = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(T.day(d)); return out; };
  function build(T) {
    list.replaceChildren(); dates.clear(); built = T;
    for (let m = 1; m <= 5; m++) {
      const first = `2027-0${m}-01`.replace('2027', TERM.teaching[0][0].slice(0, 4)), end = addDays(`${first.slice(0, 5)}0${m + 1}-01`, -1), from = m === 1 ? TERM.teaching[0][0] : first, to = m === 5 ? addDays(mondayOf(TERM.exams.at(-1).to), 4) : end;
      const s = el('section', 'month'), grid = el('div', 'grid'), notes = el('div', 'notes'); s.append(el('h3', '', month(first)), grid, notes);
      const runs = [];
      for (const d of days(T, from, to)) {
        const wd = weekdayOf(d.iso); if ((d.kind === 'holiday' && wd % 6) || d.swapped || ((d.kind === 'exam' || d.kind === 'break') && runs.at(-1)?.label !== d.label)) runs.push({ label: d.swapped ? d.label : d.label, iso: d.iso, last: d.iso }); else if (runs.at(-1)?.label === d.label) runs.at(-1).last = d.iso;
        if (wd === 0 || (wd === 6 && !d.swapped)) continue;
        const b = el('button', 'date', String(+d.iso.slice(8))); b.style.gridColumn = wd; b.dataset.kind = d.kind; if (wd === 6) b.style.gridColumn = 6;
        b.setAttribute('aria-label', `${fullDate(d.iso)}, ${d.blocks.length ? `${d.blocks.length} classes` : d.kind === 'class' ? 'no classes' : d.label}`);
        b.addEventListener('click', () => api.onPick(d.iso)); grid.append(b); dates.set(d.iso, b);
      }
      for (const r of runs) { const n = el('p'); n.append(el('b', '', r.last !== r.iso ? `${+r.iso.slice(8)}–${+r.last.slice(8)}` : String(+r.iso.slice(8))), el('span', '', r.label)); notes.append(n); }
      list.append(s);
    }
  }
  api.clear = () => { built = null; };
  api.show = (T, now, iso, L) => {
    if (built !== T) build(T); L0 = L; root.hidden = false; const t = isoOf(now);
    for (const [d, b] of dates) { b.dataset.lit = b === (dates.get(t) || dates.get(iso)); b.dataset.past = d < t; b.toggleAttribute('aria-current', d === t); }
    // The light falls on today, or on the day you were looking at if today is not on the wall.
    today = dates.get(t) || dates.get(iso) || null; box = null;
    if (today) { const a = today.getBoundingClientRect(), b = list.getBoundingClientRect(), y = a.top - b.top + list.scrollTop; if (L.kind !== 'wide') list.scrollTop = y - b.height * .4; box = { x: a.left - root.getBoundingClientRect().left, y, w: a.width, h: a.height, top: b.top - root.getBoundingClientRect().top }; }
  };
  api.light = (L, { z, slots, sill, lintel, scale, ghost, wide }, paneSlot) => {
    const k = smooth(0, 1, wide ? z / 2 : z - 1); if (!box) return { slots: slots.map(s => ({ ...s, k: s.k * (1 - k) })), sill, lintel, scale, ghost };
    const w = 46, h = Math.min(46, box.h), x = box.x - 12, y = box.y + box.top - list.scrollTop + (box.h - h) / 2, s = slots[0], open = slots.find(q => !q.key && q.k > .5) || null;
    const a = open ? open.rect : s.rect, to = paneSlot(mix(a[0], x, k), mix(a[1], y, k), mix(a[2], w, k), mix(a[3], h, k), open ? 1 : smooth(.15, .7, k));
    const out = [to]; if (!open) out.push({ ...s, rect: [mix(a[0], x, k), mix(a[1], y, k), mix(a[2], w, k), mix(a[3], h, k)], k: s.k * (1 - smooth(0, .5, k)) });
    return { slots: out.map(q => ({ ...q, mid: mix(s.mid, x + w / 2, k) })), sill: mix(sill, y + h + 50, k), lintel: mix(lintel, y - 40, k), scale: mix(scale, .34, k), ghost };
  };
  api.draw = (L, { z, side }) => {
    const wide = L.kind === 'wide', k = wide ? z / 2 : z - 1, on = k > .004; if (root.hidden === on) root.hidden = !on; if (!on) return;
    move(root, -side * L.W, 0); move(list, 0, 0, mix(1.16, 1, smooth(0, 1, k))); fade(list, smooth(.25, .85, k));
  };
  return api;
}
