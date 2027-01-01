// Everything that is not the page itself. Each one is a sheet of your own ink that rises from the foot, like a class does.
import { me, now, store, TERM, MOMENTS, setMoment, goLive, isLive, electiveOptions, ELECTIVES, clock, shareText, addToCalendar, SECTIONS, addDays, mondayOf, weekdayOf } from '../../core/app.js';
import { layer, drag, rubber, after } from '../../core/motion.js';
import { INKS } from './inks.js';
import { add, remove, saved, linkOf, demo, MOST } from './people.js';
import { formatDate, time, list } from './days.js';
import { sharePicture } from './picture.js';

const el = document.querySelector('#sheet'), toastEl = document.querySelector('#toast'), stage = document.querySelector('#stage');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
let api = null, sheet = null, openNow = false, back = null, acts = {};
export const isOpen = () => openNow;
export function setup(a) { api = a; }

function show(html, actions, { part = false, keep = false } = {}) {
  acts = actions; const was = openNow; if (!was) back = document.activeElement;
  el.className = part ? 'part' : ''; el.hidden = false; el.innerHTML = `<button class="close" data-a="close">Close</button><div>${html}</div>`; if (!keep) el.scrollTop = 0;
  sheet ||= layer(el, { y: innerHeight }); const h = el.offsetHeight;
  if (!was) { sheet.set({ y: h + 4 }); sheet.to({ y: 0 }, { duration: 460, bounce: 0 }); } else if (!keep) sheet.set({ y: 0 });
  openNow = true; stage.inert = true; if (!keep) el.querySelector('h2')?.focus({ preventScroll: true }); api.trail?.(); return el;
}
export function close(then) {
  if (!openNow) return; openNow = false; stage.inert = false; const h = el.offsetHeight + 4; sheet.to({ y: h }, { duration: 380, bounce: 0 });
  after(430, () => { if (!openNow) { el.hidden = true; el.innerHTML = ''; } });
  if (back?.isConnected) back.focus({ preventScroll: true }); if (typeof then === 'function') then();
}
el.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const [a, ...v] = b.dataset.a.split(':'); if (a === 'close') close(); else acts[a]?.(v.join(':'), b); });
el.addEventListener('keydown', e => { // focus stays on the sheet
  if (e.key !== 'Tab') return; const all = [...el.querySelectorAll('button:not(:disabled),input')], i = all.indexOf(document.activeElement);
  if (e.shiftKey && i <= 0) { e.preventDefault(); all.at(-1).focus(); } else if (!e.shiftKey && i === all.length - 1) { e.preventDefault(); all[0].focus(); }
});
// Pull a sheet down to put it away.
let pull = false;
drag(el, {
  start: () => { pull = el.scrollTop <= 0; }, slop: 8,
  move: i => { if (pull && i.dy < 0 && el.scrollHeight > el.clientHeight + 2) pull = false; if (!pull || Math.abs(i.dx) > Math.abs(i.dy)) return; sheet.set({ y: i.dy > 0 ? i.dy : rubber(i.dy, 60) }); },
  end: i => { if (!pull || !i.moved || !openNow) return; if (i.dy > 120 || i.vy > 700) close(); else sheet.to({ y: 0 }, { duration: 380, bounce: 0 }); },
});
let tt; export function toast(s) { toastEl.textContent = s; toastEl.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove('on'), 2600); }
const h2 = (s, cls = '') => `<h2 id="sheet-title" tabindex="-1" class="${cls}">${s}</h2>`;
const told = { copied: 'Copied. Paste it anywhere.', saved: 'Saved to your downloads' };
const say = r => told[r] && toast(told[r]);

