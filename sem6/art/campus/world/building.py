"""The campus: two concrete blocks in forced perspective, as a sculptor carves a relief.

The blocks are drawn at full size in "site" space (1 = height of the big block) and then pushed
through one projective map that shrinks with distance. Flat walls stay flat and straight edges
stay straight, so it is a real object that takes real light, yet it reads as a long building."""
import math
import numpy as np
from kit import Boxes, mat

D = 2.75                       # how near the imaginary viewer stands, in block heights
XC = .25


def relief(ox, hb, k, y0):
    def to(p):
        s = D / (p[1] + D)
        return (ox + hb * ((p[0] - XC) * s), y0 + k * (1 - s), hb * p[2] * s)
    return to


def face(origin, angle, mirror, to):
    """local (s along the long front, t into the building, z up) to world"""
    c, n = math.cos(angle), math.sin(angle); sx = -1 if mirror else 1
    return lambda p: to((origin[0] + sx * (p[0] * c - p[1] * n), origin[1] + p[0] * n + p[1] * c, p[2]))


CONCRETE, DARK, RAIL, GLASS = 0, 1, 2, 3


def jaali(b, to, s0, s1, z0, z1, t, bay, kind='beat'):
    """one bay of the sunscreen: deep concrete fins that catch the raking light"""
    w, h = s1 - s0, z1 - z0; bv = .0035
    def up(x, lo=0, hi=1, r=.0085, d=.10, f=0): b.box((x - r, t + f, z0 + h * lo), (x + r, t + d, z0 + h * hi), to, bv)
    def shelf(z, r=.0085, d=.105, f=0, x0=s0, x1=s1): b.box((x0, t + f, z0 + h * z - r), (x1, t + d, z0 + h * z + r), to, bv)
    if kind == 'grid':                                            # AK's own: even squares
        for i in range(1, 8): up(s0 + w * i / 8, r=.010)
        for j in range(1, 5): shelf(j / 5, r=.010)
    elif kind == 'weave':                                         # brick bond, wide and narrow
        for j in range(1, 4): shelf(j / 4, f=.012)
        for j in range(4):
            seq = [2, 1, 2, 1, 2, 1, 2] if (j + bay) % 2 == 0 else [1, 2, 1, 2, 1, 2, 1, 1]; x = 0
            for q in seq[:-1]: x += q; up(s0 + w * x / sum(seq), j / 4, (j + 1) / 4)
    elif kind == 'tall':                                          # slender upright cells under one thin sun shelf
        for i in range(1, 11): up(s0 + w * i / 11, d=.12)
        shelf(.72, f=-.010, d=.13); shelf(.36, r=.006, f=.022)
    elif kind == 'basket':                                        # a woven basket: blocks of three uprights, blocks of three shelves
        C, R = 4, 2
        for i in range(1, C): up(s0 + w * i / C, r=.011)
        shelf(.5, r=.011)
        for i in range(C):
            for j in range(R):
                x0, x1 = s0 + w * i / C, s0 + w * (i + 1) / C
                if (i + j + bay) % 2: [up(x0 + (x1 - x0) * u, j / R, (j + 1) / R, r=.0065, f=.012) for u in (1 / 3, 2 / 3)]
                else: [shelf((j + v) / R, r=.0065, f=.012, x0=x0, x1=x1) for v in (1 / 3, 2 / 3)]
    elif kind == 'beat':                                          # a fine grid that breathes: narrow at the ends of a bay, wide in the middle; one bay for each weekday
        seq = [1, 1.25, 1.55, 1.8, 1.8, 1.55, 1.25, 1]; x = 0
        for q in seq[:-1]: x += q; up(s0 + w * x / sum(seq), r=.0075, d=.055, f=.006)
        for z in (.2, .4, .6, .8): shelf(z, r=.0075, d=.055, f=-.004)


