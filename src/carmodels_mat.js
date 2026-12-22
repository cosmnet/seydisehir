// Hero-car materials. All of them share the live street probe (cube map with mips) instead of the static sky PMREM.
// Unified vertex layout: position, normal, color(3 linear), aMat(roughness, metalness, id), uv.
import * as THREE from 'three'

const VP = /* glsl */`
attribute vec3 aMat; varying vec3 vCarW; varying vec3 vCarL; varying vec3 vCarN; varying vec3 vM;`
const FP = /* glsl */`
varying vec3 vCarW; varying vec3 vCarL; varying vec3 vCarN; varying vec3 vM;
uniform float uWet, uRain; uniform vec4 uProbeG; uniform mat4 uCarM;
float cH(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 cH3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float cN(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(cH(i),cH(i+vec3(1,0,0)),f.x),mix(cH(i+vec3(0,1,0)),cH(i+vec3(1,1,0)),f.x),f.y),mix(mix(cH(i+vec3(0,0,1)),cH(i+vec3(1,0,1)),f.x),mix(cH(i+vec3(0,1,1)),cH(i+vec3(1,1,1)),f.x),f.y),f.z);}
// rain beads: returns a local-space normal offset
vec3 beads(vec3 L,vec3 N){vec3 a=abs(N);vec2 p=a.y>a.x&&a.y>a.z?L.xz:(a.x>a.z?L.zy:L.xy);vec2 g=vec2(0.);
 for(int k=0;k<2;k++){float s=k==0?70.:145.;vec2 q=p*s;float fw=max(length(dFdx(q)),length(dFdy(q)));vec2 c=floor(q);vec3 h=cH3(vec3(c,float(k)*7.+3.));vec2 d=q-c-.5-(h.xy-.5)*.5;float r=.16+.26*h.z;float l=length(d);
  float on=step(.42,h.x)*(1.-smoothstep(.7,1.9,fw));g+=on*d/r*smoothstep(r,r*.55,l)*(k==0?1.:.8);}
 return a.y>a.x&&a.y>a.z?vec3(g.x,0.,g.y):(a.x>a.z?vec3(0.,g.y,g.x):vec3(g.x,g.y,0.));}`
const PROBE = /* glsl */`
uniform samplerCube uProbe; uniform vec4 uProbeC; uniform mat4 uCarInv;
vec3 probeRad(const in vec3 viewDir,const in vec3 nrm,const in float rough){
 vec3 r=reflect(-viewDir,nrm);r=normalize(mix(r,nrm,rough*rough));r=inverseTransformDirection(r,viewMatrix);
 float h=max(vCarW.y-uProbeG.x,.02);float t=r.y<-.015?min(h/-r.y,16.):16.;
 vec3 hit=vCarW+r*t,d=normalize(hit-uProbeC.xyz);
 float px=max(length(dFdx(d)),length(dFdy(d)))*163.;
 float lod=max(log2(max(px,1.))-.35,rough*(1.7-.7*rough)*6.4);
 vec3 c=min(textureLod(uProbe,d,max(lod,0.)).rgb,vec3(24.));
 vec3 hl=(uCarInv*vec4(hit,1.)).xyz;float dd=length(max(abs(hl.xz)-uProbeG.zw,0.));
 c*=mix(1.,mix(.16,1.,smoothstep(0.,1.0,dd)),smoothstep(-.01,-.12,r.y));
 return c;}`

export function patch(mat, key, U, o = {}) {
  mat.customProgramCacheKey = () => 'herocar_' + key
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uniforms || {})
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VP)
      .replace('#include <project_vertex>', `#include <project_vertex>
 {vec4 cw=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 cw=instanceMatrix*cw;
 #endif
 vCarW=(modelMatrix*cw).xyz;} vCarL=position; vCarN=normal; vM=aMat;`)
    const R = (a, b) => { s.fragmentShader = s.fragmentShader.replace(`#include <${a}>`, b) }
    R('common', '#include <common>\n' + FP + (o.pars || ''))
    R('envmap_physical_pars_fragment', '#include <envmap_physical_pars_fragment>\n' + PROBE)
    if (o.color) R('color_fragment', '#include <color_fragment>\n' + o.color)
    if (o.rough) R('roughnessmap_fragment', '#include <roughnessmap_fragment>\n' + o.rough)
    if (o.metal) R('metalnessmap_fragment', '#include <metalnessmap_fragment>\n' + o.metal)
    if (o.normal) R('normal_fragment_maps', '#include <normal_fragment_maps>\n' + o.normal)
    if (o.cc) R('clearcoat_normal_fragment_maps', '#include <clearcoat_normal_fragment_maps>\n' + o.cc)
    if (o.emis) R('emissivemap_fragment', '#include <emissivemap_fragment>\n' + o.emis)
    if (o.mat) R('lights_physical_fragment', '#include <lights_physical_fragment>\n' + o.mat)
    R('lights_fragment_maps', THREE.ShaderChunk.lights_fragment_maps.replaceAll('getIBLRadiance(', 'probeRad(') + '\n' + (o.ibl || ''))
    if (o.out) { R('opaque_fragment', o.out); R('premultiplied_alpha_fragment', '') }
  }
  return mat
}

