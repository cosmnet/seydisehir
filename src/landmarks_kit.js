// geometry kit for landmarks: collects geometry per material key, merges once
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const V = (x, y, z) => new THREE.Vector3(x, y, z)
export const T = (x = 0, y = 0, z = 0, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)
const SC = { ashlar: 2.4, rubble: 2.6, tile: 2.2, pave: 2.4, brickpave: 2, wood: 1.6, carpet: 1.4, lead: 1.2, paint: 2, plaster: 3, inner: 3, woodin: 1.6, stoneplain: 2.4 }
const _c = new THREE.Color()

export function archPts(cx, y0, w, h, k = 0.7, n = 8) {
  if (!k) return { pts: [[cx - w / 2, y0], [cx - w / 2, y0 + h], [cx + w / 2, y0 + h], [cx + w / 2, y0]], arc: null, sp: y0 + h }
  const r = k * w, rise = Math.sqrt(Math.max(0, r * r - (r - w / 2) ** 2)), sp = y0 + h - rise
  const a1 = Math.acos((r - w / 2) / r), arc = []
  for (let i = 0; i <= n; i++) { const a = a1 * i / n; arc.push([cx - w / 2 + r - r * Math.cos(a), sp + r * Math.sin(a)]) }
  for (let i = n - 1; i >= 0; i--) { const a = a1 * i / n; arc.push([cx + w / 2 - r + r * Math.cos(a), sp + r * Math.sin(a)]) }
  return { pts: [[cx - w / 2, y0], ...arc, [cx + w / 2, y0]], arc, sp }
}

