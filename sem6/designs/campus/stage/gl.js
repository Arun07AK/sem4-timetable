// The renderer: one soft key light with real shadows, a gentle sky, colour bouncing between parts, matte vinyl, cloth, gloss and glass.
// Written for Bruno only, which is much smaller than a library that can do everything.
import { V, M } from './math.js';

const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;\n';
export const BALLS = 18, SOLES = 8;

const SKIN = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aJ; layout(location=3) in vec4 aW; layout(location=4) in float aA; layout(location=5) in vec2 aU; layout(location=6) in vec3 aC;
uniform vec4 uSkin[72]; uniform vec4 uBox; // rest pose = aP * uBox.w + uBox.xyz
void skin(out vec3 P, out vec3 N, out vec3 X, out vec3 Y){ vec4 p=vec4(aP*uBox.w+uBox.xyz,1.); ivec4 j=ivec4(aJ)*3; vec4 a=uSkin[j.x]*aW.x+uSkin[j.y]*aW.y+uSkin[j.z]*aW.z+uSkin[j.w]*aW.w, b=uSkin[j.x+1]*aW.x+uSkin[j.y+1]*aW.y+uSkin[j.z+1]*aW.z+uSkin[j.w+1]*aW.w, c=uSkin[j.x+2]*aW.x+uSkin[j.y+2]*aW.y+uSkin[j.z+2]*aW.z+uSkin[j.w+2]*aW.w; P=vec3(dot(a,p),dot(b,p),dot(c,p)); N=vec3(dot(cross(b.xyz,c.xyz),aN),dot(cross(c.xyz,a.xyz),aN),dot(cross(a.xyz,b.xyz),aN)); X=vec3(a.x,b.x,c.x); Y=vec3(a.y,b.y,c.y); } // the turned-round inverse, so a longer limb keeps its roundness
`;
// Round parts and limbs block the sky for each other and pass their colour on: the shirt warms the chin, an arm darkens the shirt beside it. Each is a ball, or a ball drawn out to a second end.
const BOUNCE = `
uniform vec4 uBall[${BALLS}]; uniform vec4 uTail[${BALLS}]; uniform vec3 uTint[${BALLS}]; uniform int uBalls;
vec4 around(vec3 P, vec3 N){ float open=1.; vec3 got=vec3(0.); for(int i=0;i<uBalls;i++){ vec3 a=uBall[i].xyz, e=uTail[i].xyz-a; float ee=dot(e,e); vec3 d=a+e*(ee>0.?clamp(dot(P-a,e)/ee,0.,1.):0.)-P; float r=uBall[i].w, l=max(length(d),r*.98), k=clamp(dot(N,d)/l*.5*(1.+r/l),0.,1.)*(r*r)/(l*l); k=min(k,1.)*uTail[i].w; open*=1.-k; got+=uTint[i]*k; } return vec4(got,open); }
`;
const SHADOW = `
uniform sampler2D uDepth; uniform sampler2DShadow uShade; uniform mat4 uLight; uniform vec4 uSoft; // width of the light as a slope, units across the shadow map, depth range, smallest blur
vec2 disc(int i, float n, float turn){ float r=sqrt((float(i)+.5)/n), a=float(i)*2.39996323+turn; return vec2(cos(a),sin(a))*r; }
`;

const DEPTH_VS = HEAD + SKIN + 'uniform mat4 uLight; void main(){ vec3 P,N,X,Y; skin(P,N,X,Y); gl_Position=uLight*vec4(P,1.); }';
const DEPTH_FS = HEAD + 'void main(){}';

const BODY_VS = HEAD + SKIN + BOUNCE + `
uniform mat4 uView; uniform vec3 uEye, uOver; uniform float uBare; out vec3 vP, vN, vR, vM, vX, vY; out vec4 vB; out float vA; out vec2 vU; out vec3 vC;
void main(){ skin(vP,vN,vX,vY); vM=aN; vec3 n=normalize(vN); vB=around(vP,n); vA=mix(aA,max(aA,aU.x),uBare); vU=aU; vC=aC; vR=aP*uBox.w+uBox.xyz;
  gl_Position=uView*vec4(vP+normalize(uEye-vP)*uOver.x*clamp((vR.y-uOver.y)/(uOver.z-uOver.y),0.,1.),1.); } // one layer of cloth held just in front of the next, along the line of sight, so that it cannot be pricked
