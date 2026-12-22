// Procedural tree geometry (trunk G + leaf-card G per species)
import * as THREE from 'three'
import {rnd} from './vegetation_tex.js'
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),UP=V(0,1,0)
const lerp=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)}
export class G{constructor(){this.p=[];this.n=[];this.u=[];this.c=[];this.i=[]}
  v(p,n,u,v,c){this.p.push(p.x,p.y,p.z);this.n.push(n.x,n.y,n.z);this.u.push(u,v);this.c.push(c[0],c[1],c[2]);return this.p.length/3-1}
  geo(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.setIndex(this.i);return g}}
export function tube(g,pts,sides,col,uRep=1,vs=1.1){let base=-1,v=0;const t=V(),a=V(),b=V(),n=V(),p=V()
  for(let k=0;k<pts.length;k++){const P=pts[k],A=pts[Math.max(0,k-1)].p,B=pts[Math.min(pts.length-1,k+1)].p;t.subVectors(B,A).normalize();a.crossVectors(t,Math.abs(t.x)<.8?V(1,0,0):V(0,0,1)).normalize();b.crossVectors(t,a)
    if(k)v+=P.p.distanceTo(pts[k-1].p)/vs
    const s0=g.p.length/3
    for(let s=0;s<=sides;s++){const q=s/sides*6.28319;n.copy(a).multiplyScalar(Math.cos(q)).addScaledVector(b,Math.sin(q));const lob=P.f?1+P.f*Math.cos(q*5+1):1;p.copy(P.p).addScaledVector(n,P.r*lob);g.v(p,n,s/sides*uRep,v,col)}
    if(base>=0)for(let s=0;s<sides;s++){const i=base+s,j=s0+s;g.i.push(i,i+1,j,j,i+1,j+1)}
    base=s0}}
const _p=V(),_n=V()
// strip card: base at c, across ux, along uy, bending by `droop` metres downward at the tip
export function card(g,c,ux,uy,w,h,seg,droop,shade,mir=0){let b=-1;for(let k=0;k<=seg;k++){const t=k/seg;const s0=g.p.length/3
  for(const s of[-1,1]){_p.copy(c).addScaledVector(uy,h*t).addScaledVector(ux,s*w*.5);_p.y-=droop*t*t;const col=shade(_p,_n,t);g.v(_p,_n,(mir?-s:s)*.5+.5,t,col)}
  if(b>=0)g.i.push(b,b+1,s0,s0,b+1,s0+1);b=s0}}
function ellShade(c,r,lo=.4,gc=null,tone=1){return(p,n)=>{n.set((p.x-c.x)/r.x,(p.y-c.y)/r.y,(p.z-c.z)/r.z);const q=n.length();n.y+=.22;n.normalize();let a=lerp(lo,1,ss(.3,1.0,q))*lerp(.86,1.05,ss(-.9,.7,(p.y-c.y)/r.y))
  if(gc){const dx=p.x-gc.x,dy=p.y-gc.y,dz=p.z-gc.z,l=Math.hypot(dx,dy,dz)||1;n.x=n.x*.5+dx/l*.6;n.y=n.y*.5+dy/l*.6;n.z=n.z*.5+dz/l*.6;n.normalize();a*=lerp(.76,1.08,ss(-.9,.8,dy/l))}
  a*=tone;const w=ss(.55,1.05,q)*.07;return[a*(1+w),a*(1+w*.6),a*.95]}}
const rv=R=>{const z=R()*2-1,a=R()*6.283,s=Math.sqrt(1-z*z);return V(Math.cos(a)*s,z,Math.sin(a)*s)}
function limb(g,R,p,d,len,r,depth,o){const n=o.seg||3,pts=[],q=p.clone(),e=d.clone()
  for(let i=0;i<=n;i++){pts.push({p:q.clone(),r:lerp(r,r*.62,i/n)});if(i<n){e.addScaledVector(rv(R),o.wig).addScaledVector(UP,o.up).normalize();q.addScaledVector(e,len/n)}}
  tube(g,pts,depth>1?8:depth>0?6:4,o.col,depth>1?2:1)
  if(!depth){o.tips.push({p:q,d:e.clone()});return}
  if(depth<2)o.tips.push({p:pts[n-1].p.clone(),d:e.clone()})
  const k=o.kids,a0=R()*6.28;const s=V().crossVectors(e,Math.abs(e.y)<.9?UP:V(1,0,0)).normalize(),t=V().crossVectors(e,s)
  for(let j=0;j<k;j++){const a=a0+j/k*6.283+(R()-.5)*.7,f=o.spread*(.7+R()*.6),nd=e.clone().addScaledVector(s,Math.cos(a)*f).addScaledVector(t,Math.sin(a)*f).normalize();limb(g,R,q,nd,len*o.shrink*(.8+R()*.4),r*.55,depth-1,o)}}
