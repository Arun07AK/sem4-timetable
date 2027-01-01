// What stands in the frame while the picture is being drawn: the same page with this week's own tiles and no words yet.
// Measured like the picture (390 points wide), so the words arrive in the tiles that are already there.
import { LIGHT } from './week/tokens.js';
import { lit, space } from './week/view.js';
import art from './world.json';

// The scene on top stands where the picture has it (prints/campus/scene.js): left, top, width and height in points. These layers are on the page already.
const SCENE = { sun: [267, 5.5, 84, 83], campus: [170, 43.2, 166, 72.4] }, BRUNO = [194, 110, 96.3]; // he comes from the stage: x and y of 0, 0, points to a unit
export function sketch(week, [W, H]) {
  const h = H / (W / 390), n = week.days.length, rows = (week.to - week.from) / 50, left = 48, gap = space(378 - left), w = (378 - left) / n, top = 165, row = (h - 116 - top) / rows, pc = (v, of) => `${(v / of * 100).toFixed(2)}%`;
  const box = (x, y, a, b, css, r = 10.5) => `<i style="left:${pc(x, 390)};top:${pc(y, h)};width:${pc(a, 390)};height:${pc(b, h)};border-radius:${pc(r, a)}/${pc(r, b)};${css}"></i>`;
  const stop = ([t, c]) => `${c} ${pc(126 + t * (h - 243), h)}`; let out = '';
  const pic = ({ src, box: [a, b, c, d] }, [x, y, u]) => `<img src="${src}" alt="" style="left:${pc(x + a * u, 390)};top:${pc(y - d * u, h)};width:${pc((c - a) * u, 390)};height:${pc((d - b) * u, h)}">`, code = art.codes?.[week.section];
  for (const l of art.morning) if (!l.shadow) { const s = SCENE[l.name]; out += s ? pic({ src: l.src, box: [0, -s[3], s[2], 0] }, [s[0], s[1], 1]) : l.name === 'bruno' ? (code ? pic(code, [221, 113, 111.5]) : '') + pic(l, BRUNO) : ''; }
  week.days.forEach((d, i) => {
    out += box(left + i * w + gap / 2, 126, w - gap, 26, 'background:var(--lit)');
    for (const b of d.blocks) { const a = (b.start - week.from) / 50, z = (b.end - week.from) / 50; out += box(left + i * w + gap / 2, top + a * row + gap / 2, w - gap, (z - a) * row - gap, `${lit(b.lab ? 'dark' : 'pale', (a + z) / 2 / rows)};background:var(--face);box-shadow:0 .6px 1.6px #6049362e`); }
  });
  return `<span class="sketch" aria-hidden="true" style="background:linear-gradient(${LIGHT.page.map(stop)})">${out}</span>`;
}
