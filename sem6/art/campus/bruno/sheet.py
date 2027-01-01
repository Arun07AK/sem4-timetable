"""python sheet.py ours.png out.png REF.png   Puts our turnaround (3 squares in a row) under AK's, same size, and prints where the silhouettes part."""
import sys; from PIL import Image, ImageDraw; import numpy as np
def ref(path, px=600):
    im = Image.open(path).convert('RGB'); k = im.size[0]/1800; r = []
    for c in (424, 896, 1376.5): r.append(im.transform((px, px), Image.AFFINE, (600*k/px, 0, (c-300)*k, 0, 600*k/px, 0), Image.BICUBIC))
    S = Image.new('RGB', (px*3, px), 'white'); [S.paste(i, (px*j, 0)) for j, i in enumerate(r)]; return S
if __name__ == '__main__':
    o = Image.open(sys.argv[1]).convert('RGB'); px = o.size[1]; r = ref(sys.argv[3], px)
    S = Image.new('RGB', (px*3, px*2), 'white'); S.paste(r, (0, 0)); S.paste(o, (0, px)); S.save(sys.argv[2])
    a, b = (np.asarray(i).astype(float) for i in (r, o)); m = lambda q: (q.min(2) < 236) | (q.max(2) - q.min(2) > 30)
    A, B = m(a), m(b); d = np.full(A.shape + (3,), 255, np.uint8); d[A & B] = (215, 215, 215); d[A & ~B] = (230, 60, 40); d[~A & B] = (40, 90, 230)
    Image.fromarray(d).save(sys.argv[2].replace('.png', '-diff.png')); print('only AK', round((A & ~B).sum()/A.sum(), 4), 'only ours', round((B & ~A).sum()/A.sum(), 4))