export class Kit {
  constructor() { this.b = {}; this.tris = 0 }
  add(mat, geo, color = 0xffffff, m = null, uvs = null) {
    let g = geo.index ? geo.toNonIndexed() : geo
    if (m) g.applyMatrix4(m)
    if (!g.attributes.normal) g.computeVertexNormals()
    const p = g.attributes.position, n = p.count
    _c.set(color)
    const col = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b }
    const uv = new Float32Array(n * 2), ou = g.attributes.uv
    if (uvs) { for (let i = 0; i < n; i++) { uv[i * 2] = ou.getX(i) * uvs[0]; uv[i * 2 + 1] = ou.getY(i) * uvs[1] } } else {
      const s = SC[mat] || 2, a = V(), b = V(), c = V()
      for (let i = 0; i + 2 < n; i += 3) {
        a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2)
        const N = b.clone().sub(a).cross(c.clone().sub(a)); const l = N.length() || 1; N.divideScalar(l)
        const hl = Math.hypot(N.x, N.z)
        const q = [a, b, c]
        for (let j = 0; j < 3; j++) {
          const v = q[j]
          if (hl < 0.3) { uv[(i + j) * 2] = v.x / s; uv[(i + j) * 2 + 1] = v.z / s } else { uv[(i + j) * 2] = (v.x * N.z - v.z * N.x) / hl / s; uv[(i + j) * 2 + 1] = v.y / hl / s }
        }
      }
    }
    const o = new THREE.BufferGeometry()
    o.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.array), 3))
    o.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(g.attributes.normal.array), 3))
    o.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); o.setAttribute('color', new THREE.BufferAttribute(col, 3))
    ;(this.b[mat] ||= []).push(o); this.tris += n / 3
  }
  // x,y,z = bottom centre
  box(mat, x, y, z, w, h, d, c, ry = 0, M = null) {
    const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); const m = T(x, y, z, ry); if (M) m.premultiply(M); this.add(mat, g, c, m)
  }
  cyl(mat, x, y, z, r0, r1, h, seg, c, M = null, flat = false, uvs = null) {
    let g = new THREE.CylinderGeometry(r1, r0, h, seg, 1, false); g.translate(0, h / 2, 0)
    if (flat) { g = g.toNonIndexed(); g.computeVertexNormals() }
    const m = T(x, y, z); if (M) m.premultiply(M)
    this.add(mat, g, c, m, uvs || (flat ? null : [Math.max(1, Math.round(6.28 * r0 / 2.4)), h / 2.4]))
  }
  dome(mat, x, y, z, r, h, seg, c, uvs = [20, 3], phi0 = 0, phi = Math.PI * 2, M = null) {
    const g = new THREE.SphereGeometry(r, seg, Math.max(5, seg >> 2), phi0, phi, 0, Math.PI / 2); g.scale(1, h / r, 1); const n = g.attributes.normal
    for (let i = 0; i < n.count; i++) { const v = V(n.getX(i), n.getY(i), n.getZ(i)).normalize(); n.setXYZ(i, v.x, v.y, v.z) }
    const m = T(x, y, z); if (M) m.premultiply(M); this.add(mat, g, c, m, uvs)
  }
  lathe(mat, prof, x, y, z, seg, c, flat = false, uvs = null, M = null) {
    let g = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), seg)
    if (flat) { g = g.toNonIndexed(); g.computeVertexNormals() }
    const m = T(x, y, z); if (M) m.premultiply(M); this.add(mat, g, c, m, uvs || [Math.max(1, seg >> 2), 1])
  }
  quads(mat, qs, c, M = null, uvs = null) {
    const p = [], u = []
    for (const [a, b, d, e] of qs) { p.push(...a, ...b, ...d, ...a, ...d, ...e); u.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.computeVertexNormals()
    this.add(mat, g, c, M, uvs)
  }
  shape(mat, pts, holes, depth, c, M, z0 = 0) { // extruded, front face at z0+depth
    const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])))
    for (const h of holes || []) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1]))))
    const g = depth ? new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, steps: 1 }) : new THREE.ShapeGeometry(s)
    g.translate(0, 0, z0); this.add(mat, g, c, M)
  }
  // wall with true recessed openings; outer face z=0, thickness t inwards.
  // ops: {x,y,w,h,k arch factor, glass key|null, ring [c1,c2]|null, grille}
  wall(mat, M, L, y0, y1, t, ops, c, inner = null) {
    const outer = [[-L / 2, y0], [L / 2, y0], [L / 2, y1], [-L / 2, y1]], A = ops.map(o => archPts(o.x, o.y, o.w, o.h, o.k ?? 0.7, o.n || 7))
    // openings on the floor become notches: keep as holes, starting a hair above y0
    this.shape(mat, outer, A.map(a => a.pts), t, c, M, -t)
    if (inner) this.shape(inner.mat, [[-L / 2 + t, y0], [L / 2 - t, y0], [L / 2 - t, y1], [-L / 2 + t, y1]], A.map(a => a.pts), inner.t, inner.c, M, -t - inner.t)
    ops.forEach((o, i) => {
      if (o.glass) {
        const g = new THREE.ShapeGeometry(new THREE.Shape(A[i].pts.map(p => new THREE.Vector2(p[0], p[1])))), u = g.attributes.uv
        for (let j = 0; j < u.count; j++) u.setXY(j, (u.getX(j) - o.x + o.w / 2) / o.w, (u.getY(j) - o.y) / o.h)
        g.translate(0, 0, -t * 0.75); this.add(o.glass, g, o.gc || 0xffffff, M, [1, 1])
      }
      if (o.ring) this.ring(M, A[i], o, o.ring)
      if (o.sill !== 0) this.box('ashlar', o.x, o.y - 0.14, 0.04, o.w + 0.35, 0.14, 0.2, o.sc || 0xe9e2d2, 0, M)
      if (o.grille) { for (let q = 1; q < 5; q++) this.box('metal', o.x - o.w / 2 + o.w * q / 5, o.y, -0.06, 0.025, o.h, 0.025, 0x23262a, 0, M); for (let q = 1; q < 6; q++) this.box('metal', o.x, o.y + o.h * q / 6, -0.06, o.w, 0.025, 0.03, 0x23262a, 0, M) }
    })
  }
  ring(M, A, o, cols, th = 0.24, z = 0.05) {
    const y0 = o.y; let line = A.arc ? A.arc : [[o.x - o.w / 2, y0 + o.h], [o.x + o.w / 2, y0 + o.h]]
    const cx = o.x, cy = A.arc ? A.sp : y0 + o.h - o.w
    const out = p => { const dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy) || 1; return [p[0] + dx / l * th, p[1] + dy / l * th] }
    const Q = [[], []]
    const seg = (a, b, ob, oa, k) => Q[k % 2].push([[a[0], a[1], z], [b[0], b[1], z], [ob[0], ob[1], z], [oa[0], oa[1], z]], [[oa[0], oa[1], z], [ob[0], ob[1], z], [ob[0], ob[1], 0], [oa[0], oa[1], 0]], [[a[0], a[1], -0.05], [b[0], b[1], -0.05], [b[0], b[1], z], [a[0], a[1], z]])
    if (A.arc) for (let i = 0; i + 1 < line.length; i++) seg(line[i], line[i + 1], out(line[i + 1]), out(line[i]), i)
    else this.box('ashlar', o.x, y0 + o.h, 0.02, o.w + 0.4, 0.24, 0.12, cols[0], 0, M)
    this.quads('ashlar', Q[0], cols[0], M); if (Q[1].length) this.quads('ashlar', Q[1], cols[1], M)
    for (const s of [-1, 1]) this.box('ashlar', o.x + s * (o.w / 2 + 0.08), y0, 0.015, 0.16, A.sp - y0, 0.1, cols[0], 0, M)
  }
  hip(mat, x, y, z, w, d, h, c, M = null, under = null) { // hipped roof
    const long = d >= w, a = w / 2, b = d / 2, r = Math.max(0, long ? b - a : a - b)
    const R0 = long ? [0, h, -r] : [-r, h, 0], R1 = long ? [0, h, r] : [r, h, 0]
    const A = [-a, 0, -b], B = [a, 0, -b], C = [a, 0, b], D = [-a, 0, b], tri = []
    const q = (a, b, c, d) => tri.push(...a, ...b, ...c, ...a, ...c, ...d), t = (a, b, c) => tri.push(...a, ...b, ...c)
    if (long) { q(C, B, R0, R1); q(A, D, R1, R0); t(B, A, R0); t(D, C, R1) } else { q(D, C, R1, R0); q(B, A, R0, R1); t(A, D, R0); t(C, B, R1) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3)); g.computeVertexNormals()
    const m = T(x, y, z); if (M) m.premultiply(M); this.add(mat, g, c, m)
    if (under) this.box(under[0], x, y - 0.18, z, w, 0.18, d, under[1], 0, M)
  }
  crescent(x, y, z, s, ry = 0) { // alem
    this.cyl('gold', x, y, z, 0.05 * s, 0.03 * s, 1.5 * s, 6, 0xffffff)
    ;[[0.2, 0.15], [0.55, 0.22], [0.92, 0.13]].forEach(([h, r]) => { const g = new THREE.SphereGeometry(r * s, 10, 8); g.scale(1, 0.75, 1); this.add('gold', g, 0xffffff, T(x, y + h * s, z), [1, 1]) })
    const g = new THREE.TorusGeometry(0.27 * s, 0.055 * s, 6, 18, Math.PI * 1.55); g.rotateZ(Math.PI / 2 + Math.PI * 0.225); this.add('gold', g, 0xffffff, T(x, y + 1.72 * s, z, ry), [1, 1])
  }
  build(mats, shadow = true) {
    const grp = new THREE.Group()
    for (const k in this.b) {
      const g = mergeGeometries(this.b[k], false); if (!g) continue
      const m = new THREE.Mesh(g, mats[k] || mats.paint); m.name = 'lm_' + k
      m.castShadow = shadow && !['glass', 'pave', 'brickpave', 'carpet', 'lamp', 'gwin', 'water'].includes(k); m.receiveShadow = k !== 'lamp'; m.matrixAutoUpdate = false; grp.add(m)
    }
    this.b = {}; return grp
  }
  far() { const g = mergeGeometries([].concat(...Object.values(this.b)), false); return g }
}

