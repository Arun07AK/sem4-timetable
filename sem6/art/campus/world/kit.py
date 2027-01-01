"""Workshop tools: sculpting with distance fields, materials, camera, light, layers and shadows."""
import bpy, bmesh, math, os, time, sys
import numpy as np
from mathutils import Vector, Matrix
import layout as L

C = bpy.context


# ---------------------------------------------------------------- scene
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = C.scene
    s.render.engine = 'CYCLES'
    s.render.threads_mode, s.render.threads = 'FIXED', int(os.environ.get('THREADS', 3))
    s.view_settings.view_transform, s.view_settings.look = 'Standard', 'None'
    s.render.film_transparent = True
    s.render.image_settings.file_format = 'OPEN_EXR'
    s.render.image_settings.color_mode, s.render.image_settings.color_depth = 'RGBA', '32'
    s.cycles.max_bounces, s.cycles.diffuse_bounces = 5, 3
    s.cycles.transparent_max_bounces = 8
    s.cycles.use_denoising, s.cycles.denoiser = True, 'OPENIMAGEDENOISE'
    s.cycles.use_adaptive_sampling, s.cycles.adaptive_threshold = True, 0.01
    s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
    s.render.use_persistent_data = True
    return s


def lin(h):
    """sRGB hex to linear rgb"""
    if not isinstance(h, str): return tuple(h[:3])
    h = h.lstrip('#'); v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in v)


def enc(a):
    a = np.clip(a, 0, None)
    return np.where(a <= .0031308, a * 12.92, 1.055 * np.power(a, 1 / 2.4) - .055)


def hexof(rgb):
    return '#' + ''.join('%02x' % int(round(255 * float(np.clip(c, 0, 1)))) for c in rgb[:3])


def camera(box, ppu):
    x0, z0, x1, z1 = box
    w = x1 - x0
    s = C.scene
    cam = s.camera
    if cam is None:
        cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); s.collection.objects.link(cam); s.camera = cam
    cam.location = (0, -L.D, L.H); cam.rotation_euler = (math.pi / 2, 0, 0)
    c = cam.data
    c.lens, c.sensor_fit, c.sensor_width = L.LENS, 'HORIZONTAL', L.LENS * w / L.D
    c.shift_x, c.shift_y = ((x0 + x1) / 2) / w, ((z0 + z1) / 2 - L.H) / w
    c.clip_start, c.clip_end = .5, 100
    s.render.resolution_x, s.render.resolution_y = round(w * ppu), round((z1 - z0) * ppu)
    s.render.resolution_percentage = 100
    return cam


def sun(spec, name='key'):
    l = bpy.data.lights.new(name, 'SUN'); o = bpy.data.objects.new(name, l); C.scene.collection.objects.link(o)
    l.energy, l.color, l.angle = spec['strength'], spec['color'], math.radians(spec['angle'])
    o.rotation_euler = Vector(spec['dir']).to_track_quat('-Z', 'Y').to_euler()
    w = bpy.data.worlds.new('world'); C.scene.world = w; w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value = (*spec['world'], 1); bg.inputs[1].default_value = spec['world_strength']
    if spec.get('sky'):                                   # the sky is not the same all round: (direction of its bright side, least, most)
        N, K = w.node_tree.nodes, w.node_tree.links; d, lo, hi = spec['sky']; g = N.new('ShaderNodeNewGeometry'); v = N.new('ShaderNodeVectorMath'); v.operation = 'DOT_PRODUCT'; v.inputs[1].default_value = Vector(d).normalized()[:]
        K.new(g.outputs['Incoming'], v.inputs[0]); r = N.new('ShaderNodeMapRange'); K.new(v.outputs['Value'], r.inputs['Value'])
        for n, x in zip(('From Min', 'From Max', 'To Min', 'To Max'), (1, -1, lo * spec['world_strength'], hi * spec['world_strength'])): r.inputs[n].default_value = x      # Incoming points back to us
        K.new(r.outputs[0], bg.inputs[1])
    return o


