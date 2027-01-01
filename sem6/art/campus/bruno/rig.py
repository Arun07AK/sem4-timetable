"""Skeleton, skin weights, materials, and the trip into Blender."""
import bpy, numpy as np
from mathutils import Vector, Matrix
from geo import *
import head, cloth, limbs, shoe, pack as packmod

L_ = lambda v: tuple(v)
SH, EL, WR, TIP = limbs.SH, limbs.EL, limbs.WR, limbs.TIP
HIP, KNEE, ANKLE, BALL, TOE = A([.0740, -.026, .2500]), A([.0775, -.015, .1660]), A([.0830, -.002, .0720]), A([.1020, -.095, .0250]), A([.1165, -.172, .0250])
# name: (parent, head, tail, direction the bone's local Z faces)
UP, DOWN, FWD = (0, -1, 0), (0, 1, 0), (0, 0, -1)
def skeleton():
    B = dict(root=(None, (0, 0, 0), (0, 0, .10), UP), hips=('root', (0, -.028, .250), (0, -.030, .325), UP), spine=('hips', (0, -.030, .325), (0, -.032, .410), UP),
             chest=('spine', (0, -.032, .410), (0, -.022, .545), UP), neck=('chest', (0, -.022, .545), (0, -.012, .585), UP), head=('neck', (0, -.012, .585), (0, -.012, .990), UP),
             pack=('chest', (0, .078, .530), (0, .078, .600), UP))
    cen = A([0, .04, head.FC_Z])   # from here a glance slides the eye along the dome
    for s, k in ((1, 'L'), (-1, 'R')):
        m = A([s, 1, 1]); a = unit(head.EAR_AX); c = head.BUN + a*.0415*s
        B['ear'+k] = ('head', L_(head.BUN + a*.018*s - A([0, .012, .052])), L_(c + A([-.008, .018, .050])), UP)
        B['look'+k] = ('head', L_(cen + A([0, 0, .0])), L_(cen + A([0, 0, .05])), UP)
        for n, p, h, t, z in (('upperArm', 'chest', SH, EL, DOWN), ('forearm', 'upperArm', EL, WR, DOWN), ('hand', 'forearm', WR, TIP, DOWN),
                              ('thigh', 'hips', HIP, KNEE, DOWN), ('shin', 'thigh', KNEE, ANKLE, DOWN), ('foot', 'shin', ANKLE, BALL, FWD), ('toe', 'foot', BALL, TOE, FWD)):
            B[n+k] = (p if p in ('chest', 'hips') else p+k, L_(h*m), L_(t*m), z)
    return B
SK = skeleton()

# ------------------------------------------------------------------ weights
def W_zero(p): return {b: np.zeros(len(p.V)) for b in SK}
def torso(V):
    z = V[:, 2]; a = sstep(.290, .375, z); b = sstep(.365, .470, z); return dict(hips=1-a, spine=a*(1-b), chest=a*b)
def norm(W):
    t = sum(W.values()); return {k: v/t for k, v in W.items() if v.max() > 1e-4}
def shoulder_pull(V, W, amt=.55):
    """Shirt near the armhole goes part of the way with the arm."""
    for s, k in ((1, 'L'), (-1, 'R')):
        d = np.linalg.norm((V - A([.128*s, -.028, .500])) * A([1, .8, .9]), axis=1); w = amt*sstep(.070, .012, d)*(V[:, 0]*s > .05)
        for b in ('hips', 'spine', 'chest'): W[b] = W[b]*(1 - w)
        W['upperArm'+k] = W.get('upperArm'+k, 0) + w
    return W
def leg_w(V, side, z0=(.268, .222), kn=(.192, .140), an=(.182, .134)):
    z = V[:, 2]; t = sstep(*z0, z); k = sstep(*kn, z); f = sstep(*an, z)
    return {'hips': 1-t, 'thigh'+side: t*(1-k), 'shin'+side: t*k*(1-f), 'foot'+side: t*k*f}

