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

def dash(n, length, full=.72, every=.0105):
    """Tint of one row of stitches: dashes when the mesh is fine enough, a soft line when it is not."""
    k = round(length/every)
    if n < k*4: return np.full(n, lerp(1, min(full, 2 - full), .55))
    u = (np.arange(n)/n*k) % 1; return np.where(u < .70, full, 1.)

def tee(D):
    p = Part('tee'); n = D['tee_n']; C0 = A([0, -.032, 0]); R = []; TN = []
    zs = spline([(0, .300), (.5, .44), (.8, .525), (1, .553)], np.linspace(0, 1, D['tee_m']))[:, 0]
    def row(r, t=1.):
        o = unit((r - C0)*A([1, 1, 0])); R.append(r + o*drape(r)[:, None]); TN.append(np.broadcast_to(t, n))
    # inside of the hem, rounded lip, hem band with its stitch line, body
    for dz, g, t in ((.040, -.0070, .55), (.004, -.0066, .7), (-.0003, -.0046, 1), (-.0006, -.0022, 1), (.0012, .0002, 1), (.0080, .0008, 1), (.0136, .0002, 1)): row(tee_ring(.300, n, g) + A([0, 0, dz]), t)
    row(tee_ring(.3148, n, -.0004), dash(n, .90)); row(tee_ring(.3160, n, -.0006), dash(n, .90)); row(tee_ring(.3176, n, 0.))
    for z in zs[zs > .328]: r = tee_ring(z, n); r[:, 2] += neck_dip(r, sstep(.50, .560, z)); row(r)
    # collar: a stitched seam, then a round rib standing on it
    col = tee_ring(.5600, n); col[:, 2] += neck_dip(col); out = unit((col - C0)*A([1, 1, 0]))
    for g, dz, t in ((.0002, -.0052, 1), (-.0004, -.0042, dash(n, .46)), (-.0004, -.0032, dash(n, .46)), (.0002, -.0022, 1), (.0004, -.0008, .74), (.0006, .0012, .95), (.0012, .0040, 1), (.0004, .0078, 1), (-.0030, .0104, 1), (-.0070, .0104, 1), (-.0098, .0074, .95), (-.0104, .0020, .7), (-.0100, -.016, .5)):
        R.append(col + out*g + A([0, 0, dz])); TN.append(np.broadcast_to(t, n))
    p.rings(R, 'tee', tint=A(TN), tag='body')
    for s, side in ((1, 'L'), (-1, 'R')):
        S, t = sleeve(D); S = S*A([s, 1, 1]); p.rings(S, 'tee', cap0=True, tint=t, tag='sleeve' + side)
    return p

SL = [A([.066, -.027, .507]), A([.120, -.027, .513]), A([.152, -.024, .480]), A([.1760, -.021, .4460])]   # sleeve centre line
def sleeve(D):
    n = D['sleeve_n']; m = D['sleeve_m']; t = np.linspace(0, 1, m); C = bezier(*SL, t)
    T = unit(np.gradient(C, axis=0)); T[-1] = unit(A([.63, 0, -.78])); R = []; TN = []
    a = np.arange(n)/n*2*np.pi
    def ring(c, tt, ru, rv, k=1.):
        v = A([0, -1., 0]); u = unit(np.cross(v, tt)); u = u if u[2] > 0 else -u
        w = 1 + k*(.020*np.sin(a*3 + .8) + .012*np.sin(a*5 - .4))
        return c + (np.cos(a)*w)[:, None]*u*ru + (np.sin(a)*w)[:, None]*v*rv
    ru = spline([(0, .052), (.35, .0560), (.7, .0490), (1, .0452)], t)[:, 0]; rv = spline([(0, .054), (.35, .0640), (.7, .0585), (1, .0530)], t)[:, 0]
    for i in range(m): R.append(ring(C[i], T[i], ru[i], rv[i], .6*t[i])); TN.append(np.ones(n))
    e, tt = C[-1], T[-1]; a0, b0 = ru[-1], rv[-1]
    for d, g, q in ((.0006, -.0005, dash(n, .34)), (.0018, -.0006, dash(n, .34)), (.0034, .0, 1), (.0110, .0005, 1), (.0150, -.0004, 1), (.0166, -.0026, 1), (.0162, -.0050, 1), (.0120, -.0064, .8), (-.022, -.0070, .5)):
        R.append(ring(e + tt*d, tt, a0 + g, b0 + g, .6)); TN.append(np.broadcast_to(q, n))
    return A(R), A(TN)

