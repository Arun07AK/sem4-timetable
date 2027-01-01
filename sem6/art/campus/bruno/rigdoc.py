"""python rigdoc.py RIG.md   Writes the rig's manual from the same numbers the builder uses."""
import sys, numpy as np, rig as R, poses
T = '''# Bruno's rig

Units: 1 = ground to the top of the hood. In Blender Z is up and he faces -Y; in the .glb Y is up and he faces +Z. `L` is **his own** left: +X in both.
Rest pose: standing as on AK's turnaround, soles on 0, arms hanging about 30 degrees out, elbows a touch bent, mittens relaxed.
Everything below holds for every version. Names never change.

## Files
| File | For |
|---|---|
| `v3.blend`, `v3.glb` | the live body, packed by `stage/pack.mjs` into `bruno.bin` |
| `v3-small.glb` | the same body with a third of the triangles, packed the same way into `bruno-small.bin`. Same bones, parts, shapes and colours. `bruno.wear(model)` changes from one to the other between two drawings |
| `v3-hero.blend` | the dense body with fabric, for stills in Cycles. Pose it with the `poses.py` beside the builder |
| `poses.json` | the test poses as numbers, in .glb axes, with the shape values. How to read it is written inside the file |

## Bones
Rest positions (x, y, z in Blender axes).

| Bone | Parent | Head | Tail |
|---|---|---|---|
%s

### Turning them
Two ways, pick one.
1. **Character axes** (what `poses.py` and `poses.json` use, bone roll never matters): x = his left, -y = forward, z = up. Lean forward = +x turn. Tilt toward his left = +y. Turn his face toward his left = +z. In the .glb: lean = +X, turn left = +Y, tilt to his left = -Z.
2. **Bone axes**: `root, hips, spine, chest, neck, head, ears, pack, look` point straight up with no roll, so in the .glb their own axes are the model's axes (X his left, Y up, Z front). Limb bones have **Y along the bone** and **X as the hinge**, the same sign on both sides:

| Joint | Bend | Sign | Sensible range |
|---|---|---|---|
| thigh | X | minus lifts the knee forward | -115 to +35 |
| shin | X | plus folds the knee | 0 to +130 |
| foot | X | minus lifts the toes | -35 to +40 |
| toe | X | minus bends the toes up (heel lifts) | -45 to +10 |
| upperArm | X swings forward (minus) and back; Z lifts sideways (L plus, R minus); Y twists | | lift up to 115, forward -120, twist +-60 |
| forearm | X | minus brings the forearm forward | -125 to 0 |
| hand | X curls toward back of hand (plus) | | -70 to +80, sideways (Z) +-25 |
| spine, chest | X | plus leans forward | +-25 each, turn (Y) +-20 each |
| neck, head | X nod, Y turn, Z tilt | | head: nod +-25, turn +-50, tilt +-25; neck half of that |
| earL, earR | X, Z | | +-14, this is the late wobble |
| lookL, lookR | see Eyes | | |

### Lengths
Arms and thighs are now right at **scale 1** for everything: the hanging hand reaches just below the hem of the shirt, and the palms reach the wall when he sits. Please take out every older stretch. Only the shin still stretches, and only when he sits on the edge: 1.6 (up to 1.7). In the crouch and on the plane up to 1.3.
`hips`, `spine`, `chest` can also move. A breath is `chest` up by .004.
A hand that hangs: at rest the palm faces the body. Turn it about 40 degrees round its own length, so that the thumb comes forward and a little in. That is how AK draws it.

### Sitting on the edge
He slouches: the chest comes down .075 (`spine` down .038, `chest` down .037). Hips upright (lean 0 to 2 back), spine 1 and chest 3 degrees forward, thighs level (86 degrees from hanging), shin 1.6. Hip joint .066 above the wall top and .058 behind its edge. The feet hang with the toes about 28 degrees down. With the thighs sloping down over the edge the knees come through the hem.

### A hand on the strap
With the shape `hold` (on the arm) and `tug` (on the strap) both at 1, seen from the **chest** at rest, .glb axes, his left. Flip x for the right.

| | |
|---|---|
| wrist joint | `[.1446, .4337, .1366]` |
| fingers point | `[-.85, .45, .2]` |
| palm faces | `[-.25, -.1, -1]` |
| elbow points | `[.9, -.9, -.3]` |
| middle of the strap there | `[.1201, .4582, .0906]`, outward `[.533, .179, .827]`, along `[.235, -.972, -.026]` |

In Python: `p.hold('R')` from `poses.py` does all of this, call it last. `hold` may have any value on the way. `tugL`, `tugR`: the strap gives .013 forward and .008 down at the hand. Raise it with the pull, let it go a little late.
On the way from `hold` or 0 to `open` pass quickly between .25 and .75: there the fingers are short points.

## Shapes that follow the thighs
The shorts have six shapes for each thigh. Five of them follow the direction of the thigh alone: `step` (about 40 degrees forward), `sit` (knee straight out in front), `wide` (out to the side), `across` (in front of the other leg), `deep` (knee up high and a bit out). The sixth, `fold`, is for a low crouch, see below. A thigh that swings back needs none: the cloth follows the bone there, and the table below knows that direction and keeps the others quiet. Each shape is exactly right when the thigh points its way, and slides evenly to the others. The live body does all of this by itself (`bruno.js`); for a seat set `bruno.lap = 1`.

```js
// d: unit vector from hip joint to knee, seen from the hips bone, in .glb axes (x his left, y up, z front). For the right leg flip the sign of d.x.
const W = %s;
const K = %s;
function legShapes(d) {
  const a = W.map(w => Math.acos(Math.min(1, Math.max(-1, w[0]*d[0] + w[1]*d[1] + w[2]*d[2])))); a.push(1);
  return K.map(k => Math.min(1, Math.max(0, k.reduce((s, v, i) => s + v*a[i], 0))));   // [step, sit, wide, across, deep]
}
```
Set them as `stepL sitL wideL acrossL deepL` (and `...R`) on `shorts`, and `deepL deepR` on `tee`. The shirt's own `sit` (hem over the lap, two soft folds at the waist) takes one value for both legs: with u = min(1, .25 * step + sit + deep) for each leg, `sit = max(average of the two u, .75 * the larger u)`. In Python the same thing is `poses.leg_shapes`, same name and same input as before. `legs` has no shapes any more.
Standing, all of them are 0.

**A low crouch.** With the thigh level and the shin folded back under it, the trouser leg hangs straight down over the knee. That is `foldL`, `foldR`. It takes over from the others: with d as above, c = d . (unit vector from knee to ankle, same frame), and ramp(x, a, b) a smooth 0 to 1:
`f = ramp(-c, .03, .36) * ramp(d.z, .78, .93)`, then `fold = f * min(1, step + sit + wide + deep)`, and `step, sit, wide, deep` are multiplied by `1 - f`. `across` stays as it is. On the seat (`lap`) f is 0. `poses.leg_shapes(thigh, shin)` and `bruno.js` do this by themselves.

## Eyes
`lookL` and `lookR` turn around a point behind the face, so the eye slides along the dome. One degree moves the eye .005. Turn both by the same angle. Keep within **+-9 degrees sideways** and **+-9 up or down**: inside that the eye stays within .002 of the surface. A natural glance is 3 to 6 degrees. Beyond about 12 sideways the outer eye starts to sink or float.
In the live body the same thing is `face.lookX`, `face.lookY` in radians: at most **.17**. When the head is turned more than 35 degrees away from us, keep it under .10 towards the far side: the eye stays on the face, but its edge shows against the background.

## Morphs
| Mesh | Morphs | Note |
|---|---|---|
| `eyeL`, `eyeR` | `blinkL`, `blinkR` | glossy oval (0) to the happy upward arch (1). In the live body `face.blink` does the whole way: first the lid comes down, then the eye closes into the arch |
| `eyeL`, `eyeR` | `lidL`, `lidR` | the soft upper lid, 0 open to 1 half closed. Up to about .4 looks calm; from .6 on he looks sly, so only pass through there |
| `eyeL`, `eyeR` | `wide` | both eyes a little larger, for a small surprise. Together with `oh` |
| `mouth` | `smile`, `unsure`, `oh` | wider and deeper; flat; small round mouth. In the live body `face.smile` runs evenly from -.3 (flat) over 0 to 1, and `oh` is either a line or round, hardly ever between |
| `cheeks` | `smile` | cheeks lift a little, drive with the same value as the mouth |
| `armL`, `armR` | `point`, `open`, `flat`, `hold` | 0 is the relaxed mitten. Use one at a time, or blend two while changing |
| `straps` | `tugL`, `tugR` | the strap gives where the hand pulls |
| `shorts` | `step`, `sit`, `wide`, `across`, `deep`, `fold`, each `L` and `R` | see above |
| `tee` | `sit`, `deepL`, `deepR` | hem over the lap with two folds at the waist; hem riding over one high knee |

## Meshes and materials
| Mesh | Materials | Skinned to |
|---|---|---|
| `hood`, `face`, `cheeks`, `mouth` | hood; ivory; lime; gloss | head |
| `eyeL`, `eyeR` | gloss, glint | lookL, lookR |
| `ears` | ivory | earL, earR |
| `tee` | tee | hips, spine, chest, upper arms |
| `shorts` | shorts | hips, thighs |
| `legs` | ivory, sock | thighs, shins, feet |
| `armL`, `armR` | ivory | upper arm, forearm, hand |
| `shoeL`, `shoeR` | shoe, sole | foot, toe |
| `pack` | pack, metal | pack |
| `straps` | pack, buckle | chest, upper arms, pack. Hide together with `pack` |
| `strapsDown` | pack, buckle | pack. The straps hanging loose. Show it **instead of** `straps` when the bag is off his back, hide it otherwise |

Base colour sits on the material (linear factors, no pictures). `COLOR_0` is baked light: occlusion plus the colour of what is near (lime under his chin), multiply it in. Colours in sRGB:

%s
'''
def write(path):
    b = '\n'.join('| `%s` | %s | %.3f, %.3f, %.3f | %.3f, %.3f, %.3f |' % (n, p or '', *h, *t) for n, (p, h, t, z) in R.SK.items())
    W, K = poses._ways(); g = lambda M: '[' + ', '.join('[' + ', '.join('%.4f' % v for v in r) + ']' for r in M) + ']'; W = W[:, [0, 2, 1]]*np.array([1, 1, -1])
    m = '\n'.join('- `%s` %s, roughness %.2f' % (n, h, r) for n, (h, r, *_) in R.MAT.items()); open(path, 'w').write(T % (b, g(W), g(K[1:-1]), m))
if __name__ == '__main__': write(sys.argv[1]); poses.export(sys.argv[1].replace('RIG.md', 'poses.json'))
