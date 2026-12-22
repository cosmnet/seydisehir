// Hero cars: 'concept' (Khronos CarConcept, (c) 2024 Darmstadt Graphics Group / Eric Chadwick, CC BY 4.0, logos removed) and 'dogan' (own procedural Tofas Dogan SLX).
// Car frame: +Z forward, +Y up, +X left. Origin of the root = centre of mass (SPECS.*.com above the ground, mid-wheelbase).
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Geo, paintMat, trimMat, lampMat, glassMat, plateTexture, tyreTexture } from './carmodels_mat.js'
import { buildDogan, DOGAN } from './carmodels_dogan.js'

const S = 1.055, XS = .95 // GLB metres -> game metres (4.36 m -> 4.6 m, slightly narrowed for Turkish streets)
const mk = (o) => { // o: hubF:[x,y,z] hubR (ground frame), cg
  const zc = (o.hubF[2] + o.hubR[2]) / 2, rel = (p) => [p[0], +(p[1] - o.cg).toFixed(4), +(p[2] - zc).toFixed(4)]
  const m = p => [-p[0], p[1], p[2]]
  return { ...o, zc, wheelbase: o.hubF[2] - o.hubR[2], trackF: o.hubF[0] * 2, trackR: o.hubR[0] * 2, track: o.hubF[0] + o.hubR[0], wheelRadius: o.radius, cgHeight: o.cg, comHeight: o.cg, com: [0, o.cg, zc],
    hubs: [rel(o.hubF), rel(m(o.hubF)), rel(o.hubR), rel(m(o.hubR))], eye: rel(o.eye), hood: rel(o.hood), head: o.head.map(rel), tail: o.tail.map(rel), exhaust: o.exhaust.map(rel), front: o.zF - zc, rear: o.zR - zc }
}
export const SPECS = {
  concept: mk({ name: 'Konsept GT', length: 4.6, width: 2.11, height: 1.215, radius: .401, wheelWidth: .28, mass: 1420, cg: .44, zF: 2.55, zR: -2.05, hubF: [.892, .405, 1.568], hubR: [.896, .405, -1.386], eye: [0, .985, .2], hood: [0, 1.0, 1.0],
    head: [[.68, .70, 2.32], [-.68, .70, 2.32]], tail: [[.44, 1.01, -1.70], [-.44, 1.01, -1.70]], exhaust: [[.62, .22, -2.0], [-.62, .22, -2.0]] }),
  dogan: mk(DOGAN),
}
const COLORS = [
  { name: 'Karmen', a: 0x9c0508, f: 0x2a0004, metal: .82, rough: .30, flake: 1 },
  { name: 'Suğla Mavisi', a: 0x0a3fa8, f: 0x020a2c, metal: .85, rough: .30, flake: 1 },
  { name: 'Küpe Grafit', a: 0x3a3f46, f: 0x0b0d10, metal: .9, rough: .32, flake: 1 },
  { name: 'Toros Turuncu', a: 0xd24a06, f: 0x521002, metal: .72, rough: .3, flake: .9 },
  { name: 'Çam Yeşili', a: 0x0b4a2c, f: 0x01110b, metal: .85, rough: .3, flake: 1 },
  { name: 'Gümüş', a: 0xb4b9be, f: 0x4c535b, metal: .88, rough: .3, flake: .8 },
  { name: 'Beyaz', a: 0xe6e6e1, f: 0xc9cbcb, metal: .05, rough: .42, flake: .25 },
  { name: 'Gece Siyahı', a: 0x07080a, f: 0x020203, metal: .7, rough: .28, flake: 1 },
]
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b] }
const LAMP = { HEAD: 0, TAIL: 1, IL: 2, IR: 3, REV: 4, DRL: 5, FOG: 6, CAB: 7 }
const PROBE_LAYER = 5

function merge(list, uv1) { // [{g,m(Matrix4),e(tuple|fn)}] -> BufferGeometry with the hero layout
  let nv = 0, ni = 0; for (const { g } of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), M = new Float32Array(nv * 3), U = new Float32Array(nv * 2), U1 = uv1 ? new Float32Array(nv * 2) : null, I = new Uint32Array(ni)
  let o = 0, q = 0; const a = new THREE.Vector3(), nm = new THREE.Matrix3()
  for (const { g, m, e } of list) {
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, u1 = g.attributes.uv1 || g.attributes.uv, flip = m.determinant() < 0; nm.getNormalMatrix(m)
    for (let i = 0; i < p.count; i++) {
      const k = o + i; a.fromBufferAttribute(p, i).applyMatrix4(m); P[k * 3] = a.x; P[k * 3 + 1] = a.y; P[k * 3 + 2] = a.z; const t = typeof e === 'function' ? e(a) : e
      a.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N[k * 3] = a.x; N[k * 3 + 1] = a.y; N[k * 3 + 2] = a.z
      C[k * 3] = t[0]; C[k * 3 + 1] = t[1]; C[k * 3 + 2] = t[2]; M[k * 3] = t[3]; M[k * 3 + 1] = t[4]; M[k * 3 + 2] = t[5] || 0
      if (u) { U[k * 2] = u.getX(i); U[k * 2 + 1] = u.getY(i) } if (U1 && u1) { U1[k * 2] = u1.getX(i); U1[k * 2 + 1] = u1.getY(i) }
    }
    const x = g.index, c = x ? x.count : p.count; for (let i = 0; i < c; i += 3) { const A = x ? x.getX(i) : i, B = x ? x.getX(i + 1) : i + 1, D = x ? x.getX(i + 2) : i + 2; I[q++] = o + A; I[q++] = o + (flip ? D : B); I[q++] = o + (flip ? B : D) }
    o += p.count
  }
  const r = new THREE.BufferGeometry(), A = (n, v, s) => r.setAttribute(n, new THREE.BufferAttribute(v, s)); A('position', P, 3); A('normal', N, 3); A('color', C, 3); A('aMat', M, 3); A('uv', U, 2); if (U1) A('uv1', U1, 2)
  r.setIndex(new THREE.BufferAttribute(I, 1)); return r
}
const box = (w, h, d, r = .01) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w * .49, h * .49, d * .49))
const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz))