def block(b, to, L, W, H, bays, pier=.42, end=.12, screen='beat', flat=False):
    bv = .010
    zs, zt, zp = .40 * H, .505 * H, .875 * H          # slab underside, sill, lintel
    # end wall, cast in lifts: real joints you can feel
    lifts = [0, .26 * H, .505 * H, .75 * H, H]; cols = [0, W * .5, W]
    for i in range(len(lifts) - 1):
        for j in range(2):
            b.box((0, cols[j], lifts[i]), (pier, cols[j + 1], lifts[i + 1]), to, .007)
    b.box((pier, 0, zp), (L, W, H), to, bv)                    # roof beam
    b.box((pier, 0, zs), (L, W, zt), to, bv)                   # floor slab
    b.box((L - end, 0, 0), (L, W, H), to, bv)                  # far pier
    b.box((-.012, -.012, H - .004), (L + .012, W + .012, H + .022), to, .006)   # coping
    b.box((pier, .30, zt), (L - end, .36, zp), to, 0, DARK)     # the dim corridor behind the screen
    b.box((pier, .62, 0), (L - end, .68, zs), to, 0)            # back wall of the open ground floor
    bw = (L - end - pier) / bays
    for i in range(bays):
        s0 = pier + bw * i; s1 = s0 + bw
        if i: b.box((s0 - .024, -.006, zt - .004), (s0 + .024, .11, zp + .004), to, .006)   # mullion between bays
        if not flat: jaali(b, to, s0 + (.024 if i else .0), s1 - (.024 if i < bays - 1 else 0), zt, zp, .02, i, screen)
        if i: b.box((s0 - .062, .035, 0), (s0 + .062, .16, zs + .01), to, .009)             # column
        b.box((s0 + bw * .30, .605, 0), (s0 + bw * .62, .63, zs * .74), to, .003, DARK)     # doors in the shade
    b.box((pier * .6, -.07, -.05), (L, .62, .035), to, .006)        # plinth


def ramp(b, to, pts, t0, t1, rail=.135):
    prof = [(pts[0][0], 0)] + [p for p in pts if p[1] > 0 or p is pts[0]] + [(pts[-1][0], 0)]
    prof = [(pts[0][0], -.03)] + list(pts) + [(pts[-1][0], -.03)]
    b.prism(prof, (t0, t1), to, .008)
    def z(s):
        for (a, za), (c, zc) in zip(pts, pts[1:]):
            if a <= s <= c: return za + (zc - za) * (s - a) / (c - a)
        return 0
    for t in (t0 + .03,):
        for up in (rail, rail * .55):
            line = [(s, t, zz + up) for s, zz in pts]
            b.tube(line, .0115 if up == rail else .008, to, RAIL)
        n = int((pts[-1][0] - pts[0][0]) / .30)
        for i in range(n + 1):
            s = pts[0][0] + (pts[-1][0] - pts[0][0]) * i / n
            s = min(max(s, pts[0][0] + .01), pts[-1][0] - .01)
            b.tube([(s, t, z(s) - .005), (s, t, z(s) + rail)], .0095, to, RAIL)


def campus(mats, ox, hb, k, y0, screen='beat', flat=False, second=3.95, tail=5.0):
    to = relief(ox, hb, k, y0); b = Boxes(); a = math.radians(35)
    one = face((0, 0), a, False, to)
    block(b, one, 4.7, 1.35, 1.0, 5, screen=screen, flat=flat)
    two = face((second, .72), math.radians(30), True, to)
    block(b, two, 3.3, 1.5 if second > 3.5 else 1.15, .76, 4, pier=.34, screen=screen, flat=flat)
    walk = face((-.20, -.34), math.radians(20), False, to)
    ramp(b, walk, [(0, .02), (2.75, .235), (3.35, .235), (tail, .02)], 0, .30)
    return b.build('campus', mats)


# ---------------------------------------------------------------- the terrace campus: long, low and calm
# Drawn by where its corners stand in the picture, with true depth behind them. The first relief was so shallow that every
# face looked straight at us and took the same light. Here the long front turns away from the sun, as in AK's drawing.
import layout as L


def out(X, Z, y):
    """the point that is seen at X, Z and lies y behind the edge of the ledge"""
    q = (L.D + y) / L.D; return (X * q, y, L.H + (Z - L.H) * q)