// ---------- you ----------
export function you(keep) {
  const t = me(), names = ['PE', 'GE'], ink = store.get('ink', 'petrol'), fr = saved();
  const el_ = g => { const o = electiveOptions(g).find(o => o.code === t.who[g]); return `<button class="do" data-a="elect:${g}"><small>${ELECTIVES[g].name}</small>${o ? esc(o.title) : 'Not chosen yet'}${o && !o.scheduled ? '<small>No hours on the timetable yet</small>' : ''}</button>`; };
  show(`${h2(t.who.section, 'fig')}<p class="under">${TERM.name}</p><div class="gap"></div><button class="do" data-a="section">Change section</button>${names.map(el_).join('')}
    <h3 class="gap">Your ink</h3><div class="swatches" role="radiogroup" aria-label="Your ink">${Object.entries(INKS).map(([k, v]) => `<button role="radio" aria-checked="${k === ink}" style="background:${v.ink}" data-a="ink:${k}">${v.name}</button>`).join('')}</div>
    <h3 class="gap">Friends</h3>${demo ? '<p class="soft" style="margin-top:6px">Made-up friends, to show how it works. Yours start empty.</p>' : ''}${fr.map(f => `<div class="row"><p>${esc(f.name)}, ${f.section}</p><button class="quiet" data-a="remove:${esc(f.name)}" aria-label="Remove ${esc(f.name)}">Remove</button></div>`).join('')}
    ${fr.length < MOST ? '<button class="do" data-a="add">Add a friend</button>' : ''}<button class="do" data-a="link">Send your days to a friend<small>They open the link and you’re on their page</small></button>
    <h3 class="gap">Take it with you</h3><button class="do" data-a="pic">This week as a picture</button><button class="do" data-a="cal">Put it in your calendar<small>Every class with its room, and a nudge 10 minutes before</small></button>`, {
    section: () => section(), elect: g => electiveList(g), ink: k => { store.set({ ink: k }); you(true); el.querySelector(`[data-a="ink:${k}"]`)?.focus({ preventScroll: true }); },
    remove: n => { remove(n); you(true); }, add: () => addFriend(), link: () => myLink(), pic: () => sharePicture(now()).then(say, () => toast('That didn’t work. Try again.')), cal: () => addToCalendar().then(say),
  }, { keep: keep === true });
}
const digitRow = (label, n, sel, act) => `<div class="digits" role="radiogroup" aria-label="${label}"><b>${label}</b>${Array.from({ length: n }, (_, i) => `<button role="radio" aria-checked="${sel === String(i + 1)}" data-a="${act}:${i + 1}">${i + 1}</button>`).join('')}</div>`;
function section() {
  const cur = me().who.section; let a = cur[2], b = cur[3];
  const draw = keep => show(`${h2(`3Q${a}${b || '_'}`, 'fig')}<p class="under">${TERM.name}</p><div class="gap"></div>${digitRow('3Q', 3, a, 'a')}${digitRow(`3Q${a}`, 5, b, 'b')}<button class="main bottom" data-a="ok" ${b ? '' : 'disabled'}>Use 3Q${a}${b || ''}</button>`, {
    a: v => { a = v; b = ''; draw(true); }, b: v => { b = v; draw(true); }, ok: () => { store.set({ section: `3Q${a}${b}` }); close(); } }, { keep, part: true });
  draw();
}

// ---------- electives ----------
// Asked where it matters: at the slot, with the room and teacher of each choice at that hour.
export function elective(block) {
  const g = block.elective;
  show(`<div class="head">${h2('Which one is yours?')}<p>${block.title}, ${time(block.start)} to ${time(block.end)}</p></div><div class="gap"></div>${block.options.map(o => `<button class="do" data-a="pick:${o.pick}">${esc(o.title)}<small>${[o.room || 'No room yet', o.teacher && esc(o.teacher)].filter(Boolean).join(', ')}</small></button>`).join('')}
    ${electiveOptions(g).some(o => !block.options.some(x => x.pick === o.code)) ? '<button class="do" data-a="more">A different one</button>' : ''}`, { pick: v => chosen(g, v), more: () => electiveList(g) });
}
function electiveList(g) {
  const cur = me().who[g];
  show(`<div class="head">${h2(ELECTIVES[g].name)}</div><div class="gap" role="radiogroup" aria-label="${ELECTIVES[g].name}">${electiveOptions(g).map(o => `<button class="do" role="radio" aria-checked="${cur === o.code}" data-a="pick:${o.code}">${esc(o.title)}${o.scheduled ? '' : '<small>No hours on the timetable yet</small>'}</button>`).join('')}<button class="do" role="radio" aria-checked="${!cur}" data-a="pick:">Not chosen yet</button></div>`, { pick: v => chosen(g, v) });
}
function chosen(g, v) { store.set({ [g]: v }); close(); const o = electiveOptions(g).find(x => x.code === v); if (o && !o.scheduled) toast(`${o.title} has no hours on the timetable yet`); }

// ---------- one class ----------
export function about(b, iso) {
  const t = me(), c = t.courses(now()).find(x => x.base === b.base);
  show(`<div class="head">${h2(esc(b.room || 'No room yet'), 'fig')}</div><div class="gap"></div><h3>${esc(b.title)}${b.lab ? ' lab' : ''}</h3><p>${formatDate(iso, { weekday: 'long' })}, ${time(b.start)} to ${time(b.end)}</p><p>${esc(b.code)}${b.teacher ? ` with ${esc(b.teacher)}` : ''}</p>${b.elective ? `<button class="do" style="margin-top:20px" data-a="elect">Change this elective</button>` : ''}`, { elect: () => electiveList(b.elective) }, { part: true });
}

// ---------- a white gap ----------
export function tell(iso, start, end, on) {
  const who = on.map(f => f.name), wd = formatDate(iso, { weekday: 'long' }), span = `${time(start)} to ${time(end)}`, mins = end - start;
  const text = who.length ? `Free ${wd.slice(0, 3)} ${span}: me, ${list(who)}` : `I’m free ${wd} ${span}`;
  const unsure = on.filter(f => f.table.undecided.length).map(f => f.name);
  show(`${h2(mins < 60 ? mins : `${Math.floor(mins / 60)}h${mins % 60 ? ' ' + String(mins % 60).padStart(2, '0') : ''}`, 'fig')}<div class="gap"></div><h3>${who.length ? list(['You', ...who]) : 'Just you'}</h3><p>${wd}, ${span}</p>${unsure.length ? `<p class="soft">${list(unsure)} may have an elective then</p>` : ''}<button class="main bottom" data-a="send">${who.length === 1 ? `Tell ${esc(who[0])}` : who.length ? 'Tell them' : 'Tell someone'}</button>`, { send: () => shareText(text).then(r => { say(r); if (r !== 'cancelled') close(); }, () => toast('Couldn’t open sharing here')) }, { part: true });
}

