"""python build.py OUT [--levels live,web,hero]   Builds Bruno: OUT.blend/.glb (phones), OUT-web.glb (lighter), OUT-small.glb (a third), OUT-hero.blend (stills)."""
import sys, os, argparse, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from geo import *
import head, cloth, limbs, shoe, pack as packmod, rig as R

LEVEL = dict(
 web=dict(hood_n=40, hood_rim=5, hood_m=10, face_n=40, face_e=3, neck_n=14, face_m=7, eye_n=9, glint_n=5, cheek_n=7, mouth_n=(17, 5), ear_n=(18, 12), tee_n=36, tee_m=14, sleeve_n=18, sleeve_m=7,
          shorts_n=15, shorts_br=5, shorts_m=5, shorts_l=4, leg_t=4, leg_n=18, leg_m=8, rib=0, arm_level=1, sole_n=48, threads=9, thread_up=.0018, ribs=24, bar_n=2, bar_e=2, shoe_n=32, shoe_m=8, seam=0, tongue_m=6, tongue_n=10, lace_m=7, eyelet_n=6, lace_n=5,
          pack_n=32, pipe_m=4, flap_m=9, flap_n=5, pocket_n=24, handle_m=10, handle_n=8, pull_n=10, pull_m=4, strap_m=26, strap_n=8, buckle_n=12, buckle_m=5),
 live=dict(hood_n=64, hood_rim=7, hood_m=16, face_n=64, face_e=4, neck_n=20, face_m=11, eye_n=13, glint_n=7, cheek_n=9, mouth_n=(31, 9), ear_n=(34, 21), tee_n=44, tee_m=17, sleeve_n=30, sleeve_m=9,
          shorts_n=23, shorts_br=7, shorts_m=7, shorts_l=7, leg_t=5, leg_n=24, leg_m=10, rib=0, arm_level=2, sole_n=72, threads=26, thread_up=.0013, ribs=42, bar_n=4, bar_e=3, shoe_n=56, shoe_m=14, seam=0.8, tongue_m=10, tongue_n=16, lace_m=12, eyelet_n=8, lace_n=7,
          pack_n=48, pipe_m=5, flap_m=14, flap_n=5, pocket_n=36, handle_m=13, handle_n=8, pull_n=14, pull_m=5, strap_m=44, strap_n=8, buckle_n=16, buckle_m=6),
 # a third of the phone body, for weak phones and for moments when he is small: the same outline, bones, shapes and colours
 small=dict(hood_n=44, hood_rim=4, hood_m=8, face_n=40, face_e=3, neck_n=10, face_m=6, eye_n=9, glint_n=5, cheek_n=6, mouth_n=(15, 5), ear_n=(16, 10), tee_n=28, tee_m=11, sleeve_n=16, sleeve_m=5,
          shorts_n=12, shorts_br=3, shorts_m=4, shorts_l=4, leg_t=3, leg_n=14, leg_m=5, rib=0, arm_level=1, sole_n=36, threads=8, thread_up=.0020, ribs=24, bar_n=2, bar_e=2, shoe_n=24, shoe_m=6, seam=0, tongue_m=5, tongue_n=8, lace_m=5, eyelet_n=5, lace_n=4,
          pack_n=24, pipe_m=3, flap_m=7, flap_n=4, pocket_n=18, handle_m=7, handle_n=6, pull_n=8, pull_m=4, strap_m=18, strap_n=6, buckle_n=8, buckle_m=4),
 hero=dict(hood_n=192, hood_rim=16, hood_m=64, face_n=160, face_e=10, neck_n=64, face_m=40, eye_n=41, glint_n=17, cheek_n=33, mouth_n=(81, 21), ear_n=(96, 64), tee_n=480, tee_m=90, sleeve_n=200, sleeve_m=40,
          shorts_n=151, shorts_br=25, shorts_m=28, shorts_l=26, leg_t=20, leg_n=96, leg_m=44, rib=.006, arm_level=4, sole_n=612, ribs=34, bar_n=24, bar_e=6, shoe_n=560, shoe_m=130, seam=1, tongue_m=32, tongue_n=64, lace_m=40, eyelet_n=24, lace_n=16,
          pack_n=360, pipe_m=14, flap_m=60, flap_n=16, pocket_n=280, handle_m=60, handle_n=32, pull_n=48, pull_m=14, strap_m=180, strap_n=40, buckle_n=64, buckle_m=14))

def parts(D):
    P = [head.hood(D), head.face(D), head.ears(D), head.eye(D, 'L'), head.eye(D, 'R'), head.cheeks(D), head.mouth(D),
         cloth.tee(D), cloth.shorts(D), cloth.legs(D), limbs.arm(D, 'L'), limbs.arm(D, 'R'), shoe.shoe(D, 'L'), shoe.shoe(D, 'R'), packmod.pack(D)]
    P += [packmod.straps(D), packmod.straps_down(D)]
    for p in P: outward(p)
    R.add_shapes(P); weld(next(p for p in P if p.name == 'shorts')); return P