`;
const LIGHTS = `
uniform vec3 uKey, uSky, uFront, uUp, uSide, uAir, uL, uEye; uniform float uGain;
vec3 sky(vec3 n){ return max(uSky+uUp*n.y+uFront*n.z+uSide*n.x,vec3(0.)); }
vec3 film(vec3 c){ c=max(c*uGain,vec3(0.)); return mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c)); }
float speck(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
`;
const BODY_FS = HEAD + SHADOW + LIGHTS + `
in vec3 vP, vN, vR, vM, vX, vY; in vec4 vB; in float vA; in vec2 vU; in vec3 vC; out vec4 o;
uniform vec3 uCol, uBleed, uSheen; uniform vec4 uMat; // wrap, gloss strength, roughness, sheen
uniform vec4 uGrain; // fibre: size, relief, flecks. Last: shade of the sewing, 0 for none, below 0 for the notches of a sole
uniform int uPic; uniform sampler2D uMap, uCloth; uniform int uTaps; uniform float uFade;
float lit(vec3 P, vec3 N){
  vec4 s=uLight*vec4(P+N*.008,1.); vec3 q=s.xyz*.5+.5; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) return 1.;
  float turn=speck(gl_FragCoord.xy)*6.2832, n=float(uTaps), b=0., c=0., R=uSoft.x*.28/uSoft.y;
  for(int i=0;i<uTaps;i++){ float d=texture(uDepth,q.xy+disc(i,n,turn)*R).r; if(d<q.z-.002){ b+=d; c+=1.; } }
  if(c<.5) return 1.; float gap=(q.z-b/c)*uSoft.z, r=max(gap*uSoft.x,uSoft.w)/uSoft.y, a=0.; for(int i=0;i<uTaps;i++) a+=texture(uShade,vec3(q.xy+disc(i,n,turn+1.)*r,q.z-.0015)); return mix(1.,a/n,min(c/(n*.16),1.)); }
