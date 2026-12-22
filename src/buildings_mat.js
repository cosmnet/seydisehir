import * as THREE from 'three'
// Facade "uber" material: walls + roofs in a single draw call per tile, and the detail material (balconies, glass, props).
const COMMON = /* glsl */`
float h1(vec2 p){p=fract(p*vec2(123.34,456.21)+.137);p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vno(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float cov(vec2 p,vec2 lo,vec2 hi,vec2 f){vec2 a=smoothstep(lo-f,lo+f,p)*(1.-smoothstep(hi-f,hi+f,p));return a.x*a.y;}
float ln(float x,float w,float f){return (1.-smoothstep(w-f,w+f,abs(x)))*min(1.,w*2./max(f,1e-4)+.0001);}
float gR=.88,gM=0.,gG=0.,gNs=1.;vec3 gE=vec3(0.);vec2 gPn=vec2(0.);float gGy=0.;
uniform float uNight;uniform float uWet;uniform float uTime;
// what a pane mirrors: the ray is followed to a street wall 21 m away, so rows of windows keep a true perspective
vec4 street(vec3 r,vec3 wp,vec3 n,float gy,out float lw){
  vec3 T=normalize(vec3(-n.z,1e-4,n.x));float k=21./max(dot(r,n),.05);vec3 hp=wp+r*k;float u=dot(hp.xz,T.xz),y=hp.y-gy;
  float lot=floor(u/17.+sin(floor(dot(wp.xz,n.xz)*.02)))+floor(dot(n.xz,vec2(3.,7.)));float top=9.+17.*h1(vec2(lot,3.));
  vec2 fw=vec2(fwidth(u),fwidth(y));float bl=clamp(max(fw.x/3.1,fw.y/3.)*1.6-.15,0.,1.);
  vec2 c=vec2(floor(u/3.1),floor(y/3.)),q=vec2(fract(u/3.1),fract(y/3.));
  float wn=mix(cov(q,vec2(.24,.32),vec2(.76,.80),fw/3.*.6+.01),.25,bl);
  lw=wn*mix(step(h1(c+lot),.36)*(.4+h1(c+9.)),.25,bl)*step(3.,y);
  vec3 cl=mix(vec3(.58,.51,.43),vec3(.44,.38,.36),h1(vec2(lot,9.)));cl=mix(cl,vec3(.09,.10,.12),wn*.75);
  if(y<3.2){cl=mix(vec3(.16,.15,.15),vec3(.10,.10,.11),step(y,.3));lw=.35*step(.3,y);}
  float in_=1.-smoothstep(top-.2-fw.y,top+.2+fw.y,y);lw*=in_*step(k,260.);
  return vec4(cl,in_);
}
vec3 brick(vec2 p,float mot,float k0){
  vec2 b=vec2(p.x/.24,p.y/.135);vec2 fb=fwidth(b);b.x+=.5*step(.5,fract(b.y*.5));vec2 c=fract(b);
  float mo=clamp(1.-smoothstep(.02,.05+fb.x,min(c.x,1.-c.x))*smoothstep(.05,.10+fb.y,min(c.y,1.-c.y)),0.,1.);
  float k=clamp(1.-max(fb.x,fb.y),0.,1.);
  return mix(mix(vec3(.50,.235,.145),vec3(.60,.33,.21),mix(.5,h1(floor(b)),k))*(.8+.3*mot),vec3(.52,.49,.45),mix(.22,mo,k)*k0);
}
`
const FAC = /* glsl */`
varying vec4 vB;varying vec4 vI;varying vec3 vC;varying vec3 vA;varying vec3 vW;varying vec3 vNw;varying vec3 vS;
uniform sampler2D tPl;uniform sampler2D tPn;uniform sampler2D tRf;uniform sampler2D tRn;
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
  // inside of the room: ray / box, 3.6 m deep
  vec3 rd=vec3(-V.x,-V.y,max(V.z,.06)),o=vec3(q.x-mid,q.y,0.);float rw=hw+.7+r3*.9;
  float tx=((rd.x>0.?rw:-rw)-o.x)/(abs(rd.x)<1e-3?1e-3:rd.x),ty=((rd.y>0.?2.72:0.)-o.y)/(abs(rd.y)<1e-3?1e-3:rd.y),tz=3.6/rd.z;
  float t=min(tx,min(ty,tz));vec3 h=o+rd*t,room;
  vec3 wc=mix(vec3(.66,.58,.46),vec3(.50,.57,.56),step(.6,r2));float lamp=0.;
  if(t==ty){if(rd.y>0.){lamp=smoothstep(.42,.30,length(h.xz-vec2(0.,1.7)));room=vec3(.74,.73,.70);}else room=mix(vec3(.33,.21,.12),vec3(.42,.12,.10),step(length((h.xz-vec2(0.,1.9))/vec2(1.3,.9)),1.)*step(.5,r3));}
  else{room=wc;vec2 u=t==tz?h.xy:h.zy;float pk=h1(id+floor(u.x/1.1));
    room=mix(room,vec3(.30,.18,.10)*(.7+.6*pk),step(u.y,mix(.8,2.1,step(.55,pk)))*step(abs(fract(u.x/1.1)-.5),.42)*step(.35,pk)); // wardrobes, sofas
    room=mix(room,.35+.3*cos(6.283*(pk+vec3(0.,.3,.6))),cov(vec2(fract(u.x/1.1),u.y),vec2(.25,1.35),vec2(.75,1.85),vec2(.02))*step(pk,.35));}
  room*=1.-.45*clamp(h.z/3.6,0.,1.);
  float cur=0.;vec3 cc=mix(vec3(.80,.78,.72),vec3(.72,.66,.56),r2);
  vec2 q3=p-s*(dep+.1);
  float fold=.80+.20*sin(q3.x*46.+3.*sin(q3.x*9.+r*20.));fold=mix(fold,.8,clamp(f.x*30.,0.,1.));
  if(r<.42)cur=.88;
  else if(r<.64)cur=.92*smoothstep(hw*.45-f.x,hw*.45+f.x,abs(q3.x-mid+hw*.12*(r2-.5)));
  else if(r<.80){cur=.95*smoothstep(-f.y,f.y,q3.y-mix(lo.y+.15,hi.y-.25,r2));fold=.9+.1*step(.5,fract(q3.y*14.));fold=mix(fold,.93,clamp(f.y*20.,0.,1.));}
  vec3 gl=mix(room*.10,cc*fold*.62,cur);
  gl*=mix(.42,1.,smoothstep(0.,.34,hi.y-q.y))*mix(.6,1.,smoothstep(0.,.16,min(q.x-lo.x,hi.x-q.x)));
  float lv=h1(id+13.3),lit=step(lv,.40)*uNight;
  vec3 warm=lv<.05?vec3(.34,.52,1.)*(.75+.5*vno(vec2(uTime*2.6,r*90.))):(lv<.13?vec3(.80,.92,1.):mix(vec3(1.,.55,.22),vec3(1.,.74,.42),r3));
  vec3 em=lit*warm*mix(room*1.7+lamp*5.,vec3(.85)*fold,cur)*mix(.45,2.3,r2*r2)*(.65+.35*smoothstep(lo.y,hi.y,q.y));
  vec3 rev=col*(q.y>hi.y?.30:(q.y<lo.y?.95:.50))*mix(.75,1.,clamp(m*1.2,0.,1.));
  vec3 fc=frame*(.86+.14*smoothstep(0.,.03,abs(abs(q.x-mid-mo)-.045)));
  vec3 w=mix(rev,mix(gl,fc,fr),g);
  float area=(hi.x-lo.x)*(hi.y-lo.y)/(cell*3.);
  m=mix(m,area,fade);
  // contact shadow the reveal throws on the wall around it, sill highlight
  col*=1.-.20*(1.-m)*cov(p,lo-vec2(.07,.12),hi+vec2(.07,.02),vec2(.05))*(1.-fade);
  col=mix(col,w,m);
  gPn=mix(gPn,((vec2(r,r3)-.5)*.05+.003*vec2(sin(p.y*4.+r*20.),sin(p.x*5.+r2*20.)))*(1.-fade),m*g);
  float gg=m*mix(g*(1.-fr),.75,fade);
  gG=max(gG,gg);gE+=em*gg;gNs*=1.-m;
  gR=mix(gR,mix(.38,.05,1.-fr),m*g);
}
vec3 prod(vec2 q,float s,float f){ // shelves full of products
  float row=floor(q.y/.42),fy=fract(q.y/.42);
  float c=floor(q.x/.17),k=h1(vec2(c,row+s*13.));
  vec3 a=.5+.5*cos(6.283*(k*1.7+vec3(0.,.33,.62)+s));a=mix(vec3(dot(a,vec3(.33)))*vec3(1.05,1.,.92),a,.30)*(.22+.55*h1(vec2(c+4.,row)))*(.62+.38*smoothstep(.0,.4,fract(q.x/.17))*smoothstep(1.,.75,fract(q.x/.17)))*(1.-.45*smoothstep(.45,1.,fy));a=mix(a,vec3(.5,.47,.42),.55*step(.6,h1(vec2(floor(q.x/1.1),row+s*5.))));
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
    col=(r2<.4?vec3(.50,.51,.52):r2<.6?vec3(.62,.61,.57):r2<.8?vec3(.15,.20,.27):vec3(.33,.25,.19))*sh*(.85+.15*vno(p*vec2(1.3,.7)+ss*40.));gR=.46;gM=.35;gNs=0.;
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
  if(rd.y<=0.||t!=ty)I*=mix(.62,1.,smoothstep(0.,2.4,h.y));
  I*=mix(1.05,.38,clamp(h.z/6.,0.,1.));{float lu=dot(I,vec3(.3,.59,.11));I=mix(vec3(lu),I,.8)*mix(.75,1.,smoothstep(.02,.35,lu));}
  vec3 G=I*.10;
  float open=step(h1(vec2(ss*3.,11.)),.84),lk=h1(vec2(ss*5.,21.));
  vec3 lc=mix(vec3(1.,.72,.42),vec3(.90,.97,1.),step(.45,lk));
  vec3 em=I*mix(vec3(mix(.035,.20,lk)),lc*mix(.02,1.15+1.25*lk,open),uNight);
  // posters, stickers and a frosted vinyl band on the glass
  vec2 pv=vec2(p.x/.62,(p.y-.7)/.86),pc=floor(pv),pq=fract(pv);float ph=h1(pc+ss*37.+bs*3.);
  float po=step(ph,isDoor>.5?.08:.20)*cov(pq,vec2(.10,.08),vec2(.10+.45+.35*fract(ph*40.),.92),f*1.6)*step(.7,p.y)*step(p.y,2.3);
  vec3 pcl=mix(mix(vec3(.62,.07,.05),vec3(.80,.56,.08),step(.25,fract(ph*7.))),mix(vec3(.80,.78,.72),mix(vec3(.06,.14,.33),vec3(.08,.30,.18),step(.88,fract(ph*7.))),step(.76,fract(ph*7.))),step(.48,fract(ph*7.)));
  pcl=mix(pcl,vec3(.96),step(.45,fract(pq.y*6.))*step(.2,pq.x)*step(pq.x,.7)*step(pq.y,.5)*clamp(1.-f.y*12.,0.,1.));pcl=mix(pcl,vec3(.8,.08,.06),step(.62,pq.y)*step(pq.y,.8)*step(.5,fract(ph*23.)));
  float vb=cov(p,vec2(-1.,1.02),vec2(99.,1.16),f)*step(.55,lk);
  G=mix(G,pcl*.55,po);em*=1.-.82*po;G=mix(G,vec3(.55),vb*.6);em=mix(em,em*.5+.12*uNight*open,vb);
  vec3 rev=col*(q.y>hi.y?.35:.55);
  vec3 pb=fr*.9;
  vec3 w=mix(q.y<lo.y?pb:rev,mix(G,fr,F),g);
  col=mix(w,vec3(.13,.13,.135),fade*.6);
  float gg=g*(1.-F);gE+=em*gg*(1.-.5*fade);gG=gg*(1.-.7*po);gR=mix(.5,mix(.04,.4,po),gg);gNs=0.;
  gPn=((vec2(r,h1(vec2(bs*9.,ss)))-.5)*.035+.0025*vec2(sin(p.y*2.7+r*9.),sin(p.x*3.1)))*g*(1.-fade);
}
vec3 facade(){
  float ty=floor(vB.w+.5),gnd=floor(vI.x+.5),gh=vI.y,sd=vI.z,H=vI.w,bw=vB.z,fin=floor(vS.y+.5),cls=floor(vS.z+.5);
  gGy=vW.y-vB.y;vec3 N=normalize(vNw);vec2 fw=fwidth(vB.xy);vec2 f=fw*.6+1e-4;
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
  vec3 col=vC;float nr=clamp(1.15-max(fw.x,fw.y)*9.,0.,1.);
  float acc=(ty==2.||ty==3.)?1.:0.;
  if(acc>.5&&y>gh-.1&&y<H)col=vA;
  if(ty==6.){ // exposed hollow brick firewall
    col=brick(vec2(al,y),mot,.9);
    float beam=max(step(2.68,ly)*step(gh*.0,y),step(fract(al/4.1),.085));col=mix(col,vec3(.47,.46,.44)*(.8+.3*mot),beam*step(fl,8.));
  } else if(ty==7.){ // industrial sheet cladding
    float x=abs(fract(al/.25)-.5);col*=mix(.92,.78+.3*smoothstep(.2,.35,x),clamp(1.-fw.x*5.,0.,1.));gR=.5;gM=.15;gNs=0.;
  } else {
    float lum=dot(pt,vec3(.333))/pa;vec2 wp=vec2(al,vW.y);
    if(fin==1.){ // spritz: coarse sprayed render
      float g=vno(wp*46.),g2=vno(wp*21.+7.);col*=mix(1.,(.78+.30*g+.14*g2)*mix(1.,lum,.4),nr);gTn=normalize(vec3((g-.5)*1.5*nr,(g2-.5)*1.5*nr,1.));gR=.96;
    } else if(fin==2.){ // BTB mosaic / ceramic cladding
      vec2 tc=wp/vec2(.20,.10);vec2 tq=fract(tc),tf=fwidth(tc);float k=clamp(1.2-max(tf.x,tf.y)*1.6,0.,1.);
      float gt=smoothstep(.02,.05+tf.x,min(tq.x,1.-tq.x))*smoothstep(.04,.09+tf.y,min(tq.y,1.-tq.y));float tn=h1(floor(tc)+sd*50.);
      col*=mix(.95,(.84+.28*tn)*mix(.62,1.,gt),k);gR=mix(.42,.30+.25*tn,k);gTn=vec3((tn-.5)*.10*k,(h1(floor(tc)+3.)-.5)*.10*k,1.);
    } else if(fin==3.){ // composite panels
      vec2 tc=wp/vec2(1.22,.75);vec2 tq=fract(tc),tf=fwidth(tc);float gt=smoothstep(.006,.012+tf.x,min(tq.x,1.-tq.x))*smoothstep(.01,.02+tf.y,min(tq.y,1.-tq.y));
      float tn=h1(floor(tc)+sd*9.);col*=(.93+.12*tn)*mix(.45,1.,gt);gR=.36+.08*tn;gM=.08;gTn=vec3((tn-.5)*.03,(fract(tn*9.)-.5)*.03,1.);
    } else if(fin==4.){ // scored render
      float gy=abs(fract(vW.y/.42)-.5);float gl=smoothstep(.47-f.y*2.,.485,gy);col*=mix(1.,lum,.7)*(1.-.38*gl*nr);gTn=mix(gTn,vec3(0.,.5,.8),gl*nr);
    } else col*=mix(1.,lum,.85);
    if(cls>.5&&sd>.42){ // old houses: render has come off in places
      float n=vno(wp*vec2(.75,.85)+sd*60.)+.28*vno(wp*5.);float pe=smoothstep(.86,.90,n+.18*smoothstep(1.6,0.,y));float ed=smoothstep(.80,.86,n+.18*smoothstep(1.6,0.,y));
      col=mix(col*(1.-.18*ed),brick(wp,mot,.8),pe);gR=mix(gR,.95,pe);}
    // plinth: speckled stone slabs
    float bh=cls<.5?(gnd==4.?.0:1.05):.55;
    if(y<bh&&sd<.75){vec2 tc=vec2(al/.62+.5*step(.5,fract(y/1.05)),y/.525);vec2 tq=fract(tc);float gt=smoothstep(.01,.02+fwidth(tc.x),min(tq.x,1.-tq.x))*smoothstep(.01,.02+fwidth(tc.y),min(tq.y,1.-tq.y));
      float sp=vno(wp*70.);col=mix(vec3(.42,.40,.375),vec3(.29,.285,.29),step(.4,sd))*(.75+.4*h1(floor(tc)))*mix(1.,.72+.56*sp,nr)*mix(.5,1.,gt);gR=.55;gTn=vec3(0.,0.,1.);}
  }
  // sun-bleached south, damp north
  {float so=clamp(N.z*.65+.35,0.,1.),lu=dot(col,vec3(.3,.59,.11));col=mix(col,vec3(lu*1.10,lu*1.05,lu*.96),.26*so*smoothstep(1.,10.,y));
   col*=mix(vec3(.88,.93,.92),vec3(1.03,1.01,.98),so);}
  if(cls<.5&&nr>0.){ // cable clutter clipped to the wall
    float s7=floor(al/7.3),cx=fract(al/7.3)*7.3,hk=h1(vec2(s7,sd*77.));
    float c1=max(ln(cx-1.1-.04*sin(vW.y*.8+s7),.011,f.x),ln(cx-1.19-.05*sin(vW.y*.55+s7),.008,f.x))*step(hk,.6);
    float sg=.11*sin(fract(al/3.4)*3.1416);float c2=max(ln(y-gh-.42+sg,.011,f.y),ln(y-gh-.36+sg*.6,.008,f.y))*step(sd,.72);
    col=mix(col,vec3(.045),max(c1,c2)*.85*nr*step(gh,y)*step(y,H));}
  // large scale weathering
  float dirt=.0;
  float str=vno(vec2(al*3.2,vW.y*.16+sd*20.))*vno(vec2(al*9.,vW.y*.3));
  dirt+=.34*smoothstep(.22,.62,str)*smoothstep(7.,0.,H-y);
  dirt+=.22*smoothstep(.35,.9,mot*big*1.7);
  dirt+=.42*smoothstep(1.3,0.,y+.7*(vno(vec2(al*1.3,3.))-.4));
  if(ty==1.||ty==5.){float hw=ty==1.?.72:.35;float under=smoothstep(hw+.15,hw-.1,abs(vB.x-bw*.5))*step(ly,.95)*smoothstep(-.2,.95,ly);dirt+=under*.34*vno(vec2(al*12.,fl));}
  dirt+=.30*smoothstep(.50,.80,vno(vec2(al*5.5,vW.y*.09+sd*9.)))*smoothstep(3.2,.2,gh+3.*max(0.,floor((H-gh)/3.))-y+.2);
  col*=1.-min(dirt,.85)*vec3(.52,.58,.66);
  if(ty==2.&&y>gh)col*=mix(.50,1.,smoothstep(0.,1.25,3.-ly))*mix(.8,1.,smoothstep(0.,.35,min(vB.x,bw-vB.x)+.12)); // shade under the balcony slab above
  if(ty==2.&&y<gh)col*=mix(.55,1.,smoothstep(0.,1.4,gh-ly));
  if(ty!=6.&&ty!=7.&&body&&sd>.35){ // floor bands
    float b=cov(vec2(ly,0.),vec2(0.,-1.),vec2(.24,1.),vec2(f.y,.1))*step(1.,fl);
    col*=1.+b*(sd>.7?.10:-.12)*(1.-fade);float e=ln(ly-.25,.012,f.y)*step(1.,fl);col*=1.-.4*e*(1.-fade);}
  col*=mix(.55,1.,smoothstep(-.1,.55,y))*mix(.62,1.,smoothstep(0.,.9,abs(H-y)));
  vec3 fr=h1(vec2(sd*91.,4.))<.82?vec3(.82,.82,.80):vec3(.24,.17,.12);
  vec2 id=vec2(floor(vS.x*977.),fl+floor(sd*331.));
  if(body){
    if(fl<.5&&gnd==4.){shop(col,vB.xy,bw,V,f,vS.x,floor(al/max(bw,.5))*.13+sd,fade);}
    else {
      float k=fl<.5?gnd:ty;float oy=fl<.5?max(0.,gh-3.):0.;float yy=ly-oy*.0;
      if(k==1.){float hw=min(.62+.24*h1(vec2(sd*57.,1.)),bw*.40);win(col,vec2(vB.x,yy),vec2(bw*.5-hw,.95),vec2(bw*.5+hw,2.38),.25,V,f,id,fade,fr,bw);}
      else if(k==2.){win(col,vec2(vB.x,yy),vec2(bw*.5-min(1.05,bw*.42),.10),vec2(bw*.5+min(1.05,bw*.42),2.32),.18,V,f,id,fade,fr,bw);}
      else if(k==3.){win(col,vec2(vB.x,yy),vec2(bw*.5-.42,.35),vec2(bw*.5+.42,2.55),.20,V,f,id,fade,fr,bw);}
      else if(k==5.){win(col,vec2(vB.x,yy),vec2(bw*.5-.32,1.45),vec2(bw*.5+.32,2.2),.15,V,f,id,fade,fr,bw);}
      else if(k==7.){win(col,vec2(vB.x,yy),vec2(.25,1.9),vec2(bw-.25,2.7),.08,V,f,id,fade,vec3(.3),bw);}
      else if(k==8.){ // entrance door
        vec2 p=vec2(vB.x-bw*.5,yy);float m=cov(p,vec2(-.62,.05),vec2(.62,2.25),f);vec3 dc=mix(vec3(.16,.085,.05),vec3(.22,.24,.26),step(.5,sd));
        float pnl=cov(vec2(abs(p.x)-.31,abs(p.y-1.15)-.55),vec2(-.2,-.42),vec2(.2,.42),f);
        float gl=cov(p,vec2(-.4,1.45),vec2(.4,2.05),f);
        vec3 d=mix(dc*(.75+.4*pnl),vec3(.05),gl);d=mix(d,dc*.6,1.-cov(p,vec2(-.54,.05),vec2(.54,2.17),f));col=mix(col,d,m);gNs*=1.-m;gR=mix(gR,.4,m);gG=max(gG,gl*m*.8);}
    }
  }
  float wt=uWet*(1.-smoothstep(.45,1.25,y+.6*(vno(vec2(al*1.7,1.))-.5)));wt=max(wt,uWet*.28*smoothstep(.5,.8,vno(vec2(al*4.,vW.y*.12))));wt*=1.-gG;
  col*=1.-.46*wt;gR=mix(gR,gR*.42,wt);
  gE+=col*(1.-gG)*uNight*(vec3(1.,.62,.32)*.30*exp(-max(y,0.)*.17)+(gnd==4.?vec3(1.,.80,.60)*.26*exp(-abs(y-3.6)*.9):vec3(0.)));
  return col;
}
`
const LFE = /* glsl */`#include <lights_fragment_end>
if(gG>.02){vec3 vv=normalize(vViewPosition),rr=inverseTransformDirection(reflect(-vv,normal),viewMatrix);float lw;vec4 st=street(rr,vW,inverseTransformDirection(normalize(vNormal),viewMatrix),gGy,lw);
float Fr=.16+.84*pow(1.-clamp(dot(vv,normal),0.,1.),5.);
reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,Fr*(st.rgb*iblIrradiance*.42+lw*uNight*vec3(1.3,.82,.45)),st.a*min(1.,gG*1.1));}`
const uni = ctx => ({ uNight: ctx.uniforms.uNight, uWet: ctx.uniforms.uWet || { value: 0 }, uTime: ctx.uniforms.uTime })
export function facadeMaterial(ctx) {
  const P = ctx.tex('plaster'), R = ctx.tex('roof')
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 1 })
  m.customProgramCacheKey = () => 'bld-facade-4'
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tPl: { value: P.map }, tPn: { value: P.normalMap }, tRf: { value: R.map }, tRn: { value: R.normalMap } }, uni(ctx))
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aB;attribute vec4 aI;attribute vec4 aC;attribute vec4 aA;attribute float aS;
varying vec4 vB;varying vec4 vI;varying vec3 vC;varying vec3 vA;varying vec3 vW;varying vec3 vNw;varying vec3 vS;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vB=aB;vI=aI;vC=aC.rgb*aC.rgb;vA=aA.rgb*aA.rgb;vS=vec3(aS,aC.a*255.,aA.a*255.);vW=(modelMatrix*vec4(position,1.)).xyz;vNw=mat3(modelMatrix)*normal;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON + FAC)
      .replace('#include <map_fragment>', 'diffuseColor.rgb=facade();')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;')
      .replace('#include <normal_fragment_maps>', `{vec3 nW=normalize(vNw);vec3 tW=abs(nW.y)>.98?vec3(1.,0.,0.):normalize(vec3(-nW.z,0.,nW.x));vec3 bW=normalize(cross(tW,nW));if(bW.y<0.)bW=-bW;
vec3 pW=normalize(nW*max(gTn.z,.2)+(tW*gTn.x+bW*gTn.y)*.75*gNs+tW*gPn.x+bW*gPn.y);normal=normalize((viewMatrix*vec4(pW,0.)).xyz);}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gE;')
      .replace('#include <lights_fragment_end>', LFE)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
material.specularColor=mix(material.specularColor,vec3(.15,.16,.17),gG);`)
  }
  return m
}

