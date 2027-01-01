"""Arms with mitten hands (thumb and three fingers), built as one cage and subdivided.
The same cage, posed with a tiny finger skeleton, gives the hand morphs."""
import numpy as np
from geo import *

SH, EL, WR, TIP = A([.1190, -.024, .514]), A([.1862, -.0215, .4244]), A([.2235, -.0235, .3380]), A([.2330, -.028, .2540])

class Subdiv:
    """Catmull-Clark as a linear map, so positions, weights and morphs all go through the same one."""
    def __init__(s, F, nv, levels):
        s.levels = []; F = [tuple(f) for f in F]
        for _ in range(levels):
            em = {}; ef = []
            for fi, f in enumerate(F):
                for a, b in zip(f, f[1:] + f[:1]):
                    k = (min(a, b), max(a, b))
                    if k not in em: em[k] = len(em); ef.append([])
                    ef[em[k]].append(fi)
            E = np.array(list(em)); nf, ne = len(F), len(E); rows, cols, vals = [], [], []
            def put(r, c, v): rows.append(r); cols.append(c); vals.append(v)
            # new order: old vertices, edge points, face points
            vf = [[] for _ in range(nv)]; ve = [[] for _ in range(nv)]; vb = [[] for _ in range(nv)]
            for fi, f in enumerate(F):
                for i in f: put(nv+ne+fi, i, 1/len(f)); vf[i].append(fi)
            fp = lambda r, fi, w: [put(r, i, w/len(F[fi])) for i in F[fi]]
            for k, (a, b) in enumerate(E):
                if len(ef[k]) == 2:
                    put(nv+k, a, .25); put(nv+k, b, .25); fp(nv+k, ef[k][0], .25); fp(nv+k, ef[k][1], .25)
                else: put(nv+k, a, .5); put(nv+k, b, .5); vb[a].append(b); vb[b].append(a)
                ve[a].append(b); ve[b].append(a)
            for i in range(nv):
                if vb[i]: put(i, i, .75); [put(i, j, .125) for j in vb[i][:2]]; continue
                n = len(vf[i]);
                if n == 0: put(i, i, 1); continue
                put(i, i, (n-3)/n + 1/n); [put(i, j, 1/n/n) for j in ve[i]]; [fp(i, fi, 1/n/n) for fi in vf[i]]
            G = []
            for fi, f in enumerate(F):
                m = len(f)
                for q in range(m):
                    a, b, c = f[q], f[(q+1) % m], f[q-1]
                    G.append((a, nv+em[(min(a, b), max(a, b))], nv+ne+fi, nv+em[(min(a, c), max(a, c))]))
            s.levels.append((A(rows), A(cols), A(vals, float), nv+ne+nf)); F, nv = G, nv+ne+nf
        s.F = F
    def __call__(s, X):
        X = A(X, float); sh = X.shape[1:]; X = X.reshape(len(X), -1)
        for r, c, v, n in s.levels:
            Y = np.zeros((n, X.shape[1])); np.add.at(Y, r, v[:, None]*X[c]); X = Y
        return X.reshape((-1,) + sh)

OCT = np.radians([202.5, 247.5, 292.5, 337.5, 22.5, 67.5, 112.5, 157.5])
def box(hw, ht, round_=.0):
    w = A([-1, -.36, .36, 1, 1, .36, -.36, -1.]); p = A([-1, -1, -1, -1, 1, 1, 1, 1.])
    b = np.stack([w*hw, p*ht*np.where(abs(w) > .9, .80, 1.06)], -1)
    o = np.stack([np.cos(OCT)*hw, np.sin(OCT)*ht], -1)*1.108
    return lerp(b, o, round_)

