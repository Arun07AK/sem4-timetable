"""Trees, bushes, lawn, the felt sun and the birds.

Both scenes grow the same trees from the same bones. In the morning the crown is thousands of small folded
paper leaves; at sunset the same crown is cast as plaster florets, because there the campus is a relief."""
import math, os
import numpy as np
import bpy
import layout as L, kit as K
from kit import mat, obj, lin, smin, cone

# trunk, limbs (points, radii) and crown pads (centre, radius). Height 1, x sideways, y depth.
BIG = dict(trunk=[((0, 0, -.01), .034), ((.004, 0, .05), .0235), ((.014, 0, .20), .0195), ((.002, 0, .40), .0175)],
           limbs=[([(.006, 0, .33), (-.11, .01, .425), (-.255, 0, .50)], (.0115, .0085, .006), [0]),
                  ([(.002, 0, .38), (-.085, -.02, .55), (-.215, -.03, .655)], (.013, .0095, .006), [1, 2]),
                  ([(.002, 0, .40), (-.022, .02, .62), (-.075, .01, .80)], (.0135, .010, .0065), [3, 4]),
                  ([(.002, 0, .40), (.065, -.02, .60), (.135, 0, .755)], (.013, .0095, .006), [5, 6]),
                  ([(.010, 0, .32), (.115, .02, .46), (.255, 0, .60)], (.012, .009, .006), [7, 8])],
           pads=[((-.300, .00, .545), .118), ((-.330, .00, .690), .125), ((-.175, -.05, .735), .135), ((-.165, .03, .860), .135), ((.000, -.02, .925), .145),
                 ((.085, .04, .815), .125), ((.215, -.03, .840), .130), ((.300, .02, .685), .135), ((.195, -.05, .665), .085)])
SMALL = dict(trunk=[((0, 0, -.01), .037), ((-.004, 0, .06), .025), ((-.018, 0, .22), .021), ((-.004, 0, .42), .0185)],
             limbs=[([(-.008, 0, .36), (-.120, .01, .50), (-.270, 0, .605)], (.013, .010, .007), [0]),
                    ([(-.004, 0, .40), (-.050, -.02, .60), (-.130, 0, .745)], (.013, .0105, .007), [1, 2]),
                    ([(-.002, 0, .40), (.055, .02, .60), (.120, 0, .740)], (.013, .0105, .007), [3]),
                    ([(-.006, 0, .35), (.125, 0, .49), (.280, 0, .600)], (.013, .010, .007), [4])],
             pads=[((-.300, 0, .655), .150), ((-.165, -.03, .800), .150), ((.015, .02, .890), .165), ((.170, -.02, .800), .155), ((.315, 0, .650), .150)])


def bones(t, seed):
    """every tapered stick of the tree, twigs into the crown included"""
    rng = np.random.default_rng(seed); out = []
    T = t['trunk']; out += [(a[0], b[0], a[1], b[1]) for a, b in zip(T, T[1:])]
    for pts, rad, pads in t['limbs']:
        P = np.array(pts, float); q = [((1 - u) ** 2) * P[0] + 2 * u * (1 - u) * P[1] + u * u * P[2] for u in np.linspace(0, 1, 6)]; r = np.interp(np.linspace(0, 1, 6), [0, .5, 1], rad)
        out += [(q[i], q[i + 1], r[i], r[i + 1]) for i in range(5)]
        for p in pads:
            c, R = np.array(t['pads'][p][0]), t['pads'][p][1]
            for a in np.linspace(-1, 1, 4):
                e = c + np.array([a * R * .68, rng.uniform(-.25, .25) * R, -.10 * R - abs(a) * .05 * R]); m = (q[4 if a * (c[0] - q[3][0]) < 0 else 5] + e) / 2 + [0, 0, -.18 * R]
                s = q[3] if abs(a) > .5 else q[5]; out += [(s, m, r[4] * .72, r[5] * .62), (m, e, r[5] * .62, .0030)]
    return out


def wood(name, t, at, h, material, seed=1, res=.0042, flat=1.0):
    """the sticks melted into one branch"""
    cache = L.SCRATCH + '/cache/wood3_%s_%d.npz' % (name, round(res * 1e4))
    if os.path.exists(cache): z = np.load(cache); V, Q = z['v'], z['q']
    else:
        B = bones(t, seed); P = np.concatenate([np.array([b[0], b[1]]) for b in B]); lo, hi = P.min(0) - .06, P.max(0) + .06
        ax, G = K.grid(lo, hi, res); F = np.full(G.shape[:3], 1., np.float32)
        for a, b, ra, rb in B:                              # only look near each stick
            a, b = np.array(a), np.array(b); l = np.minimum(a, b) - .055; u = np.maximum(a, b) + .055
            s = tuple(slice(max(0, int((l[i] - lo[i]) / res)), int((u[i] - lo[i]) / res) + 2) for i in range(3))
            F[s] = smin(F[s], cone(G[s], a, b, ra, rb), .010)
        ang = np.arctan2(G[..., 1], G[..., 0]); F -= .006 * np.clip(1 - G[..., 2] / .07, 0, 1) ** 2 * (1 + .9 * np.cos(ang * 5 + .6)) * (G[..., 2] > -.02)   # root flare
        F = np.maximum(F, -G[..., 2])
        V, Q = K.nets(F, ax); np.savez(cache, v=V, q=Q)
    V = V * [h, h * flat, h] + np.array(at); o = obj(name, V, Q, material); m = o.modifiers.new('s', 'SMOOTH'); m.iterations = 3; m.factor = .5; return o


