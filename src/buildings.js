import * as THREE from 'three'
import { facadeMaterial, detailMaterial, farMaterial } from './buildings_mat.js'
import { Arr, store, release, index, sphere, makeStream, bench } from './buildings_stream.js'
import { createNight } from './buildings_night.js'

const L = h => { const c = new THREE.Color(h), l = c.r * .3 + c.g * .59 + c.b * .11, k = .7; return [l + (c.r - l) * k, l + (c.g - l) * k, l + (c.b - l) * k] } // slightly desaturated: sun-faded paint
const APT = [ // wall, accent, parapet
  ['#e6dac0', '#7a4a38', '#d9c7a4'], ['#d8b9a0', '#6b3a34', '#e6d6c2'], ['#c9a19b', '#6b3034', '#6b3034'], ['#c9c8c4', '#4a4d52', '#dedcd6'],
  ['#e8e5dc', '#7c2f36', '#e8e5dc'], ['#dcb963', '#a5603a', '#eadfc4'], ['#e2c9a6', '#a8583a', '#a8583a'], ['#b9bbb8', '#c06a34', '#c06a34'],
  ['#dccfb9', '#5b4a42', '#cbb795'], ['#d99f86', '#efe4d2', '#efe4d2'], ['#cfd3cc', '#6e8a80', '#e6e7e1'], ['#e9ddc9', '#c8963e', '#dcae58'],
  ['#c4b49c', '#54403a', '#e4dac8'], ['#e4e2de', '#3f4349', '#3f4349'], ['#dfc6b6', '#8d5348', '#f0e6da']]
const HOUSE = ['#e4dac6', '#d9cdb2', '#d6c3a5', '#e6e2d8', '#cfc9bc', '#d8b79a', '#c7d0c4', '#c9d3d8', '#e2cf9e', '#d3a98f', '#dcd3c6', '#bdb5a6', '#e0c7b5'].map(L)
const SPECIAL = [[-2, 51, '#c9a09b', '#6a2e33', '#6a2e33'], [0, 71, '#c9a09b', '#6a2e33', '#6a2e33'], [50, -16, '#ece0c4', '#e6d3a6', '#dfae37'], [57, -38, '#e9e7e2', '#3b3e44', '#6f2431'],
  [57, -59, '#dcc9ab', '#8a4b36', '#ece2cf'], [57, -80, '#d5a58f', '#6d3b36', '#e9dccb'], [-34, -59, '#b7b9b8', '#54585d', '#d6d6d2'], [-35, -42, '#dfd0b2', '#84543f', '#cdb68e'],
  [-37, -25, '#bfc0be', '#c66a33', '#c66a33'], [-35, -7, '#e0bd62', '#b9823a', '#efe3c6'], [-36, 10, '#e3d8c6', '#7a4038', '#cdbba0'], [-35, -79, '#d9b7a2', '#6b3a34', '#eadfce'],
  [-18, 93, '#e6dcc6', '#7c4a3a', '#d8c6a4'], [8, 92, '#c8c9c6', '#4b4f55', '#e2e1dc'], [62, 35, '#e4d3b5', '#a4553a', '#a4553a'], [70, 59, '#cfcfca', '#54585e', '#e4e3de'], [72, 16, '#d8a892', '#6d3238', '#ecdfce'], [63, 83, '#e2c582', '#9a5f3b', '#efe5cd']]
const hs = (a, b = 0) => { let t = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0; t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296 }
const RED = [L('#9c6249'), L('#8d5541'), L('#a6735a'), L('#7f5546')], BRN = [L('#4a3128'), L('#54382c'), L('#3e3432'), L('#5a4a42')], GREY = L('#6d6e70')

