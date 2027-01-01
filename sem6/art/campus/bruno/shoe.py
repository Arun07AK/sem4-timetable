"""Chunky white sneaker: cup sole with a ribbed edge and a real tread, toe cap, stay, heel tab, padded collar, tongue, laces.
Shoe space: lateral (+ outward), forward (from the ankle), up."""
import numpy as np
from geo import *

ORG, TOE_OUT = A([.0870, -.004, 0]), np.radians(10)
HW = [(-.085, .0560), (-.05, .0625), (0, .0675), (.05, .0755), (.095, .0810), (.14, .0790), (.172, .0715)]
SC, SA = .0435, .1285

def outline(n, inset=0.):
    """Sole outline seen from above: starts at the toe, runs outward."""
    a = np.arange(720)/720*2*np.pi; c, s = np.cos(a), np.sin(a); q = 2.45
    f = SC + SA*np.sign(c)*abs(c)**(2/q); l = spline(HW, f)[:, 0]*np.sign(s)*abs(s)**(2/q)
    l = l - .006*sstep(.02, .17, f)*(1 - (abs(l)/.08)**2)
    P = resample(np.stack([l, f], -1), 720); N = unit(np.roll(P, -2, 0) - np.roll(P, 2, 0)); N = np.stack([N[:, 1], -N[:, 0]], -1)
    if (N*(P - P.mean(0))).sum() < 0: N = -N
    return resample(P - N*inset, n)
def half_width(f, inset):
    P = outline(720, inset); R = P[P[:, 0] > 0]; L = P[P[:, 0] <= 0]
    r = np.interp(f, *R[np.argsort(R[:, 1])][:, ::-1].T); l = np.interp(f, *L[np.argsort(L[:, 1])][:, ::-1].T); return l, r
def up3(P, z): return np.stack([P[:, 0], P[:, 1], np.broadcast_to(z, len(P))], -1)

def upper(n, t):
    """Smooth upper: for every point of the outline a curve from the sole to the collar. (len(t), n, 3) and the angle of each column"""
    O = outline(n, .0060); B = up3(O, .0325); a = np.arctan2(O[:, 0]/.078, (O[:, 1] - SC)/SA)   # 0 at the toe
    c, s = np.cos(a), np.sin(a); fr = np.clip(c, 0, 1); bk = np.clip(-c, 0, 1)
    T = np.stack([.0590*np.sign(s)*abs(s)**.85, np.where(c > 0, .0330, .0640)*c, .0905 + .0225*bk**2.2 + .0215*(1 - (1 - fr)**2)*fr], -1)
    out = np.stack([s, c, c*0], -1)
    P1 = B + A([0, 0, 1])*(.0170 + .0340*fr**2)[:, None] + out*(.0030 + .0030*fr)[:, None]
    P2 = T - A([0, 0, 1])*(.0210 + .0090*fr)[:, None] + out*(.0040 + .0600*fr**1.5)[:, None]
    return bezier(B, P1, P2, T, t), T, a

# where the panels meet, as measured on the sheet: heights and places in shoe space
def collar(f): return np.interp(f, [-.060, -.039, -.030, .0027, .0307, .0620, .0960], [.0720, .0690, .0677, .0747, .0840, .0730, .0640])
def vamp(z): return .0775 + .018*(z - .030)/.056
def cap(l): return .0620 + .0040*(1 - (l/.07)**2)
def heel(f, z): return 1 - np.sqrt(((f + .092)/.076)**2 + ((z - .028)/.060)**2)