void main(){
  vec3 Ng=normalize(vN), N=Ng, E=normalize(uEye-vP); if(!gl_FrontFacing) N=Ng=-Ng;
  vec3 alb=uCol*vC; float dust=0.;
  if(uGrain.x>0.){ // fibres: one small picture laid on from the front, the side and above, fixed to the body at rest, so nothing swims
    vec3 p=vR*uGrain.x, w=vM*vM; w*=w; w/=w.x+w.y+w.z; vec4 a=texture(uCloth,p.xy)-.5, b=texture(uCloth,p.zy+.37)-.5, c=texture(uCloth,p.xz+.71)-.5; dust=a.z*w.z+b.z*w.x+c.z*w.y; float cloud=a.w*w.z+b.w*w.x+c.w*w.y;
    vec3 g=vec3(a.x*w.z+c.x*w.y,a.y*w.z+b.y*w.x,b.x*w.x+c.y*w.y), h=vX*g.x+vY*g.y+cross(vX,vY)*g.z; N=normalize(N-(h-N*dot(h,N))*uGrain.y); alb*=1.+dust*uGrain.z+cloud*uGrain.z*.3; }
  float sew=1.; if(uGrain.w!=0.&&vU.x>.02){ float u=vU.y*16., e=fwidth(u), m=uGrain.w>0.?.30:.045, d=1.-smoothstep(m-e,m+e,abs(fract(u+.5)-.5)), on=smoothstep(.45,.9,vU.x); d=mix(d,m*2.,smoothstep(.35,.9,e)); alb*=mix(1.,abs(uGrain.w),d*on); if(uGrain.w>0.) sew=1.-.22*smoothstep(0.,.6,vU.x)*(1.-on*d); } // dashes of thread, or the notches of a tread
  if(uPic==1){ vec4 t=texture(uMap,vU); alb=mix(alb,t.rgb*t.rgb,t.a); }
  float ndl=dot(N,uL), ndv=clamp(dot(N,E),0.,1.), base=pow(clamp(vA,0.,1.),1.35)*sew, open=base*vB.a, s=mix(1.,lit(vP,Ng),smoothstep(-.35,.15,ndl));
  vec3 w=vec3(uMat.x)+uBleed*.45, k=clamp((ndl+w)/(1.+w),0.,1.);
  s=mix(s,1.,uFade); vec3 shade=vec3(s)+uBleed*.4*s*(1.-s);
  // light that bounces about in a crease takes on the colour of the crease: pale ones stay pale, dark ones go dark
  vec3 deep=max(vec3(open),((open*(2.0404*alb-.3324)-(4.7951*alb-.6417))*open+(2.7552*alb+.6903))*open);
  vec3 amb=sky(N)*deep+vB.rgb*(uKey*.30+uSky*.55)*base;
  vec3 c=alb*(uKey*k*shade*mix(1.,base,.45)+amb);
  vec3 H=normalize(uL+E), R=reflect(-E,N); float a=uMat.z*uMat.z+.02, h=max(dot(N,H),0.), D=a*a/pow(h*h*(a*a-1.)+1.,2.)/3.1416, F=.04+.96*pow(1.-clamp(dot(E,H),0.,1.),5.);
  float rim=pow(1.-ndv,4.), front=step(.9,uMat.y); // polished parts mirror a soft window where the light comes from and the pale floor below
  vec3 X=normalize(vec3(uL.z,0.,-uL.x)), Y=cross(uL,X); float win=(1.-smoothstep(.30,.42,abs(dot(R,X))))*(1.-smoothstep(.22,.34,abs(dot(R,Y))))*smoothstep(.2,.5,dot(R,uL));
  c+=uMat.y*(uKey*D*F*1.5*max(ndl+.1,0.)*s*(1.-.8*front)+front*win*uKey*.22*s+sky(R)*open*(.035+.5*rim*(1.-uMat.z))*mix(1.,.5+.4*smoothstep(.1,-.6,R.y),front));
  c+=uSheen*uMat.w*pow(1.-ndv,2.6)*(amb+uKey*k*s*.5)*(1.+dust*1.5);
  c+=uAir*open*(.4+.6*k*s); // a low bright sun puts a film of light on dark things too
  o=vec4(film(c)+(speck(gl_FragCoord.xy+7.)-.5)/255.,1.);
}`;

const FLAT_VS = HEAD + 'layout(location=0) in vec3 aP; layout(location=5) in vec2 aU; uniform mat4 uView; out vec3 vP; out vec2 vU; void main(){ vP=aP; vU=aU; gl_Position=uView*vec4(aP,1.); }';
// How much of the key light and of the sky reaches the wall, the ledge or the floor. Drawn small, because it is soft anyway.
const CATCH_FS = HEAD + SHADOW + BOUNCE + `
in vec3 vP; in vec2 vU; out vec4 o; uniform vec3 uN, uL; uniform ivec2 uMany; uniform float uBias;
// Under a wide light the shadow is so soft that his round parts are enough to work it out exactly, without any grain.
float thrown(vec3 P){ float lit=1.; for(int i=0;i<uBalls;i++){ vec3 a=uBall[i].xyz-P, e=uTail[i].xyz-uBall[i].xyz, f=e-uL*dot(e,uL), g=a-uL*dot(a,uL); float ff=dot(f,f); vec3 q=a+e*(ff>1e-7?clamp(-dot(g,f)/ff,0.,1.):0.); float t=dot(q,uL), r=uBall[i].w*1.1, w=max(t*uSoft.x,.002); if(t>0.) lit*=1.-(1.-smoothstep(-1.,1.,(length(q-uL*t)-r)/w))*min(1.,r*r/(w*w)); } return lit; }
void main(){
  vec4 s=uLight*vec4(vP+uN*.002,1.); vec3 q=s.xyz*.5+.5; float key=1.;
  if(uSoft.x>.15) key=thrown(vP); else if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.){ float n=float(uMany.x), b=0., c=0., z=min(q.z,1.), R=min(uSoft.x*z*uSoft.z*.5,uSoft.x*.9)/uSoft.y;
    for(int i=0;i<uMany.x;i++){ vec2 d=disc(i,n,0.); float t=texture(uDepth,q.xy+d*R).r, l=(z-t)*uSoft.z; if(l>.002&&length(d)*R*uSoft.y<=l*uSoft.x*1.5+.01){ b+=t; c+=1.; } }
    if(c>.5){ float gap=(z-b/c)*uSoft.z, r=max(gap*uSoft.x,uSoft.w)/uSoft.y, a=0., m=0.; n=float(uMany.y); for(int i=0;i<uMany.y;i++){ vec2 d=disc(i,n,.7); float w=1.-.55*dot(d,d); a+=w*texture(uShade,vec3(q.xy+d*r,z-uBias)); m+=w; } key=a/m; } }
  vec4 r=around(vP,uN); o=vec4(key,r.a,0.,1.);
}`;
const RECEIVE_FS = HEAD + LIGHTS + `
in vec3 vP; in vec2 vU; out vec4 o; uniform sampler2D uCatch; uniform vec2 uSize; uniform vec3 uDark, uDeep; uniform vec4 uHow; // key strength, sky strength, fade start, fade end (from the middle)
uniform vec3 uN; uniform vec4 uSole[${SOLES}]; uniform int uSoles; uniform float uWide; const float SHOE=.06;
// Under a shoe the floor is almost black where the sole touches it. From there the dark runs out softly to the side away from the light,
// as far as the shoe is high, and a lifted shoe leaves only a wide, faint patch. x: how much is covered. y: how close a shoe is.
vec2 under(vec3 P){ float open=1., near=0., n=max(dot(uL,uN),.3); vec3 l=(uL/n-uN*dot(uL,uN)/n)*uWide; for(int i=0;i+1<uSoles;i+=2){ vec3 a=uSole[i].xyz-P, e=uSole[i+1].xyz-uSole[i].xyz, f=e-uN*dot(e,uN); float ff=max(dot(f,f),1e-6), t=clamp(-dot(a,f)/ff,0.,1.), h=max(dot(a+e*t,uN),0.), y=h;
  for(int k=0;k<2;k++){ vec3 d=a+e*t; d-=uN*dot(d,uN); y=clamp(dot(d,l)/max(dot(l,l),1e-6),h,h+SHOE*uWide); t=clamp(-dot(a-l*y,f)/ff,0.,1.); }
  vec3 d=a+e*t; d-=uN*dot(d,uN)+l*y; float r=mix(uSole[i].w,uSole[i+1].w,t)-.003*(1.-uWide), x=length(d)-r, up=(y-h)/SHOE, w=mix(.0035+h*.95,.0045+h*.7,uWide)+(y-h)*.75, on=1.-smoothstep(.10,.22,h);
  open*=1.-(1.-smoothstep(-w*mix(.9,.5,uWide),w*mix(2.1,1.7,uWide),x))*mix(1.,.15,up)*mix(.92,1.,uWide)/(1.+h*mix(20.,14.,uWide))*on; near=max(near,(1.-smoothstep(0.,.42,x))*on); } return vec2(1.-open,near); }
