"""Stacks the finished WebP files the way a browser does, to see what the page will see.  python stack.py morning|terrace <px per unit> out.png [@2x] [x0,z0,x1,z1]"""
import json, sys
from PIL import Image
import layout as L
kind, ppu, dst = sys.argv[1], float(sys.argv[2]), sys.argv[3]; big = '@2x' in sys.argv; J = json.load(open(L.SCRATCH + '/out/layout.json')); w = [a for a in sys.argv[4:] if ',' in a]
x0, z0, x1, z1 = map(float, w[0].split(',')) if w else L.__dict__[kind.upper()]
g = Image.new('RGB', (round((x1 - x0) * ppu), round((z1 - z0) * ppu)), L.PAGE if kind == 'morning' else L.PEACH); rows = J[kind]['layers']
if kind == 'terrace':
    import compose, numpy as np; g = Image.fromarray((np.clip(compose.ground(np.asarray(g) / 255., (x0, z0, x1, z1), ppu), 0, 1) * 255 + .5).astype(np.uint8))
g = g.convert('RGBA')
for l in rows:
    a = l['box']; im = Image.open('%s/out/%s' % (L.SCRATCH, l['big']['src'] if big and 'big' in l else l['src'])).convert('RGBA'); l0, t0, r0, b0 = round((a[0] - x0) * ppu), round((z1 - a[3]) * ppu), round((a[2] - x0) * ppu), round((z1 - a[1]) * ppu)
    f = Image.new('RGBA', g.size); f.paste(im.resize((r0 - l0, b0 - t0), Image.LANCZOS), (l0, t0)); g = Image.alpha_composite(g, f)
g.convert('RGB').save(dst)
