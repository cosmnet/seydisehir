import * as THREE from 'three'
// Facade "uber" material: walls + roofs in a single draw call per tile, and the detail material (balconies, glass, props).
const COMMON = /* glsl */`
float h1(vec2 p){p=fract(p*vec2(123.34,456.21)+.137);p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vno(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float cov(vec2 p,vec2 lo,vec2 hi,vec2 f){vec2 a=smoothstep(lo-f,lo+f,p)*(1.-smoothstep(hi-f,hi+f,p));return a.x*a.y;}
float ln(float x,float w,float f){return (1.-smoothstep(w-f,w+f,abs(x)))*min(1.,w*2./max(f,1e-4)+.0001);}
float gR=.88,gM=0.,gG=0.,gNs=1.;vec3 gE=vec3(0.);
`
const FAC = /* glsl */`
varying vec4 vB;varying vec4 vI;varying vec3 vC;varying vec3 vA;varying vec3 vW;varying vec3 vNw;varying float vS;
uniform sampler2D tPl;uniform sampler2D tPn;uniform sampler2D tRf;uniform sampler2D tRn;uniform float uNight;
vec3 gTn=vec3(0.,0.,1.);
void win(inout vec3 col,vec2 p,vec2 lo,vec2 hi,float dep,vec3 V,vec2 f,vec2 id,float fade,vec3 frame,float cell){
  float m=cov(p,lo,hi,f);
  vec2 s=V.xy/max(V.z,.14);
  vec2 q=p-s*dep;
  float g=cov(q,lo,hi,f),mid=(lo.x+hi.x)*.5,hw=(hi.x-lo.x)*.5;
  float r=h1(id),r2=h1(id+7.7),r3=h1(id+3.1);
  float fr=1.-cov(q,lo+.075,hi-.075,f);
  float mo=r3<.7?0.:hw*.36;
  if(hw>.45)fr=max(fr,ln(q.x-mid-mo,.045,f.x));
  // inside of the room
  vec2 q2=p-s*1.6;
  vec3 room=vec3(.045,.048,.052);
  room=mix(room,vec3(.13,.125,.115),smoothstep(hi.y+.25,hi.y+.3,q2.y));
  room=mix(room,vec3(.10,.09,.075)*(.6+.8*r2),smoothstep(hw+.5,hw+.55,abs(q2.x-mid)));
  room=mix(room,vec3(.07,.05,.035),1.-smoothstep(.1,.15,q2.y));
  float cur=0.;vec3 cc=mix(vec3(.80,.78,.72),vec3(.72,.66,.56),r2);
  vec2 q3=p-s*(dep+.1);
  float fold=.80+.20*sin(q3.x*46.+3.*sin(q3.x*9.+r*20.));fold=mix(fold,.8,clamp(f.x*30.,0.,1.));
  if(r<.42)cur=.88;
  else if(r<.64)cur=.92*smoothstep(hw*.45-f.x,hw*.45+f.x,abs(q3.x-mid+hw*.12*(r2-.5)));
  else if(r<.80){cur=.95*smoothstep(-f.y,f.y,q3.y-mix(lo.y+.15,hi.y-.25,r2));fold=.9+.1*step(.5,fract(q3.y*14.));fold=mix(fold,.93,clamp(f.y*20.,0.,1.));}
  vec3 gl=mix(room,cc*fold*.62,cur);
  gl*=mix(.5,1.,smoothstep(0.,.28,hi.y-q.y));
  float lit=step(r2,.46)*uNight;
  vec3 warm=mix(vec3(1.,.66,.32),r3>.72?vec3(.75,.86,1.):vec3(1.,.78,.5),r3);
  vec3 em=lit*warm*mix(.30,.50*fold,cur)*(.5+.9*r);
  vec3 rev=col*(q.y>hi.y?.42:(q.y<lo.y?.95:.66));
  vec3 fc=frame*(.86+.14*smoothstep(0.,.03,abs(abs(q.x-mid-mo)-.045)));
  vec3 w=mix(rev,mix(gl,fc,fr),g);
  float area=(hi.x-lo.x)*(hi.y-lo.y)/(cell*3.);
  m=mix(m,area,fade);
  col=mix(col,w,m);
  float gg=m*mix(g*(1.-fr),.75,fade);
  gG=max(gG,gg);gE+=em*gg;gNs*=1.-m;
  gR=mix(gR,mix(.38,.05,1.-fr),m*g);
}
vec3 prod(vec2 q,float s,float f){ // shelves full of products
  float row=floor(q.y/.42),fy=fract(q.y/.42);
  float c=floor(q.x/.17),k=h1(vec2(c,row+s*13.));
  vec3 a=.5+.5*cos(6.283*(k*1.7+vec3(0.,.33,.62)+s));a=mix(vec3(dot(a,vec3(.33))),a,.38)*(.25+.6*h1(vec2(c+4.,row)));a=mix(a,vec3(.5,.47,.42),.55*step(.6,h1(vec2(floor(q.x/1.1),row+s*5.))));
  a*=step(.12,fy)*step(fy,.55+.4*k)*.85+.15;
  a=mix(a,vec3(.62,.60,.56),step(fy,.09));
  return mix(a,vec3(.36,.34,.31),clamp(f*4.,0.,1.));
}
void shop(inout vec3 col,vec2 p,float bw,vec3 V,vec2 f,float ss,float bs,float fade){
  float r=h1(vec2(ss*31.,2.)),r2=h1(vec2(ss*17.,5.));
  vec3 fr=r2<.45?vec3(.07,.072,.078):(r2<.75?vec3(.72,.73,.74):vec3(.20,.12,.08));
  if(p.y>3.02){float e=smoothstep(3.02,3.06,p.y);col=mix(fr,mix(vec3(.13),col,step(4.02,p.y)),e);gR=.6;gNs=.3;return;}
  if(r<.13){ // roller shutter
    float l=fract(p.y/.085);float sh=mix(.72+.28*smoothstep(0.,.5,l)*(1.-smoothstep(.7,1.,l)),.88,clamp(f.y*14.,0.,1.));
    col=vec3(.50,.51,.52)*sh*(.85+.15*vno(p*vec2(1.3,.7)+ss*40.));gR=.46;gM=.35;gNs=0.;
    col*=1.-.5*(1.-cov(p,vec2(.06,-1.),vec2(bw-.06,2.98),f));return;}
  vec2 s=V.xy/max(V.z,.14);float dep=.16;vec2 q=p-s*dep;
  float isDoor=step(h1(vec2(bs*53.,ss*7.)),.4);
  float pl=isDoor>.5?.06:(r2<.5?.38:.10);
  vec2 lo=vec2(.03,pl),hi=vec2(bw-.03,3.0);
  float g=cov(q,lo,hi,f);
  float F=1.-cov(q,lo+.055,hi-.055,f);
  F=max(F,ln(q.y-2.38,.035,f.y));
  if(isDoor>.5){float dx=q.x-bw*.5;F=max(F,ln(abs(dx)-.62,.04,f.x)*step(q.y,2.4));F=max(F,ln(dx,.03,f.x)*step(q.y,2.4)*step(.5,r));
    float hd=ln(dx-.16,.018,f.x)*step(.85,q.y)*step(q.y,1.35);F=max(F,hd);}
  else F=max(F,ln(q.x-bw*.5,.028,f.x)*step(r2,.6));
  // interior mapping: 5.5 m deep room
  vec3 rd=vec3(-V.x,-V.y,max(V.z,.05));vec3 o=vec3(q,0.);
  float W=bw*3.,x0=-bw*floor(h1(vec2(ss,9.))*3.);
  float tx=((rd.x>0.?x0+W:x0)-o.x)/(abs(rd.x)<1e-3?1e-3:rd.x),ty=((rd.y>0.?3.1:.02)-o.y)/(abs(rd.y)<1e-3?1e-3:rd.y),tz=5.5/rd.z;
  float t=min(tx,min(ty,tz));vec3 h=o+rd*t;float ff=max(f.x,f.y)*(1.+t*.3);
  vec3 wal=mix(vec3(.72,.69,.63),vec3(.55,.60,.64),r2),I;
  if(t==ty){ if(rd.y>0.){vec2 lp=abs(fract(vec2(h.x/1.8,h.z/1.8))-.5);I=vec3(.62)+vec3(1.6,1.55,1.4)*step(max(lp.x*1.,lp.y*2.6),.16);}
    else {vec2 tl=fract(h.xz/.6);I=vec3(.42,.39,.35)*(.8+.2*step(.03,min(tl.x,tl.y)));} }
  else {vec2 u=t==tx?h.zy:h.xy;float kd=h1(vec2(ss*71.,4.));
    if(kd<.42)I=h.y<2.15?prod(u,ss,ff):wal;
    else if(kd<.70){ // framed pictures / product panels on a plain wall
      vec2 c=floor(u/vec2(1.25,1.5)),q4=fract(u/vec2(1.25,1.5));float k=h1(c+ss*9.);vec3 pc=mix(vec3(.30,.28,.26),.5+.4*cos(6.283*(k+vec3(0.,.3,.6))),.35);
      I=mix(wal,pc,cov(q4,vec2(.14,.2),vec2(.86,.82),vec2(.01+ff))*step(.35,k));}
    else {float k=h1(vec2(floor(u.x/.09),ss*5.));vec3 cl=mix(vec3(.12,.12,.14),.36+.3*cos(6.283*(k+vec3(0.,.4,.7))),.22)*(.5+.7*h1(vec2(floor(u.x/.09),3.))); // clothes rail
      I=mix(wal*.9,mix(cl,vec3(.28,.27,.27),clamp(ff*6.,0.,1.)),step(.55,u.y)*step(u.y,1.65+.1*k));}}
  // free-standing display row
  float tm=(1.7-o.z)/rd.z;vec3 hm=o+rd*tm;
  if(tm<t&&hm.y<1.15&&hm.y>0.&&h1(vec2(floor(hm.x/1.3),ss*9.))<.62)I=prod(hm.xy+3.,ss+.3,ff)*(.7+.3*hm.y);
  I*=mix(1.,.5,clamp(h.z/7.,0.,1.));
  vec3 G=I*.10;
  float open=step(h1(vec2(ss*3.,11.)),.8);
  vec3 em=I*mix(mix(.035,.20,h1(vec2(ss*5.,21.))),mix(.02,.55,open),uNight);
  vec3 rev=col*(q.y>hi.y?.35:.55);
  vec3 pb=fr*.9;
  vec3 w=mix(q.y<lo.y?pb:rev,mix(G,fr,F),g);
  col=mix(w,vec3(.13,.13,.135),fade*.6);
  float gg=g*(1.-F);gG=gg;gE+=em*gg;gR=mix(.5,.04,gg);gNs=0.;
}
vec3 facade(){
  float ty=floor(vB.w+.5),gnd=floor(vI.x+.5),gh=vI.y,sd=vI.z,H=vI.w,bw=vB.z;
  vec3 N=normalize(vNw);vec2 fw=fwidth(vB.xy);vec2 f=fw*.6+1e-4;
  vec3 T=vec3(-N.z,0.,N.x);T/=max(length(T),1e-3);
  float al=dot(vW.xz,T.xz);
  vec2 pu=vec2(al,vW.y)/2.4;
  vec2 ru=vB.xy/2.6;
  vec3 pt=texture2D(tPl,pu).rgb,pn=texture2D(tPn,pu).xyz*2.-1.;
  vec3 rt=texture2D(tRf,ru).rgb,rn=texture2D(tRn,ru).xyz*2.-1.;
  float pa=dot(textureLod(tPl,vec2(.5),10.).rgb,vec3(.333))+.02,ra=dot(textureLod(tRf,vec2(.5),10.).rgb,vec3(.333))+.02;
  float big=vno(vW.xz*.35+sd*30.),mot=vno(vec2(al*.9,vW.y*.6));
  if(ty>9.5){
    if(ty<10.5){gTn=rn;gR=.86;vec3 c=mix(vC*dot(rt,vec3(.333))/ra,rt*.8,.22);
      c*=.72+.42*big;c=mix(c,vec3(.17,.165,.13),smoothstep(.55,.95,vno(vW.xz*1.7))*.4);return c;}
    if(ty<11.5){ // standing seam / trapezoidal metal
      float x=fract(vB.x/.28)-.5;float k=clamp(1.-fw.x*5.,0.,1.);
      float rib=smoothstep(.34,.42,abs(x));gTn=vec3(sign(x)*rib*(1.-smoothstep(.44,.5,abs(x)))*.8*k,0.,1.);
      gR=.52;gM=.25;return vC*(.82+.3*big)*mix(1.,.78+.3*rib,k);}
    gTn=pn;gR=.93;return vC*(.7+.5*big)*(pt/pa);
  }
  gTn=pn;
  vec3 V=normalize(cameraPosition-vW);V=vec3(dot(V,T),V.y,dot(V,N));
  float y=vB.y,fl=y<gh?0.:1.+floor((y-gh)/3.),ly=y<gh?y:mod(y-gh,3.);
  float fade=smoothstep(.45,1.3,max(fw.x,fw.y));
  bool body=y>0.&&y<H;
  vec3 col=vC;
  float acc=(ty==2.||ty==3.)?1.:0.;
  if(acc>.5&&y>gh-.1&&y<H)col=vA;
  if(ty==6.){ // exposed hollow brick firewall
    vec2 b=vec2(al/.24,y/.135);b.x+=.5*step(.5,fract(b.y*.5));vec2 c=fract(b);vec2 fb=fwidth(vec2(al/.24,y/.135));
    float mo=clamp(1.-smoothstep(.02,.05+fb.x,min(c.x,1.-c.x))*smoothstep(.05,.10+fb.y,min(c.y,1.-c.y)),0.,1.);
    float k=clamp(1.-max(fb.x,fb.y),0.,1.);
    vec3 br=mix(vec3(.50,.235,.145),vec3(.60,.33,.21),h1(floor(b)))*(.8+.3*mot);
    col=mix(br,vec3(.52,.49,.45),mix(.22,mo,k)*.9);
    float beam=max(step(2.68,ly)*step(gh*.0,y),step(fract(al/4.1),.085));col=mix(col,vec3(.47,.46,.44)*(.8+.3*mot),beam*step(fl,8.));
  } else if(ty==7.){ // industrial sheet cladding
    float x=abs(fract(al/.25)-.5);col*=mix(.92,.78+.3*smoothstep(.2,.35,x),clamp(1.-fw.x*5.,0.,1.));gR=.5;gM=.15;gNs=0.;
  } else {
    float lum=dot(pt,vec3(.333))/pa;col*=mix(1.,lum,.75);
  }
  // large scale weathering
  float dirt=.0;
  float str=vno(vec2(al*3.2,vW.y*.16+sd*20.))*vno(vec2(al*9.,vW.y*.3));
  dirt+=.34*smoothstep(.22,.62,str)*smoothstep(7.,0.,H-y);
  dirt+=.22*smoothstep(.35,.9,mot*big*1.7);
  dirt+=.42*smoothstep(1.3,0.,y+.7*(vno(vec2(al*1.3,3.))-.4));
  if(ty==1.||ty==5.){float hw=ty==1.?.72:.35;float under=smoothstep(hw+.15,hw-.1,abs(vB.x-bw*.5))*step(ly,.95)*smoothstep(-.2,.95,ly);dirt+=under*.34*vno(vec2(al*12.,fl));}
  col*=1.-dirt*vec3(.52,.58,.66);
  if(ty!=6.&&ty!=7.&&body&&sd>.35){ // floor bands
    float b=cov(vec2(ly,0.),vec2(0.,-1.),vec2(.24,1.),vec2(f.y,.1))*step(1.,fl);
    col*=1.+b*(sd>.7?.10:-.12)*(1.-fade);float e=ln(ly-.25,.012,f.y)*step(1.,fl);col*=1.-.4*e*(1.-fade);}
  col*=mix(.55,1.,smoothstep(-.1,.55,y))*mix(.62,1.,smoothstep(0.,.9,abs(H-y)));
  vec3 fr=h1(vec2(sd*91.,4.))<.82?vec3(.82,.82,.80):vec3(.24,.17,.12);
  vec2 id=vec2(floor(vS*977.),fl+floor(sd*331.));
  if(body){
    if(fl<.5&&gnd==4.){shop(col,vB.xy,bw,V,f,vA.r*0.+vS,floor(al/max(bw,.5))*.13+sd,fade);}
    else {
      float k=fl<.5?gnd:ty;float oy=fl<.5?max(0.,gh-3.):0.;float yy=ly-oy*.0;
      if(k==1.){float hw=min(.62+.24*h1(vec2(sd*57.,1.)),bw*.40);win(col,vec2(vB.x,yy),vec2(bw*.5-hw,.95),vec2(bw*.5+hw,2.38),.17,V,f,id,fade,fr,bw);}
      else if(k==2.){win(col,vec2(vB.x,yy),vec2(bw*.5-min(1.05,bw*.42),.10),vec2(bw*.5+min(1.05,bw*.42),2.32),.10,V,f,id,fade,fr,bw);}
      else if(k==3.){win(col,vec2(vB.x,yy),vec2(bw*.5-.42,.35),vec2(bw*.5+.42,2.55),.14,V,f,id,fade,fr,bw);}
      else if(k==5.){win(col,vec2(vB.x,yy),vec2(bw*.5-.32,1.45),vec2(bw*.5+.32,2.2),.15,V,f,id,fade,fr,bw);}
      else if(k==7.){win(col,vec2(vB.x,yy),vec2(.25,1.9),vec2(bw-.25,2.7),.08,V,f,id,fade,vec3(.3),bw);}
      else if(k==8.){ // entrance door
        vec2 p=vec2(vB.x-bw*.5,yy);float m=cov(p,vec2(-.62,.05),vec2(.62,2.25),f);vec3 dc=mix(vec3(.16,.085,.05),vec3(.22,.24,.26),step(.5,sd));
        float pnl=cov(vec2(abs(p.x)-.31,abs(p.y-1.15)-.55),vec2(-.2,-.42),vec2(.2,.42),f);
        float gl=cov(p,vec2(-.4,1.45),vec2(.4,2.05),f);
        vec3 d=mix(dc*(.75+.4*pnl),vec3(.05),gl);d=mix(d,dc*.6,1.-cov(p,vec2(-.54,.05),vec2(.54,2.17),f));col=mix(col,d,m);gNs*=1.-m;gR=mix(gR,.4,m);gG=max(gG,gl*m*.8);}
    }
  }
  return col;
}
`
export function facadeMaterial(ctx) {
  const P = ctx.tex('plaster'), R = ctx.tex('roof')
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 1 })
  m.customProgramCacheKey = () => 'bld-facade-1'
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tPl: { value: P.map }, tPn: { value: P.normalMap }, tRf: { value: R.map }, tRn: { value: R.normalMap }, uNight: ctx.uniforms.uNight })
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aB;attribute vec4 aI;attribute vec3 aC;attribute vec3 aA;attribute float aS;
varying vec4 vB;varying vec4 vI;varying vec3 vC;varying vec3 vA;varying vec3 vW;varying vec3 vNw;varying float vS;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vB=aB;vI=aI;vC=aC;vA=aA;vS=aS;vW=(modelMatrix*vec4(position,1.)).xyz;vNw=mat3(modelMatrix)*normal;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON + FAC)
      .replace('#include <map_fragment>', 'diffuseColor.rgb=facade();')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;')
      .replace('#include <normal_fragment_maps>', `{vec3 nW=normalize(vNw);vec3 tW=abs(nW.y)>.98?vec3(1.,0.,0.):normalize(vec3(-nW.z,0.,nW.x));vec3 bW=normalize(cross(tW,nW));if(bW.y<0.)bW=-bW;
vec3 pW=normalize(nW*max(gTn.z,.2)+(tW*gTn.x+bW*gTn.y)*.75*gNs);normal=normalize((viewMatrix*vec4(pW,0.)).xyz);}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gE;')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
material.specularColor=mix(material.specularColor,vec3(.15,.16,.17),gG);`)
  }
  return m
}

