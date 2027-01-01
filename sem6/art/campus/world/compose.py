"""Linear renders in work/ to finished layers.

python compose.py [morning] [terrace] [numerals]
png/  masters, straight alpha, cropped, with layout.json      out/  the same as small WebP for the live page, with its own layout.json"""
import glob, json, os, sys
import numpy as np
from PIL import Image
import layout as L, kit as K

ORDER = dict(morning=('sun', 'campus', 'bruno'), terrace=('sun', 'campus', 'birds', 'props', 'bruno'))
WEB = dict(morning=300, terrace=300, sun=330)               # pixels per Bruno on the live page (2x to 3x a phone)
LOSS = dict(thing=80, shadow=62)


def settle(s, zero=.016, edge=26):
    """let a shadow reach true nothing: take off the last levels softly and feather the border of its frame"""
    a = s[..., 3]; a = np.clip((a - zero) / (1 - zero), 0, 1) * np.clip(a / (zero * 3), 0, 1)
    h, w = a.shape; fx = np.clip(np.minimum(np.arange(w), w - 1 - np.arange(w)) / edge, 0, 1); fy = np.clip(np.minimum(np.arange(h), h - 1 - np.arange(h)) / edge, 0, 1); f = fy[:, None] * fx[None]; s = s.copy(); s[..., 3] = a * f * f * (3 - 2 * f); return s


def grade(a, kind, name):
    """the only retouching: nothing here but rounding the very brightest paint so it keeps its tone"""
    return a


def web(src, dst, ppu, want, shadow):
    im = Image.open(src); k = min(1, want / ppu); w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
    a = np.asarray(im).astype(np.float32) / 255; a = K.resize(a, w, h) if k < 1 else a
    if a[..., 3].max() > 0:                                   # nothing hidden under clear pixels to waste bytes on
        m = a[..., 3:4] > 0; mean = (a[..., :3] * m).sum((0, 1)) / max(1, m.sum()); a[..., :3] = np.where(m, a[..., :3], mean)
    os.makedirs(os.path.dirname(dst), exist_ok=True); Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA').save(dst, 'WEBP', quality=LOSS['shadow' if shadow else 'thing'], alpha_quality=70 if shadow else 90, method=6); return [w, h]


def scene(kind):
    meta = json.load(open(L.SCRATCH + '/work/%s.json' % kind)); rows, full = [], {}
    for n in ORDER[kind]:
        if n not in meta: continue
        m = meta[n]; box, ppu = m['box'], m['ppu']; p = L.SCRATCH + '/work/%s-%s-' % (kind, n); thing = K.cut_out(K.load(p + 'thing.exr')); h, w = thing.shape[:2]
        s = settle(K.shadow_layer(K.load(p + 'bare.exr'), K.load(p + 'dark.exr'), floor=0)); s = K.resize(s, w, h) if s.shape[1] != w else s
        for k, a in ((n + '-shadow', s), (n, thing)): rows.append(K.crop_save('%s/png/%s/%s.png' % (L.SCRATCH, kind, k), a, box, ppu)); full[k] = (a, box, ppu)
    K.layout_json(L.SCRATCH + '/png/layout.json', kind, [dict(r) for r in rows]); small = []
    for r in rows:
        want = WEB.get(r['name'].split('-')[0], WEB[kind]); src = L.SCRATCH + '/png/' + r['src']; r = dict(r, src=r['src'].replace('.png', '.webp')); r['size'] = web(src, L.SCRATCH + '/out/' + r['src'], r['ppu'], want if not r['shadow'] else want / 2, r['shadow'])
        r['ppu'] = round(r['size'][0] / (r['box'][2] - r['box'][0]), 2); r['bytes'] = os.path.getsize(L.SCRATCH + '/out/' + r['src']); small.append(r); print('  %-28s %5.1f KB' % (r['src'], r['bytes'] / 1024), r['size'])
    K.layout_json(L.SCRATCH + '/out/layout.json', kind, small); preview(kind)


def preview(kind, box=None, ppu=474, skip=(), file=None, page=None):
    """lay the masters over the flat page colour, as the page and the picture do"""
    J = json.load(open(L.SCRATCH + '/png/layout.json'))[kind]; box = box or (L.MORNING if kind == 'morning' else L.TERRACE); W, H = round((box[2] - box[0]) * ppu), round((box[3] - box[1]) * ppu)
    c = np.tile(np.array([int((page or (L.PAGE if kind == 'morning' else L.PEACH))[i:i + 2], 16) / 255 for i in (1, 3, 5)]), (H, W, 1))
    if kind == 'terrace' and os.path.exists(L.SCRATCH + '/png/terrace/wall.png'): c = place(c, L.SCRATCH + '/png/terrace/wall.png', json.load(open(L.SCRATCH + '/work/terrace.json'))['wall']['box'], box, ppu)
    for l in J['layers']:
        if l['name'].split('-')[0] not in skip: c = place(c, L.SCRATCH + '/png/' + l['src'], l['box'], box, ppu)
    K.save(file or L.SCRATCH + '/png/%s-preview.png' % kind, c); return c


def place(c, src, b, box, ppu):
    im = np.asarray(Image.open(src).convert('RGBA')).astype(np.float32) / 255; w, h = max(1, round((b[2] - b[0]) * ppu)), max(1, round((b[3] - b[1]) * ppu)); im = K.resize(im, w, h); x, y = round((b[0] - box[0]) * ppu), round((box[3] - b[3]) * ppu)
    x0, y0, x1, y1 = max(0, x), max(0, y), min(c.shape[1], x + w), min(c.shape[0], y + h)
    if x1 > x0 and y1 > y0: c = c.copy(); c[y0:y1, x0:x1] = K.over(c[y0:y1, x0:x1], im[y0 - y:y1 - y, x0 - x:x1 - x])
    return c


if __name__ == '__main__':
    for k in sys.argv[1:]: scene(k)
