// The live week: one pane is Monday to Friday of one real week (and the Saturday, when it runs a weekday's classes).
//
// Four rules carry it:
//   one room is one piece. Classes back to back in the same room share a piece of paper; a gap is a walk.
//   today has a floor. A faint channel runs from its first class to its last, and the gaps in it say how long they are.
//   the light is the picture's: a tile's face and shadow come from where it stands in the day (LIGHT in tokens.js).
//   lime is now. The class you are in, or the free hour you are in, is lit. Nothing else moves with the clock.
import { SLOT_START, SLOT_MINS, formatDate, duration } from '../../../core/engine.js';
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
const lit = (kind, k) => { const f = LIGHT[kind]; return `--face:linear-gradient(${mix(f.top, k)},${mix(f.low, k)});--lift:${fall(LIGHT.soft, k)},${fall(LIGHT.close, k)},inset .7px .7px 0 ${mix(f.rim, k)},inset -.6px -.6px 0 ${mix(f.edge, k)}`; };

// A thin line leads from each hour to the last class that starts then. It crosses empty page only.
function lines(days, rows, now) {
  const col = days.map(d => { const c = new Set(); for (const b of d.blocks) for (let r = Math.floor(row(b.start)); r < row(b.end); r++) c.add(r); if (!d.blocks.length) for (let r = 0; r < rows; r++) c.add(r); if (d.iso === now.iso) for (const g of d.gaps) for (let r = Math.floor(row(g.start)); r < row(g.end); r++) c.add(r); return c; });
  let out = ''; for (let r = 0; r < rows; r++) { const last = days.findLastIndex(d => d.blocks.some(b => row(b.start) === r)); for (let c = 0; c < last; c++) { if (col[c].has(r)) continue; let w = 1; while (c + w < last && !col[c + w].has(r)) w++; out += `<i class="hair" style="--c:${c};--w:${w};--r:${r};background:${mix(LIGHT.hair, r / rows)}"></i>`; c += w - 1; } } return out;
}

// Classes in one room without a break between them.
function pieces(blocks) {
  const out = [];
  for (const b of blocks) { const p = out.at(-1), l = p?.at(-1); if (l && l.end === b.start && l.room && l.room === b.room && l.lab === b.lab && !b.undecided) p.push(b); else out.push([b]); }
  return out;
}
const spoken = (b, on, past) => [`${nameOf(b)}${b.lab ? ' lab' : ''}`, b.undecided ? 'not chosen yet' : long(b), b.undecided ? '' : b.room ? `room ${b.room}` : 'no room yet', `${time(b.start)} to ${time(b.end)}`, on ? 'on now' : past ? 'over' : ''].filter(Boolean).join(', ');

