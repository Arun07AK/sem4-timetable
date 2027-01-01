// The week as a picture to send: the same furrows, the same blades, drawn on a canvas at story size.
import { TERM, isoOf, mondayOf, formatDate, shareCanvas } from '../../core/app.js';
import { Stand, pair, flat, ROW, MOST } from './field.js';
import { light, css, TEXT } from './light.js';
import * as views from './views.js';
import { measure } from './words.js';
export async function draw({ table, t, week }) {
  const W = 1080, H = 1920, c = document.createElement('canvas'), g = c.getContext('2d'), S = 2.6; c.width = W; c.height = H; await document.fonts.ready;
  const w = W / S, h = H / S, tone = light(700), L = { ...views.frame({ W: w, H: h }), W: w, H: h, k: 1.06 }, st = new Stand(2600), words = [], list = table.week(week).filter(d => d.blocks.length || !/Sat|Sun/.test(formatDate(d.iso, { weekday: 'short' }))), today = isoOf(t);
  views.grid(st, words, L, { measure }, list, { top: 172, base: h - 98, now: -1e6, today: null, rooms: true });
  const data = new Float32Array(MOST * ROW), n = pair(null, st, data); g.fillStyle = css(tone.ground); g.fillRect(0, 0, W, H); g.scale(S, S); flat(g, data, n, 1, -1e6, 0, [0, 0, 1, 0], tone);
  const say = (s, x, y, size, wt = 450, f = 'Y', al = 'left') => { g.font = `${wt} ${size}px ${f}`; g.textAlign = al; g.fillText(s, x, y); }; g.fillStyle = TEXT;
  const M = 24, a = list[0].iso, z = list.at(-1).iso; say(table.who.section, M - 2, 158, 132, 380, 'I'); say(TERM.name, M, 42, 17); if (TERM.sample) say(TERM.sample.short, w - M, 42, 17, 450, 'Y', 'right');
  say(`${formatDate(a, { day: 'numeric', month: 'short' })} to ${formatDate(z, { day: 'numeric', month: 'short' })}`, w - M, 158, 17, 450, 'Y', 'right');
  for (const q of words) { let x = q.x; for (const [s, wt] of q.parts) { say(s, x, q.y, q.s, wt, q.f); x += measure([[s, wt]], q.s, q.f) + q.s * .62; } }
  const el = table.semester().filter(s => s.iso >= a && s.iso <= z).length; say(`${el} classes`, M, h - 34, 17); say(views.swapIn(list), w - M, h - 34, 17, 450, 'Y', 'right'); return c;
}
export async function send({ table, t, iso }) { const week = mondayOf(iso), c = await draw({ table, t, week }); return shareCanvas(c, `${table.who.section}-week.png`, `${table.who.section}, ${TERM.name}`); }
if (typeof window === 'object') window.__picture = draw;
