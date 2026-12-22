// Cascaded sun shadows + drifting cloud shadows for every lit material (patched into THREE.ShaderChunk). See CONTRACT2.md
import * as THREE from 'three'
// cascade: map size, half extent (m), forward shift (m), light distance (m), depth range (m), normal offset (m), smallest caster radius (m)
const C=[{s:4096,half:45,shift:27,dist:260,far:620,nb:.022,min:0},{s:2048,half:160,shift:95,dist:520,far:1100,nb:.13,min:.7},{s:2048,half:700,shift:200,dist:1700,far:3400,nb:.55,min:5}]
// shared by reference with every material: [cloud offset x,y | size2 | cloud strength] [1/size0..2 | 1/sin(elevation)] [range0..2 | penumbra slope]
const U=new Float32Array(12)
let rts=null

const PARS=`
#if NUM_DIR_LIGHT_SHADOWS > 0
uniform highp sampler2DShadow uCsmD[3];
uniform highp sampler2D uCsmRaw[1];
uniform vec4 uCsm[3];
float csmIgn(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float csmPcf(highp sampler2DShadow m,vec3 c,float rad,int n,float phi){
 vec2 v=vec2(cos(phi),sin(phi));float s=0.,k=1./float(n);
 for(int i=0;i<n;i++){s+=textureLod(m,vec3(c.xy+v*rad*sqrt((float(i)+.5)*k),c.z),0.);v=mat2(-.7373688,.6754903,-.6754903,-.7373688)*v;}
 return s*k;}
float csmH(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float csmN(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(csmH(i),csmH(i+vec2(1.,0.)),f.x),mix(csmH(i+vec2(0.,1.)),csmH(i+vec2(1.,1.)),f.x),f.y);}
float csmCloud(){
#if NUM_DIR_LIGHT_SHADOWS > 2
 if(uCsm[0].w<=0.)return 1.;
 vec2 p=((vDirectionalShadowCoord[2].xy-.5)*uCsm[0].z+uCsm[0].xy)*vec2(1.,uCsm[1].w);
 float n=csmN(p*.0021)*.6+csmN(p*.0053+17.3)*.28+csmN(p*.0137+5.1)*.12;
 return 1.-uCsm[0].w*smoothstep(.5,.7,n);
#else
 return 1.;
#endif
}
float csmEdge(vec3 c){vec2 a=abs(c.xy-.5)*2.;return c.z<0.||c.z>1.?2.:max(a.x,a.y);}
// ng: geometric normal, L: direction to the sun, both in view space
float csmSun(vec3 ng,vec3 L){
 float nl=abs(dot(ng,L)),tn=min(2.6,sqrt(max(0.,1.-nl*nl))/max(nl,.08)),ign=csmIgn(gl_FragCoord.xy),phi=ign*6.2831853;
 vec3 c0=vDirectionalShadowCoord[0].xyz;float w0=1.-smoothstep(.84,.97,csmEdge(c0)),s0=1.,s1=1.;
 if(w0>0.){
  // blocker search -> contact hardening
  float R=.42,zb=c0.z-(.03+tn*R*.75)/uCsm[2].x,cnt=0.,acc=0.;vec2 v=vec2(cos(phi),sin(phi));
  for(int i=0;i<6;i++){float d=unpackRGBAToDepth(textureLod(uCsmRaw[0],c0.xy+v*(R*uCsm[1].x)*sqrt((float(i)+.35)/6.),0.));if(d<zb){cnt+=1.;acc+=c0.z-d;}v=mat2(-.7373688,.6754903,-.6754903,-.7373688)*v;}
  float rad=cnt>0.?clamp(acc/cnt*uCsm[2].x*uCsm[2].w,.022,.42):.03;
  s0=csmPcf(uCsmD[0],vec3(c0.xy,c0.z-(.012+tn*(.012+rad*.7))/uCsm[2].x),rad*uCsm[1].x,12,phi);
 }
#if NUM_DIR_LIGHT_SHADOWS > 2
 if(w0<1.){
  vec3 c1=vDirectionalShadowCoord[1].xyz;float w1=1.-smoothstep(.86,.97,csmEdge(c1));
  if(w1>0.)s1=csmPcf(uCsmD[1],vec3(c1.xy,c1.z-(.05+tn*.3)/uCsm[2].y),.32*uCsm[1].y,8,phi);
  if(w1<1.){vec3 c2=vDirectionalShadowCoord[2].xyz;float w2=1.-smoothstep(.86,.98,csmEdge(c2)),s2=1.;
   if(w2>0.)s2=mix(1.,csmPcf(uCsmD[2],vec3(c2.xy,c2.z-(.25+tn*1.2)/uCsm[2].z),1.25*uCsm[1].z,6,phi),w2);
   s1=mix(s2,s1,w1);}
 }
#endif
 return mix(s1,s0,w0);}
#endif
`
const DIR=`#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )

	DirectionalLight directionalLight;

	// index 0 is the sun (done last, so directLight still holds it afterwards); 1..NUM_DIR_LIGHT_SHADOWS-1 only own far shadow maps
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {

		#if ( UNROLLED_LOOP_INDEX > 0 ) && ( UNROLLED_LOOP_INDEX >= NUM_DIR_LIGHT_SHADOWS )
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
		#endif

	}
	#pragma unroll_loop_end

	directionalLight = directionalLights[ 0 ];
	getDirectionalLightInfo( directionalLight, directLight );
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	{
		vec3 csmNg = normalize( cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ) + vec3( 0., 0., 1e-9 ) );
		directLight.color *= csmCloud();
		if ( receiveShadow ) directLight.color *= csmSun( csmNg, directLight.direction );
	}
	#endif
	RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );

#endif

`
function targets(){
  if(rts)return rts
  rts=C.map((c,i)=>{const d=new THREE.DepthTexture(c.s,c.s,THREE.UnsignedIntType);d.format=THREE.DepthFormat;d.compareFunction=THREE.LessEqualCompare;d.minFilter=d.magFilter=THREE.LinearFilter;d.generateMipmaps=false
    const r=new THREE.WebGLRenderTarget(c.s,c.s,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,generateMipmaps:false,depthTexture:d});r.texture.name='csm'+i;return r})
  return rts}

