// The page is made of five pieces: the opening, the head, the week, keeping the picture, and the terrace. Each has a script and a style sheet of
// its own and can be exchanged alone. This file knows who the student is and what time it is, and tells the pieces.
import { now, me, store, onChange, mondayOf, SECTIONS, electiveOptions, ELECTIVES, reducedMotion } from '../../core/app.js';
import { title, head, line, HEAD } from './head.js';
import * as week from './week/week.js';
import * as keep from './keep.js';
import * as story from './story.js';
import { opening } from './opening.js';
import { terrace } from './terrace.js';
import { batch, elective, missing } from './pick.js';
import { about, sample } from './details.js';
import { isOpen } from './sheet.js';
import { idle } from './scene.js';
import { step } from './back.js';

const $ = id => document.getElementById(id), pause = ms => new Promise(ok => setTimeout(ok, ms)), here = () => story.place() === 'week';
let running = false, student = null, dropping = false; // the solid code lands when it has just been chosen, and is simply there otherwise

// ---------- everything, for the student as they are now ----------
const name = code => { title(code); opening.code?.(code.length < 4 ? '' : code, !dropping); };
function all(how) {
  const t = me(); head(); week.hours(); if (!t) { name(HEAD); week.empty(); return; }
  name(t.who.section); line(); week.draw({ how: here() ? how : 'still' }); week.settled();
  const key = JSON.stringify(t.who); if (key === student) return; student = key; keep.gift($('gift'), t.who); if (here()) picture();
}
// The picture is drawn ahead for somebody who has just chosen, when nobody is choosing any more and he is not in the air. Who comes back has it already:
// it is taken out of the drawer when they get near it, or ask for it.
let drawn = null;
function picture() { if (running) drawn = keep.prepare(calm()); else keep.near($('gift'), () => { drawn = keep.prepare(new Promise(ok => idle(ok))); }); }
async function calm() { const mine = student; await opening.landed; await pause(600); while (isOpen()?.name === 'picking' && mine === student) await pause(300); await new Promise(ok => idle(ok)); }

// ---------- an opening that stands in front of the page ----------
const ANSWERS = ['section', 'PE', 'GE', 'noPE', 'noGE'], answers = () => Object.fromEntries(ANSWERS.map(k => [k, store.get(k)]));
// again: somebody who has a week wants to change it. Going back then gives them the old one.
function enter(again) {
  if (again) store.set({ choosing: answers() }); story.open(); const root = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'front' })); let piece = null, gone = false;
  const leave = async play => {
    if (story.place() !== 'opening') return; await story.way(reducedMotion() ? () => root.animate({ opacity: [1, 0] }, 200).finished : signal => play(signal)); // a quiet change for who wants no travel
    gone = true; try { piece?.remove(); } catch { /* it is over either way */ } root.remove(); release(); if (!me()) return;
    line(); week.tick(); picture(); $('say').textContent = `Your week is here. ${$('answer').textContent}`; $('week').focus({ preventScroll: true });
  };
  const old = () => { store.set({ ...store.get('choosing'), choosing: null }); leave(() => {}); }, release = again ? step(old) : () => {};
  const plain = () => { leave(() => {}); batch({ first: !me() }); }; // without an opening the question is still asked
  Promise.resolve().then(() => opening.show(root, {
    again, answers, missing, sections: SECTIONS, electives: g => ({ name: ELECTIVES[g].name, options: electiveOptions(g) }), quiet: reducedMotion(),
    choose(patch) { store.set({ choosing: store.get('choosing') || true, ...patch }); }, // kept at once, and the week behind is drawn from it
    back: again ? old : null, // leave everything as it was
    parts: week.parts, // what the movement may aim at, in its final place
    go(play) { if (!me()) return; store.set({ choosing: null }); leave(play); }, // decided: from here on a reload shows the week too
  })).then(p => { piece = p; if (gone) p?.remove(); }, plain);
}
const change = () => (opening.front ? enter(true) : opening.change());

// ---------- hands ----------
week.start({ rest: on => terrace.rest(on) });
$('answer').onclick = () => { const { block, iso } = $('answer').link; week.go(mondayOf(iso)); week.openClass(iso, block.id, $('answer')); };
$('info').onclick = () => (me() ? about(me(), { from: $('info') }) : batch({ first: true })); $('sample').onclick = () => me() && sample(me(), $('sample'));
$('keep').onclick = () => { const g = missing(); if (g.length) elective(g[0], { run: true }); else keep.open($('keep')); }; $('batch').onclick = () => (me() ? change() : batch({ first: true }));
opening.onType?.(d => { dropping = true; if (d === null) { name(me()?.who.section || HEAD); return; } name(HEAD + d); });

// ---------- changes ----------
onChange(why => {
  if (why === 'student') { if (!opening.front) { if (student) opening.print(); else { opening.fly(); $('say').textContent = 'Your week is here.'; } } all('change'); return; }
  if (me() && story.place() !== 'way') { line(); week.tick(); } // on the way nothing else moves; the time is looked at again on arrival
});
let w0 = innerWidth; addEventListener('resize', () => { if (innerWidth === w0) return; w0 = innerWidth; week.resize(); });
document.fonts.load('700 16px G').then(() => { week.refit(); if (me()) line(); }); // words are measured again when the typeface is there

// ---------- begin ----------
const was = store.get('choosing'); if (was && was !== true) store.set({ ...was, choosing: null }); // they wanted to change their week, and went away: it is still the old one
if (opening.front && (!me() || was === true)) enter(false); else document.documentElement.dataset.place = 'week';
all();
if (!opening.front) opening.start({ table: me, first: !me(), still: reducedMotion() });
terrace.start({ still: reducedMotion(), ahead: () => drawn && Promise.race([drawn.catch(() => {}), pause(4000)]) });
running = true;