POSES = {   # fingers: (curl at the knuckle, curl at the middle, spread, length, half width, half thickness); pinky, middle, index
    'rest':  dict(f=[(2, 8, 5, .60, .0215, .0330), (2, 8, 0, .66, .0235, .0340), (2, 8, -5, .61, .0215, .0330)], th=((.42, .88, .12), (-.02, .98, .00), 1.40, .0240), tip=(.72, .74), mid=.98, palm=(.014, .036, .054), hw=(.0455, .0525, .0530), ht=(.0405, .0450, .0450), cup=0, gap=.0330),
    'hold':  dict(f=[(0, 24, 2, .46, .0250, .0420), (0, 24, 0, .52, .0250, .0430), (0, 24, -2, .47, .0250, .0420)], th=((.10, .35, .92), (-.06, .98, .18), 1.25, .0215), tip=(.97, .78), mid=.92, palm=(.014, .037, .057), hw=(.0455, .0520, .0525), ht=(.0400, .0455, .0450), cup=.001, gap=.0300, tilt=.0),
    'open':  dict(f=[(0, 6, -24, 1.06, .0175, .0190), (-3, 4, -3, 1.18, .0180, .0195), (-1, 5, 17, 1.12, .0180, .0190)], th=((.90, .42, .14), (.66, .74, .06), 1.18, .0188), palm=(.012, .031, .051), hw=(.0470, .0545, .0560), ht=(.0420, .0410, .0360), cup=0, gap=.0360),
    'flat':  dict(f=[(6, 20, -12, .84, .0236, .0228), (4, 20, 0, .94, .0232, .0234), (6, 20, 11, .87, .0236, .0228)], th=((.86, .50, .10), (.52, .85, .06), 1.10, .0195), palm=(.012, .032, .053), hw=(.0475, .0565, .0580), ht=(.0420, .0390, .0340), cup=0, gap=.0365),
    'point': dict(f=[(98, 96, 3, .80, .0195, .0215), (94, 96, 1, .84, .0195, .0215), (-5, 3, 2, 1.62, .0188, .0198)], th=((.34, .66, .66), (-.30, .74, .58), 1.0, .0190), palm=(.014, .033, .052), hw=(.0475, .0550, .0545), ht=(.0425, .0440, .0390), cup=.002, gap=.0345),
}
FL = .0455
FIST = dict(   # middle, half sizes, squareness, how far the fingers go, how far the thumb goes, depth of the folds, where they start
    rest=(A([-.0035, .0440, .0005]), A([.0500, .0480, .0455]), 2.2, .90, .20, .050, .062), hold=(A([0, .042, .002]), A([.0485, .0470, .0460]), 2.3, .70, .385, .055, .050))
def hand_cage(pose):
    """Cage vertices of the hand in hand space: w (thumb side), f (to the fingertips), p (palm side)."""
    q = POSES[pose]; V = []
    for f, hw, ht, r, c, k in zip(q['palm'], q['hw'], q['ht'], (.60, .28, .05), (0, 0, q['cup']), (0, .4, 1)): V += [[w, f - q.get('tilt', 0)*k*p/ht, p + c] for w, p in box(hw, ht, r)]      # tilt: the row of knuckles leans, as in a loose fist
    F = []
    for a in (0, 8): F += [(a+i, a+(i+1) % 8, a+8+(i+1) % 8, a+8+i) for i in range(8) if not (a == 0 and i == 3)]
    K = 16; kn = q['palm'][2]
    for k, idx in enumerate(((0, 1, 6, 7), (1, 2, 5, 6), (2, 3, 4, 5))):
        c1, c2, sp, ln, hw, ht = q['f'][k]; c1, c2, sp = np.radians([c1, c2, sp]); P = A([(k-1)*q['gap'], kn, q['cup']]); prev = [K+i for i in idx]; side = A([np.cos(sp), -np.sin(sp), 0])
        for j, (seg, ang, s, t) in enumerate(((.34, c1*.60, 1.0, 1.0), (.34, c1 + c2*.45, .97, q.get('mid', .95)), (.42, c1 + c2, *q.get('tip', (.60, .44))))):
            fw = A([np.sin(sp)*np.cos(ang), np.cos(sp)*np.cos(ang), np.sin(ang)]); P = P + fw*FL*ln*seg
            pn = unit(np.cross(side, fw)); pn = pn if pn @ A([0, -np.sin(ang), np.cos(ang)]) > 0 else -pn
            o = len(V); h = hw*s; v = ht*t; V += [(P - side*h - pn*v).tolist(), (P + side*h - pn*v).tolist(), (P + side*h + pn*v).tolist(), (P - side*h + pn*v).tolist()]
            F += [(prev[i], prev[(i+1) % 4], o+(i+1) % 4, o+i) for i in range(4)]; prev = [o, o+1, o+2, o+3]
        F.append(tuple(prev))
    # thumb, from the open quad between the first two rings on the thumb side
    d0, d1, ln, th = q['th']; d0, d1 = unit(A(d0)), unit(A(d1)); prev = [3, 4, 12, 11]; P = A(V)[prev].mean(0); pn0 = A([0, 0, 1.]); b0 = A([-1., .5, 0])
    for j, (seg, d, s) in enumerate(((.012, d0, 1.04), (.016, unit(d0+d1), 1.0), (.0135, d1, .72))):
        P = P + d*seg*ln; p_ = unit(pn0 - d*(pn0@d)); b = unit(np.cross(p_, d)); b = b0 = b if b@b0 > 0 else -b; h = th*s; o = len(V)
        V += [(P - p_*h - b*h).tolist(), (P + p_*h - b*h).tolist(), (P + p_*h + b*h).tolist(), (P - p_*h + b*h).tolist()]
        F += [(prev[i], prev[(i+1) % 4], o+(i+1) % 4, o+i) for i in range(4)]; prev = [o, o+1, o+2, o+3]
    F.append(tuple(prev)); return A(V), F

