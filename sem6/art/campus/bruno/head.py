"""Head: hood shell with a rolled rim, face dome, ears, eyes, cheeks, mouth.
All numbers were measured on the turnaround sheet; 1 unit = ground to hood top."""
import numpy as np
from geo import *

HC = A([0, 0, .778])                       # hood centre
HA, HB, HT, HL = .2445, .229, .222, .2150   # hood half width, half depth, up, down
FC_Z, FA, FCz, FB, FY, FP, FCL = .754, .2145, .2040, .179, -.050, 2.2, .1915   # face dome; the last one is its height below the middle, so the chin comes round to the hood's edge
RIM_A, RIM_C, RIM_L = .2120, .1910, .1815   # visible face outline, front view: half width, up, down
def rim_z(s, k=1.): return FC_Z + np.where(s > 0, RIM_C, RIM_L)*s*k

def face_y(x, z):
    dz = z - FC_Z; r = np.sqrt((x / FA) ** 2 + (dz / np.where(dz > 0, FCz, FCL)) ** 2); r = np.clip(r, 0, .9995)
    return FY - FB * (1 - r ** FP) ** (1 / FP)
def face_pt(x, z, h=0.):
    """Point on the face at front-view position x, z, lifted h along the surface normal."""
    x, z = np.broadcast_arrays(A(x, float), A(z, float)); e = 1e-4
    P = np.stack([x, face_y(x, z), z], -1)
    du = np.stack([x*0 + 2*e, face_y(x+e, z) - face_y(x-e, z), x*0], -1)
    dv = np.stack([x*0, face_y(x, z+e) - face_y(x, z-e), x*0 + 2*e], -1)
    n = unit(np.cross(du, dv)); return P + n * np.broadcast_to(h, x.shape)[..., None]

def hood_pt(th, ph):
    """Hood surface: an ellipsoid above, a little squarer below (that is what the sheet shows)."""
    x, y, z = np.broadcast_arrays(np.sin(th)*np.cos(ph), -np.cos(th), np.sin(th)*np.sin(ph)); q = 2.3
    t = np.where(z < 0, ((x*x + y*y)**(q/2) + abs(z)**q)**(-1/q), 1.); c = np.where(z > 0, HT, HL)
    return np.stack([HA*x*t, HB*y*t, HC[2] + c*z*t], -1)

def rim_y(ph):
    """Depth of the hood's edge: far back at the temples, forward over the brow and under the chin."""
    s = np.sin(ph)
    return -.034 - np.where(s > 0, .085*abs(s)**4.2, .066*abs(s)**2.2)
def rim_w(ph):
    """Thickness of the hood's edge, seen from the front."""
    s, c = np.sin(ph), np.cos(ph); return .0300*c**2 + np.where(s > 0, .0140 + .0720*c**2, .0072)*s**2

def hood(D):
    p = Part('hood'); n = D['hood_n']; ph = np.arange(n)/n*2*np.pi; ry = rim_y(ph)
    c, s = np.cos(ph), np.sin(ph); I = np.stack([RIM_A*c, ry, rim_z(s)], -1)
    out = unit(np.stack([c/RIM_A, c*0, s/RIM_C], -1)); O = I + out*rim_w(ph)[:, None]        # inner and outer edge
    # the same place on the big ellipsoid, and the small correction that carries the edge over to it
    sc = np.sqrt(1 - (ry/HB)**2); dz = O[:, 2] - HC[2]; cc = np.where(dz > 0, HT, HL)
    po = np.arctan2(dz/cc, O[:, 0]/HA); th0 = np.arccos(-ry/HB)
    def skin(th):
        k = 1 - sstep(0, .80, th - th0); return hood_pt(th, po) + (O - hood_pt(th0, po))*k[:, None]
    dO = unit(skin(th0 + .02) - skin(th0)); w = rim_w(ph)[:, None]; fwd = A([0, -1., 0]); r = np.minimum(w*.5, .0115)
    # a soft roll: up from inside the opening, over the front, back onto the outside
    t = np.linspace(0, 1, D['hood_rim']); E1 = skin(th0 + .055)
    R = [I + A([0, .030, 0]) - out*.0005, I + A([0, .010, 0]) + out*.0006] + list(bezier(I + out*.0012, I + out*.0018 + fwd*r*1.15, O - dO*r*.95 - out*.0008 + fwd*r*.25, E1, t))
    tn = [.45, .55, .70] + [1.]*(len(R) - 3); s_ = np.arange(1, D['hood_m'] + 1)/D['hood_m']; a0 = th0 + .055
    R += [skin(a0 + (np.pi - .0005 - a0)*q) for q in s_]; p.rings(R, 'hood', tint=np.repeat(A(tn + [1.]*len(s_))[:, None], n, 1)); return p      # a dark line where the face goes in

