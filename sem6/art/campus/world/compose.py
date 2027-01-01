"""Linear renders in work/ to finished layers.

python compose.py [morning] [terrace] [numerals]
png/  masters, straight alpha, cropped, with layout.json      out/  the same as small WebP for the live page, with its own layout.json"""
import glob, json, os, sys
import numpy as np
from PIL import Image
import layout as L, kit as K

ORDER = dict(morning=('sun', 'campus', 'bruno'), terrace=('sun', 'campus', 'birds', 'props', 'bruno'))
WEB = dict(morning=300, terrace=300, sun=330)               # pixels per Bruno on the live page (2x to 3x a phone)
LOSS = dict(thing=80, shadow=62, code=66)


def settle(s, zero=.016, edge=26):
    """let a shadow reach true nothing: take off the last levels softly and feather the border of its frame"""
    a = s[..., 3]; a = np.clip((a - zero) / (1 - zero), 0, 1) * np.clip(a / (zero * 3), 0, 1)
    h, w = a.shape; fx = np.clip(np.minimum(np.arange(w), w - 1 - np.arange(w)) / edge, 0, 1); fy = np.clip(np.minimum(np.arange(h), h - 1 - np.arange(h)) / edge, 0, 1); f = fy[:, None] * fx[None]; s = s.copy(); s[..., 3] = a * f * f * (3 - 2 * f); return s


def ease(a, much=.6, knee=.86):
    """the sunlit cream is redder than white can be. Cut off, only its red is lost and it turns yellow green, so the brightest tones are eased down with their hue"""
    top = np.maximum(a[..., :3].max(-1), 1e-5); soft = np.where(top > knee, knee + (1 - knee) * (1 - np.exp(-(top - knee) / (1 - knee))), top); o = a.copy(); o[..., :3] *= (1 - much + much * soft / top)[..., None]; return o


SKIN, INK = np.array([1.07, 1.09, 1.20]), np.array([1.15, 1.0, .90])      # evening: how much his ivory is lifted and cooled, and how much charcoal gains so that it is not black


def grade(a, kind, name):
    """the darkroom. Evening: pale things keep their cream, charcoal is not black. Morning: young leaves lean to the lime of the sun and the concrete opens up a little"""
    if kind == 'terrace' and name in ('campus', 'birds', 'props', 'bruno'):
        top = np.maximum(a[..., :3].max(-1), 1e-5); c = (top - a[..., :3].min(-1)) / top; o = a.copy(); dark = np.clip((.10 - top) / .05, 0, 1)[..., None]
        if name == 'bruno': pale = (np.clip((.80 - c) / .12, 0, 1) * np.clip((top - .12) / .12, 0, 1))[..., None]; o[..., :3] *= 1 + pale * (SKIN - 1)
        o = ease(o, .6)
        if name in ('props', 'bruno'): o[..., :3] *= 1 + dark * INK * (.6 if name == 'props' else .25)
        return o
    if (kind, name) != ('morning', 'campus'): return a
    r, g, b = a[..., 0], a[..., 1], a[..., 2]; top = np.maximum(a[..., :3].max(-1), 1e-5); c = (top - a[..., :3].min(-1)) / top; leaf = np.clip((c - .45) / .25, 0, 1) * np.clip((g / np.maximum(r, 1e-5) - 1.0) / .25, 0, 1); pale = np.clip((.22 - c) / .12, 0, 1) * np.clip(top / .5, 0, 1)
    o = a.copy(); o[..., :3] = a[..., :3] * (1 + leaf[..., None] * np.array([.62, .40, -.05]) + pale[..., None] * np.array([.135, .115, .080])); return o


def moved(r):
    """the campus stands a little smaller and further right than it was built, so that the widest code has air beside it"""
    k, x, _ = L.MORNING_FIT; b = r['box']; f = lambda v: round(v, 4); r.update(box=[f(x + (b[0] - x) * k), f(b[1] * k), f(x + (b[2] - x) * k), f(b[3] * k)], ppu=round(r['ppu'] / k, 2)); return r


def ink(c, black=np.array([.56, .545, .53])):
    """charcoal as deep as on the sheet; the lime wedge keeps its colour"""
    p = L.SCRATCH + '/png/numerals/parts/%s' % c; read = lambda f: np.asarray(Image.open(f)).astype(np.float32) / 255; o, s = read(p + '.png'), read(p + '-shadow.png'); v = o[..., :3]; lin = np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)
    m = np.clip(1 - (v.max(-1) - v.min(-1) - .10) / .15, 0, 1)[..., None]; o = o.copy(); o[..., :3] = K.enc(lin * (1 - m + m * black)); return o, s


