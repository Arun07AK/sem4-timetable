// The two lights of the day, fitted to the set builder's own chart of balls so that live and still agree.
// skin: a last touch on skin alone. Cool morning light would otherwise leave it a little pink; the evening needs none.
// col: strength of the key on paint. sky: what comes from everywhere else, and how it changes upwards, towards us and to the right.
import { V } from './math.js';
export const SUNSET = { dir: V.norm([-.686, .468, .557]), col: [.75, .795, .805], soft: .033, sky: { base: [.58, .44, .36], up: [.10, .07, .055], front: [.06, .045, .035], side: [-.08, -.058, -.046], air: [.043, .027, .018] } };
export const DAY = { dir: V.norm([-.42, .78, .66]), col: [.557, .549, .532], soft: .22, sky: { base: [.585, .578, .565], up: [-.10, -.097, -.094], front: [.01, .01, .01], side: [-.02, -.02, -.02], skin: [.970, .995, 1] } };
// centre and reach: what the shadow has to cover.
export const light = (L, centre, reach, deep = 3.4) => ({ gain: 1, key: { dir: L.dir, col: L.col, soft: L.soft, least: .005, centre, reach, deep }, sky: L.sky });
