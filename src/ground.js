// Terrain, streets, boulevard median, canals and mountains.
import * as THREE from 'three'
import { NOISE, TILE_PARS, TILE_MAP, TILE_NORMAL, FAR_PARS, FAR_MAP } from './ground_shaders.js'

const BLVD = 'Seyit Harun Bulvarı'
const LAYERS = ['asphalt', 'pave', 'brickpave', 'grass', 'dirt']
const TILE = 128, PAD = 2, CELLS = 24
const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s) }
const base = (import.meta.env && import.meta.env.BASE_URL) || './'
const url = p => base + p
const isLoop = r => { const a = r.p[0], b = r.p[r.p.length - 1]; return r.p.length > 5 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.5 }
const isBlvd = r => r.n === BLVD && !isLoop(r)
const SIDE = { secondary: 1, tertiary: 1, residential: 1, living_street: 1, unclassified: 1, tertiary_link: 1, secondary_link: 1 }
const FOOT = { footway: 1, path: 1, pedestrian: 1, steps: 1 }

function segDist(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1e-9
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l2))
  const x = a[0] + dx * t, z = a[1] + dz * t
  return { d: Math.hypot(px - x, pz - z), x, z }
}
function polyDist(px, pz, p) { let best = { d: 1e9 }; for (let i = 0; i + 1 < p.length; i++) { const q = segDist(px, pz, p[i], p[i + 1]); if (q.d < best.d) best = q } return best }
function resample(p, step) {
  const out = []; let carry = 0
  for (let i = 0; i + 1 < p.length; i++) {
    const a = p[i], b = p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) continue
    const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L
    let s = carry; for (; s < L; s += step) out.push({ x: a[0] + dx * s, z: a[1] + dz * s, dx, dz })
    carry = s - L
  }
  return out
}

// ---------- median between the two boulevard carriageways ----------
function computeMedian(data) {
  const bl = data.roads.filter(isBlvd), south = [], north = []
  for (const r of bl) (r.p[r.p.length - 1][1] > r.p[0][1] ? south : north).push(r)
  const others = data.roads.filter(r => !isBlvd(r) && !FOOT[r.k])
  const all = [], runs = []
  for (const r of south) {
    let run = []
    const flush = () => { if (run.length > 4) { runs.push(run); all.push(...run) } run = [] }
    for (const s of resample(r.p, 2)) {
      let b = { d: 1e9 }; for (const n of north) { const q = polyDist(s.x, s.z, n.p); if (q.d < b.d) b = q }
      const w = b.d - 8.5 - 0.1
      let ok = b.d < 26 && w > 0.9
      const x = (s.x + b.x) / 2, z = (s.z + b.z) / 2
      if (ok) for (const o of others) {
        let near = false; for (const q of o.p) if (Math.abs(q[0] - x) < 260 && Math.abs(q[1] - z) < 260) { near = true; break }
        if (near && polyDist(x, z, o.p).d < o.w / 2 + 2.4) { ok = false; break }
      }
      if (!ok) { flush(); continue }
      const last = run[run.length - 1]
      if (last && Math.hypot(last.x - x, last.z - z) > 5) flush()
      run.push({ x, z, dx: s.dx, dz: s.dz, w: Math.min(w, 9) })
    }
    flush()
  }
  return { all, runs }
}

function strip(rows, close) { // rows: arrays of [x,y,z,u,v] with equal length
  const pos = [], uv = [], idx = [], n = rows[0]?.length || 0
  rows.forEach(r => r.forEach(v => { pos.push(v[0], v[1], v[2]); uv.push(v[3], v[4]) }))
  for (let i = 0; i + 1 < rows.length; i++) { if (rows[i + 1].brk) continue; for (let j = 0; j + 1 < n; j++) { const a = i * n + j, b = a + 1, c = a + n, d = c + 1; idx.push(a, b, c, b, d, c) } }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx)
  const f = g.toNonIndexed(); f.computeVertexNormals(); g.dispose(); return f
}

function kerbTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d')
  g.fillStyle = '#b3a69d'; g.fillRect(0, 0, 256, 64)
  for (let i = 0; i < 2600; i++) { const v = hash(i, 3); g.fillStyle = v > .5 ? `rgba(255,246,236,${.05 + .12 * hash(i, 9)})` : `rgba(50,42,38,${.05 + .16 * hash(i, 5)})`; g.fillRect(hash(i, 1) * 256, hash(i, 2) * 64, 1 + 3 * hash(i, 4), 1 + 2 * hash(i, 6)) }
  g.fillStyle = 'rgba(40,34,30,.85)'; g.fillRect(0, 0, 3, 64); g.fillStyle = 'rgba(60,52,46,.35)'; g.fillRect(3, 0, 5, 64)
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}

function buildMedian(ctx, runs, group) {
  const H = ctx.H, kr = [], sr = []
  for (const run of runs) {
    const pts = []; let L = 0; run.forEach((m, i) => { if (i) L += Math.hypot(m.x - run[i - 1].x, m.z - run[i - 1].z); pts.push({ ...m, s: L }) })
    // rounded noses
    const at = s => { let i = 0; while (i < pts.length - 2 && pts[i + 1].s < s) i++; const a = pts[i], b = pts[i + 1], t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1))); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx: a.dx, dz: a.dz, w: a.w + (b.w - a.w) * t } }
    const ss = new Set(); for (let s = 0; s <= L; s += 2) ss.add(s)
    for (const f of [0, .03, .1, .22, .4, .65, 1]) { const R = Math.min(2.5, pts[0].w / 2); ss.add(f * R); ss.add(L - f * R) }
    let first = true
    for (const s of [...ss].filter(s => s >= 0 && s <= L).sort((a, b) => a - b)) {
      const m = at(s), R = Math.min(2.5, m.w / 2), e = Math.min(s, L - s); let hw = m.w / 2
      if (e < R) hw *= Math.max(.06, Math.sqrt(Math.max(0, 1 - (1 - e / R) ** 2)))
      const nx = -m.dz, nz = m.dx, kw = Math.min(.2, hw * .8)
      const P = (o, y, v) => { const x = m.x + nx * o, z = m.z + nz * o; return [x, H(x, z) + y, z, s, v] }
      const k = [P(-hw, -.15, 0), P(-hw, .125, .5), P(-hw + .03, .155, .6), P(-hw + kw, .155, 1), P(-hw + kw, .06, 1.2)]
      const k2 = [P(hw - kw, .06, 1.2), P(hw - kw, .155, 1), P(hw - .03, .155, .6), P(hw, .125, .5), P(hw, -.15, 0)]
      const row = [...k, ...k2]; if (first) row.brk = 1; kr.push(row)
      const so = [P(-hw + kw, .1, 0), P(-hw * .45, .17, 0), P(0, .2, 0), P(hw * .45, .17, 0), P(hw - kw, .1, 0)]; so.forEach(v => { v[3] = v[0] * .45; v[4] = v[2] * .45 }); if (first) so.brk = 1; sr.push(so); first = false
    }
  }
  if (!kr.length) return
  const kt = kerbTexture()
  const kg = strip(kr.map(r => { return r }), false)
  // the span between the two kerbs is hidden under the soil
  const km = new THREE.Mesh(kg, new THREE.MeshStandardMaterial({ map: kt, roughness: .9, side: THREE.DoubleSide }))
  const dt = ctx.tex ? ctx.tex('dirt') : {}
  const sm = new THREE.Mesh(strip(sr), new THREE.MeshStandardMaterial({ map: dt.map || null, normalMap: dt.normalMap || null, color: 0x77736b, roughness: 1, side: THREE.DoubleSide }))
  km.receiveShadow = sm.receiveShadow = true; km.castShadow = true; group.add(km, sm)
  // boulevard sidewalk kerbs
  const er = []
  for (const r of ctx.data.roads) {
    if (!isBlvd(r)) continue
    const mid = ctx.median
    let brk = true, s = 0
    for (const m of resample(r.p, 1.5)) {
      s += 1.5
      const o = r.w / 2, x = m.x - m.dz * o, z = m.z + m.dx * o // right-hand side of travel = shop side
      const px = m.x - m.dz * (o + .5), pz = m.z + m.dx * (o + .5)
      let ok = true
      for (const q of ctx.data.roads) { if (q === r || FOOT[q.k]) continue; const b = q.p; let c = false; for (const v of b) if (Math.abs(v[0] - x) < 260 && Math.abs(v[1] - z) < 260) { c = true; break } if (c && polyDist(px, pz, b).d < q.w / 2 + .5) { ok = false; break } }
      if (ok && x < 14 && ((z > -30 && z < -23) || (z > 3 && z < 15))) ok = false // station entrances
      if (!ok) { brk = true; continue }
      const P = (e, y, v) => { const a = m.x - m.dz * (o + e), b = m.z + m.dx * (o + e); return [a, H(a, b) + y, b, s, v] }
      const row = [P(0, -.1, 0), P(.0, .075, .5), P(.03, .1, .6), P(.2, .1, 1), P(.42, .0, 1.4)]; if (brk) row.brk = 1; brk = false; er.push(row)
    }
  }
  if (er.length) { const m = new THREE.Mesh(strip(er), km.material); m.receiveShadow = true; group.add(m) }
}

