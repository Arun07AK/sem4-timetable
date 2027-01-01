// The yardstick, not a candidate: the conventional grid, set decently. Every design is compared with this one.
export default {
  id: 'plain', name: 'Plain', line: 'The ordinary grid, as a yardstick.', sizes: { phone: [1290, 2796], wide: [2880, 1800] }, editions: [{ id: 'light', name: 'Light', tone: '#ffffff' }],
  type: { r: 'type/sofia-500.json', b: 'type/sofia-800.json' },
  draw(g, week, { W, H, type: { r, b } }) {
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); const wide = W > H, k = wide ? 1.1 : 1, m = 60, top = 330, left = 190, n = week.days.length, cw = (W - m - left) / n, ch = (H - top - 90) / week.slots.length, ink = '#111';
    b.text(g, `${week.section}, ${week.term}`, m, 180, 90 * k, { fill: ink }); r.text(g, week.sample, W - m, 180, 46, { fill: '#555', align: 'right' });
    week.days.forEach((d, i) => b.text(g, d.short, left + cw * i + cw / 2, top - 36, 52, { fill: ink, align: 'center' })); week.slots.forEach((s, i) => r.text(g, s.text, left - 24, top + ch * i + 46, 44, { fill: ink, align: 'right' }));
    g.strokeStyle = '#999'; g.lineWidth = 2; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(left + cw * i, top); g.lineTo(left + cw * i, H - 90); g.stroke(); } for (let i = 0; i <= week.slots.length; i++) { g.beginPath(); g.moveTo(left, top + ch * i); g.lineTo(W - m, top + ch * i); g.stroke(); }
    week.days.forEach((d, i) => d.blocks.forEach(c => { const x = left + cw * i, y = top + (c.start - week.from) / 50 * ch, h = c.mins / 50 * ch; g.fillStyle = c.lab ? '#dfe8f5' : '#f2f2f2'; g.fillRect(x + 1, y + 1, cw - 2, h - 2); const t = W > H ? c.short : c.tiny, q = b.fit(t, cw - 24, 62); b.text(g, t, x + cw / 2, y + (wide ? 60 : 74), q, { fill: ink, align: 'center' }); const o = `${c.room || 'No room yet'}${c.lab ? ' lab' : ''}`; r.text(g, o, x + cw / 2, y + (wide ? 106 : 132), r.fit(o, cw - 20, 46), { fill: ink, align: 'center' }); }));
  },
};
