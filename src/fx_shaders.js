// GLSL for fx.js. Everything outputs premultiplied linear HDR and is fogged like the scene.
const COMMON = `
uniform vec3 uSunDir,uSunCol,uAmb,uFogCol,uCamV;uniform float uFogD,uT,uNight;uniform vec4 uFlash;uniform vec3 uFlashCol;
uniform vec3 uCP,uCR,uCU,uCF;uniform float uCarOn,uBrake;`
const LIGHTS = `
vec3 localLights(vec3 w){vec3 c=vec3(0.);vec3 q=w-uFlash.xyz;c+=uFlashCol*uFlash.w*.55/(1.+dot(q,q)*1.4);
 if(uCarOn>.5){vec3 t=w-(uCP-uCF*2.25+uCU*.15);c+=vec3(2.6,.09,.04)*uBrake*(.05+.95*uNight)/(1.+dot(t,t)*1.3);
  vec3 h=w-(uCP+uCF*1.9);float d=length(h);c+=vec3(1.9,1.8,1.55)*uNight*smoothstep(.72,.97,dot(h,uCF)/max(d,.01))*3./(1.+d*d*.05);}
 return c;}`
const FOG = `float fogA(float d){return 1.-exp(-uFogD*uFogD*d*d);}`
const END = `
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`
export const smokeV = `${COMMON}
attribute vec4 aP,aC,aD,aE;varying vec2 vU;varying vec4 vC;varying vec4 vD;varying vec3 vW,vX,vY,vZ,vL;varying vec4 vE;varying float vDist;
${LIGHTS}
void main(){vU=position.xy+.5;vC=aC;vD=aD;vE=aE;
 vec3 toC=cameraPosition-aP.xyz;float d=length(toC);vec3 F=toC/max(d,1e-3);vDist=d;
 vC.a*=smoothstep(.25,.9+aP.w*.35,d);
 if(vC.a<.0015){gl_Position=vec4(2.,2.,2.,1.);return;}
 float c=cos(aD.x),s=sin(aD.x);
 if(aD.w>2.5){vX=vec3(1.,0.,0.);vY=vec3(0.,0.,1.);vZ=vec3(0.,1.,0.);}
 else{vec3 R=normalize(cross(vec3(0.,1.,0.),F)),U=cross(F,R);vX=R*c+U*s;vY=U*c-R*s;vZ=F;}
 vW=aP.xyz+(vX*position.x+vY*position.y)*aP.w;vL=localLights(aP.xyz);
 gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`
