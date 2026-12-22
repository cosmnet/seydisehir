// Procedural vehicle geometry. Model space: +x forward, +y up, +z right-hand side. Ground at y=0.
import * as THREE from 'three'

export const ATL = 1024
export const PLATE_COLS = 4, PLATE_ROWS = 8, PLATE_W = 256, PLATE_H = 56
const R = (x, y, w, h) => [x / ATL, 1 - (y + h) / ATL, (x + w) / ATL, 1 - y / ATL]
export const UV = {
  plate: R(2, 1, 252, 54),
  seyd: R(0, 448, 1024, 80), lukoil: R(0, 528, 512, 110), konya: R(512, 528, 512, 110),
  sahin: R(0, 640, 256, 48), dogan: R(256, 640, 256, 48), kartal: R(512, 640, 256, 48), grille: R(0, 704, 256, 128),
  slat: R(256, 704, 256, 128), white: R(900, 900, 40, 40), fabric: R(512, 704, 256, 128), tdi: R(768, 640, 256, 48),
}
const WU = (UV.white[0] + UV.white[2]) / 2, WV = (UV.white[1] + UV.white[3]) / 2

export function makeAtlas(rng) {
  const c = document.createElement('canvas'); c.width = c.height = ATL
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, ATL, ATL)
  const r = rng(4242), L = 'ABCDEFGHJKLMNPRSTUVYZ'
  g.textAlign = 'center'; g.textBaseline = 'middle'
  for (let i = 0; i < 32; i++) {
    const x = (i % 4) * PLATE_W, y = (i >> 2) * PLATE_H
    g.fillStyle = '#15171a'; g.fillRect(x, y, PLATE_W, PLATE_H)
    g.fillStyle = '#f1f1ec'; g.fillRect(x + 4, y + 3, PLATE_W - 8, PLATE_H - 6)
    g.fillStyle = '#1c3f9c'; g.fillRect(x + 4, y + 3, 25, PLATE_H - 6)
    g.fillStyle = '#fff'; g.font = 'bold 14px Arial'; g.fillText('TR', x + 16, y + 42)
    const nl = r() < 0.6 ? 2 : 3; let s = ''; for (let k = 0; k < nl; k++) s += L[(r() * L.length) | 0]
    const num = nl === 2 ? 100 + ((r() * 899) | 0) : 10 + ((r() * 989) | 0)
    g.fillStyle = '#101010'; g.font = 'bold 40px "Arial Narrow", Arial'
    g.fillText(`${r() < 0.88 ? '42' : ['06', '34', '07', '70'][(r() * 4) | 0]} ${s} ${num}`, x + 141, y + 30, 212)
  }
  g.fillStyle = '#1d4d96'; g.fillRect(0, 448, 1024, 80); g.fillStyle = '#fff'; g.font = 'bold 60px Arial'
  g.fillText('SEYDİŞEHİR  •  KONYA', 512, 491, 960)
  g.fillStyle = '#fff'; g.fillRect(0, 528, 1024, 110)
  g.fillStyle = '#d4121e'; g.font = '900 100px "Arial Black", Arial'; g.fillText('LUKOIL', 256, 588, 470)
  g.fillStyle = '#1d4d96'; g.font = 'bold 74px Arial'; g.fillText('SEYDİŞEHİR', 768, 586, 490)
  for (const [t, x] of [['ŞAHİN S', 0], ['DOĞAN SLX', 256], ['KARTAL', 512], ['1.6 TDI', 768]]) {
    g.fillStyle = '#17181a'; g.fillRect(x, 640, 256, 48); g.fillStyle = '#d5d8dc'; g.font = 'bold italic 36px Arial'; g.fillText(t, x + 128, 666, 236)
  }
  g.fillStyle = '#0b0c0d'; g.fillRect(0, 704, 256, 128); g.strokeStyle = '#3c4044'; g.lineWidth = 3
  for (let i = -10; i < 26; i++) { g.save(); g.beginPath(); g.rect(0, 704, 256, 128); g.clip(); g.beginPath(); g.moveTo(i * 14, 704); g.lineTo(i * 14 + 128, 832); g.moveTo(i * 14, 832); g.lineTo(i * 14 + 128, 704); g.stroke(); g.restore() }
  g.fillStyle = '#0d0e0f'; g.fillRect(256, 704, 256, 128)
  for (let i = 0; i < 8; i++) { g.fillStyle = '#8b9095'; g.fillRect(256, 708 + i * 16, 256, 4); g.fillStyle = '#34383b'; g.fillRect(256, 712 + i * 16, 256, 4) }
  g.fillStyle = '#fff'; g.fillRect(512, 704, 256, 128); g.fillStyle = 'rgba(0,0,0,.12)'
  for (let i = 0; i < 64; i++) { g.fillRect(512 + i * 4, 704, 1, 128); g.fillRect(512, 704 + i * 2, 256, 1) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}

// ---- material classes: [colour, paint, rough, metal, emissiveKind]
const C = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b] }
const M = {
  paint: [C(0xffffff), 1, 0.42, 0.12, 0], black: [C(0x121314), 0, 0.62, 0, 0], gloss: [C(0x060708), 0, 0.12, 0, 0], gap: [C(0x030303), 0, 1, 0, 0],
  tyre: [C(0x141414), 0, 0.88, 0, 0], alloy: [C(0xb4b8bc), 0, 0.3, 0.85, 0], steel: [C(0x8c9095), 0, 0.42, 0.7, 0], chrome: [C(0xe4e7ea), 0, 0.1, 1, 0],
  dark: [C(0x1b1c1e), 0, 0.75, 0.2, 0], inner: [C(0x202124), 0, 0.92, 0, 0], seat: [C(0x34353a), 0, 0.95, 0, 0], head: [C(0xaab3ba), 0, 0.1, 0.7, 1], bowl: [C(0x7e868c), 0, 0.14, 0.9, 0],
  tail: [C(0x8e0a0c), 0, 0.12, 0, 2], amber: [C(0xc85a0a), 0, 0.15, 0, 0], rev: [C(0xcfcfcf), 0, 0.15, 0, 0], plate: [C(0xffffff), 0, 0.45, 0, 3], tex: [C(0xffffff), 0, 0.4, 0, 0],
  white: [C(0xe9e9e6), 0, 0.42, 0.05, 0], red: [C(0xb5121a), 0, 0.36, 0.1, 0], glass: [C(0x0c1113), 0, 0.05, 0, 0], navy: [C(0x1c2f57), 0, 0.85, 0, 0], galv: [C(0x9fa4a7), 0, 0.5, 0.6, 0],
}

class Buf {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.u = []; this.i = [] }
  v(p, n, k, u, w) {
    const id = this.p.length / 3; this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2])
    this.c.push(k[0][0], k[0][1], k[0][2]); this.m.push(k[1], k[2], k[3], k[4]); this.u.push(u ?? WU, w ?? WV); return id
  }
  tri(a, b, c) {
    const P = this.p, N = this.n, ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2]
    const ux = P[b * 3] - ax, uy = P[b * 3 + 1] - ay, uz = P[b * 3 + 2] - az, vx = P[c * 3] - ax, vy = P[c * 3 + 1] - ay, vz = P[c * 3 + 2] - az
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    if (nx * nx + ny * ny + nz * nz < 1e-14) return
    const d = nx * (N[a * 3] + N[b * 3] + N[c * 3]) + ny * (N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1]) + nz * (N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2])
    d >= 0 ? this.i.push(a, b, c) : this.i.push(a, c, b)
  }
  geo() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.m, 4))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); return g
  }
}
const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v))