// ---------- geometry writers
const F3 = [3, Float32Array], F4 = [4, Float32Array], N8 = [4, Int8Array], C8 = [4, Uint8Array], q8 = v => Math.sqrt(v < 0 ? 0 : v > 1 ? 1 : v) * 255 // colours: 8 bit, gamma 2
class Buf {
  constructor(spec, key) { this.spec = spec; this.key = key; this.s = store(key, () => { const o = { i: new Arr(Uint32Array, 60000) }; for (const k in spec) o[k] = new Arr(spec[k][1], spec[k][0] * 20000); return o }); this.a = this.s; this.i = this.s.i; this.n = 0 }
  mesh(mat) {
    if (!this.n) { release(this.key, this.s); return null }
    const g = new THREE.BufferGeometry(), sp = this.spec
    for (const k in sp) g.setAttribute(k, new THREE.BufferAttribute(this.a[k].out(), sp[k][0], sp[k][1] !== Float32Array))
    g.setIndex(index(this.i, this.n)); sphere(g); release(this.key, this.s)
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.userData.sh = 1; m.matrixAutoUpdate = false; return m
  }
}
const flip = (a, b, c, n) => { // true when a,b,c winds against n
  const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = c[0] - a[0], y2 = c[1] - a[1], z2 = c[2] - a[2]
  return (y1 * z2 - z1 * y2) * n[0] + (z1 * x2 - x1 * z2) * n[1] + (x1 * y2 - y1 * x2) * n[2] < 0
}
const nrm = (a, b, c) => { const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = c[0] - a[0], y2 = c[1] - a[1], z2 = c[2] - a[2]; const n = [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2]; const l = Math.hypot(...n) || 1; return [n[0] / l, n[1] / l, n[2] / l] }
class Wall extends Buf {
  constructor() { super({ position: F3, normal: N8, aB: F4, aI: F4, aC: C8, aA: C8, aS: [1, Float32Array] }, 'wall'); this.fin = 0; this.cls = 0 }
  poly(pts, n, uvs, bw, ty, gnd, gh, sd, h, c, acc, s) {
    const A = this.a, b = this.n
    for (let k = 0; k < pts.length; k++) {
      A.position.push(pts[k][0], pts[k][1], pts[k][2]); A.normal.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); A.aB.push(uvs[k][0], uvs[k][1], bw, ty); A.aI.push(gnd, gh, sd, h)
      A.aC.push(q8(c[0]), q8(c[1]), q8(c[2]), this.fin); A.aA.push(q8(acc[0]), q8(acc[1]), q8(acc[2]), this.cls); A.aS.push(s)
    }
    const f = flip(pts[0], pts[1], pts[2], n)
    for (let k = 1; k < pts.length - 1; k++) f ? this.i.push(b, b + k + 1, b + k) : this.i.push(b, b + k, b + k + 1)
    this.n += pts.length
  }
  up(pts, uvs, ty, c) { let n = nrm(pts[0], pts[1], pts[2]); if (n[1] < 0) n = [-n[0], -n[1], -n[2]]; this.poly(pts, n, uvs, 1, ty, 0, 3, 0, 1, c, c, 0) }
}
class Det extends Buf {
  constructor() { super({ position: F3, normal: N8, aC: C8, aK: F4, aR: C8 }, 'det'); this.gy = 0 }
  quad(p, n, c, rough = .85, metal = 0, kind = 0, uv = null, s = 0) {
    const A = this.a, b = this.n
    for (let k = 0; k < p.length; k++) {
      A.position.push(p[k][0], p[k][1], p[k][2]); A.normal.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); A.aC.push(q8(c[0]), q8(c[1]), q8(c[2]), 255)
      uv ? A.aK.push(uv[k][0], uv[k][1], kind, s) : A.aK.push(0, 0, kind, s); A.aR.push(rough * 255, metal * 255, Math.max(0, Math.min(255, (p[k][1] - this.gy) * 6.375)), 0)
    }
    const f = flip(p[0], p[1], p[2], n)
    for (let k = 1; k < p.length - 1; k++) f ? this.i.push(b, b + k + 1, b + k) : this.i.push(b, b + k, b + k + 1)
    this.n += p.length
  }
  // frame F: origin o, tangent t(x,z), outward n(x,z). box from (u0,y0,d0) to (u1,y1,d1). faces: f front k back l r t b
  box(F, u0, u1, y0, y1, d0, d1, c, faces = 'flrtb', rough = .85, metal = 0) {
    const P = (u, y, d) => [F.x + F.tx * u + F.nx * d, y, F.z + F.tz * u + F.nz * d]
    for (const q of faces) {
      if (q === 'f') this.quad([P(u0, y0, d1), P(u1, y0, d1), P(u1, y1, d1), P(u0, y1, d1)], [F.nx, 0, F.nz], c, rough, metal)
      else if (q === 'k') this.quad([P(u0, y0, d0), P(u1, y0, d0), P(u1, y1, d0), P(u0, y1, d0)], [-F.nx, 0, -F.nz], c, rough, metal)
      else if (q === 'l') this.quad([P(u0, y0, d0), P(u0, y0, d1), P(u0, y1, d1), P(u0, y1, d0)], [-F.tx, 0, -F.tz], c, rough, metal)
      else if (q === 'r') this.quad([P(u1, y0, d0), P(u1, y0, d1), P(u1, y1, d1), P(u1, y1, d0)], [F.tx, 0, F.tz], c, rough, metal)
      else if (q === 't') this.quad([P(u0, y1, d0), P(u1, y1, d0), P(u1, y1, d1), P(u0, y1, d1)], [0, 1, 0], c, rough, metal)
      else this.quad([P(u0, y0, d0), P(u1, y0, d0), P(u1, y0, d1), P(u0, y0, d1)], [0, -1, 0], c, rough, metal)
    }
  }
  pane(F, u0, u1, y0, y1, d, c, kind, uv, s, rough = .4, metal = 0) {
    const P = (u, y) => [F.x + F.tx * u + F.nx * d, y, F.z + F.tz * u + F.nz * d]
    this.quad([P(u0, y0), P(u1, y0), P(u1, y1), P(u0, y1)], [F.nx, 0, F.nz], c, rough, metal, kind, uv, s)
  }
}

