"""Both sets, built properly.

python scenes.py <morning|terrace> <layer|a+b|all|light|plate> [ppu] [samples] [x0,z0,x1,z1] [tag]
Layers are kept as linear EXR in work/ so a long render can be done in pieces; compose.py turns them into pictures."""
import glob, math, os, re, sys
import numpy as np
import bpy
import layout as L, kit as K, building, plane, garden as G
from kit import mat, obj

idn = lambda p: tuple(p)
lin_ = K.lin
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


def spare(o, crowns):
    """a second sun, the same as the first, that lights only o and looks past these crowns"""
    key = bpy.data.objects['key']; k2 = bpy.data.objects.new('key2', key.data); k2.rotation_euler = key.rotation_euler; bpy.context.scene.collection.objects.link(k2)
    def group(name, things, state): c = bpy.data.collections.new(name); [c.objects.link(x) for x in things]; [setattr(x.light_linking, 'link_state', state) for x in c.collection_objects]; return c
    key.light_linking.receiver_collection = group('not' + o.name, [o], 'EXCLUDE'); k2.light_linking.receiver_collection = group('only' + o.name, [o], 'INCLUDE'); k2.light_linking.blocker_collection = group('past' + o.name, crowns, 'EXCLUDE')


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
    w = K.Boxes(); w.box((-9, L.WALL, -2), (9, 1.2, 6), idn, 0); a = w.build('wall', [mat('wall', L.WALL_PAINT, .95, bump=[('noise', 2.2, .05, .04), ('noise', 170, .20, .0020)], var=(3, .012))])
    w = K.Boxes(); w.box((-9, 0, -4), (9, 1.2, 0), idn, .016); b = w.build('ledge', [mat('ledge', L.LEDGE_PAINT, .95, bump=[('noise', 52, .18, .008), ('noise', 210, .30, .0035)], var=(4, .03))])
    return [a, b]


def streak():
    """what throws the streaks of evening light on the wall: soft bars far outside the picture that let most of the sun through. Seen only by the sun"""
    from mathutils import Vector
    d = Vector(L.SUNSET['dir']); out = []; m = bpy.data.materials.new('beam'); m.use_nodes = True; N, K_ = m.node_tree.nodes, m.node_tree.links; N.clear(); t = N.new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value = (BEAM,) * 3 + (1,); K_.new(t.outputs[0], N.new('ShaderNodeOutputMaterial').inputs[0])
    for n, (x0, z0, x1, z1, wide) in enumerate(STREAKS):
        a, b = (Vector((x, L.WALL, z)) - d * 6.0 for x, z in ((x0, z0), (x1, z1))); s = Vector((-(z1 - z0), 0, x1 - x0)).normalized() * wide / 2
        o = obj('beam%d' % n, [tuple(p) for p in (a - s, b - s, b + s, a + s)], [(0, 1, 2, 3)], m); o.visible_camera = o.visible_diffuse = o.visible_glossy = False; out.append(o)
    return out


# the shade between the streaks, where it falls on the wall: from x, z to x, z, width. They end before the ledge. BEAM: how much sun comes through
STREAKS, BEAM = [(-2.5, 1.02, -1.52, .30, .20), (-2.5, .62, -1.60, -.02, .12), (-2.2, 1.12, -1.28, .50, .07)], .50


