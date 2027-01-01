// The paper. Draws the block with WebGL: a leaf is a mesh that rolls over a cylinder under the finger, its print
// is one texture (red channel: ink, green: red ink, blue: how deep the type is pressed in), and one light falls on
// all of it. Draws only when asked to. Knows nothing about timetables.

const LEAF_V = `#version 300 es
precision highp float;
in vec2 a;
uniform vec2 uView; uniform vec4 uRect, uBend, uMove; uniform vec3 uTear;
out vec2 vUV, vP; out vec3 vN; out float vZ, vS;
uniform float D, eyeX; // how far the eye is from the board, and above which point of it
void main() {
  vec2 p = uRect.xy + a * uRect.zw; vUV = a; vP = p;
  float s = dot(p, uBend.xy) - uBend.z, R = uBend.w, z = 0., f = 0.; vS = s;
  vec2 q = p;
  if (s > 0.) {
    f = min(s / R, 3.14159);
    float along = s < 3.14159 * R ? R * sin(f) : 3.14159 * R - s;
    q = p + uBend.xy * (along - s); z = R * (1. - cos(f));
  }
  // The side of the top edge that has come off its perforation is pulled up with the hand.
  float off = max(0., uTear.y * (uTear.x > 0. ? p.x - uTear.z : uTear.z - p.x)), hold = exp(-a.y * 7.);
  q.y -= off * .22 * hold; z += off * .16 * hold;
  vec3 n = vec3(-sin(f) * uBend.xy, cos(f));
  vec2 c = uRect.xy + uRect.zw * .5; float k = cos(uMove.z), g = sin(uMove.z); q = c + mat2(k, g, -g, k) * (q - c) + uMove.xy; n.xy = mat2(k, g, -g, k) * n.xy; z += uMove.w;
  vN = n; vZ = z;
  vec2 eye = uView * vec2(eyeX, .42), m = eye + (q - eye) * D / (D - z);
  gl_Position = vec4(m.x / uView.x * 2. - 1., 1. - m.y / uView.y * 2., .5 - z / 2000., 1.);
}`;