def dome(c, R, n, rng, flat=1.0, squash=.52):
    """n points over the top of a pad, a few tucked under its rim. Returns points and outward directions."""
    i = np.arange(n) + .5; ph = np.arccos(1 - 1.28 * i / n); th = math.pi * (1 + 5 ** .5) * i + rng.uniform(0, 6)
    d = np.stack([np.sin(ph) * np.cos(th), np.sin(ph) * np.sin(th), np.cos(ph)], 1); d += rng.normal(0, .07, d.shape); d /= np.linalg.norm(d, axis=1)[:, None]
    return np.array(c) + d * R * [1, .82 * flat, squash], d


# ---------------------------------------------------------------- sunset: plaster florets
def florets(material, count=5):
    """a few cauliflower balls, sculpted once"""
    out = []
    for s in range(count):
        cache = L.SCRATCH + '/cache/floret2_%d.npz' % s
        if os.path.exists(cache): z = np.load(cache); V, Q = z['v'], z['q']
        else:
            rng = np.random.default_rng(s + 40); ax, G = K.grid([-1.25] * 3, [1.25] * 3, .038); F = np.linalg.norm(G, axis=-1) - .70; n = 46
            i = np.arange(n) + .5; ph = np.arccos(1 - 2 * i / n); th = math.pi * (1 + 5 ** .5) * i
            for p, t in zip(ph, th):
                d = np.array([math.sin(p) * math.cos(t), math.sin(p) * math.sin(t), math.cos(p)]) + rng.normal(0, .09, 3); d /= np.linalg.norm(d)
                F = smin(F, np.linalg.norm(G - d * rng.uniform(.74, .84), axis=-1) - rng.uniform(.17, .25), .045)
            V, Q = K.nets(F.astype(np.float32), ax); np.savez(cache, v=V, q=Q)
        me = bpy.data.meshes.new('floret%d' % s); K._fast(me, V, Q); me.shade_smooth(); me.materials.append(material); out.append(me)
    return out


def scatter(name, meshes, pts, rad, rng, parent=None, squash=.86):
    """join many copies into one object"""
    Vs, Qs, k = [], [], 0; src = []
    for m in meshes:
        v = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', v); q = np.empty(len(m.polygons) * 4, np.int32); m.loops.foreach_get('vertex_index', q); src.append((v.reshape(-1, 3), q.reshape(-1, 4)))
    for p, r in zip(pts, rad):
        v, q = src[rng.integers(len(src))]; M = rot(rng); w = (v @ M.T) * r * [1, 1, squash] + p; Vs.append(w); Qs.append(q + k); k += len(v)
    return obj(name, np.concatenate(Vs), np.concatenate(Qs), meshes[0].materials[0])


def rot(rng):
    q = rng.normal(size=4); q /= np.linalg.norm(q); w, x, y, z = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def plaster_tree(name, t, at, h, material, seed=3, flat=.62):
    rng = np.random.default_rng(seed); o = [wood(name + '-wood', t, at, h, material, flat=flat)]; P, R = [], []
    for c, r in t['pads']:
        p, d = dome((0, 0, 0), r, 17, rng, squash=.44); p = (p + c) * [1, flat, 1]; P.append(p * h + np.array(at)); R.append(r * h * rng.uniform(.30, .40, len(p)))
        p, d = dome((0, 0, 0), r * .55, 5, rng, squash=.5); P.append((p + c) * [h, h * flat, h] + np.array(at)); R.append(r * h * rng.uniform(.36, .44, len(p)))
    o.append(scatter(name + '-crown', florets(material), np.concatenate(P), np.concatenate(R), rng)); return o


def plaster_bush(name, at, w, material, seed=5, flat=.7):
    rng = np.random.default_rng(seed); n = 15; x = np.linspace(-1, 1, n) + rng.normal(0, .05, n); top = .52 * (1 - x ** 2) + .07; P, R = [], []
    for i in range(n * 2):
        a = rng.uniform(-1, 1); z = rng.uniform(.12, 1) * (.50 * (1 - a * a) + .05); P.append([a, rng.uniform(-.5, .5) * (1 - a * a * .6), z]); R.append(rng.uniform(.15, .22))
    P = np.array(P) * [w / 2, w / 2 * flat * .6, w / 2] + np.array(at); R = np.array(R) * w / 2; P[:, 2] = np.maximum(P[:, 2], at[2] + R * .8)
    return [scatter(name, florets(material), P, R, rng)]


