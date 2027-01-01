"""Chunky white sneaker: cup sole with a ribbed edge and a real tread, toe cap, stay, heel tab, padded collar, tongue, laces.
Shoe space: lateral (+ outward), forward (from the ankle), up."""
import numpy as np
from geo import *

ORG, TOE_OUT = A([.0870, -.004, 0]), np.radians(10)
HW = [(-.085, .0560), (-.05, .0620), (0, .0660), (.05, .0735), (.095, .0780), (.14, .0760), (.172, .0690)]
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
    O = outline(n, .0060); B = up3(O, .0330); a = np.arctan2(O[:, 0]/.078, (O[:, 1] - SC)/SA)   # 0 at the toe
    c, s = np.cos(a), np.sin(a); fr = np.clip(c, 0, 1); bk = np.clip(-c, 0, 1)
    T = np.stack([.0590*np.sign(s)*abs(s)**.85, np.where(c > 0, .0330, .0640)*c, .0905 + .0230*bk**2.4 + .0215*fr**1.2], -1)
    out = np.stack([s, c, c*0], -1)
    P1 = B + A([0, 0, 1])*(.0200 + .0165*fr**2)[:, None] + out*(.0030 + .0015*fr)[:, None]
    P2 = T - A([0, 0, 1])*(.0240 - .0030*fr)[:, None] + out*(.0040 + .0560*fr**1.5)[:, None]
    return bezier(B, P1, P2, T, t), T, a

def seams(G, a, t):
    """Panels on the upper as height (raised) and ink (stitch lines), both over the (row, column) grid."""
    f = G[..., 1]; z = G[..., 2]; l = abs(G[..., 0]); A_ = np.broadcast_to(a, f.shape); T_ = np.broadcast_to(t[:, None], f.shape); h = np.zeros_like(f); k = np.zeros_like(f)
    def edge(d, step, w=.0011, groove=.0016, amt=1.):      # d > 0 is the raised side
        nonlocal h, k
        h += step*sstep(-w, w, d) - amt*groove*bump(d, -.0004, .0012); k += amt*(.34*bump(d, -.0004, .0012) + .20*bump(d, .0044, .0008)*(d > 0))
    front = np.cos(A_)
    edge((f - .1010 - .9*(l/.075)**2*.022), .0011)                                            # toe cap
    stay = np.minimum(.0455 - l + .09*np.clip(f - .050, 0, 1), np.minimum(f - .0300 - .10*l, .0995 - f)) ; stay = np.where(front > 0, stay, -1); edge(stay*.9, .0016)   # lace stay
    fade = sstep(.52, .10, front); edge((T_ - .655 + .10*np.cos(A_*2))*.06, .0013*fade, amt=fade)                  # collar panel
    edge(np.minimum(-.0330 - f - .25*(z - .05), 1), .0012)                                    # heel panel
    tab = .0175 - ((l/1.)**3 + abs(np.clip(.1120 - z, 0, None))**3)**(1/3); tab = np.where(f < -.03, tab, -1); edge(tab, .0012)
    return h, np.clip(k, 0, .5)

def place(P, s):
    c, q = np.cos(TOE_OUT), np.sin(TOE_OUT); l, f, z = P[..., 0], P[..., 1], P[..., 2]
    return np.stack([s*(ORG[0] + l*c + f*q), ORG[1] - f*c + l*q, z], -1)

def shoe(D, side):
    p = Part('shoe' + side); s = 1 if side == 'L' else -1; n = D['sole_n']; O = lambda i: outline(n, i)
    # sole wall: tread edge, ribbed lower half, groove, smooth foxing band, lip
    rows = [(.0062, .0, 0, .9), (.0020, .0016, .4, 1), (.0004, .0048, 1, 1), (.0000, .0100, 1, 1), (.0002, .0150, 1, 1), (.0004, .0172, .3, 1), (.0018, .0186, 0, .72), (.0000, .0202, 0, 1), (-.0006, .0260, 0, 1), (.0000, .0322, 0, 1), (.0020, .0350, 0, 1), (.0056, .0356, 0, .85), (.0085, .0340, 0, .6)]
    j = np.arange(n); nr = D['ribs']; ph = j/n*nr*2*np.pi; notch = np.clip(np.cos(ph)*1.0 - .55, 0, 1)/.45 if n >= nr*4 else (j % max(1, n//nr) == 0)*1.
    R, tn = [], []
    for i, z, rb, q in rows: R.append(up3(outline(n, i) if True else 0, z)); R[-1][:, :2] -= unit(R[-1][:, :2] - A([0, SC]))*(.0016*rb*notch)[:, None]; tn.append(q - .22*rb*notch)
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
    dr = np.gradient(G, axis=0); dc = (np.roll(G, -1, 1) - np.roll(G, 1, 1)); N = unit(np.cross(dc, dr)); N = np.where((N*(G - A([0, .02, .03]))).sum(-1, keepdims=True) < 0, -N, N); G = G + N*(h*D['seam'])[..., None]
    c = unit((A([0, .0, 0]) - T)*A([1, 1, 0])); col = [(.0006, .0026), (.0036, .0044), (.0076, .0034), (.0096, -.002), (.0100, -.030)]
    G = np.concatenate([G, A([T + c*i + A([0, 0, z]) for i, z in col])]); ink = np.vstack([ink*(.55 if D['seam'] else 1), np.repeat(A([0, 0, .05, .25, .5])[:, None], m, 1)])
    p.rings(place(G, s), 'shoe', tint=1 - ink, tag='upper')
    # tongue: a soft pillow that comes up in front of the sock
    k = D['tongue_m']; t = 1 - (1 - np.linspace(0, 1, k))**1.6; C = bezier(A([0, .1020, .0740]), A([0, .0740, .1000]), A([0, .0500, .1080]), A([0, .0490, .1345]), t); w = np.sqrt(np.clip(1 - np.clip((t - .66)/.34, 0, 1)**2.4, .01, 1))
    q = circle(D['tongue_n'], 1, 1, 2.6); TT, BB, UU = frames(C, (0, 1, .5)); R = A([C[i] + q[:, :1]*.0325*lerp(.30, 1, w[i])*BB[i] + q[:, 1:]*(.0078*lerp(.25, 1, w[i]))*(1 - .35*q[:, :1]**2)*UU[i] for i in range(k)])
    p.rings(place(R, s), 'shoe', cap0=True, cap1=True, tag='tongue')
    # laces: three bars that dive into the stay, and a small bow knot end on the top one
    for f, z, w, tw in ((.0560, .1130, .0365, .0035), (.0735, .1050, .0385, -.0030), (.0915, .0945, .0390, .0030)):
        u = np.linspace(-1, 1, D['lace_m']); C = np.stack([u*w, f - .003*u**2 + tw*u, z + .0035 - .0120*abs(u)**2.6 - .0050*abs(u)**8], -1)
        p.rings(place(sweep(C, circle(D['lace_n'], .0050, .0040), up=(0, .5, 1)), s), 'shoe', cap0=True, cap1=True, tag='lace')
    return p
