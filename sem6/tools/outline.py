#!/usr/bin/env python3
"""Turns a font into outlines that prints/core/type.js can draw.

  outline.py Font.ttf out.json [--axes wght=650,wdth=80,opsz=40] [--features tnum,ss01] [--chars "ABC..."]

Without --chars it takes everything a timetable can need: letters, digits, punctuation, dashes, quotes, arrows if the font has them.
Kerning is measured with HarfBuzz after the axes and features are applied, so what you see is what the type designer meant."""
import argparse, json, io
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
import uharfbuzz as hb
p = argparse.ArgumentParser(); p.add_argument('src'); p.add_argument('out'); p.add_argument('--axes', default=''); p.add_argument('--features', default=''); p.add_argument('--chars', default='')
a = p.parse_args()
font = TTFont(a.src)
if 'fvar' in font:
    want = {k: float(v) for k, v in (x.split('=') for x in a.axes.split(',') if x)}
    for ax in font['fvar'].axes: want.setdefault(ax.axisTag, ax.defaultValue)
    font = instancer.instantiateVariableFont(font, want)
buf = io.BytesIO(); font.flavor = None; font.save(buf); data = buf.getvalue()
chars = a.chars or 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,:;!?&-–—/()+’‘“”\'"%#@×→←↑↓°'
cmap = font.getBestCmap(); chars = [c for c in dict.fromkeys(chars) if ord(c) in cmap]
face = hb.Face(data); hf = hb.Font(face); feats = {f: True for f in a.features.split(',') if f}; feats['liga'] = False; feats['clig'] = False
def shape(s):
    b = hb.Buffer(); b.add_str(s); b.guess_segment_properties(); hb.shape(hf, b, feats); return b.glyph_infos, b.glyph_positions
gs = font.getGlyphSet(); order = font.getGlyphOrder(); out = {}
adv = {}
for c in chars:
    inf, pos = shape(c); name = order[inf[0].codepoint]; pen = SVGPathPen(gs, ntos=lambda v: ('%.1f' % v).rstrip('0').rstrip('.')); gs[name].draw(pen); bp = BoundsPen(gs); gs[name].draw(bp)
    adv[c] = pos[0].x_advance; out[c] = [adv[c], pen.getCommands(), [round(v) for v in bp.bounds] if bp.bounds else None]
kern = {}
for x in chars:
    for y in chars:
        inf, pos = shape(x + y)
        if len(pos) != 2: continue
        d = pos[0].x_advance - adv[x] + pos[1].x_offset
        if d: kern[x + y] = d
os2 = font['OS/2']; upm = font['head'].unitsPerEm
cap = out['H'][2][3] if 'H' in out else getattr(os2, 'sCapHeight', int(upm * .7)); xh = out['x'][2][3] if 'x' in out else getattr(os2, 'sxHeight', int(upm * .5))
json.dump({'name': font['name'].getDebugName(1), 'axes': a.axes, 'upm': upm, 'asc': font['hhea'].ascent, 'desc': font['hhea'].descent, 'cap': cap, 'xh': xh, 'g': out, 'k': kern}, open(a.out, 'w'), ensure_ascii=False, separators=(',', ':'))
import os; print(f"{a.out}: {len(out)} letters, {len(kern)} kerning pairs, {os.path.getsize(a.out) // 1024} KB")
