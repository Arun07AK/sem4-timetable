"""The section code in soft charcoal. `python numerals.py r0|final [codes or figures...]`"""
import json, os, sys
import numpy as np
import layout as L, kit as K, glyphs
from kit import mat, obj

CAP, X0 = L.PLACES['morning']['numerals']['cap'], L.PLACES['morning']['numerals']['x0']
WIDTH = 1.615                                                 # room before the tree begins
CODES = ['3Q%d%d' % (b, s) for b in (1, 2, 3) for s in range(1, 6)] + ['3Q']
SINGLE = list('0123456789Q')


def ink():
    return mat('ink', '#2d2c2b', .50, bump=[('noise', 150, .16, .002), ('voronoi', 420, .10, .001)], spec=.42, sheen=.12)


def scene():
    K.reset(); K.sun(L.DAY)
    return obj('floor', [(-12, -6, 0), (12, -6, 0), (12, 9, 0), (-12, 9, 0)], [(0, 1, 2, 3)], mat('page', '#ffffff', 1))


def shoot(name, objs, box, ppu, spp, fl, out):
    t = L.SCRATCH + '/tmp/n_'
    K.hide(objs); K.hide([fl], False); K.see([fl], True); bare = K.render(t + 'b.exr', box, ppu * .5, 24)
    K.hide(objs, False); K.see(objs, False); sh = K.render(t + 's.exr', box, ppu * .5, spp)
    K.see(objs, True); K.see([fl], False); im = K.render(t + 'o.exr', box, ppu, spp)
    w, h = im.shape[1], im.shape[0]; s = K.resize(K.shadow_layer(bare, sh, edge=int(.05 * ppu)), w, h); o = K.cut_out(im)
    for o_ in objs: o_.hide_render = True
    K.save('%s/numerals/parts/%s.png' % (out, name), o); K.save('%s/numerals/parts/%s-shadow.png' % (out, name), s)
    K.save('%s/numerals/%s.png' % (out, name), K.over(s, o))


def main(mode='final', only=()):
    ppu, spp, h = (300, 32, .0125) if mode == 'r0' else (540, 48, .0085)
    out = L.SCRATCH + ('/r0' if mode == 'r0' else '/png'); fl = scene(); m = ink(); lime = mat('smile', L.LIME2, .55, bump=[('noise', 150, .1, .002)], subsurface=.1); meta = {}
    f = L.SCRATCH + '/numerals-%s.json' % mode
    if os.path.exists(f): meta = json.load(open(f))
    for code in only or CODES + SINGLE:
        one = len(code) == 1; k = .96 if one else glyphs.fit(code, WIDTH / CAP); xs, w = glyphs.setting(code, k, None if one or code == '3Q' else WIDTH / CAP); objs = []
        left = -w * CAP / 2 if one else X0                    # a single figure stands in the middle, a code where it lives
        for c, x in list(zip(code, xs)) + ([('smile', xs[code.index('Q')])] if 'Q' in code else []):
            v, q = glyphs.solid(c, h, k); v = v * CAP; v[:, 0] += left + x * CAP
            objs.append(obj(code + c, v, q, lime if c == 'smile' else m))
        box = [round(b, 4) for b in (left - .10, -.13, left + w * CAP + .30, CAP * 1.06 + .06)]
        shoot(code, objs, box, ppu, spp, fl, out)
        meta[code] = dict(box=[float(b) for b in box], left=round(float(left), 4), width=round(float(w * CAP), 4), narrow=float(k), at=[round(float(x * CAP), 4) for x in xs])
        json.dump(meta, open(f, 'w'), indent=1); publish('r0' if mode == 'r0' else 'png', meta, '.png', ppu); print(code, meta[code], flush=True)


def publish(folder, meta, ext, ppu):
    """write the codes into that folder's layout.json: src, box, and where the ground and the left edge are"""
    f = L.SCRATCH + '/%s/layout.json' % folder; J = json.load(open(f)) if os.path.exists(f) else {}
    J['numerals'] = {c: dict(src='numerals/%s%s' % (c, ext), box=m['box'], ppu=ppu, left=m['left'], width=m['width'], ground=0, cap=CAP, at=m['at'], anchor_px=[round((m['left'] - m['box'][0]) * ppu, 1), round(m['box'][3] * ppu, 1)]) for c, m in meta.items()}
    json.dump(J, open(f, 'w'), indent=1)


def prep(h=.0085):
    """carve every figure once, before asking for the renderer"""
    for code in CODES + SINGLE:
        k = .96 if len(code) == 1 else glyphs.fit(code, WIDTH / CAP)
        for c in code + ('#' if 'Q' in code else ''): glyphs.solid('smile' if c == '#' else c, h, k)
        print(code, k, flush=True)


if __name__ == '__main__' and sys.argv[1:2] == ['prep']: prep(float(sys.argv[2]))
elif __name__ == '__main__': main(sys.argv[1] if len(sys.argv) > 1 else 'final', sys.argv[2:])
