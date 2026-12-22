import{a4 as re,a5 as Ne,d as Ae,B as Ie,K as fe,M as _e,a6 as De,V as Ve}from"./three.core-ChLwibAH.js";const de=`
float h1(vec2 p){p=fract(p*vec2(123.34,456.21)+.137);p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vno(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float cov(vec2 p,vec2 lo,vec2 hi,vec2 f){vec2 a=smoothstep(lo-f,lo+f,p)*(1.-smoothstep(hi-f,hi+f,p));return a.x*a.y;}
float ln(float x,float w,float f){return (1.-smoothstep(w-f,w+f,abs(x)))*min(1.,w*2./max(f,1e-4)+.0001);}
float gR=.88,gM=0.,gG=0.,gNs=1.;vec3 gE=vec3(0.);
`,Ee=`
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
`;function Re(W){const r=W.tex("plaster"),u=W.tex("roof"),M=new re({roughness:1,metalness:0,envMapIntensity:1});return M.customProgramCacheKey=()=>"bld-facade-1",M.onBeforeCompile=A=>{Object.assign(A.uniforms,{tPl:{value:r.map},tPn:{value:r.normalMap},tRf:{value:u.map},tRn:{value:u.normalMap},uNight:W.uniforms.uNight}),A.vertexShader=A.vertexShader.replace("#include <common>",`#include <common>
attribute vec4 aB;attribute vec4 aI;attribute vec3 aC;attribute vec3 aA;attribute float aS;
varying vec4 vB;varying vec4 vI;varying vec3 vC;varying vec3 vA;varying vec3 vW;varying vec3 vNw;varying float vS;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vB=aB;vI=aI;vC=aC;vA=aA;vS=aS;vW=(modelMatrix*vec4(position,1.)).xyz;vNw=mat3(modelMatrix)*normal;`),A.fragmentShader=A.fragmentShader.replace("#include <common>",`#include <common>
`+de+Ee).replace("#include <map_fragment>","diffuseColor.rgb=facade();").replace("#include <roughnessmap_fragment>","float roughnessFactor=gR;").replace("#include <metalnessmap_fragment>","float metalnessFactor=gM;").replace("#include <normal_fragment_maps>",`{vec3 nW=normalize(vNw);vec3 tW=abs(nW.y)>.98?vec3(1.,0.,0.):normalize(vec3(-nW.z,0.,nW.x));vec3 bW=normalize(cross(tW,nW));if(bW.y<0.)bW=-bW;
vec3 pW=normalize(nW*max(gTn.z,.2)+(tW*gTn.x+bW*gTn.y)*.75*gNs);normal=normalize((viewMatrix*vec4(pW,0.)).xyz);}`).replace("#include <emissivemap_fragment>","totalEmissiveRadiance+=gE;").replace("#include <lights_physical_fragment>",`#include <lights_physical_fragment>
material.specularColor=mix(material.specularColor,vec3(.15,.16,.17),gG);`)},M}const Te=`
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
`;function Ue(W){const r=new re({side:Ne});return r.customProgramCacheKey=()=>"bld-detail-1",r.onBeforeCompile=u=>{u.uniforms.uNight=W.uniforms.uNight,u.vertexShader=u.vertexShader.replace("#include <common>",`#include <common>
attribute vec4 aK;attribute vec2 aR;attribute vec3 aC;varying vec4 vK;varying vec2 vR;varying vec3 vC;varying vec3 vW;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vK=aK;vR=aR;vC=aC;vW=(modelMatrix*vec4(position,1.)).xyz;`),u.fragmentShader=u.fragmentShader.replace("#include <common>",`#include <common>
`+de+Te).replace("#include <map_fragment>","diffuseColor.rgb=det();").replace("#include <roughnessmap_fragment>","float roughnessFactor=gR;").replace("#include <metalnessmap_fragment>","float metalnessFactor=gM;").replace("#include <emissivemap_fragment>","totalEmissiveRadiance+=gE;").replace("#include <lights_physical_fragment>",`#include <lights_physical_fragment>
material.specularColor=mix(material.specularColor,vec3(.15,.16,.17),gG);`)},r}function Ge(){const W=new re({vertexColors:!0,roughness:.9,polygonOffset:!0,polygonOffsetFactor:2,polygonOffsetUnits:6});return W.customProgramCacheKey=()=>"bld-far-1",W.onBeforeCompile=r=>{r.vertexShader=r.vertexShader.replace("#include <common>",`#include <common>
attribute vec2 aU;varying vec2 vU;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vU=aU;`),r.fragmentShader=r.fragmentShader.replace("#include <common>",`#include <common>
varying vec2 vU;`).replace("#include <color_fragment>",`#include <color_fragment>
if(vU.y>-50.){vec2 w=fwidth(vU);float k=smoothstep(.5,1.6,max(w.x,w.y));vec2 q=vec2(fract(vU.x/3.1),fract(vU.y/3.));
float m=step(.28,q.x)*step(q.x,.72)*step(.32,q.y)*step(q.y,.8);diffuseColor.rgb*=1.-.72*mix(m,.21,k);}`)},W}const q=W=>{const r=new Ae(W),u=r.r*.3+r.g*.59+r.b*.11,M=.7;return[u+(r.r-u)*M,u+(r.g-u)*M,u+(r.b-u)*M]},ce=[["#e6dac0","#7a4a38","#d9c7a4"],["#d8b9a0","#6b3a34","#e6d6c2"],["#c9a19b","#6b3034","#6b3034"],["#c9c8c4","#4a4d52","#dedcd6"],["#e8e5dc","#7c2f36","#e8e5dc"],["#dcb963","#a5603a","#eadfc4"],["#e2c9a6","#a8583a","#a8583a"],["#b9bbb8","#c06a34","#c06a34"],["#dccfb9","#5b4a42","#cbb795"],["#d99f86","#efe4d2","#efe4d2"],["#cfd3cc","#6e8a80","#e6e7e1"],["#e9ddc9","#c8963e","#dcae58"],["#c4b49c","#54403a","#e4dac8"],["#e4e2de","#3f4349","#3f4349"],["#dfc6b6","#8d5348","#f0e6da"]],me=["#e4dac6","#d9cdb2","#d6c3a5","#e6e2d8","#cfc9bc","#d8b79a","#c7d0c4","#c9d3d8","#e2cf9e","#d3a98f","#dcd3c6","#bdb5a6","#e0c7b5"].map(q),Ke=[[-2,51,"#c9a09b","#6a2e33","#6a2e33"],[0,71,"#c9a09b","#6a2e33","#6a2e33"],[50,-16,"#ece0c4","#e6d3a6","#dfae37"],[57,-38,"#e9e7e2","#3b3e44","#6f2431"],[57,-59,"#dcc9ab","#8a4b36","#ece2cf"],[57,-80,"#d5a58f","#6d3b36","#e9dccb"],[-34,-59,"#b7b9b8","#54585d","#d6d6d2"],[-35,-42,"#dfd0b2","#84543f","#cdb68e"],[-37,-25,"#bfc0be","#c66a33","#c66a33"],[-35,-7,"#e0bd62","#b9823a","#efe3c6"],[-36,10,"#e3d8c6","#7a4038","#cdbba0"],[-35,-79,"#d9b7a2","#6b3a34","#eadfce"],[-18,93,"#e6dcc6","#7c4a3a","#d8c6a4"],[8,92,"#c8c9c6","#4b4f55","#e2e1dc"],[62,35,"#e4d3b5","#a4553a","#a4553a"],[70,59,"#cfcfca","#54585e","#e4e3de"],[72,16,"#d8a892","#6d3238","#ecdfce"],[63,83,"#e2c582","#9a5f3b","#efe5cd"]],k=(W,r=0)=>{let u=Math.imul(W|0,374761393)+Math.imul(r|0,668265263)|0;return u=Math.imul(u^u>>>13,1274126177),((u^u>>>16)>>>0)/4294967296},xe=[q("#9c6249"),q("#8d5541"),q("#a6735a"),q("#7f5546")],Pe=[q("#4a3128"),q("#54382c"),q("#3e3432"),q("#5a4a42")],Oe=q("#6d6e70");class se{constructor(r){this.spec=r,this.a={};for(const u in r)this.a[u]=[];this.i=[],this.n=0}mesh(r){if(!this.n)return null;const u=new Ie;for(const A in this.spec)u.setAttribute(A,new fe(new Float32Array(this.a[A]),this.spec[A]));u.setIndex(this.n>65535?new fe(new Uint32Array(this.i),1):new fe(new Uint16Array(this.i),1)),u.computeBoundingSphere();const M=new _e(u,r);return M.castShadow=M.receiveShadow=!0,M.matrixAutoUpdate=!1,M}}const ie=(W,r,u,M)=>{const A=r[0]-W[0],_=r[1]-W[1],D=r[2]-W[2],V=u[0]-W[0],K=u[1]-W[1],G=u[2]-W[2];return(_*G-D*K)*M[0]+(D*V-A*G)*M[1]+(A*K-_*V)*M[2]<0},pe=(W,r,u)=>{const M=r[0]-W[0],A=r[1]-W[1],_=r[2]-W[2],D=u[0]-W[0],V=u[1]-W[1],K=u[2]-W[2],G=[A*K-_*V,_*D-M*K,M*V-A*D],T=Math.hypot(...G)||1;return[G[0]/T,G[1]/T,G[2]/T]};class He extends se{constructor(){super({position:3,normal:3,aB:4,aI:4,aC:3,aA:3,aS:1})}poly(r,u,M,A,_,D,V,K,G,T,H,S){const U=this.a,J=this.n;for(let P=0;P<r.length;P++)U.position.push(r[P][0],r[P][1],r[P][2]),U.normal.push(u[0],u[1],u[2]),U.aB.push(M[P][0],M[P][1],A,_),U.aI.push(D,V,K,G),U.aC.push(T[0],T[1],T[2]),U.aA.push(H[0],H[1],H[2]),U.aS.push(S);const ee=ie(r[0],r[1],r[2],u);for(let P=1;P<r.length-1;P++)ee?this.i.push(J,J+P+1,J+P):this.i.push(J,J+P,J+P+1);this.n+=r.length}up(r,u,M,A){let _=pe(r[0],r[1],r[2]);_[1]<0&&(_=[-_[0],-_[1],-_[2]]),this.poly(r,_,u,1,M,0,3,0,1,A,A,0)}}class Le extends se{constructor(){super({position:3,normal:3,aC:3,aK:4,aR:2})}quad(r,u,M,A=.85,_=0,D=0,V=null,K=0){const G=this.a,T=this.n;for(let S=0;S<r.length;S++)G.position.push(r[S][0],r[S][1],r[S][2]),G.normal.push(u[0],u[1],u[2]),G.aC.push(M[0],M[1],M[2]),V?G.aK.push(V[S][0],V[S][1],D,K):G.aK.push(0,0,D,K),G.aR.push(A,_);const H=ie(r[0],r[1],r[2],u);for(let S=1;S<r.length-1;S++)H?this.i.push(T,T+S+1,T+S):this.i.push(T,T+S,T+S+1);this.n+=r.length}box(r,u,M,A,_,D,V,K,G="flrtb",T=.85,H=0){const S=(U,J,ee)=>[r.x+r.tx*U+r.nx*ee,J,r.z+r.tz*U+r.nz*ee];for(const U of G)U==="f"?this.quad([S(u,A,V),S(M,A,V),S(M,_,V),S(u,_,V)],[r.nx,0,r.nz],K,T,H):U==="k"?this.quad([S(u,A,D),S(M,A,D),S(M,_,D),S(u,_,D)],[-r.nx,0,-r.nz],K,T,H):U==="l"?this.quad([S(u,A,D),S(u,A,V),S(u,_,V),S(u,_,D)],[-r.tx,0,-r.tz],K,T,H):U==="r"?this.quad([S(M,A,D),S(M,A,V),S(M,_,V),S(M,_,D)],[r.tx,0,r.tz],K,T,H):U==="t"?this.quad([S(u,_,D),S(M,_,D),S(M,_,V),S(u,_,V)],[0,1,0],K,T,H):this.quad([S(u,A,D),S(M,A,D),S(M,A,V),S(u,A,V)],[0,-1,0],K,T,H)}pane(r,u,M,A,_,D,V,K,G,T,H=.4,S=0){const U=(J,ee)=>[r.x+r.tx*J+r.nx*D,ee,r.z+r.tz*J+r.nz*D];this.quad([U(u,A),U(M,A),U(M,_),U(u,_)],[r.nx,0,r.nz],V,H,S,K,G,T)}}function Ye(W){const{scene:r,data:u}=W,M=u.buildings.filter(e=>e&&e.lm!==1&&e.p&&e.p.length>2),A=(e,t)=>{try{return W.buildingAt?W.buildingAt(e,t):null}catch{return null}},_=(e,t)=>{try{return W.roadDist?W.roadDist(e,t).d:99}catch{return 99}};M.forEach((e,t)=>{if(e.id==null&&(e.id=t),e.cx==null){let d=0,s=0;for(const o of e.p)d+=o[0],s+=o[1];e.cx=d/e.p.length,e.cz=s/e.p.length}e.y==null&&(e.y=Math.min(...e.p.map(d=>W.H(d[0],d[1])))),e.gh||(e.gh=3),e.h||(e.h=e.gh+(e.f-1)*3)});const D=new Map,V=new Map,K=(e,t)=>Math.floor(e/40)+","+Math.floor(t/40);for(const e of Ke){let t=null,d=9;for(const s of M){const o=Math.hypot(s.cx-e[0],s.cz-e[1]);o<d&&!D.has(s.id)&&(d=o,t=s)}t&&D.set(t.id,{wall:q(e[2]),acc:q(e[3]),par:q(e[4]),pi:-1,special:!0})}for(const e of M){const t=k(e.id,1),d=.92+.14*k(e.id,2);if(!D.has(e.id))if(e.k==="apt"||e.k==="shop"){const o=new Set,l=Math.floor(e.cx/40),p=Math.floor(e.cz/40);for(let z=-1;z<2;z++)for(let E=-1;E<2;E++)for(const m of V.get(l+z+","+(p+E))||[])Math.hypot(m.cx-e.cx,m.cz-e.cz)<42&&o.add(m.pi);let y=Math.floor(t*ce.length);for(let z=0;z<ce.length&&o.has(y);z++)y=(y+4)%ce.length;const b=ce[y];D.set(e.id,{wall:q(b[0]).map(z=>z*d),acc:q(b[1]),par:q(b[2]),pi:y});const i=K(e.cx,e.cz);V.has(i)||V.set(i,[]),V.get(i).push({cx:e.cx,cz:e.cz,pi:y})}else{let o=me[Math.floor(t*me.length)].map(p=>p*d);e.k==="shed"&&(o=t<.5?q("#a9a196"):q("#b8a58d")),e.k==="industrial"&&(o=[q("#b9bfc2"),q("#d5d4cd"),q("#8fa3b0"),q("#c9bfa8")][Math.floor(t*4)]),e.k==="mosque"&&(o=q("#d9d0bd")),(e.k==="school"||e.k==="public")&&(o=t<.5?q("#e3d3b0"):q("#d9b39a"));const l=e.k==="school"||e.k==="public"?q("#8a4a3a"):o.map(p=>p*.82);D.set(e.id,{wall:o,acc:l,par:k(e.id,5)<.5?o:q("#e6e2d8")})}const s=D.get(e.id);s.sd=t}const G=new Map;function T(e){let t=G.get(e.id);if(t)return t;const d=D.get(e.id),s=e.p,o=s.length,l=new Set(e.se||[]),p=[],y=e.k==="apt"||e.k==="shop";for(let b=0;b<o;b++){const i=s[b],z=s[(b+1)%o],E=z[0]-i[0],m=z[1]-i[1],n=Math.hypot(E,m);if(n<.05)continue;const a=E/n,c=m/n,f=c,x=-a,g=(i[0]+z[0])/2,v=(i[1]+z[1])/2,w=A(g+f*.8,v+x*.8),B=!!(w&&w!==e&&w.id!==e.id),N=Math.max(1,Math.round(n/3.1)),h=n/N,C=[],I=[],R={i:b,a:i,c:z,tx:a,tz:c,nx:f,nz:x,len:n,n:N,bw:h,up:C,gnd:I,party:B,shop:l.has(b),other:w},L=R.shop||!B&&_(g+f*5,v+x*5)<6;R.front=L;const O=k(e.id,40+b),j=k(e.id,7)<.6?2:1,Y=j+1+(k(e.id,8)<.5?1:0),F=Math.floor(k(e.id,9)*Y),Q=y&&n>6.5&&(L||O<.62);for(let Z=0;Z<N;Z++){const Be=Math.min(Z,N-1-Z),$=k(e.id*31+b,Z+60);let X=1,oe=1;h<1.7?X=oe=h<1.2?0:5:e.k==="industrial"?(X=7,oe=7):e.k==="shed"?(X=0,oe=$<.25?5:$<.4?8:0):y?(Q?X=(Be+F)%Y<j&&(N<3||Z>0||j===2)?2:1:X=$<.16?5:$<.3?0:1,!Q&&N>2&&Z===N>>1&&O>.7&&(X=3),oe=$<.6?1:$<.75?5:0):e.k==="house"&&(X=$<.6?1:$<.72?5:$<.84&&L?2:0,oe=$<.55?1:$<.68?5:0,L&&Z===Math.floor(O*N)&&(oe=8)),B?(X=y||k(e.id,77)<.45?0:6,oe=X):e.k==="house"&&!L&&k(e.id,78)<.14&&(X=X===0?6:X),R.shop&&(oe=4),C.push(X),I.push(oe)}p.push(R)}return t={edges:p,st:d,apt:y,roof:H(e,p)},G.set(e.id,t),t}function H(e,t){let d=t[0];for(const j of t)j.len>d.len&&(d=j);if(!d)return{flat:!0};let s=d.tx,o=d.tz,l=1e9,p=-1e9,y=1e9,b=-1e9,i=0;const z=e.p;for(let j=0;j<z.length;j++){const Y=z[j],F=z[(j+1)%z.length],Q=Y[0]*s+Y[1]*o,Z=Y[0]*-o+Y[1]*s;l=Math.min(l,Q),p=Math.max(p,Q),y=Math.min(y,Z),b=Math.max(b,Z),i+=Y[0]*F[1]-F[0]*Y[1]}const E=Math.abs(i)/2,n=E/Math.max(.1,(p-l)*(b-y))<.78||e.k==="mosque"||e.k==="shed"&&k(e.id,12)<.4||e.k==="house"&&k(e.id,12)<.1||Math.min(p-l,b-y)<2;let a=(p-l)/2,c=(b-y)/2;const f=(l+p)/2,x=(y+b)/2,g=f*s-x*o,v=f*o+x*s;let w=-o,B=s;const N=(j,Y,F)=>{const Q=A(g+j*(F+.9),v+Y*(F+.9));return!!(Q&&Q.id!==e.id&&Math.abs(Q.y+Q.h-(e.y+e.h))<40)};let h=N(-s,-o,a),C=N(s,o,a),I=N(-w,-B,c),R=N(w,B,c);((I||R)&&!(h||C)||!(h||C||I||R)&&c>a)&&([s,o,w,B]=[w,B,-s,-o],[a,c]=[c,a],[h,C,I,R]=[I,R,C,h]);const L=e.k!=="house"&&e.k!=="shed",O=e.k==="shed"?.25:L?.75:.55;return{flat:n,cx:g,cz:v,ux:s,uz:o,vx:w,vz:B,hu:a,hv:c,eu0:a+(h?0:O),eu1:a+(C?0:O),ev0:c+(I?.02:O),ev1:c+(R?.02:O),pu0:h,pu1:C,pitch:L?.2+.08*k(e.id,14):.36+.12*k(e.id,14),area:E}}const S=(e,t,d,s)=>{const o=e.y+e.h+.22;let l=Math.min(t.ev1-s,t.ev0+s);return t.pu0||(l=Math.min(l,d+t.eu0)),t.pu1||(l=Math.min(l,t.eu1-d)),o+Math.max(0,l)*t.pitch};function U(e,t,d,s){const o=(R,L,O)=>[e.cx+e.ux*R+e.vx*L,O,e.cz+e.uz*R+e.vz*L],l=e.eu0-d,p=e.eu1-d,y=e.ev0-d,b=e.ev1-d,i=(y+b)/2,z=(b-y)/2,E=l+p;let m=e.pu0?0:i,n=e.pu1?0:i;if(m+n>E*.96){const R=E*.96/(m+n);m*=R,n*=R}const a=i*e.pitch,c=-l+m,f=p-n,x=Math.hypot(i,a),g=o(-l,-y,t),v=o(p,-y,t),w=o(p,b,t),B=o(-l,b,t),N=o(c,z,t+a),h=o(f,z,t+a);s([g,v,h,N],[[-l,0],[p,0],[f,x],[c,x]]),s([B,w,h,N],[[-l,0],[p,0],[f,x],[c,x]]);const C=Math.hypot(m,a),I=Math.hypot(n,a);return s([g,B,N],[[-y,0],[b,0],[z,C]],e.pu0?1:0,[-e.ux,0,-e.uz]),s([v,w,h],[[-y,0],[b,0],[z,I]],e.pu1?1:0,[e.ux,0,e.uz]),{A:g,B:v,C:w,D:B,hh:a}}const J=(e,t)=>e.map((d,s)=>{const o=e[(s+e.length-1)%e.length],l=e[(s+1)%e.length];let p=d[0]-o[0],y=d[1]-o[1],b=l[0]-d[0],i=l[1]-d[1];const z=Math.hypot(p,y)||1,E=Math.hypot(b,i)||1;p/=z,y/=z,b/=E,i/=E;let m=y+i,n=-p-b;const a=Math.hypot(m,n)||1;m/=a,n/=a;const c=Math.max(.5,m*y-n*p);return[d[0]-m*t/c,d[1]-n*t/c]}),ee=e=>{try{return De.triangulateShape(e.map(t=>new Ve(t[0],t[1])),[])}catch{return[]}},P=e=>e.k==="house"||e.k==="shed"?xe[Math.floor(k(e.id,15)*4)]:e.k==="industrial"?Oe:k(e.id,16)<.22?xe[1]:Pe[Math.floor(k(e.id,15)*4)],ue=e=>e.k==="house"||e.k==="shed"?10:e.k==="industrial"?11:k(e.id,16)<.22?10:11,ye=Re(W),ge=Ue(W),ze=Ge();function we(e,t){const{edges:d,st:s,roof:o,apt:l}=T(t),p=o.flat?.75:0,y=t.y-.8,b=t.y+t.h+p;for(const m of d){const n=[m.nx,0,m.nz];let a=0,c=0;for(let f=0;f<m.n;f++){c<=0&&(c=1+Math.floor(k(t.id*7+m.i,f+3)*2.6),a=k(t.id*13+m.i,f+200)),c--;const x=f*m.bw,g=x+m.bw,v=(B,N)=>[m.a[0]+m.tx*B,N,m.a[1]+m.tz*B],w=m.shop?a:k(t.id*17+m.i,f+90);e.poly([v(x,y),v(g,y),v(g,b),v(x,b)],n,[[0,-.8],[m.bw,-.8],[m.bw,t.h+p],[0,t.h+p]],m.bw,m.up[f],m.gnd[f],t.gh,s.sd,t.h,s.wall,s.acc,w)}}const i=t.y+t.h,z=P(t),E=ue(t);if(o.flat){const m=J(t.p,.2),n=ee(t.p),a=q("#8d8a84");for(const c of n)e.up(c.map(f=>[t.p[f][0],i+.05,t.p[f][1]]),c.map(f=>t.p[f]),12,a);for(let c=0;c<t.p.length;c++){const f=(c+1)%t.p.length,x=t.p[c],g=t.p[f],v=m[c],w=m[f];e.up([[x[0],b,x[1]],[g[0],b,g[1]],[w[0],b,w[1]],[v[0],b,v[1]]],[x,g,w,v],12,s.wall);const B=Math.hypot(g[0]-x[0],g[1]-x[1])||1;e.poly([[v[0],i,v[1]],[w[0],i,w[1]],[w[0],b,w[1]],[v[0],b,v[1]]],[-(g[1]-x[1])/B,0,(g[0]-x[0])/B],[[0,0],[B,0],[B,1],[0,1]],1,12,0,3,0,1,s.wall,s.wall,0)}}else{const m=l?z.map(f=>f*.8):q("#5a4335"),n=U(o,i+.22,0,(f,x,g,v)=>g?e.poly(f,v,x.map(w=>[w[0],t.h+2+w[1]]),3,0,0,t.gh,s.sd,t.h,s.wall,s.acc,0):e.up(f,x,E,z)),a=[n.A,n.B,n.C,n.D],c=[[-o.vx,-o.vz],[o.ux,o.uz],[o.vx,o.vz],[-o.ux,-o.uz]];for(let f=0;f<4;f++){const x=a[f],g=a[(f+1)%4];e.poly([[x[0],i,x[2]],[g[0],i,g[2]],g,x],[c[f][0],0,c[f][1]],[[0,0],[1,0],[1,.1],[0,.1]],1,12,0,3,0,1,m,m,0)}e.poly(a.map(f=>[f[0],i,f[2]]),[0,-1,0],[[0,0],[1,0],[1,1],[0,1]],1,12,0,3,0,1,m,m,0)}}let ne=0;const he=(e,t,d,s)=>W.nearBuildings(e,t,d,s).filter(o=>o.lm!==1&&D.has(o.id)),be=W.makeChunks({size:160,radius:1100,build(e,t,d,s){const o=new He;for(const l of he(e,t,d,s))try{we(o,l)}catch(p){ne++||console.warn("building",l.id,p.message)}return o.mesh(ye)}}),te=q("#e4e4e0"),Me=q("#9a9c9e"),ae=q("#85888a"),le=q("#34302e"),ke=["#c9c3b8","#7d98b8","#b85a52","#e6e3da","#5a6d58","#d0a24e","#40506e"].map(q),ve=new Set;function qe(e,t,d,s,o){const l={x:d.a[0],z:d.a[1],tx:d.tx,tz:d.tz,nx:d.nx,nz:d.nz},p=o?1.3:1.1;for(let y=0;y<d.n;){if(d.up[y]!==2){y++;continue}let b=y;for(;b<d.n&&d.up[b]===2&&b-y<2;)b++;const i=y*d.bw+.06,z=b*d.bw-.06,E=q("#cfcabf"),m=s.par;for(let a=1;a<t.f;a++){const c=t.y+t.gh+(a-1)*3,f=k(t.id*29+d.i*7+y,a),x=f<(o?.64:.2),g=!x&&f>.86;if(e.box(l,i,z,c-.16,c+.02,0,p,E,"flrtb"),g){const v=z-i;e.pane(l,i,z,c,c+1,p-.03,le,4,[[0,0],[v,0],[v,1],[0,1]],f,.5,.3),e.box(l,i,z,c+.98,c+1.03,p-.06,p,le,"fktb",.5,.3)}else e.box(l,i,z,c+.02,c+1,p-.12,p,m,"fkt"),e.box(l,i,i+.1,c+.02,c+1,0,p-.12,m,"lrt"),e.box(l,z-.1,z,c+.02,c+1,0,p-.12,m,"lrt");if(g||e.box(l,i-.02,z+.02,c+1,c+1.05,p-.16,p+.03,te,"ftb",.6),x){const v=Math.max(2,Math.round((z-i)/.68)),w=k(t.id,21)<.7?te:q("#53565a"),B=c+1.05,N=c+2.84,h=f<.1?Math.floor(v*.4):0;e.pane(l,i+(z-i)*h/v,z,B,N,p-.06,w,1,[[h,0],[v,0],[v,1],[h,1]],f);for(const[C,I]of[[i+.04,-1],[z-.04,1]]){const R=(L,O)=>[l.x+l.tx*C+l.nx*O,L,l.z+l.tz*C+l.nz*O];e.quad([R(B,0),R(B,p-.06),R(N,p-.06),R(N,0)],[l.tx*I,0,l.tz*I],w,.4,0,1,[[0,0],[2,0],[2,1],[0,1]],f)}}else if(f>.74){let v=i+.3;for(let w=0;w<5&&v<z-.7;w++){const B=.35+.4*k(t.id+a,w+y),N=ke[Math.floor(k(t.id+a*3,w)*7)],h=.4+.4*k(w,a);e.pane(l,v,v+B,c+1.5-h,c+1.5,p+.1,N,0,null,f,.95),v+=B+.06}e.box(l,i+.2,z-.2,c+1.5,c+1.515,p+.09,p+.105,Me,"ft",.4,.5)}(x||f<.8)&&k(t.id+y*3,a+300)<.16&&e.box(l,i+.3,i+1.1,c+.15,c+.72,p,p+.3,te,"flrtb",.5)}const n=t.y+t.gh+(t.f-1)*3;t.f>1&&e.box(l,i,z,n-.16,n+.02,0,p,E,"flrtb"),y=b}}function Ce(e,t){const{edges:d,st:s,apt:o,roof:l}=T(t);for(const n of d){if(n.party)continue;const a={x:n.a[0],z:n.a[1],tx:n.tx,tz:n.tz,nx:n.nx,nz:n.nz};if(t.f>1&&(o||t.k==="house")&&qe(e,t,n,s,o),t.k!=="industrial"&&t.k!=="shed")for(let c=0;c<n.n;c++)for(let f=0;f<t.f;f++){if((f?n.up[c]:n.gnd[c])!==1)continue;const g=t.y+(f?t.gh+(f-1)*3:0),v=(c+.5)*n.bw,w=Math.min(.62+.24*.5,n.bw*.4)+.1;e.box(a,v-w,v+w,g+.88,g+.95,0,.09,q("#d6d2c8"),"flrtb",.7);const B=k(t.id*11+n.i,c*19+f);if(f>0&&B<.13){const N=v+w+.02,h=Math.min(N,n.len-.85);e.box(a,h,h+.8,g+.3,g+.86,.1,.4,te,"lrtb",.5),e.pane(a,h,h+.8,g+.3,g+.86,.4,te,2,[[-1,-1],[1,-1],[1,1],[-1,1]],B,.5),e.box(a,h+.1,h+.7,g+.26,g+.3,0,.4,ae,"flr",.5,.5)}else f===0&&t.k==="house"&&B<.5&&e.pane(a,v-w+.1,v+w-.1,g+.95,g+2.38,.1,le,4,[[0,0],[1.4,0],[1.4,1],[0,1]],B,.6,.3)}if(n.shop){e.box(a,0,n.len,t.y+4.02,t.y+4.16,0,.22,q("#b5b2aa"),"flrtb",.8);for(let c=0;c<=n.len+.01;c+=n.len/Math.max(1,Math.round(n.len/6.2)))e.box(a,Math.max(0,c-.2),Math.min(n.len,c+.2),t.y-.3,t.y+3.06,0,.06,s.acc,"flr",.7)}n.len>5&&e.box(a,.12,.22,t.y+(n.shop?4.1:.1),t.y+t.h,.02,.12,k(t.id,23)<.5?ae:te,"flr",.5,.2)}const p=t.y+t.h+.05,y=(n,a)=>({x:l.cx+l.ux*n+l.vx*a,z:l.cz+l.uz*n+l.vz*a,y:l.flat?p:S(t,l,n,a)});if(l.cx==null)return;const b=t.k==="house"?1:o?2+Math.floor(k(t.id,24)*3):0,i=l.hu*.75,z=l.hv*.6;for(let n=0;n<b;n++){const a=y((k(t.id,100+n)*2-1)*i,(k(t.id,110+n)*2-1)*z*.7),c={x:a.x,z:a.z,tx:l.ux,tz:l.uz,nx:l.uz,nz:-l.ux},f=o?.45:.28,x=o?1.5:1.1;e.box(c,-f,f,a.y-.6,a.y+x,-.28,.28,k(t.id,26)<.5?q("#a4644a"):s.wall,"fklr",.9),e.box(c,-f-.08,f+.08,a.y+x,a.y+x+.1,-.36,.36,q("#8f8b84"),"fklrtb",.9)}const E=o?2+Math.floor(k(t.id,27)*5):t.k==="house"&&k(t.id,27)<.6?1:0;for(let n=0;n<E;n++){const a=o?-i+2*i*(n+.5)/E:(k(t.id,130)-.5)*i,c=y(a,(k(t.id,120+n)-.5)*z*1.1),f={x:c.x,z:c.z,tx:-1,tz:0,nx:0,nz:1},x=c.y+(l.flat?0:.1),g=(h,C,I)=>[f.x+f.tx*h,C,f.z+f.nz*I];e.quad([g(-.95,x+.25,1.1),g(.95,x+.25,1.1),g(.95,x+1.35,-.3),g(-.95,x+1.35,-.3)],[0,.78,.62],q("#1a2338"),.1,0,3,[[0,0],[2,0],[2,1],[0,1]],.5);for(const h of[-.85,.85])e.box(f,h-.025,h+.025,x-.8,x+1.5,-.5,-.45,ae,"fklr",.5,.5),e.box(f,h-.025,h+.025,x-.8,x+.3,1.02,1.07,ae,"fklr",.5,.5);const v=8,w=.29,B=x+1.72,N=-.42;for(let h=0;h<v;h++){const C=h/v*6.2832,I=(h+1)/v*6.2832,R=(C+I)/2;e.quad([g(-.95,B+w*Math.sin(C),N+w*Math.cos(C)),g(.95,B+w*Math.sin(C),N+w*Math.cos(C)),g(.95,B+w*Math.sin(I),N+w*Math.cos(I)),g(-.95,B+w*Math.sin(I),N+w*Math.cos(I))],[0,Math.sin(R),Math.cos(R)],te,.35,.1)}for(const h of[-.95,.95]){const C=[];for(let I=0;I<v;I++)C.push(g(h,B+w*Math.sin(I/v*6.2832),N+w*Math.cos(I/v*6.2832)));e.quad(C,[h>0?-1:1,0,0],te,.4)}}const m=o?1+Math.floor(k(t.id,28)*4):t.k==="house"?1:0;for(let n=0;n<m;n++){const a=y((k(t.id,140+n)*2-1)*i,(k(t.id,150+n)*2-1)*z),c=a.y+.75,f=[a.x,c,a.z],x=[.55,.5,.67],g=9,v=[.773,0,-.634],w=[-.317,.862,-.387],B=[];for(let N=0;N<g;N++){const h=N/g*6.2832,C=.42;B.push([f[0]+x[0]*.09+(v[0]*Math.cos(h)+w[0]*Math.sin(h))*C,f[1]+x[1]*.09+w[1]*Math.sin(h)*C,f[2]+x[2]*.09+(v[2]*Math.cos(h)+w[2]*Math.sin(h))*C])}e.quad(B,x,q("#c9cac8"),.5,.1),e.box({x:a.x,z:a.z,tx:1,tz:0,nx:0,nz:1},-.025,.025,a.y-.3,c,-.025,.025,ae,"fklr",.5,.5)}if(o&&!l.flat&&t.f>=5&&k(t.id,29)<.5&&l.hv>5){const n=k(t.id,30)<.5?1:-1,a=Math.min(4,l.hu*.45),c=n*(l.hv-1.4),f=y((k(t.id,31)-.5)*l.hu*.6,c),x={x:f.x,z:f.z,tx:l.ux,tz:l.uz,nx:l.vx*n,nz:l.vz*n},g=t.y+t.h+.2;e.box(x,-a,a,g,g+.95,-3,0,s.wall,"flr"),e.box(x,-a-.3,a+.3,g+2.6,g+2.78,-5,.5,P(t),"fklrtb",.6);const v=Math.round(a*2/.8);e.pane(x,-a,a,g+.95,g+2.6,-.03,te,1,[[0,0],[v,0],[v,1],[0,1]],k(t.id,32)),e.box(x,-a,a,g+.95,g+2.6,-4,-.06,s.wall,"lr")}t.k==="house"&&We(e,t,d,s)}function We(e,t,d,s){let o=null;for(const h of d)h.front&&!h.shop&&(!o||h.len>o.len)&&(o=h);if(!o||o.len<5||k(t.id,50)<.25)return;const l=(o.a[0]+o.c[0])/2,p=(o.a[1]+o.c[1])/2,y=_(l,p);if(y<2.6||y>11)return;const b=y-1.3,i={x:o.a[0],z:o.a[1],tx:o.tx,tz:o.tz,nx:o.nx,nz:o.nz},z=(h,C)=>[i.x+i.tx*h+i.nx*C,i.z+i.tz*h+i.nz*C];for(let h=0;h<=1;h+=.25){const C=z(h*o.len,b),I=_(C[0],C[1]);if(A(C[0],C[1])||I<.5)return}const E=k(t.id,51)<.45,m=E?q("#a09a8e"):s.wall.map(h=>h*.92),n=1.1+.7*k(t.id,52),a=1.5,c=o.len*(.25+.5*k(t.id,53)),f=[q("#5a2a24"),q("#2f4a3c"),q("#4a4c50"),q("#3a4a66")][Math.floor(k(t.id,54)*4)],x=(h,C,I)=>{if(I-C<.3)return;const R=W.H(h.x+h.tx*(C+I)/2,h.z+h.tz*(C+I)/2),L=R-.5,O=R+n,j=[[C,0],[I,0],[I,n],[C,n]];if(e.pane(h,C,I,L,O,.1,m,E?5:0,j,.5,.9),e.pane(h,C,I,L,O,-.1,m,E?5:0,j,.5,.9),e.box(h,C-.03,I+.03,O,O+.07,-.15,.15,q("#b9b4aa"),"fklrtb"),W.addCollider&&!ve.has(t.id)){const Y=(F,Q)=>[h.x+h.tx*F+h.nx*Q,h.z+h.tz*F+h.nz*Q];W.addCollider({poly:[Y(C,-.12),Y(I,-.12),Y(I,.12),Y(C,.12)]})}},g=z(0,b),v={...i,x:g[0],z:g[1]};x(v,0,c-a),x(v,c+a,o.len);const w={x:i.x,z:i.z,tx:i.nx,tz:i.nz,nx:-i.tx,nz:-i.tz},B=z(o.len,0);x(w,.1,b),x({...w,x:B[0],z:B[1]},.1,b);const N=W.H(v.x+v.tx*c,v.z+v.tz*c);e.box(v,c-a,c-.03,N+.06,N+1.75,-.03,.03,f,"fklrt",.5,.3),e.box({...v,x:v.x+v.tx*(c+a),z:v.z+v.tz*(c+a),tx:v.nx*-.8+v.tx*-.6,tz:v.nz*-.8+v.tz*-.6,nx:v.nz*-.8+v.tz*-.6,nz:-(v.nx*-.8+v.tx*-.6)},0,a,N+.06,N+1.75,-.03,.03,f,"fklrt",.5,.3);for(const h of[c-a-.15,c+a+.15])e.box(v,h-.15,h+.15,N-.3,N+2,-.16,.16,m,"fklrt");ve.add(t.id)}const Se=W.makeChunks({size:96,radius:260,build(e,t,d,s){const o=new Le;for(const l of he(e,t,d,s))try{Ce(o,l)}catch(p){ne++||console.warn("bdetail",l.id,p.message)}return o.mesh(ge)}});{const e=new se({position:3,normal:3,color:3,aU:2}),t=(s,o,l,p)=>{const y=e.n;s.forEach((i,z)=>{e.a.position.push(...i),e.a.normal.push(...o),e.a.color.push(...l),p?e.a.aU.push(p[z][0],p[z][1]):e.a.aU.push(0,-99)});const b=ie(s[0],s[1],s[2],o);for(let i=1;i<s.length-1;i++)b?e.i.push(y,y+i+1,y+i):e.i.push(y,y+i,y+i+1);e.n+=s.length};for(const s of M)try{const o=D.get(s.id),l=J(s.p,.4),p=s.y-1,y=s.y+s.h-.12,b=o.wall.map(m=>m*.9);for(let m=0;m<l.length;m++){const n=l[m],a=l[(m+1)%l.length],c=a[0]-n[0],f=a[1]-n[1],x=Math.hypot(c,f);x<.1||t([[n[0],p,n[1]],[a[0],p,a[1]],[a[0],y,a[1]],[n[0],y,n[1]]],[f/x,0,-c/x],b,[[0,-1],[x,-1],[x,s.h],[0,s.h]])}const i=[];for(let m=0;m<s.p.length;m++){const n=s.p[m],a=s.p[(m+1)%s.p.length],c=Math.hypot(a[0]-n[0],a[1]-n[1]);c>.05&&i.push({len:c,tx:(a[0]-n[0])/c,tz:(a[1]-n[1])/c})}const z=H(s,i),E=P(s);if(z.flat)for(const m of ee(l))t(m.map(n=>[l[n][0],y,l[n][1]]),[0,1,0],q("#8d8a84"));else U(z,y,.4,(m,n,a,c)=>{let f=a?c:pe(m[0],m[1],m[2]);!a&&f[1]<0&&(f=f.map(x=>-x)),t(m,f,a?b:E)})}catch(o){ne++||console.warn("bfar",s.id,o.message)}const d=e.mesh(ze);d&&(d.castShadow=!1,d.frustumCulled=!1,d.name="city-far",r.add(d))}return{update(e,t){t&&(be.update(t),Se.update(t))}}}export{Ye as create};