void main(){ vec4 c=texture(uCatch,gl_FragCoord.xy/uSize); float e=1.-smoothstep(uHow.z,uHow.w,length(vU*2.-1.)); vec2 s=under(vP); float u=s.x*min(uHow.y*(1.5+.3*uWide),1.), k=(1.-c.r)*uHow.x*(1.+.8*uWide*s.y)*e, a=(1.-(1.-(1.-c.g)*uHow.y)*(1.-u))*e, t=1.-(1.-k)*(1.-a); vec3 col=mix(uDark,uDeep,a); t=clamp(t+(speck(gl_FragCoord.xy)-.5)/255.,0.,1.); o=vec4(col*t,t); }`;
const PLATE_FS = HEAD + 'in vec3 vP; in vec2 vU; out vec4 o; uniform sampler2D uMap; uniform float uFade; void main(){ o=texture(uMap,vU)*uFade; }';

export class Gl {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'low-power', depth: true, stencil: false });
    if (!gl) throw new Error('no WebGL2');
    this.canvas = canvas; this.progs = {}; this.count = { tris: 0, draws: 0 };
    for (const [n, v, f] of [['depth', DEPTH_VS, DEPTH_FS], ['body', BODY_VS, BODY_FS], ['catch', FLAT_VS, CATCH_FS], ['receive', FLAT_VS, RECEIVE_FS], ['plate', FLAT_VS, PLATE_FS]]) this.program(n, v, f);
    this.raw = gl.createSampler(); this.cmp = gl.createSampler();
    for (const [s, f] of [[this.raw, gl.NEAREST], [this.cmp, gl.LINEAR]]) { gl.samplerParameteri(s, gl.TEXTURE_MIN_FILTER, f); gl.samplerParameteri(s, gl.TEXTURE_MAG_FILTER, f); gl.samplerParameteri(s, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.samplerParameteri(s, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
    gl.samplerParameteri(this.cmp, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.samplerParameteri(this.cmp, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    this.cloth = this.texture(fibres(128), 128, 128, { mips: true, tile: true }); this.soles = [];
    this.white = this.texture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    this.size = 1024; this.taps = [20, 36, 8];
  }
  program(name, vs, fs) {
    const gl = this.gl, p = gl.createProgram(), made = [];
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); made.push(h); }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(name + ': ' + gl.getProgramInfoLog(p) + made.map(h => gl.getShaderInfoLog(h) || '').join('\n'));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
    return (this.progs[name] = { p, u });
  }
  // Pixels with a width and height, or any picture element.
  texture(data, w, h, { mips = false, tile = false } = {}) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !w);
    if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); const edge = tile ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, edge); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, edge);
    return t;
  }
  // { count, pos, nrm, joints, weights, ao, uv, col, idx, box }: typed arrays. Whole numbers are read as fractions of their range.
  mesh(m) {
    const gl = this.gl, vao = gl.createVertexArray(), bufs = {}, kind = a => (a instanceof Float32Array ? gl.FLOAT : a instanceof Int16Array ? gl.SHORT : a instanceof Int8Array ? gl.BYTE : a instanceof Uint16Array ? gl.UNSIGNED_SHORT : gl.UNSIGNED_BYTE);
    gl.bindVertexArray(vao);
    [['pos', 0], ['nrm', 1], ['joints', 2], ['weights', 3], ['ao', 4], ['uv', 5], ['col', 6]].forEach(([k, loc]) => {
      const a = m[k]; if (!a) return; const n = a.length / m.count, b = (bufs[k] = gl.createBuffer());
      gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, m.morphs ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, n === 4 && loc < 2 ? 3 : n, kind(a), loc !== 2, n * a.BYTES_PER_ELEMENT, 0);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { ...m, vao, bufs, n: m.idx.length, type: m.idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT };
  }
  refill(mesh, k, a) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, mesh.bufs[k]); gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW); }
  // A flat picture or a surface that catches shadow: four corners, going round from the lower left.
  quad(c, uv = [[0, 1], [1, 1], [1, 0], [0, 0]]) { return { ...this.mesh({ count: 4, pos: new Float32Array(c.flat()), uv: new Float32Array(uv.flat()), idx: new Uint16Array([0, 1, 2, 0, 2, 3]) }), n3: V.norm(V.cross(V.sub(c[1], c[0]), V.sub(c[3], c[0]))) }; }

  #targets(cw, ch, soft) {
    const gl = this.gl, w = Math.max(2, Math.round(cw * soft)), h = Math.max(2, Math.round(ch * soft));
    if (this.shadowSize !== this.size) {
      this.shadowSize = this.size; if (this.depthTex) gl.deleteTexture(this.depthTex); else this.depthFb = gl.createFramebuffer();
      this.depthTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.depthTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.size, this.size);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.depthFb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.depthTex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    }
    if (this.catchW !== w || this.catchH !== h) {
      this.catchW = w; this.catchH = h; if (this.catchTex) gl.deleteTexture(this.catchTex); else this.catchFb = gl.createFramebuffer();
      this.catchTex = this.texture(null, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, this.catchFb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.catchTex, 0);
    }
  }
  #use(name) { const { p, u } = this.progs[name]; this.gl.useProgram(p); return u; }
  put(m) { // attributes a mesh does not have keep a sensible constant value
    const gl = this.gl; if (!m.joints) gl.vertexAttrib4f(2, 0, 0, 0, 0); if (!m.weights) gl.vertexAttrib4f(3, 1, 0, 0, 0); if (!m.ao) gl.vertexAttrib1f(4, 1); if (!m.uv) gl.vertexAttrib2f(5, 0, 0); if (!m.col) gl.vertexAttrib3f(6, 1, 1, 1);
    gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, m.type, 0); this.count.tris += m.n / 3; this.count.draws++;
  }
  #shadow(u, s) {
    const gl = this.gl; gl.uniformMatrix4fv(u.uLight, false, s.light.view); gl.uniform4f(u.uSoft, s.light.soft, s.light.reach * 2, s.light.deep, s.light.least);
    [[0, this.raw, u.uDepth], [1, this.cmp, u.uShade]].forEach(([n, how, at]) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, this.depthTex); gl.bindSampler(n, how); gl.uniform1i(at, n); });
  }
  #balls(u, balls) { const gl = this.gl, n = Math.min(BALLS, balls.length), a = new Float32Array(n * 4), b = new Float32Array(n * 4), c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const x = balls[i]; a.set([...x.p, x.r], i * 4); b.set([...(x.to || x.p), x.k ?? 1], i * 4); c.set(x.c, i * 3); } if (n) { gl.uniform4fv(u.uBall, a); gl.uniform4fv(u.uTail, b); gl.uniform3fv(u.uTint, c); } gl.uniform1i(u.uBalls, n); }
  #sky(u, s) { const gl = this.gl, k = s.sky; gl.uniform3fv(u.uKey, s.light.col); gl.uniform3fv(u.uL, s.light.dir); gl.uniform3fv(u.uSky, k.base); gl.uniform3fv(u.uUp, k.up); gl.uniform3fv(u.uFront, k.front); gl.uniform3fv(u.uSide, k.side); gl.uniform3fv(u.uAir, k.air || [0, 0, 0]); gl.uniform3fv(u.uEye, s.eye); gl.uniform1f(u.uGain, s.gain || 1); }

  // s: { view, eye, light, sky, balls, solids: [{ mesh, skin, mat, map }], catchers: [{ quad, dark, deep, key, sky, fade }], plates: [{ quad, map, fade }], after }
  draw(s, cw, ch) {
    const gl = this.gl; this.count.tris = this.count.draws = 0; this.#targets(cw, ch, s.softScale || 1); for (let i = 0; i < 4; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindSampler(i, null); }
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    // 1. what the light sees
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.depthFb); gl.viewport(0, 0, this.size, this.size); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    let u = this.#use('depth'); gl.uniformMatrix4fv(u.uLight, false, s.light.view);
    for (const o of s.solids) if (!o.ghost && !o.hide) { gl.uniform4fv(u.uSkin, o.skin); gl.uniform4fv(u.uBox, o.mesh.box || [0, 0, 0, 1]); this.put(o.mesh); }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    // 2. soft shadow on flat surfaces, small
    if (s.catchers.length) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.catchFb); gl.viewport(0, 0, this.catchW, this.catchH); gl.disable(gl.DEPTH_TEST); gl.clearColor(1, 1, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      u = this.#use('catch'); gl.uniformMatrix4fv(u.uView, false, s.view); this.#shadow(u, s); this.#balls(u, s.balls); gl.uniform2i(u.uMany, this.taps[0], this.taps[1]); gl.uniform1f(u.uBias, .0008); gl.uniform3fv(u.uL, s.light.dir);
      for (const c of s.catchers) { gl.uniform3fv(u.uN, c.quad.n3); this.put(c.quad); }
    }
    // 3. the picture
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    u = this.#use('body'); gl.uniformMatrix4fv(u.uView, false, s.view); this.#shadow(u, s); this.#balls(u, s.balls); this.#sky(u, s); gl.uniform1i(u.uTaps, this.taps[2]); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.cloth); gl.uniform1i(u.uCloth, 3); gl.activeTexture(gl.TEXTURE2); gl.uniform1i(u.uMap, 2);
    for (const o of s.solids) if (!o.hide) {
      const m = o.mat; gl.uniform4fv(u.uSkin, o.skin); gl.uniform4fv(u.uBox, o.mesh.box || [0, 0, 0, 1]); gl.uniform3fv(u.uCol, m.skin && s.sky.skin ? m.col.map((x, i) => x * s.sky.skin[i]) : m.col); gl.uniform3fv(u.uBleed, m.bleed); gl.uniform3fv(u.uSheen, m.sheenCol || m.col); gl.uniform4f(u.uMat, m.wrap, m.gloss, m.rough, m.sheen || 0); gl.uniform4fv(u.uGrain, m.grain || [0, 0, 0, 0]); gl.uniform1f(u.uFade, m.glow || 0); gl.uniform1f(u.uBare, o.bare || 0); gl.uniform3fv(u.uOver, o.over || [0, 0, 1]);
      gl.uniform1i(u.uPic, o.map ? 1 : 0); gl.bindTexture(gl.TEXTURE_2D, o.map || this.white); if (m.two) gl.disable(gl.CULL_FACE); else { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); }
      if (m.under) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(0, m.under); } this.put(o.mesh); if (m.under) gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    if (s.catchers.length) {
      u = this.#use('receive'); gl.uniformMatrix4fv(u.uView, false, s.view); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.catchTex); gl.uniform1i(u.uCatch, 3); gl.uniform2f(u.uSize, this.canvas.width, this.canvas.height);
      const f = this.soles.slice(0, SOLES); if (f.length) gl.uniform4fv(u.uSole, new Float32Array(f.flat())); gl.uniform1i(u.uSoles, f.length); gl.uniform3fv(u.uL, s.light.dir); gl.uniform1f(u.uWide, s.light.soft > .15 ? 1 : 0); // a low hard sun draws the feet by itself and keeps only the faint touch
      for (const c of s.catchers) { gl.uniform3fv(u.uN, c.quad.n3); gl.uniform3fv(u.uDark, c.dark); gl.uniform3fv(u.uDeep, c.deep); gl.uniform4fv(u.uHow, [c.key, c.sky, ...(c.fade || [9, 10])]); this.put(c.quad); }
    }
    for (const p of s.plates || []) if (p.map) { u = this.#use('plate'); gl.uniformMatrix4fv(u.uView, false, s.view); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, p.map); gl.uniform1i(u.uMap, 2); gl.uniform1f(u.uFade, p.fade ?? 1); this.put(p.quad); }
    s.after?.(this, s); gl.depthMask(true); gl.bindVertexArray(null);
  }
  // For extra passes such as glass: the same light, the same drawing.
  extra(name, s, fn) { const u = this.#use(name); this.#sky(u, s); this.gl.uniformMatrix4fv(u.uView, false, s.view); fn(u, this.gl); }
  destroy() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

// The light's own camera. dir points towards the light; centre and reach say what it has to cover.
export function lightView(dir, centre, reach, deep) {
  const z = V.norm(dir), x = V.norm(V.cross(Math.abs(z[1]) > .95 ? [0, 0, 1] : [0, 1, 0], z)), y = V.cross(z, x);
  return M.mul(M.ortho(reach, reach, 0, deep), M.look(V.mad(centre, z, deep * .5), x, y, z));
}

// Short fibres and a little unevenness, made here instead of loaded: slopes in red and green, height in blue, cloudiness in alpha. It repeats without a seam.
function fibres(n) {
  let a = 7; const die = () => ((a = Math.imul(a ^ (a >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296, at = (x, y) => ((y + n) % n) * n + (x + n) % n;
  const soft = (m, r) => { let g = m; for (const [dx, dy] of [[1, 0], [0, 1]]) { const o = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let v = 0, w = 0; for (let i = -3 * r | 0; i <= 3 * r; i++) { const k = Math.exp(-i * i / (2 * r * r)); v += g[at(x + i * dx + 8 * n, y + i * dy + 8 * n)] * k; w += k; } o[y * n + x] = v / w; } g = o; } return g; };
  const even = m => { let s = 0, q = 0; for (const v of m) { s += v; q += v * v; } s /= m.length; q = Math.sqrt(q / m.length - s * s); return m.map(v => (v - s) / q); };
  const raw = Float32Array.from({ length: n * n }, die), h = even(soft(raw, .75)), c = even(soft(raw.slice().reverse(), 5)), o = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; o.set([(h[at(x + 1, y)] - h[at(x - 1, y)]) * 50 + 128, (h[at(x, y + 1)] - h[at(x, y - 1)]) * 50 + 128, h[i] * 42 + 128, c[i] * 42 + 128].map(v => Math.max(0, Math.min(255, v))), i * 4); } return o;
}