def terrace(quick=False):
    K.sun(L.SUNSET); P = L.PLACES['terrace']; rec = terrace_wall()
    cream = '#f5e2c8'; cast = mat('cast', '#f5dcb7', .88, bump=[('noise', 240, .18, .0014)], inner=(.055, .033, .012)); house = [mat('plaster', cream, .9, bump=[('noise', 150, .16, .0016), ('noise', 30, .08, .005)], var=(9, .025)), mat('deep', '#c6955f', .9), mat('railing', '#f9e9d0', .6)]
    c = [building.long_campus(house)]; hall = c[0]
    c += G.smooth_tree('oak', G.OAK, (-1.545, .105, 0), .795, cast) + G.smooth_tree('elm', G.ELM, (.046, .048, 0), .500, cast, seed=8)
    spare(hall, c[-2:])                                   # the small tree keeps its shade on the wall, off the fine lattice behind it
    c += G.mound('bush1', (-1.640, .150, 0), .47, .158, .0440, cast, lean=-.14) + G.mound('bush2', (-.212, .098, 0), .345, .096, .0375, cast, seed=6, lean=.12) + G.mound('bush3', (.100, .080, 0), .110, .044, .0330, cast, seed=7)
    sx, sz, r = P['sun']; k = 1 + .53 / L.D; s = G.felt_sun((sx * k, .549, L.H + (sz - L.H) * k), r * k, '#e16d29', None, thick=.026, fuzz=.3 if quick else .55)
    bd = [G.gull((bx * 1.055, .515, L.H + (bz - L.H) * 1.055), sp * 1.06, t, f, mat('gull', '#fff3e0', .8, inner=(.05, .035, .018))) for (bx, bz, sp, t), f in zip(P['birds'], (.9, 1.05))]
    pl = plane.dart(paper(), P['plane'], 1.08)
    return rec, dict(sun=s, campus=c, birds=bd, props=[pl] + pack((P['pack'][0], P['pack'][1]), float(os.environ.get('TURN', -40)), 1.09), **him(os.environ.get('POSE', 'terrace')))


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


def teeth(metal, tape):
    """the zip that runs over the bag: two rows of metal teeth on a dark tape, laid along the sculptor's own outline"""
    import sys
    there = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../bruno'))
    if there not in sys.path: sys.path.append(there)
    import importlib; B = importlib.import_module('pack'); n = 720; P = B.soft(np.stack([B._arch(n, -.0006)[:, 0], np.full(n, .1440), B._arch(n, -.0006)[:, 1]], -1)); keep = P[:, 2] > .33; i0 = int(np.argmin(np.where(keep, P[:, 0] * 0 + np.arange(n), 9e9)))
    d = np.linalg.norm(np.roll(P, -1, 0) - P, axis=1); s_ = np.concatenate([[0], np.cumsum(d)[:-1]]); step = .0040; t = np.arange(0, s_[-1], step); Q = np.stack([np.interp(t, s_, P[:, k]) for k in range(3)], -1); T = np.stack([np.interp(t + 1e-3, s_, P[:, k]) for k in range(3)], -1) - Q; T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9
    w = K.Boxes(); Y = np.array([0, 1., 0])
    for k, (q, u) in enumerate(zip(Q, T)):
        if q[2] < .335: continue
        o = np.cross(Y, u); o = -o if o @ (q - np.array([0, .144, .42])) < 0 else o; side = .0016 if k % 2 else -.0016
        w.box((-.00125, -.0026, -.0008), (.00125, .0026, .0022), lambda p, q=q, u=u, o=o, side=side: tuple(q + u * p[0] + Y * (p[1] + side) + o * p[2]), .0005)
    return w.build('teeth', [metal])