export class Builder {
  constructor(q) { this.q = q; this.o = new Buf(); this.g = new Buf() }
  // ni x nj cells; f(i,j) -> [pos, normal, u, v]; cls(i,j) -> material or null
  grid(ni, nj, f, cls) {
    const pts = new Map(), cache = new Map()
    const get = (i, j) => { const k = i * 1000 + j; let r = pts.get(k); if (!r) pts.set(k, r = f(i, j)); return r }
    for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) {
      const m = typeof cls === 'function' ? cls(i, j) : cls; if (!m) continue
      const b = m === M.glass && this.q === 2 ? this.g : this.o
      let mc = cache.get(m); if (!mc) cache.set(m, mc = new Map())
      const id = (a, c) => { const k = a * 1000 + c; let r = mc.get(k); if (r === undefined) { const q = get(a, c); mc.set(k, r = b.v(q[0], q[1], m, q[2], q[3])) } return r }
      const a = id(i, j), c = id(i + 1, j), d = id(i + 1, j + 1), e = id(i, j + 1); b.tri(a, c, d); b.tri(a, d, e)
    }
  }
  box(cx, cy, cz, lx, ly, lz, r, m, uvFace) {
    const hs = [lx / 2, ly / 2, lz / 2], ctr = [cx, cy, cz]; r = Math.min(r, ...hs.map(h => h * 0.98))
    const seg = h => this.q === 2 && r > 0.004 ? [-h, -h + r * 0.35, -h + r, h - r, h - r * 0.35, h] : this.q === 1 && r > 0.03 ? [-h, -h + r, h - r, h] : [-h, h]
    const soft = this.q > 0 && r > 0.004
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
      const a = (ax + 1) % 3, b = (ax + 2) % 3, A = seg(hs[a]), B = seg(hs[b])
      this.grid(A.length - 1, B.length - 1, (i, j) => {
        const p = [0, 0, 0]; p[ax] = s * hs[ax]; p[a] = A[i]; p[b] = B[j]
        let n = [0, 0, 0]; n[ax] = s
        if (soft) { const q = p.map((v, k) => clamp(v, -hs[k] + r, hs[k] - r)); n = nrm(sub(p, q)); for (let k = 0; k < 3; k++) p[k] = q[k] + n[k] * r }
        return [[p[0] + cx, p[1] + cy, p[2] + cz], n]
      }, m)
    }
  }
  lathe(cx, cy, cz, prof, ns, m, sz = 1, axis = 2) { // prof [[r, z]], rotated round the z (or x) axis
    this.grid(ns, prof.length - 1, (i, j) => {
      const a = i / ns * Math.PI * 2, [r, z] = prof[j], p0 = prof[Math.max(0, j - 1)], p1 = prof[Math.min(prof.length - 1, j + 1)]
      let dr = p1[0] - p0[0], dz = p1[1] - p0[1]; const l = Math.hypot(dr, dz) || 1; dr /= l; dz /= l
      const ca = Math.cos(a), sa = Math.sin(a), P = [r * ca, r * sa, z * sz], N = [-dz * ca, -dz * sa, dr * sz]
      const w = v => axis === 2 ? v : [v[2], v[1], v[0]]; const q = w(P); return [[q[0] + cx, q[1] + cy, q[2] + cz], w(N)]
    }, m)
  }
  disc(c, n, r, ns, m) { // flat disc facing n
    n = nrm(n); const u = nrm(crs(Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], n)), v = crs(n, u)
    this.grid(ns, 1, (i, j) => { const a = i / ns * 6.28318, k = j * r; return [[0, 1, 2].map(q => c[q] + (u[q] * Math.cos(a) + v[q] * Math.sin(a)) * k + n[q] * (1 - j) * r * 0.25), nrm([0, 1, 2].map(q => n[q] + (u[q] * Math.cos(a) + v[q] * Math.sin(a)) * j * 0.6))] }, m)
  }
  wheel(x, y, z, r, w, side, steel) {
    const q = this.q, ns = q === 2 ? 30 : q === 1 ? 14 : 8, h = w / 2, o = side
    if (q === 0) { this.lathe(x, y, z, [[r, -h], [r, h]], 7, M.tyre, o); this.lathe(x, y, z, [[0.001, h], [r * 0.62, h * 0.99], [r * 0.64, h]], 6, steel ? M.steel : M.alloy, o); this.lathe(x, y, z, [[r * 0.62, h], [r, h]], 7, M.tyre, o); return }
    if (q < 2) {
      this.lathe(x, y, z, [[r * 0.62, h], [r * 0.95, h], [r, h * 0.7], [r, -h * 0.7], [r * 0.9, -h]], ns, M.tyre, o)
      this.lathe(x, y, z, [[0.001, h * 0.7], [r * 0.3, h * 0.72], [r * 0.64, h * 0.9]], ns, steel ? M.steel : M.alloy, o); return
    }
    this.lathe(x, y, z, [[r * 0.63, h * 0.86], [r * 0.7, h], [r * 0.86, h * 1.02], [r * 0.96, h * 0.9], [r, h * 0.66], [r, h * 0.12], [r * 0.985, h * 0.06], [r, 0], [r, -h * 0.66], [r * 0.96, -h * 0.9], [r * 0.7, -h]], ns, M.tyre, o)
    this.lathe(x, y, z, [[r * 0.655, h * 0.9], [r * 0.63, h * 0.94], [r * 0.6, h * 0.86], [r * 0.57, h * 0.2], [r * 0.55, -h * 0.5]], ns, steel ? M.steel : M.alloy, o)
    if (steel) {
      this.lathe(x, y, z, [[0.001, h * 0.95], [r * 0.12, h * 0.92], [r * 0.2, h * 0.7], [r * 0.26, h * 0.5], [r * 0.42, h * 0.62], [r * 0.5, h * 0.55], [r * 0.6, h * 0.5]], ns, M.steel, o)
      for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; this.disc([x + Math.cos(a) * r * 0.47, y + Math.sin(a) * r * 0.47, z + o * h * 0.6], [0, 0, o], r * 0.05, 8, M.gap) }
    } else {
      this.lathe(x, y, z, [[0.001, h * 0.05], [r * 0.56, h * 0.05]], ns, M.gap, o)
      this.lathe(x, y, z, [[0.001, h * 0.2], [r * 0.42, h * 0.2]], 20, M.steel, o)
      this.lathe(x, y, z, [[0.001, h * 0.84], [r * 0.08, h * 0.83], [r * 0.14, h * 0.74], [r * 0.15, h * 0.2]], 14, M.alloy, o)
      for (let k = 0; k < 5; k++) for (const sp of [-0.1, 0.1]) {
        const a = k / 5 * 6.28318 + 1.5708, ca = Math.cos(a), sa = Math.sin(a)
        const S = (rr, t, zz) => [x + (ca * rr - sa * t) * r, y + (sa * rr + ca * t) * r, z + o * h * zz]
        const w0 = 0.045, w1 = 0.055, c0 = sp * 0.6, c1 = sp * 1.5
        this.grid(3, 1, (i, j) => { const e = [-1, -1, 1, 1][i], d = [1, 0, 0, 1][i]; const rr = j ? 0.6 : 0.1, cc = j ? c1 : c0, ww = j ? w1 : w0; return [S(rr, cc + e * ww, (j ? 0.88 : 0.78) - d * 0.45), nrm([-sa * e * 0.5, ca * e * 0.5, o * (d ? 0.3 : 1)])] }, M.alloy)
      }
    }
  }
}

function polyline(pts, r) { // smoothed piecewise-linear function with linear extrapolation
  const s = [...pts].sort((a, b) => a[0] - b[0]), n = s.length
  const L = x => { let i = 0; while (i < n - 2 && x > s[i + 1][0]) i++; const a = s[i], b = s[i + 1]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0] || 1) }
  return r ? x => (L(x - r) + L(x - r * 0.5) * 2 + L(x) * 2 + L(x + r * 0.5) * 2 + L(x + r)) / 8 : L
}