def web(src, dst, ppu, want, shadow):
    im = Image.open(src); k = min(1, want / ppu); w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
    a = np.asarray(im).astype(np.float32) / 255; a = K.resize(a, w, h) if k < 1 else a
    if a[..., 3].max() > 0:                                   # nothing hidden under clear pixels to waste bytes on
        m = a[..., 3:4] > 0; mean = (a[..., :3] * m).sum((0, 1)) / max(1, m.sum()); a[..., :3] = np.where(m, a[..., :3], mean)
    os.makedirs(os.path.dirname(dst), exist_ok=True); Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA').save(dst, 'WEBP', quality=LOSS['shadow' if shadow else 'code' if 'numerals' in dst else 'thing'], alpha_quality=100 if shadow or 'numerals' in dst else 90, method=6)  # soft shadows step like a map when their transparency is squeezed
    return [w, h]


def big(r, src):
    """the same layer at full sharpness, for wide and dense screens: same box, more pixels"""
    f = r['src'].replace('.webp', '@2x.webp'); size = web(src, L.SCRATCH + '/out/' + f, 1, .5 if r.get('shadow') else 1, r.get('shadow', False)); r['big'] = dict(src=f, size=size, bytes=os.path.getsize(L.SCRATCH + '/out/' + f))


def scene(kind):
    meta = json.load(open(L.SCRATCH + '/work/%s.json' % kind)); rows = []
    for n in ORDER[kind]:
        if n not in meta: continue
        m = meta[n]; box, ppu = m['box'], m['ppu']; p = L.SCRATCH + '/work/%s-%s-' % (kind, n); thing = K.cut_out(grade(K.load(p + 'thing.exr'), kind, n)); h, w = thing.shape[:2]
        s = settle(K.shadow_layer(K.load(p + 'bare.exr'), K.load(p + 'dark.exr'), floor=0)); s = K.resize(s, w, h) if s.shape[1] != w else s
        for k, a in ((n + '-shadow', s), (n, thing)): r = K.crop_save('%s/png/%s/%s.png' % (L.SCRATCH, kind, k), a, box, ppu); rows.append(moved(r) if kind == 'morning' and n != 'bruno' else r)
    K.layout_json(L.SCRATCH + '/png/layout.json', kind, [dict(r) for r in rows]); small = []
    for r in rows:
        want = WEB.get(r['name'].split('-')[0], WEB[kind]); src = L.SCRATCH + '/png/' + r['src']; r = dict(r, src=r['src'].replace('.png', '.webp')); r['size'] = web(src, L.SCRATCH + '/out/' + r['src'], r['ppu'], want if not r['shadow'] else want / 2, r['shadow'])
        r['ppu'] = round(r['size'][0] / (r['box'][2] - r['box'][0]), 2); r['bytes'] = os.path.getsize(L.SCRATCH + '/out/' + r['src']); big(r, src); small.append(r); print('  %-28s %5.1f KB' % (r['src'], r['bytes'] / 1024), r['size'])
    K.layout_json(L.SCRATCH + '/out/layout.json', kind, small); preview(kind)


def preview(kind, box=None, ppu=474, skip=(), file=None, page=None):
    """lay the masters over the flat page colour, as the page and the picture do"""
    J = json.load(open(L.SCRATCH + '/png/layout.json'))[kind]; box = box or (L.MORNING if kind == 'morning' else L.TERRACE); W, H = round((box[2] - box[0]) * ppu), round((box[3] - box[1]) * ppu)
    c = np.tile(np.array([int((page or (L.PAGE if kind == 'morning' else L.PEACH))[i:i + 2], 16) / 255 for i in (1, 3, 5)]), (H, W, 1))
    if kind == 'terrace' and os.path.exists(L.SCRATCH + '/png/terrace/wall.png'): c = place(c, L.SCRATCH + '/png/terrace/wall.png', (-3.2, -.6, 3.2, 1.5), box, ppu)
    for l in J['layers']:
        if l['name'].split('-')[0] not in skip: c = place(c, L.SCRATCH + '/png/' + l['src'], l['box'], box, ppu)
    K.save(file or L.SCRATCH + '/png/%s-preview.png' % kind, c); return c


def place(c, src, b, box, ppu):
    im = np.asarray(Image.open(src).convert('RGBA')).astype(np.float32) / 255; w, h = max(1, round((b[2] - b[0]) * ppu)), max(1, round((b[3] - b[1]) * ppu)); im = K.resize(im, w, h); x, y = round((b[0] - box[0]) * ppu), round((box[3] - b[3]) * ppu)
    x0, y0, x1, y1 = max(0, x), max(0, y), min(c.shape[1], x + w), min(c.shape[0], y + h)
    if x1 > x0 and y1 > y0: c = c.copy(); c[y0:y1, x0:x1] = K.over(c[y0:y1, x0:x1], im[y0 - y:y1 - y, x0 - x:x1 - x])
    return c


