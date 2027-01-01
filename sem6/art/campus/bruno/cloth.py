"""Tee, shorts, legs and socks."""
import numpy as np
from geo import *

YC = -.032
# the shirt as one soft trapeze. q: how far up the cloth, height, half width, half depth, centre y, squareness
PROF = [(.300, .300, .1585, .1240, -.034, 2.5), (.318, .318, .1560, .1225, -.034, 2.5), (.360, .360, .1480, .1170, -.034, 2.45), (.410, .410, .1370, .1100, -.034, 2.4),
        (.455, .455, .1288, .1060, -.031, 2.35), (.495, .495, .1245, .1000, -.0275, 2.35), (.525, .5235, .1222, .0925, -.0250, 2.3), (.540, .5375, .1188, .0845, -.0240, 2.25),
        (.550, .5460, .1135, .0770, -.0232, 2.2), (.560, .5530, .1052, .0680, -.0225, 2.1), (.570, .5580, .0955, .0590, -.0220, 2.05), (.580, .5612, .0860, .0505, -.0215, 2.0),
        (.590, .5632, .0763, .0430, -.0215, 2.0), (.600, .5645, .0665, .0360, -.0215, 2.0)]
TEE = [r[1:] for r in PROF]      # the same by height, for whatever lies on the shirt
def skin(a, q):
    """A point of the shirt: a goes round the body (0 his left side, -90 degrees the front), q goes up the cloth."""
    z, rx, ry, yc, p = spline(PROF, np.ravel(q)).T.reshape((5,) + np.shape(q)); c, s = np.cos(a), np.sin(a)
    return np.stack([np.sign(c)*abs(c)**(2/p)*rx, yc + np.sign(s)*abs(s)**(2/p)*ry, z], -1)
def skin_n(a, q, e=.004):
    du = skin(a + .03, q) - skin(a - .03, q); dv = skin(a, np.minimum(q + e, .6)) - skin(a, np.maximum(q - e, .3)); N = unit(np.cross(du, dv))
    return np.where((N*(skin(a, q)*A([1, 1, 0]) - A([0, YC, 0]) + A([0, 0, .02]))).sum(-1, keepdims=True) < 0, -N, N)
def tee_ring(z, n, grow=0.): a = np.arange(n)/n*2*np.pi - np.pi/2; P = skin(a, np.full(n, z)); o = unit((P - A([0, YC, 0]))*A([1, 1, 0])); return P + o*grow
def scoop(a):
    """Where the neckline runs: its seam and its edge, low in front."""
    f = np.clip(-np.sin(a), 0, 1)**1.9; b = sstep(.2, 1, np.sin(a)); return lerp(.5830, .5265, f) - .004*b, lerp(.5990, .5425, f) - .004*b
def drape(P, k=1.):
    """A little fullness: wide shallow folds that come down from the chest."""
    a = np.arctan2(P[..., 1] + .032, P[..., 0]); z = P[..., 2]; f = sstep(.47, .33, z)*k
    return f*(.0013*np.sin(a*5 + .6 + z*9) + .0008*np.sin(a*9 - 1.1 - z*14) + .0009*np.sin(a*3 + 2.2))

def dash(n, length, full=.72, every=.0105):
    """Tint of one row of stitches: dashes when the mesh is fine enough, a soft line when it is not."""
    k = round(length/every)
    if n < k*4: q = .9 + k*1e-5 + full*1e-7; SEWN[round(q, 9)] = k; return np.full(n, q)
    u = (np.arange(n)/n*k) % 1; return np.where(u < .70, full, 1.)

# the armhole lies on the shirt: an oval seen from the side, front to back and up
HOLE = (-.0225, .4900, .0600, .0560)
def side_x(y, z):
    """How far out the shirt reaches at a given depth and height."""
    rx, ry, yc, p = np.moveaxis(spline(TEE, np.ravel(z)).reshape(np.shape(z) + (4,)), -1, 0); return rx*np.clip(1 - np.clip(abs(y - yc)/ry, 0, 1)**p, 0, 1)**(1/p)
