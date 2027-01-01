# Brings the rendered layers into this picture: trims each to what is there, makes it no bigger than the picture needs, and writes where
# each one stands to layers.js, in the sets' own units (1 = Bruno, 0 = the ground or the ledge).
#   python3 prints/campus/pack.py <folder with layout.json> [<numerals folder> <numerals.json>] [--out prints/campus]
import sys, json, os
from PIL import Image
a = sys.argv[1:]; out = a[a.index('--out') + 1] if '--out' in a else os.path.dirname(os.path.abspath(__file__)); a = [x for i, x in enumerate(a) if x != '--out' and (i == 0 or a[i - 1] != '--out')]
os.makedirs(out + '/art', exist_ok=True); src = a[0]; layout = json.load(open(src + '/layout.json')); total = 0; LAYERS = {}
# pixels for one unit, at the largest size either picture shows it: 1680 wide for 390 points, 2880 wide for 1440
NEED = {'morning': 480, 'terrace': 420, 'code': 500}; BIG = {('morning', 'sun'): 800}
def save(im, box, name, need):
    global total; x0, z0, x1, z1 = box; u = im.width / (x1 - x0)
    if name.endswith('-shadow'): im.putalpha(im.getchannel('A').point(lambda v: max(0, round((v - 4) * 255 / 251))))  # the last trace of a shadow would end in a straight edge
    l, t, r, b = im.getchannel('A').point(lambda v: 255 if v > 2 else 0).getbbox(); im = im.crop((l, t, r, b)); box = [x0 + l / u, z1 - b / u, x0 + r / u, z1 - t / u]
    k = min(1, need / u); soft = name.endswith('-shadow'); k *= .5 if soft else 1; im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    f = f'{out}/art/{name}.webp'; im.save(f, 'WEBP', quality=78 if soft else 90, alpha_quality=90 if soft else 100, method=6, exact=False); total += os.path.getsize(f); return [round(v, 4) for v in box]
for s in ('morning', 'terrace'):
    LAYERS[s] = {}
    for l in layout[s]['layers']: LAYERS[s][l['name']] = save(Image.open(os.path.join(src, l['src'])).convert('RGBA'), l['box'], f"{s}-{l['name']}", BIG.get((s, l['name']), NEED[s]))
LAYERS['code'] = {}
if len(a) > 2:
    for k, c in json.load(open(a[2])).items():
        if len(k) < 4: continue  # single numerals are for the page
        LAYERS['code'][k] = dict(box=save(Image.open(f'{a[1]}/{k}.png').convert('RGBA'), c['box'], k, NEED['code']), left=c['left'], width=c['width'])
open(out + '/layers.js', 'w').write('// Made by pack.py. Where each layer stands: [left, bottom, right, top] in units of one Bruno.\nexport default ' + json.dumps(LAYERS, separators=(',', ':')) + ';\n'); print(f'{total / 1e6:.2f} MB of pictures')
