"""Soft inflated charcoal figures: 0 to 9 and Q, drawn here from scratch.

Each figure is built flat from fat bowls, slots and bars, so it has a real width axis: narrower codes keep
their weight and their height. Corners are then rubbed round and the flat shape is blown up like a
cushion with a distance field. 1 em = height of a figure."""
import math, os
from functools import lru_cache
import numpy as np
import layout as L

CHARS = '0123456789Q'
CORNER, CROOK = .042, .016                                   # outer corners, inner crooks
HALF, EDGE, PUFF = .135, .068, .034                          # half depth, roundness of the front edge, pillow
STEM, ONE = .292, .300                                       # upright strokes of bowls; the stem of the 1
WIDE = {'0': .76, '1': .415, '2': .70, '3': .705, '4': .765, '5': .71, '6': .74, '7': .68, '8': .73, '9': .74, 'Q': .90}


def level(D, ax, az, v):
    """points where the field crosses v"""
    out = []; F = D - v
    for d, (sa, sb) in enumerate((((slice(0, -1), slice(None)), (slice(1, None), slice(None))), ((slice(None), slice(0, -1)), (slice(None), slice(1, None))))):
        A, B = F[sa], F[sb]; i, j = np.nonzero((A < 0) != (B < 0)); t = A[i, j] / (A[i, j] - B[i, j]); h = ax[1] - ax[0]
        out.append(np.stack([ax[i] + (t * h if d == 0 else 0), az[j] + (t * h if d == 1 else 0)], 1))
    return np.concatenate(out).astype(np.float32)


def dist_to(pts, X, Z):
    P = np.stack([X.ravel(), Z.ravel()], 1).astype(np.float32); best = np.full(len(P), 1e9, np.float32)
    for s in range(0, len(pts), 64): best = np.minimum(best, ((P[:, None] - pts[None, s:s + 64]) ** 2).sum(2).min(1))
    return np.sqrt(best).reshape(X.shape)


# ---------------------------------------------------------------- shapes, negative inside
def bowl(X, Z, cx, cz, a, b, n=2.25, left=None):
    """a squarish ellipse; `left` makes its left half squarer, so a cut end stays blunt"""
    if left: n = np.where(X < cx, left, n)
    return (((np.abs(X - cx) / a) ** n + (np.abs(Z - cz) / b) ** n) ** (1 / n) - 1) * min(a, b)


def slot(X, Z, x0, x1, z0, z1):
    """a bar with round ends (x0 or x1 may be far away)"""
    r = (z1 - z0) / 2; c = (z0 + z1) / 2; q = np.clip(X, x0 + r, x1 - r); return np.hypot(X - q, Z - c) - r


def bar(X, Z, x0, x1, z0, z1): return np.maximum(np.maximum(x0 - X, X - x1), np.maximum(z0 - Z, Z - z1))


def poly(X, Z, pts):
    """convex polygon, corners clockwise or not"""
    p = np.array(pts, float); a = np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1]); p = p if a > 0 else p[::-1]; D = np.full(X.shape, -9.)
    for u, v in zip(p, np.roll(p, -1, 0)): e = (v - u) / np.linalg.norm(v - u); D = np.maximum(D, (X - u[0]) * e[1] - (Z - u[1]) * e[0])
    return D


