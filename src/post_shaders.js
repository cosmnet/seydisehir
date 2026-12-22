// GLSL of the cinematic pipeline (post.js)
import { WET_GLSL } from './wet.glsl.js'
export const VS = `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`
const COM = /* glsl */`
varying vec2 v;
uniform highp sampler2D tD; uniform mat4 uIP,uMW; uniform vec2 uNF;
float linZ(float d){return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-(d*2.-1.)*(uNF.y-uNF.x));}
vec3 vpos(vec2 uv,float d){vec4 p=uIP*vec4(uv*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 sane(vec3 c){return vec3(c.r>=0.?min(c.r,160.):0.,c.g>=0.?min(c.g,160.):0.,c.b>=0.?min(c.b,160.):0.);}
`
const GROUND = /* glsl */`
uniform sampler2D tG; uniform vec4 uG;
vec3 groundAt(vec2 p){vec2 q=(p-uG.xy)*uG.z;vec2 g=texture2D(tG,q).rg;vec2 e=min(q,1.-q);return vec3(g.r+uG.w,g.g,step(0.,min(e.x,e.y)));}
`
// ---------------------------------------------------------------- screen-space reflections (half res)
export const SSR = COM + GROUND + WET_GLSL + /* glsl */`
uniform sampler2D tS; uniform mat4 uP,uV; uniform vec2 uFull; uniform float uWet,uRain,uTime,uDry;
vec2 ripple(vec2 p,float t){vec2 r=vec2(0.);for(int k=0;k<2;k++){vec2 q=p*(2.3+float(k)*1.7)+float(k)*7.3;vec2 c=floor(q),f=fract(q)-.5;float h=wetH(c),ph=fract(t*(.9+.5*h)+h*7.);vec2 o=(vec2(wetH(c+3.1),wetH(c+9.7))-.5)*.5;vec2 e=f-o;float l=length(e)+1e-4;r+=e/l*sin((l-ph*.45)*46.)*exp(-abs(l-ph*.45)*22.)*(1.-ph);}return r;}
void main(){
 gl_FragColor=vec4(0.);
 ivec2 ip=ivec2(gl_FragCoord.xy)*2;vec2 uv=(vec2(ip)+.5)/uFull;float d=texelFetch(tD,ip,0).r;if(d>=1.)return;
 vec3 P=vpos(uv,d);float dist=-P.z;if(dist>240.)return;
 vec3 W=(uMW*vec4(P,1.)).xyz;vec3 g=groundAt(W.xz);float dh=abs(W.y-g.x);float tol=.26+dist*.004;if(g.z<.5||dh>tol)return;
 vec2 px=1./uFull;
 float dl=texelFetch(tD,ip-ivec2(1,0),0).r,dr=texelFetch(tD,ip+ivec2(1,0),0).r,db=texelFetch(tD,ip-ivec2(0,1),0).r,dt=texelFetch(tD,ip+ivec2(0,1),0).r;
 vec3 ax=abs(dl-d)<abs(dr-d)?P-vpos(uv-vec2(px.x,0.),dl):vpos(uv+vec2(px.x,0.),dr)-P;
 vec3 ay=abs(db-d)<abs(dt-d)?P-vpos(uv-vec2(0.,px.y),db):vpos(uv+vec2(0.,px.y),dt)-P;
 vec3 Nw=normalize(mat3(uMW)*cross(ax,ay));float flat_=smoothstep(mix(.86,.4,clamp(dist/110.,0.,1.)),mix(.97,.8,clamp(dist/110.,0.,1.)),Nw.y);if(flat_<.01)return;
 float road=1.-smoothstep(.2,1.2,g.y),near=1.-smoothstep(3.,7.,g.y);
 float q=puddleAmt(W.xz,uWet)*mix(.12,1.,near),w=wetFilm(W.xz,uWet)*mix(.08,1.,near);w=max(w,q);
 vec3 V=normalize(P);
 float micro=(1.-q);vec2 nn=(vec2(wetN(W.xz*9.),wetN(W.zx*9.+5.))-.5)*.05*micro+(vec2(wetN(W.xz*1.3+uTime*.6),wetN(W.zx*1.3-uTime*.5))-.5)*.006*q;
 if(uRain>.01&&dist<45.)nn+=ripple(W.xz,uTime)*.055*uRain*q*(1.-dist/45.);
 vec3 N=normalize(mat3(uV)*normalize(vec3(nn.x,1.,nn.y)));
 float c=clamp(-dot(V,N),0.,1.),k=1.-c,F=.02+.98*k*k*k*k*k;
 float dry=(1.-w)*road*uDry*k*k*k*k*k*k;
 float st=(F*(q*1.+(1.-q)*w*.62)+dry)*flat_*(1.-smoothstep(tol*.6,tol,dh))*(1.-smoothstep(150.,240.,dist));
 if(st<.006)return;
 float rough=mix(mix(.5,.26,w),.025,q);
 vec3 R=reflect(V,N);float L=140.;if(P.z+R.z*L>-uNF.x*1.5)L=(-uNF.x*1.5-P.z)/R.z;
 vec4 h0=uP*vec4(P,1.),h1=uP*vec4(P+R*L,1.);float k0=1./h0.w,k1=1./h1.w;vec2 s0=h0.xy*k0*.5+.5,s1=h1.xy*k1*.5+.5,ds=s1-s0;
 float tm=1.;if(abs(ds.x)>1e-5)tm=min(tm,((ds.x>0.?1.:0.)-s0.x)/ds.x);if(abs(ds.y)>1e-5)tm=min(tm,((ds.y>0.?1.:0.)-s0.y)/ds.y);
 float jit=ign(gl_FragCoord.xy),t=0.,tp=0.,zp=h0.w;bool hit=false;float bias=.03+dist*.004;
 for(int i=0;i<28;i++){float a=(float(i)+.35+jit*.65)/28.;t=tm*a*sqrt(a);vec2 s=s0+ds*t;float zr=1./mix(k0,k1,t),zs=linZ(textureLod(tD,s,0.).r),dz=zr-zs;
  if(dz>bias&&dz<max((zr-zp)*1.6,.0)+.7+zr*.02){hit=true;break;}tp=t;zp=zr;}
 vec2 hs;float hd=60.,conf=1.;
 if(hit){float lo=tp,hi=t;for(int i=0;i<5;i++){float m=.5*(lo+hi);float zr=1./mix(k0,k1,m);if(zr-linZ(textureLod(tD,s0+ds*m,0.).r)>bias*.5)hi=m;else lo=m;}hs=s0+ds*hi;hd=distance(P,vpos(hs,textureLod(tD,hs,0.).r));}
 else{vec4 hi=uP*vec4(R,0.);if(hi.w<=0.)return;hs=hi.xy/hi.w*.5+.5;if(min(hs.x,hs.y)<0.||max(hs.x,hs.y)>1.||textureLod(tD,hs,0.).r<1.)return;hd=300.;}
 vec2 e=min(hs,1.-hs);conf*=smoothstep(0.,.09,e.x)*smoothstep(0.,.1,1.-hs.y);
 // stretched glossy lobe: long vertically, thin horizontally, wider with distance to the reflected object
 float sp=rough*hd/(hd+dist)*.16+.0006;vec3 col=vec3(0.);float ws=0.;
 for(int i=0;i<7;i++){float a=(float(i)-3.+jit-.5)/3.;float wg=exp(-a*a*1.6);vec2 o=vec2((fract(jit*7.+float(i)*.618)-.5)*sp*.35,a*sp);vec3 s=sane(textureLod(tS,clamp(hs+o,px,1.-px),0.).rgb);s/=1.+lum(s)*.03;col+=s*wg;ws+=wg;}
 col/=ws;st*=conf;gl_FragColor=vec4(col*st,st);
}`
export const SSRBLUR = COM + /* glsl */`
uniform sampler2D tR; uniform vec2 uPx;
void main(){vec4 c=texture2D(tR,v)*.24;float z=linZ(texture2D(tD,v).r),w=.24;
 for(int i=0;i<8;i++){vec2 o=i==0?vec2(0.,1.2):i==1?vec2(0.,-1.2):i==2?vec2(1.1,.3):i==3?vec2(-1.1,-.3):i==4?vec2(.5,2.6):i==5?vec2(-.5,-2.6):i==6?vec2(-.9,1.5):vec2(.9,-1.5);
  vec2 s=v+o*uPx;float zz=linZ(texture2D(tD,s).r),g=.12*exp(-abs(zz-z)/(.05*z+.05));c+=texture2D(tR,s)*g;w+=g;}
 gl_FragColor=c/w;}`