def hole(y, z): return 1 - np.sqrt(((y - HOLE[0])/HOLE[2])**2 + ((z - HOLE[1])/HOLE[3])**2)      # above zero: inside the armhole
def tee(D):
    p = Part('tee'); n = D['tee_n']; a = np.arange(n)/n*2*np.pi - np.pi/2; R = []; TN = []; out = lambda r: unit((r - A([0, YC, 0]))*A([1, 1, 0]))
    def row(r, t=1.): R.append(r + out(r)*drape(r)[:, None]); TN.append(np.broadcast_to(t, n))
    # inside of the hem, rounded lip, hem band with its stitch line, body
    for dz, g, t in ((.040, -.0074, .55), (.004, -.0070, .7), (-.0003, -.0050, 1), (-.0008, -.0022, 1), (.0012, .0006, 1), (.0080, .0012, 1), (.0136, .0007, 1)): row(tee_ring(.300, n, g) + A([0, 0, dz]), t)
    row(tee_ring(.3148, n, -.0006), dash(n, .90)); row(tee_ring(.3160, n, -.0008), dash(n, .90)); row(tee_ring(.3178, n, 0.))
    qs, qe = scoop(a); top = qs - .0036
    for k in np.linspace(0, 1, D['tee_m'])[1:]: row(skin(a, lerp(np.full(n, .3178), top, k)))
    # under the sleeve the body steps back a little, so that only the sleeve shows there
    R = A(R); inside = sstep(0, .30, hole(R[..., 1], R[..., 2]))*(abs(R[..., 0]) > .05); R = R - A(out(R.reshape(-1, 3))).reshape(R.shape)*(.0075*inside)[..., None]; R = list(R)
    # neckline: a seam, then a flat band that lies on the shirt and turns in at the edge
    def up(q, h, t): r = skin(a, q); R.append(r + skin_n(a, q)*h); TN.append(np.broadcast_to(t, n))
    L = dash(n, .46, .74); up(qs - .0030, -.0002, L); up(qs - .0022, -.0002, L); up(qs - .0012, .0000, 1); up(qs - .0002, -.0009, .74); up(qs + .0010, .0006, .95)
    for k, h in ((.16, .0015), (.5, .0020), (.84, .0016), (1., .0002)): up(lerp(qs, qe, k), h, 1)
    up(qe + .0006, -.0026, .92); e = R[-1]; i = unit(A([0, -.024, 0]) - e*A([1, 1, 0])); R += [e + i*.0012 - A([0, 0, .0040]), e + i*.0010 - A([0, 0, .022])]; TN += [np.full(n, .72), np.full(n, .5)]
    p.rings(R, 'tee', tint=A(TN), tag='body')
    for s, side in ((1, 'L'), (-1, 'R')):
        S, t, w = sleeve(D); S = S*A([s, 1, 1]); p.rings(S, 'tee', cap0=True, tint=t, tag='sleeve' + side); p.sleeve = np.append(w.ravel(), w[0].mean())
    return p

# the sleeve: from the armhole to an open hem. Its planes turn about the armpit like a fan, so the line of the shoulder runs on without a step
CUFF = dict(c=A([.1728, -.0190, .4438]), d=A([.600, 0, -.800]), ru=.0468, rv=.0560)
def sleeve(D):
    """Rings, tint, and how far each point goes along with the arm."""
    n = D['sleeve_n']; m = D['sleeve_m']; ph = np.arange(n)/n*2*np.pi; c, s = np.cos(ph), np.sin(ph)      # 0 is the top of the shoulder, 90 degrees the front
    y, z = HOLE[0] - s*HOLE[2], HOLE[1] + c*HOLE[3]; B = np.stack([side_x(y, z), y, z], -1); d, u = CUFF['d'], A([.800, 0, .600]); v = A([0, -1., 0]); w0 = lerp(.08, .34, (1 - c)/2)
    sq = (abs(c)**2.2 + abs(s)**2.2)**(-1/2.2); ring = lambda e, g: CUFF['c'] + d*e + (c*sq)[:, None]*u*(CUFF['ru'] + g) + (s*sq)[:, None]*v*(CUFF['rv'] + g)
    E = ring(0, 0); L = np.linalg.norm(E - B, axis=1)[:, None]; nb = unit(np.stack([np.full(n, .55), -s*.45, c*.55], -1)); t0 = unit(A([1., 0, 0]) + A([0, 0, -.22])*np.maximum(c, 0)[:, None] + A([.0, 0, -.75])*np.maximum(-c, 0)[:, None] + np.outer(-s, [0, .10, 0]))
    P1 = B + t0*L*.40 + nb*.0015; P2 = E - d*L*.38 + u*(.0020*np.maximum(c, 0))[:, None]; R = []; TN = []; W = []
    def add(r, t, w): R.append(r); TN.append(np.broadcast_to(t, n)); W.append(w)
    i_ = A([-1., 0, 0]); add(B + i_*.022, .5, w0*.6); add(B + i_*.0045, .6, w0); add(B + i_*.0012, .74, w0)
    for k in np.linspace(0, 1, m): add((1-k)**3*B + 3*(1-k)**2*k*P1 + 3*(1-k)*k*k*P2 + k**3*E, lerp(.80, 1, min(1, k*m/1.5)) if k < 1/m else 1, lerp(w0, .97, .5*k + .5*sstep(0, 1, k)))
    for e, g, q in ((.0008, -.0006, dash(n, .33)), (.0020, -.0007, dash(n, .33)), (.0036, .0003, 1), (.0110, .0012, 1), (.0150, .0004, 1), (.0168, -.0022, 1), (.0164, -.0050, 1), (.0120, -.0066, .8), (-.022, -.0076, .5)): add(ring(e, g), q, np.full(n, .97 if e > -.01 else .85))
    return A(R), A(TN), A(W)

