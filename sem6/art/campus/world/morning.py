"""Morning on the campus: the week stands there as buildings, and Bruno waits in front of it.

  morning.py facade <out> [spp]                       four ways to make a front, each 62 points wide, seen by the camera of the opening
  morning.py eye <out> [ppu] [spp] [lime|pale] [h]    he waits; 390 wide, h high. ppu: pixels for one point of the page
  morning.py run <out> [ppu] [spp]                    he runs up the street
  morning.py above <out> [ppu] [spp] [z] [size]       straight above
Layout and camera come from the page itself (plan.json). Every picture is saved with the place of every pixel (-pos), so that the mist can be laid in afterwards (mist.py)."""
import json, math, os, sys, time
import numpy as np
import bpy
from mathutils import Vector
import layout as L, kit as K, garden as G, hall as A
from kit import mat, obj, lin

HERE = L.SCRATCH + '/morning'
PLAN = json.load(open(os.environ.get('PLAN', HERE + '/tmp/plan.json')))['phone']
F = PLAN['cam']['f']; W, H = 390, 664
RIGHT, TOWARDS, STEEP = 1.4, 2.2, .554                            # the one light: LIGHT.soft of week/tokens.js says how far a shadow falls to the right and towards us; so steep that a tile (.012 high) throws exactly that shadow
SUN = np.array(L.unit((RIGHT, -TOWARDS, -STEEP * math.hypot(RIGHT, TOWARDS))))      # the sun stands behind him on the left, and stays there while the camera rises
FRONT = 2.2                                                       # how much brighter the sky is on our side than behind him: what lights his face. 0 = the same all round
SKY = float(os.environ.get('SKY', .56))                                                        # of all the light that lies on a roof, this much is sky
PAINT = dict(page='#fbfbf9', lab='#2b2c2b', lime='#d8fb2c', ivory='#f1e7d8', ground='#ebe5da', joint='#c9c0af', brick='#b07a5e', deep='#b9a58d', leaf='#a9ba7c', bark='#a58f79', glow='#ffdda6')