// ---------------------------------------------------------------- HDR composite: AO + SSR + aerial haze, alpha = 0 on the hero car
export const COMP = COM + GROUND + /* glsl */`
uniform sampler2D tS,tAO,tR; uniform float uEx,uHaze,uHazeSun,uHQ,uCarOn,uCloseFade; uniform vec3 uFog,uSunC,uSunD,uCam; uniform mat4 uCarI;
void main(){
 vec4 s4=texture2D(tS,v);vec3 c=sane(s4.rgb);float d=texture2D(tD,v).r,a=1.,tr=clamp(s4.a,0.,1.);tr*=tr; // tr = transmittance of smoke/spray in front of the surface
 vec3 P=vpos(v,d);vec3 W=(uMW*vec4(P,1.)).xyz;
 if(uHQ>.5){float ao=d<1.?texture2D(tAO,v).r:1.;float l=lum(c)*uEx;ao=mix(1.,mix(ao,1.,smoothstep(.35,1.6,l)*.7),tr);
  vec3 al=clamp(c*uEx,0.,1.)*.55;c*=pow(vec3(ao),1.-al); // cheap multi-bounce tint
  vec4 r=texture2D(tR,v)*tr;c=c*(1.-r.a)+r.rgb;}
 if(d<1.){float D=length(P);vec3 V=normalize(W-uCam);float s=max(dot(V,uSunD),0.);
  float hz=1.-exp(-max(D-18.,0.)*uHaze*mix(1.,.45,clamp((W.y-uCam.y)/220.,0.,1.)));
  vec3 hc=uFog*(1.+.25*pow(s,4.))+uSunC*(pow(s,7.)*.55+pow(s,48.)*.9)*uHazeSun;c=mix(c,hc,hz);
  if(uCarOn>.5){vec3 q=abs((uCarI*vec4(W,1.)).xyz-vec3(0.,.25,0.));if(q.x<1.14&&q.z<2.55&&q.y<1.15&&W.y>groundAt(W.xz).x+.09)a=0.;}}
 gl_FragColor=vec4(c,a);
}`
// ---------------------------------------------------------------- bloom: 13-tap down, 9-tap tent up
export const DOWN = /* glsl */`
varying vec2 v;uniform sampler2D tI;uniform vec2 uPx;uniform float uK;
float w(vec3 c){return 1./(1.+uK*max(c.r,max(c.g,c.b)));}
void main(){vec2 p=uPx;
 vec3 a=texture2D(tI,v+p*vec2(-2.,2.)).rgb,b=texture2D(tI,v+p*vec2(0.,2.)).rgb,c=texture2D(tI,v+p*vec2(2.,2.)).rgb,d=texture2D(tI,v+p*vec2(-2.,0.)).rgb,e=texture2D(tI,v).rgb,f=texture2D(tI,v+p*vec2(2.,0.)).rgb,g=texture2D(tI,v+p*vec2(-2.,-2.)).rgb,h=texture2D(tI,v+p*vec2(0.,-2.)).rgb,i=texture2D(tI,v+p*vec2(2.,-2.)).rgb,j=texture2D(tI,v+p*vec2(-1.,1.)).rgb,k=texture2D(tI,v+p*vec2(1.,1.)).rgb,l=texture2D(tI,v+p*vec2(-1.,-1.)).rgb,m=texture2D(tI,v+p*vec2(1.,-1.)).rgb;
 vec3 A=(j+k+l+m)*.25,B=(a+b+d+e)*.25,C=(b+c+e+f)*.25,D=(d+e+g+h)*.25,E=(e+f+h+i)*.25;
 float wa=.5*w(A),wb=.125*w(B),wc=.125*w(C),wd=.125*w(D),we=.125*w(E);
 gl_FragColor=vec4((A*wa+B*wb+C*wc+D*wd+E*we)/(wa+wb+wc+wd+we),1.);}`
