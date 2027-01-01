"""Has every layer at least the pixels it is drawn at in the two saved pictures? Reads the sizes from prints/campus/scene.js.
   python sharp.py            pixels for one unit: what the picture needs, what the big layer has, what the phone layer has"""
import json, os, re, sys
import numpy as np
from PIL import Image
import layout as L
SCENE = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../prints/campus/scene.js')).read()
J = json.load(open(L.SCRATCH + '/png/layout.json')); num = J.get('numerals', {})
part = lambda name: re.search(r'export function %s\(.*?\n}' % name, SCENE, re.S).group(0)
def seen(f):
    b = Image.open(f).getchannel('A').point(lambda v: 255 if v > 2 else 0).getbbox(); return b
worst = 9
for name, px in (('upright', 1680 / 390), ('across', 2880 / 1440)):
    t = part(name); u = {}
    lay = {k: {l['name'] + ('-shadow' if l.get('shadow') else '') if not l['name'].endswith('-shadow') else l['name']: l for l in J[k]['layers']} for k in ('morning', 'terrace')}
    def width(l): b = seen('%s/png/%s' % (L.SCRATCH, l['src'])); return (b[2] - b[0]) / l['ppu']
    u['terrace'] = float(re.search(r'terrace\(.*?u: ([\d.]+)', t).group(1)) * px
    u['code'] = float(re.search(r'width: ([\d.]+)', t).group(1)) / 1.615 * px
    m = re.search(r'sun: \[(.*?)\]', t); u['sun'] = float(m.group(1).split(',')[-1]) * 2 / width(lay['morning']['sun']) * px if m else 0
    c = re.search(r'campus: {.*?w: ([\d.]+)', t); u['campus'] = float(c.group(1)) / width(lay['morning']['campus']) * px if c else 0
    b = re.search(r'bruno: {.*?w: ([\d.]+), h: ([\d.]+)', t)
    if 'bruno' in lay['morning']: u['bruno'] = float(b.group(1)) / width(lay['morning']['bruno']) * px
    for k in lay:
        for n, l in lay[k].items():
            base = n.replace('-shadow', ''); need = u['terrace'] if k == 'terrace' else u.get(base, 0)
            if not need: continue
            im = Image.open('%s/png/%s' % (L.SCRATCH, l['src'])); have = im.width / (l['box'][2] - l['box'][0]); soft = n.endswith('-shadow'); ok = have >= need * (.5 if soft else 1); worst = min(worst, have / need * (2 if soft else 1)); print(f"{name:8} {k}/{n:14} needs {need:4.0f}  big {have:4.0f}  {'ok' if ok else 'TOO SOFT'}{'  (shadow, half is enough)' if soft else ''}")
    if num:
        have = min(Image.open('%s/png/%s' % (L.SCRATCH, v['src'])).width / (v['box'][2] - v['box'][0]) for v in num.values()); worst = min(worst, have / u['code']); print(f"{name:8} codes                  needs {u['code']:4.0f}  big {have:4.0f}  {'ok' if have >= u['code'] else 'TOO SOFT'}")
print(f'tightest: {worst:.2f} times what is needed')
