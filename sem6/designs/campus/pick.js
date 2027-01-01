// Saying who you are: two digits for the batch, then one tap for each elective. Every tap shows in the week behind at once.
import { SECTIONS, ELECTIVES, electiveOptions, store, me, buzz } from '../../core/app.js';
import { show, close, isOpen, above } from './sheet.js';
import { esc } from './week/view.js';

const HEAD = SECTIONS[0].slice(0, 2), batches = [...new Set(SECTIONS.map(s => s[2]))];
const sections = b => SECTIONS.filter(s => s[2] === b).map(s => s[3]), all = [...new Set(SECTIONS.map(s => s[3]))];
const $ = id => document.getElementById(id);
let typed = '', paint = () => {};
// Electives still to be chosen. Someone who said 'not sure yet' is not asked again.
export const missing = () => (me()?.undecided || []).filter(g => !store.get('no' + g));
export const onType = fn => { paint = fn; }; // the title shows the digits as they are tapped

export function batch({ first = false } = {}) {
  typed = '';
  const draw = () => {
    const el = show({ name: 'picking', keep: first, onClose: () => { paint(null); }, html: `<h2>${first ? 'Which batch are you in?' : 'Change batch'}</h2><div class="digits"><div role="group" aria-label="First digit, ${HEAD}">${batches.map(d => `<button type="button" data-a="${d}" aria-pressed="${typed === d}" aria-label="${HEAD}${d}">${d}</button>`).join('')}</div><div role="group" aria-label="Second digit">${all.map(d => `<button type="button" data-b="${d}" ${typed && sections(typed).includes(d) ? '' : 'disabled'}${typed ? ` aria-label="${HEAD}${typed}${d}"` : ''}>${d}</button>`).join('')}</div></div>` });
    el.onclick = e => {
      const k = e.target.closest('button'); if (!k) return;
      if (k.dataset.a) { typed = k.dataset.a; buzz(); paint(typed); const keep = k.dataset.a; for (const b of el.querySelectorAll('[data-a]')) b.setAttribute('aria-pressed', b.dataset.a === keep); for (const b of el.querySelectorAll('[data-b]')) { b.disabled = !sections(typed).includes(b.dataset.b); b.setAttribute('aria-label', HEAD + typed + b.dataset.b); } }
      // The first time the week comes first, and the electives after it.
      if (k.dataset.b) { k.setAttribute('aria-pressed', true); buzz(); store.set({ section: HEAD + typed + k.dataset.b }); setTimeout(() => { if (!first && missing().length) elective(missing()[0], { run: true }); else close(); }, 420); }
    };
    return el;
  };
  paint(''); draw();
}

// run: go on to the next question by itself, as on the first visit. The first four hours stay in sight above the question.
export function elective(group, { run = false } = {}) {
  const now = store.get(group, ''), other = group === 'PE' ? 'GE' : 'PE', more = run && missing().includes(other);
  const el = show({ name: 'picking', html: `<h2>${`${more || group === 'PE' || !run ? 'Which' : 'And which'} ${ELECTIVES[group].name} is yours?`}</h2><div class="options">${electiveOptions(group).map(o => `<button type="button" data-v="${o.code}" aria-pressed="${o.code === now}">${esc(o.title.replace(/^Introduction to /, ''))}</button>`).join('')}<button type="button" class="later" data-v="">${now ? 'Not decided' : 'Not sure yet'}</button></div>` });
  above($('hours').children[4].getBoundingClientRect().top - 12, $('week').getBoundingClientRect().top - 8);
  el.onclick = e => {
    const k = e.target.closest('[data-v]'); if (!k) return; buzz();
    for (const b of el.querySelectorAll('[data-v]')) b.setAttribute('aria-pressed', b === k);
    store.set({ [group]: k.dataset.v, ['no' + group]: !k.dataset.v });
    const mine = isOpen(); setTimeout(() => { if (isOpen() !== mine) return; if (more && group === 'PE') elective('GE', { run }); else close(); }, k.dataset.v ? 520 : 120);
  };
}
