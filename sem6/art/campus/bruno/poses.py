"""Acting poses for Bruno, solved on the bare skeleton (no Blender needed), in the model's own axes:
x = his left, -y = forward, z = up. Every rotation is given in those axes, so bone roll never matters."""
import numpy as np
from geo import A, unit, lerp, sstep
try: import rig; SK = rig.SK
except ImportError: SK = None

def rx(d): c, s = np.cos(np.radians(d)), np.sin(np.radians(d)); return A([[1, 0, 0], [0, c, -s], [0, s, c]])
def ry(d): c, s = np.cos(np.radians(d)), np.sin(np.radians(d)); return A([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(d): c, s = np.cos(np.radians(d)), np.sin(np.radians(d)); return A([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def eul(lean=0, tilt=0, turn=0):
    """lean: forward nod (+), tilt: toward his own left (+), turn: face toward his own left (+)."""
    return rz(turn) @ ry(tilt) @ rx(lean)
def frame(d, n): d = unit(d); n = unit(n - d*(n@d)); return np.stack([d, n, np.cross(d, n)], 1)

class Pose:
    def __init__(s): s.r = {b: np.eye(3) for b in SK}; s.t = {b: np.zeros(3) for b in SK}; s.m = {}
    def rest(s, b): return A(SK[b][1])
    def fk(s, b):
        """Global rotation and position of a bone's head."""
        p = SK[b][0]
        if p is None: return s.r[b], s.rest(b) + s.t[b]
        R, P = s.fk(p); return R @ s.r[b], P + R @ (s.rest(b) - s.rest(p) + s.t[b])
    def turn(s, b, **k): s.r[b] = eul(**k) @ s.r[b]; return s
    def face(s, b, Rg): s.r[b] = s.fk(SK[b][0])[0].T @ Rg; return s
    def limb(s, a, b, c, target, pole, endR=None, maxs=1.3, pole0=None):
        """Two bone reach: joints a, b and end c go to target with the bend pointing toward pole."""
        Rp, _ = s.fk(SK[a][0]); _, P = s.fk(a); a0, b0, c0 = s.rest(a), s.rest(b), s.rest(c); l1, l2 = np.linalg.norm(b0-a0), np.linalg.norm(c0-b0)
        T = A(target, float); D = T - P; d = np.linalg.norm(D); k = min(max(1, d/((l1+l2)*.998)), maxs); L1, L2 = l1*k, l2*k
        d = min(d, (L1+L2)*.9995); u = unit(D); x = (L1*L1 - L2*L2 + d*d)/(2*d); h = np.sqrt(max(L1*L1 - x*x, 0)); po = A(pole, float); po = unit(po - u*(po@u))
        J = P + u*x + po*h; p0 = A(pole0, float); E = P + u*d
        R1 = frame(J-P, po) @ frame(b0-a0, p0).T; R2 = frame(E-J, po) @ frame(c0-b0, p0).T
        s.r[a] = Rp.T @ R1; s.r[b] = R1.T @ R2; s.t[b] = (b0-a0)*(k-1); s.t[c] = (c0-b0)*(k-1); s.r[c] = np.eye(3) if endR is None else R2.T @ endR
        s.stretch = k; return s
    def chain(s, a, b, c, J, E, pole, endR, pole0):
        """Two bones with the middle joint and the end both given; each bone stretches to fit."""
        Rp, _ = s.fk(SK[a][0]); _, P = s.fk(a); a0, b0, c0 = s.rest(a), s.rest(b), s.rest(c); J, E, po, p0 = (A(q, float) for q in (J, E, pole, pole0))
        R1 = frame(J-P, po) @ frame(b0-a0, p0).T; R2 = frame(E-J, po) @ frame(c0-b0, p0).T
        s.r[a] = Rp.T @ R1; s.r[b] = R1.T @ R2; s.t[b] = R1.T @ (J-P) - (b0-a0); s.t[c] = R2.T @ (E-J) - (c0-b0); s.r[c] = R2.T @ endR
        s.stretch = (np.linalg.norm(J-P)/np.linalg.norm(b0-a0), np.linalg.norm(E-J)/np.linalg.norm(c0-b0)); return s
    def s_toe(s, k, pitch): s.r['toe'+k] = rx(-pitch); return s
    def leg(s, k, ankle, footR, knee=(0, -1, .2), **q): return s.limb('thigh'+k, 'shin'+k, 'foot'+k, ankle, knee, footR, pole0=(0, -1, 0), **q)
    def arm(s, k, wrist, handR=None, elbow=(0, 1, 0), **q): return s.limb('upperArm'+k, 'forearm'+k, 'hand'+k, wrist, elbow, handR, pole0=(0, 1, 0), **q)
    def sole(s, k, x, y, z=0., yaw=0, pitch=0, knee=(0, -1, .2), roll=0, **q):
        """Foot on the ground: x, y is where the ankle stands. yaw turns the toes out, pitch lifts the heel."""
        g = 1 if k == 'L' else -1; R = rz(yaw*g) @ rx(pitch) @ ry(roll*g); an = s.rest('foot'+k); ball = s.rest('toe'+k)*A([1, 1, 0]); off = R @ (an - ball) + ball
        # pivot over the ball of the foot
        base = A([x - an[0], y - an[1], z]); s.leg(k, ball + base + R @ (an - ball), R, knee, **q); s.r['toe'+k] = rx(-pitch) if pitch > 0 else np.eye(3); return s
    def palm(s, k, x, y, z, yaw=0, tip=0, elbow=(0, 1, 0), lift=.030, **q):
        """Palm planted: fingers point forward turned out by yaw; x, y is where the middle of the hand rests."""
        g = 1 if k == 'L' else -1; h0 = unit(s.rest('hand'+k) * 0 + A(SK['hand'+k][2]) - A(SK['hand'+k][1])); f = rz(yaw*g) @ rx(tip) @ A([0, -1., 0])
        w0 = A([0, -1., 0]); pal0 = np.cross(h0, unit(w0 - h0*(w0@h0))); pal0 = pal0*(-1 if pal0[0]*g > 0 else 1)
        R = frame(f, rz(yaw*g) @ rx(tip) @ A([0, 0, -1.])) @ frame(h0, pal0).T
        s.arm(k, A([x, y, z + lift]) - f*.045, R, elbow, **q); return s
    def aim(s, k, wrist, fdir, pdir, elbow=(0, 1, 0), **q):
        """Hand at wrist, fingers along fdir, palm facing pdir."""
        g = 1 if k == 'L' else -1; h0 = unit(A(SK['hand'+k][2]) - A(SK['hand'+k][1])); w0 = A([0, -1., 0]); pal0 = np.cross(h0, unit(w0 - h0*(w0@h0))); pal0 = pal0*(-1 if pal0[0]*g > 0 else 1)
        return s.arm(k, wrist, frame(A(fdir, float), A(pdir, float)) @ frame(h0, pal0).T, elbow, **q)
    def hold(s, k, tug=1.):
        """A hand closed round the strap of the bag, wherever the chest is. Call it last, after spine and chest are turned."""
        g = A([1 if k == 'L' else -1, 1, 1]); R, P = s.fk('chest'); d = lambda v: R @ (A(v)*g); s.m.update({'hold'+k: 1., 'tug'+k: tug})
        return s.aim(k, P + R @ (A([.1446, -.1366, .4337])*g - s.rest('chest')), d([-.85, -.2, .45]), d([-.25, 1., -.1]), elbow=d([.9, .3, -.9]))
    def drive(s):
        """Shorts, legs and shirt follow the thighs."""
        s.m.update(leg_shapes({k: s.r['thigh'+k] for k in 'LR'}, {k: s.r['thigh'+k] @ s.r['shin'+k] for k in 'LR'})); return s
    def morph(s, **k): s.m.update(k); return s

def crouch():
    """Low on both feet, one hand on the ground: the first frame of AK's flight sheet. Thighs and shins stretch, the knees are full and high."""
    p = Pose(); p.t['hips'] = A([-.01, .050, -.098]); p.turn('hips', lean=22, turn=-4).turn('spine', lean=18).turn('chest', lean=20, tilt=10, turn=4).turn('neck', lean=-16); p.face('head', eul(lean=-2, tilt=-4, turn=8))
    for k, g, kn, an, yaw, pitch in (('L', 1, (.040, -.105, .050), (.158, -.105, .072), 14, 0), ('R', -1, (-.078, -.070, .030), (-.182, .020, .096), 22, 14)):
        h = p.fk('thigh'+k)[1]; p.chain('thigh'+k, 'shin'+k, 'foot'+k, h + A(kn), an, (0, -1., 1.), rz(yaw*g) @ rx(pitch), (0, -1, 0)); p.s_toe(k, pitch)
    p.palm('L', .062, -.215, 0, yaw=-4, elbow=(.5, .6, 0), maxs=1.5); p.aim('R', (-.300, .070, .330), (-.75, .25, -.45), (.2, .5, -.9), elbow=(-.1, .5, .9)); return p.morph(flatL=1)
def surf():
    """Wide on the plane: front knee up and bent, back leg long, arms out, head turned. Second frame of AK's flight sheet."""
    p = Pose(); p.t['hips'] = A([0, 0, -.045]); p.turn('hips', lean=8, turn=-20).turn('spine', lean=3, turn=8).turn('chest', lean=2, turn=8, tilt=-3); p.face('head', eul(lean=2, tilt=7, turn=6))
    for k, g, kn, an, yaw, pitch in (('L', 1, (.072, -.076, .030), (.196, -.100, .072), 40, 0), ('R', -1, (-.098, .030, -.052), (-.222, .060, .078), 12, 4)):
        h = p.fk('thigh'+k)[1]; p.chain('thigh'+k, 'shin'+k, 'foot'+k, h + A(kn), an, (0, -1., 1.), rz(yaw*g) @ rx(pitch), (0, -1, 0)); p.s_toe(k, pitch)
    p.aim('L', (.335, -.060, .525), (1, -.12, .16), (0, -.3, -1), elbow=(0, .3, -1)); p.aim('R', (-.325, .020, .475), (-1, -.05, -.02), (0, -.3, -1), elbow=(0, .3, -1)); return p.morph(pointL=1, flatR=.8)
def press():
    p = Pose(); p.t['hips'] = A([0, .09, -.055]); p.turn('hips', lean=34).turn('spine', lean=16).turn('chest', lean=10).turn('neck', lean=-14); p.face('head', eul(lean=8, tilt=-10, turn=0))
    p.sole('L', .155, .000, yaw=24, knee=(.4, -1, .1)); p.sole('R', -.165, .235, yaw=14, pitch=10, knee=(-.3, -1, 0))
    p.palm('L', .080, -.255, .150, yaw=6, tip=8, elbow=(.8, .5, 0)); p.palm('R', -.080, -.255, .150, yaw=6, tip=8, elbow=(-.8, .5, 0)); return p.morph(flatL=1, flatR=1)
def push():
    p = Pose(); p.t['hips'] = A([0, -.010, -.045]); p.turn('hips', lean=24).turn('spine', lean=10).turn('chest', lean=6).turn('neck', lean=-12); p.face('head', eul(lean=2, turn=10))
    p.sole('L', .085, -.140, yaw=6, knee=(0, -1, .1)); p.sole('R', -.090, .230, yaw=10, pitch=32, knee=(0, -1, 0))
    p.aim('L', (.095, -.330, .470), (.05, -.45, 1), (0, -1, -.1), elbow=(.5, .2, -1)); p.aim('R', (-.085, -.335, .395), (-.05, -.5, 1), (0, -1, -.1), elbow=(-.5, .2, -1)); return p.morph(openL=.5, openR=.5)
LEDGE = .200
def sit(swing=14):
    """Sits on the edge of a block: its top is z = LEDGE, its front face is y = 0. He slouches: the chest comes down .075, which is
    why the palms reach the top without long arms. The legs stretch 1.3 times, as in AK's seated drawings."""
    p = Pose(); p.t['hips'] = A([0, .058, LEDGE + .064 - .250]); p.t['spine'] = A([0, 0, -.038]); p.t['chest'] = A([0, 0, -.037]); p.turn('chest', lean=3); p.face('head', eul(lean=2, tilt=-16, turn=4))
    for k, g, a in (('L', 1, swing), ('R', -1, 10)):
        hp = p.fk('thigh'+k)[1]; kn = hp + A([.013*g, -.078, -.006]); q = np.radians(a); an = kn + A([.004*g, -np.sin(q)*.162, -np.cos(q)*.162])
        p.chain('thigh'+k, 'shin'+k, 'foot'+k, kn, an, (0, -np.cos(q*.5), 1.), rz(6*g) @ rx(28 - a*.90), (0, -1, 0))
        p.palm(k, .248*g, .060, LEDGE, yaw=58, elbow=(g, .6, .2), maxs=1.35)
    return p.morph(flatL=1, flatR=1)
def swing(): return sit(swing=66)
def wave():
    p = Pose(); p.turn('hips', tilt=-1).turn('chest', tilt=-3); p.face('head', eul(lean=-2, tilt=-8, turn=-4)); p.sole('L', .105, -.006, yaw=8); p.sole('R', -.105, -.006, yaw=8)
    p.aim('L', (.262, -.045, .610), (.32, 0, 1), (0, -1, .1), elbow=(.6, .1, -1)); return p.morph(openL=1, blinkL=1, blinkR=1, smile=.4)
def rest(): return Pose()
ALL = dict(crouch=crouch, surf=surf, press=press, push=push, sit=sit, swing=swing, wave=wave)

def from_stage(rig_ob, name, path=None):
    """Stand exactly as the living stage has him: its own matrices, seen from his root. Returns the morph values it uses."""
    import json, os, bpy; from mathutils import Matrix
    J = json.load(open(path or os.environ['STAGE_POSES']))[name]; C = A([[1, 0, 0], [0, 0, -1], [0, 1, 0]]); arm = rig_ob.data.bones; M = {}
    def four(s): s = A(s, float).reshape(3, 4); m = np.eye(4); m[:3, :3] = C @ s[:, :3] @ C.T; m[:3, 3] = C @ s[:, 3]; return m
    S = {n: four(b['skin']) for n, b in J['bones'].items()}; S.update({'look'+k: four(J['eyes'][k]) for k in 'LR'}); inv = np.linalg.inv(S['root'])
    for pb in rig_ob.pose.bones:
        rest = A(arm[pb.name].matrix_local); par = pb.parent; s = inv @ S[pb.name] if pb.name in S else (M[par.name] if par else np.eye(4)); M[pb.name] = s
        pb.matrix_basis = Matrix((np.linalg.inv(rest) @ np.linalg.inv(M[par.name] if par else np.eye(4)) @ s @ rest).tolist())
    return {**J.get('tug', {}), **J['hand'], **{k: v for k, v in J['face'].items() if not k.startswith('look')}, **leg_shapes(*({k: (np.linalg.inv(M['hips']) @ M[b+k])[:3, :3] for k in 'LR'} for b in ('thigh', 'shin')))}

# the three places a thigh can go where the clothes have a shape of their own
def wide_():
    p = Pose()
    for k, g in (('L', 1), ('R', -1)): p.r['thigh'+k] = ry(-50*g); p.r['shin'+k] = ry(42*g)
    return p
def deep_():
    p = Pose()
    for k, g in (('L', 1), ('R', -1)):
        h = p.fk('thigh'+k)[1]; kn = h + .114*unit(A([.46*g, -.74, .49])); p.chain('thigh'+k, 'shin'+k, 'foot'+k, kn, kn + .125*unit(A([.16*g, .10, -.97])), (0, -1., 1.), np.eye(3), (0, -1, 0))
    return p
def fold_():
    p = Pose()      # a low crouch: thighs level, shins folded back under them
    for k, g in (('L', 1), ('R', -1)): h = p.fk('thigh'+k)[1]; kn = h + .114*unit(A([.05*g, -.965, -.25])); p.chain('thigh'+k, 'shin'+k, 'foot'+k, kn, kn + .125*unit(A([-.12*g, .66, -.74])), (0, -1., 1.), np.eye(3), (0, -1, 0))
    return p
def hang(k): return unit(A(SK['shin'+k][1]) - A(SK['thigh'+k][1]))
def step_():
    p = Pose()
    for k in 'LR': p.r['thigh'+k] = rx(-46); p.r['shin'+k] = rx(55)
    return p
def across_():
    p = Pose()
    for k, g in (('L', 1), ('R', -1)): p.r['thigh'+k] = ry(40*g) @ rx(-42); p.r['shin'+k] = rx(50)
    return p
ANCHOR = dict(step=step_, sit=sit, wide=wide_, across=across_, deep=deep_)
SHAPED = {**ANCHOR, 'fold': fold_}
def _ways():
    """Left thigh directions, seen from the hips: hanging, sit, wide, deep. And the small table that turns four angles into four shares."""
    # the last one, back, needs no shape of its own; it only keeps the others quiet there
    r0 = hang('L'); W = [r0] + [f().r['thighL'] @ r0 for f in ANCHOR.values()] + [rx(42) @ r0]; n = len(W); K = np.ones((n+1, n+1)); K[n, n] = 0
    K[:n, :n] = [[np.arccos(np.clip(a @ b, -1, 1)) for b in W] for a in W]; return A(W), np.linalg.inv(K)
_W = None
def leg_shapes(thigh, shin=None):
    """Shape values from how each thigh stands in the frame of his hips: {'L': 3x3, 'R': 3x3} -> sitL .. deepR, and sit for the shirt.
    Each shape has the share of its own direction: 1 when the thigh points exactly there, sliding evenly to the others.
    With a level thigh and the shin folded back under it, fold takes over from all of them."""
    global _W; _W = _W or _ways(); W, K = _W; m = {}
    for s, k in ((1, 'L'), (-1, 'R')):
        d = unit(thigh[k] @ hang(k))*A([s, 1, 1]); w = K[:-1] @ np.append(np.arccos(np.clip(W @ d, -1, 1)), 1); w = np.clip(w[1:], 0, 1); f = 0
        if shin: c = unit(thigh[k] @ hang(k)) @ unit(shin[k] @ (A(SK['foot'+k][1]) - A(SK['shin'+k][1]))); f = float(sstep(.03, .36, -c)*sstep(.78, .93, -d[1]))
        for n, v in zip(ANCHOR, w): m[n+k] = float(v)*(1 - f*(n != 'across'))
        m['fold'+k] = f*min(1, float(w.sum() - w[3])); m['u'+k] = min(1, .25*w[0] + w[1] + w[4])
    u = {k: m.pop('u'+k) for k in 'LR'}; m['sit'] = max((u['L'] + u['R'])/2, .75*max(u.values())); return m

def apply(rig_ob, name, p=None):
    import bpy; from mathutils import Matrix
    if name.startswith('@'): p = Pose(); p.m = from_stage(rig_ob, name[1:])
    else: p = (p or (Pose() if name == 'rest' else ALL[name]())).drive()
    arm = rig_ob.data
    for pb in rig_ob.pose.bones if not name.startswith('@') else ():
        B = A(arm.bones[pb.name].matrix_local.to_3x3()); M = np.eye(4); M[:3, :3] = B.T @ p.r[pb.name] @ B; M[:3, 3] = B.T @ p.t[pb.name]; pb.matrix_basis = Matrix(M.tolist())
    for o in bpy.data.objects:
        if o.type == 'MESH' and o.data.shape_keys:
            s = o.name[-1]
            for kb in o.data.shape_keys.key_blocks[1:]:
                n = kb.name if kb.name not in ('point', 'open', 'flat', 'hold') else kb.name + s; kb.value = float(p.m.get(n, 0))
    bpy.context.view_layer.update(); return p

def export(path):
    """poses.json: the test poses as numbers, for anyone who does not run Python. Turns are quaternions in his own axes."""
    import json
    def quat(R):
        w = np.sqrt(max(0, 1 + R[0, 0] + R[1, 1] + R[2, 2]))/2
        if w > .05: q = A([w, (R[2, 1]-R[1, 2])/(4*w), (R[0, 2]-R[2, 0])/(4*w), (R[1, 0]-R[0, 1])/(4*w)])
        else:
            i = int(np.argmax(np.diag(R))); j, k = (i+1) % 3, (i+2) % 3; x = np.sqrt(max(1e-9, 1 + R[i, i] - R[j, j] - R[k, k]))/2; q = np.zeros(4); q[1+i] = x; q[0] = (R[k, j]-R[j, k])/(4*x); q[1+j] = (R[j, i]+R[i, j])/(4*x); q[1+k] = (R[k, i]+R[i, k])/(4*x)
        return q if q[0] >= 0 else -q
    out = dict(axes='x = his left, y = up, z = front, as in the .glb. turn = [x, y, z, w], local to the parent, in those axes. move = offset of the bone from its rest place, in the parent\'s turned frame.',
               how='bone.quaternion = turn * restTurn ; bone.position = restPosition + move (both seen in character axes). Bones that are not listed stay at rest.', ledge=LEDGE, poses={})
    f = lambda v: [round(float(v[0]), 5), round(float(v[2]), 5), round(float(-v[1]), 5)]
    for n, fn in ALL.items():
        p = fn().drive(); b = {}
        for k in SK:
            q = quat(p.r[k]); e = {}
            if abs(q[0]) < .999999: e['turn'] = f(q[1:]) + [round(float(q[0]), 5)]
            if np.abs(p.t[k]).max() > 1e-5: e['move'] = f(p.t[k])
            if e: b[k] = e
        out['poses'][n] = dict(bones=b, morphs={k: round(float(v), 3) for k, v in p.m.items() if v})
    json.dump(out, open(path, 'w'), indent=1)
