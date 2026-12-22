// Drive cameras: 0 chase, 1 near chase, 2 bonnet, 3 low dash. Headings are compass radians: 0 north, dir = (sin, 0, -cos).
import * as THREE from 'three'
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, sat = x => clamp(x, 0, 1), ss = (a, b, x) => { x = sat((x - a) / (b - a)); return x * x * (3 - 2 * x) }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a))
// d arm length, h height above the target, t target height above ground, look ahead m, drop = aim height offset, fov [slow, fast] vertical degrees
const MODES = [
  { d: 5.95, h: 1.06, t: 0.82, ahead: 5.5, aim: -0.12, fov: [49, 68], yawK: 5.2, slip: 0.5 },
  { d: 4.65, h: 0.74, t: 0.78, ahead: 6, aim: -0.04, fov: [54, 73], yawK: 6.8, slip: 0.42 },
  { fix: 'bonnet', fov: [56, 74] },
  { fix: 'dash', fov: [58, 74] },
]
export function createDriveCamera(ctx, car, api) {
  const st = { yaw: 0, pitch: 0, arm: 5, pull: 0, fov: 55, roll: 0, sway: 0, ox: 0, oy: 0, mx: 0, my: 0, idle: 9, t: 0, y: 0, lift: 0, init: false, mode: -1 }
  const P = new THREE.Vector3(), L = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), O = new THREE.Vector3()
  if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('pointermove', e => {
    if (!car.active || e.pointerType === 'touch') return; const locked = !!document.pointerLockElement; if (!locked && !(e.buttons & 1)) return
    const dx = e.movementX || 0, dy = e.movementY || 0; if (Math.abs(dx) > 300 || Math.abs(dx) + Math.abs(dy) < 2) return
    st.mx = clamp(st.mx + dx * 0.0032, -3.3, 3.3); st.my = clamp(st.my + dy * 0.0022, -0.5, 0.75); st.idle = 0
  })
  const blocked = (x0, z0, x1, z1) => { // first building wall between target and camera, 0..1
    let best = 1; const dx = x1 - x0, dz = z1 - z0
    for (const s of api.world.col.segs) { const o = s.o; if (!o || o.noCollide || !(o.f || o.k)) continue; const ex = s.b[0] - s.a[0], ez = s.b[1] - s.a[1], den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue; const ax = s.a[0] - x0, az = s.a[1] - z0, t = (ax * ez - az * ex) / den, u = (ax * dz - az * dx) / den; if (t > 0 && t < best && u >= 0 && u <= 1) best = t }
    return best
  }
  const noise = (t, k) => Math.sin(t * 13.7 + k * 5.1) * 0.5 + Math.sin(t * 23.3 + k * 1.7) * 0.3 + Math.sin(t * 37.9 + k * 9.4) * 0.2
  function camera(dt, cam, mode = 0) {
    const M = MODES[((mode | 0) % MODES.length + MODES.length) % MODES.length], S = api.spec(), look = ctx.input?.look ?? { x: 0, y: 0 }, v = Math.hypot(car.vel.x, car.vel.z), k = l => 1 - Math.exp(-dt * l)
    st.t += dt; st.idle += dt; const cy = Math.atan2(car.fwd.x, -car.fwd.z)
    if (st.idle > 1.1) { const r = Math.exp(-dt * (v > 2 ? 2.6 : 0.7)); st.mx *= r; st.my *= r }
    st.ox += ((look.x || 0) * 2.5 - st.ox) * k(7); st.oy += ((look.y || 0) * 0.45 - st.oy) * k(7); const ox = st.ox + st.mx, oy = st.oy + st.my
    const spd = ss(4, 66, v), shA = 0.0035 * spd * spd + api.rough() * 0.0045 * sat(v / 10) + api.trauma() ** 2 * 0.075, sx = noise(st.t, 1) * shA, sy = noise(st.t, 2) * shA
    const f = M.fov[0] + (M.fov[1] - M.fov[0]) * (0.72 * spd + 0.28 * sat(v / 66)) + clamp(car.lon, -1, 1) * 1.6; if (!st.init) st.fov = f; st.fov += (f - st.fov) * k(3.2)
    if (st.mode !== mode) { st.mode = mode; st.init = false }
    if (!st.init) { st.yaw = cy; st.pitch = Math.asin(clamp(car.fwd.y, -1, 1)); st.arm = M.d || 5; st.pull = 0; st.y = car.pos.y; st.fov = f; st.roll = 0; st.sway = 0 }
    if (M.fix) { // rigid mounts with a little head inertia
      const b = M.fix === 'bonnet', c = S.name === 'dogan'
      const e = b ? S.hood : S.eye; if (e) { O.fromArray(e); if (b) O.z = Math.max(O.z, c ? 1.0 : 1.5) } else if (b) O.set(0, (c ? 1.13 : 0.98) - S.comH, c ? 0.62 : 0.72); else O.set(0, (c ? 0.98 : 0.8) - S.comH, c ? 1.25 : 1.32)
      st.pull += (car.lon - st.pull) * k(6); st.sway += (car.lat - st.sway) * k(6); O.z -= st.pull * 0.03; O.x += st.sway * 0.02; O.y += sy * 0.6
      cam.position.copy(O).applyQuaternion(car.quat).add(car.pos); E.set(-0.035 - clamp(oy, -0.5, 0.6) * 0.8 + st.pull * 0.008 + sy, Math.PI - ox - clamp(car.beta, -0.5, 0.5) * -0.3 + sx, 0)
      cam.quaternion.copy(car.quat).multiply(Q.setFromEuler(E)); st.init = true
    } else {
      const beta = v > 4 && car.speed > 0 ? clamp(car.beta, -1.05, 1.05) : 0, tgt = cy - beta * M.slip * ss(4, 11, v) // beta > 0 = sliding towards the car's left
      st.yaw += wrap(tgt - st.yaw) * k(M.yawK * (0.45 + 0.55 * sat(v / 9))); const slope = v > 3 && car.speed > 0 ? Math.atan2(clamp(car.vel.y, -0.4 * v, 0.4 * v), v) : Math.asin(clamp(car.fwd.y, -0.5, 0.5)) * 0.8; st.pitch += (slope - st.pitch) * k(3.2)
      st.pull += (clamp(car.lon, -1.3, 1.1) - st.pull) * k(3.4); st.sway += (clamp(car.lat, -1.4, 1.4) - st.sway) * k(3); st.y += (car.pos.y - st.y) * k(16)
      const yaw = st.yaw + ox, dx = Math.sin(yaw), dz = -Math.cos(yaw), want = M.d + (S.L - 4.6) * 0.45 + (S.H - 1.25) * 1.6 + st.pull * 0.42 + spd * 0.35, rx = -dz, rz = dx
      const gy = st.y - S.comH, tx = car.pos.x + rx * st.sway * 0.13, tz = car.pos.z + rz * st.sway * 0.13, ty = gy + M.t * (S.H / 1.3)
      const el = clamp(-st.pitch * 0.8 + oy * 1.1, -0.35, 1.1), ce = Math.cos(el), se = Math.sin(el); let al = want
      for (const o of [-0.35, 0, 0.35]) { const t = blocked(tx, tz, tx - dx * (want + 0.45) * ce + rx * o, tz - dz * (want + 0.45) * ce + rz * o); if (t < 1) al = Math.min(al, Math.max(1.3, t * (want + 0.45) - 0.45)) }
      if (!st.init) st.arm = al; st.arm += (al - st.arm) * k(al < st.arm ? 20 : 2.6); const sh = 1 - sat((st.arm - 1.3) / (want - 1.3 + 1e-3)); st.lift += (sh * 0.75 - st.lift) * k(6)
      P.set(tx - dx * st.arm * ce, ty + M.h * (1 + 0.06 * spd) + se * st.arm + st.lift, tz - dz * st.arm * ce)
      const g = api.world.H(P.x, P.z) + 0.38; if (P.y < g) P.y = g
      cam.position.copy(P); cam.position.x += rx * sx * 1.6; cam.position.z += rz * sx * 1.6; cam.position.y += sy * 1.3
      const ah = M.ahead; L.set(tx + dx * ah, ty + M.aim + Math.sin(st.pitch * 0.8 - oy * 0.55) * ah, tz + dz * ah); cam.up.set(0, 1, 0); cam.lookAt(L)
      st.roll += (st.sway * 0.014 - st.roll) * k(4); cam.rotateZ(-st.roll + sx * 0.35); cam.rotateX(sy * 0.25); cam.rotateY(sx * 0.25); st.init = true
    }
    if (Math.abs(cam.fov - st.fov) > 0.01) { cam.fov = st.fov; cam.updateProjectionMatrix() }
  }
  return { camera, count: MODES.length, snap: () => { st.init = false } }
}
