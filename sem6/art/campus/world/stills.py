"""Bruno for the big stills: the sculptor's dense body, standing exactly as the living stage has him at rest (poses/stage.json, see pose.mjs).

The bones are not used through Blender. The stage's own skin matrices move the points, so the still and the living one cannot drift apart."""
import json, math, os
import numpy as np
import bpy
import layout as L, kit as K, plane

C = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)      # stage axes (y up, z towards us) to ours


def ours(s):
    s = np.array(s, float).reshape(3, 4); return C @ s[:, :3] @ C.T, C @ s[:, 3]


def legs(thigh):
    """the sculptor's own rule for how the trouser legs fold"""
    import sys
    there = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../bruno'))
    if there not in sys.path: sys.path.append(there)          # last, so that nothing of ours is hidden by a file of the same name
    import poses; return poses.leg_shapes(thigh)


def inside(me, co, much=float(os.environ.get('INSIDE', .010)), lo=.135, hi=.170):
    """the part of the leg that hides in the trousers, drawn in a little, so that no skin comes through the cloth when he sits. The living one does the same"""
    nr = np.empty(len(co) * 3, np.float32); me.vertex_normals.foreach_get('vector', nr); t = np.clip((co[:, 2] - lo) / (hi - lo), 0, 1); return co - nr.reshape(-1, 3) * (much * t * t * (3 - 2 * t))[:, None]


def bruno(pose, file, wink=None, smile=None, sit=0, packed=None, fix=None):
    """link him in, bend him, freeze him. Returns his meshes."""
    import scenes
    wink = float(os.environ.get('WINK', 0)) if wink is None else wink          # open eyes, as the living one rests; WINK=1 for a picture that answers a tap
    J = json.load(open(os.environ.get('POSES', L.SCRATCH + '/poses/stage.json')))[pose]; out = []; face, hand = J['face'], J['hand']; packed = J['pack'] if packed is None else packed
    val = dict(blinkL=0, blinkR=wink, smile=face['smile'] if smile is None else smile, oh=0, **(dict(sit=sit) if sit else {})); S = {n: ours(b['skin']) for n, b in J['bones'].items()}
    if fix: fix(S)
    h = np.linalg.inv(S['hips'][0]); val.update(legs({k: h @ S['thigh' + k][0] for k in 'LR'}))   # the sculptor's rule for the folds. The living one knows only the seat and lifts the shirt over it; here the rule alone is clean
    for o in scenes.bring(file):
        if o.type != 'MESH' or (o.name.split('.')[0] in ('pack', 'straps') and not packed) or o.name.startswith('strapsDown'): bpy.data.objects.remove(o); continue
        n = o.name.split('.')[0]; me = o.data; co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3).astype(float); base = co.copy()
        if me.shape_keys:
            kb = me.shape_keys.key_blocks; b = np.empty(len(co) * 3, np.float32); kb[0].data.foreach_get('co', b); base = b.reshape(-1, 3).astype(float); co = base.copy()
            for k in kb[1:]:
                v = val.get(k.name, hand.get(k.name + n[-1], face.get(k.name, 0)))
                if v: k.data.foreach_get('co', b); co += v * (b.reshape(-1, 3) - base)
            o.shape_key_clear()
        if n.startswith('legs'): co = inside(me, co)
        names = [g.name for g in o.vertex_groups]; G = np.zeros((len(co), 3, 4)); W = np.zeros(len(co))
        if n in ('eyeL', 'eyeR'): R, t = ours(J['eyes'][n[-1]]); new = co @ R.T + t
        else:
            M = np.stack([np.concatenate([S[g][0], S[g][1][:, None]], 1) if g in S else np.eye(3, 4) for g in names])
            for v in me.vertices:
                for g in v.groups: G[v.index] += g.weight * M[g.group]; W[v.index] += g.weight
            G[W == 0] = np.concatenate([S['hips'][0], S['hips'][1][:, None]], 1); W[W == 0] = 1; G /= W[:, None, None]; new = np.einsum('nij,nj->ni', G[:, :, :3], co) + G[:, :, 3]
        o.parent = None; o.matrix_world.identity()
        for m in [m for m in o.modifiers if m.type == 'ARMATURE']: o.modifiers.remove(m)
        me.vertices.foreach_set('co', new.astype(np.float32).ravel()); me.update(); o.hide_render = False; out.append(o)
    return out


def craft(pose, mats):
    """the plane he stands on"""
    J = json.load(open(os.environ.get('POSES', L.SCRATCH + '/poses/stage.json')))[pose]['plane']; o = plane.build(mats, name='craft'); co = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3).astype(float)
    k, l, r = (ours(s) for s in J); w = np.clip(np.abs(co[:, 0]) / (plane.SPAN / 2), 0, 1) ** 1.15; w[co[:, 2] < -.01] = 0; side = np.where((co[:, 0] > 0)[:, None], co @ l[0].T + l[1], co @ r[0].T + r[1])
    o.data.vertices.foreach_set('co', ((co @ k[0].T + k[1]) * (1 - w[:, None]) + side * w[:, None]).astype(np.float32).ravel()); o.data.update(); return o