const DET = /* glsl */`
varying vec4 vK;varying vec3 vR;varying vec3 vC;varying vec3 vW;
vec3 det(){
  float hy=vR.z*40.;gGy=vW.y-hy;vec3 wash=uNight*vec3(1.,.62,.32)*.30*exp(-hy*.17);
  vec3 c=vC;gR=vR.x;gM=vR.y;float k=floor(vK.z+.5);vec2 u=vK.xy,fw=fwidth(u),f=fw*.6+1e-4;float s=vK.w;
  if(k==0.){float n=vno(vW.xz*2.1+vW.y*1.3),st=vno(vec2((vW.x+vW.z)*7.,vW.y*.8));c*=.86+.2*n;c*=1.-.22*smoothstep(.55,.95,st);gE=c*wash;return c;}
  if(k==9.){float x=(vW.x+vW.z)*1.;c*=.74+.16*sin(x*24.+vW.y*2.)+.10*sin(x*61.+vW.y*5.);gE=c*wash;return c;} // hung cloth
  if(k==1.){ // folding balcony glass; x = panels, y = 0..1 over ~1.75 m
    float p=floor(u.x);vec2 q=vec2(fract(u.x),u.y);
    float fr=max(ln(min(q.x,1.-q.x),.035,f.x),max(ln(u.y,.045,f.y),ln(1.-u.y,.045,f.y)));fr=mix(fr,.1,clamp(fw.x*1.2-.3,0.,1.));
    float r=h1(vec2(s*411.,1.)),r2=h1(vec2(s*97.,p)),fold=.78+.22*sin(u.x*30.+4.*sin(u.x*5.+s*20.));fold=mix(fold,.8,clamp(fw.x*6.,0.,1.));
    float cur=r<.36?step(r2,.8):(r<.62?smoothstep(.45-f.y,.45+f.y,u.y):0.);
    vec3 cc=mix(vec3(.82,.80,.74),mix(vec3(.72,.62,.48),vec3(.62,.68,.72),h1(vec2(s,3.))),.5*r2)*fold;
    vec3 rm=mix(vec3(.05,.05,.052),vec3(.17,.155,.135),smoothstep(.55,1.,u.y+.25*sin(p*3.+s*9.)))*(.7+.5*r2);
    vec3 g=mix(rm,cc*.62,cur*.9);
    c=mix(g,c,fr);gG=1.-fr;gR=mix(.05,.4,fr);gM=0.;
    gPn=((vec2(r2,h1(vec2(p,s*7.)))-.5)*.045+.002*sin(u.y*9.+p*4.))*clamp(1.-fw.x*1.5,0.,1.);
    float lv=h1(vec2(s*53.,8.)),lit=step(lv,.36)*uNight;gE=lit*(lv<.05?vec3(.4,.6,1.):mix(vec3(1.,.56,.24),vec3(1.,.80,.55),h1(vec2(s*19.,2.))))*mix(.16+1.0*smoothstep(.25,1.,u.y),1.05*fold*fold*(.45+.65*u.y),cur)*(.45+2.2*lv)*(.55+.6*h1(vec2(p*3.,s*31.)))*(1.-fr);gE+=c*(1.-gG)*wash;return c;}
  if(k==2.){ // AC fan face, u in -1..1
    float r=length(u*vec2(1.45,1.)-vec2(-.35,0.));float g=smoothstep(.78,.74,r);float ri=.5+.5*sin(r*46.);ri=mix(ri,.5,clamp(fw.x*12.,0.,1.));
    c=mix(c,vec3(.10)+.22*ri,g);return c;}
  if(k==3.){ // solar collector, u metres
    vec2 q=vec2(fract(u.x),u.y);float fr=max(ln(min(q.x,1.-q.x),.03,f.x),max(ln(u.y,.03,f.y),ln(1.-u.y,.03,f.y)));
    float l=ln(fract(u.x*8.)-.5,.06,f.x*8.);c=mix(vec3(.012,.02,.05)+.03*l,vec3(.55),fr);gG=(1.-fr)*.8;gR=mix(.08,.4,fr);return c;}
  if(k==4.){ // iron railing / gate bars -> cut out
    float fx=fw.x*8.,t=smoothstep(.16,.42,fx); // bars widen into a flat average tone with distance: no sparkle
    float w=mix(.10,.52,t),b=1.-step(w,abs(fract(u.x*8.)-.5));b=max(b,step(min(abs(u.y-.04),abs(u.y-.96)),max(.03,f.y)));if(b<.5)discard;return mix(c,vec3(.20,.185,.165)*(.8+.3*u.y),t*.8);}
  if(k==6.){ // potted greenery: leafy cut-out that turns solid far away
    vec2 q=u*vec2(17.,15.);float n=vno(q+s*40.),n2=vno(q*2.3+s*9.),far=clamp(max(fw.x*17.,fw.y*15.)*1.2,0.,1.);float ed=smoothstep(0.,.35,min(min(u.x,vR.x*0.+1.4-u.x),1.-u.y));
    if(mix(n*.6+n2*.4,.6,far)<.62-.32*ed)discard;
    c=mix(vec3(.05,.12,.03),vec3(.16,.28,.07),n2)*(.5+.7*u.y);c=mix(c,vC,step(.70,h1(floor(q*1.1)+s*3.))*step(.5,n)*(1.-far));gR=.8;return c;}
  if(k==7.){ // striped awning cloth
    float x=abs(fract(u.x*2.6)-.5)*2.,st=smoothstep(.5-f.x*5.,.5+f.x*5.,x);st=mix(st,.5,clamp(fw.x*2.6-.4,0.,1.));c=mix(c,vec3(.80,.77,.70),st)*(.86+.14*sin(u.x*16.3));gR=.95;return c;}
  if(k==5.){ // stone / block garden wall
    vec2 b=vec2(u.x/.42,u.y/.2);b.x+=.5*step(.5,fract(b.y*.5));vec2 q=fract(b);vec2 fb=fwidth(vec2(u.x/.42,u.y/.2));
    float m=smoothstep(.02,.06+fb.x,min(q.x,1.-q.x))*smoothstep(.04,.1+fb.y,min(q.y,1.-q.y));m=mix(m,.85,clamp(max(fb.x,fb.y),0.,1.));
    c*=(.72+.4*h1(floor(b)))*(.62+.38*m)*(.8+.3*vno(u*3.));return c*mix(.6,1.,smoothstep(0.,.5,u.y));}
  return c;
}
`
export function detailMaterial(ctx) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide })
  m.customProgramCacheKey = () => 'bld-detail-4'
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni(ctx))
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aK;attribute vec4 aR;attribute vec4 aC;varying vec4 vK;varying vec3 vR;varying vec3 vC;varying vec3 vW;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=aK;vR=aR.xyz;vC=aC.rgb*aC.rgb;vW=(modelMatrix*vec4(position,1.)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON + DET)
      .replace('#include <map_fragment>', 'diffuseColor.rgb=det();diffuseColor.rgb*=1.-.16*uWet;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;')
      .replace('#include <normal_fragment_maps>', 'if(gG>.01&&abs(gPn.x)+abs(gPn.y)>0.){vec3 nW=inverseTransformDirection(normal,viewMatrix);vec3 tW=normalize(vec3(-nW.z,1e-4,nW.x));normal=normalize((viewMatrix*vec4(nW+tW*gPn.x+vec3(0.,gPn.y,0.),0.)).xyz);}')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gE;')
      .replace('#include <lights_fragment_end>', LFE)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