export const UP = /* glsl */`
varying vec2 v;uniform sampler2D tI,tB;uniform vec2 uPx;uniform float uK;
void main(){vec2 p=uPx;vec3 s=texture2D(tI,v).rgb*4.;
 s+=(texture2D(tI,v+vec2(p.x,0.)).rgb+texture2D(tI,v-vec2(p.x,0.)).rgb+texture2D(tI,v+vec2(0.,p.y)).rgb+texture2D(tI,v-vec2(0.,p.y)).rgb)*2.;
 s+=texture2D(tI,v+p).rgb+texture2D(tI,v-p).rgb+texture2D(tI,v+vec2(p.x,-p.y)).rgb+texture2D(tI,v+vec2(-p.x,p.y)).rgb;
 gl_FragColor=vec4(mix(texture2D(tB,v).rgb,s/16.,uK),1.);}`
export const EXPO = /* glsl */`
varying vec2 v;uniform sampler2D tI,tPrev;uniform vec4 uE;uniform float uRate;
void main(){float s=0.,w=0.;for(int y=0;y<8;y++)for(int x=0;x<12;x++){vec2 p=(vec2(float(x),float(y))+.5)/vec2(12.,8.);vec3 c=texture2D(tI,p).rgb;float l=dot(c,vec3(.2126,.7152,.0722));vec2 q=(p-vec2(.5,.42))*vec2(1.5,1.7);float g=exp(-dot(q,q)*1.6)+.08;s+=log2(clamp(l,.002,uE.w))*g;w+=g;}
 float t=clamp(uE.x/exp2(s/w),uE.y,uE.z);float o=texture2D(tPrev,vec2(.5)).r;if(!(o>0.))o=t;gl_FragColor=vec4(exp2(mix(log2(o),log2(t),uRate)));}`
