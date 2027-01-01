#version 300 es
// One blade: a tapering ribbon along a curve. Two poses are on the card, so standing, falling, and walking from the
// day to the semester cost the script one number a frame.
precision highp float;
in vec2 q;            // along the blade 0..1, side -1 or 1
in vec4 a0, a1, a2, b0, b1, b2; // x base height thickness | time spread dim ripe | wild rest lay sway
in vec2 s;            // seed, delay
uniform vec3 view;    // width, height, pixel ratio
uniform vec4 go;      // how far between the poses, now in minutes, bend, how much later the far rows move
uniform vec4 hand;    // x, y, reach, strength
uniform vec3 ground, stand, light, lie, ripe, gold;
out vec3 tone; out vec3 edge;
const float R = 1.547;
float soft(float u) { u = clamp(u, 0., 1.); return u * u * (3. - 2. * u); }
float gone(vec4 p) { return soft((p.y - (p.x - go.y)) / (2. * p.y)); }
float bump(float x) { return pow(max(0., 4. * x * (1. - x)), .8); }
float rnd(float a) { return fract(sin(s.x * 127.1 + a * 311.7) * 43758.5453); }
void main() {
  float e = pow(go.x, 1. + s.y * go.w);
  vec4 p0 = mix(a0, b0, e), p1 = mix(a1, b1, e), p2 = mix(a2, b2, e);
  float w = mix(gone(a1) * a2.y, gone(b1) * b2.y, e), a = max(w, p2.z), free = 1. - a;
  float h = p0.z * (1. + p2.x * (rnd(2.) - .6) * .5), reach = (p0.x - hand.x) / hand.z, near = (p0.y - h * .5 - hand.y) / max(hand.z, h * .6);
  float push = hand.w * exp(-reach * reach - near * near) * (reach < 0. ? -1. : 1.) * (1. - exp(-abs(reach) * 6.));
  float th = clamp(a * R + p2.x * ((rnd(1.) - .5) * .16 + p2.x * .15 * sin(p0.x * .019 + p0.y * .043)) * free + (go.z * p2.w + push) * free, -R, R), f = abs(th) / R;
  float b = sign(th) * sin(f * 3.14159) * .22 * h + p2.x * (rnd(1.) - .5) * .05 * h * free;
  vec2 root = p0.xy + vec2(0., (rnd(4.) - .3) * p2.x * min(5., h * .045)), tip = root + vec2(sin(th), -cos(th)) * h, c = (root + tip) * .5 - vec2(cos(th), sin(th)) * b * .9;
  float u = q.x, v = 1. - u; vec2 at = v * v * root + 2. * u * v * c + u * u * tip, dir = 2. * v * (c - root) + 2. * u * (tip - c);
  vec2 n = normalize(vec2(-dir.y, dir.x) + 1e-5);
  float half_ = p0.w * .5 * (1. - u * u), side = half_ + .8 / view.z;
  at += n * q.y * side; edge = vec3(q.y * side * view.z, half_ * view.z, min(1., p1.z * 8.));
  float d = p1.z * (1. - p2.x * .5 * rnd(3.)); vec3 st = mix(stand, ripe, p1.w), lt = mix(light, gold, p1.w), ly = mix(lie, ripe * .82, p1.w);
  vec3 base = mix(mix(ground, st, d), mix(ground, ly, d * .62), a);
  float lit = clamp(bump(w) + .3 * bump(max(0., p2.z - w)) + .5 * abs(push) * free + .4 * bump(abs(go.z * p2.w) * .5) * free, 0., 1.);
  tone = mix(base, mix(ground, lt, max(p1.z, .9)), lit);
  gl_Position = vec4(at.x / view.x * 2. - 1., 1. - at.y / view.y * 2., 0., 1.);
}
