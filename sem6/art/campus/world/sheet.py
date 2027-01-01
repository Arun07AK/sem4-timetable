"""The contact sheet, and the two honest comparisons: same size, then as small as a phone shows it.  python sheet.py [folder with the reference art]"""
import glob, json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import layout as L, kit as K, compose

S = L.SCRATCH; J = json.load(open(S + '/png/layout.json')); N = json.load(open(S + '/numerals-final.json'))
im = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)); font = lambda n: ImageFont.load_default(n)


def scene(kind, ppu, box=None, code='3Q11'):
    box = box or getattr(L, kind.upper()); c = compose.preview(kind, box, ppu, file=S + '/tmp/p.png')
    if kind == 'morning': c = compose.place(c, S + '/png/numerals/%s.png' % code, N[code]['box'], box, ppu)
    return im(c)


def checker(src, w, h, page):
    a = Image.open(src).convert('RGBA'); k = min(w / a.width, h / a.height, 1.6); a = a.resize((max(1, int(a.width * k)), max(1, int(a.height * k))), Image.LANCZOS); y, x = np.mgrid[0:h, 0:w]; c = Image.fromarray(np.where(((x // 10 + y // 10) % 2)[..., None], np.array(page) - 9, np.array(page)).astype(np.uint8)).convert('RGBA'); c.alpha_composite(a, ((w - a.width) // 2, (h - a.height) // 2)); return c.convert('RGB')


def contact():
    W = 1800; rows = [scene('morning', W / 4.0), scene('terrace', W / 3.8)]; cells = []
    for k in ('morning', 'terrace'):
        for l in J[k]['layers']: cells.append((l['name'] + ' ' + k, checker(S + '/png/' + l['src'], 292, 190, (253, 253, 253) if k == 'morning' else (243, 211, 176))))
    codes = [checker(S + '/png/numerals/%s.png' % c, 352, 140, (253, 253, 253)) for c in N if c.startswith('3Q')]; figs = [checker(S + '/png/numerals/%s.png' % c, 158, 130, (253, 253, 253)) for c in N if len(c) == 1]
    def grid(ims, n, names=None):
        w, h = ims[0].size; t = 20 if names else 0; g = Image.new('RGB', (W, (h + t + 8) * -(-len(ims) // n)), '#ffffff'); d = ImageDraw.Draw(g)
        for i, x in enumerate(ims):
            at = (i % n * (W // n) + 4, i // n * (h + t + 8)); g.paste(x, at)
            if names: d.text((at[0] + 2, at[1] + h + 2), names[i], fill='#333', font=font(13))
        return g
    parts = rows + [grid([c for _, c in cells], 6, [n for n, _ in cells]), grid(codes, 5)] + ([grid(figs, 11)] if figs else [])
    o = Image.new('RGB', (W, sum(p.height + 10 for p in parts)), '#ffffff'); y = 0
    for p in parts: o.paste(p, (0, y)); y += p.height + 10
    o.save(S + '/contact.png'); o.convert('RGB').save(S + '/contact.webp', quality=80); print('contact', o.size)


def beside(ref):
    """reference above, ours below, 1500 wide and again 390 wide"""
    for name, kind, file in (('morning', 'morning', '01-Paper-Flight.png'), ('terrace', 'terrace', '04-Sunset-Terrace.png')):
        a = Image.open(ref + '/' + file).convert('RGB'); b = getattr(L, kind.upper()); big = [a.resize((1500, 500), Image.LANCZOS), scene(kind, 1500 / (b[2] - b[0]))]; small = [x.resize((390, 130), Image.LANCZOS) for x in big]
        o = Image.new('RGB', (1500, 1160), '#ffffff'); o.paste(big[0], (0, 0)); o.paste(big[1], (0, 505)); o.paste(small[0], (0, 1020)); o.paste(small[1], (400, 1020)); o.save(S + '/beside-%s.png' % name)


if __name__ == '__main__':
    if len(sys.argv) > 1: beside(sys.argv[1])
    contact()
