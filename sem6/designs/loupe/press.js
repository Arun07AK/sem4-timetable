// Prints letters with the graphics chip. Every stem, bar and bowl is one rectangle with a formula for its edge, and the
// whole screen goes out in one call, so moving all of it costs about as much as moving nothing.
// flat() is the same thing on an ordinary canvas, for pictures to share and for phones without WebGL.
const SIZE = 21, MOST = 3000;
const VERT = `#version 300 es
in vec2 q; in vec4 a,b,c,d; in vec4 e; in float f; uniform vec2 s; uniform float r;
out vec2 p; flat out vec4 A,B,C,D; flat out vec3 K; flat out float I,T;
void main(){ vec2 z=vec2(min(a.x,a.z),min(a.y,a.w))-1.5/r, w=vec2(max(a.x,a.z),max(a.y,a.w))+1.5/r; p=mix(z,w,q); A=a;B=b;C=c;D=d;K=e.rgb;T=e.a;I=f; gl_Position=vec4(p/s*vec2(2,-2)+vec2(-1,1),0,1); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 p; flat in vec4 A,B,C,D; flat in vec3 K; flat in float I,T; uniform float r; out vec4 o;
float box(vec2 p, vec4 k, vec4 c){ vec2 h=(k.zw-k.xy)*.5, q=p-k.xy-h; float R=q.x<0.?(q.y<0.?c.x:c.w):(q.y<0.?c.y:c.z); q=abs(q)-h+R; return min(max(q.x,q.y),0.)+length(max(q,0.))-R; }
void main(){ float d;
 if(T<.5){ d=box(p,A,B); if(C.z>C.x&&C.w>C.y) d=max(d,-box(p,C,B*I)); if(D.z>D.x) d=max(d,-box(p,D,vec4(0))); }
 else { float u=(p.y-A.y)/(A.w-A.y), m=(D.y-D.x)/(A.w-A.y); d=max((abs(p.x-mix(D.x,D.y,u))-D.z)/sqrt(1.+m*m), max(A.y-p.y,p.y-A.w)); if(T>1.5){ u=(p.x-A.x)/(A.z-A.x); m=(D.y-D.x)/(A.z-A.x); d=max((abs(p.y-mix(D.x,D.y,u))-D.z)/sqrt(1.+m*m), max(A.x-p.x,p.x-A.z)); } }
 float k=clamp(.5-d*r,0.,1.); if(k<=0.) discard; o=vec4(K*k,k); }`;

export function press(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) return null;
  const data = new Float32Array(SIZE * MOST); let n = 0, prog, buf, where, colour = [0, 0, 0], ready = false;
  const setup = () => {
    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; }; prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog); where = { s: gl.getUniformLocation(prog, 's'), r: gl.getUniformLocation(prog, 'r') };
    const q = gl.createBuffer(), iq = gl.getAttribLocation(prog, 'q'); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(iq); gl.vertexAttribPointer(iq, 2, gl.FLOAT, false, 0, 0);
    buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    ['a', 'b', 'c', 'd', 'e', 'f'].forEach((name, i) => { const l = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, i < 5 ? 4 : 1, gl.FLOAT, false, SIZE * 4, i * 16); gl.vertexAttribDivisor(l, 1); });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); return (ready = true);
  };
  if (!setup()) return null;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; }); canvas.addEventListener('webglcontextrestored', () => { setup(); self.onback?.(); });
  // Writes one part straight into the buffer: no arrays made, so nothing to tidy up halfway through a movement.
  const put = (x0, y0, x1, y1, shape) => { if (n >= MOST) return -1; const q = n++ * SIZE; data[q] = x0; data[q + 1] = y0; data[q + 2] = x1; data[q + 3] = y1; for (let i = q + 4; i < q + 16; i++) data[i] = 0; data[q + 16] = colour[0]; data[q + 17] = colour[1]; data[q + 18] = colour[2]; data[q + 19] = shape; data[q + 20] = 0; return q; };
  const line = (q, a, b, half) => { if (q < 0) return; data[q + 12] = a; data[q + 13] = b; data[q + 14] = half; };
  const self = {
    set ink(c) { colour = c; },
    start(W, H, dpr, paper) { n = 0; if (!ready) return; gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(...paper, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform2f(where.s, W, H); gl.uniform1f(where.r, dpr); },
    finish() { if (!ready || !n) return; gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, n * SIZE)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); },
    rect: (x0, y0, x1, y1) => { put(x0, y0, x1, y1, 0); },
    // A diagonal from (x0, y0) to (x1, y1) with level ends, t wide; or with upright ends, t high.
    slash: (x0, y0, x1, y1, t) => line(put(Math.min(x0, x1) - t / 2, y0, Math.max(x0, x1) + t / 2, y1, 1), x0, x1, t / 2),
    flag: (x0, y0, x1, y1, t) => line(put(x0, Math.min(y0, y1) - t / 2, x1, Math.max(y0, y1) + t / 2, 2), y0, y1, t / 2),
    // A ring: outside box and corners, inside box and how much tighter its corners are, and a window cut out of it.
    ring(o, c, O, i, I, cut) { const q = put(o[0], o[1], o[2], o[3], 0); if (q < 0) return; for (let k = 0; k < 4; k++) { data[q + 4 + k] = c[k] * O; if (i) data[q + 8 + k] = i[k]; if (cut) data[q + 12 + k] = cut[k]; } data[q + 20] = O > 0 ? I / O : 0; },
  };
  return self;
}
const css = c => `rgb(${c.map(v => Math.round(v * 255)).join(' ')})`;
export function flat(ctx) {
  const poly = (...p) => { ctx.beginPath(); p.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); ctx.fill(); };
  return {
    set ink(c) { ctx.fillStyle = css(c); },
    start(W, H, dpr, paper) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = css(paper); ctx.fillRect(0, 0, W, H); }, finish() {},
    rect: (x0, y0, x1, y1) => ctx.fillRect(x0, y0, x1 - x0, y1 - y0),
    slash: (x0, y0, x1, y1, t) => poly([x0 - t / 2, y0], [x0 + t / 2, y0], [x1 + t / 2, y1], [x1 - t / 2, y1]),
    flag: (x0, y0, x1, y1, t) => poly([x0, y0 - t / 2], [x1, y1 - t / 2], [x1, y1 + t / 2], [x0, y0 + t / 2]),
    ring(o, c, O, i, I, cut) {
      if (cut) { const hole = new Path2D(); hole.rect(o[0] - 9, o[1] - 9, o[2] - o[0] + 18, o[3] - o[1] + 18); hole.rect(cut[0], cut[1], cut[2] - cut[0], cut[3] - cut[1]); ctx.save(); ctx.clip(hole, 'evenodd'); }
      ctx.beginPath(); ctx.roundRect(o[0], o[1], o[2] - o[0], o[3] - o[1], c.map(k => k * O)); if (i) ctx.roundRect(i[0], i[1], i[2] - i[0], i[3] - i[1], c.map(k => k * I)); ctx.fill('evenodd'); if (cut) ctx.restore();
    },
  };
}