def face(D):
    p = Part('face'); n = D['face_n']; m = D['face_m']; ph = np.arange(n)/n*2*np.pi; c, s = np.cos(ph), np.sin(ph)
    def at(k): x, z = RIM_A*k*c, rim_z(s, k); return np.stack([x, face_y(x, z), z], -1)
    k1 = .952; q = np.linspace(0, 1, m + 1)[1:]**.88; R = [at(k1*i) for i in q]
    # the dome turns back softly into the opening
    T = unit(at(k1) - at(k1 - .01)); E = np.stack([RIM_A*.9935*c, rim_y(ph) + .002, rim_z(s, .9935)], -1); g = np.linalg.norm(E - R[-1], axis=1)[:, None]
    t = np.linspace(0, 1, D['face_e'])[1:]; R += list(bezier(R[-1], R[-1] + T*g*.45, E - A([0, 1, 0])*g*.45, E, t)); R.append(E + unit((E - E.mean(0))*A([1, 0, 1]))*.0045 + A([0, .012, 0]))      # its edge ends inside the roll of the hood, so nothing behind it can be seen
    k = len(R); tn = np.ones(k); tn[-1] = .05; tn[-2] = .16; p.rings(R[::-1], 'ivory', cap1=True, tint=np.repeat(tn[::-1][:, None], n, 1), tag='dome')
    # neck
    nn = D['neck_n']; cc = circle(nn)      # a soft foot closes the neckline from inside
    p.rings([np.stack([cc[:, 0]*rx, yc + cc[:, 1]*ry, np.full(nn, q)], -1) for q, rx, ry, yc in ((.5260, .0300, .0300, -.030), (.5290, .0840, .0740, -.030), (.5330, .0780, .0700, -.030), (.5390, .0690, .0630, -.029), (.5480, .0635, .0570, -.027), (.5640, .0615, .0530, -.025), (.5800, .0615, .0520, -.024), (.6050, .0615, .0510, -.024))], 'ivory', tag='neck')
    return p

def disc(nu):
    """A square grid bent into a disc: coordinates in the unit circle, and its quads."""
    g = np.linspace(-1, 1, nu); u, v = np.meshgrid(g, g, indexing='xy')
    x = u*np.sqrt(1 - v*v/2); y = v*np.sqrt(1 - u*u/2)
    return x.ravel(), y.ravel(), rings_faces(nu, nu, closed=False)

EYE = dict(x=.0974, z=.7785, a=.0243, b=.0316)
GL = dict(dx=-.0038, dz=.0112, r=.0072)
ARCH = dict(half=.0385, rise=.0262, r=.0080, dz=-.003)

def stadium(x, y, half, r):
    """Move unit disc points to a capsule of half length `half` (to cap centres) and radius r."""
    s = x * (half + r); w = np.sqrt(np.maximum(r*r - np.maximum(abs(s) - half, 0)**2, 0))
    yn = y / np.maximum(np.sqrt(np.maximum(1 - x*x, 0)), 1e-6)
    return s, np.clip(yn, -1, 1) * w, yn
def along(s, half, rise, sign):
    """Arc through (-half,0),(0,rise),(half,0): position and normal at arc parameter s (units of x)."""
    R = (half*half + rise*rise) / (2*rise); a = s / half * np.arcsin(min(half / R, .9999))
    return R*np.sin(a), sign*(R*np.cos(a) - (R - rise)) , np.sin(a), sign*np.cos(a)
def stroke(x, y, half, rise, r, sign):
    """Disc points to a thick arc with round ends; returns dx, dz, and how round the section is."""
    R = (half*half + rise*rise) / (2*rise); L = R*np.arcsin(min(half/R, .9999))
    s, w, yn = stadium(x, y, L, r); a = s / R
    return (R + sign*w)*np.sin(a), sign*((R + sign*w)*np.cos(a) - (R - rise)), yn

