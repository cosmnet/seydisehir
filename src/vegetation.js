// Trees, hedge, fence, grass. See CONTRACT.md
import * as THREE from 'three'
import {rnd,paintAll,alphaTexture} from './vegetation_tex.js'
import {SPECIES,G,card} from './vegetation_geo.js'
const FIR=0,PLANE=1,BIRCH=2,PINE=3,POPLAR=4,FRUIT=5
const V3=THREE.Vector3,lerp=(a,b,t)=>a+(b-a)*t,F=x=>x.toFixed(6)
const hash=(i,j,s=0)=>{let h=Math.imul(i,374761393)^Math.imul(j,668265263)^Math.imul(s+7,1274126177);h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296}

const WIND=(sway,leaf)=>`
vec3 transformed=vec3(position);
{
#ifdef USE_INSTANCING
 vec2 wp=instanceMatrix[3].xz;
#else
 vec2 wp=position.xz*.15;
#endif
 float ph=uTime*1.15+wp.x*.13+wp.y*.17,fl=position.y*position.y*${F(sway)};
 float gust=.65+.35*sin(uTime*.31+wp.x*.02);
 transformed.x+=(sin(ph)+.5*sin(ph*2.3+1.3))*fl*gust;transformed.z+=cos(ph*.83)*fl*.7*gust;
 ${leaf?`transformed+=${F(leaf)}*gust*sin(uTime*vec3(2.7,3.3,2.3)+position.yzx*vec3(2.1,1.7,2.9)+wp.x);`:''}
}`
const NORMAL=`float faceDirection=1.0;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;`
// light leaking through leaves; reuses the already shadowed directional light left by lights_fragment_begin
const IGN='float vegIgn(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}\n'
const SSS=k=>`#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
{float w=clamp(.5-.5*dot(normal,directLight.direction),0.,1.);float bk=clamp(dot(-geometryViewDir,directLight.direction),0.,1.);float f=bk*bk*bk*(.35+.65*bk*bk*bk);
 reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(1.12,1.2,.45)*RECIPROCAL_PI*${F(k)}*(w*.62+f*2.1);}
#endif`

