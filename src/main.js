import * as THREE from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import {SMAAPass} from 'three/addons/postprocessing/SMAAPass.js'
import {N8AOPass} from 'n8ao'
import {makeCore} from './core.js'
import {createHUD} from './hud.js'
import {createAudio} from './audio.js'
import * as shadowsM from './shadows.js'
import * as postM from './post.js'
import * as driveM from './drive.js'
import * as carM from './carmodels.js'
import * as fxM from './fx.js'
import * as carhudM from './carhud.js'
import * as engineM from './engine.js'
try{shadowsM.installShadows?.()}catch(e){console.error('installShadows '+e.stack)}
const tryDo=(n,f)=>{try{return f()}catch(e){console.error(n+': '+(e.stack||e));return null}}
const Q=new URLSearchParams(location.search),num=(k,d)=>Q.has(k)?+Q.get(k):d
const TEST=Q.has('noui')
const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance',stencil:false})
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping
document.getElementById('app').appendChild(renderer.domElement)
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(68,1,.12,45000);camera.rotation.order='YXZ'
const hud=createHUD(TEST)
const ctx=await makeCore(renderer,scene,camera,p=>hud.progress(p,'Harita verisi okunuyor'))
const V=()=>new THREE.Vector3(),U=ctx.uniforms;Object.assign(U,{uWet:{value:num('wet',0)},uRain:{value:num('rain',0)},uCar:{value:new THREE.Vector4(0,0,0,0)}})
ctx.input={throttle:0,brake:0,steer:0,handbrake:0,look:{x:0,y:0},touch:null}
ctx.car={active:false,model:Q.get('model')==='dogan'?'dogan':'concept',pos:V(),quat:new THREE.Quaternion(),vel:V(),angVel:V(),fwd:new THREE.Vector3(0,0,-1),up:new THREE.Vector3(0,1,0),right:new THREE.Vector3(1,0,0),speed:0,kmh:0,rpm:900,rpmMax:7500,gear:1,shifting:0,throttle:0,brake:0,steer:0,handbrake:0,lat:0,lon:0,drift:0,airborne:false,wheels:[0,1,2,3].map(()=>({pos:V(),hub:V(),contact:true,slip:0,sa:0,sr:0,spin:0,omega:0,steer:0,comp:0,load:0,surface:'asphalt',radius:.36})),events:[]}
// --- sky / light
const sun=new THREE.DirectionalLight(0xffffff,3);sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);const SR=95
Object.assign(sun.shadow.camera,{left:-SR,right:SR,top:SR,bottom:-SR,near:1,far:520});sun.shadow.bias=-.00025;sun.shadow.normalBias=.045;scene.add(sun,sun.target);ctx.sun=sun
scene.fog=new THREE.FogExp2(0xbfd0e0,.000075)
const PRE={day:{f:'day',az:152,sun:[1,.93,.81],i:4.9,env:1.3,bg:1.5,exp:.76,night:0,fog:.00007,fc:1},golden:{f:'golden',az:236,sun:[1,.76,.5],i:4.4,env:1.05,bg:1.05,exp:.8,night:.06,fog:.00010,fc:1},rain:{f:'rain',az:170,sun:[.86,.92,1],i:.55,env:1.35,bg:.95,exp:.85,night:.22,fog:.00034,fc:1},sunset:{f:'sunset',az:262,sun:[1,.62,.34],i:3.4,env:.5,bg:.34,exp:.85,night:.45,fog:.00011,fc:1},night:{f:'night',az:140,sun:[.55,.68,1],i:.5,env:.42,bg:.15,exp:1.25,night:1,fog:.00009,fc:.35}}
let post=null;const pm=new THREE.PMREMGenerator(renderer),skyCache={};let tod=null
async function loadSky(n){if(skyCache[n])return skyCache[n];const P=PRE[n]
 const t=await new HDRLoader().setDataType(THREE.FloatType).loadAsync(`tex/${P.f}.hdr`);const{width:W,height:HH,data:D}=t.image
 let best=-1,bi=0;for(let i=0;i<D.length;i+=4){const l=D[i]+D[i+1]+D[i+2];if(l>best){best=l;bi=i/4}}
 const row=Math.floor(bi/W),c0=bi%W,el=Math.max(.12,(.5-(row+.5)/HH)*Math.PI),az=THREE.MathUtils.degToRad(P.az)
 const dir=new THREE.Vector3(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el))
 const u=Math.atan2(dir.z,dir.x)/(2*Math.PI)+.5,shift=((Math.round(u*W)-c0)%W+W)%W
 const bg=new Uint16Array(D.length),ev=new Uint16Array(D.length),h=THREE.DataUtils.toHalfFloat;let fr=0,fg=0,fb=0,fn=0;const r0=Math.floor(HH*.47),r1=Math.floor(HH*.497)
 for(let y=0;y<HH;y++)for(let x=0;x<W;x++){const s=(y*W+x)*4,d=(y*W+(x+shift)%W)*4;let r=D[s],gg=D[s+1],b=D[s+2];if(y>=r0&&y<r1){fr+=Math.min(r,3);fg+=Math.min(gg,3);fb+=Math.min(b,3);fn++}
  const m=Math.max(r,gg,b,1e-6),kb=Math.min(1,60/m),ke=Math.min(1,5/m);bg[d]=h(r*kb);bg[d+1]=h(gg*kb);bg[d+2]=h(b*kb);bg[d+3]=15360;ev[d]=h(r*ke);ev[d+1]=h(gg*ke);ev[d+2]=h(b*ke);ev[d+3]=15360}
 const mk=a=>{const q=new THREE.DataTexture(a,W,HH,THREE.RGBAFormat,THREE.HalfFloatType);q.mapping=THREE.EquirectangularReflectionMapping;q.minFilter=q.magFilter=THREE.LinearFilter;q.flipY=true;q.colorSpace=THREE.LinearSRGBColorSpace;q.needsUpdate=true;return q}
 const e=mk(ev),env=pm.fromEquirectangular(e).texture;e.dispose();t.dispose()
 return skyCache[n]={bg:mk(bg),env,dir,fog:new THREE.Color(fr/fn,fg/fn,fb/fn)}}