def outward(p):
    """Turn every connected piece so its faces look out (signed volume above zero)."""
    par = np.arange(len(p.V))
    def find(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    for f in p.F:
        a = find(f[0])
        for i in f[1:]: par[find(i)] = a
    root = A([find(f[0]) for f in p.F]); tri = A([f[:3] for f in p.F]); quad = A([(f[0], f[2], f[-1]) for f in p.F]); flipped = 0
    for r in np.unique(root):
        m = root == r; c = p.V[np.unique(tri[m])].mean(0); vol = sum(np.einsum('ij,ij->', p.V[t[:, 0]]-c, np.cross(p.V[t[:, 1]]-c, p.V[t[:, 2]]-c)) for t in (tri[m], quad[m]))
        if vol < 0:
            flipped += 1
            for i in np.where(m)[0]: p.F[i] = tuple(p.F[i][::-1])
    return flipped

def occlusion(P, rays=48, reach=.16, seed=3):
    """Baked light: how much of the sky each vertex sees, with the colour of what it sees instead bounced in."""
    def tree(keep):
        V = []; F = []; M = []; o = 0
        for p in P:
            if keep(p.name): V += p.V.tolist(); F += [tuple(i+o for i in f) for f in p.F]; M += p.M; o += len(p.V)
        return (BVHTree.FromPolygons(V, F), M) if V else (None, [])
    bag = ('pack', 'straps', 'strapsDown'); arms = ('armL', 'armR'); feat = ('eyeL', 'eyeR', 'cheeks', 'mouth')
    # nothing that can be taken off or moved away leaves a shadow behind
    TR = dict(face=tree(lambda n: n not in bag + arms + feat), arms=tree(lambda n: n not in bag), bag=tree(lambda n: n == 'pack'), straps=tree(lambda n: n in ('pack', 'straps')), down=tree(lambda n: n in ('pack', 'strapsDown')), body=tree(lambda n: n not in bag + arms))
    which = lambda n: 'face' if n == 'face' else 'arms' if n in arms else {'pack': 'bag', 'straps': 'straps', 'strapsDown': 'down'}.get(n, 'body')
    alb = {m: R.lin(R.MAT[m][0]) for p in P for m in set(p.M)}; g = np.random.default_rng(seed); out = {}
    i = np.arange(rays); z = np.sqrt((i+.5)/rays); ph = i*2.399963; H = np.stack([np.sqrt(1-z*z)*np.cos(ph), np.sqrt(1-z*z)*np.sin(ph), z], -1)
    for p in P:
        T, M = TR[which(p.name)]; N = normals(p.V, p.F); C = np.ones((len(p.V), 3))
        for k in range(len(p.V)):
            n = N[k]; t = unit(np.cross(n, [1, 0, 0] if abs(n[0]) < .8 else [0, 1, 0])); b = np.cross(n, t); a = g.random()*6.283; ca, sa = np.cos(a), np.sin(a)
            dirs = (H[:, :1]*ca - H[:, 1:2]*sa)*t + (H[:, :1]*sa + H[:, 1:2]*ca)*b + H[:, 2:]*n; acc = np.zeros(3); q = Vector(p.V[k] + n*.0012)
            for d in dirs:
                co, no, f, dist = T.ray_cast(q, Vector(d), reach)
                if f is None: acc += 1
                else: w = (dist/reach)**1.0; acc += w + (1-w)*alb[M[f]]*.55
            C[k] = acc/rays
        out[p.name] = C
    return out

def one(level, out, ao=True):
    bpy.ops.wm.read_factory_settings(use_empty=True); t0 = time.time(); P = parts(LEVEL[level]); rig = R.armature(); ao = occlusion(P) if ao else {}; tot = 0; row = []
    for p in P: R.to_object(p, rig, ao.get(p.name)); t = sum(len(f)-2 for f in p.F); tot += t; row.append(f'{p.name} {t}')
    if level != 'hero':
        for o in rig.children:      # only the still pictures use these
            for n in ('Ink', 'Rest'): o.data.attributes.remove(o.data.attributes[n])
    R.dress(level); print(level, 'tris:', ', '.join(row), '| total', tot, '|', round(time.time()-t0, 1), 's')
    bpy.ops.wm.save_as_mainfile(filepath=out + '.blend', compress=True)
    if level != 'hero':
        bpy.ops.export_scene.gltf(filepath=out + '.glb', export_format='GLB', export_animations=False, export_morph_normal=True, export_vertex_color='ACTIVE', export_attributes=True, export_all_influences=False, export_yup=True)
        print('glb', os.path.getsize(out + '.glb'))
def main():
    ap = argparse.ArgumentParser(); ap.add_argument('out'); ap.add_argument('--levels', default='live,web,hero'); a = ap.parse_args()
    for l in a.levels.split(','): one(l, a.out + ('' if l == 'live' else '-' + l), l != 'hero')
if __name__ == '__main__': main()
