"""Bruno for the saved picture: on his way, seen from behind at three quarters, one hand on the strap, looking along the week so that his smile
shows. He appears once in the picture, small, so this is one still and not a scene. Model, poses and light come from art/campus/bruno.

  python prints/campus/bruno.py <hero.blend> [out.webp] [samples]      run with a Python that has bpy, then writes bruno.js next to the picture"""
import os, sys; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../../art/campus/bruno')); sys.dont_write_bytecode = True
import bpy, numpy as np, tempfile, render as R, poses as PS
from poses import Pose, eul, A

YAW, PX, HIGH = 228, 720, 340  # HIGH: his height in the file. The largest picture draws him 246 pixels tall

def on_his_way():
    """A calm step: left heel just down in front, right toe about to leave, the left arm swinging back against the legs."""
    p = Pose(); p.t['hips'] = A([.006, 0, -.014]); p.turn('hips', lean=3, turn=-7).turn('spine', lean=2, turn=4).turn('chest', lean=2, turn=9, tilt=-1); p.face('head', eul(-4, 1, -56))
    p.sole('L', .066, -.097, yaw=5, pitch=0); p.sole('R', -.066, .12, yaw=7, pitch=34)
    p.aim('L', (.232, .085, .392), (.12, .30, -1), (-1, 0, -.1), elbow=(.3, 1, .1)); p.aim('R', (-.128, -.178, .475), (.35, -.15, 1), (.2, 1, 0), elbow=(-.9, .2, -.7))
    return p

def on_white(samples):
    """The morning, set for a white page: less fill, so that face and shoes keep a clear edge, and a cool strip a little inside the edge of the hood,
    so that it looks round while its outline stays dark. A bright rim on the very edge would eat the outline."""
    for o in R.studio('morning', samples, False): bpy.data.objects.remove(o)
    bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = .42; at = (0, 0, .6)
    return [R.area('key', (-2.1, -2.2, 2.9), at, 1.7, 62, (1, .985, .96)), R.area('fill', (2.6, -2.0, 1.0), at, 2.6, 7, (1, .98, .97)),
            R.area('top', (0, .3, 3.4), at, 3.0, 20, (1, .99, .98)), R.area('strip', (-2.6, -.2, 1.9), (0, 0, .85), .9, 26, (.93, .97, 1))]

if __name__ == '__main__':
    blend = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, 'art/bruno.webp'); samples = int(sys.argv[3]) if len(sys.argv) > 3 else 64
    bpy.ops.wm.open_mainfile(filepath=blend); lights = on_white(samples)
    if 'strapsDown' in bpy.data.objects: bpy.data.objects['strapsDown'].hide_render = True
    PS.apply(bpy.data.objects['BrunoRig'], 'on his way', on_his_way()); R.aim_lights(lights, YAW); R.camera(YAW, PX, centre=(0, 0, .52), span=1.45, pitch=5)
    png = os.path.join(tempfile.mkdtemp(), 'bruno.png'); R.shot(png)
    from PIL import Image
    a = Image.open(png).convert('RGBA'); ys, xs = np.where(np.array(a)[..., 3] > 6); a = a.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    a = a.convert('RGBa').resize((round(a.width * HIGH / a.height), HIGH), Image.LANCZOS).convert('RGBA'); a.save(out, quality=92, alpha_quality=100, method=6)
    open(os.path.join(os.path.dirname(out), '..', 'bruno.js'), 'w').write(f'// Made by bruno.py: how wide he is for his height.\nexport default {{ ratio: {a.width / a.height:.4f} }};\n'); print(a.size)