# ---------------------------------------------------------------- sunset, as AK draws it: a smooth trunk that forks low, round florets in flat clouds
# rows: florets set out like tiles on a roof, from (x, z) to (x, z), how far the middle rises, how many, how deep (front is less). Height 1.
OAK = dict(trunk=[((0, 0, -.02), .0350), ((-.002, 0, .10), .0285), ((.002, 0, .26), .0250), ((-.002, 0, .40), .0238)],
           limbs=[([(-.004, 0, .36), (-.045, .01, .525), (-.195, .0, .548)], (.0150, .0108, .0062)), ([(-.002, 0, .49), (-.035, 0, .668), (-.220, .0, .712)], (.0150, .0105, .0062)),
                  ([(0, 0, .39), (.010, .01, .610), (.016, 0, .850)], (.0226, .0162, .0085)), ([(.004, 0, .41), (.080, 0, .560), (.222, 0, .782)], (.0172, .0124, .0070)),
                  ([(.010, 0, .640), (-.008, .01, .765), (-.075, 0, .865)], (.0104, .0082, .0058)), ([(.012, 0, .670), (.045, -.01, .800), (.120, 0, .870)], (.0100, .0078, .0058)),
                  ([(-.055, 0, .625), (-.095, 0, .720), (-.130, 0, .785)], (.0086, .0070, .0052)), ([(.108, 0, .606), (.180, -.01, .685), (.305, 0, .738)], (.0090, .0072, .0052))],
           rows=[((-.338, .543), (-.090, .562), .022, 5, -.05), ((-.292, .594), (-.112, .598), .020, 4, .01), ((-.236, .632), (-.166, .634), .004, 2, .05),
                 ((-.366, .696), (-.032, .764), .022, 7, -.09), ((-.318, .772), (-.100, .816), .014, 5, -.03), ((-.276, .822), (-.152, .852), .006, 3, .03),
                 ((-.232, .884), (-.100, .908), .006, 3, .05), ((-.096, .866), (.172, .884), .020, 6, -.06), ((-.088, .926), (.240, .922), .026, 7, .00), ((-.022, .972), (.142, .970), .014, 4, .05),
                 ((.080, .792), (.380, .758), .032, 7, -.11), ((.142, .846), (.392, .808), .022, 6, -.04), ((.226, .888), (.338, .872), .004, 3, .02), ((.112, .716), (.222, .706), 0, 2, .07)], r=.0500)
ELM = dict(trunk=[((0, 0, -.02), .0420), ((.004, 0, .11), .0322), ((.000, 0, .30), .0285), ((.002, 0, .43), .0285)],
           limbs=[([(-.002, 0, .41), (-.060, 0, .585), (-.285, 0, .628)], (.0190, .0135, .0080)), ([(.002, 0, .43), (-.030, .01, .600), (-.110, 0, .748)], (.0172, .0126, .0078)),
                  ([(.006, 0, .43), (.020, -.01, .620), (.034, 0, .810)], (.0172, .0126, .0078)), ([(.010, 0, .41), (.085, 0, .555), (.305, 0, .712)], (.0185, .0132, .0080)),
                  ([(.060, 0, .530), (.110, 0, .645), (.168, 0, .765)], (.0112, .0090, .0064))],
           rows=[((-.352, .652), (.080, .690), .042, 6, -.10), ((-.300, .758), (-.070, .778), .014, 4, -.02), ((-.180, .852), (.140, .826), .030, 5, -.07), ((.165, .760), (.398, .726), .026, 4, -.10),
                 ((.215, .840), (.410, .808), .018, 3, -.03), ((-.120, .925), (.292, .902), .042, 6, .02), ((.005, .984), (.108, .984), 0, 2, .06), ((.228, .640), (.228, .640), 0, 1, .07),
                 ((.020, .768), (.205, .862), 0, 3, .01), ((-.250, .712), (.020, .746), .01, 4, .04), ((.060, .735), (.190, .730), .01, 2, .02), ((-.050, .880), (.190, .880), 0, 3, .05)], r=.0700)


def round_florets(material, count=6, res=.032):
    """cauliflower, sculpted soft: one full dome, finely wrinkled by some sixty small lobes"""
    out = []
    for s in range(count):
        cache = L.SCRATCH + '/cache/floret14_%d.npz' % s
        if os.path.exists(cache): z = np.load(cache); V, Q = z['v'], z['q']
        else:
            rng = np.random.default_rng(s + 70); ax, G = K.grid([-1.15] * 3, [1.15] * 3, res); F = np.linalg.norm(G, axis=-1) - .85; n = 62; i = np.arange(n) + .5; ph = np.arccos(1 - 2 * i / n); th = math.pi * (1 + 5 ** .5) * i
            for p, t in zip(ph, th): d = np.array([math.sin(p) * math.cos(t), math.sin(p) * math.sin(t), math.cos(p)]) + rng.normal(0, .07, 3); d /= np.linalg.norm(d); R = rng.uniform(.17, .27); F = smin(F, np.linalg.norm(G - d * (1.0 - R), axis=-1) - R, .060)
            V, Q = K.nets(F.astype(np.float32), ax); np.savez(cache, v=V, q=Q)
        me = bpy.data.meshes.new('round%d' % s); K._fast(me, V, Q); me.shade_smooth(); me.materials.append(material); out.append(me)
    return out


