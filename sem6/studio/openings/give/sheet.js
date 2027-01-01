// Draws the strip: one program, one buffer, one draw call, no textures, nothing at rest.
import frag from './sheet.glsl';
const vert = `#version 300 es
in vec2 a;in vec4 b;in vec2 f;in float g;in vec3 h;uniform vec2 R;out vec2 p;flat out vec4 q;flat out vec2 e;out float t;out vec3 c;
void main(){p=a;q=b;e=f;t=g;c=h;gl_Position=vec4(a/R*vec2(2,-2)+vec2(-1,1),0,1);}`;
const N = 12;
// How wide the strip is a part t of the way through a free stretch of length L: the curve a drawn-out sheet really takes.
export const width = (t, L, ws, ell) => { if (ws >= 1) return 1; const h = Math.max(.5 * L / ell, .05), y = (t * 2 - 1) * h, k = 2 * Math.exp(-h); return ws + (1 - ws) * (Math.exp(y - h) + Math.exp(-y - h) - k) / (1 + Math.exp(-2 * h) - k); };

export function makeSheet(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  return gl && withGL(canvas, gl) || flat(canvas);
}
function withGL(canvas, gl) {
  const prog = gl.createProgram(), sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); return s; };
  sh(gl.VERTEX_SHADER, vert); const f = sh(gl.FRAGMENT_SHADER, frag); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getShaderInfoLog(f)); return null; }
  gl.useProgram(prog); const u = Object.fromEntries(['R', 'ground', 'dpr'].map(n => [n, gl.getUniformLocation(prog, n)])), buf = new Float32Array(N * 6 * 90);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
  let off = 0; for (const [n, k] of [['a', 2], ['b', 4], ['f', 2], ['g', 1], ['h', 3]]) { const l = gl.getAttribLocation(prog, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, N * 4, off * 4); off += k; }
  let lost = false; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; canvas.dispatchEvent(new Event('gone')); });
  return {
    size(w, h, dpr) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(u.R, w, h); },
    // parts: { x, w, y0, y1, from, to (place along the free stretch), L, ws, ell, thin, c0, c1 (linear rgb) }
    draw(parts, ground) {
      if (lost) return; let n = 0;
      for (const s of parts) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) { const c = j ? s.c1 : s.c0; buf.set([s.x + (i ? s.w + 1 : 0), j ? s.y1 : s.y0, s.x, s.w, s.ws, s.ell, s.thin, s.L, j ? s.to : s.from, c[0], c[1], c[2]], n); n += N; if (n >= buf.length) break; }
      gl.clearColor(...ground, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform3fv(u.ground, ground);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf, 0, n); gl.drawArrays(gl.TRIANGLES, 0, n / N);
    },
  };
}
// No WebGL: the same shapes, filled.
function flat(canvas) {
  const x = canvas.getContext('2d'); let W, H, k; const css = c => `rgb(${c.map(v => Math.round(v * 255))})`;
  return {
    size(w, h, dpr) { W = w; H = h; k = dpr; canvas.width = w * dpr; canvas.height = h * dpr; },
    draw(parts, ground) {
      x.setTransform(k, 0, 0, k, 0, 0); x.fillStyle = css(ground); x.fillRect(0, 0, W, H);
      for (const s of parts) { const g = x.createLinearGradient(0, s.y0, 0, s.y1 + .01); g.addColorStop(0, css(s.c0)); g.addColorStop(1, css(s.c1)); x.fillStyle = g; if (s.ws >= 1) { x.fillRect(s.x, Math.floor(s.y0) - 1, s.w, Math.ceil(s.y1) - Math.floor(s.y0) + 2); continue; } x.beginPath(); x.moveTo(s.x, s.y0 - .5); const m = s.ws >= 1 ? 1 : 40; for (let i = 0; i <= m; i++) { const f = i / m; x.lineTo(s.x + s.w * width(s.from + (s.to - s.from) * f, s.L, s.ws, s.ell), s.y0 + (s.y1 - s.y0) * f); } x.lineTo(s.x, s.y1 + .5); x.fill(); }
    },
  };
}