// lofted car shell. s: spec (see SPEC), ox: x offset
export function shell(b, s, ox = 0) {
  const q = b.q, xe = s.L / 2, W0 = s.W / 2, Ra = s.R + (s.archGap ?? 0.055), top0 = polyline(s.top, s.ts ?? 0.12)
  const cf = s.cf ?? 0.2, lf = s.lf ?? 0.38, cr = s.cr ?? 0.15, lr = s.lr ?? 0.28, dl = s.lip ?? 0.1, ll = s.lipL ?? 0.2, bf = s.bf ?? 0.09, br = s.br ?? 0.06
  const el = u => u <= 0 ? 0 : 1 - Math.sqrt(Math.max(0, 1 - Math.min(1, u) ** 2))
  const hw = x => W0 - cf * el((x - (xe - lf)) / lf) - cr * el((-x - (xe - lr)) / lr)
  const ytop = x => top0(x) - dl * el((x - (xe - ll)) / ll) - (s.lipR ?? dl * 0.7) * el((-x - (xe - ll)) / ll)
  const sd = s.sd ?? 0.075, rz = s.rz ?? 0.14, y0 = s.sill ?? 0.2
  const inG = x => x > s.gh[0] && x < s.gh[3]
  const ysh = x => ytop(x) - sd
  const prof = (y, x) => { const t = (y - y0) / (ysh(x) - y0); return s.boxy ? 1 - 0.028 * Math.max(0, 1 - t / 0.5) ** 2 - 0.03 * Math.max(0, (t - 0.6) / 0.4) ** 2 : 1 - 0.055 * Math.max(0, 1 - t / 0.5) ** 2 - 0.045 * Math.max(0, (t - 0.55) / 0.45) ** 2 + 0.009 * Math.exp(-(((t - 0.76) / 0.05) ** 2)) - 0.012 * Math.exp(-(((t - 0.3) / 0.1) ** 2)) }
  const Z = (x, y) => hw(x) * prof(y, x)
  const yb = x => { for (const w of s.wheels) { const d = Math.abs(x - w); if (d < Ra) return Math.max(y0, s.R + Math.sqrt(Ra * Ra - d * d)) } return y0 + (Math.abs(x) > xe - 0.35 ? 0.05 * (Math.abs(x) - xe + 0.35) / 0.35 : 0) }
  const NS = [2, 7, 13][q], NC = [1, 2, 5][q], NT = [1, 3, 5][q], crown = s.crown ?? 0.035
  const pt = (x, j) => {
    if (j <= NS) { const y = lerp(yb(x), ysh(x), j / NS); return [x, y, Z(x, y)] }
    const zs = Z(x, ysh(x)), yt = ytop(x) - crown
    if (j <= NS + NC) { const a = (j - NS) / NC * Math.PI / 2; return [x, ysh(x) + (yt - ysh(x)) * Math.sin(a), zs - rz * (1 - Math.cos(a))] }
    const t = (j - NS - NC) / NT, z = (zs - rz) * (1 - t); return [x, yt + crown * (1 - (1 - t) ** 2), z]
  }
  const nor = (x, j) => {
    if (j < NS) { const y = lerp(yb(x), ysh(x), j / NS), e = 0.004; return nrm([-(Z(Math.min(xe, x + e), y) - Z(Math.max(-xe, x - e), y)) / (2 * e), -(Z(x, y + e) - Z(x, y - e)) / (2 * e), 1]) }
    const e = 0.004, x1 = Math.min(xe, x + e), x0 = Math.max(-xe, x - e), jm = j === NS ? j + 0.001 : j - 0.02, jp = Math.min(NS + NC + NT, j + 0.02)
    const tu = sub(pt(x1, j), pt(x0, j)), tv = sub(pt(x, jp), pt(x, jm)); let n = crs(tu, tv); if (n[1] < 0) n = n.map(v => -v); return nrm([n[0], n[1], Math.abs(n[2])])
  }
  // stations
  let X = []; const nx = [3, 18, 38][q]; for (let i = 0; i <= nx; i++) X.push(-xe + s.L * i / nx)
  const na = [2, 6, 14][q]
  for (const w of s.wheels) { X = X.filter(x => Math.abs(x - w) > Ra + 0.02); for (let i = 0; i <= na; i++) X.push(w - Math.cos(i / na * Math.PI) * (Ra - 0.0008)); X.push(w - Ra - 0.0008, w + Ra + 0.0008) }
  const ne = [2, 3, 7][q]; for (let i = 1; i < ne; i++) { const u = Math.sin(i / ne * Math.PI / 2); X.push(xe - lf + lf * u, -(xe - lr + lr * u), xe - ll + ll * u, -(xe - ll + ll * u)) }
  X.push(s.gh[0] + 0.05, s.gh[3] - 0.03); X = X.filter(x => x >= -xe && x <= xe).sort((a, c) => a - c).filter((x, i, a) => !i || x - a[i - 1] > 0.0012)
  const NJ = NS + NC + NT, O = p => [p[0] + ox, p[1], p[2]]
  const two = s.two // lower body second colour (e.g. plastic)
  for (const sg of [1, -1]) {
    b.grid(X.length - 1, NJ, (i, j) => { const p = pt(X[i], j), n = nor(X[i], j); return [[p[0] + ox, p[1], p[2] * sg], [n[0], n[1], n[2] * sg]] }, (i, j) => { const xm = (X[i] + X[i + 1]) / 2; return j >= NS + NC && s.gh[3] - s.gh[0] > 0.1 && xm > s.gh[0] + 0.05 && xm < s.gh[3] - 0.03 ? M.inner : two && j < two ? M.black : M.paint })
    // underside / wheel wells
    b.grid(X.length - 1, 1, (i, j) => { const p = pt(X[i], 0); let dy = 0, dx = 0; for (const w of s.wheels) if (Math.abs(X[i] - w) < Ra) { dx = w - X[i]; dy = s.R - p[1] } return [[X[i] + ox, p[1], (p[2] - j * Math.min(p[2], 0.34)) * sg], dy ? nrm([dx, dy, 0]) : [0, -1, 0]] }, M.gap)
    if (q === 2 && !s.noLip) for (const w of s.wheels) b.grid(18, 1, (i, j) => { const a = i / 18 * Math.PI, rr = Ra + (j ? 0.03 : -0.002), x = clamp(w - Math.cos(a) * rr, -xe, xe), y = s.R + Math.sin(a) * rr; return [[x + ox, y, (Z(x, y) + (j ? 0.002 : 0.009)) * sg], nrm([-Math.cos(a) * 0.4, Math.sin(a) * 0.4, 1].map((v, k) => k === 2 ? sg : v))] }, s.lipBlack ? M.black : M.paint)
  }
  b.box(ox, y0 + 0.03, 0, s.L * 0.9, 0.05, s.W * 0.62, 0, M.gap)
  for (const w of s.wheels) b.box(w + ox, s.R + 0.2, 0, Ra * 1.9, 0.4, s.W - 0.62, 0, M.gap)
  // end faces
  const face = (f, z, y) => { // conforming point on front (f=1) / rear (f=-1)
    const c = f > 0 ? cf : cr, l = f > 0 ? lf : lr, bb = f > 0 ? bf : br, k = prof(clamp(y, y0, ysh(f * xe)), f * xe), cw = (W0 - c) * k, az = Math.abs(z)
    if (az <= cw) { const t = az / cw; return xe + bb * (1 - t * t) + (s.bump ?? 0.025) * (1 - t ** 6) * Math.exp(-(((y - y0 - 0.25) / 0.16) ** 4)) }
    const h = clamp((W0 * k - az) / (c * k), 0, 1); return xe - l + l * Math.sqrt(1 - (1 - h) ** 2)
  }
  const fp = (f, z, y, off = 0) => {
    const e = 0.006, dz = (face(f, z + e, y) - face(f, z - e, y)) / (2 * e), dy = clamp((face(f, z, y + e) - face(f, z, y - e)) / (2 * e), -1, 1), n = nrm([1, -dy, -dz]), x = face(f, z, y)
    return [[(x + n[0] * off) * f + ox, y + n[1] * off, z + n[2] * off], [n[0] * f, n[1], n[2]]]
  }
  for (const f of [1, -1]) {
    const nz = [2, 6, 14][q]
    b.grid(NJ, nz, (j, k) => { const p = pt(f * xe, j), z = lerp(-p[2], p[2], k / nz); const r = fp(f, z, p[1]); return [[r[0][0], p[1], z], r[1]] }, (j) => two && j < two ? M.black : M.paint)
  }
  // helpers that conform to the surface
  const H = {
    Z, ysh, ytop, xe, fp,
    patch(f, c4, off, m, uv, n = 6) { // c4: [[z,y] bl, br, tr, tl] in viewer space (z mirrored automatically for the front)
      const nu = q === 2 ? n : q === 1 ? Math.min(3, n) : 1, nv = q === 2 ? 3 : 1
      b.grid(nu, nv, (i, j) => { const u = i / nu, v = j / nv, z = lerp(lerp(c4[0][0], c4[1][0], u), lerp(c4[3][0], c4[2][0], u), v), y = lerp(lerp(c4[0][1], c4[1][1], u), lerp(c4[3][1], c4[2][1], u), v); const r = fp(f, z * -f, y, off); return uv ? [r[0], r[1], lerp(uv[0], uv[2], u), lerp(uv[1], uv[3], v)] : r }, m)
    },
    pair(f, c4, off, m, n) { H.patch(f, c4, off, m, null, n); H.patch(f, c4.map(p => [-p[0], p[1]]), off, m, null, n) },
    lamp(f, z, y, r, m, off = 0.006) { for (const sg of [1, -1]) { const p = fp(f, z * sg, y, off); if (q) { b.disc(p[0], [p[1][0] * 2, p[1][1], p[1][2]], r, q === 2 ? 20 : 8, m) } } },
    side(x0, x1, ya, yb2, off, m, uv, n = 4) {
      for (const sg of [1, -1]) b.grid(q === 2 ? n : 1, q === 2 ? 2 : 1, (i, j) => {
        const u = i / (q === 2 ? n : 1), v = j / (q === 2 ? 2 : 1), x = lerp(x0, x1, u), y = lerp(typeof ya === 'function' ? ya(x) : ya, typeof yb2 === 'function' ? yb2(x) : yb2, v), e = 0.01
        return [[x + ox, y, (Z(x, y) + off) * sg], nrm([-(Z(x + e, y) - Z(x - e, y)) / (2 * e), -(Z(x, y + e) - Z(x, y - e)) / (2 * e), 1]).map((k, t) => t === 2 ? k * sg : k), ...(uv ? [lerp(uv[0], uv[2], sg > 0 ? u : 1 - u), lerp(uv[1], uv[3], v)] : [])]
      }, m)
    },
    gapV(x, ya, yb2, w = 0.007, lean = 0) { if (q === 2) for (const sg of [1, -1]) b.grid(8, 1, (i, j) => { const y = lerp(ya, yb2, i / 8), X1 = x + lean * (i / 8) + (j - 0.5) * w; return [[X1 + ox, y, (Z(X1, y) + 0.0022) * sg], [0, 0, sg]] }, M.gap) },
    gapTop(x, w = 0.008) { if (q === 2) b.grid(1, 12, (i, k) => { const X1 = x + (i - 0.5) * w, zm = Z(x, ysh(x)) - rz * 0.6, z = lerp(-zm, zm, k / 12), zc = Z(x, ysh(x)) - rz, y = Math.abs(z) < zc ? ytop(X1) - crown + crown * (1 - (z / zc) ** 2) : ysh(X1) + (sd - crown) * Math.sqrt(Math.max(0, 1 - ((Math.abs(z) - zc) / rz) ** 2)); return [[X1 + ox, y + 0.0025, z], [0, 1, 0]] }, M.gap) },
    gapHood(x0, x1) { if (q === 2) for (const sg of [1, -1]) b.grid(12, 1, (i, j) => { const x = lerp(x0, x1, i / 12), z = Z(x, ysh(x)) - rz * 0.75 + j * 0.008, k = (Z(x, ysh(x)) - rz * 0.75 - (Z(x, ysh(x)) - rz)) / rz; return [[x + ox, ysh(x) + (sd - crown) * Math.sqrt(1 - k * k) + 0.003, z * sg], [0, 0.9, 0.4 * sg]] }, M.gap) },
    bar(f, ya, yb2, th, zlim, m) { // bumper bar that wraps round the end
      const nz = q === 2 ? 22 : q === 1 ? 8 : 3, prf = [[0, ya], [th, ya + 0.012], [th * 1.05, (ya + yb2) / 2], [th, yb2 - 0.012], [0, yb2]]
      b.grid(nz, 4, (i, j) => { const z = Math.sin((i / nz - 0.5) * Math.PI) * zlim, r = fp(f, z, (ya + yb2) / 2, prf[j][0] + 0.002); return [[r[0][0], prf[j][1], r[0][2]], nrm([r[1][0], (j - 2) * 0.5, r[1][2]])] }, m)
    },
  }
  // ---- greenhouse
  if (!s.noGreen) {
    const [g0, g1, g2, g3] = s.gh, yr = s.H - 0.02, tum = s.tum ?? 0.15, bow = s.bow ?? 0.1, bowR = s.bowR ?? 0.07, zin = s.zin ?? 0.055
    const sm = Math.min(0.09, (g1 - g0) * 0.35, (g3 - g2) * 0.3), base = x => ytop(x) - crown - 0.012
    const G0 = polyline([[g0, base(g0)], [g1, yr - (s.rdr ?? 0.05)], [lerp(g1, g2, 0.55), yr], [g2, yr - (s.rdf ?? 0.035)], [g3, base(g3)]], sm)
    const G = x => Math.max(base(x), G0(x)), slope = x => (G0(x + 0.02) - G0(x - 0.02)) / 0.04
    const wB = x => Z(clamp(x, -xe + 0.12, xe), ysh(x)) - zin, Zg = (x, y) => { const t = clamp((y - base(x)) / (yr - base(x)), 0, 1); return wB(x) - tum * (0.75 * t + 0.25 * t * t) }
    const off = x => (s.goff ?? 0.06) * Math.min(2.4, Math.hypot(1, slope(x))), gb = 0.03
    const NGs = [1, 2, 4][q], NR = [1, 2, 4][q], NTp = [1, 3, 6][q], rr = s.rr ?? 0.07
    const J = 1 + NGs + 1 + NR + 1 + NTp // trim, glass, rail, round, edge, top
    const p2 = (x, j) => {
      const y1 = base(x), yT = G(x), h = yT - y1, rh = Math.min(rr * 0.8, h * 0.5), ya = y1 + Math.min(gb, h * 0.2), yg = Math.max(ya, yT - Math.max(off(x), rh)), yR = yT - rh
      if (j === 0) return [x, y1, Zg(x, y1)]
      if (j <= 1 + NGs) { const y = lerp(ya, yg, (j - 1) / NGs); return [x, y, Zg(x, y)] }
      if (j <= 2 + NGs) return [x, yR, Zg(x, yR)]
      const zR = Zg(x, yR); if (j <= 2 + NGs + NR) { const a = (j - 2 - NGs) / NR * Math.PI / 2; return sh(x, yR + rh * Math.sin(a), zR - rr * (1 - Math.cos(a)), zR) }
      const zi = zR - rr, ze = zi - 0.035; const jj = j - 3 - NGs - NR
      const z = jj === 0 ? ze : ze * (1 - jj / NTp); return sh(x, yT + 0.022 * Math.min(1, h * 3) * (1 - (z / zi) ** 2), z, zR)
    }
    const sh = (x, y, z, w) => { const kf = clamp((x - g2 + 0.15) / Math.max(0.2, g3 - g2), 0, 1), kr = clamp((g1 + 0.1 - x) / Math.max(0.15, g1 - g0), 0, 1); return [x + (bow * kf - bowR * kr) * (1 - (z / w) ** 2), y, z] }
    let S = []; const nseg = [[1, 3, 1], [4, 8, 4], [8, 14, 9]][q]
    for (let i = 0; i <= nseg[0]; i++) S.push(lerp(g0, g1, i / nseg[0])); for (let i = 1; i < nseg[1]; i++) S.push(lerp(g1, g2, i / nseg[1])); for (let i = 0; i <= nseg[2]; i++) S.push(lerp(g2, g3, i / nseg[2]))
    if (q) for (const p of s.pil) S.push(p[0], p[1]); S = S.filter(x => x >= g0 && x <= g3).sort((a, c) => a - c).filter((x, i, a) => !i || x - a[i - 1] > 0.004)
    for (const sg of [1, -1]) b.grid(S.length - 1, J, (i, j) => {
      const x = S[i], p = p2(x, j), e = 0.006; let tu = sub(p2(Math.min(g3, x + e), j), p2(Math.max(g0, x - e), j)), n
      if (j <= 2 + NGs) { const y = p[1]; n = [-(Zg(x + e, y) - Zg(x - e, y)) / (2 * e), tum * 0.9 / (yr - base(x)), 1] } else {
        const tv = sub(p2(x, Math.min(J, j + 1)), p2(x, j - 1)); n = crs(tu, tv); if (n[1] < 0 || (Math.abs(n[1]) < 1e-9 && n[2] < 0)) n = n.map(v => -v); n[2] = Math.abs(n[2]) }
      n = nrm(n); return [[p[0] + ox, p[1], p[2] * sg], [n[0], n[1], n[2] * sg]]
    }, (i, j) => {
      const xm = (S[i] + S[i + 1]) / 2
      if (j === 0) return M.black
      if (j <= NGs) { for (const p of s.pil) if (xm > p[0] && xm < p[1]) return p[2] === 'b' ? M.gloss : M.paint; return xm > g3 - 0.05 ? M.paint : M.glass }
      if (j < 3 + NGs + NR) return M.paint
      const hR = (G(xm) - base(xm)) / (yr - base(xm)), front = xm > g2, rear = xm < g1
      if ((front || rear) && hR < 0.93) { if (rear && s.noRear) return M.paint; if (j === 2 + NGs + NR) return M.gloss; return hR < (rear ? 0.09 : 0.05) ? M.gloss : M.glass }
      return M.paint
    })
    if (q === 2) {
      for (const [z0, z1] of [[-0.55, 0.05], [0.0, 0.58]]) { const P = t => { const x = g3 - 0.05 - t * 0.09, z = lerp(z0, z1, t), k = p2(x, J)[1], w = wB(x); return [x + bow * 0.95 * (1 - (z / w) ** 2) + ox + 0.012, k + 0.012 - 0.02 * (z / w) ** 2, z] }; b.grid(8, 1, (i, j) => { const p = P(i / 8); return [[p[0] + j * 0.018, p[1] - j * 0.006, p[2]], [0.5, 0.86, 0]] }, M.black) }
      const by = base(0)
      for (const [sx, two2] of s.seats ?? [[0.05, 1], [-0.85, 0]]) for (const z of two2 ? [-0.36, 0.36] : [-0.42, 0, 0.42]) { b.box(sx + ox, by + 0.05, z * (s.W / 1.8), 0.13, 0.24, 0.42, 0.05, M.seat); b.box(sx - 0.03 + ox, by + 0.25, z * (s.W / 1.8), 0.09, 0.15, 0.24, 0.04, M.seat) }
      b.box(g3 - 0.42 + ox, by + 0.0, 0, 0.35, 0.1, s.W - 0.42, 0.04, M.dark)
      b.lathe(g3 - 0.62 + ox, by + 0.04, -0.36 * (s.W / 1.8), [[0.17, 0.012], [0.185, 0], [0.17, -0.012], [0.158, 0], [0.17, 0.012]], 18, M.dark, 1, 0)
      if (s.mirror !== false) b.box(g2 + 0.18 + ox, yr - 0.16, 0, 0.03, 0.06, 0.22, 0.012, M.black)
      if (!s.boxy) b.box(g1 + 0.12 + ox, yr + 0.035, 0, 0.13, 0.05, 0.035, 0.015, M.paint)
    }
    if (q) for (const sg of [1, -1]) { // door mirrors
      const mx = (s.mx ?? g3 - 0.42) + ox, my = base(mx - ox) + (s.my ?? 0.1), mz = wB(mx - ox) + 0.12
      b.box(mx, my, mz * sg, 0.1, s.mh ?? 0.13, 0.2, 0.045, s.boxy ? M.black : s.mb ? M.black : M.paint); b.box(mx - 0.045, my, mz * sg, 0.02, (s.mh ?? 0.13) * 0.78, 0.165, 0.005, M.chrome); b.box(mx, my - 0.06, (mz - 0.13) * sg, 0.05, 0.03, 0.12, 0.01, M.black)
    }
    H.G = G; H.wB = wB; H.Zg = Zg; H.base = base
  }
  return H
}