def rows(R_, r, rng):
    """one floret after the other along each row, a little uneven as by hand"""
    P, R = [], []
    for a, b, up, n, y in R_:
        u = np.linspace(0, 1, n) if n > 1 else np.array([.5]); u = u + rng.normal(0, .10, n) / max(n, 1); k = 4 * u * (1 - u)
        P.append(np.stack([a[0] + (b[0] - a[0]) * u, y - .03 * k + rng.normal(0, .008, n), a[1] + (b[1] - a[1]) * u + up * k + rng.normal(0, .10 * r, n)], 1)); R.append(r * rng.uniform(.88, 1.14, n) * (.90 + .14 * k))
    return np.concatenate(P), np.concatenate(R)


def smooth_tree(name, t, at, h, material, seed=3, flat=.60):
    """trunk and limbs in one smooth piece, florets in clouds"""
    cache = L.SCRATCH + '/cache/trunk10_%s.npz' % name; rng = np.random.default_rng(seed); C, R = rows(t['rows'], t['r'], rng)
    if os.path.exists(cache): z = np.load(cache); V, Q = z['v'], z['q']
    else:
        ways = [(np.array([p for p, _ in t['trunk']], float), [r for _, r in t['trunk']])]
        for pts, rad in t['limbs']: p = np.array(pts, float); u = np.linspace(0, 1, 13); ways.append(((1 - u)[:, None] ** 2 * p[0] + (2 * u * (1 - u))[:, None] * p[1] + u[:, None] ** 2 * p[2], np.interp(u, [0, .5, 1], rad)))
        S, T = [], []                                      # twigs: from the nearest place further down a limb up into every floret that we see from below
        for q, _ in ways[1:]: S.append(q[5:-1]); d = np.diff(q, axis=0)[5:]; T.append(d / np.linalg.norm(d, axis=1)[:, None])
        S, T = np.concatenate(S), np.concatenate(T)
        for c in C:
            d = np.linalg.norm(c - S, axis=1); k = int(np.argmin(np.abs(d - .135) * 1.6 + 9 * (S[:, 2] > c[2] - .070) + 1.2 * np.maximum(0, .5 - ((c - S) * T).sum(1) / d) * d))
            if d[k] > .19: continue
            u = np.linspace(0, 1, 9); m = S[k] + T[k] * d[k] * .45; ways.append(((1 - u)[:, None] ** 2 * S[k] + (2 * u * (1 - u))[:, None] * m + u[:, None] ** 2 * c, np.interp(u, [0, 1], [.0066, .0044]) * (1.25 if t['r'] > .05 else 1)))
        P = np.concatenate([w[0] for w in ways]); lo, hi = P.min(0) - .08, P.max(0) + .08; res = .0030; ax, G = K.grid(lo, hi, res); F = np.full(G.shape[:3], 1., np.float32)
        for q, r in ways:
            l, u = q.min(0) - .07, q.max(0) + .07; c = tuple(slice(max(0, int((l[i] - lo[i]) / res)), int((u[i] - lo[i]) / res) + 2) for i in range(3)); g = G[c]; f = np.full(g.shape[:3], 1., np.float32)
            for a, b, ra, rb in zip(q, q[1:], r, r[1:]): f = np.minimum(f, cone(g, a, b, ra, rb))
            F[c] = smin(F[c], f, .016)
        ang = np.arctan2(G[..., 1], G[..., 0]); F -= .013 * np.clip(1 - G[..., 2] / .085, 0, 1) ** 2 * (1 + .55 * np.cos(ang * 5 + .6)) * (G[..., 2] > -.03); V, Q = K.nets(F, ax); np.savez(cache, v=V, q=Q)
    o = obj(name + '-trunk', V * [h, h * .9, h] + np.array(at), Q, material); m = o.modifiers.new('s', 'SMOOTH'); m.iterations = 3; m.factor = .5
    return [o, scatter(name + '-crown', round_florets(material), C * [h, h * .9, h] + np.array(at), R * h, rng, squash=.68)]


def mound(name, at, w, top, r, material, seed=5, flat=.42, lean=0):
    """a bush: the same florets, heaped row on row. lean: where the top sits, left to right"""
    rng = np.random.default_rng(seed); k = max(1, round((top - r * .7) / (r * .92))); R_ = []
    for i in range(k + 1):
        u = i / max(k, 1); hw = max(0, (w / 2 - r) * (1 - u ** 1.9 * .93)); n = max(1, round(2 * hw / (r * 1.38)) + 1); x = lean * u * w / 2; z = r * .60 + (top - r * 1.3) * u; R_.append(((x - hw, z - .10 * r * (i > 0)), (x + hw, z - .10 * r * (i > 0)), .22 * r * (i > 0), n, r * (.75 * i - 1.0)))
    p, R = rows(R_, r, rng); return [scatter(name, round_florets(material), p * [1, 1, 1] + np.array(at), R, rng, squash=.74)]


