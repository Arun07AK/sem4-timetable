// What opens when a class or the small i is touched.
import { TERM, MOMENTS, setMoment, goLive, isLive, now, isoOf, addToCalendar } from '../../core/app.js';
import { show, close } from './sheet.js';
import { icon } from './week/tokens.js';
import { draw, esc } from './week/view.js';
import { time, long, labOf, after, dates, span, dated } from './words.js';
import { batch, elective } from './pick.js';

export function classSheet(day, b, { onClose, from } = {}) {
  if (b.undecided) return elective(b.elective);
  const who = b.teacher ? `teacher ${b.teacher}` : 'teacher not announced';
  return show({ name: 'class', onClose, from, html: `<div class="head">${draw(icon(b))}<h2>${esc(long(b))}</h2></div>
    <div class="big"><div><small>Room</small>${esc(b.room || 'No room yet')}</div><div><small>${esc(dated(day.iso))}</small>${time(b.start)} to ${time(b.end)}</div></div>
    <p>${esc(after(day, b))}</p><p class="soft">${[b.code, b.lab && b.labName && labOf(b), who].filter(Boolean).map(esc).join(', ')}${b.note ? `. ${esc(b.note)}` : ''}</p>` });
}

// Every subject once, with its full name, code, teachers and labs.
function subjects(table) {
  const list = new Map();
  for (const d of ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']) for (const b of table.weekday(d)) {
    const k = b.base || b.elective, s = list.get(k) || list.set(k, { b, teachers: new Set(), labs: new Map(), n: 0 }).get(k);
    if (b.teacher) s.teachers.add(b.teacher); if (b.lab) s.labs.set(b.labName || 'Lab', b.room); else s.n++;
  }
  return [...list.values()].sort((a, b) => a.b.title.localeCompare(b.b.title));
}
export function about(table, { from } = {}) {
  const t = now(), un = table.unscheduled;
  const el = show({ name: 'about', modal: true, long: true, from, html: `<h2>Subjects in ${table.who.section}</h2><ul class="subjects">${subjects(table).map(({ b, teachers, labs }) => `<li>${draw(icon(b))}<b>${esc(b.title)}</b><span>${b.undecided ? 'Not chosen yet' : [b.base, teachers.size ? `teacher${teachers.size > 1 ? 's' : ''} ${[...teachers].join(', ')}` : ''].filter(Boolean).map(esc).join(', ')}</span>${[...labs].filter(([n]) => !b.undecided && n).map(([n, r]) => `<span>${n === 'Lab' ? 'Lab' : `${esc(n)} lab`} ${r ? `in ${esc(r)}` : 'has no room yet'}</span>`).join('')}</li>`).join('')}</ul>
    ${un.length ? '<p class="soft">Introduction to Cognitive Science has no hours in the timetable yet.</p>' : ''}
    <div class="more"><button type="button" class="plain" data-do="batch">Change batch</button><button type="button" class="plain" data-do="PE">Change Elective-I</button><button type="button" class="plain" data-do="GE">Change Generic Elective</button><button type="button" class="plain" data-do="cal">Add classes to my calendar</button></div>
    <h3>Dates</h3><ul class="dates">${dates(isoOf(t)).map(d => `<li><b>${esc(d.name)}</b><span>${span(d.from, d.to)}</span></li>`).join('')}</ul>
    ${TERM.sample ? `<h3>${TERM.sample.short}</h3><p>${TERM.sample.long}</p><p class="soft">To see how the page behaves on other days, pick one:</p><div class="more">${isLive() ? '' : '<button type="button" class="plain" data-at="live">Back to now</button>'}${MOMENTS.map((m, i) => `<button type="button" class="plain" data-at="${i}">${m.name}</button>`).join('')}</div>` : ''}` });
  el.onclick = e => {
    const k = e.target.closest('[data-do],[data-at]'); if (!k) return; const { do: d, at } = k.dataset;
    if (at) { close(); if (at === 'live') goLive(); else setMoment(MOMENTS[at].t); scrollTo({ top: 0 }); } else if (d === 'cal') addToCalendar(table).catch(() => {}); else if (d === 'batch') batch(); else elective(d);
  };
  return el;
}
export function sample(table, from) { const el = about(table, { from }), h = [...el.querySelectorAll('h3')].find(x => x.textContent === TERM.sample?.short); h?.scrollIntoView({ block: 'start' }); }