const WG = 0.2
function doors(H, s) {
  const a = (s.sill ?? 0.2) + 0.07
  for (const [x, lean] of s.doors) H.gapV(x, a, H.ysh(x) + 0.03, 0.007, lean || 0)
  if (s.doors.length > 1) { const xs = s.doors.map(d => d[0]), x0 = Math.min(...xs), x1 = Math.max(...xs); H.side(x0, x1, a - 0.004, a + 0.003, 0.0022, M.gap, null, 14) }
  for (const x of s.handles) { const y = H.ysh(x) - 0.12; H.side(x - 0.1, x + 0.1, y - 0.022, y + 0.022, 0.003, M.gap); H.side(x - 0.095, x + 0.095, y - 0.012, y + 0.014, 0.026, s.boxy ? M.black : M.paint) }
}
const wheels = (b, s, ox = 0) => { if (b.q < 2) for (const x of s.wheels) for (const sg of [1, -1]) b.wheel(x + ox, s.R, sg * (s.W / 2 - WG / 2 - 0.02), s.R, WG, sg, s.steel) }
const rail = (b, s, H) => { if (b.q === 2 && s.rails) for (const sg of [1, -1]) b.box((s.gh[1] + s.gh[2]) / 2, s.H + 0.03, sg * (H.wB(0) - 0.24), s.gh[2] - s.gh[1] - 0.15, 0.03, 0.03, 0.012, M.black) }

