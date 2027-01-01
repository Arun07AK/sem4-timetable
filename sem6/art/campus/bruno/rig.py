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
def leg_w(V, side, z0=(.275, .205), kn=(.192, .140), an=(.150, .088)):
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
            w = lerp(.30, 1, sstep(-.020, .045, t))
            for q in W: W[q][a:b] = 0
            W['chest'][a:b] = 1 - w; W['upperArm'+k][a:b] = w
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

# ------------------------------------------------------------------ materials (sRGB, roughness, extras)
MAT = dict(ivory=('#efe6da', .55, {}), hood=('#3a3633', .62, {}), tee=('#c3e011', .78, {}), shorts=('#2b2929', .85, {}), shoe=('#f4f1ec', .55, {}), sole=('#efebe4', .60, {}), sock=('#f2eee8', .9, {}),
           lime=('#cdea12', .40, {}), gloss=('#0c0b0c', .16, {}), glint=('#ffffff', .30, {}), pack=('#2a2827', .88, {}), buckle=('#232222', .45, {}), metal=('#b9b9bb', .30, {'metal': 1.}))
def lin(h):
    c = A([int(h[i:i+2], 16) for i in (1, 3, 5)])/255; return np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4)
def material(n):
    m = bpy.data.materials.get(n)
    if m: return m
    h, r, x = MAT[n]; m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*lin(h), 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = x.get('metal', 0)
    m.diffuse_color = (*lin(h), 1); return m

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
    c = np.ones((len(p.V), 4), np.float32); col = p.C if color is None else color
    c[:, :3] = col[:, None] if col.ndim == 1 else col
    ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', c.ravel()); me.color_attributes.active_color = ca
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
