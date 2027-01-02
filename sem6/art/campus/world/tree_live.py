"""The trees of the morning for the living page: the same florets and limbs as garden.round_tree, each with the light that reaches it.

  tree_live.py <out.json>

A floret is a centre, a size and eight numbers: how much of the sky and how much of the sun reach it on each side (a + b . n).
A limb is a row of points with their thickness, and for each point the same two lights. Stage axes: x right, y up, z towards us; a tree is 1 high."""
import json, math, os, sys
import numpy as np
import garden as G

RIGHT, TOWARDS, STEEP = 1.4, 2.2, .554
SUN = np.array([RIGHT, -STEEP * math.hypot(RIGHT, TOWARDS), TOWARDS]); SUN /= np.linalg.norm(SUN); SQUASH, FRONT = .80, 2.2
stage = lambda p: np.stack([p[..., 0], p[..., 2], -p[..., 1]], -1)


def even(n):
    i = np.arange(n) + .5; a = np.arccos(1 - 2 * i / n); b = math.pi * (1 + 5 ** .5) * i; return np.stack([np.sin(a) * np.cos(b), np.cos(a), np.sin(a) * np.sin(b)], 1)


def build(t, seed, squash=.50):
    """florets and limbs, in the same order of chance as garden.round_tree"""
    rng = np.random.default_rng(seed); C, R, ways = [], [], [(np.array([p for p, _ in t['trunk']], float), np.array([r for _, r in t['trunk']]), 0)]
    for c, r in t['pads']:
        for n, k, drop in ((t['n'][0], 1, 0), (t['n'][1], .5, -.05)): p, d = G.dome((0, 0, 0), r * k, n, rng, squash=squash); C.append(p + np.array(c) + [0, 0, drop * r - r * squash * .55]); R.append(r * t['r'] * rng.uniform(.88, 1.14, len(p)))
    for c, r in t['pads']:
        c = np.array(c); e = c - [0, 0, r * squash * .5]; far = np.linalg.norm(e[:2]); s = np.array(t['trunk'][-1][0]) - [0, 0, .05 * (far > .3)]; m = s + (e - s) * [.34, .34, .56]; f = lambda a, b, d, u: (1 - u) ** 2 * a + 2 * u * (1 - u) * b + u ** 2 * d
        u = np.linspace(0, 1, 6)[:, None]; ways.append((f(s, m, e, u), np.interp(u[:, 0], [0, .5, 1], [.0185, .0128, .0074]), 1)); k = f(s, m, e, 7 / 12)
        for a in rng.uniform(0, 6.3) + np.arange(4) * 1.57: g = c + [math.cos(a) * r * .62, math.sin(a) * r * .62, -r * squash * .25]; u = np.linspace(0, 1, 3)[:, None]; m2 = k + (g - k) * [.4, .4, .7]; ways.append((f(k, m2, g, u), np.linspace(.0076, .0044, 3), 2))
    return stage(np.concatenate(C)), np.concatenate(R), [(stage(p), r, k) for p, r, k in ways]


def blocked(P, D, C, R, skip=None, rods=()):
    """for every point and its own directions (n, k, 3): is a leaf or the wood in the way?"""
    S = np.array([1, 1 / SQUASH, 1]); hit = np.zeros(D.shape[:2], bool); p = P * S; d = D * S; a = (d * d).sum(-1)
    for i, (c, r) in enumerate(zip(C * S, R * .96)):
        o = p - c; b = (d * o[:, None]).sum(-1); q = (o * o).sum(-1)[:, None] - r * r; h = b * b - a * q; far = (h > 0) & (-b + np.sqrt(np.maximum(h, 0)) > 1e-4) & (b < 0)
        if skip is not None: far &= (skip != i)[:, None]
        hit |= far
    for c, r in rods: o = P - c; b = (D * o[:, None]).sum(-1); q = (o * o).sum(-1)[:, None] - r * r; hit |= (b < 0) & (b * b - q > 0) & (q > 0)
    return hit


def lights(P, N, C, R, skip, rods):
    w = even(220); cos = np.clip(N @ w.T, 0, None); D = np.broadcast_to(w, (len(P),) + w.shape); free = ~blocked(P, D, C, R, skip, rods); glow = np.where(w[:, 1] > 0, 1 + FRONT * np.clip(w[:, 2], 0, None), 1.05)      # the sky, brighter on our side, and the paving
    sky = (cos * glow * (free + .17 * ~free)).sum(1) / (cos * glow).sum(1); rng = np.random.default_rng(1); j = -SUN + rng.normal(0, .02, (len(P), 7, 3)); sun = 1 - blocked(P, j, C, R, skip, rods).mean(1); return sky, sun


def main(out):
    trees = []
    for name, t, seed in (('round', G.ROUND, 3), ('young', G.YOUNG, 5), ('young', G.YOUNG, 6)):
        C, R, ways = build(t, seed); n = even(90); rods = [(p[i], r[i]) for p, r, k in ways if k < 2 for i in range(len(p))]
        N = n * [1, 1 / SQUASH, 1]; N /= np.linalg.norm(N, axis=1)[:, None]; P = (C[:, None] + R[:, None, None] * n * [1, SQUASH, 1] * 1.01).reshape(-1, 3); skip = np.repeat(np.arange(len(C)), len(n)); NN = np.tile(N, (len(C), 1))
        sky, sun = (a.reshape(len(C), -1) for a in lights(P, NN, C, R, skip, rods)); A = np.concatenate([np.ones((len(n), 1)), N], 1); up = N @ -SUN > -.1
        seen = np.zeros(len(C))                                                     # a floret nobody can see, from in front, from either side or from above, is not built
        for v in ((0, .12, 1), (.6, .2, .8), (-.6, .2, .8), (0, .5, .85), (.3, .8, .5), (-.3, .8, .5), (0, 1, .05)):
            v = np.array(v) / np.linalg.norm(v); seen = np.maximum(seen, ((NN @ v > .1) & ~blocked(P, np.broadcast_to(v, (len(P), 1, 3)), C, R, skip, rods)[:, 0]).reshape(len(C), -1).mean(1))
        keep = seen > .05; a = np.linalg.lstsq(A, sky.T, rcond=None)[0].T; b = np.linalg.lstsq(A[up], sun[:, up].T, rcond=None)[0].T; leaf = np.concatenate([C, R[:, None], a, b], 1)[keep]
        print(name, seed, len(C), 'florets', keep.sum(), 'kept. sky', sky.mean().round(2), 'sun', sun[:, up].mean().round(2), 'fit off by', np.abs(A @ a.T - sky.T).mean().round(3), np.abs(A[up] @ b.T - sun[:, up].T).mean().round(3))
        wood = []
        for p, r, k in ways:
            q = p + np.array([0, 0, 1]) * (r[:, None] * 1.02); sk, su = lights(q, np.tile([0, 0, 1.], (len(p), 1)), C, R, None, []); w = p - SUN * (r[:, None] * 1.05); _, su = lights(w, np.tile(-SUN, (len(p), 1)), C, R, None, []); wood.append([k] + [[round(float(x), 4) for x in (*p[i], r[i])] + [round(float(sk[i]), 2), round(float(su[i]), 2)] for i in range(len(p))])
        trees.append(dict(leaf=[[round(float(x), 4 if i < 4 else 2) for i, x in enumerate(l)] for l in leaf], wood=wood))
    json.dump(trees, open(out, 'w'), separators=(',', ':')); print(os.path.getsize(out), 'bytes')


if __name__ == '__main__': main(sys.argv[1])