# ---------------------------------------------------------------- materials
def mat(name, color, rough=.7, bump=None, sheen=0, spec=.5, var=None, subsurface=0, extra=None, inner=None):
    """bump: list of (kind, scale, strength, distance). var: (scale, amount) gentle colour change."""
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; K = nt.links
    p = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    col = (*lin(color), 1)
    p.inputs['Base Color'].default_value = col
    p.inputs['Roughness'].default_value = rough
    p.inputs['Specular IOR Level'].default_value = spec
    if sheen:
        p.inputs['Sheen Weight'].default_value = sheen; p.inputs['Sheen Roughness'].default_value = .45
        p.inputs['Sheen Tint'].default_value = (*[min(1, c * 1.6 + .05) for c in col[:3]], 1)
    if inner: p.inputs['Emission Color'].default_value = (*inner, 1); p.inputs['Emission Strength'].default_value = 1      # the warm light that wanders about inside a pale thing
    if subsurface:
        p.inputs['Subsurface Weight'].default_value = subsurface; p.inputs['Subsurface Scale'].default_value = .02; p.inputs['Subsurface Radius'].default_value = (1, .55, .25)      # light that goes in white comes out warm
    tc = N.new('ShaderNodeTexCoord')
    last = None
    for kind, scale, strength, dist in bump or []:
        if kind == 'noise':
            t = N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 1.5; out = t.outputs[0]
        else:
            t = N.new('ShaderNodeTexVoronoi'); t.inputs['Scale'].default_value = scale; out = t.outputs[0]
        K.new(tc.outputs['Object'], t.inputs['Vector'])
        b = N.new('ShaderNodeBump'); b.inputs['Strength'].default_value = strength; b.inputs['Distance'].default_value = dist
        K.new(out, b.inputs['Height'])
        if last: K.new(last.outputs[0], b.inputs['Normal'])
        last = b
    if last: K.new(last.outputs[0], p.inputs['Normal'])
    if var:
        t = N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = var[0]; t.inputs['Detail'].default_value = 3
        K.new(tc.outputs['Object'], t.inputs['Vector'])
        r = N.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .3; r.inputs['From Max'].default_value = .7
        r.inputs['To Min'].default_value = 1 - var[1]; r.inputs['To Max'].default_value = 1 + var[1] * .4
        K.new(t.outputs[0], r.inputs['Value'])
        v = N.new('ShaderNodeVectorMath'); v.operation = 'SCALE'; v.inputs[0].default_value = col[:3]
        K.new(r.outputs[0], v.inputs['Scale']); K.new(v.outputs[0], p.inputs['Base Color'])
    if extra: extra(nt, p, tc)
    return m


# ---------------------------------------------------------------- meshes
def obj(name, verts, faces, material=None, smooth=True, coll=None):
    me = bpy.data.meshes.new(name)
    if isinstance(verts, np.ndarray): _fast(me, verts, faces)
    else: me.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(map(int, f)) for f in faces])
    me.validate(); me.update()
    if smooth: me.shade_smooth()
    o = bpy.data.objects.new(name, me); (coll or C.scene.collection).objects.link(o)
    if material: me.materials.append(material)
    return o


def _fast(me, v, f):
    f = np.asarray(f, dtype=np.int32); n, k = f.shape
    me.vertices.add(len(v)); me.vertices.foreach_set('co', np.asarray(v, np.float32).ravel())
    me.loops.add(n * k); me.loops.foreach_set('vertex_index', f.ravel())
    me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(0, n * k, k, dtype=np.int32))
    me.update(calc_edges=True)