def shirt_gap(P):
    """Rough distance from points to the shirt's outside, minus inside. For things that lie on the shirt."""
    sh = P.shape[:-1]; P = P.reshape(-1, 3); x, y, z = abs(P[:, 0]), P[:, 1], P[:, 2]; Q = spline(TEE, np.clip(z, .300, .563)); rx, ry, yc, q = Q[..., 0], Q[..., 1], Q[..., 2], Q[..., 3]
    r = np.maximum(((x/rx)**q + (abs(y - yc)/ry)**q)**(1/q), 1e-3); body = (r - 1)*np.hypot(x, y - yc)/r; body = np.maximum(body, z - .571)
    t = np.linspace(0, 1, 40); C = bezier(*SL, t); ra = spline([(0, .0530), (.35, .0600), (.7, .0560), (1, .0520)], t)[:, 0]; X = np.stack([x, y, z], -1)
    return np.minimum(body, (np.linalg.norm(X[..., None, :] - C, axis=-1) - ra).min(-1)).reshape(sh)

def tee_sit(V):
    """Sitting: the hem rides up over the thighs, folds once across the lap and gets a little wider."""
    x, y, z = V.T; a = np.arctan2(-(y + .034), abs(x)); front = sstep(-.6, .5, a); low = sstep(.400, .300, z); lap = bump(abs(x), .085, .050)
    out = unit((V - A([0, -.032, 0]))*A([1, 1, 0]))
    roll = spline([(.300, -.0008), (.312, .0045), (.328, .0078), (.344, .0062), (.360, .0005), (.374, -.0030), (.390, .0005), (.406, .0020), (.425, .0010), (.450, 0), (.58, 0)], z)[:, 0]
    wave = 1 + .30*np.sin(a*3 + .6)*front; d = out*(roll*lerp(.45, 1, front)*wave)[:, None]
    zc = .408 + .030*np.minimum(abs(x)/.13, 1.2)**2; belly = sstep(.10, .75, a)
    d += out*((.0062*bump(z, zc + .022, .016) - .0085*bump(z, zc, .0125) + .0070*bump(z, zc - .024, .015))*belly)[:, None]
    up = low**1.4*(front*(.0040 + .0095*lap) + .002); return V + d + A([0, 0, 1.])*up[:, None]

def tee_deep(V, s):
    """A knee comes up high: the hem rides over the thigh on that side and the cloth gathers above it."""
    x, y, z = V.T; out = unit((V - A([0, -.032, 0]))*A([1, 1, 0])); a = np.degrees(np.arctan2(-(y + .034), x*s)); g = np.exp(-((a - 42)/52)**2); f = sstep(.445, .300, z)
    return V + A([0, 0, 1.])*(.050*g*f**1.15)[:, None] + out*((.0110*f + .0060*bump(z, .372, .018) - .0060*bump(z, .396, .012) + .0050*bump(z, .418, .014))*g)[:, None]

def direction(ring, c, q):
    """Each point's place on a squarish unit oval, found by looking out from the middle, so two outlines blend without dents."""
    u = (ring[:, :2] - c[:2])/A([.077, .104]); return (u/((abs(u)**q).sum(1)**(1/q))[:, None]).T

