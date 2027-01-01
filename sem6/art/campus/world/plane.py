"""One sheet of paper, ivory one side, lime the other, folded into a dart. Nose towards -Y, lime below.

Built from the folds themselves: two double-layered wings, the flap edge you can see on top, the
keel, and a real thickness. UVs: the two wing tops share one sheet, u across (left tip 0, right tip 1),
v from tail (0) to nose (1), so a printed week lands on them as if it were the paper."""
import math, bpy, bmesh
import numpy as np
from kit import obj, lin

LEN, SPAN, KEEL = 1.34, .86, .17
TH = .0075


def build(mats, length=LEN, span=SPAN, keel=KEEL, th=TH, lift=.055, curl=.012, name='plane'):
    """mats: [ivory, lime]"""
    N = 14                                   # cuts from nose to tail
    V, F, M, UV = [], [], [], []
    def add(top, bot, uvt, mt, mb):
        """two matching grids (rows of points) joined into a closed sheet"""
        r, c = len(top), len(top[0]); k = len(V)
        for g in (top, bot):
            for row in g: V.extend(row)
        ix = lambda g, i, j: k + g * r * c + i * c + j
        for i in range(r - 1):
            for j in range(c - 1):
                F.append((ix(0, i, j), ix(0, i, j + 1), ix(0, i + 1, j + 1), ix(0, i + 1, j))); M.append(mt); UV.append([uvt[i][j], uvt[i][j + 1], uvt[i + 1][j + 1], uvt[i + 1][j]])
                F.append((ix(1, i, j), ix(1, i + 1, j), ix(1, i + 1, j + 1), ix(1, i, j + 1))); M.append(mb); UV.append([(0, 0)] * 4)
        rim = [(0, j) for j in range(c)] + [(i, c - 1) for i in range(1, r)] + [(r - 1, j) for j in range(c - 2, -1, -1)] + [(i, 0) for i in range(r - 2, 0, -1)]
        for a, b in zip(rim, rim[1:] + rim[:1]):
            F.append((ix(0, *a), ix(1, *a), ix(1, *b), ix(0, *b))); M.append(mt); UV.append([(0, 0)] * 4)
    def wing(side, x, f):
        """height of the wing surface: x out from the fold, f 0 nose to 1 tail"""
        half = span / 2; u = x / half
        return lift * u * f ** .6 + curl * max(0, f - .55) ** 2 * 4 * u ** 2 + .006 * math.sin(math.pi * u) * f
    y_of = lambda f: -length / 2 + length * f
    for side in (-1, 1):
        def grid(a, b, f0, dz, off):
            """strip between x fractions a(f) and b(f)"""
            t, bt, uv = [], [], []
            for i in range(N + 1):
                f = f0 + (1 - f0) * i / N; half = span / 2 * f; rt, rb, ru = [], [], []
                for j in range(7):
                    x = (a(f) + (b(f) - a(f)) * j / 6) * half + .0045; z = wing(side, x, f) + off(f, (x - .0045) / max(half, 1e-6)) + dz
                    rt.append((side * x, y_of(f), z + th)); rb.append((side * x, y_of(f), z)); ru.append((.5 + side * x / span, 1 - f))
                if side < 0: rt, rb, ru = rt[::-1], rb[::-1], ru[::-1]
                t.append(rt); bt.append(rb); uv.append(ru)
            return t, bt, uv
        t, b, uv = grid(lambda f: 0, lambda f: 1, .006, 0, lambda f, u: 0); add(t, b, uv, 0, 1)
        # the corner folded in on top: its loose edge runs from the nose and lifts a little at the tail
        t, b, uv = grid(lambda f: .30, lambda f: .985, .03, th * 1.02, lambda f, u: .011 * max(0, f - .35) ** 1.5 * (1 - min(1, max(0, (u - .30) / .5)))); add(t, b, uv, 0, 0)
    # keel: two skins that meet below and open a little at the tail
    for side in (-1, 1):
        t, b, uv = [], [], []
        for i in range(N + 1):
            f = .006 + .994 * i / N; dp = keel * min(1, f * 1.06); r0, r1, ru = [], [], []
            for j in range(6):
                v = j / 5; gap = .0045 + (.030 * f) * (1 - v) ** 1.2 * max(0, f - .15) * 1.1
                x = gap; r0.append((side * (x + th * .9), y_of(f) , -dp * v + th * .2)); r1.append((side * x, y_of(f), -dp * v + th * .2)); ru.append((0, 0))
            if side > 0: r0, r1 = r0[::-1], r1[::-1]
            t.append(r0); b.append(r1); uv.append(ru)
        add(t, b, uv, 1, 0)
    o = obj(name, V, F, None, False)
    for m in mats: o.data.materials.append(m)
    o.data.polygons.foreach_set('material_index', M)
    l = o.data.uv_layers.new(name='week')
    for p, uv in zip(o.data.polygons, UV):
        for li, c in zip(p.loop_indices, uv): l.data[li].uv = c
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=math.radians(28))
    return o


def dart(mats, at=(0, 0), k=1.0, name='parked', th=.0016):
    """the same sheet, folded sharp and left standing on its keel: clean flat faces, real creases, lime below. Corners are set where the picture needs them (x, height, depth), nose to the left"""
    import building
    P = dict(nose=(0, .004, .012), far=(.158, .116, .078), back=(.196, .098, .058), near=(.214, .046, .022), heel=(.226, .004, .046), fold=(.150, .0560, .0315))
    V, F, M = [], [], []
    def sheet(names, seen, other, lift=0):
        p = [np.array(building.out(at[0] + P[n][0] * k, P[n][1] * k, at[1] + P[n][2] * k)) for n in names]; n = sum(np.cross(p[i] - p[0], p[i + 1] - p[0]) for i in range(1, len(p) - 1)); n /= np.linalg.norm(n); n = n if n[1] < 0 else -n      # towards us
        p = [v + n * lift for v in p]; j = len(V); m = len(p); V.extend([tuple(v) for v in p] + [tuple(v - n * th) for v in p]); F.append(tuple(range(j, j + m))); M.append(seen); F.append(tuple(range(j + 2 * m - 1, j + m - 1, -1))); M.append(other)
        for i in range(m): q = (i + 1) % m; F.append((j + i, j + m + i, j + m + q, j + q)); M.append(0)
    sheet(['nose', 'back', 'far'], 0, 1); sheet(['nose', 'near', 'back'], 0, 1); sheet(['nose', 'fold', 'back'], 0, 0, th * 1.1); sheet(['nose', 'heel', 'back'], 1, 0)
    o = obj(name, V, F, None, False); [o.data.materials.append(m) for m in mats]; o.data.polygons.foreach_set('material_index', M)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