def weights(p):
    V = p.V; n = p.name
    if n in ('hood', 'cheeks', 'mouth'): return dict(head=np.ones(len(V)))
    if n == 'face':
        h = np.ones(len(V)); a, b = p.tags['neck']; h[a:b] = sstep(.550, .592, V[a:b, 2]); return dict(head=h, chest=1 - h)
    if n == 'ears':
        w = {}
        for s in 'LR': a, b = p.tags['ear'+s]; q = np.zeros(len(V)); q[a:b] = 1; w['ear'+s] = q
        return w
    if n.startswith('eye'): return {'look'+n[-1]: np.ones(len(V))}
    if n.startswith('arm'): return norm(p.W)
    if n == 'tee':
        W = shoulder_pull(V, torso(V)); 
        for s, k in ((1, 'L'), (-1, 'R')):
            a, b = p.tags['sleeve'+k]; X = V[a:b]*A([s, 1, 1]); d = unit(limbs.EL - limbs.SH); t = (X - limbs.SH) @ d
            w = sstep(-.052, .040, t)
            for q in W: W[q][a:b] = 0
            f = spline([(-.1, 0), (.0682, 0), (.0924, .18), (.1089, .52), (.1240, .84), (.16, 1)], t)[:, 0]      # the cuff goes along with the elbow, as the arm in it does
            W['chest'][a:b] = 1 - w; W['upperArm'+k][a:b] = w*(1 - f); W.setdefault('forearm'+k, np.zeros(len(V)))[a:b] = w*f
        return norm(W)
    if n == 'shorts':
        W = {b: np.zeros(len(V)) for b in ('hips', 'thighL', 'thighR')}; z = V[:, 2]
        for s, k in ((1, 'L'), (-1, 'R')):
            m = V[:, 0]*s >= 0; t = sstep(.285, .205, z)*lerp(.55, 1, sstep(.0, .05, abs(V[:, 0]))); t = np.where(z < .215, np.maximum(t, sstep(.245, .212, z)), t)
            W['thigh'+k] = np.where(m, t, 0)
        W['hips'] = 1 - W['thighL'] - W['thighR']; return norm(W)
    if n == 'legs':
        W = {}
        for k in 'LR':
            for t in ('leg', 'sock'):
                a, b = p.tags[t+k]
                for q, w in leg_w(V[a:b], k).items(): W.setdefault(q, np.zeros(len(V)))[a:b] = w
        return norm(W)
    if n.startswith('shoe'):
        k = n[-1]; s = 1 if k == 'L' else -1; P = V*A([s, 1, 1]); d = unit((TOE - BALL)*A([1, 1, 0])); t = (P - BALL) @ d
        w = sstep(-.018, .022, t); return norm({'foot'+k: 1 - w, 'toe'+k: w})
    if n in ('pack', 'strapsDown'): return dict(pack=np.ones(len(V)))
    if n == 'straps':
        W = shoulder_pull(V, torso(V), .30); y = V[:, 1]; q = sstep(.040, .078, y)
        W = {k: w*(1-q) for k, w in W.items()}; W['pack'] = q; return norm(W)
    raise KeyError(n)

def sides(p, name):
    """The same shape for one leg at a time."""
    S = p.S.pop(name)
    for s, k in ((1, 'L'), (-1, 'R')): p.S[name+k] = np.where(p.V[:, :1]*s > 0, S, p.V)
def carried(p, turns):
    """What the bones do to each point: its matrix and its move."""
    M = np.zeros((len(p.V), 3, 3)); t = np.zeros((len(p.V), 3))
    for b, w in weights(p).items():
        r, o = turns.get(b, (np.eye(3), np.zeros(3))); M += w[:, None, None]*r; t += w[:, None]*o
    return M, t
