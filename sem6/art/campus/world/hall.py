"""Morning: every class of the week is a hall of the campus, and its roof is the tile.

A hall stands exactly on its tile: same outline, same round corners, plain roof. Everything else, step, arcade, door,
sunscreen, stays inside that outline, so from straight above only the tile is left. The front is made of bays that repeat
around the outline and are never stretched: a wide tile gets more bays, not wider ones.

Units 1 = Bruno. X right, Y away, Z up. t = how far inside the outline."""
import math
import numpy as np
from kit import obj
import bpy, bmesh

WALL, BACK, DEEP, ROOF, DOOR, LIGHT, STEP, ROOM, BOARD = range(9)      # materials by place
DOORWAY = .66                                                  # the way into his next class, measured along the outline around the corner
STONE = .0914                                                   # corner of a tile


def lot(seed, floor, side, bay):
    """one number between 0 and 1 for every window, the same one the live halls work out (lot in hall.js)"""
    h = (int(seed) * 374761393 + int(floor) * 668265263 + int(side) * 2246822519 + int(bay) * 3266489917) & 0xffffffff; h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff; h ^= h >> 16; return (h & 65535) / 65535


class Way:
    """the outline of a tile: front from left to right, then round the back. s runs along it"""
    def __init__(w, W, D, r=STONE, n=10):
        r = min(r, W / 2 - 1e-3, D / 2 - 1e-3); w.W, w.D, w.r = W, D, r; P, N = [], []
        for cx, cy, a0, a1 in ((-W / 2 + r, -D / 2 + r, -135, -90), (W / 2 - r, -D / 2 + r, -90, 0), (W / 2 - r, D / 2 - r, 0, 90), (-W / 2 + r, D / 2 - r, 90, 180), (-W / 2 + r, -D / 2 + r, 180, 225)):
            for a in np.radians(np.linspace(a0, a1, round((a1 - a0) / 90 * n) + 1)): N.append((math.cos(a), math.sin(a))); P.append((cx + r * math.cos(a), cy + r * math.sin(a)))
        w.P, w.N = np.array(P), np.array(N); w.S = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(w.P, axis=0), axis=1))]); w.L = w.S[-1]
        q = w.L / 4 - (W + D - 4 * r) / 2; w.front, w.side = W - 2 * r + q, D - 2 * r + q; w.corner = [0, w.front, w.front + w.side, 2 * w.front + w.side, w.L]      # s at the middle of each corner; the way starts at the front left one
    def at(w, s):
        s = s % w.L; p = np.array([np.interp(s, w.S, w.P[:, i]) for i in (0, 1)]); n = np.array([np.interp(s, w.S, w.N[:, i]) for i in (0, 1)]); return p, n / np.linalg.norm(n)
    def part(w, a, b):
        if b - a >= w.L - 1e-6: return w.P[:-1], w.N[:-1], True
        S = np.concatenate([[a], sorted(s + k * w.L for k in (-1, 0, 1) for s in w.S[:-1] if a + 1e-5 < s + k * w.L < b - 1e-5), [b]]); q = [w.at(s) for s in S]; return np.array([x[0] for x in q]), np.array([x[1] for x in q]), False
    def bays(w, wide):
        """places of the piers all the way round, one on every corner"""
        out = []
        for i, l in enumerate((w.front, w.side, w.front, w.side)): n = max(1, round(l / wide)); out.append([w.corner[i] + l * k / n for k in range(n + 1)])
        return out


def soft(t0, t1, z0, z1, b, seg=2):
    """a section with eased edges"""
    b = min(b, .48 * abs(t1 - t0), .48 * abs(z1 - z0)); out = []
    if b <= 0: return np.array([(t0, z0), (t1, z0), (t1, z1), (t0, z1)])
    for ct, cz, a in ((t0 + b, z0 + b, 180), (t1 - b, z0 + b, 270), (t1 - b, z1 - b, 0), (t0 + b, z1 - b, 90)):
        for x in np.radians(np.linspace(a, a + 90, seg + 1)): out.append((ct + b * math.cos(x), cz + b * math.sin(x)))
    return np.array(out)