export function create(ctx) {
  const { scene, data } = ctx
  const B = data.buildings.filter(b => b && b.lm !== 1 && b.p && b.p.length > 2)
  const bAt = (x, z) => { try { return ctx.buildingAt ? ctx.buildingAt(x, z) : null } catch { return null } }
  const rDist = (x, z) => { try { return ctx.roadDist ? ctx.roadDist(x, z).d : 99 } catch { return 99 } }
  B.forEach((b, i) => {
    if (b.id == null) b.id = i
    if (b.cx == null) { let x = 0, z = 0; for (const q of b.p) { x += q[0]; z += q[1] } b.cx = x / b.p.length; b.cz = z / b.p.length }
    if (b.y == null) b.y = Math.min(...b.p.map(q => ctx.H(q[0], q[1])))
    if (!b.gh) b.gh = 3; if (!b.h) b.h = b.gh + (b.f - 1) * 3
  })
  // ---------- styles (greedy so that neighbours differ)
  const styles = new Map(), grid = new Map(), gk = (x, z) => Math.floor(x / 40) + ',' + Math.floor(z / 40)
  for (const s of SPECIAL) {
    let best = null, bd = 9; for (const b of B) { const d = Math.hypot(b.cx - s[0], b.cz - s[1]); if (d < bd && !styles.has(b.id)) { bd = d; best = b } }
    if (best) styles.set(best.id, { wall: L(s[2]), acc: L(s[3]), par: L(s[4]), pi: -1, special: true })
  }
  for (const b of B) {
    const sd = hs(b.id, 1), tone = .92 + .14 * hs(b.id, 2)
    if (!styles.has(b.id)) {
      if (b.k === 'apt' || b.k === 'shop') {
        const used = new Set(), gx = Math.floor(b.cx / 40), gz = Math.floor(b.cz / 40)
        for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const o of grid.get((gx + i) + ',' + (gz + j)) || []) if (Math.hypot(o.cx - b.cx, o.cz - b.cz) < 42) used.add(o.pi)
        let pi = Math.floor(sd * APT.length); for (let k = 0; k < APT.length && used.has(pi); k++) pi = (pi + 4) % APT.length
        const a = APT[pi]; styles.set(b.id, { wall: L(a[0]).map(v => v * tone), acc: L(a[1]), par: L(a[2]), pi })
        const key = gk(b.cx, b.cz); if (!grid.has(key)) grid.set(key, []); grid.get(key).push({ cx: b.cx, cz: b.cz, pi })
      } else {
        let w = HOUSE[Math.floor(sd * HOUSE.length)].map(v => v * tone)
        if (b.k === 'shed') w = sd < .5 ? L('#a9a196') : L('#b8a58d')
        if (b.k === 'industrial') w = [L('#b9bfc2'), L('#d5d4cd'), L('#8fa3b0'), L('#c9bfa8')][Math.floor(sd * 4)]
        if (b.k === 'mosque') w = L('#d9d0bd')
        if (b.k === 'school' || b.k === 'public') w = sd < .5 ? L('#e3d3b0') : L('#d9b39a')
        const ac = b.k === 'school' || b.k === 'public' ? L('#8a4a3a') : w.map(v => v * .82)
        styles.set(b.id, { wall: w, acc: ac, par: hs(b.id, 5) < .5 ? w : L('#e6e2d8') })
      }
    }
    const st = styles.get(b.id), q = hs(b.id, 61), ap = b.k === 'apt' || b.k === 'shop' || b.k === 'public' || b.k === 'school'; st.sd = sd
    st.cls = ap ? 0 : b.k === 'house' || b.k === 'shed' ? 1 : 2; st.fin = ap ? q < .24 ? 0 : q < .48 ? 1 : q < .64 ? 2 : q < .78 ? 3 : 4 : b.k === 'house' && q > .55 ? 1 : 0 // render, spritz, mosaic, panels, scored
  }
  // ---------- layout shared by facade + detail layers
  const cache = new Map()
  function layout(b) {
    let r = cache.get(b.id); if (r) return r
    const st = styles.get(b.id), P = b.p, N = P.length, se = new Set(b.se || []), edges = []
    const apt = b.k === 'apt' || b.k === 'shop'
    for (let i = 0; i < N; i++) {
      const a = P[i], c = P[(i + 1) % N], dx = c[0] - a[0], dz = c[1] - a[1], len = Math.hypot(dx, dz); if (len < .05) continue
      const tx = dx / len, tz = dz / len, nx = tz, nz = -tx, mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2
      const o = bAt(mx + nx * .8, mz + nz * .8), party = !!(o && o !== b && o.id !== b.id)
      const n = Math.max(1, Math.round(len / 3.1)), bw = len / n, up = [], gnd = [], e = { i, a, c, tx, tz, nx, nz, len, n, bw, up, gnd, party, shop: se.has(i), other: o }
      const front = e.shop || (!party && rDist(mx + nx * 5, mz + nz * 5) < 6); e.front = front
      const s1 = hs(b.id, 40 + i), nb = hs(b.id, 7) < .6 ? 2 : 1, per = nb + 1 + (hs(b.id, 8) < .5 ? 1 : 0), off = Math.floor(hs(b.id, 9) * per)
      const balc = apt && len > 6.5 && (front || s1 < .62)
      for (let j = 0; j < n; j++) {
        const q = Math.min(j, n - 1 - j), r1 = hs(b.id * 31 + i, j + 60)
        let t = 1, g = 1
        if (bw < 1.7) t = g = bw < 1.2 ? 0 : 5
        else if (b.k === 'industrial') { t = 7; g = 7 }
        else if (b.k === 'shed') { t = 0; g = r1 < .25 ? 5 : r1 < .4 ? 8 : 0 }
        else if (apt) {
          if (balc) t = (q + off) % per < nb && (n < 3 || j > 0 || nb === 2) ? 2 : 1
          else t = r1 < .16 ? 5 : r1 < .30 ? 0 : 1
          if (!balc && n > 2 && j === (n >> 1) && s1 > .7) t = 3
          g = r1 < .6 ? 1 : r1 < .75 ? 5 : 0
        } else if (b.k === 'house') {
          t = r1 < .60 ? 1 : r1 < .72 ? 5 : r1 < .84 && front ? 2 : 0; g = r1 < .55 ? 1 : r1 < .68 ? 5 : 0
          if (front && j === Math.floor(s1 * n)) g = 8
        }
        if (party) { t = apt || hs(b.id, 77) < .45 ? 0 : 6; g = t }
        else if (b.k === 'house' && !front && hs(b.id, 78) < .14) { t = t === 0 ? 6 : t }
        if (e.shop) g = 4
        up.push(t); gnd.push(g)
      }
      edges.push(e)
    }
    r = { edges, st, apt, roof: roofOf(b, edges) }; cache.set(b.id, r); return r
  }
  function roofOf(b, edges) {
    let L0 = edges[0]; for (const e of edges) if (e.len > L0.len) L0 = e
    if (!L0) return { flat: true }
    let ux = L0.tx, uz = L0.tz, a0 = 1e9, a1 = -1e9, c0 = 1e9, c1 = -1e9, ar = 0
    const P = b.p; for (let i = 0; i < P.length; i++) { const q = P[i], w = P[(i + 1) % P.length], u = q[0] * ux + q[1] * uz, v = q[0] * -uz + q[1] * ux; a0 = Math.min(a0, u); a1 = Math.max(a1, u); c0 = Math.min(c0, v); c1 = Math.max(c1, v); ar += q[0] * w[1] - w[0] * q[1] }
    const area = Math.abs(ar) / 2, ratio = area / Math.max(.1, (a1 - a0) * (c1 - c0))
    const flat = ratio < .78 || b.k === 'mosque' || (b.k === 'shed' && hs(b.id, 12) < .4) || (b.k === 'house' && hs(b.id, 12) < .1) || Math.min(a1 - a0, c1 - c0) < 2
    let hu = (a1 - a0) / 2, hv = (c1 - c0) / 2; const mu = (a0 + a1) / 2, mv = (c0 + c1) / 2, cx = mu * ux - mv * uz, cz = mu * uz + mv * ux
    let vx = -uz, vz = ux
    const pt = (dx, dz, d) => { const o = bAt(cx + dx * (d + .9), cz + dz * (d + .9)); return !!(o && o.id !== b.id && Math.abs((o.y + o.h) - (b.y + b.h)) < 40) }
    let pu0 = pt(-ux, -uz, hu), pu1 = pt(ux, uz, hu), pv0 = pt(-vx, -vz, hv), pv1 = pt(vx, vz, hv)
    if ((pv0 || pv1) && !(pu0 || pu1) || (!(pu0 || pu1 || pv0 || pv1) && hv > hu)) { [ux, uz, vx, vz] = [vx, vz, -ux, -uz];[hu, hv] = [hv, hu];[pu0, pu1, pv0, pv1] = [pv0, pv1, pu1, pu0] }
    const apt = b.k !== 'house' && b.k !== 'shed', ov = b.k === 'shed' ? .25 : apt ? .75 : .55
    return { flat, cx, cz, ux, uz, vx, vz, hu, hv, eu0: hu + (pu0 ? 0 : ov), eu1: hu + (pu1 ? 0 : ov), ev0: hv + (pv0 ? .02 : ov), ev1: hv + (pv1 ? .02 : ov), pu0, pu1, pitch: apt ? .2 + .08 * hs(b.id, 14) : .36 + .12 * hs(b.id, 14), area }
  }
  const roofY = (b, R, u, v) => { // surface height at local (u,v)
    const y0 = b.y + b.h + .22; let d = Math.min(R.ev1 - v, R.ev0 + v); if (!R.pu0) d = Math.min(d, u + R.eu0); if (!R.pu1) d = Math.min(d, R.eu1 - u); return y0 + Math.max(0, d) * R.pitch }
  function hip(R, y, sh, emit) { // emit(points, uvs) for the 4 slopes
    const W = (u, v, yy) => [R.cx + R.ux * u + R.vx * v, yy, R.cz + R.uz * u + R.vz * v]
    const eu0 = R.eu0 - sh, eu1 = R.eu1 - sh, ev0 = R.ev0 - sh, ev1 = R.ev1 - sh, hw = (ev0 + ev1) / 2, vm = (ev1 - ev0) / 2, L2 = eu0 + eu1
    let i0 = R.pu0 ? 0 : hw, i1 = R.pu1 ? 0 : hw; if (i0 + i1 > L2 * .96) { const k = L2 * .96 / (i0 + i1); i0 *= k; i1 *= k }
    const hh = hw * R.pitch, r0 = -eu0 + i0, r1 = eu1 - i1, sl = Math.hypot(hw, hh)
    const A = W(-eu0, -ev0, y), B2 = W(eu1, -ev0, y), C = W(eu1, ev1, y), D = W(-eu0, ev1, y), E = W(r0, vm, y + hh), F = W(r1, vm, y + hh)
    emit([A, B2, F, E], [[-eu0, 0], [eu1, 0], [r1, sl], [r0, sl]]); emit([D, C, F, E], [[-eu0, 0], [eu1, 0], [r1, sl], [r0, sl]])
    const s0 = Math.hypot(i0, hh), s1 = Math.hypot(i1, hh)
    emit([A, D, E], [[-ev0, 0], [ev1, 0], [vm, s0]], R.pu0 ? 1 : 0, [-R.ux, 0, -R.uz]); emit([B2, C, F], [[-ev0, 0], [ev1, 0], [vm, s1]], R.pu1 ? 1 : 0, [R.ux, 0, R.uz])
    return { A, B: B2, C, D, hh }
  }
  const inset = (P, d) => P.map((q, i) => { const a = P[(i + P.length - 1) % P.length], c = P[(i + 1) % P.length]; let x1 = q[0] - a[0], z1 = q[1] - a[1], x2 = c[0] - q[0], z2 = c[1] - q[1]; const l1 = Math.hypot(x1, z1) || 1, l2 = Math.hypot(x2, z2) || 1; x1 /= l1; z1 /= l1; x2 /= l2; z2 /= l2; let nx = z1 + z2, nz = -x1 - x2; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; const c0 = Math.max(.5, nx * z1 - nz * x1); return [q[0] - nx * d / c0, q[1] - nz * d / c0] })
  const tri = P => { try { return THREE.ShapeUtils.triangulateShape(P.map(q => new THREE.Vector2(q[0], q[1])), []) } catch { return [] } }
  const roofCol = b => b.k === 'house' || b.k === 'shed' ? RED[Math.floor(hs(b.id, 15) * 4)] : b.k === 'industrial' ? GREY : hs(b.id, 16) < .22 ? RED[1] : BRN[Math.floor(hs(b.id, 15) * 4)]
  const roofTy = b => b.k === 'house' || b.k === 'shed' ? 10 : b.k === 'industrial' ? 11 : hs(b.id, 16) < .22 ? 10 : 11

  // ---------- base layer
  const facMat = facadeMaterial(ctx), detMat = detailMaterial(ctx), farMat = farMaterial(ctx)
  function wallsOf(w, b) {
    const { edges, st, roof: R, apt } = layout(b), par = R.flat ? .75 : 0, y0 = b.y - .8, y1 = b.y + b.h + par; w.fin = st.fin; w.cls = st.cls
    for (const e of edges) {
      const n = [e.nx, 0, e.nz]; let shopId = 0, left = 0
      for (let j = 0; j < e.n; j++) {
        if (left <= 0) { left = 1 + Math.floor(hs(b.id * 7 + e.i, j + 3) * 2.6); shopId = hs(b.id * 13 + e.i, j + 200) } left--
        const u0 = j * e.bw, u1 = u0 + e.bw, p = (u, y) => [e.a[0] + e.tx * u, y, e.a[1] + e.tz * u]
        const s = e.shop ? shopId : hs(b.id * 17 + e.i, j + 90)
        w.poly([p(u0, y0), p(u1, y0), p(u1, y1), p(u0, y1)], n, [[0, -.8], [e.bw, -.8], [e.bw, b.h + par], [0, b.h + par]], e.bw, e.up[j], e.gnd[j], b.gh, st.sd, b.h, st.wall, st.acc, s)
      }
    }
    const yr = b.y + b.h, rc = roofCol(b), rt = roofTy(b)
    if (R.flat) {
      const In = inset(b.p, .2), t = tri(b.p), c = L('#8d8a84')
      for (const f of t) w.up(f.map(k => [b.p[k][0], yr + .05, b.p[k][1]]), f.map(k => b.p[k]), 12, c)
      for (let i = 0; i < b.p.length; i++) {
        const k = (i + 1) % b.p.length, a = b.p[i], d = b.p[k], a2 = In[i], d2 = In[k]
        w.up([[a[0], y1, a[1]], [d[0], y1, d[1]], [d2[0], y1, d2[1]], [a2[0], y1, a2[1]]], [a, d, d2, a2], 12, st.wall)
        const l = Math.hypot(d[0] - a[0], d[1] - a[1]) || 1
        w.poly([[a2[0], yr, a2[1]], [d2[0], yr, d2[1]], [d2[0], y1, d2[1]], [a2[0], y1, a2[1]]], [-(d[1] - a[1]) / l, 0, (d[0] - a[0]) / l], [[0, 0], [l, 0], [l, 1], [0, 1]], 1, 12, 0, 3, 0, 1, st.wall, st.wall, 0)
      }
    } else {
      const fc = apt ? rc.map(v => v * .8) : L('#5a4335')
      const q = hip(R, yr + .22, 0, (pts, uv, gable, n) => gable ? w.poly(pts, n, uv.map(k => [k[0], b.h + 2 + k[1]]), 3, 0, 0, b.gh, st.sd, b.h, st.wall, st.acc, 0) : w.up(pts, uv, rt, rc))
      const C = [q.A, q.B, q.C, q.D], ns = [[-R.vx, -R.vz], [R.ux, R.uz], [R.vx, R.vz], [-R.ux, -R.uz]]
      for (let i = 0; i < 4; i++) { const a = C[i], c = C[(i + 1) % 4]; w.poly([[a[0], yr, a[2]], [c[0], yr, c[2]], c, a], [ns[i][0], 0, ns[i][1]], [[0, 0], [1, 0], [1, .1], [0, .1]], 1, 12, 0, 3, 0, 1, fc, fc, 0) }
      w.poly(C.map(a => [a[0], yr, a[2]]), [0, -1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], 1, 12, 0, 3, 0, 1, fc, fc, 0)
    }
  }
  let bad = 0
  const near = (x0, z0, x1, z1) => ctx.nearBuildings(x0, z0, x1, z1).filter(b => b.lm !== 1 && styles.has(b.id))
  const base = makeStream(ctx, { name: 'walls', size: 200, radius: 520, shadowR: 125, *job(x0, z0, x1, z1) {
    const w = new Wall(); for (const b of near(x0, z0, x1, z1)) { try { wallsOf(w, b) } catch (e) { if (!bad++) console.warn('building', b.id, e.message) } yield }
    return w.mesh(facMat)
  } })

  // ---------- detail layer
  const WHITE = L('#e4e4e0'), STEEL = L('#9a9c9e'), GAL = L('#85888a'), DARK = L('#34302e'), CLOTH = ['#c9c3b8', '#7d98b8', '#b85a52', '#e6e3da', '#5a6d58', '#d0a24e', '#40506e'].map(L), done = new Set()
  const CLAY = L('#9a5236'), POTW = L('#d8d4ca'), PLASTIC = ['#e9e8e2', '#7a2f26', '#2f5a45', '#6b4a2f'].map(L), FLOW = ['#d6246e', '#d3272b', '#e9e4da', '#c04fc9', '#e98a1f'].map(L), CANVAS = ['#8e2b25', '#1f5a42', '#274b7a', '#b5672a', '#6d6f70'].map(L)
  const DISH = Array.from({ length: 10 }, (_, k) => [Math.cos(k * .6283), Math.sin(k * .6283)])
  function dish(d, x, y, z, r) { const n = [.55, .5, .67], tx = [.773, 0, -.634], bx = [-.317, .862, -.387], ring = DISH.map(([c, s]) => [x + n[0] * .09 + (tx[0] * c + bx[0] * s) * r, y + n[1] * .09 + bx[1] * s * r, z + n[2] * .09 + (tx[2] * c + bx[2] * s) * r]); d.quad(ring, n, L('#c9cac8'), .5, .1); const W = { x, z, tx: .773, tz: -.634, nx: .634, nz: .773 }; d.box(W, -.012, .012, y - .05, y - .02, 0, r * 1.1, GAL, 'flrt', .5, .4); d.box(W, -.04, .04, y - .06, y + .02, r * 1.05, r * 1.2, WHITE, 'flrt', .5) }
  const POT = [[0, 0], [1.4, 0], [1.4, 1], [0, 1]]
  function life(d, F, id, u0, u1, y, dep, rail, glazed) {
    const h = i => hs(id, 500 + i), fl = FLOW[Math.floor(h(0) * 5)]
    if (h(1) < (glazed ? .16 : .52)) { const n = 1 + Math.floor(h(2) * 3.4), o = glazed ? .16 : 0; for (let i = 0; i < n; i++) { const u = u0 + .2 + i * .82 + h(3) * .3; if (u + .7 > u1) break; const y1 = y + (glazed ? .62 : 1.03), hang = h(20 + i) < .3; d.box(F, u, u + .6, y1, y1 + .16, dep - .14 + o, dep + .06 + o, h(4) < .6 ? CLAY : POTW, 'flrtb', .8); d.pane(F, u - .08, u + .68, y1 + (hang ? -.42 : .1), y1 + .5 + h(30 + i) * .25, dep + .07 + o, fl, 6, POT, h(6 + i)); d.pane(F, u - .02, u + .62, y1 + .1, y1 + .6, dep - .06 + o, fl, 6, POT, h(9 + i)) } }
    if (glazed) return
    if (h(12) < .5 && u1 - u0 > 1.8) { const c = PLASTIC[Math.floor(h(13) * 4)], u = u0 + .3 + h(14) * (u1 - u0 - 1.5), z = .35; d.box(F, u, u + .45, y + .42, y + .47, z, z + .45, c, 'flrt', .5); d.box(F, u, u + .05, y + .47, y + .95, z, z + .45, c, 'flrtk', .5); d.box(F, u + .65, u + 1.15, y + .68, y + .72, z, z + .5, WHITE, 'flrt', .5); if (rail) { d.box(F, u + .02, u + .43, y, y + .42, z + .4, z + .44, c, 'f', .5); d.box(F, u + .86, u + .94, y, y + .68, z + .2, z + .28, DARK, 'flr', .5) } }
    if (h(15) < .24) { const P = (u, yy, dd) => [F.x + F.tx * u + F.nx * dd, yy, F.z + F.tz * u + F.nz * dd], c = CANVAS[Math.floor(h(16) * 5)], w = u1 - u0, ds = dep + .45, yb = y + 1.92 + h(17) * .25, sl = Math.hypot(ds, 2.72 - (yb - y)), nn = [F.nx * (2.72 + y - yb) / sl, ds / sl, F.nz * (2.72 + y - yb) / sl]; d.quad([P(u0, y + 2.74, .04), P(u1, y + 2.74, .04), P(u1, yb, ds), P(u0, yb, ds)], nn, c, .95, 0, 7, [[0, 0], [w, 0], [w, 1], [0, 1]], .5); d.pane(F, u0, u1, yb - .2, yb, ds, c, 7, [[0, 0], [w, 0], [w, 1], [0, 1]], .5, .95) }
  }
  function balconies(d, b, e, st, apt) {
    const F = { x: e.a[0], z: e.a[1], tx: e.tx, tz: e.tz, nx: e.nx, nz: e.nz }, dep = apt ? 1.3 : 1.1
    for (let j = 0; j < e.n;) {
      if (e.up[j] !== 2) { j++; continue } let k = j; while (k < e.n && e.up[k] === 2 && k - j < 2) k++
      const u0 = j * e.bw + .06, u1 = k * e.bw - .06, slab = L('#cfcabf'), pc = st.par
      for (let f = 1; f < b.f; f++) {
        const y = b.y + b.gh + (f - 1) * 3, s = hs(b.id * 29 + e.i * 7 + j, f), glazed = s < (apt ? .64 : .2), rail = !glazed && s > .86
        d.box(F, u0, u1, y - .18, y + .02, 0, dep, slab, 'flrtb'); d.box(F, u0 - .03, u1 + .03, y - .05, y + .02, dep - .02, dep + .04, slab, 'flrb')
        if (rail) { const w = u1 - u0; d.pane(F, u0, u1, y, y + 1, dep - .03, DARK, 4, [[0, 0], [w, 0], [w, 1], [0, 1]], s, .5, .3); d.box(F, u0, u1, y + .98, y + 1.03, dep - .06, dep, DARK, 'fktb', .5, .3) }
        else { d.box(F, u0, u1, y + .02, y + 1.0, dep - .12, dep, pc, 'fkt'); d.box(F, u0, u0 + .1, y + .02, y + 1.0, 0, dep - .12, pc, 'lrt'); d.box(F, u1 - .1, u1, y + .02, y + 1.0, 0, dep - .12, pc, 'lrt') }
        if (!rail) d.box(F, u0 - .02, u1 + .02, y + 1.0, y + 1.05, dep - .16, dep + .03, WHITE, 'ftb', .6)
        if (glazed) {
          const np = Math.max(2, Math.round((u1 - u0) / .68)), fc = hs(b.id, 21) < .7 ? WHITE : L('#53565a'), y2 = y + 1.05, y3 = y + 2.84, open = s < .1 ? Math.floor(np * .4) : 0
          d.pane(F, u0 + (u1 - u0) * open / np, u1, y2, y3, dep - .06, fc, 1, [[open, 0], [np, 0], [np, 1], [open, 1]], s)
          for (const [u, sg] of [[u0 + .04, -1], [u1 - .04, 1]]) {
            const P = (yy, dd) => [F.x + F.tx * u + F.nx * dd, yy, F.z + F.tz * u + F.nz * dd]
            d.quad([P(y2, 0), P(y2, dep - .06), P(y3, dep - .06), P(y3, 0)], [F.tx * sg, 0, F.tz * sg], fc, .4, 0, 1, [[0, 0], [2, 0], [2, 1], [0, 1]], s)
          }
        } else if (s > .74) { // laundry over the parapet
          let u = u0 + .3; for (let q = 0; q < 5 && u < u1 - .7; q++) { const wd = .35 + .4 * hs(b.id + f, q + j), cl = CLOTH[Math.floor(hs(b.id + f * 3, q) * 7)], hh = .4 + .4 * hs(q, f); d.pane(F, u, u + wd, y + 1.5 - hh, y + 1.5, dep + .1, cl, 9, null, s, .95); u += wd + .06 }
          d.box(F, u0 + .2, u1 - .2, y + 1.5, y + 1.515, dep + .09, dep + .105, STEEL, 'ft', .4, .5)
        }
        life(d, F, b.id * 41 + e.i * 53 + j * 7 + f * 977, u0, u1, y, dep, rail, glazed)
        if (hs(b.id + j * 5, f + 320) < .15) { const uu = hs(b.id + j, f + 330) < .5 ? u0 + .35 : u1 - .35, dd = dep + .22; dish(d, F.x + F.tx * uu + F.nx * dd, y + 1.0 + (glazed ? -.35 : .45), F.z + F.tz * uu + F.nz * dd, .4) }
        if (glazed || s < .8) { // satellite dish / AC on some
          if (hs(b.id + j * 3, f + 300) < .16) d.box(F, u0 + .3, u0 + 1.1, y + .15, y + .72, dep, dep + .3, WHITE, 'flrtb', .5)
        }
      }
      const yt = b.y + b.gh + (b.f - 1) * 3; if (b.f > 1) d.box(F, u0, u1, yt - .16, yt + .02, 0, dep, slab, 'flrtb')
      j = k
    }
  }
  const STONE = L('#a8a49b')
  function* detailOf(d, b) {
    const { edges, st, apt, roof: R } = layout(b); d.gy = b.y
    for (const e of edges) {
      if (e.party) continue
      const F = { x: e.a[0], z: e.a[1], tx: e.tx, tz: e.tz, nx: e.nx, nz: e.nz }
      if (b.f > 1 && (apt || b.k === 'house')) { balconies(d, b, e, st, apt); yield }
      if (b.k !== 'industrial' && b.k !== 'shed') for (let j = 0; j < e.n; j++) for (let f = 0; f < b.f; f++) {
        const t = f ? e.up[j] : e.gnd[j]; if (t !== 1) continue
        const y = b.y + (f ? b.gh + (f - 1) * 3 : 0), m = (j + .5) * e.bw, hw = Math.min(.62 + .24 * .5, e.bw * .4) + .1
        d.box(F, m - hw, m + hw, y + .87, y + .95, 0, .13, STONE, 'flrtb', .6)
        const a = hs(b.id * 11 + e.i, j * 19 + f)
        if (f > 0 && a < .13) { // split AC condenser
          const u = m + hw + .02, uu = Math.min(u, e.len - .85); d.box(F, uu, uu + .8, y + .3, y + .86, .1, .4, WHITE, 'lrtb', .5)
          d.pane(F, uu, uu + .8, y + .3, y + .86, .4, WHITE, 2, [[-1, -1], [1, -1], [1, 1], [-1, 1]], a, .5); d.box(F, uu + .1, uu + .7, y + .26, y + .3, 0, .4, GAL, 'flr', .5, .5)
        } else if (f === 0 && b.k === 'house' && a < .5) d.pane(F, m - hw + .1, m + hw - .1, y + .95, y + 2.38, .1, DARK, 4, [[0, 0], [1.4, 0], [1.4, 1], [0, 1]], a, .6, .3)
      }
      if (e.shop) { // canopy lip over shopfronts
        d.box(F, 0, e.len, b.y + 4.02, b.y + 4.16, 0, .34, L('#b5b2aa'), 'flrtb', .8); d.box(F, 0, e.len, b.y - .4, b.y + .11, 0, .36, STONE, 'flrt', .6)
        for (let u = 0; u <= e.len + .01; u += e.len / Math.max(1, Math.round(e.len / 6.2))) d.box(F, Math.max(0, u - .2), Math.min(e.len, u + .2), b.y - .3, b.y + 3.06, 0, .06, st.acc, 'flr', .7)
      }
      if (apt && b.f > 2 && e.len > 5) { d.box(F, 0, e.len, b.y + b.h - .22, b.y + b.h, 0, .16, st.par, 'flrb', .8); if (st.fin !== 3) d.box(F, 0, e.len, b.y + b.gh - .1, b.y + b.gh + .1, 0, .07, st.par, 'flrtb', .8) }
      if (e.len > 5) d.box(F, .12, .22, b.y + (e.shop ? 4.1 : .1), b.y + b.h, .02, .12, hs(b.id, 23) < .5 ? GAL : WHITE, 'flr', .5, .2)
    }
    yield
    // roof furniture
    const yF = b.y + b.h + .05
    const at = (u, v) => ({ x: R.cx + R.ux * u + R.vx * v, z: R.cz + R.uz * u + R.vz * v, y: R.flat ? yF : roofY(b, R, u, v) })
    if (R.cx == null) return
    const nCh = b.k === 'house' ? 1 : apt ? 2 + Math.floor(hs(b.id, 24) * 3) : 0, hu = R.hu * .75, hv = R.hv * .6
    for (let i = 0; i < nCh; i++) {
      const q = at((hs(b.id, 100 + i) * 2 - 1) * hu, (hs(b.id, 110 + i) * 2 - 1) * hv * .7), F = { x: q.x, z: q.z, tx: R.ux, tz: R.uz, nx: R.uz, nz: -R.ux }, w = apt ? .45 : .28, hh = apt ? 1.5 : 1.1
      d.box(F, -w, w, q.y - .6, q.y + hh, -.28, .28, hs(b.id, 26) < .5 ? L('#a4644a') : st.wall, 'fklr', .9); d.box(F, -w - .08, w + .08, q.y + hh, q.y + hh + .1, -.36, .36, L('#8f8b84'), 'fklrtb', .9)
    }
    const nS = apt ? 2 + Math.floor(hs(b.id, 27) * 5) : b.k === 'house' && hs(b.id, 27) < .6 ? 1 : 0
    for (let i = 0; i < nS; i++) {
      const u = apt ? -hu + 2 * hu * (i + .5) / nS : (hs(b.id, 130) - .5) * hu, q = at(u, (hs(b.id, 120 + i) - .5) * hv * 1.1), F = { x: q.x, z: q.z, tx: -1, tz: 0, nx: 0, nz: 1 } // faces south
      const y = q.y + (R.flat ? 0 : .1), P = (uu, yy, dd) => [F.x + F.tx * uu, yy, F.z + F.nz * dd]
      d.quad([P(-.95, y + .25, 1.1), P(.95, y + .25, 1.1), P(.95, y + 1.35, -.3), P(-.95, y + 1.35, -.3)], [0, .78, .62], L('#1a2338'), .1, 0, 3, [[0, 0], [2, 0], [2, 1], [0, 1]], .5)
      for (const uu of [-.85, .85]) { d.box(F, uu - .025, uu + .025, y - .8, y + 1.5, -.5, -.45, GAL, 'fklr', .5, .5); d.box(F, uu - .025, uu + .025, y - .8, y + .3, 1.02, 1.07, GAL, 'fklr', .5, .5) }
      const N = 8, r = .29, yc = y + 1.72, zc = -.42 // tank
      for (let k = 0; k < N; k++) { const a0 = k / N * 6.2832, a1 = (k + 1) / N * 6.2832, am = (a0 + a1) / 2; d.quad([P(-.95, yc + r * Math.sin(a0), zc + r * Math.cos(a0)), P(.95, yc + r * Math.sin(a0), zc + r * Math.cos(a0)), P(.95, yc + r * Math.sin(a1), zc + r * Math.cos(a1)), P(-.95, yc + r * Math.sin(a1), zc + r * Math.cos(a1))], [0, Math.sin(am), Math.cos(am)], WHITE, .35, .1) }
      for (const uu of [-.95, .95]) { const c = []; for (let k = 0; k < N; k++) c.push(P(uu, yc + r * Math.sin(k / N * 6.2832), zc + r * Math.cos(k / N * 6.2832))); d.quad(c, [uu > 0 ? -1 : 1, 0, 0], WHITE, .4) }
    }
    const nD = apt ? 1 + Math.floor(hs(b.id, 28) * 4) : b.k === 'house' ? 1 : 0
    for (let i = 0; i < nD; i++) {
      const q = at((hs(b.id, 140 + i) * 2 - 1) * hu, (hs(b.id, 150 + i) * 2 - 1) * hv), y = q.y + .75; dish(d, q.x, y, q.z, .46); d.box({ x: q.x, z: q.z, tx: 1, tz: 0, nx: 0, nz: 1 }, -.025, .025, q.y - .3, y, -.025, .025, GAL, 'fklr', .5, .5)
    }
    const nA = apt ? 1 + Math.floor(hs(b.id, 33) * 3) : b.k === 'house' && hs(b.id, 33) < .35 ? 1 : 0
    for (let i = 0; i < nA; i++) { const q = at((hs(b.id, 160 + i) * 2 - 1) * hu, (hs(b.id, 170 + i) - .5) * hv), hh = 2 + hs(b.id, 180 + i) * 1.6, F = { x: q.x, z: q.z, tx: .8, tz: .6, nx: -.6, nz: .8 }; d.box(F, -.02, .02, q.y - .4, q.y + hh, -.02, .02, GAL, 'fklr', .5, .5); d.box(F, -.015, .015, q.y + hh - .2, q.y + hh - .17, -.7, .7, GAL, 'lrtb', .5, .5); for (let k = 0; k < 6; k++) d.box(F, -.42 + k * .04, .42 - k * .04, q.y + hh - .19, q.y + hh - .175, -.62 + k * .24, -.605 + k * .24, GAL, 'fkt', .5, .5) }
    if (apt && b.f >= 5 && R.hu > 4 && R.hv > 4) { const q = at((hs(b.id, 34) - .5) * R.hu * .8, 0), F = { x: q.x, z: q.z, tx: R.ux, tz: R.uz, nx: R.uz, nz: -R.ux }, hh = R.flat ? 2.5 : 1.3; d.box(F, -1.5, 1.5, q.y - 1.2, q.y + hh, -1.35, 1.35, st.wall, 'fklr', .9); d.box(F, -1.7, 1.7, q.y + hh, q.y + hh + .14, -1.55, 1.55, STONE, 'fklrtb', .9); d.box(F, .3, 1.1, q.y + hh - 1, q.y + hh - .3, 1.35, 1.37, DARK, 'f', .4, .4) }
    if (apt && !R.flat && b.f >= 5 && hs(b.id, 29) < .5 && R.hv > 5) { // glazed roof terrace
      const sg = hs(b.id, 30) < .5 ? 1 : -1, w = Math.min(4, R.hu * .45), v = sg * (R.hv - 1.4), q = at((hs(b.id, 31) - .5) * R.hu * .6, v), F = { x: q.x, z: q.z, tx: R.ux, tz: R.uz, nx: R.vx * sg, nz: R.vz * sg }, y = b.y + b.h + .2
      d.box(F, -w, w, y, y + .95, -3, 0, st.wall, 'flr'); d.box(F, -w - .3, w + .3, y + 2.6, y + 2.78, -5, .5, roofCol(b), 'fklrtb', .6)
      const np = Math.round(w * 2 / .8); d.pane(F, -w, w, y + .95, y + 2.6, -.03, WHITE, 1, [[0, 0], [np, 0], [np, 1], [0, 1]], hs(b.id, 32)); d.box(F, -w, w, y + .95, y + 2.6, -4, -.06, st.wall, 'lr')
    }
    if (b.k === 'house') garden(d, b, edges, st)
  }
  function garden(d, b, edges, st) {
    let e = null; for (const q of edges) if (q.front && !q.shop && (!e || q.len > e.len)) e = q
    if (!e || e.len < 5 || hs(b.id, 50) < .25) return
    const mx = (e.a[0] + e.c[0]) / 2, mz = (e.a[1] + e.c[1]) / 2, rd = rDist(mx, mz); if (rd < 2.6 || rd > 11) return
    const off = rd - 1.3, F = { x: e.a[0], z: e.a[1], tx: e.tx, tz: e.tz, nx: e.nx, nz: e.nz }, W = (u, v) => [F.x + F.tx * u + F.nx * v, F.z + F.tz * u + F.nz * v]
    for (let u = 0; u <= 1; u += .25) { const q = W(u * e.len, off), r = rDist(q[0], q[1]); if (bAt(q[0], q[1]) || r < .5) return }
    const stone = hs(b.id, 51) < .45, c = stone ? L('#a09a8e') : st.wall.map(v => v * .92), hh = 1.1 + .7 * hs(b.id, 52), gw = 1.5, gm = e.len * (.25 + .5 * hs(b.id, 53)), gc = [L('#5a2a24'), L('#2f4a3c'), L('#4a4c50'), L('#3a4a66')][Math.floor(hs(b.id, 54) * 4)]
    const seg = (F2, u0, u1) => {
      if (u1 - u0 < .3) return
      const g = ctx.H(F2.x + F2.tx * (u0 + u1) / 2, F2.z + F2.tz * (u0 + u1) / 2), y0 = g - .5, y1 = g + hh, uv = [[u0, 0], [u1, 0], [u1, hh], [u0, hh]]
      d.pane(F2, u0, u1, y0, y1, .1, c, stone ? 5 : 0, uv, .5, .9); d.pane(F2, u0, u1, y0, y1, -.1, c, stone ? 5 : 0, uv, .5, .9); d.box(F2, u0 - .03, u1 + .03, y1, y1 + .07, -.15, .15, L('#b9b4aa'), 'fklrtb')
      if (ctx.addCollider && !done.has(b.id)) { const p = (u, v) => [F2.x + F2.tx * u + F2.nx * v, F2.z + F2.tz * u + F2.nz * v]; ctx.addCollider({ poly: [p(u0, -.12), p(u1, -.12), p(u1, .12), p(u0, .12)] }) }
    }
    const O = W(0, off), G = { ...F, x: O[0], z: O[1] }; seg(G, 0, gm - gw); seg(G, gm + gw, e.len)
    const S0 = { x: F.x, z: F.z, tx: F.nx, tz: F.nz, nx: -F.tx, nz: -F.tz }, E = W(e.len, 0); seg(S0, .1, off); seg({ ...S0, x: E[0], z: E[1] }, .1, off)
    const g = ctx.H(G.x + G.tx * gm, G.z + G.tz * gm)
    d.box(G, gm - gw, gm - .03, g + .06, g + 1.75, -.03, .03, gc, 'fklrt', .5, .3); d.box({ ...G, x: G.x + G.tx * (gm + gw), z: G.z + G.tz * (gm + gw), tx: G.nx * -.8 + G.tx * -.6, tz: G.nz * -.8 + G.tz * -.6, nx: G.nz * -.8 + G.tz * -.6, nz: -(G.nx * -.8 + G.tx * -.6) }, 0, gw, g + .06, g + 1.75, -.03, .03, gc, 'fklrt', .5, .3)
    for (const u of [gm - gw - .15, gm + gw + .15]) d.box(G, u - .15, u + .15, g - .3, g + 2, -.16, .16, c, 'fklrt')
    done.add(b.id)
  }
  const detail = makeStream(ctx, { name: 'detail', size: 115, radius: 190, shadowR: 38, *job(x0, z0, x1, z1) {
    const d = new Det(); for (const b of near(x0, z0, x1, z1)) { try { yield* detailOf(d, b) } catch (e) { if (!bad++) console.warn('bdetail', b.id, e.message) } yield }
    return d.mesh(detMat)
  } })

  // ---------- far layer: whole city, one draw call, slightly inset so near walls hide it
  {
    const f = new Buf({ position: F3, normal: N8, color: F3, aU: [2, Float32Array] }, 'far')
    const put = (pts, n, c, uv) => { const b = f.n; pts.forEach((p, k) => { f.a.position.push(...p); f.a.normal.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); f.a.color.push(...c); uv ? f.a.aU.push(uv[k][0], uv[k][1]) : f.a.aU.push(0, -99) }); const fl = flip(pts[0], pts[1], pts[2], n); for (let k = 1; k < pts.length - 1; k++) fl ? f.i.push(b, b + k + 1, b + k) : f.i.push(b, b + k, b + k + 1); f.n += pts.length }
    for (const b of B) try {
      const st = styles.get(b.id), P = inset(b.p, .4), y0 = b.y - 1, y1 = b.y + b.h - .12, c = st.wall.map(v => v * .9)
      for (let i = 0; i < P.length; i++) { const a = P[i], q = P[(i + 1) % P.length], dx = q[0] - a[0], dz = q[1] - a[1], l = Math.hypot(dx, dz); if (l < .1) continue; put([[a[0], y0, a[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [a[0], y1, a[1]]], [dz / l, 0, -dx / l], c, [[0, -1], [l, -1], [l, b.h], [0, b.h]]) }
      const E = []; for (let i = 0; i < b.p.length; i++) { const a = b.p[i], q = b.p[(i + 1) % b.p.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l > .05) E.push({ len: l, tx: (q[0] - a[0]) / l, tz: (q[1] - a[1]) / l }) }
      const R = roofOf(b, E), rc = roofCol(b)
      if (R.flat) for (const t of tri(P)) put(t.map(k => [P[k][0], y1, P[k][1]]), [0, 1, 0], L('#8d8a84'))
      else hip(R, y1, .4, (pts, uv, g, n) => { let m = g ? n : nrm(pts[0], pts[1], pts[2]); if (!g && m[1] < 0) m = m.map(v => -v); put(pts, m, g ? c : rc) })
    } catch (e) { if (!bad++) console.warn('bfar', b.id, e.message) }
    const m = f.mesh(farMat); if (m) { m.castShadow = false; m.userData.sh = 0; m.frustumCulled = false; m.name = 'city-far'; scene.add(m) }
  }
  let night = null; try { night = createNight(ctx) } catch (e) { console.warn('night city', e.stack || e) }
  let benched = typeof location === 'undefined' || !/bldbench/.test(location.search)
  return { update(dt, pos) { if (!pos) return; base.update(pos); detail.update(pos); night?.update(dt, pos); if (!benched && !ctx.warm) { benched = true; bench(ctx, pos) } } }
}