def back(M, t, T): return np.linalg.solve(M, (T - t)[..., None])[..., 0]
def add_shapes(P):
    """Shapes that follow the thighs: sit, wide, deep. Each is designed where it will be seen, then taken back through the bones, so it lands exactly when the thigh is there."""
    import poses; by = {p.name: p for p in P}
    if 'tee' in by:
        p = by['tee']; p.S['sit'] = cloth.tee_sit(p.V); p.S['deepL'] = cloth.tee_deep(p.V, 1); p.S['deepR'] = cloth.tee_deep(p.V, -1)
        for a, b in (p.tags['sleeveL'], p.tags['sleeveR']):
            for S in p.S.values(): S[a:b] = p.V[a:b]      # sleeves only follow the arms
    for name in poses.ANCHOR:
        q = poses.ANCHOR[name](); hr, hp = q.fk('hips'); hp = hp - hr @ A(SK['hips'][1]); G = {}
        for b in SK:
            r, h = q.fk(b); r, h = hr.T @ r, hr.T @ (h - hp); G[b] = (r, h - r @ A(SK[b][1]))      # all seen from the hips
        if 'shorts' in by:
            p = by['shorts']; T = cloth.shorts_to(p, name, {k: (poses.hang(k), G['thigh'+k][0] @ poses.hang(k)) for k in 'LR'}); H = {};
            for k in 'LR': h = A(SK['thigh'+k][1]); u = poses.hang(k); r = G['thigh'+k][0] @ (np.eye(3) + .2*np.outer(u, u)); H['thigh'+k] = (r, h - r @ h)      # thighs are usually stretched a little
            p.S[name] = back(*carried(p, H), T); sides(p, name)
        if 'legs' in by:
            # a full round knee: the shin comes up, turns over and runs back into the trouser leg
            p = by['legs']; M, t = carried(p, G); N = np.einsum('kij,kj->ki', M, p.V) + t; z0, z1, z2, turn = .146, .196, .234, .020; T = N.copy()
            for k, s in (('L', 1), ('R', -1)):
                a, b = p.tags['leg'+k]; V = p.V[a:b]; r, o = G['shin'+k]; z = V[:, 2]; c = A(SK['shin'+k][1]); cl = cloth.leg_path(z)*A([s, 1, 1]); J = lambda n_: G[n_][0] @ A(SK[n_][1]) + G[n_][1]
                to = unit(r.T @ (J('thigh'+k) - J('shin'+k))); up = A([0, 0, 1.]); e = unit(to - up*to[2]); side = np.cross(e, up); full = np.arccos(np.clip(to[2], -1, 1)); how = sstep(25, 70, np.degrees(full))
                d = V[:, :2] - cl[:, :2]; rr = np.linalg.norm(d, axis=1); d = d/np.maximum(rr, 1e-6)[:, None]; d = np.hstack([d, 0*d[:, :1]])
                ph = (full*np.clip((z - z0)/(z1 - z0), 0, 1))[:, None]; bk = np.clip((z - z1)/(z2 - z1), 0, 1); R_ = np.sqrt(np.clip(1 - bk**3, 0, 1)); tip = np.cos(ph)*e - np.sin(ph)*up
                hx = .0565*R_; hv = lerp(.0550, .0490, np.clip(ph[:, 0]/(np.pi/2), 0, 1))*R_; cen = np.stack([np.full(len(z), c[0]), np.full(len(z), c[1] + .004), np.minimum(z, .139)], -1) + turn*((1 - np.cos(ph))*e + np.sin(ph)*up) + (.052*bk)[:, None]*to
                X = cen + (d@side*hx)[:, None]*side + (d@e*hv)[:, None]*tip; T[a:b] = lerp(N[a:b], X @ r.T + o, (how*sstep(.138, .158, z))[:, None])
            p.S[name] = back(M, t, T); sides(p, name)

# ------------------------------------------------------------------ materials (sRGB, roughness, extras)
# name: colour, roughness, specular, sheen, metal, fabric
MAT = dict(ivory=('#f4e6d8', .58, .22, .10, 0, 'flock'), hood=('#272423', .64, .18, .30, 0, 'fleece'), tee=('#cbda0a', .88, .15, .12, 0, 'jersey'), shorts=('#292725', .80, .16, .10, 0, 'twill'),
           shoe=('#eeeae5', .55, .32, 0, 0, 'leather'), sole=('#eae5df', .62, .30, 0, 0, None), sock=('#ece8e3', .92, .15, .2, 0, 'rib'), lime=('#d0e004', .50, .14, 0, 0, None), gloss=('#090808', .12, .30, 0, 0, None),
           glint=('#ffffff', .30, .50, 0, 0, None), pack=('#2a2827', .74, .20, .10, 0, 'canvas'), buckle=('#1b1a1a', .42, .40, 0, 0, None), metal=('#c9c9ca', .28, .50, 0, 1, None))
def lin(h):
    c = A([int(h[i:i+2], 16) for i in (1, 3, 5)])/255; return np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4)
def material(n):
    m = bpy.data.materials.get(n)
    if m: return m
    h, r, sp, sh, me, fab = MAT[n]; m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; I = b.inputs
    I['Base Color'].default_value = (*lin(h), 1); I['Roughness'].default_value = r; I['Metallic'].default_value = me; m.diffuse_color = (*lin(h), 1); return m

FABRIC = dict(  # grain: noise scale, strength, depth, and how much the colour itself is flecked
    flock=(230, .30, .0008, .03), fleece=(210, 1., .0014, .20), jersey=(330, .70, .0010, .05), twill=(250, .9, .0013, .22), leather=(150, .16, .0006, .02), rib=(200, .40, .0010, .05), canvas=(250, 1., .0022, .32))
