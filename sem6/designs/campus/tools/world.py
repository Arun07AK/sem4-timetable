"""Takes the set builder's layers (a folder with layout.json) and makes what the page loads: public/world/*.webp and world.json.
    python world.py <folder of the set builder> <folder written by still.mjs>
That one command is the whole swap when new layers arrive. New Bruno: node still.mjs <folder> first.
Bruno comes from the living stage (still.mjs), so nothing jumps when he wakes up.
Shadows are soft, so they are kept small, but their transparency is not squeezed: that shows as steps, like the lines on a map. The terrace is made twice: once for phones, once for large screens."""
import hashlib, io, json, os, sys, glob
import numpy as np
from PIL import Image, ImageFilter

here = os.path.dirname(os.path.abspath(__file__)) + '/..'; src = sys.argv[1].rstrip('/'); out = here + '/public/world'
L = json.load(open(src + '/layout.json')); N = L.get('numerals', {})
total, files = {}, {}


def put(im, name, ppu, want, q, soft=90):
    k = min(1, want / ppu); im = im if k == 1 else im.convert('RGBa').resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS).convert('RGBA')
    f = io.BytesIO(); im.save(f, 'webp', quality=q, method=6, alpha_quality=soft); files[name] = f.getvalue(); total[name] = len(files[name]); return f'world/{name}.webp?v={hashlib.sha1(files[name]).hexdigest()[:8]}'


# How the page stages the morning: the campus and its sun together, (size, move right). The left edge stays. On a phone there is clear air after the
# widest code and the sun is whole, on a wide screen the building ends before the hours begin.
STAND = {'phone': (1.06, .19), 'wide': (.9, .12)}
if os.environ.get('STAND'): STAND = json.loads(os.environ['STAND']) # to try another place


def stand(d, left):
    a, b, c, e = d['box']; f = lambda s: [round(v, 4) for v in ((a - left) * s[0] + left + s[1], b * s[0], (c - left) * s[0] + left + s[1], e * s[0])]
    return {**d, 'box': f(STAND['phone']), 'wide': {'box': f(STAND['wide'])}}


def bare(im, l, scene):
    """A shadow without the part its own object covers: nobody sees it, unless that object is late, and then it is a black hole."""
    o = next((x for x in L[scene]['layers'] if x['name'] == l['name'].replace('-shadow', '')), None)
    if not o: return im
    p = l['ppu']; x0, _, _, z1 = l['box']; a, b, c, d = o['box']; own = Image.open(f"{src}/{o['src']}").convert('RGBA').getchannel('A').resize((max(1, round((c - a) * p)), max(1, round((d - b) * p))), Image.LANCZOS)
    m = Image.new('L', im.size, 0); m.paste(own, (round((a - x0) * p), round((z1 - d) * p))); n = max(3, round(.012 * p) * 2 + 1); m = m.point(lambda v: 255 if v > 246 else 0).filter(ImageFilter.MinFilter(n)).filter(ImageFilter.GaussianBlur(n / 6))
    x = np.asarray(im).copy(); x[..., 3] = (x[..., 3] * (1 - np.asarray(m, float) / 255)).astype('u1')
    return Image.fromarray(x)


def layer(l, scene, big):
    im = Image.open(f"{src}/{l['src']}").convert('RGBA'); name = l['name'].replace('-shadow', ''); file = scene[0] + '-' + l['name']; ppu = l['ppu']; sh = l['shadow']
    if sh: im = bare(im, l, scene)
    d = dict(name=name, src=put(im, file, ppu, (150 if scene == 'morning' else 100) if sh else 300, 62 if sh else 80, 100 if sh else 90), box=[round(v, 4) for v in l['box']])
    if sh: d['shadow'] = 1
    elif big and ppu > 260: d['big'] = put(im, file + '-2', ppu, 460, 80)
    return d


