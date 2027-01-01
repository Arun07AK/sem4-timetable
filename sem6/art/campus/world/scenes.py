"""Both sets, built properly.

python scenes.py <morning|terrace> <layer|a+b|all|wall|plate> [ppu] [samples] [x0,z0,x1,z1] [tag]
Layers are kept as linear EXR in work/ so a long render can be done in pieces; compose.py turns them into pictures."""
import glob, math, os, re, sys
import numpy as np
import bpy
import layout as L, kit as K, building, plane, garden as G
from kit import mat, obj

idn = lambda p: tuple(p)
WEAR = (.945, .965, .93)                                     # rain marks, clouding, dust at the foot: 1 is none
CONC = [('noise', 30, .10, .006), ('noise', 260, .22, .0016)]
SCREEN = os.environ.get('SCREEN', 'beat')


def streaky(nt, p, tc):
    """weather on concrete: pale paint, faint rain marks running down, a little dust near the ground"""
    N, K_ = nt.nodes, nt.links; col = p.inputs['Base Color'].default_value[:3]
    m = N.new('ShaderNodeMapping'); m.inputs['Scale'].default_value = (70, 70, 5.5); K_.new(tc.outputs['Object'], m.inputs['Vector'])
    a = N.new('ShaderNodeTexNoise'); a.inputs['Scale'].default_value = 1; a.inputs['Detail'].default_value = 5; K_.new(m.outputs[0], a.inputs['Vector'])
    b = N.new('ShaderNodeTexNoise'); b.inputs['Scale'].default_value = 14; b.inputs['Detail'].default_value = 5; K_.new(tc.outputs['Object'], b.inputs['Vector'])
    def span(src, lo, hi, a_, b_):
        r = N.new('ShaderNodeMapRange'); K_.new(src, r.inputs['Value'])
        for n, v in zip(('From Min', 'From Max', 'To Min', 'To Max'), (lo, hi, a_, b_)): r.inputs[n].default_value = v
        return r.outputs[0]
    def mul(u, v):
        n = N.new('ShaderNodeMath'); n.operation = 'MULTIPLY'; K_.new(u, n.inputs[0]); K_.new(v, n.inputs[1]); return n.outputs[0]
    s = N.new('ShaderNodeSeparateXYZ'); K_.new(tc.outputs['Object'], s.inputs[0])
    f = mul(mul(span(a.outputs[0], .30, .62, WEAR[0], 1), span(b.outputs[0], .35, .65, WEAR[1], 1)), span(s.outputs[2], 0, .06, WEAR[2], 1))
    v = N.new('ShaderNodeVectorMath'); v.operation = 'SCALE'; v.inputs[0].default_value = col; K_.new(f, v.inputs['Scale']); K_.new(v.outputs[0], p.inputs['Base Color'])


def concrete(c, d, rail, name=''):
    return [mat('concrete' + name, c, .86, bump=CONC, extra=streaky), mat('dark' + name, d, .9), mat('rail' + name, rail, .55), mat('glass' + name, d, .3)]


def paper():
    return [mat('paper', L.IVORY, .82, bump=[('noise', 300, .10, .0012)], spec=.25), mat('paperlime', L.LIME2, .80, bump=[('noise', 300, .10, .0012)], spec=.25)]


def card(objs, dir, strength, color=(1, .985, .96)):
    """a white card out of shot that lights only these objects, like a reflector in a model shoot. It casts no shadow."""
    from mathutils import Vector
    l = bpy.data.lights.new('card', 'SUN'); o = bpy.data.objects.new('card', l); bpy.context.scene.collection.objects.link(o)
    l.energy, l.color, l.angle, l.use_shadow = strength, color, math.radians(70), True; o.rotation_euler = Vector(dir).to_track_quat('-Z', 'Y').to_euler()
    c = bpy.data.collections.new('carded'); [c.objects.link(x) for x in objs]; o.light_linking.receiver_collection = c


def glow(o, k):
    """a little light of its own, so the sun stays the brightest colour in the picture"""
    p = next(n for n in o.data.materials[0].node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); p.inputs['Emission Color'].default_value = p.inputs['Base Color'].default_value; p.inputs['Emission Strength'].default_value = k