function driverGeo(x, y, z, helmet) { // seated figure, eye point given
  const g = new Geo(), jac = [...lin(0x23262c), .85, 0, 0], skin = [...lin(0x9a6a4c), .6, 0, 0], sp = new THREE.SphereGeometry(1, 20, 14), hd = helmet ? [...lin(0xd8d8d6), .25, 0, 0] : skin
  g.add(sp, at(x, y + .0, z - .07, 0, 0, 0, .095, .125, .115), hd)
  if (helmet) g.add(new THREE.SphereGeometry(1, 20, 8, Math.PI * .1, Math.PI * .8, 1.15, .6), at(x, y + .0, z - .066, 0, 0, 0, .097, .127, .118), [...lin(0x050506), .06, 0, 0]); else g.add(sp, at(x, y + .045, z - .085, 0, 0, 0, .1, .1, .115), [...lin(0x120d0a), .9, 0, 0])
  g.add(new THREE.CylinderGeometry(.05, .06, .12, 12), at(x, y - .15, z - .08), skin); g.add(sp, at(x, y - .3, z - .1, .15, 0, 0, .225, .13, .12), jac); g.add(sp, at(x, y - .5, z - .07, .1, 0, 0, .18, .28, .13), jac)
  for (const s of [1, -1]) { g.sweep([[x + s * .2, y - .27, z - .08], [x + s * .24, y - .42, z + .06], [x + s * .17, y - .36, z + .3]], .085, .085, jac, { r: 1 }); g.add(sp, at(x + s * .16, y - .345, z + .34, 0, 0, 0, .042, .05, .05), helmet ? jac : skin) }
  return g.build()
}

function conceptGauge() { // own digital cluster, same trapezoid as the panel
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4
  const draw = (car) => { const f = Math.min(1, Math.max(0, (car.rpm || 0) / (car.rpmMax || 8000))), k = Math.round(Math.abs(car.kmh ?? 0)); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 256); g.lineWidth = 6; g.strokeStyle = '#9fc4e8'; g.beginPath(); g.moveTo(40, 236); g.lineTo(130, 20); g.lineTo(894, 20); g.lineTo(984, 236); g.closePath(); g.stroke()
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = '900 128px Arial'; g.fillText(k, 512, 100); g.font = 'bold 30px Arial'; g.fillStyle = '#9fc4e8'; g.fillText('km/h', 512, 178)
    for (let i = 0; i < 28; i++) { g.fillStyle = i / 28 < f ? (i > 23 ? '#ff3a22' : '#e9f3ff') : '#1c2833'; g.fillRect(232 + i * 20.2, 204, 14, 20) }
    g.font = '900 88px Arial'; g.fillStyle = car.gear === -1 ? '#ff5a3a' : '#fff'; g.fillText(car.gear === -1 ? 'R' : car.gear === 0 ? 'N' : String(car.gear ?? 1), 772, 96); g.font = 'bold 26px Arial'; g.fillStyle = '#9fc4e8'; g.fillText('VİTES', 772, 160); g.fillText('SEYDİŞEHİR', 258, 82); g.fillText('42 SYD 042', 258, 122); tex.needsUpdate = true }
  return { tex, draw }
}

