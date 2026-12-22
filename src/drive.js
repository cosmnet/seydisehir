// Vehicle dynamics (120 Hz rigid body), collisions and chase cameras. See CONTRACT2.md for ctx.car.
// Conventions: body +Z forward, +Y up, +X LEFT. ctx.input.steer: right +. car.steer / wheels[].steer: rad, right + too (internally delta > 0 is left).
// car.pos = point midway between the axles at centre-of-mass height (the origin carmodels.js uses); car.origin = local offset from it to the ground at static ride height.
// car.lat: g, + towards the car's right. car.lon: g, + when accelerating.
import * as THREE from 'three'
import * as CM from './carmodels.js'
import { createDriveCamera } from './drive_cam.js'

const G = 9.81, HZ = 120, DT = 1 / HZ, SURF = ['asphalt', 'paving', 'dirt', 'grass', 'road_wet']
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, sat = x => x < 0 ? 0 : x > 1 ? 1 : x, ss = (a, b, x) => { x = sat((x - a) / (b - a)); return x * x * (3 - 2 * x) }

const DEF = {
  concept: {
    mass: 1350, L: 4.6, W: 2.0, H: 1.25, wb: 2.75, track: 1.68, R: 0.36, comH: 0.44, front: 0.45, I: [1950, 2150, 480],
    freq: 1.95, damp: 0.6, arb: [11000, 7500], bump: 0.085, roll: 0.26, anti: 0.2, mu: [1.185, 1.235], sp: [0.105, 0.15], fall: 0.8, fallW: 1.7, load: 0.07,
    torque: [[0, 300], [1500, 390], [3000, 500], [4500, 565], [5800, 562], [7000, 487], [7800, 425], [8300, 300]], idle: 950, rpmMax: 8000, up: 7750, launch: 4300, eff: 0.87,
    gv: [98, 138, 178, 218, 258, 300, 344], shift: 0.11, engI: 0.1, engBrake: 85, split: 0.36, splitD: 0.14, lock: 0.22, wheelI: 1.35, brakeF: 3300, brakeR: 2150, hb: 4200,
    lockA: 0.62, cda: 0.7, cla: 1.75, steerK: 0.84, esc: 1.5, escDrift: 0.12, bMax: 0.86, tcs: 1, csAssist: 0.66, power: 480,
  },
  dogan: {
    mass: 1000, L: 4.25, W: 1.62, H: 1.42, wb: 2.42, track: 1.33, R: 0.3, comH: 0.54, front: 0.53, I: [1280, 1330, 330],
    freq: 1.55, damp: 0.34, arb: [7000, 1500], bump: 0.1, roll: 0.22, anti: 0.12, mu: [0.95, 0.955], sp: [0.13, 0.185], fall: 0.86, fallW: 2.4, load: 0.09,
    torque: [[0, 90], [1200, 122], [2400, 156], [3600, 168], [4800, 160], [5800, 147], [6400, 126], [6800, 90]], idle: 850, rpmMax: 6500, up: 6250, launch: 2900, eff: 0.84,
    gv: [47, 80, 120, 160, 200], shift: 0.3, engI: 0.13, engBrake: 38, split: 0, splitD: 0, lock: 0.5, wheelI: 0.95, brakeF: 2050, brakeR: 1000, hb: 2600,
    lockA: 0.72, cda: 0.86, cla: 0, esc: 1.5, escDrift: 0.12, steerK: 0.7, bMax: 0.82, tcs: 0, csAssist: 0.72, power: 120,
  },
}
const num = (...a) => { for (const v of a) if (typeof v === 'number' && isFinite(v) && v > 0) return v; return undefined }
function makeSpec(name) {
  const d = DEF[name] ?? DEF.concept, m = CM.SPECS?.[name] ?? {}, s = { ...d, name }
  s.L = num(m.length, m.L, m.len) ?? d.L; s.W = num(m.width, m.W) ?? d.W; s.H = num(m.height, m.H) ?? d.H; s.comH = num(m.cg, m.comHeight) ?? d.comH; s.eye = m.eye; s.hood = m.hood
  s.wb = num(m.wheelbase, m.wheelBase, m.wb) ?? d.wb; s.R = num(m.wheelRadius, m.radius, m.R, m.wheelR) ?? d.R
  s.tf = num(m.trackF, m.trackFront, m.track) ?? d.track; s.tr = num(m.trackR, m.trackRear, m.track) ?? d.track
  s.a = s.wb * (1 - s.front); s.b = s.wb - s.a; s.zc = s.a - s.wb / 2 // CoM→front axle, CoM→rear axle, mid-wheelbase z
  s.bz = s.zc + (typeof m.front === 'number' && typeof m.rear === 'number' ? (m.front + m.rear) / 2 : 0); s.W = Math.min(s.W, d.W + 0.02) // body centre; mirrors do not collide
  s.wx = [s.tf / 2, -s.tf / 2, s.tr / 2, -s.tr / 2]; s.wz = [s.a, s.a, -s.b, -s.b]
  s.fz0 = [0, 1, 2, 3].map(i => s.mass * G * (i < 2 ? s.front : 1 - s.front) / 2)
  s.k = s.fz0.map(f => f / G * (2 * Math.PI * s.freq) ** 2); s.c = s.fz0.map((f, i) => 2 * s.damp * Math.sqrt(s.k[i] * f / G)); s.c0 = s.fz0.map((f, i) => f / s.k[i])
  s.ratio = s.gv.map(v => s.rpmMax / 9.5493 * s.R / (v / 3.6)); s.rev = s.ratio[0] * 1.08
  return s
}
const curve = (t, x) => { if (x <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (x < t[i][0]) { const a = t[i - 1], b = t[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]) } return 0 }

