// The first second. On an ordinary visit he already has the card up when you come in, so the answer is there on the
// first frame. All he does is notice you, once, in the way that fits the hour. On the first visit ever he sits
// down on the whole semester.
import { buzz } from '../../core/app.js';
import { after } from '../../core/motion.js';
import { C, V, L, act, unact, flags, regrip } from './stage.js';

const EYES = { duration: 190 }, HEAD = { duration: 420, bounce: .05 }, SLOW = { duration: 300, bounce: 0 };
const from = o => { for (const k in o) (V[k] || C[k]).set(o[k]); };
const blink = at => { act({ eye: 0 }, { duration: 55 }, at); unact(['eye'], { duration: 110 }, at + 95); };

// What he does when he notices you, by what is going on. Each is one gesture.
const NOTICE = {
  // in class: he was looking along the line, at somebody else
  hold() { from({ fx: -13, tilt: (flags.pose.tilt || 0) - 3.5 }); unact(['fx'], EYES, 70); unact(['tilt'], HEAD, 130); C.y.set(C.y.target + 3 * L.s); C.y.to(C.y.target - 3 * L.s, { duration: 380, bounce: .28, delay: 190 }); },
  // a long lab: half asleep behind the card. One eye first.
  doze() { const lid = flags.pose.lid || 0; from({ eye: 0, lid: 0, headY: (flags.pose.headY || 0) + 7, tilt: 9 }); act({ eye: 1 }, { duration: 90 }, 210); unact(['headY', 'tilt'], { duration: 340, bounce: .12 }, 220); act({ lid }, EYES, 300); },
  // time to spare: chin on his arms, looking at nothing. Only the eyes come round.
  lean() { from({ fx: -12, fy: 2 }); unact(['fx', 'fy'], { duration: 220 }, 80); act({ brow: 2.4 }, { duration: 120 }, 190); unact(['brow'], { duration: 220 }, 440); },
  // ten past seven: a slow blink is all you get
  wake() { from({ eye: 0, lid: 0, headY: 5 }); act({ eye: .9 }, { duration: 200 }, 240); act({ lid: 1.15 }, EYES, 280); unact(['headY'], SLOW, 200); },
  // asleep: he breathes, and stays asleep
  sleep() { from({ headY: (flags.pose.headY || 0) + 1.5 }); unact(['headY'], { duration: 560 }, 40); },
  // done: the hands come up empty
  empty() { from({ brow: 0, tilt: 0 }); const h = flags.hands; flags.from = { left: low(-1), right: low(1) }; C.hands.set(0).to(1, { duration: 380, bounce: .2, delay: 60 }); unact(['tilt'], HEAD, 150); act({ brow: 2.5 }, EYES, 260); },
  // tests: the beanie looks over the top, and goes back down
  hide() { from({ headY: 0 }); act({ headY: -17, torso: 112 }, { duration: 200, bounce: 0 }, 40); unact(['headY', 'torso'], { duration: 220, bounce: 0 }, 320); },
  // before the semester, sitting on all of it: he swings his feet once
  pile() { from({ lfx: -30, rfx: 18, fx: -10 }); act({ lfx: -18, rfx: 30 }, { duration: 320 }, 40); unact(['lfx', 'rfx'], { duration: 300, bounce: .1 }, 270); unact(['fx'], EYES, 140); },
  // you were away for days
  away() { from({ fx: -12 }); unact(['fx'], EYES, 90); act({ brow: 5, browTilt: -1 }, { duration: 240 }, 260); unact(['brow', 'browTilt'], SLOW, 900); },
  gone() {},
};
const low = d => ({ x: L.x + d * 70 * L.s, y: C.y.target + 30, deg: d * 8, grip: 'open', layer: 'back' });

export function play(visit, desc, { away = 0 } = {}) {
  if (visit === 'first') return firstTime(desc);
  const S = desc.S, kind = away >= 3 && !['sleep', 'gone', 'hide', 'lie'].includes(desc.pose) ? 'away' : desc.pose === 'hold' && S.current?.lab && S.progress > .5 ? 'doze' : { lie: 'sleep', holi: 'lean' }[desc.pose] || desc.pose;
  (NOTICE[kind] || NOTICE.hold)();
}
// He drops down on to the heap with the card in front of him, and the beanie gets there a moment after he does.
function firstTime(desc) {
  const drop = Math.min(64, L.vh * .08);
  from({ hop: drop, hat: drop, line: .02, fy: 3, lfx: (flags.pose.lfx ?? -19) + 5, rfx: (flags.pose.rfx ?? 19) - 5 });
  C.line.to(1, { duration: 520, bounce: 0 });
  C.hop.to(0, { duration: 400, bounce: .26, delay: 50 }); unact(['lfx', 'rfx'], { duration: 420, bounce: .3 }, 200);
  V.hat.to(drop + 20, { duration: 420, bounce: 0, delay: 40 }); V.hat.to(-1, { duration: 360, bounce: 0, delay: 400 });
  act({ fy: -6 }, { duration: 150 }, 290); // he looks up for it
  const y = flags.pose.headY || 0; V.headY.to(y + 6, { duration: 80, delay: 640 }); V.headY.to(y, { duration: 460, bounce: .3, delay: 730 });
  act({ eye: 0 }, { duration: 50 }, 640); unact(['eye'], { duration: 110 }, 800); unact(['fy'], EYES, 800);
  act({ brow: 2.4 }, EYES, 880); unact(['brow'], SLOW, 1200);
}