class Cast:
    def __init__(c): c.v, c.f, c.m, c.k = [], [], [], 0
    def put(c, V, F, mat): c.v += [tuple(p) for p in V]; c.f += [tuple(c.k + i for i in f) for f in F]; c.m += [mat] * len(F); c.k += len(V); return c
    def band(c, way, a, b, sec, mat):
        """a section carried along the outline from a to b"""
        P, N, ring = way.part(a, b); n, m = len(P), len(sec); V = [(p[0] - q[0] * t, p[1] - q[1] * t, z) for p, q in zip(P, N) for t, z in sec]; F = []
        for i in range(n if ring else n - 1):
            j = (i + 1) % n
            for k in range(m): l = (k + 1) % m; F.append((i * m + k, j * m + k, j * m + l, i * m + l))
        if not ring: F += [tuple(range(m))[::-1], tuple((n - 1) * m + k for k in range(m))]
        return c.put(V, F, mat)
    def slab(c, way, t, z0, z1, b, mat, rim=None):
        """a full plate with an eased rim. rim: another material for its edge"""
        P, N, _ = way.part(0, way.L); n = len(P); prof = [(t + b, z0), (t, z0 + b)] if b else [(t, z0)]
        prof += [(t + b * (1 - math.sin(a)), z1 - b * (1 - math.cos(a))) for a in np.radians((90, 60, 30, 0))] if b else [(t, z1)]
        V = [(p[0] - q[0] * u, p[1] - q[1] * u, z) for u, z in prof for p, q in zip(P, N)]; F = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(len(prof) - 1) for i in range(n)]
        if rim is not None: c.put(V, F + [tuple(range(n))[::-1]], rim); return c.put(V[-n:], [tuple(range(n))], mat)
        return c.put(V, F + [tuple(range(n))[::-1], tuple((len(prof) - 1) * n + i for i in range(n))], mat)
    def around(c, way, sec, mat, gap=None):
        """all the way round, but for the gap"""
        return c.band(way, gap[1], gap[0] + way.L, sec, mat) if gap else c.band(way, 0, way.L, sec, mat)
    def _bar(c, way, s, V, m, mat): return c.put(V, [(k, (k + 1) % m, m + (k + 1) % m, m + k) for k in range(m)] + [tuple(range(m))[::-1], tuple(m + k for k in range(m))], mat)
    def post(c, way, s, half, t0, t1, z0, z1, b, mat):
        p, n = way.at(s); u = np.array([-n[1], n[0]]); sec = soft(-half, half, t0, t1, b); return c._bar(way, s, [(p[0] + u[0] * x - n[0] * t, p[1] + u[1] * x - n[1] * t, z) for z in (z0, z1) for x, t in sec], len(sec), mat)
    def rod(c, way, s, half, t0, t1, z0, z1, b, mat):
        """like post, but its eased edges run sideways: lintels, steps, leaves"""
        p, n = way.at(s); u = np.array([-n[1], n[0]]); sec = soft(t0, t1, z0, z1, b); return c._bar(way, s, [(p[0] + u[0] * x - n[0] * t, p[1] + u[1] * x - n[1] * t, z) for x in (-half, half) for t, z in sec], len(sec), mat)
    def build(c, name, mats):
        o = obj(name, c.v, c.f, None, False); [o.data.materials.append(m) for m in mats]; o.data.polygons.foreach_set('material_index', c.m)
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); outwards(bm); bm.to_mesh(o.data); bm.free()
        o.data.shade_smooth(); w = o.modifiers.new('edge', 'WEIGHTED_NORMAL'); w.keep_sharp = False; w.weight = 90; return o


def outwards(bm):
    """every loose part turned with its outside out (by its volume; a single face looks up). A picture does not mind, baking does"""
    seen = set(); bm.normal_update()
    for f in bm.faces:
        if f in seen: continue
        part, todo = [], [f]; seen.add(f)
        while todo:
            g = todo.pop(); part.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h not in seen: seen.add(h); todo.append(h)
        mid = sum((g.calc_center_median() for g in part), part[0].normal * 0) / len(part); out = part[0].normal.z if len(part) == 1 else sum(g.calc_area() * g.normal.dot(g.calc_center_median() - mid) for g in part)
        if out < 0: [g.normal_flip() for g in part]


def arch(c, way, s, half, t0, t1, z0, z1, mat, rise=None, n=10):
    """what is left of a bay above a round opening: from the springing z0 to the flat top z1"""
    p, q = way.at(s); u = np.array([-q[1], q[0]]); rise = half if rise is None else rise; V, F = [], []
    for t in (t0, t1):
        for a in np.linspace(math.pi, 0, n + 1): x = half * math.cos(a); V += [(x, t, z0 + rise * math.sin(a)), (x, t, z1)]
    m = 2 * (n + 1); W = [(p[0] + u[0] * x - q[0] * t, p[1] + u[1] * x - q[1] * t, z) for x, t, z in V]
    for i in range(n): a, b = 2 * i, 2 * i + 2; F += [(a, b, b + 1, a + 1), (m + a, m + a + 1, m + b + 1, m + b), (a, m + a, m + b, b)]
    c.put(W, F, mat)