const DUST = /* glsl */`
 float dn_=cN(vCarL*vec3(3.1,5.,3.1))*.6+cN(vCarL*17.)*.4;
 float dustA=(smoothstep(.50,.08,vCarL.y+dn_*.20)*.16+.02*dn_)*(1.-.85*uWet);
 float filmA=smoothstep(.45,.05,vCarL.y+dn_*.2)*uWet*.4;`

export function paintMat(U, P) { // P: uniforms {uA,uB,uFlop,uFlake(Vector4 amount,metal,rough,ccRough)}
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 1, clearcoat: 1, clearcoatRoughness: .02, side: THREE.DoubleSide })
  return patch(m, 'paint', U, {
    uniforms: P, pars: 'uniform vec3 uA,uB,uFlop; uniform vec4 uFlake;',
    color: DUST + /* glsl */`
 float pB=smoothstep(.2,.8,vM.z);
 vec3 vN_=normalize(vNormal);float ndv=abs(dot(vN_,normalize(vViewPosition)));
 diffuseColor.rgb=mix(mix(uFlop,uA,pow(ndv,1.15)),uB,pB);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.245,.18),dustA);diffuseColor.rgb*=1.-.22*uWet*(1.-uFlake.y);
 float bk_=gl_FrontFacing?0.:1.;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.045,.05),bk_);`,
    rough: 'roughnessFactor=mix(mix(mix(uFlake.z,.34,pB),.85,dustA),.9,bk_);', metal: 'metalnessFactor=mix(uFlake.y,.35,pB)*(1.-dustA)*(1.-bk_);',
    normal: /* glsl */`
 {float fl=uFlake.x*(1.-pB)*(1.-dustA);if(fl>0.){vec3 o_=vec3(0.);
  for(int k=0;k<3;k++){float s_=k==0?1100.:(k==1?430.:170.);vec3 q=vCarL*s_;float fw=max(length(dFdx(q)),length(dFdy(q)));vec3 r_=cH3(floor(q)+float(k)*19.)-.5;o_+=r_*(k==0?.42:(k==1?.20:.055))*(1.-smoothstep(.5,1.6,fw));}
  normal=normalize(normal+o_*fl);}}`,
    cc: /* glsl */`
 {float op=(cN(vCarL*58.)-.5)*.0035;clearcoatNormal=normalize(clearcoatNormal+op);
 if(uWet>.02){vec3 b_=beads(vCarL,normalize(vCarN));clearcoatNormal=normalize(clearcoatNormal+(viewMatrix*uCarM*vec4(b_,0.)).xyz*.55*uWet);}}`,
    mat: 'material.clearcoat*=1.-dustA*.8;material.clearcoat*=mix(1.,.55,pB)*(1.-bk_);material.clearcoatRoughness=clamp(uFlake.w+dustA*.35+filmA*.1,.0089,1.);',
    ibl: 'clearcoatRadiance*=1.75;radiance*=1.-.85*bk_;iblIrradiance*=1.-.4*bk_;',
  })
}

export function trimMat(U, o = {}) { // chrome, rubber, plastics, alloy: everything opaque
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 1, metalness: 1, side: o.side ?? THREE.FrontSide, ...o.mat })
  const I = o.interior
  return patch(m, 'trim' + (I ? 'I' : '') + (o.key || ''), U, {
    uniforms: o.uniforms, pars: o.pars,
    color: I ? '' : DUST + 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.245,.18)*.8,dustA*.55);',
    rough: `roughnessFactor*=vM.x;${I ? '' : 'roughnessFactor=mix(roughnessFactor,.9,dustA*.6);roughnessFactor=mix(roughnessFactor,min(roughnessFactor,.22),uWet*.7);'}`, metal: 'metalnessFactor*=vM.y;' + (I ? '' : 'metalnessFactor*=1.-dustA*.6;'),
    emis: o.emis, normal: o.normal,
    ibl: I ? 'radiance*=.18;iblIrradiance*=.72;' : '',
  })
}

