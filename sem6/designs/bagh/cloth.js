// Draws the cloth. Nothing here knows about dates or screens: it gets a plan, a camera, a moment and a light.
import source from './cloth.glsl';
import { ROWS, CW } from './garden.js';
import { createFlat } from './flat.js';

const VERTEX = '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const linear = hex => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
const W = 32, H = 56;

export function createCloth(canvas, { silk = '#d99a30', ground = '#40191c', thread = '#c99f86' } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power', preserveDrawingBuffer: true });
  if (!gl) return createFlat(canvas);
  let U, ready = false, plots = [], data = new Float32Array(W * H * 4);

  // The browser compiles in its own time and the words do not wait for it.
  function setup() {
    const shader = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); return s; }, later = gl.getExtension('KHR_parallel_shader_compile');
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX)); gl.attachShader(program, shader(gl.FRAGMENT_SHADER, source)); gl.linkProgram(program);
    return new Promise(done => { const look = () => { if (later && !gl.getProgramParameter(program, later.COMPLETION_STATUS_KHR) && !gl.isContextLost()) { setTimeout(look, 8); return; } finish(program); done(); }; look(); });
  }
  function finish(program) {
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'The cloth could not be drawn');
    gl.useProgram(program);
    U = Object.fromEntries(['uRes', 'uCam', 'uCell', 'uTurn', 'uDrift', 'uFlip', 'uMark', 'uPlan', 'uThread', 'uTime', 'uLight', 'uSlant', 'uFocus', 'uPick', 'uSilk', 'uGround', 'uSS', 'uFresh', 'uVeil', 'uOff', 'uData', 'uNoise'].map(n => [n, gl.getUniformLocation(program, n)]));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, 'a'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, 256, 256, 0, gl.RG, gl.UNSIGNED_BYTE, noise());
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.REPEAT);
    gl.uniform1i(U.uData, 0); gl.uniform1i(U.uNoise, 1);
    gl.uniform3fv(U.uSilk, linear(silk)); gl.uniform3fv(U.uGround, linear(ground)); gl.uniform3fv(U.uThread, linear(thread));
    upload(); ready = true;
  }
  function noise() { // one seed, so the same cloth has the same hand every time
    let s = 20270104; const rnd = () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0), ((s ^ (s >>> 13)) >>> 0) / 2 ** 32);
    return Uint8Array.from({ length: 256 * 256 * 2 }, () => rnd() * 256);
  }
  function upload() {
    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, H, 0, gl.RGBA, gl.FLOAT, data);
  }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; });
  canvas.addEventListener('webglcontextrestored', () => setup().then(() => api.onrestore?.()));

  const api = {
    get ready() { return ready; },
    // saturday: the weekday whose lozenges also stand in a sixth column, or -1
    plan(next, saturday = -1) {
      plots = next; data.fill(0);
      const put = (x, y, ...v) => data.set(v, (y * W + x) * 4);
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < 6; x++) put(x, 40 + y, -1);
      for (const p of plots) {
        put(0, p.i, p.col, p.row, p.hours, p.before || 1); put(1, p.i, Math.max(1, p.rings.length - p.before), p.motif, p.bare ? -1 : p.block.undecided ? 0 : 1);
        for (let h = 0; h < p.hours; h++) { put(p.col, 40 + p.row + h, p.i); if (p.col === saturday) put(5, 40 + p.row + h, p.i); }
        p.rings.forEach((r, k) => put(2 + k, p.i, r.start, r.end, r.missed ? 1 : 0, 0));
      }
      if (ready) upload();
    },
    // view: x, y (thread in the middle), z (px per thread), cellH, pitch, col, left, right, time, light [x, y, strength], slant [x, y],
    // focus [plot, amount, ring], pick [plot, ring, amount], mark [plot, ring, amount, light], flip, drift, fresh, clip [x, y, w, h], dpr, ss
    draw(view, w, h) {
      if (!ready) return;
      const dpr = view.dpr, pw = Math.round(w * dpr), ph = Math.round(h * dpr);
      if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; } gl.viewport(0, 0, pw, ph);
      if (view.clip) { const [x, y, cw, ch] = view.clip, l = Math.floor(x * dpr) - 2, b = Math.floor((h - y - ch) * dpr) - 2; gl.enable(gl.SCISSOR_TEST); gl.scissor(l, b, Math.ceil(cw * dpr) + 5, Math.ceil(ch * dpr) + 5); } else gl.disable(gl.SCISSOR_TEST);
      gl.uniform2f(U.uRes, pw, ph); gl.uniform4f(U.uCam, view.x, view.y, view.z, dpr); gl.uniform3f(U.uCell, CW, view.cellH, view.pitch || CW);
      const c = view.col ?? 2; gl.uniform3f(U.uTurn, c, view.left ?? c - 1, view.right ?? c + 1); gl.uniform1f(U.uFlip, view.flip || 0); gl.uniform2f(U.uDrift, view.drift || 0, 0); gl.uniform4fv(U.uMark, view.mark || [-1, -1, 0, 1]); gl.uniform1f(U.uPlan, view.plan || 0);
      gl.uniform1f(U.uTime, view.time); gl.uniform3fv(U.uLight, view.light); gl.uniform2fv(U.uSlant, view.slant); gl.uniform3fv(U.uFocus, view.focus); gl.uniform3fv(U.uPick, view.pick);
      gl.uniform1f(U.uFresh, view.fresh || 0); gl.uniform1f(U.uVeil, view.veil || 0); gl.uniform1fv(U.uOff, view.off || [0, 0, 0, 0, 0, 0]); gl.uniform1i(U.uSS, view.ss || 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
  api.begun = setup();
  return api;
}