function modern(b, s) {
  const H = shell(b, s), w = s.W / 2, fy = s.fy ?? 0.66, ry = s.ry ?? 0.82
  doors(H, s); H.gapHood(s.gh[3] - 0.02, H.xe - 0.24); H.gapTop(H.xe - 0.23); if (s.trunk) H.gapTop(s.gh[0] - 0.05)
  // front: headlights, grille, lower intake, fogs
  const hl = [[w * 0.52, fy - 0.075], [w * 0.985, fy - 0.03], [w * 0.955, fy + 0.085], [w * 0.55, fy + 0.03]]
  H.pair(1, hl, 0.004, M.gloss, 10)
  H.pair(1, [[w * 0.55, fy - 0.062], [w * 0.955, fy - 0.02], [w * 0.93, fy + 0.066], [w * 0.575, fy + 0.018]], 0.007, M.bowl, 10)
  H.lamp(1, w * 0.665, fy - 0.012, 0.043, M.head, 0.018); H.lamp(1, w * 0.8, fy + 0.012, 0.038, M.head, 0.018)
  H.pair(1, [[w * 0.55, fy - 0.074], [w * 0.97, fy - 0.03], [w * 0.965, fy - 0.014], [w * 0.55, fy - 0.058]], 0.011, M.head, 10)
  H.patch(1, [[-w * 0.5, fy - 0.075], [w * 0.5, fy - 0.075], [w * 0.52, fy + 0.03], [-w * 0.52, fy + 0.03]], 0.004, M.tex, UV.grille, 10)
  H.patch(1, [[-w * 0.5, fy + 0.018], [w * 0.5, fy + 0.018], [w * 0.52, fy + 0.034], [-w * 0.52, fy + 0.034]], 0.01, M.chrome, null, 10)
  H.lamp(1, 0.0, fy - 0.022, 0.048, M.chrome, 0.012)
  H.patch(1, [[-w * 0.56, 0.27], [w * 0.56, 0.27], [w * 0.5, 0.41], [-w * 0.5, 0.41]], 0.004, M.tex, UV.grille, 10)
  H.pair(1, [[w * 0.66, 0.3], [w * 0.88, 0.32], [w * 0.86, 0.42], [w * 0.68, 0.4]], 0.004, M.black); H.lamp(1, w * 0.77, 0.36, 0.035, M.bowl, 0.012)
  H.patch(1, [[-0.26, 0.435], [0.26, 0.435], [0.26, 0.548], [-0.26, 0.548]], 0.014, M.plate, UV.plate)
  // rear
  const tz = s.trunk ? 0.5 : 0.66
  H.pair(-1, [[w * tz, ry - 0.07], [w * 0.99, ry - 0.09], [w * 0.975, ry + 0.07], [w * tz, ry + 0.055]], 0.004, M.tail, 10)
  H.pair(-1, [[w * (tz + 0.04), ry - 0.045], [w * 0.8, ry - 0.05], [w * 0.8, ry - 0.012], [w * (tz + 0.04), ry - 0.008]], 0.009, M.rev, 4); H.pair(-1, [[w * 0.82, ry - 0.05], [w * 0.95, ry - 0.055], [w * 0.95, ry - 0.015], [w * 0.82, ry - 0.012]], 0.009, M.amber, 4)
  if (b.q === 2) {
    const gl = (a, c, y) => H.patch(-1, [[a, y - 0.004], [c, y - 0.004], [c, y + 0.004], [a, y + 0.004]], 0.003, M.gap, null, 12)
    gl(-w * 0.72, w * 0.72, 0.565); for (const k of [-1, 1]) H.patch(-1, [[k * w * 0.72, 0.565], [k * w * 0.72 + 0.008, 0.565], [k * w * 0.72 + 0.008, ry - 0.08], [k * w * 0.72, ry - 0.08]], 0.003, M.gap, null, 1)
  }
  const py = s.trunk ? 0.7 : 0.66; H.patch(-1, [[-0.29, py - 0.075], [0.29, py - 0.075], [0.31, py + 0.075], [-0.31, py + 0.075]], 0.003, M.black)
  H.patch(-1, [[-0.26, py - 0.057], [0.26, py - 0.057], [0.26, py + 0.057], [-0.26, py + 0.057]], 0.012, M.plate, UV.plate)
  H.patch(-1, [[-0.3, py + 0.075], [0.3, py + 0.075], [0.3, py + 0.095], [-0.3, py + 0.095]], 0.012, M.chrome); H.lamp(-1, 0, ry + 0.045, 0.04, M.chrome, 0.01)
  H.patch(-1, [[-w * 0.78, 0.24], [w * 0.78, 0.24], [w * 0.74, 0.36], [-w * 0.74, 0.36]], 0.005, M.black, null, 10); H.pair(-1, [[w * 0.7, 0.42], [w * 0.86, 0.42], [w * 0.86, 0.45], [w * 0.7, 0.45]], 0.006, M.tail)
  if (b.q === 2) { b.lathe(-H.xe - 0.02, 0.27, 0.45, [[0.028, 0.06], [0.032, 0.06], [0.032, -0.08], [0.028, 0.055]], 12, M.chrome, -1, 0) }
  H.side(s.wheels[1] + 0.42, s.wheels[0] - 0.42, 0.21, 0.26, 0.006, M.black, null, 10)
  H.side(s.wheels[0] - 0.62, s.wheels[0] - 0.52, 0.72, 0.745, 0.006, M.amber)
  rail(b, s, H); wheels(b, s)
}

