import * as THREE from 'three'
// Streaming for driving speed: chunk jobs are generators, run a few ms per frame, look ahead along the car's velocity.
export class Arr { // growable typed array, recycled between builds
  constructor(T, n) { this.T = T; this.a = new T(n); this.n = 0 }
  room(k) { if (this.n + k > this.a.length) { const b = new this.T(Math.max(this.a.length * 2, this.n + k)); b.set(this.a); this.a = b } return this.a }
  push(a, b, c, d, e, f) { const A = this.room(6); A[this.n++] = a; if (b === undefined) return; A[this.n++] = b; if (c === undefined) return; A[this.n++] = c; if (d === undefined) return; A[this.n++] = d; if (e === undefined) return; A[this.n++] = e; if (f === undefined) return; A[this.n++] = f }
  out() { return this.a.slice(0, this.n) }
}
const free = new Map()
export function store(key, make) { const l = free.get(key); const s = l && l.pop() || make(); for (const k in s) s[k].n = 0; return s }
export function release(key, s) { let l = free.get(key); if (!l) free.set(key, l = []); if (l.length < 4) l.push(s) }
export const index = (I, n) => new THREE.BufferAttribute(n > 65535 ? I.out() : Uint16Array.from(I.a.subarray(0, I.n)), 1)

// one pass over the typed array: box centre + half diagonal is tight enough for culling
export function sphere(g) { const a = g.attributes.position.array; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let i = 0; i < a.length; i += 3) { const x = a[i], y = a[i + 1], z = a[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z } g.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2) }

export function makeStream(ctx, { name, size, radius, job, shadowR = 120, slice = 2.2 }) {
  const { scene } = ctx, live = new Map(); let pend = [], cur = null, lx = 1e9, lz = 1e9, px = 1e9, pz = 1e9, sx = 1e9, sz = 1e9
  const st = { name, max: 0, sum: 0, frames: 0, tiles: 0 }
  const dist = (i, j, x, z) => Math.hypot(Math.max(0, Math.abs((i + .5) * size - x) - size / 2), Math.max(0, Math.abs((j + .5) * size - z) - size / 2))
  const kill = o => { scene.remove(o); o.traverse(m => { m.userData.dispose?.(); if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose() }) }
  const shade = (o, d) => { const on = d < shadowR; if (o.isMesh) { if (o.userData.sh) o.castShadow = on } else for (const m of o.children) if (m.userData.sh) m.castShadow = on }
  const mgr = { stream: st, live, pending: 0, near: r => { let n = 0; for (const p of pend) if (dist(p[1], p[2], lx, lz) < r) n++; if (cur && dist(cur.i, cur.j, lx, lz) < r) n++; return n }, update(pos) {
    const v = ctx.car && ctx.car.active && ctx.car.vel || ctx.streamVel, qx = pos.x + (v ? v.x * 2.2 : 0), qz = pos.z + (v ? v.z * 2.2 : 0)
    if (Math.hypot(pos.x - lx, pos.z - lz) > size * .12 || Math.hypot(qx - px, qz - pz) > size * .2) {
      lx = pos.x; lz = pos.z; px = qx; pz = qz; pend = []
      const R = Math.ceil(radius / size) + 2, ci = Math.floor((lx + px) / 2 / size), cj = Math.floor((lz + pz) / 2 / size)
      for (let i = ci - R; i <= ci + R; i++) for (let j = cj - R; j <= cj + R; j++) { const a = dist(i, j, lx, lz), b = dist(i, j, px, pz); if (Math.min(a, b) < radius && !live.has(i + '_' + j) && !(cur && cur.i === i && cur.j === j)) pend.push([Math.min(a, b * .8 + 8), i, j]) }
      pend.sort((a, b) => b[0] - a[0])
      for (const [k, t] of live) { if (dist(t.i, t.j, lx, lz) > radius * 1.12 + 12 && dist(t.i, t.j, px, pz) > radius) { live.delete(k); if (t.o) kill(t.o) } }
    }
    if (Math.hypot(pos.x - sx, pos.z - sz) > 9) { sx = pos.x; sz = pos.z; for (const t of live.values()) if (t.o) shade(t.o, dist(t.i, t.j, sx, sz)) }
    if (cur || pend.length) {
      const fast = ctx.warm || ctx.budget > 20, t0 = performance.now(), end = t0 + (fast ? Math.max(4, ctx.budget) : Math.min(slice, Math.max(.7, ctx.budget)))
      for (;;) {
        if (!cur) { const p = pend.pop(); if (!p) break; if (live.has(p[1] + '_' + p[2])) continue; cur = { i: p[1], j: p[2], g: job(p[1] * size, p[2] * size, (p[1] + 1) * size, (p[2] + 1) * size) } }
        let r; try { r = cur.g.next() } catch (e) { console.error('chunk ' + name, e); r = { done: true, value: null } }
        if (r.done) { const o = r.value || null; live.set(cur.i + '_' + cur.j, { i: cur.i, j: cur.j, o }); if (o) { scene.add(o); shade(o, dist(cur.i, cur.j, lx, lz)) } cur = null; st.tiles++; if (!fast) break }
        if (performance.now() >= end) break
      }
      const dt = performance.now() - t0; ctx.budget -= dt; if (!fast) { st.max = Math.max(st.max, dt); st.sum += dt; st.frames++ }
    }
    mgr.pending = pend.length + (cur ? 1 : 0)
  } }
  ctx.managers.push(mgr); return mgr
}

// ?bldbench=1 : drives a virtual player at 45 m/s up the boulevard and reports streaming cost (console '[stat]')
export function bench(ctx, pos) {
  const M = ctx.managers.filter(m => m.stream), p = { x: pos.x, z: pos.z }; for (const m of M) Object.assign(m.stream, { max: 0, sum: 0, frames: 0, tiles: 0 })
  let worst = 0, sum = 0, late = 0; const N = 1200, ts = []; ctx.streamVel = { x: 0, z: 45 }
  for (let f = 0; f < N; f++) { p.z += .75; if (f === 600) { ctx.streamVel = { x: 0, z: -45 } } if (f >= 600) p.z -= 1.5; ctx.budget = 5; const t = performance.now(); for (const m of M) m.update(p); const d = performance.now() - t; ts.push(d); worst = Math.max(worst, d); sum += d; if (M.some(m => m.near(60) > 0)) late++ }
  ctx.streamVel = null; ts.sort((a, b) => a - b)
  console.log(`[stat] stream@162km/h all: avg ${(sum / N).toFixed(2)} ms/frame p99 ${ts[N * .99 | 0].toFixed(2)} max ${worst.toFixed(2)}, frames with a missing tile <60 m: ${late}/${N}; ` + M.map(m => `${m.stream.name} max ${m.stream.max.toFixed(2)} avg ${(m.stream.sum / Math.max(1, m.stream.frames)).toFixed(2)} tiles ${m.stream.tiles}`).join('; '))
}
