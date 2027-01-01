"""Small modelling kit for Bruno: every surface is a numpy function sampled at any density,
so the still-picture mesh and the phone mesh come from the same shapes."""
import numpy as np

A = np.array
def unit(v, ax=-1): return v / np.maximum(np.linalg.norm(v, axis=ax, keepdims=True), 1e-12)
def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def lerp(a, b, t): return a + (b - a) * t
def bump(x, c, w): return np.exp(-((x - c) / w) ** 2)

def spline(keys, x):
    """Monotone-ish cubic through (x, y...) keys. y may have several columns."""
    K = A(keys, float); kx = K[:, 0]; Y = K[:, 1:]
    h = np.diff(kx)[:, None]; d = np.diff(Y, axis=0) / h
    m = np.zeros_like(Y); m[0], m[-1] = d[0], d[-1]
    w1 = 2 * h[1:] + h[:-1]; w2 = h[1:] + 2 * h[:-1]
    with np.errstate(divide='ignore', invalid='ignore'):
        hm = (w1 + w2) / (w1 / d[:-1] + w2 / d[1:])
    m[1:-1] = np.where(d[:-1] * d[1:] > 0, hm, 0)
    x = np.atleast_1d(A(x, float)); i = np.clip(np.searchsorted(kx, x) - 1, 0, len(kx) - 2)
    t = np.clip((x - kx[i]) / h[i, 0], 0, 1)[:, None]; H = h[i]
    return ((2*t**3-3*t**2+1)*Y[i] + (t**3-2*t**2+t)*H*m[i] + (-2*t**3+3*t**2)*Y[i+1] + (t**3-t**2)*H*m[i+1])

def bezier(P0, P1, P2, P3, t):
    t = A(t)[:, None] if np.ndim(P0) == 1 else A(t)[:, None, None]
    return (1-t)**3*P0 + 3*(1-t)**2*t*P1 + 3*(1-t)*t**2*P2 + t**3*P3

def rings_faces(nr, n, closed=True, off=0, flip=False):
    """Quads between nr rings of n points each."""
    r, c = np.meshgrid(np.arange(nr - 1), np.arange(n if closed else n - 1), indexing='ij')
    c2 = (c + 1) % n
    q = np.stack([r*n+c, r*n+c2, (r+1)*n+c2, (r+1)*n+c], -1).reshape(-1, 4) + off
    return q[:, ::-1] if flip else q

SEWN = {}      # shade of a row of sewing -> number of stitches in it
class Part:
    """A mesh under construction: vertices, faces, one material per face, skin weights, morphs."""
    def __init__(s, name): s.name = name; s.V = np.zeros((0, 3)); s.F = []; s.M = []; s.W = {}; s.S = {}; s.C = np.zeros((0,)); s.K = np.zeros((0, 2)); s.tags = {}
    def add(s, V, F, mat, flip=False, tint=None, tag=None):
        V = A(V, float).reshape(-1, 3); o = len(s.V)
        s.V = np.vstack([s.V, V]); s.C = np.concatenate([s.C, np.ones(len(V)) if tint is None else A(tint, float).reshape(-1)])
        s.K = np.vstack([s.K, np.zeros((len(V), 2))])
        for f in F:
            f = [int(i) + o for i in f]
            g = [];  [g.append(i) for i in f if i not in g]
            if len(g) < 3: continue
            s.F.append(tuple(g[::-1] if flip else g)); s.M.append(mat)
        if tag: s.tags[tag] = (o, len(s.V))
        return slice(o, len(s.V))
    def rings(s, R, mat, closed=True, flip=False, cap0=False, cap1=False, tint=None, tag=None):
        """R: (rings, n, 3)."""
        R = A(R, float); nr, n = R.shape[:2]
        sl = s.add(R, rings_faces(nr, n, closed), mat, flip, tint)
        if tint is not None:      # rows of sewing, for the light meshes: where the thread runs, and how many stitches from one point to the next
            for r, q in enumerate(np.broadcast_to(A(tint, float), (nr, n)) if np.ndim(tint) == 2 else ()):
                k = SEWN.get(round(float(q[0]), 9)) if np.ptp(q) < 1e-9 else None
                if k: s.K[sl.start + r*n:sl.start + (r+1)*n, 0] = 1; s.C[sl.start + r*n:sl.start + (r+1)*n] = .95; a, b = max(0, r-1), min(nr, r+2); s.K[sl.start + a*n:sl.start + b*n, 1] = np.tile(np.arange(n) % 2*max(1, round(k/n)), b - a)
        if cap0: s.fan(sl.start, n, mat, not flip)
        if cap1: s.fan(sl.start + (nr - 1) * n, n, mat, flip)
        if tag: s.tags[tag] = (sl.start, len(s.V))
        return sl
    def fan(s, start, n, mat, flip):
        c = s.V[start:start+n].mean(0); s.V = np.vstack([s.V, c[None]]); s.C = np.append(s.C, s.C[start:start+n].mean()); s.K = np.vstack([s.K, [[0, 0]]]); k = len(s.V) - 1
        for i in range(n):
            f = (start + i, start + (i + 1) % n, k); s.F.append(f[::-1] if flip else f); s.M.append(mat)

