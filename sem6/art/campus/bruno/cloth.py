"""Tee, shorts, legs and socks."""
import numpy as np
from geo import *

YC = -.032
# z, half width, half depth, centre y, squareness
TEE = [(.300, .1585, .1240, -.034, 2.5), (.318, .1560, .1225, -.034, 2.5), (.360, .1480, .1170, -.034, 2.45), (.410, .1370, .1100, -.034, 2.4),
       (.455, .1285, .1080, -.031, 2.35), (.495, .1225, .1010, -.0275, 2.3), (.525, .1150, .0925, -.0250, 2.2), (.546, .1020, .0800, -.0230, 2.1),
       (.558, .0890, .0690, -.0220, 2.0), (.564, .0790, .0610, -.0215, 2.0)]
def tee_ring(z, n, grow=0.):
    rx, ry, yc, p = spline(TEE, z)[0]; c = circle(n, rx + grow, ry + grow, p, -np.pi/2)
    return np.stack([c[:, 0], yc + c[:, 1], np.full(n, z)], -1)
def neck_dip(P, k=1.):
    """The collar sits lower at the front."""
    a = np.clip(-(P[..., 1] + .022)/.060, -1, 1); return -.020*sstep(-.3, 1., a)*k
def drape(P, k=1.):
    """A little fullness: wide shallow folds that come down from the chest and armpits."""
    a = np.arctan2(P[..., 1] + .032, P[..., 0]); z = P[..., 2]; f = sstep(.50, .33, z)*k
    return f*(.0016*np.sin(a*5 + .6 + z*9) + .0012*np.sin(a*9 - 1.1 - z*14) + .0010*np.sin(a*3 + 2.2)) + .0030*bump(z, .372, .030)*np.clip(np.cos(a*2), 0, 1)*k

def tee(D):
    p = Part('tee'); n = D['tee_n']; C0 = A([0, -.032, 0]); R = []; TN = []
    zs = spline([(0, .300), (.5, .44), (.8, .528), (1, .560)], np.linspace(0, 1, D['tee_m']))[:, 0]
    def row(r, t=1.):
        o = unit((r - C0)*A([1, 1, 0])); R.append(r + o*drape(r)[:, None]); TN.append(np.full(n, t))
    # inside of the hem, rounded lip, hem band with its stitch line, body
    for dz, g, t in ((.040, -.0070, .55), (.004, -.0066, .7), (-.0003, -.0046, 1), (-.0006, -.0022, 1), (.0012, .0002, 1), (.0080, .0010, 1), (.0150, .0008, 1)): row(tee_ring(.300, n, g) + A([0, 0, dz]), t)
    row(tee_ring(.3178, n, -.0014), .80); row(tee_ring(.3206, n, -.0002), .98)
    for z in zs[zs > .328]: r = tee_ring(z, n); r[:, 2] += neck_dip(r, sstep(.50, .560, z)); row(r)
    # collar: a stitched seam, then a round rib standing on it
    col = tee_ring(.5615, n); col[:, 2] += neck_dip(col); out = unit((col - C0)*A([1, 1, 0]))
    for g, dz, t in ((.0016, -.0008, .78), (.0006, .0012, .95), (.0012, .0040, 1), (.0004, .0078, 1), (-.0030, .0104, 1), (-.0070, .0104, 1), (-.0098, .0074, .95), (-.0104, .0020, .7), (-.0100, -.016, .5)):
        R.append(col + out*g + A([0, 0, dz])); TN.append(np.full(n, t))
    p.rings(R, 'tee', tint=A(TN), tag='body')
    for s, side in ((1, 'L'), (-1, 'R')):
        S, t = sleeve(D); S = S*A([s, 1, 1]); p.rings(S, 'tee', tint=t, tag='sleeve' + side)
    return p

SL = [A([.066, -.027, .507]), A([.120, -.027, .513]), A([.154, -.024, .481]), A([.1795, -.020, .4470])]   # sleeve centre line
def sleeve(D):
    n = D['sleeve_n']; m = D['sleeve_m']; t = np.linspace(0, 1, m); C = bezier(*SL, t)
    T = unit(np.gradient(C, axis=0)); T[-1] = unit(A([.63, 0, -.78])); R = []; TN = []
    a = np.arange(n)/n*2*np.pi
    def ring(c, tt, ru, rv, k=1.):
        v = A([0, -1., 0]); u = unit(np.cross(v, tt)); u = u if u[2] > 0 else -u
        w = 1 + k*(.020*np.sin(a*3 + .8) + .012*np.sin(a*5 - .4))
        return c + (np.cos(a)*w)[:, None]*u*ru + (np.sin(a)*w)[:, None]*v*rv
    ru = spline([(0, .052), (.35, .0560), (.7, .0490), (1, .0445)], t)[:, 0]; rv = spline([(0, .054), (.35, .0640), (.7, .0620), (1, .0585)], t)[:, 0]
    for i in range(m): R.append(ring(C[i], T[i], ru[i], rv[i], .6*t[i])); TN.append(np.ones(n))
    e, tt = C[-1], T[-1]; a0, b0 = ru[-1], rv[-1]
    for d, g, q in ((.0012, -.0016, .80), (.0038, -.0002, .98), (.0110, .0004, 1), (.0150, -.0006, 1), (.0166, -.0026, 1), (.0162, -.0050, 1), (.0120, -.0064, .8), (-.022, -.0070, .5)):
        R.append(ring(e + tt*d, tt, a0 + g, b0 + g, .6)); TN.append(np.full(n, q))
    return A(R), A(TN)

