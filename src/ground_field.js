// Street fields for ground.js: distance fields, kerb/decal/guard-rail geometry per 128 m tile.
// Pure functions (no DOM, no three) so the same code runs in ground_worker.js or, as a fallback, on the main thread.
export const TILE = 128, PAD = 2, SPAN = TILE + 2 * PAD, CELLS = 24, GRID = CELLS + 3, CELL = TILE / CELLS
export const BLVD = 'Seyit Harun Bulvarı'
export const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s) }
export const isLoop = r => { const a = r.p[0], b = r.p[r.p.length - 1]; return r.p.length > 5 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.5 }
export const isBlvd = r => r.n === BLVD && !isLoop(r)
export const FOOT = { footway: 1, path: 1, pedestrian: 1, steps: 1 }
const SIDE = { secondary: 1, tertiary: 1, residential: 1, living_street: 1, unclassified: 1, tertiary_link: 1, secondary_link: 1 }
export function resample(p, step) {
  const out = []; let carry = 0
  for (let i = 0; i + 1 < p.length; i++) {
    const a = p[i], b = p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) continue
    const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L
    let s = carry; for (; s < L; s += step) out.push({ x: a[0] + dx * s, z: a[1] + dz * s, dx, dz })
    carry = s - L
  }
  return out
}
export function makeTown(buildings) {
  const dens = new Map(), dk = (i, j) => i * 100003 + j
  for (const b of buildings) { const k = dk(Math.floor(b.cx / 40), Math.floor(b.cz / 40)); dens.set(k, (dens.get(k) || 0) + 1) }
  return (x, z) => { const fx = x / 40 - .5, fz = z / 40 - .5, i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j; let s = 0; for (let m = -1; m <= 2; m++) for (let n = -1; n <= 2; n++) { const w = Math.max(0, 1.5 - Math.abs(m - a)) * Math.max(0, 1.5 - Math.abs(n - b)); if (w) s += w * (dens.get(dk(i + m, j + n)) || 0) } return Math.min(1, Math.max(0, (s - .8) / 3)) }
}
// float -> half
const fv = new Float32Array(1), iv = new Int32Array(fv.buffer), HB = new Uint16Array(512), HS = new Uint8Array(512)
for (let i = 0; i < 256; i++) { const e = i - 127; if (e < -27) { HB[i] = 0; HB[i | 256] = 32768; HS[i] = HS[i | 256] = 24 } else if (e < -14) { HB[i] = 1024 >> (-e - 14); HB[i | 256] = HB[i] | 32768; HS[i] = HS[i | 256] = -e - 1 } else if (e <= 15) { HB[i] = (e + 15) << 10; HB[i | 256] = HB[i] | 32768; HS[i] = HS[i | 256] = 13 } else { HB[i] = 31744; HB[i | 256] = 64512; HS[i] = HS[i | 256] = 24 } }
const half = v => { fv[0] = v; const f = iv[0], e = (f >> 23) & 511; return HB[e] + ((f & 8388607) >> HS[e]) }

