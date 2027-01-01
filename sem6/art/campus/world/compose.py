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
    top = np.maximum(a[..., :3].max(-1), 1e-5); soft = np.where(top > knee, knee + (1 - knee) * (1 - np.exp(-(top - knee) / (1 - knee))), top); o = a.copy(); o[..., :3] *= (1 - much + much * soft / np.maximum(top, 1e-5))[..., None]; return o


def spill(a, blue=.9, green=-.09):
    """the other way, as film does it: what is far too red to show makes the blue a little stronger, so the brightest cream goes to white instead of yellow green, and keeps its sparkle"""
    o = a.copy(); o[..., 2] = a[..., 2] + blue * np.clip(a[..., 0] - 1.12, 0, .2) * np.clip(a[..., 1], 0, 1); o[..., 1] = a[..., 1] + green * np.clip(a[..., 0] - .97, 0, .5); return o


SKIN, INK = np.array([1.0, 1.035, 1.03]), np.array([.62, .36, .20])      # evening: how much his ivory is lifted and cooled, and how much charcoal gains so that it is not black


def grade(a, kind, name):
    """the darkroom. Evening: pale things keep their cream, charcoal is not black. Morning: young leaves lean to the lime of the sun and the concrete opens up a little"""
    if kind == 'terrace' and name in ('campus', 'birds', 'props', 'bruno'):
        top = np.maximum(a[..., :3].max(-1), 1e-5); c = (top - a[..., :3].min(-1)) / top; o = a.copy(); dark = np.clip((.10 - top) / .05, 0, 1)[..., None]
        if name == 'bruno': pale = (np.clip((.80 - c) / .12, 0, 1) * np.clip((top - .12) / .12, 0, 1))[..., None]; o[..., :3] *= 1 + pale * (SKIN - 1)
        o = ease(o, .45, .93) if name == 'bruno' else spill(o)
        if name == 'bruno': o[..., :3] *= 1 + dark * INK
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
        if kind == 'terrace':                              # evening shade leans to gold, not to pink, and its soft border has the colour of its heart
            a = s[..., 3:]; heart = (s[..., :3] * a * (a > .25)).sum((0, 1)) / max(1e-6, (a * (a > .25)).sum()) if (a > .25).any() else s[..., :3].mean((0, 1)); m = np.clip(a / .34, 0, 1) ** 2; c = heart * (1 - m) + s[..., :3] * m; c[..., 1] += .032 * np.clip(c[..., 0] / .22, 0, 1); s[..., :3] = np.clip(np.maximum(c, [.21, .095, .02]), 0, 1)          # where things touch it stays a warm brown, neither green nor grey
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
    if kind == 'terrace':
        c = ground(c, box, ppu)
    for l in J['layers']:
        if l['name'].split('-')[0] not in skip: c = place(c, L.SCRATCH + '/png/' + l['src'], l['box'], box, ppu)
    K.save(file or L.SCRATCH + '/png/%s-preview.png' % kind, c); return c


def place(c, src, b, box, ppu):
    im = np.asarray(Image.open(src).convert('RGBA')).astype(np.float32) / 255; w, h = max(1, round((b[2] - b[0]) * ppu)), max(1, round((b[3] - b[1]) * ppu)); im = K.resize(im, w, h); x, y = round((b[0] - box[0]) * ppu), round((box[3] - b[3]) * ppu)
    x0, y0, x1, y1 = max(0, x), max(0, y), min(c.shape[1], x + w), min(c.shape[0], y + h)
    if x1 > x0 and y1 > y0: c = c.copy(); c[y0:y1, x0:x1] = K.over(c[y0:y1, x0:x1], im[y0 - y:y1 - y, x0 - x:x1 - x])
    return c


rgb = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
LIP = L.H - L.H * L.D / (L.D + L.WALL)                     # how high the far edge of the ledge is seen


