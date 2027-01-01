"""the sunscreen, five ways, same light"""
import kit as K, layout as L, scenes, building
K.reset(); K.sun(L.SUNSET); rec = scenes.terrace_wall(); cream = '#fbf1e4'
import numpy as np
out = []
for k in ('grid', 'weave', 'tall', 'basket', 'beat'):
    o = building.campus(scenes.concrete(cream, '#c3a88e', cream, 'T'), -.72 - .28, .56, .33, .20, screen=k); a = K.render(L.SCRATCH + '/tmp/sc.exr', (-.95, .10, .15, .62), 620, 48); o.hide_render = True; out.append(np.clip(K.enc(a[..., :3]), 0, 1))
out.append(np.ones_like(out[0])); K.save(L.SCRATCH + '/tmp/screens.png', np.vstack([np.hstack(out[i:i + 2]) for i in (0, 2, 4)]))