def still(name, file, want, big=0):
    s = info[name]; im = Image.open(f'{stills}/{name}.png').convert('RGBA'); p = s['ppu']; x0, z0, _, z1 = s['frame']
    # the stage scatters its soft shadows in fine dots. Smooth them, and keep him and his edges out of the average
    x = np.asarray(im.convert('RGBa'), float); solid = im.getchannel('A').point(lambda v: 255 if v > 200 else 0).filter(ImageFilter.MaxFilter(5)); free = (np.asarray(solid) == 0).astype(float)
    r = p / 75; n = round(3 * r); g = np.exp(-np.arange(-n, n + 1) ** 2 / (2 * r * r)); g /= g.sum(); blur = lambda m: np.apply_along_axis(np.convolve, 1, np.apply_along_axis(np.convolve, 0, m, g, 'same'), g, 'same')
    n = np.maximum(blur(free), 1e-3); y = np.stack([blur(x[..., c] * free) / n for c in range(4)], -1); y = np.where(free[..., None] > 0, y * np.clip((y[..., 3:] - 3) / 5, 0, 1), x)
    im = Image.fromarray(np.clip(y + .5, 0, 255).astype('u1'), 'RGBa').convert('RGBA')
    if name == 'wide': # his shadow on the ground ends before the hours begin; opening.css does the same to the living one
        a = np.asarray(im).copy(); h, v = a.shape[:2]; X = x0 + np.arange(v) / p; Z = z1 - np.arange(h) / p; a[..., 3] = np.where(Z[:, None] < .28, a[..., 3] * np.clip((1.66 - X[None]) / .36, 0, 1), a[..., 3]); im = Image.fromarray(a)
    l, t, r, b = im.getchannel('A').point(lambda v: 255 if v > 3 else 0).getbbox(); im = im.crop((l, t, r, b))
    d = dict(src=put(im, file, p, want, 82), box=[round(v, 4) for v in (x0 + l / p, z1 - b / p, x0 + r / p, z1 - t / p)])
    if big: d['big'] = put(im, file + '-2', p, big, 82)
    return d


stills = sys.argv[2] if len(sys.argv) > 2 else None; info = json.load(open(stills + '/still.json')) if stills else {}
keep = lambda s: [l for l in L[s]['layers'] if l['name'] != 'light' and not (stills and l['name'].startswith('bruno'))] # the streaks of sun are drawn in terrace.css
left = next(l['box'][0] for l in L['morning']['layers'] if l['name'] == 'campus')
w = {'morning': [stand(layer(l, 'morning', False), left) for l in keep('morning')], 'terrace': [layer(l, 'terrace', True) for l in keep('terrace')], 'codes': {}}
if stills: w['morning'].append(dict(name='bruno', **still('opening', 'm-bruno', 300), wide=dict(**still('wide', 'm-bruno-wide', 300), up=info['wide']['up']))); w['terrace'].append(dict(name='bruno', **still('terrace', 't-bruno', 300, 500)))
for code, n in N.items():
    f = f"{src}/{n.get('src', 'numerals/' + code + '.png')}"
    if code.startswith('3Q') and os.path.exists(f): w['codes'][code] = dict(src=put(Image.open(f).convert('RGBA'), code, n.get('ppu', 300), 300, 80), box=n['box'])
os.makedirs(out, exist_ok=True); [os.remove(f) for f in glob.glob(out + '/*')] # only now, when everything worked
for k, v in files.items(): open(f'{out}/{k}.webp', 'wb').write(v)
json.dump(w, open(here + '/world.json', 'w'), separators=(',', ':'))
grain = src + '/../out/terrace/grain.webp'; os.path.exists(grain) and open(here + '/grain.webp', 'wb').write(open(grain, 'rb').read()) # the plaster, a tile for terrace.css
print('opening %.0f KB with one code, terrace %.0f KB, all %.0f KB, codes %s' % ((sum(v for k, v in total.items() if k[:2] == 'm-' and 'wide' not in k) + max([v for k, v in total.items() if k[:2] == '3Q'] or [0])) / 1024, sum(v for k, v in total.items() if k[:2] == 't-' and not k.endswith('-2')) / 1024, sum(total.values()) / 1024, ' '.join(w['codes'])))