def calm(V, F, w, times):
    """Smooth a mesh where w says so."""
    E = np.array(sorted({tuple(sorted((f[i], f[(i+1) % len(f)]))) for f in F for i in range(len(f))})); c = np.bincount(E.ravel(), minlength=len(V))[:, None]; V = V.copy()
    for _ in range(times):
        S = np.zeros_like(V); np.add.at(S, E[:, 0], V[E[:, 1]]); np.add.at(S, E[:, 1], V[E[:, 0]]); V += (S/c - V)*w[:, None]*.6
    return V

def unfold(L, F, th, c):
    """Spread the closed fingers over the round of the hand, just until no face lies folded over another, then even out the faces."""
    r = np.linalg.norm(L - c, axis=1)[:, None]; U = (L - c)/r; z = sstep(.046, .056, L[:, 1])*(1 - sstep(0, .5, th)); Q = A(F); T = np.vstack([Q[:, :3], Q[:, [0, 2, 3]]]); T = T[(z[T] > .5).all(1)]; un = lambda U: U/np.linalg.norm(U, axis=1)[:, None]
    ori = lambda U: np.einsum('ij,ij->i', np.cross(U[T[:, 1]] - U[T[:, 0]], U[T[:, 2]] - U[T[:, 0]]), U[T].mean(1)); s = np.sign(np.median(ori(U)))
    for n in range(400):
        if not (ori(U)*s < 1e-9).any(): break
        U = un(calm(U, F, z, 4)); r = calm(r, F, z, 4)
    for _ in range(60):      # every point goes to the middle of its faces, large faces pull harder
        P = U[Q]; ar = np.linalg.norm(np.cross(P[:, 2] - P[:, 0], P[:, 3] - P[:, 1]), axis=1)[:, None]; m = P.mean(1)*ar; S = np.zeros_like(U); w = np.zeros((len(U), 1))
        for i in range(4): np.add.at(S, Q[:, i], m); np.add.at(w, Q[:, i], ar)
        U = un(U + (S/w - U)*z[:, None]*.5)
    return c + U*calm(r, F, z, 20)

def fist(L, th, fine, shape):
    """A closed or half closed hand is one mitten: pull the fingers most of the way onto one round shape, so the folds
    stay shallow. The thumb (th, 0 to 1) keeps more of its own shape."""
    c, R, e, k, kt, deep, at = FIST[shape]; d = L - c; r = np.linalg.norm(d, axis=1) + 1e-9; u = d/r[:, None]
    w, f, q = L.T; fold = 1 - (deep if fine else deep*.50)*np.exp(-((abs(w) - .0155)/(.0030 if fine else .0052))**2)*sstep(at, at + .022, f)*(1 - th)
    return c + u*lerp(r, (abs(u/R)**e).sum(1)**(-1/e)*(1 + .10*th)*fold, lerp(k if fine else max(k, .84), kt, th)*sstep(.002, .040, f))[:, None]