def morning(quick=False):
    K.sun(L.DAY); P = L.PLACES['morning']; x, hb = P['campus'][0], P['hb']
    fl = obj('floor', [(-14, -7, 0), (14, -7, 0), (14, 12, 0), (-14, 12, 0)], [(0, 1, 2, 3)], mat('page', '#ffffff', 1))
    bark = mat('bark', '#8d7560', .9, bump=[('noise', 120, .5, .004)], var=(30, .25))
    c = [building.campus(concrete('#fffaf2', '#857b6e', '#b5ada2'), x - .16, hb, .46, .06, screen=SCREEN, second=3.20, tail=3.70)]
    c += G.paper_tree('mbig', G.BIG, (x - .340, -.045, .008), .60, bark, per=20 if quick else 46) + G.paper_tree('msmall', G.SMALL, (x + .345, .02, .008), .33, bark, seed=8, per=16 if quick else 34)
    c += G.paper_bush('mb1', (x - .44, -.03, .008), .21) + G.paper_bush('mb2', (x + .17, -.10, .008), .15, seed=11) + G.paper_bush('mb3', (x + .49, -.05, .008), .17, seed=12) + G.paper_bush('mb4', (x + .735, -.02, .008), .17, seed=14)
    c += G.paper_tree('mthird', G.SMALL, (x + .690, .03, .008), .265, bark, seed=21, per=14 if quick else 30)
    turf = G.lawn((x + .125, .15, 0), .715, .33, n=7000 if quick else 33000); c += turf
    for o in turf: o.visible_diffuse = False            # its green would dirty the white walls
    sx, sz, r = P['sun']; k = 1 + .5 / L.D
    sun = G.felt_sun((sx * k, .52, L.H + (sz - L.H) * k), r * k, '#e9ff2a', None, fuzz=.3 if quick else 1)
    card(c[:1], (.05, 1, -.16), .62, (1, .965, .91)); glow(sun[0], .10)
    return [fl], dict(sun=sun, campus=c, **him('opening', paper))


def terrace_wall():
    """troweled plaster wall and the ledge, its edge rubbed by years of sitting"""
    w = K.Boxes(); w.box((-9, L.WALL, -2), (9, 1.2, 6), idn, 0); a = w.build('wall', [mat('wall', '#f5e4d3', .95, bump=[('noise', 2.2, .10, .05), ('noise', 190, .30, .0024)], var=(3, .02))])
    w = K.Boxes(); w.box((-9, 0, -4), (9, 1.2, 0), idn, .016); b = w.build('ledge', [mat('ledge', L.WALL_PAINT, .95, bump=[('noise', 52, .18, .008), ('noise', 210, .30, .0035)], var=(4, .03))])
    return [a, b]


def terrace(quick=False):
    K.sun(L.SUNSET); P = L.PLACES['terrace']; x, hb = P['campus'][0], P['hb']; rec = terrace_wall()
    cream = '#fbf0e3'; cast = mat('cast', '#fff1de', .88, bump=[('noise', 300, .25, .0016)])
    c = [building.campus(concrete(cream, '#a88a6e', cream, 'T'), x - .28, hb, .33, .20, screen=SCREEN)]
    c += G.plaster_tree('tbig', G.BIG, (-1.50, .24, 0), .80, cast) + G.plaster_tree('tsmall', G.SMALL, (.045, .24, 0), .50, cast, seed=8)
    c += G.plaster_bush('tb1', (-1.53, .20, 0), .47, cast) + G.plaster_bush('tb2', (-.22, .13, 0), .34, cast, seed=6) + G.plaster_bush('tb3', (.125, .17, 0), .12, cast, seed=7)
    sx, sz, r = P['sun']; k = 1 + .53 / L.D; s = G.felt_sun((sx * k, .549, L.H + (sz - L.H) * k), r * k, '#e7732a', None, fuzz=.3 if quick else 1)
    bd = [G.bird((bx * 1.055, .52, L.H + (bz - L.H) * 1.055), sp, t, f, cast) for (bx, bz, sp, t), f in zip(P['birds'], (.8, 1.05))]
    pl = plane.build(paper(), length=.30, span=.21, keel=.050, th=.0024, lift=.016, curl=.004, name='parked'); K.aim(pl, (P['plane'][0], P['plane'][1], .052), (-.86, -.50, -.10), (-.05, -.38, .9))
    card(c[:1], (-.55, .80, -.15), .40, (1, .96, .90))
    return rec, dict(sun=s, campus=c, birds=bd, props=[pl] + pack((P['pack'][0], P['pack'][1]), float(os.environ.get('TURN', -26))), **him(os.environ.get('POSE', 'kick')))


# ---------------------------------------------------------------- what the sculptor made
RIG = os.path.join(os.path.dirname(L.SCRATCH), 'rig')


def newest(kind=''):
    f = [p for p in glob.glob(RIG + '/v*.blend') if re.search(r'/v\d+%s\.blend$' % kind, p)]
    return max(f, key=lambda p: int(re.search(r'/v(\d+)', p).group(1))) if f else None


def bring(path, want=None):
    with bpy.data.libraries.load(path) as (src, dst): dst.objects = [n for n in src.objects if want is None or n in want]
    out = [o for o in dst.objects if o is not None]
    for o in out:
        if o.name not in bpy.context.scene.collection.objects: bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.update(); return out