class Boxes:
    """Collects bevelled boxes in any local frame, then bends them through a map (the relief)."""
    def __init__(self): self.v, self.f, self.m = [], [], []
    def box(self, lo, hi, to=lambda p: p, bevel=.01, mat=0, cut=None):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        lo, hi = Vector(lo), Vector(hi); d = hi - lo
        for v in bm.verts: v.co = Vector(lo[i] + (v.co[i] + .5) * d[i] for i in range(3))
        if cut: cut(bm)
        b = min(bevel, .45 * min(abs(c) for c in d))
        if b > 0: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=2, profile=.6, affect='EDGES')
        self.add(bm, to, mat); return self
    def prism(self, pts, depth, to, bevel=.01, mat=0):
        """polygon pts in (s, z) pushed from t=depth[0] to depth[1]"""
        bm = bmesh.new()
        a = [bm.verts.new((p[0], depth[0], p[1])) for p in pts]; b = [bm.verts.new((p[0], depth[1], p[1])) for p in pts]
        n = len(pts); bm.faces.new(a); bm.faces.new(b[::-1])
        for i in range(n): bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, profile=.6, affect='EDGES', clamp_overlap=True)
        self.add(bm, to, mat); return self
    def tube(self, pts, r, to, mat=0, sides=8):
        pts = [np.array(p, float) for p in pts]; k = len(self.v)
        for i, p in enumerate(pts):
            t = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]; t /= np.linalg.norm(t) + 1e-9
            up = np.array([0, 0, 1.]) if abs(t[2]) < .9 else np.array([0, 1., 0])
            a = np.cross(t, up); a /= np.linalg.norm(a); b = np.cross(t, a)
            rr = r[i] if hasattr(r, '__len__') else r
            for j in range(sides):
                an = 2 * math.pi * j / sides; self.v.append(to(p + rr * (math.cos(an) * a + math.sin(an) * b)))
        for i in range(len(pts) - 1):
            for j in range(sides):
                q = (k + i * sides + j, k + i * sides + (j + 1) % sides, k + (i + 1) * sides + (j + 1) % sides, k + (i + 1) * sides + j)
                self.f.append(q); self.m.append(mat)
        self.f.append(tuple(k + j for j in range(sides))[::-1]); self.m.append(mat)
        self.f.append(tuple(k + (len(pts) - 1) * sides + j for j in range(sides))); self.m.append(mat)
        return self
    def add(self, bm, to, mat):
        k = len(self.v); bm.verts.index_update()
        self.v += [to(np.array(v.co)) for v in bm.verts]
        for f in bm.faces: self.f.append(tuple(k + v.index for v in f.verts)); self.m.append(mat)
        bm.free()
    def build(self, name, mats, smooth=True):
        o = obj(name, [tuple(v) for v in self.v], self.f, None, False)
        for m in mats: o.data.materials.append(m)
        o.data.polygons.foreach_set('material_index', self.m)
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
        if smooth:
            o.data.shade_smooth(); mod = o.modifiers.new('edge', 'WEIGHTED_NORMAL'); mod.keep_sharp = False; mod.weight = 90
        return o


def aim(o, loc, nose, up):
    """stand an object whose nose is -Y and whose top is +Z"""
    f = Vector(nose).normalized(); u = Vector(up); u = (u - f * u.dot(f)).normalized(); x = u.cross(f)
    o.matrix_world = Matrix.Translation(loc) @ Matrix((x, -f, u)).transposed().to_4x4(); return o


# ---------------------------------------------------------------- clay: distance fields, then surface nets
def grid(lo, hi, h):
    ax = [np.arange(a, b + h, h, dtype=np.float32) for a, b in zip(lo, hi)]
    return ax, np.stack(np.meshgrid(*ax, indexing='ij'), -1)


def nets(F, ax):
    """naive surface nets: F < 0 is inside. Returns vertices and quads (outward)."""
    h = ax[0][1] - ax[0][0]; S = F < 0
    c = np.zeros(tuple(n - 1 for n in F.shape), np.uint8)
    for i in (0, 1):
        for j in (0, 1):
            for k in (0, 1): c += S[i:F.shape[0] - 1 + i, j:F.shape[1] - 1 + j, k:F.shape[2] - 1 + k]
    act = (c > 0) & (c < 8); idx = np.argwhere(act); ids = np.full(act.shape, -1, np.int64); ids[act] = np.arange(len(idx))
    i, j, k = idx.T; P = np.zeros((len(idx), 3)); W = np.zeros(len(idx))
    for a in [(a, b, c) for a in (0, 1) for b in (0, 1) for c in (0, 1)]:
        for d in range(3):
            if a[d]: continue
            b = list(a); b[d] = 1
            fa = F[i + a[0], j + a[1], k + a[2]]; fb = F[i + b[0], j + b[1], k + b[2]]; x = (fa < 0) != (fb < 0)
            with np.errstate(divide='ignore', invalid='ignore'): t = np.where(x, fa / (fa - fb), 0)
            p = np.tile(np.array(a, float), (len(idx), 1)); p[:, d] += t; P += p * x[:, None]; W += x
    P /= W[:, None]; V = (idx + P) * h + np.array([a[0] for a in ax])
    Q = []
    for d in range(3):
        e, g = [x for x in range(3) if x != d]
        sl = [slice(None)] * 3; sl2 = [slice(None)] * 3; sl[d] = slice(0, -1); sl2[d] = slice(1, None)
        A, B = S[tuple(sl)], S[tuple(sl2)]; x = np.argwhere(A != B)
        x = x[(x[:, e] > 0) & (x[:, g] > 0) & (x[:, e] < F.shape[e] - 1) & (x[:, g] < F.shape[g] - 1)]
        ins = A[tuple(x.T)]
        def cell(de, dg):
            y = x.copy(); y[:, e] -= de; y[:, g] -= dg; return ids[tuple(y.T)]
        q = np.stack([cell(1, 1), cell(0, 1), cell(0, 0), cell(1, 0)], 1)
        flip = ins if d != 1 else ~ins
        Q.append(np.where(flip[:, None], q, q[:, ::-1]))
    return V, np.concatenate(Q)


