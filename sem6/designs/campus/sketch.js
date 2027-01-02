// What stands in the frame while the picture is being drawn: the same page with this week's own tiles and no words yet.
// Measured like the picture (390 points wide, plan() in prints/campus/print.js), so the words arrive in the tiles that are already there.
import { LIGHT, LEAN } from './week/tokens.js';
import { lit } from './week/view.js';

export function sketch(week, [W, H]) {
  const h = H / (W / 390), n = week.days.length, rows = (week.to - week.from) / 50, left = 50, gap = 4, top = 104, w = (378 - left + gap) / n, row = (800 - top) / rows, pc = (v, of) => `${(v / of * 100).toFixed(2)}%`;
  const box = (x, y, a, b, css, r = 9) => `<i style="left:${pc(x, 390)};top:${pc(y, h)};width:${pc(a, 390)};height:${pc(b, h)};border-radius:${pc(r, a)}/${pc(r, b)};${css}"></i>`;
  const stop = ([t, c]) => `${c} ${pc(74 + t * (845 - 74), h)}`; let out = '';
  week.days.forEach((d, i) => {
    out += box(left + i * w, top - 32, w - gap, 22, `background:${LEAN.key}`, 7.5);
    for (const b of d.blocks) { const a = (b.start - week.from) / 50, z = (b.end - week.from) / 50; out += box(left + i * w, top + a * row + gap / 2, w - gap, (z - a) * row - gap, `${lit(b.lab ? 'dark' : 'pale', (a + z) / 2 / rows)};background:var(--face);box-shadow:0 .6px 1.6px #6049362e`); }
  });
  return `<span class="sketch" aria-hidden="true" style="background:linear-gradient(${LIGHT.page.map(stop)})">${out}</span>`;
}