export const smokeF = `${COMMON}
uniform sampler2D uAtlas,uNoise;uniform vec3 uCH;varying vec2 vU;varying vec4 vC;varying vec4 vD;varying vec3 vW,vX,vY,vZ,vL;varying vec4 vE;varying float vDist;
${FOG}
void main(){float age=vD.y,kind=vD.w,seed=vE.w;vec2 p=vU-.5;
 if(kind>1.5){float r=length(p)*2.;float g=exp(-r*r*4.5)-.011;if(kind<2.5)g*=smoothstep(0.,.45,vW.y-vE.x);if(g<=0.)discard;gl_FragColor=vec4(vC.rgb*g*vC.a*vE.z,0.);
 ${END.replace(/}$/, '')} return;}
 vec4 n1=texture2D(uNoise,p*.55+vec2(seed*3.7,seed*1.9-uT*.035));
 vec2 q=clamp(p+(n1.rg-.5)*(.05+.13*age),-.492,.492)+.5;
 vec4 t=texture2D(uAtlas,(q+vec2(mod(vD.z,2.),floor(vD.z*.5)))*.5);
 float n2=texture2D(uNoise,p*1.35+vec2(seed*5.3,seed*2.3+uT*.02)).b;
 float er=age*age*.62,dens=smoothstep(er,er+.62+.3*age,t.a*(.5+.95*n2)+.04*age);
 float a=dens*vC.a;
 float gh=vW.y-vE.x;a*=smoothstep(-.04,.2+.3*vD.y,gh);
 if(uCarOn>.5&&kind<.5){vec3 r=vW-uCP;vec3 k=abs(vec3(dot(r,uCR),dot(r,uCU)-.12,dot(r,uCF)))-uCH;float sd=length(max(k,0.))+min(max(k.x,max(k.y,k.z)),0.);a*=smoothstep(-.12,.3,sd);}
 if(a<.004)discard;
 vec3 nl=vec3(t.rg*2.-1.,0.);nl.xy*=mix(.95,.6,age);nl.z=sqrt(max(.04,1.-dot(nl.xy,nl.xy)));vec3 n=normalize(vX*nl.x+vY*nl.y+vZ*nl.z);
 vec3 V=normalize(vW-cameraPosition);vec3 col;
 if(kind>.5){col=vC.rgb*vE.z*dens*(.35+1.3*n2);gl_FragColor=vec4(col*vC.a,0.);}
 else{
  float hs=clamp(gh*.75+.12,0.,1.),wrap=clamp((dot(n,uSunDir)+.42)/1.42,0.,1.);wrap*=wrap*.35+.65;
  float g=.62,ct=dot(V,uSunDir),ph=(1.-g*g)/pow(1.+g*g-2.*g*ct,1.5)*.2;
  vec3 sun=uSunCol*vE.y*(wrap*mix(.42,1.,hs)*.8+ph*(1.-t.a*.72));
  vec3 amb=uAmb*mix(.42,1.08,clamp(n.y*.5+.5,0.,1.))*mix(.62,1.,hs)*(.82+.36*t.b);
  col=vC.rgb*(sun+amb+vL*(.55+.45*wrap));
  col=mix(col,uFogCol,fogA(vDist));gl_FragColor=vec4(col*a,a);}
${END}`
export const skidV = `attribute vec4 aS,aT;varying vec4 vT;varying float vA;varying float vK;uniform float uT;
void main(){float ttl=aT.w>1.5?55.:aT.w>.5?6.5:80.;float age=uT-aT.z;vA=aS.w*(1.-smoothstep(ttl*.45,ttl,age));vT=aT;vK=aT.w;gl_Position=projectionMatrix*viewMatrix*vec4(aS.xyz,1.);}`
export const skidF = `uniform sampler2D uNoise;varying vec4 vT;varying float vA;varying float vK;
void main(){if(vA<.004)discard;float u=vT.x,v=vT.y,au=abs(u);
 float n=texture2D(uNoise,vec2(u*.31+.2,v*.035)).b,m=texture2D(uNoise,vec2(u*.9,v*.6)).g,edge=1.-smoothstep(.74,1.,au+(m-.5)*.22);
 float rib=mix(1.,.62+.38*smoothstep(.12,.3,abs(fract(u*2.+.5)-.5)),.8);
 vec3 tint;float a;
 if(vK>1.5){tint=vec3(.46,.38,.29);a=vA*edge*(.55+.7*m);}
 else if(vK>.5){float tr=.6+.4*smoothstep(-.2,.35,sin(v*42.+au*7.));tint=vec3(.3,.32,.35);a=vA*edge*rib*tr*(.7+.5*n);}
 else{tint=vec3(.075,.072,.075);float sh=.72+.5*smoothstep(.35,.95,au);a=vA*edge*rib*sh*(.42+.95*n)*(.75+.4*m);}
 gl_FragColor=vec4(mix(vec3(1.),tint,clamp(a,0.,.93)),1.);}`
export const streakV = `${COMMON}
attribute vec4 aP,aV,aC;varying vec2 vU;varying vec4 vC;varying float vAge,vDist;varying vec3 vL;varying float vPh;
${LIGHTS}
void main(){vU=vec2(position.x,position.y*2.);vC=aC;vAge=aV.w;vec3 toC=cameraPosition-aP.xyz;float d=length(toC);vDist=d;
 vec3 ax=aV.xyz;vec3 s=cross(ax,toC);float l=length(s);s=l>1e-5?s/l:vec3(1.,0.,0.);
 float mw=d*.0011,w=max(aP.w,mw);if(aC.a<.5||aC.a>1.5)vC.rgb*=aC.a<.5?1.:min(1.,aP.w/mw+.25);
 vPh=aP.w/w;vec3 W=aP.xyz-ax*(1.-position.x)+normalize(ax+vec3(0.,1e-5,0.))*(position.x-.5)*w+s*position.y*w;
 vL=localLights(aP.xyz);float ct=dot(-toC/max(d,.01),uSunDir);vL+=uSunCol*(.12+1.1*pow(max(ct,0.),6.));
 gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}`