def door(c, way, s, zt, wide=.036):
    """a real door: a step outside, jambs and a lintel that stand out from the arcade, a leaf set back, a little light above it"""
    z = .016; h = zt - .006; w = wide
    c.rod(way, s, w + .014, .001, .030, 0, .0085, .002, STEP)
    for x in (-1, 1): c.post(way, s + x * (w + .005), .0055, .005, .100, z, zt + .001, .0018, WALL)
    c.rod(way, s, w + .0105, .004, .100, h - .006, zt + .001, .0018, WALL)
    c.rod(way, s, w, .056, .062, z, h - .026, 0, DOOR); c.rod(way, s, w, .057, .061, h - .023, h - .004, 0, LIGHT)


def hall(name, mats, W, D, H, kind='screen', lab=False, seed=1, wide=.135, r=STONE, edge=.022, flip=False):
    """one class. Two slots make it two screens high. flip: the heavy end stands on the right"""
    c, w = Cast(), Way(W, D, r); base, top = .016, H - edge; a0 = .140 if lab else .126; floors = 2 if H > .45 else 1
    beam = .017; each = (top - a0 - beam * floors) / floors; B = w.bays(wide); n = len(B[0]) - 1; k = n // 2; mid = (B[0][k] + B[0][k + 1]) / 2; gap, high = None, 0
    free = lambda s, z: False
    c.slab(w, .018, 0, base, .003, STEP); c.slab(w, 0, top, H, .006, ROOF, WALL)                                # the step all round, and the tile on a thin cast edge
    core = .14; c.around(w, soft(.100, core, base, a0, 0), BACK, gap); solid = not lab and kind in ('screen', 'brick', 'fins')
    for f in range(floors):
        z = a0 + f * (each + beam); q = gap if z < high else None; c.around(w, soft(.010, core, z, z + beam, .003), WALL, q); z0, z1 = z + beam, z + beam + each; q = gap if z0 < high else None
        c.around(w, soft(.066, core, z0, z1, 0), DEEP, q)
        for g, side in enumerate(B):
            for j, (a, b) in enumerate(zip(side, side[1:])):
                m = (a + b) / 2
                if lab and lot(seed, f, g, j) < .34: c.band(w, a + .010, b - .010, soft(.058, .064, z0 + .012, z1 - .012, 0), LIGHT)
                if solid and (a == B[0][0] or b == B[3][-1]): continue
                if kind in ('screen', 'brick'):
                    cols = max(2, round((b - a) / .0337))
                    for i in range(cols):
                        s = a + (b - a) * i / cols
                        if not free(s, z0): c.post(w, s, .0054 if i else .0080, .016 if i else .012, .048, z0 - .002, z1 + .002, .0015, WALL)
                elif kind == 'fins':
                    k = max(3, round((b - a) / .0250)); [c.post(w, a + (b - a) * i / k, .0042, .012, .050, z0 - .002, z1 + .002, .0015, WALL) for i in range(k)]
                else:
                    c.post(w, a, .0100, .010, .066, z0 - .002, z1 + .002, .0025, WALL)
                    if kind == 'vault': q_ = (b - a) / 2 - .009; arch(c, w, m, q_ + .002, .012, .066, z1 - q_ * .9, z1 + .001, WALL, q_ * .9)
        if kind in ('screen', 'brick'):
            rows = max(2, round(each / .0337)); [c.around(w, soft(.018, .048, z0 + each * i / rows - .0054, z0 + each * i / rows + .0054, .0015), WALL, q) for i in range(1, rows)]
        if kind == 'frames': c.band(w, 0, w.L, soft(.030, .066, z0 + each * .34, z0 + each * .34 + .008, .0015), WALL)
    for g, side in enumerate(B):                                                                              # the arcade, and a handrail between its piers
        for j, (a, b) in enumerate(zip(side, side[1:])):
            if lab and lot(seed, 9, g, j) < .40: c.band(w, a + .016, b - .016, soft(.094, .100, base + .010, a0 - .014, 0), LIGHT)
            if solid and a == B[0][0]: continue
            if not free(a, 0): c.post(w, a, .0125, .015, .048, base - .002, a0 + .002, .0035, WALL)
            if kind == 'vault': q = (b - a) / 2 - .012; arch(c, w, (a + b) / 2, q + .002, .018, .044, a0 - q * .8, a0 + .001, WALL, q * .8)
            elif not (a < mid < b) and not free((a + b) / 2, 0) and not free(a, 0) and not free(b, 0): [c.band(w, a + .008, b - .008, soft(.029, .0335, base + h, base + h + .0045, .001), WALL) for h in (.026, .046)]
    if solid: c.band(w, -(B[3][-1] - B[3][-2]), B[0][1], soft(.008, .066, base - .002, top + .002, .004), BACK if kind == 'brick' else WALL)      # the heavy end, like the terrace: it takes the sun
    door(c, w, mid, a0)
    if flip: c.v = [(-x, y, z) for x, y, z in c.v]
    return c.build(name, mats)


