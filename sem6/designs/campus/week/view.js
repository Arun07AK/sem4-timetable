// The live week: one pane is Monday to Friday of one real week (and the Saturday, when it runs a weekday's classes).
//
// Four rules carry it:
//   one class is one tile, also when the next one is in the same room. The space between them is the space between two days.
//   today has a floor. A faint channel runs from its first class to its last, and the gaps in it say how long they are.
//   the light is the picture's: a tile's face and shadow come from where it stands in the day (LIGHT in tokens.js).
//   lime is now. The class you are in, or the free hour you are in, is lit. Nothing else moves with the clock.
import { TERM, SLOT_START, SLOT_MINS, formatDate, duration } from '../../../core/engine.js';
import { TYPE, TILE, LIGHT, STROKE, icon } from './tokens.js';
import { time, nameOf, roomOf, labOf, long, quiet } from '../words.js';

export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const draw = i => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" style="stroke-width:${STROKE}"><path d="${i.line}"/>${i.dot ? `<path class="dot" d="${i.dot}"/>` : ''}</svg>`;
const row = m => (m - SLOT_START) / SLOT_MINS;

// How many rows the page needs: the same for every week of one student, so turning a page never moves the floor.
export function rowsOf(table) {
  const ends = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'].flatMap(d => table.weekday(d).map(b => b.end));
  return Math.ceil(row(Math.max(SLOT_START + 11 * SLOT_MINS, ...ends)));
}
export const hours = rows => Array.from({ length: rows + 1 }, (_, i) => `<span style="--r:${i}">${time(SLOT_START + i * SLOT_MINS)}</span>`).join('');

// A colour between morning and evening, and with it the face and the shadow of one tile.
const parts = c => c[0] === '#' ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)).concat(1) : c.match(/[\d.]+/g).map(Number);
const mix = ([a, b], k) => { const p = parts(a), q = parts(b), v = p.map((x, i) => x + (q[i] - x) * k); return `rgb(${v.slice(0, 3).map(Math.round).join(' ')}/${v[3].toFixed(3)})`; };
const fall = ({ colour, blur, x, y }, k) => `${[x, y, blur].map(([a, b]) => (a + b * k).toFixed(1) + 'px').join(' ')} ${mix(colour, k)}`;
export const lit = (kind, k) => { const f = LIGHT[kind]; return `--face:linear-gradient(${mix(f.top, k)},${mix(f.low, k)});--lift:${fall(LIGHT.soft, k)},${fall(LIGHT.close, k)},inset .7px .7px 0 ${mix(f.rim, k)},inset -.6px -.6px 0 ${mix(f.edge, k)}`; };

// Every hour stands on the boundary between two tiles, and a thin line leads from it to the last class that starts or ends then.
// It crosses open page only: where a tile ends or begins at that hour, the edge of the tile is the line.
function lines(days, rows, now) {
  const all = Array.from({ length: rows + 2 }, (_, i) => i - 1), cells = (a, z) => all.filter(r => r + 1 > row(a) && r < row(z));
  const busy = days.map(d => new Set(d.blocks.length ? [...d.blocks, ...(d.iso === now.iso ? d.gaps : [])].flatMap(b => cells(b.start, b.end)) : all.filter(r => r < 2))); // a day without classes has its words in the first hours
  let out = ''; for (let r = 0; r <= rows; r++) { const last = days.findLastIndex(d => d.blocks.some(b => row(b.start) === r || row(b.end) === r)), open = c => c < last && !busy[c].has(r - 1) && !busy[c].has(r);
    for (let c = 0; c < last; c++) { if (!open(c)) continue; let w = 1; while (open(c + w)) w++; out += `<i class="hair" style="--c:${c};--w:${w};--r:${r};background:${mix(LIGHT.hair, r / rows)}"></i>`; c += w - 1; } } return out;
}

// The space between two tiles, both ways, for a week this wide. A wide column does not need more of it than a phone in landscape.
export const space = width => TILE.gap * Math.min(width / (5 + 4 * TILE.gap), 110);
const spoken = (b, on, past) => [`${nameOf(b)}${b.lab ? ' lab' : ''}`, b.undecided ? 'not chosen yet' : long(b), b.undecided ? '' : b.room ? `room ${b.room}` : 'no room yet', `${time(b.start)} to ${time(b.end)}`, on ? 'on now' : past ? 'over' : ''].filter(Boolean).join(', ');