// aC.a: 0 lit solid (gravel), 1 water, 2 spark, 3 flame
export const streakF = `${COMMON}
uniform sampler2D uNoise;varying vec2 vU;varying vec4 vC;varying float vAge,vDist;varying vec3 vL;varying float vPh;
${FOG}
void main(){float x=vU.x,y=vU.y,m=vC.a;vec4 o;
 if(m>2.5){float n=texture2D(uNoise,vec2(x*.7-uT*3.,y*.35+vAge)).r;float w=mix(.25,1.,sin(min(1.,x*1.15)*2.7+.35));float g=exp(-y*y*3.6/(w*w))*smoothstep(0.,.35,x)*smoothstep(1.,.86,x);g*=.5+n;
  vec3 c=mix(vec3(1.,.2,.03),vec3(1.,.62,.22),smoothstep(.2,.7,g));c=mix(c,vec3(.75,.85,1.25),smoothstep(.72,1.05,g*x*1.3));o=vec4(c*vC.rgb*g*g*(1.-vAge),0.);}
 else if(m>1.5){float g=exp(-y*y*3.)*pow(x,1.6)*(1.-smoothstep(.93,1.,x)*.6);float h=1.-vAge;vec3 c=mix(vec3(1.,.13,.02),mix(vec3(1.,.44,.09),vec3(1.,.8,.48),smoothstep(.45,1.,h*x)),smoothstep(0.,.5,h));o=vec4(c*vC.rgb*g*smoothstep(0.,.3,h)*vPh,0.);}
 else if(m>.5){float g=exp(-y*y*3.2)*smoothstep(0.,.5,x)*smoothstep(1.,.9,x)*(1.-vAge*vAge)*vPh;if(g<.01)discard;float a=g*.42*vC.r;o=vec4((uAmb*1.25+vL)*a,a);}
 else{if(y*y+pow(x*2.-1.,4.)>1.)discard;vec3 c=vC.rgb*(uAmb+uSunCol*.45*(.6-.5*y));o=vec4(mix(c,uFogCol,fogA(vDist)),1.)*smoothstep(1.,.85,vAge);}
 gl_FragColor=o;
${END}`
export const bitsV = `${COMMON}
attribute vec4 aP,aR,aC;varying vec2 vU;varying vec4 vC;varying vec3 vN,vW;varying float vS,vLit;
mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}
void main(){vU=position.xz*2.;vC=aC;vLit=aR.w;vS=fract(aP.w*913.7);mat3 M=ry(aR.x)*rx(aR.y)*rz(aR.z);
 vec2 k=aC.a<.5?vec2(1.,.62):aC.a<1.5?vec2(1.,.72):aC.a<2.5?vec2(1.,.12):vec2(1.,.7);
 vec3 l=vec3(position.x*k.x,0.,position.z*k.y);l.y=(aC.a<.5?.55:aC.a<1.5?.22:aC.a<2.5?.8:0.)*l.x*l.x+(aC.a<.5?.5*abs(l.z):0.);
 vec3 w=aP.xyz+M*l*aP.w;vW=w;vN=M*normalize(vec3(-l.x*.9,1.,-sign(l.z)*(aC.a<.5?.4:0.)));gl_Position=aP.w<.001?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(w,1.);}`