/* ---------- textures & materials ---------- */
function cv(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c }
function ct(c, srgb = true, rep = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t }
export function makeMats(ctx) {
  const r = (ctx.rng || (s => { let a = s; return () => (a = (a * 16807 + 11) % 2147483647) / 2147483647 }))(77)
  const blocks = (bump) => cv(1024, 1024, (g, W, H) => {
    g.fillStyle = bump ? '#333' : '#aaa294'; g.fillRect(0, 0, W, H); const R = 6, rh = H / R
    for (let j = 0; j < R; j++) { let x = (j % 2) * -85; while (x < W) { const w = 150 + ((j * 53 + x * 7) % 60 + 60) % 60, l = bump ? 200 : 226 + ((j * 31 + (x | 0) * 13) % 24 + 24) % 24 - 6; g.fillStyle = bump ? `rgb(${l},${l},${l})` : `rgb(${l},${l - 4},${l - 12})`; g.fillRect(x + 2, j * rh + 2, w - 4, rh - 4); if (x + w > W) g.fillRect(x + 2 - W, j * rh + 2, w - 4, rh - 4); x += w } }
    for (let i = 0; i < 9000; i++) { const a = r() * 0.10; g.fillStyle = r() < 0.6 ? `rgba(70,55,35,${a})` : `rgba(255,255,255,${a})`; g.fillRect(r() * W, r() * H, 1 + r() * 4, 1 + r() * 3) }
    if (!bump) for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H, q = 40 + r() * 120, gr = g.createRadialGradient(x, y, 0, x, y, q); gr.addColorStop(0, 'rgba(90,75,50,.10)'); gr.addColorStop(1, 'rgba(90,75,50,0)'); g.fillStyle = gr; g.fillRect(x - q, y - q, 2 * q, 2 * q) }
  })
  const lead = cv(256, 256, (g, W, H) => { g.fillStyle = '#d6d8da'; g.fillRect(0, 0, W, H); for (let i = 0; i < 1600; i++) { const a = r() * 0.12; g.fillStyle = r() < 0.5 ? `rgba(40,45,50,${a})` : `rgba(255,255,255,${a})`; g.fillRect(r() * W, r() * H, 2 + r() * 8, 8 + r() * 30) } g.fillStyle = '#7c8084'; g.fillRect(0, 0, 14, H); g.fillStyle = '#f2f4f5'; g.fillRect(14, 0, 7, H); g.fillStyle = 'rgba(60,64,68,.6)'; g.fillRect(0, 0, W, 6) })
  const wood = cv(512, 512, (g, W, H) => { g.fillStyle = '#c9a27a'; g.fillRect(0, 0, W, H); for (let i = 0; i < 700; i++) { const x = r() * W; g.strokeStyle = `rgba(60,30,10,${r() * 0.25})`; g.lineWidth = 0.6 + r() * 2; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + r() * 14 - 7, H * 0.3, x + r() * 14 - 7, H * 0.6, x, H); g.stroke() } g.strokeStyle = 'rgba(30,14,4,.75)'; g.lineWidth = 4; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, H); g.stroke() } })
  const carpet = cv(512, 512, (g, W, H) => { g.fillStyle = '#1f5c3a'; g.fillRect(0, 0, W, H); for (let i = 0; i < 14000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,20,8' : '120,190,130'},${r() * 0.22})`; g.fillRect(r() * W, r() * H, 2, 2) } g.strokeStyle = '#d9b75a'; g.lineWidth = 7; g.strokeRect(30, 26, W - 60, H - 52); g.lineWidth = 3; g.strokeRect(48, 44, W - 96, H - 88); g.fillStyle = '#7f2430'; g.beginPath(); g.moveTo(90, H - 70); g.lineTo(90, 210); g.quadraticCurveTo(110, 120, 256, 74); g.quadraticCurveTo(402, 120, 422, 210); g.lineTo(422, H - 70); g.fill(); g.strokeStyle = '#e6cf8a'; g.lineWidth = 5; g.stroke(); g.fillStyle = '#e6cf8a'; for (let i = 0; i < 8; i++) { g.save(); g.translate(256, 290); g.rotate(i * Math.PI / 4); g.beginPath(); g.ellipse(0, -38, 11, 28, 0, 0, 7); g.fill(); g.restore() } })
  const revzen = cv(256, 512, (g, W, H) => { g.fillStyle = '#e9e4d6'; g.fillRect(0, 0, W, H); const C = ['#1d4e8a', '#a3262b', '#2c7a4b', '#d49a24', '#4d86b8', '#ece6d0']; const s = 42; for (let j = -1; j < 14; j++) for (let i = -1; i < 7; i++) { const x = i * s + (j % 2 ? s / 2 : 0) + 10, y = j * s * 0.88; g.fillStyle = C[((i * 5 + j * 3) % 6 + 6) % 6]; g.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; g.lineTo(x + Math.cos(a) * s * 0.46, y + Math.sin(a) * s * 0.46) } g.fill() } g.strokeStyle = '#d8d2c2'; g.lineWidth = 16; g.strokeRect(0, 0, W, H) })
  const gwin = cv(256, 256, (g, W, H) => { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#66808f'); q.addColorStop(1, '#33454f'); g.fillStyle = q; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(225,225,215,.35)'; g.fillRect(14, 14, 100, 90); g.fillStyle = '#e8eaea'; g.fillRect(0, 0, W, 10); g.fillRect(0, H - 10, W, 10); g.fillRect(0, 0, 10, H); g.fillRect(W - 10, 0, 10, H); g.fillRect(122, 0, 12, H) })
  const tx = n => { try { const t = ctx.tex(n); return { map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap } } catch (e) { return {} } }
  const S = o => new THREE.MeshStandardMaterial({ vertexColors: true, ...o })
  const warm = new THREE.Color(1, 0.78, 0.48)
  const inside = (m) => { m.onBeforeCompile = s => { s.uniforms.uNightL = ctx.uniforms.uNight; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNightL;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb*mix(vec3(.36,.325,.27),vec3(.62,.45,.26),uNightL);') }; m.customProgramCacheKey = () => 'lm_inside'; m.envMapIntensity = 0.55; return m }
  const wt = ct(wood)
  const M = {
    ashlar: S({ map: ct(blocks(false)), bumpMap: ct(blocks(true), false), bumpScale: 1.2, roughness: 0.88 }),
    rubble: S({ ...tx('stone'), roughness: 1, color: new THREE.Color(2.5, 2.3, 1.95) }), tile: S({ ...tx('roof'), roughness: 1 }), plaster: S({ ...tx('plaster'), roughness: 1 }),
    pave: S({ ...tx('pave'), roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), brickpave: S({ ...tx('brickpave'), roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    paint: S({ roughness: 0.62 }), metal: S({ roughness: 0.42, metalness: 0.55 }), lead: S({ map: ct(lead), roughness: 0.66, metalness: 0.1, envMapIntensity: 0.65 }),
    wood: S({ map: wt, roughness: 0.6 }), gold: S({ color: 0xe0ae3c, roughness: 0.28, metalness: 0.95 }), bronze: S({ roughness: 0.42, metalness: 0.75 }),
    glass: S({ side: THREE.DoubleSide, map: ct(revzen, true, false), roughness: 0.22, metalness: 0.1, emissive: warm, emissiveMap: ct(revzen, true, false), emissiveIntensity: 0 }),
    gwin: S({ side: THREE.DoubleSide, map: ct(gwin), roughness: 0.08, metalness: 0.35, emissive: warm, emissiveMap: ct(gwin), emissiveIntensity: 0 }),
    lamp: new THREE.MeshBasicMaterial({ vertexColors: true }), water: S({ roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.62 }),
    inner: inside(S({ ...tx('plaster'), roughness: 1, side: THREE.DoubleSide })), woodin: inside(S({ map: wt, roughness: 0.55 })), carpet: inside(S({ map: ct(carpet), roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })),
    far: S({ roughness: 0.8 }),
  }
  M.update = n => { M.glass.emissiveIntensity = n * 1.7; M.gwin.emissiveIntensity = n * 0.75; M.lamp.color.setScalar(0.75 + n * 2.6) }
  return M
}
const signCache = new Map()
export function sign(text, w, h, o = {}) { // canvas text plane, returns Mesh facing +z
  const lines = Array.isArray(text) ? text : [text], key = lines.join('|') + w + h + (o.bg || '') + (o.fg || '') + (o.k ?? '')
  let mat = signCache.get(key)
  if (!mat) {
    const W = 1024, H = Math.max(32, Math.round(1024 * h / w)), c = cv(W, H, g => {
      if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, W, H) }
      g.textAlign = 'center'; g.textBaseline = 'middle'; const lh = H / lines.length
      lines.forEach((t, i) => { let s = lh * (o.size || 0.72); g.font = `${o.weight || 700} ${s}px ${o.font || 'Arial, Helvetica, sans-serif'}`; const m = g.measureText(t).width; if (m > W * 0.95) { s *= W * 0.95 / m; g.font = `${o.weight || 700} ${s}px ${o.font || 'Arial, Helvetica, sans-serif'}` } if (o.sh) { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillText(t, W / 2 + 4, lh * (i + 0.53) + 4) } g.fillStyle = o.fg || '#fff'; g.fillText(t, W / 2, lh * (i + 0.53)) })
      o.draw && o.draw(g, W, H)
    })
    const t = ct(c, true, false); mat = new THREE.MeshStandardMaterial({ map: t, transparent: !o.bg, alphaTest: o.bg ? 0 : 0.35, roughness: 0.5, metalness: o.metal || 0, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0 }); mat.userData.lmSign = o.glow ?? 0.6; signCache.set(key, mat)
  }
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat)
}
export const signNight = n => signCache.forEach(m => { m.emissiveIntensity = m.userData.lmSign * n })
let flagMat
export function flag(ctx, w = 2.4) {
  if (!flagMat) {
    const c = cv(384, 256, (g, W, H) => { g.fillStyle = '#e30a17'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 128, 64, 0, 7); g.fill(); g.fillStyle = '#e30a17'; g.beginPath(); g.arc(144, 128, 51, 0, 7); g.fill(); g.fillStyle = '#fff'; g.save(); g.translate(206, 128); g.rotate(-Math.PI / 2); g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - 0, R = i % 2 ? 12.5 : 32; g.lineTo(Math.sin(a) * R, Math.cos(a) * R * -1) } g.fill(); g.restore() })
    flagMat = new THREE.MeshStandardMaterial({ map: ct(c, true, false), side: THREE.DoubleSide, roughness: 0.8 })
    flagMat.onBeforeCompile = s => { s.uniforms.uT = ctx.uniforms.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n float fk=uv.x; transformed.z+=sin(uv.x*7.-uT*5.+uv.y*1.5)*.16*fk; transformed.y-=fk*fk*.28;') }
    flagMat.customProgramCacheKey = () => 'lm_flag'
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 1.5, 14, 4), flagMat); m.geometry.translate(w / 2, 0, 0); return m
}