function leafCards(g,R,tips,per,rad,size,c,r,lo){for(const t of tips){const gc=t.p.clone().addScaledVector(t.d,rad*.25);const tone=.86+R()*.26
  for(let i=0;i<per;i++){const o=rv(R),pos=gc.clone().addScaledVector(o,rad*Math.pow(R(),.5));const uy=o.clone().multiplyScalar(.9).addScaledVector(rv(R),.75);uy.y+=.25;uy.normalize();const ux=V().crossVectors(uy,rv(R)).normalize(),s=size*(.75+R()*.5);pos.addScaledVector(uy,-s*.45);card(g,pos,ux,uy,s,s,1,0,ellShade(c,r,lo,gc,tone*(.9+R()*.2)),R()<.5)}}}
function trunkPts(R,H,r0,r1,n,wob,flare=.45){const a=[];for(let i=0;i<=n;i++){const t=i/n,y=t*t*.35*H+t*.65*H;const f=Math.exp(-y*2.6);a.push({p:V(i?(R()-.5)*wob:0,y-.15,i?(R()-.5)*wob:0),r:lerp(r0,r1,Math.pow(t,.8))*(1+flare*f),f:.13*f})}return a}
const at=(pts,y)=>{for(let i=1;i<pts.length;i++)if(pts[i].p.y>=y){const a=pts[i-1],b=pts[i],t=(y-a.p.y)/(b.p.y-a.p.y);return a.p.clone().lerp(b.p,t)}return pts[pts.length-1].p.clone()}

// boulevard cedar (Cedrus): layered, nearly horizontal plates on visible limbs, drooping sprays, nodding leader, irregular outline
function firTree(){const R=rnd(101),T=new G,L=new G,H=11.6,tp=trunkPts(R,H,.23,.02,9,.09);tube(T,tp,9,[.5,.45,.42],2)
  let tier=0;for(let y=.95;y<H-.35;tier++){const t=y/H,n=t>.85?5:t>.6?6:7,a0=tier*2.4+R()*.5,gapy=lerp(.66,.36,t);for(let j=0;j<n;j++){const az=a0+j/n*6.283+(R()-.5)*.55,env=3.15*Math.pow(1-t,.8)*(t<.12?.82:1)+.34,len=env*(.66+R()*.5),e=lerp(.2,.62,t*t)+(R()-.5)*.14
      const dir=V(Math.cos(az)*Math.cos(e),Math.sin(e),Math.sin(az)*Math.cos(e)),h=V(-Math.sin(az),0,Math.cos(az)),b=at(tp,y+(R()-.5)*.22),tone=.84+R()*.32,dr=len*lerp(.34,.12,t)
      const sh=(p,nn)=>{const l=Math.hypot(p.x,p.z)||1,k=Math.min(1,l/(env*.95));nn.set(p.x/l*.7,.72,p.z/l*.7).normalize();const a=lerp(.5,1.04,Math.pow(k,.8))*tone*lerp(.84,1,ss(0,.3,t));return[a*1.02,a,a*.93]}
      const P=k=>{const q=b.clone().addScaledVector(dir,len*k);q.y-=dr*k*k;return q}
      if(len>1.5)tube(T,[{p:b.clone(),r:.045*(1.25-t)},{p:P(.45),r:.026},{p:P(.86),r:.008}],3,[.42,.37,.34])
      for(const s of[-1,1]){const ux=h.clone().multiplyScalar(Math.cos(.36)).addScaledVector(UP,s*Math.sin(.36));card(L,b,ux,dir,len*.6,len*1.04,len>1.3?3:2,dr*1.08,sh,s<0)}
      const ns=len>1.5?4:len>.9?2:0;for(let q=0;q<ns;q++){const s=q&1?1:-1,k=ns>2?(q<2?.3:.58):.42,l2=len*lerp(.56,.42,k)*(.85+R()*.35),uy=dir.clone().multiplyScalar(.72).addScaledVector(h,s*.78);uy.y-=.16+R()*.2;uy.normalize();const ux=V().crossVectors(uy,UP).normalize().addScaledVector(UP,(R()-.5)*1.1).normalize();card(L,P(k),ux,uy,l2*.72,l2,1,l2*.1,sh,R()<.5)}
      if(len>1.1){const uy=V(dir.x*.35,-1,dir.z*.35).normalize(),d2=V(dir.x,-.25,dir.z).normalize();card(L,P(.62).addScaledVector(UP,.1),d2,uy,len*.62,.5+R()*.22,1,0,(p,nn)=>{const c=sh(p,nn);return[c[0]*.86,c[1]*.88,c[2]*.88]},R()<.5)}}
    y+=gapy*(.82+R()*.36)}
  for(let i=0;i<4;i++){const a=i*.785;card(L,V(0,H-1.05,0),V(Math.cos(a),0,Math.sin(a)),V(.12,1,.06).normalize(),.55,1.35,2,.16,(p,n)=>{n.set(p.x*2,.8,p.z*2).normalize();return[1.05,1.05,.95]})}
  return{T,L,H:H+.35,R:3.6}}