function classic(b, s) {
  const H = shell(b, s), w = s.W / 2, fy = s.fy ?? 0.67, ry = s.ry ?? 0.72, bm = s.merc ? M.chrome : M.black
  doors(H, s); H.gapHood(s.gh[3] - 0.02, H.xe - 0.06); if (!s.wagon) { H.gapTop(s.gh[0] - 0.07); H.gapHood(s.gh[0] - 0.08, -H.xe + 0.06) } H.gapTop(s.gh[3] + 0.06)
  H.bar(1, 0.36, 0.5, 0.075, w * 0.992, bm); H.bar(-1, 0.38, 0.52, 0.075, w * 0.992, bm)
  if (s.merc) {
    H.patch(1, [[-0.31, 0.53], [0.31, 0.53], [0.31, 0.85], [-0.31, 0.85]], 0.03, M.chrome); H.patch(1, [[-0.285, 0.55], [0.285, 0.55], [0.285, 0.81], [-0.285, 0.81]], 0.036, M.tex, UV.slat); H.patch(1, [[-0.008, 0.55], [0.008, 0.55], [0.008, 0.81], [-0.008, 0.81]], 0.042, M.chrome, null, 1); for (const k of [-1, 1]) H.patch(1, [[k * 0.47 - 0.13, 0.55], [k * 0.47 + 0.13, 0.55], [k * 0.47 + 0.13, 0.8], [k * 0.47 - 0.13, 0.8]], 0.008, M.tex, UV.slat)
    if (b.q === 2) { b.lathe(H.xe - 0.02, 0.98, 0, [[0.036, 0.004], [0.042, 0], [0.036, -0.004], [0.034, 0], [0.036, 0.004]], 18, M.chrome, 1, 0); b.box(H.xe - 0.02, 0.93, 0, 0.012, 0.05, 0.012, 0.003, M.chrome) }
    H.pair(1, [[w * 0.62, 0.55], [w * 0.9, 0.55], [w * 0.9, 0.81], [w * 0.62, 0.81]], 0.016, M.chrome); H.pair(1, [[w * 0.64, 0.565], [w * 0.88, 0.565], [w * 0.88, 0.795], [w * 0.64, 0.795]], 0.022, M.bowl)
    H.lamp(1, w * 0.76, 0.72, 0.075, M.head, 0.03); H.lamp(1, w * 0.76, 0.605, 0.042, M.amber, 0.03)
    H.side(-H.xe + 0.2, H.xe - 0.25, 0.555, 0.575, 0.008, M.chrome, null, 24)
    H.pair(-1, [[w * 0.55, 0.6], [w * 0.93, 0.6], [w * 0.93, 0.76], [w * 0.55, 0.76]], 0.01, M.tail); H.pair(-1, [[w * 0.55, 0.6], [w * 0.68, 0.6], [w * 0.68, 0.76], [w * 0.55, 0.76]], 0.014, M.rev); H.pair(-1, [[w * 0.53, 0.76], [w * 0.95, 0.76], [w * 0.95, 0.775], [w * 0.53, 0.775]], 0.014, M.chrome)
  } else {
    H.patch(1, [[-w * 0.9, fy - 0.1], [w * 0.9, fy - 0.1], [w * 0.9, fy + 0.085], [-w * 0.9, fy + 0.085]], 0.005, M.black, null, 10)
    H.patch(1, [[-w * 0.46, fy - 0.075], [w * 0.46, fy - 0.075], [w * 0.46, fy + 0.07], [-w * 0.46, fy + 0.07]], 0.01, M.tex, UV.slat)
    H.pair(1, [[w * 0.5, fy - 0.085], [w * 0.86, fy - 0.085], [w * 0.86, fy + 0.07], [w * 0.5, fy + 0.07]], 0.012, M.bowl); H.pair(1, [[w * 0.53, fy - 0.07], [w * 0.83, fy - 0.07], [w * 0.83, fy + 0.055], [w * 0.53, fy + 0.055]], 0.018, M.head)
    H.pair(1, [[w * 0.87, fy - 0.085], [w * 0.985, fy - 0.085], [w * 0.985, fy + 0.07], [w * 0.87, fy + 0.07]], 0.01, M.amber)
    H.side(-H.xe + 0.12, H.xe - 0.14, 0.5, 0.545, 0.012, M.black, null, 24)
    const tz = s.wagon ? 0.72 : 0.5
    H.pair(-1, [[w * tz, ry - 0.09], [w * 0.95, ry - 0.09], [w * 0.95, ry + 0.09], [w * tz, ry + 0.09]], 0.008, M.black); H.pair(-1, [[w * (tz + 0.02), ry - 0.08], [w * 0.8, ry - 0.08], [w * 0.8, ry + 0.08], [w * (tz + 0.02), ry + 0.08]], 0.014, M.tail); H.pair(-1, [[w * 0.81, ry - 0.08], [w * 0.94, ry - 0.08], [w * 0.94, ry + 0.0], [w * 0.81, ry]], 0.014, M.amber); H.pair(-1, [[w * 0.81, ry + 0.005], [w * 0.94, ry + 0.005], [w * 0.94, ry + 0.08], [w * 0.81, ry + 0.08]], 0.014, M.rev)
    H.patch(-1, [[w * 0.12, 0.835], [w * 0.4, 0.835], [w * 0.4, 0.87], [w * 0.12, 0.87]], 0.006, M.tex, s.wagon ? UV.kartal : UV.sahin)
  }
  H.patch(1, [[-0.26, 0.375], [0.26, 0.375], [0.26, 0.487], [-0.26, 0.487]], 0.094, M.plate, UV.plate); const py = 0.68
  H.patch(-1, [[-0.26, py - 0.057], [0.26, py - 0.057], [0.26, py + 0.057], [-0.26, py + 0.057]], 0.012, M.plate, UV.plate)
  if (b.q === 2) b.lathe(-H.xe - 0.02, 0.24, 0.4, [[0.02, 0.06], [0.024, 0.06], [0.024, -0.1], [0.02, 0.05]], 10, M.steel, -1, 0)
  if (s.rack && b.q) { for (const x of [-1.5, -0.9, -0.3]) b.box(x, s.H + 0.07, 0, 0.03, 0.03, 1.15, 0.01, M.galv); for (const z of [-0.55, 0.55]) b.box(-0.9, s.H + 0.07, z, 1.6, 0.03, 0.03, 0.01, M.galv) }
  wheels(b, s)
}

function van(b, s) {
  const H = shell(b, s), w = s.W / 2, fy = s.fy, big = s.L > 5
  doors(H, s); H.gapHood(s.gh[3] - 0.02, H.xe - 0.16); H.gapTop(H.xe - 0.15)
  H.pair(1, [[w * 0.6, fy - 0.13], [w * 0.985, fy - 0.09], [w * 0.97, fy + 0.13], [w * 0.7, fy + 0.07]], 0.004, M.gloss, 10); H.pair(1, [[w * 0.63, fy - 0.11], [w * 0.955, fy - 0.075], [w * 0.945, fy + 0.105], [w * 0.72, fy + 0.055]], 0.008, M.bowl, 10)
  H.lamp(1, w * 0.76, fy - 0.03, 0.062, M.head, 0.02); H.lamp(1, w * 0.88, fy + 0.03, 0.045, M.amber, 0.018)
  H.patch(1, [[-w * 0.58, fy - 0.12], [w * 0.58, fy - 0.12], [w * 0.66, fy + 0.06], [-w * 0.66, fy + 0.06]], 0.004, M.tex, UV.slat, 10); H.lamp(1, 0, fy - 0.02, big ? 0.085 : 0.06, M.chrome, 0.016)
  H.bar(1, 0.27, big ? 0.6 : 0.54, 0.03, w * 0.985, M.black); H.patch(1, [[-w * 0.55, fy - 0.24], [w * 0.55, fy - 0.24], [w * 0.55, fy - 0.16], [-w * 0.55, fy - 0.16]], 0.004, M.tex, UV.grille, 10); H.bar(-1, 0.32, 0.55, 0.05, w * 0.985, M.black)
  H.patch(1, [[-0.26, 0.4], [0.26, 0.4], [0.26, 0.512], [-0.26, 0.512]], 0.046, M.plate, UV.plate)
  H.pair(-1, [[w * 0.86, 0.72], [w * 0.985, 0.72], [w * 0.985, 1.16], [w * 0.86, 1.16]], 0.006, M.tail); H.pair(-1, [[w * 0.87, 0.86], [w * 0.975, 0.86], [w * 0.975, 0.95], [w * 0.87, 0.95]], 0.01, M.amber)
  if (b.q === 2) H.patch(-1, [[-0.004, 0.56], [0.004, 0.56], [0.004, H.ytop(-H.xe)], [-0.004, H.ytop(-H.xe)]], 0.003, M.gap, null, 1)
  H.patch(-1, [[-0.62, 0.7], [-0.1, 0.7], [-0.1, 0.812], [-0.62, 0.812]], 0.01, M.plate, UV.plate)
  H.side(-H.xe + 0.35, s.wheels[0] - 0.5, 0.55, 0.63, 0.012, M.black, null, 16)
  if (big) {
    H.side(-H.xe + 0.4, 1.35, 0.8, 0.98, 0.006, M.tex, UV.seyd, 10)
    const y0 = 2.2, y1 = 2.42; for (const sg of [1, -1]) b.grid(6, 1, (i, j) => { const u = i / 6, x = lerp(-2.5, 0.9, u), y = lerp(y0, y1, j); return [[x, y, (H.Zg(x, y) + 0.006) * sg], [0, 0.15, sg], lerp(UV.konya[0], UV.konya[2], sg > 0 ? u : 1 - u), lerp(UV.konya[1], UV.konya[3], j)] }, M.tex)
    b.box(1.35, s.H + 0.09, 0, 0.14, 0.2, 1.1, 0.03, M.white); b.grid(1, 1, (i, j) => [[1.424, s.H + 0.01 + j * 0.16, 0.5 - i], [1, 0, 0], lerp(UV.seyd[0], UV.seyd[2], i), lerp(UV.seyd[1], UV.seyd[3], j)], M.tex)
    if (b.q) b.box(-1.0, s.H + 0.08, 0, 1.1, 0.18, 1.0, 0.06, M.white)
  } else rail(b, s, H)
  wheels(b, s)
}

