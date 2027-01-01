"""Writes LIGHT.md and light.json from layout.py, so the numbers in them are always the ones the stills used."""
import json, math, os
import layout as L


def main():
    def three(v): return [round(v[0], 4), round(v[2], 4), round(-v[1], 4)]      # Blender (x, y, z) to three.js (x, z, -y)
    def frame(b): return [round(x, 4) for x in b]
    meas = {k: json.load(open('%s/light/%s.json' % (L.SCRATCH, k))) for k in ('terrace', 'morning') if os.path.exists('%s/light/%s.json' % (L.SCRATCH, k))}
    J = dict(unit='1 = Bruno, ground to top of hood', axes='Blender: X right, Y away, Z up. three.js: x, z, -y',
             camera=dict(position=[0, -L.D, L.H], looks_along=[0, 1, 0], lens_mm=L.LENS, distance_to_plane_y0=L.D, note='never tilted, framed by shift only'),
             planes=dict(ledge_front_y=L.LEDGE_FRONT, ledge_top_z=L.LEDGE_TOP, wall_y=L.WALL, floor_z=L.FLOOR), frames=dict(morning=frame(L.MORNING), terrace=frame(L.TERRACE), terrace_wide=frame(L.TERRACE_WIDE)))
    for n, s in (('morning', L.DAY), ('terrace', L.SUNSET)):
        J[n] = dict(**(dict(seen=L.SEEN, sky=dict(from_direction=s['sky'][0], least=s['sky'][1], most=s['sky'][2])) if 'sky' in s else {}), key_travels=[round(c, 4) for c in s['dir']], key_travels_three=three(s['dir']), key_color_linear=s['color'], key_strength=s['strength'], key_angle_degrees=s['angle'],
                    world_color_linear=s['world'], world_strength=s['world_strength'], three=dict(directional_intensity=s['strength'], ambient_intensity=round(s['world_strength'] * math.pi, 3)), measured=meas.get(n), places={k: v for k, v in L.PLACES[n].items()})
    json.dump(J, open(L.SCRATCH + '/light.json', 'w'), indent=1)
    import compose; tone = lambda n: v(getattr(compose, n))
    d, m = L.SUNSET, L.DAY; el = lambda s: math.degrees(math.asin(-s['dir'][2])); t = meas.get('terrace', {}); g = meas.get('morning', {})
    v = lambda c: '(%s)' % ', '.join('%g' % round(x, 4) for x in c)
    fovh = 2 * math.degrees(math.atan((L.TERRACE[2] - L.TERRACE[0]) / 2 / L.D))
    ball = lambda q: '\n'.join('| %s | %s | %s | %s |' % (k[5:], q[k]['upper_left'], q[k]['centre'], q[k]['lower_right']) for k in q if k.startswith('ball'))
    open(L.SCRATCH + '/LIGHT.md', 'w').write(f"""# Light, camera and floor plan for both scenes

Everything here is also in `light.json` beside this file, generated from `sem6/art/campus/world/layout.py`. If the two ever disagree with a picture, tell me and I fix the picture.

Units: **1 = Bruno**, ground to top of hood. Blender axes: X right, Y away from us, Z up. For three.js swap to `(x, z, -y)`.

## Camera (the same one for both scenes)
- Position **(0, {-L.D:g}, {L.H:g})**, looking straight along +Y. It is **never tilted**: framing is done by shifting the picture, like an architect's view camera. Lens {L.LENS:g} mm on a sensor of `85 * width / 9` mm (36 mm for the 3.8 wide terrace strip).
- So everything on the plane **y = 0** lands by plain scaling: `px = (x - x0) * ppu`, `py = (z1 - z) * ppu`, where `ppu` is pixels per Bruno.
- Strips (x0, z0, x1, z1): morning {v(L.MORNING)}, terrace {v(L.TERRACE)}, all the wall there is {v(L.TERRACE_WIDE)}. The first two are 3 to 1. Take any other window you like, the formula holds.
- three.js, for a window `[x0, z0, x1, z1]`:
```js
cam.position.set(0, {L.H:g}, {L.D:g}); cam.rotation.set(0, 0, 0)        // near 0.5, far 40
const n = cam.near / {L.D:g}
cam.projectionMatrix.makePerspective(x0*n, x1*n, (z1-{L.H:g})*n, (z0-{L.H:g})*n, cam.near, cam.far)
cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()     // and never call updateProjectionMatrix
```

## Colour
View transform **Standard**, look None, exposure 0, gamma 1: linear light, then plain sRGB. In three.js: `outputColorSpace = SRGBColorSpace`, `toneMapping = NoToneMapping`. Layers are straight alpha, meant to be laid over each other in ordinary sRGB, as a browser does.

## Sunset terrace
- **Key** travels along {v(d['dir'])}, in three.js {v(three(d['dir']))}. From the upper left, {el(d):.0f} degrees above the horizon. A point 0.1 in front of the wall throws its shadow {0.1 * d['dir'][0] / d['dir'][1]:.3f} right and {-0.1 * d['dir'][2] / d['dir'][1]:.3f} down.
- Colour (linear) {v(d['color'])}, Blender sun strength **{d['strength']:g}**, angular size **{d['angle']:g} degrees**: the edge of a shadow is as wide as {2 * math.tan(math.radians(d['angle'] / 2)):.3f} times the distance the light travelled. Small shoes near the ledge cast crisp shadows, the head a soft one.
- **Fill**: weak and warm, linear {v(d['world'])}, strength **{d['world_strength']:g}**. It is a sky, not an even glow: a side that looks towards {v(d['sky'][0])} gets {d['sky'][2]:g} times as much, the opposite side {d['sky'][1]:g} times. That is what makes a shaded side clearly darker than a lit one.
- three.js (r155 or later): `DirectionalLight` intensity = {d['strength']:g}; `AmbientLight` intensity = {d['world_strength'] * math.pi:.2f} with the world colour (a little less from below, more from the wall side, if you want the bounce).
- **Planes that catch shadows**: ledge front y = {L.LEDGE_FRONT:g}, ledge top z = {L.LEDGE_TOP:g} (from y = 0 to y = {L.WALL:g}, front edge rounded by 0.014), wall y = {L.WALL:g}. Bruno sits with his seat at z = 0 on the edge, x = {L.PLACES['terrace']['bruno'][0]:g}, his legs in front of y = 0.
- Paint: wall {L.WALL_PAINT}, ledge {L.LEDGE_PAINT}.

### What the page and the picture paint themselves
No picture of the wall is needed. Paint these, then lay the layers on top, `light` first:

| where | colour |
|---|---|
| wall, **the one shared colour** | **{L.SEEN['wall']}** |
| wall behind Bruno, from x = .5 to 1.9, strongest just above the ledge and gone before the top | {L.SEEN['wall_right']} |
| ledge top, from z = 0 to {compose.LIP:.3f} | {L.SEEN['ledge_top']} |
| its front edge, the last .012 | {L.SEEN['ledge_edge']} |
| ledge front, just below the edge, then at z = -.6 and lower | {L.SEEN['ledge_front'][0]}, then {L.SEEN['ledge_front'][1]} |
| a thin line where wall and ledge meet, if one is wanted | {L.SEEN['ledge_line']} |

- The layer **`light`** is the evening sun on the wall at the left: a gold glow, one bright beam, three clear bands of shade. It melts into the wall on all sides and belongs under everything else. It is marked like a shadow (`shadow: true`), because it may be kept small and its transparency must not be squeezed. It ends at z = 1.24. Where the page shows less wall than that, as on a laptop, fade it out at the top, or the beams are cut off in a line. The page does not load this layer: it draws the same light itself from the numbers in `compose.light()` (BARS, widths, strengths, slope), because squeezed as a web picture it showed faint stripes. Whoever changes those numbers tells the page.
- **`grain`** is one tile of fine plaster (`terrace/grain.webp`, 192 pixels, shown at **64 points**, transparent, carries no colour of its own). It goes over the painted wall and ledge and under every layer: full strength on the ledge, **about half on the wall** (AK's wall is smoother than the ledge too), fading to nothing before the wall meets the week.
- One rule does both, tested in a copy of the page on five screens. The shade behind Bruno is written a step darker here, because the same fade weakens it:
```css
#sunset::before {{ content: ''; position: absolute; inset: 0; --top: calc(var(--ledge) + .042 * var(--u));
  background: url(public/world/t-grain.webp) 50% 100% / 64px, linear-gradient(to right, #e4c2a100 calc(var(--mid) + .5 * var(--u)), #e4c2a1 calc(var(--mid) + 1.9 * var(--u))) 0 0 / 100% calc(100% - var(--top)) no-repeat;
  --fade: linear-gradient(to top, #000 var(--ledge), #0007 var(--top), #0007 calc(var(--top) + .4 * var(--u)), #0000); -webkit-mask: var(--fade); mask: var(--fade); }}
@media (min-width: 1000px) and (min-height: 560px) {{ .evening[data-name=light] {{ --fade: linear-gradient(#0000 calc(.205 * var(--u) + 20px), #000 calc(.47 * var(--u) + 20px)); -webkit-mask: var(--fade); mask: var(--fade); }} }}
```

| ball, as rendered | upper left | centre | lower right |
|---|---|---|---|
{ball(t)}

Picture: `light/chart-terrace.png`.

## Morning
- **Key** travels along {v(m['dir'])}, in three.js {v(three(m['dir']))}. From the upper left and front, {el(m):.0f} degrees up. Colour {v(m['color'])}, strength **{m['strength']:g}**, angular size **{m['angle']:g} degrees**: a big soft window.
- **Fill**: white world, strength **{m['world_strength']:g}** (`AmbientLight` {m['world_strength'] * math.pi:.2f}), plus the bounce of a white floor.
- Floor: **z = 0**, pure white, never visible itself. Only its shadow is kept, as a transparent layer, so the page can be any colour.

| ball, as rendered | upper left | centre | lower right |
|---|---|---|---|
{ball(g)}

Picture: `light/chart-morning.png`.

## Paint used for the balls
white #e6e6e6, ivory {L.IVORY}, charcoal {L.INK}, lime {L.LIME2}, orange {L.ORANGE}; all rough (0.6).

## Small cheats in the stills
- The building alone gets a white card from the front in the morning, strength 0.62. At sunset there is no card any more, only the sun and the sky.
- At sunset the small tree throws no shade on the building behind it, only on the wall: that shade made the fine lattice unreadable.
- The streaks of sun are not rendered but drawn by rule, at the slope of the sun and with the soft edge it would give. They only light the wall, never the things.
- The lime sun gives off a tenth of its own colour, so it stays the brightest thing in the morning.
- After rendering at sunset: where the cream is far too red to show, a little of the surplus goes into blue, so the brightest lobes turn nearly white and not yellow green. Bruno is eased down a little instead, his ivory multiplied by {tone('SKIN')}, his charcoal raised by up to {tone('INK')}. The shade on the wall leans slightly to gold.

## Where things stand (x, or x and y)
- Morning: campus around x = {L.fitted(L.PLACES['morning']['campus'][0], 0)[0]:.2f}, lime sun centre {v(L.fitted(*L.PLACES['morning']['sun'][:2]))} radius {L.PLACES['morning']['sun'][2] * L.MORNING_FIT[0]:.3f}, Bruno x = {L.PLACES['morning']['bruno'][0]:g}, figures start at x = {L.PLACES['morning']['numerals']['x0']:g}, {L.PLACES['morning']['numerals']['cap']:g} tall.
- Terrace: campus around x = {L.PLACES['terrace']['campus'][0]:g}, orange sun {v(L.PLACES['terrace']['sun'][:2])} radius {L.PLACES['terrace']['sun'][2]:g}, parked plane {v(L.PLACES['terrace']['plane'])}, backpack {v(L.PLACES['terrace']['pack'])}, Bruno x = {L.PLACES['terrace']['bruno'][0]:g}.
""")


if __name__ == '__main__': main()
