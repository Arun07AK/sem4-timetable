"""The paper plane as a model for the live stage: plane.glb, in Bruno units, nose towards -Y here (+Z in the file), lime below.
`week` UVs on the two wing tops, baked light (corners and folds darker) as vertex colours."""
import bpy
import numpy as np
import kit as K, layout as L, plane
from kit import mat

K.reset(); o = plane.build([mat('ivory', L.IVORY, .82), mat('lime', L.LIME2, .80)], name='plane')
s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 96; s.world = s.world or bpy.data.worlds.new('w'); s.world.light_settings.distance = .25
me = o.data; a = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER'); me.color_attributes.active_color = a
bpy.context.view_layer.objects.active = o; o.select_set(True); s.render.bake.target = 'VERTEX_COLORS'
bpy.ops.object.bake(type='AO')
c = np.empty(len(a.data) * 4, np.float32); a.data.foreach_get('color', c); c = c.reshape(-1, 4); v = np.clip(.45 + .62 * c[:, :3], 0, 1); c[:, :3] = v; c[:, 3] = 1; a.data.foreach_set('color', c.ravel())
print('light', float(v.min()), float(v.mean()))
f = L.SCRATCH + '/plane.glb'
bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_tangents=False)
import os; print(f, os.path.getsize(f), len(me.polygons), 'faces')