const CAB = { L: 1.95, W: 2.0, H: 2.35, R: 0.4, sill: 0.42, wheels: [0.05], top: [[-0.975, 1.42], [0.7, 1.42], [0.975, 1.4]], gh: [-0.9, -0.82, 0.62, 0.93], pil: [[-0.9, -0.5, 'p'], [0.55, 0.61, 'b']], tum: 0.1, cf: 0.12, lf: 0.16, cr: 0.03, lr: 0.05, bf: 0.06, br: 0, lip: 0.03, lipL: 0.06, boxy: true, bow: 0.05, bowR: 0, noRear: true, doors: [[-0.55], [0.62]], handles: [-0.4], seats: [[-0.35, 1]], mx: 0.72, my: 0.32, mh: 0.32 }
function cab(b, ox, s = CAB) {
  const H = shell(b, s, ox), w = s.W / 2, k = { ...s }
  doors(H, k); H.bar(1, 0.42, 0.68, 0.05, w * 0.98, M.black); H.patch(1, [[-w * 0.6, 0.95], [w * 0.6, 0.95], [w * 0.6, 1.25], [-w * 0.6, 1.25]], 0.005, M.tex, UV.slat); H.lamp(1, 0, 1.1, 0.07, M.chrome, 0.016)
  H.pair(1, [[w * 0.6, 0.72], [w * 0.97, 0.72], [w * 0.97, 0.9], [w * 0.6, 0.9]], 0.006, M.bowl); H.lamp(1, w * 0.74, 0.81, 0.07, M.head, 0.016); H.lamp(1, w * 0.91, 0.81, 0.04, M.amber, 0.014)
  H.patch(1, [[-0.26, 0.5], [0.26, 0.5], [0.26, 0.612], [-0.26, 0.612]], 0.066, M.plate, UV.plate)
}
function rearLamps(b, x, y, w) { for (const sg of [1, -1]) { b.box(x, y, sg * w, 0.05, 0.12, 0.34, 0.01, M.tail); b.box(x - 0.012, y, sg * (w + 0.09), 0.05, 0.09, 0.1, 0.01, M.amber) } b.grid(1, 1, (i, j) => [[x - 0.05, y - 0.06 + j * 0.112, -0.26 + i * 0.52], [-1, 0, 0], lerp(UV.plate[0], UV.plate[2], i), lerp(UV.plate[1], UV.plate[3], j)], M.plate); b.box(x + 0.02, y - 0.22, 0, 0.08, 0.1, w * 2 + 0.3, 0.02, M.black) }
function hw(b, list, r, w) { if (b.q < 2) for (const [x, z] of list) b.wheel(x, r, z, r, w, Math.sign(z), true) }
const TRUCK_W = [[2.1, 0.86], [2.1, -0.86], [-1.65, 0.8], [-1.65, -0.8]], TANK_W = [[2.75, 0.98], [2.75, -0.98], [-1.7, 0.92], [-1.7, -0.92], [-2.8, 0.92], [-2.8, -0.92]]
function truck(b) {
  cab(b, 2.05); b.box(-0.5, 0.72, 0, 5.4, 0.18, 0.8, 0.01, M.dark); b.box(-1.0, 1.88, 0, 4.1, 2.0, 2.12, 0.03, M.white)
  if (b.q) { for (const y of [0.9, 2.86]) b.box(-1.0, y, 0, 4.13, 0.07, 2.15, 0.012, M.galv); for (const x of [-3.03, 1.03]) for (const z of [-1.05, 1.05]) b.box(x, 1.88, z, 0.07, 2.0, 0.07, 0.012, M.galv) }
  if (b.q === 2) { for (let i = 1; i < 8; i++) for (const z of [-1.062, 1.062]) b.box(-3.05 + i * 0.51, 1.88, z, 0.02, 1.9, 0.008, 0, M.galv); b.box(-3.055, 1.88, 0, 0.012, 1.9, 0.02, 0, M.gap); for (const z of [-0.25, 0.25]) b.box(-3.07, 1.88, z, 0.03, 1.85, 0.03, 0.01, M.galv); for (const z of [-0.9, 0.9]) { b.box(0.3, 0.62, z, 0.9, 0.3, 0.3, 0.04, M.galv); b.box(-1.65, 0.86, z, 1.0, 0.05, 0.34, 0.01, M.black) } }
  rearLamps(b, -3.06, 0.72, 0.8); hw(b, TRUCK_W, 0.4, 0.24)
}
const TCAB = { ...CAB, L: 2.1, W: 2.35, H: 2.75, R: 0.48, sill: 0.5, wheels: [0.1], top: [[-1.05, 1.6], [0.7, 1.6], [1.05, 1.58]], gh: [-0.98, -0.9, 0.7, 1.0], pil: [[-0.98, -0.55, 'p'], [0.62, 0.68, 'b']], doors: [[-0.6], [0.72]], handles: [-0.45], mx: 0.85 }
function tanker(b) {
  cab(b, 2.65, TCAB); b.box(-0.8, 0.86, 0, 6.6, 0.22, 0.85, 0.01, M.dark)
  const cx = -1.15, L = 5.5, ns = [10, 20, 40][b.q], prof = [[0, 0], [0.55, 0.05], [0.85, 0.16], [0.97, 0.3], [1, 0.4]], P = []
  for (const [r, d] of prof) P.push([r, -L / 2 + d]); for (const x of [-1.2, -1.19, 0.6, 0.61]) P.push([1, x]); for (const [r, d] of [...prof].reverse()) P.push([r, L / 2 - d])
  const sup = a => { const c = Math.cos(a), s = Math.sin(a); return [Math.sign(s) * Math.abs(s) ** 0.8 * 0.72, Math.sign(c) * Math.abs(c) ** 0.8 * 1.17] }
  b.grid(P.length - 1, ns, (i, j) => { const a = j / ns * 6.28318, [y, z] = sup(a), [r, x] = P[i], p0 = P[Math.max(0, i - 1)], p1 = P[Math.min(P.length - 1, i + 1)], nx = -(p1[0] - p0[0]) / (p1[1] - p0[1] || 1), n = nrm([nx * 0.9, Math.sin(a) / 0.72, Math.cos(a) / 1.17]); return [[cx + x, 1.78 + y * r, z * r], n] }, (i, j) => { const a = (j + 0.5) / ns * 6.28318; return Math.sin(a) < -0.35 ? M.red : (i < 4 || i > P.length - 6) ? M.red : M.white })
  for (const sg of [1, -1]) b.grid(8, 4, (i, j) => { const u = i / 8, x = cx + lerp(-1.35, 1.35, u), a = lerp(-0.22, 0.42, j / 4), [y, z] = sup(a); return [[x, 1.78 + y * 1.004, (z * 1.006) * sg], nrm([0, Math.sin(a) / 0.72, Math.cos(a) / 1.17 * sg]), lerp(UV.lukoil[0], UV.lukoil[2], sg > 0 ? u : 1 - u), lerp(UV.lukoil[1], UV.lukoil[3], j / 4)] }, M.tex)
  b.box(cx, 2.56, 0, 4.4, 0.05, 0.5, 0.01, M.galv);
  if (b.q === 2) {
    for (const z of [-0.32, 0.32]) { b.box(cx, 2.92, z, 4.4, 0.03, 0.03, 0.01, M.galv); for (let i = 0; i < 6; i++) b.box(cx - 2.2 + i * 0.88, 2.74, z, 0.03, 0.36, 0.03, 0.01, M.galv) }
    for (const x of [-2.6, -1.2, 0.2]) b.box(x, 2.64, 0, 0.42, 0.12, 0.42, 0.05, M.galv)
    for (const z of [-0.22, 0.22]) b.box(-3.98, 1.75, z, 0.03, 1.7, 0.03, 0.01, M.galv); for (let i = 0; i < 6; i++) b.box(-3.98, 1.0 + i * 0.28, 0, 0.03, 0.03, 0.46, 0.01, M.galv)
    for (const z of [-1, 1]) { b.box(0.55, 0.78, z, 1.3, 0.42, 0.4, 0.06, M.galv); b.box(-2.25, 1.02, z * 0.95, 2.2, 0.04, 0.42, 0.01, M.black); b.box(-0.55, 0.8, z * 1.06, 0.6, 0.45, 0.22, 0.03, M.red) }
  }
  rearLamps(b, -3.95, 0.82, 0.88); hw(b, TANK_W, 0.48, 0.28)
}
const TRI_W = [[0.95, 0.001], [-0.75, 0.44], [-0.75, -0.44]]
function trike(b) {
  const f = M.paint
  b.box(-0.78, 0.62, 0, 0.95, 0.34, 0.92, 0.04, f); b.box(-0.78, 0.44, 0, 1.0, 0.05, 0.8, 0.01, M.dark); b.box(0.15, 0.36, 0, 1.1, 0.07, 0.62, 0.03, M.black)
  b.box(-0.1, 0.62, 0, 0.42, 0.14, 0.66, 0.06, M.seat); b.box(-0.3, 0.88, 0, 0.1, 0.42, 0.66, 0.05, M.seat)
  b.box(0.78, 0.72, 0, 0.16, 0.62, 0.6, 0.07, f); b.box(0.93, 0.68, 0, 0.44, 0.05, 0.22, 0.025, f)
  b.box(0.2, 1.72, 0, 1.45, 0.07, 0.9, 0.035, M.navy); b.box(-0.5, 1.28, 0, 0.03, 0.86, 0.86, 0.012, M.navy)
  for (const z of [-0.42, 0.42]) { b.box(0.8, 1.35, z, 0.035, 0.72, 0.035, 0.012, M.dark); b.box(0.15, 1.02, z * 1.02, 1.25, 0.32, 0.012, 0.004, M.navy); b.box(-0.12, 1.45, z * 1.02, 0.6, 0.5, 0.01, 0.003, M.navy); b.box(0.68, 1.12, z * 1.28, 0.03, 0.13, 0.1, 0.012, M.black) }
  b.box(0.86, 1.36, 0, 0.012, 0.66, 0.8, 0.003, M.glass)
  if (b.q) { b.box(0.62, 1.05, 0, 0.03, 0.03, 0.66, 0.012, M.dark); b.box(0.72, 0.9, 0, 0.05, 0.34, 0.05, 0.015, M.dark); b.disc([0.88, 0.9, 0], [1, 0, 0], 0.085, 16, M.head); for (const z of [-0.2, 0.2]) b.disc([0.87, 0.82, z], [1, 0, 0], 0.035, 10, M.amber); for (const z of [-0.36, 0.36]) b.box(-1.27, 0.62, z, 0.03, 0.12, 0.1, 0.01, M.tail) }
  hw(b, TRI_W, 0.23, 0.1)
}