material.specularColor=mix(material.specularColor,vec3(.15,.16,.17),gG);`)
  }
  return m
}
export function farMaterial(ctx) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 6 })
  m.customProgramCacheKey = () => 'bld-far-2'
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni(ctx))
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aU;varying vec2 vU;varying vec3 vP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvU=aU;vP=position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vU;varying vec3 vP;vec3 fE=vec3(0.);\n' + COMMON)
      .replace('#include <color_fragment>', `#include <color_fragment>
if(vU.y>-50.){vec2 w=fwidth(vU);float k=smoothstep(.5,1.6,max(w.x,w.y));vec2 cl=vec2(floor(vU.x/3.1),floor(vU.y/3.)),q=vec2(fract(vU.x/3.1),fract(vU.y/3.));
float bal=step(.55,h1(vec2(cl.x,floor(vColor.r*311.))));vec2 hx=mix(vec2(.28,.72),vec2(.04,.96),bal);
float m=step(hx.x,q.x)*step(q.x,hx.y)*step(.36,q.y)*step(q.y,.8);float slab=bal*step(q.y,.10);
diffuseColor.rgb*=1.-mix(m*mix(.72,.5,bal)+slab*.35,.26,k);
float hh=h1(cl+floor(vP.xz*.02)*3.1),on=step(hh,.34);
fE=uNight*mix(m*on*(.4+3.*hh),.05,k)*mix(vec3(1.,.58,.26),vec3(1.,.82,.58),fract(hh*37.));}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=fE;')
  }
  return m
}