def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)


def cone(P, a, b, ra, rb):
    """round cone from a to b"""
    a, b = np.array(a, np.float32), np.array(b, np.float32); ba = b - a; l2 = (ba ** 2).sum()
    t = np.clip(((P - a) @ ba) / l2, 0, 1); return np.linalg.norm(P - a - t[..., None] * ba, axis=-1) - (ra + (rb - ra) * t)


def clay(name, fn, lo, hi, h, material, smooth=2, coll=None):
    ax, P = grid(lo, hi, h); V, Q = nets(fn(P), ax)
    o = obj(name, V, Q, material, True, coll)
    if smooth:
        m = o.modifiers.new('s', 'SMOOTH'); m.iterations = smooth; m.factor = .5
    return o


# ---------------------------------------------------------------- rendering layers
def render(path, box, ppu, samples=64):
    s = C.scene; camera(box, ppu); s.cycles.samples = samples
    s.render.filepath = path; t = time.time(); bpy.ops.render.render(write_still=True)
    print('   %s %dx%d %d spp %.1fs' % (os.path.basename(path), s.render.resolution_x, s.render.resolution_y, samples, time.time() - t), flush=True)
    return load(path)


def load(path):
    im = bpy.data.images.load(path, check_existing=False); im.colorspace_settings.name = 'Non-Color'
    w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im)
    return a.reshape(h, w, 4)[::-1]


def see(objs, on):
    for o in objs: o.visible_camera = on


def hide(objs, on=True):
    for o in objs: o.hide_render = on


def cut_out(a):
    """premultiplied linear to straight sRGB rgba in 0..1"""
    al = np.clip(a[..., 3:4], 0, 1); rgb = np.where(al > 1e-4, a[..., :3] / np.maximum(al, 1e-4), 0)
    return np.concatenate([np.clip(enc(rgb), 0, 1), al], -1)


def shadow_layer(bare, shaded, floor=.006, edge=0):
    """What to lay over `bare` (linear) so it looks like `shaded`. The browser mixes in sRGB, so solve there."""
    b, t = np.clip(enc(bare[..., :3]), 0, 1), np.clip(enc(shaded[..., :3]), 0, 1)
    a = np.max(1 - t / np.maximum(b, 1e-3), -1, keepdims=True); a = np.clip(a, 0, 1)
    a = np.clip((a - floor) / (1 - floor), 0, 1)
    a = a * (bare[..., 3:4] > .995)                      # past the horizon there is no floor to shade
    c = np.where(a > .004, (t - b * (1 - a)) / np.maximum(a, .004), 0)
    if edge:
        h, w = a.shape[:2]
        fx = np.clip(np.minimum(np.arange(w), w - 1 - np.arange(w)) / edge, 0, 1); fy = np.clip(np.minimum(np.arange(h), h - 1 - np.arange(h)) / edge, 0, 1)
        f = (fy[:, None] * fx[None])[..., None]; a = a * f * f * (3 - 2 * f)
    return np.concatenate([np.clip(c, 0, 1), a], -1)


