"""One small tile of fine plaster, for the flat colour a page paints as wall and ledge.  python grain.py
It repeats without a seam, carries no colour of its own (brown shade, cream light, both nearly clear) and is lit from the upper left like everything else."""
import json, os
import numpy as np
from PIL import Image
import layout as L

N, CSS = 192, 64                                           # pixels in the file, points on the page: sharp on a phone too


def relief(seed=4):
    """a height field of soft bumps and a few finer grains, made in frequencies so that it joins itself; then the slope towards the light"""
    rng = np.random.default_rng(seed); f = np.fft.fftfreq(N) * N; fy, fx = np.meshgrid(f, f, indexing='ij'); r = np.hypot(fx, fy); ring = lambda at, wide: np.exp(-((r - at) / wide) ** 2)
    w = lambda: np.fft.fft2(rng.normal(size=(N, N))); H = w() * ring(21, 8) * .42 + w() * ring(38, 14) * .40 + w() * ring(66, 15) * .12; h = np.fft.ifft2(H).real
    s = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .76 + (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .65; return s / s.std()


def main(strong=.028):
    s = relief(); q = np.where(s > 1.0, 1, np.where(s < -.9, -1, 0))                           # three tones only, shade, nothing, light: at this strength nobody can count them, and the file stays small
    a = np.abs(q) * strong; a[q > 0] *= 2.6; c = np.where(q[..., None] > 0, np.array([255, 250, 236]), np.where(q[..., None] < 0, np.array([96, 48, 12]), 0))
    im = Image.fromarray(np.dstack([c, np.round(a * 255)]).astype(np.uint8), 'RGBA'); d = L.SCRATCH + '/out/terrace/'; im.save(L.SCRATCH + '/png/terrace/grain.png', optimize=True); im.save(d + 'grain.webp', lossless=True, quality=100, method=6, exact=False)
    size = os.path.getsize(d + 'grain.webp'); on = np.array([242, 212, 181.]); al = np.asarray(im)[..., 3:] / 255.; v = (np.asarray(im)[..., :3] * al + on * (1 - al)).mean(-1); print('grain.webp %.1f KB, png %.1f KB, on the ledge it moves the colour by %.1f levels (one deviation), mean %+.2f' % (size / 1024, os.path.getsize(L.SCRATCH + '/png/terrace/grain.png') / 1024, v.std(), v.mean() - on.mean()))
    for k in ('png', 'out'):
        f = '%s/%s/layout.json' % (L.SCRATCH, k); J = json.load(open(f)); J['terrace']['grain'] = dict(src='terrace/grain.' + ('png' if k == 'png' else 'webp'), points=CSS); json.dump(J, open(f, 'w'), indent=1)


if __name__ == '__main__': main()