function pineTree(){const R=rnd(102),T=new G,L=new G,H=10.5,tp=trunkPts(R,H,.23,.05,8,.28);tube(T,tp,9,[.62,.5,.43],2);const c=V(0,7.1,0),r=V(3.1,4.2,3.1)
  for(let y=3.1;y<H;y+=lerp(.72,.45,y/H)){const t=(y-3.1)/(H-3.1),n=t>.85?4:6,a0=R()*6.28;for(let j=0;j<n;j++){const az=a0+j/n*6.283+(R()-.5)*.7,len=lerp(2.7,.6,Math.pow(t,1.4))*(t<.12?.75:1)*(.65+R()*.55),b=at(tp,y),pts=[];let q=b.clone(),e=V(Math.cos(az),.12+t*.5,Math.sin(az)).normalize()
      for(let k=0;k<=3;k++){pts.push({p:q.clone(),r:lerp(.055,.015,k/3)*(1.2-t*.5)});q.addScaledVector(e,len/3);e.y+=.12;e.normalize()}
      tube(T,pts,4,[.5,.42,.36]);const tips=[{p:pts[3].p,d:e},{p:pts[2].p.clone().lerp(pts[3].p,.3),d:e}];
      for(const tt of tips){const gc=tt.p,tone=.85+R()*.28;for(let i=0;i<8;i++){const a=R()*6.283,uy=V(Math.cos(a)*.9+e.x*.7,.35+R()*.8,Math.sin(a)*.9+e.z*.7).normalize(),ux=V().crossVectors(uy,rv(R)).normalize(),s=.85+R()*.4;card(L,gc.clone().addScaledVector(uy,-.12),ux,uy,s,s,1,0,ellShade(c,r,.42,gc,tone),R()<.5)}}}}
  return{T,L,H:H+1,R:3.7}}
function planeTree(){const R=rnd(103),T=new G,L=new G,tips=[];const H=14,tp=trunkPts(R,4.2,.42,.3,6,.12,.5);tube(T,tp,12,[1,1,1],2);const top=tp[tp.length-1].p,o={col:[1,1,1],tips,kids:3,spread:.72,shrink:.7,wig:.16,up:.07}
  for(let j=0;j<5;j++){const a=j/5*6.283+R()*.6,s=j?.75+R()*.35:.15;limb(T,R,top.clone().addScaledVector(UP,-R()*.7),V(Math.cos(a)*s,.95,Math.sin(a)*s).normalize(),3.1+R()*.7,.21,2,o)}
  const c=V(0,8.9,0),r=V(5.8,5.3,5.8);leafCards(L,R,tips,13,1.35,1.55,c,r,.48)
  for(let i=0;i<52;i++){const d=rv(R);if(d.y<-.8)continue;const q=.6+R()*.25;leafCards(L,R,[{p:c.clone().add(V(d.x*r.x*q,d.y*r.y*q,d.z*r.z*q)),d}],8,1.25,1.5,c,r,.48)}
  return{T,L,H:H+1,R:6.8}}
