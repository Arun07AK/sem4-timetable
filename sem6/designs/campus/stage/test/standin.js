// A body of capsules with Bruno's bones, used until the sculptor's rig arrives.
import { ellipsoid, capsule, tube } from '../shapes.js';
const B = (name, parent, pos) => ({ name, parent, pos });
const side = (s, n) => [
  B('ear' + n, 'head', [.055 * s, .985, -.02]), B('upperArm' + n, 'chest', [.115 * s, .52, 0]), B('forearm' + n, 'upperArm' + n, [.165 * s, .425, 0]), B('hand' + n, 'forearm' + n, [.2 * s, .335, .01]),
  B('thigh' + n, 'hips', [.062 * s, .28, 0]), B('shin' + n, 'thigh' + n, [.066 * s, .185, .006]), B('foot' + n, 'shin' + n, [.068 * s, .085, -.005]), B('toe' + n, 'foot' + n, [.07 * s, .03, .055])];
const list = [B('root', null, [0, 0, 0]), B('hips', 'root', [0, .3, 0]), B('spine', 'hips', [0, .36, 0]), B('chest', 'spine', [0, .45, 0]), B('neck', 'chest', [0, .55, 0]), B('head', 'neck', [0, .58, 0]), B('pack', 'chest', [0, .46, -.11]), ...side(1, 'L'), ...side(-1, 'R')];
export const bones = list.map(b => ({ name: b.name, parent: list.findIndex(x => x.name === b.parent), pos: b.pos })), id = n => bones.findIndex(b => b.name === n);

const parts = [
  ['hood', 'head', ellipsoid([0, .78, -.01], [.24, .22, .215], 40, 26)], ['ivory', 'head', ellipsoid([0, .775, .045], [.208, .195, .185], 40, 26)],
  ['tee', 'chest', capsule([0, .51, 0], [0, .345, 0], .1, .13)], ['shorts', 'hips', capsule([0, .31, 0], [0, .27, 0], .12, .12)], ['ivory', 'neck', capsule([0, .53, 0], [0, .6, 0], .055, .055)],
  ['gloss', 'head', ellipsoid([.087, .79, .222], [.021, .031, .01], 20, 12), 'eyeL'], ['gloss', 'head', ellipsoid([-.087, .79, .222], [.021, .031, .01], 20, 12), 'eyeR'], ['glint', 'head', ellipsoid([.081, .802, .232], [.0065, .0065, .003], 10, 8), 'eyeL'], ['glint', 'head', ellipsoid([-.093, .802, .232], [.0065, .0065, .003], 10, 8), 'eyeR'],
  ['lime', 'head', ellipsoid([.112, .737, .21], [.02, .02, .008], 16, 10)], ['lime', 'head', ellipsoid([-.112, .737, .21], [.02, .02, .008], 16, 10)],
  ['gloss', 'head', tube(Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - .5) * 2; return [a * .042, .728 + a * a * .018, .233 - a * a * .004]; }), .0075)],
  ['pack', 'pack', ellipsoid([0, .45, -.17], [.115, .125, .07], 24, 16, .6), 'pack'],
];
for (const [s, n] of [[1, 'L'], [-1, 'R']]) parts.push(
  ['ivory', 'ear' + n, ellipsoid([.045 * s, 1.03, -.02], [.066, .07, .062], 24, 16)], ['tee', 'upperArm' + n, capsule([.1 * s, .53, 0], [.145 * s, .465, 0], .045, .055)],
  ['ivory', 'upperArm' + n, capsule([.115 * s, .52, 0], [.165 * s, .425, 0], .034, .036)], ['ivory', 'forearm' + n, capsule([.165 * s, .425, 0], [.2 * s, .335, .01], .036, .036)], ['ivory', 'hand' + n, capsule([.2 * s, .335, .01], [.21 * s, .3, .014], .042, .036)],
  ['shorts', 'thigh' + n, capsule([.062 * s, .28, 0], [.066 * s, .2, .003], .066, .068)], ['ivory', 'thigh' + n, capsule([.062 * s, .25, 0], [.066 * s, .185, .006], .045, .045)], ['ivory', 'shin' + n, capsule([.066 * s, .185, .006], [.068 * s, .085, -.005], .045, .042)],
  ['shoe', 'foot' + n, ellipsoid([.07 * s, .068, .0], [.058, .06, .066], 24, 16, .8)], ['shoe', 'toe' + n, ellipsoid([.073 * s, .045, .06], [.06, .045, .07], 24, 14, .8)], ['sole', 'foot' + n, ellipsoid([.073 * s, .014, .03], [.064, .016, .112], 28, 10, .5)]);

export function standin() {
  const meshes = parts.map(([mat, bone, m, group]) => ({ ...m, name: group || mat, mat, group, joints: new Uint8Array(m.count * 4).map((_, i) => (i % 4 ? 0 : id(bone))), weights: new Uint8Array(m.count * 4).map((_, i) => (i % 4 ? 0 : 255)) }));
  return { bones, meshes, looks: {}, standin: true };
}