_SL = None
def shirt_gap(P):
    """Distance from points to the outside of the shirt, minus inside. For things that lie on it."""
    global _SL
    if _SL is None:
        S = sleeve(dict(sleeve_n=72, sleeve_m=24))[0][3:-4]; N = unit(np.cross(np.roll(S, -1, 1) - np.roll(S, 1, 1), np.gradient(S, axis=0))); M = S.mean(1, keepdims=True); N = np.where(((S - M)*N).sum(-1, keepdims=True) < 0, -N, N); _SL = S.reshape(-1, 3), N.reshape(-1, 3)
    sh = P.shape[:-1]; P = P.reshape(-1, 3); x, y, z = abs(P[:, 0]), P[:, 1], P[:, 2]; Q = spline(TEE, np.clip(z, .300, .5640)); rx, ry, yc, q = Q[..., 0], Q[..., 1], Q[..., 2], Q[..., 3]
    r = np.maximum(((x/rx)**q + (abs(y - yc)/ry)**q)**(1/q), 1e-3); body = (r - 1)*np.hypot(x, y - yc)/r
    X = np.stack([x, y, z], -1); g = np.full(len(X), 9.)
    for i in range(0, len(X), 400): d = X[i:i+400, None] - _SL[0]; j = (d**2).sum(-1).argmin(1); k = np.arange(len(j)); g[i:i+400] = (d[k, j]*_SL[1][j]).sum(-1)
    near = g > -.03      # far inside the sleeve tube counts as the body's business
    return np.minimum(body, np.where(near, g, body)).reshape(sh)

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
            a, b = p.tags[t]; x, y, z = p.V[a:b].T; front = y < -.06; low = z < .1990
            mid = bump(x, 0, .0013)*(abs(y + .027) > .05)*(z > .225); side = bump(y, -.026, .0016)*(abs(x) > .10)*~low
            fx = .0170*np.sqrt(np.clip(1 - np.clip((.2880 - z)/.0240, 0, 1)**2, 0, 1)); fly = (bump(x, fx, .0010) + .8*bump(x, fx - .0035, .0008))*front*(z > .2640)*(np.sin(z*900) > -.45)
            p.V[a:b, 1] += .0011*mid*np.where(front, 1, -1) - .0007*sstep(-.0012, .0012, fx - x)*front*(z > .2640)*(x > .0005); p.V[a:b, 0] -= .0011*side*np.sign(x)
            p.C[a:b] *= 1 - .45*mid - .45*side + .8*fly
    return p