def light(front=None):
    """One sun for every view. A plate that lies flat shows exactly its own paint: sun and sky together are one. So a roof can hand over to the tile of the page"""
    k = FRONT if front is None else front; s = bpy.data.lights.new('key', 'SUN'); o = bpy.data.objects.new('key', s); K.C.scene.collection.objects.link(o)
    s.energy, s.color, s.angle = math.pi * (1 - SKY) / -SUN[2], (.99, 1.0, 1.01), math.radians(1.9); o.rotation_euler = Vector(SUN).to_track_quat('-Z', 'Y').to_euler()
    w = bpy.data.worlds.new('world'); K.C.scene.world = w; w.use_nodes = True; N, K_ = w.node_tree.nodes, w.node_tree.links; bg = next(n for n in N if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (1.02, 1.0, .95, 1)
    t = N.new('ShaderNodeTexCoord'); x = N.new('ShaderNodeSeparateXYZ'); K_.new(t.outputs['Generated'], x.inputs[0]); m = N.new('ShaderNodeMath'); m.operation, m.use_clamp = 'MULTIPLY', True; K_.new(x.outputs[1], m.inputs[0]); m.inputs[1].default_value = -1     # Generated = the way one looks
    q = N.new('ShaderNodeMath'); q.operation = 'MULTIPLY_ADD'; base = SKY / (1 + .2122 * k); K_.new(m.outputs[0], q.inputs[0]); q.inputs[1].default_value = base * k; q.inputs[2].default_value = base; K_.new(q.outputs[0], bg.inputs[1]); return o


WARM = '#ffd699'                                                  # the colour of sun that comes past an edge
BACK = float(os.environ.get('BACK', .25))                        # so much of it lies on him from our side: the pale ground and the sky before him, turned up, because he is the one we look at
EDGE = float(os.environ.get('EDGE', 2.5))


def catch(name, objects, travel, strength, colour, wide, alone=False):
    """a light that only some things see. alone: and only they can stand in its way"""
    s = bpy.data.lights.new(name, 'SUN'); o = bpy.data.objects.new(name, s); K.C.scene.collection.objects.link(o); s.energy, s.color, s.angle = math.pi * strength, colour, math.radians(wide); o.rotation_euler = Vector(travel).to_track_quat('-Z', 'Y').to_euler()
    c = bpy.data.collections.new(name); [c.objects.link(x) for x in objects]; o.light_linking.receiver_collection = c
    if alone: o.light_linking.blocker_collection = c
    return o


def rim(m, k, own=0.):
    """a thin warm edge on the side of the sun, by the same rule as rim() in hall.js: where a thing turns away from us and towards the sun. own: a little light of its own on top"""
    N, K_ = m.node_tree.nodes, m.node_tree.links; p = next((n for n in N if n.type == 'BSDF_PRINCIPLED'), None)
    if not p or 'rim' in m: return
    m['rim'] = 1; g = N.new('ShaderNodeNewGeometry')
    def dot(a, b=None):
        d = N.new('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'; K_.new(a, d.inputs[0])
        if isinstance(b, tuple): d.inputs[1].default_value = b
        else: K_.new(b, d.inputs[1])
        return d.outputs['Value']
    def ramp(x, a, b, c=0., d=1.):
        r = N.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; K_.new(x, r.inputs[0]); r.inputs[1].default_value, r.inputs[2].default_value, r.inputs[3].default_value, r.inputs[4].default_value = a, b, c, d; return r.outputs[0]
    def mul(a, b):
        q = N.new('ShaderNodeMath'); q.operation = 'MULTIPLY'; K_.new(a, q.inputs[0])
        if isinstance(b, float): q.inputs[1].default_value = b
        else: K_.new(b, q.inputs[1])
        return q.outputs[0]
    # on black felt only a hair of light, but a bright one
    dark = m.name.split('.')[0] in ('hood', 'pack', 'shorts', 'buckle', 'strap'); k *= 1.9 if dark else 1.; thin = ramp(dot(g.outputs['Normal'], g.outputs['Incoming']), .04, .36 if dark else .58, 1., 0.); side = ramp(dot(g.outputs['Normal'], tuple(-SUN)), .02, .55); much = mul(mul(thin, side), k)
    if own: q = N.new('ShaderNodeMath'); q.operation = 'ADD'; K_.new(much, q.inputs[0]); q.inputs[1].default_value = own; much = q.outputs[0]
    x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs['Factor'].default_value = .45; x.inputs['B'].default_value = (*lin(WARM), 1); b = p.inputs['Base Color']
    if b.is_linked: K_.new(b.links[0].from_socket, x.inputs['A'])
    else: x.inputs['A'].default_value = b.default_value
    K_.new(x.outputs['Result'], p.inputs['Emission Color']); K_.new(much, p.inputs['Emission Strength'])


def camera(eye, tilt, cx, cy, w, h, ppu, f=None):
    """a view camera like the one of the page: f in points, (cx, cy) is where its axis meets the picture, tilt 90 degrees looks straight down"""
    s = K.C.scene; cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); s.collection.objects.link(cam); s.camera = cam; c = cam.data
    c.sensor_fit, c.sensor_width, c.lens = 'HORIZONTAL', 36, 36 * (f or F) / w; c.shift_x, c.shift_y = (w / 2 - cx) / w, (cy - h / 2) / w; c.clip_start, c.clip_end = .1, 200
    cam.location = (eye[0], -eye[2], eye[1]); cam.rotation_euler = (math.pi / 2 - tilt, 0, 0)
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = round(w * ppu), round(h * ppu), 100


def plaster(name, colour, **k): return mat(name, colour, .9, spec=.06, bump=[('noise', 150, .16, .0016), ('noise', 30, .08, .005)], var=(9, .02), **k)


def shine(name, colour, k):
    m = mat(name, '#000000', .9); p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); p.inputs['Emission Color'].default_value = (*lin(colour), 1); p.inputs['Emission Strength'].default_value = k; return m


def paints(mine=False):
    """for a lecture and for a lab, in the order of hall.py"""
    P = PAINT; wood = mat('door', '#a8764f', .6); lime = plaster('lime', P['lime'])
    day = [plaster('ivory', P['ivory']), plaster('brick', P['brick']), plaster('deep', P['deep']), plaster('roof', P['page']), lime if mine else wood, shine('lamp', P['glow'], 1.1), plaster('step', '#efe8dc'), shine('room', '#ffd79c', .94), plaster('board', '#3b4a41')]
    lab = [plaster('coal', '#3a3630'), plaster('coalback', '#4a3d33'), plaster('coaldeep', '#201e1b'), plaster('coalroof', P['lab']), lime if mine else wood, shine('lit', P['glow'], 1.0), plaster('coalstep', '#45423b'), shine('room', '#ffd79c', .94), plaster('board', '#3b4a41')]
    return day, lab


