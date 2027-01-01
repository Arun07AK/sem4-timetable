"""Acting poses for Bruno, solved on the bare skeleton (no Blender needed), in the model's own axes:
x = his left, -y = forward, z = up. Every rotation is given in those axes, so bone roll never matters."""
import numpy as np
from geo import A, unit, lerp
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
    def leg(s, k, ankle, footR, knee=(0, -1, .2), **q): return s.limb('thigh'+k, 'shin'+k, 'foot'+k, ankle, knee, footR, pole0=(0, -1, 0), **q)
    def arm(s, k, wrist, handR=None, elbow=(0, 1, 0), **q): return s.limb('upperArm'+k, 'forearm'+k, 'hand'+k, wrist, elbow, handR, pole0=(0, 1, 0), **q)
    def sole(s, k, x, y, z=0., yaw=0, pitch=0, knee=(0, -1, .2), roll=0, **q):
        """Foot on the ground: x, y is where the ankle stands. yaw turns the toes out, pitch lifts the heel."""
        g = 1 if k == 'L' else -1; R = rz(yaw*g) @ rx(-pitch) @ ry(roll*g); an = s.rest('foot'+k); ball = s.rest('toe'+k)*A([1, 1, 0]); off = R @ (an - ball) + ball
        # pivot over the ball of the foot
        base = A([x - an[0], y - an[1], z]); s.leg(k, ball + base + R @ (an - ball), R, knee, **q); s.r['toe'+k] = rx(pitch) if pitch > 0 else np.eye(3); return s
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
    def morph(s, **k): s.m.update(k); return s

def crouch():
    p = Pose(); p.t['hips'] = A([0, .03, -.105]); p.turn('hips', lean=24, turn=-4).turn('spine', lean=14).turn('chest', lean=16, tilt=6, turn=4).turn('neck', lean=-16); p.face('head', eul(lean=-2, tilt=-4, turn=8))
    p.sole('L', .125, -.045, yaw=18, knee=(.5, -1, .3)); p.sole('R', -.150, .060, yaw=22, pitch=26, knee=(-.6, -1, .2))
    p.palm('L', .045, -.225, 0, yaw=-4, elbow=(.5, .6, 0)); p.aim('R', (-.300, .085, .330), (-.75, .25, -.45), (.2, .5, -.9), elbow=(-.1, .5, .9)); return p.morph(flatL=1, sit=.6)
def surf():
    p = Pose(); p.t['hips'] = A([0, 0, -.060]); p.turn('hips', lean=6, turn=-28).turn('spine', lean=4, turn=8).turn('chest', lean=3, turn=10, tilt=-3); p.face('head', eul(lean=2, tilt=7, turn=6))
    p.sole('L', .215, -.015, yaw=52, knee=(.8, -1, .2)); p.sole('R', -.215, .060, yaw=8, knee=(-.7, -1, .1))
    p.aim('L', (.335, -.060, .505), (1, -.12, .16), (0, -.3, -1), elbow=(0, .3, -1)); p.aim('R', (-.325, .020, .455), (-1, -.05, -.02), (0, -.3, -1), elbow=(0, .3, -1)); return p.morph(pointL=1, flatR=.8)
def press():
    p = Pose(); p.t['hips'] = A([0, .09, -.055]); p.turn('hips', lean=34).turn('spine', lean=16).turn('chest', lean=10).turn('neck', lean=-14); p.face('head', eul(lean=8, tilt=-10, turn=0))
    p.sole('L', .155, .000, yaw=24, knee=(.4, -1, .1)); p.sole('R', -.165, .235, yaw=14, pitch=10, knee=(-.3, -1, 0))
    p.palm('L', .080, -.255, .150, yaw=6, tip=8, elbow=(.8, .5, 0)); p.palm('R', -.080, -.255, .150, yaw=6, tip=8, elbow=(-.8, .5, 0)); return p.morph(flatL=1, flatR=1)
def push():
    p = Pose(); p.t['hips'] = A([0, -.010, -.045]); p.turn('hips', lean=24).turn('spine', lean=10).turn('chest', lean=6).turn('neck', lean=-12); p.face('head', eul(lean=2, turn=10))
    p.sole('L', .085, -.140, yaw=6, knee=(0, -1, .1)); p.sole('R', -.090, .230, yaw=10, pitch=32, knee=(0, -1, 0))
    p.aim('L', (.095, -.330, .470), (.05, -.45, 1), (0, -1, -.1), elbow=(.5, .2, -1)); p.aim('R', (-.085, -.335, .395), (-.05, -.5, 1), (0, -1, -.1), elbow=(-.5, .2, -1)); return p.morph(openL=.5, openR=.5)
LEDGE = .200
def sit(swing=0):
    """Sits on the edge of a block: its top is z = LEDGE, its front face is y = 0. He slouches: the chest comes down .075, which is
    why the palms reach the top without long arms. The legs stretch 1.3 times, as in AK's seated drawings."""
    p = Pose(); p.t['hips'] = A([0, .085, LEDGE + .064 - .250]); p.t['spine'] = A([0, 0, -.038]); p.t['chest'] = A([0, 0, -.037]); p.turn('chest', lean=3); p.face('head', eul(lean=2, tilt=-16, turn=4))
    for k, g, a in (('L', 1, swing), ('R', -1, 0)):
        hp = p.fk('thigh'+k)[1]; kn = hp + A([.014*g, -.108, -.002]); q = np.radians(-2 + a); an = kn + A([.004*g, -np.sin(q)*.140, -np.cos(q)*.140]); p.leg(k, an, rz(6*g) @ rx(-a*.80 + 4), knee=(.05*g, -1, .9), maxs=1.45)
        p.palm(k, .248*g, .060, LEDGE, yaw=58, elbow=(g, .6, .2), maxs=1.35)
    return p.morph(flatL=1, flatR=1, sit=1)
def swing(): return sit(swing=62)
def wave():
    p = Pose(); p.turn('hips', tilt=-1).turn('chest', tilt=-3); p.face('head', eul(lean=-2, tilt=-8, turn=-4)); p.sole('L', .105, -.006, yaw=8); p.sole('R', -.105, -.006, yaw=8)
    p.aim('L', (.262, -.045, .610), (.32, 0, 1), (0, -1, .1), elbow=(.6, .1, -1)); return p.morph(openL=1, blinkL=1, blinkR=1, smile=.4)
def rest(): return Pose()
ALL = dict(crouch=crouch, surf=surf, press=press, push=push, sit=sit, swing=swing, wave=wave)

def apply(rig_ob, name, p=None):
    import bpy; from mathutils import Matrix
    p = p or (Pose() if name == 'rest' else ALL[name]()); arm = rig_ob.data
    for pb in rig_ob.pose.bones:
        B = A(arm.bones[pb.name].matrix_local.to_3x3()); M = np.eye(4); M[:3, :3] = B.T @ p.r[pb.name] @ B; M[:3, 3] = B.T @ p.t[pb.name]; pb.matrix_basis = Matrix(M.tolist())
    for o in bpy.data.objects:
        if o.type == 'MESH' and o.data.shape_keys:
            s = o.name[-1]
            for kb in o.data.shape_keys.key_blocks[1:]:
                n = kb.name if kb.name not in ('point', 'open', 'flat') else kb.name + s; kb.value = float(p.m.get(n, 0))
    bpy.context.view_layer.update(); return p
