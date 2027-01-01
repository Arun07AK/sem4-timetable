"""One place for every number the two scenes share: camera, light, sizes, places.

Blender axes: X right, Y away from the viewer, Z up. 1 unit = Bruno, ground to top of hood.
The camera never tilts. It looks straight along +Y from (0, -D, H) and is *shifted*, like a
view camera, so anything on the plane y = 0 lands on the picture by plain scaling:
    px = (x - x0) * ppu      py = (z1 - z) * ppu
"""
import math, os

SCRATCH = os.environ.get('CAMPUS_WORLD', '/tmp/claude-0/s/037548727000/scratchpad/campus/world')

D, H, LENS = 9.0, 0.72, 85.0        # camera distance to y = 0, eye height, focal length in mm

# the phone strip (3 to 1) in scene units: x0, z0, x1, z1
MORNING = (-2.0, -0.24, 2.0, -0.24 + 4.0 / 3)
TERRACE = (-1.9, -0.385, 1.9, -0.385 + 3.8 / 3)
TERRACE_WIDE = (-5.0, -1.0, 5.0, 2.0)     # all the wall there is

LEDGE_FRONT, LEDGE_TOP, WALL, FLOOR = 0.0, 0.0, 0.55, 0.0


def unit(v):
    n = math.sqrt(sum(c * c for c in v)); return tuple(c / n for c in v)


# direction the light travels, colour (linear), strength (W/m2 of a Blender sun), angular size (degrees)
# Sunset: the wall paint is pale; the peach comes from paint times a neutral warm key times a warm fill.
SUNSET = dict(dir=unit((0.70, 0.58, -0.44)), color=(1.0, 1.0, 0.885), strength=2.22, angle=2.2,
              world=(1.0, 0.755, 0.54), world_strength=0.565)
DAY = dict(dir=unit((0.42, 0.66, -0.78)), color=(1.0, 0.985, 0.955), strength=1.75, angle=24.0,
           world=(1.0, 1.0, 1.0), world_strength=0.485)
WALL_PAINT = '#f9e8d7'

# where things stand
PLACES = dict(
    morning=dict(campus=(0.24, 0.0), hb=0.392, sun=(0.19, 0.49, 0.245), bruno=(1.18, 0.0),
                 numerals=dict(x0=-1.875, cap=0.62)),
    terrace=dict(campus=(-0.72, 0.0), hb=0.56, sun=(-0.76, 0.43, 0.345),
                 birds=[(-0.27, 0.62, 0.115, -8), (-0.085, 0.71, 0.13, 10)],
                 plane=(0.455, 0.15), pack=(0.77, 0.27), bruno=(1.23, 0.0)))

# the finished morning campus is laid down at this size, kept in place at this x on the ground
MORNING_FIT = (0.92, 0.97, 0.0)
fitted = lambda x, z, k=MORNING_FIT: (k[1] + (x - k[1]) * k[0], z * k[0])

# paint (sRGB hex)
INK, IVORY, LIME, LIME2 = '#2b2b2b', '#f3ece2', '#d8fb2c', '#b9dc10'
PEACH, ORANGE, PAGE = '#f3d3b0', '#d9601f', '#fdfdfd'
