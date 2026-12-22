import * as THREE from 'three'
export function rng(seed){let s=(seed*2654435761)>>>0||1;return()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export function inside(x,z,p){let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
class Hash{constructor(s){this.s=s;this.m=new Map()}
 k(i,j){return i*73856093^j*19349663}
 add(x0,z0,x1,z1,o){const s=this.s;for(let i=Math.floor(x0/s);i<=Math.floor(x1/s);i++)for(let j=Math.floor(z0/s);j<=Math.floor(z1/s);j++){const k=i+'_'+j;let a=this.m.get(k);if(!a)this.m.set(k,a=[]);a.push(o)}}
 at(x,z){return this.m.get(Math.floor(x/this.s)+'_'+Math.floor(z/this.s))||[]}}
export async function makeCore(renderer,scene,camera,onProgress){
 const data=await(await fetch('data/city.json')).json();onProgress?.(.15)
 const near=new Float32Array(await(await fetch('data/near.bin')).arrayBuffer());const N=data.near.n,S=data.near.step,M=data.near.min
 const g=(i,j)=>near[Math.min(N-1,Math.max(0,j))*N+Math.min(N-1,Math.max(0,i))]
 const w=(t)=>{const a=1-t;return[a*a*a/6,(3*t*t*t-6*t*t+4)/6,(-3*t*t*t+3*t*t+3*t+1)/6,t*t*t/6]}
 const H0=(x,z)=>{const u=(x-M)/S,v=(z-M)/S,i=Math.floor(u),j=Math.floor(v),a=w(u-i),b=w(v-j);let r=0;for(let q=0;q<4;q++){let s=0;for(let p=0;p<4;p++)s+=a[p]*g(i+p-1,j+q-1);r+=s*b[q]}return r}
 const h00=H0(0,0),H=(x,z)=>H0(x,z)-h00;data.h00=h00
 // roads
 const rh=new Hash(40);for(const r of data.roads)for(let i=0;i<r.p.length-1;i++){const a=r.p[i],b=r.p[i+1],m=r.w/2+1,L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(L/35));for(let q=0;q<n;q++){const x0=a[0]+(b[0]-a[0])*q/n,z0=a[1]+(b[1]-a[1])*q/n,x1=a[0]+(b[0]-a[0])*(q+1)/n,z1=a[1]+(b[1]-a[1])*(q+1)/n;rh.add(Math.min(x0,x1)-m,Math.min(z0,z1)-m,Math.max(x0,x1)+m,Math.max(z0,z1)+m,{a:[x0,z0],b:[x1,z1],r})}}
 const segD=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)}
 const roadDist=(x,z)=>{let d=99,r=null;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const s of rh.at(x+i*40,z+j*40)){const e=segD(x,z,s.a,s.b)-s.r.w/2;if(e<d){d=e;r=s.r}}return{d,r}}
 // buildings
 const bh=new Hash(32),ch=new Hash(64),col=new Hash(8)
 const addSeg=(a,b,o)=>col.add(Math.min(a[0],b[0])-.5,Math.min(a[1],b[1])-.5,Math.max(a[0],b[0])+.5,Math.max(a[1],b[1])+.5,{a,b,o})
 data.buildings.forEach((b,id)=>{b.id=id;let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9,y=1e9,cx=0,cz=0;for(const[x,z]of b.p){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);y=Math.min(y,H(x,z));cx+=x;cz+=z}b.cx=cx/b.p.length;b.cz=cz/b.p.length;b.y=y;b.bb=[x0,z0,x1,z1];bh.add(x0,z0,x1,z1,b);ch.add(b.cx,b.cz,b.cx,b.cz,b)})
 const buildingAt=(x,z)=>{for(const b of bh.at(x,z))if(x>=b.bb[0]&&x<=b.bb[2]&&z>=b.bb[1]&&z<=b.bb[3]&&inside(x,z,b.p))return b;return null}
 for(const b of data.buildings){b.se=[];if((b.m||b.sh)&&!b.lm&&(b.k==='apt'||b.k==='house'&&b.f>1||b.k==='shop'))for(let i=0;i<b.p.length;i++){const a=b.p[i],c=b.p[(i+1)%b.p.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]);if(L<4.5)continue;const nx=(c[1]-a[1])/L,nz=-(c[0]-a[0])/L,mx=(a[0]+c[0])/2,mz=(a[1]+c[1])/2;if(buildingAt(mx+nx*2.5,mz+nz*2.5))continue;let ok=false;for(const k of b.sh?[4,9,14,20,27]:[3,6,9,12]){const X=mx+nx*k,Z=mz+nz*k;if(k>3&&buildingAt(X,Z))break;const q=roadDist(X,Z);if(q.d<0&&(b.sh||/second|tert|prim|living|resid/.test(q.r.k))){ok=true;break}}if(ok)b.se.push(i)}
  b.gh=b.se.length?4.2:3;b.h=b.gh+(b.f-1)*3}
 const nearSpot=(x,z,rad)=>{for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const b of bh.at(x+i*Math.max(rad,1),z+j*Math.max(rad,1))){if(inside(x,z,b.p))return true;for(let q=0;q<b.p.length;q++)if(segD(x,z,b.p[q],b.p[(q+1)%b.p.length])<rad)return true}return false}
 const isFree=(x,z,rad=1)=>roadDist(x,z).d>0&&!nearSpot(x,z,rad)
 const AR=data.areas.map(a=>{let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9;for(const[x,z]of a.p){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z)}return{...a,bb:[x0,z0,x1,z1],s:(x1-x0)*(z1-z0)}}).filter(a=>!['residential','mountain_range'].includes(a.k)).sort((a,b)=>a.s-b.s)
 const areaAt=(x,z)=>{for(const a of AR)if(x>=a.bb[0]&&x<=a.bb[2]&&z>=a.bb[1]&&z<=a.bb[3]&&inside(x,z,a.p))return a.k;return''}
 const nearBuildings=(x0,z0,x1,z1)=>{const o=[];for(let i=Math.floor(x0/64);i<=Math.floor(x1/64);i++)for(let j=Math.floor(z0/64);j<=Math.floor(z1/64);j++)for(const b of ch.m.get(i+'_'+j)||[])if(b.cx>=x0&&b.cx<x1&&b.cz>=z0&&b.cz<z1)o.push(b);return o}
 const circles=new Hash(8)
 const addCollider=c=>{if(c.poly)for(let i=0;i<c.poly.length;i++)addSeg(c.poly[i],c.poly[(i+1)%c.poly.length],c);else circles.add(c.x-c.r-.5,c.z-c.r-.5,c.x+c.r+.5,c.z+c.r+.5,c)}
 const finishColliders=()=>{for(const b of data.buildings)if(!b.noCollide)for(let i=0;i<b.p.length;i++)addSeg(b.p[i],b.p[(i+1)%b.p.length],b)}
 const collide=(p,R)=>{for(let it=0;it<3;it++){let hit=false;for(const s of col.at(p.x,p.z)){const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],l=dx*dx+dz*dz;if(!l)continue;const t=Math.max(0,Math.min(1,((p.x-s.a[0])*dx+(p.z-s.a[1])*dz)/l)),qx=p.x-s.a[0]-t*dx,qz=p.z-s.a[1]-t*dz,d=Math.hypot(qx,qz);if(d<R&&d>1e-5){p.x+=qx/d*(R-d);p.z+=qz/d*(R-d);hit=true}}
  for(const c of circles.at(p.x,p.z)){const qx=p.x-c.x,qz=p.z-c.z,d=Math.hypot(qx,qz);if(d<R+c.r&&d>1e-5){p.x+=qx/d*(R+c.r-d);p.z+=qz/d*(R+c.r-d);hit=true}}if(!hit)break}}
 const collideQuery=(x,z,r=3)=>{const segs=new Set,cs=new Set;for(let i=Math.floor((x-r)/8);i<=Math.floor((x+r)/8);i++)for(let j=Math.floor((z-r)/8);j<=Math.floor((z+r)/8);j++){const k=i+'_'+j;for(const s of col.m.get(k)||[])segs.add(s);for(const c of circles.m.get(k)||[])cs.add(c)}return{segs:[...segs],circles:[...cs]}}
 // textures
 const TL=new THREE.TextureLoader(),tc={},an=Math.min(8,renderer.capabilities.getMaxAnisotropy())
 const tex=n=>tc[n]||(tc[n]=Object.fromEntries([['map','d'],['normalMap','n'],['roughnessMap','r']].map(([k,s])=>{const t=TL.load(`tex/${n}_${s}.jpg`);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=an;if(s==='d')t.colorSpace=THREE.SRGBColorSpace;return[k,t]})))
 // chunk streaming
 const ctx={THREE,scene,camera,renderer,data,H,rng,tex,roadDist,buildingAt,isFree,areaAt,nearBuildings,addCollider,collide,collideQuery,finishColliders,inside,warm:true,budget:0,managers:[],uniforms:{uTime:{value:0},uNight:{value:0},uSunDir:{value:new THREE.Vector3(.4,.8,.4)}}}
 ctx.makeChunks=({size,radius,build})=>{const live=new Map();let pend=[],lx=1e9,lz=1e9
  const mgr={pending:0,live,update(pos){if(Math.hypot(pos.x-lx,pos.z-lz)>size*.2){lx=pos.x;lz=pos.z;pend=[];const R=Math.ceil(radius/size)+1,ci=Math.floor(pos.x/size),cj=Math.floor(pos.z/size)
    const dist=(i,j)=>Math.hypot(Math.max(0,Math.abs((i+.5)*size-pos.x)-size/2),Math.max(0,Math.abs((j+.5)*size-pos.z)-size/2))
    for(let i=ci-R;i<=ci+R;i++)for(let j=cj-R;j<=cj+R;j++){const d=dist(i,j);if(d<radius&&!live.has(i+'_'+j))pend.push([d,i,j])}
    pend.sort((a,b)=>b[0]-a[0])
    for(const[k,o]of live){const[i,j]=k.split('_').map(Number);if(dist(i,j)>radius*1.15+10){live.delete(k);if(o){scene.remove(o);o.traverse(m=>{m.userData.dispose?.();if(m.geometry&&!m.geometry.userData.shared&&!m.userData.shared)m.geometry.dispose();if(m.isInstancedMesh)m.dispose()})}}}}
   do{const p=pend.pop();if(!p)break;const t=performance.now();let o=null;try{o=build(p[1]*size,p[2]*size,(p[1]+1)*size,(p[2]+1)*size,p[1],p[2])}catch(e){console.error('chunk',e)}live.set(p[1]+'_'+p[2],o);if(o)scene.add(o);ctx.budget-=performance.now()-t}while(ctx.budget>0)
   mgr.pending=pend.length}}
  ctx.managers.push(mgr);return mgr}
 return ctx}