const LEAF_F = `#version 300 es
precision highp float;
in vec2 vUV, vP; in vec3 vN; in float vZ, vS;
uniform sampler2D uPrint, uNext, uBack, uGrain; uniform float uMix; uniform vec4 uRect, uBend, uAbove; uniform vec4 uPx; uniform vec2 uMap; uniform float uSlide; uniform int uBands; uniform vec2 uBand[14]; uniform vec3 uTear;
uniform vec3 uPaper, uInk, uRed, uLight, uShade; uniform vec4 uDawn; uniform float uWord, uDeep, uShadow, uReach, uTorn, uDim, uOwn;
out vec4 o;
float h1(float x) { return fract(sin(x * 91.17) * 43758.5453); }
float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
float rag(float x, float seed) { return n1(x * .09 + seed) * 2.4 + n1(x * .41 + seed * 3.) * 1.5 + n1(x * 1.7 + seed * 7.) * .8; }
// ink, red ink, and the slope of the pressed type across and down. Nothing is printed below the end of a print.
vec4 look(sampler2D t, vec2 uv, vec2 px) {
  if (uv.y > 1.) return vec4(0.);
  return vec4(texture(t, uv).rg, texture(t, uv + vec2(px.x, 0.)).b - texture(t, uv - vec2(px.x, 0.)).b, texture(t, uv + vec2(0., px.y)).b - texture(t, uv - vec2(0., px.y)).b);
}
// How much less light reaches the floor of an impression: a little everywhere, more close to the wall that is in the way.
float pit(sampler2D t, vec2 uv, float map) {
  if (uv.y > 1.) return 0.; float b = texture(t, uv).b; if (b < .02) return 0.;
  vec2 d = normalize(uLight.xy) * vec2(1. / uRect.z, map);
  return b * (.5 + .55 * (1. - texture(t, uv + d * 2.5).b) + .55 * (1. - texture(t, uv + d * 6.).b));
}
void main() {
  bool back = !gl_FrontFacing;
  float alpha = 1.;
  // The torn edge: fibres, a little lighter than the sheet.
  float loose = uTorn > .5 ? 1. : step(0.001, uTear.y * (uTear.x > 0. ? vP.x - uTear.z : uTear.z - vP.x));
  float edge = vP.y - uRect.y - rag(vP.x, uTear.x * uTear.x) - 1.;
  float fibre = 0.;
  if (loose > .5) { alpha = smoothstep(-.35, .35, edge); fibre = 1. - smoothstep(0., 2.2, edge); }
  // Two prints can lie on one sheet while it changes: the old one dries out as the new one comes up. When the lines
  // have moved, uBand says where each of them was and where it goes, and each slides there without being stretched.
  float y = vUV.y * uRect.w, ya = y, yb = y, ka = 1., kb = 1.;
  for (int i = 0; i < uBands; i++) {
    float a = mix(uBand[i].x, uBand[i].y, uSlide), b = mix(uBand[i + 1].x, uBand[i + 1].y, uSlide);
    if (y >= a && y < b) { ya = uBand[i].x + y - a; yb = uBand[i].y + y - a; ka = step(ya, uBand[i + 1].x); kb = step(yb, uBand[i + 1].y); }
  }
  vec4 pa = look(uPrint, vec2(vUV.x, ya * uMap.x), uPx.xy) * ka; vec3 t = vec3(pa.xy, pit(uPrint, vec2(vUV.x, ya * uMap.x), uMap.x) * ka); vec2 h = pa.zw;
  if (uMix > 0.) { vec4 pb = look(uNext, vec2(vUV.x, yb * uMap.y), uPx.zw) * kb; t = mix(t, vec3(pb.xy, pit(uNext, vec2(vUV.x, yb * uMap.y), uMap.y) * kb), uMix); h = mix(h, pb.zw, uMix); }
  vec2 g = texture(uGrain, vP / 210.).rg - .5;
  vec3 N = normalize(vN), F = vec3(0., 0., 1.), L = normalize(uLight);
  // Low light coming across the sheet. Type that was pressed in without ink can't be seen until it gets there.
  float dawn = uDawn.w > 0. ? smoothstep(0., 1., (uDawn.z - dot(vP, uDawn.xy)) / uDawn.w) : 1., rake = uDawn.w > 0. ? 4. * dawn * (1. - dawn) : 0.;
  vec3 dent = vec3(h, 0.) * uDeep * (dawn + rake * .9) + vec3(g * .05, 0.);
  if (back) { N = -N; dent = -dent; }
  vec3 M = normalize(N + dent);
  float flatLit = dot(F, L), lit = max(dot(M, L), 0.) / flatLit;
  // Thin paper lets some light through to its dark side.
  lit = .36 + .64 * lit; if (back) lit = max(lit, .62) * .97;
  vec3 paper = uPaper * mix(uShade, vec3(1.), clamp(lit, 0., 1.)); paper += (1. - paper) * clamp(lit - 1., 0., .7) * 1.5;
  paper = mix(paper, paper + (1. - paper) * .5, fibre);
  vec3 c;
  if (back) {
    float ghost = clamp(t.r + t.g, 0., 1.) * .07, word = texture(uBack, vec2(vUV.x, 1. - vUV.y + uWord)).r;
    c = paper * (1. - ghost); c = mix(c, uInk * (.4 + .6 * lit), word * .94);
  } else {
    vec3 ink = uInk + (lit - 1.) * .12, red = uRed + (lit - 1.) * .18;
    c = mix(mix(paper, paper * uShade, t.b * .2 * dawn), red, t.g); c = mix(c, ink, t.r);
  }
  c *= mix(mix(uShade, vec3(1.), .62), vec3(1.), dawn); c += (1. - c) * rake * .05 * (1. - t.r);
  // The shadow this leaf throws on itself where it has rolled right over: find the part of the sheet that hangs above
  // this point, and how far outside the sheet's outline that is.
  if (uOwn > 0. && !back && vS < 0.) {
    vec2 over = vP + uBend.xy * (3.14159 * uBend.w - 2. * vS) + vec2(0., 9.), mid = uRect.xy + uRect.zw * .5, e = abs(over - mid) - uRect.zw * .5;
    float d = length(max(e, 0.)) + min(max(e.x, e.y), 0.);
    c *= mix(vec3(1.), uShade, uOwn * .8 * (1. - smoothstep(-26., 40., d)));
  }
  // The shadow of the leaf above.
  if (uShadow > 0.) {
    float d = dot(vP, uAbove.xy) - uAbove.z - uReach, soft = uAbove.w;
    c *= mix(vec3(1.), uShade * .82, uShadow * (d < 0. ? 1. : exp(-d / soft)) * .74);
  }
  o = vec4(mix(c, uShade * c, uDim), 1.) * alpha;
}`;