def arm(D, side):
    p = Part('arm' + side); s = 1 if side == 'L' else -1
    # inside the sleeve he is thin, so that no skin comes through the cloth when the arm swings far
    # arm rings: (segment, position along it, half width front to back, half thickness, weights upper/fore/hand)
    ST = [(0, .06, .0130, .0130, (1, 0, 0)), (0, .34, .0170, .0170, (1, 0, 0)), (0, .62, .0290, .0285, (1, 0, 0)), (0, .84, .0362, .0345, (.84, .16, 0)), (0, .99, .0372, .0348, (.52, .48, 0)),
          (1, .16, .0382, .0352, (.18, .82, 0)), (1, .42, .0392, .0358, (0, 1, 0)), (1, .74, .0402, .0366, (0, .90, .10)), (1, .99, .0408, .0372, (0, .5, .5))]
    fw = A([0, -1., 0]); V = []; W = []
    def fr(d): W_ = unit(fw - d*(fw@d)); P_ = np.cross(d, W_); P_ = P_ if P_[0] < 0 else -P_; return W_, P_
    dU, dF, dH = unit(EL-SH), unit(WR-EL), unit(TIP-WR)
    for seg, t, rw, rt, w in ST:
        a, b = (SH, EL) if seg == 0 else (EL, WR); d = dU if seg == 0 else dF
        if seg == 0 and t > .8: d = unit(lerp(dU, dF, (t-.8)*2.4))
        if seg == 1 and t < .2: d = unit(lerp(dU, dF, .5 + t*2.4))
        if seg == 1 and t > .7: d = unit(lerp(dF, dH, (t-.7)*1.7))
        w_, p_ = fr(d); c = a + (b-a)*t
        for x, y in np.stack([np.cos(OCT)*rw, np.sin(OCT)*rt], -1)*1.108: V.append(c + w_*x + p_*y); W.append(w)
    na = len(V); F = [(8*r+i, 8*r+(i+1) % 8, 8*r+8+(i+1) % 8, 8*r+8+i) for r in range(len(ST)-1) for i in range(8)]
    H, HF = hand_cage('rest'); w_, p_ = fr(dH); M = np.stack([w_, dH, p_], 0)
    F += [(na-8+i, na-8+(i+1) % 8, na+(i+1) % 8, na+i) for i in range(8)] + [tuple(na+i for i in f) for f in HF]
    F = [f[::-1] for f in F]
    def world(pose): return np.vstack([A(V), WR + hand_cage(pose)[0] @ M])
    W += [(0, .14, .86)]*8 + [(0, 0, 1)]*(len(H)-8)
    lv = D['arm_level']; nt = len(V) + len(H); s1 = Subdiv(F, nt, min(lv, 2)); W = s1(A(W, float)); s2 = Subdiv(s1.F, len(W), lv - min(lv, 2)); sd = lambda v: s2(s1(v)); W = s2(W)
    th1 = s1((np.arange(nt) >= nt - 12)*1.); th = s2(th1); X = {k: s1(world(k)) for k in POSES}      # the last twelve cage points are the thumb
    for k in X: L = s2(unfold((X[k] - WR) @ M.T, s1.F, th1, FIST[k][0]) if k in FIST else (X[k] - WR) @ M.T); X[k] = WR + (fist(L, th, lv > 2, k) if k in FIST else L) @ M
    m = A([s, 1, 1]); p.add(X['rest']*m, s2.F, 'ivory', flip=(s < 0))
    for k in ('point', 'open', 'flat', 'hold'): p.S[k] = X[k]*m
    w = lerp(.10, .97, sstep(-.035, .088, (X['rest'] - SH) @ dU)); w = np.where(W[:, 1] > 0, np.maximum(w, .97), w)      # the top of the arm moves with the sleeve round it, so it never pokes through
    p.W = {'chest': W[:, 0]*(1 - w), 'upperArm'+side: W[:, 0]*w, 'forearm'+side: W[:, 1], 'hand'+side: W[:, 2]}
    return p
