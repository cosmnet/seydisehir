// GLSL for ground.js
import { WET_GLSL } from './wet.glsl.js'
export const NOISE = /* glsl */`
uniform sampler2D uNoise;
float nz(vec2 p){return texture2D(uNoise,p).r;}
vec4 nz4(vec2 p){return texture2D(uNoise,p);}
float h21(vec2 p){p=mod(p,289.);p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
`
// shared by tiles and decals: texture array access, tarmac synthesis, water, bump and specular anti-aliasing
export const SURF = /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uAlb; uniform sampler2DArray uNor;
uniform float uWet; uniform float uRain; uniform float uTime; uniform vec3 uSunDir;
varying vec3 vWP;
${NOISE}
${WET_GLSL}
const mat2 ROT=mat2(.8,.6,-.6,.8);
vec2 gDx,gDy; vec3 gN; float gR,gB,gVar,gWater;
vec4 SA(float l,vec2 uv,float s){vec4 c=textureGrad(uAlb,vec3(uv*s,l),gDx*s,gDy*s);c.rgb=pow(c.rgb,vec3(2.2));return c;}
vec2 SN(float l,vec2 uv,float s){return textureGrad(uNor,vec3(uv*s,l),gDx*s,gDy*s).xy*2.-1.;}
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
float cov(float x,float h,float w){return clamp((x+h)/w+.5,0.,1.)-clamp((x-h)/w+.5,0.,1.);}
// aperiodic tarmac: two randomly shifted copies blended by a slow index field, plus parallax near the eye
const float AS=.42;
void tarmac(vec2 U,vec3 V,float vd,out float la,out float hgt,out vec2 an,out float rr,out float sh){
  float k=nz(U*.043)*9.; float i=floor(k),f=fract(k); vec2 oa=sin(vec2(3.1,7.3)*i),ob=sin(vec2(3.1,7.3)*(i+1.));
  float w=smoothstep(.3,.7,f); vec2 oo=w<.5?oa:ob; vec2 q=U; vec2 dx=gDx*AS,dy=gDy*AS;
  float pf=1.-smoothstep(4.,12.,vd); sh=1.;
  if(pf>.01){
    vec2 st=-vec2(V.x,-V.z)/max(V.y,.14)*(.0011*pf); float hh=1.,c=textureGrad(uNor,vec3(q*AS+oo,0.),dx,dy).a,p=c,ph=1.;
    for(int n=0;n<9;n++){if(c>=hh)break;p=c;ph=hh;q+=st;hh-=.11;c=textureGrad(uNor,vec3(q*AS+oo,0.),dx,dy).a;}
    float a=ph-p,b=c-hh; q-=st*clamp(b/max(a+b,1e-3),0.,1.)*step(hh,.999);
    vec2 sd=vec2(uSunDir.x,-uSunDir.z)/max(uSunDir.y,.25)*.004; float h0=textureGrad(uNor,vec3(q*AS+oo,0.),dx,dy).a,h1=textureGrad(uNor,vec3((q+sd)*AS+oo,0.),dx,dy).a;
    sh=1.-clamp((h1-h0-.02)*2.4,0.,.6)*pf;
  }
  vec4 a0=textureGrad(uAlb,vec3(q*AS+oa,0.),dx,dy),a1=textureGrad(uAlb,vec3(q*AS+ob,0.),dx,dy);
  vec4 n0=textureGrad(uNor,vec3(q*AS+oa,0.),dx,dy),n1=textureGrad(uNor,vec3(q*AS+ob,0.),dx,dy);
  vec4 al=mix(a0,a1,w),nn=mix(n0,n1,w); la=lum(pow(al.rgb,vec3(2.2)))/.1; hgt=nn.a; rr=al.a;
  vec3 v=nn.xyz*2.-1.; an=v.xy; gVar=clamp(1.-length(v),0.,.5);
}
vec2 ripples(vec2 p,float t){vec2 r=vec2(0.);for(int i=0;i<3;i++){vec2 q=p*(2.6+float(i)*1.7)+float(i)*7.3;vec2 c=floor(q),f=q-c-.5;float h=h21(c+float(i)*17.);float ph=fract(t*(1.1+.7*h)+h*7.);vec2 v=f-(vec2(h21(c+3.3),h21(c+8.1))-.5)*.5;float l=length(v),R=ph*.42;r+=v/max(l,.02)*sin((l-R)*70.)*(1.-smoothstep(0.,.08,abs(l-R)))*(1.-ph)*(1.-ph);}return r;}
// darken, fill the pores, then flood. gut = extra water in gutters; hgt 0..1 micro height; por = porosity
void wetten(vec2 P,float vd,float gut,float hgt,float por,float flood,inout vec3 col,inout vec2 nn,inout float rg){
  gWater=0.; if(uWet<.004)return;
  float film=max(wetFilm(P,uWet),smoothstep(.15,.7,uWet)*.8); float amt=max(puddleAmt(P,uWet),gut*smoothstep(.1,.7,uWet))*flood;
  float wtr=smoothstep(hgt*.55,hgt*.55+.3,amt*1.05); wtr*=step(.001,amt);
  float hard=smoothstep(.35,.75,flood); col*=mix(1.,mix(.55,.33,por)*mix(1.45,1.,hard),film); col*=mix(1.,.72,wtr);
  rg=mix(rg,mix(mix(.24,.5,por),mix(.13,.3,por),smoothstep(.6,1.,uWet))+.14*(hgt-.5),film*mix(.35,.94,hard)); rg=mix(rg,.03,wtr);
  nn*=mix(1.,.62,film)*(1.-wtr*.985); gVar*=1.-wtr; gWater=wtr;
  if(uRain>.01&&vd<45.)nn+=ripples(P,uTime)*uRain*(.05+.3*wtr)*flood*(1.-smoothstep(18.,45.,vd));
}
`
export const TILE_PARS = SURF + /* glsl */`
uniform sampler2D uMaskA; uniform sampler2D uMaskB; uniform sampler2D uSat;
uniform vec4 uTile; uniform vec4 uSatExt;
varying vec3 vBase;
`
export const TILE_MAP = /* glsl */`
{
  vec2 P=vWP.xz; vec2 U=vec2(P.x+vWP.y*.7,-P.y+vWP.y*.7); gDx=dFdx(U); gDy=dFdy(U);
  float vd=length(vViewPosition); vec3 V=normalize(cameraPosition-vWP); gB=0.; gVar=0.;
  vec2 muv=(P-uTile.xy)*uTile.z; vec2 msz=vec2(textureSize(uMaskA,0));
  vec4 A=texture2D(uMaskA,muv), B=texture2D(uMaskB,muv);
  if(B.b>.88) discard;
  float d=A.r, u=A.g, pvd=(.5-B.r)*3., gsd=(.5-B.g)*3.;
  float fw=max(length(vec2(dFdx(d),dFdy(d))),.0015), aa=clamp(fw*.75,.004,1.5);
  vec4 n1=clamp((mix(nz4(P*.0113),nz4(ROT*P*.0029+.21),.5)-.5)*1.35+.5,0.,1.), n2=nz4(P*.067+.37), n3=nz4(P*.41+.11);
  float edgeN=(n3.g-.5)*.22+(n2.a-.5)*.1;
  float pw0=clamp(length(vec2(dFdx(pvd),dFdy(pvd))),.03,.8); float pav=1.-smoothstep(-pw0,pw0,pvd+(n3.a-.5)*.08);
  float road=1.-smoothstep(-aa,aa,d+edgeN*(1.-pav)); road*=step(d,1.);
  float grassM=1.-smoothstep(-.25,.25,gsd+(n3.g-.5)*.5);
  vec3 sat=texture2D(uSat,vec2((P.x-uSatExt.x)*uSatExt.z,(P.y-uSatExt.y)*uSatExt.w)).rgb;
  float ao=1.-B.b*.75, hgt=.5, por=1., gut=0., flood=1.;
  vec3 col=vec3(.2); vec2 nn=vec2(0.); float rg=.95;
  if(road<.999){
    // ---- natural ground
    vec4 dt=SA(4.,U,.38), dt2=SA(4.,U.yx+3.,.083), gr=SA(3.,U,.5), gr2=SA(3.,U.yx+7.,.11);
    vec3 dirt=dt.rgb*(.55+.9*lum(dt2.rgb)/.2*.5); dirt=mix(vec3(lum(dirt)),dirt,.7)*vec3(1.12,1.04,.92);
    vec3 grs=gr.rgb*(.6+.45*lum(gr2.rgb)/.16);
    vec3 gl=vec3(lum(grs)); vec3 lush=mix(gl,grs,.6)*vec3(.29,.345,.2), dry=mix(gl,grs,.42)*vec3(.86,.8,.62);
    float veg=smoothstep(.42,.6,n2.r*.6+n1.g*.5);
    vec3 nat=mix(dirt*1.05,mix(dry,lush,smoothstep(.45,.65,n1.b)),veg); nat*=mix(vec3(1.),clamp(sat/max(lum(sat),.03),.6,1.5),.5);
    vec2 nd=SN(4.,U,.38), ng=SN(3.,U,.5), nnat=mix(nd,ng,veg);
    if(vBase.y>.01){float f=sin(P.x*7.2+P.y*1.3+n2.g*2.);vec3 til=dirt*vec3(.72,.62,.52)*(.85+.25*f);til=mix(til,lush,.28*smoothstep(.2,.9,f));nat=mix(nat,til,vBase.y);nnat+=vec2(cos(P.x*7.2+P.y*1.3)*.5,0.)*vBase.y;}
    // ---- town lots: every building owns its yard (lawn, vegetable garden, poured concrete, gravel, trodden soil)
    float lod=1.-smoothstep(110.,230.,vd);
    vec4 Y=texelFetch(uMaskA,ivec2(clamp((muv+(n3.rb-.5)*.55*uTile.z)*msz,vec2(0.),msz-1.)),0);
    float lot=floor(Y.a+.5), ls=Y.g, lb=A.b;
    float weeds=smoothstep(.5,.66,n2.a*.7+n3.b*.35); vec3 lawn=lush*mix(vec3(.9,1.,.85),vec3(1.5,1.28,1.05),smoothstep(.4,.7,n2.g)); lawn=mix(lawn,dirt*.8,smoothstep(.66,.8,n2.b*.6+n3.a*.4));
    vec3 yard=mix(dirt*.95,mix(lush,dry,.35),weeds*.85); vec2 ny=mix(nd,ng,weeds); float yr=.95;
    if(lot>.5&&d>.5){
      vec3 yc=yard; vec2 yn=ny;
      if(lot<1.5){yc=lawn*(.85+.4*ls);yn=ng*1.1;}
      else if(lot<2.5){float an=floor(ls*4.)*.785+.2; float rw=dot(P,vec2(cos(an),sin(an)))*8.; float f=sin(rw+n2.g*1.4); vec3 soil=dirt*vec3(.5,.42,.35)*(.75+.35*f); float plant=smoothstep(.35,.8,f+(n3.g-.5)*1.5)*smoothstep(.35,.55,n2.b*.5+ls*.5); yc=mix(soil,lush*vec3(1.05,1.3,.8),plant*.85); yn=nd*1.2+vec2(cos(an),-sin(an))*cos(rw)*.55;}
      else if(lot<3.5){vec4 cc=SA(0.,U.yx+1.7,.27); vec2 cg=abs(fract(P*.3+ls)-.5); float cj=min(cg.x,cg.y)*3.33; yc=mix(vec3(.3,.285,.255),vec3(.27,.225,.19),step(.7,ls))*(.6+.4*lum(cc.rgb)/.1*.55+.28*(n2.g-.5))*(.8+.35*n1.a); yc*=mix(.55,1.,smoothstep(.0,.02,cj)); yc*=1.-.35*smoothstep(.5,.78,n2.r*.6+n3.a*.4); yc=mix(yc,lush*.8,(1.-smoothstep(.0,.05,cj))*smoothstep(.5,.7,n2.a)); yn=SN(0.,U.yx+1.7,.27)*.5; yr=.86;}
      else if(lot<4.5){vec4 q=SA(0.,U*1.7,1.3); float g=lum(q.rgb)/.1; yc=vec3(.29,.275,.25)*(.35+.65*g)*(.85+.3*n2.r); yc=mix(yc,lush*.9,weeds*.5); yn=SN(0.,U*1.7,1.3)*1.6;}
      float edge=(1.-smoothstep(.1,.14+aa*.5,lb))*step(lot,2.5); yc=mix(yc,vec3(.36,.34,.31)*(.7+.5*n3.r),edge*.8);
      yard=mix(yard,yc,lod); ny=mix(ny,yn,lod);
    }
    col=mix(nat,yard,vBase.x); nn=mix(nnat,ny,vBase.x)*.9; rg=mix(.95,yr,vBase.x);
    col=mix(col,lawn,grassM); nn=mix(nn,ng*1.1,grassM);
    // gravel shoulder, wider and cleaner outside town
    float sh=1.-smoothstep(.35,mix(1.7,1.,vBase.x),d+(n3.g-.5)*.8);
    if(sh>.01){vec4 q=SA(0.,U*1.7,1.1); vec3 gv=mix(dirt*.9,vec3(.27,.255,.23)*(.35+.65*lum(q.rgb)/.1),.65); col=mix(col,gv,sh*.92*(1.-grassM)); nn=mix(nn,SN(0.,U*1.7,1.1)*1.5,sh*.8);}
    col=mix(col,sat*1.15,smoothstep(240.,520.,vd)*.6*(1.-grassM*.5));
    flood=.35;
    // ---- paving
    if(pav>.001){
      float ty=B.a+(n3.r-.5)*.04; vec3 pc; vec2 pn; float pr, gh;
      if(ty>.75){vec4 q=SA(2.,U,.62);vec4 q2=SA(2.,U.yx+5.,.093);float l=lum(q.rgb)/.06;gh=smoothstep(.25,.8,l);pc=q.rgb*(.7+.3*lum(q2.rgb)/.06);pc=mix(vec3(lum(pc)),pc,.42)*4.7*vec3(1.01,1.,.98);pn=SN(2.,U,.62)*1.5;pr=q.a;}
      else if(ty<.25){vec4 q=SA(1.,U,.5);vec4 q2=SA(1.,U.yx+5.,.077);float l=lum(q.rgb)/.2;gh=smoothstep(.2,.75,l);pc=q.rgb*(.55+.45*lum(q2.rgb)/.2);pc=mix(vec3(lum(pc)),pc,.6)*1.25;pn=SN(1.,U,.5)*1.4;pr=q.a;}
      else{vec4 cc=SA(0.,U.yx+1.7,.31);vec2 cg=abs(fract(P*.4)-.5);float cj=min(cg.x,cg.y)*2.5;gh=smoothstep(.0,.015,cj);pc=vec3(.34,.325,.295)*(.62+.38*lum(cc.rgb)/.1+.2*(n2.g-.5));pn=SN(0.,U.yx+1.7,.31)*.5;pr=.86;}
      pc*=mix(.5,1.06,gh); pc*=.74+.46*n1.g; pc*=1.-.28*smoothstep(.45,.8,n2.r);
      pc=mix(pc,dirt*.7,.35*(1.-gh)+.2*smoothstep(.5,.85,n2.a*.6+n3.g*.4));
      // border course behind the kerb, grime against walls and lawns
      float bc=smoothstep(.2,.2+aa,d)*(1.-smoothstep(.44,.44+aa,d)); pc=mix(pc,vec3(.2,.17,.155)*(.7+.6*n3.b)*mix(.6,1.,gh),bc*.75*step(.25,B.a));
      pc*=1.-.3*smoothstep(-.35,.0,pvd); float gum=smoothstep(.78,.84,nz(P*1.9)); pc*=1.-.3*gum;
      col=mix(col,pc,pav); nn=mix(nn,pn,pav); rg=mix(rg,clamp(pr*1.02,.55,1.),pav); hgt=mix(hgt,gh*.8,pav); por=mix(por,.75,pav); flood=mix(flood,.8,pav);
    }
    // ---- kerb stones
    float kb=(1.-smoothstep(.2-aa,.2+aa,d))*pav;
    if(kb>.001){
      vec2 g=vec2(dFdx(d),dFdy(d)); vec2 e=vec2(.3*uTile.z,0.);
      vec2 gg=vec2(texture2D(uMaskA,muv+e.xy).r-texture2D(uMaskA,muv-e.xy).r,texture2D(uMaskA,muv+e.yx).r-texture2D(uMaskA,muv-e.yx).r); gg/=max(length(gg),1e-4);
      float al=abs(gg.y)>abs(gg.x)?P.x:P.y; float st=floor(al), jt=min(fract(al),1.-fract(al));
      vec3 kc=vec3(.42,.4,.372)*(.7+.35*n3.r+.2*(h21(vec2(st,3.))-.5))*(.78+.4*n2.g); vec4 cg=SA(0.,U,.9); kc*=.7+.3*lum(cg.rgb)/.1;
      kc*=mix(.45,1.,smoothstep(.004,.012+aa*.4,jt)); float face=1.-smoothstep(.0,.03+aa,d); kc*=mix(1.,.6,face);
      kc=mix(kc,vec3(.09,.085,.08),.45*smoothstep(.55,.75,n3.b)*face); kc*=1.-.45*smoothstep(.165,.2,d);
      col=mix(col,kc,kb); nn=mix(nn,SN(0.,U,.9)*.5,kb); rg=mix(rg,.84,kb); hgt=mix(hgt,.7,kb); flood=mix(flood,.4,kb);
    }
  }
  // ---- asphalt
  if(road>.001){
    float la,h,rr,ss; vec2 an; tarmac(U,V,vd,la,h,an,rr,ss);
    vec4 a2=SA(0.,ROT*U,.127); float lb=lum(a2.rgb)/.1;
    float hw=max(abs(u)-d,1.5), au=abs(u), town=vBase.x;
    float tone=.66+.5*n1.r+.3*(n2.g-.5)+.14*(n3.a-.5);
    vec3 as=mix(vec3(.142,.141,.139),vec3(.172,.166,.156),n1.b)*mix(la,lb,.25)*tone*mix(.72,1.13,smoothstep(.2,.75,h))*ss;
    float asr=mix(.84,.95,rr); an=an*1.35+SN(0.,ROT*U,.127)*.3;
    // wheel paths: bitumen polished smooth and a touch darker, oil drip line between them
    float ln=abs(au-hw*.5); float tr=exp(-pow((ln-.78)*3.1,2.))*(.55+.7*n1.a); float drip=exp(-pow(ln*3.2,2.))*(.4+.6*n2.b);
    as*=1.-.2*tr; asr-=.2*tr; an*=1.-.45*tr; as*=1.-.17*drip; asr-=.07*drip;
    // paver joint along the crown
    float jx=u+(n3.r-.5)*.05+.22; float jn=cov(jx,.006,fw)*step(2.6,hw); as*=1.-.75*jn;
    float fade=1.-smoothstep(35.,110.,vd);
    if(fade>.01){
      // hot-poured crack sealing: constant-width glossy black snakes
      vec2 w0=P*.019+(n2.rg-.5)*.045; vec2 e=vec2(.0028,0.); float v0=nz(w0)-.5; float g0=length(vec2(nz(w0+e.xy)-.5-v0,nz(w0+e.yx)-.5-v0))/.0028*.019; float sd=abs(v0)/max(g0,.02);
      float gate=smoothstep(.5,.58,n1.g); float se=(1.-smoothstep(.034-aa*.5,.034+aa,sd+(n3.b-.5)*.02))*gate*fade; 
      as=mix(as,vec3(.017,.016,.016),se*.93); asr=mix(asr,.66,se); an*=1.-.75*se; gB+=se*.003;
      // open hairline cracks and alligator fatigue near the edges
      float ck2=nz(P.yx*.13+(n3.rg-.5)*.03+.4), ck3=nz(P*.27+(n3.ba-.5)*.02);
      float cl=(1.-smoothstep(0.,.012,abs(ck2-.5)))*smoothstep(.52,.66,n1.a);
      cl=max(cl,(1.-smoothstep(0.,.02,abs(ck3-.5)))*smoothstep(.6,.72,n2.r*.6+n1.b*.4)*(.35+.65*smoothstep(-2.4,-.6,d)));
      as*=1.-.7*cl*fade*(1.-se); gB-=cl*fade*.004;
    }
    float oil=smoothstep(.66,.78,nz(P*.31+.2)*.75+n3.b*.25)*(.3+.7*smoothstep(-3.,-1.2,d))*town; as*=1.-.5*oil; asr-=.25*oil;
    // gutter silt, crumbled edge where there is no kerb
    float gt=smoothstep(-.8,.0,d+(n3.a-.5)*.45); as=mix(as,vec3(.2,.18,.15)*(.6+.7*n3.g)*(.6+.4*la),gt*mix(.35,.62,pav)); asr=mix(asr,.95,gt*.7);
    as*=1.-.45*smoothstep(-.09,.0,d)*pav;
    // ---- lane paint: exact lines from the lateral coordinate, worn on the stone tops, slight thickness
    float mkc=smoothstep(.4,.6,A.a), mke=smoothstep(1.4,1.6,A.a); if(mkc>.001){
      float fu=clamp(length(vec2(dFdx(u),dFdy(u))),.001,2.), fs=clamp(length(vec2(dFdx(A.b),dFdy(A.b))),.002,3.);
      float dash=clamp(.5-A.b/fs,0.,1.); if(fs>1.5)dash=mix(dash,.4,smoothstep(1.5,3.,fs));
      float c=cov(u,.07,fu)*dash*mkc, eg=cov(d+.38,.065,fw)*mke;
      float ghost=cov(u-.13,.065,fu)*clamp(.5-(A.b+.5)/fs,0.,1.)*mkc*smoothstep(.5,.6,n1.r)*.3;
      float wear=smoothstep(.27,.6,n3.r*.42+n2.b*.42+(1.-h)*.3+(1.-tr)*.06); float p=max(max(c,eg)*mix(.22,.95,wear),ghost*wear);
      as=mix(as,vec3(.49,.48,.445)*(.6+.4*la)*(.82+.3*n2.g)*ss,p); asr=mix(asr,.66,p); an*=1.-.45*p; gB+=p*.0022;
    }
    as=mix(as,mix(as,sat,.5),smoothstep(260.,520.,vd)*.5);
    col=mix(col,as,road); nn=mix(nn,an,road); rg=mix(rg,asr,road); hgt=mix(hgt,h,road); por=mix(por,.62-.35*tr,road); flood=mix(flood,1.,road);
    gut=road*pav*smoothstep(-.75-.5*n2.r,-.05,d);
  }
  col*=ao;
  wetten(P,vd,gut,hgt,por,flood,col,nn,rg);
  diffuseColor.rgb=col; gR=clamp(rg,.03,1.); gB*=1.-gWater; gN=vec3(nn*(1.-smoothstep(60.,260.,vd)*.8),1.);
}
`
export const TILE_NORMAL = /* glsl */`
{ vec3 T=normalize((viewMatrix*vec4(1.,0.,0.,0.)).xyz), Bt=normalize((viewMatrix*vec4(0.,0.,-1.,0.)).xyz); vec3 n0=normal;
  normal=normalize(mix(normal,normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz),gWater)+T*gN.x+Bt*gN.y);
  float bf=1.-smoothstep(6.,26.,length(vViewPosition));
  if(bf>.01){vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,n0),r2=cross(n0,sx);float dt=dot(sx,r1);vec2 db=clamp(vec2(dFdx(gB),dFdy(gB)),-.004,.004)*bf;vec3 g=sign(dt)*(db.x*r1+db.y*r2);normal=normalize(abs(dt)*normal-g);}
  // roughness from normal variance (mip-averaged length + screen-space spread) keeps far tarmac from sparkling
  vec3 da=dFdx(normal),db2=dFdy(normal); float kv=min((dot(da,da)+dot(db2,db2))*.35*(1.-.7*gWater),.16)+gVar*.45;
  roughnessFactor=sqrt(clamp(roughnessFactor*roughnessFactor+kv,0.,1.)); }