export const bitsF = `${COMMON}
varying vec2 vU;varying vec4 vC;varying vec3 vN,vW;varying float vS,vLit;${FOG}
void main(){float k=vC.a;vec3 c=vC.rgb;vec2 u=vU;
 if(k<.5){float w=pow(max(0.,1.-u.x*u.x),.75)*(1.-.28*u.x);w*=1.-.16*abs(sin(u.x*17.));if(abs(u.y)>w)discard;c*=.78+.3*abs(u.y)+(abs(u.y)<.07?.35:0.);c*=.85+.3*smoothstep(.0,.2,abs(fract(u.x*3.5+abs(u.y)*1.2)-.5));}
 else if(k<1.5){if(u.x*.9+u.y>1.55+.2*vS)discard;c*=.8+.25*step(.1,abs(fract(u.y*4.+.5)-.5))+.1*u.x*u.y;}
 else if(k<2.5){if(abs(u.y)>1.-.8*abs(u.x))discard;}
 else{if(abs(u.x)+abs(u.y)*.6+.3*u.x*u.y>1.)discard;}
 vec3 n=normalize(vN),V=normalize(cameraPosition-vW);if(dot(n,V)<0.)n=-n;float d=dot(n,uSunDir),tr=k<2.5?max(0.,-d)*.55:0.;
 vec3 o=c*(uSunCol*vLit*(max(d,0.)+tr)+uAmb*(.6+.4*n.y));if(k>2.5)o+=uSunCol*vLit*pow(max(0.,dot(n,normalize(uSunDir+V))),40.)*.6;
 o=mix(o,uFogCol,fogA(length(cameraPosition-vW)));gl_FragColor=vec4(o,1.);
${END}`
export const rainV = `${COMMON}
attribute vec4 aS;uniform vec3 uOff,uRV;varying vec2 vU;varying float vA;varying vec3 vL;
${LIGHTS}
void main(){float L=aS.w<.12?8.:aS.w<.5?24.:48.;vec3 c=cameraPosition;vec3 p=mod(aS.xyz*L+uOff-c,L)-.5*L;float d=length(p);
 vec3 ax=(uRV*(.85+.3*fract(aS.w*37.))-uCamV)*.026;float al=length(ax);ax*=min(1.,1.5/al);
 vec3 w=c+p,s=normalize(cross(ax,p)+vec3(1e-5));float mw=d*.00085,W=max(.0042,mw*1.15);
 vU=vec2(position.x,position.y*2.);vA=(L<9.?.42:L<30.?.55:.42)*smoothstep(.35,1.3,d)*(1.-smoothstep(L*.36,L*.5,d))*(.6+.4*fract(aS.w*91.));
 vL=localLights(w)*.8+uSunCol*.1;w+=ax*(position.x-.5)+s*position.y*W;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`
export const rainF = `${COMMON}
varying vec2 vU;varying float vA;varying vec3 vL;
void main(){float g=exp(-vU.y*vU.y*2.6)*smoothstep(0.,.25,vU.x)*smoothstep(1.,.75,vU.x)*vA;gl_FragColor=vec4((uAmb*1.15+vec3(.012,.014,.017)+uNight*vec3(.15,.125,.09)+vL)*g,g*.8);
${END}`
export const ringV = `${COMMON}
attribute vec4 aG,aH;varying vec2 vU;varying float vA,vK,vS;varying vec3 vL;
${LIGHTS}
void main(){float a=(uT-aG.w)/aH.x;vA=a;vK=aH.z;vS=aH.w;vU=position.xy*2.;if(a<0.||a>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec3 w=aG.xyz;if(aH.z<.5){float r=aH.y*(.25+.75*sqrt(a));w+=vec3(position.x*r*2.,.018,position.y*r*2.);}
 else{vec3 R=normalize(vec3(cameraPosition.z-w.z,0.,w.x-cameraPosition.x));w+=R*position.x*aH.y*1.7+vec3(0.,(position.y+.5)*aH.y*1.25,0.);}
 vL=localLights(w);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`
