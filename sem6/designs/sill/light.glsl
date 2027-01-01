#version 300 es
// One wall and whatever light reaches it. Distances are CSS pixels on the wall; all sums are in linear light.
precision highp float;
out vec4 o;
uniform vec2 uRes;        // drawing size in pixels
uniform float uPx;        // CSS pixels to one drawn pixel
uniform vec2 uPan;        // how far the wall has slid under the light
uniform sampler2D uPlaster, uThings, uWordA, uWordB;
uniform vec4 uA, uB;      // where each opening's light falls: left, top, width, height
uniform vec2 uAk, uBk;    // strength, and whether it is an open pane (1) or a cut word (0)
uniform vec4 uSill;       // height of the sill's shadow at the pivot, pivot x, slope, how much still seeps past it
uniform vec2 uLintel;     // height of the lintel's shadow, its softness
uniform vec2 uShutter;    // edge of the shutter as it swings, and how soft that edge is
uniform vec3 uSoft;       // blur near the window, blur far from it (both 0 to 2), side the window is on (-1 left, 1 right)
uniform float uScale;     // size of the light against its size up close
uniform vec3 uSun, uSky, uFar;
uniform vec3 uRake;       // direction the light crosses the wall, and how low it skims
uniform vec4 uThing;      // what stands on the sill: middle, lift (bird) or how full (glass), size, and how dark (glass positive, bird negative)

float soft(float x, float s){ return smoothstep(-s, s, x); }
float gap(float x, float a, float b, float s){ return soft(x - a, s) - soft(x - b, s); }
float word(sampler2D t, vec4 r, vec2 p, float blur){
  vec2 uv = (p - r.xy) / r.zw; if (any(lessThan(uv, vec2(0))) || any(greaterThan(uv, vec2(1)))) return 0.;
  vec3 v = texture(t, uv).rgb; return blur < 1. ? mix(v.r, v.g, blur) : mix(v.g, v.b, blur - 1.);
}
float pane(vec4 r, vec2 p, float s){
  vec2 q = p - r.xy; float bar = 2.1 * uScale;
  float x = gap(q.x, 0., r.z, s) - smoothstep(.55, .9, uScale) * gap(q.x, r.z * .5 - bar, r.z * .5 + bar, s);
  return max(0., x) * gap(q.y, 0., r.w, s);
}
float slot(sampler2D t, vec4 r, vec2 k, vec2 p, float blur, float s){
  return k.x <= 0. ? 0. : k.x * (k.y > .5 ? pane(r, p, s) : word(t, r, p, blur));
}
vec3 toScreen(vec3 c){
  vec3 k = vec3(.80); c = mix(c, k + (1. - k) * tanh((c - k) / (1. - k)), step(k, c)); // sunlit paint rolls off instead of clipping
  return mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c));
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * uPx, size = uRes * uPx, v = p / size;
  vec4 t = texture(uPlaster, (p + uPan) / 1024.);
  vec2 n = t.rg - .5;
  vec3 paint = vec3(.90, .895, .87) * (1. + (t.b - .5) * .06 + (t.a - .5) * .018);

  // The room: cool, strongest on the window's side, giving out towards the far corner.
  float side = uSoft.z < 0. ? v.x : 1. - v.x, far = clamp(side * .55 + v.y * .5, 0., 1.);
  vec3 light = mix(uSky, uFar, far * far * (3. - 2. * far)) * (1. - .5 * dot(n, vec2(uSoft.z, -.5)));

  // The sun, through whatever is open. Everything it draws leans the way it leans.
  float across = clamp((p.x - uSill.y) / (320. * uScale) * -uSoft.z + .5, 0., 1.);  // 0 near the window, 1 far from it
  float blur = mix(uSoft.x, uSoft.y, across), s = (1.2 + 3.6 * blur) * uScale;
  vec2 q = vec2(p.x, p.y - uSill.z * (p.x - uSill.y));
  float m = slot(uWordA, uA, uAk, q, blur, s) + slot(uWordB, uB, uBk, q, blur, s);
  float under = soft(q.y - uSill.x, s * 1.15);
  m *= 1. - under * (1. - uSill.w);
  m *= soft(q.y - uLintel.x, uLintel.y);
  m *= soft((uShutter.x - q.x - (q.y - uSill.x) * .22) * -uSoft.z, uShutter.y);
  vec2 l = (q - vec2(uThing.x, uSill.x - (uThing.w < 0. ? uThing.y : 0.))) / uThing.z + vec2(.5, 1.);
  if (uThing.w != 0. && all(greaterThan(l, vec2(0))) && all(lessThan(l, vec2(1)))) { vec3 t = texture(uThings, l).rgb; float top = mix(.88, .36, uThing.y), tea = t.b * soft(l.y - top - .03 * (1. - 4. * (l.x - .5) * (l.x - .5)), .03); m *= 1. - abs(uThing.w) * (uThing.w > 0. ? max(t.r, tea) : t.g); }
  light += uSun * m * max(0., 1. - uRake.z * dot(n, uRake.xy));

  // The lit paint gives a little back to the wall around it. Wide and faint, or it turns into a glow.
  vec4 h = uAk.x * uA + uBk.x * uB; float k = uAk.x + uBk.x;
  if (k > .01) { h /= k; k *= soft((uShutter.x - h.x - h.z * .5) * -uSoft.z, uShutter.y); vec2 d = (q - h.xy - h.zw * .5) / (h.zw * .5 + 150. * uScale); light += uSun * vec3(1., .94, .86) * k * .05 * exp(-2. * dot(d, d)); }

  vec3 c = toScreen(paint * light);
  float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); // keeps long fades from banding
  o = vec4(c + (g - .5) / 170., 1.);
}
