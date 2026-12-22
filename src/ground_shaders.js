// GLSL for ground.js
export const NOISE = /* glsl */`
uniform sampler2D uNoise;
float nz(vec2 p){return texture2D(uNoise,p).r;}
vec4 nz4(vec2 p){return texture2D(uNoise,p);}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
`
export const TILE_PARS = /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uAlb; uniform sampler2DArray uNor;
uniform sampler2D uMaskA; uniform sampler2D uMaskB; uniform sampler2D uSat;
uniform vec4 uTile; uniform vec4 uSatExt;
varying vec3 vWP; varying vec3 vBase;
${NOISE}
vec2 gDx,gDy;
vec4 SA(float l,vec2 uv,float s){vec4 c=textureGrad(uAlb,vec3(uv*s,l),gDx*s,gDy*s);c.rgb=pow(c.rgb,vec3(2.2));return c;}
vec2 SN(float l,vec2 uv,float s){return textureGrad(uNor,vec3(uv*s,l),gDx*s,gDy*s).xy*2.-1.;}
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
vec3 gN; float gR;
`
export const TILE_MAP = /* glsl */`
{
  vec2 P=vWP.xz; vec2 U=vec2(P.x,-P.y); gDx=dFdx(U); gDy=dFdy(U);
  float vd=length(vViewPosition);
  vec2 muv=(P-uTile.xy)*uTile.z;
  vec4 A=texture2D(uMaskA,muv), B=texture2D(uMaskB,muv);
  if(B.b>.88) discard;
  float d=1.2-A.r*5.2;
  float aa=clamp(fwidth(d)*.75,.006,1.);
  float road=1.-smoothstep(-aa,aa,d);
  float gw=clamp(fwidth(A.g),.06,.5); float pav=smoothstep(.5-gw,.5+gw,A.g);
  vec4 n1=clamp((mix(nz4(P*.0113),nz4(mat2(.8,.6,-.6,.8)*P*.0029+.21),.5)-.5)*1.35+.5,0.,1.), n2=nz4(P*.067+.37), n3=nz4(P*.41+.11);
  float grassM=smoothstep(.35,.65,A.b+(n3.g-.5)*.35);
  vec3 sat=texture2D(uSat,vec2((P.x-uSatExt.x)*uSatExt.z,(P.y-uSatExt.y)*uSatExt.w)).rgb;
  float ao=1.-B.b*.75;
  vec3 col; vec2 nn=vec2(0.); float rg=.95;
  // ---- natural / yard base
  if(road<.999){
    vec4 dt=SA(4.,U,.38); vec4 dt2=SA(4.,U.yx+3.,.083);
    vec4 gr=SA(3.,U,.5); vec4 gr2=SA(3.,U.yx+7.,.11);
    vec3 dirt=dt.rgb*(.55+.9*lum(dt2.rgb)/.2*.5); dirt=mix(vec3(lum(dirt)),dirt,.7)*vec3(1.12,1.04,.92);
    vec3 grs=gr.rgb*(.6+.45*lum(gr2.rgb)/.16); 
    vec3 gl=vec3(lum(grs)); vec3 lush=mix(gl,grs,.6)*vec3(.29,.345,.2), dry=mix(gl,grs,.75)*vec3(.98,.9,.72);
    float veg=smoothstep(.42,.6,n2.r*.6+n1.g*.5);
    vec3 nat=mix(dirt*1.05,mix(dry,lush,smoothstep(.45,.65,n1.b)),veg);
    nat*=mix(vec3(1.),clamp(sat/max(lum(sat),.03),.6,1.5),.5);
    vec2 nd=SN(4.,U,.38), ng=SN(3.,U,.5);
    vec2 nnat=mix(nd,ng,veg);
    // tilled farmland
    if(vBase.y>.01){float f=sin(P.x*7.2+P.y*1.3+n2.g*2.);vec3 til=dirt*vec3(.72,.62,.52)*(.85+.25*f);til=mix(til,lush,.28*smoothstep(.2,.9,f));nat=mix(nat,til,vBase.y);nnat+=vec2(cos(P.x*7.2+P.y*1.3)*.5,0.)*vBase.y;}
    // town yards : compacted dirt + pale worn concrete
    float conM=smoothstep(.47,.53,n1.r*.7+n2.b*.3+(n3.r-.5)*.08);
    vec4 cc=SA(0.,U.yx+1.7,.27);
    vec3 con=vec3(.33,.305,.265)*(.62+.38*lum(cc.rgb)/.1*.55+.25*(n2.g-.5))*(.86+.3*n1.a);
    float cj=min(abs(fract(P.x*.25+.02*n2.r)-.5),abs(fract(P.y*.25)-.5))*4.; con*=(1.-.3*smoothstep(.5,.78,n2.r*.6+n3.a*.4))*mix(.72,1.,smoothstep(.0,.035,cj));
    float weeds=smoothstep(.6,.72,n2.a*.7+n3.b*.35);
    vec3 yard=mix(mix(dirt*1.12,lush*.95,weeds),con,conM);
    vec2 nyard=mix(mix(nd,ng,weeds),SN(0.,U.yx+1.7,.27)*.5,conM);
    col=mix(nat,yard,vBase.x); nn=mix(nnat,nyard,vBase.x)*.9; rg=.95;
    // lawns
    vec3 lawn=lush*mix(vec3(.9,1.,.85),vec3(1.45,1.25,1.05),smoothstep(.4,.7,n2.g)); lawn=mix(lawn,dirt*.8,smoothstep(.66,.8,n2.b*.6+n3.a*.4));
    col=mix(col,lawn,grassM); nn=mix(nn,ng*1.1,grassM);
    // gravelly shoulder where there is no sidewalk
    float sh=(1.-smoothstep(.25,1.05,d+(n3.g-.5)*.7)); col=mix(col,dirt*.95,sh*.8);
    col=mix(col,sat*1.15,smoothstep(240.,520.,vd)*.6*(1.-grassM*.5));
    // ---- paving
    if(pav>.001){
      float brick=step(.5,B.g); vec3 pc; vec2 pn; float pr;
      if(brick>.5){vec4 q=SA(2.,U,.62);vec4 q2=SA(2.,U.yx+5.,.093);pc=q.rgb*(.7+.3*lum(q2.rgb)/.06);pc=mix(vec3(lum(pc)),pc,.42)*4.7*vec3(1.01,1.,.98);pn=SN(2.,U,.62);pr=q.a;}
      else{vec4 q=SA(1.,U,.5);vec4 q2=SA(1.,U.yx+5.,.077);pc=q.rgb*(.55+.45*lum(q2.rgb)/.2);pc=mix(vec3(lum(pc)),pc,.6)*1.25;pn=SN(1.,U,.5);pr=q.a;}
      pc*=.78+.42*n1.g; pc*=1.-.2*smoothstep(.45,.8,n2.r); // stains
      pc=mix(pc,dirt*.85,.2*smoothstep(.5,.85,n2.a*.6+n3.g*.4));
      float gum=smoothstep(.78,.84,nz(P*1.9)); pc*=1.-.22*gum;
      col=mix(col,pc,pav); nn=mix(nn,pn*1.,pav); rg=mix(rg,clamp(pr*1.05,.6,1.),pav);
    }
    // ---- kerb (light concrete, bevelled toward the road)
    float kb=(1.-smoothstep(.2-aa,.2+aa,d))*pav;
    if(kb>.001){
      vec2 e=vec2(.22*uTile.z,0.);
      vec2 g=vec2(texture2D(uMaskA,muv-e.xy).r-texture2D(uMaskA,muv+e.xy).r,texture2D(uMaskA,muv-e.yx).r-texture2D(uMaskA,muv+e.yx).r);
      g/=max(length(g),1e-4);
      vec3 kc=vec3(.43,.405,.375)*(.72+.5*n3.r)*(.8+.35*n2.g);
      float face=1.-smoothstep(.03,.09,d); kc*=mix(1.,.62,face);
      float back=smoothstep(.17,.2,d); kc*=1.-.35*back;
      vec2 t=vec2(-g.y,g.x);
      col=mix(col,kc,kb); vec2 tn=vec2(-g.x,g.y)*face*1.5; nn=mix(nn,tn+(n3.gb-.5)*.3,kb); rg=mix(rg,.88,kb);
    }
  }
  // ---- asphalt
  if(road>.001){
    vec4 a=SA(0.,U,.42), a2=SA(0.,mat2(.8,.6,-.6,.8)*U,.127);
    float la=lum(a.rgb)/.1, lb=lum(a2.rgb)/.1;
    float tone=.62+.55*n1.r+.28*(n2.g-.5);
    vec3 as=vec3(.172,.168,.161)*mix(la,lb,.35)*tone;
    float asr=.9; vec2 an=SN(0.,U,.42)*.9+SN(0.,mat2(.8,.6,-.6,.8)*U,.127)*.35;
    // tyre polished tracks
    float tr=exp(-pow((d+1.35)*2.2,2.))+exp(-pow((d+3.05)*2.2,2.)); tr*=.6+.6*n1.b;
    as*=1.-.17*tr; asr-=.13*tr; an*=1.-.35*tr;
    // repaired rectangular patches
    vec2 q=mat2(.9945,.1045,-.1045,.9945)*P; vec2 cell=vec2(5.3,9.1); vec2 id=floor(q/cell); vec2 f=(fract(q/cell)-.5)*cell;
    float hh=h21(id); vec2 hs=vec2(.6+1.5*h21(id+7.1),.8+3.*h21(id+3.7)); vec2 off=(vec2(h21(id+1.3),h21(id+9.4))-.5)*vec2(1.2,2.);
    vec2 bx=abs(f-off)-hs; float bd=max(bx.x,bx.y)+(n3.r-.5)*.12; float on=step(hh,.1);
    float faa=clamp(fwidth(bd),.01,.6); float pt=(1.-smoothstep(-faa,faa,bd))*on;
    as=mix(as,as*(hh<.05?.66:.82),pt); float seam=(1.-smoothstep(.02,.05+faa,abs(bd)))*on; as*=1.-.45*seam;
    // cracks
    float fade=1.-smoothstep(25.,90.,vd);
    float ck=nz(P*.052+(n2.rg-.5)*.05), ck2=nz(P.yx*.13+(n3.rg-.5)*.03+.4);
    float cl=(1.-smoothstep(.0,.0065,abs(ck-.5)))*smoothstep(.45,.6,n1.a);
    cl=max(cl,(1.-smoothstep(0.,.013,abs(ck2-.5)))*smoothstep(.55,.68,n1.g)*.9);
    as*=1.-.62*cl*fade*(1.-pt); an+=(n3.ba-.5)*cl*fade;
    // oil spots, mostly along the parking edge
    float oil=smoothstep(.66,.78,nz(P*.31+.2)*.75+n3.b*.25)*(.35+.65*(1.-smoothstep(1.2,3.,-d))); as*=1.-.5*oil; asr-=.22*oil;
    // dusty, gritty gutter
    float gt=1.-smoothstep(.0,.75,-d+(n3.a-.5)*.4); as=mix(as,vec3(.205,.185,.155)*(.7+.6*n3.g),gt*.5);
    as*=1.-.3*(1.-smoothstep(.0,.07,-d))*pav;
    // paint
    float pw=clamp(fwidth(B.r)*.6,.09,.5); float p=smoothstep(.42-pw,.42+pw,B.r);
    float wear=smoothstep(.33,.56,n3.r*.5+la*.18+n2.b*.32); p*=.18+.74*wear; p*=1.-.75*pt;
    as=mix(as,vec3(.56,.55,.51)*(.75+.25*la),p); asr=mix(asr,.68,p); an*=1.-.4*p;
    as=mix(as,mix(as,sat,.5),smoothstep(260.,520.,vd)*.6);
    col=mix(col,as,road); nn=mix(nn,an,road); rg=mix(rg,asr,road);
  }
  col*=ao;
  diffuseColor.rgb=col; gR=clamp(rg,.35,1.); gN=vec3(nn*(1.-smoothstep(60.,260.,vd)*.7),1.);
}
`
export const TILE_NORMAL = /* glsl */`
{ vec3 T=normalize((viewMatrix*vec4(1.,0.,0.,0.)).xyz), Bt=normalize((viewMatrix*vec4(0.,0.,-1.,0.)).xyz);
  normal=normalize(normal+T*gN.x+Bt*gN.y); }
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