// ---------- canals ----------
function buildWater(ctx, group) {
  const H = ctx.H, wr = [], cr = []
  for (const w of ctx.data.water || []) {
    try {
      const hw = /canal|river/.test(w.k) ? 2 : 1.4; let brk = true, s = 0
      for (const m of resample(w.p, 4)) {
        s += 4; if (Math.abs(m.x) > 3150 || Math.abs(m.z) > 3150) { brk = true; continue }
        const y = H(m.x, m.z), P = (o, dy, v) => [m.x - m.dz * o, y + dy, m.z + m.dx * o, s, v]
        const G = (o, dy, v) => { const x = m.x - m.dz * o, z = m.z + m.dx * o; return [x, H(x, z) + dy, z, s, v] }
        const c = [G(-hw - .55, -.12, 0), G(-hw - .5, .1, .2), G(-hw - .2, .1, .6), P(-hw + .35, -1, 1.6), P(hw - .35, -1, 2), G(hw + .2, .1, 3), G(hw + .5, .1, 3.4), G(hw + .55, -.12, 3.6)]
        const a = [P(-hw + .1, -.55, 0), P(hw - .1, -.55, 1)]; if (brk) c.brk = a.brk = 1; brk = false; cr.push(c); wr.push(a)
      }
    } catch (e) { console.warn('ground water', e.message) }
  }
  if (!wr.length) return
  const cm = new THREE.Mesh(strip(cr), new THREE.MeshStandardMaterial({ map: kerbTexture(), color: 0xc8c6be, roughness: .92, side: THREE.DoubleSide })); cm.receiveShadow = true
  const mat = new THREE.MeshStandardMaterial({ color: 0x24352f, roughness: .06, metalness: .15, transparent: true, opacity: .93, side: THREE.DoubleSide })
  mat.onBeforeCompile = s => {
    s.uniforms.uTime = ctx.uniforms?.uTime || { value: 0 }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*vec4(position,1.)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;uniform float uTime;').replace('#include <normal_fragment_maps>', `{vec2 p=vWP.xz;float t=uTime;vec2 g=vec2(sin(p.x*5.1+p.y*2.3+t*2.1)+sin(p.x*-9.7+p.y*7.9+t*3.1)*.6,sin(p.y*6.1-p.x*3.1+t*1.7)+sin(p.y*11.3+p.x*8.3+t*2.7)*.6)*.035;normal=normalize(normal+(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz);}`)
  }
  mat.customProgramCacheKey = () => 'ground-water'
  group.add(cm, new THREE.Mesh(strip(wr), mat))
}

