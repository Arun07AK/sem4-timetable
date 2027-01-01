"""Is every terrace layer sharp enough for the page? Reads what the page loads (designs/campus/world.json and its files) and my masters.
   python sharp.py            pixels for one unit: what each screen needs, what the page serves there, what the master could give

The saved picture has no scenes any more, so only the page counts. How large the page draws one unit is set in designs/campus/terrace.css (--u),
which file it takes in designs/campus/scene.js (`large`). Both rules are repeated here; change them here when they change there."""
import json, os
from PIL import Image
import layout as L

PAGE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../designs/campus/'); ART = json.load(open(PAGE + 'world.json')); MINE = {l['name']: l for l in json.load(open(L.SCRATCH + '/png/layout.json'))['terrace']['layers']}
SCREENS = dict(phone=(390, 844, 3), large_phone=(430, 932, 3), tablet=(820, 1180, 2), laptop=(1440, 900, 2), desktop=(1920, 1080, 1), dense_desktop=(1920, 1080, 2))


def unit(w, h):
    if w >= 1000 and h >= 560: return max(230, .175 * w)
    if w >= 600 and h >= 700: return .24 * w
    return 150 if w > h and h <= 559 else w / 3.8


def width(f): return Image.open(PAGE + 'public/' + f.split('?')[0]).width


if __name__ == '__main__':
    for s, (w, h, d) in SCREENS.items():
        need = unit(w, h) * d; large = w * d > 1300; row = []
        for l in ART['terrace']:
            if l.get('shadow'): continue                   # soft by nature: 100 pixels are plenty
            have = width(l['big'] if large and 'big' in l else l['src']) / (l['box'][2] - l['box'][0]); best = MINE[l['name']]['ppu'] if l['name'] in MINE else 0; row.append(f"{l['name']} {have / need:.2f} (master {best / need:.2f})")
        print(f"{s:14} {w} x {h} @{d}  one unit is {need:3.0f} pixels, {'large' if large else 'small'} files:  " + ',  '.join(row))
    print('1.00 is as sharp as the screen. Below about 0.8 the lattice of the building looks soft.')
