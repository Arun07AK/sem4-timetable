"""Canvas backpack: arched body with piped edges, gusset zip, front pocket with a flap seam, top handle,
metal pulls, padded straps with buckles, and the same straps hanging for when the bag stands alone."""
import numpy as np
from geo import *
import cloth
from cloth import dash

Y0, Y1, Y2 = .0745, .2150, .2490        # back of the bag, front panel, front of the pocket
HWZ = [(.2830, .0), (.2832, .092), (.2865, .1140), (.2950, .1290), (.3100, .1390), (.3350, .1455), (.3700, .1475), (.4200, .1440), (.4600, .1360), (.4950, .1215), (.5230, .0990), (.5430, .0730), (.5560, .0440), (.5620, .0200), (.5635, .0)]
def _arch(n, inset=0., z0=0., k=1.):
    z = np.concatenate([np.linspace(.283, .30, 80), np.linspace(.301, .54, 120), np.linspace(.541, .5635, 90)]); w = spline(HWZ, z)[:, 0]
    P = resample(np.vstack([np.stack([w, z], -1), np.stack([-w, z], -1)[::-1][1:-1]]), 720)
    N = unit(np.roll(P, -4, 0) - np.roll(P, 4, 0)); N = np.stack([N[:, 1], -N[:, 0]], -1); return resample(P - N*inset, n)
def _pocket(n, inset=0.):
    q = rrect(720, .1090 - inset, .0830 - inset, max(.034 - inset, .004)); q[:, 0] *= 1 - .035*q[:, 1]/.083; return resample(q + A([0, .3720]), n)
def soft(P):
    """The bag gets a little thinner toward the top and its front panel swells."""
    P = P.copy(); k = sstep(.42, .575, P[..., 2]); P[..., 1] = Y0 + (P[..., 1] - Y0)*(1 - .13*k) + .008*k; return P
def slab(out, n, rows, c=None):
    """Rings through the depth: (y, inset) or (y, inset, shrink toward the middle)."""
    R = []
    for r in rows:
        o = out(n, r[1]); m = o.mean(0) if c is None else A(c); k = r[2] if len(r) > 2 else 1.; o = m + (o - m)*k; R.append(np.stack([o[:, 0], np.full(n, r[0]), o[:, 1]], -1))
    return soft(A(R))

def wire(c, ax, up, hw, hh, r, n, m, rr=.006, flat=1.):
    """Rounded rectangular ring of round wire."""
    L = rrect(n, hw, hh, rr); ax, up = unit(A(ax, float)), unit(A(up, float)); up = unit(up - ax*(up@ax)); sd = np.cross(up, ax); P = A(c) + L[:, :1]*sd + L[:, 1:]*up
    T = unit(np.roll(P, -1, 0) - np.roll(P, 1, 0)); B = np.cross(T, ax); q = circle(m, r)
    R = P[:, None] + q[None, :, :1]*B[:, None] + q[None, :, 1:]*ax*flat; return np.concatenate([R, R[:1]])
def cord(P, r, m, closed=True):
    """Round cord along a closed line: piping."""
    T = unit(np.roll(P, -1, 0) - np.roll(P, 1, 0)); Y = A([0, 1., 0]); B = unit(np.cross(T, Y)); q = circle(m, r); R = P[:, None] + q[None, :, :1]*B[:, None] + q[None, :, 1:]*Y; return np.concatenate([R, R[:1]])

