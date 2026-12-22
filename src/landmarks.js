// Landmarks: mosques, Belediye, Hükümet Konağı, Otogar
import * as THREE from 'three'
import { Kit, T, archPts, makeMats, sign, signNight, flag } from './landmarks_kit.js'
const PI = Math.PI, QIBLA = 64 * PI / 180, NEAR = 230
const hash = (x, z) => Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1

function obb(p) {
  let best = null
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.5) continue
    const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; let A = 1e9, B = -1e9, C = 1e9, D = -1e9
    for (const q of p) { const s = q[0] * u[0] + q[1] * u[1], t = -q[0] * u[1] + q[1] * u[0]; A = Math.min(A, s); B = Math.max(B, s); C = Math.min(C, t); D = Math.max(D, t) }
    const ar = (B - A) * (D - C)
    if (!best || ar < best.ar - 0.01) { const s = (A + B) / 2, t = (C + D) / 2; best = { ar, l: B - A, s: D - C, ang: Math.atan2(u[1], u[0]), x: s * u[0] - t * u[1], z: s * u[1] + t * u[0] } }
  }
  return best
}
const area = p => { let a = 0; p.forEach((v, i) => { const w = p[(i + 1) % p.length]; a += v[0] * w[1] - w[0] * v[1] }); return a / 2 }