function fruitTree(){const R=rnd(106),T=new G,L=new G,tips=[];const tp=trunkPts(R,1.7,.12,.09,4,.08,.4);tube(T,tp,8,[.6,.54,.48],1);const o={col:[.55,.49,.44],tips,kids:3,spread:.75,shrink:.72,wig:.2,up:.05,seg:2}
  for(let j=0;j<4;j++){const a=j/4*6.283+R();limb(T,R,tp[4].p,V(Math.cos(a)*.8,.9,Math.sin(a)*.8).normalize(),1.05+R()*.3,.062,2,o)}
  const c=V(0,3.35,0),r=V(2.3,1.95,2.3);leafCards(L,R,tips,8,.62,.88,c,r,.48)
  for(let i=0;i<26;i++){const d=rv(R);if(d.y<-.6)continue;leafCards(L,R,[{p:c.clone().add(V(d.x*r.x*.74,d.y*r.y*.74,d.z*r.z*.74)),d}],8,.6,.85,c,r,.48)}
  return{T,L,H:5.7,R:2.9}}
function birchTree(){const R=rnd(104),T=new G,L=new G,H=10.5,tp=trunkPts(R,H,.16,.02,11,.13,.35);tube(T,tp,9,[1,1,1],1,.9);const c=V(0,6.1,0),r=V(2.9,4.9,2.9)
  for(let i=0;i<30;i++){const t=i/30,y=lerp(2.7,H-.4,t),az=i*2.4+R()*.6,len=lerp(2.5,.7,t)*(.75+R()*.45);let q=at(tp,y),e=V(Math.cos(az)*.8,1,Math.sin(az)*.8).normalize();const pts=[]
    for(let k=0;k<=5;k++){pts.push({p:q.clone(),r:lerp(.04,.008,k/5)*(1.2-t*.6)});q.addScaledVector(e,len/5);e.y-=.36;e.normalize()}
    tube(T,pts,4,i<30?[.42,.34,.3]:[1,1,1])
    for(let k=1;k<=5;k++)for(let m=0;m<2;m++){const b=pts[k].p.clone().add(V((R()-.5)*.3,.1,(R()-.5)*.3)),uy=V(Math.cos(az)*.22+(R()-.5)*.4,-1,Math.sin(az)*.22+(R()-.5)*.4).normalize(),a=R()*6.28,ux=V(Math.cos(a),0,Math.sin(a)),h=Math.min(b.y-1.2,1.0+R()*R()*2.6);const tone=.84+R()*.3;card(L,b,ux,uy,.75+R()*.35,h,2,0,ellShade(c,r,.6,null,tone),R()<.5)}
    for(let m=0;m<3;m++){const b=pts[2+m].p,uy=e.clone().addScaledVector(rv(R),.9).normalize(),ux=V().crossVectors(uy,rv(R)).normalize();card(L,b,ux,uy,.8,.9,1,.1,ellShade(c,r,.5),0)}}
  return{T,L,H:H+.6,R:3.3}}
function poplarTree(){const R=rnd(105),T=new G,L=new G,H=17,tp=trunkPts(R,H-.8,.24,.03,9,.16);tube(T,tp,9,[.72,.68,.6],2);const c=V(0,9.4,0),r=V(1.65,8.2,1.65)
  for(let i=0;i<560;i++){const t=Math.pow(R(),.92),y=lerp(1.3,H-1.5,t),pr=1.35*Math.pow(Math.sin(Math.PI*Math.min(.98,.1+Math.pow(t,.85)*.88)),.55),az=R()*6.283,rr=pr*Math.pow(R(),.45),b=V(Math.cos(az)*rr,y,Math.sin(az)*rr),uy=V(Math.cos(az)*.32+(R()-.5)*.5,1,Math.sin(az)*.32+(R()-.5)*.5).normalize(),ux=V().crossVectors(uy,rv(R)).normalize(),s=.95+R()*.5,gt=.85+R()*.28
    card(L,b.addScaledVector(uy,-.3),ux,uy,s,s*1.3,1,0,(p,n)=>{const l=Math.hypot(p.x,p.z)||1;n.set(p.x/l,.35,p.z/l).normalize();const a=lerp(.52,1,ss(.2,1.3,l/ (pr/1.2)))*gt*lerp(.8,1.02,t);return[a,a,a*.96]},R()<.5)}
  for(let i=0;i<14;i++){const y=1.6+i*.8,az=i*2.4;tube(T,[{p:at(tp,y),r:.05},{p:at(tp,y).add(V(Math.cos(az)*.6,1.2,Math.sin(az)*.6)),r:.03},{p:at(tp,y).add(V(Math.cos(az)*.85,2.8,Math.sin(az)*.85)),r:.01}],4,[.62,.58,.5])}
  return{T,L,H:H+.3,R:2.4}}
export const SPECIES=[['fir',firTree],['plane',planeTree],['birch',birchTree],['pine',pineTree],['poplar',poplarTree],['fruit',fruitTree]]