export const ringF = `${COMMON}
varying vec2 vU;varying float vA,vK,vS;varying vec3 vL;
void main(){float g;if(vK<.5){float r=length(vU);float w=.09+.05*vA;g=exp(-pow((r-.86)/w,2.))+.55*exp(-pow((r-.52)/w,2.))*step(.25,vA);g*=(1.-vA)*(1.-smoothstep(.97,1.,r))*.5*(.65+.35*vU.y);}
 else{vec2 u=vU;float t=vA,y=u.y*.5+.5;g=0.;for(int i=0;i<6;i++){float f=float(i),q=fract(sin(f*12.9+vS*78.2)*437.5),dx=(f-2.5)*.3;vec2 c=vec2(dx*(.35+t*1.1)+(q-.5)*.12,(.45+.55*q)*4.*t*(1.-t));g+=exp(-dot(u-vec2(c.x,c.y*1.5-.95),u-vec2(c.x,c.y*1.5-.95))*(120.+120.*q));}
  g+=exp(-pow(u.x*(2.8-t*1.5),2.)*3.-y*(7.+t*14.))*(1.-t);g*=.6*(1.-t*t);}
 if(g<.012)discard;gl_FragColor=vec4((uAmb*1.35+uSunCol*.18+uNight*vec3(.15,.125,.09)+vL)*g,g*.55);
${END}`
export const birdV = `${COMMON}
attribute vec4 aB,aF;attribute float aW;uniform vec4 uC0,uC1;varying vec3 vN;varying float vD;
void main(){vec4 C=aF.w<.5?uC0:uC1;float dir=aF.w<.5?1.:-1.,sp=aB.y,R=aB.x*(1.+.22*sin(uT*.13+aB.z*3.)),a=aB.z+dir*uT*sp;
 vec3 c=C.xyz+vec3(cos(a)*R+sin(uT*.21+aB.w)*3.,aF.x+sin(uT*.37+aB.w*2.)*2.2,sin(a)*R+cos(uT*.17+aB.w)*3.);
 vec3 f=normalize(vec3(-sin(a),.06*cos(uT*.37+aB.w*2.),cos(a))*vec3(dir,1.,dir)),s=normalize(cross(f,vec3(0.,1.,0.)));vec3 u=cross(s,f);
 float gl=smoothstep(-.15,.45,sin(uT*.55+aB.w*4.)),fl=sin(uT*(9.+aF.y*3.)+aB.w*9.)*gl;
 vec3 p=position;float ax=abs(p.x);p.y+=ax*(aW>.5?(.55*fl+.12):0.)+max(0.,ax-.28)*(aW>.5?(.5*sin(uT*(9.+aF.y*3.)+aB.w*9.-1.)*gl-.1):0.);
 float bk=dir*.38;vec3 s2=s*cos(bk)+u*sin(bk),u2=u*cos(bk)-s*sin(bk);vec3 w=c+(s2*p.x+u2*p.y+f*p.z)*aF.z;vN=u2;vD=length(cameraPosition-w);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`
export const birdF = `${COMMON}varying vec3 vN;varying float vD;uniform float uBird;${FOG}
void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 c=vec3(.055,.055,.062)*(uAmb*(.8+.3*n.y)+uSunCol*max(0.,dot(n,uSunDir)));c=mix(c,uFogCol,clamp(fogA(vD)+smoothstep(260.,420.,vD),0.,1.));gl_FragColor=vec4(c,1.);if(uBird<.5)discard;
${END}`
export const moteV = `${COMMON}
attribute vec4 aS;uniform float uPx;uniform vec3 uWind;varying float vA;
void main(){float L=11.;vec3 c=cameraPosition;vec3 o=aS.xyz*L+uWind*uT*.22+vec3(sin(uT*.5+aS.w*40.),sin(uT*.31+aS.w*70.)*.7,cos(uT*.43+aS.w*55.))*.35;vec3 p=mod(o-c,L)-.5*L;float d=length(p);
 float ct=dot(p/max(d,.01),uSunDir);vA=(.12+1.6*pow(max(0.,ct),5.))*smoothstep(.4,1.2,d)*(1.-smoothstep(3.6,5.4,d))*(.55+.45*sin(uT*(1.+aS.w*2.)+aS.w*60.));
 gl_Position=projectionMatrix*viewMatrix*vec4(c+p,1.);gl_PointSize=clamp(uPx*(.0045+.005*fract(aS.w*17.))/d,1.4,7.);}`
export const moteF = `${COMMON}uniform float uMote;varying float vA;
void main(){float r=length(gl_PointCoord-.5)*2.;float g=(1.-smoothstep(.3,1.,r))*vA*uMote;if(g<.004)discard;gl_FragColor=vec4((uSunCol*.8+uAmb*.2)*g*.6,g*.12);
${END}`