def ground(c, box, ppu, grain=True):
    """wall and ledge as a page paints them: flat colours and straight lines, no picture"""
    h, w = c.shape[:2]; z = box[3] - (np.arange(h) + .5) / ppu; x = box[0] + (np.arange(w) + .5) / ppu; S = L.SEEN; c = c.copy(); k = np.clip(1 - np.hypot((x[None] - 2.3) / 1.9, z[:, None] / 1.0), 0, 1)[..., None]; k = np.minimum(1, k * 1.25); c[:] = c * (1 - k) + rgb(S['wall_right']) * k
    f = np.clip(-z / .6, 0, 1)[:, None, None]; front = rgb(S['ledge_front'][0]) * (1 - f) + rgb(S['ledge_front'][1]) * f; soft = lambda a, b: np.clip((z - a) / (b - a), 0, 1)[:, None, None]
    lip = rgb(S['ledge_top']) * (1 - soft(.012, 0)) + rgb(S['ledge_edge']) * soft(.012, 0); m = soft(LIP + .001, LIP - .001); c = c * (1 - m) + lip * m; m = soft(.001, -.0035); c = c * (1 - m) + front * m; f = L.SCRATCH + '/png/terrace/grain.png'
    if not grain or not os.path.exists(f): return c
    n = max(8, round(.25 * ppu)); g = np.asarray(Image.open(f).convert('RGBa').resize((n, n), Image.LANCZOS)).astype(np.float32) / 255; g = np.tile(g, (h // n + 1, w // n + 1, 1))[-h:, :w]; much = np.where(z < 0, 1, .47 * np.clip((1.05 - z) / .5, 0, 1))[:, None, None]
    return c * (1 - g[..., 3:] * much) + g[..., :3] * much                  # the tile of plaster, as large as a laptop shows it, half as strong on the wall


BARS = [(.890, .030, .9), (.704, .046, .85), (.428, .044, 1.)]     # the shade between the beams: how high at x = -1.9, half its width, how deep. They fall .72 for every 1 to the right, as the sun does


def light(ppu=150.):
    """the streaks of evening sun on the wall: a warm glow from the left, one bright beam, clear bands of shade beside it. Light and nothing else, as a layer that melts into the flat wall at every edge.
    Bands and tones are measured along the left edge of AK's drawing"""
    box = (-3.2, 0., 3.2, 1.3); w, h = round((box[2] - box[0]) * ppu), round((box[3] - box[1]) * ppu); x = (box[0] + (np.arange(w) + .5) / ppu)[None]; z = (box[3] - (np.arange(h) + .5) / ppu)[:, None]
    soft = lambda d: (lambda t: t * t * (3 - 2 * t))(np.clip(d, 0, 1)); s = z + .72 * (x + 1.9); edge = .017 + .016 * np.clip(x + 2.2, 0, 2)                  # the further the light has come along the wall, the softer
    band = np.zeros((h, w)) + sum(k * soft((half - np.abs(s - at)) / edge / 2 + .5) for at, half, k in BARS); band = np.clip(band, 0, 1)
    frame = soft((z - LIP) / .05) * soft((1.24 - z) / .42) * soft((x - box[0]) / .35); near = soft((-.98 - x) / .62)
    beam = np.exp(-((s - .797) / .050) ** 2) * near + .35 * np.exp(-((s - .575) / .06) ** 2) * near; glow = soft((.45 - x) / 2.0)
    warm, bright, dim = .40 * glow * frame * (1 - .8 * band * near), .62 * beam * frame, .125 * band * near * frame
    c, a = np.zeros((h, w, 3)), np.zeros((h, w))
    for col, k in (('#ffe2b2', warm), ('#fff3cd', bright), ('#a8420a', dim)): c = (rgb(col) * k[..., None] + c * (a * (1 - k))[..., None]) / np.maximum(a + k - a * k, 1e-6)[..., None]; a = a + k - a * k
    r = dict(K.crop_save(L.SCRATCH + '/png/terrace/light.png', np.concatenate([c, a[..., None]], -1), box, ppu, least=.006), name='light', shadow=True); src = L.SCRATCH + '/png/terrace/light.png'       # handled like a shadow: soft, nothing in front of it to wait for
    o = dict(r, src='terrace/light.webp', size=web(src, L.SCRATCH + '/out/terrace/light.webp', ppu, 100, True)); o['ppu'] = round(o['size'][0] / (o['box'][2] - o['box'][0]), 2); o['bytes'] = os.path.getsize(L.SCRATCH + '/out/terrace/light.webp'); print('  %-28s %5.1f KB' % (o['src'], o['bytes'] / 1024), o['size'])
    for d, q in (('png', r), ('out', o)):
        f = '%s/%s/layout.json' % (L.SCRATCH, d); J = json.load(open(f)); T = J['terrace']; T.pop('wall', None); T.pop('light', None); T['layers'] = [q] + [l for l in T['layers'] if l['name'] != 'light']; T['seen'] = L.SEEN; J['page']['terrace'] = L.PEACH; json.dump(J, open(f, 'w'), indent=1)
    preview('terrace')


def numerals(want=300):
    """codes for the live page, and every single figure with its spacing"""
    m = json.load(open(L.SCRATCH + '/numerals-final.json')); J = {}; f = L.SCRATCH + '/out/layout.json'; A = json.load(open(f)) if os.path.exists(f) else {}; total = 0
    import numerals as N, glyphs
    for c, v in m.items():
        K.save(L.SCRATCH + '/png/numerals/%s.png' % c, (lambda o, s: K.over(s, o))(*ink(c))); src = L.SCRATCH + '/png/numerals/%s.png' % c; ppu = Image.open(src).width / (v['box'][2] - v['box'][0]); size = web(src, L.SCRATCH + '/out/numerals/%s.webp' % c, ppu, want, False); k = size[0] / (v['box'][2] - v['box'][0]); total += os.path.getsize(L.SCRATCH + '/out/numerals/%s.webp' % c)
        J[c] = dict(src='numerals/%s.webp' % c, box=v['box'], ppu=round(k, 2), size=size, left=v['left'], width=v['width'], ground=0, cap=N.CAP, at=v['at'], anchor_px=[round((v['left'] - v['box'][0]) * k, 1), round(v['box'][3] * k, 1)]); big(J[c], src)
    A['numerals'] = J; json.dump(A, open(f, 'w'), indent=1); print('numerals', len(J), 'files', total // 1024, 'KB')


if __name__ == '__main__':
    extra = dict(numerals=numerals, light=light)
    for k in sys.argv[1:]: extra[k]() if k in extra else scene(k)