// ---------- textures ----------
async function loadImage(u) { const i = new Image(); i.src = u; await i.decode(); return i }
async function texArrays(aniso) {
  const S = 1024, n = LAYERS.length, alb = new Uint8Array(S * S * 4 * n), nor = new Uint8Array(S * S * 4 * n)
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d', { willReadFrequently: true })
  const imgs = await Promise.all(LAYERS.flatMap(l => ['d', 'n', 'r'].map(k => loadImage(url(`tex/${l}_${k}.jpg`)).catch(() => null))))
  const px = i => { if (!i) return null; g.drawImage(i, 0, 0, S, S); return g.getImageData(0, 0, S, S).data }
  for (let l = 0; l < n; l++) {
    const D = px(imgs[l * 3]), o = l * S * S * 4; if (D) alb.set(D, o); else alb.fill(120, o, o + S * S * 4)
    const N = px(imgs[l * 3 + 1]); if (N) nor.set(N, o); else nor.fill(128, o, o + S * S * 4)
    const R = px(imgs[l * 3 + 2]); for (let i = 0; i < S * S; i++) alb[o + i * 4 + 3] = R ? R[i * 4] : 230
  }
  const mk = a => { const t = new THREE.DataArrayTexture(a, S, S, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t }
  // canvas rows go top-down: flip v by sampling is unnecessary for tiling albedo, but normals' green must follow
  for (let i = 1; i < nor.length; i += 4) nor[i] = 255 - nor[i]
  return { alb: mk(alb), nor: mk(nor) }
}
function noiseTexture() {
  const S = 256, d = new Uint8Array(S * S * 4)
  for (let c = 0; c < 4; c++) {
    const v = new Float32Array(S * S); let amp = 1
    for (let f = 8; f <= 128; f *= 2, amp *= .5) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const X = x * f / S, Y = y * f / S, i = Math.floor(X), j = Math.floor(Y); let a = X - i, b = Y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b)
      const q = (m, n) => hash((m % f) + f * 13 + c * 57, (n % f) + c * 91)
      v[y * S + x] += amp * ((q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b)
    }
    let mn = 1e9, mx = -1e9; for (const x of v) { mn = Math.min(mn, x); mx = Math.max(mx, x) }
    for (let i = 0; i < S * S; i++) d[i * 4 + c] = 255 * (v[i] - mn) / (mx - mn)
  }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t
}