`
// ---- decals: painted symbols, iron covers, asphalt repairs
export const DEC_PARS = SURF + /* glsl */`
uniform sampler2D uAtlas; varying vec4 vL; varying vec4 vK;
`
export const DEC_MAP = /* glsl */`
float decMetal=0.;
{
  vec2 P=vWP.xz; vec2 U=vec2(P.x+vWP.y*.7,-P.y+vWP.y*.7); gDx=dFdx(U); gDy=dFdy(U); float vd=length(vViewPosition); vec3 V=normalize(cameraPosition-vWP); gB=0.; gVar=0.;
  vec2 L=vL.xy,H=vL.zw; float t=vK.x,sd=vK.y; vec2 fl=vec2(length(vec2(dFdx(L.x),dFdy(L.x))),length(vec2(dFdx(L.y),dFdy(L.y))));
  vec4 n1=nz4(P*.0113), n2=nz4(P*.067+.37), n3=nz4(P*.41+.11); float la,h,rr,ss; vec2 an; tarmac(U+sd*3.,V,vd,la,h,an,rr,ss);
  vec2 cu=clamp(vec2(L.x/H.x,-L.y/H.y)*.5+.5,0.,1.); vec2 auv=(vec2(mod(vK.z+.5,4.)-.5,floor((vK.z+.5)/4.))+cu)*vec2(.25,.5);
  vec4 at=texture2D(uAtlas,auv); float al=1.,rg=.8,por=.5,flood=1.; vec3 c=vec3(.5); vec2 nn=an;
  if(t<1.5){
    float cv=t<.5?cov(L.x,H.x,max(fl.x,.004))*cov(L.y,H.y,max(fl.y,.004)):at.a;
    float wear=smoothstep(.27,.6,n3.r*.42+n2.b*.42+(1.-h)*.3+(sd-.5)*.1); al=cv*mix(.14,.92,wear); c=vec3(.49,.48,.445)*(.6+.4*la)*(.82+.3*n2.g)*ss; c*=1.-.25*smoothstep(.5,.75,n1.a*.5+n3.g*.5); rg=.66; nn=an*.55; gB=al*.0022; por=.35;
  }else if(t<2.5){
    al=at.a; float ir=at.r; float rust=smoothstep(.45,.75,n3.g*.6+n2.r*.4); c=mix(vec3(.075,.073,.07),vec3(.12,.075,.045),rust*.6)*(.45+.8*ir); c=mix(c,vec3(.13,.125,.115)*la,step(.02,at.g-at.r)); rg=mix(.62,.42,ir)+.2*rust; decMetal=.55*(1.-rust*.6); nn=vec2(0.); gB=ir*.006; h=ir; por=.1;
  }else{
    vec2 q=H-abs(L); float e=min(q.x,q.y)+(n3.r-.5)*.03; float fa=max(max(fl.x,fl.y),.006); float in_=clamp(e/fa+.5,0.,1.), rim=1.-smoothstep(.035,.05+fa,abs(e)); al=max(in_*.96,rim*.9);
    float fresh=sd; c=mix(vec3(.05,.05,.052),vec3(.12,.118,.113),fresh)*mix(1.,la,.8)*(.85+.3*n2.g)*ss; c=mix(c,vec3(.018,.017,.017),rim*.9); rg=mix(mix(.78,.92,fresh),.68,rim); nn=an*mix(1.1,.3,rim); gB=in_*.004+rim*.002; por=.55;
  }
  wetten(P,vd,0.,h,por,flood,c,nn,rg); al*=1.-gWater*.35;
  if(al<.004)discard; diffuseColor=vec4(c,al); gR=clamp(rg,.03,1.); gN=vec3(nn*(1.-smoothstep(60.,260.,vd)*.8),1.); decMetal*=1.-gWater;
}
`
// coarse near field and far mountains
export const FAR_PARS = /* glsl */`
uniform sampler2D uCol; uniform float uFar; varying vec3 vWP; varying vec3 vWN;
${NOISE}
vec3 gBump; 
`
export const FAR_MAP = /* glsl */`
{
  vec2 P=vWP.xz; vec3 c=texture2D(uCol,vMapUv2).rgb; float vd=length(vViewPosition);
  float L=dot(c,vec3(.3,.59,.11));
  mat2 R1=mat2(.8,.6,-.6,.8),R2=mat2(.36,.93,-.93,.36); vec4 a=nz4(P*.00017), b=nz4(R1*P*.00083+.3), e=nz4(R2*P*.0039+.7), g=mix(nz4(R1*P*.0177+.2),nz4(P*.031+.6),.45);
  float slope=1.-normalize(vWN).y;
  gBump=vec3(0.);
  if(uFar>.5){
    float rock=smoothstep(.1,.3,slope+(b.r-.5)*.22+(e.g-.5)*.14);
    float forest=smoothstep(.0,.035,c.g-c.r*.93+(b.g-.5)*.05)*(1.-smoothstep(.12,.3,L))*(1.-rock*.65);
    vec3 rk=vec3(.33,.305,.27)*(.55+.55*e.r+.35*g.g);
    float strata=.5+.5*sin(vWP.y*.11+b.b*9.+e.b*3.); rk*=.82+.25*strata;
    vec3 fr=vec3(.045,.066,.032)*(.55+1.1*g.r);
    c=mix(c,c*(.6+.5*b.r+.3*e.r),.8);
    c=mix(c,mix(c,rk,.62),rock); float tr=smoothstep(.42,.56,e.a*.4+g.b*.6); c=mix(c,fr,forest*tr*.85);
    float s=.45+1.5*slope; gBump=vec3(b.r-.5,0.,b.g-.5)*2.1*s+vec3(e.r-.5,0.,e.g-.5)*1.5*s+vec3(g.r-.5,0.,g.g-.5)*.8*s*(1.-smoothstep(3000.,9000.,vd));
  }else{
    c*=.72+.3*e.r+.28*g.r; gBump=vec3(g.r-.5,0.,g.g-.5)*.5;
  }
  diffuseColor.rgb=c;
}
`