// ---------------------------------------------------------------- light shafts (quarter res, 2 passes)
export const SHAFT = COM + /* glsl */`
uniform vec3 uSun;uniform float uAsp;
void main(){float s=0.,w=0.,j=ign(gl_FragCoord.xy);vec2 D=(uSun.xy-v)*.96;
 for(int i=0;i<28;i++){float a=(float(i)+j)/28.;vec2 p=v+D*a;vec2 q=(p-uSun.xy)*vec2(uAsp,1.);float g=exp(-dot(q,q)*5.)*.7+exp(-length(q)*16.)*1.6;float wt=1.-a*.45;s+=step(1.,texture2D(tD,clamp(p,.002,.998)).r)*g*wt;w+=wt;}
 gl_FragColor=vec4(s/w);}`
export const SHAFTB = /* glsl */`
varying vec2 v;uniform sampler2D tI;uniform vec3 uSun;
void main(){vec2 D=(uSun.xy-v)/28.*1.4;float s=0.;for(int i=0;i<9;i++)s+=texture2D(tI,v+D*(float(i)-4.)/4.).r;gl_FragColor=vec4(s/9.);}`
// ---------------------------------------------------------------- merged HDR -> display: motion blur, dof, bloom, shafts, flare, exposure, tone curve, grade
export const TONE = COM + /* glsl */`
uniform sampler2D tC,tB0,tB,tF,tL,tE;uniform mat4 uPVP,uCarD;uniform float uMB,uBloom,uDof,uShaft,uFlare,uSat,uCon,uVig,uAsp,uFrame,uGain,uHQ;uniform vec3 uShC,uHi,uSh;uniform vec2 uRes;
vec3 gt(vec3 x){const float m=.22,l=.4,c=1.36;const float l0=(1.-m)*l,S0=m+l0,C2=1./(1.-S0);vec3 w0=1.-smoothstep(0.,m,x),w2=step(S0,x),w1=1.-w0-w2;return m*pow(x/m,vec3(c))*w0+x*w1+(1.-(1.-S0)*exp(-C2*(x-S0)))*w2;}
vec3 ghost(vec2 uv){vec2 e=abs(uv-.5)*2.;float f=smoothstep(1.,.25,max(e.x,e.y));vec3 c=texture2D(tF,uv).rgb*texture2D(tE,vec2(.5)).r;return max(c-4.,0.)*f;}
void main(){
 vec4 C=texture2D(tC,v);vec3 c=C.rgb;float d=texture2D(tD,v).r;
 if(uHQ>.5){vec3 P=vpos(v,d);float z=-P.z;
  if(uMB>.001){vec4 W=uMW*vec4(P,1.);if(C.a<.5)W=uCarD*W;vec4 q=uPVP*W;vec2 vel=q.w>0.?(v-(q.xy/q.w*.5+.5))*uMB:vec2(0.);float l=length(vel*vec2(uAsp,1.));if(l>.045)vel*=.045/l;
   if(length(vel*uRes)>.7){float j=ign(gl_FragCoord.xy)-.5,n=1.;for(int i=0;i<10;i++){float a=(float(i)+.5+j)/10.-.5;vec4 s=texture2D(tC,v+vel*a);float g=C.a>.5?s.a:1.;c+=s.rgb*g;n+=g;}c/=n;}}
  c=mix(c,texture2D(tB0,v).rgb,uDof*smoothstep(140.,900.,z)*step(d,.9999999)*C.a);}
 c=mix(c,texture2D(tB,v).rgb,uBloom);
 if(uShaft>.0005)c+=uShC*texture2D(tL,v).r*uShaft;
 float ex=texture2D(tE,vec2(.5)).r*uGain;c*=ex;
 if(uFlare>.0005){vec2 o=v-.5;c+=(ghost(.5-o*.55)*vec3(1.,.55,.25)+ghost(.5-o*1.25)*vec3(.35,.8,.5)*.7+ghost(.5-o*2.4)*vec3(.3,.45,1.)*.5+ghost(.5+o*.6)*vec3(.9,.4,.6)*.35)*uFlare;}
 vec2 q=(v-.5)*vec2(mix(1.,uAsp,.35),1.);c*=mix(1.,1./pow(1.+dot(q,q)*.9,2.),uVig);
 // filmic curve, 40% hue preserving
 float pk=max(c.r,max(c.g,c.b))+1e-5;vec3 a=gt(c),b=c/pk*gt(vec3(pk)).r;b=mix(b,vec3(1.),smoothstep(1.,9.,pk)*.85);c=mix(a,b,.4);
 c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
 float l=dot(c,vec3(.299,.587,.114));
 c=mix(c,mix(c*c*(3.-2.*c),c,.35),uCon);                       // contrast
 float ms=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));c=mix(vec3(dot(c,vec3(.299,.587,.114))),c,uSat+(1.-ms)*.10); // saturation + vibrance
 float sh=(1.-l)*(1.-l)*smoothstep(0.,.12,l);c=c+uSh*sh;c*=mix(vec3(1.),uHi,smoothstep(.25,.95,l)); // split tone
 c=clamp(c,0.,1.);float n=ign(gl_FragCoord.xy+uFrame*5.588)-.5;c+=n/255.;
 gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));
}`
// ---------------------------------------------------------------- FXAA + CAS + lens (rain, CA, grain)
export const FINAL = /* glsl */`
varying vec2 v;uniform sampler2D tI,tSoft;uniform vec2 uPx;uniform float uRain,uSpeed,uTime,uAsp,uFrame,uSharp,uGrain;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float L(vec2 p){return textureLod(tI,p,0.).a;}
vec3 fxaa(vec2 uv){vec4 M=textureLod(tI,uv,0.);vec4 tN=textureLod(tI,uv+vec2(0.,uPx.y),0.),tS=textureLod(tI,uv-vec2(0.,uPx.y),0.),tE=textureLod(tI,uv+vec2(uPx.x,0.),0.),tW=textureLod(tI,uv-vec2(uPx.x,0.),0.);
 float m=M.a,n=tN.a,s=tS.a,e=tE.a,w=tW.a,mx=max(m,max(max(n,s),max(e,w))),mn=min(m,min(min(n,s),min(e,w))),r=mx-mn;
 vec3 c4n=min(M.rgb,min(min(tN.rgb,tS.rgb),min(tE.rgb,tW.rgb))),c4x=max(M.rgb,max(max(tN.rgb,tS.rgb),max(tE.rgb,tW.rgb)));
 vec3 amp=sqrt(clamp(min(c4n,1.-c4x)/max(c4x,1e-3),0.,1.))*(-1./mix(9.,5.,uSharp));vec3 cas=clamp((M.rgb+(tN.rgb+tS.rgb+tE.rgb+tW.rgb)*amp)/(1.+4.*amp),0.,1.);
 if(r<max(.05,mx*.13))return cas;
 float ne=L(uv+uPx),sw=L(uv-uPx),nw=L(uv+vec2(-uPx.x,uPx.y)),se=L(uv+vec2(uPx.x,-uPx.y));
 float eh=abs(nw+sw-2.*w)+2.*abs(n+s-2.*m)+abs(ne+se-2.*e),ev=abs(nw+ne-2.*n)+2.*abs(w+e-2.*m)+abs(sw+se-2.*s);bool hz=eh>=ev;
 float l1=hz?s:w,l2=hz?n:e,g1=abs(l1-m),g2=abs(l2-m);float st=hz?uPx.y:uPx.x,gs=.25*max(g1,g2),la;if(g1>=g2){st=-st;la=.5*(l1+m);}else la=.5*(l2+m);
 vec2 u=uv;if(hz)u.y+=st*.5;else u.x+=st*.5;vec2 o=hz?vec2(uPx.x,0.):vec2(0.,uPx.y);
 vec2 a=u-o,b=u+o;float ea=L(a)-la,eb=L(b)-la;bool da=abs(ea)>=gs,db=abs(eb)>=gs;
 for(int i=0;i<9;i++){if(da&&db)break;float q=i<4?1.:i<6?2.:4.;if(!da){a-=o*q;ea=L(a)-la;da=abs(ea)>=gs;}if(!db){b+=o*q;eb=L(b)-la;db=abs(eb)>=gs;}}
 float xa=hz?uv.x-a.x:uv.y-a.y,xb=hz?b.x-uv.x:b.y-uv.y;bool ia=xa<xb;float off=.5-min(xa,xb)/(xa+xb);bool ok=((ia?ea:eb)<0.)!=(m<la);off=ok?off:0.;
 float av=(2.*(n+s+e+w)+ne+nw+se+sw)/12.,sb=clamp(abs(av-m)/r,0.,1.);sb=smoothstep(0.,1.,sb);off=max(off,sb*sb*.6);
 vec2 f=uv;if(hz)f.y+=off*st;else f.x+=off*st;return textureLod(tI,f,0.).rgb;}
// water on the lens: xy = refraction, z = coverage
vec3 drops(vec2 uv,float t){vec3 o=vec3(0.);vec2 p=uv*vec2(uAsp,1.);float clr=mix(1.,smoothstep(.2,.62,length((uv-.5)*vec2(1.25,1.))),clamp(uSpeed*1.8,0.,1.));
 for(int k=0;k<2;k++){float sc=k==0?9.:17.;vec2 g=p*sc+float(k)*3.7,c=floor(g),f=fract(g)-.5;float h=h1(c+float(k)*19.),ph=t*(.16+.2*h)+h*9.;float cy=floor(ph);ph=fract(ph);float on=step(1.-.24*uRain*clr,h1(c+cy*1.7));
  vec2 e=f-(vec2(h1(c+cy+2.),h1(c+cy+5.))-.5)*.5;float r=mix(.10,.24,h1(c+cy+8.))*smoothstep(0.,.06,ph)*(1.-smoothstep(.55,1.,ph));float l=length(e*vec2(1.,.82));float m=on*smoothstep(r,r*.45,l);o+=vec3(e/max(r,.01)*m,m);}
 // running streaks: gravity when slow, pushed outwards by the wind when fast
 vec2 q=uv-.5;float an=atan(q.y,q.x*uAsp)/6.2832+.5,ra=length(q*vec2(uAsp,1.));vec2 gA=vec2(p.x*7.,uv.y*1.3+t*.35),gB=vec2(an*46.,-ra*2.2+t*(.5+uSpeed*2.2));
 for(int k=0;k<2;k++){vec2 g=k==0?gA:gB;float am=k==0?1.-smoothstep(.1,.5,uSpeed):smoothstep(.15,.6,uSpeed)*smoothstep(.22,.5,ra);if(am<.01)continue;float cx=floor(g.x),hh=h1(vec2(cx,3.+float(k)));g.y+=hh*7.;float cy=floor(g.y);vec2 f=vec2(fract(g.x)-.5,fract(g.y));float on=step(1.-.42*uRain,h1(vec2(cx,cy)));
  f.x+=(h1(vec2(cx,cy+4.))-.5)*.4+sin(g.y*9.+hh*20.)*.05;float hd=f.y-.18;float wd=.13*smoothstep(1.,0.,hd)*step(0.,hd);float m=on*am*smoothstep(wd,wd*.4,abs(f.x))*step(.001,wd);float hl=length(vec2(f.x,hd*1.1))/.17;m=max(m*.4*smoothstep(1.,.55,f.y),on*am*smoothstep(1.,.5,hl));m*=smoothstep(0.,.06,f.y);o+=vec3(f.x*1.8*m,(k==0?hd:0.)*1.2*m,m*.8);}
 return o;}
void main(){vec2 uv=v;float cov=0.;vec2 dn=vec2(0.);
 if(uRain>.01){vec3 dr=drops(uv,uTime);dn=clamp(dr.xy,-1.,1.);cov=min(dr.z,1.);uv=clamp(uv-dn*vec2(1./uAsp,1.)*.045,uPx,1.-uPx);}
 vec3 c=fxaa(v);if(cov>.02){vec2 b=uPx*1.5;vec3 f=(textureLod(tI,uv+b,0.).rgb+textureLod(tI,uv-b,0.).rgb+textureLod(tI,uv+vec2(b.x,-b.y),0.).rgb+textureLod(tI,uv+vec2(-b.x,b.y),0.).rgb)*.25;c=mix(c,f,cov*.85);}
 vec2 q=v-.5;float r2=dot(q,q)*2.,ca=smoothstep(.34,1.,r2)*(.0012+.0035*uSpeed);
 if(ca>.0002&&cov<.02){c.r=mix(c.r,textureLod(tI,uv+q*ca,0.).r,.9);c.b=mix(c.b,textureLod(tI,uv-q*ca,0.).b,.9);}
 if(cov>.02){float rim=smoothstep(.55,1.,length(dn));c*=1.-.10*rim*cov;c+=.07*cov*smoothstep(.35,.9,dot(normalize(dn+1e-4),normalize(vec2(-.5,.8))))*length(dn);}
 float n=h1(gl_FragCoord.xy+fract(uFrame*.6180339)*511.)-.5,l=dot(c,vec3(.3,.59,.11));c+=n*uGrain*(1.-l*.7);
 gl_FragColor=vec4(c,1.);}`