export function lampMat(U, L) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 1, metalness: 1 })
  return patch(m, 'lamp', U, {
    uniforms: L, pars: 'uniform float uLamp[8]; uniform vec3 uLampC[8];',
    rough: 'roughnessFactor*=vM.x;', metal: 'metalnessFactor*=vM.y;',
    normal: 'normal=normalize(normal+vec3(sin(vCarL.x*640.)*.16,sin(vCarL.y*420.)*.05,0.));',
    emis: /* glsl */`{int id_=int(vM.z+.5);float ce_=.55+.45*cos(vCarL.x*640.)*cos(vCarL.y*420.);totalEmissiveRadiance+=uLampC[id_]*uLamp[id_]*ce_;}`,
  })
}

export function glassMat(U, G) { // premultiplied: reflections stay at full strength over the tint (color.r = tint alpha)
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .03, metalness: 0, transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide })
  return patch(m, 'glass', U, {
    uniforms: G, pars: 'uniform float uTint;',
    color: 'float tint_=diffuseColor.r;diffuseColor.rgb=vec3(.004);',
    normal: 'if(uWet>.02){vec3 b_=beads(vCarL,normalize(vCarN));normal=normalize(normal+(viewMatrix*uCarM*vec4(b_,0.)).xyz*.5*uWet);}',
    ibl: 'radiance*=mix(1.35,.10,uProbeG.y);',
    out: 'float a_=tint_*mix(1.,.16,uProbeG.y);gl_FragColor=vec4(outgoingLight,a_);',
  })
}

export function plateTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 224; const g = c.getContext('2d')
  g.fillStyle = '#f4f4ef'; g.fillRect(0, 0, 1024, 224); g.lineWidth = 9; g.strokeStyle = '#0d0e10'; g.beginPath(); g.roundRect(8, 8, 1008, 208, 20); g.stroke()
  g.fillStyle = '#17409c'; g.beginPath(); g.roundRect(13, 13, 96, 198, [15, 0, 0, 15]); g.fill()
  g.fillStyle = '#fff'; g.font = 'bold 58px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TR', 61, 172)
  g.font = 'bold 168px "DIN Alternate","Arial Narrow",Arial'; for (const [d, k] of [[3, '#fff'], [0, '#111214']]) { g.fillStyle = k; g.fillText('42 SYD 042', 566 + d, 121 + d, 860) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}
export function tyreTexture() { // sidewall, planar disc projection, own lettering
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#1b1b1c'; g.fillRect(0, 0, 1024, 1024); g.translate(512, 512)
  for (let r = 330; r < 512; r += 6) { g.strokeStyle = r % 12 ? '#161617' : '#202021'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke() }
  g.fillStyle = '#8d8d8a'; g.font = '900 44px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'
  const ring = (t, a0, r) => { const st = .078; for (let i = 0; i < t.length; i++) { g.save(); g.rotate(a0 + (i - t.length / 2) * st); g.fillText(t[i], 0, -r); g.restore() } }
  ring('KÜPE DAĞI', 0, 440); ring('SPORT 42', Math.PI, 440); g.font = 'bold 22px Arial'; g.fillStyle = '#4a4a49'; ring('255/35 R20', Math.PI / 2, 440); ring('255/35 R20', -Math.PI / 2, 440)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}

