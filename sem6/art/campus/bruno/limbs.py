"""Arms with mitten hands (thumb and three fingers), built as one cage and subdivided.
The same cage, posed with a tiny finger skeleton, gives the hand morphs."""
import numpy as np
from geo import *

SH, EL, WR, TIP = A([.1190, -.024, .514]), A([.1830, -.022, .4250]), A([.2200, -.024, .3480]), A([.2390, -.029, .2700])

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
    'rest':  dict(f=[(10, 38, -1, .76, .0232, .0340), (8, 36, 0, .84, .0228, .0350), (10, 38, 1, .78, .0232, .0340)], th=((.46, .78, .44), (.06, .95, .34), 1.06, .0205), palm=(.014, .034, .056), hw=(.0465, .0540, .0550), ht=(.0390, .0415, .0415), cup=.003, gap=.0345),
    'open':  dict(f=[(0, 6, -24, 1.06, .0175, .0190), (-3, 4, -3, 1.18, .0180, .0195), (-1, 5, 17, 1.12, .0180, .0190)], th=((.90, .42, .14), (.66, .74, .06), 1.18, .0188), palm=(.012, .031, .051), hw=(.0470, .0545, .0560), ht=(.0420, .0410, .0360), cup=0, gap=.0360),
    'flat':  dict(f=[(4, 14, -11, .92, .0222, .0220), (2, 14, 0, 1.02, .0220, .0226), (4, 14, 10, .95, .0222, .0220)], th=((.86, .50, .10), (.52, .85, .06), 1.10, .0195), palm=(.012, .032, .053), hw=(.0475, .0565, .0580), ht=(.0420, .0390, .0340), cup=0, gap=.0365),
    'point': dict(f=[(98, 96, 3, .80, .0195, .0215), (94, 96, 1, .84, .0195, .0215), (-5, 3, 2, 1.62, .0188, .0198)], th=((.34, .66, .66), (-.30, .74, .58), 1.0, .0190), palm=(.014, .033, .052), hw=(.0475, .0550, .0545), ht=(.0425, .0440, .0390), cup=.002, gap=.0345),
}
FL = .0455
def hand_cage(pose):
    """Cage vertices of the hand in hand space: w (thumb side), f (to the fingertips), p (palm side)."""
    q = POSES[pose]; V = []
    for f, hw, ht, r, c in zip(q['palm'], q['hw'], q['ht'], (.60, .28, .05), (0, 0, q['cup'])): V += [[w, f, p + c] for w, p in box(hw, ht, r)]
    F = []
    for a in (0, 8): F += [(a+i, a+(i+1) % 8, a+8+(i+1) % 8, a+8+i) for i in range(8) if not (a == 0 and i == 3)]
    K = 16; kn = q['palm'][2]
    for k, idx in enumerate(((0, 1, 6, 7), (1, 2, 5, 6), (2, 3, 4, 5))):
        c1, c2, sp, ln, hw, ht = q['f'][k]; c1, c2, sp = np.radians([c1, c2, sp]); P = A([(k-1)*q['gap'], kn, q['cup']]); prev = [K+i for i in idx]; side = A([np.cos(sp), -np.sin(sp), 0])
        for j, (seg, ang, s, t) in enumerate(((.34, c1*.60, 1.0, 1.0), (.36, c1 + c2*.45, 1.0, .97), (.30, c1 + c2, .76, .70))):
            fw = A([np.sin(sp)*np.cos(ang), np.cos(sp)*np.cos(ang), np.sin(ang)]); P = P + fw*FL*ln*seg
            pn = unit(np.cross(side, fw)); pn = pn if pn @ A([0, -np.sin(ang), np.cos(ang)]) > 0 else -pn
            o = len(V); h = hw*s; v = ht*t; V += [(P - side*h - pn*v).tolist(), (P + side*h - pn*v).tolist(), (P + side*h + pn*v).tolist(), (P - side*h + pn*v).tolist()]
            F += [(prev[i], prev[(i+1) % 4], o+(i+1) % 4, o+i) for i in range(4)]; prev = [o, o+1, o+2, o+3]
        F.append(tuple(prev))
    # thumb, from the open quad between the first two rings on the thumb side
    d0, d1, ln, th = q['th']; d0, d1 = unit(A(d0)), unit(A(d1)); prev = [3, 4, 12, 11]; P = A(V)[prev].mean(0); pn0 = A([0, 0, 1.])
    for j, (seg, d, s) in enumerate(((.012, d0, 1.04), (.016, unit(d0+d1), 1.0), (.0135, d1, .72))):
        P = P + d*seg*ln; p_ = unit(pn0 - d*(pn0@d)); b = unit(np.cross(p_, d)); b = b if b[1] > 0 else -b; h = th*s; o = len(V)
        V += [(P - p_*h - b*h).tolist(), (P + p_*h - b*h).tolist(), (P + p_*h + b*h).tolist(), (P - p_*h + b*h).tolist()]
        F += [(prev[i], prev[(i+1) % 4], o+(i+1) % 4, o+i) for i in range(4)]; prev = [o, o+1, o+2, o+3]
    F.append(tuple(prev)); return A(V), F

def arm(D, side):
    p = Part('arm' + side); s = 1 if side == 'L' else -1
    # arm rings: (segment, position along it, half width front to back, half thickness, weights upper/fore/hand)
    ST = [(0, .06, .0330, .0330, (1, 0, 0)), (0, .34, .0385, .0365, (1, 0, 0)), (0, .62, .0395, .0370, (1, 0, 0)), (0, .84, .0398, .0372, (.84, .16, 0)), (0, .99, .0400, .0376, (.52, .48, 0)),
          (1, .16, .0402, .0380, (.18, .82, 0)), (1, .42, .0402, .0382, (0, 1, 0)), (1, .74, .0392, .0372, (0, .90, .10)), (1, .99, .0384, .0362, (0, .5, .5))]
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
    sd = Subdiv(F, len(V)+len(H), D['arm_level']); X = {k: sd(world(k)) for k in POSES}; W = sd(A(W, float))
    m = A([s, 1, 1]); p.add(X['rest']*m, sd.F, 'ivory', flip=(s < 0))
    for k in ('point', 'open', 'flat'): p.S[k] = X[k]*m
    p.W = {'upperArm'+side: W[:, 0], 'forearm'+side: W[:, 1], 'hand'+side: W[:, 2]}
    return p