// ---------- friends ----------
export function addFriend(pre = {}) {
  let name = pre.name || '', a = '', b = '';
  const ready = () => name.trim() && a && b, draw = keep => {
    show(`<div class="head"><label class="sr" for="nm">Their name</label><h2 id="sheet-title" class="sr" tabindex="-1">Add a friend</h2><input id="nm" class="name" placeholder="Their name" maxlength="14" autocomplete="off" autocapitalize="words" enterkeyhint="done" value="${esc(name)}"></div><div style="height:22px"></div>${digitRow('3Q', 3, a, 'a')}${a ? digitRow(`3Q${a}`, 5, b, 'b') : ''}<button class="main" data-a="ok" ${ready() ? '' : 'hidden'}>Add ${esc(name.trim())}</button>
      <button class="do" style="margin-top:22px" data-a="link">Or send them your link<small>Theirs back brings their electives too</small></button>`, {
      a: v => { a = v; b = ''; draw(true); el.querySelector(`[data-a="a:${v}"]`)?.focus(); }, b: v => { b = v; draw(true); el.querySelector(`[data-a="b:${v}"]`)?.focus(); },
      ok: () => { const f = { name: name.trim(), section: `3Q${a}${b}`, PE: '', GE: '' }; lay(f); }, link: () => myLink() }, { keep });
    const inp = el.querySelector('#nm'); inp.addEventListener('input', () => { name = inp.value; const ok = el.querySelector('.main'); ok.hidden = !ready(); ok.textContent = `Add ${name.trim()}`; }); inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); });
  }; draw(); if (matchMedia('(pointer: fine)').matches) el.querySelector('#nm').focus();
}
// Their film slides over the page the moment the sheet is out of the way.
function lay(f) {
  if (!add({ ...f, on: false })) { toast(`Four friends fit on a page. Remove one first.`); return; }
  close(); if (!api.wide?.()) api.goDay(dayToShow()); after(300, () => { const g = api.m.friends.find(x => x.name.toLowerCase() === f.name.toLowerCase()); if (g) api.toggle(g, true, { duration: 820 }); });
}
const dayToShow = () => { const t = me(), iso = api.m.iso; return t.day(iso).blocks.length ? iso : t.nextDay(iso)?.iso || iso; };
function myLink() {
  const t = me(); let name = store.get('name', '');
  const send = () => { store.set({ name }); shareText(`My classes, to lay over yours`, linkOf({ name, section: t.who.section, PE: t.who.PE, GE: t.who.GE })).then(r => { say(r); if (r !== 'cancelled') close(); }, () => toast('Couldn’t open sharing here')); };
  show(`<div class="head"><label class="sr" for="nm">Your name, as friends will see it</label><h2 id="sheet-title" class="sr" tabindex="-1">Send your days</h2><input id="nm" class="name" placeholder="Your name" maxlength="14" autocomplete="given-name" autocapitalize="words" enterkeyhint="send" value="${esc(name)}"></div><p style="margin-top:14px">The link carries your name, section and electives. Nothing is kept online.</p><button class="main bottom" data-a="send" ${name ? '' : 'disabled'}>Send the link</button>`, { send }, { part: true });
  const inp = el.querySelector('#nm'); inp.addEventListener('input', () => { name = inp.value.trim(); el.querySelector('.main').disabled = !name; }); inp.addEventListener('keydown', e => { if (e.key === 'Enter' && name) send(); });
}
export function incoming(f, hasMe) {
  const ask = () => { history.replaceState(history.state, '', location.pathname + location.search); show(`<div class="head">${h2(esc(f.name))}<p>3Q${f.section.slice(2)}</p></div><p class="gap">Lay ${esc(f.name)}’s days over yours and see when you’re both free.</p><button class="main bottom" data-a="ok">Add ${esc(f.name)}</button>`, { ok: () => lay(f) }, { part: true }); };
  if (hasMe()) after(1100, ask); else waiting = ask;
}
let waiting = null; export function released() { if (waiting) { after(1700, waiting); waiting = null; } }

// ---------- sample classes ----------
export function sample() {
  show(`<div class="head">${h2(TERM.sample.short)}</div><p style="margin-top:14px">${TERM.sample.long}</p>${isLive() ? '' : '<button class="main" data-a="live">Back to now</button>'}<h3 class="gap">See another moment</h3>${MOMENTS.map((m, i) => `<button class="do" data-a="at:${i}">${m.name}</button>`).join('')}`, { at: i => { close(); setMoment(MOMENTS[i].t); api.begin('return'); }, live: () => { close(); goLive(); api.begin('return'); } });
}
export const weekToShow = iso => (weekdayOf(iso) % 6 ? mondayOf(iso) : mondayOf(addDays(iso, 2)));
export { SECTIONS, clock };
