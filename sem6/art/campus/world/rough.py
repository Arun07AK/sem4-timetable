"""First pass: right places and sizes, plain shapes. `python rough.py morning|terrace|numerals` writes r0/."""
import sys, math, bpy
import numpy as np
import layout as L, kit as K, building, plane, glyphs
from kit import mat, obj


def ball(name, c, r, m, sub=3):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1, location=c); o = bpy.context.object; o.name = name
    o.scale = r if hasattr(r, '__len__') else (r, r, r); o.data.materials.append(m); o.data.shade_smooth(); return o


def rod(a, b, r0, r1, m):
    b_ = K.Boxes(); b_.tube([a, b], [r0, r1], lambda p: tuple(p), sides=12); return b_.build('rod', [m])


def tree(x, y, z, h, bark, leaf, pads):
    os_ = [rod((x, y, z), (x + .02 * h, y, z + .6 * h), .030 * h, .016 * h, bark)]
    for dx, dz, w in pads:
        os_.append(rod((x + .01 * h, y, z + .42 * h), (x + dx * h, y, z + dz * h), .016 * h, .008 * h, bark))
        os_.append(ball('pad', (x + dx * h, y, z + dz * h), (w * h, .09 * h, .07 * h), leaf))
    return os_


PADS = [(-.33, .66, .17), (.30, .70, .19), (-.12, .82, .22), (.12, .92, .20), (-.22, .50, .12)]


def disc(name, c, r, m, t=.02):
    bpy.ops.mesh.primitive_cylinder_add(vertices=160, radius=r, depth=t, location=c, rotation=(math.pi / 2, 0, 0)); o = bpy.context.object; o.name = name
    b = o.modifiers.new('b', 'BEVEL'); b.width = t * .4; b.segments = 4; o.data.materials.append(m); o.data.shade_auto_smooth() if hasattr(o.data, 'shade_auto_smooth') else None; return o


def bruno(x, y, z, seat, mats, lean=0):
    ink, iv, lime, white = mats; o = []
    top = z + (.73 if seat else 1.0)
    o += [ball('hood', (x, y, top - .22), .235, ink), ball('face', (x - .01, y - .06, top - .235), (.205, .19, .205), iv), ball('ear', (x - .10, y + .02, top + .04), .075, iv), ball('ear', (x - .02, y + .02, top + .05), .07, iv)]
    o += [ball('tee', (x, y, top - .555), (.15, .11, .15), lime), ball('shorts', (x, y - .03, top - .70), (.14, .12, .06), ink)]
    if seat:
        for s, dz in ((-1, .06), (1, 0)): o += [rod((x + s * .08, y - .10, z), (x + s * .11, y - .16, z - .2 + dz), .05, .045, iv), ball('shoe', (x + s * .12, y - .19, z - .24 + dz), (.075, .09, .065), white), rod((x + s * .13, y, z + .24), (x + s * .24, y + .02, z + .03), .035, .035, iv)]
    return o


def write(kind, name, a): K.save('%s/r0/%s/%s.png' % (L.SCRATCH, kind, name), a)


PPU = 300
META = []


def numerals():
    K.reset(); K.sun(L.DAY); ink = mat('ink', L.INK, .55); page = mat('page', '#ffffff', 1)
    fl = obj('floor', [(-9, -4, 0), (9, -4, 0), (9, 6, 0), (-9, 6, 0)], [(0, 1, 2, 3)], page); cap = L.PLACES['morning']['numerals']['cap']
    meta = {}
    box0 = None
    for c in glyphs.CHARS:
        v, f = glyphs.solid(c); v = v.copy(); v[:, 2] -= v[:, 2].min(); w = float(v[:, 0].max()); v[:, 0] -= w / 2
        o = obj('g' + c, v * cap, f, ink); box = (-w * cap / 2 - .16, -.10, w * cap / 2 + .16, cap * 1.12 + .04)
        K.hide([fl], False); K.see([fl], True); K.hide([o]); bare = K.render(L.SCRATCH + '/tmp/b.exr', box, PPU, 16)
        K.hide([o], False); K.see([o], False); sh = K.render(L.SCRATCH + '/tmp/s.exr', box, PPU, 32)
        K.see([o], True); K.see([fl], False); im = K.render(L.SCRATCH + '/tmp/o.exr', box, PPU, 32)
        write('numerals', c, K.cut_out(im)); write('numerals', c + '-shadow', K.shadow_layer(bare, sh, edge=20)); o.hide_render = True
        meta[c] = dict(box=[round(x, 4) for x in box], width=round(w * cap, 4))
    return meta


