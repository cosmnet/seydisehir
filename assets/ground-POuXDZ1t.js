import{a7 as Ie,Q as je,m as _e,x as Oe,z as De,a8 as Te,b as Fe,X as Se,B as Me,K as le,M as ae,a9 as $e,q as Ge,aa as He,a4 as pe,I as Ue,ab as ze,ac as Ve,a5 as ke,c as Ce}from"./three.core-ChLwibAH.js";const We=`
uniform sampler2D uNoise;
float nz(vec2 p){return texture2D(uNoise,p).r;}
vec4 nz4(vec2 p){return texture2D(uNoise,p);}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
`,Ye=`
precision highp sampler2DArray;
uniform sampler2DArray uAlb; uniform sampler2DArray uNor;
uniform sampler2D uMaskA; uniform sampler2D uMaskB; uniform sampler2D uSat;
uniform vec4 uTile; uniform vec4 uSatExt;
varying vec3 vWP; varying vec3 vBase;
${We}
vec2 gDx,gDy;
vec4 SA(float l,vec2 uv,float s){vec4 c=textureGrad(uAlb,vec3(uv*s,l),gDx*s,gDy*s);c.rgb=pow(c.rgb,vec3(2.2));return c;}
vec2 SN(float l,vec2 uv,float s){return textureGrad(uNor,vec3(uv*s,l),gDx*s,gDy*s).xy*2.-1.;}
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
vec3 gN; float gR;
`,Ke=`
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
`,Je=`
{ vec3 T=normalize((viewMatrix*vec4(1.,0.,0.,0.)).xyz), Bt=normalize((viewMatrix*vec4(0.,0.,-1.,0.)).xyz);
  normal=normalize(normal+T*gN.x+Bt*gN.y); }
`,Qe=`
uniform sampler2D uCol; uniform float uFar; varying vec3 vWP; varying vec3 vWN;
${We}
vec3 gBump; 
`,Xe=`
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
`,Ze={},qe="Seyit Harun Bulvarı",Ne=["asphalt","pave","brickpave","grass","dirt"],K=128,ie=2,ye=24,J=(c,z=0)=>{const f=Math.sin(c*127.1+z*311.7)*43758.5453;return f-Math.floor(f)},et=Ze&&"./"||"./",Ae=c=>et+c,Pe=c=>{const z=c.p[0],f=c.p[c.p.length-1];return c.p.length>5&&Math.hypot(z[0]-f[0],z[1]-f[1])<.5},ue=c=>c.n===qe&&!Pe(c),tt={secondary:1,tertiary:1,residential:1,living_street:1,unclassified:1,tertiary_link:1,secondary_link:1},fe={footway:1,path:1,pedestrian:1,steps:1};function at(c,z,f,d){const v=d[0]-f[0],x=d[1]-f[1],P=v*v+x*x||1e-9,g=Math.max(0,Math.min(1,((c-f[0])*v+(z-f[1])*x)/P)),i=f[0]+v*g,b=f[1]+x*g;return{d:Math.hypot(c-i,z-b),x:i,z:b}}function Be(c,z,f){let d={d:1e9};for(let v=0;v+1<f.length;v++){const x=at(c,z,f[v],f[v+1]);x.d<d.d&&(d=x)}return d}function ve(c,z){const f=[];let d=0;for(let v=0;v+1<c.length;v++){const x=c[v],P=c[v+1],g=Math.hypot(P[0]-x[0],P[1]-x[1]);if(g<1e-6)continue;const i=(P[0]-x[0])/g,b=(P[1]-x[1])/g;let m=d;for(;m<g;m+=z)f.push({x:x[0]+i*m,z:x[1]+b*m,dx:i,dz:b});d=m-g}return f}function ot(c){const z=c.roads.filter(ue),f=[],d=[];for(const g of z)(g.p[g.p.length-1][1]>g.p[0][1]?f:d).push(g);const v=c.roads.filter(g=>!ue(g)&&!fe[g.k]),x=[],P=[];for(const g of f){let i=[];const b=()=>{i.length>4&&(P.push(i),x.push(...i)),i=[]};for(const m of ve(g.p,2)){let p={d:1e9};for(const C of d){const k=Be(m.x,m.z,C.p);k.d<p.d&&(p=k)}const y=p.d-8.5-.1;let B=p.d<26&&y>.9;const D=(m.x+p.x)/2,w=(m.z+p.z)/2;if(B)for(const C of v){let k=!1;for(const S of C.p)if(Math.abs(S[0]-D)<260&&Math.abs(S[1]-w)<260){k=!0;break}if(k&&Be(D,w,C.p).d<C.w/2+2.4){B=!1;break}}if(!B){b();continue}const _=i[i.length-1];_&&Math.hypot(_.x-D,_.z-w)>5&&b(),i.push({x:D,z:w,dx:m.dx,dz:m.dz,w:Math.min(y,9)})}b()}return{all:x,runs:P}}function ge(c,z){const f=[],d=[],v=[],x=c[0]?.length||0;c.forEach(i=>i.forEach(b=>{f.push(b[0],b[1],b[2]),d.push(b[3],b[4])}));for(let i=0;i+1<c.length;i++)if(!c[i+1].brk)for(let b=0;b+1<x;b++){const m=i*x+b,p=m+1,y=m+x,B=y+1;v.push(m,p,y,p,B,y)}const P=new Me;P.setAttribute("position",new Ce(f,3)),P.setAttribute("uv",new Ce(d,2)),P.setIndex(v);const g=P.toNonIndexed();return g.computeVertexNormals(),P.dispose(),g}function Ee(){const c=document.createElement("canvas");c.width=256,c.height=64;const z=c.getContext("2d");z.fillStyle="#b3a69d",z.fillRect(0,0,256,64);for(let d=0;d<2600;d++){const v=J(d,3);z.fillStyle=v>.5?`rgba(255,246,236,${.05+.12*J(d,9)})`:`rgba(50,42,38,${.05+.16*J(d,5)})`,z.fillRect(J(d,1)*256,J(d,2)*64,1+3*J(d,4),1+2*J(d,6))}z.fillStyle="rgba(40,34,30,.85)",z.fillRect(0,0,3,64),z.fillStyle="rgba(60,52,46,.35)",z.fillRect(3,0,5,64);const f=new ze(c);return f.wrapS=f.wrapT=De,f.colorSpace=Se,f.anisotropy=8,f}function nt(c,z,f){const d=c.H,v=[],x=[];for(const y of z){const B=[];let D=0;y.forEach((k,S)=>{S&&(D+=Math.hypot(k.x-y[S-1].x,k.z-y[S-1].z)),B.push({...k,s:D})});const w=k=>{let S=0;for(;S<B.length-2&&B[S+1].s<k;)S++;const I=B[S],H=B[S+1],R=Math.max(0,Math.min(1,(k-I.s)/(H.s-I.s||1)));return{x:I.x+(H.x-I.x)*R,z:I.z+(H.z-I.z)*R,dx:I.dx,dz:I.dz,w:I.w+(H.w-I.w)*R}},_=new Set;for(let k=0;k<=D;k+=2)_.add(k);for(const k of[0,.03,.1,.22,.4,.65,1]){const S=Math.min(2.5,B[0].w/2);_.add(k*S),_.add(D-k*S)}let C=!0;for(const k of[..._].filter(S=>S>=0&&S<=D).sort((S,I)=>S-I)){const S=w(k),I=Math.min(2.5,S.w/2),H=Math.min(k,D-k);let R=S.w/2;H<I&&(R*=Math.max(.06,Math.sqrt(Math.max(0,1-(1-H/I)**2))));const oe=-S.dz,Z=S.dx,E=Math.min(.2,R*.8),j=(ee,se,xe)=>{const me=S.x+oe*ee,de=S.z+Z*ee;return[me,d(me,de)+se,de,k,xe]},Q=[j(-R,-.15,0),j(-R,.125,.5),j(-R+.03,.155,.6),j(-R+E,.155,1),j(-R+E,.06,1.2)],te=[j(R-E,.06,1.2),j(R-E,.155,1),j(R-.03,.155,.6),j(R,.125,.5),j(R,-.15,0)],ne=[...Q,...te];C&&(ne.brk=1),v.push(ne);const re=[j(-R+E,.1,0),j(-R*.45,.17,0),j(0,.2,0),j(R*.45,.17,0),j(R-E,.1,0)];re.forEach(ee=>{ee[3]=ee[0]*.45,ee[4]=ee[2]*.45}),C&&(re.brk=1),x.push(re),C=!1}}if(!v.length)return;const P=Ee(),g=ge(v.map(y=>y)),i=new ae(g,new pe({map:P,roughness:.9,side:ke})),b=c.tex?c.tex("dirt"):{},m=new ae(ge(x),new pe({map:b.map||null,normalMap:b.normalMap||null,color:7828331,roughness:1,side:ke}));i.receiveShadow=m.receiveShadow=!0,i.castShadow=!0,f.add(i,m);const p=[];for(const y of c.data.roads){if(!ue(y))continue;c.median;let B=!0,D=0;for(const w of ve(y.p,1.5)){D+=1.5;const _=y.w/2,C=w.x-w.dz*_,k=w.z+w.dx*_,S=w.x-w.dz*(_+.5),I=w.z+w.dx*(_+.5);let H=!0;for(const Z of c.data.roads){if(Z===y||fe[Z.k])continue;const E=Z.p;let j=!1;for(const Q of E)if(Math.abs(Q[0]-C)<260&&Math.abs(Q[1]-k)<260){j=!0;break}if(j&&Be(S,I,E).d<Z.w/2+.5){H=!1;break}}if(H&&C<14&&(k>-30&&k<-23||k>3&&k<15)&&(H=!1),!H){B=!0;continue}const R=(Z,E,j)=>{const Q=w.x-w.dz*(_+Z),te=w.z+w.dx*(_+Z);return[Q,d(Q,te)+E,te,D,j]},oe=[R(0,-.1,0),R(0,.075,.5),R(.03,.1,.6),R(.2,.1,1),R(.42,0,1.4)];B&&(oe.brk=1),B=!1,p.push(oe)}}if(p.length){const y=new ae(ge(p),i.material);y.receiveShadow=!0,f.add(y)}}function rt(c,z){const f=c.H,d=[],v=[];for(const g of c.data.water||[])try{const i=/canal|river/.test(g.k)?2:1.4;let b=!0,m=0;for(const p of ve(g.p,4)){if(m+=4,Math.abs(p.x)>3150||Math.abs(p.z)>3150){b=!0;continue}const y=f(p.x,p.z),B=(C,k,S)=>[p.x-p.dz*C,y+k,p.z+p.dx*C,m,S],D=(C,k,S)=>{const I=p.x-p.dz*C,H=p.z+p.dx*C;return[I,f(I,H)+k,H,m,S]},w=[D(-i-.55,-.12,0),D(-i-.5,.1,.2),D(-i-.2,.1,.6),B(-i+.35,-1,1.6),B(i-.35,-1,2),D(i+.2,.1,3),D(i+.5,.1,3.4),D(i+.55,-.12,3.6)],_=[B(-i+.1,-.55,0),B(i-.1,-.55,1)];b&&(w.brk=_.brk=1),b=!1,v.push(w),d.push(_)}}catch(i){console.warn("ground water",i.message)}if(!d.length)return;const x=new ae(ge(v),new pe({map:Ee(),color:13158078,roughness:.92,side:ke}));x.receiveShadow=!0;const P=new pe({color:2372911,roughness:.06,metalness:.15,transparent:!0,opacity:.93,side:ke});P.onBeforeCompile=g=>{g.uniforms.uTime=c.uniforms?.uTime||{value:0},g.vertexShader=g.vertexShader.replace("#include <common>",`#include <common>
varying vec3 vWP;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vWP=(modelMatrix*vec4(position,1.)).xyz;`),g.fragmentShader=g.fragmentShader.replace("#include <common>",`#include <common>
varying vec3 vWP;uniform float uTime;`).replace("#include <normal_fragment_maps>","{vec2 p=vWP.xz;float t=uTime;vec2 g=vec2(sin(p.x*5.1+p.y*2.3+t*2.1)+sin(p.x*-9.7+p.y*7.9+t*3.1)*.6,sin(p.y*6.1-p.x*3.1+t*1.7)+sin(p.y*11.3+p.x*8.3+t*2.7)*.6)*.035;normal=normalize(normal+(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz);}")},P.customProgramCacheKey=()=>"ground-water",z.add(x,new ae(ge(d),P))}async function st(c){const z=new Image;return z.src=c,await z.decode(),z}async function ct(c){const f=Ne.length,d=new Uint8Array(1024*1024*4*f),v=new Uint8Array(1024*1024*4*f),x=document.createElement("canvas");x.width=x.height=1024;const P=x.getContext("2d",{willReadFrequently:!0}),g=await Promise.all(Ne.flatMap(m=>["d","n","r"].map(p=>st(Ae(`tex/${m}_${p}.jpg`)).catch(()=>null)))),i=m=>m?(P.drawImage(m,0,0,1024,1024),P.getImageData(0,0,1024,1024).data):null;for(let m=0;m<f;m++){const p=i(g[m*3]),y=m*1024*1024*4;p?d.set(p,y):d.fill(120,y,y+1024*1024*4);const B=i(g[m*3+1]);B?v.set(B,y):v.fill(128,y,y+1024*1024*4);const D=i(g[m*3+2]);for(let w=0;w<1024*1024;w++)d[y+w*4+3]=D?D[w*4]:230}const b=m=>{const p=new $e(m,1024,1024,f);return p.format=Ge,p.type=He,p.wrapS=p.wrapT=De,p.minFilter=Te,p.magFilter=Fe,p.generateMipmaps=!0,p.anisotropy=c,p.needsUpdate=!0,p};for(let m=1;m<v.length;m+=4)v[m]=255-v[m];return{alb:b(d),nor:b(v)}}function lt(){const z=new Uint8Array(262144);for(let d=0;d<4;d++){const v=new Float32Array(65536);let x=1;for(let i=8;i<=128;i*=2,x*=.5)for(let b=0;b<256;b++)for(let m=0;m<256;m++){const p=m*i/256,y=b*i/256,B=Math.floor(p),D=Math.floor(y);let w=p-B,_=y-D;w=w*w*(3-2*w),_=_*_*(3-2*_);const C=(k,S)=>J(k%i+i*13+d*57,S%i+d*91);v[b*256+m]+=x*((C(B,D)*(1-w)+C(B+1,D)*w)*(1-_)+(C(B,D+1)*(1-w)+C(B+1,D+1)*w)*_)}let P=1e9,g=-1e9;for(const i of v)P=Math.min(P,i),g=Math.max(g,i);for(let i=0;i<256*256;i++)z[i*4+d]=255*(v[i]-P)/(g-P)}const f=new Oe(z,256,256);return f.wrapS=f.wrapT=De,f.minFilter=Te,f.magFilter=Fe,f.generateMipmaps=!0,f.anisotropy=4,f.needsUpdate=!0,f}async function ft(c){const{scene:z,data:f,H:d}=c,v=ot(f);c.median=v.all;const x=new Ie;x.name="ground",z.add(x);const P=(e,n)=>{try{n()}catch(a){console.warn("ground "+e+": "+(a.stack||a))}};P("median",()=>nt(c,v.runs,x)),P("water",()=>rt(c,x));const g=new Map,i=(e,n)=>e*100003+n;for(const e of f.buildings){const n=e.cx??e.p[0][0],a=e.cz??e.p[0][1],u=i(Math.floor(n/40),Math.floor(a/40));g.set(u,(g.get(u)||0)+1)}const b=(e,n)=>{const a=e/40-.5,u=n/40-.5,l=Math.floor(a),r=Math.floor(u),A=a-l,F=u-r;let s=0;for(let M=-1;M<=2;M++)for(let o=-1;o<=2;o++){const T=Math.max(0,1.5-Math.abs(M-A))*Math.max(0,1.5-Math.abs(o-F));s+=T*(g.get(i(l+M,r+o))||0)}return Math.min(1,Math.max(0,(s-.8)/3))},m=new Map,p=(e,n,a,u,l,r)=>{for(let A=Math.floor(a/K);A<=Math.floor(l/K);A++)for(let F=Math.floor(u/K);F<=Math.floor(r/K);F++){const s=A+","+F;let M=m.get(s);M||m.set(s,M={road:[],walk:[],area:[],line:[],zebra:[],clear:[],water:[]}),M[e].includes(n)||M[e].push(n)}},y=(e,n)=>{let a=1e9,u=1e9,l=-1e9,r=-1e9;for(const A of e)a=Math.min(a,A[0]),u=Math.min(u,A[1]),l=Math.max(l,A[0]),r=Math.max(r,A[1]);return[a-n,u-n,l+n,r+n]},B=new Map;f.roads.forEach((e,n)=>{try{if(!e.p||e.p.length<2||(e.k!=="track"&&p(fe[e.k]?"walk":"road",fe[e.k]?{p:e.p,w:e.w,brick:1}:e,...y(e.p,e.w/2+4)),fe[e.k]||e.k==="track"||e.k==="service"))return;if(e.p.forEach((a,u)=>{const l=a[0].toFixed(1)+","+a[1].toFixed(1);let r=B.get(l);r||B.set(l,r={x:a[0],z:a[1],a:[]});for(const A of[-1,1]){const F=e.p[u+A];if(F){const s=Math.hypot(F[0]-a[0],F[1]-a[1]);s>.3&&r.a.push({r:e,dx:(F[0]-a[0])/s,dz:(F[1]-a[1])/s,l:s})}}}),tt[e.k]){const a=ue(e);ve(e.p,14).push({x:e.p[e.p.length-1][0],z:e.p[e.p.length-1][1]});const l=[e.p[0]];let r=[];const A=e.w+2*(a?11:2.4),F=a||J(n,7)<.6?1:0,s=()=>{r.length>1&&p("walk",{p:r,w:A,brick:F},...y(r,A/2+2)),r=[]};for(let M=0;M+1<e.p.length;M++){const o=e.p[M],T=e.p[M+1],W=Math.hypot(T[0]-o[0],T[1]-o[1]),$=Math.max(1,Math.round(W/18));for(let G=0;G<$;G++){const V=G/$,O=(G+1)/$,U=[o[0]+(T[0]-o[0])*V,o[1]+(T[1]-o[1])*V],X=[o[0]+(T[0]-o[0])*O,o[1]+(T[1]-o[1])*O];b((U[0]+X[0])/2,(U[1]+X[1])/2)>.3?(r.length||r.push(U),r.push(X)):s()}}s()}/secondary|tertiary|trunk|primary/.test(e.k)&&!/link/.test(e.k)&&!Pe(e)&&p("line",e,...y(e.p,6))}catch(a){console.warn("ground road",a.message)}});for(const e of B.values()){if(e.a.length<3)continue;const n=Math.max(...e.a.map(u=>u.r.w)),a=e.a.filter(u=>/secondary|tertiary/.test(u.r.k));if(a.length&&(p("clear",{x:e.x,z:e.z,r:n/2+1.5},e.x-9,e.z-9,e.x+9,e.z+9),!(b(e.x,e.z)<.5)))for(const u of a){if(Pe(u.r)||u.l<16||!ue(u.r)&&J(e.x,e.z)>.55)continue;const l=n/2+4.2,r={x:e.x+u.dx*l,z:e.z+u.dz*l,dx:u.dx,dz:u.dz,w:u.r.w};p("zebra",r,r.x-8,r.z-8,r.x+8,r.z+8)}}for(const e of f.areas||[])e.p&&e.p.length>2&&p("area",e,...y(e.p,3));for(const e of f.water||[])e.p&&ve(e.p,30).forEach(n=>p("water",e,n.x-34,n.z-34,n.x+34,n.z+34));const D=e=>{const n=[];for(let a=Math.floor(1.15/e);a*e>-.55;a--)n.push(a*e);for(const a of[-.8,-1.1,-1.4,-1.8,-2.2,-2.7,-3.3,-4])a<n[n.length-1]-.1&&n.push(a);return n},w=e=>Math.round(255*Math.max(0,Math.min(1,(1.2-e)/5.2)));function _(e,n,a){const u=K+2*ie,l=a/u,r=m.get(Math.round(e/K)+","+Math.round(n/K)),A=()=>{const t=document.createElement("canvas");t.width=t.height=a;const h=t.getContext("2d",{alpha:!1});return h.fillStyle="#000",h.fillRect(0,0,a,a),h.setTransform(l,0,0,l,-(e-ie)*l,-(n-ie)*l),h.lineJoin=h.lineCap="round",[t,h]},[F,s]=A(),[M,o]=A(),T=(t,h,Y)=>{t.beginPath(),t.moveTo(h[0][0],h[0][1]);for(let L=1;L<h.length;L++)t.lineTo(h[L][0],h[L][1]);Y&&t.closePath()},W=(t,h)=>{for(const Y of t||[])try{h(Y)}catch{}},$=c.nearBuildings?c.nearBuildings(e-45,n-45,e+K+45,n+K+45):[],G=(r?.area||[]).filter(t=>t.k==="parking"||t.k==="bus_station"),V=D(1/l);V.forEach((t,h)=>{const Y=V[h+1]??t-.6,L=w((t+Y)/2);s.strokeStyle=s.fillStyle=`rgb(${L},0,0)`,W(r?.road,q=>{const he=q.w+2*t;he>.1&&(T(s,q.p),s.lineWidth=he,s.stroke())}),t>-1e-6&&W(G,q=>{T(s,q.p,1),t>1e-6?(s.lineWidth=2*t,s.stroke()):(s.fillStyle=`rgb(${w(-2.2)},0,0)`,s.fill())})}),s.globalCompositeOperation=o.globalCompositeOperation="lighter";const O=(t,h,Y,L)=>{s.strokeStyle=s.fillStyle="#0f0",T(s,t,L),L&&s.fill(),h&&(s.lineWidth=h,s.stroke()),Y&&(o.strokeStyle=o.fillStyle="#0f0",T(o,t,L),L&&o.fill(),h&&(o.lineWidth=h+.3,o.stroke()))};if(W(r?.walk,t=>O(t.p,t.w,t.brick)),W($,t=>{b(t.cx??t.p[0][0],t.cz??t.p[0][1])>.4&&(t.k!=="house"||J(t.id||0,2)<.5)&&O(t.p,t.sh?7:t.k==="apt"?3.4:1.8,t.sh||J(t.id||0,5)<.5,!0)}),W(r?.area,t=>{/fuel/.test(t.k)?O(t.p,9,1,!0):/school|hospital|commercial|university|fire_station/.test(t.k)?O(t.p,0,J(t.p[0][0])<.5,!0):/parking|bus_station/.test(t.k)&&O(t.p,2.4,1,!0)}),W(r?.area,t=>{/park$|green|meadow|cemetery|^grass|forest|pitch/.test(t.k)&&!/parking/.test(t.k)&&(s.fillStyle="#00f",T(s,t.p,1),s.fill())}),e<20&&e+K>-20&&n<0&&n+K>-30){const t=Y=>12.12+(Y+34.17)*.1035-4.25,h=[[t(-22)-5,-22],[t(-22)-2.5,-22],[t(1)-2.5,1],[t(1)-5,1]];T(s,h,1),s.globalCompositeOperation="multiply",s.fillStyle="#f0f",s.fill(),s.globalCompositeOperation="lighter",s.fillStyle="#00f",s.fill()}const U=(t,h,Y,L)=>{if(o.strokeStyle="#f00",o.lineWidth=Y,o.lineCap="butt",o.setLineDash(L||[]),!h)T(o,t.p);else{const q=t.p,he=[];for(let ce=0;ce<q.length;ce++){const be=q[Math.max(0,ce-1)],we=q[Math.min(q.length-1,ce+1)],Re=Math.hypot(we[0]-be[0],we[1]-be[1])||1;he.push([q[ce][0]-(we[1]-be[1])/Re*h,q[ce][1]+(we[0]-be[0])/Re*h])}T(o,he)}o.stroke(),o.setLineDash([])};W(r?.line,t=>{const h=ue(t);U(t,0,.16,/trunk|primary/.test(t.k)?[6,6]:[3,4.5]),(h||/trunk|primary/.test(t.k))&&(U(t,t.w/2-.35,.15),U(t,-(t.w/2-.35),.15))}),o.globalCompositeOperation="multiply",o.fillStyle="#0ff",W(r?.clear,t=>{o.beginPath(),o.arc(t.x,t.z,t.r,0,7),o.fill()}),W(r?.zebra,t=>{o.lineCap="butt",o.lineWidth=5.2,o.strokeStyle="#0ff",o.beginPath(),o.moveTo(t.x-t.dz*t.w/2,t.z+t.dx*t.w/2),o.lineTo(t.x+t.dz*t.w/2,t.z-t.dx*t.w/2),o.stroke()}),o.globalCompositeOperation="lighter",o.strokeStyle="#f00",o.lineWidth=.5,W(r?.zebra,t=>{for(let h=-t.w/2+.55;h<t.w/2-.3;h+=1){const Y=t.x-t.dz*h,L=t.z+t.dx*h;o.beginPath(),o.moveTo(Y-t.dx*1.6,L-t.dz*1.6),o.lineTo(Y+t.dx*1.6,L+t.dz*1.6),o.stroke()}}),o.lineJoin="round";for(const[t,h]of[[3,26],[1.6,34],[.7,44]])o.strokeStyle=`rgb(0,0,${h})`,o.lineWidth=t,W($,Y=>{T(o,Y.p,1),o.stroke()});o.strokeStyle="#00f",o.lineCap="butt",W(r?.water,t=>{T(o,t.p),o.lineWidth=/canal|river/.test(t.k)?4.3:3.1,o.stroke()});const X=t=>{const h=new ze(t);return h.flipY=!1,h.wrapS=h.wrapT=Ve,h.anisotropy=8,h.minFilter=Te,h.onUpdate=()=>{h.onUpdate=null,setTimeout(()=>{t.width=t.height=1},0)},h};return[X(F),X(M)]}const C=Math.min(8,c.renderer?.capabilities?.getMaxAnisotropy?.()||8),k=new je,S=e=>k.loadAsync(Ae(e)).then(n=>(n.flipY=!1,n.colorSpace=Se,n.anisotropy=4,n.needsUpdate=!0,n)),I=lt(),[H,R,oe,Z]=await Promise.all([ct(C),S("data/sat_near.jpg"),S("data/sat_far.jpg"),fetch(Ae("data/far.bin")).then(e=>e.arrayBuffer())]),E=f.satNear;function j(e,n,a){const u=new pe({roughness:1,metalness:0}),l=u.userData.u={uAlb:{value:H.alb},uNor:{value:H.nor},uMaskA:{value:e[0]},uMaskB:{value:e[1]},uSat:{value:R},uNoise:{value:I},uTile:{value:new Ue(n-ie,a-ie,1/(K+2*ie),0)},uSatExt:{value:new Ue(E.x0,E.z0,1/(E.x1-E.x0),1/(E.z1-E.z0))}};return u.onBeforeCompile=r=>{Object.assign(r.uniforms,l),r.vertexShader=r.vertexShader.replace("#include <common>",`#include <common>
attribute vec3 aBase; varying vec3 vWP; varying vec3 vBase;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vWP=(modelMatrix*vec4(position,1.)).xyz; vBase=aBase;`),r.fragmentShader=r.fragmentShader.replace("#include <common>",`#include <common>
`+Ye).replace("#include <map_fragment>",Ke).replace("#include <roughnessmap_fragment>","float roughnessFactor=gR;").replace("#include <normal_fragment_maps>",Je)},u.customProgramCacheKey=()=>"ground-tile",u}const Q=512,te=1024,ne=new Set,re=(e,n)=>Math.hypot(Math.max(e.x0-n.x,0,n.x-e.x0-K),Math.max(e.z0-n.z,0,n.z-e.z0-K));function ee(e,n){const a=ye+1,u=new Float32Array(a*a*3),l=new Float32Array(a*a*3),r=new Float32Array(a*a*3),A=[],F=K/ye;for(let $=0;$<a;$++)for(let G=0;G<a;G++){const V=e+G*F,O=n+$*F,U=($*a+G)*3;u[U]=V,u[U+1]=d(V,O),u[U+2]=O;const X=d(V-2,O)-d(V+2,O),t=d(V,O-2)-d(V,O+2),h=Math.hypot(X,4,t);l[U]=X/h,l[U+1]=4/h,l[U+2]=t/h;const Y=c.areaAt?c.areaAt(V,O):"";if(r[U]=b(V,O),r[U+1]=Y==="farmland"?1:0,G<ye&&$<ye){const L=$*a+G;A.push(L,L+a,L+1,L+1,L+a,L+a+1)}}const s=new Me;s.setAttribute("position",new le(u,3)),s.setAttribute("normal",new le(l,3)),s.setAttribute("aBase",new le(r,3)),s.setIndex(A);const M={x0:e,z0:n,res:Q,age:0};re(M,se)<60&&(M.res=te);const T=_(e,n,M.res),W=new ae(s,j(T,e,n));return W.receiveShadow=!0,W.name="ground-tile",M.mesh=W,ne.add(M),W}const se=new _e().copy(c.camera?.position||new _e);let xe=null;c.makeChunks&&(xe=c.makeChunks({size:K,radius:520,build:(e,n)=>{try{return ee(e,n)}catch(a){return console.warn("ground tile "+(a.stack||a)),null}}}));function me(e,n){const a=new pe({roughness:1,metalness:0});return a.onBeforeCompile=u=>{Object.assign(u.uniforms,{uCol:{value:e},uNoise:{value:I},uFar:{value:n}}),u.vertexShader=u.vertexShader.replace("#include <common>",`#include <common>
varying vec3 vWP; varying vec3 vWN; varying vec2 vMapUv2;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vWP=position; vWN=normal; vMapUv2=uv;`),u.fragmentShader=u.fragmentShader.replace("#include <common>",`#include <common>
varying vec2 vMapUv2;
`+Qe).replace("#include <map_fragment>",Xe).replace("#include <normal_fragment_maps>","normal=normalize(normal+(viewMatrix*vec4(gBump,0.)).xyz);")},a.customProgramCacheKey=()=>"ground-far",a}const de=(e,n,a,u,l,r,A,F)=>{const s=new Float32Array(e*n*3),M=new Float32Array(e*n*2),o=new Uint32Array((e-1)*(n-1)*6);let T=0;for(let $=0;$<n;$++)for(let G=0;G<e;G++){const V=a+G*l,O=u+$*r,U=$*e+G;s[U*3]=V,s[U*3+1]=A(V,O,G,$),s[U*3+2]=O;const X=F(V,O);M[U*2]=X[0],M[U*2+1]=X[1],G<e-1&&$<n-1&&(o[T++]=U,o[T++]=U+e,o[T++]=U+1,o[T++]=U+1,o[T++]=U+e,o[T++]=U+e+1)}const W=new Me;return W.setAttribute("position",new le(s,3)),W.setAttribute("uv",new le(M,2)),W.setIndex(new le(o,1)),W.computeVertexNormals(),W},N=f.far;P("nearfield",()=>{const u=document.createElement("canvas");u.width=u.height=3072;const l=u.getContext("2d",{alpha:!1});l.setTransform(.48,0,0,.48,3200*.48,3200*.48),l.imageSmoothingQuality="high",N&&l.drawImage(oe.image,N.x0,N.z0,N.x1-N.x0,N.z1-N.z0),l.drawImage(R.image,E.x0,E.z0,E.x1-E.x0,E.z1-E.z0),l.lineJoin=l.lineCap="round";for(const s of f.roads)fe[s.k]||(l.strokeStyle=s.k==="track"?"rgba(168,150,124,.7)":"rgba(112,110,106,.9)",l.lineWidth=Math.max(s.w,4),l.beginPath(),s.p.forEach((M,o)=>o?l.lineTo(M[0],M[1]):l.moveTo(M[0],M[1])),l.stroke());const r=new ze(u);r.flipY=!1,r.colorSpace=Se,r.anisotropy=8;const A=321,F=new ae(de(A,A,-3200,-3200,20,20,(s,M,o,T)=>d(s,M)-(o===0||T===0||o===A-1||T===A-1?30:1),(s,M)=>[(s+3200)/(2*3200),(M+3200)/(2*3200)]),me(r,0));F.name="ground-near",x.add(F)}),P("far",()=>{if(!N)return;const e=new Float32Array(Z),n=(N.x1-N.x0)/(N.w-1),a=(N.z1-N.z0)/(N.h-1),u=new ae(de(N.w,N.h,N.x0,N.z0,n,a,(l,r,A,F)=>{const s=Math.max(Math.abs(l),Math.abs(r)),M=Math.min(1,Math.max(0,(s-2950)/250));return e[F*N.w+A]-40*(1-M)},(l,r)=>[(l-N.x0)/(N.x1-N.x0),(r-N.z0)/(N.z1-N.z0)]),me(oe,1));u.name="ground-far",u.frustumCulled=!1,x.add(u)});let Le=0;return{update(e,n){if(n&&se.copy(n),xe?.update(se),++Le%8)return;let a=null,u=1e9;for(const l of ne){if(!l.mesh.parent){if(++l.age>4){const A=l.mesh.material.userData.u;A.uMaskA.value.dispose(),A.uMaskB.value.dispose(),l.mesh.material.dispose(),ne.delete(l)}continue}const r=re(l,se);(l.res===Q&&r<45||l.res===te&&r>190)&&r<u&&(u=r,a=l)}if(a){a.res=a.res===Q?te:Q;const l=a.mesh.material.userData.u,r=[l.uMaskA.value,l.uMaskB.value],A=_(a.x0,a.z0,a.res);l.uMaskA.value=A[0],l.uMaskB.value=A[1],r[0].dispose(),r[1].dispose()}}}}export{ft as create};
