// The two lights of the day, fitted to the set builder's own chart of balls so that live and still agree.
// col: strength of the key on paint. sky: what comes from everywhere else, and how it changes upwards, towards us and to the right.
import { V } from './math.js';
export const SUNSET = { dir: V.norm([-.70, .44, .58]), col: [.665, .61, .60], soft: .075, sky: { base: [.63, .50, .385], up: [.02, .01, 0], front: [0, 0, 0], side: [.09, .07, .05] } };
export const DAY = { dir: V.norm([-.42, .78, .66]), col: [.557, .549, .532], soft: .42, sky: { base: [.62, .612, .60], up: [-.17, -.165, -.16], front: [.07, .07, .07], side: [-.03, -.03, -.03] } };
// centre and reach: what the shadow has to cover.
export const light = (L, centre, reach, deep = 3.4) => ({ gain: 1, key: { dir: L.dir, col: L.col, soft: L.soft, least: .005, centre, reach, deep }, sky: L.sky });
