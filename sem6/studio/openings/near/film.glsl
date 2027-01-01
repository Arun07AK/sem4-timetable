#version 300 es
precision highp float;
// A sheet of film over the timetable. Every pixel asks one question: how far behind the film is the thing here?
in vec2 p, uv;            // place on the screen in css px, place in the letter texture
in vec3 q;                // how far behind (as px of blur), strength, texels per css px
out vec4 o;
uniform sampler2D T;
uniform vec3 ink;
uniform vec4 land;        // where the film first touches, how far contact has spread, how high the rest is held
uniform vec4 rub;         // the finger, and the spot that is still stuck where it just was
uniform float scale;      // canvas pixels per css px
uniform vec3 push;        // how hard, how wide, how much the film's own shape shows

// Smooth sampling of one small copy of the letters: four reads, no blocky edges. Used once, to bake the blurs.
float taps(int n) {
  vec2 s = vec2(textureSize(T, n)), g = uv * s - .5, f = fract(g); g -= f;
  vec2 a = 1. - f, w0 = a * a * a / 6., w3 = f * f * f / 6., w1 = 2. / 3. - f * f * (1. - f * .5), w2 = 1. - w0 - w1 - w3, A = w0 + w1, B = w2 + w3, x = (g - .5 + w1 / A) / s, y = (g + 1.5 + w3 / B) / s; float l = float(n);
  return A.y * (A.x * textureLod(T, x, l).r + B.x * textureLod(T, vec2(y.x, x.y), l).r) + B.y * (A.x * textureLod(T, vec2(x.x, y.y), l).r + B.x * textureLod(T, y, l).r);
}
// After that a blur of any size is one read. Each level carries twice the detail its blur needs, so it stays smooth.
float soft(float l) { return textureLod(T, uv, l < 2. ? l * .5 : min(l - 1., 5.)).r; }
// The film under a finger: flat where it is pressed, curving back up around it.
float dent() {
  vec2 d = rub.zw - rub.xy, e = p - rub.xy; float h = length(e - d * clamp(dot(e, d) / (dot(d, d) + 1.), 0., 1.)) / push.y;
  return push.x / (1. + h * h * h * h);
}
void main() {
  if (q.z < -1.) { o = vec4(q.z < -2.5 ? textureLod(T, uv, 0.).r : taps(int(q.x))); return; }
  float d = max(0., length(p - land.xy) - land.z), up = land.w * (1. - exp(-d * d * 6e-5)), in_ = dent();
  if (q.z < 0.) { // the film itself: a slope catches a little more or less light
    float h = in_ - up, s = (dFdy(h) * 1.1 - dFdx(h) * .6) * (push.x > .05 ? 1. : .6) * push.z * scale * (1. - smoothstep(90., 330., land.z) * step(.02, land.w) * (1. - step(.05, push.x))); s = clamp(s, -.09, .09);
    o = s > 0. ? vec4(s * 1.3) : vec4(0, 0, 0, -s); return;
  }
  float gap = max(0., q.x + up - in_), c;
  if (gap < .12) c = textureLod(T, uv, 0.).r;
  else { float l = log2(gap * q.z * 1.25); c = mix(soft(l), soft(l + 2.), .3 * min(gap * .5, 1.)); }
  float t = gap * .145; c *= q.y / (1. + t * t);
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5;
  c = clamp(c + n * .006 * step(.002, c), 0., 1.);
  o = vec4(ink * c, c);
}
