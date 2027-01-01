#version 300 es
// One thread of a darning stitch at a time. For every pixel: which counted thread is this, has it been worked yet,
// which way does its stitch run, and how does floss lying that way take the light.
precision highp float;precision highp int;precision highp sampler2D;
out vec4 o;
uniform vec2 uRes;
uniform vec4 uCam;    // thread in the middle of the picture (x, y), css px per thread, device px per css px
uniform vec3 uCell;   // threads in one cell (across, down) and from one column to the next
uniform vec3 uTurn;   // the column in the middle, and which columns lie left and right of it
uniform vec2 uDrift;  // keeps the weave still when the columns are renumbered
uniform float uFlip;  // how far the lozenges have turned over to show their words
uniform float uTime;  // minutes since the semester began
uniform vec3 uLight;  // where the light hangs, in css px from the middle, and how much of it is a pool
uniform vec2 uSlant;  // which way it leans: this decides which stitches shine
uniform vec3 uFocus;  // plot, how far the others have faded, lit ring (or -2)
uniform float uOff[6]; // which days of the week are off: their cloth is left plain
uniform float uVeil;  // how far all the silk has withdrawn, to leave plain cloth for reading
uniform vec3 uPick;   // plot, ring, how far its stitches are drawn out
uniform vec4 uMark;   // plot, ring to mark out, how clearly, how much light there is in all
uniform vec3 uSilk,uGround,uThread; // the floss, the cloth, the cotton used for marking out
uniform float uPlan;  // how clearly the whole figure is marked out
uniform float uFresh; // how brightly the last few stitches catch the light
uniform int uSS;
uniform sampler2D uData,uNoise;
const float COLS=6.,ROWS=14.,CORE=1.6; // CORE: the seed in the middle, in ring widths
float smoothN(vec2 p){return texture(uNoise,p/256.).r;}
float cellN(vec2 p){ivec2 i=ivec2(floor(p));return texelFetch(uNoise,ivec2((i.x+i.y*37)&255,(i.y+i.x*11)&255),0).g;}
vec4 rowOf(float id,int x){return texelFetch(uData,ivec2(x,int(id)),0);}

// A lozenge narrows as it turns over, the nearest column first.
float over_(vec2 at){return clamp(uFlip*1.9-(at.x*.11+at.y*.05),0.,1.);}
float turned(vec2 at){return max(.001,cos(1.5708*over_(at)));}