class Wing:
    """near, far, back: (X, height, depth) of the three standing edges. Inside: S along the front, T into the house, Z up, all in heights of the near edge"""
    DEEP = .538
    def __init__(w, near, far, back):
        w.n, w.f, w.b = (np.array(v, float) for v in (near, far, back)); w.h = w.n[1]; w.L = abs(w.f[0] - w.n[0]) / w.h; w.W = .9
    def size(w, S): return 1 + (w.f[1] / w.n[1] - 1) * S / w.L          # how tall things still are at S
    def at(w, p):
        S, T, Z = p; v, t = S / w.L, T / w.W; k = w.size(S); g = 1 + (w.b[1] / w.n[1] - 1) * t
        X = w.n[0] + (w.f[0] - w.n[0]) * v + (w.b[0] - w.n[0]) * t * k; y = w.n[2] + (w.f[2] - w.n[2]) * v + (w.b[2] - w.n[2]) * t * k
        if y > w.DEEP - .05: y = w.DEEP - .05 * math.exp(-(y - w.DEEP + .05) / .05)       # never through the wall
        return out(X, w.h * Z * k * g, y)
    def even(w, a, b, n):
        """n + 1 places between a and b whose gaps shrink just as the height does, so every cell keeps its shape"""
        k0, k1 = w.size(a), w.size(b); q = (k1 / k0) ** (1 / n); g = np.array([q ** i for i in range(n)]); return a + (b - a) * np.concatenate([[0], np.cumsum(g)]) / g.sum()


def wing(b, w, end, pier, cols, columns, rows=7, rib=.34):
    """end: width of the closed bay at the near corner, pier: the one at the far end. One unbroken lattice, clean columns under it"""
    to, W, Ln = w.at, w.W, w.L; zl, zt, zs = .878, .545, .455; bv = .010
    lifts = [-.15, .25, .5, .75, 1.0]
    for i in range(4):                                              # the closed bay, cast in lifts, with the finest of joints
        for j in range(2): b.box((0, W * j / 2, lifts[i]), (end, W * (j + 1) / 2, lifts[i + 1]), to, .0035)
    b.box((end, 0, zl), (Ln, W, 1), to, bv); b.box((end, 0, zs), (Ln, W, zt), to, bv); b.box((Ln - pier, 0, -.15), (Ln, W, 1), to, bv)
    b.box((-.004, -.014, .985), (Ln + .004, W, 1.018), to, .005)     # a thin coping that catches the sun
    b.box((end - .02, .062, zt - .02), (Ln - pier + .02, .17, zl + .02), to, 3)                     # a tan back close behind the lattice, so near that the sun still finds it
    b.box((end - .02, .56, -.15), (Ln - pier + .02, .60, zs + .02), to, 1)                           # the back of the open hall, deep in the shade
    a, e = end, Ln - pier; X = w.even(a, e, cols)
    for i in range(1, cols):
        r = rib * (zl - zt) / rows / 2 * 1.12 * w.size(X[i]); b.box((X[i] - r, .012, zt - .004), (X[i] + r, .066, zl + .004), to, .0028)
    for j in range(1, rows):
        z = zt + (zl - zt) * j / rows; r = rib * (zl - zt) / rows / 2; b.box((a - .004, .016, z - r), (e + .004, .066, z + r), to, .0028)
    c = w.even(a, e, columns)
    for i in range(1, columns):
        r = .062 * w.size(c[i]); b.box((c[i] - r, .035, -.15), (c[i] + r, .035 + 2 * r, zs + .01), to, .008)


def slope(b, pts, y0, y1, rail, post, mat=RAIL):
    """a long ramp with two thin rails; pts in the picture"""
    bm = [(pts[0][0], -.06)] + list(pts) + [(pts[-1][0], -.06)]; b.prism(bm, (y0, y1), lambda p: out(p[0], p[2], p[1]), .0022)
    P = np.array(pts); t = np.linspace(P[0, 0] + .006, P[-1, 0] - .006, 61); z = np.interp(t, P[:, 0], P[:, 1]); k = np.hanning(7); k /= k.sum(); z = np.convolve(np.pad(z, 3, 'edge'), k, 'valid')
    for up, r in ((rail, .0046), (rail * .52, .0032)): b.tube([out(x, v + up, y0 + .012) for x, v in zip(t, z)], r, lambda p: tuple(p), mat)
    for x in np.linspace(t[0], t[-1], post): v = float(np.interp(x, t, z)); b.tube([out(x, v - .004, y0 + .012), out(x, v + rail, y0 + .012)], .0038, lambda p: tuple(p), mat)


def long_campus(mats):
    b = Boxes()
    wing(b, Wing((-1.262, .530, .165), (-.190, .305, .500), (-1.585, .430, .440)), .30, .07, 31, 6)
    wing(b, Wing((.545, .318, .175), (-.185, .212, .470), (.700, .268, .440)), .24, .07, 26, 7)
    slope(b, [(-1.300, .018), (-.215, .116), (-.10, .116), (.455, .014)], .085, .150, .046, 30)
    return b.build('campus', mats)