def gull(at, span, tilt, flap, material):
    """a full little clay gull with broad round wings, held off the wall by its back"""
    a = math.radians(tilt); c, s = math.cos(a), math.sin(a); S = span / 2
    def f(P):
        G = np.stack([(P[..., 0] * c + P[..., 2] * s) / S, P[..., 1] / S * 1.25, (-P[..., 0] * s + P[..., 2] * c) / S], -1)
        D = cone(G, (-.16, 0, -.13), (.14, -.12, .005), .095, .190); D = smin(D, cone(G, (.16, -.11, .02), (.30, -.13, .015), .115, .040), .05); D = smin(D, cone(G, (-.14, 0, -.12), (-.34, .02, -.20), .075, .030), .08)
        for side, e, t in ((-1, (-.40, -.02, .25 * flap), (-.96, .03, .10 * flap)), (1, (.40, -.02, .30 * flap), (.94, .03, .24 * flap))):
            n = np.array([0, 1., .35]); H = G * [1, 1.9, 1]; D = smin(D, cone(H, (.03 * side, -.05, .02), (e[0], e[1], e[2]), .195, .172) * .8, .11); D = smin(D, cone(H, e, t, .172, .055) * .8, .08)
        return D * S
    o = K.clay('bird', f, (-S * 1.15, -S * .45, -S * .6), (S * 1.15, S * .30, S * .75), S * .020, material, 4); o.location = at; return o


# ---------------------------------------------------------------- morning: folded paper leaves
def leaf_material(name='leaf'):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N, K_ = nt.nodes, nt.links; p = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); out = next(n for n in N if n.type == 'OUTPUT_MATERIAL')
    a = N.new('ShaderNodeVertexColor'); a.layer_name = 'tint'; t = N.new('ShaderNodeBsdfTranslucent'); x = N.new('ShaderNodeMixShader'); x.inputs[0].default_value = .30
    K_.new(a.outputs[0], p.inputs['Base Color']); K_.new(a.outputs[0], t.inputs['Color']); p.inputs['Roughness'].default_value = .62; p.inputs['Specular IOR Level'].default_value = .25
    K_.new(p.outputs[0], x.inputs[1]); K_.new(t.outputs[0], x.inputs[2]); K_.new(x.outputs[0], out.inputs['Surface']); return m


GREENS = [lin(c) for c in ('#5f8413', '#7ea317', '#9cbd1c', '#b7d424', '#cfe63a')]


def leaves(name, pos, nor, size, shade, rng, material):
    """pos, nor (n, 3); shade 0 deep to 1 sunny"""
    base = []; prof = [(0, 0), (.25, .30), (.55, .34), (.82, .18), (1, 0)]
    for u, w in prof: base += [(-w, u, .10 * w / .34 * 1.1), (0, u, -.02 * math.sin(u * 3.1)), (w, u, .10 * w / .34 * 1.1)]
    base = np.array(base); base[:, 2] += -.16 * base[:, 1] ** 2; n = len(pos)
    F = np.array([(3 * i + j, 3 * i + j + 1, 3 * i + j + 4, 3 * i + j + 3) for i in range(4) for j in range(2)])
    f = nor + rng.normal(0, .55, (n, 3)); f /= np.linalg.norm(f, axis=1)[:, None]; u = np.tile([0, 0, 1.], (n, 1)) + rng.normal(0, .35, (n, 3)) + nor * .5; u -= f * (u * f).sum(1)[:, None]; u /= np.linalg.norm(u, axis=1)[:, None]; s = np.cross(f, u)
    M = np.stack([s, f, u], -1); V = np.einsum('nij,kj->nki', M, base) * np.broadcast_to(np.asarray(size).reshape(-1, 1, 1), (n, 1, 1)) + pos[:, None]
    Q = (F[None] + np.arange(n)[:, None, None] * 15).reshape(-1, 4); o = obj(name, V.reshape(-1, 3), Q, material)
    g = np.clip(shade + rng.normal(0, .13, n), 0, .999) * (len(GREENS) - 1); i = g.astype(int); fr = (g - i)[:, None]; G = np.array(GREENS); col = G[i] * (1 - fr) + G[np.minimum(i + 1, len(G) - 1)] * fr
    c = o.data.color_attributes.new('tint', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.repeat(np.concatenate([col, np.ones((n, 1))], 1), 15, 0).astype(np.float32).ravel()); return o


def tufts(name, pts, dirs, rad, rng, material, per=46, leaf=.34, lift=0):
    P, N, S, Z = [], [], [], []
    for p, d, r, z in zip(pts, dirs, rad, lift if hasattr(lift, '__len__') else np.zeros(len(pts))):
        v = rng.normal(size=(per, 3)); v[:, 2] = np.abs(v[:, 2]) * .9 - .15; v /= np.linalg.norm(v, axis=1)[:, None]; rr = r * rng.uniform(.45, 1, (per, 1)) ** .6
        P.append(p + v * rr * [1, 1, .62]); N.append(v + d * .35); S.append(r * leaf * rng.uniform(.75, 1.2, per)); Z.append(np.clip(.30 + .42 * v[:, 2] + .40 * z, 0, 1))
    return leaves(name, np.concatenate(P), np.concatenate(N), np.concatenate(S), np.concatenate(Z), rng, material)


def paper_tree(name, t, at, h, bark, seed=3, per=46):
    rng = np.random.default_rng(seed); o = [wood(name + '-wood', t, at, h, bark)]; P, D, R, Z = [], [], [], []
    for c, r in t['pads']:
        p, d = dome(c, r, 20, rng, squash=.40); P.append(p * h + np.array(at)); D.append(d); R.append(np.full(len(p), r * h * .36)); Z.append(d[:, 2])
    o.append(tufts(name + '-crown', np.concatenate(P), np.concatenate(D), np.concatenate(R), rng, leaf_material(), per=per, leaf=.42, lift=np.concatenate(Z))); return o