def open_eyes(kind='terrace'):
    """the same still with both eyes open, for a page where the living Bruno takes his place. Not a layer: layout.json has it as `open`, with the box of `bruno`"""
    m = json.load(open(L.SCRATCH + '/work/%s.json' % kind))['bruno']; a = K.cut_out(grade(K.load(L.SCRATCH + '/work/%sopen-bruno-thing.exr' % kind), kind, 'bruno')); r = K.crop_save('%s/png/%s/bruno-open.png' % (L.SCRATCH, kind), a, m['box'], m['ppu'])
    src = L.SCRATCH + '/png/' + r['src']; o = dict(r, src=r['src'].replace('.png', '.webp')); o['size'] = web(src, L.SCRATCH + '/out/' + o['src'], r['ppu'], WEB[kind], False); o['ppu'] = round(o['size'][0] / (o['box'][2] - o['box'][0]), 2); o['bytes'] = os.path.getsize(L.SCRATCH + '/out/' + o['src']); big(o, src)
    for d, v in (('png', r), ('out', o)): f = L.SCRATCH + '/%s/layout.json' % d; J = json.load(open(f)); J[kind]['open'] = v; json.dump(J, open(f, 'w'), indent=1)
    print('open eyes %.1f KB' % (o['bytes'] / 1024))


def wall(reach=.45):
    """the empty wall and ledge, melting into the flat page colour at every outer edge"""
    box, ppu = (-3.2, -.6, 3.2, 1.5), 240.; a = np.clip(K.enc(K.load(L.SCRATCH + '/work/terrace-wall.exr')[..., :3]), 0, 1); h, w = a.shape[:2]; p = np.array([int(L.PEACH[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    x, z = box[0] + (np.arange(w) + .5) / ppu, box[3] - (np.arange(h) + .5) / ppu; e = lambda d: np.clip(d / reach, 0, 1); f = np.minimum(e(x - box[0]), e(box[2] - x))[None] * np.minimum(e(box[3] - z), np.clip((z - box[1]) / .2, 0, 1))[:, None]; f = f * f * (3 - 2 * f)
    a = p * (1 - f[..., None]) + a * f[..., None]; K.save(L.SCRATCH + '/png/terrace/wall.png', a); os.makedirs(L.SCRATCH + '/out/terrace', exist_ok=True); Image.fromarray((a * 255 + .5).astype(np.uint8)).save(L.SCRATCH + '/out/terrace/wall.webp', 'WEBP', quality=60, method=6)
    for d, x in (('png', 'png'), ('out', 'webp')):
        q = '%s/%s/layout.json' % (L.SCRATCH, d); J = json.load(open(q)); J['terrace']['wall'] = dict(src='terrace/wall.' + x, box=list(box), ppu=ppu); json.dump(J, open(q, 'w'), indent=1)
    print('wall', os.path.getsize(L.SCRATCH + '/out/terrace/wall.webp') // 1024, 'KB')


def numerals(want=300):
    """codes for the live page, and every single figure with its spacing"""
    m = json.load(open(L.SCRATCH + '/numerals-final.json')); J = {}; f = L.SCRATCH + '/out/layout.json'; A = json.load(open(f)) if os.path.exists(f) else {}; total = 0
    import numerals as N, glyphs
    for c, v in m.items():
        K.save(L.SCRATCH + '/png/numerals/%s.png' % c, (lambda o, s: K.over(s, o))(*ink(c))); src = L.SCRATCH + '/png/numerals/%s.png' % c; ppu = Image.open(src).width / (v['box'][2] - v['box'][0]); size = web(src, L.SCRATCH + '/out/numerals/%s.webp' % c, ppu, want, False); k = size[0] / (v['box'][2] - v['box'][0]); total += os.path.getsize(L.SCRATCH + '/out/numerals/%s.webp' % c)
        J[c] = dict(src='numerals/%s.webp' % c, box=v['box'], ppu=round(k, 2), size=size, left=v['left'], width=v['width'], ground=0, cap=N.CAP, at=v['at'], anchor_px=[round((v['left'] - v['box'][0]) * k, 1), round(v['box'][3] * k, 1)]); big(J[c], src)
    A['numerals'] = J; json.dump(A, open(f, 'w'), indent=1); print('numerals', len(J), 'files', total // 1024, 'KB')


if __name__ == '__main__':
    extra = dict(numerals=numerals, wall=wall, open=open_eyes)
    for k in sys.argv[1:]: extra[k]() if k in extra else scene(k)
