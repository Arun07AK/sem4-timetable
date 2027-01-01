// Draws the big letters as they look through the film. One program, one buffer, one draw call, no work at rest.
import frag from './film.glsl';
const vert = `#version 300 es
in vec4 a;in vec3 b;uniform vec2 R;out vec2 p,uv;out vec3 q;void main(){p=a.xy;uv=a.zw;q=b;gl_Position=vec4(a.xy/R*vec2(2,-2)+vec2(-1,1),0,1);}`;
const PAD = 44;

export function makeFilm(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); return s; };
  const prog = gl.createProgram(); shader(gl.VERTEX_SHADER, vert); const f = shader(gl.FRAGMENT_SHADER, frag); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getShaderInfoLog(f)); return null; }
  gl.useProgram(prog);
  const u = Object.fromEntries(['R', 'ink', 'land', 'rub', 'push', 'scale'].map(n => [n, gl.getUniformLocation(prog, n)])), buf = new Float32Array(7 * 6 * 48);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
  for (const [name, n, off] of [['a', 4, 0], ['b', 3, 16]]) { const l = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 28, off); }
  const fbo = gl.createFramebuffer(), LEVELS = 6, raw = gl.createTexture(), ready = new Set(), pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); let baked = null, type;
  const clamped = filter => { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); };
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  let W = 1, H = 1, cells = new Map(), k = 1, cellH = 1, cellW = 1, texH = 1, texW = 1, lost = false;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; canvas.dispatchEvent(new Event('gone')); });

  let n = 0; const quad = (x0, y0, x1, y1, u0, v0, u1, v1, r, s, t) => { for (const [i, j] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) { buf.set([i ? x1 : x0, j ? y1 : y0, i ? u1 : u0, j ? v1 : v0, r, s, t], n); n += 7; } };
  const flush = () => { gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf, 0, n); gl.drawArrays(gl.TRIANGLES, 0, n / 7); };
  return {
    size(w, h, dpr) { W = w; H = h; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(u.R, w, h); gl.uniform1f(u.scale, dpr * .5); },
    // Makes room for every number the student has, two to a row. Each is set the first time it is needed.
    room(words, font, px, spacing, cap, scale, widest) {
      k = scale; cellH = Math.ceil((cap + 2 * PAD) * k / 64) * 64; cellW = Math.ceil((widest + 2 * PAD) * k / 64) * 64; // whole numbers all the way down the small copies
      texW = cellW * Math.min(2, words.length); texH = cellH * Math.ceil(words.length / 2); cells = new Map(words.map((w, i) => [w, i])); ready.clear();
      type = { font: font(px * k), space: spacing * px * k + 'px', base: (PAD + cap) * k }; pen.canvas.width = cellW; pen.canvas.height = cellH;
      if (baked) gl.deleteTexture(baked); gl.bindTexture(gl.TEXTURE_2D, baked = gl.createTexture()); gl.texStorage2D(gl.TEXTURE_2D, LEVELS, gl.R8, texW, texH); clamped(gl.LINEAR_MIPMAP_LINEAR);
    },
    has: word => ready.has(word), missing: () => [...cells.keys()].find(w => !ready.has(w)),
    // Draws one number, then keeps it at six sizes of blur.
    set(word) {
      const i = cells.get(word), x0 = i % 2 * cellW, y0 = (i >> 1) * cellH; ready.add(word);
      pen.fillStyle = '#000'; pen.fillRect(0, 0, cellW, cellH); pen.fillStyle = '#fff'; pen.font = type.font; if ('letterSpacing' in pen) pen.letterSpacing = type.space; pen.fillText(word, PAD * k, type.base);
      gl.bindTexture(gl.TEXTURE_2D, raw); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, pen.canvas); gl.generateMipmap(gl.TEXTURE_2D); clamped(gl.LINEAR_MIPMAP_NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.disable(gl.BLEND);
      for (let m = 0; m < LEVELS; m++) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, baked, m); gl.viewport(x0 >> m, y0 >> m, cellW >> m, cellH >> m); n = 0; quad(0, 0, W, H, 0, 1, 1, 0, m && m + 1, 0, m ? -2 : -3); flush(); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.BLEND); gl.viewport(0, 0, canvas.width, canvas.height); gl.bindTexture(gl.TEXTURE_2D, baked);
    },
    // rows: { word, x, y (centre of the letters), wide, size (1 = as set), cap, blur, strength }
    draw(rows, { ink, land, rub, push }) {
      if (lost) return;
      n = 0;
      for (const r of rows) {
        const i = cells.get(r.word); if (i === undefined || n > 7 * 6 * 46) continue;
        const z = r.size, pad = PAD * z, h = r.cap / 2 + pad, w = r.wide + 2 * pad;
        quad(r.x - pad, r.y - h, r.x - pad + w, r.y + h, i % 2 * cellW / texW, (i >> 1) * cellH / texH, (i % 2 * cellW + Math.min(w / z * k, cellW)) / texW, ((i >> 1) * cellH + 2 * h / z * k) / texH, r.blur, r.strength, k / z);
      }
      if (land[3] > .05 && push[2]) quad(0, 0, W, H, 0, 0, 0, 0, 0, 0, -1);
      else if (push[0] > .05 && push[2]) { const e = push[1] * 2.8; quad(Math.min(rub[0], rub[2]) - e, Math.min(rub[1], rub[3]) - e, Math.max(rub[0], rub[2]) + e, Math.max(rub[1], rub[3]) + e, 0, 0, 0, 0, 0, 0, -1); }
      gl.clear(gl.COLOR_BUFFER_BIT); if (!n) return;
      gl.uniform3fv(u.ink, ink); gl.uniform4fv(u.land, land); gl.uniform4fv(u.rub, rub); gl.uniform3fv(u.push, push);
      flush();
    },
  };
}