export function create(ctx) {
  const list = (ctx.data.buildings || []).filter(b => b.lm === 1)
  for (const b of list) if (b.k === 'mosque') b.noCollide = true
  const H = ctx.H || (() => 0), roadD = (x, z) => { try { return ctx.roadDist ? ctx.roadDist(x, z).d : 99 } catch (e) { return 99 } }
  const free = (x, z, r) => { try { return ctx.isFree ? ctx.isFree(x, z, r) : true } catch (e) { return true } }
  const collide = o => { try { ctx.addCollider && ctx.addCollider(o) } catch (e) {} }
  const mats = makeMats(ctx), root = new THREE.Group(); root.name = 'landmarks'; ctx.scene.add(root)

  // local frame: +z = front (away from the qibla for mosques), +x = right
  function frame(cx, cz, fx, fz, y) {
    const th = Math.atan2(fx, fz), c = Math.cos(th), s = Math.sin(th)
    const F = { cx, cz, th, y, W: (x, z) => [cx + x * c + z * s, cz - x * s + z * c] }
    F.h = (x, z) => { const w = F.W(x, z); return H(w[0], w[1]) - y }
    F.col = (x0, z0, x1, z1) => collide({ poly: [F.W(x0, z0), F.W(x1, z0), F.W(x1, z1), F.W(x0, z1)] })
    F.colc = (x, z, r) => { const w = F.W(x, z); collide({ x: w[0], z: w[1], r }) }
    F.free = (x, z, r) => { const w = F.W(x, z); return free(w[0], w[1], r) }
    F.road = (x, z) => { const w = F.W(x, z); return roadD(w[0], w[1]) }
    return F
  }
  // paving draped on the terrain, clipped by scalar field f>0
  function drape(K, F, mat, x0, z0, x1, z1, st, dy, c, f) {
    const nx = Math.max(1, Math.ceil((x1 - x0) / st)), nz = Math.max(1, Math.ceil((z1 - z0) / st)), P = []
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz; P.push([x, F.h(x, z) + dy, z, f ? f(x, z) : 1]) }
    const pos = [], tri = (a, b, d) => {
      const v = [a, b, d], o = []
      for (let i = 0; i < 3; i++) { const p = v[i], q = v[(i + 1) % 3]; if (p[3] > 0) o.push(p); if ((p[3] > 0) !== (q[3] > 0)) { const t = p[3] / (p[3] - q[3]); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]) } }
      for (let i = 1; i + 1 < o.length; i++) pos.push(o[0][0], o[0][1], o[0][2], o[i][0], o[i][1], o[i][2], o[i + 1][0], o[i + 1][1], o[i + 1][2])
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = P[j * (nx + 1) + i], b = P[j * (nx + 1) + i + 1], d = P[(j + 1) * (nx + 1) + i], e = P[(j + 1) * (nx + 1) + i + 1]; tri(a, d, b); tri(b, d, e) }
    if (!pos.length) return
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); K.add(mat, g, c)
  }
  /* ---------- shared parts ---------- */
  function minaret(K, x, z, ht, r, o = {}) {
    const st = o.stone || 0xe6dcc6, base = Math.min(6.5, ht * 0.22), bw = r * 2.7, sh = ht * 0.62, y1 = base + 1.6
    K.box('ashlar', x, -2.5, z, bw + 0.3, 3.1, bw + 0.3, 0xbdb3a0); K.box('ashlar', x, 0.6, z, bw, base - 0.6, bw, st); K.box('ashlar', x, base, z, bw + 0.24, 0.2, bw + 0.24, 0xf0e9da)
    { const g = new THREE.CylinderGeometry(r * 1.12, bw * 0.7, 1.4, 8, 1); g.rotateY(PI / 8); const q = g.toNonIndexed(); q.computeVertexNormals(); K.add('ashlar', q, st, T(x, base + 0.9, z)) }
    K.cyl('ashlar', x, y1, z, r * 1.16, r * 1.16, 0.28, 20, 0xf3ecdd)
    // fluted shaft
    const flute = (y, r0, r1, h, mat, c, uvs) => { const g = new THREE.CylinderGeometry(r1, r0, h, 32, 1, true); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = i % 33; if (k % 2 && !o.brick) { p.setX(i, p.getX(i) * 0.93); p.setZ(i, p.getZ(i) * 0.93) } } const q = o.brick ? g : g.toNonIndexed(); if (!o.brick) q.computeVertexNormals(); K.add(mat, q, c, T(x, y + h / 2, z), uvs) }
    flute(y1 + 0.28, r, r * 0.93, sh - y1 - 0.28, 'ashlar', o.brick || st, o.brick ? [9, sh / 0.85] : [3, sh / 2.4])
    if (o.brick) for (const q of [0.2, 0.55, 0.92]) K.cyl('ashlar', x, y1 + (sh - y1) * q, z, r * 1.05, r * 1.05, 0.3, 24, 0xe8dcc0)
    // muqarnas corbel + balcony
    let yy = sh; const R = r * 1.85
    for (let i = 0; i < 5; i++) { const a = r * 0.97 + (R - r) * (i / 5) ** 1.3, b = r * 0.97 + (R - r) * ((i + 1) / 5) ** 1.3; const g = new THREE.CylinderGeometry(b, a, 0.24, 24, 1), p = g.attributes.position; for (let j = 0; j < p.count; j++) if (((j % 25) + i) % 2) { p.setX(j, p.getX(j) * 0.92); p.setZ(j, p.getZ(j) * 0.92) } const q = g.toNonIndexed(); q.computeVertexNormals(); K.add('ashlar', q, i % 2 ? 0xf2ebdc : 0xddd2bb, T(x, yy + 0.12, z)); yy += 0.24 }
    K.cyl('ashlar', x, yy, z, R + 0.05, R + 0.05, 0.16, 24, 0xf3ecdd); yy += 0.16
    for (let i = 0; i < 12; i++) { const a = i * PI / 6; K.box('ashlar', x + Math.sin(a) * R * 0.97, yy, z + Math.cos(a) * R * 0.97, 0.13, 1.08, 0.13, 0xf0e8d8, a); const am = a + PI / 12, L = 2 * R * 0.97 * Math.sin(PI / 12) - 0.12; for (let k = -2; k <= 2; k++) K.box('ashlar', x + Math.sin(am) * R * 0.94 + Math.cos(am) * k * L / 5, yy, z + Math.cos(am) * R * 0.94 - Math.sin(am) * k * L / 5, 0.05, 0.92, 0.05, 0xe3d8c2, am); K.box('ashlar', x + Math.sin(am) * R * 0.94, yy + 0.9, z + Math.cos(am) * R * 0.94, L + 0.1, 0.14, 0.12, 0xf0e8d8, am) }
    { const g = new THREE.TorusGeometry(R + 0.07, 0.035, 5, 28); g.rotateX(PI / 2); K.add('lamp', g, o.led || 0x9fffc0, T(x, yy - 0.05, z), [1, 1]) }
    const pet = ht * 0.16, r2 = r * 0.74
    K.box('wood', x, yy, z + r2 * 0.93, 0.7, 1.9, 0.16, 0x5b3b22)
    flute(yy, r2, r2 * 0.96, pet, 'ashlar', o.brick || st, o.brick ? [7, pet / 0.85] : [2, pet / 2.4])
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, g = new THREE.CylinderGeometry(0.24, 0.07, 0.42, 10, 1, true); g.rotateX(PI / 2); K.add('metal', g, 0xc9cccd, T(x + Math.sin(a) * (r2 + 0.35), yy + 2.1, z + Math.cos(a) * (r2 + 0.35), a)) }
    yy += pet; K.cyl('ashlar', x, yy, z, r2 * 1.08, r2 * 1.22, 0.3, 24, 0xf2ebdc); yy += 0.3
    { const g = new THREE.TorusGeometry(r2 * 1.24, 0.03, 5, 24); g.rotateX(PI / 2); K.add('lamp', g, o.led || 0x9fffc0, T(x, yy - 0.05, z), [1, 1]) }
    const ch = ht - yy; K.cyl('lead', x, yy, z, r2 * 1.32, 0.06, ch, 20, 0x8d959b, null, false, [16, 5]); K.crescent(x, yy + ch - 0.1, z, 1)
  }
  function minaretFar(K, x, z, ht, r, c = 0xe6dcc6) {
    const b = Math.min(6.5, ht * 0.22), sh = ht * 0.62, r2 = r * 0.74, y = sh + 1.36
    K.box('far', x, -2, z, r * 2.7, b + 2, r * 2.7, c); K.cyl('far', x, b, z, r * 1.05, r * 0.95, sh - b, 9, c, null, false, [1, 1]); K.cyl('far', x, sh, z, r, r * 1.85, 1.3, 9, 0xe2d8c4, null, false, [1, 1]); K.cyl('far', x, sh + 1.3, z, r * 1.85, r * 1.85, 1, 9, 0xeee6d6, null, false, [1, 1])
    K.cyl('far', x, y, z, r2, r2, ht * 0.16, 8, c, null, false, [1, 1]); K.cyl('far', x, y + ht * 0.16, z, r2 * 1.3, 0.04, ht - y - ht * 0.16, 9, 0x838b91, null, false, [1, 1])
  }
  function lampPost(K, x, y, z, h = 4.2) { K.cyl('metal', x, y, z, 0.09, 0.05, h, 8, 0x2a2f33); K.cyl('metal', x, y, z, 0.17, 0.12, 0.5, 8, 0x2a2f33); K.cyl('lamp', x, y + h, z, 0.13, 0.2, 0.42, 8, 0xfff0d0); K.cyl('metal', x, y + h + 0.42, z, 0.27, 0.03, 0.2, 8, 0x2a2f33) }
  function bench(K, x, y, z, ry) { const M = T(x, y, z, ry); for (const s of [-0.7, 0.7]) { K.box('metal', s, 0, 0, 0.06, 0.44, 0.45, 0x26292c, 0, M); K.box('metal', s, 0.44, -0.22, 0.06, 0.45, 0.05, 0x26292c, 0, M) } for (let i = 0; i < 4; i++) K.box('wood', 0, 0.44, -0.17 + i * 0.125, 1.8, 0.04, 0.1, 0x9a6638, 0, M); for (let i = 0; i < 3; i++) K.box('wood', 0, 0.56 + i * 0.13, -0.24, 1.8, 0.1, 0.035, 0x9a6638, 0, M) }
  function sadirvan(K, x, y, z, r = 1.7) {
    K.cyl('ashlar', x, y - 0.6, z, r + 0.9, r + 0.9, 0.72, 16, 0xcfc7b6); K.cyl('ashlar', x, y + 0.1, z, r * 0.62, r * 0.62, 1.15, 12, 0xeee9dd, null, true); K.cyl('ashlar', x, y + 1.25, z, r * 0.68, r * 0.68, 0.12, 12, 0xffffff, null, true)
    for (let i = 0; i < 8; i++) { const a = i * PI / 4 + PI / 8, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; K.cyl('paint', px, y, pz, 0.1, 0.09, 2.5, 10, 0xe9e4d8); K.box('paint', px, y + 2.42, pz, 0.3, 0.16, 0.3, 0xf4f0e6, a); const b = i * PI / 4; K.cyl('gold', x + Math.sin(b) * r * 0.66, y + 0.8, z + Math.cos(b) * r * 0.66, 0.03, 0.03, 0.12, 6, 0xffffff); K.cyl('wood', x + Math.sin(b) * r * 1.05, y + 0.1, z + Math.cos(b) * r * 1.05, 0.17, 0.17, 0.34, 10, 0x8a5a32) }
    K.cyl('wood', x, y + 2.55, z, r * 1.35, r * 1.35, 0.2, 8, 0x7a4c28, null, true); K.cyl('lead', x, y + 2.75, z, r * 1.42, 0.1, 1.15, 16, 0xb0aea7, null, false, [16, 2]); K.crescent(x, y + 3.8, z, 0.5)
  }
  const rectWalls = (w, d, cz = 0) => [[T(0, 0, cz + d / 2, 0), w], [T(w / 2, 0, cz, PI / 2), d], [T(0, 0, cz - d / 2, PI), w], [T(-w / 2, 0, cz, -PI / 2), d]]

  /* ---------- generic mosque ---------- */
  function mosque(b) {
    const o = obb(b.p), A = area(b.p), sd = hash(b.p[0][0], b.p[0][1])
    let best = 0, ba = -9; for (let i = 0; i < 4; i++) { const c = Math.cos(o.ang + i * PI / 2 - QIBLA); if (c > ba) { ba = c; best = i } }
    const q = o.ang + best * PI / 2, w = best % 2 ? o.s : o.l, D = best % 2 ? o.l : o.s // l is along ang
    const width = best % 2 ? o.l : o.s, depth = best % 2 ? o.s : o.l
    let y = -1e9; const F0 = frame(o.x, o.z, -Math.cos(q), -Math.sin(q), 0); y = F0.h(0, depth / 2 + 1); y = Math.max(y, (F0.h(0, 0) + F0.h(width / 2, 0) + F0.h(-width / 2, 0) + F0.h(0, -depth / 2)) / 4)
    const F = frame(o.x, o.z, -Math.cos(q), -Math.sin(q), y)
    const small = A < 150, pal = [0xe9dfc9, 0xe3d6bb, 0xeee8da, 0xdfd3c0, 0xe8d9c6][sd * 5 | 0], ab = [[0xd09a86, 0xf3ecdd], [0xc6bba8, 0xf3ecdd], [0xdcb893, 0xf6f0e2]][sd * 17 % 3 | 0]
    const pd = small ? Math.min(2.4, depth * 0.2) : Math.min(3.8, depth * 0.2), hd = depth - pd, hz = -pd / 2
    const hh = small ? 4.8 : Math.min(12, Math.max(6.2, width * 0.42)), R = Math.min(12, Math.min(width, hd) * 0.385)
    const mh = small ? 17 + sd * 3 : Math.min(38, 24 + A / 34 + sd * 3), mr = small ? 0.75 : 0.95 + A / 3000
    const mats2 = []; const zF = hz + hd / 2
    const side = F.road(width / 2 + 2.6, zF - 1.5) > 1 && F.free(width / 2 + 3.6, zF - 1.5, 0.8) ? 1 : -1
    const put = s => { const x = s * (width / 2 + mr * 1.3), z = zF - mr * 1.5; mats2.push([x, z]) }
    put(side); if (A > 420) put(-side)
    F.col(-width / 2, hz - hd / 2, width / 2, zF); for (const [x, z] of mats2) F.col(x - mr * 1.35, z - mr * 1.35, x + mr * 1.35, z + mr * 1.35)
    const nb = small ? 3 : Math.max(3, Math.round(width / 3.6) | 1), bw = width / nb, pz = depth / 2 - 0.3
    for (let i = 0; i <= nb; i++) F.colc(-width / 2 + 0.25 + (width - 0.5) * i / nb, pz, 0.26)
    let sad = null; for (const [x, z] of [[-side * (width / 2 + 3.6), depth / 2 + 1], [0, depth / 2 + 5.5], [side * (width / 2 + 1), depth / 2 + 5], [-side * (width / 2 + 4), 0]]) if (!sad && F.free(x, z, 3) && F.road(x, z) > 4) sad = [x, z]
    if (sad) F.colc(sad[0], sad[1], 1.9)
    const dome = !small && (A > 195 || sd > 0.5)
    const far = K => {
      K.box('far', 0, -2.5, hz, width, hh + 2.5, hd, pal); K.box('far', 0, -1, depth / 2 - pd / 2, width, 5.4, pd, 0xcfc4ae)
      if (dome) { K.cyl('far', 0, hh, hz, R * 1.12, R * 1.06, R * 0.42, 8, pal, null, true); K.dome('far', 0, hh + R * 0.42, hz, R, R * 0.86, 16, 0x8b9399) } else K.hip('far', 0, hh, hz, width + 1.2, hd + 1.2, Math.min(width, hd) * 0.24, 0xa4583c)
      for (const [x, z] of mats2) minaretFar(K, x, z, mh, mr)
    }
    const near = (K, grp) => {
      const inset = 0.35
      for (const [i, [M, L]] of rectWalls(width, hd, hz).entries()) {
        const n = Math.max(2, Math.round(L / 3.1)), st = L / n, ops = []
        for (let k = 0; k < n; k++) {
          const x = -L / 2 + st * (k + 0.5), door = i === 0 && Math.abs(x) < st * 0.51
          if (door && n % 2) continue; if (i === 0 && !(n % 2) && Math.abs(x) < 1.6) { ops.push({ x, y: hh * 0.66, w: 0.8, h: hh * 0.2, k: 0.7, glass: 'glass', ring: ab }); continue }
          ops.push({ x, y: 1.15, w: 1.15, h: Math.min(2.3, hh * 0.32), k: 0.5, glass: small ? 'gwin' : 'glass', ring: ab, grille: !small })
          if (hh > 5) ops.push({ x, y: hh * 0.62, w: 0.95, h: hh * 0.24, k: 0.7, glass: 'glass', ring: ab })
        }
        if (i === 0) ops.push({ x: 0, y: 0.02, w: 1.9, h: 3, k: 0.7, ring: ab, sill: 0 })
        K.wall(sd > 0.62 ? 'plaster' : 'ashlar', M, L, -2.5, hh, inset, ops, pal)
        for (const s of [-1, 1]) K.box('ashlar', s * (L / 2 - 0.25), -2.5, 0.03, 0.6, hh + 2.5, 0.14, 0xf0e8d6, 0, M)
        K.box('ashlar', 0, hh * 0.56, 0.02, L, 0.14, 0.12, 0xf0e8d6, 0, M)
      }
      K.box('ashlar', 0, -2.5, hz, width + 0.24, 3.2, hd + 0.24, 0xb9ae9a)
      K.box('ashlar', 0, hh - 0.35, hz, width + 0.3, 0.2, hd + 0.3, 0xf0e8d6); K.box('ashlar', 0, hh - 0.15, hz, width + 0.6, 0.25, hd + 0.6, 0xf5efe2)
      // carved timber door
      K.box('wood', 0, 0.02, zF - 0.28, 1.95, 3, 0.08, 0x6b4326); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { K.box('wood', s * 0.47, 0.25 + k * 0.8, zF - 0.22, 0.7, 0.68, 0.05, 0x7d5230); K.box('wood', s * 0.47, 0.42 + k * 0.8, zF - 0.18, 0.34, 0.34, 0.04, 0x5a371e, 0) } K.cyl('gold', 0.09, 1.2, zF - 0.15, 0.03, 0.03, 0.3, 6, 0xffffff)
      if (dome) {
        const dh = R * 0.42, wn = 16
        K.box('ashlar', 0, hh + 0.1, hz, Math.min(width, R * 2.5), 0.7, Math.min(hd, R * 2.5), pal); K.box('lead', 0, hh + 0.1, hz, width + 0.1, 0.12, hd + 0.1, 0xb0aea7)
        K.cyl('ashlar', 0, hh + 0.4, hz, R * 1.09, R * 1.06, dh, wn, pal, null, true); K.cyl('ashlar', 0, hh + 0.4 + dh, hz, R * 1.1, R * 1.13, 0.22, 32, 0xf5efe2)
        for (let i = 0; i < wn; i++) { const a = (i + 0.5) * PI * 2 / wn, M = T(Math.sin(a) * R * 1.065, 0, hz + Math.cos(a) * R * 1.065, a), W = Math.min(0.8, R * 0.18); const g = archPts(0, hh + 0.75, W, dh * 0.68, 0.6, 5); K.shape('glass', g.pts.map(p => [p[0], p[1]]), null, 0, 0xffffff, M, 0.02); K.ring(M, g, { x: 0, y: hh + 0.75, w: W, h: dh * 0.68 }, [0xf5efe2, 0xe6dcc6], 0.12, 0.08); K.box('ashlar', Math.sin(i * PI * 2 / wn) * R * 1.1, hh + 0.4, hz + Math.cos(i * PI * 2 / wn) * R * 1.1, 0.3, dh + 0.1, 0.3, 0xf0e8d6, i * PI * 2 / wn) }
        K.dome('lead', 0, hh + 0.6 + dh, hz, R * 1.03, R * 0.88, 48, 0xb3b0a8, [40, 5]); K.crescent(0, hh + 0.55 + dh + R * 0.88, hz, 1.25)
        const cr = Math.min((width - R * 1.7) / 2, R * 0.36), ex = width / 2 - cr - 0.3, ez = hd / 2 - cr - 0.3
        if (cr > 0.7) for (const sx of [-1, 1]) for (const sz of [-1, 1]) { K.cyl('ashlar', sx * ex, hh + 0.1, hz + sz * ez, cr * 1.08, cr * 1.08, 0.7, 8, pal, null, true); K.dome('lead', sx * ex, hh + 0.8, hz + sz * ez, cr, cr * 0.85, 20, 0xb3b0a8, [16, 3]); K.crescent(sx * ex, hh + 0.75 + cr * 0.85, hz + sz * ez, 0.55) }
        if (hd > R * 2.9) for (const s of [-1, 1]) K.dome('lead', 0, hh + 0.3, hz + s * R * 0.98, R * 0.72, R * 0.6, 28, 0xb3b0a8, [14, 4], s > 0 ? PI : 0, PI)
      } else { K.hip('tile', 0, hh + 0.1, hz, width + 1.3, hd + 1.3, Math.min(width, hd) * 0.25, 0xffffff, null, ['wood', 0x6a4429]) }
      // son cemaat yeri
      const cap = small ? 2.5 : 3, ar = (bw - 0.44) * 0.67, top = cap + ar + 0.45, arc = (M, L, n) => { const bb = L / n, P = [[-L / 2, cap]]; for (let i = 0; i < n; i++) P.push(...archPts(-L / 2 + bb * (i + 0.5), cap, bb - 0.44, (bb - 0.44) * 0.6708, 0.7, 7).arc); P.push([L / 2, cap], [L / 2, top], [-L / 2, top]); K.shape('ashlar', P, null, 0.4, 0xefe7d6, M, -0.2) }
      arc(T(0, 0, pz), width, nb); for (const s of [-1, 1]) arc(T(s * (width / 2 - 0.2), 0, depth / 2 - pd / 2, PI / 2), pd, 1)
      for (let i = 0; i <= nb; i++) { const x = -width / 2 + 0.25 + (width - 0.5) * i / nb; K.cyl('paint', x, -1, pz, 0.2, 0.17, cap + 0.75, 14, 0xe4e0d6); K.box('ashlar', x, 0, pz, 0.52, 0.22, 0.52, 0xd8cfbd); K.cyl('ashlar', x, cap - 0.35, pz, 0.18, 0.33, 0.28, 8, 0xf3ecdd, null, true); K.box('ashlar', x, cap - 0.08, pz, 0.6, 0.12, 0.56, 0xf7f1e4) }
      K.box('ashlar', 0, top, depth / 2 - pd / 2 + 0.05, width + 0.3, 0.22, pd + 0.4, 0xf5efe2); K.box('lead', 0, top + 0.22, depth / 2 - pd / 2, width + 0.1, 0.06, pd + 0.2, 0xb0aea7)
      if (top + 1 < hh + 1) for (let i = 0; i < nb; i++) { const r = Math.min(bw, pd) * 0.42; K.dome('lead', -width / 2 + bw * (i + 0.5), top + 0.25, depth / 2 - pd / 2, r, r * 0.72, 20, 0xb3b0a8, [14, 3]) }
      drape(K, F, 'pave', -width / 2 - 6, -depth / 2 - 3, width / 2 + 6, depth / 2 + 8, 1.5, 0.05, 0xd9d2c4, (x, z) => F.road(x, z) - 2.4)
      drape(K, F, 'carpet', -width / 2 + 0.6, zF + 0.2, width / 2 - 0.6, pz - 0.6, 1.2, 0.08, 0xffffff, (x) => Math.abs(x) - 1.3)
      for (const [x, z] of mats2) minaret(K, x, z, mh, mr, { stone: pal })
      if (sad) sadirvan(K, sad[0], F.h(sad[0], sad[1]), sad[1])
      for (const s of [-1, 1]) if (F.free(s * width * 0.35, depth / 2 + 3, 0.4) && F.road(s * width * 0.35, depth / 2 + 3) > 1) { lampPost(K, s * width * 0.35, F.h(s * width * 0.35, depth / 2 + 3), depth / 2 + 3); }
      if (b.n) { const s = sign(b.n.replace(/Camii?$/, 'Camii').toLocaleUpperCase('tr'), Math.min(4.2, width * 0.35), 0.5, { bg: '#1c5a3c', fg: '#f2d98a', font: 'Georgia, serif', glow: 0.5 }); s.position.set(0, cap + ar * 0.98 + 0.12, pz + 0.24); grp.add(s) }
    }
    return { F, near, far }
  }

  /* ---------- hero: Seyyid Harun Velî ---------- */
  function harun(b) {
    const o = obb(b.p); let q = o.ang; if (Math.cos(q - QIBLA) < 0) q += PI
    const w = o.s, d = o.l, t = 0.95, eh = 6.3, F0 = frame(o.x, o.z, -Math.cos(q), -Math.sin(q), 0), y = F0.h(0, d / 2 + 0.5), F = frame(o.x, o.z, -Math.cos(q), -Math.sin(q), y)
    const W = w / 2, Z = d / 2, hc = 0xf0e6d2, mx = W + 1.3, mz = Z - 3, TX = -(W + 3.7), T1 = Z - 7, T2 = Z - 16
    // colliders: walls with a doorway, columns, türbes, courtyard
    F.col(-W, -Z, W, -Z + t); F.col(-W, -Z, -W + t, Z); F.col(W - t, -Z, W, Z); F.col(-W, Z - t, -1.0, Z); F.col(1.0, Z - t, W, Z); F.col(-3, Z, -1.35, Z + 1.1); F.col(1.35, Z, 3, Z + 1.1)
    F.colc(mx, mz, 1.7); F.col(TX - 3.7, T1 - 3.7, TX + 3.7, T1 + 3.7); F.colc(TX, T2, 3.6)
    const cxs = [-6.3, -2.3, 2.3, 6.3], czs = [-9.6, -4.9, 0, 4.9, 9.6]; for (const x of cxs) for (const z of czs) F.colc(x, z, 0.26)
    F.col(3.7, -Z + t, 5, -Z + t + 4.6)
    const cz1 = Z + 10, cl = -W - 7.6, cr = W + 3; const walls = [[cl, cz1, -1.8, cz1], [1.8, cz1, cr, cz1], [cl, Z + 1, cl, cz1], [cr, Z - 1, cr, cz1]]
    for (const a of walls) F.col(Math.min(a[0], a[2]) - 0.2, Math.min(a[1], a[3]) - 0.2, Math.max(a[0], a[2]) + 0.2, Math.max(a[1], a[3]) + 0.2)
    const far = K => {
      K.box('far', 0, -2, 0, w, eh + 2, d, 0xb5a88f); K.hip('far', 0, eh, 0, w + 1.6, d + 1.6, 4.2, 0xa4583c); K.box('far', TX, -2, T1, 7.2, 7.6, 7.2, 0xb5a88f); K.dome('far', TX, 6.6, T1, 3.3, 3, 14, 0x8b9399)
      K.cyl('far', TX, -2, T2, 3.4, 3.4, 8.6, 8, 0xb5a88f, null, true); K.cyl('far', TX, 6.6, T2, 3.7, 0.05, 5.2, 8, 0x7d868c, null, true); minaretFar(K, mx, mz, 27, 1.45, 0xb08a68)
    }
    const near = (K, grp) => {
      const rg = [0xf0e6cf, 0xd6c3a0], inn = { mat: 'inner', t: 0.12, c: 0xf6f1e6 }
      rectWalls(w, d).forEach(([M, L], i) => {
        const ops = [], n = i % 2 ? 6 : 4, st = L / n
        for (let k = 0; k < n; k++) { const x = -L / 2 + st * (k + 0.5); if (i === 2 && Math.abs(x) < 3) ops.push({ x, y: 4.1, w: 0.7, h: 1.2, k: 0.6, glass: 'glass', ring: rg }); else { if (!(i === 0 && Math.abs(x) < 3.2)) ops.push({ x, y: 1.3, w: 0.95, h: 1.6, k: 0.5, glass: 'gwin', ring: rg, grille: 1 }); if (!(i === 0 && Math.abs(x) < 3.2)) ops.push({ x, y: 4.1, w: 0.7, h: 1.2, k: 0.6, glass: 'glass', ring: rg }) } }
        if (i === 0) ops.push({ x: 0, y: -0.6, w: 1.9, h: 3.5, k: 0.7, sill: 0 })
        K.wall('rubble', M, L, -2, eh, t - 0.12, ops, hc, inn)
        for (const s of [-1, 1]) for (let k = 0; k < 13; k++) K.box('ashlar', s * (L / 2 - (k % 2 ? 0.32 : 0.22)), -0.4 + k * 0.51, 0, k % 2 ? 0.68 : 0.48, 0.5, 0.1, 0xd8cbb0, 0, M)
      })
      // roof, eaves, ceiling
      K.hip('tile', 0, eh + 0.12, 0, w + 1.7, d + 1.7, 4.3, 0xffffff, null, ['wood', 0x6a4429]); { const g = new THREE.CylinderGeometry(0.14, 0.14, d - w, 6); g.rotateX(PI / 2); K.add('tile', g, 0xd8a890, T(0, eh + 4.42, 0), [1, 4]) }
      for (let i = 0; i < 20; i++) for (const s of [-1, 1]) K.box('wood', s * (W + 0.42), eh - 0.22, -Z + d * (i + 0.5) / 20, 0.8, 0.13, 0.13, 0x54331c); for (let i = 0; i < 14; i++) for (const s of [-1, 1]) K.box('wood', -W + w * (i + 0.5) / 14, eh - 0.22, s * (Z + 0.42), 0.13, 0.13, 0.8, 0x54331c)
      K.box('woodin', 0, eh - 0.35, 0, w - 1.8, 0.1, d - 1.8, 0xa87448); for (let i = 0; i < 40; i++) K.box('woodin', 0, eh - 0.55, -Z + 1.2 + (d - 2.4) * i / 39, w - 1.9, 0.2, 0.15, 0x7d5130)
      for (const x of cxs) { K.box('woodin', x, eh - 0.95, 0, 0.34, 0.4, d - 1.9, 0x5e3a20)
        for (const z of czs) { const fy = F.h(x, z); K.box('ashlar', x, fy - 0.3, z, 0.62, 0.55, 0.62, 0xcfc5b0); K.cyl('woodin', x, fy + 0.25, z, 0.2, 0.17, eh - 1.75 - fy, 12, 0x5a3820); K.cyl('woodin', x, eh - 1.6, z, 0.18, 0.36, 0.42, 8, 0x7a4d2a, null, true); K.cyl('gold', x, eh - 1.66, z, 0.21, 0.21, 0.06, 12, 0xffffff); K.box('woodin', x, eh - 1.18, z, 0.46, 0.24, 1.5, 0x6c4325); for (let k = 0; k < 4; k++) K.box('woodin', x + Math.sin(k * PI / 2) * 0.29, eh - 1.5, z + Math.cos(k * PI / 2) * 0.29, 0.14, 0.24, 0.08, 0x9a6638, k * PI / 2) } }
      drape(K, F, 'carpet', -W + 1, -Z + 1, W - 1, Z - 1, 1.4, 0.06, 0xffffff); drape(K, F, 'pave', -1, Z - 1, 1, Z + 1.2, 1, 0.07, 0xe8dcc4)
      // mihrab & minber & kürsü on the qibla wall
      const qz = -Z + t + 0.02, fy = F.h(0, qz + 1), MQ = T(0, fy, qz, 0), ma = archPts(0, 0, 1.5, 3.1, 0.7, 9)
      K.shape('inner', [[-1.5, 0], [1.5, 0], [1.5, 4.1], [-1.5, 4.1]], [archPts(0, 0.02, 1.5, 3.1, 0.7, 9).pts], 0.35, 0xdfe6e2, MQ); K.shape('inner', ma.pts, null, 0, 0x2f7f86, MQ, 0.03); for (let k = 0; k < 6; k++) { const a = archPts(0, 0, 1.44 - k * 0.2, 3.02 - k * 0.12, 0.7, 7); K.ring(MQ.clone().multiply(T(0, 0, 0.32 - k * 0.05)), a, { x: 0, y: 0, w: 1.44 - k * 0.2, h: 3 }, k % 2 ? [0xe5c66a, 0xe5c66a] : [0x2b6c8c, 0xeee9dc], 0.09, 0.02) } K.box('inner', 0, 4.1, 0.2, 3.3, 0.22, 0.5, 0xe5c66a, 0, MQ); K.box('inner', 0, 3.5, 0.33, 2.4, 0.42, 0.08, 0x1b4d5c, 0, MQ)
      const mb = T(4.35, F.h(4.35, qz + 2), qz, 0); for (let k = 0; k < 9; k++) K.box('woodin', 0, 0, 4.2 - k * 0.38, 1, 0.26 * (k + 1), 0.4, 0x6b4224, 0, mb); for (const s of [-1, 1]) { K.box('woodin', s * 0.52, 2.35, 0.5, 0.08, 2.4, 0.08, 0x54331c, 0, mb); K.box('woodin', s * 0.52, 2.35, 1.2, 0.08, 2.4, 0.08, 0x54331c, 0, mb); const g = new THREE.BoxGeometry(0.06, 0.9, 4); g.rotateX(0.6); K.add('woodin', g, 0x845430, mb.clone().multiply(T(s * 0.53, 1.95, 2.7))); K.box('woodin', s * 0.53, 0, 4.45, 0.12, 2.6, 0.12, 0x54331c, 0, mb) } K.box('woodin', 0, 2.6, 4.45, 1.2, 0.35, 0.12, 0x7a4d2a, 0, mb); K.cyl('woodin', 0, 4.4, 0.85, 0.75, 0.04, 1.3, 8, 0x6b4224, mb, true)
      // chandelier: two rings of lamps
      const cy = eh - 3.1; for (const [r, yy, n] of [[2, cy, 20], [1.15, cy + 0.55, 12]]) { const g = new THREE.TorusGeometry(r, 0.045, 6, 40); g.rotateX(PI / 2); K.add('metal', g, 0x8d7440, T(0, yy, 0), [1, 1]); for (let i = 0; i < n; i++) { const a = i * PI * 2 / n; K.cyl('lamp', Math.sin(a) * r, yy + 0.03, Math.cos(a) * r, 0.045, 0.075, 0.17, 7, 0xffe3ad) } for (let i = 0; i < 4; i++) { const a = i * PI / 2, L = Math.hypot(r, eh - 0.9 - yy), g2 = new THREE.CylinderGeometry(0.012, 0.012, L, 4); g2.rotateZ(Math.atan2(r, eh - 0.9 - yy)); K.add('metal', g2, 0x8d7440, T(Math.cos(a) * r / 2, (yy + eh - 0.9) / 2, -Math.sin(a) * r / 2, a), [1, 1]) } }
      ;['الله', 'محمد', 'أبو بكر', 'عمر', 'عثمان', 'علي'].forEach((s, i) => { const m = sign('', 1.5, 1.5, { fg: '#e6c465', bg: '#0000', glow: 0.35, draw: (g, w2, h2) => { g.clearRect(0, 0, w2, h2); g.fillStyle = '#0e3b2c'; g.beginPath(); g.arc(512, 512, 500, 0, 7); g.fill(); g.strokeStyle = '#d9b75a'; g.lineWidth = 34; g.beginPath(); g.arc(512, 512, 474, 0, 7); g.stroke(); g.fillStyle = '#f0d588'; g.font = '700 330px "Geeza Pro", "Al Nile", serif'; g.textAlign = 'center'; g.fillText(s, 512, 540) }, k: i }); m.material = m.material.clone(); grp.add(m) ; m.position.set(...(i < 2 ? [i ? -3.1 : 3.1, fy + 3.9, -Z + t + 0.06] : [i % 2 ? W - t - 0.06 : -W + t + 0.06, fy + 3.2, i < 4 ? -2.4 : 7.4])); if (i >= 2) m.rotation.y = i % 2 ? -PI / 2 : PI / 2; m.scale.setScalar(0.85); m.material.alphaTest = 0.4 })
      // portal with muqarnas niche
      const MP = T(0, 0, Z + 1.1); K.shape('ashlar', [[-3, -1.5], [3, -1.5], [3, 6.9], [-3, 6.9]], [archPts(0, -1.4, 2.7, 6.9, 0.7, 9).pts], 1.15, 0xe2d5ba, MP, -1.15); K.box('ashlar', 0, 6.9, 0.55 + Z, 6.4, 0.3, 1.5, 0xefe5d0); K.ring(MP, archPts(0, -1.4, 2.7, 6.9, 0.7, 9), { x: 0, y: -1.4, w: 2.7, h: 6.9 }, [0xb79f7c, 0xefe5d0], 0.3, 0.05)
      K.shape('ashlar', [[-1.4, 2.9], [1.4, 2.9], [1.4, 5.6], [-1.4, 5.6]], null, 0.12, 0xd6c8aa, T(0, 0, Z + 0.02)); for (let k = 0; k < 6; k++) { const n = 9 - k; for (let j = 0; j < n; j++) K.cyl('ashlar', (j - (n - 1) / 2) * 0.27, 3.75 + k * 0.27, Z + 0.24 + k * 0.1, 0.02, 0.15, 0.27, 6, k % 2 ? 0xf0e6d0 : 0xdccdae, null, true) } 
      { const s = sign('إنما يعمر مساجد الله', 2.3, 0.5, { bg: '#d9cba9', fg: '#5b4322', font: '"Geeza Pro", serif', glow: 0.2 }); s.position.set(0, 3.32, Z + 0.17); grp.add(s) }
      for (const s of [-1, 1]) { const M = T(s * 0.95, 0, Z - 0.75, s * 1.35 + (s < 0 ? 0 : 0)), dx = -s * 0.46; const y0 = F.h(0, Z); K.box('wood', dx, y0 + 0.08, 0, 0.92, 2.75, 0.09, 0x6b4326, 0, M); for (let k = 0; k < 4; k++) for (const f of [-1, 1]) { K.box('wood', dx, y0 + 0.25 + k * 0.65, f * 0.05, 0.7, 0.52, 0.03, 0x8a5a34, 0, M); K.box('wood', dx, y0 + 0.4 + k * 0.65, f * 0.075, 0.24, 0.24, 0.03, 0x5a371e, 0, M) } }
      minaret(K, mx, mz, 27, 1.45, { brick: 0xb98766, stone: 0xd9ccb0, led: 0xffe2a8 })
      // türbes
      K.box('rubble', TX, -2, T1, 7.2, 7.5, 7.2, hc); K.box('ashlar', TX, 5.4, T1, 7.6, 0.28, 7.6, 0xe2d5ba); K.cyl('ashlar', TX, 5.68, T1, 3.55, 3.5, 1.1, 8, 0xd8cbb0, null, true); K.cyl('ashlar', TX, 6.75, T1, 3.6, 3.65, 0.16, 32, 0xe9dec6); K.dome('lead', TX, 6.9, T1, 3.45, 3.1, 36, 0xaca9a1, [30, 5]); K.crescent(TX, 9.95, T1, 0.9)
      K.cyl('ashlar', TX, -2, T2, 3.6, 3.6, 2.6, 8, 0xc2b598, null, true); K.cyl('rubble', TX, 0.6, T2, 3.4, 3.4, 6, 8, hc, null, true); K.cyl('ashlar', TX, 6.4, T2, 3.55, 3.7, 0.35, 8, 0xe2d5ba, null, true); K.cyl('lead', TX, 6.75, T2, 3.85, 0.05, 5.4, 8, 0x8a9399, null, true, [4, 5]); K.crescent(TX, 12, T2, 0.9)
      const nook = (M, z) => { const a = archPts(0, 1.2, 0.9, 1.6, 0.6, 6); K.shape('gwin', a.pts, null, 0, 0xffffff, M, z + 0.03); K.ring(M, a, { x: 0, y: 1.2, w: 0.9, h: 1.6 }, rg, 0.22, z + 0.1); for (let k = 1; k < 5; k++) K.box('metal', -0.45 + k * 0.18, 1.2, z + 0.07, 0.025, 1.45, 0.025, 0x23262a, 0, M) }
      for (const a of [0, -PI / 2, PI]) for (const s of a === 0 ? [0] : [-1.7, 1.7]) nook(T(TX, 0, T1, a).multiply(T(s, 0, 0)), 3.6); for (let i = 0; i < 8; i++) if (i !== 2 && i !== 1) nook(T(TX, 0, T2, i * PI / 4 + PI / 8), 3.4 * Math.cos(PI / 8))
      // courtyard
      drape(K, F, 'pave', cl, Z - 0.2, cr, cz1 + 5, 1.5, 0.05, 0xd8cbb2, (x, z) => F.road(x, z) - 1.2); drape(K, F, 'pave', cl, -Z - 3, cr + 1, Z, 1.6, 0.045, 0xcfc4ac, (x, z) => Math.min(F.road(x, z) - 1.2, Math.max(Math.abs(x) - W + 0.5, Math.abs(z) - Z + 0.5)))
      for (const a of walls) { const L = Math.hypot(a[2] - a[0], a[3] - a[1]), n = Math.max(1, Math.round(L / 2.6)), ry = a[0] === a[2] ? PI / 2 : 0; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, x = a[0] + (a[2] - a[0]) * u, z = a[1] + (a[3] - a[1]) * u, yy = F.h(x, z), l = L / n, M = T(x, yy, z, ry); K.box('rubble', 0, -1, 0, l, 1.75, 0.4, hc, 0, M); K.box('ashlar', 0, 0.75, 0, l, 0.1, 0.5, 0xe2d5ba, 0, M); K.box('rubble', -l / 2, -1, 0, 0.5, 2.85, 0.5, hc, 0, M); K.box('ashlar', -l / 2, 1.85, 0, 0.62, 0.12, 0.62, 0xe2d5ba, 0, M); for (let k = 1; k < 16; k++) K.box('metal', -l / 2 + l * k / 16, 0.85, 0, 0.025, 0.95, 0.025, 0x1f2326, 0, M); K.box('metal', 0, 1.65, 0, l, 0.04, 0.04, 0x1f2326, 0, M); K.box('metal', 0, 0.95, 0, l, 0.04, 0.04, 0x1f2326, 0, M) } }
      for (const s of [-1, 1]) { const yy = F.h(s * 2, cz1); K.box('rubble', s * 2.05, yy - 1, cz1, 0.75, 3.7, 0.75, hc); K.box('ashlar', s * 2.05, yy + 2.7, cz1, 0.95, 0.18, 0.95, 0xe2d5ba) }
      sadirvan(K, 6.5, F.h(6.5, Z + 5.5), Z + 5.5, 1.6); for (const [x, z] of [[-3.4, Z + 3], [3.4, Z + 3], [-9, Z + 6]]) lampPost(K, x, F.h(x, z), z, 3.6); bench(K, -5.5, F.h(-5.5, Z + 1.2), Z + 1.2, 0); bench(K, -8, F.h(-8, Z + 1.2), Z + 1.2, 0)
      const bx = 4.6, bz = cz1 + 0.9, by = F.h(bx, bz); for (const s of [-1, 1]) K.box('metal', bx + s * 1.05, by, bz, 0.08, 2.3, 0.08, 0x4a2f1a); K.box('wood', bx, by + 0.95, bz, 2.2, 1.35, 0.07, 0x6b4326)
      const bs = sign(['SEYYİD HARUN VELİ', 'CAMİİ VE KÜLLİYESİ', '1310'], 2.02, 1.18, { bg: '#5a3517', fg: '#f3e6c4', font: 'Georgia, serif', size: 0.62, glow: 0.3 }); bs.position.set(bx, by + 1.63, bz + 0.05); grp.add(bs)
    }
    F.colc(6.5, Z + 5.5, 1.9)
    return { F, near, far }
  }

  /* ---------- modern polygon building ---------- */
  function poly(K, F, b, o) { // facade grid in local coordinates; b.p world → local
    const c = Math.cos(F.th), s = Math.sin(F.th), loc = b.p.map(([x, z]) => { const dx = x - F.cx, dz = z - F.cz; return [dx * c - dz * s, dx * s + dz * c] }), h = o.gh + (o.f - 1) * o.fh, n = loc.length
    if (o.far) { const g = new THREE.ExtrudeGeometry(new THREE.Shape(loc.map(p => new THREE.Vector2(p[0], -p[1]))), { depth: h + 2.8, bevelEnabled: false }); g.rotateX(-PI / 2); K.add('far', g, o.c, T(0, -2, 0)); return { h, loc } }
    const slab = (y, d, grow, mat, col) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(loc.map(p => new THREE.Vector2(p[0] * grow, -p[1] * grow))), { depth: d, bevelEnabled: false }); g.rotateX(-PI / 2); K.add(mat, g, col, T(0, y, 0)) }
    slab(-2, h + 2, 1, 'ashlar', o.c2); slab(h, 0.35, 1.02, 'ashlar', o.c); slab(h + 0.35, 0.5, 1.0, 'ashlar', o.c2)
    for (let i = 0; i < n; i++) {
      const a = loc[i], e = loc[(i + 1) % n], L = Math.hypot(e[0] - a[0], e[1] - a[1]); if (L < 1) continue
      const nx = (e[1] - a[1]) / L, nz = -(e[0] - a[0]) / L, M = T((a[0] + e[0]) / 2, 0, (a[1] + e[1]) / 2, Math.atan2(nx, nz)), bays = Math.max(1, Math.round(L / o.bay)), bw = L / bays
      for (let k = 0; k <= bays; k++) K.box('ashlar', -L / 2 + bw * k, -2, 0.16, k % bays ? 0.55 : 0.9, h + 2, 0.42, o.c, 0, M)
      for (let f = 0; f <= o.f; f++) { const y = f ? o.gh + (f - 1) * o.fh : 0; if (f === 0) K.box('ashlar', 0, -2, 0.12, L, 2.4, 0.34, 0x8f8a80, 0, M); else K.box('ashlar', 0, y - 0.55, 0.08, L, f === o.f ? 0.55 : 1.15, 0.28, f === o.f ? o.c : o.c3 || o.c, 0, M)
        if (f < o.f) { const y0 = f ? y + 0.6 : 0.4, y1 = (f ? y + o.fh : o.gh) - 0.55; for (let k = 0; k < bays; k++) { const x = -L / 2 + bw * (k + 0.5), g = new THREE.PlaneGeometry(bw - 0.5, y1 - y0); K.add('gwin', g, 0xffffff, M.clone().multiply(T(x, (y0 + y1) / 2, 0.03)), [2, 1]) } } }
    }
    return { h, loc }
  }
  const flags = []
  function flagPole(K, grp, x, y, z, h, w = 2.4) { K.cyl('metal', x, y, z, 0.07, 0.045, h, 8, 0xdfe2e4); K.cyl('gold', x, y + h, z, 0.09, 0.02, 0.14, 8, 0xffffff); const f = flag(ctx, w); f.position.set(x + 0.05, y + h - w / 3 - 0.1, z); grp.add(f) }
  function entrance(K, w, h, zf, c) { // portico: canopy on columns, glass doors, steps
    K.box('ashlar', 0, h, zf + 1.6, w, 0.6, 3.6, c); K.box('ashlar', 0, h + 0.6, zf + 1.6, w + 0.3, 0.14, 3.9, 0xf4efe4); for (const x of [-w / 2 + 0.5, -w / 6, w / 6, w / 2 - 0.5]) { K.cyl('ashlar', x, -0.4, zf + 2.9, 0.3, 0.27, h + 0.4, 18, 0xf1ece0); K.box('ashlar', x, h - 0.2, zf + 2.9, 0.8, 0.2, 0.8, 0xf4efe4) }
    for (let i = 0; i < 3; i++) K.box('ashlar', 0, -0.5, zf + 2.3 - i * 0.35, w + 1.4 - i * 0.5, 0.52 + i * 0.09, 4.2 - i * 0.7, 0xc9c4b8); K.box('metal', 0, 0, zf + 0.35, 4.4, 2.9, 0.12, 0x3a4046); for (let i = 0; i < 4; i++) { const g = new THREE.PlaneGeometry(0.98, 2.6); K.add('gwin', g, 0xffffff, T(-1.6 + i * 1.07, 1.45, zf + 0.43), [0.4, 1]) }
  }
  function belediye(b) {
    const a = b.p[5], e = b.p[6], L = Math.hypot(e[0] - a[0], e[1] - a[1]), fx = (e[1] - a[1]) / L, fz = -(e[0] - a[0]) / L, cx = (a[0] + e[0]) / 2, cz = (a[1] + e[1]) / 2
    const F = frame(cx, cz, fx, fz, H(cx + fx * 2, cz + fz * 2)), O = { gh: 4.6, fh: 3.7, f: 4, bay: 3.4, c: 0xe9e3d6, c2: 0xd8d0c0, c3: 0xc9b799 }
    const sx = -L / 2 - 15, find = (x, z, r) => { for (let i = 0; i < 60; i++) { const q = i * 2.4, R = i * 0.35, X = x + Math.cos(q) * R, Z = z + Math.sin(q) * R; if (F.free(X, Z, r) && F.road(X, Z) > r + 2) return [X, Z] } return null }
    const mon = find(sx + 2, -8, 3), fo = find(sx - 9, -2, 4), clk = find(sx + 6, 4, 1.6)
    if (mon) F.colc(mon[0], mon[1], 2.3); if (fo) F.colc(fo[0], fo[1], 4.1); if (clk) F.colc(clk[0], clk[1], 1.2)
    const cols = [-3.8, -1.45, 1.45, 3.8]; for (const x of cols) F.colc(x, 2.9, 0.35)
    const spots = []; for (let i = 0; i < 16; i++) { const x = sx - 14 + (i % 8) * 4.6, z = i < 8 ? -14 : 5; if (F.free(x, z, 0.9) && F.road(x, z) > 2.8) spots.push([x, z, i]) }
    const far = K => { poly(K, F, b, { ...O, far: 1 }); if (clk) { K.box('far', clk[0], -1, clk[1], 1.6, 11, 1.6, 0xd8ccb4); K.cyl('far', clk[0], 10, clk[1], 1.3, 0.05, 2, 4, 0x7d868c, null, true) } }
    const near = (K, grp) => {
      const { h } = poly(K, F, b, O); entrance(K, 9, 4, 0, O.c)
      const s = sign('SEYDİŞEHİR BELEDİYESİ', 17, 1.5, { fg: '#b3202c', weight: 900, size: 0.86, glow: 0.9 }); s.position.set(0, h + 1.35, 0.3); grp.add(s); K.box('metal', 0, h + 0.75, 0.2, 17, 0.06, 0.06, 0x555a5e); const s2 = sign('T.C. SEYDİŞEHİR BELEDİYE BAŞKANLIĞI', 7.6, 0.42, { fg: '#2b3036', glow: 0.1 }); s2.position.set(0, 4.3, 3.42); grp.add(s2)
      for (const x of [-7.5, 7.5]) flagPole(K, grp, x, F.h(x, 4.6), 4.6, 9)
      drape(K, F, 'pave', sx - 34, -26, L / 2 + 12, 16, 1.4, 0.05, 0xd6d0c6, (x, z) => Math.min(F.road(x, z) - 2.6, 40 - Math.hypot(x + 12, z + 4) * 0.95))
      if (fo) { const [x, z] = fo, y = F.h(x, z); K.cyl('ashlar', x, y - 0.5, z, 4, 4, 1.05, 28, 0xdcd4c4); K.cyl('water', x, y + 0.5, z, 3.7, 3.7, 0.08, 28, 0x5a8fa0); K.cyl('ashlar', x, y, z, 0.35, 0.25, 1.7, 12, 0xeee8da); K.lathe('ashlar', [[0.2, 0], [0.9, 0.25], [1.4, 0.55], [1.45, 0.62], [1.2, 0.5]], x, y + 1.4, z, 20, 0xeee8da); for (let i = 0; i < 12; i++) { const q = i * PI / 6, P = []; for (let k = 0; k < 8; k++) { const u = k / 7; P.push(new THREE.Vector3(x + Math.sin(q) * (3.3 - 2.6 * u), y + 0.55 + 5.2 * u * (1.2 - u), z + Math.cos(q) * (3.3 - 2.6 * u))) } K.add('water', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 14, 0.022, 5), 0xf2fafc, null, [1, 1]) } K.cyl('water', x, y + 2, z, 0.1, 0.02, 1.7, 7, 0xeaf6fa) }
      if (mon) { const [x, z] = mon, y = F.h(x, z), M = T(x, y, z); K.box('ashlar', 0, -0.5, 0, 4.4, 0.72, 4.4, 0xbdb6a8, 0, M); K.box('ashlar', 0, 0.2, 0, 3.4, 0.2, 3.4, 0xcfc8ba, 0, M); K.box('paint', 0, 0.4, 0, 1.9, 2.3, 1.9, 0xe9e6df, 0, M); K.box('paint', 0, 2.7, 0, 2.2, 0.18, 2.2, 0xf4f2ec, 0, M)
        const B = 0x6b4a2c, by = 2.88; for (const s of [-1, 1]) { K.cyl('bronze', s * 0.17, by + 0.08, s * 0.06, 0.12, 0.15, 1.05, 10, B, M); K.box('bronze', s * 0.17, by, s * 0.06 + 0.08, 0.2, 0.11, 0.42, B, 0, M); const g = new THREE.CapsuleGeometry(0.095, 0.62, 4, 10); g.rotateZ(s * 0.14); K.add('bronze', g, B, M.clone().multiply(T(s * 0.41, by + 1.52, 0.02))) }
        K.lathe('bronze', [[0.37, 0], [0.35, 0.3], [0.29, 0.62], [0.33, 1], [0.35, 1.2], [0.24, 1.33], [0.11, 1.38], [0.1, 1.5]], 0, by + 0.62, 0, 16, B, false, null, M); { const g = new THREE.SphereGeometry(0.17, 16, 12); g.scale(0.88, 1.2, 1); K.add('bronze', g, B, M.clone().multiply(T(0, by + 2.26, 0.02))) }
        const p = sign(['YURTTA SULH', 'CİHANDA SULH', 'K. ATATÜRK'], 1.6, 0.9, { bg: '#e6e3db', fg: '#7a5a20', font: 'Georgia, serif', size: 0.6, glow: 0.1 }); p.position.set(x, y + 1.6, z + 0.96); grp.add(p) }
      if (clk) { const [x, z] = clk, y = F.h(x, z); K.box('ashlar', x, y - 0.5, z, 2.2, 1.3, 2.2, 0xbdb09a); K.box('ashlar', x, y + 0.8, z, 1.5, 7.2, 1.5, 0xe6dcc6); K.box('ashlar', x, y + 8, z, 1.9, 0.25, 1.9, 0xf3ecdd); K.box('ashlar', x, y + 8.25, z, 1.6, 1.8, 1.6, 0xe6dcc6); K.box('ashlar', x, y + 10.05, z, 2, 0.2, 2, 0xf3ecdd); K.hip('lead', x, y + 10.25, z, 2.1, 2.1, 1.8, 0x8a9399); K.crescent(x, y + 11.95, z, 0.4)
        for (let i = 0; i < 4; i++) { const m = sign('', 1.3, 1.3, { bg: '#f7f4ea', glow: 1, draw: (g, W, Hh) => { g.strokeStyle = '#222'; g.lineWidth = 40; g.beginPath(); g.arc(512, 512, 480, 0, 7); g.stroke(); g.fillStyle = '#222'; g.font = '700 120px Georgia'; for (let q = 1; q < 13; q++) g.fillText(q, 512 + Math.sin(q * PI / 6) * 380, 512 - Math.cos(q * PI / 6) * 380); g.lineWidth = 34; g.beginPath(); g.moveTo(512, 512); g.lineTo(690, 400); g.stroke(); g.lineWidth = 20; g.beginPath(); g.moveTo(512, 512); g.lineTo(512, 170); g.stroke() } }); m.position.set(x + Math.sin(i * PI / 2) * 0.82, y + 9.15, z + Math.cos(i * PI / 2) * 0.82); m.rotation.y = i * PI / 2; grp.add(m) } }
      for (const [x, z, i] of spots) i % 2 ? lampPost(K, x, F.h(x, z), z, 4.4) : bench(K, x, F.h(x, z), z, z > 0 ? PI : 0)
    }
    return { F, near, far }
  }
  function hukumet(b) {
    const a = b.p[2], e = b.p[3], L = Math.hypot(e[0] - a[0], e[1] - a[1]), fx = (e[1] - a[1]) / L, fz = -(e[0] - a[0]) / L, cx = (a[0] + e[0]) / 2, cz = (a[1] + e[1]) / 2, F = frame(cx, cz, fx, fz, H(cx + fx * 2, cz + fz * 2)), O = { gh: 4.4, fh: 3.5, f: 5, bay: 2.9, c: 0xeae2d0, c2: 0xd9cfba, c3: 0xb98e72 }
    for (const x of [-4.5, -5 / 3, 5 / 3, 4.5]) F.colc(x, 2.9, 0.35)
    return { F, far: K => { const { h } = poly(K, F, b, { ...O, far: 1 }); K.hip('far', 0, h + 0.8, -11.5, 21, 24, 3.4, 0xa4583c) }, near: (K, grp) => {
      const { h } = poly(K, F, b, O); entrance(K, 10, 4.2, 0, O.c); K.hip('tile', 0, h + 0.85, -11.5, L + 2, 25, 3.6, 0xffffff, null, ['wood', 0x6a4429])
      K.box('ashlar', 0, 4.8, 0.45, 6.4, h - 4.4, 0.5, 0xf1eadb); for (let f = 1; f < 5; f++) for (const x of [-1.9, 0, 1.9]) K.add('gwin', new THREE.PlaneGeometry(1.5, 2.1), 0xffffff, T(x, 4.4 + (f - 1) * 3.5 + 2, 0.72), [1, 1])
      const s = sign(['T.C. SEYDİŞEHİR KAYMAKAMLIĞI', 'HÜKÜMET KONAĞI'], 9.4, 1.35, { bg: '#7b1820', fg: '#f6e3a8', size: 0.66, glow: 0.7 }); K.box('paint', 0, 7.02, 0.84, 9.5, 1.45, 0.18, 0x5e1218); s.position.set(0, 7.75, 0.95); grp.add(s); const s2 = sign('HÜKÜMET KONAĞI', 7, 0.44, { fg: '#3a2f22', glow: 0.1 }); s2.position.set(0, 4.5, 3.42); grp.add(s2)
      flagPole(K, grp, -7.6, F.h(-7.6, 5), 5, 11, 3); flagPole(K, grp, 7.6, F.h(7.6, 5), 5, 11, 3); drape(K, F, 'pave', -20, -26, 20, 20, 1.5, 0.05, 0xd2ccc0, (x, z) => F.road(x, z) - 2.6)
      for (const x of [-11, 11]) if (F.free(x, 6, 1)) { bench(K, x, F.h(x, 6), 6, 0); lampPost(K, x + 1.8, F.h(x + 1.8, 6), 6) }
    } }
  }
  function coach(K, x, y, z, ry, c, c2) {
    const M = T(x, y, z, ry), L = 12.4, w = 2.5; K.box('paint', 0, 0.38, 0, w, 1.25, L, c, 0, M); K.box('gwin', 0, 1.63, 0, w - 0.04, 1.3, L - 0.1, 0x3c454c, 0, M); K.box('paint', 0, 2.93, 0, w, 0.5, L, c, 0, M); K.box('paint', 0, 3.43, -1.5, 1.8, 0.2, 3.4, 0xe6e8e9, 0, M); K.box('paint', 0, 0.8, 0, w + 0.02, 0.28, L + 0.02, c2, 0, M); K.box('paint', 0, 0.3, 0, w - 0.2, 0.3, L - 0.6, 0x202326, 0, M)
    for (const s of [-1, 1]) { for (const zz of [L / 2 - 2.6, -L / 2 + 3.2, -L / 2 + 1.9]) { const g = new THREE.CylinderGeometry(0.5, 0.5, 0.32, 18); g.rotateZ(PI / 2); K.add('paint', g, 0x17181a, M.clone().multiply(T(s * 1.12, 0.5, zz)), [1, 1]); const g2 = new THREE.CylinderGeometry(0.27, 0.27, 0.34, 12); g2.rotateZ(PI / 2); K.add('metal', g2, 0xc8ccce, M.clone().multiply(T(s * 1.125, 0.5, zz)), [1, 1]) } for (let i = 1; i < 7; i++) K.box('paint', s * (w / 2 - 0.01), 1.63, -L / 2 + i * L / 7, 0.03, 1.3, 0.09, 0x15181a, 0, M); K.box('lamp', s * 0.95, 0.75, L / 2 + 0.01, 0.42, 0.18, 0.04, 0xfff6e0, 0, M); K.box('paint', s * 1.42, 2.2, L / 2 + 0.15, 0.2, 0.5, 0.12, 0x17181a, 0, M) }
    K.box('paint', 0, 0.42, L / 2 + 0.02, 0.6, 0.14, 0.03, 0xf5f5f5, 0, M)
  }
  function otogar(b) {
    let best = null
    for (let i = 0; i < 4; i++) { const a = b.p[i], e = b.p[(i + 1) % 4], L = Math.hypot(e[0] - a[0], e[1] - a[1]), fx = (e[1] - a[1]) / L, fz = -(e[0] - a[0]) / L, cx = (a[0] + e[0]) / 2, cz = (a[1] + e[1]) / 2, F = frame(cx, cz, fx, fz, H(cx + fx * 3, cz + fz * 3)); let n = 0; for (let x = -16; x <= 16; x += 4) for (let z = 3; z <= 21; z += 3) if (F.free(x, z, 1)) n++; if (!best || n > best.n) best = { n, F, L } }
    const { F, L } = best, O = { gh: 4.6, fh: 3.4, f: 2, bay: 3.2, c: 0xeceae4, c2: 0xd5d1c8, c3: 0x2f5f94 }, xs = [], bus = []
    for (let x = -15; x <= 15; x += 6) if (F.free(x, 6.2, 0.4)) { xs.push(x); F.colc(x, 6.2, 0.3) }
    const cc = [[0xf3f4f5, 0x1f5fa8], [0xb3202c, 0xf5f5f5], [0xf6f6f4, 0xe08a1c]]
    for (const z of [15.6, 17.5, 20, 23, 26]) for (let x = -24; x <= 24 && bus.length < 3; x += 1) if (bus.every(q => Math.abs(q[0] - x) > 3.9) && [-5.4, -1.8, 1.8, 5.4].every(q => F.free(x, z + q, 1.4))) { bus.push([x, ...cc[bus.length], z]); F.col(x - 1.3, z - 6.3, x + 1.3, z + 6.3) }
    return { F, far: K => { poly(K, F, b, { ...O, far: 1 }); K.box('far', 0, 4.7, 6, 34, 0.7, 9, 0xe6e6e2) }, near: (K, grp) => {
      const { h } = poly(K, F, b, O); K.box('paint', 0, 4.75, 6, 34, 0.25, 9.4, 0xf1f1ee); K.box('paint', 0, 4.65, 10.75, 34.2, 0.75, 0.14, 0x1f5fa8); K.box('paint', 0, 4.65, 1.25, 34.2, 0.75, 0.14, 0x1f5fa8); for (const s of [-1, 1]) K.box('paint', s * 17.05, 4.65, 6, 0.14, 0.75, 9.6, 0x1f5fa8)
      for (const x of xs) { K.cyl('paint', x, F.h(x, 6.2) - 0.3, 6.2, 0.2, 0.2, 5.4, 14, 0xdfe2e2); K.cyl('paint', x, 3.9, 6.2, 0.2, 0.7, 0.85, 14, 0xdfe2e2) } for (let i = 0; i < 9; i++) for (const z of [3.5, 8.6]) K.box('lamp', -15 + i * 3.75, 4.7, z, 1.3, 0.05, 0.16, 0xf4f8ff)
      drape(K, F, 'brickpave', -18, 0.2, 18, 7.8, 1.5, 0.12, 0xcfc9be, (x, z) => F.road(x, z) - 0.3); for (let i = 0; i < 6; i++) { const x = -15 + i * 6; if (F.free(x, 7.9, 0.2)) K.box('paint', x, F.h(x, 7.9) - 0.1, 7.9, 6, 0.26, 0.2, i % 2 ? 0xe9c12f : 0xe6e6e2) }
      const s = sign('SEYDİŞEHİR OTOGARI', 13, 1.35, { fg: '#d01f2a', weight: 900, size: 0.86, glow: 1 }); s.position.set(0, h + 1.1, 0.4); grp.add(s); const s2 = sign('SEYDİŞEHİR OTOGARI', 8, 0.6, { fg: '#ffffff', glow: 0.8 }); s2.position.set(0, 5.03, 10.84); grp.add(s2)
      xs.forEach((x, i) => { const p = sign('PERON ' + (i + 1), 1.5, 0.42, { bg: '#12386b', glow: 0.8 }); p.position.set(x, 3.6, 6.45); grp.add(p) }); for (const x of [-12, -6, 0, 6, 12]) bench(K, x, F.h(x, 3.2) + 0.12, 3.2, 0)
      for (const [x, c, c2, z] of bus) coach(K, x, F.h(x, z), z, PI, c, c2)
    } }
  }

  /* ---------- registry, LOD ---------- */
  const items = [], mgr = { pending: true }; if (Array.isArray(ctx.managers)) ctx.managers.push(mgr)
  for (const b of list) try {
    const n = b.n || ''; const it = b.k === 'mosque' ? (n.includes('Harun') ? harun(b) : mosque(b)) : n.includes('Belediye') ? belediye(b) : n.includes('Hükümet') ? hukumet(b) : n.includes('Otogar') ? otogar(b) : null
    if (!it) continue; it.n = n; const K = new Kit(); it.far(K); it.fg = K.far(); items.push(it)
  } catch (e) { b.noCollide = false; console.error('landmark ' + (b.n || b.id) + ' ' + (e.stack || e)) }
  const vc = items.reduce((s, i) => s + i.fg.attributes.position.count, 0), farM = new THREE.BatchedMesh(items.length, vc, 0, mats.far); farM.name = 'landmarks_far'; farM.receiveShadow = false; farM.castShadow = false
  for (const it of items) { it.mtx = T(it.F.cx, it.F.y, it.F.cz, it.F.th); it.id = farM.addInstance(farM.addGeometry(it.fg)); farM.setMatrixAt(it.id, it.mtx); it.fg.dispose(); it.fg = null }
  root.add(farM)
  function buildNear(it) {
    it.tried = true
    try { const K = new Kit(), extra = new THREE.Group(); it.near(K, extra); const g = K.build(mats); for (const c of [...extra.children]) g.add(c); g.applyMatrix4(it.mtx); g.name = 'lm ' + it.n; g.updateMatrixWorld(true); root.add(g); it.g = g } catch (e) { console.error('landmark near ' + it.n + ' ' + (e.stack || e)) }
  }
  function update(dt, pos) {
    if (!pos) return
    const n = ctx.uniforms.uNight.value; mats.update(n); signNight(n)
    let todo = null, td = NEAR, left = 0
    for (const it of items) { const d = Math.hypot(pos.x - it.F.cx, pos.z - it.F.cz); if (!it.tried && d < NEAR) { left++; if (d < td) { td = d; todo = it } } const vis = !!it.g && d < NEAR + 25; if (it.g) it.g.visible = vis; if (it.fv !== !vis) { it.fv = !vis; farM.setVisibleAt(it.id, !vis) } }
    mgr.pending = left > 1
    if (todo) { const t0 = performance.now(); buildNear(todo); if (performance.now() - t0 > 60) console.log('[stat] lm near ' + todo.n + ' ' + Math.round(performance.now() - t0) + 'ms'); if (todo.g) { todo.fv = false; farM.setVisibleAt(todo.id, false) } }
  }
  return { update, items }
}