def paper_bush(name, at, w, seed=5):
    rng = np.random.default_rng(seed); P, D, R = [], [], []
    for i in range(34):
        a = rng.uniform(-1, 1) * .9; z = rng.uniform(.25, 1) * (.66 * (1 - a * a) + .10); y = rng.uniform(-.5, .5) * (1 - a * a * .6); P.append([a, y, z]); d = np.array([a * .7, y, z + .2]); D.append(d / np.linalg.norm(d)); R.append(rng.uniform(.22, .31))
    P = np.array(P) * [w / 2, w / 2 * .6, w / 2] + np.array(at); R = np.array(R) * w / 2; P[:, 2] = np.maximum(P[:, 2], at[2] + R * .5)
    return [tufts(name, P, np.array(D), R, rng, leaf_material(), per=70, leaf=.30, lift=(P[:, 2] - at[2]) / (w * .30) - .6)]


def lawn(at, rx, ry, holes=(), n=26000, seed=9, edge=None):
    """a flocked disc with a pale kerb"""
    rng = np.random.default_rng(seed); N = 160; th = np.linspace(0, 2 * math.pi, N, endpoint=False); rings = [(0, .010), (.90, .012), (.975, .008), (1.0, .002), (1.0, -.004)]; V = [(at[0], at[1], at[2] + .010)]; F = []
    for r, z in rings[1:]: V += [(at[0] + rx * r * math.cos(a), at[1] + ry * r * math.sin(a), at[2] + z) for a in th]
    me_v = V; F = [(0, 1 + i, 1 + (i + 1) % N) for i in range(N)]
    for k in range(len(rings) - 2): F += [(1 + k * N + i, 1 + (k + 1) * N + i, 1 + (k + 1) * N + (i + 1) % N, 1 + k * N + (i + 1) % N) for i in range(N)]
    o = [obj('lawn', me_v, F, mat('earth', '#8fae1e', .95, bump=[('noise', 120, .5, .004)]))]
    a = rng.uniform(0, 2 * math.pi, n); r = np.sqrt(rng.uniform(0, 1, n)) * .992; p = np.stack([at[0] + rx * r * np.cos(a), at[1] + ry * r * np.sin(a), np.full(n, at[2] + .007)], 1); keep = np.ones(n, bool)
    for hx, hy, hw, hd in holes: keep &= (np.abs(p[:, 0] - hx) > hw) | (np.abs(p[:, 1] - hy) > hd)
    p = p[keep]; n = len(p); hgt = rng.uniform(.008, .017, n) * np.interp(r[keep], [0, .9, 1], [1, 1, .6]); d = rng.normal(0, .42, (n, 2)); w = .0017; s = np.stack([np.cos(a[keep] * 7), np.sin(a[keep] * 7) * .6, np.zeros(n)], 1) * w
    tip = p + np.stack([d[:, 0] * hgt, d[:, 1] * hgt, hgt], 1); mid = p + np.stack([d[:, 0] * hgt * .35, d[:, 1] * hgt * .35, hgt * .55], 1); V = np.stack([p - s, p + s, mid + s * .8, mid - s * .8, tip, tip], 1).reshape(-1, 3)
    q = np.arange(n)[:, None] * 6; Q = np.concatenate([q + [0, 1, 2, 3], q + [3, 2, 4, 5]]); g = obj('grass', V, Q, leaf_material()); col = np.array(GREENS)[np.clip(rng.normal(2.5, .8, n), 0, 4).astype(int)]
    c = g.data.color_attributes.new('tint', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.repeat(np.concatenate([col, np.ones((n, 1))], 1), 6, 0).astype(np.float32).ravel()); o.append(g)
    b = K.Boxes(); b.tube([(at[0] + rx * 1.008 * math.cos(t), at[1] + ry * 1.012 * math.sin(t), at[2] + .003) for t in np.linspace(0, 2 * math.pi, 200)], .0062, lambda p: tuple(p), sides=8); o.append(b.build('kerb', [edge or mat('kerb', '#f4f0e8', .8)])); return o