LIP = ((-.0006, -.0012), (-.0008, -.0002), (.0002, .0014), (.0016, .0070), (-.0008, .0125), (-.0062, .0155), (-.0125, .0135), (-.0155, .0070), (-.0165, -.0015), (-.0200, -.0060))      # rolled hem and lining: (wider, further out)
def swing_to(a, b, f):
    """The shortest turn from direction a to direction b, done only partly: f = 0 none, 1 all of it."""
    w = np.cross(a, b); n = np.linalg.norm(w); an = np.arctan2(n, a @ b)*f; x, y, z = w/max(n, 1e-9); K = A([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(an)*K + (1 - np.cos(an))*K@K
# trouser legs where a thigh has gone, in the frame of the hips. reach: how far down the thigh the hem sits; turn: how much of the thigh's turn
# the hem takes; h0, h1: half widths (side to side, front to back) in the middle and at the hem
SHAPES = dict(
    step=dict(reach=.066, turn=.56, h0=(.0790, .0930), h1=(.0735, .0790)),
    sit=dict(reach=.085, turn=.66, h0=(.0815, .0790), h1=(.0655, .0632), seat=True, snug=.60),
    wide=dict(reach=.066, turn=.84, h0=(.0790, .0900), h1=(.0700, .0770)),
    across=dict(reach=.066, turn=.80, h0=(.0790, .0900), h1=(.0700, .0740), cross=True),
    deep=dict(reach=.088, turn=.86, h0=(.0790, .0800), h1=(.0655, .0640), snug=.62),
    fold=dict(reach=.098, turn=.10, drop=.012, h0=(.0815, .0960), h1=(.0780, .0960), snug=.9))
def shorts_to(p, name, way):
    """Where the trouser legs are when he steps, sits, stands wide or crouches: short tubes that turn with the thigh and close round it
    with a thick rolled hem. way: where each thigh points, before and after. Returns positions as posed, seen from the hips."""
    X = p.V.copy(); S = SHAPES[name]
    for s, side, ring0, c0, nl in p.sit:
        m = A([s, 1, 1]); ce, se = direction(ring0, c0, 2.25); R = []; d0, d1 = way[side]; top = A([.0765, -.027, .2525])*m; hip = A([.0770, -.0265, .2500])*m
        full = swing_to(d0, d1, S['turn']); end = hip + d1*S['reach'] - A([0, 0, S.get('drop', 0)]); low = full @ A([0, 0, -1.]); bend = np.degrees(np.arccos(np.clip(d0 @ d1, -1, 1)))
        L = np.linalg.norm(end - top); P1 = top + A([0, 0, -1.])*L*lerp(.42, .22, sstep(40, 100, bend)); P2 = end - low*L*.45
        def ring(k, g=0., push=0.):
            T = swing_to(d0, d1, S['turn']*sstep(-.10, 1.02, k)) if k > 0 else np.eye(3); c = bezier(top, P1, P2, end, A([k]))[0]
            hu, hv = (lerp(lerp(q0, q1, min(1, k/.5)), q2, sstep(.5, 1, k)) + g for q0, q1, q2 in zip((.0765, .0985), S['h0'], S['h1'])); hv = np.where(se > 0, hv*lerp(1, S.get('snug', .80), k), hv); return c + np.stack([ce*hu, se*hv, np.full(len(ce), -push)], -1) @ T.T
        # the side the thigh lifts toward: there the cloth runs straight from the waist over the thigh to the hem, instead of folding into itself
        a, b = p.tags['seat' + side]; V = p.V[a:b]; h = len(V)//len(np.unique(V[:, 2].round(6))); hem = ring(1.); f = np.zeros(len(ring0)); q = unit(d1*A([1, 1, 0])); out = unit((ring0 - c0)*A([1, 1, 0]))
        f = sstep(.05, .75, out @ q)*sstep(20, 62, bend)*sstep(.001, .045, ring0[:, 0]*s); waist = np.vstack([V[:h], np.repeat(V[h-1:h], len(ring0) - h, 0)]); lay = lerp(waist, hem, .60); lay = lay + out*.006*A([1, 1, 0]) + A([0, 0, .004]); base = lerp(ring0, lay, f[:, None])
        v = sstep(.345, .252, V[:, 2]); X[a:b] = V + np.tile((base - ring0)[:h], (len(V)//h, 1))*(v*(1 + .35*(1 - v)))[:, None]
        if bend > 30:      # under the shirt the cloth has to stay under the shirt
            Y = X[a:b]; rx, ry, yc, sq = spline(TEE, np.clip(Y[:, 2], .300, .56)).T; rr = ((abs(Y[:, 0])/(rx - .020))**sq + (abs(Y[:, 1] - yc)/(ry - .016))**sq)**(1/sq); k = lerp(1, np.minimum(1, 1/np.maximum(rr, 1e-3)), sstep(.284, .300, Y[:, 2])); Y[:, 0] *= k; Y[:, 1] = yc + (Y[:, 1] - yc)*k
        for j in range(nl):
            k = j/(nl - 1)*.96; r = ring(k); r = lerp(base, r, sstep(0, .5, k)) if k < .5 else r; over = lerp(base, hem, k) + (out*.5 + A([0, 0, 1.]))*(.0075*np.sin(np.pi*k)); R.append(lerp(r, over, f[:, None]))
        for g, w in LIP: R.append(ring(1., g, w))
        R = A(R); nb = len(ring0) - h; lim = np.full(R.shape[:2], .0015)
        if S.get('cross'): lim = lerp(.0015, -.060, sstep(.02, .7, np.linspace(0, 1, len(R))))[:, None]*np.ones(len(ring0))      # a leg that swings in front of the other takes its hem along
        R[..., 0] = np.where(R[..., 0]*s < lim, lim*s, R[..., 0])
        if S.get('seat'): lo = .1835 + .004*sstep(-.02, .08, R[..., 1]); R[..., 2] = np.where((R[..., 2] < lo) & (R[..., 1] > -.082), lo, R[..., 2])
        a, b = p.tags['leg' + side]; X[a:b] = np.vstack([R.reshape(-1, 3), R[-1].mean(0)[None]])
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