let installed=false
export function installShadows(){
  if(installed)return;const S=THREE.ShaderChunk,A=S.lights_fragment_begin,B=S.shadowmap_pars_fragment
  const a=A.indexOf('#if ( NUM_DIR_LIGHTS > 0 )'),b=A.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )'),decl='uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];',e=B.lastIndexOf('#endif')
  if(a<0||b<0||e<0||!B.includes(decl)){console.error('shadows: unexpected three.js shader chunks, cascades not installed');return}
  const rt=targets()
  S.lights_fragment_begin=A.slice(0,a)+DIR+A.slice(b)
  S.shadowmap_pars_fragment=(B.slice(0,e)+PARS+B.slice(e)).replace(decl,'')
  S.shadowmask_pars_fragment=S.shadowmask_pars_fragment.replace(/#if NUM_DIR_LIGHT_SHADOWS > 0[\s\S]*?#pragma unroll_loop_end\s*#endif/,'#if NUM_DIR_LIGHT_SHADOWS > 0\n shadow*=receiveShadow?csmSun(vec3(0.,0.,1.),vec3(0.,0.,1.)):1.0;\n#endif')
  // arrays are cloned by slice(), typed arrays are passed by reference: every material shares the same objects
  for(const k of['physical','standard','lambert','phong','toon','shadow']){const L=THREE.ShaderLib[k];if(!L)continue;L.uniforms.uCsmD={value:rt.map(r=>r.depthTexture)};L.uniforms.uCsmRaw={value:[rt[0].texture]};L.uniforms.uCsm={value:U}}
  installed=true}