def pack(at, turn, size=1.0):
    """the bag from Bruno's back, stood on its bottom, front pocket towards us"""
    from mathutils import Matrix, Vector
    f = newest('-hero') or newest()
    if not f: return []
    objs = [o for o in bring(f, ('pack', 'strapsDown')) if o.type == 'MESH']
    for o in objs:
        w = o.matrix_world.copy(); o.parent = None; o.matrix_world = w; o.hide_render = False
        for m in [m for m in o.modifiers if m.type == 'ARMATURE']: o.modifiers.remove(m)
    mats = {m.name.split('.')[0]: m for o in objs for m in o.data.materials}; cloth(mats.get('pack')); objs.append(teeth(mat('zip', '#d9d2c6', .32), None)); z = objs[-1].data.materials[0]; next(n for n in z.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Metallic'].default_value = .85
    bpy.context.view_layer.update()
    P = np.concatenate([np.array([tuple(o.matrix_world @ v.co) for v in o.data.vertices]) for o in objs]); c = (P.min(0) + P.max(0)) / 2
    M = Matrix.Translation((at[0], at[1], 0)) @ Matrix.Rotation(math.radians(180 + turn), 4, 'Z') @ Matrix.Scale(size, 4) @ Matrix.Translation((-c[0], -c[1], -P.min(0)[2]))
    for o in objs: o.matrix_world = M @ o.matrix_world
    return objs


CANVAS = '#3f342a'                                         # charcoal in evening sun


def cloth(m):
    """his bag's charcoal a little lighter for the sunset, with a real over and under weave"""
    if not m: return
    nt = m.node_tree; N, K_ = nt.nodes, nt.links; p = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); [K_.remove(l) for s_ in ('Base Color', 'Normal') for l in list(p.inputs[s_].links)]
    ink = N.new('ShaderNodeAttribute'); ink.attribute_name = 'Ink'; rest = N.new('ShaderNodeAttribute'); rest.attribute_name = 'Rest'; x = N.new('ShaderNodeVectorMath'); x.operation = 'MULTIPLY'; x.inputs[0].default_value = lin_(CANVAS); K_.new(ink.outputs['Color'], x.inputs[1])
    s = N.new('ShaderNodeSeparateXYZ'); K_.new(rest.outputs['Vector'], s.inputs[0]); k = 1900.                                # threads: about 300 to one Bruno
    def op(f, a, b=None):
        n = N.new('ShaderNodeMath'); n.operation = f
        for i, v in enumerate((a, b)):
            if v is None: continue
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: K_.new(v, n.inputs[i])
        return n.outputs[0]
    u = op('ADD', s.outputs[0], s.outputs[1]); weave = op('MULTIPLY', op('SINE', op('MULTIPLY', u, k)), op('SINE', op('MULTIPLY', s.outputs[2], k)))
    t = N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 90; t.inputs['Detail'].default_value = 4; K_.new(rest.outputs['Vector'], t.inputs['Vector']); r = N.new('ShaderNodeMapRange'); K_.new(t.outputs[0], r.inputs['Value'])
    for n_, v in zip(('From Min', 'From Max', 'To Min', 'To Max'), (.3, .7, .80, 1.20)): r.inputs[n_].default_value = v
    v = N.new('ShaderNodeVectorMath'); v.operation = 'SCALE'; K_.new(x.outputs[0], v.inputs[0]); K_.new(r.outputs[0], v.inputs['Scale']); K_.new(v.outputs[0], p.inputs['Base Color'])
    b1 = N.new('ShaderNodeBump'); b1.inputs['Strength'].default_value = .35; b1.inputs['Distance'].default_value = .0010; K_.new(weave, b1.inputs['Height']); b2 = N.new('ShaderNodeBump'); b2.inputs['Strength'].default_value = .5; b2.inputs['Distance'].default_value = .0022; K_.new(t.outputs[0], b2.inputs['Height']); K_.new(b1.outputs[0], b2.inputs['Normal']); K_.new(b2.outputs[0], p.inputs['Normal'])
    p.inputs['Roughness'].default_value = .68; p.inputs['Specular IOR Level'].default_value = .32; p.inputs['Sheen Weight'].default_value = .06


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
FINAL = dict(morning=dict(sun=((-.32, -.02, .78, .86), 800), campus=((-.62, -.16, 1.62, .74), 520), bruno=((.10, -.30, 2.45, 1.60), 520)),
             terrace=dict(sun=((-1.36, -.03, .02, .90), 460), campus=((-2.05, -.22, 1.05, .98), 460), birds=((-.48, .46, .22, .88), 460), props=((.15, -.30, 1.60, .62), 460), bruno=((.60, -.60, 2.60, 1.20), 520)))


def main(kind, what, ppu=300, spp=32, box=None, tag=''):
    K.reset(); final, ppu, spp = ppu == 'final', 999. if ppu == 'final' else float(ppu), int(spp)
    if 'bruno' in what: os.environ.setdefault('BRUNO', '1')
    rec, groups = globals()[kind](quick=ppu < 260); w = '%s/work/%s%s-%s.exr' % (L.SCRATCH, kind, tag, what); os.makedirs(L.SCRATCH + '/work', exist_ok=True)
    box = tuple(float(v) for v in box.split(',')) if box and box != '-' else L.MORNING if kind == 'morning' else (-2.0, -.44, 2.0, 1.0)
    if what == 'plate': streak() if kind == 'terrace' else 0; K.render(w, box, ppu, spp); return
    if what == 'light': streak(); K.hide([o for g in groups.values() for o in g]); K.render(w, box, ppu, spp); return      # the bare wall with the streaks of sun
    for n in groups if what == 'all' else what.split('+'): shoot(kind, n, groups[n], rec, groups, *(FINAL[kind][n] if final else (box, ppu)), spp, tag)


if __name__ == '__main__': main(*sys.argv[1:])
