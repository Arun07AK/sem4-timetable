// The sky over Patiala. Where the sun is, and what colour that makes a white wall.
const RAD = Math.PI / 180;
const LAT = 30.34 * RAD, LON = 76.39;

// Altitude above the horizon and azimuth east (+) or west (-) of south, in radians.
// Good to a few hundredths of a degree, which is far finer than a shadow's edge.
export function sunAt(t) {
  const d = t / 864e5 - 10957.5; // days since noon, 1 January 2000
  const g = (357.529 + 0.98560028 * d) * RAD;
  const q = 280.459 + 0.98564736 * d;
  const l = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const e = (23.439 - 0.00000036 * d) * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l));
  const dec = Math.asin(Math.sin(e) * Math.sin(l));
  const sidereal = (280.46062 + 360.98564737 * d + LON) * RAD;
  const h = sidereal - ra; // hour angle
  const alt = Math.asin(Math.sin(LAT) * Math.sin(dec) + Math.cos(LAT) * Math.cos(dec) * Math.cos(h));
  const west = Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(LAT) - Math.tan(dec) * Math.cos(LAT));
  return { alt, az: -west };
}

// What that sun does to the wall, by its height above the horizon in degrees: the direct light, the cool of the
// room near the window, and the far corner. Linear light. Found by eye, then checked: on the wall as drawn, dark
// lettering keeps 4.5 to 1 in the shade and the sunlight keeps 3 to 1 against it.
const DAY = [
  //  alt   direct              near window          far corner
  [-9, [.120, .150, .225], [.0125, .0165, .028], [.007, .009, .016]],
  [-5, [.190, .204, .280], [.034, .044, .070], [.020, .026, .043]],
  [-1.2, [.480, .440, .470], [.088, .106, .145], [.060, .072, .100]],
  [.4, [.690, .440, .285], [.100, .114, .142], [.082, .093, .116]],
  [.8, [.800, .560, .330], [.205, .240, .282], [.198, .232, .274]],
  [6, [.840, .640, .395], [.222, .264, .308], [.206, .244, .286]],
  [15, [.840, .690, .480], [.236, .284, .330], [.210, .254, .296]],
  [30, [.825, .715, .540], [.246, .295, .342], [.212, .256, .300]],
  [60, [.790, .720, .600], [.256, .302, .344], [.218, .260, .298]],
];
const MOON = [[.160, .205, .300], [.0105, .0140, .0235], [.0055, .0075, .0130]];
const LAMP = [[.780, .455, .190], [.0290, .0270, .0300], [.0130, .0130, .0160]];
const mix = (a, b, k) => a + (b - a) * k, mix3 = (a, b, k) => a.map((x, i) => mix(x, b[i], k));
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const blend = (a, b, k) => a.map((c, i) => mix3(c, b[i], k));

// hour: 0 to 24 on the wall clock. Lamps are on from dusk to half past eleven; after that there is the moon.
export function lookAt(t, hour) {
  const { alt, az } = sunAt(t), a = alt * 180 / Math.PI;
  let i = DAY.findIndex(d => a < d[0]); if (i < 0) i = DAY.length;
  const lo = DAY[Math.max(0, i - 1)], hi = DAY[Math.min(DAY.length - 1, i)];
  let c = blend(lo.slice(1), hi.slice(1), hi === lo ? 0 : (a - lo[0]) / (hi[0] - lo[0]));
  const evening = hour > 12;
  if (evening && a < 12) { const k = smooth(12, 0, a); c = blend(c, [mix3(c[0], [c[0][0] * 1.04, c[0][1] * .9, c[0][2] * .84], k), mix3(c[1], [c[1][0] * 1.06, c[1][1] * .97, c[1][2] * 1.03], k), mix3(c[2], [c[2][0] * 1.06, c[2][1] * .97, c[2][2] * 1.03], k)], 1); } // dust by evening
  const night = smooth(-2, -7, a);
  if (night) c = blend(c, evening ? blend(LAMP, MOON, smooth(23.25, 23.75, hour)) : blend(MOON, c, smooth(4.5, 6, hour)), evening ? night : night * (1 - smooth(4.5, 6, hour)));
  const low = smooth(25, 2, a);
  return {
    sun: c[0], sky: c[1], far: c[2], alt: a,
    slope: Math.max(-.088, Math.min(.088, Math.tan(Math.max(0.06, alt)) * Math.sin(az) * .34 + Math.sin(az) * .03)),
    near: mix(.1, .34, smooth(1, -2, a)), off: mix(mix(1.05, 1.35, low), 1.1, smooth(1, -2, a)),
    side: az > 0 ? -1 : 1,
    rake: [Math.sin(az) > 0 ? .93 : -.93, .37, mix(.95, 2.1, low) * mix(1, .6, smooth(1, -5, a))],
  };
}
// How light a colour reads, 0 to 1. Decides whether the lettering is dark or pale.
export const shade = look => .895 * (.2126 * (look.sky[0] + look.far[0]) + .7152 * (look.sky[1] + look.far[1]) + .0722 * (look.sky[2] + look.far[2])) / 2;