def normals(V, F):
    N = np.zeros_like(V); T = []
    for f in F:
        T.append((f[0], f[1], f[2]));
        if len(f) == 4: T.append((f[0], f[2], f[3]))
    T = A(T); a = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    for k in range(3): np.add.at(N, T[:, k], a)
    return unit(N)

def frames(P, up):
    """Tangent, side, up frames along a polyline."""
    T = unit(np.gradient(P, axis=0)); U = np.broadcast_to(A(up, float), P.shape)
    B = unit(np.cross(T, U)); return T, B, np.cross(B, T)

def sweep(P, prof, up=(0, 0, 1), scale=None):
    """Sweep a closed profile (n,2) along polyline P. Returns rings."""
    P = A(P, float); up = A(up, float)
    if up.ndim == 1: T, B, U = frames(P, up)
    else:
        T = unit(np.gradient(P, axis=0)); B = unit(np.cross(T, up)); U = np.cross(B, T)
    sc = np.ones(len(P)) if scale is None else A(scale)
    return P[:, None] + sc[:, None, None] * (prof[None, :, :1] * B[:, None] + prof[None, :, 1:] * U[:, None])

def circle(n, rx=1., ry=None, p=2., phase=0.):
    a = np.arange(n) / n * 2 * np.pi + phase; ry = rx if ry is None else ry
    c, s = np.cos(a), np.sin(a)
    return np.stack([np.sign(c) * abs(c) ** (2/p) * rx, np.sign(s) * abs(s) ** (2/p) * ry], -1)

def rrect(n, hw, hh, r):
    """Rounded rectangle profile with n points, evenly spaced by arc length."""
    m = 400; a = np.arange(m) / m * 2 * np.pi; c, s = np.cos(a), np.sin(a)
    k = np.minimum(hw / np.maximum(abs(c), 1e-9), hh / np.maximum(abs(s), 1e-9)); q = np.stack([c * k, s * k], -1)
    i = np.clip(q, [-hw + r, -hh + r], [hw - r, hh - r]); d = q - i; L = np.linalg.norm(d, axis=1, keepdims=True)
    q = i + d / np.maximum(L, 1e-9) * r * (L > 1e-9)
    return resample(q, n)

def resample(q, n, closed=True):
    q = np.vstack([q, q[:1]]) if closed else q
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])
    t = np.linspace(0, L[-1], n, endpoint=not closed)
    return np.stack([np.interp(t, L, q[:, k]) for k in range(q.shape[1])], -1)

def weld(p, tol=1e-5):
    """Join points that sit on top of each other, so the light runs smoothly across a seam. Call it last: the tags go."""
    _, first, inv = np.unique(np.round(p.V/tol).astype(np.int64), axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); new = []
    M = []
    for f, m in zip(p.F, p.M):
        g = [int(inv[i]) for i in f]; g = [g[i] for i in range(len(g)) if g[i] != g[i-1]]
        if len(set(g)) >= 3: new.append(tuple(g)); M.append(m)
    p.F, p.M = new, M; p.V = p.V[first]; p.C = p.C[first]; p.K = p.K[first]; p.S = {k: S[first] for k, S in p.S.items()}; p.tags = {}