# shorts: waist to crotch as one tube, then each leg
def shorts(D):
    p = Part('shorts'); p.sit = []; h = D['shorts_n']; br = D['shorts_br']           # h points per half ring (front centre to back centre), br across the crotch
    a = np.linspace(-np.pi/2, np.pi/2, h); R = []
    Z = [(.345, .1380, .0970, -.0275), (.300, .1450, .0985, -.0268), (.262, .1508, .0978, -.0262), (.246, .1533, .0974, -.0260)]
    def half(rx, ry, yc, z, s):
        c, q = np.cos(a), np.sin(a); p_ = lerp(2.4, 3.1, sstep(.315, .252, z))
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
            ce, se = direction(ring0, c0, 2.25); return np.stack([cx*s + ce*rx, cy + se*ry, np.full(n, z)], -1)
        H = .1955; rx, ry, cx, cy = .0775, .0962, .0825, -.0258; end = leg(H + .0172, rx, ry, cx, cy)
        for z in np.linspace(.2525, H + .0172, D['shorts_l'])[1:]:
            k = (.2525 - z)/(.2525 - H - .0172); r = lerp(ring0, end, k); r[:, 2] = lerp(ring0[:, 2], z, min(1, (.2525 - z)/.010)); L.append(r)
        tn = [np.ones(n)]*len(L)
        for dz, g, q in ((.0158, -.0004, dash(n, .50, 1.7)), (.0146, -.0005, dash(n, .50, 1.7)), (.0130, .0, 1), (.005, .0010, 1), (.0008, .0002, 1), (-.0008, -.0022, 1), (.0002, -.0048, 1), (.0045, -.0060, .8), (.0110, -.0085, .55), (.0160, -.0125, .4)):
            L.append(leg(H + dz, rx + g, ry + g, cx + .0003, cy)); tn.append(np.broadcast_to(q, n))
        p.rings(L, 'shorts', flip=(s < 0), cap1=True, tint=A(tn), tag='leg' + side); p.sit.append((s, side, ring0, c0, len(L) - len(LIP)))      # closed inside, so nothing shows through
    if D['seam'] >= 1:      # the sewing: one seam down the middle, front and back, the curved fly on his left, and one down each side
        for t in ('seatL', 'seatR', 'legL', 'legR'):
            a, b = p.tags[t]; x, y, z = p.V[a:b].T; front = y < -.06; low = z < .2165
            mid = bump(x, 0, .0013)*(abs(y + .027) > .05)*(z > .225); side = bump(y, -.026, .0013)*(abs(x) > .10)*~low
            fx = .0170*np.sqrt(np.clip(1 - np.clip((.2880 - z)/.0240, 0, 1)**2, 0, 1)); fly = (bump(x, fx, .0010) + .8*bump(x, fx - .0035, .0008))*front*(z > .2640)*(np.sin(z*900) > -.45)
            p.V[a:b, 1] += .0011*mid*np.where(front, 1, -1) - .0007*sstep(-.0012, .0012, fx - x)*front*(z > .2640)*(x > 0); p.V[a:b, 0] -= .0011*side*np.sign(x)
            p.C[a:b] *= 1 - .45*mid - .45*side + .8*fly
    return p