async function buildConcept(M) {
  const gl = await new GLTFLoader().loadAsync('models/car.glb'), sc = gl.scene; sc.updateMatrixWorld(true)
  const SM = new THREE.Matrix4().makeScale(XS, S, S), b = { paint: [], trim: [], inner: [], glass: [], lamp: [], dash: [], steer: [] }, wh = { rim: [], cal: [], disc: [], side: [], tread: [] }
  let aoTex = null, dashTex = null, discM = null, treadM = null; const FL = sc.getObjectByName('WheelFrontL'), ST = sc.getObjectByName('InteriorSteeringCylinder'), under = (o, r) => { for (; o; o = o.parent) if (o === r) return true; return false }
  const stO = new THREE.Vector3(), stA = new THREE.Vector3(0, 1, 0); let stZ = 0
  if (ST) { stO.setFromMatrixPosition(ST.matrixWorld).applyMatrix4(SM); stA.transformDirection(ST.matrixWorld); const dx = new THREE.Vector3(1, 0, 0).transformDirection(ST.matrixWorld), want = new THREE.Vector3(1, 0, 0); stZ = Math.atan2(new THREE.Vector3().crossVectors(dx, want).dot(stA), dx.dot(want)) }
  const stM = new THREE.Matrix4().makeTranslation(-stO.x, -stO.y, -stO.z), WS = new THREE.Matrix4().makeScale(1.0, S, S), flI = FL ? new THREE.Matrix4().copy(FL.matrixWorld).invert() : null
  sc.traverse(o => {
    if (!o.isMesh) return
    const mt = o.material, n = mt.name || '', on = o.name + '|' + (o.parent?.name || ''), g = o.geometry; if (mt.aoMap) aoTex ||= mt.aoMap
    if (/^Wheel/.test(on) || /\|Wheel/.test(on) || (FL && under(o, FL)) || /Tire|Rim|^Disc|^Brake$/.test(n)) {
      if (!FL || !under(o, FL)) return
      const m = new THREE.Matrix4().multiplyMatrices(WS, new THREE.Matrix4().multiplyMatrices(flI, o.matrixWorld))
      if (n === 'Rim1') wh.rim.push({ g, m, e: p => { const r = Math.hypot(p.y, p.z); return r > .298 ? [.62, .63, .65, .16, 1] : [.085, .088, .096, .3, .95] } })
      else if (n === 'Rim2') wh.rim.push({ g, m, e: [.6, .61, .63, .18, 1] })
      else if (n === 'Brake') wh.cal.push({ g, m, e: [...lin(0xd89a10), .28, .1] })
      else if (n === 'Disc') { discM = mt; wh.disc.push({ g, m, e: [.55, .55, .56, .36, 1] }) }
      else if (n === 'Tireside') wh.side.push({ g, m, e: [1, 1, 1, .82, 0] })
      else { treadM = mt; wh.tread.push({ g, m, e: [.02, .02, .021, .88, 0] }) }
      return
    }
    const m = new THREE.Matrix4().multiplyMatrices(SM, o.matrixWorld)
    if (ST && o !== ST && under(o, ST)) { if (/Emblem/.test(on)) return; b.steer.push({ g, m: new THREE.Matrix4().multiplyMatrices(stM, m), e: /Interior 3/.test(n) ? [.30, .012, .01, .55, 0] : [.022, .022, .024, .5, 0] }); return }
    if (/Wipers\b/.test(on) && !/Base/.test(on)) return // 30k-vertex wiper: replaced below
    if (/^Paint 1/.test(n)) b.paint.push({ g, m, e: [1, 1, 1, 0, 0, 0] })
    else if (/^Paint 2/.test(n)) b.paint.push({ g, m, e: [1, 1, 1, 0, 0, 1] })
    else if (/^Glass/.test(n)) b.glass.push({ g, m, e: /Windshield/.test(on) ? [.30, 0, 0, 0, 0] : [.62, 0, 0, 0, 0] })
    else if (/^Signal/.test(n)) b.lamp.push({ g, m, e: p => [.35, .1, .01, .16, 0, p.x > 0 ? LAMP.IL : LAMP.IR] })
    else if (/^Brakelight/.test(n)) b.lamp.push({ g, m, e: [.30, .004, .004, .14, 0, LAMP.TAIL] })
    else if (/^Headlight/.test(n)) b.lamp.push({ g, m, e: [.75, .78, .8, .08, .7, LAMP.HEAD] })
    else if (/^Dashboard/.test(n)) { dashTex = mt.emissiveMap; b.dash.push({ g, m, e: [.01, .01, .011, .3, 0] }) }
    else if (/^License/.test(n)) { /* own plate below */ }
    else if (/^Mirror/.test(n)) b.trim.push({ g, m, e: [.9, .91, .92, .02, 1] })
    else if (/^Interior 3/.test(n)) b.inner.push({ g, m, e: /DashSides/.test(on) ? [.030, .030, .034, .85, 0] : [.20, .009, .008, .62, 0] })
    else if (/^(Interior|Panel|Floormat)/.test(n)) b.inner.push({ g, m, e: /Floor/.test(n) ? [.012, .012, .013, .95, 0] : [.026, .026, .028, .6, 0] })
    else if (/^Hardware/.test(n)) (/Interior/.test(on) ? b.inner : b.trim).push({ g, m, e: [.5, .5, .52, .3, 1] })
    else if (/^Interior/.test(o.name)) b.inner.push({ g, m, e: [.014, .014, .015, .62, 0] })
    else if (/^Mechanical/.test(n)) b.trim.push({ g, m, e: [.03, .031, .033, .55, .5] })
    else b.trim.push({ g, m, e: [.012, .012, .013, .42, 0] })
  })
  // wiper, plates
  const x = new Geo(); for (const [x0, z0, x1, z1] of [[.62, 1.46, -.42, 1.40]]) x.sweep(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [(x0 + (x1 - x0) * t) * XS, (.905 + .012 * Math.sin(t * 3.14)) * S, (z0 + (z1 - z0) * t + .06 * Math.sin(t * 3.14)) * S] }), .022, .014, [.01, .01, .01, .5, 0])
  b.trim.push({ g: x.build(), m: new THREE.Matrix4(), e: [.01, .01, .01, .5, 0] })
  const paint = merge(b.paint), pp = paint.attributes.position; let zf = -9, zr = 9; for (let i = 0; i < pp.count; i++) { const X = pp.getX(i), Y = pp.getY(i), Z = pp.getZ(i); if (Math.abs(X) < .3 && Y > .24 && Y < .4) zf = Math.max(zf, Z) }
  zr = -1.93 * S
  const plate = [{ g: new THREE.PlaneGeometry(.46, .1), m: at(0, .332, zr - .012, 0, Math.PI, 0), e: [1, 1, 1, .35, 0] }, { g: new THREE.PlaneGeometry(.46, .1), m: at(0, .32, zf + .022, -.06, 0, 0), e: [1, 1, 1, .35, 0] }]
  b.trim.push({ g: box(.475, .112, .014, .006), m: at(0, .332, zr - .004), e: [.01, .01, .01, .5, 0] }, { g: box(.475, .112, .03, .006), m: at(0, .32, zf + .006, -.06), e: [.01, .01, .01, .5, 0] })
  for (const s of [1, -1]) b.lamp.push({ g: box(.13, .028, .02, .008), m: at(s * .36, .33, zr - .002), e: [.7, .7, .7, .12, 0, LAMP.REV] })
  // orient the caliper towards the rear-top
  let cy = 0, cz = 0; for (const { g } of wh.cal) { g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()); cy += c.y; cz += c.z }
  const rot = new THREE.Matrix4().makeRotationX(Math.PI * .92 - Math.atan2(cy, cz)); for (const c of wh.cal) c.m = new THREE.Matrix4().multiplyMatrices(rot.clone(), c.m) // angle from +z towards +y => rear-top
  const side = merge(wh.side); { const p = side.attributes.position, u = side.attributes.uv, R = .401; for (let i = 0; i < p.count; i++) u.setXY(i, .5 - p.getZ(i) / R * .5, .5 + p.getY(i) / R * .5) }
  const ao = aoTex ? { aoMap: aoTex, aoMapIntensity: .9 } : {}
  const std = (m, k) => m?.[k] || null, gauge = conceptGauge(); if (dashTex) dashTex = gauge.tex
  return {
    body: [['paint', paint, M.paint, 1], ['trim', merge(b.trim, 1), M.trim({ mat: ao, key: 'ao' }), 1], ['inner', merge(b.inner, 1), M.trim({ interior: true, mat: { ...ao, side: THREE.DoubleSide }, key: 'ao' }), 0], ['lamp', merge(b.lamp), M.lamp, 0], ['plate', merge(plate), M.plate, 0],
      ['dash', merge(b.dash), M.trim({ interior: true, key: 'dash', mat: { emissive: 0xffffff, emissiveMap: dashTex, emissiveIntensity: 1 }, uniforms: { uDash: M.uDash }, pars: 'uniform float uDash;', emis: 'totalEmissiveRadiance*=vec3(.55,.8,1.)*uDash;' }), 0], ['glass', merge(b.glass), M.glass, 0]],
    steer: { geo: merge(b.steer), pos: stO, axis: stA, zero: stZ }, gauge,
    wheel: [['rim', merge(wh.rim), M.trim({ wheel: true }), 1], ['disc', merge(wh.disc), M.disc(std(discM, 'map'), std(discM, 'normalMap')), 0], ['cal', merge(wh.cal), M.trim({ wheel: true }), 0, 'fixed'], ['side', side, M.trim({ wheel: true, mat: { map: M.tyreTex } }), 1], ['tread', merge(wh.tread), M.trim({ wheel: true, mat: { normalMap: std(treadM, 'normalMap') } }), 0]],
    driver: driverGeo(0, .97, .17, true),
  }
}

