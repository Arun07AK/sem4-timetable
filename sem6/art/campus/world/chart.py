"""Five balls and three cards in each light. Anything that should match my stills can be checked against this."""
import json, math, sys, bpy
import numpy as np
import layout as L, kit as K
from kit import mat, obj

PAINT = dict(white='#e6e6e6', ivory=L.IVORY, ink=L.INK, lime=L.LIME2, orange=L.ORANGE)


def set_up(kind):
    K.reset(); K.sun(L.SUNSET if kind == 'terrace' else L.DAY); idn = lambda p: tuple(p)
    if kind == 'terrace':
        b = K.Boxes(); b.box((-9, L.WALL, -2), (9, 1.2, 6), idn, 0); b.box((-9, 0, -4), (9, 1.2, 0), idn, .014); r = b.build('wall', [mat('wall', L.WALL_PAINT, .95)])
    else: r = obj('floor', [(-12, -6, 0), (12, -6, 0), (12, 9, 0), (-12, 9, 0)], [(0, 1, 2, 3)], mat('page', '#ffffff', 1))
    return r


def run(kind):
    r = set_up(kind); box = (-1.2, -.30, 1.2, .50); ppu = 320; s = L.SCRATCH
    bare = K.render(s + '/tmp/c0.exr', box, ppu, 64); out = {}
    at = lambda a, x, z, q=6: a[int((box[3] - z) * ppu) - q:int((box[3] - z) * ppu) + q, int((x - box[0]) * ppu) - q:int((x - box[0]) * ppu) + q, :3].mean((0, 1))
    if kind == 'terrace': out.update(wall_lit=K.hexof(K.enc(at(bare, 0, .35))), ledge_front_lit=K.hexof(K.enc(at(bare, 0, -.2))), ledge_top_lit=K.hexof(K.enc(at(bare, 0, .014, 2))))
    else: out.update(floor_lit=K.hexof(K.enc(at(bare, 0, -.15))))
    print(bare[40, 300], out)
    for i, (n, c) in enumerate(PAINT.items()):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=.15, location=(-.9 + .45 * i, .15 if kind == 'terrace' else 0, .15)); o = bpy.context.object; o.data.shade_smooth(); o.data.materials.append(mat(n, c, .6))
    a = K.render(s + '/tmp/c1.exr', box, ppu, 128)
    img = K.enc(a[..., :3]) if kind == 'terrace' else K.over(np.full(a.shape[:2] + (3,), .992), K.cut_out(a))
    K.save(s + '/light/chart-%s.png' % kind, np.clip(img, 0, 1))
    for i, n in enumerate(PAINT): x = -.9 + .45 * i; out['ball_%s' % n] = dict(centre=K.hexof(K.enc(at(a, x, .15))), upper_left=K.hexof(K.enc(at(a, x - .065, .235))), lower_right=K.hexof(K.enc(at(a, x + .085, .06))))
    if kind == 'terrace': out['wall_in_shadow'] = K.hexof(K.enc(np.min(a[int((box[3] - .12) * ppu) - 3:int((box[3] - .12) * ppu) + 3, :, :3].mean(0)[int(1.14 * ppu):int(1.2 * ppu)], 0)))
    json.dump(out, open(s + '/light/%s.json' % kind, 'w'), indent=1); print(json.dumps(out, indent=1))


if __name__ == '__main__':
    import os; os.makedirs(L.SCRATCH + '/light', exist_ok=True)
    for k in sys.argv[1:] or ('terrace', 'morning'): run(k)