const PIC_V = `#version 300 es
precision highp float; in vec2 a; uniform vec2 uView; uniform vec4 uRect; uniform float uZ; out vec2 vUV;
void main() { vUV = a; vec2 p = uRect.xy + a * uRect.zw; gl_Position = vec4(p.x / uView.x * 2. - 1., 1. - p.y / uView.y * 2., .5 - uZ / 2000., 1.); }`;
const PIC_F = `#version 300 es
precision mediump float; in vec2 vUV; uniform sampler2D uTex; uniform vec3 uTint; uniform float uAlpha; out vec4 o;
void main() { vec4 t = texture(uTex, vUV); o = vec4(t.rgb * uTint, t.a) * uAlpha; }`;

// The grid is finer along the foot and the two sides, where a corner can be folded as small as a fingernail.
const fine = (n, ends) => { const a = []; for (let i = 0; i <= n; i++) a.push(i / n); for (const e of ends) for (let i = 1; i < 14; i++) a.push(Math.abs(e - i * .0065)); return [...new Set(a.map(x => +x.toFixed(5)))].sort((x, y) => x - y); };
const XS = fine(16, [0, 1]), YS = fine(76, [1]);

const NONE = [0, 0, 0, 0];

export function createPaper(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'default' });
  if (!gl) return null;
  let leaf, pic, grid, quad, grain, w = 1, h = 1, dpr = 1, count = 0;
  const program = (v, f) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  };
  const mesh = (xs, ys) => {
    const pts = [], idx = [], nx = xs.length - 1, ny = ys.length - 1;
    for (const y of ys) for (const x of xs) pts.push(x, y);
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const i = y * (nx + 1) + x; idx.push(i, i + nx + 1, i + 1, i + 1, i + nx + 1, i + nx + 2); }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { vao, n: idx.length };
  };
  function start() {
    leaf = program(LEAF_V, LEAF_F); pic = program(PIC_V, PIC_F); grid = mesh(XS, YS); quad = mesh([0, 1], [0, 1]);
    // Paper fibre: three sizes of noise, tiled.
    const n = 128, d = new Uint8Array(n * n * 4); let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const f = Array.from({ length: n * n * 2 }, rnd), at = (x, y, c) => f[(((y + n) % n) * n + ((x + n) % n)) * 2 + c];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let c = 0; c < 2; c++) d[(y * n + x) * 4 + c] = 255 * (.5 * at(x, y, c) + .3 * (at(x + 1, y, c) + at(x, y + 1, c)) / 2 + .2 * (at(x >> 2, y >> 2, c)));
    grain = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, grain); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  }
  start();
  const api = {
    gl, lost: false, onrestore: null, far: 1500, eye: .5,
    get count() { return count; },
    resize(W, H, DPR) { w = W; h = H; dpr = DPR; canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR); gl.viewport(0, 0, canvas.width, canvas.height); },
    // Uploads a canvas. Pass the old texture to reuse it.
    texture(source, tex) {
      const fresh = !tex; tex ||= gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      if (fresh || tex.w !== source.width || tex.h !== source.height) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      tex.w = source.width; tex.h = source.height; return tex;
    },
    free(tex) { gl.deleteTexture(tex); },
    begin() { count++; gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); },
    // A flat picture: the tin, the edge of the block, a shadow on the board.
    pic(tex, [x, y, rw, rh], { z = 0, tint = [1, 1, 1], alpha = 1 } = {}) {
      gl.useProgram(pic.p); const u = pic.u; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(u.uTex, 0); gl.uniform2f(u.uView, w, h); gl.uniform4f(u.uRect, x, y, rw, rh); gl.uniform1f(u.uZ, z); gl.uniform3fv(u.uTint, tint); gl.uniform1f(u.uAlpha, alpha);
      gl.depthMask(false); gl.bindVertexArray(quad.vao); gl.drawElements(gl.TRIANGLES, quad.n, gl.UNSIGNED_SHORT, 0); gl.depthMask(true);
    },
    // One leaf. bend: { nx, ny, at, r } rolls everything past the line n·p = at over a cylinder of radius r.
    leaf({ print, next = null, mix = 0, slide = 1, bands = null, back, rect, bend, above = null, move = [0, 0, 0, 0], tear = [1, 0, 0], torn = false, dim = 0, light, from = null, dawn = null, word = 0 }) {
      if (from !== null) { const top = Math.round(from * dpr); if (top >= canvas.height) return; gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, canvas.width, canvas.height - Math.max(0, top)); }
      gl.useProgram(leaf.p); const u = leaf.u, flat = { nx: 0, ny: 1, at: 1e5, r: 50 }, b = bend || flat, a = above;
      [[print, 'uPrint'], [back || print, 'uBack'], [grain, 'uGrain'], [next || print, 'uNext']].forEach(([t, n], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[n], i); });
      gl.uniform2f(u.uView, w, h); gl.uniform1f(u.D, api.far); gl.uniform1f(u.eyeX, api.eye); gl.uniform4fv(u.uRect, rect); gl.uniform4f(u.uBend, b.nx, b.ny, b.at, b.r); gl.uniform4fv(u.uMove, move); gl.uniform3fv(u.uTear, tear);
      gl.uniform4f(u.uPx, 1 / print.w, 1 / print.h, next ? 1 / next.w : 0, next ? 1 / next.h : 0);
      // A print keeps its proportions even when the sheet under it is changing size.
      gl.uniform2f(u.uMap, print.w / print.h / rect[2], next ? next.w / next.h / rect[2] : 0);
      gl.uniform1i(u.uBands, next && bands ? bands.length / 2 - 1 : 0); if (next && bands) { gl.uniform1f(u.uSlide, slide); gl.uniform2fv(u['uBand[0]'], bands); } gl.uniform1f(u.uTorn, torn ? 1 : 0); gl.uniform1f(u.uDim, dim); gl.uniform4fv(u.uDawn, dawn || NONE); gl.uniform1f(u.uMix, next ? mix : 0);
      gl.uniform3fv(u.uPaper, light.paper); gl.uniform3fv(u.uInk, light.ink); gl.uniform3fv(u.uRed, light.red); gl.uniform3fv(u.uShade, light.shade); gl.uniform3fv(u.uLight, light.dir); gl.uniform1f(u.uDeep, light.deep); gl.uniform1f(u.uWord, word);
      if (a) { gl.uniform4f(u.uAbove, a.nx, a.ny, a.at, a.soft); gl.uniform1f(u.uReach, a.reach); gl.uniform1f(u.uShadow, a.shadow); } else gl.uniform1f(u.uShadow, 0);
      const past = bend ? b.far - b.at - Math.PI * b.r : 0; // how much of the sheet lies back over itself
      gl.uniform1f(u.uOwn, past > 0 ? Math.min(1, past / 40) : 0); if (past > 0) gl.uniform1f(u.uReach, past);
      gl.bindVertexArray(grid.vao); gl.drawElements(gl.TRIANGLES, grid.n, gl.UNSIGNED_SHORT, 0); if (from !== null) gl.disable(gl.SCISSOR_TEST);
    },
  };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); api.lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { start(); api.lost = false; api.resize(w, h, dpr); api.onrestore?.(); });
  return api;
}