export async function create(ctx) {
  const { scene, data, H } = ctx
  const med = computeMedian(data); ctx.median = med.all // synchronous, before the first await
  const group = new THREE.Group(); group.name = 'ground'; scene.add(group)
  const guard = (n, f) => { try { f() } catch (e) { console.warn('ground ' + n + ': ' + (e.stack || e)) } }
  guard('median', () => buildMedian(ctx, med.runs, group)); guard('water', () => buildWater(ctx, group))

  // ----- building density (town-ness)
  const dens = new Map(), dk = (i, j) => i * 100003 + j
  for (const b of data.buildings) { const x = b.cx ?? b.p[0][0], z = b.cz ?? b.p[0][1], k = dk(Math.floor(x / 40), Math.floor(z / 40)); dens.set(k, (dens.get(k) || 0) + 1) }
  const town = (x, z) => { const fx = x / 40 - .5, fz = z / 40 - .5, i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j; let s = 0; for (let m = -1; m <= 2; m++) for (let n = -1; n <= 2; n++) { const w = Math.max(0, 1.5 - Math.abs(m - a)) * Math.max(0, 1.5 - Math.abs(n - b)); s += w * (dens.get(dk(i + m, j + n)) || 0) } return Math.min(1, Math.max(0, (s - .8) / 3)) }

  // ----- roads bucketed per tile
  const bucket = new Map(), put = (kind, o, x0, z0, x1, z1) => { for (let i = Math.floor(x0 / TILE); i <= Math.floor(x1 / TILE); i++) for (let j = Math.floor(z0 / TILE); j <= Math.floor(z1 / TILE); j++) { const k = i + ',' + j; let b = bucket.get(k); if (!b) bucket.set(k, b = { road: [], walk: [], area: [], line: [], zebra: [], clear: [], water: [] }); if (!b[kind].includes(o)) b[kind].push(o) } }
  const bb = (p, m) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of p) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]) } return [a - m, b - m, c + m, d + m] }
  const nodes = new Map()
  data.roads.forEach((r, ri) => {
    try {
      if (!r.p || r.p.length < 2) return
      if (r.k !== 'track') put(FOOT[r.k] ? 'walk' : 'road', FOOT[r.k] ? { p: r.p, w: r.w, brick: 1 } : r, ...bb(r.p, r.w / 2 + 4))
      if (FOOT[r.k] || r.k === 'track' || r.k === 'service') return
      r.p.forEach((q, i) => { const k = q[0].toFixed(1) + ',' + q[1].toFixed(1); let n = nodes.get(k); if (!n) nodes.set(k, n = { x: q[0], z: q[1], a: [] }); for (const s of [-1, 1]) { const o = r.p[i + s]; if (o) { const l = Math.hypot(o[0] - q[0], o[1] - q[1]); if (l > .3) n.a.push({ r, dx: (o[0] - q[0]) / l, dz: (o[1] - q[1]) / l, l }) } } })
      if (SIDE[r.k]) {
        const bl = isBlvd(r), pts = resample(r.p, 14); pts.push({ x: r.p[r.p.length - 1][0], z: r.p[r.p.length - 1][1] })
        const full = [r.p[0]]; let cur = []; const w = r.w + 2 * (bl ? 11 : 2.4), brick = bl || hash(ri, 7) < .6 ? 1 : 0
        const flush = () => { if (cur.length > 1) { const o = { p: cur, w, brick }; put('walk', o, ...bb(cur, w / 2 + 2)) } cur = [] }
        // keep the original vertices so the stroke follows the carriageway exactly
        for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 18)); for (let j = 0; j < n; j++) { const t0 = j / n, t1 = (j + 1) / n, p0 = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], p1 = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1]; if (town((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2) > .3) { if (!cur.length) cur.push(p0); cur.push(p1) } else flush() } }
        flush()
      }
      if (/secondary|tertiary|trunk|primary/.test(r.k) && !/link/.test(r.k) && !isLoop(r)) put('line', r, ...bb(r.p, 6))
    } catch (e) { console.warn('ground road', e.message) }
  })
  for (const n of nodes.values()) {
    if (n.a.length < 3) continue
    const mw = Math.max(...n.a.map(a => a.r.w)); const main = n.a.filter(a => /secondary|tertiary/.test(a.r.k)); if (!main.length) continue
    put('clear', { x: n.x, z: n.z, r: mw / 2 + 1.5 }, n.x - 9, n.z - 9, n.x + 9, n.z + 9)
    if (town(n.x, n.z) < .5) continue
    for (const a of main) { if (isLoop(a.r) || a.l < 16) continue; if (!isBlvd(a.r) && hash(n.x, n.z) > .55) continue; const o = mw / 2 + 4.2; const zc = { x: n.x + a.dx * o, z: n.z + a.dz * o, dx: a.dx, dz: a.dz, w: a.r.w }; put('zebra', zc, zc.x - 8, zc.z - 8, zc.x + 8, zc.z + 8) }
  }
  for (const a of data.areas || []) if (a.p && a.p.length > 2) put('area', a, ...bb(a.p, 3))
  for (const w of data.water || []) if (w.p) resample(w.p, 30).forEach(m => put('water', w, m.x - 34, m.z - 34, m.x + 34, m.z + 34))

  // ----- mask painting
  // near the edge one stroke per texel gives a continuous distance ramp
  const stepsFor = h => { const s = []; for (let i = Math.floor(1.15 / h); i * h > -.55; i--) s.push(i * h); for (const o of [-.8, -1.1, -1.4, -1.8, -2.2, -2.7, -3.3, -4]) if (o < s[s.length - 1] - .1) s.push(o); return s }
  const f = o => Math.round(255 * Math.max(0, Math.min(1, (1.2 - o) / 5.2)))
  function paint(x0, z0, res) {
    const span = TILE + 2 * PAD, k = res / span, b = bucket.get(Math.round(x0 / TILE) + ',' + Math.round(z0 / TILE))
    const mk = () => { const c = document.createElement('canvas'); c.width = c.height = res; const g = c.getContext('2d', { alpha: false }); g.fillStyle = '#000'; g.fillRect(0, 0, res, res); g.setTransform(k, 0, 0, k, -(x0 - PAD) * k, -(z0 - PAD) * k); g.lineJoin = g.lineCap = 'round'; return [c, g] }
    const [ca, A] = mk(), [cb, B] = mk()
    const path = (g, p, close) => { g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]); if (close) g.closePath() }
    const each = (l, fn) => { for (const o of l || []) try { fn(o) } catch (e) { /* skip a bad shape */ } }
    const bl = ctx.nearBuildings ? ctx.nearBuildings(x0 - 45, z0 - 45, x0 + TILE + 45, z0 + TILE + 45) : []
    const asph = (b?.area || []).filter(a => a.k === 'parking' || a.k === 'bus_station')
    const STEPS = stepsFor(1 / k)
    STEPS.forEach((o, i) => {
      const next = STEPS[i + 1] ?? o - .6, v = f((o + next) / 2); A.strokeStyle = A.fillStyle = `rgb(${v},0,0)`
      each(b?.road, r => { const w = r.w + 2 * o; if (w > .1) { path(A, r.p); A.lineWidth = w; A.stroke() } })
      if (o > -1e-6) each(asph, a => { path(A, a.p, 1); if (o > 1e-6) { A.lineWidth = 2 * o; A.stroke() } else { A.fillStyle = `rgb(${f(-2.2)},0,0)`; A.fill() } })
    })
    A.globalCompositeOperation = B.globalCompositeOperation = 'lighter'
    const pav = (p, w, brick, fill) => { A.strokeStyle = A.fillStyle = '#0f0'; path(A, p, fill); if (fill) A.fill(); if (w) { A.lineWidth = w; A.stroke() } if (brick) { B.strokeStyle = B.fillStyle = '#0f0'; path(B, p, fill); if (fill) B.fill(); if (w) { B.lineWidth = w + .3; B.stroke() } } }
    each(b?.walk, w => pav(w.p, w.w, w.brick))
    each(bl, q => { if (town(q.cx ?? q.p[0][0], q.cz ?? q.p[0][1]) > .4 && (q.k !== 'house' || hash(q.id || 0, 2) < .5)) pav(q.p, q.sh ? 7 : q.k === 'apt' ? 3.4 : 1.8, q.sh || hash(q.id || 0, 5) < .5, true) })
    each(b?.area, a => { if (/fuel/.test(a.k)) pav(a.p, 9, 1, true); else if (/school|hospital|commercial|university|fire_station/.test(a.k)) pav(a.p, 0, hash(a.p[0][0]) < .5, true); else if (/parking|bus_station/.test(a.k)) pav(a.p, 2.4, 1, true) })
    each(b?.area, a => { if (/park$|green|meadow|cemetery|^grass|forest|pitch/.test(a.k) && !/parking/.test(a.k)) { A.fillStyle = '#00f'; path(A, a.p, 1); A.fill() } })
    // grass strip between the station forecourt and the boulevard
    if (x0 < 20 && x0 + TILE > -20 && z0 < 0 && z0 + TILE > -30) { const e = z => 12.12 + (z + 34.17) * .1035 - 4.25, s = [[e(-22) - 5, -22], [e(-22) - 2.5, -22], [e(1) - 2.5, 1], [e(1) - 5, 1]]; path(A, s, 1); A.globalCompositeOperation = 'multiply'; A.fillStyle = '#f0f'; A.fill(); A.globalCompositeOperation = 'lighter'; A.fillStyle = '#00f'; A.fill() }
    // --- paint
    const line = (r, off, w, dash) => { B.strokeStyle = '#f00'; B.lineWidth = w; B.lineCap = 'butt'; B.setLineDash(dash || []); if (!off) path(B, r.p); else { const q = r.p, o = []; for (let i = 0; i < q.length; i++) { const a = q[Math.max(0, i - 1)], c = q[Math.min(q.length - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; o.push([q[i][0] - (c[1] - a[1]) / l * off, q[i][1] + (c[0] - a[0]) / l * off]) } path(B, o) } B.stroke(); B.setLineDash([]) }
    each(b?.line, r => { const blv = isBlvd(r); line(r, 0, .16, /trunk|primary/.test(r.k) ? [6, 6] : [3, 4.5]); if (blv || /trunk|primary/.test(r.k)) { line(r, r.w / 2 - .35, .15); line(r, -(r.w / 2 - .35), .15) } })
    B.globalCompositeOperation = 'multiply'; B.fillStyle = '#0ff'
    each(b?.clear, c => { B.beginPath(); B.arc(c.x, c.z, c.r, 0, 7); B.fill() })
    each(b?.zebra, q => { B.lineCap = 'butt'; B.lineWidth = 5.2; B.strokeStyle = '#0ff'; B.beginPath(); B.moveTo(q.x - q.dz * q.w / 2, q.z + q.dx * q.w / 2); B.lineTo(q.x + q.dz * q.w / 2, q.z - q.dx * q.w / 2); B.stroke() })
    B.globalCompositeOperation = 'lighter'; B.strokeStyle = '#f00'; B.lineWidth = .5
    each(b?.zebra, q => { for (let o = -q.w / 2 + .55; o < q.w / 2 - .3; o += 1) { const x = q.x - q.dz * o, z = q.z + q.dx * o; B.beginPath(); B.moveTo(x - q.dx * 1.6, z - q.dz * 1.6); B.lineTo(x + q.dx * 1.6, z + q.dz * 1.6); B.stroke() } })
    // --- building contact dirt / occlusion
    B.lineJoin = 'round'
    for (const [w, v] of [[3, 26], [1.6, 34], [.7, 44]]) { B.strokeStyle = `rgb(0,0,${v})`; B.lineWidth = w; each(bl, q => { path(B, q.p, 1); B.stroke() }) }
    // --- canal holes
    B.strokeStyle = '#00f'; B.lineCap = 'butt'; each(b?.water, w => { path(B, w.p); B.lineWidth = /canal|river/.test(w.k) ? 4.3 : 3.1; B.stroke() })
    const tx = c => { const t = new THREE.CanvasTexture(c); t.flipY = false; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter; t.onUpdate = () => { t.onUpdate = null; setTimeout(() => { c.width = c.height = 1 }, 0) }; return t }
    return [tx(ca), tx(cb)]
  }

  // ----- textures (async part)
  const aniso = Math.min(8, ctx.renderer?.capabilities?.getMaxAnisotropy?.() || 8)
  const TL = new THREE.TextureLoader(), lt = u => TL.loadAsync(url(u)).then(t => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t })
  const noise = noiseTexture()
  const [arr, satNear, satFar, farBuf] = await Promise.all([texArrays(aniso), lt('data/sat_near.jpg'), lt('data/sat_far.jpg'), fetch(url('data/far.bin')).then(r => r.arrayBuffer())])
  const sn = data.satNear

  function tileMaterial(tex, x0, z0) {
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 })
    const u = m.userData.u = { uAlb: { value: arr.alb }, uNor: { value: arr.nor }, uMaskA: { value: tex[0] }, uMaskB: { value: tex[1] }, uSat: { value: satNear }, uNoise: { value: noise }, uTile: { value: new THREE.Vector4(x0 - PAD, z0 - PAD, 1 / (TILE + 2 * PAD), 0) }, uSatExt: { value: new THREE.Vector4(sn.x0, sn.z0, 1 / (sn.x1 - sn.x0), 1 / (sn.z1 - sn.z0)) } }
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u)
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aBase; varying vec3 vWP; varying vec3 vBase;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*vec4(position,1.)).xyz; vBase=aBase;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + TILE_PARS).replace('#include <map_fragment>', TILE_MAP).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <normal_fragment_maps>', TILE_NORMAL)
    }
    m.customProgramCacheKey = () => 'ground-tile'
    return m
  }
  const LO = 512, HI = 1024, tiles = new Set()
  const rectD = (t, p) => Math.hypot(Math.max(t.x0 - p.x, 0, p.x - t.x0 - TILE), Math.max(t.z0 - p.z, 0, p.z - t.z0 - TILE))
  function build(x0, z0) {
    const n = CELLS + 1, pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), bs = new Float32Array(n * n * 3), idx = [], st = TILE / CELLS
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = x0 + i * st, z = z0 + j * st, o = (j * n + i) * 3; pos[o] = x; pos[o + 1] = H(x, z); pos[o + 2] = z
      const nx = H(x - 2, z) - H(x + 2, z), nz = H(x, z - 2) - H(x, z + 2), l = Math.hypot(nx, 4, nz); nor[o] = nx / l; nor[o + 1] = 4 / l; nor[o + 2] = nz / l
      const a = ctx.areaAt ? ctx.areaAt(x, z) : ''; bs[o] = town(x, z); bs[o + 1] = a === 'farmland' ? 1 : 0
      if (i < CELLS && j < CELLS) { const q = j * n + i; idx.push(q, q + n, q + 1, q + 1, q + n, q + n + 1) }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aBase', new THREE.BufferAttribute(bs, 3)); g.setIndex(idx)
    const t = { x0, z0, res: LO, age: 0 }; const p = lastPos; if (rectD(t, p) < 60) t.res = HI
    const tex = paint(x0, z0, t.res); const m = new THREE.Mesh(g, tileMaterial(tex, x0, z0)); m.receiveShadow = true; m.name = 'ground-tile'
    t.mesh = m; tiles.add(t); return m
  }
  const lastPos = new THREE.Vector3().copy(ctx.camera?.position || new THREE.Vector3())
  let chunks = null
  if (ctx.makeChunks) chunks = ctx.makeChunks({ size: TILE, radius: 520, build: (x0, z0) => { try { return build(x0, z0) } catch (e) { console.warn('ground tile ' + (e.stack || e)); return null } } })

  // ----- coarse near field and far terrain
  function farMaterial(map, far) {
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 })
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uCol: { value: map }, uNoise: { value: noise }, uFar: { value: far } })
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying vec2 vMapUv2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=position; vWN=normal; vMapUv2=uv;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vMapUv2;\n' + FAR_PARS).replace('#include <map_fragment>', FAR_MAP).replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(gBump,0.)).xyz);')
    }
    m.customProgramCacheKey = () => 'ground-far'; return m
  }
  const grid = (nx, nz, x0, z0, dx, dz, hf, uvf) => {
    const pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), idx = new Uint32Array((nx - 1) * (nz - 1) * 6); let q = 0
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * dx, z = z0 + j * dz, o = j * nx + i; pos[o * 3] = x; pos[o * 3 + 1] = hf(x, z, i, j); pos[o * 3 + 2] = z; const t = uvf(x, z); uv[o * 2] = t[0]; uv[o * 2 + 1] = t[1]; if (i < nx - 1 && j < nz - 1) { idx[q++] = o; idx[q++] = o + nx; idx[q++] = o + 1; idx[q++] = o + 1; idx[q++] = o + nx; idx[q++] = o + nx + 1 } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals(); return g
  }
  const F = data.far
  guard('nearfield', () => {
    const S = 3072, R = 3200, k = S / (2 * R), c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { alpha: false })
    g.setTransform(k, 0, 0, k, R * k, R * k); g.imageSmoothingQuality = 'high'
    if (F) g.drawImage(satFar.image, F.x0, F.z0, F.x1 - F.x0, F.z1 - F.z0)
    g.drawImage(satNear.image, sn.x0, sn.z0, sn.x1 - sn.x0, sn.z1 - sn.z0)
    g.lineJoin = g.lineCap = 'round'
    for (const r of data.roads) { if (FOOT[r.k]) continue; g.strokeStyle = r.k === 'track' ? 'rgba(168,150,124,.7)' : 'rgba(112,110,106,.9)'; g.lineWidth = Math.max(r.w, 4); g.beginPath(); r.p.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke() }
    const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
    const n = 321, m = new THREE.Mesh(grid(n, n, -R, -R, 20, 20, (x, z, i, j) => H(x, z) - (i === 0 || j === 0 || i === n - 1 || j === n - 1 ? 30 : 1), (x, z) => [(x + R) / (2 * R), (z + R) / (2 * R)]), farMaterial(t, 0)); m.name = 'ground-near'; group.add(m)
  })
  guard('far', () => {
    if (!F) return
    const h = new Float32Array(farBuf), sx = (F.x1 - F.x0) / (F.w - 1), sz = (F.z1 - F.z0) / (F.h - 1)
    const m = new THREE.Mesh(grid(F.w, F.h, F.x0, F.z0, sx, sz, (x, z, i, j) => { const e = Math.max(Math.abs(x), Math.abs(z)), t = Math.min(1, Math.max(0, (e - 2950) / 250)); return h[j * F.w + i] - 40 * (1 - t) }, (x, z) => [(x - F.x0) / (F.x1 - F.x0), (z - F.z0) / (F.z1 - F.z0)]), farMaterial(satFar, 1)); m.name = 'ground-far'; m.frustumCulled = false; group.add(m)
  })

  let fr = 0
  return {
    update(dt, p) {
      if (p) lastPos.copy(p)
      chunks?.update(lastPos)
      if (++fr % 8) return
      let up = null, ud = 1e9
      for (const t of tiles) {
        if (!t.mesh.parent) { if (++t.age > 4) { const u = t.mesh.material.userData.u; u.uMaskA.value.dispose(); u.uMaskB.value.dispose(); t.mesh.material.dispose(); tiles.delete(t) } continue }
        const d = rectD(t, lastPos); if ((t.res === LO && d < 45) || (t.res === HI && d > 190)) if (d < ud) { ud = d; up = t }
      }
      if (up) { up.res = up.res === LO ? HI : LO; const u = up.mesh.material.userData.u, o = [u.uMaskA.value, u.uMaskB.value], t = paint(up.x0, up.z0, up.res); u.uMaskA.value = t[0]; u.uMaskB.value = t[1]; o[0].dispose(); o[1].dispose() }
    }
  }
}
