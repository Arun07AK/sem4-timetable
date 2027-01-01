#!/usr/bin/env python3
"""The downloaded picture as a student meets it. Called by tools/print.mjs; also: print_views.py [--sheet] [--crop x,y,w,h] file.png ..."""
import sys, os
from PIL import Image
args = sys.argv[1:]; crop = None; sheet = False; files = []
while args:
    a = args.pop(0)
    if a == '--crop': crop = [int(v) for v in args.pop(0).split(',')]
    elif a == '--sheet': sheet = True
    else: files.append(a)
views = []
for f in files:
    im = Image.open(f).convert('RGB'); s = f[:-4]; tall = im.height >= im.width; box = (390, 844) if tall else (844, 390)
    def gallery(k):
        W, H = box[0] * k, box[1] * k; r = min(W / im.width, H / im.height); q = im.resize((round(im.width * r), round(im.height * r)), Image.LANCZOS); c = Image.new('RGB', (W, H), 'black'); c.paste(q, ((W - q.width) // 2, (H - q.height) // 2)); return c
    g = gallery(2); g.save(s + '-gallery.png'); gallery(1).save(s + '-bare.png'); views.append(g)
    r = min(1, 1600 / max(im.size)); im.resize((round(im.width * r), round(im.height * r)), Image.LANCZOS).save(s + '-whatsapp.jpg', quality=72)
    im.resize((130, round(130 * im.height / im.width)), Image.LANCZOS).save(s + '-thumb.png')
    if crop: x, y, w, h = crop; im.crop((x, y, x + w, y + h)).save(s + '-crop.png')
if sheet and views:
    h = 1000; q = [v.resize((round(v.width * h / v.height), h), Image.LANCZOS) if v.height > v.width else v.resize((1000, round(v.height * 1000 / v.width)), Image.LANCZOS) for v in views]
    W = sum(v.width for v in q) + 16 * (len(q) - 1); c = Image.new('RGB', (W, max(v.height for v in q)), '#777'); x = 0
    for v in q: c.paste(v, (x, 0)); x += v.width + 16
    c.save(os.path.join(os.path.dirname(files[0]), 'sheet.png')); print('sheet', c.size)