def drawing(ch, X, Z, k):
    W = WIDE[ch] * k; s = STEM * k ** .42; far = -5
    U = lambda *a: np.minimum.reduce(a); cut = lambda a, *b: np.maximum.reduce([a] + [-q for q in b])
    if ch == '0': return cut(bowl(X, Z, W / 2, .5, W / 2, .5, 2.4), bowl(X, Z, W / 2, .5, W / 2 - s, .255, 2.2))
    if ch == '1':
        t = ONE * k ** .42; f = W - t
        return U(bar(X, Z, f, W, 0, 1), poly(X, Z, [(0, .80), (f + .03, 1), (W - .02, 1), (W - .02, .640), (0, .640)]))
    if ch == '2':
        top = cut(bowl(X, Z, W / 2, .70, W / 2, .30, 2.35, 3.1), slot(X, Z, far, W - s, .575, .735), bar(X, Z, far, W - s - .03, .30, .64), bar(X, Z, far, 9, far, .50))
        leg = poly(X, Z, [(0, .0), (0, .245), (W - s - .01, .575), (W - .004, .70), (W - .03, .53), (.36 * k + .05, .0)])
        return U(top, leg, bar(X, Z, 0, W, 0, .235))
    if ch == '3':
        up, lo = bowl(X, Z, W / 2 + .004, .738, W / 2 - .020, .262, 2.35, 3.3), bowl(X, Z, W / 2, .282, W / 2, .282, 2.35, 3.1); st = .235 * k
        return cut(U(up, lo), slot(X, Z, far, W - s - .010, .612, .748), slot(X, Z, far, W - s, .248, .408), bar(X, Z, far, st, .300, .700))
    if ch == '4':
        t = (STEM - .012) * k ** .42; nub = .085 * k; r = W - nub; l = r - t; z0, z1 = .185, .405
        body = U(bar(X, Z, l, r, 0, 1), bar(X, Z, 0, W, z0, z1), poly(X, Z, [(0, z0), (0, z1 + .02), (l - .045 * k, 1), (r - .05, 1), (r - .05, z0)]))
        return cut(body, poly(X, Z, [(l - .175 * k, z1 + .010), (l, z1 + .010), (l, .735)]))
    if ch == '5':
        b = bowl(X, Z, W / 2, .325, W / 2, .325, 2.35, 2.9); body = U(b, bar(X, Z, .045, W - .045, .770, 1), bar(X, Z, .045, .045 + s * .95, .40, 1))
        return cut(body, slot(X, Z, far, W - s, .238, .408), bar(X, Z, far, .215 * k, .262, .372), bar(X, Z, far, .03, .41, .6))
    if ch in '69':
        if ch == '9': X, Z = W - X, 1 - Z
        big = cut(bowl(X, Z, W / 2, .5, W / 2, .5, 2.3), bar(X, Z, W / 2 + .02, 9, far, .60))
        return cut(U(big, bowl(X, Z, W / 2, .330, W / 2, .330, 2.3)), slot(X, Z, s, 9, .655, .762), bar(X, Z, W - .055, 9, .60, .90), bowl(X, Z, W / 2, .322, W / 2 - s, .100, 2.1))
    if ch == '7':
        return U(bar(X, Z, 0, W, .765, 1), poly(X, Z, [(W - s * 1.12, .80), (W, .80), (W, .70), (.455 * k + .02, 0), (.115 * k, 0)]))
    if ch == '8':
        return cut(U(bowl(X, Z, W / 2, .738, W / 2 - .022, .262, 2.3), bowl(X, Z, W / 2, .285, W / 2, .285, 2.3)), bowl(X, Z, W / 2, .734, W / 2 - s - .012, .070, 2.1), bowl(X, Z, W / 2, .288, W / 2 - s, .086, 2.1))
    if ch == 'Q':
        ring = cut(bowl(X, Z, W / 2, .542, W / 2, .472, 2.2), bowl(X, Z, W / 2 - .006, .556, W / 2 - s * .905, .238, 2.1))
        a, b = np.array([.515 * W, .462]), np.array([.905 * W, .070]); u = (b - a) / np.linalg.norm(b - a); n = np.array([-u[1], u[0]]); w = .090 * k ** .42; e = .030
        return U(ring, poly(X, Z, [a - u * e + n * w, b + u * e + n * w, b + u * e - n * w, a - u * e - n * w]))


@lru_cache(None)
def flat(ch, h=.008, k=1.0):
    """rounded 2d field of one figure: ax, az, D"""
    W = WIDE['Q' if ch == 'smile' else ch] * k
    ax = np.arange(-.14, W + .16, h); az = np.arange(-.14, 1.14, h); X, Z = np.meshgrid(ax, az, indexing='ij')
    if ch == 'smile':                                        # the lime wedge the Q leans on: a crescent that hugs its belly
        _, _, q = flat('Q', h, k); D = np.maximum(bowl(X, Z, W / 2 - .018, .468, W / 2 - .010, .468, 2.1), -(q - .004)); D = np.maximum(D, Z - .30)
        D = np.where(X > W * .80, np.maximum(D, .03), D); outer, crook = .012, .0
    else: D = drawing(ch, X, Z, k); outer, crook = CORNER, CROOK
    D = np.where(D == 0, 1e-6, D); pts = level(D, ax, az, 0); D = dist_to(pts, X, Z) * np.sign(D)
    for inset in (outer, -crook):
        if inset: pts = level(D, ax, az, -inset); D = dist_to(pts, X, Z) * np.sign(D + inset) - inset
    return ax, az, D


# ---------------------------------------------------------------- the third dimension
def soften(a, r):
    """three box passes: takes the creases out of the pillow"""
    n = max(1, int(r)); k = np.ones(2 * n + 1) / (2 * n + 1)
    for _ in range(3):
        for ax in (0, 1): a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, n, mode='edge'), k, 'valid'), ax, a)
    return a


def blow(ax, az, D, half=HALF, edge=EDGE, puff=PUFF):
    from kit import nets
    h = ax[1] - ax[0]; ay = np.arange(-half - puff - .04, half + puff + .05, h)
    t = np.clip(-D / .125, 0, 1); pf = soften(puff * np.sin(t * math.pi / 2), .022 / h)
    qx = (D + edge)[:, None, :]; qy = np.abs(ay)[None, :, None] - (half + pf)[:, None, :] + edge
    F = np.minimum(np.maximum(qx, qy), 0) + np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) - edge
    return nets(F.astype(np.float32), [ax.astype(np.float32), ay.astype(np.float32), az.astype(np.float32)])


