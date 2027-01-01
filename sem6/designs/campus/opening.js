// The opening: what a student sees who still has to choose, and how they get from there to the week. This one is a strip above the week with
// Bruno on his paper plane, and the questions come up from below (pick.js). It can be exchanged for another one:
//
//   front    true: it stands in front of everything, in an element of its own, and the week waits behind it (story.js). Then only `show` is needed:
//            show(root, { answers, missing, choose, go, back, parts, quiet }) returns { remove() }      (main.js, `enter`, says what each of them is)
//   front    false: it is part of the page, as this one is, and has start, code, print, fly, landed.
import { art, scene, stood, put, alive, lively, idle, keep, WIDE } from './scene.js';
import { batch, elective, missing, onType } from './pick.js';
import { isOpen } from './sheet.js';

const $ = id => document.getElementById(id), wait = ms => new Promise(ok => setTimeout(ok, ms));
let shown = null, go = null, him = null, landed = null;
const down = () => $('opening').classList.add('down');
// Where he rests (beside the campus, or above it on a wide screen). The still is there already, so its place is read, in scene units.
function perch(pad, still) { const i = still.firstElementChild, p = pad.getBoundingClientRect(), u = p.width / 4, up = WIDE.matches && art.morning.find(l => l.name === 'bruno').wide?.up || 0; return i && u ? [(i.getBoundingClientRect().right - p.left) / u - 2 - i.style.getPropertyValue('--x1'), up] : [0, 0]; }

export const opening = {
  front: false,
  // For somebody who comes back he is a still picture: nothing heavy is fetched for a strip they have seen.
  start({ table, first, still }) {
    $('opening').append(...scene(art.morning, 'morning', false)); if (!first) return; const awake = () => $('opening').classList.remove('soon');
    if (!lively(still)) { batch({ first }); return; }
    $('opening').classList.add('soon'); batch({ first }); const days = () => { const t = table(); return t && ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'].map(d => t.weekday(d)); };
    idle(async () => { him = await alive('opening', $('opening'), { visit: 'first', days, campus: stood(art.morning.find(l => l.name === 'campus' && !l.shadow)), hold: !table(), perch, failed: awake }); awake(); if (him && go) go(); });
  },
  change() { batch(); },
  // The batch code as an object. It takes the place of the typed one when it has arrived, and lands.
  code(code, still) {
    $('opening').classList.toggle('front', !code); // the open places are not things yet: he stands before them
    const l = art.codes?.[code]; if (code === shown) return; shown = code; document.querySelectorAll('.numeral').forEach(x => x.remove()); delete $('code').dataset.solid; if (!l) return;
    const i = put(l, 'morning numeral'), t = performance.now(); $('batch').append(i); i.here.then(() => { if (shown !== code) return; $('code').dataset.solid = ''; if (!still && performance.now() - t < 1200) i.classList.add('drop'); keep(); }, () => {});
  },
  onType,
  // His paper plane is folded from this week, so a new choice is printed on it again.
  print() { him?.batch?.(); },
  // The first time a batch is chosen: he was waiting for it. Then, when he has landed or it is clear that he will not fly, the question about the electives.
  // Whoever starts using the page before that is left alone: the button asks.
  fly() {
    const busy = new AbortController(), o = { passive: true, signal: busy.signal }; for (const e of ['pointerdown', 'wheel', 'keydown', 'touchmove']) addEventListener(e, () => busy.abort(), o);
    const live = $('opening').classList.contains('soon') || him;
    landed = live ? Promise.race([new Promise(ok => { go = () => { go = null; him?.batch?.(); him?.resume(); wait(1600).then(() => { down(); ok(); }); }; }), wait(6000)]) : wait(900); if (him) go?.();
    landed.then(() => { if (!busy.signal.aborted && !isOpen() && missing().length) elective(missing()[0], { run: true }); busy.abort(); });
  },
  get landed() { return landed; },
};