// ---------- small geometry kit
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.u = []; this.i = [] }
  get count() { return this.p.length / 3 }
  v(p, n, e, u = 0, w = 0) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(e[0], e[1], e[2]); this.m.push(e[3], e[4], e[5] || 0); this.u.push(u, w); return this.count - 1 }
  tri(a, b, c) {
    const P = this.p, N = this.n, x = P[a * 3], y = P[a * 3 + 1], z = P[a * 3 + 2], ux = P[b * 3] - x, uy = P[b * 3 + 1] - y, uz = P[b * 3 + 2] - z, vx = P[c * 3] - x, vy = P[c * 3 + 1] - y, vz = P[c * 3 + 2] - z
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; if (nx * nx + ny * ny + nz * nz < 1e-18) return
    const d = nx * (N[a * 3] + N[b * 3] + N[c * 3]) + ny * (N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1]) + nz * (N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2]); d >= 0 ? this.i.push(a, b, c) : this.i.push(a, c, b)
  }
  // parametric surface; dir = outward reference vector or fn(p)->vector. e = material tuple or fn(u,v)->tuple|null (per cell when null)
  surf(nu, nv, f, dir, e, uv) {
    const id = [], h = 1e-3, fe = typeof e === 'function'
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const u = i / nu, v = j / nv, p = f(u, v), a = f(Math.min(1, u + h), v), b = f(Math.max(0, u - h), v), c = f(u, Math.min(1, v + h)), d = f(u, Math.max(0, v - h))
      const ax = a[0] - b[0], ay = a[1] - b[1], az = a[2] - b[2], bx = c[0] - d[0], by = c[1] - d[1], bz = c[2] - d[2]
      let n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx]; const l = Math.hypot(...n) || 1, D = typeof dir === 'function' ? dir(p) : dir, s = (n[0] * D[0] + n[1] * D[1] + n[2] * D[2] < 0 ? -1 : 1) / l
      id.push(this.v(p, [n[0] * s, n[1] * s, n[2] * s], fe ? (e(u, v) || [0, 0, 0, 1, 0, 0]) : e, uv ? uv[0] + (uv[2] - uv[0]) * u : u, uv ? uv[1] + (uv[3] - uv[1]) * v : v))
    }
    const k = (i, j) => id[i * (nv + 1) + j]
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { if (fe && !e((i + .5) / nu, (j + .5) / nv)) continue; this.tri(k(i, j), k(i + 1, j), k(i + 1, j + 1)); this.tri(k(i, j), k(i + 1, j + 1), k(i, j + 1)) }
  }
  add(geo, mtx, e) { // three geometry
    const P = geo.attributes.position, N = geo.attributes.normal, V = geo.attributes.uv, nm = new THREE.Matrix3().getNormalMatrix(mtx), a = new THREE.Vector3(), b = new THREE.Vector3(), o = this.count
    for (let i = 0; i < P.count; i++) { a.fromBufferAttribute(P, i).applyMatrix4(mtx); b.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.v(a.toArray(), b.toArray(), typeof e === 'function' ? e(i, a) : e, V ? V.getX(i) : 0, V ? V.getY(i) : 0) }
    const I = geo.index; for (let i = 0; i < (I ? I.count : P.count); i += 3) { const q = I ? [I.getX(i), I.getX(i + 1), I.getX(i + 2)] : [i, i + 1, i + 2]; mtx.determinant() < 0 ? this.i.push(o + q[0], o + q[2], o + q[1]) : this.i.push(o + q[0], o + q[1], o + q[2]) }
  }
  // rounded-rectangle profile swept along a polyline. w: along `side`, h: along `up`
  sweep(path, w, h, e, { up = [0, 1, 0], closed = false, r = .3 } = {}) {
    const n = path.length, U0 = new THREE.Vector3(...up), prof = [], K = 12
    for (let k = 0; k <= K; k++) { const a = k / K * Math.PI * 2 + Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a), pw = r; prof.push([Math.sign(ca) * Math.abs(ca) ** pw * w / 2, Math.sign(sa) * Math.abs(sa) ** pw * h / 2, ca / w, sa / h]) }
    const T = new THREE.Vector3(), S = new THREE.Vector3(), W = new THREE.Vector3(), ids = []
    const N = closed ? n + 1 : n
    for (let i = 0; i < N; i++) {
      const p = path[i % n], a = path[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]
      T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); S.crossVectors(T, U0).normalize(); W.crossVectors(S, T)
      const row = []; for (const q of prof) { const l = Math.hypot(q[2], q[3]); row.push(this.v([p[0] + S.x * q[0] + W.x * q[1], p[1] + S.y * q[0] + W.y * q[1], p[2] + S.z * q[0] + W.z * q[1]], [(S.x * q[2] + W.x * q[3]) / l, (S.y * q[2] + W.y * q[3]) / l, (S.z * q[2] + W.z * q[3]) / l], e)) } ids.push(row)
    }
    for (let i = 0; i < N - 1; i++) for (let k = 0; k < K; k++) { this.tri(ids[i][k], ids[i + 1][k], ids[i + 1][k + 1]); this.tri(ids[i][k], ids[i + 1][k + 1], ids[i][k + 1]) }
    if (!closed) for (const [r_, s] of [[ids[0], -1], [ids[N - 1], 1]]) { const q = path[s < 0 ? 0 : n - 1], q2 = path[s < 0 ? 1 : n - 2], d = [q[0] - q2[0], q[1] - q2[1], q[2] - q2[2]], l = Math.hypot(...d) || 1, c = this.v(q, d.map(v => v / l), e), rr = r_.map(k => this.v([this.p[k * 3], this.p[k * 3 + 1], this.p[k * 3 + 2]], d.map(v => v / l), e)); for (let k = 0; k < K; k++) this.tri(c, rr[k], rr[k + 1]) }
  }
  build() {
    const g = new THREE.BufferGeometry(), A = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s))
    A('position', this.p, 3); A('normal', this.n, 3); A('color', this.c, 3); A('aMat', this.m, 3); A('uv', this.u, 2); g.setIndex(this.i); return g
  }
}
