// The end of the day, at the end of the page. Nothing of it is fetched before somebody scrolls near it, and he only wakes up when a good
// part of it is on screen: an edge of it at the foot of a computer's window is no reason to fetch him.
import { art, scene, alive, lively, idle, keep } from './scene.js';
import { come } from './twice.js';

const $ = id => document.getElementById(id);
let quiet = false; const once = (el, rootMargin, fn) => { const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { o.disconnect(); fn(); } }, { rootMargin }); o.observe(el); };

export const terrace = {
  // ahead(): what should be finished before the 3D takes the processor
  start({ still, ahead }) {
    if (!art.terrace) return;
    idle(() => once($('terrace'), '160px', () => {
      $('sunset').append(...scene(art.terrace, 'evening', quiet || undefined)); keep();
      if (lively(still)) once($('terrace'), '0px 0px -120px', () => idle(async () => { await ahead?.(); alive('terrace', $('sunset'), { frame: [-1.9, -.6, 2.7] }); }));
    }));
  },
  // A week without classes gives him the room, so his picture is needed larger.
  rest(on) { quiet = on; const i = document.querySelector('.evening[data-name=bruno]'); if (!on || !i?.dataset.big || i.src.endsWith(i.dataset.big)) return; const small = i.src; i.src = i.dataset.big; come(i).catch(() => { i.src = small; }); },
};