// A week without a single class has no hours to show. It says what it is, and leads to the next week that has some.
function rest(table, days, now) {
  const said = []; for (const d of days) { const w = quiet(d), g = said.find(x => x.a === w.a); if (g) g.days.push(d); else said.push({ ...w, days: [d] }); }
  const main = said.find(g => g.days.some(d => d.iso === now.iso)) || said.reduce((a, b) => (b.days.length > a.days.length ? b : a)), next = table.nextDay(days.at(-1).iso);
  const also = said.filter(g => g !== main).map(g => `${g.a}, ${g.days.length > 1 && g.b && g.b !== 'No classes' ? g.b : formatDate(g.days[0].iso, { weekday: 'long' })}`);
  return `<div class="rest"><p class="what">${esc(main.days[0].kind === 'over' ? `That was ${TERM.name}` : main.a)}</p>${[main.b, ...also].filter(Boolean).map(x => `<p>${esc(x)}</p>`).join('')}${next ? `<button type="button" data-go="${next.iso}">Classes again ${formatDate(next.iso, { day: 'numeric', month: 'long' })}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 5.5 16 12l-6.5 6.5"/></svg></button>` : ''}</div>`;
}
export function pane(table, monday, t, rows = rowsOf(table)) {
  const now = table.at(t), week = table.week(monday), days = week.filter((d, i) => i < 5 || d.blocks.length), n = days.length, live = days.some(d => d.iso === now.iso);
  const keys = days.map(d => `<h2 class="key${d.iso === now.iso ? ' today' : ''}"${d.iso === now.iso ? ' aria-current="date"' : ''}><span aria-hidden="true">${d.name.slice(0, 3)}<small>${+d.iso.slice(8)}</small></span><span class="sr">${formatDate(d.iso, { weekday: 'long', day: 'numeric', month: 'long' })}${d.iso === now.iso ? ', today' : ''}${d.swapped ? `. ${d.label}` : ''}</span></h2>`);
  const none = !days.some(d => d.blocks.length); let html = none ? rest(table, days, now) + days.map((d, i) => `<section class="day" style="--c:${i}">${keys[i]}<p class="sr">${esc(quiet(d).a)}</p></section>`).join('') : lines(days, rows, now);
  if (!none) for (let i = 0; i < n; i++) {
    const d = days[i], today = d.iso === now.iso, m = now.minute;
    if (!d.blocks.length) { // days that say the same thing say it once
      let j = i; while (j + 1 < n && !days[j + 1].blocks.length && days[j + 1].kind === d.kind && days[j + 1].label === d.label) j++;
      const w = quiet(d), wide = j - i + 1;
      html += `<section class="day" style="--c:${i};--w:${wide}">${keys[i]}<div class="off${wide > 1 ? ' wide' : ''}"><p><b>${esc(w.a)}</b>${w.b ? `<span>${esc(w.b)}</span>` : ''}</p></div></section>`;
      for (let k = i + 1; k <= j; k++) html += `<section class="day" style="--c:${k}">${keys[k]}<p class="sr">${esc(w.a)}</p></section>`;
      i = j; continue;
    }
    html += `<section class="day" style="--c:${i}">${keys[i]}${today ? `<div class="well" style="--a:${row(d.start)};--b:${row(d.end)}"></div>` : ''}`;
    if (today) for (const g of d.gaps) { const on = m >= g.start && m < g.end; if (m < g.end) html += `<p class="free${on ? ' on' : ''}" style="--a:${row(g.start)};--b:${row(g.end)}"><span>${on ? `free till<br>${time(g.end)}` : `free<br>${duration(g.mins)}`}</span></p>`; }
    for (const b of d.blocks) {
      const on = today && m >= b.start && m < b.end, past = today && b.end <= m, tall = b.end - b.start > 60, a = row(b.start), z = row(b.end), is = [['lab', b.lab], ['ask', b.undecided], ['on', on], ['past', past], ['tall', tall]].map(([c, yes]) => (yes ? ' ' + c : '')).join('');
      html += `<button type="button" class="t${is}" data-id="${b.id}" data-iso="${d.iso}" data-sub="${b.base || b.elective}" style="--a:${a};--b:${z};${lit(b.lab && !b.undecided ? 'dark' : 'pale', Math.min(1, (a + z) / 2 / rows))}" aria-label="${esc(spoken(b, on, past))}">${tall ? draw(icon(b)) : ''}<b>${esc(nameOf(b))}</b><u>${esc(roomOf(b))}</u>${b.lab ? `<em>${esc(labOf(b))}</em>` : ''}</button>`;
    }
    html += '</section>';
  }
  const el = document.createElement('div'); el.className = `pane${live ? ' live' : ''}${none ? ' none' : ''}${n > 5 ? ' six' : ''}`; el.rest = none; el.style.setProperty('--cols', n); el.innerHTML = html; el.monday = monday; el.cols = n; return el;
}

// ---------- words that fit ----------
// A long word gets narrower letters first, and smaller ones only when the narrowest still do not fit.
const WIDTHS = TYPE.widths, known = new Map(); let ruler;
function widths(words) {
  const fresh = [...words].filter(k => !known.has(k)); if (!fresh.length) return;
  ruler ||= document.body.appendChild(Object.assign(document.createElement('div'), { className: 'ruler', ariaHidden: 'true' }));
  ruler.replaceChildren(...fresh.flatMap(k => WIDTHS.map(w => { const [wght, s] = k.split('|'), e = document.createElement('span'); e.textContent = s; e.style.fontWeight = wght; e.style.fontStretch = w + '%'; return e; })));
  const r = [...ruler.children].map(e => e.getBoundingClientRect().width / 100); fresh.forEach((k, i) => known.set(k, r.slice(i * WIDTHS.length, (i + 1) * WIDTHS.length))); ruler.replaceChildren();
}
export const forget = () => known.clear(); // the typeface has arrived: measure again
export function fit(el, width, gap, rh) {
  const cw = (width - gap * (el.cols - 1)) / el.cols, words = [...el.querySelectorAll('.t b, .t u, .t em')], W = e => e.tagName === 'B' ? TYPE.name.wght : e.tagName === 'EM' ? TYPE.small.wght : e.closest('.lab') ? TYPE.lit.wght : TYPE.room.wght, room = cw * (1 - TILE.pad * 2);
  widths(new Set(words.map(e => `${W(e)}|${e.textContent}`)));
  for (const e of words) {
    const em = known.get(`${W(e)}|${e.textContent}`), size = e.tagName === 'EM' ? Math.max(11.5, Math.min(cw * TILE.lab, rh * .25)) : Math.min(Math.max(15, cw * TILE.name), rh * .36); // six narrow days: narrower letters, not smaller ones
    const k = em.findIndex(x => x * size <= room), at = k < 0 ? WIDTHS.length - 1 : k, s = k < 0 ? room / em[at] : size;
    e.style.fontStretch = WIDTHS[at] + '%'; e.style.fontSize = s.toFixed(2) + 'px';
  }
}