// After tests or a break: the day classes start again.
function again(table, iso) { const d = table.nextDay(iso); return d ? `Classes again ${formatDate(d.iso, { day: 'numeric', month: 'long' })}` : ''; }
export function pane(table, monday, t, rows = rowsOf(table)) {
  const now = table.at(t), week = table.week(monday), days = week.filter((d, i) => i < 5 || d.blocks.length), n = days.length, live = days.some(d => d.iso === now.iso);
  const keys = days.map(d => `<h2 class="key${d.iso === now.iso ? ' today' : ''}"${d.iso === now.iso ? ' aria-current="date"' : ''}><span aria-hidden="true">${d.name.slice(0, 3)}<small>${+d.iso.slice(8)}</small></span><span class="sr">${formatDate(d.iso, { weekday: 'long', day: 'numeric', month: 'long' })}${d.iso === now.iso ? ', today' : ''}${d.swapped ? `. ${d.label}` : ''}</span></h2>`);
  let html = lines(days, rows, now);
  for (let i = 0; i < n; i++) {
    const d = days[i], today = d.iso === now.iso, m = now.minute;
    if (!d.blocks.length) { // days that say the same thing say it once
      let j = i; while (j + 1 < n && !days[j + 1].blocks.length && days[j + 1].kind === d.kind && days[j + 1].label === d.label) j++;
      const w = quiet(d), wide = j - i + 1, back = wide > 1 && j === n - 1 && ['exam', 'break'].includes(d.kind) && again(table, days[j].iso);
      html += `<section class="day" style="--c:${i};--w:${wide}">${keys[i]}<div class="off${wide > 1 ? ' wide' : ''}"><p><b>${esc(w.a)}</b>${w.b ? `<span>${esc(w.b)}</span>` : ''}${back ? `<span>${back}</span>` : ''}</p></div></section>`;
      for (let k = i + 1; k <= j; k++) html += `<section class="day" style="--c:${k}">${keys[k]}<p class="sr">${esc(w.a)}</p></section>`;
      i = j; continue;
    }
    html += `<section class="day" style="--c:${i}">${keys[i]}${today ? `<div class="well" style="--a:${row(d.start)};--b:${row(d.end)}"></div>` : ''}`;
    if (today) for (const g of d.gaps) { const on = m >= g.start && m < g.end; if (m < g.end) html += `<p class="free${on ? ' on' : ''}" style="--a:${row(g.start)};--b:${row(g.end)}"><span>${on ? `free till<br>${time(g.end)}` : `free<br>${duration(g.mins)}`}</span></p>`; }
    for (const p of pieces(d.blocks)) {
      const last = p.at(-1), b0 = p[0];
      html += `<div class="piece${b0.lab ? ' lab' : ''}${b0.undecided ? ' ask' : ''}${today && last.end <= m ? ' past' : ''}" style="--a:${row(b0.start)};--b:${row(last.end)};${lit(b0.lab && !b0.undecided ? 'dark' : 'pale', Math.min(1, (row(b0.start) + row(last.end)) / 2 / rows))}">`;
      for (const b of p) {
        const on = today && m >= b.start && m < b.end, past = today && b.end <= m, tall = b.end - b.start > 60;
        html += `<button type="button" class="t${on ? ' on' : ''}${past ? ' past' : ''}${tall ? ' tall' : ''}" data-id="${b.id}" data-iso="${d.iso}" data-sub="${b.base || b.elective}" style="--n:${row(b.end) - row(b.start)}" aria-label="${esc(spoken(b, on, past))}">${tall ? draw(icon(b)) : ''}<b>${esc(nameOf(b))}</b><u>${esc(roomOf(b))}</u>${b.lab ? `<em>${esc(labOf(b))}</em>` : ''}</button>`;
      }
      html += '</div>';
    }
    html += '</section>';
  }
  const el = document.createElement('div'); el.className = `pane${live ? ' live' : ''}`; el.style.setProperty('--cols', n); el.innerHTML = html; el.monday = monday; el.cols = n; return el;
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
export function fit(el, width, gap) {
  const cw = (width - gap * (el.cols - 1)) / el.cols, words = [...el.querySelectorAll('.t b, .t u, .t em')], W = e => e.tagName === 'B' ? TYPE.name.wght : e.tagName === 'EM' ? TYPE.small.wght : e.closest('.lab') ? TYPE.lit.wght : TYPE.room.wght, room = cw * (1 - TILE.pad * 2);
  widths(new Set(words.map(e => `${W(e)}|${e.textContent}`)));
  for (const e of words) {
    const em = known.get(`${W(e)}|${e.textContent}`), size = e.tagName === 'B' ? Math.min(cw * TILE.name, 20) : e.tagName === 'U' ? Math.min(cw * TILE.room, 19.5) : Math.max(11, Math.min(cw * TILE.lab, 13.5));
    const k = em.findIndex(x => x * size <= room), at = k < 0 ? WIDTHS.length - 1 : k, s = k < 0 ? room / em[at] : size;
    e.style.fontStretch = WIDTHS[at] + '%'; e.style.fontSize = s.toFixed(2) + 'px';
  }
}
