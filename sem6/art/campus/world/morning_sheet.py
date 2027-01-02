"""Puts the morning stills beside each other, at the size of the phone and three times as large, and the live halls beside the modelled ones.
morning_sheet.py <folder of the stills> <terrace picture> <old film folder> <out folder>"""
import sys
from PIL import Image, ImageDraw, ImageFont
T, TER, OLD, OUT = sys.argv[1:5]; BG, INK = (250, 249, 246), (60, 58, 54)
op = lambda p: Image.open(p).convert('RGB')
def font(n): return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', n)
def fit(im, w=None, h=None): w = w or round(im.width * h / im.height); h = h or round(im.height * w / im.width); return im.resize((w, h), Image.LANCZOS)
def sheet(path, size, items):
    s = Image.new('RGB', size, BG); d = ImageDraw.Draw(s)
    for im, x, y, word in items: s.paste(im, (x, y)); d.text((x, y - 26), word, fill=INK, font=font(17))
    s.save(path); print(path, s.size)
eye, plain, run, above, door, live, old, form, ter = op(T + '/t1.png'), op(T + '/t2.png'), op(T + '/t3.png'), op(T + '/t7.png'), op(T + '/t6.png'), op(T + '/live-b.png'), op(OLD + '/old-35.png'), Image.open(T + '/form.png').convert('RGBA').crop((0, 0, 780, 110)), op(TER)
scene = eye.crop((0, 0, 1170, 1290)); G = 50
# 1 eye level and above, 3x and real size, with the terrace
t = fit(ter, w=1170 + G + 1170); y = t.height + 2 * G + 10; sheet(OUT + '/1-two-stills.png', (1170 * 2 + 390 + G * 4, t.height + above.height + 3 * G + 20), [(t, G, G, 'the terrace'), (scene, G, y, 'eye level, 3x'), (above, G * 2 + 1170, y, 'straight above, 3x. The same sun: every shadow falls right and towards us'),
      (fit(scene, w=390), G * 3 + 2340, y, 'real size'), (fit(above, w=390), G * 3 + 2340, y + 430 + G, 'real size')])
# 2 the whole phone
phone = fit(eye, w=780).convert('RGBA'); phone.alpha_composite(form); phone = phone.convert('RGB'); phone.save(OUT + '/2-phone.png'); fit(phone, w=390).save(OUT + '/2-phone-real-size.png')
# 3 his glow: the terrace, before, now. The same piece of the picture, the same size of head
was = op(T + '/before.png'); c = lambda im: fit(im, w=1170).crop((400, 410, 1010, 1190)); a, b = c(was), c(eye); t3 = fit(op(T + '/ter1.png'), h=780)
sheet(OUT + '/3-face.png', (t3.width + 610 * 2 + 4 * G, 780 + 2 * G), [(t3, G, G, 'the terrace'), (a, 2 * G + t3.width, G, 'before'), (b, 3 * G + t3.width + 610, G, 'now: an edge of sun on his left, more light from the front')])
# 4 the run: the film, modelled, live
sheet(OUT + '/4-run-0.35s.png', (780 * 3 + 4 * G, 1328 + 2 * G), [(fit(im, w=780), G + k * (780 + G), G, w) for k, (im, w) in enumerate(((old, 'the film so far, 0.35 s'), (run, 'modelled, same camera'), (live, 'live, all in six draw calls. Bruno comes from open')))])
# 5 the door
sheet(OUT + '/5-door.png', (door.width + 390 + 3 * G, door.height + 2 * G), [(door, G, G, 'his next class, 3x. He is at 55 percent here; the corner that looks at him is open, .66 wide and .46 high'), (fit(door, w=390), 2 * G + door.width, G, 'real size')])
# 6 live beside modelled
rows, y, items = (('far', (190, 180, 1000, 620), '62 points wide'), ('mid', (100, 30, 1170, 700), '90 points wide'), ('lab', (0, 60, 720, 1060), 'the lab, 240 points wide and 300 high'), ('near', (560, 380, 1170, 1030), 'the lecture hall, 240 points wide')), G, []
for name, box, word in rows:
    m, l = (op(T + '/%s-%s.png' % (k, name)).crop(box) for k in 'mp'); w = m.width
    items += [(m, G, y, word + ', 3x. Modelled'), (l, 2 * G + w, y, 'live, 236 triangles each')] + ([(fit(m, w=w // 3), 3 * G + 2 * w, y, 'real size, modelled'), (fit(l, w=w // 3), 3 * G + 2 * w, y + m.height // 3 + G, 'real size, live')]); y += m.height + G
sheet(OUT + '/6-live-beside-modelled.png', (max(x + im.width for im, x, _, _ in items) + G, y), items)
# 7 the whole live world beside the modelled one, without him, and the tree at the size of the phone
w0, top = op(T + '/w0.png'), op(T + '/live-top.png'); box = (0, 330, 1170, 1230); tree = (690, 610, 1050, 930); m, l = eye.crop(box), w0.crop(box); mt, lt = eye.crop(tree), w0.crop(tree); y = 2 * G + 900
sheet(OUT + '/8-live-world.png', (1170 * 2 + 3 * G, y + 889 + G), [(m, G, G, 'modelled, 3x'), (l, 2 * G + 1170, G, 'live: everything in six draw calls. His own shadow and he himself come from open'), (fit(mt, w=1000), G, y, 'the tree, modelled, 8x'), (fit(lt, w=1000), 2 * G + 1000, y, 'live, 8x'), (fit(mt, w=120), 3 * G + 2000, y, 'real size'), (fit(lt, w=120), 3 * G + 2000, y + 160, '')])
# 9 the three states of his class
st = [op(T + '/s-%s.png' % k) for k in ('now', 'later', 'none')]; sheet(OUT + '/9-states.png', (780 * 3 + 4 * G, 600 + 2 * G), [(im, G + k * (780 + G), G, w) for k, (im, w) in enumerate(zip(st, ('a class now: the room is bright', 'a class later today: open, the light is low', 'no class today: he runs through the gate of the next day')))])