def dress(level, ao=False):
    """Real cloth for the still pictures: stitch ink, grain and weave, all fixed to the resting body so nothing swims when he moves."""
    for n, (h, r, sp, sh, me, fab) in MAT.items():
        m = bpy.data.materials.get(n)
        if not m: continue
        T = m.node_tree; N, K = T.nodes, T.links; b = N['Principled BSDF']; I = b.inputs; I['Specular IOR Level'].default_value = sp
        if level != 'hero': continue
        if sh: I['Sheen Weight'].default_value = sh; I['Sheen Roughness'].default_value = .5; I['Sheen Tint'].default_value = (*np.minimum(lin(h)*2 + .05, 1), 1)
        if n == 'ivory': I['Subsurface Weight'].default_value = .35; I['Subsurface Radius'].default_value = (1, .52, .32); I['Subsurface Scale'].default_value = .018
        ink = N.new('ShaderNodeAttribute'); ink.attribute_name = 'Ink'; mix = N.new('ShaderNodeVectorMath'); mix.operation = 'MULTIPLY'; mix.inputs[0].default_value = lin(h); K.new(ink.outputs['Color'], mix.inputs[1]); K.new(mix.outputs[0], I['Base Color'])
        if not fab: continue
        sc, st, de, fl = FABRIC[fab]; rest = N.new('ShaderNodeAttribute'); rest.attribute_name = 'Rest'; last = [None]
        def bump_of(out, strength, depth):
            q = N.new('ShaderNodeBump'); q.inputs['Strength'].default_value = strength; q.inputs['Distance'].default_value = depth; K.new(out, q.inputs['Height'])
            if last[0]: K.new(last[0].outputs[0], q.inputs['Normal'])
            last[0] = q
        t = N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = sc; t.inputs['Detail'].default_value = 3; K.new(rest.outputs['Vector'], t.inputs['Vector']); bump_of(t.outputs[0], st, de)
        g = N.new('ShaderNodeMapRange'); g.inputs['From Min'].default_value = .32; g.inputs['From Max'].default_value = .68; g.inputs['To Min'].default_value = 1 - fl; g.inputs['To Max'].default_value = 1 + fl; K.new(t.outputs[0], g.inputs['Value'])
        v = N.new('ShaderNodeVectorMath'); v.operation = 'SCALE'; K.new(mix.outputs[0], v.inputs[0]); K.new(g.outputs[0], v.inputs['Scale']); K.new(v.outputs[0], I['Base Color'])
        K.new(last[0].outputs[0], I['Normal'])

def armature():
    a = bpy.data.armatures.new('Bruno'); o = bpy.data.objects.new('BrunoRig', a); bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.mode_set(mode='EDIT')
    for n, (p, h, t, z) in SK.items():
        b = a.edit_bones.new(n); b.head, b.tail = h, t; b.align_roll(Vector(z))
        if p: b.parent = a.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in o.pose.bones: b.rotation_mode = 'QUATERNION'
    return o

def to_object(p, rig, color=None):
    me = bpy.data.meshes.new(p.name); me.from_pydata(p.V.tolist(), [], p.F); names = list(dict.fromkeys(p.M))
    for n in names: me.materials.append(material(n))
    me.polygons.foreach_set('material_index', [names.index(m) for m in p.M]); me.polygons.foreach_set('use_smooth', [True]*len(p.F))
    c = np.ones((len(p.V), 4), np.float32); c[:, :3] = p.C[:, None] if color is None else color*p.C[:, None]; ink = np.ones_like(c); ink[:, :3] = p.C[:, None]
    k = me.attributes.new('Ink', 'FLOAT_COLOR', 'POINT'); k.data.foreach_set('color', ink.ravel()); k = me.attributes.new('Rest', 'FLOAT_VECTOR', 'POINT'); k.data.foreach_set('vector', p.V.astype(np.float32).ravel())
    ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', c.ravel()); me.color_attributes.active_color = ca; me.color_attributes.render_color_index = list(me.color_attributes).index(ca)
    o = bpy.data.objects.new(p.name, me); bpy.context.scene.collection.objects.link(o); o.parent = rig
    for b, w in weights(p).items():
        g = o.vertex_groups.new(name=b)
        for i in np.where(w > 1e-3)[0]: g.add([int(i)], float(w[i]), 'REPLACE')
    if p.S:
        o.shape_key_add(name='Basis', from_mix=False)
        for k, S in p.S.items():
            kb = o.shape_key_add(name=k, from_mix=False); kb.data.foreach_set('co', A(S, np.float32).ravel()); kb.value = 0; kb.slider_max = 1
    m = o.modifiers.new('Rig', 'ARMATURE'); m.object = rig; m.use_deform_preserve_volume = False
    me.update(); return o