const SED = { L: 4.53, W: 1.79, H: 1.49, R: 0.32, wheels: [1.39, -1.25], top: [[-2.27, 1.0], [-1.7, 1.03], [-0.9, 0.99], [0.6, 0.945], [1.15, 0.955], [1.7, 0.87], [2.27, 0.76]], gh: [-1.86, -0.98, 0.22, 1.2], pil: [[-1.86, -1.3, 'p'], [-0.16, -0.06, 'b'], [-1.0, -0.96, 'b']], doors: [[1.0, 0.02], [-0.11], [-1.0, -0.1]], handles: [0.1, -0.86], trunk: true, ry: 0.84 }
const SA = { L: 4.26, W: 1.63, H: 1.41, R: 0.29, sill: 0.21, boxy: true, steel: true, wheels: [1.32, -1.16], top: [[-2.13, 0.91], [-1.3, 0.93], [0.8, 0.89], [1.2, 0.89], [2.13, 0.83]], sd: 0.05, rz: 0.07, crown: 0.02, cf: 0.05, lf: 0.07, cr: 0.05, lr: 0.07, bf: 0.03, br: 0.02, lip: 0.03, lipL: 0.05, bump: 0, gh: [-1.42, -0.92, 0.28, 0.86], pil: [[-1.42, -1.08, 'p'], [-0.2, -0.12, 'p'], [-0.94, -0.9, 'b']], tum: 0.12, rr: 0.05, bow: 0.05, bowR: 0.04, zin: 0.035, goff: 0.055, doors: [[0.78], [-0.16], [-1.0, -0.05]], handles: [-0.02, -0.84] }
export const SPEC = {
  sedan: { ...SED, fn: modern },
  hatch: { ...SED, L: 4.06, W: 1.75, H: 1.48, fn: modern, trunk: false, wheels: [1.2, -1.32], top: [[-2.03, 0.98], [-0.9, 0.97], [0.5, 0.93], [1.0, 0.945], [1.5, 0.87], [2.03, 0.76]], gh: [-1.95, -1.5, 0.12, 1.08], pil: [[-1.95, -1.36, 'p'], [-0.26, -0.16, 'b'], [-1.06, -1.02, 'b']], doors: [[0.86, 0.02], [-0.21], [-1.02, -0.08]], handles: [0, -0.9], ry: 0.86, seats: [[-0.05, 1], [-0.9, 0]] },
  sahin: { ...SA, fn: classic },
  kartal: { ...SA, fn: classic, wagon: true, rack: true, gh: [-2.08, -1.86, 0.28, 0.86], pil: [[-2.08, -1.93, 'p'], [-0.2, -0.12, 'p'], [-1.08, -0.98, 'p']], top: [[-2.13, 0.89], [0.8, 0.89], [1.2, 0.89], [2.13, 0.83]] },
  doblo: { L: 4.4, W: 1.83, H: 1.83, R: 0.32, fn: van, fy: 0.83, wheels: [1.35, -1.38], top: [[-2.2, 1.12], [0.8, 1.08], [1.45, 1.1], [1.85, 1.0], [2.2, 0.9]], cf: 0.17, lf: 0.3, cr: 0.05, lr: 0.08, br: 0.02, lip: 0.08, lipL: 0.14, gh: [-2.15, -2.02, 0.62, 1.5], pil: [[-2.15, -2.05, 'p'], [0.02, 0.12, 'b'], [-1.05, -0.95, 'b']], tum: 0.12, bowR: 0.02, doors: [[1.12], [0.06], [-1.0]], handles: [0.2, -0.86], seats: [[0.2, 1], [-0.65, 0]], rails: true, mx: 0.98, my: 0.13, mh: 0.2, mb: true, lipBlack: true },
  dolmus: { L: 5.95, W: 1.99, H: 2.62, R: 0.35, sill: 0.28, fn: van, fy: 0.98, wheels: [1.95, -1.65], top: [[-2.97, 1.3], [1.8, 1.27], [2.3, 1.27], [2.65, 1.16], [2.97, 1.02]], cf: 0.2, lf: 0.32, cr: 0.05, lr: 0.08, br: 0.02, lip: 0.08, lipL: 0.14, gh: [-2.93, -2.78, 1.4, 2.42], goff: 0.5, pil: [[-2.93, -2.8, 'p'], [0.86, 0.98, 'p'], [-0.35, -0.29, 'b'], [-1.6, -1.54, 'b']], tum: 0.14, rr: 0.12, bowR: 0.02, doors: [[1.98], [0.92], [-0.32]], handles: [1.08, 0.72], seats: [[1.05, 1], [0.1, 0], [-0.7, 0], [-1.5, 0], [-2.3, 0]], mx: 1.78, my: 0.2, mh: 0.32, mb: true },
  merc: { ...SA, fn: classic, merc: true, L: 4.68, W: 1.77, H: 1.44, R: 0.32, wheels: [1.42, -1.33], top: [[-2.34, 0.88], [-1.5, 0.94], [0.9, 0.91], [1.3, 0.93], [2.34, 0.87]], sd: 0.07, rz: 0.12, crown: 0.03, cf: 0.07, lf: 0.1, cr: 0.08, lr: 0.12, gh: [-1.52, -0.98, 0.36, 0.98], pil: [[-1.52, -1.12, 'p'], [-0.2, -0.13, 'p'], [-0.98, -0.94, 'b']], doors: [[0.9], [-0.16], [-1.02, -0.05]], handles: [0, -0.86] },
  truck: { L: 6.2, W: 2.12, H: 2.9, R: 0.4, fn: truck, steel: true, wl: TRUCK_W, ww: 0.24 },
  tanker: { L: 7.9, W: 2.4, H: 2.95, R: 0.48, fn: tanker, steel: true, wl: TANK_W, ww: 0.28 },
  trike: { L: 2.4, W: 0.98, H: 1.76, R: 0.23, fn: trike, steel: true, wl: TRI_W, ww: 0.1 },
}
for (const k in SPEC) { const s = SPEC[k]; s.ww ??= WG; s.wl ??= s.wheels.flatMap(x => [1, -1].map(sg => [x, sg * (s.W / 2 - WG / 2 - 0.02)])) }
export function buildModel(kind, q) { const b = new Builder(q), s = SPEC[kind]; s.fn(b, s); return { opaque: b.o.geo(), glass: b.g.i.length ? b.g.geo() : null } }
export function buildWheel(steel) { const b = new Builder(2); b.wheel(0, 0, 0, 1, 0.64, 1, steel); return b.o.geo() }
