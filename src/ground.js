// Terrain, streets, boulevard median, canals and mountains.
// Street layout is evaluated as distance fields in ground_worker.js (see ground_field.js) and shaded in ground_shaders.js.
import * as THREE from 'three'
import { NOISE, TILE_PARS, TILE_MAP, TILE_NORMAL, DEC_PARS, DEC_MAP, FAR_PARS, FAR_MAP } from './ground_shaders.js'
import { TILE, PAD, SPAN, CELLS, GRID, CELL, hash, isBlvd, isLoop, FOOT, resample, makeField, makeTown } from './ground_field.js'

const LAYERS = ['asphalt', 'pave', 'brickpave', 'grass', 'dirt']
const base = (import.meta.env && import.meta.env.BASE_URL) || './'
const url = p => base + p

function segDist(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1e-9
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l2))
  const x = a[0] + dx * t, z = a[1] + dz * t
  return { d: Math.hypot(px - x, pz - z), x, z }
}
function polyDist(px, pz, p) { let best = { d: 1e9 }; for (let i = 0; i + 1 < p.length; i++) { const q = segDist(px, pz, p[i], p[i + 1]); if (q.d < best.d) best = q } return best }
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
  const imgs = await Promise.all([...LAYERS.flatMap(l => ['d', 'n', 'r'].map(k => `tex/${l}_${k}.jpg`)), 'tex/asphalt_h.jpg'].map(u => loadImage(url(u)).catch(() => null)))
  const px = i => { if (!i) return null; g.drawImage(i, 0, 0, S, S); return g.getImageData(0, 0, S, S).data }
  // the scanned tarmac has long vertical cracks that would repeat visibly: cover them with clean columns
  const heal = D => { if (!D) return; for (const [a, b, o] of [[84, 172, 160], [488, 604, -190], [612, 684, 290], [688, 866, -515]]) for (let y = 0; y < S; y++) for (let x = a; x < b; x++) { const w = Math.min(1, Math.min(x - a, b - x) / 18), p = (y * S + x) * 4, q = (((y + 317) % S) * S + ((x + o + S) % S)) * 4; for (let c = 0; c < 3; c++) D[p + c] += (D[q + c] - D[p + c]) * w } }
  for (let l = 0; l < n; l++) {
    const o = l * S * S * 4, D = px(imgs[l * 3]); if (!l) heal(D); if (D) alb.set(D, o); else alb.fill(120, o, o + S * S * 4)
    const N = px(imgs[l * 3 + 1]); if (!l) heal(N); if (N) nor.set(N, o); else nor.fill(128, o, o + S * S * 4)
    const R = px(imgs[l * 3 + 2]); if (!l) heal(R); for (let i = 0; i < S * S; i++) alb[o + i * 4 + 3] = R ? R[i * 4] : 230
  }
  const hi = px(imgs[n * 3]); heal(hi) // aggregate height, high-passed, lives in the normal array's alpha
  if (hi) {
    const Q = 32, m = new Float32Array(Q * Q), k = S / Q; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) m[(y / k | 0) * Q + (x / k | 0)] += hi[(y * S + x) * 4] / (k * k)
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / k - .5 + Q, v = y / k - .5 + Q, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, M = (p, q) => m[(q % Q) * Q + p % Q], lo = (M(i, j) * (1 - a) + M(i + 1, j) * a) * (1 - b) + (M(i, j + 1) * (1 - a) + M(i + 1, j + 1) * a) * b, o = (y * S + x) * 4; nor[o + 3] = Math.max(0, Math.min(255, 150 + (hi[o] - lo) * 3.2)) }
  } else for (let i = 3; i < S * S * 4; i += 4) nor[i] = 150
  const mk = a => { const t = new THREE.DataArrayTexture(a, S, S, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t }
  for (let i = 1; i < nor.length; i += 4) nor[i] = 255 - nor[i] // canvas rows go top-down: green follows
  return { alb: mk(alb), nor: mk(nor) }
}
// 4 x 2 cells: straight, straight+left, straight+right, YAVAŞ | round cover, drain grate, bus-stop zigzag, square cover
function decalAtlas(aniso) {
  const C = 512, c = document.createElement('canvas'); c.width = C * 4; c.height = C * 2; const g = c.getContext('2d')
  const cell = (i, f) => { g.save(); g.translate((i % 4) * C, (i >> 2) * C); g.beginPath(); g.rect(0, 0, C, C); g.clip(); f(); g.restore() }
  g.fillStyle = g.strokeStyle = '#fff'; const poly = p => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill() }
  const up = x => { poly([[x - 32, 500], [x + 32, 500], [x + 32, 200], [x - 32, 200]]); poly([[x - 100, 205], [x, 12], [x + 100, 205]]) }
  const side = (x, s) => { poly([[x, 430], [x, 372], [x + s * 120, 300], [x + s * 120, 352]]); poly([[x + s * 110, 246], [x + s * 215, 318], [x + s * 110, 405]]) }
  cell(0, () => up(256)); cell(1, () => { up(330); side(320, -1) }); cell(2, () => { up(182); side(192, 1) })
  cell(3, () => { g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.setTransform(1, 0, 0, 2.55, 3 * C + 256, 440); g.font = 'bold 146px Arial, Helvetica, sans-serif'; g.fillText('YAVAŞ', 0, 0, 480); g.setTransform(1, 0, 0, 1, 0, 0) })
  const iron = (sq) => { const R = 236; const sh = r => { g.beginPath(); if (sq) g.rect(256 - r, 256 - r, 2 * r, 2 * r); else g.arc(256, 256, r, 0, 7); g.fill() }
    g.fillStyle = '#5a7a5a'; sh(R + 14); g.fillStyle = '#8c8c8c'; sh(R - 14); g.fillStyle = '#101010'; sh(R - 30); g.fillStyle = '#9a9a9a'; sh(R - 38); g.fillStyle = '#3c3c3c'; sh(R - 56)
    g.save(); g.beginPath(); if (sq) g.rect(256 - R + 60, 256 - R + 60, 2 * R - 120, 2 * R - 120); else g.arc(256, 256, R - 60, 0, 7); g.clip(); g.fillStyle = '#c8c8c8'; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const px = 40 + x * 30 + (y & 1) * 15, py = 40 + y * 30; g.save(); g.translate(px, py); g.rotate((x + y) & 1 ? .78 : -.78); g.fillRect(-10, -4, 20, 8); g.restore() } g.restore()
    g.fillStyle = '#b8b8b8'; g.beginPath(); g.arc(256, 256, 62, 0, 7); g.fill(); g.fillStyle = '#2c2c2c'; g.font = 'bold 34px Arial'; g.textAlign = 'center'; g.fillText('SU', 256, 268); g.fillStyle = '#050505'; for (const s of [-1, 1]) g.fillRect(256 + s * 120 - 14, 250, 28, 12) }
  cell(4, () => iron(0)); cell(7, () => iron(1))
  cell(5, () => { g.fillStyle = '#5a7a5a'; g.fillRect(6, 6, 500, 500); g.fillStyle = '#a0a0a0'; g.fillRect(30, 18, 452, 476); g.fillStyle = '#000'; for (let i = 0; i < 11; i++) for (const x of [58, 270]) g.fillRect(x, 36 + i * 41, 184, 22) })
  cell(6, () => { g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 34; g.lineJoin = 'miter'; g.beginPath(); for (let i = 0; i <= 8; i++) g[i ? 'lineTo' : 'moveTo'](i & 1 ? 470 : 42, 10 + i * 61.5); g.stroke() })
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = aniso; t.premultiplyAlpha = false; return t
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

  // ----- street field workers (fallback: the same code on the main thread, one tile per frame)
  const blds = data.buildings.map((b, n) => ({ p: b.p, cx: b.cx ?? b.p[0][0], cz: b.cz ?? b.p[0][1], k: b.k, sh: b.sh, id: b.id ?? n, f: b.f }))
  const town = makeTown(blds), pay = { roads: data.roads.map(r => ({ k: r.k, w: r.w, n: r.n, o: r.o, p: r.p })), areas: data.areas || [], water: data.water || [], buildings: blds, median: med.all.map(m => ({ x: m.x, z: m.z, w: m.w })) }
  const done = [], workers = [], jobs = new Map(), perf = { frame: 0, build: 0, upload: 0, paint: 0, tiles: 0 }; let jid = 0, local = null
  const railWalls = L => { for (const r of L || []) for (let i = 0; i + 1 < r.length; i += 2) { const a = r[i], b = r[Math.min(r.length - 1, i + 2)]; ctx.addCollider?.({ poly: [a, b], rail: true }) } }
  const lost = m => { console.warn('ground worker: ' + m); workers.length = 0; if (!local) { local = makeField(pay); railWalls(local.rails) } for (const t of jobs.values()) t.busy = false; jobs.clear() }
  try {
    const n = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 4) - 3))
    for (let i = 0; i < n; i++) {
      const w = new Worker(new URL('./ground_worker.js', import.meta.url), { type: 'module' }); w.load = 0
      w.onmessage = e => { const m = e.data; if (m.fail) return lost(m.fail); if (m.ready) { if (m.rails) railWalls(m.rails); return } w.load--; const t = jobs.get(m.id); jobs.delete(m.id); if (m.err) return console.warn('ground tile: ' + m.err); perf.paint = Math.max(perf.paint, m.ms); if (t) done.push([t, m.o]) }
      w.onerror = e => lost(e.message || 'error'); w.postMessage({ init: pay, first: i === 0 }); workers.push(w)
    }
  } catch (e) { lost(e.message) }

  // ----- textures (async part)
  const aniso = Math.min(8, ctx.renderer?.capabilities?.getMaxAnisotropy?.() || 8)
  const TL = new THREE.TextureLoader(), lt = u => TL.loadAsync(url(u)).then(t => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t })
  const noise = noiseTexture()
  const [arr, satNear, satFar, farBuf] = await Promise.all([texArrays(aniso), lt('data/sat_near.jpg'), lt('data/sat_far.jpg'), fetch(url('data/far.bin')).then(r => r.arrayBuffer())])
  const sn = data.satNear

  const U = ctx.uniforms || {}, shared = { uAlb: { value: arr.alb }, uNor: { value: arr.nor }, uNoise: { value: noise }, uWet: U.uWet || { value: 0 }, uRain: U.uRain || { value: 0 }, uTime: U.uTime || { value: 0 }, uSunDir: U.uSunDir || { value: new THREE.Vector3(.4, .8, .4) } }
  const satV = new THREE.Vector4(sn.x0, sn.z0, 1 / (sn.x1 - sn.x0), 1 / (sn.z1 - sn.z0))
  const frag = (s, pars, map) => { s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + pars).replace('#include <map_fragment>', map).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <normal_fragment_maps>', TILE_NORMAL) }
  function tileMaterial() {
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 })
    const u = m.userData.u = { uMaskA: { value: null }, uMaskB: { value: null }, uSat: { value: satNear }, uTile: { value: new THREE.Vector4() }, uSatExt: { value: satV } }
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, shared, u)
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aBase; varying vec3 vWP; varying vec3 vBase;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*vec4(position,1.)).xyz; vBase=aBase;')
      frag(s, TILE_PARS, TILE_MAP)
    }
    m.customProgramCacheKey = () => 'ground-tile2'
    return m
  }
  const decMat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 })
  const atlas = decalAtlas(aniso)
  decMat.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared, { uAtlas: { value: atlas } })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aL; attribute vec4 aK; varying vec3 vWP; varying vec4 vL; varying vec4 vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*vec4(position,1.)).xyz; vL=aL; vK=aK;')
    frag(s, DEC_PARS, DEC_MAP); s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', 'float metalnessFactor=decMetal;')
  }
  decMat.customProgramCacheKey = () => 'ground-decal2'
  const furnMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .46, metalness: .35, side: THREE.DoubleSide })

  // ----- pooled GPU resources: textures are re-filled with texSubImage, materials never recompile
  const LO = 256, HI = 512, pool = { [LO]: [], [HI]: [], mat: [] }, spare = { [LO]: [], [HI]: [] }
  const takeTex = (res, o) => {
    let p = pool[res].pop()
    if (!p) { const mk = (type) => { const t = new THREE.DataTexture(null, res, res, THREE.RGBAFormat, type); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; return t }; p = { a: mk(THREE.HalfFloatType), b: mk(THREE.UnsignedByteType), res } }
    p.a.image = { data: o.A, width: res, height: res }; p.b.image = { data: o.B, width: res, height: res }; p.a.needsUpdate = p.b.needsUpdate = true; return p
  }
  const giveTex = p => { if (!p) return; if (spare[p.res].length < 4) spare[p.res].push([p.a.image.data, p.b.image.data]); if (pool[p.res].length < 14) pool[p.res].push(p); else { p.a.dispose(); p.b.dispose() } }
  const tiles = new Set(), lastPos = new THREE.Vector3().copy(ctx.camera?.position || new THREE.Vector3()), ahead = new THREE.Vector3(), vel = new THREE.Vector3()
  // distance to the stretch of road covered in the next seconds, not just to the eye
  const rectD = t => { let m = 1e9; for (const k of [0, .5, 1]) { const x = lastPos.x + ahead.x * k, z = lastPos.z + ahead.z * k; m = Math.min(m, Math.hypot(Math.max(t.x0 - x, 0, x - t.x0 - TILE), Math.max(t.z0 - z, 0, z - t.z0 - TILE))) } return m }
  const gridIdx = (() => { const n = CELLS + 1, a = []; for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) { const q = j * n + i; a.push(q, q + n, q + 1, q + 1, q + n, q + n + 1) } return new THREE.BufferAttribute(new Uint16Array(a), 1) })()
  function build(x0, z0) {
    const n = CELLS + 1, hy = new Float32Array(GRID * GRID), pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), bs = new Float32Array(n * n * 3)
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) hy[j * GRID + i] = H(x0 + (i - 1) * CELL, z0 + (j - 1) * CELL)
    let y0 = 1e9, y1 = -1e9
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = x0 + i * CELL, z = z0 + j * CELL, o = (j * n + i) * 3, q = (j + 1) * GRID + i + 1, y = hy[q]; pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; y0 = Math.min(y0, y); y1 = Math.max(y1, y)
      const nx = hy[q - 1] - hy[q + 1], nz = hy[q - GRID] - hy[q + GRID], l = Math.hypot(nx, 2 * CELL, nz); nor[o] = nx / l; nor[o + 1] = 2 * CELL / l; nor[o + 2] = nz / l
      bs[o] = town(x, z); if (bs[o] < .3 && ctx.areaAt && ctx.areaAt(x, z) === 'farmland') bs[o + 1] = 1
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aBase', new THREE.BufferAttribute(bs, 3)); g.setIndex(gridIdx)
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x0 + TILE / 2, (y0 + y1) / 2, z0 + TILE / 2), Math.hypot(TILE * .708, (y1 - y0) / 2 + 1))
    const mat = pool.mat.pop() || tileMaterial(); mat.userData.u.uTile.value.set(x0 - PAD, z0 - PAD, 1 / SPAN, 0)
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.name = 'ground-tile'; m.visible = false; m.matrixAutoUpdate = false
    const t = { x0, z0, i: Math.round(x0 / TILE), j: Math.round(z0 / TILE), res: 0, want: 0, hy, mesh: m, age: 0, busy: false, tex: null }; tiles.add(t); return m
  }
  const post = t => {
    const s = spare[t.want].pop(), hi = t.want === HI, job = { i: t.i, j: t.j, res: t.want, hi, furn: !t.furn, hy: t.hy, ra: s?.[0], rb: s?.[1] }
    t.busy = true; t.sent = t.want
    if (local) { const q = performance.now(); try { done.push([t, local.paint(job)]) } catch (e) { console.warn('ground tile: ' + (e.stack || e)) } perf.paint = Math.max(perf.paint, performance.now() - q); return true }
    let w = null; for (const v of workers) if (v.load < 2 && (!w || v.load < w.load)) w = v; if (!w) { t.busy = false; if (s) spare[t.want].push(s); return false }
    w.load++; jobs.set(++jid, t); w.postMessage({ id: jid, job }, s ? [s[0].buffer, s[1].buffer] : []); return true
  }
  const geo = (o, map) => { const g = new THREE.BufferGeometry(); for (const [k, name, n] of map) g.setAttribute(name, new THREE.BufferAttribute(o[k], n)); if (o.i) g.setIndex(new THREE.BufferAttribute(o.i, 1)); return g }
  const child = (t, key, o, map, mat) => { if (t[key]) { t.mesh.remove(t[key]); t[key].geometry.dispose(); t[key] = null } if (!o) return; const m = new THREE.Mesh(geo(o, map), mat); m.geometry.boundingSphere = t.mesh.geometry.boundingSphere; m.receiveShadow = true; m.matrixAutoUpdate = false; t[key] = m; t.mesh.add(m); return m }
  function apply(t, o) {
    t.busy = false; if (!tiles.has(t)) { spare[t.sent].length < 4 && spare[t.sent].push([o.A, o.B]); return }
    const old = t.tex, u = t.mesh.material.userData.u; t.tex = takeTex(t.sent, o); u.uMaskA.value = t.tex.a; u.uMaskB.value = t.tex.b; giveTex(old); t.res = t.sent; t.mesh.visible = true
    child(t, 'kerb', o.kerb, [['p', 'position', 3], ['n', 'normal', 3]], t.mesh.material)
    const d = child(t, 'dec', o.dec, [['p', 'position', 3], ['n', 'normal', 3], ['l', 'aL', 4], ['k', 'aK', 4]], decMat); if (d) d.renderOrder = -5
    if (!t.furn && o.furn) { const f = child(t, 'furn', o.furn, [['p', 'position', 3], ['n', 'normal', 3], ['c', 'color', 3]], furnMat); f.castShadow = true } t.furn ||= true
    perf.tiles++
  }
  let chunks = null
  if (ctx.makeChunks) chunks = ctx.makeChunks({ size: TILE, radius: 540, build: (x0, z0) => { try { const q = performance.now(), m = build(x0, z0); perf.build = Math.max(perf.build, performance.now() - q); return m } catch (e) { console.warn('ground tile ' + (e.stack || e)); return null } } })
  const mgr = { pending: 0, live: new Map(), update() { } }; ctx.managers?.push(mgr) // lets the loader wait for the workers
  ctx.groundPerf = perf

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

  // ?gperf=1 : drive the streaming at 160 km/h without a car and report the worst frame
  const bench = typeof location !== 'undefined' && /[?&]gperf=/.test(location.search) ? { d: 0, n: 0, t: 0, gap: 0, over: 0, sum: 0, last: 0 } : null
  let first = true
  return {
    update(dt, p) {
      const q0 = performance.now(), warm = ctx.warm || (ctx.budget || 0) > 30
      if (p) lastPos.set(p.x, p.y ?? 0, p.z)
      const v = ctx.car && ctx.car.active && ctx.car.vel; vel.set(v ? v.x : 0, 0, v ? v.z : 0); const sp = Math.hypot(vel.x, vel.z)
      ahead.copy(vel).multiplyScalar(sp > 6 ? Math.min(3.2, 240 / sp) : 0)
      if (bench) { if (!warm) { bench.d += .73; bench.n++ } lastPos.x -= bench.d * .33; lastPos.z += bench.d * .94; ahead.set(-.33 * 140, 0, .94 * 140) }
      const c = first ? lastPos : new THREE.Vector3(lastPos.x + ahead.x, lastPos.y, lastPos.z + ahead.z); first = false
      chunks?.update(c)
      // finished tiles: one upload per frame in play, everything while loading
      const q1 = performance.now(); if (done.length) { if (warm) while (done.length) apply(...done.pop()); else { let b = 0, bd = 1e9; for (let i = 0; i < done.length; i++) { const e = rectD(done[i][0]); if (e < bd) { bd = e; b = i } } apply(...done.splice(b, 1)[0]) } perf.upload = Math.max(perf.upload, performance.now() - q1) }
      let left = 0; const need = []
      for (const t of tiles) {
        if (!t.mesh.parent) { if (++t.age > 30 && !t.busy) { giveTex(t.tex); for (const k of ['kerb', 'dec', 'furn']) t[k]?.geometry?.dispose(); if (pool.mat.length < 24) pool.mat.push(t.mesh.material); else t.mesh.material.dispose(); tiles.delete(t) } continue }
        const d = rectD(t); t.want = d < 95 ? HI : d > 170 || !t.res ? LO : t.res
        if (!t.res || t.res !== t.want) { left++; if (!t.busy) need.push([t.res ? d + 60 : d, t]) }
      }
      if (need.length) { need.sort((a, b) => a[0] - b[0]); for (const [, t] of need) if (!post(t) || local) break }
      mgr.pending = left; if (!warm) { const e = performance.now() - q0; perf.frame = Math.max(perf.frame, e); if (bench) { if (bench.last && q0 - bench.last < 400) { bench.gap = Math.max(bench.gap, q0 - bench.last); if (q0 - bench.last > 25) bench.over++ } bench.last = q0; bench.sum += e; if (bench.n % 120 === 0) console.warn(`[ground] frames ${bench.n} dist ${bench.d | 0} m, update mean ${(bench.sum / bench.n).toFixed(2)} ms worst ${perf.frame.toFixed(1)} (build ${perf.build.toFixed(1)}, upload ${perf.upload.toFixed(1)}), worker paint max ${perf.paint.toFixed(0)} ms, frame gap max ${bench.gap.toFixed(1)} ms, >25ms ${bench.over}, tiles ${perf.tiles}`) } }
    }
  }
}