async function setTime(n){const key=n==='day'&&U.uRain.value>.3?'rain':n,s=await loadSky(key),P=PRE[key];tod=n;ctx.tod=key==='rain'?'rain':n;ctx.preset=P;scene.background=s.bg;scene.environment=s.env;scene.backgroundIntensity=P.bg;scene.environmentIntensity=P.env;renderer.toneMappingExposure=P.exp;sun.color.setRGB(...P.sun);sun.intensity=P.i;ctx.uniforms.uSunDir.value.copy(s.dir);ctx.uniforms.uNight.value=P.night;scene.fog.color.copy(s.fog).multiplyScalar(P.bg*P.fc);scene.fog.density=P.fog;hud.time(n);post?.setTime?.(n)}
hud.progress(.25,'Gökyüzü yükleniyor');await setTime(PRE[Q.get('t')]?Q.get('t'):'day')
// --- modules
const ALL=['ground','buildings','landmarks','petrol','vegetation','vehicles','signs'],want=Q.has('only')?Q.get('only').split(','):ALL,mods=[]
const LBL={ground:'Sokaklar döşeniyor',buildings:'10.010 bina kuruluyor',landmarks:'Camiler ve meydanlar',petrol:'Ali Bilir Petrol',vegetation:'Ağaçlar dikiliyor',vehicles:'Araçlar park ediliyor',signs:'Tabelalar asılıyor'}
const GL=import.meta.glob(['./ground.js','./buildings.js','./landmarks.js','./petrol.js','./vegetation.js','./vehicles.js','./signs.js']),LOAD=Object.fromEntries(ALL.map(n=>[n,GL[`./${n}.js`]]))
let mi=0;for(const n of ALL){if(!want.includes(n)||!LOAD[n])continue;hud.progress(.3+.4*mi++/want.length,LBL[n]);await new Promise(r=>setTimeout(r));try{const m=await LOAD[n]();const t=performance.now();const o=await m.create(ctx);if(o)mods.push([n,o]);console.log('[stat] create',n,Math.round(performance.now()-t)+'ms')}catch(e){console.error('module '+n+' failed: '+(e.stack||e))}}
ctx.finishColliders()
// --- post
if(postM.createPost)post=tryDo('post',()=>postM.createPost(ctx,{hq:Q.get('q')!=='low',test:TEST}))
post?.setTime?.(tod)
const composer=new EffectComposer(renderer,new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType}))
let ao;const HQ=Q.get('q')!=='low'
if(HQ){ao=new N8AOPass(scene,camera,1,1);Object.assign(ao.configuration,{aoRadius:2.2,distanceFalloff:1,intensity:2.1,gammaCorrection:false,halfRes:true,depthAwareUpsampling:true,color:new THREE.Color(0,0,0)});ao.setQualityMode('Medium');if(ao.beautyRenderTarget)ao.beautyRenderTarget.samples=4;composer.addPass(ao)}else composer.addPass(new RenderPass(scene,camera))
const bloom=new UnrealBloomPass(new THREE.Vector2(256,256),.16,.55,1.05);composer.addPass(bloom);composer.addPass(new OutputPass())
const grade=new ShaderPass({uniforms:{tDiffuse:{value:null},t:{value:0}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`uniform sampler2D tDiffuse;uniform float t;varying vec2 v;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+t)*43758.5453);}void main(){vec3 c=texture2D(tDiffuse,v).rgb;float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,1.04);c=mix(c,c*c*(3.-2.*c),.16);vec2 q=v-.5;c*=1.-dot(q,q)*.38;c+=(h(gl_FragCoord.xy)-.5)*.014;gl_FragColor=vec4(c,1.);}`})
composer.addPass(grade);composer.addPass(new SMAAPass())
function size(){const w=innerWidth,h=innerHeight,pr=TEST?1:Math.min(devicePixelRatio,HQ?1.5:1);renderer.setPixelRatio(pr);renderer.setSize(w,h);if(post)post.setSize(w,h,pr);else{composer.setPixelRatio(pr);composer.setSize(w,h)}camera.aspect=w/h;camera.updateProjectionMatrix()}
addEventListener('resize',size);size()
// --- player
const rad=THREE.MathUtils.degToRad,P={x:num('x',9.2),z:num('z',21),y:0,vy:0,yaw:rad(num('yaw',318)),pitch:rad(num('pitch',4)),fly:false,vx:0,vz:0,bob:0,air:false},eye=num('h',1.7),keys={}
P.y=ctx.H(P.x,P.z);let playing=TEST
const audio=createAudio()
const dom=renderer.domElement;let drag=null
const lock=()=>{try{const r=dom.requestPointerLock();r?.catch?.(()=>{})}catch{}}
hud.onStart((car)=>{playing=true;audio.start();engine?.start?.(audio.ctx?.(),audio.out?.());lock();if(car)toggleCar()})
dom.addEventListener('pointerdown',e=>{if(!playing)return;if(document.pointerLockElement!==dom){drag=[e.clientX,e.clientY];if(e.pointerType==='mouse')lock()}})
addEventListener('pointerup',()=>drag=null)
addEventListener('pointermove',e=>{let dx=0,dy=0;if(document.pointerLockElement===dom){dx=e.movementX;dy=e.movementY}else if(drag&&!hud.stickActive(e)){dx=e.clientX-drag[0];dy=e.clientY-drag[1];drag=[e.clientX,e.clientY];dx*=-1.6;dy*=-1.6}if(Math.abs(dx)>400)return;P.yaw+=dx*.0021;P.pitch=Math.max(-1.5,Math.min(1.5,P.pitch-dy*.0021))})
const TODS=['day','golden','sunset','night'],WX=['Kuru hava','Islak asfalt','Yağmur']
addEventListener('keydown',e=>{if(e.repeat&&e.code!=='Space')return;keys[e.code]=1;if(!playing)return
 if(e.code==='KeyT')setTime(TODS[(TODS.indexOf(tod)+1)%4]);if(e.code==='KeyY')setWeather((wx+1)%3);if(e.code==='KeyF')toggleCar();if(e.code==='KeyC'&&ctx.car.active)camI=(camI+1)%(drive?.cameras||1);if(e.code==='KeyR'&&ctx.car.active)drive?.reset();if(e.code==='KeyX'&&ctx.car.active){cars?.show(ctx.car.model==='concept'?'dogan':'concept');const c=ctx.car;c.model=c.model==='concept'?'dogan':'concept';drive.enter(c.pos.x,c.pos.z,Math.atan2(c.fwd.x,-c.fwd.z),c.model)}if(e.code==='KeyV'&&!ctx.car.active){P.fly=!P.fly;if(P.fly)P.y+=25;hud.toast(P.fly?'Drone modu: Space yükselir, C alçalır':'Yürüyüş modu')}
 if(e.code==='KeyM'){hud.map();if(hud.mapOpen())document.exitPointerLock?.()}if(e.code==='KeyH')hud.toggle();if(['Space','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault()})
addEventListener('keyup',e=>keys[e.code]=0);addEventListener('blur',()=>{for(const k in keys)keys[k]=0})
function teleport(x,z,name){let best=null;for(let r=9;r<90&&!best;r+=4)for(let a=0;a<16;a++){const X=x+Math.cos(a/16*6.283)*r,Z=z+Math.sin(a/16*6.283)*r;const d=ctx.roadDist(X,Z).d;if(d<1.5&&!ctx.buildingAt(X,Z)){best=[X,Z];break}}if(!best)best=[x,z+20];P.x=best[0];P.z=best[1];P.y=ctx.H(P.x,P.z);P.fly=false;P.vy=0;P.yaw=Math.atan2(x-P.x,-(z-P.z));P.pitch=.08;P.vx=P.vz=0;if(ctx.car.active&&drive){const q=onRoad(P.x,P.z);drive.enter(q[0],q[1],q[2],ctx.car.model)}warm(name)}
hud.bind(ctx,P,teleport,setTime)
async function warm(name){hud.busy(name);await new Promise(r=>setTimeout(r,60));for(let k=0;k<400;k++){ctx.budget=60;for(const[,m]of mods)try{m.update?.(0,P)}catch{}if(!ctx.managers.some(m=>m.pending))break;if(k%4===0)await new Promise(r=>setTimeout(r))}hud.busy(null)}
// --- car
let drive=null,cars=null,fx=null,carhud=null,engine=null,shadows=null,camI=num('cam',0),wx=U.uRain.value>.3?2:U.uWet.value>.3?1:0,wetT=U.uWet.value,rainT=U.uRain.value
if(driveM.createDrive)drive=tryDo('drive',()=>driveM.createDrive(ctx))
hud.progress(.7,'Araç hazırlanıyor');if(carM.createCars)try{cars=await carM.createCars(ctx);cars.show?.(ctx.car.model)}catch(e){console.error('cars: '+(e.stack||e))}
if(fxM.createFX)fx=tryDo('fx',()=>fxM.createFX(ctx));if(carhudM.createCarHUD)carhud=tryDo('carhud',()=>carhudM.createCarHUD(ctx));if(engineM.createEngineAudio)engine=tryDo('engine',()=>engineM.createEngineAudio(ctx));if(shadowsM.createShadows)shadows=tryDo('shadows',()=>shadowsM.createShadows(ctx,sun))
drive?.park?.(2.2,16.6,rad(118))
function setWeather(i){wx=i;wetT=[0,.85,1][i];rainT=i===2?1:0;hud.toast(WX[i]);const was=ctx.tod==='rain';U.uRain.value=i===2?Math.max(.31,U.uRain.value):Math.min(.29,U.uRain.value);if(tod==='day'&&(was||i===2))setTime('day')}
function onRoad(x,z){let b=[1e9,x,z,0];for(const r of ctx.data.roads){if(!/trunk|prim|second|tert|resid|living|uncl/.test(r.k))continue;for(let i=0;i<r.p.length-1;i++){const a=r.p[i],c=r.p[i+1],dx=c[0]-a[0],dz=c[1]-a[1],l=dx*dx+dz*dz;if(l<1)continue;const t=Math.max(.02,Math.min(.98,((x-a[0])*dx+(z-a[1])*dz)/l)),X=a[0]+t*dx,Z=a[1]+t*dz,d=Math.hypot(x-X,z-Z);if(d<b[0]){const L=Math.sqrt(l),o=r.o?0:r.w/4;b=[d,X-dz/L*o,Z+dx/L*o,Math.atan2(dx,-dz)]}}}return b.slice(1)}
function toggleCar(){const c=ctx.car;if(!drive)return;if(c.active){if(Math.abs(c.kmh)>12){hud.toast('Önce dur');return}const e=drive.exit()||{x:c.pos.x-2.2,z:c.pos.z,yaw:P.yaw};c.active=false;P.x=e.x;P.z=e.z;P.y=ctx.H(P.x,P.z);P.yaw=e.yaw??P.yaw;P.pitch=0;P.vx=P.vz=0;ctx.collide(P,.36);carhud?.show(false);hud.drive?.(false)}else{const d=Math.hypot(c.pos.x-P.x,c.pos.z-P.z);let q;if(d<7)q=[c.pos.x,c.pos.z,Math.atan2(c.fwd.x,-c.fwd.z)];else q=onRoad(P.x,P.z);P.fly=false;c.active=true;drive.enter(q[0],q[1],q[2],c.model);carhud?.show(true);hud.drive?.(true)}}
document.getElementById('fbtn').onclick=toggleCar;ctx.toggleCar=toggleCar;ctx.setWeather=setWeather
const inp=ctx.input,mv=(a,b,r,dt)=>a<b?Math.min(b,a+r*dt):Math.max(b,a-r*dt)
function readInput(dt){let t=keys.KeyW||keys.ArrowUp?1:0,b=keys.KeyS||keys.ArrowDown?1:0,s=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0),h=keys.Space?1:0,an=false;const gp=navigator.getGamepads?.()?.find?.(g=>g&&g.connected);if(gp){const x=gp.axes[0]||0;if(Math.abs(x)>.09){s=Math.sign(x)*Math.pow((Math.abs(x)-.09)/.91,1.5);an=true}t=Math.max(t,gp.buttons[7]?.value||0);b=Math.max(b,gp.buttons[6]?.value||0);h=Math.max(h,gp.buttons[0]?.pressed?1:0);inp.look.x=Math.abs(gp.axes[2]||0)>.12?gp.axes[2]:0;inp.look.y=Math.abs(gp.axes[3]||0)>.12?gp.axes[3]:0}
 const T=inp.touch;if(T){t=Math.max(t,T.throttle||0);b=Math.max(b,T.brake||0);if(T.steer)s=T.steer;h=Math.max(h,T.handbrake||0)}
 inp.throttle=mv(inp.throttle,t,6,dt);inp.brake=mv(inp.brake,b,8,dt);inp.handbrake=h;const back=s===0||s*inp.steer<0;inp.steer=an?s:mv(inp.steer,s,back?6.5:3.1,dt)}
const DT=(Q.get('drive')||'').split(';').filter(Boolean).map(q=>q.split(',').map(Number))
// --- loop
const v3=new THREE.Vector3(),clock=new THREE.Clock();let frame=0,fpsT=0,fpsN=0,scale=1,broken=new Set
function step(dt){const st=hud.stick();let f=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)+st[1],s=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+st[0];const l=Math.hypot(f,s);if(l>1){f/=l;s/=l}
 const run=keys.ShiftLeft||keys.ShiftRight,sp=P.fly?(run?90:28):(run?5.6:1.75),sn=Math.sin(P.yaw),cs=Math.cos(P.yaw),k=1-Math.exp(-dt*(P.air?2:11));P.vx+=((sn*f+cs*s)*sp-P.vx)*k;P.vz+=((-cs*f+sn*s)*sp-P.vz)*k
 const n=Math.max(1,Math.ceil(Math.hypot(P.vx,P.vz)*dt/.25));for(let i=0;i<n;i++){const ox=P.x,oz=P.z;P.x+=P.vx*dt/n;P.z+=P.vz*dt/n;if(!P.fly){ctx.collide(P,.36);const b=ctx.buildingAt(P.x,P.z);if(b&&!b.noCollide){const w=ctx.buildingAt(ox,oz);if(!w||w.noCollide){P.x=ox;P.z=oz}}}}
 P.x=Math.max(-2900,Math.min(2900,P.x));P.z=Math.max(-2900,Math.min(2900,P.z))
 const g=ctx.H(P.x,P.z);if(P.fly){P.y=Math.max(g,P.y+((keys.Space?1:0)-(keys.KeyC?1:0))*(run?45:16)*dt)}else{if(keys.Space&&!P.air){P.vy=4.6;P.air=true}P.vy-=13*dt;P.y+=P.vy*dt;if(P.y<=g||(!P.air&&P.y-g<.6)){P.y=g;P.vy=0;P.air=false}else if(P.y-g>.05)P.air=true}
 const v=Math.hypot(P.vx,P.vz);if(!P.fly&&!P.air&&v>.3){const o=P.bob;P.bob+=dt*v*(run?1.25:2.05);if(Math.floor(o/Math.PI)!==Math.floor(P.bob/Math.PI))audio.step(run)}}
const texel=2*SR/4096,lx=new THREE.Vector3(),ly=new THREE.Vector3(),up=new THREE.Vector3(0,1,0)
function sunFollow(){const d=ctx.uniforms.uSunDir.value;lx.crossVectors(up,d).normalize();ly.crossVectors(d,lx);const fw=P.fly?0:42,cx=P.x+Math.sin(P.yaw)*fw,cz=P.z-Math.cos(P.yaw)*fw;v3.set(cx,ctx.H(cx,cz),cz);const a=Math.round(v3.dot(lx)/texel)*texel,b=Math.round(v3.dot(ly)/texel)*texel,c=v3.dot(d);v3.set(0,0,0).addScaledVector(lx,a).addScaledVector(ly,b).addScaledVector(d,c);sun.target.position.copy(v3);sun.position.copy(v3).addScaledVector(d,260)}
renderer.shadowMap.autoUpdate=false
const fwdV=V(),focV=V(),tryDoQ=(n,f)=>{if(broken.has(n))return;try{f()}catch(e){broken.add(n);console.error(n+': '+(e.stack||e))}}
function stepWorld(dt,sim){U.uWet.value=mv(U.uWet.value,wetT,.25,dt);U.uRain.value=mv(U.uRain.value,rainT,.5,dt)
 const c=ctx.car;if(c.events.length)c.events.length=0;if(c.active&&drive){if(!sim)readInput(playing&&!hud.mapOpen()?dt:0);drive.update(dt);P.x=c.pos.x;P.z=c.pos.z;P.y=ctx.H(P.x,P.z);P.yaw=Math.atan2(c.fwd.x,-c.fwd.z)}else if(playing&&!hud.mapOpen()&&!sim)step(dt)
 U.uCar.value.set(c.pos.x,c.pos.y,c.pos.z,c.active?1:0)}
function tick(){const dt=Math.min(.05,clock.getDelta());frame++;ctx.uniforms.uTime.value+=dt;grade.uniforms.t.value=frame%97
 stepWorld(dt)
 if(!ctx.car.active){if(camera.fov!==68){camera.fov=68;camera.updateProjectionMatrix()}camera.position.set(P.x,P.y+eye+(P.fly?0:Math.sin(P.bob*2)*.018),P.z);camera.rotation.set(P.pitch,-P.yaw,Math.sin(P.bob)*.0015)}else tryDo('camera',()=>drive.camera(dt,camera,camI));camera.updateMatrixWorld()
 ctx.budget=5;for(const[n,m]of mods){if(broken.has(n))continue;try{m.update?.(dt,P)}catch(e){broken.add(n);console.error('update '+n+': '+(e.stack||e))}}
 tryDoQ('cars',()=>cars?.update(dt));tryDoQ('probe',()=>cars?.probe?.(renderer,scene));tryDoQ('fx',()=>fx?.update(dt));tryDoQ('carhud',()=>ctx.car.active&&carhud?.update(dt));tryDoQ('engine',()=>engine?.update(dt))
 if(shadows){fwdV.set(Math.sin(P.yaw),0,-Math.cos(P.yaw));focV.set(P.x,P.y,P.z);tryDoQ('shadows',()=>shadows.update(frame,focV,fwdV))}else if(frame%2===0||frame<10){sunFollow();renderer.shadowMap.needsUpdate=true}
 renderer.info.autoReset=false;renderer.info.reset();if(post)post.render(dt);else composer.render(dt);hud.update(dt,frame)
 fpsT+=dt;fpsN++;if(fpsT>2){const fps=fpsN/fpsT;window.__fps=fps;if(!TEST&&playing&&fps<38&&scale>.55){scale-=.12;const pr=Math.min(devicePixelRatio,1.5)*scale;renderer.setPixelRatio(pr);if(post)post.setSize(innerWidth,innerHeight,pr);else composer.setPixelRatio(pr)}fpsT=fpsN=0}}
hud.progress(.75,'Mahalle hazırlanıyor');if(num('car',0)&&drive){ctx.car.active=true;drive.enter(P.x,P.z,P.yaw,ctx.car.model);carhud?.show(true)}
await warm();ctx.warm=false
if(DT.length&&ctx.car.active){for(const[t,s,b,h,sec]of DT)for(let i=0;i<sec*60;i++){Object.assign(inp,{throttle:t,steer:s||0,brake:b||0,handbrake:h||0});stepWorld(1/60,true);for(const[n,o]of mods)if(n==='vehicles')tryDoQ(n,()=>o.update?.(1/60,P));tryDoQ('cars',()=>cars?.update(1/60));tryDoQ('fx',()=>fx?.update(1/60));drive.camera(1/60,camera,camI)}await warm()}
await new Promise(r=>{THREE.DefaultLoadingManager.itemStart('x');THREE.DefaultLoadingManager.onLoad=r;THREE.DefaultLoadingManager.itemEnd('x');setTimeout(r,8000)})
hud.progress(.95,'Son dokunuşlar');renderer.setAnimationLoop(tick)
const wait=()=>{if(frame<12)return requestAnimationFrame(wait);window.__ready=true;hud.ready()};wait()
window.__stats=()=>({fps:window.__fps,calls:renderer.info.render.calls,tris:renderer.info.render.triangles,geo:renderer.info.memory.geometries,tex:renderer.info.memory.textures})
window.__g={P,ctx,scene,camera,setTime,setWeather,toggleCar,get drive(){return drive},get cars(){return cars},get post(){return post},teleport,sun,renderer,ao,keys,mods}
