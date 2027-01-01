"""Takes the set builder's layers (a folder with layout.json) and makes what the page loads: public/world/*.webp and world.json.
    python world.py <folder> [numerals.json] [folder written by still.mjs]
Bruno comes from the living stage (still.mjs), so nothing jumps when he wakes up.
Shadows are soft, so they are kept small. The terrace is made twice: once for phones, once for large screens."""
import io, json, os, sys, glob
import numpy as np
from PIL import Image, ImageFilter

here = os.path.dirname(os.path.abspath(__file__)) + '/..'; src = sys.argv[1].rstrip('/'); out = here + '/public/world'
L = json.load(open(src + '/layout.json')); N = L.get('numerals') or (json.load(open(sys.argv[2])) if len(sys.argv) > 2 else {})
total, files = {}, {}


def put(im, name, ppu, want, q):
    k = min(1, want / ppu); im = im if k == 1 else im.convert('RGBa').resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS).convert('RGBA')
    f = io.BytesIO(); im.save(f, 'webp', quality=q, method=6, alpha_quality=90); files[name] = f.getvalue(); total[name] = len(files[name]); return f'world/{name}.webp'


def layer(l, scene, big):
    im = Image.open(f"{src}/{l['src']}").convert('RGBA'); name = l['name'].replace('-shadow', ''); file = scene[0] + '-' + l['name']; ppu = l['ppu']; sh = l['shadow']
    d = dict(name=name, src=put(im, file, ppu, (150 if scene == 'morning' else 100) if sh else 300 if scene == 'morning' else 210, 62 if sh else 80), box=[round(v, 4) for v in l['box']])
    if sh: d['shadow'] = 1
    elif big and ppu > 260: d['big'] = put(im, file + '-2', ppu, 420, 80)
    return d


def still(name, file, want, big=0):
    s = info[name]; im = Image.open(f'{stills}/{name}.png').convert('RGBA'); p = s['ppu']; x0, z0, _, z1 = s['frame']
    # the stage scatters its soft shadows in fine dots. Smooth them, and keep him and his edges out of the average
    x = np.asarray(im.convert('RGBa'), float); solid = im.getchannel('A').point(lambda v: 255 if v > 200 else 0).filter(ImageFilter.MaxFilter(5)); free = (np.asarray(solid) == 0).astype(float)
    g = np.exp(-np.arange(-12, 13) ** 2 / 32.); g /= g.sum(); blur = lambda m: np.apply_along_axis(np.convolve, 1, np.apply_along_axis(np.convolve, 0, m, g, 'same'), g, 'same')
    n = np.maximum(blur(free), 1e-3); y = np.stack([blur(x[..., c] * free) / n for c in range(4)], -1); y = np.where(free[..., None] > 0, y * np.clip((y[..., 3:] - 3) / 5, 0, 1), x)
    im = Image.fromarray(np.clip(y + .5, 0, 255).astype('u1'), 'RGBa').convert('RGBA')
    l, t, r, b = im.getchannel('A').point(lambda v: 255 if v > 3 else 0).getbbox(); im = im.crop((l, t, r, b))
    d = dict(src=put(im, file, p, want, 78), box=[round(v, 4) for v in (x0 + l / p, z1 - b / p, x0 + r / p, z1 - t / p)])
    if big: d['big'] = put(im, file + '-2', p, big, 82)
    return d


stills = sys.argv[3] if len(sys.argv) > 3 else None; info = json.load(open(stills + '/still.json')) if stills else {}
keep = lambda s: [l for l in L[s]['layers'] if not (stills and l['name'].startswith('bruno'))]
w = {'morning': [layer(l, 'morning', False) for l in keep('morning')], 'terrace': [layer(l, 'terrace', True) for l in keep('terrace')], 'codes': {}}
if stills: w['morning'].append(dict(name='bruno', **still('opening', 'm-bruno', 300), wide=dict(**still('wide', 'm-bruno-wide', 300), up=info['wide']['up']))); w['terrace'].append(dict(name='bruno', **still('terrace', 't-bruno', 210, 300)))
for code, n in N.items():
    f = f"{src}/{n.get('src', 'numerals/' + code + '.png')}"
    if code.startswith('3Q') and os.path.exists(f): w['codes'][code] = dict(src=put(Image.open(f).convert('RGBA'), code, n.get('ppu', 300), 300, 72), box=n['box'])
os.makedirs(out, exist_ok=True); [os.remove(f) for f in glob.glob(out + '/*')] # only now, when everything worked
for k, v in files.items(): open(f'{out}/{k}.webp', 'wb').write(v)
json.dump(w, open(here + '/world.json', 'w'), separators=(',', ':'))
print('opening %.0f KB with one code, terrace %.0f KB, all %.0f KB, codes %s' % ((sum(v for k, v in total.items() if k[:2] == 'm-' and 'wide' not in k) + max([v for k, v in total.items() if k[:2] == '3Q'] or [0])) / 1024, sum(v for k, v in total.items() if k[:2] == 't-' and not k.endswith('-2')) / 1024, sum(total.values()) / 1024, ' '.join(w['codes'])))