def save(path, a):
    from PIL import Image
    a = np.clip(a, 0, 1); rng = np.random.default_rng(3); n = (rng.random(a.shape[:2] + (1,)) - .5)
    b = a.copy(); b[..., :3] += n / 255 * .9
    os.makedirs(os.path.dirname(path), exist_ok=True)
    Image.fromarray((np.clip(b, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA' if a.shape[-1] == 4 else 'RGB').save(path)


def over(dst, src, opacity=1):
    """straight sRGB src over dst (rgb or rgba), as a browser does it"""
    a = src[..., 3:4] * opacity
    if dst.shape[-1] == 3: return dst * (1 - a) + src[..., :3] * a
    o = a + dst[..., 3:4] * (1 - a)
    return np.concatenate([(src[..., :3] * a + dst[..., :3] * dst[..., 3:4] * (1 - a)) / np.maximum(o, 1e-5), o], -1)


def resize(a, w, h):
    """straight rgba in 0..1, resized with the alpha carried properly"""
    from PIL import Image
    p = a.copy(); p[..., :3] *= p[..., 3:4]
    q = np.stack([np.asarray(Image.fromarray(p[..., i].astype(np.float32), 'F').resize((w, h), Image.LANCZOS if w < a.shape[1] else Image.BICUBIC)) for i in range(4)], -1)
    al = np.clip(q[..., 3:4], 0, 1); return np.concatenate([np.clip(q[..., :3] / np.maximum(al, 1e-4), 0, 1) * (al > 1e-4), al], -1)


def crop_save(path, a, box, ppu, pad=3, least=.004):
    """trim a layer to what is in it, save it, and say where it belongs in scene units"""
    ys, xs = np.nonzero(a[..., 3] > least); h, w = a.shape[:2]
    if not len(ys): ys, xs = np.array([0, 1]), np.array([0, 1])
    t, b, l, r = max(0, ys.min() - pad), min(h, ys.max() + 1 + pad), max(0, xs.min() - pad), min(w, xs.max() + 1 + pad)
    save(path, a[t:b, l:r]); f = lambda v: round(float(v), 4); name = os.path.splitext(os.path.basename(path))[0]
    return dict(name=name, src='%s/%s' % (os.path.basename(os.path.dirname(path)), os.path.basename(path)), box=[f(box[0] + l / ppu), f(box[3] - b / ppu), f(box[0] + r / ppu), f(box[3] - t / ppu)],
                size=[int(r - l), int(b - t)], ppu=ppu, shadow=name.endswith('-shadow'))


ANCHORS = dict(morning=lambda P: dict(campus=L.fitted(P['campus'][0], 0), sun=L.fitted(*P['sun'][:2]), bruno=(P['bruno'][0], 0)),
               terrace=lambda P: dict(campus=(P['campus'][0], 0), sun=P['sun'][:2], birds=((P['birds'][0][0] + P['birds'][1][0]) / 2, (P['birds'][0][1] + P['birds'][1][1]) / 2), props=(P['pack'][0], 0), bruno=(P['bruno'][0], 0)))


def layout_json(path, kind, layers):
    """back to front; box in scene units; anchor = the point that matters (ground under it, or the centre of a sun), also in pixels of the file"""
    import json
    J = dict(dict(unit='1 = Bruno', rule='px = (x - x0) * ppu, py = (z1 - z) * ppu', page=dict(morning='#fdfdfd', terrace=L.PEACH)), **(json.load(open(path)) if os.path.exists(path) else {}))
    A = ANCHORS[kind](L.PLACES[kind])
    for l in layers:
        p = A.get(l['name'].replace('-shadow', ''))
        if p: l['anchor'] = [round(p[0], 4), round(p[1], 4)]; l['anchor_px'] = [round((p[0] - l['box'][0]) * l['ppu'], 1), round((l['box'][3] - p[1]) * l['ppu'], 1)]
    f = lambda b: [round(v, 4) for v in b]
    J[kind] = dict(frame=f(getattr(L, kind.upper())), layers=layers, **(dict(wide=f(L.TERRACE_WIDE)) if kind == 'terrace' else {})); json.dump(J, open(path, 'w'), indent=1)