def solid(ch, h=.0105, k=1.0):
    """vertices and quads in em. x from the figure's left edge, standing on z = 0, y centred. ch can be 'smile'."""
    cache = os.path.join(L.SCRATCH, 'cache', '%s_%d_%d_%s.npz' % ('g9' if ch in ('Q', 'smile') else 'g8', round(h * 1e4), round(k * 1000), ch))
    if os.path.exists(cache):
        z = np.load(cache); return z['v'], z['f']
    if ch == 'smile':
        v, f = blow(*flat('smile', h, k), half=.10, edge=.034, puff=.02); ax, az, D = flat('Q', h, k); i, j = np.nonzero(D < 0)
        v[:, 0] -= ax[i].min(); v[:, 2] = np.maximum(v[:, 2] - az[j].min(), 0)
    else:
        v, f = blow(*flat(ch, h, k)); v[:, 0] -= v[:, 0].min(); v[:, 2] -= v[:, 2].min()
    os.makedirs(os.path.dirname(cache), exist_ok=True); np.savez(cache, v=v.astype(np.float32), f=f.astype(np.int32))
    return v, f


# ---------------------------------------------------------------- spacing
@lru_cache(None)
def profile(ch, k=1.0, h=.010, rows=60):
    """left and right silhouette at each height"""
    ax, az, D = flat(ch, h, k); i, j = np.nonzero(D < 0); x0, z0 = ax[i].min(), az[j].min(); l, r = np.full(rows, np.nan), np.full(rows, np.nan)
    for n, z in enumerate(np.linspace(.02, 1.0, rows)):
        c = D[:, min(len(az) - 1, int(round((z + z0 - az[0]) / h)))] < 0
        if c.any(): q = np.nonzero(c)[0]; l[n], r[n] = ax[q[0]] - x0, ax[q[-1]] - x0
    return l, r, float(ax[i].max() - x0)


def pair(a, b, k=1.0, near=.034, air=.098):
    """how far right of a's left edge the next figure starts: never closer than `near`, the same air between every pair"""
    la, ra, wa = profile(a, k); lb, rb, wb = profile(b, k); g = lb - ra; gap = g[~np.isnan(g)]
    d = near - gap.min()
    while np.minimum(gap + d, .20).mean() < air: d += .004    # a deep crook counts only so much
    return d


def setting(code, k=1.0, width=None, loosest=.075):
    """left edges of the figures and the whole width, in em. With a width, short codes open up a little to meet it."""
    if width:
        xs, w = setting(code, k); e = min(loosest, max(0, (width - w) / (len(code) - 1))); return [x + e * i for i, x in enumerate(xs)], w + e * (len(code) - 1)
    x, out = 0, []
    for i, c in enumerate(code):
        if i: x += pair(code[i - 1], c, k)
        out.append(x)
    return out, x + profile(code[-1], k)[2]


def fit(code, width, most=1.0):
    """the widest drawing of the code that fits"""
    lo, hi = .60, most
    if setting(code, hi)[1] <= width: return hi
    for _ in range(8):
        m = round((lo + hi) / 2, 3)
        if setting(code, m)[1] > width: hi = m
        else: lo = m
    return lo


if __name__ == '__main__':                                   # a flat proof of every code, no rendering
    import sys
    from PIL import Image
    rows = []
    for code in sys.argv[1:] or ['3Q%d%d' % (b, s) for b in (1, 2, 3) for s in range(1, 6)] + ['0123', '4567', '89Q']:
        k = fit(code, 2.605); xs, w = setting(code, k, 2.605); c = np.ones((300, 125)); print(code, k, round(w, 3), flush=True)
        for ch, x in list(zip(code, xs)) + [('smile', x) for c_, x in zip(code, xs) if c_ == 'Q']:
            ax, az, D = flat(ch, .010, k); q = flat('Q' if ch == 'smile' else ch, .010, k)[2]; i, j = np.nonzero(q < 0); i0 = int(round((x + .1) / .010)) - i.min(); j0 = 8 - j.min()
            for a, b in np.argwhere(D < .005):
                if 0 <= a + i0 < 300 and 0 <= b + j0 < 125: c[a + i0, b + j0] = min(c[a + i0, b + j0], (.17 if ch != 'smile' else .7) + np.clip(D[a, b] / .01 + .5, 0, 1) * (.83 if ch != 'smile' else .3))
        rows.append(c.T[::-1])
    while len(rows) % 4: rows.append(np.ones((125, 300)))
    img = np.vstack([np.hstack(rows[i:i + 4]) for i in range(0, len(rows), 4)]); Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(L.SCRATCH + '/tmp/proof.png')