export function createShadows(ctx,sun){
  const {scene,renderer}=ctx,rt=targets(),up=new THREE.Vector3(0,1,0),lx=new THREE.Vector3(),ly=new THREE.Vector3(),v=new THREE.Vector3(),last=new THREE.Vector3(),q=new THREE.Vector3()
  const lights=[sun]
  for(let i=1;i<3;i++){const l=new THREE.DirectionalLight(0xffffff,0);l.name='csm-helper-'+i;l.castShadow=true;scene.add(l,l.target);lights.push(l)}
  const live=[]          // casters that three.js never frustum-culls, with the cascades they belong to
  const maskOf=o=>{if(o.userData.shadowCascades!==undefined)return o.userData.shadowCascades;const n=o.name||'';if(n==='veg_far')return 7;return o.isInstancedMesh?3:7}
  const scan=()=>{live.length=0;scene.traverse(o=>{if(!o.isMesh||o.frustumCulled)return;if(o.castShadow||o.userData._csm){o.userData._csm=true;live.push(o,maskOf(o))}})}
  const st=C.map((c,k)=>{const l=lights[k],s=l.shadow,cam=s.camera
    s.mapSize.set(c.s,c.s);if(s.map&&s.map!==rt[k])s.map.dispose();s.map=rt[k];s.autoUpdate=false;s.needsUpdate=true;s.bias=0;s.normalBias=c.nb
    const base=s.updateMatrices.bind(s),fr=s.getFrustum.bind(s),bit=1<<k
    s.updateMatrices=(...a)=>{base(...a);for(let i=0;i<live.length;i+=2)live[i].castShadow=(live[i+1]&bit)!==0}
    if(k){const filt={intersectsObject:o=>{const m=o.userData.shadowCascades;if(m!==undefined&&!(m&bit))return false;const g=o.geometry;if(g&&!o.isInstancedMesh&&!o.isBatchedMesh){if(!g.boundingSphere)g.computeBoundingSphere();const e=o.matrixWorld.elements;const r=g.boundingSphere.radius*Math.hypot(e[0],e[1],e[2]);if(r<c.min)return false
      // facade-detail tiles (windows, balconies) are invisible at 0.7 m per texel: the plain building tiles cast there
      if(k===2&&r>45&&r<100&&(g.index?g.index.count:0)>12000)return false}return fr().intersectsObject(o)}};s.getFrustum=()=>filt}
    return{l,s,cam,half:0,x:1e9,z:1e9,age:1e9}})
  const size=(k,h)=>{const t=st[k];if(t.half===h)return;t.half=h;Object.assign(t.cam,{left:-h,right:h,top:h,bottom:-h,near:1,far:C[k].far});t.cam.updateProjectionMatrix();U[4+k]=1/(2*h);U[8+k]=C[k].far-1;t.s.normalBias=C[k].nb*h/C[k].half}
  const H=(x,z,y)=>{try{const h=ctx.H(x,z);return Number.isFinite(h)?h:y}catch{return y}}
  const place=(k,x,z,y,d)=>{const t=st[k],tx=2*t.half/C[k].s;v.set(x,H(x,z,y),z);const a=Math.round(v.dot(lx)/tx)*tx,b=Math.round(v.dot(ly)/tx)*tx,c=v.dot(d)
    v.set(0,0,0).addScaledVector(lx,a).addScaledVector(ly,b).addScaledVector(d,c);t.l.target.position.copy(v);t.l.position.copy(v).addScaledVector(d,C[k].dist);t.l.updateMatrixWorld();t.l.target.updateMatrixWorld();t.x=x;t.z=z;t.age=0;t.s.needsUpdate=true;renderer.shadowMap.needsUpdate=true;return[a,b]}
  let ox=0,oy=0,n=0,t0=0
  U[11]=.013
  size(0,C[0].half);size(1,C[1].half);size(2,C[2].half);U[2]=2*C[2].half
  const api={lights,cloud:null,update(frame,focus,forward){
    const d=ctx.uniforms.uSunDir.value;n++;if(n%40===1)scan()
    const f=q.copy(forward||up);f.y=0;if(f.lengthSq()>1e-6)f.normalize()
    const turned=last.distanceToSquared(d)>1e-8,force=turned||n<6
    if(turned){last.copy(d);lx.crossVectors(up,d).normalize();ly.crossVectors(d,lx).normalize();U[7]=1/Math.max(.12,d.y)}
    // drone view: the near cascade grows with height
    const alt=focus.y-H(focus.x,focus.z,focus.y);size(0,alt>90?180:alt>14?90:C[0].half)
    place(0,focus.x+f.x*C[0].shift,focus.z+f.z*C[0].shift,focus.y,d)
    for(let k=1;k<3;k++){const t=st[k],x=focus.x+f.x*C[k].shift,z=focus.z+f.z*C[k].shift;t.age++
      const due=k===1?t.age>=3:(t.age>=8&&n%3===2&&Math.hypot(x-t.x,z-t.z)>40)||t.age>=24&&n%3===2
      if(force||due){const o=place(k,x,z,focus.y,d);if(k===2){ox=o[0];oy=o[1]}}}
    // clouds drift with the wind (about 9 m/s); weaker when the sun is low or gone
    const time=ctx.uniforms.uTime.value,night=ctx.uniforms.uNight?.value||0,rain=ctx.uniforms.uRain?.value||0
    U[0]=ox+time*7.5+310;U[1]=oy+(time*4.6+140)/U[7];U[3]=(api.cloud??.62)*(1-night*.7)*(1-rain)*Math.min(1,Math.max(.35,d.y*1.6))}}
  scan();return api}