struct Thread{float dir,len,laid,id,ring,age;}; // dir: 1 across, 2 down, 0 bare cloth
Thread thread(vec2 c){
  Thread r=Thread(0.,1.,0.,-1.,0.,99.);
  vec2 g=floor(c/uCell.zy); float x=c.x-g.x*uCell.z;
  if(g.x==uTurn.x-1.)g.x=uTurn.y;else if(g.x==uTurn.x+1.)g.x=uTurn.z;
  if(x>=uCell.x||g.x<0.||g.x>=COLS||g.y<0.||g.y>=ROWS)return r;
  float id=texelFetch(uData,ivec2(int(g.x),40+int(g.y)),0).r;
  if(id<0.)return r;
  vec4 a=rowOf(id,0),b=rowOf(id,1); // column, row, hours, rings before the tests / rings after, motif, seed stitched
  vec2 hw=vec2(.5,.5*a.z)*uCell.xy,u=vec2(x-.5*uCell.x,c.y-(a.y+.5*a.z)*uCell.y),n=abs(u)/hw;
  float q=n.x+n.y; bool outer=q>=1.;
  if(!outer&&uFlip>0.){u.x/=turned(a.xy);n=abs(u)/hw;q=n.x+n.y;if(q>=1.)return r;}
  float k=outer?a.w+(q-1.)*b.x:q*(a.w+CORE)-CORE,ring=max(-1.,floor(k)),count=outer?b.x:a.w+CORE;
  bool across=b.y<2.?b.y<1.:b.y<4.?(u.x*u.y>0.)==(b.y<3.):b.y<6.?(n.x>n.y)==(b.y<5.):(u.x<0.)==(b.y<7.);
  if(outer)across=!across;
  r.id=id; r.ring=ring; r.len=(across?hw.x:hw.y)/count;
  if(ring<0.){r.len*=CORE;r.laid=max(0.,b.z);r.dir=b.z>0.?(across?1.:2.):0.;return r;}
  // a ring is laid clockwise from the top, a whole stitch at a time
  float w=across?n.y:n.x,lo=outer?(ring-a.w)/count:0.,hi=outer?1.:(ring+1.+CORE)/count,along=clamp((w-lo)/max(hi-lo,1e-4),0.,1.);
  float quad=u.x>=0.?(u.y<0.?0.:1.):(u.y>=0.?2.:3.);
  bool rising=(quad==0.||quad==2.)?!across:across;
  float t=(quad+(rising?along:1.-along))*.25,total=(hi-lo)*(across?hw.y:hw.x)*4.;
  vec4 d=rowOf(id,2+int(ring)); // start, end, missed
  float at=(uTime-d.x)/max(d.y-d.x,1.);
  r.age=at<1.2?(at-t)*total:99.; // stitches laid since this one
  r.laid=at<=0.?0.:at>=1.?1.:clamp((at-t)*total+.5,0.,1.);
  float out_=id==uPick.x&&ring==uPick.y?uPick.z:d.z;
  if(out_>0.)r.laid=min(r.laid,out_>=1.?0.:clamp((t-out_)*total+.5,0.,1.));
  // turned over, the lozenge is bare cloth for the words and the silk stands in the corners between them
  if(outer&&uFlip>0.){float f=over_(a.xy),j=ring-a.w,skip=floor((uCell.y*a.z<.5*uCell.x?.7:.44)*b.x);r.age=99.;
    r.laid=j<skip?min(r.laid,clamp((1.-f*1.4-t)*total+.5,0.,1.)):max(r.laid,clamp((f*1.45-.45*(j-skip)/b.x-t)*total,0.,1.));}
  r.dir=r.laid<=0.?0.:across?1.:2.;
  return r;
}
// Where a point lies between rings; whole numbers are the ends of stitches.
float ringAt(vec2 p,Thread l){
  vec4 a=rowOf(l.id,0),b=rowOf(l.id,1);
  vec2 n=abs(vec2(p.x-floor(p.x/uCell.z)*uCell.z-.5*uCell.x,p.y-(a.y+.5*a.z)*uCell.y))/(vec2(.5,.5*a.z)*uCell.xy);
  if(l.ring<a.w)n.x/=turned(a.xy);
  float q=n.x+n.y; return q>=1.?a.w+(q-1.)*b.x:q*(a.w+CORE)-CORE;
}
// What is still to come is only marked out: a fine running stitch where the next ring will go, and round the whole figure.
float line(float d,float width,float ppt){return smoothstep(.75/ppt,0.,abs(d)-width);}
float marks(vec2 p,Thread l,float ppt){
  vec2 g=floor(p/uCell.zy);if(g.x==uTurn.x-1.)g.x=uTurn.y;else if(g.x==uTurn.x+1.)g.x=uTurn.z;
  if(g.x<0.||g.x>=COLS||g.y<0.||g.y>=ROWS)return 0.;
  float id=texelFetch(uData,ivec2(int(g.x),40+int(g.y)),0).r;if(id<0.)return 0.;
  vec4 a=rowOf(id,0),b=rowOf(id,1);vec2 hw=vec2(.5,.5*a.z)*uCell.xy,u=vec2(p.x-floor(p.x/uCell.z)*uCell.z-.5*uCell.x,p.y-(a.y+.5*a.z)*uCell.y),n=abs(u)/hw;
  float q=n.x+n.y,slope=1./length(1./hw),wide=max(.45,.55/ppt),m=0.;if(n.x>1.)return 0.;
  // dashes are counted from the points of the lozenge, so they meet evenly at every corner
  if(id==uMark.x){float at=uMark.y<a.w?(uMark.y+.5+CORE)/(a.w+CORE):1.+(uMark.y+.5-a.w)/b.x,side=(q<=1.5?n.y/max(at,.01):n.y),count=max(3.,floor(length(hw)*min(at,1.)/9.));
    m=line((q-at)*slope,wide,ppt)*smoothstep(.0,.12,.27-abs(fract(side*count)-.5))*uMark.z;}
  if(uPlan>0.)m=max(m,line((q-1.)*slope,wide*.8,ppt)*uPlan*clamp(uCam.w,.5,1.)*step(l.dir,.5));
  if(b.z<.5&&b.z>=0.)m=max(m,line((q-CORE/(a.w+CORE))*slope,wide,ppt)*.9*(1.-uFlip));
  return m;
}
// From the middle of its own lozenge.
vec2 u_(vec2 p){vec2 g=floor(p/uCell.zy);if(g.x==uTurn.x-1.)g.x=uTurn.y;else if(g.x==uTurn.x+1.)g.x=uTurn.z;float id=texelFetch(uData,ivec2(int(clamp(g.x,0.,5.)),40+int(clamp(g.y,0.,13.))),0).r;vec4 a=rowOf(max(id,0.),0);return vec2(p.x-floor(p.x/uCell.z)*uCell.z-.5*uCell.x,p.y-(a.y+.5*a.z)*uCell.y);}
// Handspun cotton in plain weave: over, under, no two threads the same thickness.
vec3 khaddar(vec2 p,float ppt){
  // threads wander a little between their neighbours
  p+=.62*vec2(smoothN(vec2(p.y*.07,floor(p.x)*3.1)),smoothN(vec2(floor(p.y)*3.1+90.,p.x*.07)))+.5*vec2(smoothN(p.yx*.013),smoothN(p*.013+30.));
  vec2 c=floor(p),f=p-c-.5; bool over=mod(c.x+c.y,2.)<1.;
  float th=over?f.y:f.x,al=over?f.x:f.y,id=over?c.y:c.x+133.;
  float slub=.7+.5*smoothN(over?vec2(p.x*.21,c.y*9.7):vec2(c.x*9.7+50.,p.y*.21));
  float body=sqrt(max(0.,1.-pow(th*2./slub,2.)))*(1.-1.7*al*al);
  float hair=.84+.32*smoothN(over?vec2(p.x*3.,p.y*23.):vec2(p.x*23.,p.y*3.));
  float warp=.94+.12*smoothN(vec2(c.x*5.3,p.y*.05))+.1*(smoothN(vec2(p.x*.05,c.y*5.3+70.))-.5);
  float seen=uCam.z*2.,near=smoothstep(1.4,4.,seen)*smoothstep(.9,2.,ppt),cloud=.9+.2*(.6*smoothN(p*.05)+.4*smoothN(p*.17+40.));
  return uGround*mix(.7,.42+.47*body*hair,near)*cloud*mix(1.,warp,smoothstep(.4,1.6,seen))*1.42;
}
vec3 look(vec2 css,float ppt){
  vec2 p=uCam.xy+css/uCam.z,to=(uLight.xy-css)/360.;
  float pool=mix(1.,.62+.55/(1.+.3*dot(to,to)),uLight.z);
  vec3 cloth=khaddar(p+uDrift,ppt)*mix(1.,pool,.7);
  Thread l=thread(floor(p)+.5);
  float day=floor(p.x/uCell.z),off=day>=0.&&day<6.?uOff[int(day)]:0.;
  float away=l.id<0.?0.:max(max(uVeil,off),uFocus.y*step(.5,abs(l.id-uFocus.x)));
  cloth=mix(cloth,uThread*pool,marks(p,l,ppt)*(1.-away));
  if(l.dir<.5||away>=1.)return cloth;
  bool across=l.dir<1.5;
  float f=ringAt(across?vec2(p.x,floor(p.y)+.5):vec2(floor(p.x)+.5,p.y),l),s=clamp(l.ring<0.?(f+CORE)/CORE:f-l.ring,0.,1.);
  float e=(across?fract(p.y):fract(p.x))*2.-1.,row=across?floor(p.y):floor(p.x)+71.;
  float hand=cellN(vec2(row,l.ring*5.+l.id*3.+(across?step(fract(p.x/uCell.z)*uCell.z,.5*uCell.x):2.)));
  // how near we are decides the look; how many pixels there are decides only how soft an edge is
  float near=smoothstep(.9,3.4,uCam.z*2.),aa=.7/ppt,end=min(s,1.-s)*l.len;
  // the needle goes down a thread early or a thread late; nobody's hand is a machine
  float cover=smoothstep(-aa,aa,end-.34-.42*(hand-.3)*near-.34*e*e*near);
  if(l.laid<1.)cover*=1.-smoothstep(l.laid*l.len-aa,l.laid*l.len+aa,s*l.len);
  // floss is flat and untwisted: it shines across its own length, and bends where it dives.
  // From far off a whole patch is bright or dark by the way it lies; close to, the shine runs along every ring.
  vec3 H=normalize(normalize(vec3(uSlant+to*.2,1.))+vec3(0.,0.,1.));
  float loose=(smoothN(p*.11+l.ring*11.)-.5)*.2+(smoothN(p*.03)-.5)*.3,lie=(across?H.x:H.y)/H.z+loose*.75;
  float here=across?u_(p).x:u_(p).y,toward=(across?to.x:to.y)*.62;
  float bend=(l.ring<0.?toward+here/l.len*.45:toward*clamp(here/(l.len*.7),-1.,1.)+(1.-2.*s)*.5)+loose*1.1+(hand-.5)*.16;
  float broad=exp(-pow(lie/.27,2.)),tight=exp(-pow(bend/.2,2.)),soft=exp(-pow(bend/.5,2.));
  float shine=mix(broad,(across?.2:.1)+.36*soft+.54*tight,near);
  vec2 run=across?p.xy:p.yx;
  float strands=.5*smoothN(vec2(run.x*.05+hand*190.,run.y*9.))+.5*smoothN(vec2(run.x*.12+hand*70.,run.y*27.));
  float fine=mix(1.,.86+.28*strands,near),side=mix(.94,.74+.26*pow(max(0.,1.-e*e*e*e),.5),near),dive=mix(1.,.5+.5*smoothstep(-.3,2.,end),near);
  vec3 silk=mix(uSilk*vec3(.5,.41,.36),uSilk,min(1.,.12+1.*shine))+vec3(1.,.82,.46)*shine*shine*(.18+.14*near*strands);
  silk*=fine*side*dive*pool*1.06;
  if(uFresh>0.&&l.age>=0.)silk+=vec3(1.,.8,.45)*uFresh*exp(-l.age*.16)*(.16+.5*soft)*side*dive;
  if(uFocus.z>-1.5&&l.id==uFocus.x)silk*=l.ring==uFocus.z?1.1:.58;
  return mix(cloth*mix(l.laid<1.?1.:.5,1.,away),mix(silk,cloth,away),cover);
}
void main(){
  float ppt=uCam.z*uCam.w,n=float(uSS); vec3 c=vec3(0.);
  for(int i=0;i<uSS;i++)for(int j=0;j<uSS;j++){vec2 q=gl_FragCoord.xy+(vec2(float(i),float(j))+.5)/n-.5-uRes*.5;c+=look(vec2(q.x,-q.y)/uCam.w,ppt*(uSS>1?1.4:1.));}
  c*=uMark.w/(n*n);
  o=vec4(pow(max(c,0.),vec3(1./2.2))+(texelFetch(uNoise,ivec2(gl_FragCoord.xy)&255,0).g-.5)/255.,1.);
}