LIP = ((-.0006, -.0012), (-.0008, -.0002), (.0002, .0014), (.0016, .0070), (-.0008, .0125), (-.0062, .0155), (-.0125, .0135), (-.0155, .0070), (-.0165, -.0015), (-.0200, -.0060))      # rolled hem and lining: (wider, further out)
def swing_to(a, b, f):
    """The shortest turn from direction a to direction b, done only partly: f = 0 none, 1 all of it."""
    w = np.cross(a, b); n = np.linalg.norm(w); an = np.arctan2(n, a @ b)*f; x, y, z = w/max(n, 1e-9); K = A([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(an)*K + (1 - np.cos(an))*K@K
# designed trouser legs, in the frame of the hips: how much of the thigh's turn the hem takes, the line the middle follows, half widths (side to side, front to back) along it
SHAPES = dict(
    sit=dict(turn=.72, line=[(.0765, -.027, .2525), (.0800, -.030, .2300), (.0880, -.075, .2290), (.0885, -.1100, .2385)], hu=[(0, .0765), (.35, .0830), (.75, .0830), (1, .0728)], hv=[(0, .0985), (.35, .0860), (.75, .0735), (1, .0670)], seat=True),
    wide=dict(turn=.88, line=[(.0765, -.027, .2525), (.0820, -.027, .2360), (.1060, -.026, .2250), (.1240, -.0255, .2080)], hu=[(0, .0765), (.35, .0770), (.75, .0730), (1, .0690)], hv=[(0, .0985), (.35, .0930), (.75, .0810), (1, .0725)], seat=False),
    deep=dict(turn=.72, line=[(.0765, -.027, .2525), (.0800, -.032, .2450), (.0980, -.061, .2670), (.1100, -.0830, .2830)], hu=[(0, .0765), (.35, .0810), (.75, .0770), (1, .0750)], hv=[(0, .0985), (.35, .0900), (.75, .0790), (1, .0715)], seat=False, groin=(-.012, .046, .056)))
def groin(V, s, amt):
    """The front of the seat gives way where a high thigh folds against it."""
    x, y, z = V.T; f = sstep(.055, -.060, y)*sstep(.0, .070, x*s)*sstep(.338, .256, z); return V + f[:, None]*A(amt)*A([s, 1, 1])
def shorts_to(p, name, way):
    """Where the trouser legs are when he sits, stands wide or crouches: short tubes that turn with the thigh and close round it with a
    thick rolled hem. way: where each thigh points, before and after. Returns positions as posed, seen from the hips."""
    X = p.V.copy(); S = SHAPES[name]
    for s, side, ring0, c0, nl in p.sit:
        a, b = p.tags['seat' + side]; X[a:b] = groin(p.V[a:b], s, S.get('groin', (0, 0, 0))); base = groin(ring0, s, S.get('groin', (0, 0, 0)))
        a, b = p.tags['leg' + side]; ce, se = direction(ring0, c0, 2.3); R = []
        def ring(k, g=0., push=0.):
            T = swing_to(*way[side], S['turn']*sstep(-.15, 1.05, k)/sstep(-.15, 1.05, 1.) if k > 0 else 0.); c = bezier(*[A(q)*A([s, 1, 1]) for q in S['line']], A([k]))[0]
            hu, hv = (spline(S[q], k)[0][0] + g for q in ('hu', 'hv')); r = c + np.stack([ce*hu, se*hv, np.full(len(ce), -push)], -1) @ T.T
            if k < .5: r = lerp(base, r, sstep(0, .5, k))
            r[:, 0] = np.where(r[:, 0]*s < .0015, .0015*s, r[:, 0])
            if S['seat']: low = .1835 + .004*sstep(-.02, .08, r[:, 1]); r[:, 2] = np.where((r[:, 2] < low) & (r[:, 1] > -.082), low, r[:, 2])
            return r
        for j in range(nl): R.append(ring(j/(nl - 1)*.96))
        for g, w in LIP: R.append(ring(1., g, w))
        X[a:b] = np.vstack(R + [R[-1].mean(0)[None]])
    return X

LEG_X = .0770
def leg_path(z):
    """Centre line of the leg, hip to ankle."""
    return np.stack([np.full_like(z, LEG_X) + .004*sstep(.16, .06, z), spline([(.05, -.002), (.14, -.005), (.20, -.016), (.26, -.026)], z)[:, 0], z], -1)
def legs(D):
    p = Part('legs'); n = D['leg_n']
    for s, side in ((1, 'L'), (-1, 'R')):
        z = np.concatenate([.2340 - .0340*(1 - np.cos(np.linspace(0, np.pi/2, D['leg_t']))), np.linspace(.2000, .095, D['leg_m'])[1:]]); C = leg_path(z); C[:, 0] *= s
        r = spline([(.09, .0515), (.14, .0532), (.19, .0555), (.24, .0560)], z)[:, 0]; r = np.where(z > .1995, .0556*np.sqrt(np.clip(1 - ((z - .1995)/.0347)**2, 0, 1))**.9, r); c = circle(n, 1, 1.06, 2.1)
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