def ground():
    """paving of long stone slabs. Its joints across are the hours of the week, and they go on towards us under the place where one chooses. Joints along are faint and broken, so that they never look like days"""
    def stone(nt, p, tc):
        N, K_ = nt.nodes, nt.links; g = N.new('ShaderNodeNewGeometry'); s = N.new('ShaderNodeSeparateXYZ'); K_.new(g.outputs['Position'], s.inputs[0])
        def op(f, x, y=None, z=None):
            n = N.new('ShaderNodeMath'); n.operation = f
            for i, v in enumerate((x, y, z)):
                if v is None: continue
                if isinstance(v, (int, float)): n.inputs[i].default_value = v
                else: K_.new(v, n.inputs[i])
            return n.outputs[0]
        def dice(a, b=0.): n = N.new('ShaderNodeTexWhiteNoise'); n.noise_dimensions = '2D'; c = N.new('ShaderNodeCombineXYZ'); [K_.new(v, c.inputs[i]) if not isinstance(v, float) else None for i, v in enumerate((a, b))]; K_.new(c.outputs[0], n.inputs['Vector']); return n.outputs['Value']
        def line(d, half, soft): return op('SUBTRACT', 1, op('MINIMUM', 1, op('DIVIDE', op('MAXIMUM', 0, op('SUBTRACT', d, half)), soft)))
        rh, long = PLAN['L']['rh'] / PLAN['L']['s'], .92; first = 4.063 + rh / 2; v = op('ADD', op('DIVIDE', op('SUBTRACT', s.outputs[1], first), rh), 200); row = op('FLOOR', v); fy = op('SUBTRACT', v, row); dy = op('MULTIPLY', op('MINIMUM', fy, op('SUBTRACT', 1, fy)), rh)
        u = op('ADD', op('DIVIDE', s.outputs[0], long), op('ADD', 100, op('MULTIPLY', dice(row), .9))); col = op('FLOOR', u); fx = op('SUBTRACT', u, col); dx = op('MULTIPLY', op('MINIMUM', fx, op('SUBTRACT', 1, fx)), long)
        tone = dice(row, col); fine = N.new('ShaderNodeTexNoise'); fine.inputs['Scale'].default_value = 46; fine.inputs['Detail'].default_value = 6; fine.inputs['Roughness'].default_value = .72; K_.new(g.outputs['Position'], fine.inputs['Vector'])
        big = N.new('ShaderNodeTexNoise'); big.inputs['Scale'].default_value = 1.7; big.inputs['Detail'].default_value = 3; K_.new(g.outputs['Position'], big.inputs['Vector'])
        k = op('ADD', op('ADD', 1, op('MULTIPLY', op('SUBTRACT', tone, .5), SLAB[0])), op('ADD', op('MULTIPLY', op('SUBTRACT', fine.outputs[0], .5), SLAB[1]), op('MULTIPLY', op('SUBTRACT', big.outputs[0], .5), SLAB[2])))
        c = N.new('ShaderNodeVectorMath'); c.operation = 'SCALE'; c.inputs[0].default_value = lin(PAINT['ground']); K_.new(k, c.inputs['Scale'])
        m = N.new('ShaderNodeMix'); m.data_type = 'RGBA'; K_.new(op('MAXIMUM', line(dy, .0014, .0026), op('MULTIPLY', line(dx, .0008, .0022), .45)), m.inputs['Factor']); K_.new(c.outputs[0], m.inputs['A']); m.inputs['B'].default_value = (*lin(PAINT['joint']), 1); K_.new(m.outputs['Result'], p.inputs['Base Color'])
    return obj('ground', [(-40, -40, 0), (40, -40, 0), (40, 60, 0), (-40, 60, 0)], [(0, 1, 2, 3)], mat('paving', PAINT['ground'], 1, spec=0, bump=[('noise', 180, .12, .0012), ('noise', 5, .05, .02)], extra=stone), False)


SLAB = (.050, .11, .05)                                         # how far slabs differ in tone, how strong the grain is, how strong the slow clouds