# shorts: waist to crotch as one tube, then each leg
def shorts(D):
    p = Part('shorts'); h = D['shorts_n']; br = D['shorts_br']           # h points per half ring (front centre to back centre), br across the crotch
    a = np.linspace(-np.pi/2, np.pi/2, h); R = []
    Z = [(.345, .1380, .0980, -.028), (.300, .1450, .1020, -.028), (.262, .1500, .1020, -.027), (.246, .1535, .0990, -.026)]
    def half(rx, ry, yc, z, s, p_=2.4):
        c, q = np.cos(a), np.sin(a)
        return np.stack([s*abs(c)**(2/p_)*rx, yc + np.sign(q)*abs(q)**(2/p_)*ry, np.full(h, z)], -1)
    for s, side in ((1, 'L'), (-1, 'R')):
        rows = [half(*spline(Z, z)[0][[0, 1, 2]] if False else spline(sorted(Z), z)[0], z, s) for z in np.linspace(.345, .252, D['shorts_m'])]
        top = A(rows); sl = p.rings(top, 'shorts', closed=False, flip=(s < 0), tag='seat' + side)
        # crotch bridge: front centre to back centre, a shallow arch
        last = top[-1]; f, b = last[0], last[-1]; u = np.linspace(0, 1, br + 2)[1:-1]
        bridge = b + (f - b)*u[:, None]; bridge[:, 2] += -.004 + .006*np.sin(np.pi*u); bridge[:, 0] = s*.0012
        ring0 = np.vstack([last, bridge]); n = len(ring0); c0 = ring0.mean(0)
        L = [ring0]
        # leg opening: squarish oval
        def leg(z, rx, ry, cx, cy):
            ang = np.arctan2((ring0[:, 1] - c0[1])/.104, (ring0[:, 0] - c0[0])/.077)
            ce, se = np.cos(ang), np.sin(ang); q = 2.5
            return np.stack([cx*s + np.sign(ce)*abs(ce)**(2/q)*rx, cy + np.sign(se)*abs(se)**(2/q)*ry, np.full(n, z)], -1)
        H = .1955
        Lk = [(.246, .0745, .0980, .0775, -.026), (.232, .0755, .0955, .0795, -.0255), (H + .016, .0775, .0935, .0825, -.025)]
        for z, rx, ry, cx, cy in [Lk[1], Lk[2]]: L.append(leg(z, rx, ry, cx, cy))
        _, rx, ry, cx, cy = Lk[2]
        tn = [np.ones(n)]*3
        for dz, g, q in ((.0150, -.0014, .7), (.0125, .0002, 1), (.005, .0010, 1), (.0008, .0002, 1), (-.0008, -.0022, 1), (.0002, -.0048, 1), (.0045, -.0060, .8), (.040, -.0070, .5)):
            L.append(leg(H + dz, rx + g, ry + g, cx + .0003, cy)); tn.append(np.full(n, q))
        p.rings(L, 'shorts', flip=(s < 0), tint=A(tn), tag='leg' + side)
    return p

LEG_X = .0770
def leg_path(z):
    """Centre line of the leg, hip to ankle."""
    return np.stack([np.full_like(z, LEG_X) + .004*sstep(.16, .06, z), spline([(.05, -.002), (.14, -.005), (.20, -.016), (.26, -.026)], z)[:, 0], z], -1)
def legs(D):
    p = Part('legs'); n = D['leg_n']
    for s, side in ((1, 'L'), (-1, 'R')):
        z = np.linspace(.272, .095, D['leg_m']); C = leg_path(z); C[:, 0] *= s
        r = spline([(.09, .0515), (.14, .0532), (.19, .0560), (.235, .0600), (.275, .0560)], z); c = circle(n, 1, 1.06, 2.1)
        R = [np.stack([C[i, 0] + c[:, 0]*r[i], C[i, 1] + c[:, 1]*r[i], np.full(n, z[i])], -1) for i in range(len(z))]
        p.rings(R, 'ivory', flip=True, cap0=True, tag='leg' + side)
        # sock: ribbed cuff with a rolled top
        zz = [(.060, .0560), (.085, .0565), (.105, .0568), (.122, .0574), (.1345, .0578), (.1400, .0574), (.1422, .0558), (.1416, .0538), (.1370, .0526), (.120, .0505)]
        rr = []
        for k, (h, q) in enumerate(zz):
            cc = leg_path(A([h]))[0]; rib = 1 + D['rib']*np.cos(np.arange(n)*np.pi)*(.0 if k > 5 else 1)
            rr.append(np.stack([s*cc[0] + c[:, 0]*q*rib, cc[1] + c[:, 1]*q*rib, np.full(n, h)], -1))
        p.rings(rr, 'sock', tag='sock' + side)
    return p