def threads(k):
    """The same seams as thin ribbons, for the light meshes whose upper is too coarse to carry a line. k points per line."""
    G, _, _ = upper(360, np.linspace(0, 1, 90)); N = unit(np.cross(np.roll(G, -1, 1) - np.roll(G, 1, 1), np.gradient(G, axis=0))); N = np.where((N*(G - A([0, .02, .03]))).sum(-1, keepdims=True) < 0, -N, N)
    def line(cols, what, keep, k, across=False):      # the points where what() changes sign: one per column, or one per row
        g, n = G[:, cols], N[:, cols]
        if across: g, n = g.swapaxes(0, 1), n.swapaxes(0, 1)
        d = what(*np.moveaxis(g, -1, 0)); hit = (d[:-1] > 0) != (d[1:] > 0); c = np.where(hit.any(0))[0]; i = hit.argmax(0)[c]; w = (d[i, c]/(d[i, c] - d[i+1, c]))[:, None]
        P = lerp(g[i, c], g[i+1, c], w); M = n[i, c]; ok = keep(*P.T); P, M = P[ok], M[ok]
        u = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); v = np.linspace(0, u[-1], k)
        return [np.stack([np.interp(v, u, q[:, i]) for i in range(3)], -1) for q in (P, M)]
    out = [line(np.arange(-90, 91), lambda l, f, z: cap(l) - z, lambda l, f, z: f > .094, k)]
    for half in (np.arange(1, 180), np.arange(359, 180, -1)):
        out += [line(half, lambda l, f, z: z - collar(f), lambda l, f, z: (f > -.042) & (f < .097), k), line(half, lambda l, f, z: vamp(z) - f, lambda l, f, z: z < .0830, max(4, k//3), True),
                line(half[::-1], lambda l, f, z: heel(f, z), lambda l, f, z: f > -.082, max(5, k//2), True)]
    return out

def seams(G, a, t):
    """Panels on the upper as height (raised) and ink (stitch lines), both over the (row, column) grid."""
    f = G[..., 1]; z = G[..., 2]; l = abs(G[..., 0]); A_ = np.broadcast_to(a, f.shape); T_ = np.broadcast_to(t[:, None], f.shape); h = np.zeros_like(f); k = np.zeros_like(f)
    def edge(d, step, w=.0012, groove=.0011, amt=1.):      # d > 0 is the raised side; a row of thread runs along it
        nonlocal h, k
        h += amt*step*sstep(-w, w, d) - amt*groove*bump(d, -.0004, .0012); k += amt*(.40*bump(d, -.0004, .0011) + .20*bump(d, .0042, .0007)*(d > 0)*(np.sin(A_*150) > -.3 if fine else 1))
    fine = G.shape[1] > 200
    edge((z - collar(f))*.9, .0014, amt=sstep(.099, .092, f)*sstep(-.058, -.050, f))                 # eyelet stay and collar, one line from the laces to the heel
    edge((vamp(z) - f)*.95, .0010, amt=sstep(.088, .080, z))     # where the front begins
    edge((cap(l) - z)*.9, .0010, amt=sstep(.088, .098, f))              # toe cap
    edge(heel(f, z)*.060, .0012, amt=sstep(-.010, -.020, f))      # heel panel
    tab = .0400 - ((l/.0265)**6 + np.clip((.1200 - z)/.0400, 0, None)**6)**(1/6)*.0400; edge(tab*.9, .0014, amt=(f < -.03)*1.)
    k += .22*bump(l, 0, .0008)*(f < -.03)*(z < .079)
    return h, np.clip(k, 0, .6)

def place(P, s):
    c, q = np.cos(TOE_OUT), np.sin(TOE_OUT); l, f, z = P[..., 0], P[..., 1], P[..., 2]
    return np.stack([s*(ORG[0] + l*c + f*q), ORG[1] - f*c + l*q, z], -1)

def shoe(D, side):
    p = Part('shoe' + side); s = 1 if side == 'L' else -1; n = D['sole_n']; O = lambda i: outline(n, i)
    # sole wall: tread edge, ribbed lower half, groove, smooth foxing band, lip
    rows = [(.0062, .0, 0, .9), (.0018, .0016, .5, 1), (.0003, .0044, 1, 1), (.0000, .0074, 1, 1), (.0000, .0092, .8, 1), (.0000, .0102, 0, 1), (-.0005, .0150, 0, 1), (.0002, .0196, 0, 1), (.0020, .0212, 0, .66), (.0002, .0228, 0, 1),
            (-.0006, .0272, 0, 1), (.0000, .0318, 0, 1), (.0020, .0343, 0, 1), (.0056, .0349, 0, .80), (.0085, .0335, 0, .55)]
    j = np.arange(n); nr = D['ribs']; ph = j/n*nr*2*np.pi; notch = np.clip(np.cos(ph)*1.0 - .80, 0, 1)/.20 if n >= nr*4 else (j % max(1, n//nr) == 0)*1.
    R, tn = [], []
    for i, z, rb, q in rows: R.append(up3(outline(n, i) if True else 0, z)); R[-1][:, :2] -= unit(R[-1][:, :2] - A([0, SC]))*(.0016*rb*notch)[:, None]; tn.append(q - .34*rb*notch)
    # underside, one closed skin with the wall: recessed panel, step, rim
    U = [up3(O(i), z) for i, z in ((.0300, .0068), (.0180, .0068), (.0172, .0014), (.0150, .0))]
    p.rings(place(A(U + R), s), 'sole', cap0=True, tint=np.vstack([np.repeat(A([.42, .42, .9, 1])[:, None], n, 1), A(tn)]), tag='wall')
    NB = 8; f0, f1 = SC - SA + .0195, SC + SA - .0195; step = (f1 - f0)/NB; nl = D['bar_n']
    for k in range(NB):
        a, b = f0 + step*k + .0026, f0 + step*(k+1) - .0026; rows = []; tt = []
        for z, g, q in ((.0070, 0, .42), (.0022, .0004, .8), (.0004, .0022, 1)):
            fa = np.concatenate([np.full(nl, a + g), np.linspace(a + g, b - g, D['bar_e'])[1:-1], np.full(nl, b - g), np.linspace(b - g, a + g, D['bar_e'])[1:-1]]); l, r = half_width(fa, .0192); u = np.concatenate([np.linspace(0, 1, nl), np.ones(D['bar_e']-2), np.linspace(1, 0, nl), np.zeros(D['bar_e']-2)])
            x = lerp(l + g, r - g, u); rows.append(np.stack([x, fa, np.full(len(fa), z)], -1)); tt.append(np.full(len(fa), q))
        p.rings(place(A(rows), s), 'sole', cap1=True, tint=A(tt), tag=f'bar{k}')
    # upper
    m = D['shoe_n']; t = np.linspace(0, 1, D['shoe_m']); G, T, a = upper(m, t); h, ink = seams(G, a, t)
    dr = np.gradient(G, axis=0); dc = (np.roll(G, -1, 1) - np.roll(G, 1, 1)); N = unit(np.cross(dc, dr)); N = np.where((N*(G - A([0, .02, .03]))).sum(-1, keepdims=True) < 0, -N, N); G = G + N*(h*(D['seam'] >= 1))[..., None]
    c = unit((A([0, .0, 0]) - T)*A([1, 1, 0])); col = [(.0006, .0026), (.0036, .0044), (.0076, .0034), (.0096, -.002), (.0100, -.030)]
    G = np.concatenate([G, A([T + c*i + A([0, 0, z]) for i, z in col])]); ink = np.vstack([ink*(D['seam'] >= 1), np.repeat(A([0, 0, .05, .25, .5])[:, None], m, 1)])
    p.rings(place(G, s), 'shoe', tint=1 - ink, tag='upper')
    if D['seam'] < 1:
        for P, M in threads(D['threads']):
            B = unit(np.cross(M, np.gradient(P, axis=0))); up = D['thread_up']; R = place(np.stack([P + M*up - B*.0009, P + M*up + B*.0009], 1), s); n_ = len(P); m_ = place(P + M, s) - place(P, s)
            F = [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(n_ - 1)]; flip = np.cross(R[0, 1] - R[0, 0], R[1, 0] - R[0, 0]) @ m_[0] < 0; p.add(R.reshape(-1, 3), F, 'shoe', flip=flip, tint=np.full(2*n_, .62), tag='thread')
    # tongue: a soft pillow that comes up in front of the sock
    k = D['tongue_m']; t = 1 - (1 - np.linspace(0, 1, k))**1.6; C = bezier(A([0, .1060, .0740]), A([0, .0820, .0980]), A([0, .0700, .1080]), A([0, .0690, .1385]), t); w = np.sqrt(np.clip(1 - np.clip((t - .66)/.34, 0, 1)**2.4, .01, 1))
    q = circle(D['tongue_n'], 1, 1, 2.6); TT, BB, UU = frames(C, (0, 1, .5)); R = A([C[i] + q[:, :1]*.0325*lerp(.30, 1, w[i])*BB[i] + q[:, 1:]*(.0074*lerp(.45, 1, w[i]))*(1 - .35*q[:, :1]**2)*UU[i] - q[:, :1]**2*A([0, .0060, 0]) for i in range(k)])
    p.rings(place(R, s), 'shoe', cap0=True, cap1=True, tag='tongue')
    # laces: three bars that dive into the stay, and a small bow knot end on the top one
    top = upper(180, np.linspace(.35, 1, 60))[0].reshape(-1, 3)
    for f, z, w, tw in ((.0800, .1150, .0400, .0022), (.0950, .1010, .0425, -.0022), (.1105, .0890, .0420, .0020)):
        u = np.linspace(-1, 1, D['lace_m']); x, y = u*w, f - .0150*abs(u)**1.8 + tw*u; q = ((top[:, :2] - np.stack([x, y], -1)[:, None])**2).sum(-1); k = np.argsort(q, 1)[:, :6]; g = 1/(np.take_along_axis(q, k, 1) + 1e-7); lie = (top[k, 2]*g).sum(1)/g.sum(1)
        C = np.stack([x, y, np.maximum(z - .0130*abs(u)**2.2, lie + .0042) - .0075*abs(u)**10], -1)      # the lace lies on the shoe and dives in at both ends
        p.rings(place(sweep(C, circle(D['lace_n'], .0052, .0044), up=(0, .5, 1)), s), 'shoe', cap0=True, cap1=True, tag='lace')
    return p