// ---------------------------------------------------------------- world queries (cached around the car)
function makeWorld(ctx) {
  const H = ctx.H ?? (() => 0), CELL = 32, key = (i, j) => (i + 512) * 2048 + j + 512, hash = new Map()
  const KIND = k => /footway|path|pedestrian|steps/.test(k) ? 1 : k === 'track' ? 2 : 0
  for (const r of ctx.data?.roads ?? []) for (let i = 0; i + 1 < r.p.length; i++) {
    const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], l = Math.hypot(bx - ax, bz - az); if (l < 0.01) continue
    const s = { ax, az, dx: (bx - ax) / l, dz: (bz - az) / l, l, hw: (r.w ?? 6) / 2, k: KIND(r.k), blv: r.n === 'Seyit Harun Bulvarı' }, m = s.hw + 1, n = Math.max(1, Math.ceil(l / 28)), seen = new Set()
    for (let q = 0; q < n; q++) {
      const x0 = ax + (bx - ax) * q / n, z0 = az + (bz - az) * q / n, x1 = ax + (bx - ax) * (q + 1) / n, z1 = az + (bz - az) * (q + 1) / n
      for (let u = Math.floor((Math.min(x0, x1) - m) / CELL); u <= Math.floor((Math.max(x0, x1) + m) / CELL); u++) for (let v = Math.floor((Math.min(z0, z1) - m) / CELL); v <= Math.floor((Math.max(z0, z1) + m) / CELL); v++) { const k = key(u, v); if (seen.has(k)) continue; seen.add(k); let a = hash.get(k); if (!a) hash.set(k, a = []); a.push(s) }
    }
  }
  let near = [], med = [], cx = 1e9, cz = 1e9, qx = 1e9, qz = 1e9, col = { segs: [], circles: [] }, qt = 0
  const out = { d: 99, k: 0, blv: false, side: 0 }
  const road = (x, z) => {
    let d = 99, b = null, sd = 0
    for (let i = 0; i < near.length; i++) { const s = near[i], rx = x - s.ax, rz = z - s.az, t = clamp(rx * s.dx + rz * s.dz, 0, s.l), ex = rx - t * s.dx, ez = rz - t * s.dz, e = Math.sqrt(ex * ex + ez * ez) - s.hw; if (e < d) { d = e; b = s; sd = -s.dz * ex + s.dx * ez } }
    out.d = d; out.k = b ? b.k : 0; out.blv = !!b?.blv; out.side = sd; return out
  }
  const medH = (x, z) => { for (let i = 0; i < med.length; i++) { const m = med[i], rx = x - m.x, rz = z - m.z, al = rx * m.dx + rz * m.dz; if (al > 1.15 || al < -1.15) continue; const o = Math.abs(-rx * m.dz + rz * m.dx), e = m.w / 2 - o; if (e > 0) return 0.155 * sat(e / 0.22) } return 0 }
  const vh = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296 }
  const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z); let a = x - i, b = z - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const p = vh(i, j), q = vh(i + 1, j), r = vh(i, j + 1), s = vh(i + 1, j + 1); return p + (q - p) * a + (r - p) * b + (p - q - r + s) * a * b }
  const AMP = [0.007, 0.011, 0.035, 0.045]
  return {
    H,
    focus(x, z, v, dt) {
      if (Math.hypot(x - cx, z - cz) > 6) {
        cx = x; cz = z; const s = new Set(), i0 = Math.floor(x / CELL), j0 = Math.floor(z / CELL); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of hash.get(key(i0 + i, j0 + j)) ?? []) s.add(q)
        near = [...s]; const M = Array.isArray(ctx.median) ? ctx.median : []; med = M.filter(m => Math.abs(m.x - x) < 14 && Math.abs(m.z - z) < 14)
      }
      qt += dt; if (Math.hypot(x - qx, z - qz) > 2 || qt > 1) { qx = x; qz = z; qt = 0; col = query(x, z, 13 + v * 0.05) }
    },
    get col() { return col }, road,
    lane(x, z) { // nearest point on a drivable carriageway: [x, z, yaw]
      let d = 1e9, b = null; for (const s of near) { if (s.k) continue; const t = clamp((x - s.ax) * s.dx + (z - s.az) * s.dz, 0, s.l), X = s.ax + t * s.dx, Z = s.az + t * s.dz, e = Math.hypot(x - X, z - Z); if (e < d) { d = e; b = [X, Z, Math.atan2(s.dx, -s.dz)] } } return b
    }, hedge: (x, z) => med.length > 0 && medH(x, z) > 0.1, near: () => near,
    // surface code at a point: 0 asphalt 1 paving 2 dirt 3 grass
    surface(x, z) {
      const r = road(x, z); if (r.d < 0) return r.k; if (med.length && medH(x, z) > 0.08) return 2
      const a = ctx.areaAt?.(x, z) ?? ''
      if (/park$|grass|cemetery|forest|meadow|village_green|pitch|farmland/.test(a) && a !== 'parking') return a === 'farmland' ? 2 : 3
      if (a && a !== 'commercial' && a !== 'industrial') return 1
      return r.d < 4.5 ? 1 : 2
    },
    // visible geometry: boulevard kerb ridge ~0.1 m, median 0.155 m; painted kerbs elsewhere are only felt as a light thump
    height(x, z, s) {
      let y = H(x, z); const r = road(x, z)
      if (r.d >= 0 && r.d < 0.44) { const w = Math.sin(r.d / 0.44 * Math.PI); y += (r.blv && r.side > 0 ? 0.1 : 0.03) * w * w }
      if (med.length) y += medH(x, z)
      return y + AMP[s] * ((vn(x * 1.7, z * 1.7) - 0.5) * 0.75 + (vn(x * 0.45 + 9.3, z * 0.45) - 0.5) * 1.25)
    },
  }
  function query(x, z, r) {
    if (ctx.collideQuery) return ctx.collideQuery(x, z, r)
    const segs = []; for (const b of ctx.nearBuildings?.(x - 60, z - 60, x + 60, z + 60) ?? []) if (!b.noCollide) for (let i = 0; i < b.p.length; i++) segs.push({ a: b.p[i], b: b.p[(i + 1) % b.p.length], o: b })
    return { segs, circles: [] }
  }
}

const MOV = { sedan: [4.5, 1.8, 1350], hatch: [4.06, 1.75, 1150], sahin: [4.26, 1.63, 1000], kartal: [4.26, 1.63, 1050], doblo: [4.4, 1.83, 1450], dolmus: [5.95, 1.99, 2700], truck: [6.2, 2.12, 4200], merc: [4.68, 1.77, 1450], tanker: [7.9, 2.4, 9000], trike: [2.4, 1, 350] }

