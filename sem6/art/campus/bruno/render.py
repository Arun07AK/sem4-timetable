"""python render.py file.blend out.png --views front,side,back [--pose name] [--px 600] [--s 32] [--crop x,z,size] [--light morning|sunset]
Studio pictures in the same scale as the turnaround sheet: 510 pixels per Bruno at --px 600."""
import sys, os, argparse; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, math
from mathutils import Vector, Matrix, Euler

def area(name, loc, target, size, power, color=(1, 1, 1)):
    l = bpy.data.lights.new(name, 'AREA'); l.shape = 'DISK'; l.size = size; l.energy = power; l.color = color
    o = bpy.data.objects.new(name, l); bpy.context.scene.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o

def aim_lights(L, yaw):
    """The studio turns with the camera, as it does on the sheet."""
    for o in L:
        if 'at' not in o: o['at'] = list(o.location)
        v = Matrix.Rotation(math.radians(yaw), 3, 'Z') @ Vector(o['at']); o.location = v; o.rotation_euler = (Vector((0, 0, .5)) - v).to_track_quat('-Z', 'Y').to_euler()

def studio(light='morning', samples=32, floor=True, threads=3):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = samples; c.use_denoising = True; c.max_bounces = 6
    s.render.threads_mode = 'FIXED'; s.render.threads = threads; s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'
    s.render.film_transparent = True; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    w = bpy.data.worlds.new('W'); s.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']
    if light in ('day', 'terrace'):       # the two real lights, from the set builder's layout
        sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'world')); import layout as Q; q = Q.DAY if light == 'day' else Q.SUNSET
        bg.inputs[0].default_value = (*q['world'], 1); bg.inputs[1].default_value = q['world_strength']; l = bpy.data.lights.new('key', 'SUN'); o = bpy.data.objects.new('key', l); s.collection.objects.link(o)
        l.energy, l.color, l.angle = q['strength'], q['color'], math.radians(q['angle']); o.rotation_euler = Vector(q['dir']).to_track_quat('-Z', 'Y').to_euler(); L = [o]
    elif light == 'morning':
        bg.inputs[0].default_value = (1, .985, .965, 1); bg.inputs[1].default_value = .55
        L = [area('key', (-1.5, -2.7, 3.0), (0, 0, .6), 2.6, 64, (1, .985, .96)), area('fill', (2.6, -2.0, 1.0), (0, 0, .6), 2.6, 14, (1, .98, .97)), area('top', (0, .3, 3.4), (0, 0, .6), 3.0, 22, (1, .99, .98))]
    else:
        bg.inputs[0].default_value = (1, .80, .62, 1); bg.inputs[1].default_value = .55
        L = [area('key', (-2.2, -2.2, 2.2), (0, 0, .6), .45, 95, (1, .80, .58))]
    if floor:
        bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, 0)); f = bpy.context.object; f.name = 'floor'; f.is_shadow_catcher = True
        m = bpy.data.materials.new('floor'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.95, .95, .95, 1); f.data.materials.append(m)
    return L

def camera(yaw, px, centre=(0, 0, .5490), span=600/510, pitch=2.0, ortho=True):
    """Yaw 0 looks at his face, 90 at his left side. span = height of the frame in Bruno units."""
    s = bpy.context.scene; cd = bpy.data.cameras.new('cam'); o = bpy.data.objects.new('cam', cd); s.collection.objects.link(o); s.camera = o
    y, p = math.radians(yaw), math.radians(pitch); d = Vector((math.sin(y)*math.cos(p), -math.cos(y)*math.cos(p), math.sin(p)))
    if ortho: cd.type = 'ORTHO'; cd.ortho_scale = span; o.location = Vector(centre) + d*6
    else: cd.lens = 85; cd.sensor_width = 36; o.location = Vector(centre) + d*(span*85/36)
    o.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); s.render.resolution_x = s.render.resolution_y = px; s.render.resolution_percentage = 100; return o

def shot(path):
    bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True)

def over(path, bg=(253, 253, 253)):
    from PIL import Image
    i = Image.open(path).convert('RGBA'); b = Image.new('RGBA', i.size, bg + (255,)); b.alpha_composite(i); return b.convert('RGB')

BG = dict(morning=(253, 253, 253), sunset=(243, 211, 176), day=(253, 253, 253), terrace=(243, 211, 176))
VIEWS = dict(front=0, side=90, back=180, q=35, q2=-35, left=60, right=-90)
def main():
    ap = argparse.ArgumentParser(); ap.add_argument('blend'); ap.add_argument('out'); ap.add_argument('--views', default='front,side,back'); ap.add_argument('--px', type=int, default=600); ap.add_argument('--s', type=int, default=24)
    ap.add_argument('--crop', default=''); ap.add_argument('--light', default='morning'); ap.add_argument('--pose', default=''); ap.add_argument('--hide', default=''); ap.add_argument('--morph', default=''); ap.add_argument('--clay', action='store_true'); ap.add_argument('--nofloor', action='store_true'); ap.add_argument('--pitch', type=float, default=1.5); ap.add_argument('--cols', type=int, default=0)
    a = ap.parse_args(); bpy.ops.wm.open_mainfile(filepath=os.path.abspath(a.blend)); studio(a.light, a.s, not a.nofloor)
    for h in filter(None, (a.hide + ('' if 'straps' in a.hide.split(',') else ',strapsDown')).split(',')):
        if h in bpy.data.objects: bpy.data.objects[h].hide_render = True
    rig = bpy.data.objects['BrunoRig']; from PIL import Image; ims = []
    poses = a.pose.split(','); lights = [o for o in bpy.data.objects if o.type == 'LIGHT']
    for pose in poses:
        if pose:
            import poses as PS; PS.apply(rig, pose)
        for m in filter(None, a.morph.split(',')):
            k, v = m.split('=')
            for o in bpy.data.objects:
                if o.type == 'MESH' and o.data.shape_keys and k in o.data.shape_keys.key_blocks and ('.' not in k): o.data.shape_keys.key_blocks[k].value = float(v)
        for v in a.views.split(','):
            kw = {}
            if a.crop:
                x, z, sp = map(float, a.crop.split(',')); y = math.radians(VIEWS.get(v, 0) if not v.lstrip('-').isdigit() else float(v)); kw = dict(centre=(x*math.cos(y), x*math.sin(y), z), span=sp)
            if a.light == 'morning': aim_lights(lights, VIEWS[v] if v in VIEWS else float(v))
            camera(VIEWS[v] if v in VIEWS else float(v), a.px, pitch=a.pitch, **kw); t = a.out + '.tmp.png'; shot(t); ims.append(over(t, (253, 253, 253) if a.light == 'morning' else (243, 211, 176))); os.remove(t)
    c = a.cols or len(ims); r = -(-len(ims)//c); W, H = ims[0].size; S = Image.new('RGB', (W*c, H*r), (253, 253, 253))
    for i, im in enumerate(ims): S.paste(im, ((i % c)*W, (i//c)*H))
    S.save(a.out)
if __name__ == '__main__': main()