def lid_line(x, y, top):
    """The upper half of the eye when the lid has come down to `top` (1 = open): a low, soft curve."""
    e = np.sqrt(np.maximum(1 - x*x, 0)); return y*lerp(top, 1, .18*(1 - e)*(1 - top)) if top < 1 else y
def eye(D, side):
    p = Part('eye' + side); sx = 1 if side == 'L' else -1; X, Z = sx*EYE['x'], EYE['z']
    x, y, F = disc(D['eye_n']); r2 = np.clip(x*x + y*y, 0, 1); dome = np.sqrt(1 - r2)
    open_ = face_pt(X + x*EYE['a'], Z + y*EYE['b'], -.0016 + .0125*dome**.8)
    dx, dz, yn = stroke(x, y, ARCH['half'], ARCH['rise'], ARCH['r'], 1)
    ends = np.clip(1 - (np.abs(x))**6, 0, 1)
    shut = face_pt(X + dx, Z + ARCH['dz'] - ARCH['rise']*.42 + dz, -.0016 + .0088*np.sqrt(np.clip(1 - yn**2*.999, 0, 1) * ends))
    a = p.add(open_, F, 'gloss')
    gx, gy, GF = disc(D['glint_n']); gd = np.sqrt(np.clip(1 - gx*gx - gy*gy, 0, 1))
    ex, ez = GL['dx'] + gx*GL['r'], GL['dz'] + gy*GL['r']*1.05
    h = -.0016 + .0125*np.sqrt(np.clip(1 - (ex/EYE['a'])**2 - (ez/EYE['b'])**2, 0, 1))**.8
    b = p.add(face_pt(X + ex, Z + ez, h + .0002 + .0012*gd), GF, 'glint')
    S = p.V.copy(); S[a] = shut; S[b] = face_pt(X + GL['dx'] + gx*.001, Z + .004 + gy*.001, -.012)
    p.S['blink' + side] = S
    # a soft upper lid that comes down halfway, and an eye that opens wide
    def eye_at(top, k, up, gl):
        yy = np.where(y > 0, lid_line(x, y, top), y); d2 = np.sqrt(np.clip(1 - x*x - y*y, 0, 1)); T = p.V.copy()
        T[a] = face_pt(X + x*EYE['a']*k, Z + up + yy*EYE['b']*k, -.0016 + .0125*d2**.8)
        gx2, gz2 = (GL['dx'] + gx*GL['r']*gl[0]), (GL['dz'] + gl[1] + gy*GL['r']*1.05*gl[0]); yo = gz2/EYE['b']
        hh = -.0016 + .0125*np.sqrt(np.clip(1 - (gx2/EYE['a'])**2 - (yo*np.where(yo > 0, 1/max(top, .35), 1))**2, 0, 1))**.8
        T[b] = face_pt(X + gx2*k, Z + up + gz2*k, hh + .0004 + .0012*gd); return T
    p.S['lid' + side] = eye_at(.28, 1.02, -.0015, (.80, -.0115)); p.S['wide'] = eye_at(1., 1.13, .0035, (1.06, 0.)); return p

CHEEK = dict(x=.1240, z=.7125, a=.0236, b=.0245)
def polar(n, radii):
    """Rings of points from the middle out, for anything with a clean round edge. Returns x, y and the faces of rings plus a middle fan."""
    c = circle(n, 1, 1); P = np.vstack([c*r for r in radii] + [np.zeros((1, 2))]); k = len(radii); F = rings_faces(k, n); m = len(P) - 1
    return P[:, 0], P[:, 1], [tuple(f) for f in F] + [(m, (i+1) % n, i) for i in range(n)]
