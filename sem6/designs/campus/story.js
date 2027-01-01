// Where the student is. There is one door between choosing and the week, and everybody goes through it.
//
//   opening   somebody has to choose, and the opening stands in front. The week lies under it, finished, painted and in its final place:
//             it can be measured, but it is not seen and not reached.
//   way       one movement leads from there to the week.
//   week      the page, just as somebody finds it who comes back.
//
// The movement may animate, restyle and cover what it likes. Whatever ends it (its own end, a finger, a key, a scroll, another app,
// a turned phone, a fault, or the clock), the same few lines run, once: everything it has touched in the page is put back to what it
// was before the movement began, and that is the finished week. So there is nothing a movement can leave behind half done.
// (Style and class belong to the movement. What the page itself still receives meanwhile, like a picture, is marked with `hidden` or data attributes.)
const root = document.documentElement, page = document.getElementById('page');
let finish = null;
const put = (e, name, was) => { if (e.getAttribute(name) !== was) was === null ? e.removeAttribute(name) : e.setAttribute(name, was); };

export const place = () => root.dataset.place;
export const end = why => finish?.(why); // straight to the week, from wherever the movement is

export function open() { end('again'); root.dataset.place = 'opening'; page.inert = true; scrollTo(0, 0); }

// play(signal): the movement, a promise. When signal aborts it is over: stop timers and springs, remove what was added. Resolves to the reason it ended.
export function way(play, most = 2500) {
  root.dataset.place = 'way'; // it stays out of reach until the end, so the tap that ends the movement opens nothing
  const before = [page, ...page.querySelectorAll('*')].map(e => [e, e.getAttribute('style'), e.getAttribute('class')]), stop = new AbortController(), { signal } = stop;
  return new Promise(ok => {
    finish = why => {
      finish = null; clearTimeout(clock); stop.abort(why); for (const a of page.getAnimations({ subtree: true })) a.cancel();
      for (const [e, style, cls] of before) { put(e, 'style', style); put(e, 'class', cls); }
      page.inert = false; scrollTo(0, 0); root.dataset.place = 'week'; ok(why);
    };
    const mine = finish, over = why => { if (finish === mine) mine(why); }, clock = setTimeout(over, most, 'late'), o = { capture: true, passive: true, signal };
    for (const e of ['pointerdown', 'touchstart', 'wheel']) addEventListener(e, () => over('touched'), o);
    addEventListener('keydown', e => { if (!e.repeat) over('key'); }, o); addEventListener('resize', () => over('turned'), o); addEventListener('pagehide', () => over('left'), o);
    document.addEventListener('visibilitychange', () => { if (document.hidden) over('left'); }, o);
    Promise.resolve(signal).then(play).then(() => over('done'), () => over('failed'));
  });
}
