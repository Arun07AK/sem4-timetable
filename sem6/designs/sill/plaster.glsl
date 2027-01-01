#version 300 es
// Runs once. Lays the plaster: a height for every point of a square metre or so of wall,
// then its slope, so that raking light has something to catch. The square repeats without a seam.
precision highp float;
out vec4 o;
uniform float uSize;

uint h1(uvec2 p){ p = p * uvec2(1597334673u, 3812015801u); uint n = (p.x ^ p.y) * 1597334673u; return n ^ (n >> 15); }
float rnd(ivec2 p, int per, uint s){ p = ((p % per) + per) % per; return float(h1(uvec2(p) + uvec2(s * 7919u, s * 104729u))) / 4294967295.0; }
vec2 grad(ivec2 p, int per, uint s){ float a = rnd(p, per, s) * 6.2831853; return vec2(cos(a), sin(a)); }
// Gradient noise on a lattice that wraps every `per` cells.
float noise(vec2 p, int per, uint s){
  ivec2 i = ivec2(floor(p)); vec2 f = fract(p), u = f*f*f*(f*(f*6.-15.)+10.);
  float a = dot(grad(i, per, s), f), b = dot(grad(i+ivec2(1,0), per, s), f-vec2(1,0));
  float c = dot(grad(i+ivec2(0,1), per, s), f-vec2(0,1)), d = dot(grad(i+ivec2(1,1), per, s), f-vec2(1,1));
  return mix(mix(a,b,u.x), mix(c,d,u.x), u.y);
}
// One sweep of the trowel: a long flat pass that leaves a low ridge at its edge.
float pass(vec2 uv, mat2 m, int per, uint s, float bend){
  vec2 p = m * uv; p.y += bend * noise(uv * 2., 2, s + 3u);
  float n = noise(p * vec2(1., 5.), per * 5, s);
  float r = 1. - abs(n) * 5.2; return r > 0. ? r * r : 0.;
}
float height(vec2 uv){
  float h = 0.;
  h += noise(uv * 3., 3, 1u) * 9.;                       // the mason's wall was never flat
  h += noise(uv * 9., 9, 2u) * 2.4;
  float here = smoothstep(-.1, .45, noise(uv * 4., 4, 4u)), there = smoothstep(0., .5, noise(uv * 5., 5, 6u)); // no stroke runs for ever
  h += pass(uv, mat2(2., 1., 0., 2.), 2, 5u, .9) * .55 * here;
  h += pass(uv, mat2(3., -2., 1., 2.), 2, 9u, 1.1) * .42 * there;
  h += noise(uv * 46., 46, 11u) * .55;                   // sand under the paint
  float fine = noise(uv * 150., 150, 13u) + .55 * noise(uv * 290., 290, 14u);
  h += fine * .34;                                       // roller stipple
  // A few grains that were rolled over and a few pinholes that were not.
  vec2 g = uv * 64.; ivec2 c = ivec2(floor(g)); float k = rnd(c, 64, 21u);
  vec2 at = vec2(rnd(c, 64, 22u), rnd(c, 64, 23u)) * .6 + .2; float d = length(fract(g) - at);
  if (k > .982) h += .9 * smoothstep(.13, .0, d); else if (k < .010) h -= 1.3 * smoothstep(.1, .03, d);
  return h;
}
void main(){
  vec2 uv = gl_FragCoord.xy / uSize; float e = 1. / uSize;
  float h = height(uv), dx = height(uv + vec2(e, 0)) - h, dy = height(uv + vec2(0, e)) - h;
  float coat = .5 + .5 * noise(uv * 5., 5, 31u) + .22 * noise(uv * 17., 17, 32u); // where the whitewash is thin
  float grain = rnd(ivec2(gl_FragCoord.xy), int(uSize), 41u);
  o = vec4(clamp(vec2(dx, dy) * 1.5 + .5, 0., 1.), clamp(coat, 0., 1.), grain);
}