const DET = /* glsl */`
varying vec4 vK;varying vec2 vR;varying vec3 vC;varying vec3 vW;uniform float uNight;
vec3 det(){
  vec3 c=vC;gR=vR.x;gM=vR.y;float k=floor(vK.z+.5);vec2 u=vK.xy,fw=fwidth(u),f=fw*.6+1e-4;float s=vK.w;
  if(k==0.){float n=vno(vW.xz*2.1+vW.y*1.3),st=vno(vec2((vW.x+vW.z)*7.,vW.y*.8));c*=.86+.2*n;c*=1.-.22*smoothstep(.55,.95,st);return c;}
  if(k==1.){ // folding balcony glass; x = panels, y = 0..1 over ~1.75 m
    float p=floor(u.x);vec2 q=vec2(fract(u.x),u.y);
    float fr=max(ln(min(q.x,1.-q.x),.035,f.x),max(ln(u.y,.045,f.y),ln(1.-u.y,.045,f.y)));fr=mix(fr,.1,clamp(fw.x*1.2-.3,0.,1.));
    float r=h1(vec2(s*411.,1.)),r2=h1(vec2(s*97.,p)),fold=.78+.22*sin(u.x*30.+4.*sin(u.x*5.+s*20.));fold=mix(fold,.8,clamp(fw.x*6.,0.,1.));
    float cur=r<.36?step(r2,.8):(r<.62?smoothstep(.45-f.y,.45+f.y,u.y):0.);
    vec3 cc=mix(vec3(.82,.80,.74),mix(vec3(.72,.62,.48),vec3(.62,.68,.72),h1(vec2(s,3.))),.5*r2)*fold;
    vec3 rm=mix(vec3(.05,.05,.052),vec3(.17,.155,.135),smoothstep(.55,1.,u.y+.25*sin(p*3.+s*9.)))*(.7+.5*r2);
    vec3 g=mix(rm,cc*.62,cur*.9);
    c=mix(g,c,fr);gG=1.-fr;gR=mix(.05,.4,fr);gM=0.;
    float lit=step(h1(vec2(s*53.,8.)),.4)*uNight;gE=lit*mix(vec3(1.,.66,.34),vec3(.95,.86,.72),h1(vec2(s*19.,2.)))*mix(.18,.40*fold,cur)*(1.-fr);return c;}
  if(k==2.){ // AC fan face, u in -1..1
    float r=length(u*vec2(1.45,1.)-vec2(-.35,0.));float g=smoothstep(.78,.74,r);float ri=.5+.5*sin(r*46.);ri=mix(ri,.5,clamp(fw.x*12.,0.,1.));
    c=mix(c,vec3(.10)+.22*ri,g);return c;}
  if(k==3.){ // solar collector, u metres
    vec2 q=vec2(fract(u.x),u.y);float fr=max(ln(min(q.x,1.-q.x),.03,f.x),max(ln(u.y,.03,f.y),ln(1.-u.y,.03,f.y)));
    float l=ln(fract(u.x*8.)-.5,.06,f.x*8.);c=mix(vec3(.012,.02,.05)+.03*l,vec3(.55),fr);gG=(1.-fr)*.8;gR=mix(.08,.4,fr);return c;}
  if(k==4.){ // iron railing / gate bars -> cut out
    float fx=f.x*8.,b=1.-smoothstep(.09,.10,abs(fract(u.x*8.)-.5));b=mix(b,step(h1(floor(gl_FragCoord.xy)),.24),step(.22,fx));b=max(b,step(min(abs(u.y-.04),abs(u.y-.96)),max(.03,f.y)));if(b<.5)discard;return c;}
  if(k==5.){ // stone / block garden wall
    vec2 b=vec2(u.x/.42,u.y/.2);b.x+=.5*step(.5,fract(b.y*.5));vec2 q=fract(b);vec2 fb=fwidth(vec2(u.x/.42,u.y/.2));
    float m=smoothstep(.02,.06+fb.x,min(q.x,1.-q.x))*smoothstep(.04,.1+fb.y,min(q.y,1.-q.y));m=mix(m,.85,clamp(max(fb.x,fb.y),0.,1.));
    c*=(.72+.4*h1(floor(b)))*(.62+.38*m)*(.8+.3*vno(u*3.));return c*mix(.6,1.,smoothstep(0.,.5,u.y));}
  return c;
}
`
export function detailMaterial(ctx) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide })
  m.customProgramCacheKey = () => 'bld-detail-1'
  m.onBeforeCompile = s => {
    s.uniforms.uNight = ctx.uniforms.uNight
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aK;attribute vec2 aR;attribute vec3 aC;varying vec4 vK;varying vec2 vR;varying vec3 vC;varying vec3 vW;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=aK;vR=aR;vC=aC;vW=(modelMatrix*vec4(position,1.)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON + DET)
      .replace('#include <map_fragment>', 'diffuseColor.rgb=det();')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gE;')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
material.specularColor=mix(material.specularColor,vec3(.15,.16,.17),gG);`)
  }
  return m
}
export function farMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 6 })
  m.customProgramCacheKey = () => 'bld-far-1'
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aU;varying vec2 vU;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvU=aU;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vU;')
      .replace('#include <color_fragment>', `#include <color_fragment>
if(vU.y>-50.){vec2 w=fwidth(vU);float k=smoothstep(.5,1.6,max(w.x,w.y));vec2 q=vec2(fract(vU.x/3.1),fract(vU.y/3.));
float m=step(.28,q.x)*step(q.x,.72)*step(.32,q.y)*step(q.y,.8);diffuseColor.rgb*=1.-.72*mix(m,.21,k);}`)
  }
  return m
}
