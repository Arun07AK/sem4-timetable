// The strip of light. Everything the sun will write on one day hangs on one long strip: a room number for every
// class, an open window for every free hour. The strip only ever moves down. A class starts with its number standing
// on the sill and ends with it sunk out of sight, so the light that is left is the time that is left.
//
// One number, S (pixels along the strip), says where the day has got to. Time follows from it and it follows from
// time, so a finger, a spring and the clock can all move the same thing.
import { momentOf } from '../../core/app.js';
import { sunAt } from './sky.js';

export const EARLY = 15;  // minutes before a class that its room number comes in
const FLOAT = 12;         // how far above the sill it waits
const wordOf = b => (b.undecided ? 'Choose' : b.room || b.tiny);

export const sunset = iso => { let a = 15 * 60, b = 21 * 60; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (sunAt(momentOf(iso, m)).alt > 0) a = m; else b = m; } return (a + b) / 2; };

// size: { cap(word), pane, gap } in pixels. Returns the items of the day with their place on the strip.
export function stripOf(day, size) {
  const items = [], bs = day.blocks, dusk = sunset(day.iso);
  const word = (b, from) => { const c = size.cap(wordOf(b)); items.push({ kind: 'word', word: wordOf(b), block: b, height: c, knots: [[from, -FLOAT], [b.start, 0], [b.end, c]] }); };
  const open = (kind, from, to, low = size.pane) => items.push({ kind: 'pane', role: kind, height: size.pane, knots: [[from, 0], [to, low]] });
  if (bs.length) {
    word(bs[0], 0);
    bs.forEach((b, i) => {
      const next = bs[i + 1];
      if (!next) open('done', b.end, Math.max(b.end + 60, dusk));
      else if (next.start - b.end > EARLY) { open('free', b.end, next.start - EARLY); word(next, next.start - EARLY); }
      else word(next, b.end);
    });
  } else open('off', 9 * 60, dusk, size.pane * .8);
  let at = 0;
  for (const it of items) { const o = it.knots.map(k => k[1]); it.base = at; it.first = o[0]; it.span = o.at(-1) - o[0]; at += it.span + size.gap; }
  const along = (ks, m) => { // the piecewise line through the knots, flat outside them
    if (m <= ks[0][0]) return ks[0][1]; for (let i = 1; i < ks.length; i++) if (m <= ks[i][0]) { const [a, x] = ks[i - 1], [b, y] = ks[i]; return b === a ? y : x + (y - x) * (m - a) / (b - a); } return ks.at(-1)[1];
  };
  const back = (ks, o) => { if (o <= ks[0][1]) return ks[0][0]; for (let i = 1; i < ks.length; i++) if (o <= ks[i][1]) { const [a, x] = ks[i - 1], [b, y] = ks[i]; return y === x ? b : a + (b - a) * (o - x) / (y - x); } return ks.at(-1)[0]; };
  const length = items.at(-1).base + items.at(-1).span;
  return {
    items, length,
    placeOf: minute => { let i = items.length - 1; while (i && minute < items[i].knots[0][0]) i--; const it = items[i]; return it.base + along(it.knots, minute) - it.first; },
    // Which item S lies on, how far its light has moved, and how far along the change to the next one is (0 to 1).
    read(s) {
      let i = items.length - 1; while (i && s < items[i].base) i--;
      const it = items[i], on = s - it.base, over = Math.max(0, on - it.span), change = i < items.length - 1 ? Math.min(1, over / size.gap) : 0;
      const minute = s < 0 ? it.knots[0][0] : back(it.knots, it.first + Math.min(on, it.span));
      return { i, item: it, offset: it.first + on, change, next: change > 0 ? items[i + 1] : null, nextOffset: change > 0 ? items[i + 1].first - (1 - change) * size.gap : 0, minute };
    },
    itemOf: block => items.find(x => x.block === block),
    standing: it => it.base + (it.kind === 'word' ? FLOAT : 0),
  };
}