def layers(kind, groups, receivers, box, ppu=PPU, spp=24):
    """groups: back to front [(name, objects, edge feather)]. Later groups also receive nothing from earlier; receivers are bare wall or floor."""
    allo = [o for g in groups for o in g[1]]; K.hide(allo); K.see(receivers, True)
    bare = K.render(L.SCRATCH + '/tmp/b.exr', box, ppu, spp); out = {}
    for name, objs, edge in groups:
        K.hide(allo); K.hide(objs, False); K.see(objs, False); K.see(receivers, True)
        sh = K.render(L.SCRATCH + '/tmp/s.exr', box, ppu, spp)
        K.see(objs, True); K.see(receivers, False); im = K.render(L.SCRATCH + '/tmp/o.exr', box, ppu, spp)
        out[name] = K.cut_out(im); out[name + '-shadow'] = K.shadow_layer(bare, sh, edge=edge)
        for n in (name + '-shadow', name): META.append(K.crop_save('%s/r0/%s/%s.png' % (L.SCRATCH, kind, n), out[n], box, ppu))
    return bare, out


def concrete(c, d): return [mat('concrete', c, .85), mat('dark', d, .9), mat('rail', c, .6), mat('glass', d, .3)]


def morning():
    K.reset(); K.sun(L.DAY); P = L.PLACES['morning']; page = mat('page', '#ffffff', 1)
    fl = obj('floor', [(-12, -6, 0), (12, -6, 0), (12, 9, 0), (-12, 9, 0)], [(0, 1, 2, 3)], page)
    lime, leaf, bark, ink, iv, wh = mat('lime', L.LIME, .7), mat('leaf', '#8dbb16', .8), mat('bark', '#7a5b43', .9), mat('ink', L.INK, .6), mat('ivory', L.IVORY, .6), mat('white', '#f4f2ee', .6)
    x, hb = P['campus'][0], P['hb']
    c = [building.campus(concrete('#e6e1d8', '#8f8679'), x - .22, hb, .9 * hb * 1.2, .05, flat=False)]
    c += tree(x - .335, -.04, 0, .58, bark, leaf, PADS) + tree(x + .33, .0, 0, .31, bark, leaf, PADS)
    c += [ball('b', (x - .47 + i * .05, -.02, .03), .04, leaf) for i in range(3)] + [ball('b', (x + .17 + i * .04, -.08, .02), .03, leaf) for i in range(3)]
    bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=1, depth=.016, location=(x - .0, .17, .008)); d = bpy.context.object; d.scale = (.56, .34, 1); d.data.materials.append(leaf); c.append(d)
    sx, sz, r = P['sun']; s = [disc('sun', (sx, .55, sz), r * 1.06, lime)]
    pl = plane.build([mat('paper', L.IVORY, .8), mat('paperlime', L.LIME2, .7)]); K.aim(pl, (1.27, 0, .20), (.90, .36, .25), (-.18, -.42, .9))
    bx = P['bruno'][0]; b = [pl] + bruno(bx, .05, .06, False, (ink, iv, lime, wh))
    b += [rod((bx - .1, .05, .36), (bx - .2, .0, .17), .05, .045, iv), rod((bx + .1, .03, .36), (bx + .2, .08, .26), .05, .045, iv), ball('shoe', (bx - .22, 0, .17), (.10, .06, .06), wh), ball('shoe', (bx + .22, .08, .26), (.10, .06, .06), wh)]
    b += [rod((bx - .14, .03, .55), (bx - .38, -.02, .42), .04, .035, iv), rod((bx + .14, .03, .6), (bx + .42, .0, .70), .04, .035, iv)]
    return layers('morning', [('sun', s, 30), ('campus', c, 30), ('bruno', b, 30)], [fl], L.MORNING)