def shoot(out, spp):
    """the picture, then the place of every pixel"""
    s = K.C.scene; s.render.use_persistent_data = False; t = time.time(); s.cycles.samples = int(spp); s.render.filepath = out + '.exr'; bpy.ops.render.render(write_still=True); print('   picture %.0fs' % (time.time() - t), flush=True); t = time.time()
    m = bpy.data.materials.new('where'); m.use_nodes = True; N, K_ = m.node_tree.nodes, m.node_tree.links; N.clear(); g = N.new('ShaderNodeNewGeometry'); v = N.new('ShaderNodeVectorMath'); v.operation = 'MULTIPLY_ADD'; v.inputs[1].default_value = (.01,) * 3; v.inputs[2].default_value = (.5,) * 3; e = N.new('ShaderNodeEmission'); o = N.new('ShaderNodeOutputMaterial'); K_.new(g.outputs['Position'], v.inputs[0]); K_.new(v.outputs[0], e.inputs[0]); K_.new(e.outputs[0], o.inputs[0])
    s.render.use_persistent_data = False; K.C.view_layer.material_override = m; s.cycles.use_denoising = False; s.cycles.samples = 12; s.render.filepath = out + '-pos.exr'; bpy.ops.render.render(write_still=True); print('   places %.0fs' % (time.time() - t), flush=True)


def facade(out, spp=48, ppu=3):
    K.reset(); light(); ground(); day, lab = paints(); c = PLAN['cam']
    for i, k in enumerate(('screen', 'fins', 'frames', 'vault')):
        for (d, h, y, m, l) in ((.373, .32, 3.2, day, False), (.778, .56, 4.4, lab, True)): o = A.hall('%s%d' % (k, l), m, .543, d, h, k, l); o.location = (-1.02 + .68 * i, y, 0)
    camera(c['eye'], c['e'], 195, 128.9, 390, 150, float(ppu)); shoot(out, spp)


OUT, THIN = (1.55, -1.75, .35), .5                              # the tree outside: its height, where it stands, how much light it lets through


def MIDDLE(today): return sorted({t['x'] for t in PLAN['tiles'] if t['kind'] == 'key'})[today] + .2875       # the street runs beside today's column


def grove(tiles, today, want=3, high=6.753, over=(.171, 3.014)):
    """Trees stand where the week is free, in every week: the crown keeps clear of every class and of the days, where it stands and also where the camera above (high, over) sees it, a little further out.
    All places on a fine net, each with the largest crown it can carry; then the best one, then the best one far from it, and so on. Returns x, y, height"""
    full = [(t['x'], -t['z'], t['w'] / 2, t['d'] / 2) for t in tiles]; cols = sorted({t['x'] for t in tiles}); x0, x1 = cols[0] - .2875, cols[-1] + .2875; rows = sorted({round(t[1] - t[3], 3) for t in full}); spots = []
    for x in np.arange(x0, x1, .036):
        for y in np.arange(rows[0] + 1.1, max(-t['z'] for t in tiles) - .3, .0405):
            r, clear = .33, lambda u, v: min(min(u - x0, x1 - u), min(math.hypot(max(abs(u - a) - w, 0), max(abs(v - b) - d, 0)) for a, b, w, d in full)) - .030
            for _ in range(3): k = high / (high - .82 * r / .54); r = min(.33, clear(x, y), clear(over[0] + (x - over[0]) * k, over[1] + (y - over[1]) * k) / k)
            if r > .15: spots.append((r, x, y))
    out = []; seen = lambda r, x, y: r * (1.25 if abs(x - MIDDLE(today)) < .8 else 1) * (1 - .05 * y)                  # rather beside the street, rather near
    while spots and len(out) < want:
        q = max(spots, key=lambda q: seen(*q) * min(1, min([math.hypot(q[1] - o[1], q[2] - o[2]) / 1.3 for o in out] + [1])) * (1 if not out or (q[1] - MIDDLE(today)) * (out[-1][1] - MIDDLE(today)) < 0 else .8)); out.append(q); spots = [s for s in spots if math.hypot(s[1] - q[1], s[2] - q[2]) > .55]
    return [(float(x), float(y), float(r / .54)) for r, x, y in out]


def wide(z): return .365 - .030 * max(0, z - .62)               # half of what the street takes at depth z: wide where he stands, narrower further off


def split(o):
    """the roof apart from what stands under it, so that the warm light from behind may touch the walls and never the tile"""
    import bmesh
    out = []
    for roof in (False, True):
        c = o.copy(); c.data = o.data.copy(); b = bmesh.new(); b.from_mesh(c.data); bmesh.ops.delete(b, geom=[f for f in b.faces if (f.material_index == A.ROOF) != roof], context='FACES'); b.to_mesh(c.data); b.free(); K.C.scene.collection.objects.link(c); out.append(c)
    bpy.data.objects.remove(o); return out


