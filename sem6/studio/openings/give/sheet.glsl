#version 300 es
precision highp float;
// Strips of rubber. Where one is drawn out the left hem holds and the right edge comes in, and a hand that pulls it
// further makes it go pale: there is less of it there.
in vec2 p; flat in vec4 q; flat in vec2 e; in float t; in vec3 c;
out vec4 o;
uniform vec3 ground; uniform float dpr;
void main() {
  float w = 1.;                                   // how wide, 1 being a class
  if (q.z < 1.) { float h = max(.5 * e.y / q.w, .05), y = (t * 2. - 1.) * h, k = 2. * exp(-h); w = q.z + (1. - q.z) * (exp(y - h) + exp(-y - h) - k) / (1. + exp(-2. * h) - k); }
  float d = q.x + q.y * w - p.x, a = clamp(d / max(length(vec2(dFdx(d), dFdy(d))), 1e-4) + .5, 0., 1.);
  o = vec4(mix(ground, mix(c, ground, e.x * (1. - w)), a), 1);
}
