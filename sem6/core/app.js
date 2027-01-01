// What every design needs from the browser: the running clock, what the student saved, sharing.
import { timetable, isSection, electiveOptions, calendarFile, momentOf, TERM } from './engine.js';
export * from './engine.js';

const params = new URLSearchParams(location.search);
// A link from the gallery carries its own student and moment, and leaves nothing behind on the phone.
export const isPreview = params.has('s') || params.has('at');

// ---------- the clock ----------
// Runs on India time. ?at=2027-01-12T10:45 starts it at another moment; ?rate=600 runs it faster.
const listeners = new Set();
let base = null, wall = 0, rate = 1;
export const now = () => (base === null ? Date.now() : base + (performance.now() - wall) * rate);
export const isLive = () => base === null;
export function setMoment(t, r = 1) { base = t; wall = performance.now(); rate = r; emit('time'); }
export function goLive() { base = null; rate = 1; emit('time'); }
export const parseMoment = s => { const m = /^(\d{4}-\d\d-\d\d)(?:T(\d\d):(\d\d))?$/.exec(s || ''); return m ? momentOf(m[1], m[2] ? m[2] * 60 + +m[3] : 0) : null; };
if (parseMoment(params.get('at')) !== null) { base = parseMoment(params.get('at')); wall = performance.now(); rate = Number(params.get('rate')) || 1; }

// Moments worth looking at, for trying a design before the semester starts.
export const MOMENTS = [
  ['Waking up', '2027-01-12T07:10'], ['In a lecture', '2027-01-12T09:05'], ['In a lab', '2027-01-12T10:45'],
  ['Free till one', '2027-01-12T12:05'], ['Last class', '2027-01-12T15:10'], ['Done for the day', '2027-01-12T19:30'],
  ['Saturday', '2027-01-16T11:00'], ['A holiday', '2027-01-26T10:00'], ['Saturday with Monday’s classes', '2027-01-30T09:50'],
  ['Mid-semester tests', '2027-03-03T09:00'], ['The last day', '2027-05-07T14:50'],
].map(([name, at]) => ({ name, at, t: parseMoment(at) }));

// ---------- the student ----------
const KEY = 'sem6';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
let saved = isPreview ? {} : read();
const code = (g, v) => (electiveOptions(g).some(o => o.code === v) ? v : '');
if (isSection(params.get('s'))) saved = { section: params.get('s'), PE: code('PE', params.get('pe')), GE: code('GE', params.get('ge')) };
if (!isSection(saved.section)) delete saved.section;

export const store = {
  get: (k, fallback = null) => saved[k] ?? fallback,
  set(patch) { saved = { ...saved, ...patch }; if (!isPreview) try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* private mode: lasts until the tab closes */ } table = null; emit('student'); },
};
let table = null;
// null until a section is picked
export function me() { return (table ??= saved.section ? timetable({ section: saved.section, PE: code('PE', saved.PE), GE: code('GE', saved.GE) }) : null); }

// ---------- updates ----------
// fn(reason): 'time' when the minute turns or the clock jumps, 'student' when the section or electives change.
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit(reason) { listeners.forEach(fn => fn(reason)); schedule(); }
let timer;
function schedule() {
  clearTimeout(timer);
  const ms = (60e3 - (((now() % 60e3) + 60e3) % 60e3)) / rate + 15;
  timer = setTimeout(() => emit('time'), Math.max(40, ms));
}
schedule();
// A phone that was asleep comes back with the wrong time on screen. Fix it before anyone sees.
addEventListener('pageshow', () => emit('time'));
document.addEventListener('visibilitychange', () => { if (!document.hidden) emit('time'); });

// The gallery drives the clock of the designs it shows.
addEventListener('message', e => {
  const m = e.data;
  if (!m || m.tt !== 'clock' || !isPreview) return;
  if (m.at) setMoment(parseMoment(m.at) ?? now(), m.rate || 1);
});
if (window.parent !== window) window.parent.postMessage({ tt: 'ready' }, '*');

// ---------- sharing ----------
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function buzz(pattern = 8) { if (!reducedMotion()) try { navigator.vibrate?.(pattern); } catch { /* not on this phone */ } }
async function hand(file, text) {
  if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ files: [file], ...(text ? { text } : {}) }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'cancelled'; }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3e4);
  return 'saved';
}
export const shareCanvas = (canvas, name, text) => new Promise((ok, no) => canvas.toBlob(b => (b ? hand(new File([b], name, { type: 'image/png' }), text).then(ok, no) : no(new Error('No image'))), 'image/png'));
export const addToCalendar = (t = me()) => hand(new File([calendarFile(t)], `${t.who.section}-${TERM.short.replace(/\W/g, '')}.ics`, { type: 'text/calendar' }));
export async function shareText(text, url) {
  if (navigator.share) try { await navigator.share({ text, url }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'cancelled'; }
  await navigator.clipboard.writeText([text, url].filter(Boolean).join(' ')); return 'copied';
}

if ('serviceWorker' in navigator && location.protocol === 'https:' && !isPreview) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