def pull(p, D, c, ax, up, lay=0.):
    """Zip slider and its looped metal pull, hanging down."""
    c = A(c, float); ax, up = unit(A(ax, float)), unit(A(up, float)); n, m = D['pull_n'], D['pull_m']
    sd = np.cross(up, ax); R = []      # the slider, a small rounded block
    for h, hw, hh in ((-.002, .0062, .0092), (.0036, .0062, .0092), (.0056, .0050, .0078)): q = rrect(max(8, n//2), hw, hh, .0044); R.append(c + ax*h + q[:, :1]*sd + q[:, 1:]*up)
    p.rings(R, 'metal', cap1=True, tag='pull')
    p.rings(wire(c + ax*.0062 - up*.0250, ax, up + ax*.06, .0090, .0175, .0029, n, m, .0068), 'metal', tag='pull')

def pack(D):
    p = Part('pack'); n = D['pack_n']; m = D['pipe_m']
    g = lambda a, b, k: [(lerp(a, b, t), 0) for t in np.linspace(0, 1, k)]
    # back panel, edge, gusset with the zip channel in its middle, edge, front panel
    zc = .1440; G = [(zc - .0120, .0000, 1.), (zc - .0105, .0016, .7), (zc - .0060, .0022, .72), (zc - .0030, .0006, .9), (zc, .0002, .6), (zc + .0030, .0006, .9), (zc + .0060, .0022, .72), (zc + .0105, .0016, .7), (zc + .0120, .0000, 1.)]
    rows = [(Y0 + .004, .020, .35), (Y0 + .001, .020, .9), (Y0 + .0015, .0145), (Y0 + .0050, .0076), (Y0 + .0110, .0030), (Y0 + .0190, .0008), (Y0 + .0320, -.0008)]; tn = [1.]*7
    for y, i, t in G: rows.append((y, i)); tn.append(t)
    rows += [(.1700, -.0008), (.1860, .0006), (.1965, .0040), (.2045, .0095), (.2102, .0170)]; tn += [1.]*5
    if D['seam'] > .5: q = dash(n, .85, 1.9); rows += [(.2118, .0205), (.2120, .0210), (.2128, .0228), (.2130, .0233)]; tn += [1., q, q, 1.]      # a row of thread inside the piping
    rows += [(Y1 - .0008, .0290), (Y1 + .0008, .0290, .72), (Y1 + .0016, .0290, .40)]; tn += [1.]*3; zip_ = [i for i, r in enumerate(rows) if r[0] == zc][0]
    if D['seam'] >= 1: tn[zip_] = np.where(np.arange(n) % 4 < 2, 2.4, .5)
    p.rings(slab(_arch, n, rows, (0, .42)), 'pack', cap0=True, cap1=True, tint=A([np.broadcast_to(q, n) for q in tn]), tag='body')
    for y, i, r in ((Y0 + .0165, .0026, .0026), (.2050, .0118, .0030)):
        p.rings(cord(soft(np.stack([_arch(n, i)[:, 0], np.full(n, y), _arch(n, i)[:, 1]], -1)), r, m), 'pack', tag='pipe')
    # side seam: below it the gusset is a second layer of canvas
    for s in (1, -1):
        y = np.linspace(Y0 + .010, .200, D['flap_m']); w = spline(HWZ, A([.4300]))[0][0]; p.rings(soft(sweep(np.stack([np.full(len(y), s*(w + .0006)), y, np.full(len(y), .4300)], -1), circle(D['flap_n'], .0026, .0030), up=(0, 0, 1))), 'pack', cap0=True, cap1=True, tag='flap')
    # pocket
    k = D['pocket_n']; rows = [(.1950, .0), (.2200, .0), (.2290, .0014), (.2370, .0050), (.2430, .0108), (.2468, .0180)]; tn = [1.]*6
    if D['seam'] > .5: q = dash(k, .68, 1.9); rows += [(.2474, .0200), (.2475, .0205), (.2479, .0221), (.2480, .0226)]; tn += [1., q, q, 1.]
    rows += [(Y2, .0300), (Y2 + .0012, .0300, .72), (Y2 + .0016, .0300, .40)]; tn += [1.]*3
    p.rings(slab(_pocket, k, rows, (0, .372)), 'pack', cap1=True, tint=A([np.broadcast_to(q, k) for q in tn]), tag='pocket')
    p.rings(cord(soft(np.stack([_pocket(k, .0110)[:, 0], np.full(k, .2430), _pocket(k, .0110)[:, 1]], -1)), .0028, m), 'pack', tag='pipe')
    # flap seam across the pocket: a thin lip
    u = np.linspace(-1, 1, D['flap_m']); x = u*.1055; y = np.interp(abs(x), [0, .050, .066, .078, .090, .1000, .1055], [Y2 + .0020, Y2 + .0016, Y2 + .0008, Y2 - .0010, Y2 - .0052, Y2 - .0120, Y2 - .0200]); q = circle(D['flap_n'], .0036, .0042, 2.2)
    p.rings(soft(sweep(np.stack([x, y, np.full(len(u), .4120)], -1), q, up=(0, 1, 0))), 'pack', cap0=True, cap1=True, tint=np.full(len(u)*len(q), .9), tag='flap')
    # handle
    a = np.linspace(-.16, 1.16, D['handle_m'])*np.pi; C = np.stack([.0500*np.cos(a), .1300 + .0230*np.sin(a), .5540 + .0500*np.sin(a)**.9 if False else .5540 + .0500*np.sin(a)], -1)
    p.rings(sweep(C, rrect(D['handle_n'], .0100, .0075, .0066), up=(0, 1, 0)), 'pack', cap0=True, cap1=True, tag='handle')
    for s in (1, -1): pull(p, D, (s*.1395, zc, .4540), (s, 0, .10), (0, 0, 1))
    pull(p, D, (-.0950, Y2 - .0052, .4270), (-.25, 1, 0), (0, 0, 1)); return p

# strap in shirt coordinates: angle round the body (0 = his side, minus = front), height, distance off the cloth
STRAP = [(38, .5545, .008), (10, .5590, .008), (-10, .5555, .0075), (-24, .5440, .0070), (-31, .5220, .0065), (-31.5, .4950, .0060), (-29.5, .4570, .0058), (-22, .4170, .0070), (-9, .3900, .0090), (8, .3730, .0090), (26, .3610, .0070), (45, .3530, .0060)]
P_TOP, P_LOW = A([.0720, .0880, .5480]), A([.1360, .0880, .3460])
def on_shirt(a, z, off):
    rx, ry, yc, q = spline(cloth.TEE, z)[0]; f = lambda a, z: (lambda r, t: A([r[0]*np.sign(np.cos(t))*abs(np.cos(t))**(2/r[3]), r[2] + r[1]*np.sign(np.sin(t))*abs(np.sin(t))**(2/r[3]), z]))(spline(cloth.TEE, z)[0], np.radians(a))
    e = 1.5; P = f(a, z); da = f(a+e, z) - f(a-e, z); dz = f(a, min(z+.003, .5635)) - f(a, z-.003); N = unit(np.cross(da, dz)); N = N if N @ (P - A([0, -.03, .45])) > 0 else -N; return P + N*off, N
def strap_line(m):
    t = np.linspace(0, len(STRAP)-1, 120); Q = spline([(i,) + q for i, q in enumerate(STRAP)], t); S, N = zip(*[on_shirt(*q) for q in Q]); S, N = A(S), A(N)
    n0, n1 = A([0, .25, 1.]), A([.95, .1, .0]); S = np.vstack([P_TOP[None], lerp(P_TOP, S[0], .5)[None] + A([0, 0, .008]), S, lerp(P_LOW, S[-1], .5)[None] + A([.004, 0, 0]), P_LOW[None]]); N = np.vstack([n0[None], n0[None], N, n1[None], n1[None]])
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(S, axis=0), axis=1))]); u = np.linspace(0, L[-1], m); S = np.stack([np.interp(u, L, S[:, k]) for k in range(3)], -1); N = np.stack([np.interp(u, L, N[:, k]) for k in range(3)], -1)
    f = np.exp(-((S[:, 1] + .10)/.060)**2)[:, None]*(S[:, 2:] > .40); N = unit(N*(1 - .45*f) + A([0, -1., .12])*.45*f)    # turned a little to the front
    w = max(1, m//26)
    for _ in range(w*w*2): S[1:-1] = .25*S[:-2] + .5*S[1:-1] + .25*S[2:]; N[1:-1] = .25*N[:-2] + .5*N[1:-1] + .25*N[2:]
    return S, unit(N)
def belt(p, D, S, N, m, side, kb=.455, rest_on=None):
    """Padded strap down to the buckle, flat webbing after it."""
    k = np.linspace(0, 1, len(S)); q = rrect(D['strap_n'], 1, .36, .30); pad = 1 - sstep(kb - .02, kb + .02, k); w = lerp(.0150, .0192, pad); th = lerp(.0032, .0064, pad); R = []
    T, B, U = (lambda T: (T, unit(np.cross(T, N)), None))(unit(np.gradient(S, axis=0))); U = np.cross(B, T)
    for i in range(len(S)): R.append(S[i] + q[:, :1]*w[i]*B[i] + q[:, 1:]/.36*th[i]*U[i])
    R = A(R)
    if rest_on is not None:      # lift the strap, edge to edge, until its underside clears the cloth
        w1 = max(1, len(S)//24)
        for _ in range(3):
            need = np.clip(.0010 - rest_on(R).min(1), 0, .02); need = A([need[max(0, i-w1):i+w1+1].max() for i in range(len(S))]); need = np.convolve(np.pad(need, w1, 'edge'), np.ones(2*w1+1)/(2*w1+1), 'valid')
            R = R + need[:, None, None]*U[:, None]; S = S + need[:, None]*U
    tn = 1 - .28*bump(abs(q[:, 0]), .80, .10)[None]*pad[:, None]*(q[:, 1] > 0)[None]
    p.rings(R*m, 'pack', cap0=True, cap1=True, tint=tn, tag='strap' + side); i = int(round(kb*(len(S)-1))); t = T[i]; nn = U[i]
    p.rings(wire(S[i] + nn*.0025, nn, t, .0205, .0175, .0046, D['buckle_n'], D['buckle_m'], .0070, .8)*m, 'buckle', tag='buckle' + side)
    u = np.linspace(-1, 1, 3)[:, None]; p.rings(sweep(S[i] + nn*.0050 + u*.0190*B[i], circle(D['buckle_m'], .0036, .0030), up=nn)*m, 'buckle', cap0=True, cap1=True, tag='buckle' + side)
HOLD_Z = .458      # where a hand takes hold
def straps(D):
    p = Part('straps')
    for s, side in ((1, 'L'), (-1, 'R')): belt(p, D, *strap_line(D['strap_m']), A([s, 1, 1]), side, rest_on=cloth.shirt_gap)
    # a hand that takes hold pulls the strap forward and down a little
    x, y, z = p.V.T; g = np.exp(-((z - HOLD_Z)/.046)**2)*sstep(.030, -.050, y); up = sstep(.47, .545, z)*sstep(.040, -.040, y)*.25
    for s, side in ((1, 'L'), (-1, 'R')): p.S['tug' + side] = p.V + ((np.maximum(g, up)*(x*s > 0))[:, None]*A([0, -.0130, -.0080]))
    return p
def straps_down(D):
    """The same straps at rest behind the bag when it stands on the ground (bag in its worn place, move both together)."""
    p = Part('strapsDown'); t = np.linspace(0, 1, 60)
    for s, side in ((1, 'L'), (-1, 'R')):
        P = bezier(A([.0720, .0840, .5480]), A([.0900, .0300, .5750]), A([.1120, .0260, .4300]), A([.1180, .0420, .3500]), t); Q = bezier(P[-1], A([.1210, .0520, .3050]), A([.1300, .0600, .2860]), A([.1300, .0860, .3050]), t[1:])
        S = resample(np.vstack([P, Q]), D['strap_m'], closed=False); T = unit(np.gradient(S, axis=0)); N = unit(np.cross(T, np.broadcast_to(A([1., 0, 0]), S.shape))); N = np.where((N[:, 1:2] > 0), -N, N); belt(p, D, S, unit(N), A([s, 1, 1]), side, .46)
    return p