// D = {roads, areas, water, buildings:[{p,cx,cz,k,sh,id,f}], median:[{x,z,w}]}
export function makeField(D) {
  const town = makeTown(D.buildings), bucket = new Map()
  const at = (i, j) => { const k = i + ',' + j; let b = bucket.get(k); if (!b) bucket.set(k, b = { road: [], walk: [], area: [], node: [], water: [], med: [], dec: [], bld: [], rail: [] }); return b }
  const put = (kind, o, x0, z0, x1, z1) => { for (let i = Math.floor(x0 / TILE); i <= Math.floor(x1 / TILE); i++) for (let j = Math.floor(z0 / TILE); j <= Math.floor(z1 / TILE); j++) { const l = at(i, j)[kind]; if (l[l.length - 1] !== o && !l.includes(o)) l.push(o) } }
  const bb = (p, m) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of p) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]) } return [a - m, b - m, c + m, d + m] }
  const one = (kind, o, x, z) => at(Math.floor(x / TILE), Math.floor(z / TILE))[kind].push(o)
  // segment hash for nearest-road queries
  const SH = new Map(), sk = (i, j) => i * 100003 + j
  D.roads.forEach((r, ri) => { r.ri = ri; if (!r.p || r.p.length < 2) return; for (let q = 0; q + 1 < r.p.length; q++) { const a = r.p[q], b = r.p[q + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 32)); for (let c = 0; c < n; c++) { const s = [a[0] + (b[0] - a[0]) * c / n, a[1] + (b[1] - a[1]) * c / n, a[0] + (b[0] - a[0]) * (c + 1) / n, a[1] + (b[1] - a[1]) * (c + 1) / n, r], k = sk(Math.floor((s[0] + s[2]) / 80), Math.floor((s[1] + s[3]) / 80)); let l = SH.get(k); if (!l) SH.set(k, l = []); l.push(s) } } })
  const nearest = (x, z, skip) => { let bd = 1e9, bx = 0, bz = 0, br = null; const ci = Math.floor(x / 40), cj = Math.floor(z / 40); for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const s of SH.get(sk(i, j)) || []) { if (s[4] === skip || FOOT[s[4].k] || s[4].k === 'track') continue; const dx = s[2] - s[0], dz = s[3] - s[1], l = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / l)), qx = s[0] + dx * t, qz = s[1] + dz * t, d = Math.hypot(x - qx, z - qz) - s[4].w / 2; if (d < bd) { bd = d; bx = qx; bz = qz; br = s[4] } } return { d: bd, x: bx, z: bz, r: br } }

  const nodes = new Map()
  D.roads.forEach((r, ri) => {
    if (!r.p || r.p.length < 2) return
    const foot = FOOT[r.k], loop = isLoop(r), bl = isBlvd(r)
    r.main = /secondary|tertiary|trunk|primary/.test(r.k) && !/link/.test(r.k) && !loop
    r.rank = bl ? 4 : /trunk|primary/.test(r.k) ? 3 : r.main ? 2 : SIDE[r.k] ? 1 : 0
    r.cum = [0]; for (let i = 1; i < r.p.length; i++) r.cum.push(r.cum[i - 1] + Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]))
    const segs = (kind, w, brick) => { for (let i = 0; i + 1 < r.p.length; i++) put(kind, kind === 'road' ? r : { p: r.p, w, brick }, ...bb([r.p[i], r.p[i + 1]], w / 2 + 4)) }
    if (foot) { const o = { p: r.p, w: r.w, brick: 1 }; put('walk', o, ...bb(r.p, r.w)); return }
    if (r.k !== 'track') segs('road', r.w)
    if (r.k === 'track' || r.k === 'service') return
    r.p.forEach((q, i) => { const k = q[0].toFixed(1) + ',' + q[1].toFixed(1); let n = nodes.get(k); if (!n) nodes.set(k, n = { x: q[0], z: q[1], a: [] }); for (const s of [-1, 1]) { const o = r.p[i + s]; if (o) { const l = Math.hypot(o[0] - q[0], o[1] - q[1]); if (l > .3) n.a.push({ r, i, s, dx: (o[0] - q[0]) / l, dz: (o[1] - q[1]) / l, l }) } } })
    if (SIDE[r.k]) {
      const w = r.w + 2 * (bl ? 11 : 2.4), brick = bl || hash(ri, 7) < .6 ? 1 : 0; let cur = []
      const flush = () => { if (cur.length > 1) put('walk', { p: cur, w, brick }, ...bb(cur, w / 2 + 2)); cur = [] }
      for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1], L = r.cum[i + 1] - r.cum[i], n = Math.max(1, Math.round(L / 18)); for (let j = 0; j < n; j++) { const t0 = j / n, t1 = (j + 1) / n, p0 = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], p1 = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1]; if (town((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2) > .3) { if (!cur.length) cur.push(p0); cur.push(p1) } else flush() } }
      flush()
    }
  })
  // point at distance D along the road from vertex i in direction s; returned direction is away from the vertex
  const walk = (r, i, s, dist) => { let q = i, left = dist; for (;;) { const a = r.p[q], b = r.p[q + s]; if (!b) return null; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L >= left && L > 1e-6) { const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L; return { x: a[0] + dx * left, z: a[1] + dz * left, dx, dz } } left -= L; q += s } }
  // decals. t: 0 paint rectangle, 1 paint atlas, 2 iron atlas, 3 asphalt patch. dx,dz = local +v
  const dec = (t, c, lat, dx, dz, hw, hl, cell = 0, far = 0) => { const x = c.x - dz * lat, z = c.z + dx * lat; one('dec', { t, x, z, dx, dz, hw, hl, cell, far, seed: hash(x, z) }, x, z) }
  const zebs = [], syms = [], sym = (...a) => syms.push(a)
  for (const n of nodes.values()) {
    if (n.a.length < 3) continue
    const mw = Math.max(...n.a.map(a => a.r.w)); n.main = n.a.filter(a => /secondary|tertiary/.test(a.r.k)); n.r = mw / 2 + 1.5; n.mw = mw
    put('node', n, n.x - 26, n.z - 26, n.x + 26, n.z + 26); n.zeb = []; zebs.push([n.x, n.z, mw / 2 + 4])
    const tw = town(n.x, n.z); if (!n.main.length || tw < .5) continue
    for (const a of n.main) {
      const r = a.r, bl = isBlvd(r); if (isLoop(r) || a.l < 16 && !walk(r, a.i, a.s, 24)) continue
      const o = mw / 2 + 4.2, c = walk(r, a.i, a.s, o); if (!c) continue
      const appr = !r.o || a.s < 0 // traffic arrives at the node on this arm
      const tx = -c.dx, tz = -c.dz, hw = r.w / 2, lanes = r.o ? [[-hw / 2, 1], [hw / 2, 2]] : [[hw / 2, 2]]
      if (bl || hash(n.x, n.z) <= .55) {
        n.zeb.push(c); zebs.push([c.x, c.z, 8.5]); for (let q = -hw + .55; q < hw - .3; q += 1) dec(0, c, q, c.dx, c.dz, .25, 1.6, 0, 1)
        const st = walk(r, a.i, a.s, o + 3); if (appr && st) dec(0, st, r.o ? 0 : hw / 2, tx, tz, r.o ? hw - .4 : hw / 2 - .3, .17, 0, 1)
      }
      if (!appr) continue
      for (const dd of [o + 9, o + 27]) { const q = walk(r, a.i, a.s, dd); if (q && (bl || hash(n.x + dd, n.z) < .5)) for (const [lat, cell] of lanes) sym(1, q, lat, -q.dx, -q.dz, .75, 2.5, hash(n.z, lat) < .5 ? 0 : cell, 1) }
      const y = walk(r, a.i, a.s, o + 45); if (y && hash(n.z, n.x) < .6) for (const [lat] of lanes) sym(1, y, lat, -y.dx, -y.dz, 1.25, 2.1, 3, 1)
    }
  }
  D.roads.forEach((r, ri) => {
    if (!r.cum || FOOT[r.k] || r.k === 'track') return
    const hw = r.w / 2; let s = 0
    for (const m of resample(r.p, 7)) {
      s++; const a = hash(ri + 1, s), b = hash(ri + 5, s * 3.1), c = hash(ri + 11, s * 1.7), tw = town(m.x, m.z) > .3
      if (tw && s % 5 === 2) dec(2, m, (b - .5) * hw * 1.1, m.dx, m.dz, .37, .37, c < .75 ? 4 : 7)
      if (tw && s % 4 === 1) dec(2, m, (s % 8 === 1 ? 1 : -1) * (hw - .24), m.dx, m.dz, .2, .42, 5)
      if (a < (tw ? .2 : .1)) dec(3, m, (c - .5) * (hw - .9) * 1.3, m.dx, m.dz, .35 + .75 * b, .5 + 2.2 * c * c)
      else if (tw && a > .955) dec(3, m, 0, m.dx, m.dz, hw - .05, .24 + .16 * b) // trench across
      else if (tw && a > .925) dec(3, m, (b < .5 ? -1 : 1) * (hw - .95), m.dx, m.dz, .3, 3.4)
      if (isBlvd(r) && s % 46 === 20) sym(1, m, hw - 1.15, m.dx, m.dz, .85, 6.5, 6, 1)
    }
  })
  const put1 = []; for (const a of syms) { const c = a[1], x = c.x - a[4] * a[2], z = c.z + a[3] * a[2], L = a[6]; if (zebs.some(q => Math.abs(q[0] - x) < 20 && Math.abs(q[1] - z) < 20 && Math.hypot(q[0] - x, q[1] - z) < q[2] + L - 2) || put1.some(q => Math.abs(q[0] - x) < 9 && Math.hypot(q[0] - x, q[1] - z) < q[2] + L + .4 && Math.hypot(q[0] - x, q[1] - z) > (q[3] === c ? 1e9 : 0) && q[3] !== c)) continue; put1.push([x, z, L, c]); dec(...a) }
  for (const a of D.areas || []) if (a.p && a.p.length > 2 && /fuel|school|hospital|commercial|university|fire_station|parking|bus_station|park$|green|meadow|cemetery|^grass|forest|pitch/.test(a.k)) put('area', a, ...bb(a.p, 6))
  for (const w of D.water || []) if (w.p) for (let i = 0; i + 1 < w.p.length; i++) put('water', w, ...bb([w.p[i], w.p[i + 1]], 5))
  for (const m of D.median || []) put('med', m, m.x - 6, m.z - 6, m.x + 6, m.z + 6)
  for (const b of D.buildings) {
    put('bld', b, ...bb(b.p, 9)); const t = town(b.cx, b.cz); b.tw = t; const q = hash(b.id, 21)
    b.lot = t < .15 ? 0 : b.k === 'house' ? (q < .36 ? 1 : q < .68 ? 2 : q < .82 ? 3 : q < .9 ? 4 : 5) : b.k === 'apt' ? (q < .32 ? 3 : q < .8 ? 1 : 4) : /shop|industrial|shed/.test(b.k) ? (q < .6 ? 3 : 4) : (q < .5 ? 1 : 3)
    if (t > .1 && b.k !== 'shed') { const n = nearest(b.cx, b.cz); if (n.d < 26 && n.d > 1) put('walk', { p: [[b.cx, b.cz], [n.x, n.z]], w: b.k === 'house' ? 2.2 : 3.6, brick: hash(b.id, 3) < .3 ? 1 : .5, drive: 1 }, ...bb([[b.cx, b.cz], [n.x, n.z]], 4)) }
  }
  // ---------- guard rails, delineators and km posts along the rural trunk roads
  const rails = []
  D.roads.forEach((r, ri) => {
    if (!/^(trunk|primary|secondary)$/.test(r.k) || isLoop(r) || isBlvd(r)) return
    const tk = r.k !== 'secondary', pts = resample(r.p, 4)
    for (const side of [-1, 1]) {
      let run = null; const o = r.w / 2 + 1.35
      const end = () => { if (run && run.length > 6) { rails.push(run); for (let i = 0; i + 1 < run.length; i++) one('rail', { t: 0, a: run[i], b: run[i + 1], e0: i === 0, e1: i === run.length - 2, side }, (run[i][0] + run[i + 1][0]) / 2, (run[i][1] + run[i + 1][1]) / 2) } run = null }
      pts.forEach((m, i) => {
        const x = m.x - m.dz * o * side, z = m.z + m.dx * o * side, want = hash(ri * 3 + side, Math.floor(i / 34)) < (tk ? .55 : .3)
        let ok = false; if (want || i % 12 === 6 || i % 250 === 125) ok = town(x, z) < .25 && nearest(x, z, r).d > 7
        if (want && ok) (run ||= []).push([x, z]); else { end(); if (ok && i % 12 === 6) one('rail', { t: 1, a: [x, z], dx: m.dx, dz: m.dz, side }, x, z); if (ok && tk && side > 0 && i % 250 === 125) one('rail', { t: 2, a: [x + -m.dz * .9, z + m.dx * .9], dx: m.dx, dz: m.dz, side }, x, z) }
      }); end()
    }
  })

  function paint(job) {
    const { i: ti, j: tj, res: N, hi, hy } = job, h = SPAN / N, x0 = ti * TILE, z0 = tj * TILE, X0 = x0 - PAD + h / 2, Z0 = z0 - PAD + h / 2, NN = N * N, b = bucket.get(ti + ',' + tj)
    const d = new Float32Array(NN).fill(9), u = new Float32Array(NN), tr = new Float32Array(NN), mk = new Float32Array(NN), sc = new Float32Array(NN).fill(-1e3)
    const pv = new Float32Array(NN).fill(3), pt = new Float32Array(NN), gs = new Float32Array(NN).fill(3), oc = new Float32Array(NN), nk = new Uint8Array(NN)
    const ix = x => (x - X0) / h, iz = z => (z - Z0) / h, cl = v => v < 0 ? 0 : v > N - 1 ? N - 1 : v
    // cb(index, distance, side, t) for every texel within R of the segment
    const seg = (a, c, R, cb) => {
      const i0 = Math.ceil(cl(ix(Math.min(a[0], c[0]) - R))), i1 = Math.floor(cl(ix(Math.max(a[0], c[0]) + R))), j0 = Math.ceil(cl(iz(Math.min(a[1], c[1]) - R))), j1 = Math.floor(cl(iz(Math.max(a[1], c[1]) + R)))
      const dx = c[0] - a[0], dz = c[1] - a[1], l2 = dx * dx + dz * dz; if (l2 < 1e-8) return; const R2 = R * R, il = 1 / Math.sqrt(l2)
      for (let j = j0; j <= j1; j++) {
        const pz = Z0 + j * h - a[1]; let s0 = i0, s1 = i1
        if (Math.abs(dz) > 1e-6) { const xa = (pz * dx) / dz, m = R * Math.sqrt(l2) / Math.abs(dz), q0 = ix(a[0] + xa - m), q1 = ix(a[0] + xa + m); if (q0 > s0) s0 = Math.ceil(q0); if (q1 < s1) s1 = Math.floor(q1) }
        for (let i = s0; i <= s1; i++) { const px = X0 + i * h - a[0]; let t = (px * dx + pz * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const qx = px - dx * t, qz = pz - dz * t, q = qx * qx + qz * qz; if (q < R2) cb(j * N + i, Math.sqrt(q), (pz * dx - px * dz) * il, t) }
      }
    }
    const fill = (p, cb) => {
      let mn = 1e9, mx = -1e9; for (const q of p) { mn = Math.min(mn, q[1]); mx = Math.max(mx, q[1]) }
      const xs = []; for (let j = Math.ceil(cl(iz(mn))); j <= Math.floor(cl(iz(mx))); j++) {
        const z = Z0 + j * h; xs.length = 0; for (let a = 0, c = p.length - 1; a < p.length; c = a++) if ((p[a][1] > z) !== (p[c][1] > z)) xs.push((p[c][0] - p[a][0]) * (z - p[a][1]) / (p[c][1] - p[a][1]) + p[a][0])
        xs.sort((a, c) => a - c); for (let q = 0; q + 1 < xs.length; q += 2) for (let i = Math.max(0, Math.ceil(ix(xs[q]))), e = Math.min(N - 1, Math.floor(ix(xs[q + 1]))); i <= e; i++) cb(j * N + i)
      }
    }
    const ring = (p, R, cb) => { for (let i = 0; i < p.length; i++) seg(p[i], p[(i + 1) % p.length], R, cb) }
    if (b) {
      for (const r of b.road) {
        const hw = r.w / 2, tk = r.rank === 3, pr = tk ? 12 : 7.5, dl = tk ? 3 : 1.5, code = !r.main ? 0 : (r.rank >= 3 || r.k === 'secondary') ? 2 : 1
        for (let k = 0; k + 1 < r.p.length; k++) { const L = r.cum[k + 1] - r.cum[k], c0 = r.cum[k]; seg(r.p[k], r.p[k + 1], hw + 5, (o, e, sd, t) => { e -= hw; if (e < d[o]) d[o] = e; const s = (e < .1 ? r.rank * 100 : 0) - e; if (s > sc[o]) { sc[o] = s; u[o] = sd < 0 ? -(e + hw) : e + hw; tr[o] = Math.abs((c0 + t * L) % pr - pr / 2) - dl; mk[o] = code } }) }
      }
      for (const n of b.node) {
        const R = n.r, arms = n.a
        // kerb radii between neighbouring arms
        for (let p = 0; p < arms.length; p++) for (let q = p + 1; q < arms.length; q++) {
          const a = arms[p], c = arms[q], det = a.dx * c.dz - a.dz * c.dx; if (Math.abs(det) < .45) continue
          const k = Math.min(6, 2 + .55 * Math.min(a.r.w, c.r.w)), E = Math.min(17, n.mw * 1.6 + 3), wa = a.r.w / 2, wc = c.r.w / 2
          for (let j = Math.ceil(cl(iz(n.z - E))); j <= Math.floor(cl(iz(n.z + E))); j++) for (let i = Math.ceil(cl(ix(n.x - E))); i <= Math.floor(cl(ix(n.x + E))); i++) {
            const px = X0 + i * h - n.x, pz = Z0 + j * h - n.z, al = (px * c.dz - pz * c.dx) / det, ga = (a.dx * pz - a.dz * px) / det; if (al <= 0 || ga <= 0) continue
            const da = Math.abs(px * a.dz - pz * a.dx) - wa, dc = Math.abs(px * c.dz - pz * c.dx) - wc, hh = Math.max(k - Math.abs(da - dc), 0) / k, v = Math.min(da, dc) - hh * hh * k * .25, o = j * N + i; if (v < d[o]) { d[o] = v; if (v < .1 && sc[o] < 0) mk[o] = 0 }
          }
        }
        if (!n.main?.length) continue
        for (let j = Math.ceil(cl(iz(n.z - 24))); j <= Math.floor(cl(iz(n.z + 24))); j++) for (let i = Math.ceil(cl(ix(n.x - 24))); i <= Math.floor(cl(ix(n.x + 24))); i++) {
          const o = j * N + i, px = X0 + i * h - n.x, pz = Z0 + j * h - n.z, q = Math.hypot(px, pz); if (q < R) mk[o] = 0; else if (q < 24 && n.zeb?.length) tr[o] = -3
          for (const c of n.zeb || []) { const e = Math.abs((px + n.x - c.x) * c.dx + (pz + n.z - c.z) * c.dz); if (e < 2.3 && Math.hypot(px + n.x - c.x, pz + n.z - c.z) < 7) mk[o] = 0 }
        }
      }
      const pav = (o, s, t) => { if (s < pv[o]) { pv[o] = s; if (s < .7) pt[o] = t } }
      const poly = (p, w, t) => { const w2 = Math.max(w / 2, .35); fill(p, o => pav(o, -1.5, t)); ring(p, w2 + 1.6, (o, e) => pav(o, e - w2, t)) }
      for (const w of b.walk) for (let k = 0; k + 1 < w.p.length; k++) seg(w.p[k], w.p[k + 1], w.w / 2 + 1.6, (o, e) => pav(o, e - w.w / 2, w.brick))
      for (const a of b.area) {
        if (/fuel/.test(a.k)) poly(a.p, 9, 1); else if (/school|hospital|commercial|university|fire_station/.test(a.k)) poly(a.p, 0, hash(a.p[0][0]) < .5 ? 1 : 0)
        else if (/parking|bus_station/.test(a.k)) { poly(a.p, 2.4, 1); fill(a.p, o => { if (d[o] > -2.2) { d[o] = -2.2; mk[o] = 0; u[o] = 0 } }); ring(a.p, 2.2, (o, e) => { d[o] = d[o] <= -2.2 && sc[o] < 0 ? -e : Math.min(d[o], e) }) }
        if (/park$|green|meadow|cemetery|^grass|forest|pitch/.test(a.k) && !/parking/.test(a.k)) { fill(a.p, o => { gs[o] = -1.5 }); ring(a.p, 1.9, (o, e) => { if (e - .35 < gs[o]) gs[o] = e - .35 }) }
      }
      // buildings: contact dirt, paved apron and the lot type of the yard around each one
      const b1 = new Float32Array(NN).fill(9), b2 = new Float32Array(NN).fill(9), id = new Int32Array(NN).fill(-1), st = hi ? 1 : 1
      b.bld.forEach((q, n) => { const cb = (o, e) => { if (id[o] === n) { if (e < b1[o]) b1[o] = e } else if (e < b1[o]) { b2[o] = b1[o]; b1[o] = e; id[o] = n } else if (e < b2[o]) b2[o] = e }; ring(q.p, 7.5 * st, cb); fill(q.p, o => { b1[o] = 0; id[o] = n }) })
      for (let o = 0; o < NN; o++) {
        const n = id[o]; if (n < 0) { if (d[o] > .55) { mk[o] = 0; u[o] = 0; tr[o] = 3 } continue }
        const q = b.bld[n], e = b1[o]; if (e < 1.5) { const v = 1 - e / 1.5; oc[o] = .42 * v * v }
        const w = q.sh ? 3.5 : q.k === 'apt' ? 1.7 : .8; if (q.tw > .4 && (q.k !== 'house' || hash(q.id, 2) < .6)) pav(o, e - w, q.sh ? 1 : hash(q.id, 5) < .4 ? 1 : .5)
        if (d[o] > .55) { mk[o] = q.lot; u[o] = hash(q.id, 9); tr[o] = b2[o] - e }
      }
      for (const w of b.water) { const hw = /canal|river/.test(w.k) ? 2.15 : 1.55; for (let k = 0; k + 1 < w.p.length; k++) seg(w.p[k], w.p[k + 1], hw + .5, (o, e) => { const v = Math.min(1, .88 + hw - e); if (v > oc[o]) oc[o] = v }) }
      for (const m of b.med) { const R = m.w / 2 + .7; seg([m.x - .01, m.z], [m.x + .01, m.z], Math.max(R, 1.4), o => { nk[o] = 1 }) }
    } else for (let o = 0; o < NN; o++) tr[o] = 3
    // grass strip between the station forecourt and the boulevard; no kerb across its two entrances
    if (x0 < 20 && x0 + TILE > -20 && z0 < 20 && z0 + TILE > -30) {
      const e = z => 12.12 + (z + 34.17) * .1035 - 4.25; seg([e(-20.8) - 3.75, -20.8], [e(-.2) - 3.75, -.2], 3, (o, q) => { const s = q - 1.25; if (s < gs[o]) gs[o] = s; if (-s > pv[o]) pv[o] = -s })
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = X0 + i * h, z = Z0 + j * h; if (x < 14 && x > -14 && ((z > -30 && z < -23) || (z > 3 && z < 15))) nk[j * N + i] = 1 }
    }
    const A = job.ra && job.ra.length === NN * 4 ? job.ra : new Uint16Array(NN * 4), B = job.rb && job.rb.length === NN * 4 ? job.rb : new Uint8Array(NN * 4), q8 = v => v < 0 ? 0 : v > 1 ? 255 : (v * 255 + .5) | 0
    for (let o = 0, q = 0; o < NN; o++, q += 4) {
      A[q] = half(d[o] < -8 ? -8 : d[o]); A[q + 1] = half(u[o]); A[q + 2] = half(tr[o]); A[q + 3] = half(mk[o])
      B[q] = q8(.5 - pv[o] / 3); B[q + 1] = q8(.5 - gs[o] / 3); B[q + 2] = q8(oc[o]); B[q + 3] = q8(pt[o])
    }
    const out = { A, B }
    // height of the rendered terrain mesh (hy = GRID² heights starting one cell outside the tile)
    const Y = (x, z) => { let a = (x - x0) / CELL + 1, c = (z - z0) / CELL + 1; a = Math.max(0, Math.min(GRID - 1.001, a)); c = Math.max(0, Math.min(GRID - 1.001, c)); const i = a | 0, j = c | 0, f = a - i, g = c - j, q = j * GRID + i; return f + g <= 1 ? hy[q] + (hy[q + 1] - hy[q]) * f + (hy[q + GRID] - hy[q]) * g : hy[q + GRID + 1] + (hy[q + GRID] - hy[q + GRID + 1]) * (1 - f) + (hy[q + 1] - hy[q + GRID + 1]) * (1 - g) }
    // ---------- raised kerbs: contour of d = 0
    if (hi && b && b.walk.length) {
      const p = [], n = [], sp = 2, S = (x, z) => { const a = Math.max(0, Math.min(N - 1.001, ix(x))), c = Math.max(0, Math.min(N - 1.001, iz(z))), i = a | 0, j = c | 0, f = a - i, g = c - j, o = j * N + i; return (d[o] * (1 - f) + d[o + 1] * f) * (1 - g) + (d[o + N] * (1 - f) + d[o + N + 1] * f) * g }
      const P = [], ROW = [[-.012, -.08], [0, .088], [.028, .112], [.165, .112], [.18, .1], [1.75, -.035]]
      const grad = q => { const e = .3; let gx = S(q[0] + e, q[1]) - S(q[0] - e, q[1]), gz = S(q[0], q[1] + e) - S(q[0], q[1] - e); const l = Math.hypot(gx, gz) || 1; return [gx / l, gz / l] }
      const emit = (a, c) => {
        let ga = grad(a), gc = grad(c); const m = [(a[0] + c[0]) / 2 + ga[0] * .7, (a[1] + c[1]) / 2 + ga[1] * .7], o = Math.round(cl(iz(m[1]))) * N + Math.round(cl(ix(m[0])))
        if (nk[o] || pv[o] > -.35 || gs[o] < 0 || S(m[0], m[1]) < .35 || ga[0] * gc[0] + ga[1] * gc[1] < .2) return
        if ((c[1] - a[1]) * ga[0] - (c[0] - a[0]) * ga[1] < 0) { [a, c] = [c, a];[ga, gc] = [gc, ga] }
        for (let r = 0; r + 1 < ROW.length; r++) {
          const [e0, y0] = ROW[r], [e1, y1] = ROW[r + 1], V = (q, g, e, y) => { const x = q[0] + g[0] * e, z = q[1] + g[1] * e; return [x, Y(x, z) + y, z] }
          const k = r === 0 ? -1 : r === 1 ? -.7 : 0, ny = r === 0 ? .08 : r === 1 ? .7 : 1, v = [V(a, ga, e0, y0), V(c, gc, e0, y0), V(a, ga, e1, y1), V(c, gc, e1, y1)], g = [ga, gc, ga, gc]
          for (const q of [0, 1, 2, 1, 3, 2]) { p.push(v[q][0], v[q][1], v[q][2]); n.push(g[q][0] * k, ny, g[q][1] * k) }
        }
      }
      const c0 = Math.floor(PAD / h), c1 = Math.ceil((PAD + TILE) / h)
      for (let j = c0; j < c1 && j + sp < N; j += sp) for (let i = c0; i < c1 && i + sp < N; i += sp) {
        const v0 = d[j * N + i], v1 = d[j * N + i + sp], v2 = d[(j + sp) * N + i + sp], v3 = d[(j + sp) * N + i]; if ((v0 < 0) === (v1 < 0) && (v1 < 0) === (v2 < 0) && (v2 < 0) === (v3 < 0)) continue
        const xa = X0 + i * h, za = Z0 + j * h, w = sp * h; P.length = 0
        if ((v0 < 0) !== (v1 < 0)) P.push([xa + w * v0 / (v0 - v1), za]); if ((v1 < 0) !== (v2 < 0)) P.push([xa + w, za + w * v1 / (v1 - v2)])
        if ((v2 < 0) !== (v3 < 0)) P.push([xa + w * v3 / (v3 - v2), za + w]); if ((v3 < 0) !== (v0 < 0)) P.push([xa, za + w * v0 / (v0 - v3)])
        for (let q = 0; q + 1 < P.length; q += 2) emit(P[q], P[q + 1])
      }
      if (p.length) out.kerb = { p: new Float32Array(p), n: new Float32Array(n) }
    }
    // ---------- decals
    if (b && b.dec.length) {
      const p = [], n = [], L = [], K = [], I = []; const L0 = b.dec.filter(q => hi || q.far).sort((a, c) => (a.t === 3 ? 0 : 1) - (c.t === 3 ? 0 : 1))
      for (const q of L0) {
        const nx = Math.max(1, Math.ceil(q.hw / .9)), nz = Math.max(1, Math.ceil(q.hl / .9)), o = p.length / 3, m = q.t === 3 ? .06 : q.t === 0 ? .03 : 0, W = q.hw + m, E = q.hl + m
        for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
          const lx = -W + 2 * W * i / nx, lz = -E + 2 * E * j / nz, x = q.x - q.dz * lx + q.dx * lz, z = q.z + q.dx * lx + q.dz * lz
          p.push(x, Y(x, z) + (q.t === 3 ? .003 : .006), z); n.push((Y(x - 1, z) - Y(x + 1, z)) / 2, 1, (Y(x, z - 1) - Y(x, z + 1)) / 2); L.push(lx, lz, q.hw, q.hl); K.push(q.t, q.seed, q.cell, 0)
          if (i < nx && j < nz) { const a = o + j * (nx + 1) + i; I.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1) }
        }
      }
      if (I.length) out.dec = { p: new Float32Array(p), n: new Float32Array(n), l: new Float32Array(L), k: new Float32Array(K), i: new Uint32Array(I) }
    }
    // ---------- guard rails etc.
    if (job.furn && b && b.rail.length) {
      const p = [], n = [], c = [], tri = (a, q, e, no, co) => { for (const v of [a, q, e]) { p.push(...v); n.push(...no); c.push(...co) } }, quad = (a, q, e, f, no, co) => { tri(a, q, e, no, co); tri(a, e, f, no, co) }
      const box = (x, z, dx, dz, w, l, y0, y1, co) => { const X = (a, s, y) => [x - dz * a + dx * s, y, z + dx * a + dz * s], v = [[-w, -l], [w, -l], [w, l], [-w, l]], N0 = [[-dx, 0, -dz], [-dz, 0, dx], [dx, 0, dz], [dz, 0, -dx]]; for (let i = 0; i < 4; i++) { const a = v[i], q = v[(i + 1) % 4]; quad(X(a[0], a[1], y0), X(q[0], q[1], y0), X(q[0], q[1], y1), X(a[0], a[1], y1), N0[i], co) } quad(X(-w, -l, y1), X(w, -l, y1), X(w, l, y1), X(-w, l, y1), [0, 1, 0], co) }
      const PR = [[0, .44], [.07, .5], [.07, .55], [0, .6], [.07, .65], [.07, .7], [0, .76]], ST = [.52, .54, .55], WH = [.82, .82, .8], BK = [.02, .02, .022], BL = [.01, .07, .3], RD = [.75, .04, .02]
      for (const q of b.rail) {
        if (q.t === 0) {
          const [ax, az] = q.a, [bx, bz] = q.b, l = Math.hypot(bx - ax, bz - az) || 1, dx = (bx - ax) / l, dz = (bz - az) / l, ox = dz * q.side, oz = -dx * q.side, ya = Y(ax, az), yb = Y(bx, bz)
          for (let i = 0; i + 1 < PR.length; i++) { const [e0, y0] = PR[i], [e1, y1] = PR[i + 1], dr = v => q.e0 && v === 0 || q.e1 && v === 1 ? .62 : 0, no = [ox * (y1 - y0) * 14, -(e1 - e0) * 10, oz * (y1 - y0) * 14], k = Math.hypot(...no) || 1; quad([ax + ox * e0, ya + y0 - dr(0), az + oz * e0], [bx + ox * e0, yb + y0 - dr(1), bz + oz * e0], [bx + ox * e1, yb + y1 - dr(1), bz + oz * e1], [ax + ox * e1, ya + y1 - dr(0), az + oz * e1], no.map(v => v / k), ST) }
          if (!q.e0) box(ax - ox * .09, az - oz * .09, dx, dz, .05, .06, ya - .2, ya + .74, ST); box(ax + ox * .075, az + oz * .075, dx, dz, .012, .05, ya + .575, ya + .625, q.side > 0 ? RD : WH)
        } else if (q.t === 1) { const y = Y(q.a[0], q.a[1]); box(q.a[0], q.a[1], q.dx, q.dz, .06, .04, y - .1, y + .72, WH); box(q.a[0], q.a[1], q.dx, q.dz, .061, .041, y + .72, y + .9, BK); box(q.a[0], q.a[1], q.dx, q.dz, .035, .046, y + .76, y + .87, q.side > 0 ? RD : WH); box(q.a[0], q.a[1], q.dx, q.dz, .06, .04, y + .9, y + 1, WH) }
        else { const y = Y(q.a[0], q.a[1]); box(q.a[0], q.a[1], q.dx, q.dz, .035, .035, y - .1, y + 2.3, ST); box(q.a[0], q.a[1], q.dx, q.dz, .36, .02, y + 1.45, y + 2.3, WH); box(q.a[0], q.a[1], q.dx, q.dz, .325, .026, y + 1.49, y + 2.26, BL); box(q.a[0], q.a[1], q.dx, q.dz, .2, .031, y + 1.6, y + 1.85, WH); box(q.a[0], q.a[1], q.dx, q.dz, .13, .031, y + 1.97, y + 2.15, WH) }
      }
      out.furn = { p: new Float32Array(p), n: new Float32Array(n), c: new Float32Array(c) }
    }
    return out
  }
  return { paint, town, rails, stats: () => ({ tiles: bucket.size, rails: rails.length }) }
}
