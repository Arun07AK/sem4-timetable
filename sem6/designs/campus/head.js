// Above the week: whose week it is, the one line that answers 'where do I go now', and the button that keeps the picture.
import { now, me, TERM } from '../../core/app.js';
import { answer } from './words.js';
import { missing } from './pick.js';
import { current } from './week/week.js';

const $ = id => document.getElementById(id); let said = '';
export const HEAD = '3Q';
// The code of the batch. While it is being chosen, the open places are shown faintly.
export function title(code) {
  $('code').innerHTML = code.length < 4 ? `${code}<i>${'00'.slice(code.length - 2)}</i>` : code; $('batch').setAttribute('aria-label', me() ? `${me().who.section}. Change batch` : 'Choose your batch');
}
export function head() {
  const t = me(); $('term').firstElementChild.textContent = `Thapar / CSE / ${TERM.name}`; $('range').textContent = TERM.range.replace('January', 'Jan');
  $('sample').hidden = !TERM.sample || !t; $('sample').textContent = TERM.sample?.short || ''; for (const id of ['answer', 'keep', 'info', 'turn', 'gift']) $(id).classList.toggle('wait', !t);
  if (t) $('keep').textContent = missing().length ? 'Choose electives' : 'Save picture';
}
export function line() {
  const a = answer(me(), now(), !me().week(current()).some(d => d.blocks.length)); $('answer').firstElementChild.textContent = a.a; $('answer').lastElementChild.textContent = a.b;
  for (const e of $('answer').children) { e.style.fontStretch = ''; if (e.scrollWidth > e.clientWidth) e.style.fontStretch = '76%'; }
  $('answer').disabled = !a.block; $('answer').link = a; if (a.a !== said) { if (said) $('say').textContent = `${a.a}. ${a.b}`; said = a.a; }
}