def mesh_of(kind, d, mats, entry=None, seed=1, flip=False):
    lab, H_ = kind == 'lab', dict(lecture=.31, long=.50, lab=.56)[kind] if not entry else .50
    return A.house('house', mats, .543, d, H_, flip=flip) if entry else A.hall(kind + str(seed), mats, .543, d, H_, 'screen', lab, seed, flip=flip)


def place(passed=0., today=1, sun='lime', trees=True, outside=False, front=None):
    """the whole week. passed: how far up the street he is. What lies behind him has closed and sunk to a flat tile (the ground cuts it off). The class just before his own lies down earlier, so that the open corner is free"""
    light(front); ground(); day, lab = paints(); day2, lab2 = paints(True); lime = plaster('lime', PAINT['lime']); leaf = mat('leaf', PAINT['leaf'], .9, bump=[('noise', 240, .18, .0014)], inner=(.016, .020, .006)); bark = mat('bark', PAINT['bark'], .9, bump=[('noise', 120, .3, .003)], var=(30, .12))
    mine = sorted((t for t in PLAN['tiles'] if t['col'] == today and t['kind'] != 'key'), key=lambda t: t['px'][1]); first = mine[0]['id']; before = mine[1]['id']; made = {}; warm = []
    for t in PLAN['tiles']:
        y, d, side = -t['z'], t['d'], -1 if t['col'] <= today else 1; gone = min(1, max(0, (passed - (y - d / 2) + .8 * (t['id'] == before)) / .55)) if passed else 0; x = t['x'] + side * wide(y) * (1 - gone)
        if t['kind'] == 'key':
            if 'key' not in made: made['key'] = A.gate('gate', .543, .216, .50, lime)
            o = made['key'].copy(); o.data = made['key'].data; K.C.scene.collection.objects.link(o); o.location = (x, y, 0); warm.append(o); continue
        entry = ('E' if side < 0 else 'W') if t['id'] == first else None; kind = (t['kind'], entry, t['choice'], round(d, 2), side, t['col'] % 2 if t['kind'] == 'lab' else 0)
        if kind not in made: made[kind] = mesh_of(t['kind'], d, (lab2 if t['choice'] else lab) if t['kind'] == 'lab' else (day2 if t['choice'] or entry else day), entry, 1 + t['col'], side > 0); made[kind] = split(made[kind]); made[kind][0].hide_render = made[kind][1].hide_render = True
        high = dict(lecture=.31, long=.50, lab=.56)[t['kind']] if not entry else .50
        for k, m in enumerate(made[kind]):
            o = m.copy(); o.hide_render = False; K.C.scene.collection.objects.link(o); o.location = (x, y, -(high - .012) * gone)
            if not k: warm.append(o)
    if 'key' in made: made['key'].hide_render = True
    if trees:
        for i, (x, y, h) in enumerate(grove(PLAN['tiles'], today)):                # they go with their column and never sink
            t, n, k = ((G.ROUND, 'round', 3), (G.YOUNG, 'young', 5), (G.YOUNG, 'young', 6))[i % 3]; gone = min(1, max(0, (passed - y + .45) / .55)) if passed else 0; G.round_tree(n + str(k), t, (x + math.copysign(wide(y) * (1 - gone), x - MIDDLE(today)), y, 0), h, leaf, bark, k)
        if EDGE: rim(leaf, .9 * EDGE); rim(bark, EDGE)
        warm += [o for o in K.C.scene.objects if o.type == 'MESH' and any(s.material in (leaf, bark) for s in o.material_slots)]
    if EDGE: catch('behind them', warm, SUN, .75, lin('#ffbe72'), 1.9)
    if outside:                                                  # a real tree that stands outside the picture on the left: only its shadow lies in front of him, along the same way as his. Half of the light comes through
        g = bpy.data.materials.new('ghost'); g.use_nodes = True; N, K_ = g.node_tree.nodes, g.node_tree.links; p = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); t = N.new('ShaderNodeBsdfTransparent'); m = N.new('ShaderNodeMixShader'); m.inputs[0].default_value = THIN; K_.new(p.outputs[0], m.inputs[1]); K_.new(t.outputs[0], m.inputs[2]); K_.new(m.outputs[0], next(n for n in N if n.type == 'OUTPUT_MATERIAL').inputs[0]); h, x, y = OUT; G.round_tree('round3', G.ROUND, (x, y, 0), h, g, g, 3)
    if sun: disc(dict(lime=('#c9ea1e', '#f4ff8c'), pale=('#f3cf97', '#fff3d2'))[sun])


