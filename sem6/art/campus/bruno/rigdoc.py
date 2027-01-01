"""python rigdoc.py RIG.md   Writes the rig's manual from the same numbers the builder uses."""
import sys, numpy as np, rig as R, poses
T = '''# Bruno's rig

Units: 1 = ground to the top of the hood. In Blender Z is up and he faces -Y; in the .glb Y is up and he faces +Z. `L` is **his own** left: +X in both.
Rest pose: standing as on AK's turnaround, soles on 0, arms hanging about 30 degrees out, elbows a touch bent, mittens relaxed.
Everything below holds for every version. Names never change.

## Files
| File | For |
|---|---|
| `vN.blend`, `vN.glb` | phone mesh (the "live" level) |
| `vN-web.glb` | the lighter copy for the web stage, same bones, names, morphs |
| `vN-hero.blend` | dense mesh with fabric, for Cycles stills |
| `poses.json` | the seven test poses as numbers, in .glb axes, with the shape values. How to read it is written inside the file |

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

### Longer legs and arms when he acts
AK's acting drawings have longer legs than the standing one. Bones stretch cleanly, either by **moving the child bone along its parent** or by scaling along the bone. Thigh and shin up to 1.5, arms up to 1.5. Past that, or with the shin twisted more than about 30 degrees against the thigh, the ankle starts to look wrung.
`hips`, `spine`, `chest` can also move. A breath is `chest` up by .004.

### Sitting, as on sheet 05
He slouches: the chest comes down about .075 (`spine` down .038, `chest` down .037). That is why the palms reach the top of the wall without long arms. The hips sit .064 above the wall (hip joint to wall top) and about .058 behind its edge. The feet hang with the toes about 28 degrees down.

## Shapes that follow the thighs
Shorts, legs and shirt have three shapes of their own for each thigh: `sit` (knee straight out in front), `wide` (leg out to the side), `deep` (knee up high and a bit out, as in the crouch). Without them the trouser hem folds and the knee comes through. Each one is exactly right when the thigh points its way, and slides evenly to the others. Work the three values out from where the thigh points, the same way for every pose:

```js
// d: unit vector from hip joint to knee, seen from the hips bone, in .glb axes (x his left, y up, z front). For the right leg flip the sign of d.x.
const W = %s;
const K = %s;
function legShapes(d) {
  const a = W.map(w => Math.acos(Math.min(1, Math.max(-1, w[0]*d[0] + w[1]*d[1] + w[2]*d[2])))); a.push(1);
  return K.map(k => Math.min(1, Math.max(0, k.reduce((s, v, i) => s + v*a[i], 0))));   // [sit, wide, deep]
}
```
Set `sitL wideL deepL` (and `...R`) on `shorts` and `legs`, `deepL deepR` on `tee`. The shirt's own `sit` (hem over the lap, two soft folds at the waist) takes one value for both legs: with u = min(1, sit + deep) for each leg, `sit = max(average of the two u, .75 * the larger u)`. In Python the same thing is `poses.leg_shapes`.
Standing, all of them are 0.

## Eyes
`lookL` and `lookR` turn around a point behind the face, so the eye slides along the dome. One degree moves the eye .005. Turn both by the same angle. Keep within **+-9 degrees sideways** and **+-9 up or down**: inside that the eye stays within .002 of the surface. A natural glance is 3 to 6 degrees. Beyond about 12 sideways the outer eye starts to sink or float.

## Morphs
| Mesh | Morphs | Note |
|---|---|---|
| `eyeL`, `eyeR` | `blinkL`, `blinkR` | glossy oval (0) to the happy upward arch (1); the glint sinks away by about .4. For a plain blink go 0, 1, 0: quick down, softer up |
| `mouth` | `smile`, `oh` | wider and deeper; small round open mouth |
| `cheeks` | `smile` | cheeks lift a little, drive with the same value as the mouth |
| `armL`, `armR` | `point`, `open`, `flat` | 0 is the relaxed mitten. Use one at a time, or blend two while changing |
| `shorts`, `legs` | `sitL`, `sitR`, `wideL`, `wideR`, `deepL`, `deepR` | trouser legs and knees follow each thigh, see above |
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