def cheeks(D):
    p = Part('cheeks'); m = D['cheek_n']; x, y, F = polar(m*4 - 4, 1 - (1 - np.linspace(.22, 1, max(4, m//2)))**1.7); r = np.sqrt(np.clip(x*x + y*y, 0, 1))
    h = -.0016 + .0058*(1 - r**6)**.5 + .0006*(1 - r**2); S = []
    for sx in (1, -1):
        p.add(face_pt(sx*CHEEK['x'] + x*CHEEK['a'], CHEEK['z'] + y*CHEEK['b'], h), F, 'lime')
        S.append(face_pt(sx*(CHEEK['x'] + .002) + x*CHEEK['a']*1.05, CHEEK['z'] + .0085 + y*CHEEK['b']*.97, h*1.12))
    p.S['smile'] = np.vstack(S); return p

MOUTH = dict(z=.7232, half=.0430, rise=.0186, r=.0101)
def mouth(D):
    p = Part('mouth'); nu, nv = D['mouth_n']; u, v = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(-1, 1, nv), indexing='xy')
    x = (u*np.sqrt(1 - v*v/2)).ravel(); y = (v*np.sqrt(1 - u*u/2)).ravel(); F = rings_faces(nv, nu, closed=False)
    def smile(half, rise, r, z, hi=.0100):
        dx, dz, yn = stroke(x, y, half, rise, r, -1); ends = np.clip(1 - np.abs(x)**8, 0, 1)
        return face_pt(dx, z + dz, -.0016 + hi*np.sqrt(np.clip(1 - yn**2*.999, 0, 1) * ends))
    p.add(smile(**{k: MOUTH[k] for k in ('half', 'rise', 'r', 'z')}), F, 'gloss')
    p.S['smile'] = smile(.0515, .0270, .0108, .7300)
    p.S['unsure'] = smile(.0345, .0036, .0094, .7200)      # the same as a smile of -0.3
    d = np.sqrt(np.clip(1 - x*x - y*y, 0, 1))
    p.S['oh'] = face_pt(x*.0165, .7155 + y*.0205, -.0016 + .0110*d**.7)
    return p

BUN = A([-.066, .096, 1.019])
EAR_AX = unit(A([.93, .36, .07]))
def ears(D):
    """One knot of two soft lobes pressed flat against each other. His right one is folded round a small inner roll, as on sheets 01 and 05."""
    p = Part('ears'); nu, nv = D['ear_n']
    th = np.linspace(1e-3, np.pi - 1e-3, nv); ph = np.arange(nu)/nu*2*np.pi
    up = unit(A([-.16, .30, 1.])); ax = unit(EAR_AX - up*(EAR_AX@up)); f = np.cross(up, ax); f = f if f[1] > 0 else -f
    EG = dict(c=(.0200, .0000, -.0400), r=(.0360, .0570, .0410), lean=.34)      # inner roll: middle (toward the other lobe, up, back), half sizes, lean
    def egg(u, v): u, v = u - EG['c'][0], v - EG['c'][1]; cl, sl = np.cos(EG['lean']), np.sin(EG['lean']); return (cl*u + sl*v)/EG['r'][0], (-sl*u + cl*v)/EG['r'][1]
    for side, s in (('R', -1), ('L', 1)):
        c = BUN + ax*s*.0345 + up*(-.0050 if s < 0 else .0045); R = []; C = []
        for t in th:
            l = np.cos(t); inner = l < 0; r = (1 - abs(l)**2.7)**(1/2.7) if inner else np.sin(t); k = l if l > -.42 else -.42 + (l + .42)*.30      # pressed flat on the inside
            q = c + ax*s*k*.0725 + r*(.0780*np.cos(ph)[:, None]*up + .0765*np.sin(ph)[:, None]*f); tn = np.ones(nu)
            if s < 0:
                d = q - c; u, v, w = d@ax, d@up, d@f; e = np.hypot(*egg(u, v)); fr = sstep(.10, -.45, w/.0765); n = unit(d)
                q = q + n*((.0060*bump(e, 1.42, .30) - .0120*sstep(1.15, .80, e))*fr)[:, None]; tn = 1 - .35*bump(e, 1.0, .10)*fr
            R.append(q); C.append(tn)
        p.rings(R, 'ivory', tint=A(C), tag='ear'+side)
        if s < 0:      # the roll inside the fold
            m, k = max(8, nu*2//3), max(6, nv*2//3); t2 = np.linspace(1e-3, np.pi - 1e-3, k); a2 = np.arange(m)/m*2*np.pi; cl, sl = np.cos(EG['lean']), np.sin(EG['lean']); E = []
            for t in t2:
                e1, e2, e3 = np.sin(t)*np.cos(a2)*EG['r'][0], np.cos(t)*EG['r'][1], np.sin(t)*np.sin(a2)*EG['r'][2]
                E.append(c + (EG['c'][0] + cl*e1 - sl*e2)[:, None]*ax + (EG['c'][1] + sl*e1 + cl*e2)[:, None]*up + (EG['c'][2] + e3)[:, None]*f)
            p.rings(E, 'ivory', tag='roll')
    a, b = p.tags.pop('roll'); p.tags['earR'] = (p.tags['earR'][0], b); return p