export async function createCars(ctx) {
  const { scene, camera, renderer } = ctx, UN = ctx.uniforms, dbg = /[?&]carprobe=1/.test(location.search)
  const car = ctx.car || (ctx.car = { active: false, model: 'concept', pos: new THREE.Vector3(), quat: new THREE.Quaternion(), wheels: [], speed: 0, brake: 0, steer: 0, gear: 1 })
  // ---- live probe
  const cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.LinearSRGBColorSpace })
  const cube = new THREE.CubeCamera(.35, 400, cubeRT); cube.coordinateSystem = renderer.coordinateSystem; cube.updateCoordinateSystem(); for (const c of cube.children) { c.layers.set(PROBE_LAYER); c.far = 260; c.updateProjectionMatrix() }
  const U = { uProbe: { value: cubeRT.texture }, uProbeC: { value: new THREE.Vector4() }, uProbeG: { value: new THREE.Vector4(0, 0, .95, 2.2) }, uCarInv: { value: new THREE.Matrix4() }, uCarM: { value: new THREE.Matrix4() }, uWet: UN.uWet || { value: 0 }, uRain: UN.uRain || { value: 0 } }
  const lampU = { uLamp: { value: new Float32Array(8) }, uLampC: { value: [[1, .97, .92], [1, .012, .006], [1, .30, .01], [1, .30, .01], [1, .96, .9], [.85, .93, 1], [1, .9, .7], [1, .8, .55]].map(c => new THREE.Vector3(...c)) } }
  const heat = { value: new THREE.Vector2() }, uDash = { value: 1 }, tyreTex = tyreTexture()
  const plate = trimMat(U, { key: 'plate', mat: { map: plateTexture() }, uniforms: { uN: UN.uNight || { value: 0 } }, pars: 'uniform float uN;', emis: 'totalEmissiveRadiance+=diffuseColor.rgb*uN*.35;' })
  const mkP = c => ({ uA: { value: new THREE.Color(c.a) }, uB: { value: new THREE.Color(0x0b0c0e) }, uFlop: { value: new THREE.Color(c.f) }, uFlake: { value: new THREE.Vector4(c.flake, c.metal, c.rough, .02) } })
  const PU = { concept: mkP(COLORS[0]), dogan: mkP(COLORS[6]) }, sel = { concept: 0, dogan: 6 }
  const shared = { lamp: lampMat(U, lampU), glass: glassMat(U, {}), plate, tyreTex, uDash,
    trim: o => trimMat(U, o.wheel ? { ...o, key: 'wheel' + (o.key || '') } : o),
    disc: (map, normalMap) => trimMat(U, { key: 'disc', mat: { map, normalMap, side: THREE.DoubleSide }, uniforms: { uHeat: heat }, pars: 'uniform vec2 uHeat;', emis: '{float h_=uHeat.x;totalEmissiveRadiance+=vec3(1.,.13,.012)*h_*h_*7.*smoothstep(.09,.17,length(vCarL.yz))*(.8+.2*sin(atan(vCarL.y,vCarL.z)*3.));}' }) }
  const parts = { concept: null, dogan: null }
  const assemble = (model, d) => {
    const sp = SPECS[model], root = new THREE.Group(), body = new THREE.Group(); root.name = 'hero-' + model; body.position.set(0, -sp.cg, -sp.zc); root.add(body)
    for (const [n, geo, mat, cast] of d.body) { const m = new THREE.Mesh(geo, mat); m.name = 'hero-' + n; m.castShadow = !!cast; m.receiveShadow = n !== 'glass' && n !== 'lamp'; if (n === 'glass') m.renderOrder = 6; m.userData.noProbe = true; body.add(m) }
    let steer = null; if (d.steer) { steer = new THREE.Mesh(d.steer.geo, d.steer.mat || shared.trim({ interior: true, key: 'st' })); steer.position.copy(d.steer.pos); steer.userData.axis = d.steer.axis.clone().normalize(); steer.userData.zero = d.steer.zero || 0; steer.name = 'hero-steering'; body.add(steer) }
    const drv = new THREE.Mesh(d.driver, shared.trim({ interior: true, key: 'st' })); drv.name = 'hero-driver'; drv.visible = false; body.add(drv)
    const wheels = d.wheel.map(([n, geo, mat, cast, fixed]) => { const m = new THREE.InstancedMesh(geo, mat, 4); m.name = 'hero-w-' + n; m.frustumCulled = false; m.castShadow = !!cast; m.receiveShadow = true; m.userData.fixed = !!fixed; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); root.add(m); return m })
    root.visible = false; scene.add(root); return parts[model] = { model, sp, root, body, steer, drv, wheels, d }
  }
  assemble('dogan', buildDogan({ ...shared, paint: paintMat(U, PU.dogan) }, { merge, box, at, lin, LAMP, driverGeo }))
  try { assemble('concept', await buildConcept({ ...shared, paint: paintMat(U, PU.concept) })) } catch (e) { console.error('concept car: ' + (e.stack || e)) }
  if (!parts.concept) { parts.concept = parts.dogan }

  // ---- lights: always in the scene (constant light count = no shader recompiles), intensity 0 in daylight
  const rig = new THREE.Group(); rig.name = 'hero-lights'; scene.add(rig)
  const spots = [1, -1].map(s => { const l = new THREE.SpotLight(0xfff1dc, 0, 75, .56, .9, 1.55); l.castShadow = false; l.target.position.set(s * .35, -1.1, 22); rig.add(l, l.target); return l })
  // volumetric cones
  const cg = new Geo(), cone = (s) => cg.surf(28, 14, (u, v) => { const a = u * Math.PI * 2, r = .07 + v * 1.55, l = v * 8.5; return [s * .68 + Math.cos(a) * r * 1.25 + s * v * .15, Math.sin(a) * r * .55 - v * .32, l] }, p => [p[0] - s * .68, p[1], 0], [1, 1, 1, 0, 0, 0])
  cone(1); cone(-1); const coneU = { uI: { value: 0 }, uTime: UN.uTime || { value: 0 } }
  const cones = new THREE.Mesh(cg.build(), new THREE.ShaderMaterial({ uniforms: coneU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vN,vV,vW;varying float vL;void main(){vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-m.xyz;vL=uv.y;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*m;}',
    fragmentShader: 'uniform float uI,uTime;varying vec3 vN,vV,vW;varying float vL;float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}void main(){float e=pow(abs(dot(normalize(vN),normalize(vV))),2.2);float a=e*pow(1.-vL,2.4)*smoothstep(0.,.03,vL)*smoothstep(.3,2.2,length(vV));a*=.65+.7*n(vW*1.7+vec3(uTime*.25,-uTime*.1,0.));gl_FragColor=vec4(vec3(1.,.93,.8)*a*uI,1.);}' }))
  cones.renderOrder = 8; cones.name = 'hero-cones'; rig.add(cones)
  // lamp glows (camera-facing)
  const gq = new THREE.InstancedBufferGeometry(); gq.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); gq.setIndex([0, 1, 2, 0, 2, 3]); gq.instanceCount = 4
  const gp = new THREE.InstancedBufferAttribute(new Float32Array(12), 3), gd = new THREE.InstancedBufferAttribute(new Float32Array([1, 1, -1, -1]), 1); gq.setAttribute('aP', gp); gq.setAttribute('aD', gd)
  const glowU = { uH: { value: 0 }, uT: { value: 0 } }, glow = new THREE.Mesh(gq, new THREE.ShaderMaterial({ uniforms: glowU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec3 aP;attribute float aD;uniform float uH,uT;varying vec2 q;varying vec3 c;void main(){vec4 m=modelViewMatrix*vec4(aP,1.);vec3 d=normalize((modelViewMatrix*vec4(0.,0.,aD,0.)).xyz);float f=max(dot(d,normalize(-m.xyz)),0.);float s=aD>0.?.85:.55;c=aD>0.?vec3(1.,.93,.82)*uH*pow(f,3.):vec3(1.,.03,.015)*uT*pow(f,1.5);m.xyz+=normalize(-m.xyz)*.28;m.xy+=position.xy*s;q=position.xy;gl_Position=(uH+uT)<.001?vec4(2.,2.,2.,1.):projectionMatrix*m;}',
    fragmentShader: 'varying vec2 q;varying vec3 c;void main(){float r=length(q);float a=exp(-r*r*9.)*.5+exp(-r*r*60.)*.9;gl_FragColor=vec4(c*a*smoothstep(1.,.6,r),1.);}' }))
  glow.frustumCulled = false; glow.renderOrder = 9; glow.name = 'hero-glow'; rig.add(glow)
  // contact shadow
  const aoU = { uH: { value: new THREE.Vector2(1, 2.2) }, uA: { value: 1 }, uW: { value: new THREE.Vector4() } }, aoP = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: aoU, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
    vertexShader: 'uniform vec2 uH;varying vec2 p;void main(){p=position.xz*(uH*2.+1.4);vec4 m=modelViewMatrix*vec4(p.x,0.,p.y,1.);m.xyz*=1.-min(.07/length(m.xyz),.05);gl_Position=projectionMatrix*m;}',
    fragmentShader: 'uniform vec2 uH;uniform float uA;uniform vec4 uW;varying vec2 p;float b(vec2 q,vec2 h,float r){vec2 d=abs(q)-h+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}void main(){float d=b(p,uH-.06,.35);float a=.86*smoothstep(.34,-.42,d);vec2 q=vec2(abs(p.x),p.y);float t=min(b(q-uW.xy,vec2(.13,.2),.08),b(q-uW.zw,vec2(.13,.2),.08));a=max(a,.93*smoothstep(.16,-.05,t));gl_FragColor=vec4(0.,0.,0.,a*uA);}' }))
  aoP.renderOrder = 1; aoP.name = 'hero-contact'; aoP.frustumCulled = false; scene.add(aoP)

  let gT = 0, tick = 0, wait = 3, cur = parts[car.model] || parts.dogan, blink = 0, indT = 0, indS = 0, brakeS = 0, dirty = 6, face = 0, scanT = 0, first = true
  const setRig = () => { const s = cur.sp; s.head.forEach((p, i) => { spots[i].position.set(p[0], p[1], p[2] + .05); gp.setXYZ(i, ...p) }); s.tail.forEach((p, i) => gp.setXYZ(i + 2, ...p)); gp.needsUpdate = true; cones.position.set(0, s.head[0][1], s.head[0][2]); cones.scale.x = s.head[0][0] / .68
    aoU.uH.value.set(s.width / 2 - .04, s.length / 2 - .03); aoU.uW.value.set(s.hubs[0][0], s.hubs[0][2], s.hubs[2][0], s.hubs[2][2]); U.uProbeG.value.z = s.width / 2 - .1; U.uProbeG.value.w = s.length / 2 - .05 }
  const show = model => { cur = parts[model] || cur; for (const k in parts) parts[k].root.visible = parts[k] === cur; setRig(); dirty = 6 }
  show(car.model)
  const setColor = i => { const m = cur.model, c = COLORS[i = ((i % COLORS.length) + COLORS.length) % COLORS.length], u = PU[m]; sel[m] = i; u.uA.value.set(c.a); u.uFlop.value.set(c.f); u.uFlake.value.set(c.flake, c.metal, c.rough, .02); return c.name }
  ctx.carColors = COLORS.map(c => ({ name: c.name, hex: '#' + c.a.toString(16).padStart(6, '0') })); ctx.setCarColor = setColor; window.__carColor = setColor
  const cq = /[?&]color=(\d+)/.exec(location.search); if (cq) setColor(+cq[1])

  // ---- probe layer: only things worth reflecting
  const seen = new WeakSet(), stat = { on: 0, off: 0 }
  const scan = () => {
    scene.traverse(o => {
      if (seen.has(o)) return; seen.add(o)
      if (o.isLight) { o.layers.enable(PROBE_LAYER); return }
      if (!o.isMesh || o.userData.noProbe || /^hero-/.test(o.name)) return
      const mt = Array.isArray(o.material) ? o.material[0] : o.material, nm = (o.name + ' ' + (o.parent?.name || '') + ' ' + (mt?.name || '')).toLowerCase()
      let ok = !/grass|blade|weed|flower|litter|wire|cable|decal|smoke|spark|rain|splash|skid|dust|debris|particle|halo|glow|fx/.test(nm) && !(mt?.blending === THREE.AdditiveBlending) && !mt?.isPointsMaterial
      const g = o.geometry; if (ok && g?.attributes?.position) {
        if (!g.boundingSphere) g.computeBoundingSphere(); const e = o.matrixWorld.elements, sc = o.isInstancedMesh ? 1 : Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])), R = (g.boundingSphere?.radius || 0) * sc
        const tr = (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1)
        if (R < (o.isInstancedMesh ? .8 : 1.2) || (tr > 45000 && !/ground-near|^ground$|^road/.test(o.name)) || /-far/.test(o.name)) ok = false
      }
      if (ok) { o.layers.enable(PROBE_LAYER); stat.on++ } else stat.off++
    })
  }
  const list = () => { const a = []; scene.traverse(o => { if (o.isMesh && o.layers.isEnabled(PROBE_LAYER) && !/^hero-/.test(o.name)) { const g = o.geometry; a.push([Math.round((g.index ? g.index.count : g.attributes.position?.count || 0) / 3 * (o.isInstancedMesh ? o.count : 1)), o.name || o.parent?.name || o.material?.name || '?', o.isInstancedMesh ? 'i' + o.count : '', o.material?.type?.slice(0, 14), (o.geometry.boundingSphere?.radius || 0).toFixed(1)]) } }); a.sort((x, y) => y[0] - x[0]); return a.reduce((t, x) => t + x[0], 0) + ' tris; ' + a.slice(0, 16).map(x => x.join(' ')).join(' | ') }
  const tm = { sync: 0, sn: 0, n: 0, cpu: 0, gpu: 0, gn: 0, q: null }, gl = renderer.getContext(), ext = dbg ? gl.getExtension('EXT_disjoint_timer_query_webgl2') : null
  const order = [0, 4, 1, 5, 2, 3], v = new THREE.Vector3(), v2 = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), e1 = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), ONE = new THREE.Vector3(1, 1, 1), HALF = new THREE.Quaternion().setFromAxisAngle(Y, Math.PI), lastP = new THREE.Vector3(1e9, 0, 0)
  function probe(r = renderer, sc = scene) {
    if (wait > 0) { wait--; return } // cascaded shadow maps must exist before the first off-screen render
    if (scanT-- <= 0) { scan(); scanT = 40 }
    const p = cur.root.position, sp0 = Math.abs(car.speed || 0); tick++; if (!dirty && (sp0 < 1.5 ? tick % 4 : tick % 3 === 0)) return // 1 face on 2 of 3 frames while moving, 1 of 4 when parked
    if (p.distanceTo(lastP) > 25) dirty = 6; lastP.copy(p)
    if (!dirty && camera.position.distanceToSquared(p) > 90 * 90 && (face++ & 7)) return
    const t0 = performance.now(), rt = r.getRenderTarget(), af = r.getActiveCubeFace(), ml = r.getActiveMipmapLevel(), nu = r.shadowMap.needsUpdate, au = r.shadowMap.autoUpdate, mu = sc.matrixWorldAutoUpdate
    r.shadowMap.needsUpdate = false; r.shadowMap.autoUpdate = false
    cube.position.copy(p).addScaledVector(v.set(0, 1, 0).applyQuaternion(cur.root.quaternion), .32); cube.updateMatrixWorld(true); U.uProbeC.value.set(cube.position.x, cube.position.y, cube.position.z, 1)
    const q_ = ext && !tm.q && !dirty ? gl.createQuery() : null; if (q_) gl.beginQuery(ext.TIME_ELAPSED_EXT, q_)
    const sy = dbg && !dirty && tm.n < 20, px = sy ? new Uint16Array(4) : null; if (sy) { const c0 = cube.children[0]; c0.layers.set(30); r.setRenderTarget(cubeRT, order[(face + 5) % 6]); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.HALF_FLOAT, px); const tb = performance.now(), ac = r.autoClear; r.autoClear = false; r.render(sc, c0); r.autoClear = ac; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.HALF_FLOAT, px); tm.base = (tm.base || 0) + performance.now() - tb; c0.layers.set(PROBE_LAYER) } const t1 = performance.now()
    const n = dirty ? 6 : 1; for (let k = 0; k < n; k++) { let f = order[face++ % 6]; if (f === 3 && !dirty && (face / 6 | 0) % 3) f = order[face++ % 6]; if (k) sc.matrixWorldAutoUpdate = false; else sc.matrixWorldAutoUpdate = !!dirty; r.setRenderTarget(cubeRT, f); r.render(sc, cube.children[f]) }
    if (sy) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.HALF_FLOAT, px); tm.sync += performance.now() - t1; tm.sn++ }
    if (q_) { gl.endQuery(ext.TIME_ELAPSED_EXT); tm.q = q_ }
    sc.matrixWorldAutoUpdate = mu; r.setRenderTarget(rt, af, ml); r.shadowMap.needsUpdate = nu; r.shadowMap.autoUpdate = au
    if (!dirty) { tm.n++; tm.cpu += performance.now() - t0 } dirty = Math.max(0, dirty - 6)
    if (tm.q && gl.getQueryParameter(tm.q, gl.QUERY_RESULT_AVAILABLE)) { if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) { tm.gpu += gl.getQueryParameter(tm.q, gl.QUERY_RESULT) / 1e6; tm.gn++ } gl.deleteQuery(tm.q); tm.q = null }
    if (dbg && tm.n === 45) { console.warn(`[stat] car probe empty ${(tm.base / Math.max(1, tm.sn)).toFixed(2)}ms sync ${(tm.sync / Math.max(1, tm.sn)).toFixed(2)}ms cpu ${((tm.cpu - tm.sync - (tm.base || 0)) / (tm.n - tm.sn)).toFixed(2)}ms gpu ${tm.gn ? (tm.gpu / tm.gn).toFixed(2) : '-'}ms (${tm.gn}) meshes on/off ${stat.on}/${stat.off} ${tm.l ? '' : list()}`); tm.l = 1; tm.base = tm.sync = tm.sn = tm.n = tm.cpu = tm.gpu = tm.gn = 0 }
  }

  function update(dt = 0) {
    const s = cur.sp, r = cur.root; if (car.model && parts[car.model] && parts[car.model] !== cur) { show(car.model); return update(dt) }
    if (car.pos.lengthSq() < 1e-6) { const x = 2.2, z = 16.6; r.position.set(x, ctx.H(x, z) + s.cg, z); r.quaternion.setFromAxisAngle(Y, Math.PI - THREE.MathUtils.degToRad(118)) } else { r.position.copy(car.pos); r.quaternion.copy(car.quat) }
    // wheels
    const W = car.wheels || []; for (let i = 0; i < 4; i++) {
      const w = W[i], h = w?.hub && w.hub.lengthSq() > 1e-6 ? w.hub : v2.fromArray(s.hubs[i]), left = i % 2 === 0, st = i < 2 ? -(w?.steer ?? 0) : 0, k = (w?.radius && Math.abs(w.radius - s.radius) < .05) ? w.radius / s.radius : 1
      const camb = (left ? 1 : -1) * (s.camber ?? .015); q.setFromAxisAngle(Y, st); q2.setFromAxisAngle(v.set(0, 0, 1), camb); q.multiply(q2)
      for (const fixed of [0, 1]) { q2.copy(q); if (!fixed) q2.multiply(e1Q.setFromAxisAngle(X, w?.spin ?? 0)); if (!left) q2.multiply(HALF); m4.compose(h, q2, ONE); if (k !== 1) m4.scale(v.set(1, k, k)); for (const m of cur.wheels) if (m.userData.fixed === !!fixed) m.setMatrixAt(i, m4) }
    }
    for (const m of cur.wheels) m.instanceMatrix.needsUpdate = true
    if (cur.steer) cur.steer.quaternion.setFromAxisAngle(cur.steer.userData.axis, cur.steer.userData.zero - (car.steer || 0) * 5.5)
    r.updateMatrixWorld(true); U.uCarM.value.copy(cur.body.matrixWorld); U.uCarInv.value.copy(cur.body.matrixWorld).invert()
    // contact plane from the tyre contacts
    const ok = W.length === 4 && W[0].pos && W[0].pos.distanceToSquared(r.position) < 25; let gy
    if (ok) { v.subVectors(W[0].pos, W[3].pos); v2.subVectors(W[1].pos, W[2].pos); const nx = v2.clone().cross(v); if (nx.y < 0) nx.negate(); nx.normalize(); if (!(nx.y > .3)) nx.set(0, 1, 0)
      aoP.position.set(0, 0, 0); for (const w of W) aoP.position.addScaledVector(w.pos, .25); gy = aoP.position.y; const f = v.set(0, 0, 1).applyQuaternion(r.quaternion).projectOnPlane(nx).normalize(), l = v2.crossVectors(nx, f); m4.makeBasis(l, nx, f); aoP.quaternion.setFromRotationMatrix(m4); aoP.position.addScaledVector(nx, .035)
      aoU.uA.value = car.airborne ? .35 : 1 } else { gy = r.position.y - s.cg; aoP.position.set(r.position.x, gy + .035, r.position.z); aoP.quaternion.copy(r.quaternion); aoU.uA.value = 1 }
    U.uProbeG.value.x = gy
    // camera inside the cabin?
    v.copy(camera.position).applyMatrix4(U.uCarInv.value); const inside = Math.abs(v.x) < s.width / 2 - .12 && v.y > .4 && v.y < s.height + .02 && v.z > s.eye[2] + s.zc - .8 && v.z < s.eye[2] + s.zc + .75; U.uProbeG.value.y += ((inside ? 1 : 0) - U.uProbeG.value.y) * (first ? 1 : Math.min(1, dt * 20 + .2)); cur.drv.visible = car.active && !inside
    // lamps
    const night = UN.uNight?.value ?? 0, tod = ctx.tod, rain = UN.uRain?.value || 0, dusk = tod === 'golden' ? .5 : 0, on = car.active || first ? Math.max(night, dusk, rain * .6) : 0
    const br = car.active ? (car.brake > .06 && (car.speed ?? 0) > -.5 ? 1 : 0) : 0; brakeS += (br - brakeS) * Math.min(1, dt * 26)
    const si = ctx.input?.steer ?? 0, slow = Math.abs(car.speed || 0) < 14 && car.active && Math.abs(si) > .55; indT = slow ? indT + dt : Math.max(0, indT - dt * 1.5); if (indT > .35) { indS = Math.sign(si); indT = Math.min(indT, 1.2) } else if (indT <= 0) indS = 0; blink += dt; const bl = (blink % .72) < .38 ? 1 : 0
    const L = lampU.uLamp.value, rev = car.active && (car.gear === -1 || (car.speed || 0) < -.4) ? 1 : 0, dl = .35 + .65 * (1 - night)
    L[0] = car.active ? 1.2 + on * 13 : on * 6; L[1] = (car.active ? .5 : 0) + on * 1.6 + brakeS * 9 * dl; L[2] = indS < 0 ? bl * 8 : 0; L[3] = indS > 0 ? bl * 8 : 0; L[4] = rev * 7; L[5] = car.active ? 3 : 0; L[6] = on * 5; L[7] = .3 + night * .5
    uDash.value = car.active ? 1.6 : .25; if (inside && (gT -= dt) <= 0) { gT = .05; cur.d.gauge?.draw(car) } else if (!inside && !cur.gInit) { cur.gInit = 1; cur.d.gauge?.draw(car) }
    const hi = on * (night > .8 ? 1 : .55); for (const l of spots) l.intensity = hi * 210; coneU.uI.value = hi * (.15 + rain * .2) * (inside ? .25 : 1); glowU.uH.value = hi * 1.5 + (car.active ? .12 : 0); glowU.uT.value = on * .35 + brakeS * (.35 + night * .6)
    rig.position.copy(r.position); rig.quaternion.copy(r.quaternion); rig.updateMatrixWorld(true)
    // brake temperature
    const v0 = Math.abs(car.speed || 0); heat.value.x = Math.max(0, Math.min(1, heat.value.x + (car.active ? (car.brake || 0) * Math.min(1, v0 / 28) * dt * .8 : 0) - dt * (.06 + heat.value.x * .22)))
    first = false
  }
  const e1Q = new THREE.Quaternion()
  update(0)
  ctx.cars = { SPECS, get current() { return cur.model }, get heat() { return heat.value.x }, envMap: cubeRT.texture }
  return { update, show, probe, setColor, colors: ctx.carColors, get root() { return cur.root } }
}
