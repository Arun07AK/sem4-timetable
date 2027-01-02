"""The morning mist, laid in by the place of every pixel, by a rule that a shader can follow word for word.

  mist.py <in without .exr> <out.png> <eye: x,y,z in stage axes> [thick]

Mist lies on the ground and thins out upwards: density(y) = A * exp(-y / HIGH). Along a line of sight that has a closed sum, so no layers and no noise.
It starts only behind the first rows, so nothing near is veiled: the near world is crisp, each row further back is a little paler than the one before it."""
import math, sys
import numpy as np
import kit as K

HIGH, A, FROM, FAR, END = .36, .80, 5.3, 7.0, 9.3                # how high it reaches, how thick it is, where it starts (from the eye), where it is at home, where it ends: at the gates, so that the sun keeps its colour
HAZE = K.lin('#f6e9d8')                                          # the air between the halls
LOW, TOP = K.lin('#fcf3e1'), K.lin('#fdfdfb')                   # the colour of the air over the ground, and of the sky above it


SUN, GLOW = (-.44, .42, -8.9), K.lin('#f6ffb4')                 # where the disc stands (x, y in its own radius), and the light it gives to the air round it


def sky(h, w, cy, f, tilt, eye, ppu, bright=1.):
    """above the horizon: from warm to the page's white, and a breath of light round the sun"""
    y, x = np.mgrid[:h, :w].astype(float); a = np.degrees(np.arctan((cy - y) / f) - tilt); k = np.clip(a / 13, 0, 1)[..., None]; k = k * k * (3 - 2 * k); s = np.array(LOW) * (1 - k) + np.array(TOP) * k
    r = .335 * 206.7 / 812.5 * (3.931 + 8.4); d = np.array([SUN[0] * r, SUN[1] * r, SUN[2]]) - eye; c, t = math.cos(tilt), math.sin(tilt); deep = -d[2] * c - d[1] * t; up = d[1] * c - d[2] * t
    if deep < 1: return s, np.array(LOW)
    q = np.hypot(x - 195 * ppu - f * d[0] / deep, y - cy + f * up / deep) / (f * r / deep); g = (np.exp(-np.maximum(q - .98, 0) * 2.6) * .55 * bright)[..., None]; return s * (1 - g) + np.array(GLOW) * g, np.array(LOW) * (1 - g) + np.array(GLOW) * g


def veil(P, eye, thick=1.):
    d = P - eye; n = np.linalg.norm(d, axis=-1); e0, e1 = eye[1], np.maximum(P[..., 1], 0); dy = np.where(np.abs(e0 - e1) < 1e-4, 1e-4, e0 - e1)
    mean = HIGH * (np.exp(-e1 / HIGH) - np.exp(-e0 / HIGH)) / dy; up = np.clip(e1 / .5, 0, 1); far = np.maximum(n - END, 0); k = np.clip((np.minimum(n, END) + far * (1 - up * up * (3 - 2 * up)) - FROM) / (FAR - FROM), 0, None); k = np.where(k < 1, k * k / 2, k - .5) * (FAR - FROM); return 1 - np.exp(-A * thick * mean * k * 2.2)


def main(src, out, eye, cy, tilt, ppu, thick=1):
    a = K.load(src + '.exr'); p = K.load(src + '-pos.exr'); al = np.clip(a[..., 3:4], 0, 1); pa = np.clip(p[..., 3:4], 1e-3, 1); q = (p[..., :3] / pa - .5) * 100; P = np.stack([q[..., 0], q[..., 2], -q[..., 1]], -1)
    eye = np.array([float(x) for x in eye.split(',')]); h, w = a.shape[:2]; S, air = sky(h, w, float(cy) * float(ppu), 812.5 * float(ppu), float(tilt), eye, float(ppu)); v = veil(P, eye, float(thick))[..., None] * (al > 0); rgb = np.where(al > 0, a[..., :3], 0)
    near = np.clip((P[..., 2:3] + 8.6) / .8, 0, 1); near = near * near * (3 - 2 * near); air = np.array(HAZE) * near + air * (1 - near)          # only the air far behind the campus takes the colour of the sun: a dark hall in lime air turns green
    rgb = rgb * (1 - v) + air * v * al + S * (1 - al); K.save(out, np.clip(K.enc(rgb), 0, 1))


if __name__ == '__main__': main(*sys.argv[1:])
