// Draws the wall. Knows nothing about classes: it is handed numbers and lays light on plaster.
import QUAD from './quad.glsl';
import PLASTER from './plaster.glsl';
import LIGHT from './light.glsl';
import { shadows } from './things.js';

export function createWall(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  if (!gl) return null;
  let light, at, plaster, things, words;
  const shader = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const program = frag => {
    const p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, QUAD)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(p);
    return p;
  };
  const texture = fill => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); fill();
    return t;
  };
  const clamp = () => { for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); };

  function build() {
    const size = 1024, p = program(PLASTER), f = gl.createFramebuffer();
    plaster = texture(() => {
      gl.texStorage2D(gl.TEXTURE_2D, 11, gl.RGBA8, size, size);
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, plaster, 0);
    gl.viewport(0, 0, size, size); gl.useProgram(p); gl.uniform1f(gl.getUniformLocation(p, 'uSize'), size); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteProgram(p);
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    things = texture(() => { const l = shadows(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, l.size, l.size, 0, gl.RGBA, gl.UNSIGNED_BYTE, l.data); clamp(); });
    words = new Map();
    light = program(LIGHT); gl.useProgram(light); at = {};
    for (let i = 0, n = gl.getProgramParameter(light, gl.ACTIVE_UNIFORMS); i < n; i++) { const u = gl.getActiveUniform(light, i); at[u.name] = gl.getUniformLocation(light, u.name); }
    gl.uniform1i(at.uPlaster, 0); gl.uniform1i(at.uThings, 1); gl.uniform1i(at.uWordA, 2); gl.uniform1i(at.uWordB, 3);
  }
  build();
  return {
    rebuild: build,
    hasWord: key => words.has(key),
    addWord(key, { data, w, h }) { words.set(key, texture(() => { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); clamp(); })); },
    clearWords() { for (const t of words.values()) gl.deleteTexture(t); words.clear(); },
    // u: uniform name to numbers. a and b: keys of the words in the two slots, or null for a pane.
    draw(u, a, b) {
      if (gl.isContextLost()) return;
      gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(light);
      [plaster, things, words.get(a) || things, words.get(b) || things].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
      for (const k in u) { const v = u[k]; if (at[k]) typeof v === 'number' ? gl.uniform1f(at[k], v) : gl[`uniform${v.length}fv`](at[k], v); }
      gl.uniform2f(at.uRes, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