export function createDrive(ctx) {
  const V = () => new THREE.Vector3()
  const car = ctx.car ??= {}, D = { active: false, model: 'concept', pos: V(), quat: new THREE.Quaternion(), vel: V(), angVel: V(), fwd: V(), up: V(), right: V(), speed: 0, kmh: 0, rpm: 900, rpmMax: 8000, gear: 1, shifting: 0, throttle: 0, brake: 0, steer: 0, handbrake: 0, lat: 0, lon: 0, drift: 0, airborne: false, events: [], wheels: [] }
  for (const k in D) car[k] ??= D[k]
  for (let i = 0; i < 4; i++) { const w = car.wheels[i] ??= {}; w.pos ??= V(); w.hub ??= V(); for (const k of ['slip', 'sa', 'sr', 'spin', 'omega', 'steer', 'comp', 'load']) w[k] ??= 0; w.contact ??= true; w.surface ??= 'asphalt'; w.radius ??= 0.36 }
  car.origin = V(); car.beta = 0; car.rough = 0; car.speedLimiter = 0
  const inp = () => ctx.input ?? { throttle: 0, brake: 0, steer: 0, handbrake: 0, look: { x: 0, y: 0 } }
  const W = makeWorld(ctx), SP = { concept: makeSpec('concept'), dogan: makeSpec('dogan') }
  let S = SP[car.model] ?? SP.concept

  // ---- state
  const p = { x: 0, y: 1, z: 0 }, q = { x: 0, y: 0, z: 0, w: 1 }, v = { x: 0, y: 0, z: 0 }, w = { x: 0, y: 0, z: 0 }, pp = { ...p }, pq = { ...q }
  const om = new Float64Array(4), spin = new Float64Array(4), cmp = new Float64Array(4), pcmp = new Float64Array(4), pspin = new Float64Array(4), ux = new Float64Array(4), uy = new Float64Array(4), fzA = new Float64Array(4), hit = new Uint8Array(4), sf = new Uint8Array(4), sa = new Float64Array(4), sr = new Float64Array(4), slp = new Float64Array(4), cp = new Float64Array(12)
  const R = new Float64Array(9) // columns L,U,F as [Lx,Ly,Lz,Ux..,Fx..]
  let acc = 0, steer = 0, gear = 1, shiftT = 0, shiftTo = 0, rpm = 900, thr = 0, brk = 0, hb = 0, hbT = 9, limT = 0, pthr = 0, air = 0, airV = 0, flip = 0, step = 0, latA = 0, lonA = 0, beta = 0, drift = 0, hitT = 9, scrapeT = 0, trauma = 0, rough = 0, backT = 0, gearT = 9, hedge = 0, safeT = 0, touchT = 9, jamT = 0, jamX = 0, jamZ = 0
  const safe = [], F = { x: 0, y: 0, z: 0 }, T = { x: 0, y: 0, z: 0 }
  const emit = e => { if (car.events.length < 24) car.events.push(e) }

  const basis = () => {
    const { x, y, z, w: s } = q
    R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y + s * z); R[2] = 2 * (x * z - s * y)
    R[3] = 2 * (x * y - s * z); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z + s * x)
    R[6] = 2 * (x * z + s * y); R[7] = 2 * (y * z - s * x); R[8] = 1 - 2 * (x * x + y * y)
  }
  const force = (fx, fy, fz, rx, ry, rz) => { F.x += fx; F.y += fy; F.z += fz; T.x += ry * fz - rz * fy; T.y += rz * fx - rx * fz; T.z += rx * fy - ry * fx }
  const invI = (tx, ty, tz, o) => { // o = R diag(1/I) R^T t
    const a = (R[0] * tx + R[1] * ty + R[2] * tz) / S.I[0], b = (R[3] * tx + R[4] * ty + R[5] * tz) / S.I[1], c = (R[6] * tx + R[7] * ty + R[8] * tz) / S.I[2]
    o.x = R[0] * a + R[3] * b + R[6] * c; o.y = R[1] * a + R[4] * b + R[7] * c; o.z = R[2] * a + R[5] * b + R[8] * c; return o
  }
  const tA = { x: 0, y: 0, z: 0 }
  const kick = (jx, jy, jz, rx, ry, rz) => { v.x += jx / S.mass; v.y += jy / S.mass; v.z += jz / S.mass; invI(ry * jz - rz * jy, rz * jx - rx * jz, rx * jy - ry * jx, tA); w.x += tA.x; w.y += tA.y; w.z += tA.z }
  // tyre force curve: peak 1 at rho = 1, smooth decay to S.fall
  const tyre = r => r < 1 ? r * (1.5 - 0.5 * r * r) : S.fall + (1 - S.fall) / (1 + ((r - 1) / S.fallW) ** 2)
  const GRIP = [1, 0.92, 0.6, 0.5]

  function drivetrain(h, vf) {
    // ---- gear logic
    const I = inp(); let t = clamp(I.throttle || 0, 0, 1), b = clamp(I.brake || 0, 0, 1); hb = I.handbrake ? 1 : 0
    hbT = hb ? 0 : hbT + h; gearT += h
    if (gear >= 0 && shiftT <= 0 && b > 0.15 && t < 0.1 && vf < 0.7 && !hb) { gear = -1; gearT = 0; emit({ type: 'shift', up: false }) }
    else if (gear < 0 && t > 0.1 && vf > -0.7) { gear = 1; gearT = 0; emit({ type: 'shift', up: true }) }
    if (gear < 0) { const s = t; t = b; b = s }
    thr = t; brk = b
    const n = S.split > 0 ? (om[0] + om[1]) / 2 * S.split + (om[2] + om[3]) / 2 * (1 - S.split) : (om[2] + om[3]) / 2
    if (shiftT > 0) { shiftT -= h; if (shiftT <= 0) { gear = shiftTo; gearT = 0 } }
    const ratio = gear < 0 ? -S.rev : S.ratio[Math.max(0, gear - 1)], wr = Math.max(0, n * ratio * 9.5493), vr = Math.max(0, vf) / S.R * 9.5493
    if (gear > 0 && shiftT <= 0 && gearT > (drift > 0.35 ? 1.1 : 0.22)) {
      const up = S.idle + (S.up - S.idle) * (0.36 + 0.64 * ss(0.05, 0.9, t)), g = gear
      const nextR = g < S.ratio.length ? vr * S.ratio[g] : 0
      if (g < S.ratio.length && wr > up && nextR > S.up * 0.36 && !(drift > 0.45 && t > 0.5 && wr < S.up)) { shiftTo = g + 1; shiftT = S.shift; emit({ type: 'shift', up: true }); if (S.power > 200 && rpm > 6300) emit({ type: 'backfire' }) }
      else if (g > 1) { const low = vr * S.ratio[g - 2], lim = S.idle + (S.up - S.idle) * (0.2 + 0.52 * ss(0.3, 1, t) + 0.3 * ss(0.3, 0.9, b)); if (low < lim && (vr * S.ratio[g - 1] < lim * 0.86)) { shiftTo = g - 1; shiftT = S.shift * 0.8; emit({ type: 'shift', up: false }) } }
    }
    // ---- engine
    const open = shiftT > 0 || hb, launch = S.idle + t * (S.launch - S.idle)
    let tgt = open ? (shiftT > 0 ? Math.max(S.idle, vr * S.ratio[Math.max(0, shiftTo - 1)]) : Math.max(S.idle + t * (S.rpmMax * 0.92 - S.idle), S.idle)) : Math.max(wr, launch * (vr * Math.abs(ratio) < launch ? 1 : 0), S.idle)
    rpm += (Math.min(tgt, S.rpmMax * 1.02) - rpm) * (1 - Math.exp(-h * (open ? 9 : 26)))
    if (rpm >= S.rpmMax * 0.995 && t > 0.2) limT = 0.045
    limT -= h; if (limT > 0) rpm -= h * 9000
    if (pthr > 0.65 && t < 0.3 && rpm > 5200 && S.power > 200 && backT <= 0) { emit({ type: 'backfire' }); backT = 0.5 } backT -= h; pthr += (t - pthr) * (1 - Math.exp(-h * 9))
    let tq = 0
    if (!open) { if (limT <= 0) tq = curve(S.torque, rpm) * Math.pow(t, 1.15); if (wr > S.idle * 1.15) tq -= S.engBrake * (1 - t) * (0.35 + 0.65 * wr / S.rpmMax) }
    return tq * ratio * S.eff
  }

  function wheelForces(h, drv, nx, ny, nz, wet, vf) {
    const M = S.mass, sgnD = drv > 0 ? 1 : -1, eng = !hb && shiftT <= 0 && Math.abs(drv) > 1 ? S.engI * (gear < 0 ? S.rev : S.ratio[Math.max(0, gear - 1)]) ** 2 : 0
    const split = S.split + (S.splitD - S.split) * Math.max(drift, 1 - Math.min(1, hbT)), c = tA.c ??= new Float64Array(4), fs = tA.f ??= new Float64Array(4); let on = 0, worst = 0
    for (let i = 0; i < 4; i++) { // suspension rays against the analytic ground
      const lx = S.wx[i], ly = S.R - S.comH, lz = S.wz[i]; let X = p.x + R[0] * lx + R[3] * ly + R[6] * lz, Y = p.y + R[1] * lx + R[4] * ly + R[7] * lz, Z = p.z + R[2] * lx + R[5] * ly + R[8] * lz
      const uy_ = R[4]; let ok = uy_ > 0.25, d = 0
      if (ok) { d = S.R; for (let k = 0; k < 2; k++) d = (Y - W.height(X - R[3] * d, Z - R[5] * d, sf[i])) / uy_ }
      let cc = ok ? S.c0[i] + S.R - d : -1; const mx = S.c0[i] + S.bump
      if (cc <= 0) { hit[i] = 0; c[i] = 0; fs[i] = 0; cp[i * 3] = X - R[3] * (S.R + S.c0[i]); cp[i * 3 + 1] = Y - R[4] * (S.R + S.c0[i]); cp[i * 3 + 2] = Z - R[5] * (S.R + S.c0[i]); pcmp[i] = cmp[i]; cmp[i] = 0; continue }
      const cd = clamp((cc - cmp[i]) / h, -2.6, 2.6); hit[i] = 1; on++
      let f = S.k[i] * cc + S.c[i] * cd * (cd > 0 ? 0.8 : 1.15); if (cc > mx) f += (cc - mx) * S.k[i] * 7 + S.c[i] * Math.max(0, cd) * 1.2
      c[i] = cc; fs[i] = f; pcmp[i] = cmp[i]; cmp[i] = Math.min(cc, mx + 0.03); cp[i * 3] = X - R[3] * d; cp[i * 3 + 1] = Y - R[4] * d; cp[i * 3 + 2] = Z - R[5] * d
    }
    for (let a = 0; a < 2; a++) { const i = a * 2, f = S.arb[a] * (c[i] - c[i + 1]); if (hit[i]) fs[i] += f; if (hit[i + 1]) fs[i + 1] -= f }
    const drifting = drift > 0.25 || hbT < 1.2
    for (let i = 0; i < 4; i++) {
      const rear = i > 1, dv = S.split > 0 ? (rear ? (1 - split) / 2 : split / 2) : rear ? 0.5 : 0
      let Td = drv * dv, Tb = brk * (rear ? S.brakeR : S.brakeF) + (rear && hb ? S.hb : 0); const Iw = S.wheelI + eng * dv
      if (!thr && !brk && Math.abs(vf) < 0.5 && Math.hypot(v.x, v.z) < 0.6) Tb = 900 // auto hold
      if (!car.active) Tb = 3000
      const Fz = Math.max(0, fs[i]); fzA[i] = Fz
      if (!hit[i] || Fz < 1) { let o = om[i] + h * Td / Iw; const db = h * Tb / Iw; o = Math.abs(o) < db ? 0 : o - Math.sign(o) * db; om[i] = clamp(o, -260, 260); ux[i] = uy[i] = 0; slp[i] = 0; sa[i] = 0; sr[i] = 0; continue }
      const st = rear ? 0 : steer, cs = Math.cos(st), sn = Math.sin(st)
      let fx = R[6] * cs + R[0] * sn, fy = R[7] * cs + R[1] * sn, fz = R[8] * cs + R[2] * sn; const dn = fx * nx + fy * ny + fz * nz; fx -= nx * dn; fy -= ny * dn; fz -= nz * dn; const fl = 1 / Math.hypot(fx, fy, fz); fx *= fl; fy *= fl; fz *= fl
      const sx = ny * fz - nz * fy, sy = nz * fx - nx * fz, sz = nx * fy - ny * fx // left
      const rx = cp[i * 3] - p.x, ry = cp[i * 3 + 1] - p.y, rz = cp[i * 3 + 2] - p.z
      const vx = v.x + w.y * rz - w.z * ry, vy = v.y + w.z * rx - w.x * rz, vz = v.z + w.x * ry - w.y * rx
      const vl = vx * fx + vy * fy + vz * fz, vs = vx * sx + vy * sy + vz * sz, av = Math.abs(vl)
      const g = sf[i] === 0 ? 1 - 0.28 * wet : GRIP[sf[i]] * (1 - 0.12 * wet), loose = sf[i] > 1 ? 1.5 : 1
      const mu = S.mu[rear ? 1 : 0] * g * clamp(1 - S.load * (Fz / S.fz0[i] - 1), 0.72, 1.12), mf = mu * Fz, sxp = S.sp[0] * loose, syp = S.sp[1] * loose, SX = 0.16, SY = 0.26
      // driver aids: ABS keeps the wheel near peak, TCS trims excess torque unless the driver is drifting
      if (Tb < 9e3 && !(rear && hb) && car.active && av > 2) Tb = Math.min(Tb, mf * S.R * 0.985)
      if (S.tcs && !drifting && sgnD * Td > 0) { const lat = Math.min(0.92, Math.abs(uy[i]) / SY / syp), lim = mf * S.R * Math.sqrt(1 - lat * lat) * (0.7 + 0.32 * ss(5, 27, av)) + eng * dv * 10; if (Math.abs(Td) > lim) Td = sgnD * lim }
      const den = 1 + h * av / SX; uy[i] = (uy[i] - h * vs) / (1 + h * av / SY); const ky = uy[i] / SY / syp, lowD = 5200 * (1 - ss(0.4, 2.2, Math.hypot(vl, vs)))
      const solve = (Tq) => { let o = om[i]; for (let k = 0; k < 4; k++) { const u = (ux[i] + h * (o * S.R - vl)) / den, kx = u / SX / sxp, r = Math.hypot(kx, ky), sec = mf * (r < 1e-4 ? 1.5 : tyre(r) / r) / sxp / SX, Fx = sec * u + lowD * (o * S.R - vl), gg = Iw * (o - om[i]) - h * (Tq - S.R * Fx), dg = Iw + h * S.R * (sec * h * S.R / den + lowD * S.R); o -= gg / dg } return o }
      const fxAt = o => { const u = (ux[i] + h * (o * S.R - vl)) / den, kx = u / SX / sxp, r = Math.hypot(kx, ky); return mf * (r < 1e-4 ? 1.5 : tyre(r) / r) * kx + lowD * (o * S.R - vl) }
      let o
      if (Tb > 0) { const s0 = Math.sign(om[i]) || 0; o = s0 ? solve(Td - s0 * Tb) : 0; if (o * s0 <= 0) { const need = Iw * om[i] / h + Td - S.R * fxAt(0); o = Math.abs(need) <= Tb ? 0 : solve(Td - Math.sign(need) * Tb) } } else o = solve(Td)
      o = clamp(o, -300, 300); om[i] = o; ux[i] = (ux[i] + h * (o * S.R - vl)) / den
      let kx = ux[i] / SX / sxp, r = Math.hypot(kx, ky), kk = ky; const f = r < 1e-4 ? 1.5 : tyre(r) / r
      if (r > 4) { const s = 4 / r; ux[i] *= s; uy[i] *= s }
      let Fx = mf * f * kx + lowD * (o * S.R - vl), Fy = mf * f * kk - lowD * vs; const m = Math.hypot(Fx, Fy); if (m > mf) { Fx *= mf / m; Fy *= mf / m }
      if (av > 0.4) Fx -= Math.sign(vl) * Fz * (sf[i] > 1 ? 0.06 : 0.012)
      force(nx * Fz, ny * Fz, nz * Fz, rx, ry, rz)
      const la = S.anti * S.comH, lr = S.roll * S.comH; force(fx * Fx, fy * Fx, fz * Fx, rx + R[3] * la, ry + R[4] * la, rz + R[5] * la); force(sx * Fy, sy * Fy, sz * Fy, rx + R[3] * lr, ry + R[4] * lr, rz + R[5] * lr)
      const sv = Math.hypot(o * S.R - vl, vs); sa[i] = Math.atan2(-vs, Math.max(0.6, av)); sr[i] = (o * S.R - vl) / Math.max(1.5, av); slp[i] = sat((r - 0.85) / 2.2) * ss(0.7, 5, sv) * (1 + 0.6 * ss(6, 16, sv)); worst = Math.max(worst, r)
    }
    // limited slip differentials
    const L = (a, b, k) => { const m = (om[a] + om[b]) / 2; om[a] += (m - om[a]) * k; om[b] += (m - om[b]) * k }; if (!hb && Math.abs(vf) > 0.5) { if (S.split > 0) L(0, 1, S.lock * 0.35); L(2, 3, S.lock) }
    return on
  }

  function bodyContact() { // shell corners against the ground (roll-overs, landings)
    const hl = S.L / 2 - 0.12, hw = S.W / 2 - 0.12, y0 = -S.comH + 0.13, y1 = S.H - S.comH - 0.04
    for (let i = 0; i < 8; i++) {
      const lx = (i & 1 ? 1 : -1) * hw * (i > 3 ? 0.72 : 1), lz = S.bz + (i & 2 ? 1 : -1) * hl * (i > 3 ? 0.42 : 1), ly = i > 3 ? y1 : y0, rx = R[0] * lx + R[3] * ly + R[6] * lz, ry = R[1] * lx + R[4] * ly + R[7] * lz, rz = R[2] * lx + R[5] * ly + R[8] * lz
      const d = W.H(p.x + rx, p.z + rz) - p.y - ry; if (d <= 0) continue
      const vx = v.x + w.y * rz - w.z * ry, vy = v.y + w.z * rx - w.x * rz, vz = v.z + w.x * ry - w.y * rx, N = Math.max(0, Math.min(d, 0.25) * 95 * S.mass - vy * 5.5 * S.mass), s = Math.hypot(vx, vz), mu = 0.42 * N / Math.max(0.6, s)
      force(-vx * mu, N, -vz * mu, rx, ry, rz); if (s > 5 && scrapeT <= 0) { scrapeT = 0.05; emit({ type: 'impact', pos: new THREE.Vector3(p.x + rx, p.y + ry, p.z + rz), normal: new THREE.Vector3(0, 1, 0), strength: 0.12 + Math.min(0.3, s / 90), scrape: true }) }
    }
  }

  function substep(h) {
    step++; basis(); pp.x = p.x; pp.y = p.y; pp.z = p.z; pq.x = q.x; pq.y = q.y; pq.z = q.z; pq.w = q.w; pspin.set(spin)
    F.x = F.z = 0; F.y = -S.mass * G; T.x = T.y = T.z = 0
    const wet = clamp(ctx.uniforms?.uWet?.value ?? 0, 0, 1), e = 0.8, gx = (W.H(p.x + e, p.z) - W.H(p.x - e, p.z)) / (2 * e), gz = (W.H(p.x, p.z + e) - W.H(p.x, p.z - e)) / (2 * e), nl = 1 / Math.hypot(gx, 1, gz), nx = -gx * nl, ny = nl, nz = -gz * nl
    const vf = v.x * R[6] + v.y * R[7] + v.z * R[8], vL = v.x * R[0] + v.y * R[1] + v.z * R[2], sp = Math.hypot(v.x, v.z), yr = w.x * R[3] + w.y * R[4] + w.z * R[5]
    if (step % 6 === 0) { hedge = 0; for (let i = 0; i < 4; i++) { sf[i] = W.surface(cp[i * 3], cp[i * 3 + 2]); if (hit[i] && W.hedge(cp[i * 3], cp[i * 3 + 2])) hedge += 0.25 } }
    // ---- steering (δ > 0 = left)
    const I = inp(), si = clamp(I.steer || 0, -1, 1), ab = Math.max(3, Math.abs(vf)), grip = 0.25 * (sf[0] + sf[1] + sf[2] + sf[3] ? 3.4 : 4) * (1 - 0.28 * wet)
    const lim = Math.min(S.lockA, Math.atan(S.wb * S.mu[0] * grip * G / (ab * ab)) * 1.1 + S.sp[1] * S.steerK), bf = sp > 3 && vf > 1 ? Math.atan2(vL + yr * S.a, vf) : 0
    beta += ((sp > 2.5 && vf > 0 ? Math.atan2(vL, vf) : 0) - beta) * (1 - Math.exp(-h * 30))
    const cs = car.active ? S.csAssist * ss(0.06, 0.24, Math.abs(bf)) * ss(4, 9, sp) : 0, tgt = clamp(-si * lim * (1 - 0.25 * cs) + bf * cs, -S.lockA, S.lockA)
    steer += clamp((tgt - steer) * (1 - Math.exp(-h * 15)), -h * 4.6, h * 4.6)
    // ---- forces
    const drv = drivetrain(h, vf), on = wheelForces(h, drv, nx, ny, nz, wet, vf); bodyContact()
    const q2 = 0.6 * sp * sp; if (sp > 0.5) { const d = q2 * S.cda / sp; F.x -= v.x * d; F.y -= v.y * d; F.z -= v.z * d }
    if (hedge) { const d = S.mass * 0.55 * hedge; F.x -= v.x * d; F.z -= v.z * d } // ploughing through the clipped median hedge
    if (S.cla && on) { const f = -q2 * S.cla * sat(vf / 5); force(R[3] * f, R[4] * f, R[5] * f, R[6] * -0.12, 0, R[8] * -0.12) }
    // ---- stability / drift assist: pulls yaw rate towards what the steering asks for, and stops the slide from becoming a spin
    if (on > 2 && sp > 5 && vf > 2) {
      const ref = clamp(vf * Math.tan(-si * lim) / S.wb, -S.mu[0] * grip * G / sp, S.mu[0] * grip * G / sp), slide = drift > 0.2 || hbT < 1.4, k = hb ? 0 : slide ? S.escDrift : S.esc
      let M = -(yr - ref) * k; const ob = Math.abs(beta) - S.bMax; if (!hb && ob > -0.18 && yr * -beta > 0) M -= yr * 5.5 * sat((ob + 0.18) / 0.3)
      T.x += R[3] * M * S.I[1]; T.y += R[4] * M * S.I[1]; T.z += R[5] * M * S.I[1]
    }
    // ---- integrate
    const ax = F.x / S.mass, ay = F.y / S.mass, az = F.z / S.mass; v.x += ax * h; v.y += ay * h; v.z += az * h
    const w1 = R[0] * w.x + R[1] * w.y + R[2] * w.z, w2 = yr, w3 = R[6] * w.x + R[7] * w.y + R[8] * w.z, [I1, I2, I3] = S.I // gyroscopic term in the body frame
    const t1 = (R[0] * T.x + R[1] * T.y + R[2] * T.z - (I3 - I2) * w2 * w3) / I1, t2 = (R[3] * T.x + R[4] * T.y + R[5] * T.z - (I1 - I3) * w3 * w1) / I2, t3 = (R[6] * T.x + R[7] * T.y + R[8] * T.z - (I2 - I1) * w1 * w2) / I3, dmp = Math.exp(-h * (on ? 0.25 : 0.9))
    const a1 = (w1 + t1 * h) * dmp, a2 = (w2 + t2 * h) * dmp, a3 = (w3 + t3 * h) * dmp
    w.x = R[0] * a1 + R[3] * a2 + R[6] * a3; w.y = R[1] * a1 + R[4] * a2 + R[7] * a3; w.z = R[2] * a1 + R[5] * a2 + R[8] * a3; const wm = Math.hypot(w.x, w.y, w.z); if (wm > 9) { const s = 9 / wm; w.x *= s; w.y *= s; w.z *= s }
    p.x += v.x * h; p.y += v.y * h; p.z += v.z * h
    const hx = w.x * h / 2, hy = w.y * h / 2, hz = w.z * h / 2, { x, y, z, w: s } = q; q.x += hx * s + hy * z - hz * y; q.y += hy * s + hz * x - hx * z; q.z += hz * s + hx * y - hy * x; q.w += -hx * x - hy * y - hz * z; const ql = 1 / Math.hypot(q.x, q.y, q.z, q.w); q.x *= ql; q.y *= ql; q.z *= ql; q.w *= ql
    for (let i = 0; i < 4; i++) spin[i] += om[i] * h
    // ---- telemetry
    const kA = 1 - Math.exp(-h * 14); lonA += ((ax * R[6] + (ay + G * 0) * R[7] + az * R[8]) / G - lonA) * kA; latA += (-(ax * R[0] + ay * R[1] + az * R[2]) / G - latA) * kA
    const dr = on > 1 ? ss(0.09, 0.42, Math.abs(beta)) * ss(4, 8, sp) : 0; drift += (dr - drift) * (1 - Math.exp(-h * (dr > drift ? 9 : 4)))
    let rs = 0; for (let i = 0; i < 4; i++) rs += Math.abs(cmp[i] - pcmp[i]) / h; rough += (Math.min(1, rs * 0.45) - rough) * (1 - Math.exp(-h * 10))
    if (on === 0) { air += h; airV = Math.min(airV, v.y) } else { if (air > 0.22 && airV < -1) { const st = sat(-airV / 7); emit({ type: 'land', strength: st }); trauma = Math.min(1, trauma + st * 0.6) } air = 0; airV = 0 }
    hitT += h; scrapeT -= h
    collide()
    if (R[4] < 0.35 && sp < 2.5) { flip += h; if (flip > 1.4) { reset(); flip = 0 } } else flip = 0
  }

  // ---------------------------------------------------------------- collisions (car OBB in plan view, impulses in 3D)
  const box = { x: 0, z: 0, fx: 0, fz: 1, lx: 1, lz: 0, hl: 2, hw: 1 }, con = { nx: 0, nz: 0, d: 0, x: 0, z: 0 }
  const setBox = () => { basis(); const l = 1 / Math.max(0.2, Math.hypot(R[6], R[8])); box.fx = R[6] * l; box.fz = R[8] * l; box.lx = box.fz; box.lz = -box.fx; box.x = p.x + box.fx * S.bz; box.z = p.z + box.fz * S.bz; box.hl = S.L / 2; box.hw = S.W / 2 }
  // closed polygons only push from outside: +1/-1 = side of the outward normal, 0 = free-standing two-sided wall
  const sideOf = s => { if (s.sg !== undefined) return s.sg; const P = s.o?.poly ?? s.o?.p; let A = 0; if (Array.isArray(P)) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; A += a[0] * b[1] - b[0] * a[1] } return s.sg = Math.abs(A) < 0.02 ? 0 : Math.sign(A) }
  const segTest = (b, ax, az, bx, bz, sg = 0) => { // full SAT box vs segment; fills con
    let tx = bx - ax, tz = bz - az; const len = Math.hypot(tx, tz); if (len < 0.02) return false; tx /= len; tz /= len
    const cx = b.x - ax, cz = b.z - az, reach = b.hl + b.hw, q0 = cx * tx + cz * tz; if (q0 < -reach || q0 > len + reach) return false
    let nx = tz, nz = -tx, s = cx * nx + cz * nz; if (s * sg < 0) return false; if (s < 0) { nx = -nx; nz = -nz; s = -s } if (s > reach) return false
    const o1 = b.hl * Math.abs(b.fx * nx + b.fz * nz) + b.hw * Math.abs(b.lx * nx + b.lz * nz) - s; if (o1 <= 0) return false
    const rt = b.hl * Math.abs(b.fx * tx + b.fz * tz) + b.hw * Math.abs(b.lx * tx + b.lz * tz), t0 = q0 + rt, t1 = len - q0 + rt; if (t0 <= 0 || t1 <= 0) return false
    const ua = -(cx * b.fx + cz * b.fz), ub = ua + len * (tx * b.fx + tz * b.fz), va = -(cx * b.lx + cz * b.lz), vb = va + len * (tx * b.lx + tz * b.lz), u0 = Math.min(ua, ub), u1 = Math.max(ua, ub), v0 = Math.min(va, vb), v1 = Math.max(va, vb)
    const f0 = u1 + b.hl, f1 = b.hl - u0, l0 = v1 + b.hw, l1 = b.hw - v0; if (f0 <= 0 || f1 <= 0 || l0 <= 0 || l1 <= 0) return false
    let d = o1 * 0.92, X = nx, Z = nz, D = o1; const tr = (o, x, z) => { if (o < d) { d = D = o; X = x; Z = z } }
    tr(t0, -tx, -tz); tr(t1, tx, tz); tr(f0, b.fx, b.fz); tr(f1, -b.fx, -b.fz); tr(l0, b.lx, b.lz); tr(l1, -b.lx, -b.lz)
    const fn = b.fx * X + b.fz * Z, ln = b.lx * X + b.lz * Z, u = clamp(-Math.sign(fn) * b.hl * sat(Math.abs(fn) / 0.12), Math.max(-b.hl, u0), Math.min(b.hl, u1)), vv = clamp(-Math.sign(ln) * b.hw * sat(Math.abs(ln) / 0.12), Math.max(-b.hw, v0), Math.min(b.hw, v1))
    con.nx = X; con.nz = Z; con.d = D; con.x = b.x + b.fx * u + b.lx * vv; con.z = b.z + b.fz * u + b.lz * vv; return true
  }
  const circTest = (b, x, z, r) => {
    const rx = x - b.x, rz = z - b.z, u = rx * b.fx + rz * b.fz, vv = rx * b.lx + rz * b.lz; if (Math.abs(u) > b.hl + r || Math.abs(vv) > b.hw + r) return false
    const cu = clamp(u, -b.hl, b.hl), cv = clamp(vv, -b.hw, b.hw); let du = cu - u, dv = cv - vv, d = Math.hypot(du, dv)
    if (d > 1e-5) { if (d >= r) return false; con.d = r - d; du /= d; dv /= d } else { const a = b.hl - Math.abs(u), c = b.hw - Math.abs(vv); if (a < c) { du = -Math.sign(u) || 1; dv = 0; con.d = a + r } else { dv = -Math.sign(vv) || 1; du = 0; con.d = c + r } }
    con.nx = b.fx * du + b.lx * dv; con.nz = b.fz * du + b.lz * dv; con.x = b.x + b.fx * cu + b.lx * cv; con.z = b.z + b.fz * cu + b.lz * cv; return true
  }
  const tB = { x: 0, y: 0, z: 0 }
  function respond(other) { // other: {vx,vz,im} for moving bodies. Returns the normal impulse.
    touchT = 0; const push = Math.max(0, con.d - 0.004) * (other ? 0.75 : 1); p.x += con.nx * push; p.z += con.nz * push
    const rx = con.x - p.x, rz = con.z - p.z, ry = -0.07, nx = con.nx, nz = con.nz, im = 1 / S.mass
    let vx = v.x + w.y * rz - w.z * ry - (other?.vx ?? 0), vz = v.z + w.x * ry - w.y * rx - (other?.vz ?? 0); const vn = vx * nx + vz * nz; if (vn >= 0) return 0
    const eff = (ax, az) => { invI(ry * az, rz * ax - rx * az, -ry * ax, tB); return im + (other?.im ?? 0) + (tB.y * rz - tB.z * ry) * ax + (tB.x * ry - tB.y * rx) * az }
    const j = -(1 + (vn < -1.2 ? 0.15 : 0)) * vn / eff(nx, nz); kick(nx * j, 0, nz * j, rx, ry, rz)
    vx -= nx * vn; vz -= nz * vn; const vt = Math.hypot(vx, vz); let jt = 0
    if (vt > 0.05) { const tx = vx / vt, tz = vz / vt; jt = Math.min(0.24 * j, vt / eff(tx, tz)); kick(-tx * jt, 0, -tz * jt, rx, ry, rz) }
    const st = sat(-vn / 17)
    if (-vn > 1.1) { emit({ type: 'impact', pos: new THREE.Vector3(con.x, p.y, con.z), normal: new THREE.Vector3(nx, 0, nz), strength: Math.max(0.06, st) }); trauma = Math.min(1, trauma + 0.12 + st * 1.1); hitT = 0; scrapeT = 0.05 }
    else if (vt > 3 && scrapeT <= 0) { emit({ type: 'impact', pos: new THREE.Vector3(con.x, p.y - 0.1, con.z), normal: new THREE.Vector3(nx, 0, nz), strength: 0.05 + Math.min(0.3, vt / 90), scrape: true }); scrapeT = 0.045; hitT = 0; trauma = Math.max(trauma, 0.22) }
    return j
  }
  const mb = { x: 0, z: 0, fx: 0, fz: 1, lx: 1, lz: 0, hl: 2, hw: 1 }, mo = { vx: 0, vz: 0, im: 0 }
  function collide() {
    const { segs, circles } = W.col
    for (let it = 0; it < 3; it++) {
      let any = false; setBox()
      for (let i = 0; i < segs.length; i++) { const s = segs[i]; if (s.o?.noCollide) continue; if (segTest(box, s.a[0], s.a[1], s.b[0], s.b[1], sideOf(s))) { respond(null); setBox(); any = true } }
      for (let i = 0; i < circles.length; i++) { const c = circles[i]; if (circTest(box, c.x, c.z, c.r)) { respond(null); setBox(); any = true } }
      if (!any) break
    }
    if (!car.active) return
    for (const m of ctx.vehicles?.movers ?? []) {
      const dx = m.x - box.x, dz = m.z - box.z; if (dx * dx + dz * dz > 42) continue
      const d = MOV[m.k] ?? MOV.sedan; mb.x = m.x; mb.z = m.z; mb.fx = m.dx; mb.fz = m.dz; mb.lx = m.dz; mb.lz = -m.dx; mb.hl = d[0] / 2; mb.hw = d[1] / 2
      let best = 0, bnx = 0, bnz = 0, bx = 0, bz = 0 // test the mover's four sides, keep the shallowest full-overlap contact
      const c = (a, b) => [mb.x + mb.fx * a * mb.hl + mb.lx * b * mb.hw, mb.z + mb.fz * a * mb.hl + mb.lz * b * mb.hw], P = [c(1, 1), c(1, -1), c(-1, -1), c(-1, 1)]
      for (let i = 0; i < 4; i++) if (segTest(box, ...P[i], ...P[(i + 1) % 4], 1) && (!best || con.d < best)) { best = con.d; bnx = con.nx; bnz = con.nz; bx = con.x; bz = con.z }
      if (!best) continue
      con.d = Math.min(best, 0.4); con.nx = bnx; con.nz = bnz; con.x = bx; con.z = bz; m.pvx ??= 0; m.pvz ??= 0; mo.vx = m.dx * m.v + m.pvx; mo.vz = m.dz * m.v + m.pvz; mo.im = 1 / d[2]
      const j = respond(mo); if (j > 0) { const ix = -bnx * j / d[2], iz = -bnz * j / d[2], al = ix * m.dx + iz * m.dz; m.v = Math.max(0, m.v + Math.min(0, al)); m.pvx += ix - m.dx * Math.min(0, al); m.pvz += iz - m.dz * Math.min(0, al); m.hit = 1; if (!pushed.includes(m)) pushed.push(m) }
      const ps = con.d * 0.3; shift(m, -bnx * ps, -bnz * ps); setBox()
    }
  }
  const pushed = [], shift = (m, x, z) => { m.x += x; m.z += z; if (m.fx !== undefined) { m.fx += x; m.fz += z } if (m.ox !== undefined) { m.ox += x; m.oz += z } }
  const movePushed = dt => { for (let i = pushed.length - 1; i >= 0; i--) { const m = pushed[i], s = Math.hypot(m.pvx, m.pvz), n = Math.max(0, s - 7.5 * dt); if (s < 0.05) { m.pvx = m.pvz = 0; m.hit = 0; pushed.splice(i, 1); continue } m.v *= Math.exp(-dt * 2.5); const nx = m.x + m.pvx * dt, nz = m.z + m.pvz * dt; if (ctx.buildingAt?.(nx + m.pvx / s * 2, nz + m.pvz / s * 2)) { m.pvx *= -0.1; m.pvz *= -0.1; continue } shift(m, m.pvx * dt, m.pvz * dt); m.pvx *= n / s; m.pvz *= n / s } }

  // ---------------------------------------------------------------- placement
  const setPose = (x, z, yaw, lift = 0) => {
    const f = [Math.sin(yaw), -Math.cos(yaw)], e = 1.3, gy = (a, b) => W.H(x + a, z + b), sf_ = (gy(f[0] * e, f[1] * e) - gy(-f[0] * e, -f[1] * e)) / (2 * e), l = [f[1], -f[0]], sl = (gy(l[0], l[1]) - gy(-l[0], -l[1])) / 2
    const Fv = new THREE.Vector3(f[0], sf_, f[1]).normalize(), Lv = new THREE.Vector3(l[0], sl, l[1]).normalize(), Uv = new THREE.Vector3().crossVectors(Fv, Lv).normalize(); Lv.crossVectors(Uv, Fv)
    const Q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(Lv, Uv, Fv)); q.x = Q.x; q.y = Q.y; q.z = Q.z; q.w = Q.w
    p.x = x + Uv.x * S.comH; p.z = z + Uv.z * S.comH; p.y = W.H(x, z) + Uv.y * S.comH + lift
    v.x = v.y = v.z = w.x = w.y = w.z = 0; om.fill(0); ux.fill(0); uy.fill(0); for (let i = 0; i < 4; i++) cmp[i] = pcmp[i] = lift ? 0 : S.c0[i]; steer = 0; gear = 1; shiftT = 0; air = 0; airV = 0; acc = 0; drift = beta = latA = lonA = 0; hbT = 9; trauma = 0; rpm = S.idle; slp.fill(0)
    basis(); for (let i = 0; i < 4; i++) { cp[i * 3] = p.x + R[0] * S.wx[i] + R[6] * S.wz[i]; cp[i * 3 + 2] = p.z + R[2] * S.wx[i] + R[8] * S.wz[i] } Object.assign(pp, p); Object.assign(pq, q); pspin.set(spin); W.focus(p.x, p.z, 0, 9)
  }
  const inWall = (x, z) => { const b = ctx.buildingAt?.(x, z); return !!b && !b.noCollide }
  const settle = () => { // push out of anything solid, then let the springs find their load
    for (let k = 0; k < 24; k++) { setBox(); let any = false; for (const s of W.col.segs) if (!s.o?.noCollide && segTest(box, s.a[0], s.a[1], s.b[0], s.b[1])) { p.x += con.nx * con.d * 1.02; p.z += con.nz * con.d * 1.02; any = true; setBox() } for (const c of W.col.circles) if (circTest(box, c.x, c.z, c.r)) { p.x += con.nx * con.d * 1.02; p.z += con.nz * con.d * 1.02; any = true; setBox() } if (!any) break }
    const s = car.active; car.active = false; const ev = car.events.length; for (let i = 0; i < 90; i++) substep(DT); car.active = s; car.events.length = Math.min(ev, car.events.length); v.x = v.z = 0; trauma = 0; steer = 0
  }
  const freeSpot = (x, z) => { if (!inWall(x, z)) return [x, z]; for (let r = 3; r < 80; r += 3) for (let a = 0; a < 20; a++) { const X = x + Math.cos(a * 0.314159) * r, Z = z + Math.sin(a * 0.314159) * r; if (!inWall(X, Z) && (ctx.roadDist?.(X, Z).d ?? -1) < -1) return [X, Z] } return [x, z] }
  const setModel = m => { S = SP[m] ?? SP.concept; car.model = S.name; car.rpmMax = S.rpmMax; car.spec = S; car.origin.set(0, -S.comH, 0); for (const x of car.wheels) x.radius = S.R }
  const place = (x, z, yaw, model) => { setModel(model ?? car.model); const f = freeSpot(x, z); setPose(f[0] - Math.sin(yaw) * S.zc, f[1] + Math.cos(yaw) * S.zc, yaw); settle(); Object.assign(pp, p); Object.assign(pq, q); safe.length = 0; publish(1, 0) }
  const yawOf = () => { basis(); return Math.atan2(R[6], -R[8]) }
  function enter(x, z, yaw = 0, model) {
    const near = Math.hypot(x - car.pos.x, z - car.pos.z) < 1.5, sp = near ? [v.x, v.z] : null, same = near && (model ?? car.model) === S.name && placed; car.active = true
    if (!same) { place(x, z, yaw, model); if (sp && Math.hypot(...sp) > 2) { v.x = sp[0]; v.z = sp[1]; basis(); const f = v.x * R[6] + v.z * R[8]; om.fill(f / S.R); gear = 1; while (gear < S.ratio.length && f / S.R * S.ratio[gear - 1] * 9.55 > S.up * 0.8) gear++ } }
    placed = true; gear = Math.max(1, gear); cam.snap()
  }
  function exit() {
    v.x = v.y = v.z = w.x = w.y = w.z = 0; om.fill(0); slp.fill(0); thr = brk = 0; rpm = S.idle; drift = 0; const yaw = yawOf(); setBox(); let o = null
    for (const [s, f] of [[1, 0.1], [-1, 0.1], [1, 1.6], [-1, 1.6], [0, -1.35], [0, 1.35]]) { const X = box.x + box.lx * s * (S.W / 2 + 0.6) + box.fx * f * (s ? 1 : S.L / 2), Z = box.z + box.lz * s * (S.W / 2 + 0.6) + box.fz * f * (s ? 1 : S.L / 2), c = { x: X, z: Z }; ctx.collide?.(c, 0.36); if (!inWall(c.x, c.z) && Math.hypot(c.x - X, c.z - Z) < 0.4) { o = c; break } }
    o ??= { x: box.x + box.lx * (S.W / 2 + 0.6), z: box.z + box.lz * (S.W / 2 + 0.6) }; car.active = false; car.throttle = car.brake = 0; car.events.length = 0; publish(1, 0); return { x: o.x, z: o.z, yaw }
  }
  function reset() {
    const s = safe.length ? safe[Math.max(0, safe.length - 3)] : W.lane(p.x, p.z), y = s ? s[2] : yawOf(); let x = s ? s[0] : p.x, z = s ? s[1] : p.z; safe.length = Math.max(0, safe.length - 2)
    const f = freeSpot(x, z); setPose(f[0], f[1], y, 0.25); publish(1, 0); cam.snap()
  }
  function park(x, z, yaw = 0, model) { car.active = false; place(x, z, yaw, model ?? car.model); placed = true }
  let placed = false

  // ---------------------------------------------------------------- frame
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion()
  function publish(a, dt) {
    car.pos.set(pp.x + (p.x - pp.x) * a, pp.y + (p.y - pp.y) * a, pp.z + (p.z - pp.z) * a); car.quat.copy(qa.set(pq.x, pq.y, pq.z, pq.w)).slerp(qb.set(q.x, q.y, q.z, q.w), a)
    car.fwd.set(0, 0, 1).applyQuaternion(car.quat); car.pos.addScaledVector(car.fwd, S.zc); car.up.set(0, 1, 0).applyQuaternion(car.quat); car.right.set(-1, 0, 0).applyQuaternion(car.quat); car.vel.set(v.x, v.y, v.z); car.angVel.set(w.x, w.y, w.z)
    car.speed = car.vel.dot(car.fwd); if (Math.abs(car.speed) < 0.02) car.speed = 0; car.kmh = Math.abs(car.speed) * 3.6; car.rpm = rpm; car.gear = shiftT > 0 ? shiftTo : gear; car.shifting = shiftT > 0 ? 1 : 0; car.throttle = thr; car.brake = brk; car.steer = -steer; car.handbrake = hb
    car.lat = latA; car.lon = lonA; car.drift = drift; car.beta = beta; car.airborne = air > 0.06; car.rough = rough; car.limiter = limT > 0 ? 1 : 0; const wet = (ctx.uniforms?.uWet?.value ?? 0) > 0.35
    for (let i = 0; i < 4; i++) {
      const o = car.wheels[i], c = pcmp[i] + (cmp[i] - pcmp[i]) * a, ly = S.R - S.comH + c - S.c0[i]; o.hub.set(S.wx[i], ly, S.wz[i] - S.zc); o.pos.set(S.wx[i], ly - S.R, S.wz[i] - S.zc).applyQuaternion(car.quat).add(car.pos)
      o.contact = !!hit[i]; o.slip = slp[i]; o.sa = sa[i]; o.sr = sr[i]; o.spin = pspin[i] + (spin[i] - pspin[i]) * a; o.omega = om[i]; o.steer = i < 2 ? -steer : 0; o.comp = c; o.load = fzA[i]; o.surface = sf[i] === 0 && wet ? 'road_wet' : SURF[sf[i]]; o.radius = S.R
    }
    ctx.uniforms?.uCar?.value?.set?.(car.pos.x, car.pos.y, car.pos.z, car.active ? 1 : 0)
  }
  function update(dt) {
    if (!placed) park(p.x, p.z, 0)
    dt = clamp(dt || 0, 0, 0.1); if (!car.active) { publish(1, dt); return }
    W.focus(p.x, p.z, Math.hypot(v.x, v.z), dt); acc += dt; let n = 0; while (acc >= DT && n++ < 14) { substep(DT); acc -= DT } if (acc > DT) acc = 0
    if (!isFinite(p.x + p.y + p.z + v.x + v.y + w.x + w.y + q.x + om[0] + om[2])) { const s = safe[0] ?? [car.pos.x, car.pos.z, 0]; q.x = q.y = q.z = 0; q.w = 1; spin.fill(0); setPose(isFinite(s[0]) ? s[0] : 12, isFinite(s[1]) ? s[1] : 40, s[2] || 0, 0.2) }
    const B = 2890; if (Math.abs(p.x) > B) { p.x = clamp(p.x, -B, B); v.x *= -0.2 } if (Math.abs(p.z) > B) { p.z = clamp(p.z, -B, B); v.z *= -0.2 }
    if (p.y < W.H(p.x, p.z) - 0.6) { const y = yawOf(); setPose(p.x, p.z, y, 0.2) }
    touchT += dt; if (Math.hypot(p.x - jamX, p.z - jamZ) > 1.5) { jamX = p.x; jamZ = p.z; jamT = 0 } else if (thr > 0.4 && !hb && touchT < 0.5) jamT += dt
    if (jamT > 5) { jamT = 0; reset() } // wedged between walls or parked cars with the throttle on: put the car back on its trail
    movePushed(dt); safeT += dt
    if (safeT > 0.5) { safeT = 0; if (inWall(p.x, p.z)) reset(); else if (hitT > 0.8 && touchT > 0.8 && Math.hypot(v.x, v.z) > 3 && hit[0] + hit[1] + hit[2] + hit[3] === 4 && R[4] > 0.9 && drift < 0.5) { safe.push([p.x, p.z, yawOf()]); if (safe.length > 8) safe.shift() } }
    trauma *= Math.exp(-dt * 3.2); publish(acc / DT, dt)
  }
  const cam = createDriveCamera(ctx, car, { world: W, spec: () => S, trauma: () => trauma, rough: () => rough })
  setModel(car.model)
  return { update, enter, exit, reset, park, camera: cam.camera, cameras: cam.count, specs: SP, _dbg: { p, v, w, om, cmp, fzA, ux, uy, sf } }
}
