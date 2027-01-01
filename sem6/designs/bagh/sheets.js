// The quiet pages: your section and courses, choosing an elective, the note about the sample classes.
import { TERM, ELECTIVES, MOMENTS, electiveOptions, clock } from '../../core/app.js';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const row = (act, left, right = '', cls = '') => `<li class="${cls}"><button data-act="${act}"><span>${left}</span>${right ? `<b>${right}</b>` : ''}</button></li>`;
const title = (t, sub = '') => `<header><h2>${esc(t)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</header>`;

export function meSheet(table, courses, motif) {
  const spare = c => (c.canMiss >= 0 ? `${c.canMiss}<em> hours</em>` : `${-c.canMiss} over`);
  const pick = g => { const code = table.who[g], o = code && electiveOptions(g).find(x => x.code === code); return row(`ask:${g}`, `${ELECTIVES[g].name}<i>${o ? esc(o.title) + (o.scheduled ? '' : ', no hours in the timetable yet') : 'Which one is yours?'}</i>`, o ? 'Change' : 'Choose', 'two'); };
  return `${title(`${TERM.name}, ${table.who.section}`, 'Hours you can still miss. Every class counts as attended until you mark it missed.')}
  <ol>${courses.map(c => `<li class="course${c.canMiss < 0 ? ' over' : ''}"><div><i class="motif m${motif(c)}"></i><span>${esc(c.title)}</span><b>${spare(c)}</b></div></li>`).join('')}</ol>
  <div><ol>${pick('PE')}${pick('GE')}</ol>
  <ol>${row('calendar', 'Add your classes to a calendar')}${row('picture:week', 'Save your week as a picture')}${row('picture:cloth', 'Save the cloth as it is today')}${row('change', 'Change section')}</ol></div>`;
}
export function askSheet(group, block, current) {
  const here = new Map((block?.options || []).map(o => [o.pick, o]));
  const all = electiveOptions(group).sort((a, b) => (here.has(b.code) - here.has(a.code)) || a.title.localeCompare(b.title));
  return `${title(ELECTIVES[group].name, block ? `Which of these do you have at ${clock(block.start).text}?` : 'Which of these is yours?')}
  <ol>${all.map(o => { const at = here.get(o.code), w = at ? [at.room, at.teacher].filter(Boolean).join(', ') || 'Room isn’t announced yet' : block && o.scheduled ? 'Other hours' : o.scheduled ? '' : 'No hours in the timetable yet'; return row(`elect:${group}:${o.code}`, `${esc(o.title)}${w ? `<i>${esc(w)}</i>` : ''}`, o.code === current ? 'Yours' : '', w ? 'two' : ''); }).join('')}</ol>`;
}
export const sampleSheet = trying => `${title(TERM.sample.short, TERM.sample.long)}
  <div><p class="lead">See the site at another moment</p>
  <ol>${trying ? row('real', 'Back to the real time') : ''}${MOMENTS.map((m, i) => row(`moment:${i}`, esc(m.name))).join('')}</ol></div>`;
