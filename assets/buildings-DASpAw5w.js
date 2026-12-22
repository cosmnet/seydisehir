import{ai as Ut,ag as Gt,ak as ve,an as he,ad as te,d as It,ab as Et,S as ee,a1 as Kt,a3 as me,au as pe,ac as xe,a0 as de,M as Lt,am as Bt,n as ue,B as Yt,c as Nt,av as ge,w as ye,m as $t,a6 as we,o as be,a9 as ze,aw as Me,al as ke,K as qe,ax as Ce,V as We}from"./three.core-CAFmgu-F.js";import{m as oe,b as Ae,s as Se,r as ae,i as Pe,a as Te,A as ce}from"./buildings_stream-879NCO-h.js";const Ft=`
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
`,Ne=`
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
`,re=`#include <lights_fragment_end>
if(gG>.02){vec3 vv=normalize(vViewPosition),rr=inverseTransformDirection(reflect(-vv,normal),viewMatrix);float lw;vec4 st=street(rr,vW,inverseTransformDirection(normalize(vNormal),viewMatrix),gGy,lw);
float Fr=.16+.84*pow(1.-clamp(dot(vv,normal),0.,1.),5.);
reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,Fr*(st.rgb*iblIrradiance*.42+lw*uNight*vec3(1.3,.82,.45)),st.a*min(1.,gG*1.1));}`,Xt=w=>({uNight:w.uniforms.uNight,uWet:w.uniforms.uWet||{value:0},uTime:w.uniforms.uTime});function _e(w){const h=w.tex("plaster"),d=w.tex("roof"),P=new Ut({roughness:1,metalness:0,envMapIntensity:1});return P.customProgramCacheKey=()=>"bld-facade-4",P.onBeforeCompile=C=>{Object.assign(C.uniforms,{tPl:{value:h.map},tPn:{value:h.normalMap},tRf:{value:d.map},tRn:{value:d.normalMap}},Xt(w)),C.vertexShader=C.vertexShader.replace("#include <common>",`#include <common>
attribute vec4 aB;attribute vec4 aI;attribute vec4 aC;attribute vec4 aA;attribute float aS;
varying vec4 vB;varying vec4 vI;varying vec3 vC;varying vec3 vA;varying vec3 vW;varying vec3 vNw;varying vec3 vS;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vB=aB;vI=aI;vC=aC.rgb*aC.rgb;vA=aA.rgb*aA.rgb;vS=vec3(aS,aC.a*255.,aA.a*255.);vW=(modelMatrix*vec4(position,1.)).xyz;vNw=mat3(modelMatrix)*normal;`),C.fragmentShader=C.fragmentShader.replace("#include <common>",`#include <common>
`+Ft+Ne).replace("#include <map_fragment>","diffuseColor.rgb=facade();").replace("#include <roughnessmap_fragment>","float roughnessFactor=gR;").replace("#include <metalnessmap_fragment>","float metalnessFactor=gM;").replace("#include <normal_fragment_maps>",`{vec3 nW=normalize(vNw);vec3 tW=abs(nW.y)>.98?vec3(1.,0.,0.):normalize(vec3(-nW.z,0.,nW.x));vec3 bW=normalize(cross(tW,nW));if(bW.y<0.)bW=-bW;
vec3 pW=normalize(nW*max(gTn.z,.2)+(tW*gTn.x+bW*gTn.y)*.75*gNs+tW*gPn.x+bW*gPn.y);normal=normalize((viewMatrix*vec4(pW,0.)).xyz);}`).replace("#include <emissivemap_fragment>","totalEmissiveRadiance+=gE;").replace("#include <lights_fragment_end>",re).replace("#include <lights_physical_fragment>",`#include <lights_physical_fragment>
material.specularColor=mix(material.specularColor,vec3(.15,.16,.17),gG);`)},P}const Be=`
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
`;function Ie(w){const h=new Ut({side:Gt});return h.customProgramCacheKey=()=>"bld-detail-4",h.onBeforeCompile=d=>{Object.assign(d.uniforms,Xt(w)),d.vertexShader=d.vertexShader.replace("#include <common>",`#include <common>
attribute vec4 aK;attribute vec4 aR;attribute vec4 aC;varying vec4 vK;varying vec3 vR;varying vec3 vC;varying vec3 vW;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vK=aK;vR=aR.xyz;vC=aC.rgb*aC.rgb;vW=(modelMatrix*vec4(position,1.)).xyz;`),d.fragmentShader=d.fragmentShader.replace("#include <common>",`#include <common>
`+Ft+Be).replace("#include <map_fragment>","diffuseColor.rgb=det();diffuseColor.rgb*=1.-.16*uWet;").replace("#include <roughnessmap_fragment>","float roughnessFactor=gR;").replace("#include <metalnessmap_fragment>","float metalnessFactor=gM;").replace("#include <normal_fragment_maps>","if(gG>.01&&abs(gPn.x)+abs(gPn.y)>0.){vec3 nW=inverseTransformDirection(normal,viewMatrix);vec3 tW=normalize(vec3(-nW.z,1e-4,nW.x));normal=normalize((viewMatrix*vec4(nW+tW*gPn.x+vec3(0.,gPn.y,0.),0.)).xyz);}").replace("#include <emissivemap_fragment>","totalEmissiveRadiance+=gE;").replace("#include <lights_fragment_end>",re).replace("#include <lights_physical_fragment>",`#include <lights_physical_fragment>
material.specularColor=mix(material.specularColor,vec3(.15,.16,.17),gG);`)},h}function Re(w){const h=new Ut({vertexColors:!0,roughness:.9,polygonOffset:!0,polygonOffsetFactor:2,polygonOffsetUnits:6});return h.customProgramCacheKey=()=>"bld-far-2",h.onBeforeCompile=d=>{Object.assign(d.uniforms,Xt(w)),d.vertexShader=d.vertexShader.replace("#include <common>",`#include <common>
attribute vec2 aU;varying vec2 vU;varying vec3 vP;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vU=aU;vP=position;`),d.fragmentShader=d.fragmentShader.replace("#include <common>",`#include <common>
varying vec2 vU;varying vec3 vP;vec3 fE=vec3(0.);
`+Ft).replace("#include <color_fragment>",`#include <color_fragment>
if(vU.y>-50.){vec2 w=fwidth(vU);float k=smoothstep(.5,1.6,max(w.x,w.y));vec2 cl=vec2(floor(vU.x/3.1),floor(vU.y/3.)),q=vec2(fract(vU.x/3.1),fract(vU.y/3.));
float bal=step(.55,h1(vec2(cl.x,floor(vColor.r*311.))));vec2 hx=mix(vec2(.28,.72),vec2(.04,.96),bal);
float m=step(hx.x,q.x)*step(q.x,hx.y)*step(.36,q.y)*step(q.y,.8);float slab=bal*step(q.y,.10);
diffuseColor.rgb*=1.-mix(m*mix(.72,.5,bal)+slab*.35,.26,k);
float hh=h1(cl+floor(vP.xz*.02)*3.1),on=step(hh,.34);
fE=uNight*mix(m*on*(.4+3.*hh),.05,k)*mix(vec3(1.,.58,.26),vec3(1.,.82,.58),fract(hh*37.));}`).replace("#include <emissivemap_fragment>","totalEmissiveRadiance+=fE;")},h}const _t=52,Rt=21,ie=3,Ee=(w,h)=>{const d=((w+h)%_t+_t)%_t;return d<Rt?"green":d<Rt+ie?"amber":d>_t-2?"redamber":"red"};function De(w){const{scene:h,H:d,data:P}=w,C=w.uniforms,R=C.uWet||{value:0},L=C.uRain||{value:0},V=new ve;V.visible=!1,h.add(V);const ct=(it,Z)=>w.roadDist?w.roadDist(it,Z):{d:9,r:null};let ot=!1,tt=1e9,vt=1e9;const _=[],et=(it,Z,H,mt)=>{const Q=Z.map(([j,U])=>[it.attributes[j],U.slice(),it.attributes[j].itemSize]);for(const j of Q)j[0].setUsage(ze);const nt=Q[0];_.push(j=>{let U=0;for(let lt=0;lt<H;lt++){const ft=nt[2],ut=nt[1][lt*ft]-j.x,gt=nt[1][lt*ft+2]-j.z;if(!(ut*ut+gt*gt>mt*mt)){for(const[yt,Mt,wt]of Q)for(let y=0;y<wt;y++)yt.array[U*wt+y]=Mt[lt*wt+y];U++}}it.instanceCount=U;for(const[lt,,ft]of Q)lt.clearUpdateRanges(),lt.addUpdateRange(0,U*ft),lt.needsUpdate=!0})};function dt(it,Z){const H=it.length+Z.length;if(!H)return;const mt=new he(1,1,4,4).rotateX(-Math.PI/2),Q=new te;Q.index=mt.index,Q.setAttribute("position",mt.attributes.position);const nt=new Float32Array(H*4),j=new Float32Array(H*4),U=new Float32Array(H*4),lt=new Float32Array(H*4),ft=new It,ut=new It("#ffc890"),gt=new It("#ffe2b8"),yt=(y,Y,E,F,at,st,rt,J,G)=>{const f=d(Y,E);nt.set([Y,f,E,G],y*4),j.set([F,at,st,rt],y*4);const b=(I,O)=>{const X=I*F*.5,t=O*at*.5;return d(Y+X*st+t*rt,E-X*rt+t*st)-f};U.set([b(-1,-1),b(1,-1),b(-1,1),b(1,1)],y*4),lt.set([J.r,J.g,J.b,(Math.sin(Y*12.9+E*78.2)*43758.5%1+1)%1],y*4)};it.forEach((y,Y)=>yt(Y,y.x,y.z,31,31,1,0,y.warm>.6?gt:ut,0)),Z.forEach((y,Y)=>{const E=Math.abs(Math.sin(y.x*3.7+y.z*9.1));ft.set(y.bg||"#fff").lerp(E<.5?gt:new It("#e8f3ff"),.72),yt(it.length+Y,y.x+y.nx*3.6,y.z+y.nz*3.6,y.w*1.25,7.2,y.nz,y.nx,ft,1)});for(const[y,Y]of[["aP",nt],["aS",j],["aH",U],["aC",lt]])Q.setAttribute(y,new Et(Y,4));et(Q,[["aP",nt],["aS",j],["aH",U],["aC",lt]],H,380);const Mt=new ee({uniforms:{uNight:C.uNight,uWet:R},transparent:!0,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-4,polygonOffsetUnits:-10,blending:de,blendEquation:xe,blendSrc:pe,blendDst:Kt,blendSrcAlpha:me,blendDstAlpha:Kt,...Z.length?{blendSrc:Kt}:{},vertexShader:`attribute vec4 aP;attribute vec4 aS;attribute vec4 aH;attribute vec4 aC;varying vec2 vQ;varying vec4 vC;varying float vT;
void main(){vec2 q=position.xz*2.;vQ=q;vC=aC;vT=aP.w;vec2 l=position.xz*aS.xy;vec2 w=vec2(l.x*aS.z+l.y*aS.w,-l.x*aS.w+l.y*aS.z);
vec2 e=q*.5+.5;float h=mix(mix(aH.x,aH.y,e.x),mix(aH.z,aH.w,e.x),e.y);h-=dot(aH,vec4(.25))*(1.-q.x*q.x)*(1.-q.y*q.y);
vec4 p=viewMatrix*vec4(aP.x+w.x,aP.y+h+(vT>.5?.05:.17),aP.z+w.y,1.);gl_Position=projectionMatrix*p;
float bias=vT>.5?.02+.014*length(p.xyz):.25+.055*length(p.xyz);vec4 pb=projectionMatrix*(p+vec4(0.,0.,min(bias,-p.z*.5),0.));if(p.z<-.4)gl_Position.z=pb.z/pb.w*gl_Position.w;if(-p.z>420.||(vT>.5&&-p.z>240.))gl_Position=vec4(2.,2.,2.,1.);}`,fragmentShader:`varying vec2 vQ;varying vec4 vC;varying float vT;uniform float uNight;uniform float uWet;
void main(){float k;if(vT<.5){float d=length(vQ);k=pow(max(0.,1.-d),1.7)*10.*(1.-.35*smoothstep(.22,.0,d));}
else{float x=abs(vQ.x),y=vQ.y*.5+.5;float bars=.72+.28*smoothstep(.02,.07,abs(fract(vQ.x*1.5+.25)-.5));k=smoothstep(1.,.45+.25*y,x)*exp(-y*2.5)*smoothstep(1.,.6,y)*.17*mix(bars,1.,y)*(vC.a<.16?.12:.55+.7*vC.a);}
gl_FragColor=vec4(vC.rgb*k*uNight*(1.+.35*uWet),1.);}`}),wt=new Lt(Q,Mt);wt.frustumCulled=!1,wt.renderOrder=1,wt.name="night-pools",V.add(wt)}function Ct(it){if(!it.length)return;const Z=new Bt(.06,1,1,14,4,!0).translate(0,-.5,0),H=new te;H.index=Z.index,H.setAttribute("position",Z.attributes.position),H.setAttribute("normal",Z.attributes.normal);const mt=new Float32Array(it.length*4),Q=new Float32Array(it.length);it.forEach((U,lt)=>{mt.set([U.x,U.y-.06,U.z,U.y-U.g],lt*4),Q[lt]=U.warm}),H.setAttribute("aL",new Et(mt,4)),H.setAttribute("aW",new Et(Q,1)),et(H,[["aL",mt],["aW",Q]],it.length,280);const nt=new ee({uniforms:{uNight:C.uNight,uWet:R,uRain:L},transparent:!0,depthWrite:!1,side:Gt,blending:ue,vertexShader:"attribute vec4 aL;attribute float aW;varying float vH,vD,vW;varying vec3 vN,vV;void main(){vH=-position.y;vW=aW;vec3 p=vec3(position.x*aL.w*.52,position.y*aL.w,position.z*aL.w*.52)+aL.xyz;vec4 v=viewMatrix*vec4(p,1.);vD=length(v.xyz);vV=-v.xyz;vN=mat3(viewMatrix)*normal;gl_Position=projectionMatrix*v;if(vD>300.)gl_Position=vec4(2.,2.,2.,1.);}",fragmentShader:"varying float vH,vD,vW;varying vec3 vN,vV;uniform float uNight,uWet,uRain;void main(){float e=abs(dot(normalize(vN),normalize(vV)));float a=pow(e,2.4)*(pow(1.-vH,2.4)*.17+.012*(1.-vH));a*=smoothstep(5.,24.,vD)*(1.-smoothstep(190.,290.,vD))*uNight*(1.+1.8*uRain+.5*uWet);gl_FragColor=vec4(mix(vec3(1.,.66,.34),vec3(1.,.86,.64),step(.6,vW))*a,1.);}"}),j=new Lt(H,nt);j.frustumCulled=!1,j.renderOrder=6,j.name="lamp-cones",V.add(j)}function ht(){const it=P.roads.filter(f=>/^(primary|secondary|tertiary|trunk)$/.test(f.k)),Z=new Map,H=[];for(const f of it)f.p.forEach((b,I)=>{const O=Math.round(b[0])+"_"+Math.round(b[1]);let X=Z.get(O);X||Z.set(O,X={x:b[0],z:b[1],n:0,w:0}),X.n+=(I?1:0)+(I<f.p.length-1?1:0),X.w+=f.k==="tertiary"?1:2});const mt=[...Z.values()].filter(f=>f.n>2).sort((f,b)=>b.w-f.w);for(const f of mt){const b=H.find(I=>Math.hypot(I.x-f.x,I.z-f.z)<34);b?(b.m.push(f),b.x=b.m.reduce((I,O)=>I+O.x,0)/b.m.length,b.z=b.m.reduce((I,O)=>I+O.z,0)/b.m.length,b.w+=f.w):H.push({x:f.x,z:f.z,m:[f],w:f.w})}const Q=[];if(H.sort((f,b)=>b.w-f.w).filter(f=>Math.hypot(f.x,f.z)<900).slice(0,14).forEach((f,b)=>{const I=Math.min(34,Math.max(...f.m.map(O=>Math.hypot(O.x-f.x,O.z-f.z))))+11;for(const O of it)for(let X=0;X<O.p.length-1;X++)for(const t of O.o===1?[1]:[1,-1]){const e=t>0?O.p[X]:O.p[X+1],m=t>0?O.p[X+1]:O.p[X],i=Math.hypot(e[0]-f.x,e[1]-f.z),n=Math.hypot(m[0]-f.x,m[1]-f.z);if(!(i>=I&&n<I))continue;let c=0,p=1;for(let s=0;s<14;s++){const u=(c+p)/2;Math.hypot(e[0]+(m[0]-e[0])*u-f.x,e[1]+(m[1]-e[1])*u-f.z)>=I?c=u:p=u}const g=e[0]+(m[0]-e[0])*c,z=e[1]+(m[1]-e[1])*c,r=Math.hypot(m[0]-e[0],m[1]-e[1])||1,M=(m[0]-e[0])/r,N=(m[1]-e[1])/r;if((f.x-g)*M+(f.z-z)*N<I*.55)continue;const l=O.w/2+.7,x=g-N*l,o=z+M*l;if(w.buildingAt?.(x,o)||ct(x,o).d<.15||Q.some(s=>Math.hypot(s.x-x,s.z-o)<7))continue;const a=Math.abs(M)>Math.abs(N)?1:0;Q.push({x,z:o,dx:M,dz:N,w:O.w,ph:b*7.3+a*_t/2,stop:[g,z]})}}),!Q.length)return Q;const nt=[],j=[],U=[],lt=[],ft=[],ut=f=>{const b=new It(f);return[b.r,b.g,b.b]},gt=(f,b,I)=>{const O=nt.length/3,X=f.attributes.position,t=f.attributes.normal;for(let e=0;e<X.count;e++)nt.push(X.getX(e),X.getY(e),X.getZ(e)),j.push(t.getX(e),t.getY(e),t.getZ(e)),U.push(...b),lt.push(I);for(let e=0;e<f.index.count;e++)ft.push(O+f.index.getX(e));f.dispose()},yt=ut("#9da3a4"),Mt=ut("#121416"),wt=ut("#d8a91c"),y=(f,b,I,O,X,t,e)=>gt(new ke(f,b,I).translate(O,X,t),e,-1),Y=(f,b,I,O)=>{y(.34,1.02,.22,f,b,I,Mt),O&&y(.62,1.3,.03,f,b,I-.1,Mt),[.32,0,-.32].forEach((X,t)=>{gt(new Me(.118,18).translate(f,b+X,I+.125),[.02,.02,.02],t),gt(new Bt(.14,.14,.17,12,1,!0,Math.PI*.5,Math.PI).rotateX(Math.PI/2).translate(f,b+X,I+.19),Mt,-1)})};gt(new Bt(.07,.11,6,10).translate(0,3,0),yt,-1),gt(new Bt(.17,.19,.5,10).translate(0,.25,0),ut("#77736c"),-1),gt(new Bt(.045,.065,4.4,8).rotateZ(Math.PI/2-.05).translate(-2.15,5.9,0),yt,-1);for(const f of[.75,1.15])gt(new Bt(.112,.112,.2,10).translate(0,f,0),wt,-1);Y(0,2.75,.2,0),Y(-3.9,5.45,.16,1),y(.22,.3,.16,.02,1.2,.14,wt);const E=new Yt;E.setAttribute("position",new Nt(nt,3)),E.setAttribute("normal",new Nt(j,3)),E.setAttribute("color",new Nt(U,3)),E.setAttribute("aL",new Nt(lt,1)),E.setIndex(ft),E.setAttribute("aPh",new Et(new Float32Array(Q.map(f=>f.ph)),1));const F=new Ut({vertexColors:!0,roughness:.5,metalness:.25,side:Gt});F.customProgramCacheKey=()=>"traffic-1",F.onBeforeCompile=f=>{f.uniforms.uTime=C.uTime,f.uniforms.uNight=C.uNight,f.vertexShader=f.vertexShader.replace("#include <common>",`#include <common>
attribute float aL;attribute float aPh;varying float vL;varying float vPh;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vL=aL;vPh=aPh;`),f.fragmentShader=f.fragmentShader.replace("#include <common>",`#include <common>
uniform float uTime,uNight;varying float vL,vPh;`).replace("#include <emissivemap_fragment>",`if(vL>-.5){float k=mod(uTime+vPh,${_t}.);float G=step(k,${Rt}.),Y=step(${Rt}.,k)*step(k,${Rt+ie}.),RA=step(${_t-2}.,k);
float on=vL<.5?1.-G-Y:(vL<1.5?max(Y,RA):G);vec3 c=vL<.5?vec3(1.,.045,.02):(vL<1.5?vec3(1.,.48,.03):vec3(.03,1.,.42));totalEmissiveRadiance+=c*mix(.03,mix(1.5,9.,uNight),on);}`)};const at=new ge(E,F,Q.length),st=new ye,rt=new we,J=new $t(0,1,0),G=new $t(1,1,1);return Q.forEach((f,b)=>{at.setMatrixAt(b,st.compose(new $t(f.x,d(f.x,f.z)+.05,f.z),rt.setFromAxisAngle(J,Math.atan2(-f.dx,-f.dz)),G)),f.state=()=>Ee(C.uTime.value,f.ph);try{w.addCollider?.({x:f.x,z:f.z,r:.16})}catch{}}),at.computeBoundingSphere(),at.name="traffic-lights",at.receiveShadow=!0,h.add(at),Q}function Ot(){const it=P.roads.filter(y=>/Seyit Harun Bul/.test(y.n||"")&&y.o===1&&y.p.length>1),Z=[],H=[],mt=[],Q=[];let nt=0;const j=(y,Y,E,F,at,st)=>{const rt=Z.length/3;for(const J of[y,Y,E,F])Z.push(...J),H.push(...at),mt.push(st);Q.push(rt,rt+1,rt+2,rt,rt+2,rt+3)},U=(y,Y,E,F,at,st)=>{const rt=Z.length/3;for(const[J,G,f]of[[F,0,0],[-F,0,0],[0,F*1.3,0],[0,-F*1.3,0],[0,0,F],[0,0,-F]])Z.push(y+J,Y+G,E+f),H.push(...at),mt.push(st);for(const J of[[0,2,4],[4,2,1],[1,2,5],[5,2,0],[4,3,0],[1,3,4],[5,3,1],[0,3,5]])Q.push(rt+J[0],rt+J[1],rt+J[2])},lt=[1,.62,.26],ft=[[1,.62,.26],[1,.06,.04],[1,.62,.26],[.05,.8,.25],[1,.62,.26],[.06,.3,1]],ut=[.02,.02,.022],gt=y=>{let Y=null;for(const E of it)for(let F=0;F<E.p.length-1;F++){const at=E.p[F],st=E.p[F+1];if((at[1]-y)*(st[1]-y)>0||at[1]===st[1])continue;const rt=(y-at[1])/(st[1]-at[1]),J=at[0]+(st[0]-at[0])*rt;Y?(J<Y[0]&&(Y[0]=J,Y[2]=E.w),J>Y[1]&&(Y[1]=J,Y[3]=E.w)):Y=[J,J,E.w,E.w]}return Y};for(let y=-172;y<=-76;y+=12){const Y=gt(y);if(!Y)continue;let E=Y[0]-Y[2]/2-.8,F=Y[1]+Y[3]/2+.8;if(F-E<9||F-E>46)continue;for(let G=0;G<8&&ct(E,y).d<.3;G++)E-=.5;for(let G=0;G<8&&ct(F,y).d<.3;G++)F+=.5;if(w.buildingAt?.(E,y)||w.buildingAt?.(F,y))continue;const at=Math.max(d(E,y),d(F,y))+7.4,st=F-E,rt=Math.round(st/.42),J=G=>at-1.15*4*G*(1-G);for(const G of[E,F]){const f=d(G,y),b=.055;for(let I=0;I<4;I++){const O=I*1.5708,X=O+1.5708;j([G+Math.cos(O)*b,f,y+Math.sin(O)*b],[G+Math.cos(X)*b,f,y+Math.sin(X)*b],[G+Math.cos(X)*b,at+.2,y+Math.sin(X)*b],[G+Math.cos(O)*b,at+.2,y+Math.sin(O)*b],[.1,.105,.11],-1)}try{w.addCollider?.({x:G,z:y,r:.1})}catch{}}for(let G=0;G<rt;G++){const f=G/rt,b=(G+1)/rt;if(j([E+st*f,J(f),y],[E+st*b,J(b),y],[E+st*b,J(b)+.022,y],[E+st*f,J(f)+.022,y],ut,-1),U(E+st*f,J(f)-.07,y,.05,ft[(G+nt)%6],G+nt*7),G%3===1)for(let I=1;I<2+(G*7+nt*3)%4;I++)U(E+st*f,J(f)-.07-I*.24,y,.032,lt,200+G*3+I)}if(nt%2===0){const G=(E+F)/2,f=J(.5)-1.25;for(let b=0;b<26;b++){const I=.62+b/25*5.04;U(G-.2+Math.cos(I)*.78,f+Math.sin(I)*.78,y,.042,[1,.05,.03],500+b)}for(let b=0;b<18;b++){const I=.85+b/17*4.58;U(G+.02+Math.cos(I)*.58,f+Math.sin(I)*.58,y,.036,[1,.05,.03],540+b)}for(let b=0;b<10;b++){const I=b*.6283+.314,O=b&1?.13:.3;U(G+.78+Math.cos(I)*O,f+Math.sin(I)*O,y,.042,[1,.9,.75],570)}}nt++}if(!Z.length)return 0;const yt=new Yt;yt.setAttribute("position",new Nt(Z,3)),yt.setAttribute("color",new Nt(H,3)),yt.setAttribute("aT",new Nt(mt,1)),yt.setIndex(Q);const Mt=new be({vertexColors:!0,side:Gt});Mt.customProgramCacheKey=()=>"festive-1",Mt.onBeforeCompile=y=>{y.uniforms.uTime=C.uTime,y.uniforms.uNight=C.uNight,y.vertexShader=y.vertexShader.replace("#include <common>",`#include <common>
attribute float aT;varying float vT;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vT=aT;`),y.fragmentShader=y.fragmentShader.replace("#include <common>",`#include <common>
uniform float uTime,uNight;varying float vT;`).replace("#include <color_fragment>",`#include <color_fragment>
float fb=step(-.5,vT);float tw=.72+.28*sin(uTime*2.2+vT*1.9);diffuseColor.rgb*=mix(1.,mix(.55,9.*tw,uNight),fb);`)};const wt=new Lt(yt,Mt);return wt.name="festive",h.add(wt),nt}return{update(it,Z){if(!ot&&w.signs&&w.signs.lamps){ot=!0;const H=w.signs,mt=performance.now();for(const[Q,nt]of[["pools",()=>dt(H.lamps,[])],["spill",()=>dt([],H.shops.filter(j=>Math.hypot(j.x,j.z)<1500))],["cones",()=>Ct(H.lamps)],["signals",()=>{H.traffic=ht()}],["festive",()=>{H.festive=Ot()}]])try{nt()}catch(j){console.warn("night "+Q,j.stack||j)}console.log(`[stat] night: ${H.lamps.length} lamps, ${H.shops.length} shops, ${(H.traffic||[]).length} signals, ${H.festive} light strings, ${Math.round(performance.now()-mt)} ms`)}if(V.visible=C.uNight.value>.02,V.visible&&Z&&Math.hypot(Z.x-tt,Z.z-vt)>30){tt=Z.x,vt=Z.z;for(const H of _)H(Z)}}}}const T=w=>{const h=new It(w),d=h.r*.3+h.g*.59+h.b*.11,P=.7;return[d+(h.r-d)*P,d+(h.g-d)*P,d+(h.b-d)*P]},Dt=[["#e6dac0","#7a4a38","#d9c7a4"],["#d8b9a0","#6b3a34","#e6d6c2"],["#c9a19b","#6b3034","#6b3034"],["#c9c8c4","#4a4d52","#dedcd6"],["#e8e5dc","#7c2f36","#e8e5dc"],["#dcb963","#a5603a","#eadfc4"],["#e2c9a6","#a8583a","#a8583a"],["#b9bbb8","#c06a34","#c06a34"],["#dccfb9","#5b4a42","#cbb795"],["#d99f86","#efe4d2","#efe4d2"],["#cfd3cc","#6e8a80","#e6e7e1"],["#e9ddc9","#c8963e","#dcae58"],["#c4b49c","#54403a","#e4dac8"],["#e4e2de","#3f4349","#3f4349"],["#dfc6b6","#8d5348","#f0e6da"]],ne=["#e4dac6","#d9cdb2","#d6c3a5","#e6e2d8","#cfc9bc","#d8b79a","#c7d0c4","#c9d3d8","#e2cf9e","#d3a98f","#dcd3c6","#bdb5a6","#e0c7b5"].map(T),Ge=[[-2,51,"#c9a09b","#6a2e33","#6a2e33"],[0,71,"#c9a09b","#6a2e33","#6a2e33"],[50,-16,"#ece0c4","#e6d3a6","#dfae37"],[57,-38,"#e9e7e2","#3b3e44","#6f2431"],[57,-59,"#dcc9ab","#8a4b36","#ece2cf"],[57,-80,"#d5a58f","#6d3b36","#e9dccb"],[-34,-59,"#b7b9b8","#54585d","#d6d6d2"],[-35,-42,"#dfd0b2","#84543f","#cdb68e"],[-37,-25,"#bfc0be","#c66a33","#c66a33"],[-35,-7,"#e0bd62","#b9823a","#efe3c6"],[-36,10,"#e3d8c6","#7a4038","#cdbba0"],[-35,-79,"#d9b7a2","#6b3a34","#eadfce"],[-18,93,"#e6dcc6","#7c4a3a","#d8c6a4"],[8,92,"#c8c9c6","#4b4f55","#e2e1dc"],[62,35,"#e4d3b5","#a4553a","#a4553a"],[70,59,"#cfcfca","#54585e","#e4e3de"],[72,16,"#d8a892","#6d3238","#ecdfce"],[63,83,"#e2c582","#9a5f3b","#efe5cd"]],A=(w,h=0)=>{let d=Math.imul(w|0,374761393)+Math.imul(h|0,668265263)|0;return d=Math.imul(d^d>>>13,1274126177),((d^d>>>16)>>>0)/4294967296},se=[T("#9c6249"),T("#8d5541"),T("#a6735a"),T("#7f5546")],Le=[T("#4a3128"),T("#54382c"),T("#3e3432"),T("#5a4a42")],Ve=T("#6d6e70"),Vt=[3,Float32Array],Qt=[4,Float32Array],Zt=[4,Int8Array],Ht=[4,Uint8Array],Tt=w=>Math.sqrt(w<0?0:w>1?1:w)*255;class jt{constructor(h,d){this.spec=h,this.key=d,this.s=Se(d,()=>{const P={i:new ce(Uint32Array,6e4)};for(const C in h)P[C]=new ce(h[C][1],h[C][0]*2e4);return P}),this.a=this.s,this.i=this.s.i,this.n=0}mesh(h){if(!this.n)return ae(this.key,this.s),null;const d=new Yt,P=this.spec;for(const R in P)d.setAttribute(R,new qe(this.a[R].out(),P[R][0],P[R][1]!==Float32Array));d.setIndex(Pe(this.i,this.n)),Te(d),ae(this.key,this.s);const C=new Lt(d,h);return C.castShadow=C.receiveShadow=!0,C.userData.sh=1,C.matrixAutoUpdate=!1,C}}const Jt=(w,h,d,P)=>{const C=h[0]-w[0],R=h[1]-w[1],L=h[2]-w[2],V=d[0]-w[0],ct=d[1]-w[1],ot=d[2]-w[2];return(R*ot-L*ct)*P[0]+(L*V-C*ot)*P[1]+(C*ct-R*V)*P[2]<0},le=(w,h,d)=>{const P=h[0]-w[0],C=h[1]-w[1],R=h[2]-w[2],L=d[0]-w[0],V=d[1]-w[1],ct=d[2]-w[2],ot=[C*ct-R*V,R*L-P*ct,P*V-C*L],tt=Math.hypot(...ot)||1;return[ot[0]/tt,ot[1]/tt,ot[2]/tt]};class He extends jt{constructor(){super({position:Vt,normal:Zt,aB:Qt,aI:Qt,aC:Ht,aA:Ht,aS:[1,Float32Array]},"wall"),this.fin=0,this.cls=0}poly(h,d,P,C,R,L,V,ct,ot,tt,vt,_){const et=this.a,dt=this.n;for(let ht=0;ht<h.length;ht++)et.position.push(h[ht][0],h[ht][1],h[ht][2]),et.normal.push(d[0]*127,d[1]*127,d[2]*127,0),et.aB.push(P[ht][0],P[ht][1],C,R),et.aI.push(L,V,ct,ot),et.aC.push(Tt(tt[0]),Tt(tt[1]),Tt(tt[2]),this.fin),et.aA.push(Tt(vt[0]),Tt(vt[1]),Tt(vt[2]),this.cls),et.aS.push(_);const Ct=Jt(h[0],h[1],h[2],d);for(let ht=1;ht<h.length-1;ht++)Ct?this.i.push(dt,dt+ht+1,dt+ht):this.i.push(dt,dt+ht,dt+ht+1);this.n+=h.length}up(h,d,P,C){let R=le(h[0],h[1],h[2]);R[1]<0&&(R=[-R[0],-R[1],-R[2]]),this.poly(h,R,d,1,P,0,3,0,1,C,C,0)}}class Ue extends jt{constructor(){super({position:Vt,normal:Zt,aC:Ht,aK:Qt,aR:Ht},"det"),this.gy=0}quad(h,d,P,C=.85,R=0,L=0,V=null,ct=0){const ot=this.a,tt=this.n;for(let _=0;_<h.length;_++)ot.position.push(h[_][0],h[_][1],h[_][2]),ot.normal.push(d[0]*127,d[1]*127,d[2]*127,0),ot.aC.push(Tt(P[0]),Tt(P[1]),Tt(P[2]),255),V?ot.aK.push(V[_][0],V[_][1],L,ct):ot.aK.push(0,0,L,ct),ot.aR.push(C*255,R*255,Math.max(0,Math.min(255,(h[_][1]-this.gy)*6.375)),0);const vt=Jt(h[0],h[1],h[2],d);for(let _=1;_<h.length-1;_++)vt?this.i.push(tt,tt+_+1,tt+_):this.i.push(tt,tt+_,tt+_+1);this.n+=h.length}box(h,d,P,C,R,L,V,ct,ot="flrtb",tt=.85,vt=0){const _=(et,dt,Ct)=>[h.x+h.tx*et+h.nx*Ct,dt,h.z+h.tz*et+h.nz*Ct];for(const et of ot)et==="f"?this.quad([_(d,C,V),_(P,C,V),_(P,R,V),_(d,R,V)],[h.nx,0,h.nz],ct,tt,vt):et==="k"?this.quad([_(d,C,L),_(P,C,L),_(P,R,L),_(d,R,L)],[-h.nx,0,-h.nz],ct,tt,vt):et==="l"?this.quad([_(d,C,L),_(d,C,V),_(d,R,V),_(d,R,L)],[-h.tx,0,-h.tz],ct,tt,vt):et==="r"?this.quad([_(P,C,L),_(P,C,V),_(P,R,V),_(P,R,L)],[h.tx,0,h.tz],ct,tt,vt):et==="t"?this.quad([_(d,R,L),_(P,R,L),_(P,R,V),_(d,R,V)],[0,1,0],ct,tt,vt):this.quad([_(d,C,L),_(P,C,L),_(P,C,V),_(d,C,V)],[0,-1,0],ct,tt,vt)}pane(h,d,P,C,R,L,V,ct,ot,tt,vt=.4,_=0){const et=(dt,Ct)=>[h.x+h.tx*dt+h.nx*L,Ct,h.z+h.tz*dt+h.nz*L];this.quad([et(d,C),et(P,C),et(P,R),et(d,R)],[h.nx,0,h.nz],V,vt,_,ct,ot,tt)}}function $e(w){const{scene:h,data:d}=w,P=d.buildings.filter(t=>t&&t.lm!==1&&t.p&&t.p.length>2),C=(t,e)=>{try{return w.buildingAt?w.buildingAt(t,e):null}catch{return null}},R=(t,e)=>{try{return w.roadDist?w.roadDist(t,e).d:99}catch{return 99}};P.forEach((t,e)=>{if(t.id==null&&(t.id=e),t.cx==null){let m=0,i=0;for(const n of t.p)m+=n[0],i+=n[1];t.cx=m/t.p.length,t.cz=i/t.p.length}t.y==null&&(t.y=Math.min(...t.p.map(m=>w.H(m[0],m[1])))),t.gh||(t.gh=3),t.h||(t.h=t.gh+(t.f-1)*3)});const L=new Map,V=new Map,ct=(t,e)=>Math.floor(t/40)+","+Math.floor(e/40);for(const t of Ge){let e=null,m=9;for(const i of P){const n=Math.hypot(i.cx-t[0],i.cz-t[1]);n<m&&!L.has(i.id)&&(m=n,e=i)}e&&L.set(e.id,{wall:T(t[2]),acc:T(t[3]),par:T(t[4]),pi:-1,special:!0})}for(const t of P){const e=A(t.id,1),m=.92+.14*A(t.id,2);if(!L.has(t.id))if(t.k==="apt"||t.k==="shop"){const p=new Set,g=Math.floor(t.cx/40),z=Math.floor(t.cz/40);for(let l=-1;l<2;l++)for(let x=-1;x<2;x++)for(const o of V.get(g+l+","+(z+x))||[])Math.hypot(o.cx-t.cx,o.cz-t.cz)<42&&p.add(o.pi);let r=Math.floor(e*Dt.length);for(let l=0;l<Dt.length&&p.has(r);l++)r=(r+4)%Dt.length;const M=Dt[r];L.set(t.id,{wall:T(M[0]).map(l=>l*m),acc:T(M[1]),par:T(M[2]),pi:r});const N=ct(t.cx,t.cz);V.has(N)||V.set(N,[]),V.get(N).push({cx:t.cx,cz:t.cz,pi:r})}else{let p=ne[Math.floor(e*ne.length)].map(z=>z*m);t.k==="shed"&&(p=e<.5?T("#a9a196"):T("#b8a58d")),t.k==="industrial"&&(p=[T("#b9bfc2"),T("#d5d4cd"),T("#8fa3b0"),T("#c9bfa8")][Math.floor(e*4)]),t.k==="mosque"&&(p=T("#d9d0bd")),(t.k==="school"||t.k==="public")&&(p=e<.5?T("#e3d3b0"):T("#d9b39a"));const g=t.k==="school"||t.k==="public"?T("#8a4a3a"):p.map(z=>z*.82);L.set(t.id,{wall:p,acc:g,par:A(t.id,5)<.5?p:T("#e6e2d8")})}const i=L.get(t.id),n=A(t.id,61),c=t.k==="apt"||t.k==="shop"||t.k==="public"||t.k==="school";i.sd=e,i.cls=c?0:t.k==="house"||t.k==="shed"?1:2,i.fin=c?n<.24?0:n<.48?1:n<.64?2:n<.78?3:4:t.k==="house"&&n>.55?1:0}const ot=new Map;function tt(t){let e=ot.get(t.id);if(e)return e;const m=L.get(t.id),i=t.p,n=i.length,c=new Set(t.se||[]),p=[],g=t.k==="apt"||t.k==="shop";for(let z=0;z<n;z++){const r=i[z],M=i[(z+1)%n],N=M[0]-r[0],l=M[1]-r[1],x=Math.hypot(N,l);if(x<.05)continue;const o=N/x,a=l/x,s=a,u=-o,k=(r[0]+M[0])/2,v=(r[1]+M[1])/2,q=C(k+s*.8,v+u*.8),B=!!(q&&q!==t&&q.id!==t.id),D=Math.max(1,Math.round(x/3.1)),W=x/D,S=[],K=[],$={i:z,a:r,c:M,tx:o,tz:a,nx:s,nz:u,len:x,n:D,bw:W,up:S,gnd:K,party:B,shop:c.has(z),other:q},pt=$.shop||!B&&R(k+s*5,v+u*5)<6;$.front=pt;const xt=A(t.id,40+z),bt=A(t.id,7)<.6?2:1,zt=bt+1+(A(t.id,8)<.5?1:0),St=Math.floor(A(t.id,9)*zt),kt=g&&x>6.5&&(pt||xt<.62);for(let Wt=0;Wt<D;Wt++){const fe=Math.min(Wt,D-1-Wt),At=A(t.id*31+z,Wt+60);let qt=1,Pt=1;W<1.7?qt=Pt=W<1.2?0:5:t.k==="industrial"?(qt=7,Pt=7):t.k==="shed"?(qt=0,Pt=At<.25?5:At<.4?8:0):g?(kt?qt=(fe+St)%zt<bt&&(D<3||Wt>0||bt===2)?2:1:qt=At<.16?5:At<.3?0:1,!kt&&D>2&&Wt===D>>1&&xt>.7&&(qt=3),Pt=At<.6?1:At<.75?5:0):t.k==="house"&&(qt=At<.6?1:At<.72?5:At<.84&&pt?2:0,Pt=At<.55?1:At<.68?5:0,pt&&Wt===Math.floor(xt*D)&&(Pt=8)),B?(qt=g||A(t.id,77)<.45?0:6,Pt=qt):t.k==="house"&&!pt&&A(t.id,78)<.14&&(qt=qt===0?6:qt),$.shop&&(Pt=4),S.push(qt),K.push(Pt)}p.push($)}return e={edges:p,st:m,apt:g,roof:vt(t,p)},ot.set(t.id,e),e}function vt(t,e){let m=e[0];for(const bt of e)bt.len>m.len&&(m=bt);if(!m)return{flat:!0};let i=m.tx,n=m.tz,c=1e9,p=-1e9,g=1e9,z=-1e9,r=0;const M=t.p;for(let bt=0;bt<M.length;bt++){const zt=M[bt],St=M[(bt+1)%M.length],kt=zt[0]*i+zt[1]*n,Wt=zt[0]*-n+zt[1]*i;c=Math.min(c,kt),p=Math.max(p,kt),g=Math.min(g,Wt),z=Math.max(z,Wt),r+=zt[0]*St[1]-St[0]*zt[1]}const N=Math.abs(r)/2,x=N/Math.max(.1,(p-c)*(z-g))<.78||t.k==="mosque"||t.k==="shed"&&A(t.id,12)<.4||t.k==="house"&&A(t.id,12)<.1||Math.min(p-c,z-g)<2;let o=(p-c)/2,a=(z-g)/2;const s=(c+p)/2,u=(g+z)/2,k=s*i-u*n,v=s*n+u*i;let q=-n,B=i;const D=(bt,zt,St)=>{const kt=C(k+bt*(St+.9),v+zt*(St+.9));return!!(kt&&kt.id!==t.id&&Math.abs(kt.y+kt.h-(t.y+t.h))<40)};let W=D(-i,-n,o),S=D(i,n,o),K=D(-q,-B,a),$=D(q,B,a);((K||$)&&!(W||S)||!(W||S||K||$)&&a>o)&&([i,n,q,B]=[q,B,-i,-n],[o,a]=[a,o],[W,S,K,$]=[K,$,S,W]);const pt=t.k!=="house"&&t.k!=="shed",xt=t.k==="shed"?.25:pt?.75:.55;return{flat:x,cx:k,cz:v,ux:i,uz:n,vx:q,vz:B,hu:o,hv:a,eu0:o+(W?0:xt),eu1:o+(S?0:xt),ev0:a+(K?.02:xt),ev1:a+($?.02:xt),pu0:W,pu1:S,pitch:pt?.2+.08*A(t.id,14):.36+.12*A(t.id,14),area:N}}const _=(t,e,m,i)=>{const n=t.y+t.h+.22;let c=Math.min(e.ev1-i,e.ev0+i);return e.pu0||(c=Math.min(c,m+e.eu0)),e.pu1||(c=Math.min(c,e.eu1-m)),n+Math.max(0,c)*e.pitch};function et(t,e,m,i){const n=($,pt,xt)=>[t.cx+t.ux*$+t.vx*pt,xt,t.cz+t.uz*$+t.vz*pt],c=t.eu0-m,p=t.eu1-m,g=t.ev0-m,z=t.ev1-m,r=(g+z)/2,M=(z-g)/2,N=c+p;let l=t.pu0?0:r,x=t.pu1?0:r;if(l+x>N*.96){const $=N*.96/(l+x);l*=$,x*=$}const o=r*t.pitch,a=-c+l,s=p-x,u=Math.hypot(r,o),k=n(-c,-g,e),v=n(p,-g,e),q=n(p,z,e),B=n(-c,z,e),D=n(a,M,e+o),W=n(s,M,e+o);i([k,v,W,D],[[-c,0],[p,0],[s,u],[a,u]]),i([B,q,W,D],[[-c,0],[p,0],[s,u],[a,u]]);const S=Math.hypot(l,o),K=Math.hypot(x,o);return i([k,B,D],[[-g,0],[z,0],[M,S]],t.pu0?1:0,[-t.ux,0,-t.uz]),i([v,q,W],[[-g,0],[z,0],[M,K]],t.pu1?1:0,[t.ux,0,t.uz]),{A:k,B:v,C:q,D:B,hh:o}}const dt=(t,e)=>t.map((m,i)=>{const n=t[(i+t.length-1)%t.length],c=t[(i+1)%t.length];let p=m[0]-n[0],g=m[1]-n[1],z=c[0]-m[0],r=c[1]-m[1];const M=Math.hypot(p,g)||1,N=Math.hypot(z,r)||1;p/=M,g/=M,z/=N,r/=N;let l=g+r,x=-p-z;const o=Math.hypot(l,x)||1;l/=o,x/=o;const a=Math.max(.5,l*g-x*p);return[m[0]-l*e/a,m[1]-x*e/a]}),Ct=t=>{try{return Ce.triangulateShape(t.map(e=>new We(e[0],e[1])),[])}catch{return[]}},ht=t=>t.k==="house"||t.k==="shed"?se[Math.floor(A(t.id,15)*4)]:t.k==="industrial"?Ve:A(t.id,16)<.22?se[1]:Le[Math.floor(A(t.id,15)*4)],Ot=t=>t.k==="house"||t.k==="shed"?10:t.k==="industrial"?11:A(t.id,16)<.22?10:11,it=_e(w),Z=Ie(w),H=Re(w);function mt(t,e){const{edges:m,st:i,roof:n,apt:c}=tt(e),p=n.flat?.75:0,g=e.y-.8,z=e.y+e.h+p;t.fin=i.fin,t.cls=i.cls;for(const l of m){const x=[l.nx,0,l.nz];let o=0,a=0;for(let s=0;s<l.n;s++){a<=0&&(a=1+Math.floor(A(e.id*7+l.i,s+3)*2.6),o=A(e.id*13+l.i,s+200)),a--;const u=s*l.bw,k=u+l.bw,v=(B,D)=>[l.a[0]+l.tx*B,D,l.a[1]+l.tz*B],q=l.shop?o:A(e.id*17+l.i,s+90);t.poly([v(u,g),v(k,g),v(k,z),v(u,z)],x,[[0,-.8],[l.bw,-.8],[l.bw,e.h+p],[0,e.h+p]],l.bw,l.up[s],l.gnd[s],e.gh,i.sd,e.h,i.wall,i.acc,q)}}const r=e.y+e.h,M=ht(e),N=Ot(e);if(n.flat){const l=dt(e.p,.2),x=Ct(e.p),o=T("#8d8a84");for(const a of x)t.up(a.map(s=>[e.p[s][0],r+.05,e.p[s][1]]),a.map(s=>e.p[s]),12,o);for(let a=0;a<e.p.length;a++){const s=(a+1)%e.p.length,u=e.p[a],k=e.p[s],v=l[a],q=l[s];t.up([[u[0],z,u[1]],[k[0],z,k[1]],[q[0],z,q[1]],[v[0],z,v[1]]],[u,k,q,v],12,i.wall);const B=Math.hypot(k[0]-u[0],k[1]-u[1])||1;t.poly([[v[0],r,v[1]],[q[0],r,q[1]],[q[0],z,q[1]],[v[0],z,v[1]]],[-(k[1]-u[1])/B,0,(k[0]-u[0])/B],[[0,0],[B,0],[B,1],[0,1]],1,12,0,3,0,1,i.wall,i.wall,0)}}else{const l=c?M.map(s=>s*.8):T("#5a4335"),x=et(n,r+.22,0,(s,u,k,v)=>k?t.poly(s,v,u.map(q=>[q[0],e.h+2+q[1]]),3,0,0,e.gh,i.sd,e.h,i.wall,i.acc,0):t.up(s,u,N,M)),o=[x.A,x.B,x.C,x.D],a=[[-n.vx,-n.vz],[n.ux,n.uz],[n.vx,n.vz],[-n.ux,-n.uz]];for(let s=0;s<4;s++){const u=o[s],k=o[(s+1)%4];t.poly([[u[0],r,u[2]],[k[0],r,k[2]],k,u],[a[s][0],0,a[s][1]],[[0,0],[1,0],[1,.1],[0,.1]],1,12,0,3,0,1,l,l,0)}t.poly(o.map(s=>[s[0],r,s[2]]),[0,-1,0],[[0,0],[1,0],[1,1],[0,1]],1,12,0,3,0,1,l,l,0)}}let Q=0;const nt=(t,e,m,i)=>w.nearBuildings(t,e,m,i).filter(n=>n.lm!==1&&L.has(n.id)),j=oe(w,{name:"walls",size:200,radius:520,shadowR:125,*job(t,e,m,i){const n=new He;for(const c of nt(t,e,m,i)){try{mt(n,c)}catch(p){Q++||console.warn("building",c.id,p.message)}yield}return n.mesh(it)}}),U=T("#e4e4e0"),lt=T("#9a9c9e"),ft=T("#85888a"),ut=T("#34302e"),gt=["#c9c3b8","#7d98b8","#b85a52","#e6e3da","#5a6d58","#d0a24e","#40506e"].map(T),yt=new Set,Mt=T("#9a5236"),wt=T("#d8d4ca"),y=["#e9e8e2","#7a2f26","#2f5a45","#6b4a2f"].map(T),Y=["#d6246e","#d3272b","#e9e4da","#c04fc9","#e98a1f"].map(T),E=["#8e2b25","#1f5a42","#274b7a","#b5672a","#6d6f70"].map(T),F=Array.from({length:10},(t,e)=>[Math.cos(e*.6283),Math.sin(e*.6283)]);function at(t,e,m,i,n){const c=[.55,.5,.67],p=[.773,0,-.634],g=[-.317,.862,-.387],z=F.map(([M,N])=>[e+c[0]*.09+(p[0]*M+g[0]*N)*n,m+c[1]*.09+g[1]*N*n,i+c[2]*.09+(p[2]*M+g[2]*N)*n]);t.quad(z,c,T("#c9cac8"),.5,.1);const r={x:e,z:i,tx:.773,tz:-.634,nx:.634,nz:.773};t.box(r,-.012,.012,m-.05,m-.02,0,n*1.1,ft,"flrt",.5,.4),t.box(r,-.04,.04,m-.06,m+.02,n*1.05,n*1.2,U,"flrt",.5)}const st=[[0,0],[1.4,0],[1.4,1],[0,1]];function rt(t,e,m,i,n,c,p,g,z){const r=N=>A(m,500+N),M=Y[Math.floor(r(0)*5)];if(r(1)<(z?.16:.52)){const N=1+Math.floor(r(2)*3.4),l=z?.16:0;for(let x=0;x<N;x++){const o=i+.2+x*.82+r(3)*.3;if(o+.7>n)break;const a=c+(z?.62:1.03),s=r(20+x)<.3;t.box(e,o,o+.6,a,a+.16,p-.14+l,p+.06+l,r(4)<.6?Mt:wt,"flrtb",.8),t.pane(e,o-.08,o+.68,a+(s?-.42:.1),a+.5+r(30+x)*.25,p+.07+l,M,6,st,r(6+x)),t.pane(e,o-.02,o+.62,a+.1,a+.6,p-.06+l,M,6,st,r(9+x))}}if(!z){if(r(12)<.5&&n-i>1.8){const N=y[Math.floor(r(13)*4)],l=i+.3+r(14)*(n-i-1.5),x=.35;t.box(e,l,l+.45,c+.42,c+.47,x,x+.45,N,"flrt",.5),t.box(e,l,l+.05,c+.47,c+.95,x,x+.45,N,"flrtk",.5),t.box(e,l+.65,l+1.15,c+.68,c+.72,x,x+.5,U,"flrt",.5),g&&(t.box(e,l+.02,l+.43,c,c+.42,x+.4,x+.44,N,"f",.5),t.box(e,l+.86,l+.94,c,c+.68,x+.2,x+.28,ut,"flr",.5))}if(r(15)<.24){const N=(k,v,q)=>[e.x+e.tx*k+e.nx*q,v,e.z+e.tz*k+e.nz*q],l=E[Math.floor(r(16)*5)],x=n-i,o=p+.45,a=c+1.92+r(17)*.25,s=Math.hypot(o,2.72-(a-c)),u=[e.nx*(2.72+c-a)/s,o/s,e.nz*(2.72+c-a)/s];t.quad([N(i,c+2.74,.04),N(n,c+2.74,.04),N(n,a,o),N(i,a,o)],u,l,.95,0,7,[[0,0],[x,0],[x,1],[0,1]],.5),t.pane(e,i,n,a-.2,a,o,l,7,[[0,0],[x,0],[x,1],[0,1]],.5,.95)}}}function J(t,e,m,i,n){const c={x:m.a[0],z:m.a[1],tx:m.tx,tz:m.tz,nx:m.nx,nz:m.nz},p=n?1.3:1.1;for(let g=0;g<m.n;){if(m.up[g]!==2){g++;continue}let z=g;for(;z<m.n&&m.up[z]===2&&z-g<2;)z++;const r=g*m.bw+.06,M=z*m.bw-.06,N=T("#cfcabf"),l=i.par;for(let o=1;o<e.f;o++){const a=e.y+e.gh+(o-1)*3,s=A(e.id*29+m.i*7+g,o),u=s<(n?.64:.2),k=!u&&s>.86;if(t.box(c,r,M,a-.18,a+.02,0,p,N,"flrtb"),t.box(c,r-.03,M+.03,a-.05,a+.02,p-.02,p+.04,N,"flrb"),k){const v=M-r;t.pane(c,r,M,a,a+1,p-.03,ut,4,[[0,0],[v,0],[v,1],[0,1]],s,.5,.3),t.box(c,r,M,a+.98,a+1.03,p-.06,p,ut,"fktb",.5,.3)}else t.box(c,r,M,a+.02,a+1,p-.12,p,l,"fkt"),t.box(c,r,r+.1,a+.02,a+1,0,p-.12,l,"lrt"),t.box(c,M-.1,M,a+.02,a+1,0,p-.12,l,"lrt");if(k||t.box(c,r-.02,M+.02,a+1,a+1.05,p-.16,p+.03,U,"ftb",.6),u){const v=Math.max(2,Math.round((M-r)/.68)),q=A(e.id,21)<.7?U:T("#53565a"),B=a+1.05,D=a+2.84,W=s<.1?Math.floor(v*.4):0;t.pane(c,r+(M-r)*W/v,M,B,D,p-.06,q,1,[[W,0],[v,0],[v,1],[W,1]],s);for(const[S,K]of[[r+.04,-1],[M-.04,1]]){const $=(pt,xt)=>[c.x+c.tx*S+c.nx*xt,pt,c.z+c.tz*S+c.nz*xt];t.quad([$(B,0),$(B,p-.06),$(D,p-.06),$(D,0)],[c.tx*K,0,c.tz*K],q,.4,0,1,[[0,0],[2,0],[2,1],[0,1]],s)}}else if(s>.74){let v=r+.3;for(let q=0;q<5&&v<M-.7;q++){const B=.35+.4*A(e.id+o,q+g),D=gt[Math.floor(A(e.id+o*3,q)*7)],W=.4+.4*A(q,o);t.pane(c,v,v+B,a+1.5-W,a+1.5,p+.1,D,9,null,s,.95),v+=B+.06}t.box(c,r+.2,M-.2,a+1.5,a+1.515,p+.09,p+.105,lt,"ft",.4,.5)}if(rt(t,c,e.id*41+m.i*53+g*7+o*977,r,M,a,p,k,u),A(e.id+g*5,o+320)<.15){const v=A(e.id+g,o+330)<.5?r+.35:M-.35,q=p+.22;at(t,c.x+c.tx*v+c.nx*q,a+1+(u?-.35:.45),c.z+c.tz*v+c.nz*q,.4)}(u||s<.8)&&A(e.id+g*3,o+300)<.16&&t.box(c,r+.3,r+1.1,a+.15,a+.72,p,p+.3,U,"flrtb",.5)}const x=e.y+e.gh+(e.f-1)*3;e.f>1&&t.box(c,r,M,x-.16,x+.02,0,p,N,"flrtb"),g=z}}const G=T("#a8a49b");function*f(t,e){const{edges:m,st:i,apt:n,roof:c}=tt(e);t.gy=e.y;for(const o of m){if(o.party)continue;const a={x:o.a[0],z:o.a[1],tx:o.tx,tz:o.tz,nx:o.nx,nz:o.nz};if(e.f>1&&(n||e.k==="house")&&(J(t,e,o,i,n),yield),e.k!=="industrial"&&e.k!=="shed")for(let s=0;s<o.n;s++)for(let u=0;u<e.f;u++){if((u?o.up[s]:o.gnd[s])!==1)continue;const v=e.y+(u?e.gh+(u-1)*3:0),q=(s+.5)*o.bw,B=Math.min(.62+.24*.5,o.bw*.4)+.1;t.box(a,q-B,q+B,v+.87,v+.95,0,.13,G,"flrtb",.6);const D=A(e.id*11+o.i,s*19+u);if(u>0&&D<.13){const W=q+B+.02,S=Math.min(W,o.len-.85);t.box(a,S,S+.8,v+.3,v+.86,.1,.4,U,"lrtb",.5),t.pane(a,S,S+.8,v+.3,v+.86,.4,U,2,[[-1,-1],[1,-1],[1,1],[-1,1]],D,.5),t.box(a,S+.1,S+.7,v+.26,v+.3,0,.4,ft,"flr",.5,.5)}else u===0&&e.k==="house"&&D<.5&&t.pane(a,q-B+.1,q+B-.1,v+.95,v+2.38,.1,ut,4,[[0,0],[1.4,0],[1.4,1],[0,1]],D,.6,.3)}if(o.shop){t.box(a,0,o.len,e.y+4.02,e.y+4.16,0,.34,T("#b5b2aa"),"flrtb",.8),t.box(a,0,o.len,e.y-.4,e.y+.11,0,.36,G,"flrt",.6);for(let s=0;s<=o.len+.01;s+=o.len/Math.max(1,Math.round(o.len/6.2)))t.box(a,Math.max(0,s-.2),Math.min(o.len,s+.2),e.y-.3,e.y+3.06,0,.06,i.acc,"flr",.7)}n&&e.f>2&&o.len>5&&(t.box(a,0,o.len,e.y+e.h-.22,e.y+e.h,0,.16,i.par,"flrb",.8),i.fin!==3&&t.box(a,0,o.len,e.y+e.gh-.1,e.y+e.gh+.1,0,.07,i.par,"flrtb",.8)),o.len>5&&t.box(a,.12,.22,e.y+(o.shop?4.1:.1),e.y+e.h,.02,.12,A(e.id,23)<.5?ft:U,"flr",.5,.2)}yield;const p=e.y+e.h+.05,g=(o,a)=>({x:c.cx+c.ux*o+c.vx*a,z:c.cz+c.uz*o+c.vz*a,y:c.flat?p:_(e,c,o,a)});if(c.cx==null)return;const z=e.k==="house"?1:n?2+Math.floor(A(e.id,24)*3):0,r=c.hu*.75,M=c.hv*.6;for(let o=0;o<z;o++){const a=g((A(e.id,100+o)*2-1)*r,(A(e.id,110+o)*2-1)*M*.7),s={x:a.x,z:a.z,tx:c.ux,tz:c.uz,nx:c.uz,nz:-c.ux},u=n?.45:.28,k=n?1.5:1.1;t.box(s,-u,u,a.y-.6,a.y+k,-.28,.28,A(e.id,26)<.5?T("#a4644a"):i.wall,"fklr",.9),t.box(s,-u-.08,u+.08,a.y+k,a.y+k+.1,-.36,.36,T("#8f8b84"),"fklrtb",.9)}const N=n?2+Math.floor(A(e.id,27)*5):e.k==="house"&&A(e.id,27)<.6?1:0;for(let o=0;o<N;o++){const a=n?-r+2*r*(o+.5)/N:(A(e.id,130)-.5)*r,s=g(a,(A(e.id,120+o)-.5)*M*1.1),u={x:s.x,z:s.z,tx:-1,tz:0,nx:0,nz:1},k=s.y+(c.flat?0:.1),v=(S,K,$)=>[u.x+u.tx*S,K,u.z+u.nz*$];t.quad([v(-.95,k+.25,1.1),v(.95,k+.25,1.1),v(.95,k+1.35,-.3),v(-.95,k+1.35,-.3)],[0,.78,.62],T("#1a2338"),.1,0,3,[[0,0],[2,0],[2,1],[0,1]],.5);for(const S of[-.85,.85])t.box(u,S-.025,S+.025,k-.8,k+1.5,-.5,-.45,ft,"fklr",.5,.5),t.box(u,S-.025,S+.025,k-.8,k+.3,1.02,1.07,ft,"fklr",.5,.5);const q=8,B=.29,D=k+1.72,W=-.42;for(let S=0;S<q;S++){const K=S/q*6.2832,$=(S+1)/q*6.2832,pt=(K+$)/2;t.quad([v(-.95,D+B*Math.sin(K),W+B*Math.cos(K)),v(.95,D+B*Math.sin(K),W+B*Math.cos(K)),v(.95,D+B*Math.sin($),W+B*Math.cos($)),v(-.95,D+B*Math.sin($),W+B*Math.cos($))],[0,Math.sin(pt),Math.cos(pt)],U,.35,.1)}for(const S of[-.95,.95]){const K=[];for(let $=0;$<q;$++)K.push(v(S,D+B*Math.sin($/q*6.2832),W+B*Math.cos($/q*6.2832)));t.quad(K,[S>0?-1:1,0,0],U,.4)}}const l=n?1+Math.floor(A(e.id,28)*4):e.k==="house"?1:0;for(let o=0;o<l;o++){const a=g((A(e.id,140+o)*2-1)*r,(A(e.id,150+o)*2-1)*M),s=a.y+.75;at(t,a.x,s,a.z,.46),t.box({x:a.x,z:a.z,tx:1,tz:0,nx:0,nz:1},-.025,.025,a.y-.3,s,-.025,.025,ft,"fklr",.5,.5)}const x=n?1+Math.floor(A(e.id,33)*3):e.k==="house"&&A(e.id,33)<.35?1:0;for(let o=0;o<x;o++){const a=g((A(e.id,160+o)*2-1)*r,(A(e.id,170+o)-.5)*M),s=2+A(e.id,180+o)*1.6,u={x:a.x,z:a.z,tx:.8,tz:.6,nx:-.6,nz:.8};t.box(u,-.02,.02,a.y-.4,a.y+s,-.02,.02,ft,"fklr",.5,.5),t.box(u,-.015,.015,a.y+s-.2,a.y+s-.17,-.7,.7,ft,"lrtb",.5,.5);for(let k=0;k<6;k++)t.box(u,-.42+k*.04,.42-k*.04,a.y+s-.19,a.y+s-.175,-.62+k*.24,-.605+k*.24,ft,"fkt",.5,.5)}if(n&&e.f>=5&&c.hu>4&&c.hv>4){const o=g((A(e.id,34)-.5)*c.hu*.8,0),a={x:o.x,z:o.z,tx:c.ux,tz:c.uz,nx:c.uz,nz:-c.ux},s=c.flat?2.5:1.3;t.box(a,-1.5,1.5,o.y-1.2,o.y+s,-1.35,1.35,i.wall,"fklr",.9),t.box(a,-1.7,1.7,o.y+s,o.y+s+.14,-1.55,1.55,G,"fklrtb",.9),t.box(a,.3,1.1,o.y+s-1,o.y+s-.3,1.35,1.37,ut,"f",.4,.4)}if(n&&!c.flat&&e.f>=5&&A(e.id,29)<.5&&c.hv>5){const o=A(e.id,30)<.5?1:-1,a=Math.min(4,c.hu*.45),s=o*(c.hv-1.4),u=g((A(e.id,31)-.5)*c.hu*.6,s),k={x:u.x,z:u.z,tx:c.ux,tz:c.uz,nx:c.vx*o,nz:c.vz*o},v=e.y+e.h+.2;t.box(k,-a,a,v,v+.95,-3,0,i.wall,"flr"),t.box(k,-a-.3,a+.3,v+2.6,v+2.78,-5,.5,ht(e),"fklrtb",.6);const q=Math.round(a*2/.8);t.pane(k,-a,a,v+.95,v+2.6,-.03,U,1,[[0,0],[q,0],[q,1],[0,1]],A(e.id,32)),t.box(k,-a,a,v+.95,v+2.6,-4,-.06,i.wall,"lr")}e.k==="house"&&b(t,e,m,i)}function b(t,e,m,i){let n=null;for(const W of m)W.front&&!W.shop&&(!n||W.len>n.len)&&(n=W);if(!n||n.len<5||A(e.id,50)<.25)return;const c=(n.a[0]+n.c[0])/2,p=(n.a[1]+n.c[1])/2,g=R(c,p);if(g<2.6||g>11)return;const z=g-1.3,r={x:n.a[0],z:n.a[1],tx:n.tx,tz:n.tz,nx:n.nx,nz:n.nz},M=(W,S)=>[r.x+r.tx*W+r.nx*S,r.z+r.tz*W+r.nz*S];for(let W=0;W<=1;W+=.25){const S=M(W*n.len,z),K=R(S[0],S[1]);if(C(S[0],S[1])||K<.5)return}const N=A(e.id,51)<.45,l=N?T("#a09a8e"):i.wall.map(W=>W*.92),x=1.1+.7*A(e.id,52),o=1.5,a=n.len*(.25+.5*A(e.id,53)),s=[T("#5a2a24"),T("#2f4a3c"),T("#4a4c50"),T("#3a4a66")][Math.floor(A(e.id,54)*4)],u=(W,S,K)=>{if(K-S<.3)return;const $=w.H(W.x+W.tx*(S+K)/2,W.z+W.tz*(S+K)/2),pt=$-.5,xt=$+x,bt=[[S,0],[K,0],[K,x],[S,x]];if(t.pane(W,S,K,pt,xt,.1,l,N?5:0,bt,.5,.9),t.pane(W,S,K,pt,xt,-.1,l,N?5:0,bt,.5,.9),t.box(W,S-.03,K+.03,xt,xt+.07,-.15,.15,T("#b9b4aa"),"fklrtb"),w.addCollider&&!yt.has(e.id)){const zt=(St,kt)=>[W.x+W.tx*St+W.nx*kt,W.z+W.tz*St+W.nz*kt];w.addCollider({poly:[zt(S,-.12),zt(K,-.12),zt(K,.12),zt(S,.12)]})}},k=M(0,z),v={...r,x:k[0],z:k[1]};u(v,0,a-o),u(v,a+o,n.len);const q={x:r.x,z:r.z,tx:r.nx,tz:r.nz,nx:-r.tx,nz:-r.tz},B=M(n.len,0);u(q,.1,z),u({...q,x:B[0],z:B[1]},.1,z);const D=w.H(v.x+v.tx*a,v.z+v.tz*a);t.box(v,a-o,a-.03,D+.06,D+1.75,-.03,.03,s,"fklrt",.5,.3),t.box({...v,x:v.x+v.tx*(a+o),z:v.z+v.tz*(a+o),tx:v.nx*-.8+v.tx*-.6,tz:v.nz*-.8+v.tz*-.6,nx:v.nz*-.8+v.tz*-.6,nz:-(v.nx*-.8+v.tx*-.6)},0,o,D+.06,D+1.75,-.03,.03,s,"fklrt",.5,.3);for(const W of[a-o-.15,a+o+.15])t.box(v,W-.15,W+.15,D-.3,D+2,-.16,.16,l,"fklrt");yt.add(e.id)}const I=oe(w,{name:"detail",size:115,radius:190,shadowR:38,*job(t,e,m,i){const n=new Ue;for(const c of nt(t,e,m,i)){try{yield*f(n,c)}catch(p){Q++||console.warn("bdetail",c.id,p.message)}yield}return n.mesh(Z)}});{const t=new jt({position:Vt,normal:Zt,color:Vt,aU:[2,Float32Array]},"far"),e=(i,n,c,p)=>{const g=t.n;i.forEach((r,M)=>{t.a.position.push(...r),t.a.normal.push(n[0]*127,n[1]*127,n[2]*127,0),t.a.color.push(...c),p?t.a.aU.push(p[M][0],p[M][1]):t.a.aU.push(0,-99)});const z=Jt(i[0],i[1],i[2],n);for(let r=1;r<i.length-1;r++)z?t.i.push(g,g+r+1,g+r):t.i.push(g,g+r,g+r+1);t.n+=i.length};for(const i of P)try{const n=L.get(i.id),c=dt(i.p,.4),p=i.y-1,g=i.y+i.h-.12,z=n.wall.map(l=>l*.9);for(let l=0;l<c.length;l++){const x=c[l],o=c[(l+1)%c.length],a=o[0]-x[0],s=o[1]-x[1],u=Math.hypot(a,s);u<.1||e([[x[0],p,x[1]],[o[0],p,o[1]],[o[0],g,o[1]],[x[0],g,x[1]]],[s/u,0,-a/u],z,[[0,-1],[u,-1],[u,i.h],[0,i.h]])}const r=[];for(let l=0;l<i.p.length;l++){const x=i.p[l],o=i.p[(l+1)%i.p.length],a=Math.hypot(o[0]-x[0],o[1]-x[1]);a>.05&&r.push({len:a,tx:(o[0]-x[0])/a,tz:(o[1]-x[1])/a})}const M=vt(i,r),N=ht(i);if(M.flat)for(const l of Ct(c))e(l.map(x=>[c[x][0],g,c[x][1]]),[0,1,0],T("#8d8a84"));else et(M,g,.4,(l,x,o,a)=>{let s=o?a:le(l[0],l[1],l[2]);!o&&s[1]<0&&(s=s.map(u=>-u)),e(l,s,o?z:N)})}catch(n){Q++||console.warn("bfar",i.id,n.message)}const m=t.mesh(H);m&&(m.castShadow=!1,m.userData.sh=0,m.frustumCulled=!1,m.name="city-far",h.add(m))}let O=null;try{O=De(w)}catch(t){console.warn("night city",t.stack||t)}let X=typeof location>"u"||!/bldbench/.test(location.search);return{update(t,e){e&&(j.update(e),I.update(e),O?.update(t,e),!X&&!w.warm&&(X=!0,Ae(w,e)))}}}export{$e as create};