# ---------------------------------------------------------------- the sun, cut from thick felt and sewn round its edge
def felt_sun(at, R, color, thread=None, thick=.034, seed=2, fuzz=1.0):
    """a felt cushion you want to stroke. at = (x, y of its back, z)"""
    rng = np.random.default_rng(seed); N = 256; th = np.linspace(0, 2 * math.pi, N, endpoint=False); e = thick * .46
    prof = [(R - e + e * math.sin(a), -thick + e - e * math.cos(a)) for a in np.linspace(0, math.pi / 2, 9)] + [(R, -.25 * thick), (R - .004, 0)]; inner = [(R * f, -thick - .010 * (1 - f ** 2.4)) for f in np.linspace(.0, .97, 26)[1:]]
    rows = [p for p in inner if p[0] < R - e - .003] + prof; wob = lambda a: 1 + .0035 * np.sin(3 * a + 1) + .002 * np.sin(7 * a + 2.2)
    V = [(at[0], at[1] - thick - .010, at[2])]; F = [(0, 1 + (i + 1) % N, 1 + i) for i in range(N)]
    for r, y in rows: V += [(at[0] + r * w_ * math.cos(a), at[1] + y, at[2] + r * w_ * math.sin(a)) for a, w_ in zip(th, wob(th))]
    for k in range(len(rows) - 1): F += [(1 + k * N + i, 1 + k * N + (i + 1) % N, 1 + (k + 1) * N + (i + 1) % N, 1 + (k + 1) * N + i) for i in range(N)]
    c = lin(color); m = mat('felt' + color, color, .95, bump=[('noise', 60, .26, .008), ('noise', 330, .42, .004)], sheen=.40, spec=.10, var=(22, .06)); o = [obj('sun', V, F, m)]
    # loose fibres: a halo at the rim and a nap over the front
    def hairs(p, d, ln, w):
        n = len(p); k = np.cross(d, rng.normal(size=(n, 3))); k /= np.linalg.norm(k, axis=1)[:, None] + 1e-9; q = [p, p + d * ln[:, None] * .5 + k * ln[:, None] * .12, p + d * ln[:, None] * .85 + k * ln[:, None] * .42]; s = np.cross(d, [0, 1., 0]); s /= np.linalg.norm(s, axis=1)[:, None] + 1e-6; s = s * w
        V = np.stack([q[0] - s, q[0] + s, q[1] + s * .8, q[1] - s * .8, q[2] + s * .3, q[2] - s * .3], 1).reshape(-1, 3); j = np.arange(n)[:, None] * 6; return V, np.concatenate([j + [0, 1, 2, 3], j + [3, 2, 4, 5]])
    n = int(13000 * fuzz * R / .3); a = rng.uniform(0, 2 * math.pi, n); y = rng.uniform(-thick, -.004, n); p = np.stack([at[0] + (R - .002) * wob(a) * np.cos(a), at[1] + y, at[2] + (R - .002) * wob(a) * np.sin(a)], 1); d = np.stack([np.cos(a), rng.normal(0, .5, n), np.sin(a)], 1) + rng.normal(0, .55, (n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]
    v1, q1 = hairs(p, d, rng.gamma(2.4, .0011, n) + .0010, .00028)
    n = int(15000 * fuzz * (R / .3) ** 2); a = rng.uniform(0, 2 * math.pi, n); r = np.sqrt(rng.uniform(0, 1, n)) * (R - .012); p = np.stack([at[0] + r * np.cos(a), at[1] - thick - .010 * (1 - (r / R) ** 2.4) + .0006, at[2] + r * np.sin(a)], 1); d = np.stack([rng.normal(size=n), -np.abs(rng.normal(0, .22, n)) - .05, rng.normal(size=n)], 1); d /= np.linalg.norm(d, axis=1)[:, None]
    v2, q2 = hairs(p, d, rng.uniform(.004, .011, n), .00030); o.append(obj('fuzz', np.concatenate([v1, v2]), np.concatenate([q1, q2 + len(v1)]), mat('fuzz' + color, color, .9, spec=.1, sheen=.4)))
    if not thread: return o
    # running stitch, sunk a little into the felt. Tried and dropped: at phone size it turns into a dotted ring
    b = K.Boxes(); k = int(round(2 * math.pi * R / .0345)); rs = R - .0235
    for i in range(k):
        a0 = 2 * math.pi * (i + rng.normal(0, .02)) / k; a1 = a0 + 2 * math.pi / k * .60; ys = at[1] - thick - .010 * (1 - (rs / R) ** 2.4); arc = []
        for u in np.linspace(0, 1, 6): a = a0 + (a1 - a0) * u; rr = rs * float(wob(a)); arc.append((at[0] + rr * math.cos(a), ys + .0030 - .0052 * math.sin(math.pi * u) ** .5, at[2] + rr * math.sin(a)))
        b.tube(arc, .0021, lambda p: tuple(p), sides=6)
    o.append(b.build('stitch', [mat('thread' + thread, thread, .8, sheen=.3)])); return o


def bird(at, span, tilt, flap, material):
    """a small clay gull, glued to the wall by its back"""
    a = math.radians(tilt); c, s = math.cos(a), math.sin(a); S = span / 2
    def f(P):
        X = (P[..., 0] * c + P[..., 2] * s) / S; Z = (-P[..., 0] * s + P[..., 2] * c) / S; Y = P[..., 1] / S * 1.7; G = np.stack([X, Y, Z], -1)
        D = cone(G, (-.10, 0, -.10), (.15, -.06, .015), .060, .120)                                    # body, head to the right
        D = smin(D, cone(G, (.15, -.06, .015), (.235, -.06, .020), .085, .028), .03); D = smin(D, cone(G, (-.10, 0, -.10), (-.215, .0, -.150), .050, .020), .05)
        for side, e, t, k in ((-1, (-.42, .0, .30 * flap), (-1.0, .03, .16 * flap), .10), (1, (.36, .03, .36 * flap), (.90, .05, .36 * flap), .11)):
            D = smin(D, cone(G, (.02 * side, .0, -.01), e, .110, .088), .09); D = smin(D, cone(G, e, t, .088, .020), .05)
        return D * S
    o = K.clay('bird', f, (-S * 1.15, -S * .30, -S * .6), (S * 1.15, S * .22, S * .75), S * .020, material, 3); o.location = at; return o


# ---------------------------------------------------------------- morning: the same tree, round on every side, because there we walk past it and rise above it
ROUND = dict(trunk=[((0, 0, -.02), .0400), ((.004, 0, .11), .0300), ((-.002, .004, .27), .0265), ((.002, 0, .40), .0265)],
             pads=[((.020, .030, .915), .165), ((.290, .070, .800), .150), ((.090, .310, .790), .140), ((-.250, .150, .830), .155), ((-.235, -.200, .735), .150), ((.110, -.285, .745), .150), ((.400, -.160, .655), .105), ((-.430, .000, .665), .105)], r=.36, n=(13, 2))
YOUNG = dict(trunk=[((0, 0, -.02), .0380), ((-.003, 0, .11), .0290), ((.003, .003, .28), .0255), ((0, 0, .42), .0255)],
             pads=[((-.030, .010, .910), .175), ((.250, -.100, .800), .155), ((.130, .260, .780), .145), ((-.270, .150, .775), .150), ((-.150, -.270, .745), .150), ((.385, .110, .660), .105)], r=.36, n=(14, 2))


def round_tree(name, t, at, h, leaf, bark, seed=3, squash=.50):
    """trunk and limbs in one smooth piece, florets heaped on flat clouds. From above it is a round crown, from the side the tree of the terrace"""
    rng = np.random.default_rng(seed); cache = L.SCRATCH + '/cache/round2_%s.npz' % name; C, R = [], []
    for c, r in t['pads']:
        for n, k, drop in ((t['n'][0], 1, 0), (t['n'][1], .5, -.05)): p, d = dome((0, 0, 0), r * k, n, rng, squash=squash); C.append(p + np.array(c) + [0, 0, drop * r - r * squash * .55]); R.append(r * t['r'] * rng.uniform(.88, 1.14, len(p)))
    C, R = np.concatenate(C), np.concatenate(R)
    if os.path.exists(cache): z = np.load(cache); V, Q = z['v'], z['q']
    else:
        ways = [(np.array([p for p, _ in t['trunk']], float), [r for _, r in t['trunk']])]
        for i, (c, r) in enumerate(t['pads']):
            c = np.array(c); e = c - [0, 0, r * squash * .5]; far = np.linalg.norm(e[:2]); s = np.array(t['trunk'][-1][0]) - [0, 0, .05 * (far > .3)]; m = s + (e - s) * [.34, .34, .56]; u = np.linspace(0, 1, 13)[:, None]; q = (1 - u) ** 2 * s + 2 * u * (1 - u) * m + u ** 2 * e; ways.append((q, np.interp(u[:, 0], [0, .5, 1], [.0185, .0128, .0074])))
            for a in rng.uniform(0, 6.3) + np.arange(4) * 1.57: g = c + [math.cos(a) * r * .62, math.sin(a) * r * .62, -r * squash * .25]; k = q[7]; u2 = np.linspace(0, 1, 7)[:, None]; m = k + (g - k) * [.4, .4, .7]; ways.append(((1 - u2) ** 2 * k + 2 * u2 * (1 - u2) * m + u2 ** 2 * g, np.linspace(.0076, .0044, 7)))
        P = np.concatenate([w[0] for w in ways]); lo, hi = P.min(0) - .07, P.max(0) + .07; res = .0042; ax, G = K.grid(lo, hi, res); F = np.full(G.shape[:3], 1., np.float32)
        for q, r in ways:
            for a, b, ra, rb in zip(q, q[1:], r, r[1:]):
                l, u = np.minimum(a, b) - .06, np.maximum(a, b) + .06; c = tuple(slice(max(0, int((l[i] - lo[i]) / res)), int((u[i] - lo[i]) / res) + 2) for i in range(3)); F[c] = smin(F[c], cone(G[c], a, b, ra, rb), .010)
        ang = np.arctan2(G[..., 1], G[..., 0]); F -= .012 * np.clip(1 - G[..., 2] / .085, 0, 1) ** 2 * (1 + .5 * np.cos(ang * 5 + .6)) * (G[..., 2] > -.03); V, Q = K.nets(F, ax); np.savez(cache, v=V, q=Q)
    o = obj(name + '-trunk', V * h + np.array(at), Q, bark); m = o.modifiers.new('s', 'SMOOTH'); m.iterations = 4; m.factor = .5
    return [o] + copies(name + '-crown', round_florets(leaf), C * h + np.array(at), R * h, rng, squash=.80)


def copies(name, meshes, pts, rad, rng, squash=.86):
    """like scatter, but every floret is a copy of one of a few shapes: hundreds of them cost nothing"""
    from mathutils import Matrix, Vector
    out = []
    for p, r in zip(pts, rad):
        o = bpy.data.objects.new(name, meshes[rng.integers(len(meshes))]); M = Matrix([list(map(float, x)) for x in np.diag([1, 1, squash]) @ rot(rng) * r]); o.matrix_world = Matrix.Translation(Vector([float(x) for x in p])) @ M.to_4x4(); K.C.scene.collection.objects.link(o); out.append(o)
    return out
