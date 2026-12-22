// Parked cars + moving traffic. See vehicles_models.js for the geometry.
import * as THREE from 'three'
import { SPEC, buildModel, buildWheel, makeAtlas, ATL, PLATE_H } from './vehicles_models.js'

const NEAR = 22, MID = 64, FAR = 400, CAP = [48, 260, 900]
const COLORS = [[0xe8e9e7, 34], [0x8d9196, 14], [0xb9bdc0, 14], [0x55595e, 9], [0x17181a, 11], [0x8f1217, 6], [0x1d3c70, 6], [0x5b2a24, 2], [0x8a7f6c, 3], [0xe0a100, 1.5], [0x2c4a3a, 1]]
const SAHIN = [[0xe6e6e1, 46], [0xa3161a, 24], [0xb7b4a6, 8], [0x2d4a7a, 7], [0x8d9196, 6], [0x1c1d1f, 4], [0x4c6a4a, 5]]
const pick = (tab, r) => { let t = 0; for (const c of tab) t += c[1]; r *= t; for (const c of tab) if ((r -= c[1]) <= 0) return c[0]; return tab[0][0] }

function carMaterial(ctx, atlas) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, map: atlas, roughness: 0.4, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.045 })
  const uN = ctx.uniforms?.uNight ?? { value: 0 }
  m.onBeforeCompile = sh => {
    sh.uniforms.uNight = uN
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMat; attribute vec4 aInst; varying vec4 vMt; varying vec4 vIn; varying vec3 vOp;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\n vMt=aMat; vIn=aInst; vOp=position;\n #ifdef USE_MAP\n if(aMat.w>2.5){ vMapUv += aInst.xy; }\n #endif`)
      .replace('#include <color_vertex>', `vColor = vec3(1.0);\n #ifdef USE_COLOR\n vColor = color;\n #endif\n #ifdef USE_INSTANCING_COLOR\n vColor *= mix(vec3(1.0), instanceColor.xyz, aMat.x);\n #endif`)
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uNight; varying vec4 vMt; varying vec4 vIn; varying vec3 vOp;
      float vhash(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float vnoi(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(vhash(i),vhash(i+vec3(1,0,0)),f.x),mix(vhash(i+vec3(0,1,0)),vhash(i+vec3(1,1,0)),f.x),f.y),mix(mix(vhash(i+vec3(0,0,1)),vhash(i+vec3(1,0,1)),f.x),mix(vhash(i+vec3(0,1,1)),vhash(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float vDust = vMt.w>.5 ? 0. : smoothstep(.85,.12,vOp.y)*vIn.w*(.45+.55*vnoi(vOp*vec3(5.,9.,5.)));
      { float fl=length(vViewPosition); float k=vMt.x*(1.-smoothstep(2.,7.,fl)); diffuseColor.rgb*=1.+k*.16*(vhash(floor(vOp*900.))-.5); }
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36,.31,.25), vDust*.42);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vMt.y, .85, vDust*.7);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMt.z*(1.-vDust*.6);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat *= vMt.x*(1.-vDust*.75);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if(vMt.w>.5&&vMt.w<1.5) totalEmissiveRadiance += vec3(1.,.93,.8)*vIn.z*(.35+7.*uNight);
      else if(vMt.w>1.5&&vMt.w<2.5) totalEmissiveRadiance += vec3(1.,.03,.02)*(vIn.z*(.06+2.6*uNight)+.015);
      else if(vMt.w>2.5) totalEmissiveRadiance += vec3(.5)*vIn.z*uNight*.35;`)
  }
  m.customProgramCacheKey = () => 'seyd-vehicle-v1'
  return m
}

export function create(ctx) {
  const { scene, data } = ctx, H = ctx.H ?? (() => 0), rnd = ctx.rng(77117)
  const group = new THREE.Group(); group.name = 'vehicles'; scene.add(group)
  const atlas = makeAtlas(ctx.rng), mat = carMaterial(ctx, atlas)
  const glass = new THREE.MeshStandardMaterial({ color: 0x0b1112, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.74, depthWrite: false, envMapIntensity: 1.35 })
  const inst = (geo, material, cap, shadow) => {
    if (material === mat) geo.setAttribute('aInst', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage))
    const m = new THREE.InstancedMesh(geo, material, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true
    if (material === mat) { m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage) }
    group.add(m); return m
  }
  const models = {}
  for (const k in SPEC) {
    try {
      const lod = [2, 1, 0].map(q => buildModel(k, q)), rare = k === 'merc' || k === 'trike' || k === 'tanker'
      const caps = rare ? [6, 10, 20] : CAP
      models[k] = { spec: SPEC[k], m: lod.map((g, i) => inst(g.opaque, mat, caps[i], i < 2)), g: lod[0].glass ? inst(lod[0].glass, glass, caps[0], false) : null, n: [0, 0, 0], s: [0, 0, 0], caps }
      models[k].g && (models[k].g.renderOrder = 3)
    } catch (e) { console.error('vehicles model ' + k + ' ' + (e.stack || e)) }
  }
  const wheelM = [false, true].map(st => inst(buildWheel(st), mat, 420, true)), wn = [0, 0], ws = [0, 0]
  for (const w of wheelM) { const a = w.geometry.attributes.aInst.array; for (let i = 3; i < a.length; i += 4) a[i] = 0.35 }
  // contact shadow + head-light pools
  const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), d = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = f((x + 0.5) / w * 2 - 1, (y + 0.5) / h * 2 - 1), i = (y * w + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = Math.max(0, Math.min(1, v)) * 255 } g.putImageData(d, 0, 0); return new THREE.CanvasTexture(c) }
  const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
  const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const blob = inst(plane.clone(), new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: null, map: cv(128, 64, (x, y) => (1 - ss(0.76, 1, Math.abs(x))) * (1 - ss(0.58, 1, Math.abs(y)))), transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 1400, false)
  blob.receiveShadow = false; blob.renderOrder = 1
  const poolMat = new THREE.MeshBasicMaterial({ color: 0xffe2b0, map: cv(128, 128, (x, y) => { const t = (x + 1) / 2, w = 0.16 + t * 0.75; return Math.exp(-((y / w) ** 2) * 2.4) * ss(0, 0.12, t) * (1 - ss(0.25, 1, t)) }), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })
  const pool = inst(plane.clone(), poolMat, 40, false); pool.receiveShadow = false; pool.renderOrder = 2

  // ---------- helpers
  const roads = (data.roads ?? []).filter(r => r.p?.length > 1)
  const DRIVE = /^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service)/
  const cell = 24, segs = new Map()
  roads.forEach(r => { if (!DRIVE.test(r.k)) return; for (let i = 0; i + 1 < r.p.length; i++) { const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], l = Math.hypot(bx - ax, bz - az) || 1, s = { r, ax, az, dx: (bx - ax) / l, dz: (bz - az) / l, l }, n = Math.ceil(l / cell) + 1, seen = new Set(); for (let k = 0; k <= n; k++) { const x = Math.floor((ax + (bx - ax) * k / n) / cell), z = Math.floor((az + (bz - az) * k / n) / cell); for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) { const key = (x + u) + ',' + (z + v); if (seen.has(key)) continue; seen.add(key); let a = segs.get(key); a || segs.set(key, a = []); a.push(s) } } } })
  const crossing = (x, z, r, dx, dz, m) => { for (const s of segs.get(Math.floor(x / cell) + ',' + Math.floor(z / cell)) ?? []) { if (s.r === r) continue; const t = Math.max(0, Math.min(s.l, (x - s.ax) * s.dx + (z - s.az) * s.dz)), d = Math.hypot(x - s.ax - s.dx * t, z - s.az - s.dz * t) - (s.r.w ?? 6) / 2; const par = Math.abs(s.dx * dx + s.dz * dz) > 0.88; if (d < (par ? 0.6 : m)) return true } return false }
  const cars = [], occ = new Map()
  const axis = (c, f) => { const s = SPEC[c.k], n = Math.max(1, Math.round(s.L / 1.4)); for (let i = 0; i <= n; i++) { const t = (i / n - 0.5) * (s.L - s.W); f(c.x + c.dx * t, c.z + c.dz * t, s.W / 2) } }
  const hit = c => { let h = false; axis(c, (x, z, r) => { if (h) return; const a = Math.floor(x / 5), b = Math.floor(z / 5); for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (const o of occ.get((a + u) + ',' + (b + v)) ?? []) if (Math.hypot(o[0] - x, o[1] - z) < o[2] + r + 0.12) { h = true; return } }); return h }
  const wall = c => { let h = false; axis(c, (x, z, r) => { if (h) return; for (const [u, v] of [[0, 0], [r, r], [-r, r], [r, -r], [-r, -r]]) if (ctx.buildingAt?.(x + u, z + v)) { h = true; return } }); return h }
  const setBasis = c => { // orientation following the terrain
    const L = SPEC[c.k].L * 0.32, W = 0.75, a = H(c.x + c.dx * L, c.z + c.dz * L), b = H(c.x - c.dx * L, c.z - c.dz * L), rx = -c.dz, rz = c.dx, e = H(c.x + rx * W, c.z + rz * W), f = H(c.x - rx * W, c.z - rz * W)
    const F = new THREE.Vector3(c.dx * 2 * L, a - b, c.dz * 2 * L).normalize(), S = new THREE.Vector3(rx * 2 * W, e - f, rz * 2 * W).normalize(), U = new THREE.Vector3().crossVectors(S, F).normalize(); S.crossVectors(F, U)
    c.y = (a + b) / 2 + (c.lift ?? 0.02); (c.mtx ??= new THREE.Matrix4()).makeBasis(F, U, S).setPosition(c.x, c.y, c.z)
  }
  const dress = (c, col) => { const pi = (rnd() * 32) | 0; c.col = new THREE.Color(col ?? pick(c.k === 'sahin' || c.k === 'kartal' ? SAHIN : COLORS, rnd())); c.pu = (pi % 4) * 0.25; c.pv = -(pi >> 2) * PLATE_H / ATL; c.dirt = 0.15 + rnd() * rnd() * 0.85; c.on = 0; return c }
  const add = (k, x, z, dx, dz, col, force, lift) => {
    if (!models[k]) return false; const c = { k, x, z, dx, dz, lift }; if (!force && (hit(c) || wall(c))) return false
    axis(c, (px, pz, r) => { const key = Math.floor(px / 5) + ',' + Math.floor(pz / 5); let a = occ.get(key); a || occ.set(key, a = []); a.push([px, pz, r]) })
    dress(c, col); setBasis(c); cars.push(c)
    const s = SPEC[k], hl = s.L / 2, hw = s.W / 2, rx = -dz, rz = dx, P = (a, b) => [x + dx * a + rx * b, z + dz * a + rz * b]
    try { ctx.addCollider?.({ poly: [P(hl, -hw), P(hl, hw), P(-hl, hw), P(-hl, -hw)] }) } catch { }
    return true
  }
  const kind = r => { const t = r(); return t < 0.36 ? 'sedan' : t < 0.55 ? 'hatch' : t < 0.75 ? 'sahin' : t < 0.8 ? 'kartal' : t < 0.94 ? 'doblo' : t < 0.965 ? 'dolmus' : t < 0.985 ? 'truck' : 'hatch' }
  const colFor = k => k === 'dolmus' ? 0xf0f0ee : k === 'truck' ? pick([[0xe8e8e4, 5], [0x2b56a0, 2], [0xa82018, 1]], rnd()) : undefined
  // ---------- hand-placed
  add('tanker', -9, 20, 1, 0, 0xb5121a, true); add('trike', 7.5, 2, 0.05, -0.9987, 0xa31d20, true); add('merc', 4, 33, 0.35, 0.9367, 0xe9e7df, true)
  // ---------- kerb parking
  const isBlv = r => r.n === 'Seyit Harun Bulvarı'
  const order = roads.filter(r => DRIVE.test(r.k) && !/motorway|trunk/.test(r.k)).sort((a, b) => (isBlv(b) ? 1 : 0) - (isBlv(a) ? 1 : 0))
  const parkAlong = (r, side, dens, nose) => {
    const w = r.w ?? 6; let len = 0; const A = [0]; for (let i = 0; i + 1 < r.p.length; i++) A.push(len += Math.hypot(r.p[i + 1][0] - r.p[i][0], r.p[i + 1][1] - r.p[i][1]))
    let i = 0, s = 4 + rnd() * 5, block = rnd()
    while (s < len - 4) {
      while (i < r.p.length - 2 && A[i + 1] < s) i++
      const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], l = A[i + 1] - A[i] || 1, t = (s - A[i]) / l, dx = (bx - ax) / l, dz = (bz - az) / l, x = ax + (bx - ax) * t, z = az + (bz - az) * t, rx = -dz * side, rz = dx * side
      const fromC = Math.hypot(x - 20, z - 30), D = dens * (fromC < 500 ? 1 : fromC < 1100 ? 0.6 : 0.25)
      if (rnd() < 0.06) block = rnd()
      let k = kind(rnd), sp = SPEC[k], step = sp.L + 0.55 + rnd() * 0.8
      const station = side > 0 && Math.hypot(x - 6, z + 1) < 25
      if (rnd() < D && !station && !crossing(x, z, r, dx, dz, 8)) {
        let done = false
        if (nose && block < 0.55 && ctx.isFree) { // nose-in on the paved strip
          if (k === 'dolmus' || k === 'truck') { k = 'sedan'; sp = SPEC[k] }
          const o = w / 2 + sp.L / 2 + 0.25, px = x + rx * o, pz = z + rz * o, ar = ctx.areaAt?.(px, pz) ?? ''
          const q = w / 2 + sp.L + 1.6
          if (ctx.isFree(px, pz, 1.1) && ctx.isFree(x + rx * q, z + rz * q, 0.8) && !/park|cemetery|fuel|pitch|school/.test(ar)) { const j = (rnd() - 0.5) * 0.08, f = rnd() < 0.85 ? 1 : -1, hx = (rx + dx * j) * f, hz = (rz + dz * j) * f, m = Math.hypot(hx, hz); done = add(k, px, pz, hx / m, hz / m, colFor(k), false, 0.1); if (done) step = 2.55 + rnd() * 0.5 }
        }
        if (!done) { const o = w / 2 - sp.W / 2 - 0.18 - rnd() * 0.12, j = (rnd() - 0.5) * 0.035, m = Math.hypot(1, j); add(k, x + rx * o, z + rz * o, (dx * side + rx * j) / m, (dz * side + rz * j) / m, colFor(k)) }
      }
      s += step
    }
  }
  for (const r of order) {
    if (cars.length > 1900) break
    try {
      const m = r.p[r.p.length >> 1]; if (Math.hypot(m[0], m[1]) > 1500) continue
      if (isBlv(r)) parkAlong(r, 1, 0.93, true)
      else if (/service/.test(r.k)) { if ((r.w ?? 4) >= 5) parkAlong(r, 1, 0.15, false) }
      else { const d = /primary|secondary|tertiary/.test(r.k) ? 0.42 : 0.26; if ((r.w ?? 6) >= 4.5) parkAlong(r, 1, d, false); if (!r.o && (r.w ?? 6) >= 7) parkAlong(r, -1, d * 0.8, false) }
    } catch (e) { console.warn('vehicles road ' + e.message) }
  }
  // ---------- car parks
  const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c }
  for (const a of data.areas ?? []) {
    if (a.k !== 'parking' || !(a.p?.length > 2)) continue
    try {
      let bl = 0, d = [1, 0], o = a.p[0]; a.p.forEach((p, i) => { const q = a.p[(i + 1) % a.p.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > bl) { bl = l; d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; o = p } })
      const n = [-d[1], d[0]]; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const p of a.p) { const u = (p[0] - o[0]) * d[0] + (p[1] - o[1]) * d[1], v = (p[0] - o[0]) * n[0] + (p[1] - o[1]) * n[1]; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v) }
      if (u1 - u0 > 260 || v1 - v0 > 200) continue
      let row = 0; for (let v = v0 + 2.7; v < v1 - 2; v += row++ % 2 ? 5.2 : 11) for (let u = u0 + 1.6; u < u1 - 1.2; u += 2.65) {
        if (rnd() > 0.6) continue; const x = o[0] + d[0] * u + n[0] * v, z = o[1] + d[1] * u + n[1] * v
        if (![-2.2, 0, 2.2].every(t => inside(a.p, x + n[0] * t, z + n[1] * t)) || (ctx.isFree && !ctx.isFree(x, z, 1.5))) continue
        let k = kind(rnd); if (k === 'truck' || k === 'dolmus') k = 'sedan'; const f = rnd() < 0.5 ? 1 : -1; add(k, x, z, n[0] * f, n[1] * f, colFor(k))
      }
    } catch (e) { console.warn('vehicles parking ' + e.message) }
  }

  // ---------- traffic graph
  const nodes = new Map(), nid = p => Math.round(p[0] * 4) + ',' + Math.round(p[1] * 4), edges = []
  for (const r of roads) {
    if (!/^(primary|secondary|tertiary)/.test(r.k) && !isBlv(r)) continue
    for (let i = 0; i + 1 < r.p.length; i++) { const mk = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.05) return; const e = { r, a, b, l, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l, to: nid(b) }; edges.push(e); const k = nid(a); let n = nodes.get(k); n || nodes.set(k, n = []); n.push(e) }; mk(r.p[i], r.p[i + 1]); if (!r.o) mk(r.p[i + 1], r.p[i]) }
  }
  const lane = e => { const w = e.r.w ?? 7; return e.r.o ? -w / 2 + Math.max(1.5, (w - 2.2) * 0.45) : Math.min(w * 0.22, 1.9) }
  const movers = [], tr = ctx.rng(9091)
  const spawn = (c, px, pz, dmin, dmax) => {
    for (let t = 0; t < 500; t++) {
      const e = edges[(tr() * edges.length) | 0]; if (!e) return false; const s = tr() * e.l, o = lane(e), x = e.a[0] + e.dx * s - e.dz * o, z = e.a[1] + e.dz * s + e.dx * o, d = Math.hypot(x - px, z - pz)
      if (d < dmin || d > dmax || (tr() > 0.4 && !isBlv(e.r) && t < 350) || movers.some(m => m !== c && Math.hypot(m.x - x, m.z - z) < 14)) continue
      Object.assign(c, { e, s, fx: x + e.dx * 1.4, fz: z + e.dz * 1.4, x, z, dx: e.dx, dz: e.dz, v: 8, ox: -e.dz * o, oz: e.dx * o }); return true
    } return false
  }
  if (edges.length) for (let i = 0; i < 18; i++) { const k = i < 2 ? 'dolmus' : ['sedan', 'hatch', 'sahin', 'doblo', 'sedan', 'sedan', 'kartal', 'hatch'][i % 8]; if (!models[k]) continue; const c = dress({ k, mv: 1, spin: 0 }, colFor(k)); c.on = 1; c.vt = (26 + tr() * 18) / 3.6; if (spawn(c, 10, 0, 12, i < 11 ? 260 : 650)) { movers.push(c); setBasis(c) } }
  ctx.vehicleMovers = movers
  const drive = (c, dt, pp) => {
    let gap = 60
    const look = (x, z, r) => { const rx = x - c.x, rz = z - c.z, f = rx * c.dx + rz * c.dz, l = Math.abs(-rx * c.dz + rz * c.dx); if (f > 0 && f < 40 && l < r + f * 0.03) gap = Math.min(gap, f - SPEC[c.k].L / 2) }
    look(pp.x, pp.z, 1.7); for (const m of movers) if (m !== c && m.dx * c.dx + m.dz * c.dz > -0.3) { look(m.x - m.dx * SPEC[m.k].L / 2, m.z - m.dz * SPEC[m.k].L / 2, 1.5) }
    let turn = 1; const nx = c.next; if (nx) { const d = nx.dx * c.e.dx + nx.dz * c.e.dz, left = c.e.l - c.s; if (left < 22) turn = Math.max(0.35, Math.min(1, 0.35 + 0.65 * Math.max(0, d) ** 3 + left / 60)) }
    const vt = Math.min(c.vt * turn, Math.max(0, (gap - 2.6) * 0.75)), a = vt > c.v ? 1.8 : gap < 12 ? 7 : 3.2; c.v += Math.max(-a * dt, Math.min(a * dt, vt - c.v)); if (c.v < 0.05 && vt < 0.05) c.v = 0
    c.stuck = c.v < 0.1 ? (c.stuck ?? 0) + dt : 0
    c.s += c.v * dt; let guard = 0
    const choose = e => { const out = (nodes.get(e.to) ?? []).filter(o => o.dx * e.dx + o.dz * e.dz > -0.75); if (!out.length) return null; let b = null, bs = -9; for (const o of out) { const s = o.dx * e.dx + o.dz * e.dz + (o.r === e.r || (o.r.n && o.r.n === e.r.n) ? 0.35 : 0) + tr() * 0.75; if (s > bs) { bs = s; b = o } } return b }
    c.next ??= choose(c.e)
    while (c.s > c.e.l && guard++ < 20) { if (!c.next) { spawn(c, pp.x, pp.z, 130, 420); return } c.s -= c.e.l; c.e = c.next; c.next = choose(c.e) }
    const e = c.e, o = lane(e), k = 1 - Math.exp(-dt * Math.max(0.2, c.v) * 0.28); c.ox += (-e.dz * o - c.ox) * k; c.oz += (e.dx * o - c.oz) * k
    const tx = e.a[0] + e.dx * c.s + c.ox + e.dx * 1.4, tz = e.a[1] + e.dz * c.s + c.oz + e.dz * 1.4, kk = 1 - Math.exp(-dt * Math.max(0.01, c.v) * 0.7); c.fx += (tx - c.fx) * kk; c.fz += (tz - c.fz) * kk
    let hx = c.fx - (c.x - c.dx * 1.3), hz = c.fz - (c.z - c.dz * 1.3); const hl = Math.hypot(hx, hz); if (hl > 0.1) { hx /= hl; hz /= hl; const nxp = c.fx - hx * 1.4, nzp = c.fz - hz * 1.4; c.dx = hx; c.dz = hz; c.x = nxp; c.z = nzp }
    c.spin -= c.v * dt / SPEC[c.k].R; const dp = Math.hypot(c.x - pp.x, c.z - pp.z); if (dp > 520 || (c.stuck > 25 && dp > 60)) spawn(c, pp.x, pp.z, 150, 420); setBasis(c)
  }

  // ---------- instance buffers
  const T = new THREE.Matrix4(), RZ = new THREE.Matrix4(), SC = new THREE.Vector3()
  let bn = 0, bs = 0
  const put = (c, d) => {
    const M = models[c.k]; if (!M) return; let l = d < NEAR ? 0 : d < MID ? 1 : 2; if (M.n[l] >= M.caps[l]) { if (l === 0) l = 1; if (M.n[l] >= M.caps[l]) return }
    const i = M.n[l]++, m = M.m[l]; m.setMatrixAt(i, c.mtx); c.col.toArray(m.instanceColor.array, i * 3); const a = m.geometry.attributes.aInst.array; a[i * 4] = c.pu; a[i * 4 + 1] = c.pv; a[i * 4 + 2] = c.on; a[i * 4 + 3] = c.dirt
    if (l === 0) {
      M.g?.setMatrixAt(i, c.mtx); const s = M.spec, wt = s.steel ? 1 : 0
      for (const [wx, wz] of s.wl) { if (wn[wt] >= 420) break; T.makeTranslation(wx, s.R, wz); if (wz < 0) T.multiply(RZ.makeRotationY(Math.PI)); T.multiply(RZ.makeRotationZ((wz < 0 ? -1 : 1) * (c.spin ?? c.pu * 9 + wx))); T.scale(SC.set(s.R, s.R, s.ww / 0.64)); T.premultiply(c.mtx); wheelM[wt].setMatrixAt(wn[wt]++, T) }
    }
    if (d < 170 && bn < 1400) { const s = M.spec; T.makeScale(s.L * 1.16, 1, s.W * 1.42); T.elements[13] = 0.035 - (c.lift ?? 0.02) * 0.2; T.premultiply(c.mtx); blob.setMatrixAt(bn++, T) }
  }
  const flush = (at, from, to, size) => { if (to <= from) return; at.addUpdateRange(from * size, (to - from) * size); at.needsUpdate = true }
  let lx = 1e9, lz = 1e9, prev = null
  const refresh = (pp, full) => {
    if (full) { for (const k in models) models[k].n = [0, 0, 0]; wn[0] = wn[1] = bn = 0; for (const c of cars) { const d = Math.hypot(c.x - pp.x, c.z - pp.z); if (d < FAR) put(c, d) } for (const k in models) models[k].s = [...models[k].n]; ws[0] = wn[0]; ws[1] = wn[1]; bs = bn } else { for (const k in models) models[k].n = [...models[k].s]; wn[0] = ws[0]; wn[1] = ws[1]; bn = bs }
    for (const c of movers) { const d = Math.hypot(c.x - pp.x, c.z - pp.z); if (d < FAR) put(c, d) }
    for (const k in models) { const M = models[k]; M.m.forEach((m, l) => { const f = full ? 0 : M.s[l], n = M.n[l]; m.count = n; m.visible = n > 0; flush(m.instanceMatrix, f, n, 16); flush(m.instanceColor, f, n, 3); flush(m.geometry.attributes.aInst, f, n, 4) }); if (M.g) { M.g.count = M.n[0]; M.g.visible = M.n[0] > 0; flush(M.g.instanceMatrix, full ? 0 : M.s[0], M.n[0], 16) } }
    wheelM.forEach((w, i) => { w.count = wn[i]; w.visible = wn[i] > 0; flush(w.instanceMatrix, full ? 0 : ws[i], wn[i], 16) }); blob.count = bn; flush(blob.instanceMatrix, full ? 0 : bs, bn, 16)
    const night = ctx.uniforms?.uNight?.value ?? 0; pool.visible = night > 0.05; poolMat.opacity = night * 0.5
    if (pool.visible) { let n = 0; for (const c of movers) { if (n >= 40) break; T.makeScale(15, 1, 7); T.setPosition(SPEC[c.k].L / 2 + 7.2, 0.07, 0); T.premultiply(c.mtx); pool.setMatrixAt(n++, T) } pool.count = n; pool.instanceMatrix.needsUpdate = true }
  }
  console.log('[stat] vehicles parked ' + cars.length + ' moving ' + movers.length + ' near tris ' + Object.entries(models).map(([k, m]) => k + ':' + m.m.map(q => q.geometry.index.count / 3 | 0).join('/')).join(' '))
  ctx.vehicles = { cars, movers }
  const update = (dt, pp) => {
    pp ??= ctx.camera.position; dt = Math.min(0.08, dt || 0)
    for (const c of movers) try { drive(c, dt, pp) } catch (e) { if (!prev) { prev = 1; console.error('vehicles drive ' + e.stack) } }
    const full = Math.hypot(pp.x - lx, pp.z - lz) > 3; if (full) { lx = pp.x; lz = pp.z }
    refresh(pp, full)
  }
  update(0, ctx.camera?.position ?? { x: 0, z: 0 })
  return { update }
}