def terrace():
    K.reset(); K.sun(L.SUNSET); P = L.PLACES['terrace']; wall = mat('wall', L.WALL_PAINT, .95)
    w = K.Boxes(); idn = lambda p: tuple(p); w.box((-9, L.WALL, -2), (9, 1.2, 6), idn, 0); w.box((-9, 0, -4), (9, 1.2, 0), idn, .014); rec = [w.build('wall', [wall])]
    cream, leaf = '#f0dcc4', mat('cream', '#f0dcc4', .85); ink, iv, lime, wh = mat('ink', L.INK, .6), mat('ivory', L.IVORY, .6), mat('lime', L.LIME2, .7), mat('white', '#f4f2ee', .6)
    x, hb = P['campus'][0], P['hb']; c = [building.campus(concrete(cream, '#b99a7c'), x - .28, hb, .33, .20)]
    c += tree(-1.52, .22, 0, .80, leaf, leaf, PADS) + tree(.04, .25, 0, .50, leaf, leaf, PADS) + [ball('b', (-1.72 + i * .085, .2, .05), .07, leaf) for i in range(5)] + [ball('b', (-.34 + i * .07, .14, .03), .05, leaf) for i in range(5)]
    sx, sz, r = P['sun']; s = [disc('sun', (sx * 1.05, .535, sz * 1.05 - .03), r * 1.055, mat('orange', L.ORANGE, .95))]
    bd = []
    for bx, bz, sp, a in P['birds']:
        q = K.Boxes(); q.tube([(bx - sp / 2, .50, bz + .01), (bx - sp * .2, .5, bz + .028), (bx, .49, bz), (bx + sp * .22, .5, bz + .03), (bx + sp / 2, .5, bz + .02)], [.004, .012, .015, .012, .003], idn); bd.append(q.build('bird', [leaf]))
    pl = plane.build([mat('paper', L.IVORY, .8), mat('paperlime', L.LIME2, .7)], length=.27, span=.20, keel=.045, th=.003, lift=.014, curl=.004); K.aim(pl, (P['plane'][0], P['plane'][1], .052), (-.86, -.50, -.10), (-.05, -.38, .9))
    k = K.Boxes(); px, py = P['pack']; k.box((px - .165, py - .09, 0), (px + .165, py + .09, .34), idn, .07); k.box((px - .12, py - .15, .02), (px + .12, py - .05, .18), idn, .04); k.tube([(px - .05, py, .33), (px - .03, py, .385), (px + .03, py, .385), (px + .05, py, .33)], .014, idn)
    pr = [pl, k.build('pack', [ink])]
    b = bruno(P['bruno'][0], .02, 0, True, (ink, iv, lime, wh))
    return layers('terrace', [('sun', s, 0), ('campus', c, 0), ('birds', bd, 0), ('props', pr, 0), ('bruno', b, 0)], rec, (-3.2, -.6, 3.2, 1.5), 200)


if __name__ == '__main__':
    import json
    for n in sys.argv[1:] or ['morning', 'terrace', 'numerals']:
        r = globals()[n]()
        if n == 'numerals': json.dump(r, open(L.SCRATCH + '/tmp/num.json', 'w')); continue
        bare, out = r
        from PIL import Image
        base = np.ones(bare.shape[:2] + (3,)) * .992 if n == 'morning' else K.enc(bare[..., :3])
        if n == 'terrace': write('terrace', 'wall', np.clip(base, 0, 1))
        for g in out: pass
        order = [k for g in (['sun', 'campus', 'bruno'] if n == 'morning' else ['sun', 'campus', 'birds', 'props', 'bruno']) for k in (g + '-shadow', g)]
        for k in order: base = K.over(base, out[k])
        write(n, 'preview', base)
        K.layout_json(L.SCRATCH + '/r0/layout.json', n, [dict(m) for m in META]); META.clear()
