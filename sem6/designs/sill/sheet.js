// The wall round the corner: your section, your electives, the sample classes, and what you can take with you.
import { TERM, MOMENTS, electiveOptions, ELECTIVES, isLive, addToCalendar, store, buzz } from '../../core/app.js';
import { value, redraw } from '../../core/motion.js';
import { el, clamp, move, fade } from './dom.js';
import { sharePicture } from './share.js';

export function createSheet(root) {
  const title = el('h1', 'free'), page = el('div', 'scroll'); root.append(title, page);
  const swap = value(1, .002); let words = [['3Q', 1]], was = null, kind = null, ctx = null;
  const write = word => { const now = words.at(-1)[0]; if (now === word) return; was = now; words = [[was, 0], [word, 1]]; swap.set(0); swap.to(1, { duration: 420, bounce: 0 }); };
  const jump = word => { was = null; words = [[word, 1]]; swap.set(1); };
  const line = (left, right, fn, label) => { const b = el(fn ? 'button' : 'p', 'line'); b.append(el('span', '', left)); if (right) b.append(el('span', 'r', right)); if (label) b.setAttribute('aria-label', label); if (fn) b.addEventListener('click', e => fn(e, b)); page.append(b); return b; };
  const text = (t, cls = 'say') => { const p = el('p', cls, t); page.append(p); return p; };

  const views = {
    // Two digits are enough to know a student by.
    pick({ first = !store.get('section') }) {
      jump('3Q'); let batch = null; title.textContent = TERM.name; text('Which section are you in?', 'ask');
      const row = (n, label, fn) => { const d = el('div', 'digits'); d.setAttribute('role', 'group'); d.setAttribute('aria-label', label); for (let i = 1; i <= n; i++) { const b = el('button', '', String(i)); b.setAttribute('aria-label', `${label} ${i}`); b.addEventListener('click', () => { for (const x of d.children) x.setAttribute('aria-pressed', x === b); fn(i); }); d.append(b); } page.append(d); return d; };
      row(3, 'Batch', i => { batch = i; write(`3Q${i}`); ctx.glimmer(); buzz(6); if (!second) { second = row(5, 'Section', j => { write(`3Q${batch}${j}`); ctx.pick({ section: `3Q${batch}${j}` }, first); }); } else for (const x of second.children) x.removeAttribute('aria-pressed'); });
      let second = null;
    },
    who() {
      const { T, open } = ctx; jump(T.who.section);
      line('Section', T.who.section, () => open({ kind: 'pick', first: false }), `Section ${T.who.section}, change`);
      for (const g of ['PE', 'GE']) { const o = electiveOptions(g).find(x => x.code === T.who[g]); line(ELECTIVES[g].name, o ? o.short : 'not chosen', () => open({ kind: 'elective', group: g }), `${ELECTIVES[g].name}: ${o ? o.title : 'not chosen'}, change`); if (o && !o.scheduled) text(`${o.title} has no hours in the timetable yet.`, 'say small'); }
      page.append(el('div', 'rest'));
      line('Add classes to my calendar', '', async (_, b) => { await addToCalendar(T); tell(b, 'Open the file to add them'); });
      line('Save my week as a picture', '', async (_, b) => { tell(b, 'Drawing it'); const r = await sharePicture(T).catch(() => 'failed'); tell(b, { shared: 'Shared', saved: 'Saved', cancelled: 'Save my week as a picture' }[r] || 'That didn’t work, try again'); });
    },
    elective(what) {
      const { group, block } = what;
      const { T } = ctx, mine = T.who[group]; jump('Choose');
      text(`Which ${ELECTIVES[group].name} is yours?`, 'ask');
      const here = new Map((block?.options || []).map(o => [o.pick, o]));
      for (const o of electiveOptions(group)) { const at = here.get(o.code), b = line(o.title, at ? [at.room, at.teacher].filter(Boolean).join(', ') : o.scheduled ? '' : 'no hours yet', () => ctx.pick({ [group]: o.code }, false, block && what.iso ? what : null)); b.setAttribute('aria-pressed', o.code === mine); }
      if (mine) line('I haven’t decided', '', () => ctx.pick({ [group]: '' }));
    },
    sample() {
      jump('Sample'); text(TERM.sample.long);
      text('See it at another moment', 'say small apart');
      if (!isLive()) line('Now', '', () => ctx.moment(null));
      for (const m of MOMENTS) line(m.name, '', () => ctx.moment(m.t));
    },
  };
  const tell = (b, t) => { b.firstChild.textContent = t; };
  return {
    show(what, c) { ctx = c; kind = what.kind; page.replaceChildren(); page.scrollTop = 0; page.className = `scroll ${kind}`; root.hidden = false; views[kind](what); this.place(c.L); },
    place(L) { if (!L) return; title.hidden = kind !== 'pick'; title.style.cssText = `position:absolute;left:${L.m}px;top:${L.nameY + 12}px`; const top = L.kind === 'low' ? 60 : (kind === 'pick' ? L.sill : L.sheetSill) + (L.kind === 'wide' ? 58 : 34); page.style.cssText = `left:${L.m}px;top:${top}px;width:${L.kind === 'wide' ? 560 : L.measure}px;height:${L.H - top}px`; if (L.kind === 'low') page.style.left = L.listX + 'px', page.style.width = L.listW + 'px'; },
    get kind() { return kind; },
    light: () => ({ words: words.map(([w, k], i) => [w, words.length === 1 ? 1 : i ? swap.x : 1 - swap.x]) }),
    draw(L, side, span) { const on = side > .002; if (root.hidden === on) root.hidden = !on; if (on) move(root, (1 - side) * span, 0); },
  };
}
