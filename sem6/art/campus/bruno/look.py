"""python look.py out.png --level hero --px 480 --s 10 [--ao] [--only head,tee] [--ref SHEET] shot shot ...
Builds in memory and takes every picture in one go. A shot is view:x,z,size[:pose][:morph=1,morph=.5]  (view is a name or degrees)."""
import sys, os, argparse, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from PIL import Image
import build, rig as R, render, poses
ap = argparse.ArgumentParser(); ap.add_argument('out'); ap.add_argument('shots', nargs='+'); ap.add_argument('--level', default='hero'); ap.add_argument('--px', type=int, default=480); ap.add_argument('--s', type=int, default=10)
ap.add_argument('--ao', action='store_true'); ap.add_argument('--only', default=''); ap.add_argument('--hide', default=''); ap.add_argument('--light', default='morning'); ap.add_argument('--pitch', type=float, default=3.0); ap.add_argument('--cols', type=int, default=0); ap.add_argument('--clay', action='store_true'); ap.add_argument('--ref', default=''); ap.add_argument('--blend', default='')
a = ap.parse_args(); bpy.ops.wm.read_factory_settings(use_empty=True)
if a.blend: bpy.ops.wm.open_mainfile(filepath=os.path.abspath(a.blend)); rig = bpy.data.objects['BrunoRig']; names = [o.name for o in rig.children]
else:
    P = build.parts(build.LEVEL[a.level]); only = [x for x in a.only.split(',') if x]; P = [p for p in P if not only or p.name in only]
    rig = R.armature(); ao = build.occlusion(P) if a.ao else {}; names = [p.name for p in P]
    for p in P: R.to_object(p, rig, ao.get(p.name))
    R.dress(a.level, a.ao)
hide = [x for x in a.hide.split(',') if x]; hide += [] if 'bag' in hide else ['strapsDown']
for n in names: bpy.data.objects[n].hide_render = n in hide
if a.clay:
    m = bpy.data.materials.new('clay'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.55, .53, .50, 1); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .5; bpy.context.view_layer.material_override = m
render.studio(a.light, a.s, True); floor = bpy.data.objects['floor']
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 1, poses.LEDGE - 1)); block = bpy.context.object; block.scale = (4, 2, 2); q = bpy.data.materials.new('block'); q.use_nodes = True; q.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*R.lin('#e9cfae'), 1); q.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .9; block.data.materials.append(q)
L = [o for o in bpy.data.objects if o.type == 'LIGHT']; ims = []; refs = []
for sh in a.shots:
    b = (sh.split(':') + ['', '', ''])[:4]; yaw = render.VIEWS[b[0]] if b[0] in render.VIEWS else float(b[0]); x, z, sp = map(float, (b[1] or '0,.549,1.17647').split(','))
    poses.apply(rig, b[2] or 'rest'); seated = b[2] in ('sit', 'swing'); floor.hide_render = seated or b[2].startswith('@'); block.hide_render = not seated
    for q in filter(None, b[3].split(',')):
        k, v = q.split('=')
        for o in rig.children:
            if o.data.shape_keys and k in o.data.shape_keys.key_blocks: o.data.shape_keys.key_blocks[k].value = float(v)
    if a.light == 'morning': render.aim_lights(L, yaw)
    y = math.radians(yaw); render.camera(yaw, a.px, centre=(x*math.cos(y), x*math.sin(y), z), span=sp, pitch=a.pitch); t = a.out + '.tmp.png'; render.shot(t); ims.append(render.over(t, render.BG[a.light])); os.remove(t)
    if a.ref:
        cx = {0: 425.5, 90: 896, 180: 1379}.get(yaw)
        if cx is None: refs.append(Image.new('RGB', (a.px, a.px), 'white')); continue
        A_ = Image.open(a.ref).convert('RGB'); k = A_.size[0]/1800; X, Y, h = cx + x*510, 580 - z*510, sp*255; refs.append(A_.transform((a.px, a.px), Image.AFFINE, (2*h*k/a.px, 0, (X-h)*k, 0, 2*h*k/a.px, (Y-h)*k), Image.BICUBIC))
c = a.cols or len(ims); rows = [refs[i:i+c] for i in range(0, len(refs), c)] + [ims[i:i+c] for i in range(0, len(ims), c)]
S = Image.new('RGB', (a.px*c, a.px*len(rows)), (253, 253, 253))
for j, r in enumerate(rows):
    for i, im in enumerate(r): S.paste(im, (i*a.px, j*a.px))
S.save(a.out)