def him(pose, paper=None):
    """Bruno, only when asked for (BRUNO=1, or BRUNO=path to a model)"""
    b = os.environ.get('BRUNO')
    if not b: return {}
    import stills
    f = b if b.endswith('.blend') else newest('-hero') or newest()
    return dict(bruno=stills.bruno(pose, f, sit=0 if paper else .9) + ([stills.craft(pose, paper())] if paper else []))


def pack(at, turn, size=1.0):
    """the bag from Bruno's back, stood on its bottom, front pocket towards us"""
    from mathutils import Matrix, Vector
    f = newest('-hero') or newest()
    if not f: return []
    objs = [o for o in bring(f, ('pack', 'strapsDown')) if o.type == 'MESH']
    for o in objs:
        w = o.matrix_world.copy(); o.parent = None; o.matrix_world = w; o.hide_render = False
        for m in [m for m in o.modifiers if m.type == 'ARMATURE']: o.modifiers.remove(m)
    bpy.context.view_layer.update()
    P = np.concatenate([np.array([tuple(o.matrix_world @ v.co) for v in o.data.vertices]) for o in objs]); c = (P.min(0) + P.max(0)) / 2
    M = Matrix.Translation((at[0], at[1], 0)) @ Matrix.Rotation(math.radians(180 + turn), 4, 'Z') @ Matrix.Scale(size, 4) @ Matrix.Translation((-c[0], -c[1], -P.min(0)[2]))
    for o in objs: o.matrix_world = M @ o.matrix_world
    return objs


# ---------------------------------------------------------------- rendering
KEY = {}                                                   # a key colour for one layer alone, if it ever needs one: {('terrace', 'bruno'): (r, g, b)}. Bruno had a pinker one for a while: right on his forehead, pink in his face
ONTO = dict(campus=('sun',), bruno=())                     # which earlier layers a shadow also falls on


def note(kind, name, box, ppu):
    import json
    f = '%s/work/%s.json' % (L.SCRATCH, kind); J = json.load(open(f)) if os.path.exists(f) else {}; J[name] = dict(box=[float(b) for b in box], ppu=ppu); json.dump(J, open(f, 'w'), indent=1)


def shoot(kind, name, objs, rec, groups, box, ppu, spp, tag=''):
    """the thing by itself, then the wall or floor with and without it"""
    w = '%s/work/%s%s-%s-' % (L.SCRATCH, kind, tag, name); os.makedirs(L.SCRATCH + '/work', exist_ok=True); every = [o for g in groups.values() for o in g]
    K.hide(every); K.hide(objs, False); K.hide(rec, False)
    for o in rec: o.is_holdout = True
    key = bpy.data.objects['key'].data; c = tuple(key.color); own = os.environ.get('FACE') if name == 'bruno' else None; key.color = [float(v) for v in own.split(',')] if own else KEY.get((kind, name), c)
    K.render(w + 'thing.exr', box, ppu, spp); key.color = c
    for o in rec: o.is_holdout = False
    if not tag: note(kind, name, box, ppu)
    behind = [o for n in ONTO.get(name, ()) for o in groups.get(n, [])]; K.hide(behind, False); q = ppu / 2
    K.see(objs, False); K.render(w + 'dark.exr', box, q, spp); K.hide(objs); K.render(w + 'bare.exr', box, q, max(32, spp // 2)); K.see(objs, True)


# each layer has its own window and sharpness: only what is there gets computed
FINAL = dict(morning=dict(sun=((-.32, -.02, .78, .86), 800), campus=((-.62, -.16, 1.62, .74), 520), bruno=((.10, -.30, 2.45, 1.42), 520)),
             terrace=dict(sun=((-1.36, -.03, .02, .90), 460), campus=((-2.05, -.22, 1.05, .98), 460), birds=((-.48, .46, .22, .88), 460), props=((.15, -.30, 1.60, .62), 460), bruno=((.60, -.60, 2.60, 1.20), 520)))


def main(kind, what, ppu=300, spp=32, box=None, tag=''):
    K.reset(); final, ppu, spp = ppu == 'final', 999. if ppu == 'final' else float(ppu), int(spp)
    if 'bruno' in what: os.environ.setdefault('BRUNO', '1')
    rec, groups = globals()[kind](quick=ppu < 260); w = '%s/work/%s%s-%s.exr' % (L.SCRATCH, kind, tag, what); os.makedirs(L.SCRATCH + '/work', exist_ok=True)
    box = tuple(float(v) for v in box.split(',')) if box and box != '-' else L.MORNING if kind == 'morning' else (-2.0, -.44, 2.0, 1.0)
    if what == 'plate': K.render(w, box, ppu, spp); return
    if what == 'wall': K.hide([o for g in groups.values() for o in g]); K.render(w, box, ppu, spp); return
    for n in groups if what == 'all' else what.split('+'): shoot(kind, n, groups[n], rec, groups, *(FINAL[kind][n] if final else (box, ppu)), spp, tag)


if __name__ == '__main__': main(*sys.argv[1:])