DISC = (-.44, .42)                                               # where the sun stands, in its own radius: a little left of him, its foot behind the campus


def disc(tones):
    """the sun of the terrace, thick and soft, but it gives light itself: warmer and brighter towards its upper left edge"""
    r = .335 * 206.7 / F * (3.931 + 8.4); o = G.felt_sun((DISC[0] * r, 8.9, DISC[1] * r), r, tones[0], None, thick=.17, fuzz=.0)[0]; m = o.data.materials[0]; N, K_ = m.node_tree.nodes, m.node_tree.links; p = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    g = N.new('ShaderNodeNewGeometry'); d = N.new('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'; d.inputs[1].default_value = (-.52 / r, 0, .85 / r); K_.new(g.outputs['Position'], d.inputs[0]); f = N.new('ShaderNodeMapRange'); f.interpolation_type = 'SMOOTHSTEP'; mid = -.52 * DISC[0] + .85 * DISC[1]; K_.new(d.outputs['Value'], f.inputs[0]); f.inputs[1].default_value, f.inputs[2].default_value = mid - .55, mid + 1.
    c = N.new('ShaderNodeMix'); c.data_type = 'RGBA'; K_.new(f.outputs[0], c.inputs['Factor']); c.inputs['A'].default_value, c.inputs['B'].default_value = (*lin(tones[0]), 1), (*lin(tones[1]), 1); K_.new(c.outputs['Result'], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = .80
    for l in list(m.node_tree.links):
        if l.to_socket == p.inputs['Base Color']: m.node_tree.links.remove(l)
    p.inputs['Base Color'].default_value = (*[.25 * v for v in lin(tones[0])], 1)


def bruno(pose, move=(0, 0), size=1.):
    import stills, scenes
    os.environ.setdefault('POSES', HERE + '/tmp/poses.json'); out = stills.bruno(pose, os.environ.get('BRUNO') or scenes.newest('-hero'))
    for o in out: o.location = (move[0], move[1], 0); o.scale = (size,) * 3
    if BACK: catch('sky before him', out, (.34, .80, -.42), BACK, (.97, 1., 1.03), 70, True); catch('ground before him', out, (.05, .62, .55), BACK * 1.1, (.99, 1., .97), 80, True)
    if EDGE: [rim(s.material, EDGE, .10 if s.material.name.split('.')[0] in ('shoe', 'sole') else 0.) for o in out for s in o.material_slots if s.material and s.material.name.split('.')[0] not in ('gloss', 'glint', 'lime')]
    return out


def eye(out, ppu=1, spp=32, sun='lime', h=H):
    K.reset(); place(sun=sun, outside=bool(os.environ.get('TREE')), front=float(os.environ.get('FRONT', FRONT))); bruno(os.environ.get('POSE', 'wait')); c = PLAN['cam']; camera(c['eye'], c['e'], PLAN['O']['cx'], PLAN['O']['cy'], W, float(h), float(ppu)); shoot(out, spp)


def run(out, ppu=1, spp=32):
    """0.35 s after the finger lifts, with the camera of the film"""
    K.reset(); z = .86; place(outside=bool(os.environ.get('TREE'))); bruno('run@0.95', (.02, z - 1.77)); camera((.016, 1.528, 3.119), .28677, 195, 327.8, W, H, float(ppu)); shoot(out, spp)


def door(out, ppu=2, spp=32, size=.55):
    """his next class, close: he is more than half his size here, and ducks a little"""
    K.reset(); place(passed=4.05, trees=False, sun=None); size = float(size); bruno('run@0.95', (.0, 4.38 - 1.77 * size), size); camera((.50, 1.10, -2.35), .32, 195, 105, 390, 300, float(ppu), 430); K.C.scene.camera.rotation_euler[2] = .33; shoot(out, spp)


def above(out, ppu=1, spp=32, z=3.55, size=1.):
    """straight above, as the page will lie there. He is nearly at his door; what he has passed is already the week"""
    K.reset(); z, size = float(z), float(size); place(passed=z - .25, sun=None); bruno('run@0.95', (.02, z - 1.77 * size), size); s, x0, y0 = (PLAN['L'][k] for k in ('s', 'x0', 'y0')); camera(((W / 2 - x0) / s, F / s, (H / 2 - y0) / s), math.pi / 2, W / 2, H / 2, W, H, float(ppu)); shoot(out, spp)


if __name__ == '__main__': globals()[sys.argv[1]](*sys.argv[2:])
