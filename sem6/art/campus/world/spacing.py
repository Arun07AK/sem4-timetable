"""Set any section code from the single figures, and write down the spacing so that page or print can do the same.

python spacing.py              writes spacing.json: for every figure its advance box, for every pair how far the next one starts
python spacing.py 3Q36 out.png [height in pixels]     sets a code from png/numerals/parts (figures at width 0.96)"""
import json, os, sys
import numpy as np
import layout as L, glyphs

K_ = .96                                                     # the width the single figures are drawn at


def table():
    c = glyphs.CHARS; return dict(unit='1 = height of a figure', note='start of the next figure = start of this one + pair. A 1 is narrow, the tail of the Q reaches under its neighbour.',
                                  width={a: round(glyphs.profile(a, K_)[2], 4) for a in c}, pair={a + b: round(glyphs.pair(a, b, K_), 4) for a in c for b in c if b != 'Q' or a == '3'})


def compose(code, path, height=420):
    import kit as K
    from compose import ink
    T, M = table(), json.load(open(L.SCRATCH + '/numerals-final.json')); xs = [0]
    for a, b in zip(code, code[1:]): xs.append(xs[-1] + T['pair'][a + b])
    cap = L.PLACES['morning']['numerals']['cap']; parts = []
    for ch, x in zip(code, xs):
        im = ink(ch); m = M[ch]; ppu = im[0].shape[1] / (m['box'][2] - m['box'][0]); parts.append((im, round((x * cap + m['box'][0] - m['left'] + .10) * ppu), ppu))
    W = max(x + i[0].shape[1] for i, x, _ in parts); H = parts[0][0][0].shape[0]; c = np.zeros((H, W, 4), np.float32)
    for layer in (1, 0):                                    # all shadows first, so none falls across a neighbour
        for i, x, _ in parts: a = i[layer]; c[:, x:x + a.shape[1]] = K.over(c[:, x:x + a.shape[1]], a)
    k = height / (cap * parts[0][2]); K.save(path, K.resize(c, round(W * k), round(H * k)))


if __name__ == '__main__':
    if len(sys.argv) > 2: compose(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 420)
    else: t = table(); json.dump(t, open(L.SCRATCH + '/png/numerals/spacing.json', 'w'), indent=1); os.makedirs(L.SCRATCH + '/out/numerals', exist_ok=True); json.dump(t, open(L.SCRATCH + '/out/numerals/spacing.json', 'w'), separators=(',', ':')); print(len(t['pair']), 'pairs')