export function create(ctx){
  const {scene,data,uniforms}=ctx,root=new THREE.Group();root.name='vegetation';scene.add(root)
  const H=(x,z)=>{try{return ctx.H(x,z)||0}catch{return 0}}
  const RD=(x,z)=>{try{return ctx.roadDist(x,z)||{d:99}}catch{return{d:99}}}
  const free=(x,z,r)=>{try{return ctx.isFree(x,z,r)}catch{return false}}
  const area=(x,z)=>{try{return ctx.areaAt(x,z)||''}catch{return''}}
  const bAt=(x,z)=>{try{return ctx.buildingAt(x,z)}catch{return null}}
  const safe=(f,...a)=>{try{return f(...a)}catch(e){console.warn('[vegetation]',e.message)}}
  const T=paintAll(),bark=(()=>{try{return ctx.tex('bark')}catch{return{}}})()

  const uVL={value:new V3(0,0,1e4)}   // player x, z and the distance where 3D trees end
  const patch=(m,key,sway,leaf,sss,lod=0)=>{m.onBeforeCompile=s=>{s.uniforms.uTime=uniforms.uTime;s.vertexShader='uniform float uTime;\n'+s.vertexShader.replace('#include <begin_vertex>',WIND(sway,leaf))
      if(lod){s.uniforms.uVL=uVL;s.vertexShader='uniform vec3 uVL;varying float vLod;\n'+s.vertexShader.replace('#include <project_vertex>','vLod=smoothstep(uVL.z-22.,uVL.z-9.,distance(instanceMatrix[3].xz,uVL.xy));\n#include <project_vertex>');s.fragmentShader='varying float vLod;\n'+IGN+s.fragmentShader.replace('#include <map_fragment>','if(vLod>0.&&vegIgn(gl_FragCoord.xy)<vLod)discard;\n#include <map_fragment>')}
      if(sss)s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',NORMAL).replace('#include <lights_fragment_end>',SSS(sss))};m.customProgramCacheKey=()=>'veg_'+key+sway+'_'+leaf+'_'+sss+'_'+lod;return m}
  const leafMat=(map,sway,leaf,sss,at=.4,lod=0)=>{const m=patch(new THREE.MeshStandardMaterial({map,alphaTest:at,side:THREE.DoubleSide,vertexColors:true,roughness:.72,metalness:0}),'leaf',sway,leaf,sss,lod)
    const d=patch(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map,alphaTest:at,side:THREE.DoubleSide}),'depth',sway,leaf,0);return[m,d]}
  const barkMat=(map,sway)=>patch(new THREE.MeshStandardMaterial({map:map||bark.map||null,normalMap:bark.normalMap||null,vertexColors:true,roughness:.93}),'bark',sway,0,0,1)

  // ---------- species ----------
  const leafTex=[T.fir,T.plane,T.birch,T.pine,T.poplar,T.fruit],barkTex=[null,T.planeBark,T.birchBark,null,null,null]
  const barkAvg=[[.30,.24,.19],[.62,.60,.50],[.80,.78,.73],[.30,.22,.17],[.36,.33,.27],[.33,.28,.23]]
  const SW=[.00042,.0003,.0006,.0004,.0004,.0012],CAP=[90,70,70,110,80,110]
  const sp=SPECIES.map(([name,build],i)=>{const b=build(),tg=b.T.geo(),lg=b.L.geo(),cap=CAP[i],mtx=new THREE.InstancedBufferAttribute(new Float32Array(cap*16),16);mtx.setUsage(THREE.DynamicDrawUsage)
    const [lm,ld]=leafMat(leafTex[i],SW[i],i===FIR||i===PINE?.012:.026,i===FIR||i===PINE?.45:.85,.4,1)
    const trunk=new THREE.InstancedMesh(tg,barkMat(barkTex[i],SW[i]),cap),leaf=new THREE.InstancedMesh(lg,lm,cap)
    trunk.instanceMatrix=mtx;leaf.instanceMatrix=mtx;leaf.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(cap*3).fill(1),3);leaf.customDepthMaterial=ld
    for(const m of[trunk,leaf]){m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.count=0;m.name='veg_'+name;root.add(m)}
    return{name,H:b.H,R:b.R,trunk,leaf,cap,mtx,col:leaf.instanceColor,n:0,tris:(tg.index.count+lg.index.count)/3}})

  // ---------- impostor atlas (each species rendered from 2 sides) ----------
  const CELL=512,AW=CELL*4,AH=CELL*3,ext=sp.map(s=>Math.max(s.H,s.R*2)*1.05)
  const atlas=(()=>{const r=ctx.renderer,rt=new THREE.WebGLRenderTarget(AW,AH,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter}),sc=new THREE.Scene()
    const mk=(map,flat)=>new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{map:{value:map},flat_:{value:new V3(...flat)}},vertexShader:'varying vec2 vU;varying vec3 vC;attribute vec3 color;void main(){vU=uv;vC=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`uniform sampler2D map;uniform vec3 flat_;varying vec2 vU;varying vec3 vC;void main(){vec3 c;${map?'vec4 t=texture2D(map,vU);if(t.a<.4)discard;c=t.rgb*vC;':'c=pow(flat_,vec3(2.2))*vC;'}gl_FragColor=vec4(pow(c,vec3(1./2.2)),1.);}`})
    const old=r.getRenderTarget(),oc=new THREE.Color(),oa=r.getClearAlpha(),ac=r.autoClear;r.getClearColor(oc)
    r.setClearColor(0,0);rt.viewport.set(0,0,AW,AH);r.setRenderTarget(rt);r.clear();r.autoClear=false
    sp.forEach((s,i)=>{const g=new THREE.Group();g.add(new THREE.Mesh(s.leaf.geometry,mk(leafTex[i],[1,1,1])),new THREE.Mesh(s.trunk.geometry,mk(null,barkAvg[i])));sc.add(g)
      const E=ext[i],cam=new THREE.OrthographicCamera(-E/2,E/2,E,0,.1,100);cam.position.set(0,0,40)
      for(let v=0;v<2;v++){const c=i*2+v;g.rotation.y=v*1.9;rt.viewport.set((c%4)*CELL,(c>>2)*CELL,CELL,CELL);r.setRenderTarget(rt);r.render(sc,cam)}
      sc.remove(g)})
    const buf=new Uint8Array(AW*AH*4);r.readRenderTargetPixels(rt,0,0,AW,AH,buf);r.setRenderTarget(old);r.setClearColor(oc,oa);r.autoClear=ac;rt.dispose()
    return alphaTexture(buf,AW,AH,.45)})()
  const BCAP=24000,bPos=new THREE.InstancedBufferAttribute(new Float32Array(BCAP*4),4),bCell=new THREE.InstancedBufferAttribute(new Float32Array(BCAP*4),4),bTint=new THREE.InstancedBufferAttribute(new Float32Array(BCAP*3),3)
  const bg=new THREE.InstancedBufferGeometry();{const q=new THREE.PlaneGeometry(1,1,2,1);q.translate(0,.5,0);bg.setIndex(q.index);for(const k of['position','normal','uv'])bg.setAttribute(k,q.attributes[k])}
  for(const [k,a] of [['iPos',bPos],['iCell',bCell],['iTint',bTint]]){a.setUsage(THREE.DynamicDrawUsage);bg.setAttribute(k,a)}
  bg.instanceCount=0
  const bm=new THREE.MeshStandardMaterial({map:atlas,alphaTest:.45,side:THREE.DoubleSide,roughness:.85})
  bm.onBeforeCompile=s=>{s.uniforms.uVL=uVL;s.vertexShader='uniform vec3 uVL;varying float vLod;attribute vec4 iPos;attribute vec4 iCell;attribute vec3 iTint;varying vec3 vTint;\n'+s.vertexShader
      .replace('#include <uv_vertex>',`#include <uv_vertex>
 vTint=iTint;vMapUv=iCell.xy+vec2(iCell.w<0.?1.-uv.x:uv.x,uv.y)*vec2(.25,1./3.);`)
      .replace('#include <beginnormal_vertex>',`vec2 bd=normalize(cameraPosition.xz-iPos.xz+vec2(1e-4));vec3 bdr=vec3(bd.y,0.,-bd.x);
 vec3 objectNormal=normalize(bdr*position.x*2.1+vec3(0.,(position.y-.3)*1.2,0.)+vec3(bd.x,0.,bd.y)*.6);`)
      .replace('#include <begin_vertex>','vLod=smoothstep(uVL.z-22.,uVL.z-9.,distance(iPos.xz,uVL.xy));vec3 transformed=iPos.xyz+bdr*position.x*iPos.w+vec3(0.,position.y*iCell.z,0.);')
    s.fragmentShader='varying vec3 vTint;varying float vLod;\n'+IGN+s.fragmentShader.replace('#include <color_fragment>','if(vLod<1.&&vegIgn(gl_FragCoord.xy)>=vLod)discard;diffuseColor.rgb*=vTint;').replace('#include <normal_fragment_begin>',NORMAL).replace('#include <lights_fragment_end>',SSS(.4))}
  bm.customProgramCacheKey=()=>'veg_billboard'
  const far=new THREE.Mesh(bg,bm);far.frustumCulled=false;far.receiveShadow=false;far.castShadow=true
  // the shadow pass turns the cards towards the light, so distant trees throw shadows for 4 triangles each
  far.customDepthMaterial=(()=>{const d=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:atlas,alphaTest:.45,side:THREE.DoubleSide});d.onBeforeCompile=s=>{s.vertexShader='attribute vec4 iPos;attribute vec4 iCell;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vMapUv=iCell.xy+vec2(iCell.w<0.?1.-uv.x:uv.x,uv.y)*vec2(.25,1./3.);')
      .replace('#include <begin_vertex>','vec3 bdr=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])+vec3(1e-5,0.,0.));vec3 transformed=iPos.xyz+bdr*position.x*iPos.w+vec3(0.,position.y*iCell.z,0.);')};d.customProgramCacheKey=()=>'veg_billboard_depth';return d})();far.name='veg_far';root.add(far)

  // ---------- placement ----------
  const X=[],Y=[],Z=[],S=[],SY=[],RO=[],SPC=[],CR=[],CG=[],CB=[],grid=new Map()
  const TINT=[[[.88,1,1.0],[1.04,1.04,.88]],[[.9,.96,.85],[1.12,1.08,.95]],[[.95,1,.85],[1.18,1.1,.95]],[[.85,.95,.9],[1.1,1.05,.95]],[[.88,.98,.88],[1.1,1.06,.95]],[[.82,.95,.85],[1.25,1.12,.9]]]
  const add=(k,x,z,s,md=3,col=true)=>{const gi=Math.floor(x/4),gj=Math.floor(z/4);for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const c=grid.get((gi+i)*20011+gj+j);if(c)for(const t of c)if((X[t]-x)**2+(Z[t]-z)**2<md*md)return false}
    const n=X.length,a=hash(x*10|0,z*10|0,1),b=hash(x*10|0,z*10|0,2),c=hash(x*10|0,z*10|0,3),br=.86+.26*c,A=TINT[k][0],B=TINT[k][1]
    X.push(x);Z.push(z);Y.push(H(x,z)-.03);S.push(s);SY.push(.9+.22*b);RO.push(a*6.283);SPC.push(k);CR.push(lerp(A[0],B[0],b)*br);CG.push(lerp(A[1],B[1],b)*br);CB.push(lerp(A[2],B[2],b)*br)
    const key=gi*20011+gj;grid.has(key)?grid.get(key).push(n):grid.set(key,[n]);if(col&&ctx.addCollider)safe(ctx.addCollider,{x,z,r:[.3,.5,.25,.32,.35,.2][k]*s});return true}
  const pick=(r,t)=>{let a=0;for(const[k,w]of t){a+=w;if(r<a)return k}return t[t.length-1][0]}

  // the ground module publishes the planted median; fall back to computing it
  let med=[]
  safe(()=>{if(!Array.isArray(ctx.median))return;let run=[],l=null;for(const m of ctx.median){if(l&&Math.hypot(m.x-l.x,m.z-l.z)>5){if(run.length>5)med.push(run);run=[]}const n=l&&run.length?2:1;for(let i=n-1;i>=0;i--)run.push(n>1&&i?[(l.x+m.x)/2,(l.z+m.z)/2,(l.w+m.w)/2]:[m.x,m.z,m.w]);l=m}if(run.length>5)med.push(run)})
  // median of the boulevard: midpoints between opposite carriageways
  if(!med.length)safe(()=>{const ways=data.roads.filter(r=>r.o&&/Seyit Harun/.test(r.n||'')&&r.p.length>1)
    for(const w of ways){let run=[],acc=0
      const flush=()=>{if(run.length>4)med.push(run);run=[]}
      for(let i=0;i+1<w.p.length;i++){const a=w.p[i],b=w.p[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!L)continue;const dx=(b[0]-a[0])/L,dz=(b[1]-a[1])/L
        for(;acc<L;acc+=1){const x=a[0]+dx*acc,z=a[1]+dz*acc;if(dz<.25){flush();continue}
          let bd=1e9,bx=0,bz=0,bw=8;for(const q of ways)if(q!==w)for(let j=0;j+1<q.p.length;j++){const c=q.p[j],d=q.p[j+1],ex=d[0]-c[0],ez=d[1]-c[1],l2=ex*ex+ez*ez;if(!l2||(ex*dx+ez*dz)/Math.sqrt(l2)>-.6)continue;const t=Math.max(0,Math.min(1,((x-c[0])*ex+(z-c[1])*ez)/l2)),px=c[0]+ex*t,pz=c[1]+ez*t,D=Math.hypot(px-x,pz-z);if(D<bd){bd=D;bx=px;bz=pz;bw=q.w}}
          const gap=bd-(w.w+bw)/2;if(bd>30||gap<1.6){flush();continue}
          const f=(w.w/2+gap/2)/bd,mx=x+(bx-x)*f,mz=z+(bz-z)*f;if(RD(mx,mz).d<Math.min(gap/2-.35,1.6)||RD(mx,mz).d<.75){flush();continue}
          run.push([mx,mz,gap])}acc-=L}
      flush()}})
  let mi=0
  for(const run of med)safe(()=>{let next=3;for(let i=0;i<run.length;i++){if(i<next||i>run.length-3)continue;const[x,z]=run[i],r=hash(i,mi,9);add(mi%7===5?PINE:FIR,x,z,.72+.42*r,4);next=i+12+Math.round(hash(i,mi,4)*4);mi++}})

  // station: old plane tree and the birch park
  add(PLANE,5.5,-8,1.02,2)
  safe(()=>{const R=rnd(77),pts=[[-7,29],[-3.5,31.5],[1,29.5],[4,33],[-6,35.5],[-1.5,37],[3,39.5],[-8,40],[6.5,30]];for(const[x,z]of pts)if(free(x,z,1))add(BIRCH,x+R()*.8-.4,z+R()*.8-.4,.72+R()*.3,2.5)
    if(free(-10,33,1))add(PINE,-10,33,.7,2.5)})

  // polygons
  const inside=(x,z,p)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if(a[1]>z!==b[1]>z&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
  const AR={park:[8,.62,[[FIR,.22],[PINE,.18],[PLANE,.2],[BIRCH,.16],[FRUIT,.24]]],cemetery:[6.5,.72,[[PINE,.5],[FIR,.42],[POPLAR,.08]]],forest:[8,.8,[[PINE,.75],[FIR,.25]]],school:[13,.38,[[PINE,.35],[FIR,.2],[PLANE,.2],[FRUIT,.25]]],village_green:[10,.5,[[FRUIT,.4],[PLANE,.3],[BIRCH,.3]]],grass:[10,.4,[[FRUIT,.5],[FIR,.25],[BIRCH,.25]]],hospital:[13,.4,[[PINE,.4],[FIR,.3],[PLANE,.3]]],university:[14,.4,[[PINE,.5],[FRUIT,.5]]],meadow:[18,.25,[[FRUIT,.6],[POPLAR,.4]]]}
  data.areas.forEach((a,ai)=>safe(()=>{const c=AR[a.k];if(!c)return;let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9;for(const p of a.p){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);z0=Math.min(z0,p[1]);z1=Math.max(z1,p[1])}
    let st=c[0];const cells=(x1-x0)*(z1-z0)/st/st;if(cells>2600)st*=Math.sqrt(cells/2600);let i=0
    for(let x=x0+st/2;x<x1;x+=st,i++){let j=0;for(let z=z0+st/2;z<z1;z+=st,j++){if(hash(i,j,ai)>c[1])continue;const X_=x+(hash(i,j,ai+50)-.5)*st*.85,Z_=z+(hash(i,j,ai+90)-.5)*st*.85;if(!inside(X_,Z_,a.p)||!free(X_,Z_,2)||RD(X_,Z_).d<1.4)continue
      const k=pick(hash(i,j,ai+130),c[2]);add(k,X_,Z_,.62+.5*hash(i,j,ai+170),3,a.k!=='forest')}}}))
  // poplar rows along fields and streams
  const rows=[...data.areas.filter(a=>a.k==='farmland'||a.k==='meadow').map(a=>[...a.p,a.p[0]]),...(data.water||[]).filter(w=>w.p&&w.p.length>1).map(w=>w.p)]
  let pc=0;rows.forEach((p,ri)=>safe(()=>{for(let i=0;i+1<p.length&&pc<700;i++){const a=p[i],b=p[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<8||hash(i,ri,5)>.55)continue;for(let t=2;t<L;t+=4.6){const x=a[0]+(b[0]-a[0])*t/L+hash(t|0,i,2),z=a[1]+(b[1]-a[1])*t/L+hash(t|0,i,3);if(free(x,z,2.5)&&add(POPLAR,x,z,.75+.45*hash(t|0,i,ri),3,false))pc++}}}))
  // street trees
  data.roads.forEach((r,ri)=>safe(()=>{if(!/^(secondary|tertiary|residential|living_street)$/.test(r.k)||/Seyit Harun/.test(r.n||''))return;const res=r.k==='residential'||r.k==='living_street';if(res&&hash(ri,3,3)>.4)return
    const k0=pick(hash(ri,1,1),[[FRUIT,.5],[PLANE,.26],[BIRCH,.08],[FIR,.16]]);let acc=6
    for(let i=0;i+1<r.p.length;i++){const a=r.p[i],b=r.p[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!L)continue;const dx=(b[0]-a[0])/L,dz=(b[1]-a[1])/L
      for(;acc<L;acc+=res?17:11)for(const s of[-1,1]){const q=acc|0;if(hash(q+i*97,ri,s+5)>(res?.42:.6))continue;const o=r.w/2+1.25,x=a[0]+dx*acc-dz*s*o,z=a[1]+dz*acc+dx*s*o,d=RD(x,z).d;if(d<.7||d>3||!free(x,z,k0===PLANE?2.6:1.5))continue
        add(k0,x,z,(k0===FRUIT?.8:k0===PLANE?.55:.6)+.32*hash(q,ri,s+20),6)}
      acc-=L}}))
  // gardens
  let gc=0;data.buildings.forEach((b,bi)=>safe(()=>{if(gc>6500||(b.k!=='house'&&b.k!=='shed'&&b.k!=='apt')||hash(bi,1,1)>(b.k==='apt'?.35:.75))return;const cx=b.cx??b.p[0][0],cz=b.cz??b.p[0][1];let r=0;for(const p of b.p)r=Math.max(r,Math.hypot(p[0]-cx,p[1]-cz))
    for(let t=0;t<3;t++){const a=hash(bi,t,2)*6.283,d=r*.75+2.6+hash(bi,t,3)*6,x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d;if(!free(x,z,2.5)||RD(x,z).d<2)continue;const k=pick(hash(bi,t,4),[[FRUIT,.74],[POPLAR,.08],[PINE,.06],[FIR,.05],[PLANE,.04],[BIRCH,.03]]);if(add(k,x,z,(k===FRUIT?.62:.5)+.45*hash(bi,t,5),3.2,RD(x,z).d<8)){gc++;if(t)break}}}))
  const N=X.length,px=new Float32Array(X),py=new Float32Array(Y),pz=new Float32Array(Z),d2=new Float32Array(N),ring=new Float32Array(16)

  // ---------- LOD bucketing ----------
  const TRI=420000,NEAR=115,FAR2=1500*1500;let near=NEAR
  const rebucket=(x,z)=>{ring.fill(0);for(let i=0;i<N;i++){const a=px[i]-x,b=pz[i]-z,d=a*a+b*b;d2[i]=d;if(d<NEAR*NEAR)ring[Math.sqrt(d)/8|0]+=sp[SPC[i]].tris}
    let acc=0;near=NEAR;for(let r=0;r<16;r++){acc+=ring[r];if(acc>TRI&&r>2){near=Math.min(NEAR,r*8);break}}
    const n2=near*near,o2=Math.max(0,near-30)**2;uVL.value.z=near;let bn=0;for(const s of sp)s.n=0
    for(let i=0;i<N;i++){const d=d2[i];if(d>FAR2)continue;const k=SPC[i],s=sp[k]
      if(d<n2&&s.n<s.cap){const c=Math.cos(RO[i])*S[i],q=Math.sin(RO[i])*S[i],a=s.mtx.array,o=s.n*16;a[o]=c;a[o+1]=0;a[o+2]=-q;a[o+3]=0;a[o+4]=0;a[o+5]=S[i]*SY[i];a[o+6]=0;a[o+7]=0;a[o+8]=q;a[o+9]=0;a[o+10]=c;a[o+11]=0;a[o+12]=px[i];a[o+13]=py[i];a[o+14]=pz[i];a[o+15]=1
        const cc=s.col.array,j=s.n*3;cc[j]=CR[i];cc[j+1]=CG[i];cc[j+2]=CB[i];s.n++;if(d<o2)continue}
      if(bn<BCAP){const j=bn*4,e=ext[k]*S[i],c=k*2+(RO[i]>3.14?1:0);bPos.array[j]=px[i];bPos.array[j+1]=py[i];bPos.array[j+2]=pz[i];bPos.array[j+3]=e;bCell.array[j]=(c%4)*.25;bCell.array[j+1]=(c>>2)/3;bCell.array[j+2]=e*SY[i];bCell.array[j+3]=(RO[i]*7%1)>.5?1:-1
        const t=bn*3;bTint.array[t]=CR[i];bTint.array[t+1]=CG[i];bTint.array[t+2]=CB[i];bn++}}
    const part=(a,n)=>{a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize)};part(bPos,bn);part(bCell,bn);part(bTint,bn);for(const s of sp){part(s.mtx,s.n);part(s.col,s.n);s.trunk.count=s.leaf.count=s.n;s.trunk.visible=s.leaf.visible=s.n>0;s.mtx.needsUpdate=true;s.col.needsUpdate=true}
    bg.instanceCount=bn;bPos.needsUpdate=bCell.needsUpdate=bTint.needsUpdate=true}

  // ---------- hedge + picket fence ----------
  const hedges=[];const hm=patch(new THREE.MeshStandardMaterial({map:T.hedge,vertexColors:true,roughness:.85}),'hedge',0,0,0),[hs]=leafMat(T.sprig,0,.006,.5)
  const fence=new G
  const PROF=[[-1,-.15],[-1.05,.2],[-1.0,.45],[-.78,.64],[-.3,.72],[.3,.72],[.78,.64],[1.0,.45],[1.05,.2],[1,-.15]]
  const wob=(a,b)=>Math.sin(a*2.1+b*1.7)*.35+Math.sin(a*5.3-b*2.9+1)*.3+Math.sin(a*11.7+b*4.1+2)*.22
  const box=(g,x,y,z,ax,az,w,h,t,c,tip)=>{const hx=ax*w/2,hz=az*w/2,nx=-az*t/2,nz=ax*t/2,n=new V3(),p=new V3()
    const quad=(P,nn,cc)=>{const b=P.map((q,i)=>g.v(p.set(q[0],q[1],q[2]),n.set(...nn),i&1,i>>1,cc));g.i.push(b[0],b[1],b[2],b[0],b[2],b[3])}
    for(const s of[-1,1]){const a=[x-hx+nx*s,y,z-hz+nz*s],b=[x+hx+nx*s,y,z+hz+nz*s],e=[x+hx+nx*s,y+h,z+hz+nz*s],d=[x-hx+nx*s,y+h,z-hz+nz*s];const nn=[-az*s,0,ax*s];s>0?quad([a,b,e,d],nn,c):quad([b,a,d,e],nn,c)
      if(tip){const m=[x+nx*s,y+h+tip,z+nz*s],i0=g.v(p.set(...d),n.set(...nn),0,0,c),i1=g.v(p.set(...e),n.set(...nn),1,0,c),i2=g.v(p.set(...m),n.set(...nn),.5,1,c);s>0?g.i.push(i0,i1,i2):g.i.push(i1,i0,i2)}
      quad(s>0?[[x+hx+nx,y,z+hz+nz],[x+hx-nx,y,z+hz-nz],[x+hx-nx,y+h,z+hz-nz],[x+hx+nx,y+h,z+hz+nz]]:[[x-hx-nx,y,z-hz-nz],[x-hx+nx,y,z-hz+nz],[x-hx+nx,y+h,z-hz+nz],[x-hx-nx,y+h,z-hz-nz]],[ax*s,0,az*s],c)}
    if(!tip)quad([[x-hx+nx,y+h,z-hz+nz],[x+hx+nx,y+h,z+hz+nz],[x+hx-nx,y+h,z+hz-nz],[x-hx-nx,y+h,z-hz-nz]],[0,1,0],c)}
  med.forEach((run,ri)=>safe(()=>{for(let st=0;st<run.length-3;st+=70){const en=Math.min(run.length-1,st+70),g=new G,l=new G,n=new V3(),p=new V3(),R=rnd(ri*100+st);let s=0,base=-1
    for(let i=st;i<en+.001;i+=.34){const i0=Math.min(run.length-2,i|0),f=i-i0,a=run[i0],b=run[i0+1],x=lerp(a[0],b[0],f),z=lerp(a[1],b[1],f),gap=lerp(a[2],b[2],f);let dx=b[0]-a[0],dz=b[1]-a[1];const dl=Math.hypot(dx,dz)||1;dx/=dl;dz/=dl
      const end=Math.min(1,Math.sqrt(Math.max(.02,Math.min(i,run.length-1-i)/1.2))),hw=Math.min(.95,Math.max(.4,gap/2-.65))*end,y=H(x,z)+.1,s0=g.p.length/3
      const L=ri*400+i
      for(let k=0;k<PROF.length;k++){const w=wob(L,k*.8),u=PROF[k][0]*hw*(1+w*.1),h=PROF[k][1]*lerp(.75,1,end)*(1+w*.085),c=lerp(.42,1,Math.min(1,Math.max(0,PROF[k][1]/.62)))*(1+w*.16);n.set(-dz*PROF[k][0],PROF[k][1]>.5?1.3:.25,dx*PROF[k][0]).normalize();g.v(p.set(x-dz*u,y+h,z+dx*u),n,i*1.1,k*.24,[c,c,c])}
      if(base>=0)for(let k=0;k<PROF.length-1;k++){const q=base+k,t=s0+k;g.i.push(q,q+1,t,t,q+1,t+1)}
      base=s0
      for(let q=0;q<20;q++){const k=1+R()*(PROF.length-3),k0=k|0,kf=k-k0,u=lerp(PROF[k0][0],PROF[k0+1][0],kf)*hw,h=lerp(PROF[k0][1],PROF[k0+1][1],kf),o=new V3(-dz*u/hw,h>.5?1.1:.3,dx*u/hw).normalize(),uy=o.clone().add(new V3(R()-.5,R()*.7,R()-.5)).normalize(),ux=new V3(R()-.5,R()-.5,R()-.5).cross(uy).normalize(),sz=.13+R()*.09,c=lerp(.5,1.05,Math.min(1,h/.62))*(.85+R()*.3)
        const jt=(R()-.5)*.34;card(l,new V3(x-dz*u+dx*jt,y+h-.05,z+dx*u+dz*jt).addScaledVector(o,-.05),ux,uy,sz,sz,1,0,(P,N_)=>{N_.copy(o);return[c,c,c]})}
      // fence on the stretch by the station
      if(z>-42&&z<62&&i>1.5&&i<run.length-2.5){for(const sd of[-1,1]){const o=(hw*1.08+.16)*sd,fx=x-dz*o,fz=z+dx*o,fy=H(fx,fz)+.12,v=.8+R()*.35;for(const m of[-.085,.085])box(fence,fx+dx*m,fy+.04,fz+dz*m,dx,dz,.075,.42+R()*.02,.018,[.25*v,.15*v,.085*v],.05)
          const px_=fx+dz*.02*sd,pz_=fz-dx*.02*sd;for(const hh of[.14,.34])box(fence,px_,fy+hh,pz_,dx,dz,.345,.045,.02,[.2,.12,.07],0)}}}
    if(g.i.length<10)continue
    const gg=g.geo();const A=new THREE.Mesh(gg,hm),B=new THREE.Mesh(l.geo(),hs);A.castShadow=A.receiveShadow=B.receiveShadow=true;A.name='veg_hedge';root.add(A,B);gg.computeBoundingSphere();hedges.push([A,B,gg.boundingSphere.center])}}))
  if(fence.i.length){const m=new THREE.Mesh(fence.geo(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7,side:THREE.DoubleSide}));m.castShadow=m.receiveShadow=true;m.name='veg_fence';root.add(m)}

  // ---------- near-field grass (toroidal grid, only changed cells are rewritten) ----------
  const strip=(x,z)=>ctx.stationGrass?ctx.stationGrass(x,z):x>4.2&&x<6.6&&(z>-19.4&&z<-12.6||z>-5.4&&z<7.9)
  const GK={park:1,grass:1,cemetery:1,village_green:1,meadow:1,forest:1}
  const lawn=(x,z)=>(strip(x,z)||GK[area(x,z)]===1)&&RD(x,z).d>.25&&!bAt(x,z)
  const tuft=()=>{const g=new G,R=rnd(5),n=new V3(),p=new V3();for(let b=0;b<18;b++){const a=R()*6.283,r=Math.sqrt(R())*.31,x=Math.cos(a)*r,z=Math.sin(a)*r,h=.045+R()*R()*.13,q=R()*6.283,w=.0065+R()*.006,lx=Math.cos(q)*h*.6,lz=Math.sin(q)*h*.6,tx=-Math.sin(q)*w,tz=Math.cos(q)*w,y=.85+R()*.35
      n.set(lx*.8,1,lz*.8).normalize();const v=(X,Y_,Z_,c)=>g.v(p.set(X,Y_,Z_),n,0,0,[c*y*(.95+R()*.2),c*y,c*y]);g.i.push(v(x-tx,0,z-tz,.66),v(x+tx,0,z+tz,.66),v(x+lx,h,z+lz,1.22))}return g.geo()}
  const weed=()=>{const g=new G,R=rnd(6),n=new V3(),p=new V3(),v=(x,y,z,c)=>g.v(p.set(x,y,z),n,0,0,c);for(let b=0;b<9;b++){const a=b/9*6.283+R()*.5,l=.07+R()*.08,w=.014+R()*.01,c=Math.cos(a),s=Math.sin(a),h=.03+R()*.05,k=.75+R()*.5,C=[.75*k,.95*k,.6*k];n.set(c*.4,.9,s*.4).normalize();const i=[v(0,.005,0,[.4,.5,.35]),v(c*l*.55-s*w,h,s*l*.55+c*w,C),v(c*l*.55+s*w,h,s*l*.55-c*w,C),v(c*l,h*.6,s*l,C)];g.i.push(i[0],i[1],i[2],i[1],i[3],i[2])}
    for(let f=0;f<2;f++){const x=(R()-.5)*.14,z=(R()-.5)*.14,h=.1+R()*.07;n.set(0,1,0);let i=[v(-.002,0,0,[.7,.8,.5]),v(.002,0,0,[.7,.8,.5]),v(x,h,z,[.9,1,.6])];g.i.push(...i);const c=v(x,h+.006,z,[7,3.6,.12]);let q=[];for(let k=0;k<7;k++)q.push(v(x+Math.cos(k*.8976)*.017,h,z+Math.sin(k*.8976)*.017,[8,4.6,.2]));for(let k=0;k<7;k++)g.i.push(c,q[k],q[(k+1)%7])}return g.geo()}
  const gmat=(c,k)=>{const m=new THREE.MeshStandardMaterial({color:c,vertexColors:true,side:THREE.DoubleSide,roughness:.9,depthWrite:false});m.onBeforeCompile=s=>{s.uniforms.uTime=uniforms.uTime;s.vertexShader='uniform float uTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`vec3 transformed=vec3(position);{vec2 w=instanceMatrix[3].xz;float d=distance(w,cameraPosition.xz);transformed.xz*=1.+d*.028;transformed*=1.-smoothstep(15.,22.5,d);float gn=.5+.25*sin(w.x*.31+w.y*.17+1.)+.25*sin(w.x*.13-w.y*.41+sin(w.y*.23)*2.);vColor.rgb*=mix(vec3(1.2,1.06,.72),vec3(.84,1.,.86),gn);transformed.xz+=vec2(sin(uTime*1.9+w.x*.6+w.y*.3),cos(uTime*1.6+w.y*.7))*position.y*.12;}`)
      s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',NORMAL).replace('#include <lights_fragment_end>',SSS(.7))};m.customProgramCacheKey=()=>'veg_grass2';return m}
  const patchGrid=(n,cell,geo,mat,valid,salt,smin,smax)=>{const m=new THREE.InstancedMesh(geo,mat,n*n);m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(n*n*3).fill(1),3);m.frustumCulled=false;m.receiveShadow=true;m.renderOrder=1;root.add(m);const MA=new Float32Array(n*n*16),CA=new Float32Array(n*n*3)
    const wi=new Int32Array(n*n).fill(1e9|0),wj=new Int32Array(n*n),ok=new Uint8Array(n*n);let li=1e9,lj=1e9,cnt=0
    return(x,z)=>{const ci=Math.floor(x/cell),cj=Math.floor(z/cell);if(Math.abs(ci-li)<3&&Math.abs(cj-lj)<3)return;li=ci;lj=cj;const i0=ci-(n>>1),j0=cj-(n>>1),A=MA,C=CA;let ch=false
      for(let a=0;a<n;a++){const i=i0+(((a-i0)%n)+n)%n;for(let b=0;b<n;b++){const j=j0+(((b-j0)%n)+n)%n,s=a*n+b;if(wi[s]===i&&wj[s]===j)continue;wi[s]=i;wj[s]=j;const gx=(i+hash(i,j,salt))*cell,gz=(j+hash(i,j,salt+1))*cell,o=s*16,v=valid(gx,gz,hash(i,j,salt+2))?1:0
        if(v===0&&ok[s]===0)continue;cnt+=v-ok[s];ok[s]=v;ch=true;if(!v){A[o]=A[o+5]=A[o+10]=0;A[o+15]=1;continue}
        const r=hash(i,j,salt+3)*6.283,sc=lerp(smin,smax,hash(i,j,salt+4)),t=hash(i>>2,j>>2,salt+5),q=.8+.4*hash(i,j,salt+6);A[o]=Math.cos(r)*sc;A[o+2]=-Math.sin(r)*sc;A[o+5]=sc;A[o+8]=Math.sin(r)*sc;A[o+10]=Math.cos(r)*sc;A[o+12]=gx;A[o+13]=H(gx,gz)+(strip(gx,gz)?.1:0);A[o+14]=gz;A[o+15]=1;C[s*3]=q*lerp(.85,1.35,t);C[s*3+1]=q;C[s*3+2]=q*.9}}
      if(ch){const D=m.instanceMatrix.array,E=m.instanceColor.array;let q=0;for(let s=0;s<n*n;s++)if(ok[s]){const o=s*16,p=q*16;for(let k=0;k<16;k++)D[p+k]=A[o+k];for(let k=0;k<3;k++)E[q*3+k]=C[s*3+k];q++}m.count=q;m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}m.visible=cnt>0}}
  const grassUp=patchGrid(122,.38,tuft(),gmat(0x7f8d42),(x,z)=>lawn(x,z),200,.7,1.5)
  const weedUp=patchGrid(60,.95,weed(),gmat(0x5f7f38),(x,z,h)=>{const d=RD(x,z).d;if(d>0&&d<.3)return h<.4;return h<.22&&lawn(x,z)},300,.6,1.4)

  // ---------- update ----------
  let lx=1e9,lz=1e9
  const update=(dt,p)=>{if(!p)return;const x=p.x,z=p.z;uVL.value.x=x;uVL.value.y=z;if((x-lx)**2+(z-lz)**2>64){lx=x;lz=z;rebucket(x,z);for(const h of hedges){const d=Math.hypot(h[2].x-x,h[2].z-z);h[0].visible=d<420;h[1].visible=d<130}}
    grassUp(x,z);weedUp(x,z)}
  safe(update,0,ctx.camera?.position||{x:5,z:20})
  ctx.vegetation={count:N,median:med,tris:sp.map(s=>s.tris)}
  console.log('[stat] vegetation trees',N,'median runs',med.length,'tris/sp',sp.map(s=>s.name+':'+(s.tris|0)).join(' '),'near',near,'lod0',sp.map(s=>s.n).join('/'),'far',bg.instanceCount)
  return{update}
}
