// Procedural textures for fx.js: 2x2 smoke puff atlas (rg = normal, b = height, a = density) and a tileable noise
import * as THREE from 'three'
function lattice(R, n) { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = R(); return a }
function vnoise(L, n, u, v) { // u,v in lattice cells, tileable over n
  let i = Math.floor(u), j = Math.floor(v), fx = u - i, fy = v - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy)
  i = ((i % n) + n) % n; j = ((j % n) + n) % n; const i1 = (i + 1) % n, j1 = (j + 1) % n
  const a = L[j * n + i], b = L[j * n + i1], c = L[j1 * n + i], d = L[j1 * n + i1]
  return a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy
}
export function noiseTexture(R, N = 128) {
  const Ls = [4, 8, 16, 32, 64].map(n => [n, lattice(R, n), lattice(R, n), lattice(R, n), lattice(R, n)]), D = new Uint8Array(N * N * 4)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let c = 0; c < 4; c++) {
    let s = 0, w = .5, t = 0; const o0 = c < 2 ? 0 : 1
    for (let o = o0; o < 5; o++) { const L = Ls[o], n = L[0]; s += w * vnoise(L[c + 1], n, x / N * n, y / N * n); t += w; w *= c < 2 ? .5 : .62 }
    s /= t; if (c === 3) s = 1 - Math.abs(s * 2 - 1) * 1.6
    D[(y * N + x) * 4 + c] = Math.max(0, Math.min(255, ((s - .5) * 1.7 + .5) * 255))
  }
  const T = new THREE.DataTexture(D, N, N, THREE.RGBAFormat); T.wrapS = T.wrapT = THREE.RepeatWrapping; T.minFilter = THREE.LinearMipmapLinearFilter; T.magFilter = THREE.LinearFilter; T.generateMipmaps = true; T.needsUpdate = true; return T
}
function blur(a, b, n, r) { // separable box, two iterations
  const w = 2 * r + 1
  for (let it = 0; it < 2; it++) {
    for (let y = 0; y < n; y++) { let s = 0; for (let k = -r; k <= r; k++) s += a[y * n + Math.max(0, Math.min(n - 1, k))]; for (let x = 0; x < n; x++) { b[y * n + x] = s / w; s += a[y * n + Math.min(n - 1, x + r + 1)] - a[y * n + Math.max(0, x - r)] } }
    for (let x = 0; x < n; x++) { let s = 0; for (let k = -r; k <= r; k++) s += b[Math.max(0, Math.min(n - 1, k)) * n + x]; for (let y = 0; y < n; y++) { a[y * n + x] = s / w; s += b[Math.min(n - 1, y + r + 1) * n + x] - b[Math.max(0, y - r) * n + x] } }
  }
}
export function puffAtlas(R, C = 256) {
  const W = C * 2, D = new Uint8Array(W * W * 4), h = new Float32Array(C * C), th = new Float32Array(C * C), tmp = new Float32Array(C * C)
  const oct = [6, 12, 24, 48].map(n => [n, lattice(R, n)])
  for (let v = 0; v < 4; v++) {
    h.fill(0); th.fill(0)
    const blob = (cx, cy, cz, r, w) => {
      const x0 = Math.max(0, Math.floor((cx - r + .5) * C)), x1 = Math.min(C - 1, Math.ceil((cx + r + .5) * C)), y0 = Math.max(0, Math.floor((cy - r + .5) * C)), y1 = Math.min(C - 1, Math.ceil((cy + r + .5) * C))
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const dx = (x + .5) / C - .5 - cx, dy = (y + .5) / C - .5 - cy, q = r * r - dx * dx - dy * dy; if (q <= 0) continue; const s = Math.sqrt(q), i = y * C + x, H = cz + s; if (H > h[i]) h[i] = H; th[i] += s * w }
    }
    blob(0, 0, 0, .27, 1.2)
    for (let i = 0; i < 22; i++) { const a = R() * 6.283, d = .1 + .17 * Math.sqrt(R()), r = .075 + .085 * R(); blob(Math.cos(a) * d, Math.sin(a) * d, .16 * (1 - d / .3) + .04 * R(), r, 1.5) }
    for (let i = 0; i < 46; i++) { const a = R() * 6.283, d = .12 + .235 * Math.sqrt(R()), r = .022 + .05 * R(); blob(Math.cos(a) * d, Math.sin(a) * d, .18 * (1 - d / .36) + .03 * R(), r, 1.3) }
    blur(h, tmp, C, 3); blur(th, tmp, C, 4)
    const ox = R() * 40, oy = R() * 40, F = tmp
    for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { let s = 0, w = .5; for (const [n, L] of oct) { s += w * vnoise(L, n, x / C * n + ox, y / C * n + oy); w *= .55 } F[y * C + x] = s / 1.01 }
    for (let i = 0; i < h.length; i++) h[i] += (F[i] - .5) * .085
    const ax = (v % 2) * C, ay = (v >> 1) * C
    for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
      const i = y * C + x, xl = Math.max(0, x - 2), xr = Math.min(C - 1, x + 2), yl = Math.max(0, y - 2), yr = Math.min(C - 1, y + 2)
      let nx = -(h[y * C + xr] - h[y * C + xl]) / ((xr - xl) / C), ny = -(h[yr * C + x] - h[yl * C + x]) / ((yr - yl) / C)
      const px = (x + .5) / C - .5, py = (y + .5) / C - .5, r = Math.hypot(px, py)
      nx = nx * .75 + px * 1.6; ny = ny * .75 + py * 1.6; const l = 1 / Math.sqrt(nx * nx + ny * ny + 1); nx *= l; ny *= l
      const win = Math.max(0, Math.min(1, (.485 - r) / .15)), dn = (1 - Math.exp(-th[i] * 3.4)) * (.35 + 1.15 * F[i]) * win * win * (3 - 2 * win), o = ((ay + y) * W + ax + x) * 4
      D[o] = (nx * .5 + .5) * 255; D[o + 1] = (ny * .5 + .5) * 255; D[o + 2] = Math.min(1, h[i] * 2.4) * 255; D[o + 3] = Math.max(0, Math.min(1, dn)) * 255
    }
  }
  const T = new THREE.DataTexture(D, W, W, THREE.RGBAFormat); T.minFilter = THREE.LinearMipmapLinearFilter; T.magFilter = THREE.LinearFilter; T.generateMipmaps = true; T.anisotropy = 2; T.needsUpdate = true; return T
}
