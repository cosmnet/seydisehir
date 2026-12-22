// Test rig for fx.js, loaded only with ?fxtest=drift|dirt|grass|wet|impact|backfire (never in the game): fakes ctx.car on a scripted path and frames it.
import * as THREE from 'three'
export function createHarness(ctx, mode) {
  const Q = new URLSearchParams(location.search), g = (k, d) => Q.has(k) ? +Q.get(k) : d, V = () => new THREE.Vector3(), x0 = g('x', 12), z0 = g('z', 60), yaw = g('yaw', 350) * Math.PI / 180, v = g('v', mode === 'wet' ? 27 : mode === 'impact' ? 16 : 13), presim = g('sec', 2.4), dist = g('dist', 7.5), side = g('side', 2.6), height = g('hh', 1.7)
  const car = { active: true, model: 'concept', pos: V(), vel: V(), fwd: V(), up: V().set(0, 1, 0), right: V(), speed: v, kmh: v * 3.6, rpm: 6800, rpmMax: 7500, gear: 2, throttle: 1, brake: mode === 'wet' ? 1 : 0, wheels: [0, 1, 2, 3].map(() => ({ pos: V(), hub: V(), contact: true, slip: 0, sa: 0, sr: 0, omega: 0, load: 3400, surface: 'asphalt', radius: .36 })), events: [] }
  const box = new THREE.Group(), M = new THREE.MeshStandardMaterial({ color: 0x1b4fae, metalness: .6, roughness: .3 }), a = new THREE.Mesh(new THREE.BoxGeometry(1.9, .55, 4.5), M), b = new THREE.Mesh(new THREE.BoxGeometry(1.5, .45, 2), M); a.position.y = .5; b.position.set(0, .95, -.2); box.add(a, b)
  const wm = [0, 1, 2, 3].map(() => { const w = new THREE.Mesh(new THREE.CylinderGeometry(.36, .36, .24, 24).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x111111 })); box.add(w); return w }); box.traverse(o => o.castShadow = true); ctx.scene.add(box)
  let cpu = 0, fr = 0, last = 0; const drift = mode === 'drift' ? .62 : mode === 'dirt' || mode === 'grass' ? .4 : 0; let s = -v * presim, t = 0, fired = false
  return { car, presim, step(dt) {
    if (last) { cpu += performance.now() - last; if (++fr === Math.floor(presim * 60) - 2) console.log('[stat] fx update cpu ms', (cpu / fr).toFixed(3)) } last = t + dt < presim ? performance.now() : 0
    t += dt; s += v * dt; car.events.length = 0; const wob = Math.sin(s * .12) * .9, dx = Math.sin(yaw), dz = -Math.cos(yaw), x = x0 + dx * s - dz * wob, z = z0 + dz * s + dx * wob, h = yaw + drift; car.fwd.set(Math.sin(h), 0, -Math.cos(h)); car.right.set(Math.cos(h), 0, Math.sin(h)); car.vel.set(dx * v, 0, dz * v); car.speed = v * Math.cos(drift); const y = ctx.H(x, z); car.pos.set(x, y + .5, z)
    for (let i = 0; i < 4; i++) { const w = car.wheels[i], f = i < 2 ? 1.375 : -1.375, r = i % 2 ? .82 : -.82; w.pos.set(x + car.fwd.x * f + car.right.x * r, 0, z + car.fwd.z * f + car.right.z * r); w.pos.y = ctx.H(w.pos.x, w.pos.z); w.slip = mode === 'drift' ? (i > 1 ? 1 : .42) : mode === 'dirt' || mode === 'grass' ? .7 : 0; w.sa = drift; w.omega = (v + (i > 1 ? 9 : 0)) / .36; w.surface = mode === 'dirt' || mode === 'grass' ? mode : 'asphalt'; wm[i].position.set(-r, .36, f) }
    box.position.set(x, y, z); box.rotation.y = Math.PI - h
    if (mode === 'impact') car.events.push({ type: 'impact', pos: V().set(x + car.right.x * .95 + car.fwd.x * 1.2, y + .55, z + car.right.z * .95 + car.fwd.z * 1.2), normal: V().set(-car.right.x, 0, -car.right.z), strength: Math.random() < .12 ? .9 : .15 })
    if (mode === 'backfire' && Math.floor(t * 60) % 6 === 0) car.events.push({ type: 'backfire' })
    ctx.camera.position.set(x - dx * dist - dz * side, y + height, z - dz * dist + dx * side); ctx.camera.lookAt(x + dx * g('la', 0), y + .7, z + dz * g('la', 0)); ctx.camera.updateMatrixWorld()
  } }
}
