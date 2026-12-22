// Driving + ambience effects: tyre smoke, dust, skid marks, spray, sparks, debris, backfires, rain, leaves, birds, motes, chimney smoke.
// 8 instanced draw calls at most (invisible systems are not drawn), typed-array pools, no per-frame allocations in this module.
import * as THREE from 'three'
import { puffAtlas, noiseTexture } from './fx_tex.js'
import * as G from './fx_shaders.js'
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v) }
const DUST = [[.5, .4, .29], [.44, .39, .28], [.52, .47, .41]] // dirt, grass, paving
export function createFX(ctx) {
  const { scene, camera } = ctx, CU = ctx.uniforms, R = ctx.rng ? ctx.rng(4711) : (() => { let s = 1; return () => (s = (s * 16807) % 2147483647) / 2147483647 })()
  const H = (x, z) => ctx.H(x, z), rr = (a, b) => a + (b - a) * R(), t0 = performance.now()
  if (!CU.uRipple) CU.uRipple = { value: 0 }
  const V = () => new THREE.Vector3(), atlas = puffAtlas(ctx.rng ? ctx.rng(91) : R), noise = noiseTexture(ctx.rng ? ctx.rng(17) : R)
  const U = {
    uSunDir: CU.uSunDir, uSunCol: { value: V() }, uAmb: { value: V() }, uFogCol: { value: V() }, uFogD: { value: 0 }, uCamV: { value: V() }, uT: { value: 0 }, uNight: CU.uNight || { value: 0 },
    uFlash: { value: new THREE.Vector4() }, uFlashCol: { value: V().set(1, .5, .16) }, uCP: { value: V() }, uCR: { value: V().set(1, 0, 0) }, uCU: { value: V().set(0, 1, 0) }, uCF: { value: V().set(0, 0, 1) }, uCH: { value: V().set(.74, .42, 1.95) },
    uCarOn: { value: 0 }, uBrake: { value: 0 }, uAtlas: { value: atlas }, uNoise: { value: noise }, uOff: { value: V() }, uRV: { value: V().set(1, -9.5, .5) }, uWind: { value: V().set(.9, 0, .45) }, uPx: { value: 900 }, uMote: { value: 0 }, uBird: { value: 1 },
    uC0: { value: new THREE.Vector4() }, uC1: { value: new THREE.Vector4() }
  }
  const PRE = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, transparent: true, depthWrite: false }
  const mat = (v, f, o) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: v, fragmentShader: f, side: THREE.DoubleSide, ...o })
  const quad = (flat, sub) => { // unit quad; flat = xz plane; sub = subdivisions along x
    const g = new THREE.InstancedBufferGeometry(), n = sub || 1, p = [], ix = []
    for (let i = 0; i <= n; i++) for (let j = 0; j < (flat ? 3 : 2); j++) { const x = i / n - .5, y = flat ? j / 2 - .5 : j - .5; p.push(x, flat ? 0 : y, flat ? y : 0) }
    const k = flat ? 3 : 2; for (let i = 0; i < n; i++) for (let j = 0; j < k - 1; j++) { const a = i * k + j; ix.push(a, a + k, a + 1, a + 1, a + k, a + k + 1) }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g
  }
  const inst = (g, names, max) => { // interleaved vec4 instance streams
    const st = names.length * 4, a = new Float32Array(max * st), b = new THREE.InstancedInterleavedBuffer(a, st, 1), range = { start: 0, count: 0 }; b.setUsage(THREE.DynamicDrawUsage)
    names.forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(b, 4, i * 4))); g.instanceCount = 0
    return { a, st, g, up(n) { g.instanceCount = n; if (!n) return; range.start = 0; range.count = n * st; b.updateRanges.length = 0; b.updateRanges[0] = range; b.needsUpdate = true } }
  }
  const mesh = (g, m, order, name) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.name = 'fx_' + name; o.matrixAutoUpdate = false; o.userData.noAO = true; o.userData.cannotReceiveAO = true; scene.add(o); return o }

  // ---------- 1. soft sprites (smoke, dust, mist, flame puffs, glows)
  const SM = 1300, sg = quad(false), sI = inst(sg, ['aP', 'aC', 'aD', 'aE'], SM), smoke = mesh(sg, mat(G.smokeV, G.smokeF, PRE), 30, 'smoke')
  const F = {}; for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'age', 'life', 's0', 's1', 'a', 'r', 'g', 'b', 'gy', 'lit', 'em', 'rot', 'vr', 'kind', 'seed', 'drag', 'buoy', 'cell', 'depth']) F[k] = new Float32Array(SM)
  let sHead = 0, sLive = 0; F.life.fill(0)
  const puff = (x, y, z, vx, vy, vz, life, s0, s1, a, r, g, b, gy, drag, buoy, kind = 0, em = 0) => {
    let i = sHead; for (let n = 0; n < 24 && F.life[i] > 0; n++) i = (i + 1) % SM; sHead = (i + 1) % SM
    F.x[i] = x; F.y[i] = y; F.z[i] = z; F.vx[i] = vx; F.vy[i] = vy; F.vz[i] = vz; F.age[i] = 0; F.life[i] = life; F.s0[i] = s0; F.s1[i] = s1; F.a[i] = a; F.r[i] = r; F.g[i] = g; F.b[i] = b; F.gy[i] = gy
    F.drag[i] = drag; F.buoy[i] = buoy; F.kind[i] = kind; F.em[i] = em; F.rot[i] = R() * 6.283; F.vr[i] = (R() - .5) * 1.1; F.seed[i] = R(); F.cell[i] = Math.floor(R() * 4); F.lit[i] = litCar; return i
  }
  const NB = 256, bk = new Uint16Array(NB + 1), ord = new Uint16Array(SM), key = new Uint16Array(SM)
  function updSmoke(dt) {
    const wx = U.uWind.value.x, wz = U.uWind.value.z, m = camera.matrixWorld.elements, cx = m[12], cy = m[13], cz = m[14], fx = -m[8], fy = -m[9], fz = -m[10]; let live = 0, dn = 1e9, dx = -1e9
    for (let i = 0; i < SM; i++) {
      const L = F.life[i]; if (L <= 0) continue; const ag = F.age[i] += dt; if (ag >= L) { F.life[i] = 0; continue }
      if (F.kind[i] < 1.5) {
        const k = 1 / (1 + F.drag[i] * dt), t = ag / L, sd = F.seed[i] * 40, w = F.kind[i] < .5 ? 1 : 0, amp = w * (1.3 - .5 * t) * dt * 1.6, X = F.x[i], Y = F.y[i], Z = F.z[i], wi = w * clamp(ag * .8, 0, 1)
        F.vx[i] = wx * wi + (F.vx[i] - wx * wi) * k + (Math.cos(Y * 1.7 + time * .9 + sd * .2) + Math.sin(Z * .8 - time * .6)) * amp
        F.vz[i] = wz * wi + (F.vz[i] - wz * wi) * k + (Math.sin(Y * 1.5 - time * .8 + sd * .2) + Math.cos(X * .9 + time * .7)) * amp
        F.vy[i] = F.buoy[i] + (F.vy[i] - F.buoy[i]) * k + Math.sin(X * 1.1 + Z * 1.3 + time + sd * .15) * amp * .7
        F.x[i] = X + F.vx[i] * dt; F.y[i] = Y + F.vy[i] * dt; F.z[i] = Z + F.vz[i] * dt; F.rot[i] += F.vr[i] * dt * (1 - .6 * t)
        const lo = F.gy[i] + (F.s0[i] + (F.s1[i] - F.s0[i]) * t) * .2; if (F.y[i] < lo) { F.y[i] += (lo - F.y[i]) * Math.min(1, dt * 9); if (F.vy[i] < 0) F.vy[i] *= .8 }
      }
      const d = (F.x[i] - cx) * fx + (F.y[i] - cy) * fy + (F.z[i] - cz) * fz; F.depth[i] = d; if (d < dn) dn = d; if (d > dx) dx = d; live++
    }
    // back-to-front counting sort
    bk.fill(0); const q = (NB - 1) / Math.max(1e-3, dx - dn); for (let i = 0; i < SM; i++) if (F.life[i] > 0) { const k = NB - 1 - ((F.depth[i] - dn) * q | 0); key[i] = k; bk[k + 1]++ }
    for (let k = 0; k < NB; k++) bk[k + 1] += bk[k]; for (let i = 0; i < SM; i++) if (F.life[i] > 0) ord[bk[key[i]]++] = i
    const a = sI.a; let o = 0, n = 0
    for (let j = 0; j < live; j++) {
      const i = ord[j]; if (F.depth[i] < -F.s1[i]) continue; const t = F.age[i] / F.life[i], gr = (1 - Math.exp(-3 * t)) * 1.0524, kd = F.kind[i]
      a[o] = F.x[i]; a[o + 1] = F.y[i]; a[o + 2] = F.z[i]; a[o + 3] = F.s0[i] + (F.s1[i] - F.s0[i]) * gr
      a[o + 4] = F.r[i]; a[o + 5] = F.g[i]; a[o + 6] = F.b[i]; a[o + 7] = F.a[i] * (kd > .5 ? (1 - t) * (1 - t) : Math.min(1, F.age[i] * 14 + .15) * Math.pow(1 - t, 1.25))
      a[o + 8] = F.rot[i]; a[o + 9] = t; a[o + 10] = F.cell[i]; a[o + 11] = kd; a[o + 12] = F.gy[i]; a[o + 13] = F.lit[i]; a[o + 14] = F.em[i]; a[o + 15] = F.seed[i]; o += 16; n++
    }
    sLive = n; sI.up(n); smoke.visible = n > 0
  }

  // ---------- 2. skid marks / wet tracks / ruts: four ribbons of 1000 nodes in one ring buffer
  const SN = 1000, sv = new Float32Array(4 * SN * 2 * 8), sB = new THREE.InterleavedBuffer(sv, 8), skG = new THREE.BufferGeometry(), skI = new Uint16Array(4 * SN * 6); sB.setUsage(THREE.DynamicDrawUsage)
  for (let w = 0, o = 0; w < 4; w++) for (let i = 0; i < SN; i++) { const a = (w * SN + i) * 2, b = (w * SN + (i + 1) % SN) * 2; skI[o++] = a; skI[o++] = b; skI[o++] = a + 1; skI[o++] = a + 1; skI[o++] = b; skI[o++] = b + 1 }
  skG.setAttribute('aS', new THREE.InterleavedBufferAttribute(sB, 4, 0)); skG.setAttribute('aT', new THREE.InterleavedBufferAttribute(sB, 4, 4)); skG.setAttribute('position', new THREE.InterleavedBufferAttribute(sB, 3, 0)); skG.setIndex(new THREE.BufferAttribute(skI, 1))
  const skid = mesh(skG, mat(G.skidV, G.skidF, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -6, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), 4, 'skid'); skid.visible = false
  const ws = [0, 1, 2, 3].map(w => ({ w, head: 0, on: false, lx: 0, ly: 0, lz: 0, px: 0, py: 0, pz: 0, has: false, dist: 0, lo: 1e9, hi: -1, range: { start: 0, count: 0 }, acc: 0, accD: 0, accW: 0, accS: 0, accG: 0, dirt: 0, tk: 0 }))
  const node = (S, i, x, z, sx, sz, hw, off, al, kind) => {
    let o = (S.w * SN + i) * 16; for (let k = -1; k < 2; k += 2) { const X = x + sx * hw * k, Z = z + sz * hw * k; sv[o] = X; sv[o + 1] = H(X, Z) + off; sv[o + 2] = Z; sv[o + 3] = al; sv[o + 4] = k; sv[o + 5] = S.dist; sv[o + 6] = time; sv[o + 7] = kind; o += 8 }
    if (i < S.lo) S.lo = i; if (i > S.hi) S.hi = i
  }
  const alpha0 = (S, i) => { const o = (S.w * SN + i) * 16; sv[o + 3] = 0; sv[o + 11] = 0; if (i < S.lo) S.lo = i; if (i > S.hi) S.hi = i }
  function trail(S, wh, al, kind, sx, sz, hw, off, speed) {
    const x = wh.pos.x, z = wh.pos.z
    if (al < .015) { if (S.on) { alpha0(S, S.head); S.on = false } return }
    if (!S.on || S.tk !== kind) { if (S.on) alpha0(S, S.head); S.head = (S.head + 1) % SN; node(S, S.head, x, z, sx, sz, hw, off, 0, kind); S.on = true; S.tk = kind; S.lx = x; S.lz = z; S.head = (S.head + 1) % SN; alpha0(S, (S.head + 1) % SN); alpha0(S, (S.head + 2) % SN) }
    const d = Math.hypot(x - S.lx, z - S.lz); node(S, S.head, x, z, sx, sz, hw, off, al, kind)
    if (d > 6) { alpha0(S, S.head); S.on = false; return } // teleported
    if (d > .22 + speed * .012) { S.dist += d; S.lx = x; S.lz = z; node(S, S.head, x, z, sx, sz, hw, off, al, kind); S.head = (S.head + 1) % SN; node(S, S.head, x, z, sx, sz, hw, off, al, kind); alpha0(S, (S.head + 1) % SN); alpha0(S, (S.head + 2) % SN); skid.visible = true }
  }
  function upSkid() {
    let any = false; sB.updateRanges.length = 0
    for (let k = 0; k < 4; k++) { const S = ws[k]; if (S.hi < 0) continue; S.range.start = (S.w * SN + S.lo) * 16; S.range.count = (S.hi - S.lo + 1) * 16; sB.updateRanges.push(S.range); any = true }
    if (any) sB.needsUpdate = true
  }
  sB.onUploadCallback = () => { for (let k = 0; k < 4; k++) { ws[k].lo = 1e9; ws[k].hi = -1 } } // called by WebGLAttributes after each upload

  // ---------- 3. streaks (sparks, droplets, gravel, exhaust flames)
  const TN = 900, tg = quad(false); { const p = tg.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + .5) }
  const tI = inst(tg, ['aP', 'aV', 'aC'], TN), streaks = mesh(tg, mat(G.streakV, G.streakF, PRE), 31, 'streaks'), T = {}
  for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'age', 'life', 'w', 'len', 'r', 'g', 'b', 'm', 'drag', 'gy']) T[k] = new Float32Array(TN); let tHead = 0
  const streak = (x, y, z, vx, vy, vz, life, w, len, r, g, b, m, drag, gy) => { const i = tHead; tHead = (tHead + 1) % TN; T.x[i] = x; T.y[i] = y; T.z[i] = z; T.vx[i] = vx; T.vy[i] = vy; T.vz[i] = vz; T.age[i] = 0; T.life[i] = life; T.w[i] = w; T.len[i] = len; T.r[i] = r; T.g[i] = g; T.b[i] = b; T.m[i] = m; T.drag[i] = drag; T.gy[i] = gy }
  function updStreaks(dt, car) {
    const cvx = car && car.active ? car.vel.x : 0, cvz = car && car.active ? car.vel.z : 0
    const a = tI.a; let o = 0, n = 0
    for (let i = 0; i < TN; i++) {
      if (T.life[i] <= 0) continue; T.age[i] += dt; if (T.age[i] >= T.life[i]) { T.life[i] = 0; continue }
      const m = T.m[i], k = 1 / (1 + T.drag[i] * dt); if (m < 2.5) T.vy[i] -= 9.81 * dt; T.vx[i] *= k; T.vy[i] *= k; T.vz[i] *= k
      T.x[i] += T.vx[i] * dt; T.y[i] += T.vy[i] * dt; T.z[i] += T.vz[i] * dt
      if (T.y[i] < T.gy[i] + .01 && T.vy[i] < 0) { if (m > .5 && m < 1.5) { T.life[i] = 0; continue } T.y[i] = T.gy[i] + .01; T.vy[i] *= -.42; T.vx[i] *= .72; T.vz[i] *= .72 }
      const fl = m > 2.5, X = T.vx[i] - (fl ? cvx : 0), Y = T.vy[i], Z = T.vz[i] - (fl ? cvz : 0), sp = Math.hypot(X, Y, Z) || 1, L = (fl ? T.len[i] : Math.max(T.w[i] * 1.2, sp * T.len[i])) / sp
      a[o] = T.x[i]; a[o + 1] = T.y[i]; a[o + 2] = T.z[i]; a[o + 3] = T.w[i]; a[o + 4] = X * L; a[o + 5] = Y * L; a[o + 6] = Z * L; a[o + 7] = T.age[i] / T.life[i]; a[o + 8] = T.r[i]; a[o + 9] = T.g[i]; a[o + 10] = T.b[i]; a[o + 11] = m; o += 12; n++
    }
    tI.up(n); streaks.visible = n > 0
  }

  // ---------- 4. solid bits: litter leaves/paper lying at the kerbs [0..LT) + thrown grass / debris
  const LT = 230, BN = 420, bg = quad(true, 4), bI = inst(bg, ['aP', 'aR', 'aC'], BN), bits = mesh(bg, mat(G.bitsV, G.bitsF, {}), 0, 'bits'), B = {}
  for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'yaw', 'pit', 'rol', 'wy', 'wp', 'wr', 's', 'r', 'g', 'b', 'k', 'life', 'st', 'gy', 'sd', 'lit']) B[k] = new Float32Array(BN); let bHead = LT, litHead = 0, warmN = 0
  const LEAF = [[.42, .33, .12], [.34, .2, .08], [.24, .3, .08], [.5, .4, .17], [.3, .15, .07], [.17, .24, .06]]
  const placeLitter = (i, cx, cz, r0, r1) => { const a = R() * 6.283, r = Math.sqrt(rr(r0 * r0, r1 * r1)), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, d = ctx.roadDist ? ctx.roadDist(x, z).d : 0; if (d < -1.1 || d > 1.3 || (ctx.buildingAt && ctx.buildingAt(x, z))) return false
    const pap = R() < .09, c = LEAF[Math.floor(R() * 6)], v = .8 + .45 * R(), g = H(x, z); B.x[i] = x; B.z[i] = z; B.gy[i] = g + (d > 0 && d < 1.3 ? .0 : 0) + .012; B.y[i] = B.gy[i]; B.vx[i] = B.vy[i] = B.vz[i] = 0; B.yaw[i] = R() * 6.283; B.pit[i] = (R() - .5) * .5; B.rol[i] = (R() - .5) * .5; B.s[i] = pap ? .1 + .09 * R() : .055 + .05 * R()
    B.r[i] = pap ? .74 : c[0] * v; B.g[i] = pap ? .73 : c[1] * v; B.b[i] = pap ? .69 : c[2] * v; B.k[i] = pap ? 1 : 0; B.life[i] = 1; B.st[i] = 0; B.sd[i] = R() * 50; B.lit[i] = sunAt(x, g + .1, z); return true }
  const kick = (i, vx, vy, vz) => { B.vx[i] = vx; B.vy[i] = vy; B.vz[i] = vz; B.st[i] = 1; B.wy[i] = (R() - .5) * 9; B.wp[i] = (R() - .5) * 14; B.wr[i] = (R() - .5) * 14 }
  const bit = (x, y, z, vx, vy, vz, s, r, g, b, k, life, gy) => { const i = bHead; bHead = bHead + 1 >= BN ? LT : bHead + 1; B.x[i] = x; B.y[i] = y; B.z[i] = z; B.s[i] = s; B.r[i] = r; B.g[i] = g; B.b[i] = b; B.k[i] = k; B.life[i] = life; B.gy[i] = gy + .012; B.sd[i] = R() * 50; B.yaw[i] = R() * 6.28; B.pit[i] = R() * 6; B.rol[i] = R() * 6; B.lit[i] = litCar; kick(i, vx, vy, vz) }
  function updBits(dt, car, cx, cz) {
    let budget = warmN < 40 ? 24 : 3; warmN++; const on = car && car.active, sp = on ? car.vel.length() : 0, a = bI.a; let o = 0, n = 0
    if (!on && R() < dt * .5) { const i = Math.floor(R() * LT); if (B.life[i] > 0 && !B.st[i]) kick(i, U.uWind.value.x * rr(1, 2.4), rr(.5, 1.5), U.uWind.value.z * rr(1, 2.4)) }
    for (let i = 0; i < BN; i++) {
      if (i < LT) { const dx = B.x[i] - cx, dz = B.z[i] - cz, far = dx * dx + dz * dz > 1750; if (B.life[i] <= 0 || far) { B.life[i] = 0; if (budget > 0) { budget--; if (!placeLitter(i, cx, cz, warmN < 40 ? 2 : 24, 40)) continue } else continue } } else { if (B.life[i] <= 0) continue; B.life[i] -= dt; if (B.life[i] <= 0) continue }
      if (B.st[i] > 0) {
        const k = B.k[i], dr = k < 1.5 ? 2.6 : k < 2.5 ? 1.6 : .25, q = 1 / (1 + dr * dt), t = time * 5 + B.sd[i], fl = k < 1.5 ? 1 : .2, W = U.uWind.value
        B.vx[i] = (B.vx[i] - W.x * fl) * q + W.x * fl + Math.sin(t) * 5 * fl * dt; B.vz[i] = (B.vz[i] - W.z * fl) * q + W.z * fl + Math.cos(t * .83) * 5 * fl * dt; B.vy[i] = (B.vy[i] - (k < 1.5 ? 3.4 : 9.4) * dt) * (k < 1.5 ? 1 / (1 + 1.9 * dt) : q)
        B.x[i] += B.vx[i] * dt; B.y[i] += B.vy[i] * dt; B.z[i] += B.vz[i] * dt; B.yaw[i] += B.wy[i] * dt; B.pit[i] += B.wp[i] * dt; B.rol[i] += B.wr[i] * dt
        if (B.vy[i] < 0 && B.y[i] < B.gy[i] + 1) B.gy[i] = H(B.x[i], B.z[i]) + .012
        if (B.y[i] <= B.gy[i] && B.vy[i] < 0) { B.y[i] = B.gy[i]; const v = Math.hypot(B.vx[i], B.vz[i]); if (k > 2.5 && v > 1) { B.vy[i] *= -.35; B.vx[i] *= .7; B.vz[i] *= .7 } else { B.st[i] = 0; B.pit[i] = (R() - .5) * .4; B.rol[i] = (R() - .5) * .4 } }
      } else if (on && sp > 6 && i < LT) {
        const dx = B.x[i] - car.pos.x, dz = B.z[i] - car.pos.z, f = dx * car.fwd.x + dz * car.fwd.z, s = dx * car.fwd.z - dz * car.fwd.x, rch = 1.5 + sp * .05
        if (f < 1.5 && f > -3.5 && Math.abs(s) < rch) { const e = clamp(sp / 28, .15, 1.3) * (1 - .5 * Math.abs(s) / rch), q = rr(.22, .55); kick(i, car.vel.x * q + car.fwd.z * Math.sign(s) * rr(.3, 2.6) * e, rr(2.2, 6) * e, car.vel.z * q - car.fwd.x * Math.sign(s) * rr(.3, 2.6) * e) }
      }
      a[o] = B.x[i]; a[o + 1] = B.y[i]; a[o + 2] = B.z[i]; a[o + 3] = B.s[i] * (i >= LT ? Math.min(1, B.life[i] * 3) : 1); a[o + 4] = B.yaw[i]; a[o + 5] = B.pit[i]; a[o + 6] = B.rol[i]; a[o + 7] = B.lit[i]; a[o + 8] = B.r[i]; a[o + 9] = B.g[i]; a[o + 10] = B.b[i]; a[o + 11] = B.k[i]; o += 12; n++
    }
    bI.up(n); bits.visible = n > 0
  }

  // ---------- 5/6. rain streaks and ground splashes
  const RN = 5200, rg = quad(false), rS = new Float32Array(RN * 4); { const p = rg.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + .5) } for (let i = 0; i < rS.length; i++) rS[i] = R()
  rg.setAttribute('aS', new THREE.InstancedBufferAttribute(rS, 4)); const rain = mesh(rg, mat(G.rainV, G.rainF, PRE), 33, 'rain'); rain.visible = false
  const GN = 620, gg = quad(false), gI = inst(gg, ['aG', 'aH'], GN), rings = mesh(gg, mat(G.ringV, G.ringF, { ...PRE, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -6 }), 5, 'splash'); rings.visible = false
  function updRain(dt) {
    const r = clamp(CU.uRain ? CU.uRain.value : 0, 0, 1), o = U.uOff.value, v = U.uRV.value; CU.uRipple.value += (r - CU.uRipple.value) * Math.min(1, dt * .8)
    rain.visible = r > .01; rings.visible = r > .01; if (!rain.visible) return
    v.set(U.uWind.value.x * 1.6 + Math.sin(time * .7) * .5, -9.6, U.uWind.value.z * 1.6 + Math.cos(time * .53) * .4)
    o.x = (o.x + v.x * dt) % 48; o.y = (o.y + v.y * dt) % 48; o.z = (o.z + v.z * dt) % 48; rg.instanceCount = Math.floor(RN * Math.min(1, .15 + r * .85))
    const a = gI.a, n = Math.floor(GN * r), m = camera.matrixWorld.elements, cx = m[12], cz = m[14], yaw = Math.atan2(-m[8], -m[10])
    for (let i = 0; i < n; i++) { const k = i * 8; if (a[k + 3] && time - a[k + 3] < a[k + 4] && time >= a[k + 3] - .3) continue
      const cr = i % 3 === 0, q = yaw + (R() - .5) * 1.9, d = 1.2 + (cr ? 11 : 19) * Math.pow(R(), .62), x = cx + Math.sin(q) * d, z = cz + Math.cos(q) * d; a[k] = x; a[k + 1] = H(x, z); a[k + 2] = z; a[k + 3] = time + R() * .12; a[k + 4] = cr ? .2 + .1 * R() : .28 + .25 * R(); a[k + 5] = cr ? .045 + .05 * R() : .035 + .075 * R(); a[k + 6] = cr ? 1 : 0; a[k + 7] = R() }
    gI.up(n)
  }

  // ---------- 7. birds, 8. dust motes
  const bdG = new THREE.InstancedBufferGeometry(); {
    const p = [0, 0, .5, .055, 0, .12, -.055, 0, .12, 0, .06, .14, 0, -.05, .1, .03, 0, -.3, -.03, 0, -.3, .11, 0, -.52, -.11, 0, -.52, /*wings*/.04, .01, .2, .04, .01, -.12, .34, .01, .22, .34, .01, -.1, .74, .01, .02, .6, .01, -.1, -.04, .01, .2, -.04, .01, -.12, -.34, .01, .22, -.34, .01, -.1, -.74, .01, .02, -.6, .01, -.1]
    const w = p.map((_, i) => i).filter(i => i % 3 === 0).map(i => i / 3 >= 9 ? 1 : 0); bdG.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); bdG.setAttribute('aW', new THREE.Float32BufferAttribute(w, 1))
    bdG.setIndex([0, 1, 3, 0, 3, 2, 0, 4, 1, 0, 2, 4, 1, 5, 3, 2, 3, 6, 3, 5, 6, 4, 5, 1, 4, 2, 6, 4, 6, 5, 5, 7, 8, 5, 8, 6, 9, 11, 10, 11, 12, 10, 11, 13, 14, 11, 14, 12, 15, 16, 17, 17, 16, 18, 17, 20, 19, 17, 18, 20])
    const N = 17, a = new Float32Array(N * 4), b = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const f = i < 10 ? 0 : 1; a.set([f ? rr(14, 24) : rr(20, 38), f ? rr(.34, .42) : rr(.2, .27), rr(0, 6.28), rr(0, 6.28)], i * 4); b.set([rr(-5, 8), R(), f ? rr(.34, .42) : rr(.5, .68), f], i * 4) }
    bdG.setAttribute('aB', new THREE.InstancedBufferAttribute(a, 4)); bdG.setAttribute('aF', new THREE.InstancedBufferAttribute(b, 4)); bdG.instanceCount = N
  }
  const birds = mesh(bdG, mat(G.birdV, G.birdF, {}), 0, 'birds')
  const mg = new THREE.BufferGeometry(), mn = 240, ma = new Float32Array(mn * 4); for (let i = 0; i < ma.length; i++) ma[i] = R(); mg.setAttribute('aS', new THREE.BufferAttribute(ma, 4)); mg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(mn * 3), 3))
  const motes = new THREE.Points(mg, mat(G.moteV, G.moteF, PRE)); motes.frustumCulled = false; motes.renderOrder = 29; motes.name = 'fx_motes'; motes.matrixAutoUpdate = false; motes.userData.cannotReceiveAO = true; scene.add(motes)

  // ---------- shared state
  let time = 10, litCar = 1, litCam = 1, litT = 0, chT = 0, chN = 0, idle = 0, backT = 0, harness = null, wasBrake = 0, spec = null, sparkBudget = 0
  const ch = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, z: 0, acc: 0 })), lastCam = V(), cv = V(), ex = V(), tmp = V(), SD = CU.uSunDir.value
  // is the sun hidden by a building? short horizontal march towards the sun
  const STEP = [3, 6, 10, 15, 21, 28, 38, 50, 66, 85]
  function sunAt(x, y, z) { if (!ctx.buildingAt) return 1; const d = CU.uSunDir.value, h = Math.hypot(d.x, d.z) || 1e-3; for (let i = 0; i < 10; i++) { const t = STEP[i], Y = y + t * d.y / h; if (Y > y + 32) break; const b = ctx.buildingAt(x + d.x / h * t, z + d.z / h * t); if (b && b.y + (b.h || 3 * b.f || 6) > Y) return 0 } return 1 }
  function light() {
    const s = ctx.sun, c = U.uSunCol.value, a = U.uAmb.value, f = scene.fog, n = CU.uNight ? CU.uNight.value : 0
    if (s) c.set(s.color.r, s.color.g, s.color.b).multiplyScalar(s.intensity / Math.PI * (s.visible === false ? 0 : 1)); else c.set(1.5, 1.4, 1.2)
    if (f) { U.uFogCol.value.set(f.color.r, f.color.g, f.color.b); U.uFogD.value = f.density || 0 } const k = f ? 1 + n * 1.2 : 1
    if (f) a.set(f.color.r * .62 + f.color.b * .1, f.color.g * .72, f.color.b * .8).multiplyScalar(k); else a.set(.45, .5, .58)
    a.x = Math.max(a.x, .012); a.y = Math.max(a.y, .014); a.z = Math.max(a.z, .02)
  }

  // ---------- emission from the car
  function wheel(S, w, wh, car, dt) {
    const p = wh.pos, fx = car.fwd.x, fz = car.fwd.z, vx = car.vel.x, vz = car.vel.z, sp = Math.hypot(vx, vz), contact = wh.contact !== false && !car.airborne
    if (!S.has || Math.hypot(p.x - S.px, p.z - S.pz) > 8) { S.px = p.x; S.py = p.y; S.pz = p.z; S.has = true; S.on = false }
    const wet = CU.uWet ? CU.uWet.value : 0, sf = wh.surface, dirt = sf === 'dirt', grass = sf === 'grass', soft = dirt || grass, slip = contact ? wh.slip || 0 : 0, load = clamp((wh.load || 3400) / 3400, .25, 1.8), sl = ss(.2, .95, slip) * (.45 + .55 * load), gy = p.y - .01
    const rear = w > 1, dx = p.x - S.px, dy = p.y - S.py, dz = p.z - S.pz, over = clamp((wh.omega || 0) * (wh.radius || .34) - (car.speed || 0), -30, 40)
    S.dirt += ((soft ? 1 : sf === 'paving' ? .22 : 0) - S.dirt) * Math.min(1, dt * (soft ? 2.5 : .5))
    // tyre smoke
    if (!soft && sl > .02) {
      S.acc += sl * (1 - .62 * ss(.15, .6, wet)) * (26 + 2.5 * Math.min(sp, 30)) * dt; const dk = .55 * S.dirt + (sf === 'paving' ? .1 : .05), D = DUST[2]
      while (S.acc > 1) { S.acc--; const t = R(), th = -clamp(over, -6, 25) * .13, q = rr(.1, .26), sh = rr(.93, 1.02), a = clamp(.16 + sl * .36, .1, .52) * rr(.7, 1.1), side = (R() - .5) * 1.5
        puff(S.px + dx * t + (R() - .5) * .22, S.py + dy * t + .1, S.pz + dz * t + (R() - .5) * .22, vx * q + fx * th + fz * side, rr(.3, 1.7) + sl * .7, vz * q + fz * th - fx * side, rr(1.7, 3.5) * (.65 + .45 * sl), rr(.3, .5), rr(2.6, 5) * (.6 + .5 * sl), a, (.86 + (D[0] - .86) * dk) * sh, (.865 + (D[1] - .865) * dk) * sh, (.88 + (D[2] - .88) * dk) * sh, gy, rr(1.5, 2.6), rr(.18, .5)) }
    } else S.acc = 0
    // dust plume, gravel, grass
    if (soft || sf === 'paving') {
      const roll = contact ? ss(2.5, 18, sp) : 0, D = DUST[dirt ? 0 : grass ? 1 : 2], am = (dirt ? 1 : grass ? .34 : .07) * (1 - .85 * ss(.15, .6, wet)) * (roll * .6 + sl * 1.1) * (rear ? 1 : .55)
      S.accD += am * (14 + 1.9 * Math.min(sp, 32)) * dt
      while (S.accD > 1) { S.accD--; const t = R(), q = rr(.12, .34), th = -clamp(over, 0, 25) * .16, side = (R() - .5) * 2.2, sh = rr(.85, 1.08)
        puff(S.px + dx * t + (R() - .5) * .3, S.py + dy * t + .12, S.pz + dz * t + (R() - .5) * .3, vx * q + fx * th + fz * side, rr(.5, 1.9), vz * q + fz * th - fx * side, rr(1.6, 3.6), rr(.35, .6), rr(2.4, 4.6), (dirt ? .42 : .24) * rr(.7, 1.1) * clamp(am * 1.6, .3, 1), D[0] * sh, D[1] * sh, D[2] * sh, gy, rr(1.3, 2.2), rr(.1, .4)) }
      if (soft && contact) {
        S.accG += (roll * .35 + slip) * (dirt ? 42 : 34) * clamp(sp / 6 + Math.abs(over) / 8, 0, 1.4) * dt
        while (S.accG > 1) { S.accG--; const t = R(), up = rr(1.2, 4.6), bk = -clamp(over, 0, 25) * rr(.15, .5), q = rr(.1, .5), s = (R() - .5) * 3, X = S.px + dx * t, Z = S.pz + dz * t
          if (grass && R() < .72) bit(X, p.y + .05, Z, vx * q + fx * bk + fz * s, up, vz * q + fz * bk - fx * s, rr(.05, .11), rr(.1, .2), rr(.2, .32), rr(.03, .08), 2, rr(1.6, 3), gy); else { const c = rr(.5, 1); streak(X, p.y + .05, Z, vx * q + fx * bk + fz * s, up, vz * q + fz * bk - fx * s, rr(.5, 1.2), rr(.012, .036), .006, .34 * c, .26 * c, .18 * c, 0, .3, gy) } }
      }
    }
    // spray
    const W = soft || !contact ? 0 : ss(.18, .6, wet) * (ss(4, 24, sp) + sl * .5)
    if (W > .01) {
      S.accW += W * (rear ? 1 : .6) * (30 + 2.6 * Math.min(sp, 45)) * dt
      while (S.accW > 1) { S.accW--; const t = R(), th = rr(.25, .95), f = 1 - Math.cos(th), u = Math.sin(th) * rr(.12, .34), side = (R() - .5) * sp * .1
        puff(S.px + dx * t, S.py + dy * t + .12, S.pz + dz * t, vx * (f * .8 + .3) + fz * side, sp * u + .6, vz * (f * .8 + .3) - fx * side, rr(.7, 1.6), rr(.25, .45), rr(1.5, 3.1) * (.55 + .5 * clamp(sp / 25, 0, 1.2)), rr(.3, .5) * clamp(W, .3, 1), 1.3, 1.34, 1.4, gy, 1.5, -.3) }
      S.accS += W * (rear ? 1 : .7) * 170 * dt
      while (S.accS > 1) { S.accS--; const t = R(), th = rr(.12, 1.05), f = (1 - Math.cos(th)) * .8, u = Math.sin(th) * rr(.1, .42), side = (R() - .5) * sp * .22 + (w % 2 ? -1 : 1) * sp * .05 * R()
        streak(S.px + dx * t + (R() - .5) * .2, p.y + .04, S.pz + dz * t, vx * f + fz * side, sp * u + .3, vz * f - fx * side, rr(.25, .75), rr(.008, .02), .02, rr(1, 1.9), 1, 1, 1, .9, gy) }
    }
    // marks
    const l = sp > .6 ? sp : 1, sx = sp > .6 ? -vz / l : -fz, sz = sp > .6 ? vx / l : fx, off = clamp(p.y - H(p.x, p.z), -.05, .2) + .014, sa = Math.min(1, Math.abs(Math.sin(wh.sa || 0))), hw = .1 + .055 * sa
    let al = 0, kd = 0; if (contact) { if (soft) { kd = 2; al = clamp(.22 * ss(1, 6, sp) + sl * .6, 0, .75) } else if (wet > .2) { kd = 1; al = clamp(ss(.2, .5, wet) * ss(.5, 4, sp) * .42 + sl * .25, 0, .7) } else al = clamp(ss(.24, 1, slip) * (.35 + .6 * load), 0, .92) }
    trail(S, wh, al, kd, sx, sz, hw, off, sp); S.px = p.x; S.py = p.y; S.pz = p.z
  }
  const flash = (x, y, z, i, r, g, b) => { const f = U.uFlash.value; if (i > f.w) { f.set(x, y, z, i); U.uFlashCol.value.set(r, g, b) } }
  function exhaustPos(car, side) { // rear bumper height, outer third; exact points when carmodels exports them
    const S = spec && spec[car.model], e = S && (S.exhaust || S.exhausts), con = car.model !== 'dogan', a = car.wheels[2].pos, b = car.wheels[3].pos, lx = con ? .52 : .45
    if (e && e.length) { const q = e[side % e.length], x = q.x ?? q[0], y = q.y ?? q[1], z = q.z ?? q[2]; if (z < -.5) return ex.copy(car.pos).addScaledVector(car.fwd, z - .06).addScaledVector(car.up, y).addScaledVector(car.right, -x) } // SPECS points are relative to the centre of mass
    return ex.copy(a).add(b).multiplyScalar(.5).addScaledVector(car.fwd, con ? -.92 : -.88).addScaledVector(car.up, con ? .3 : .24).addScaledVector(car.right, con ? (side ? lx : -lx) : lx)
  }
  function backfire(car, k) {
    const sx = spec && spec[car.model] && spec[car.model].exhaust, n = sx && sx.length ? Math.min(2, sx.length) : car.model === 'dogan' ? 1 : 2, v = car.vel, f = car.fwd
    for (let s = 0; s < n; s++) { const e = exhaustPos(car, s)
      for (let i = 0; i < 4; i++) { const q = rr(1.2, 3.5) * k, L = rr(.4, .85) * (.5 + .5 * k); streak(e.x - f.x * L, e.y + rr(0, .05), e.z - f.z * L, v.x - f.x * q + (R() - .5) * .3, v.y + rr(.05, .5), v.z - f.z * q + (R() - .5) * .3, rr(.06, .13), rr(.15, .27) * (.6 + .5 * k), L, 15 * k, 13 * k, 12 * k, 3, 0, -1e3) }
      for (let i = 0; i < 4; i++) puff(e.x - f.x * rr(.1, .5), e.y + (R() - .5) * .06, e.z - f.z * rr(.1, .5), v.x - f.x * 2.2, v.y + rr(.1, .7), v.z - f.z * 2.2, rr(.07, .16), rr(.16, .26), rr(.35, .62) * (.6 + .5 * k), .9, 1, .42, .1, -1e3, .2, 0, 1, 9 * k)
      puff(e.x - f.x * .25, e.y, e.z - f.z * .25, v.x, v.y, v.z, .1, 1.1, 1.7, .5, 1, .48, .16, e.y - .32, 0, 0, 2, .9 * k)
      puff(e.x - f.x * .5, H(e.x - f.x * .5, e.z - f.z * .5) + .05, e.z - f.z * .5, 0, 0, 0, .1, 2.2, 2.8, .5, 1, .42, .13, -1e3, 0, 0, 3, .55 * k)
      for (let i = 0; i < 3; i++) puff(e.x - f.x * .4, e.y, e.z - f.z * .4, v.x * .75 - f.x * 2, .4, v.z * .75 - f.z * 2, rr(.5, .9), .2, rr(.8, 1.2), .16, .3, .3, .31, e.y - .3, 2.5, .5)
      for (let i = 0; i < 5; i++) streak(e.x, e.y, e.z, v.x - f.x * rr(4, 10) + (R() - .5) * 3, rr(-.4, 1.6), v.z - f.z * rr(4, 10) + (R() - .5) * 3, rr(.15, .4), .009, .022, 16, 14, 12, 2, .6, e.y - .3)
      flash(e.x - f.x * .5, e.y, e.z - f.z * .5, 5 * k, 1, .52, .2) }
  }
  function impact(car, e) {
    const st = clamp(e.strength ?? .4, .05, 1), p = e.pos || car.pos, n = e.normal, nx = n ? n.x : -car.fwd.x, ny = n ? n.y : 0, nz = n ? n.z : -car.fwd.z, v = car.vel, d = v.x * nx + v.z * nz, tx = v.x - nx * d, tz = v.z - nz * d, g = H(p.x, p.z), y = Math.max(p.y, g + .25)
    const N = Math.min(sparkBudget, Math.floor(10 + st * 120)); sparkBudget -= N
    for (let i = 0; i < N; i++) { const q = rr(.35, 1.15), o = rr(.5, 5.5) * (.5 + st), s = (R() - .5) * (3 + 6 * st); streak(p.x + (R() - .5) * .3, y + (R() - .5) * .35, p.z + (R() - .5) * .3, tx * q + nx * o - nz * s, rr(-.8, 5.2) * (.45 + .6 * st) + ny * o, tz * q + nz * o + nx * s, rr(.25, 1.15) * (.6 + .5 * st), rr(.008, .019), rr(.018, .034), rr(12, 30), rr(11, 24), rr(9, 18), 2, .35, g) }
    if (N > 8) { const gl = .35 + st; puff(p.x + nx * .15, y, p.z + nz * .15, tx * .5, 0, tz * .5, .11, .9 + st, 1.6 + st, .8, 1, .6, .28, g, 0, 0, 2, 1.7 * gl); puff(p.x, g + .03, p.z, 0, 0, 0, .16, 2 + 2 * st, 3 + 2 * st, .5, 1, .5, .18, -1e3, 0, 0, 3, .5 * gl); flash(p.x + nx * .3, y, p.z + nz * .3, 4 * gl, 1, .58, .24) }
    if (st > .14 && N > 4) {
      const dc = car.model === 'dogan' ? .55 : .2; for (let i = 0, m = 3 + st * 22; i < m; i++) { const q = rr(.2, .8), o = rr(.8, 4.5), s = (R() - .5) * 6, r = R(); bit(p.x, y + (R() - .5) * .3, p.z, tx * q + nx * o - nz * s, rr(1, 5) * (.5 + st * .6), tz * q + nz * o + nx * s, rr(.025, .085) * (.7 + st * .6), r < .4 ? .03 : r < .6 ? .6 : dc, r < .4 ? .03 : r < .6 ? .62 : dc * .8, r < .4 ? .035 : r < .6 ? .64 : dc * .7, 3, rr(2.5, 5), g) }
      for (let i = 0, m = 3 + st * 9; i < m; i++) puff(p.x + (R() - .5) * .6, y - .1 + R() * .3, p.z + (R() - .5) * .6, tx * .25 + nx * rr(.5, 2), rr(.2, 1.3), tz * .25 + nz * rr(.5, 2), rr(.9, 2), rr(.3, .5), rr(1.2, 2.4), .16 + .2 * st, .62, .59, .54, g, 2, .25)
    }
  }
  function fromCar(car, dt) {
    U.uCarOn.value = 1; U.uCP.value.copy(car.pos); U.uCR.value.copy(car.right); U.uCU.value.copy(car.up); U.uCF.value.copy(car.fwd); const br = car.brake > .05 && car.gear !== -1 ? 1 : 0; U.uBrake.value += ((br ? 1.1 : .22 * U.uNight.value) - U.uBrake.value) * Math.min(1, dt * 20)
    if (car.model === 'dogan') U.uCH.value.set(.62, .5, 1.8); else U.uCH.value.set(.74, .42, 1.95)
    for (let w = 0; w < 4; w++) if (car.wheels[w]) wheel(ws[w], w, car.wheels[w], car, dt)
    sparkBudget = Math.min(420, sparkBudget + dt * 260); backT -= dt; const E = car.events
    if (E) for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.type === 'impact') impact(car, e); else if (e.type === 'backfire') { if (backT <= 0) { backfire(car, 1); backT = .07 } } else if (e.type === 'shift') { if (e.up !== false && (car.throttle || 0) > .7 && (car.rpm || 0) > (car.rpmMax || 7000) * .62) { backfire(car, .6); backT = .07 } }
      else if (e.type === 'land') { const s = clamp(e.strength ?? .5, .1, 1); for (let w = 0; w < 4; w++) { const p = car.wheels[w].pos; for (let j = 0, m = 2 + s * 7; j < m; j++) { const a = R() * 6.283, q = rr(.8, 3) * (.5 + s); puff(p.x, p.y + .1, p.z, car.vel.x * .3 + Math.cos(a) * q, rr(.2, .9), car.vel.z * .3 + Math.sin(a) * q, rr(.7, 1.6), .35, rr(1.2, 2.3), .2 + .2 * s, .6, .54, .46, p.y, 2.4, .15) } } if (s > .55) for (let j = 0, m = Math.min(sparkBudget, 26); j < m; j++) { sparkBudget--; streak(car.pos.x + (R() - .5) * 1.4, H(car.pos.x, car.pos.z) + .05, car.pos.z + (R() - .5) * 1.4, car.vel.x * rr(.4, .9) + (R() - .5) * 3, rr(.2, 2), car.vel.z * rr(.4, .9) + (R() - .5) * 3, rr(.2, .7), .012, .025, 16, 14, 11, 2, .4, H(car.pos.x, car.pos.z)) } } }
    // exhaust haze at idle / on throttle
    const sp = Math.abs(car.speed || 0); if (sp < 9) { idle += dt * (car.model === 'dogan' ? 13 : 8) * (1 + (car.throttle || 0) * 1.5); while (idle > 1) { idle--; const e = exhaustPos(car, R() < .5 ? 0 : 1), q = rr(.7, 1.6) * (1 + (car.throttle || 0) * 2); puff(e.x, e.y, e.z, car.vel.x - car.fwd.x * q, rr(0, .25), car.vel.z - car.fwd.z * q, rr(.7, 1.5), .1, rr(.55, 1), car.model === 'dogan' ? .13 : .07, .6, .62, .66, e.y - .35, 1.8, .45) } }
  }
  function chimneys(dt, cx, cz) {
    if ((chT -= dt) < 0) { chT = 2.5; chN = 0; if (ctx.nearBuildings) for (const b of ctx.nearBuildings(cx - 130, cz - 130, cx + 130, cz + 130)) { if (chN > 3) break; if ((b.k !== 'house' && b.k !== 'industrial') || ((b.id * 2654435761 >>> 0) % 1000) > 38) continue; const c = ch[chN++]; c.x = b.cx + .8; c.z = b.cz - .6; c.y = b.y + (b.h || b.f * 3) + 1.9 } }
    for (let i = 0; i < chN; i++) { const c = ch[i]; c.acc += dt * 2.6; while (c.acc > 1) { c.acc--; const k = puff(c.x, c.y, c.z, rr(-.1, .1), rr(.8, 1.3), rr(-.1, .1), rr(5, 8), .3, rr(2.6, 4), .2, .55, .56, .6, c.y - 6, .6, .65); F.lit[k] = 1 } }
  }

  // ---------- frame
  function update(dt) {
    dt = Math.min(dt || 0, .05); if (!dt) return; time += dt; U.uT.value = time
    if (harness) harness.step(dt, time)
    const car = harness ? harness.car : ctx.car, m = camera.matrixWorld.elements, cx = m[12], cy = m[13], cz = m[14]; light()
    cv.set(cx, cy, cz); tmp.copy(cv).sub(lastCam).divideScalar(dt); lastCam.copy(cv); if (tmp.lengthSq() > 9e3) tmp.set(0, 0, 0); U.uCamV.value.lerp(tmp, Math.min(1, dt * 10)); U.uPx.value = (ctx.renderer.domElement.height || 900) * .5 * camera.projectionMatrix.elements[5]
    const gu = 1 + .5 * Math.sin(time * .31) + .25 * Math.sin(time * .93); U.uWind.value.set(.85 * gu, 0, .4 * gu)
    const on = car && car.active && car.wheels && car.wheels.length === 4; if ((litT -= dt) < 0) { litT = .12; litCam += (sunAt(cx, cy, cz) - litCam) * .5; if (on) litCar = litCar * .5 + sunAt(car.pos.x, car.pos.y + .6, car.pos.z) * .5 }
    const f = U.uFlash.value; f.w *= Math.exp(-dt * 20); if (f.w < .01) f.w = 0
    if (on) fromCar(car, dt); else { U.uCarOn.value = 0; for (let w = 0; w < 4; w++) { ws[w].has = false; if (ws[w].on) { alpha0(ws[w], ws[w].head); ws[w].on = false } } chimneys(dt, cx, cz) }
    if (on && Math.abs(car.speed || 0) < 30) chimneys(dt, cx, cz)
    if (skid.visible) upSkid(); updSmoke(dt); updStreaks(dt, car); updBits(dt, car, cx, cz); updRain(dt)
    const r = CU.uRain ? CU.uRain.value : 0, ni = U.uNight.value, low = 1 - ss(.35, .8, SD.y / (SD.length() || 1)); U.uMote.value = (.25 + .75 * low) * litCam * (1 - Math.min(1, r * 3)) * (1 - ni * .9); motes.visible = U.uMote.value > .03
    birds.visible = r < .4 && ni < .8; const a = U.uC0.value, b = U.uC1.value; if (Math.hypot(a.x - cx + 15, a.z - cz + 25) > 170) a.set(cx - 15, H(cx, cz) + 38, cz - 25, 1); if (Math.hypot(b.x - cx - 45, b.z - cz - 30) > 170) b.set(cx + 45, H(cx, cz) + 27, cz + 30, 1)
  }
  import('./carmodels.js').then(m => { spec = m.SPECS || null }).catch(() => {})
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('fxtest') : null
  if (q) import('./fx_harness.js').then(m => { const h = m.createHarness(ctx, q); for (let i = 0; i < h.presim * 60; i++) { harness = h; update(1 / 60) } harness = h }).catch(e => console.error('fxtest ' + (e.stack || e)))
  console.log('[stat] fx init ms', Math.round(performance.now() - t0))
  return { update, get stats() { return { smoke: sLive, streaks: tg.instanceCount, bits: bg.instanceCount, time } }, puff, streak, impact, backfire }
}