def house(name, mats, W, D, H, r=STONE, edge=.022, flip=False):
    """his next class. The corner that looks at him as he runs up is open, nearly to the roof, and one warm room lies behind it. The roof reaches over it without a post: cast concrete can do that"""
    c, w = Cast(), Way(W, D, r); base, top = .016, H - edge; high = top - .020; a, b = w.corner[1] - DOORWAY / 2, w.corner[1] + DOORWAY / 2
    c.slab(w, .018, 0, base, .003, STEP); c.slab(w, 0, top, H, .006, ROOF, WALL); c.band(w, b, a + w.L, soft(.008, .036, base - .002, top + .002, .004), WALL)
    c.band(w, a, b, soft(.0085, .050, high, top + .002, .003), WALL); c.band(w, a, b, soft(.0125, .044, high - .011, high + .001, .002), DOOR)
    for s in (a + .005, b - .005): c.post(w, s, .0055, .0112, .044, 0, high - .002, .002, DOOR)
    c.band(w, a, b, soft(.001, .030, 0, .009, .002), STEP); x0, x1, y0, y1 = w.at(a)[0][0] - .010, W / 2 - .020, -D / 2 + .020, D / 2 - .040
    c.put([(x0, y0, .0165), (x1, y0, .0165), (x1, y1, .0165), (x0, y1, .0165)], [(0, 1, 2, 3)], STEP); c.put([(x0, y1, .016), (x1, y1, .016), (x1, y1, high), (x0, y1, high)], [(0, 1, 2, 3)], ROOM); c.put([(x0, y0, .016), (x0, y1, .016), (x0, y1, high), (x0, y0, high)], [(0, 1, 2, 3)], BACK)
    m, q, z = (x0 + x1) / 2 + .01, y1 - .004, .175; c.put([(m + u * .115, q, z + v * .075) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)], BOARD)        # a board: so it is a class
    c.put([(x0, y0, high - .001), (x1, y0, high - .001), (x1, y1, high - .001), (x0, y1, high - .001)], [(3, 2, 1, 0)], LIGHT)
    if flip: c.v = [(-x, y, z) for x, y, z in c.v]
    return c.build(name, mats)


def gate(name, W, D, H, lime, r=STONE):
    """the gate of a day: a block of lime with an arch through it, straight towards us"""
    c, w = Cast(), Way(W, D, r); c.slab(w, 0, 0, H, .010, 0); o = c.build(name, [lime]); o.modifiers.clear()
    half, spring = W * .27, H * .62; V = [(-half, -1), (half, -1), (half, spring)] + [(half * math.cos(a), spring + half * .84 * math.sin(a)) for a in np.linspace(0, math.pi, 28)[1:-1]] + [(-half, spring)]; n = len(V)
    t = obj(name + '-cut', [(x, y, z) for y in (-D, D) for x, z in V], [tuple(range(n)), tuple(range(n, 2 * n))[::-1]] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)], lime, False)
    bm = bmesh.new(); bm.from_mesh(t.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(t.data); bm.free()
    m = o.modifiers.new('cut', 'BOOLEAN'); m.object, m.operation, m.solver = t, 'DIFFERENCE', 'EXACT'; b = o.modifiers.new('ease', 'BEVEL'); b.width, b.segments, b.limit_method, b.angle_limit = .006, 3, 'ANGLE', math.radians(50)
    e = o.modifiers.new('edge', 'WEIGHTED_NORMAL'); e.keep_sharp = False; bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me; bpy.data.objects.remove(t); return o      # cut once, so that copies may stand anywhere
