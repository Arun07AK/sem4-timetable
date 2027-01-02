"""The light twin of a hall: a plain shell that carries the baked picture of the modelled one.

  shell.py <out> [ppu] [spp]     both beside each other: 62 points wide, 90 points wide, and as near as in the run. Prints the triangles."""
import math, sys
import numpy as np
import bpy, bmesh
import kit as K, hall as A, morning as M
from kit import obj


def shell(way, H, name, n=5, edge=.022, rim=.006):
    """outline carried up: wall, the underside and the rim of the roof, roof. The wall's picture runs along the outline"""
    w = A.Way(way.W, way.D, way.r, n); P, N, S = w.P, w.N, w.S; k = len(P); rows = [(.008, 0, 0), (.008, H - edge, .80), (0, H - edge, .84), (0, H - rim, .95), (rim, H, 1.)]; V = [(p[0] - q[0] * t, p[1] - q[1] * t, z) for t, z, _ in rows for p, q in zip(P, N)]
    F = [(r * k + i, r * k + i + 1, (r + 1) * k + i + 1, (r + 1) * k + i) for r in range(len(rows) - 1) for i in range(k - 1)] + [tuple((len(rows) - 1) * k + i for i in range(k - 1))]; o = obj(name, V, F, None, True); uv = o.data.uv_layers.new(name='bake'); W, D = way.W, way.D
    for f in o.data.polygons:
        for l in f.loop_indices:
            v = o.data.loops[l].vertex_index; r, i = divmod(v, k)
            uv.data[l].uv = (.01 + .98 * (.5 + V[v][0] / W), .72 + .27 * (.5 + V[v][1] / D)) if len(f.vertices) > 4 else (.005 + .99 * (S[i] if not (i == 0 and f.index % (k - 1) == k - 2) else w.L) / w.L, .005 + .69 * rows[r][2])
    bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); top = [f for f in bm.faces if len(f.verts) > 4][0]; side = next(iter(bm.faces)); c = side.calc_center_median()
    if top.normal.z < 0: top.normal_flip()
    if side.normal.x * c.x + side.normal.y * c.y < 0: [f.normal_flip() for f in bm.faces if len(f.verts) == 4]
    bm.to_mesh(o.data); bm.free(); o.data.set_sharp_from_angle(angle=math.radians(40)); return o


def bake(high, low, size=(1024, 512), spp=48):
    im = bpy.data.images.new('baked-' + low.name, *size, float_buffer=True); m = bpy.data.materials.new('baked-' + low.name); m.use_nodes = True; N, L_ = m.node_tree.nodes, m.node_tree.links; t = N.new('ShaderNodeTexImage'); t.image = im; N.active = t; low.data.materials.append(m)
    s = K.C.scene; s.cycles.samples = spp; s.render.bake.use_selected_to_active, s.render.bake.cage_extrusion, s.render.bake.max_ray_distance, s.render.bake.margin = True, .012, .16, 6
    for o in bpy.data.objects: o.select_set(False)
    high.select_set(True); low.select_set(True); K.C.view_layer.objects.active = low; bpy.ops.object.bake(type='COMBINED')
    p = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); N.remove(p); e = N.new('ShaderNodeEmission'); L_.new(t.outputs[0], e.inputs[0]); L_.new(e.outputs[0], next(n for n in N if n.type == 'OUTPUT_MATERIAL').inputs[0]); return im


def tris(o):
    me = o.evaluated_get(K.C.evaluated_depsgraph_get()).to_mesh(); n = sum(len(p.vertices) - 2 for p in me.polygons); return n


def main(out, ppu=3, spp=48):
    K.reset(); M.light(); g = M.ground(); day, lab = M.paints(); pairs = []
    for name, d, H, mats, l in (('lecture', .373, .31, day, False), ('lab', .778, .56, lab, True)):
        a = A.hall(name, mats, .543, d, H, 'screen', l, 2); b = shell(A.Way(.543, d), H, name + '-shell'); im = bake(a, b); im.filepath_raw = out + '-%s.exr' % name; im.file_format = 'OPEN_EXR'; im.save(); print('  ', name, 'modelled', tris(a), 'triangles, shell', tris(b), flush=True); a.hide_render = b.hide_render = True; pairs.append((a, b))
    def put(o, x, y): q = o.copy(); q.hide_render = False; q.location = (x, y, 0); K.C.scene.collection.objects.link(q)
    for (a, b), x, y in ((pairs[0], -1.28, 3.2), (pairs[1], .42, 3.9), (pairs[0], -.95, 1.35), (pairs[1], .24, 1.9)): put(a, x, y); put(b, x + (.64 if y > 3 else .62), y)
    c = M.PLAN['cam']; M.camera(c['eye'], c['e'], 195, 128.9, 390, 200, float(ppu)); s = K.C.scene; s.cycles.samples = int(spp); s.render.filepath = out + '-far.exr'; bpy.ops.render.render(write_still=True)
    for o in list(K.C.scene.objects):
        if o.location.y > 1 and o.name not in ('key', 'ground'): o.hide_render = True
    (a, b), (e, f) = pairs; put(a, -.34, .2); put(b, .34, .2); M.camera((0, 1.45, 1.55), .62, 195, 130, 390, 260, float(ppu)); s.render.filepath = out + '-near.exr'; bpy.ops.render.render(write_still=True)


if __name__ == '__main__': main(*sys.argv[1:])
