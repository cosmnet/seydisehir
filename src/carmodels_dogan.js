// Procedural Tofas Dogan SLX, lowered on 15-inch multi-spokes. Ground frame: +Z forward, +Y up, +X left, y=0 ground, z=0 near mid-wheelbase.
import * as THREE from 'three'
import { Geo } from './carmodels_mat.js'

export const DOGAN = { name: 'Doğan SLX', length: 4.25, width: 1.64, height: 1.375, radius: .295, wheelWidth: .2, mass: 980, cg: .47, zF: 2.13, zR: -2.12, camber: .035,
  hubF: [.70, .295, 1.30], hubR: [.70, .295, -1.16], eye: [.34, 1.115, -.12], hood: [.0, 1.02, .75], head: [[.50, .655, 2.08], [-.50, .655, 2.08]], tail: [[.56, .72, -2.07], [-.56, .72, -2.07]], exhaust: [[.46, .235, -2.16], [.38, .235, -2.16]] }

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const poly = (pts, r) => { const n = pts.length, L = x => { let i = 0; while (i < n - 2 && x > pts[i + 1][0]) i++; const a = pts[i], b = pts[i + 1]; return a[1] + (b[1] - a[1]) * clamp((x - a[0]) / (b[0] - a[0]), i ? -9 : -9, 9) }; return r ? x => (L(x - r) + 2 * L(x - r / 2) + 2 * L(x) + 2 * L(x + r / 2) + L(x + r)) / 8 : L }

export function buildDogan(M, K) {
  const { box, at, lin, LAMP } = K
  const paint = new Geo(), trim = new Geo(), glass = new Geo(), lamp = new Geo(), inner = new Geo(), plate = new Geo(), dash = new Geo()
  const PA = [1, 1, 1, 0, 0, 0], GAP = [1, 1, 1, 0, 0, 1]
  const CH = [.86, .87, .88, .07, 1], BLK = [.018, .018, .019, .52, 0], RUB = [.010, .010, .011, .8, 0], GLO = [.006, .006, .007, .1, 0], DRK = [.004, .004, .004, .95, 0], BUMP = [.030, .031, .033, .58, 0], STL = [.35, .35, .36, .35, 1]
  const VIN = [.060, .062, .070, .62, 0], FAB = [.11, .118, .14, .95, 0], FAB2 = [.060, .063, .075, .9, 0], DSH = [.040, .041, .045, .62, 0]
  const both = f => { f(1); f(-1) }
  // ------------------------------------------------ lower body
  const L2 = 2.04, W = .805, RA = .324, hubs = [DOGAN.hubF[2], DOGAN.hubR[2]], RH = .30, SILL = .185
  const el = u => u <= 0 ? 0 : 1 - Math.sqrt(Math.max(0, 1 - Math.min(1, u) ** 2))
  const hw = z => W - .022 * Math.abs(z / L2) ** 2.4 - .055 * el((z - (L2 - .085)) / .085) - .055 * el((-z - (L2 - .085)) / .085)
  const yt = poly([[-2.3, .885], [-1.98, .905], [-1.42, .925], [-.6, .905], [.78, .888], [1.15, .876], [1.92, .815], [2.3, .775]], .09)
  const side = poly([[.1, .062], [.20, .040], [.30, .014], [.44, .003], [.55, 0], [.655, .001], [.685, .0095], [.71, .0115], [.78, .017], [.86, .031], [.95, .045]], .016)
  const flare = (z, y) => { let f = 0; for (const h of hubs) { const d = Math.hypot(z - h, y - RH); f = Math.max(f, sm(RA + .10, RA + .012, d) * .016) } return f }
  const X = (z, y) => hw(z) - side(y) + flare(z, y), ysh = z => yt(z) - .040, RZ = .052, CR = .020
  const yb = z => { let y = SILL + .05 * sm(1.72, 2.02, Math.abs(z)); for (const h of hubs) { const d = Math.abs(z - h); if (d < RA) y = Math.max(y, RH + Math.sqrt(RA * RA - d * d)) } return y }
  const NS = 22, NC = 7, NT = 9, rows = []; for (let j = 0; j <= NS; j++) rows.push(['s', j / NS]); for (let j = 1; j <= NC; j++) rows.push(['c', j / NC])
  rows.push(['t', .012], ['g', .020], ['g', .027], ['t', .035]); for (let j = 1; j <= NT; j++) rows.push(['t', .035 + .965 * j / NT])
  const P = (z, r) => {
    const y1 = ysh(z), xs = X(z, y1)
    if (r[0] === 's') { const y = lerp(yb(z), y1, r[1]); return [X(z, y), y, z] }
    if (r[0] === 'c') { const a = r[1] * Math.PI / 2; return [xs - RZ * (1 - Math.cos(a)), y1 + .040 * Math.sin(a) - CR * Math.sin(a), z] }
    const t = r[1], x = (xs - RZ) * (1 - t), press = z > .8 ? .010 * sm(.62, .56, x) * sm(.8, 1.0, z) * sm(1.95, 1.8, z) : 0 // bonnet power bulge
    return [x, yt(z) - CR + CR * (1 - (1 - t) ** 2.2) + press, z]
  }
  const NRM = (z, r) => { const e = 2e-3, a = P(Math.min(L2, z + e), r), b = P(Math.max(-L2, z - e), r); let c, d; if (r[0] === 's') { const y1 = ysh(z), y0 = yb(z), h = Math.max(.02, y1 - y0), q = .004 / h; const y = lerp(y0, y1, r[1]); c = [X(z, y + .004), y + .004, z]; d = [X(z, y - .004), y - .004, z]; const g = [X(Math.min(L2, z + e), y), y, z + e], k = [X(Math.max(-L2, z - e), y), y, z - e]; a.splice(0, 3, ...g); b.splice(0, 3, ...k) } else { const f = q => r[0] === 'c' ? P(z, ['c', clamp(r[1] + q, 0, 1)]) : P(z, ['t', clamp(r[1] + q, 0, 1)]); c = f(.02); d = f(-.02) }
    const ax = a[0] - b[0], ay = a[1] - b[1], az = a[2] - b[2], bx = c[0] - d[0], by = c[1] - d[1], bz = c[2] - d[2]; let n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx]; const l = Math.hypot(...n) || 1; if (n[0] * (r[0] === 's' ? 1 : .2) + n[1] * (r[0] === 's' ? 0 : 1) < 0) n = n.map(v => -v); return n.map(v => v / l) }
  // stations: regular + dense at arches, ends, and 4-ring grooves at shut lines
  let Z = []; for (let i = 0; i <= 84; i++) Z.push([lerp(-L2, L2, i / 84), 0])
  for (const h of hubs) { Z = Z.filter(z => Math.abs(z[0] - h) > RA + .012); for (let i = 0; i <= 30; i++) Z.push([h - Math.cos(i / 30 * Math.PI) * (RA - 4e-4), 0]); Z.push([h - RA - 4e-4, 0], [h + RA + 4e-4, 0]) }
  for (let i = 1; i < 9; i++) { const u = L2 - .085 * (1 - Math.sin(i / 9 * Math.PI / 2)); Z.push([u, 0], [-u, 0]) }
  const DOORS = [.735, -.165, -.80], LIDS = [.80, 1.985, -1.455]
  for (const [arr, k] of [[DOORS, 1], [LIDS, 2]]) for (const z of arr) { Z = Z.filter(q => q[1] || Math.abs(q[0] - z) > .012); Z.push([z - .0052, 0], [z - .0026, k], [z + .0026, k], [z + .0052, 0]) }
  Z.sort((a, b) => a[0] - b[0]); Z = Z.filter((z, i) => !i || z[0] - Z[i - 1][0] > 3e-4 || z[1])
  const cut = (z, x) => z > -1.40 && z < .765 && x < .70 // cabin opening
  both(s => {
    const id = Z.map(([z, k]) => rows.map((r, j) => {
      const p = P(z, r), n = NRM(z, r); let g = 0; if (k === 1 && j <= NS + 3) g = 1; if (k === 2 && j > NS + 3) g = 1; if (r[0] === 'g' && ((z > .8 && z < 1.985) || z < -1.455)) g = 1
      if (g) { p[0] -= n[0] * .009; p[1] -= n[1] * .009; p[2] -= n[2] * .009 } return paint.v([p[0] * s, p[1], p[2]], [n[0] * s, n[1], n[2]], g ? GAP : PA)
    }))
    for (let i = 0; i < Z.length - 1; i++) for (let j = 0; j < rows.length - 1; j++) { const zm = (Z[i][0] + Z[i + 1][0]) / 2; if (j >= NS + NC && cut(zm, P(zm, rows[j + 1])[0])) continue; paint.tri(id[i][j], id[i + 1][j], id[i + 1][j + 1]); paint.tri(id[i][j], id[i + 1][j + 1], id[i][j + 1]) }
    // door lower shut line, sill plastic, rub strip with chrome insert, drip crease
    const run = (z0, z1, y, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const z = lerp(z0, z1, i / n); return [z, y] })
    for (const [a, b] of [[-.80, .735]]) paint.surf(40, 1, (u, v) => { const z = lerp(a, b, u), y = .238 + (v - .5) * .006; return [(X(z, y) + .0006) * s, y, z] }, [s, 0, 0], GAP)
    trim.sweep(run(hubs[1] + RA + .035, hubs[0] - RA - .035, 0).map(([z]) => [(X(z, .20) + .004) * s, .195, z]), .03, .075, BUMP, { r: .45 })
    for (const [a, b] of [[hubs[1] + RA + .02, -.175], [-.155, .725], [.745, hubs[0] - RA - .02], [hubs[0] + RA + .02, 1.70], [-1.70, hubs[1] - RA - .02]]) { trim.sweep(run(a, b, 0, 14).map(([z]) => [(X(z, .505) + .008) * s, .505, z]), .022, .052, BUMP, { r: .5 }); trim.sweep(run(a + .004, b - .004, 0, 14).map(([z]) => [(X(z, .505) + .0195) * s, .505, z]), .005, .012, CH, { r: .6 }) }
    // rolled arch lips + wells
    for (const h of hubs) {
      const arc = Array.from({ length: 33 }, (_, i) => { const a = lerp(-.19, Math.PI + .19, i / 32), z = h - Math.cos(a) * (RA + .001), y = Math.max(.2, RH + Math.sin(a) * (RA + .001)); return [(X(z, Math.min(y, ysh(z))) + .001) * s, y, z] })
      paint.sweep(arc, .016, .012, PA, { up: [s, 0, 0], r: .8 })
      trim.surf(26, 1, (u, v) => { const a = lerp(-.25, Math.PI + .25, u), z = h - Math.cos(a) * (RA + .004); return [(X(h, .5) - .002 - v * .36) * s, RH + Math.sin(a) * (RA + .004), z] }, p => [0, RH - p[1], h - p[2]], DRK)
      trim.surf(2, 2, (u, v) => [(X(h, .5) - .36) * s, lerp(.12, RH + RA, v), h + lerp(-RA, RA, u)], [s, 0, 0], DRK)
    }
    // handles: recessed cup + chrome flap, key barrel; mirrors; side repeater; fuel flap
    for (const z of [-.04, -.69]) { const y = .765, x = X(z, y); trim.surf(8, 4, (u, v) => [(x + .001 - .014 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI)) * s, y + (v - .5) * .046, z + (u - .5) * .15], [s, 0, 0], BLK); trim.add(box(.016, .02, .115, .006), at((x + .012) * s, y + .006, z), CH) }
    trim.add(new THREE.CylinderGeometry(.009, .009, .006, 14).rotateZ(Math.PI / 2), at((X(.05, .74) + .003) * s, .735, .045), CH)
    lamp.add(box(.012, .026, .058, .005), at((X(.86, .66) + .005) * s, .655, .86), [.55, .16, .02, .15, 0, s > 0 ? LAMP.IL : LAMP.IR])
    { const mx = .80 * s, my = .955, mz = .565; trim.add(box(.155, .115, .085, .03), at(mx + .05 * s, my, mz, 0, .12 * s, 0), GLO); trim.surf(10, 8, (u, v) => { const a = (u - .5) * 2, b = (v - .5) * 2; return [mx + .05 * s + a * .066, my + b * .046, mz - .0435 - .006 * (1 - a * a * .6 - b * b * .4) + a * .009 * s] }, [0, 0, -1], [.92, .93, .94, .01, 1]); trim.sweep([[mx - .06 * s, .91, mz + .01], [mx + .01 * s, .93, mz + .005]], .045, .03, GLO, { up: [0, 0, 1] }) }
  })
  // end panels
  for (const f of [1, -1]) paint.surf(28, 16, (u, v) => { const z0 = f * L2, y = lerp(yb(z0), yt(z0) - CR * .4, v), x = (X(z0, Math.min(y, ysh(z0))) - (y > ysh(z0) ? RZ * sm(ysh(z0), yt(z0) - CR * .4, y) : 0)); return [lerp(-x, x, u), y, z0 + f * .012 * (1 - (2 * u - 1) ** 2)] }, [0, 0, f], PA)
  inner.add(new THREE.BoxGeometry(1.36, .05, 3.6), at(0, .2, 0), DRK)
  // ------------------------------------------------ greenhouse
  const YB = .884, YR = 1.318, xSide = y => { const t = (y - YB) / (YR - YB); return lerp(.742, .580, t) + .016 * Math.sin(clamp(t, 0, 1) * Math.PI) }
  const zA = y => { const t = (y - YB) / (YR - YB); return lerp(.735, .175, t) + .018 * Math.sin(t * Math.PI) }, zC = y => { const t = (y - YB) / (YR - YB); return lerp(-1.375, -.955, t) - .012 * Math.sin(t * Math.PI) }
  // side frame with window holes
  const quad = (a, r = .028) => { const n = a.length, o = []; a.forEach((p, i) => { const q = a[(i + n - 1) % n], w = a[(i + 1) % n], d0 = Math.hypot(q[0] - p[0], q[1] - p[1]), d1 = Math.hypot(w[0] - p[0], w[1] - p[1]), k0 = Math.min(r / d0, .4), k1 = Math.min(r / d1, .4), A = [lerp(p[0], q[0], k0), lerp(p[1], q[1], k0)], B = [lerp(p[0], w[0], k1), lerp(p[1], w[1], k1)]; for (let t = 0; t <= 5; t++) { const s = t / 5; o.push([(1 - s) ** 2 * A[0] + 2 * s * (1 - s) * p[0] + s * s * B[0], (1 - s) ** 2 * A[1] + 2 * s * (1 - s) * p[1] + s * s * B[1]]) } }); return o }
  const y0 = .912, y1 = 1.282, zf = y => zA(y) - .052, holes = [quad([[-.118, y0], [zf(y0) - .02, y0], [zf(y1), y1], [-.118, y1]]), quad([[-.905, y0], [-.205, y0], [-.205, y1], [-.835, y1]]), quad([[-1.165, y0 + .012], [-.965, y0 + .008], [-.898, y1 - .008], [-.955, y1 - .012]], .02)]
  const outl = []; for (let i = 0; i <= 14; i++) { const y = lerp(YB, YR, i / 14); outl.push([zA(y), y]) } for (let i = 14; i >= 0; i--) { const y = lerp(YB, YR, i / 14); outl.push([zC(y), y]) }
  const sh = new THREE.Shape(outl.map(p => new THREE.Vector2(...p))); for (const h of holes) sh.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(...p)).reverse()))
  const sg = new THREE.ShapeGeometry(sh), sp = sg.attributes.position, si = sg.index
  both(s => {
    const id = []; for (let i = 0; i < sp.count; i++) { const z = sp.getX(i), y = sp.getY(i), nx = .94, ny = .34; id.push(paint.v([xSide(y) * s, y, z], [nx * s, ny, 0], PA)) } for (let i = 0; i < si.count; i += 3) paint.tri(id[si.getX(i)], id[si.getX(i + 1)], id[si.getX(i + 2)])
    holes.forEach((h, k) => {
      const n = h.length, c = h.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]), ring = (d, off) => h.map(p => { const l = Math.hypot(p[0] - c[0], p[1] - c[1]), q = [p[0] + (p[0] - c[0]) / l * d, p[1] + (p[1] - c[1]) / l * d]; return [(xSide(q[1]) + off) * s, q[1], q[0]] })
      trim.sweep(ring(.004, .001), .014, .011, k < 2 ? CH : BLK, { closed: true, up: [s, .3, 0], r: .7 }); trim.sweep(ring(-.006, -.009), .016, .02, RUB, { closed: true, up: [s, .3, 0], r: .6 })
      const gi = h.map(p => glass.v([(xSide(p[1]) - .011) * s, p[1], p[0]], [.94 * s, .34, 0], [.72, 0, 0, 0, 0])), gc = glass.v([(xSide(c[1]) - .009) * s, c[1], c[0]], [.94 * s, .34, 0], [.72, 0, 0, 0, 0]); for (let i = 0; i < n; i++) glass.tri(gc, gi[i], gi[(i + 1) % n])
    })
    // drip rail over A-pillar, roof edge, C-pillar
    const rail = []; for (let i = 0; i <= 12; i++) { const y = lerp(YB + .02, YR, i / 12); rail.push([(xSide(y) + .004) * s, y + .004, zA(y) + .004]) } for (let i = 1; i < 12; i++) rail.push([(xSide(YR) + .004) * s, YR + .006, lerp(zA(YR), zC(YR), i / 12)]); for (let i = 12; i >= 0; i--) { const y = lerp(YB + .02, YR, i / 12); rail.push([(xSide(y) + .004) * s, y + .004, zC(y) - .004]) }
    trim.sweep(rail, .012, .012, CH, { up: [s, .2, 0], r: .7 })
    trim.sweep([[.735, .892, .70], [.752, .892, 0], [.748, .892, -1.33]].map(p => [p[0] * s, p[1], p[2]]), .02, .012, BLK) // waist seal
    for (let i = 0; i < 6; i++) trim.add(box(.006, .008, .09, .002), at((xSide(.95 + i * .02) + .001) * s, .955 + i * .021, -1.245 + i * .021), BLK) // cabin vents
  })
  // screens: full-width surface, classified into pillar paint and glass
  const scr = (zE, f, bow, tint) => {
    const F = (u, v, off = 0) => { const y = lerp(YB, YR, v), xe = xSide(y), x = lerp(-xe, xe, u), k = 1 - (x / xe) ** 2; return [x, y + .012 * k * v + off * .75, zE(y) + f * (bow * k * (1 - .45 * v) + off * .65)] }
    const u0 = .052, v0 = .06, v1 = .95, B = (u, v) => [lerp(u0, 1 - u0, u), lerp(v0, v1, v)]
    paint.surf(2, 14, (u, v) => F(u * u0, v), [0, .6, f], PA); paint.surf(2, 14, (u, v) => F(1 - u * u0, v), [0, .6, f], PA); paint.surf(24, 2, (u, v) => F(lerp(u0, 1 - u0, u), v * v0), [0, .6, f], PA); paint.surf(24, 2, (u, v) => F(lerp(u0, 1 - u0, u), lerp(v1, 1, v)), [0, .6, f], PA)
    glass.surf(24, 12, (u, v) => F(...B(u, v), -.006), [0, .6, f], [tint, 0, 0, 0, 0])
    const ring = []; const n = 20; for (let i = 0; i < n; i++) ring.push(F(...B(i / n, 0), .002)); for (let i = 0; i < 12; i++) ring.push(F(...B(1, i / 12), .002)); for (let i = 0; i < n; i++) ring.push(F(...B(1 - i / n, 1), .002)); for (let i = 0; i < 12; i++) ring.push(F(...B(0, 1 - i / 12), .002))
    trim.sweep(ring, .026, .014, RUB, { closed: true, up: [0, .75, f * .66], r: .6 }); const r2 = ring.map(p => [p[0], p[1] + .006, p[2] + f * .0055]); trim.sweep(r2, .007, .007, CH, { closed: true, up: [0, .75, f * .66], r: .9 })
    return (u, v, o) => F(...B(u, v), o)
  }
  const WF = scr(zA, 1, .075, .30); const RF = scr(zC, -1, .055, .72)
  for (let i = 0; i < 9; i++) trim.sweep(Array.from({ length: 9 }, (_, k) => RF(.05 + .9 * k / 8, .14 + i * .085, -.0045)), .0025, .0015, [.12, .05, .02, .6, 0], { up: [0, .7, -.7] }) // heated rear screen
  for (const [a, b] of [[.13, .50], [.50, .87]]) { trim.sweep(Array.from({ length: 10 }, (_, k) => WF(lerp(a, b, k / 9), .035 + .02 * Math.sin(k / 9 * 3), .013)), .012, .012, BLK, { up: [0, .7, .7] }); trim.sweep([WF((a + b) / 2 - .05, .04, .02), WF((a + b) / 2 - .11, -.09, .012)], .016, .012, BLK, { up: [0, .7, .7] }) }
  // roof with crown, pressed ribs
  const roof = (u, v) => { const xe = xSide(YR), x = lerp(-xe, xe, u), k = 1 - (x / xe) ** 2, k3 = 1 - Math.abs(x / xe) ** 3.5, zf_ = zA(YR) + .075 * .55 * k, zr = zC(YR) - .055 * .55 * k, z = lerp(zr, zf_, v), c = Math.sin(clamp(v, 0, 1) * Math.PI) ** .7; return [x, YR + .012 * k + .030 * c * k3 + .003 * c * Math.max(0, Math.cos(x * 34)) ** 6 * sm(.5, .4, Math.abs(x)), z] }
  paint.surf(48, 30, roof, [0, 1, 0], PA)
  inner.surf(8, 8, (u, v) => { const p = roof(.02 + u * .96, v); return [p[0], p[1] - .02, p[2]] }, [0, -1, 0], [.16, .15, .135, .95, 0])
  trim.sweep([[.30, 1.355, .02], [.30, 1.40, -.05], [.305, 1.72, -.42]], .0045, .0045, [.02, .02, .02, .4, .5], { up: [1, 0, 0], r: 1 }); trim.add(new THREE.CylinderGeometry(.013, .017, .02, 14), at(.30, 1.362, .02), BLK)
  // cowl vents
  for (let i = 0; i < 16; i++) trim.add(box(.045, .004, .012, .002), at(-.45 + i * .06, yt(.86) + .001 + .010, .855), BLK)
  // ------------------------------------------------ front end
  const ZF = L2 + .006
  trim.add(box(1.50, .245, .05, .018), at(0, .660, ZF), BLK)
  for (let i = 0; i < 9; i++) trim.add(box(.70, .009, .030, .003), at(0, .575 + i * .0205, ZF + .024, .25), i % 2 ? BUMP : [.05, .052, .055, .42, 0])
  for (let i = -3; i <= 3; i++) trim.add(box(.006, .18, .018, .002), at(i * .105, .657, ZF + .02), BLK)
  trim.sweep([[-.36, .558, ZF + .034], [.36, .558, ZF + .034], [.36, .757, ZF + .034], [-.36, .757, ZF + .034]], .010, .010, CH, { closed: true, up: [0, 0, 1], r: .6 })
  trim.add(new THREE.CylinderGeometry(.036, .036, .012, 28).rotateX(Math.PI / 2), at(0, .66, ZF + .042), CH); trim.add(new THREE.CylinderGeometry(.029, .029, .014, 28).rotateX(Math.PI / 2), at(0, .66, ZF + .043), [.25, .008, .012, .15, .2])
  trim.sweep([[-.75, .785, ZF + .022], [.75, .785, ZF + .022]], .014, .012, CH, { r: .6 })
  both(s => {
    const cx = .50 * s, w = .255, h = .165, cy = .660, rect = (dx, dy, z) => [[cx - dx, cy - dy, z], [cx + dx, cy - dy, z], [cx + dx, cy + dy, z], [cx - dx, cy + dy, z]]
    trim.sweep(rect(w / 2 + .004, h / 2 + .004, ZF + .034), .014, .016, CH, { closed: true, up: [0, 0, 1], r: .5 })
    // reflector bowl behind a bulged fluted lens
    lamp.surf(26, 18, (u, v) => { const a = (u - .5) * 2, b = (v - .5) * 2; return [cx + a * w / 2, cy + b * h / 2, ZF + .036 + .013 * (1 - a * a) * (1 - b * b) + .0012 * Math.cos(a * 60)] }, [0, 0, 1], (u, v) => { const a = (u - .5) * 2.1, b = (v - .5) * 1.5, r = Math.hypot(a, b), k = .30 + .55 * sm(.95, .15, r) * (.7 + .3 * Math.cos(r * 26)); return [k, k * 1.02, k * 1.05, .07, .78, LAMP.HEAD] })
    lamp.surf(10, 14, (u, v) => { const a = (v - .5) * 2, x = (.645 + u * .105) * s, wr = u * u * .028; return [x, cy + a * h / 2, ZF + .033 + .006 * (1 - a * a) - wr + .0014 * Math.cos(a * 46)] }, [s * .3, 0, 1], [.62, .17, .015, .12, .15, s > 0 ? LAMP.IL : LAMP.IR])
    trim.sweep([[.640 * s, cy - h / 2 - .003, ZF + .034], [.640 * s, cy + h / 2 + .003, ZF + .034]], .006, .01, BLK, { up: [0, 0, 1] })
    lamp.add(box(.135, .062, .02, .01), at(.47 * s, .285, ZF + .085), [.72, .70, .55, .08, .6, LAMP.FOG]); trim.sweep([[.40 * s, .252, ZF + .09], [.54 * s, .252, ZF + .09], [.54 * s, .318, ZF + .09], [.40 * s, .318, ZF + .09]], .008, .012, BLK, { closed: true, up: [0, 0, 1] })
  })
  // bumpers: one-piece wraparound with rub strip
  const wrap = (f, y, out, zEnd, n = 30) => { const o = [], xW = .80 + out * .55, zE = f * (L2 + .035 + out), r = .13; o.push([xW, y, f * zEnd]); o.push([xW, y, f * (L2 - .16)]); for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; o.push([xW - r + Math.cos(a) * r, y, zE - f * r + f * Math.sin(a) * r]) } for (let i = 1; i < n; i++) { const x = lerp(xW - r, -(xW - r), i / n); o.push([x, y, zE + f * .018 * (1 - (x / xW) ** 2)]) } for (let i = 8; i >= 0; i--) { const a = i / 8 * Math.PI / 2; o.push([-(xW - r + Math.cos(a) * r), y, zE - f * r + f * Math.sin(a) * r]) } o.push([-xW, y, f * (L2 - .16)], [-xW, y, f * zEnd]); return o }
  for (const f of [1, -1]) {
    trim.sweep(wrap(f, .455, .012, 1.70), .075, .145, BUMP, { r: .32 }); trim.sweep(wrap(f, .462, .052, 1.705), .012, .036, RUB, { r: .5 }); trim.sweep(wrap(f, .462, .060, 1.71), .005, .010, CH, { r: .6 })
    trim.sweep(wrap(f, .305, -.018, 1.72), .06, .17, f > 0 ? BUMP : BLK, { r: .35 })
  }
  trim.sweep(wrap(1, .195, .03, 1.74), .11, .022, GLO, { r: .4 }) // front lip
  for (let i = 0; i < 4; i++) trim.add(box(.62, .010, .02, .003), at(0, .262 + i * .024, ZF + .077), RUB)
  // ------------------------------------------------ rear end
  const ZB = -L2 - .008
  both(s => {
    const seg = (x0, x1, c, id, ya = .640, yb_ = .795) => lamp.surf(Math.max(3, Math.round((x1 - x0) * 60)), 52, (u, v) => { const x = lerp(x0, x1, u), y = lerp(ya, yb_, v), rib = Math.abs(((v * 13) % 1) - .5) * 2, wr = x > .70 ? ((x - .70) / .09) ** 2 * .035 : 0; return [x * s, y, ZB - .030 - .0045 * rib + wr] }, [0, 0, -1], [...c, .1, 0, id])
    trim.add(box(.445, .185, .03, .012), at(.565 * s, .718, ZB - .012), BLK)
    seg(.355, .585, [.33, .004, .005], LAMP.TAIL); seg(.592, .672, [.74, .74, .74], LAMP.REV); seg(.679, .784, [.62, .16, .012], s > 0 ? LAMP.IL : LAMP.IR, .722); seg(.679, .784, [.33, .004, .005], LAMP.TAIL, .640, .716)
    trim.sweep([[.345 * s, .630, ZB - .031], [.785 * s, .630, ZB - .020], [.785 * s, .805, ZB - .020], [.345 * s, .805, ZB - .031]], .009, .012, CH, { closed: true, up: [0, 0, 1], r: .6 })
    trim.add(box(.05, .03, .02, .006), at(.2 * s, .60, ZB - .012), CH)
  })
  trim.add(box(.64, .165, .012, .006), at(0, .715, ZB - .010), [.022, .022, .024, .4, 0])
  trim.sweep([[-.62, .845, ZB - .014], [.62, .845, ZB - .014]], .02, .026, CH, { r: .5 }) // boot lip
  trim.sweep([[-.70, .905, -1.985], [-.45, .922, -2.03], [.45, .922, -2.03], [.70, .905, -1.985]], .10, .020, GLO, { r: .5 }) // small spoiler
  trim.add(new THREE.CylinderGeometry(.012, .012, .008, 16).rotateX(Math.PI / 2), at(0, .795, ZB - .02), CH)
  for (const [x, len] of [[.46, .24], [.38, .24]]) { const tip = new THREE.LatheGeometry([[.026, 0], [.033, .002], [.034, .012], [.032, len], [.029, len], [.028, .01], [.026, 0]].map(p => new THREE.Vector2(...p)), 28); trim.add(tip, at(x, .235, -2.165, Math.PI / 2), CH); trim.add(new THREE.CylinderGeometry(.026, .026, .01, 20).rotateX(Math.PI / 2), at(x, .235, -2.10), DRK) }
  // plates
  const pq = (x, y, z, ry, rx) => { trim.add(box(.532, .122, .012, .008), at(x, y, z - (ry ? -.005 : .005), rx, ry, 0), BLK); plate.add(new THREE.PlaneGeometry(.52, .112), at(x, y, z + (ry ? -.0025 : .0025), rx, ry, 0), [1, 1, 1, .35, 0]) }
  pq(0, .400, ZF + .125, 0, 0); pq(0, .700, ZB - .020, Math.PI, 0)
  // badges
  const badge = (t, w, h, x, y, z, ry) => badges.push([t, w, h, x, y, z, ry]), badges = []
  badge('DOĞAN', .20, .034, .50, .868, ZB - .006, Math.PI); badge('SLX', .105, .034, -.52, .868, ZB - .006, Math.PI)
  // ------------------------------------------------ interior
  const seat = (x, z, w) => { inner.add(box(w, .13, .50, .05), at(x, .47, z + .02, -.12), FAB); inner.add(box(w, .56, .13, .055), at(x, .76, z - .27, -.24), FAB); for (const q of [-1, 1]) { inner.add(box(.075, .15, .48, .034), at(x + q * w * .47, .49, z + .02, -.12), FAB2); inner.add(box(.075, .46, .16, .034), at(x + q * w * .47, .74, z - .24, -.24), FAB2) } inner.add(box(.25, .15, .085, .04), at(x, 1.10, z - .365, -.18), FAB2); for (const q of [-.06, .06]) inner.add(new THREE.CylinderGeometry(.006, .006, .09, 8), at(x + q, 1.02, z - .335, -.2), CH) }
  seat(.35, -.12, .43); seat(-.35, -.12, .43)
  inner.add(box(1.24, .14, .48, .05), at(0, .50, -.86, -.1), FAB); inner.add(box(1.24, .52, .13, .05), at(0, .78, -1.13, -.3), FAB); for (const x of [-.4, .4]) inner.add(box(.27, .13, .08, .035), at(x, 1.05, -1.20, -.2), FAB2)
  inner.add(box(1.36, .02, .34, .008), at(0, .90, -1.33), VIN); both(s => inner.add(new THREE.CylinderGeometry(.085, .09, .03, 24), at(.44 * s, .915, -1.31), DSH))
  inner.surf(20, 14, (u, v) => { const x = lerp(-.70, .70, u), a = v * 2.2; return [x, .80 + .098 * Math.sin(Math.min(a, 1.57)) - Math.max(0, a - 1.57) * .32, .70 - .36 * v - .06 * Math.sin(a)] }, [0, .5, -1], DSH)
  inner.add(box(1.38, .05, .34, .02), at(0, .872, .62), DSH); inner.add(box(.44, .115, .16, .03), at(.35, .925, .455, .1), DSH); inner.add(box(.27, .33, .20, .03), at(0, .67, .36, .2), DSH)
  dash.add(new THREE.PlaneGeometry(.38, .088), at(.35, .928, .3735, .1, Math.PI, 0), [.004, .004, .005, .25, 0])
  for (let i = 0; i < 3; i++) inner.add(new THREE.CylinderGeometry(.017, .019, .02, 16).rotateX(Math.PI / 2), at(-.07 + i * .07, .66, .255, .2), STL); inner.add(box(.19, .05, .012, .004), at(0, .74, .262, .2), GLO); for (const x of [-.62, -.18, .13]) inner.add(box(.10, .045, .01, .004), at(x, .845, .355), GLO)
  inner.add(box(.22, .16, 1.0, .05), at(0, .36, .05), VIN); inner.sweep([[0, .40, .16], [0, .58, .13]], .014, .014, STL, { up: [1, 0, 0], r: 1 }); inner.add(new THREE.SphereGeometry(.028, 18, 12), at(0, .60, .125), GLO); inner.sweep([[0.02, .43, -.12], [0.02, .52, -.02]], .02, .02, VIN, { up: [1, 0, 0] })
  both(s => { inner.surf(16, 6, (u, v) => { const z = lerp(-1.25, .72, u), y = lerp(.24, .885, v); return [(X(z, y) - .055) * s, y, z] }, [-s, 0, 0], VIN); for (const z of [.18, -.55]) { inner.add(box(.07, .06, .34, .025), at(.70 * s, .66, z), FAB2); inner.add(box(.02, .22, .5, .01), at(.735 * s, .55, z), FAB) } })
  inner.add(box(.21, .055, .02, .012), at(0, 1.235, .115, .1), GLO); inner.add(new THREE.PlaneGeometry(.195, .045), at(0, 1.235, .1035, -.1, Math.PI), [.6, .62, .65, .03, 1]); inner.sweep([[0, 1.262, .125], [0, 1.31, .17]], .012, .012, GLO, { up: [1, 0, 0] })
  both(s => inner.add(box(.36, .012, .13, .006), at(.33 * s, 1.292, .135, .5), [.15, .14, .13, .9, 0]))
  inner.sweep([[0, 1.215, .10], [.004, 1.15, .098]], .002, .002, [.6, .5, .1, .5, 0], { up: [1, 0, 0] }); inner.add(new THREE.OctahedronGeometry(.02), at(.004, 1.138, .098), [.02, .10, .42, .08, 0]) // nazar bead on the mirror
  // steering wheel (own frame, axis +y towards the driver)
  const st = new Geo(), tq = new THREE.TorusGeometry(.182, .0145, 14, 56).rotateX(Math.PI / 2); st.add(tq, at(0, 0, 0), [.014, .014, .015, .55, 0]); for (const a of [-.32, Math.PI + .32, Math.PI * .5]) st.sweep([[Math.cos(a) * .035, -.018, -Math.sin(a) * .035], [Math.cos(a) * .178, 0, -Math.sin(a) * .178]], .032, .012, [.06, .062, .066, .35, .6], { up: [0, 1, 0], r: .5 }); st.add(box(.105, .03, .085, .014), at(0, -.010, 0), [.016, .016, .017, .5, 0]); st.add(new THREE.CylinderGeometry(.018, .018, .006, 22), at(0, .008, 0), CH); inner.sweep([[.35, .885, .30], [.35, .80, .52]], .05, .05, GLO, { up: [1, 0, 0], r: 1 })
  const axis = new THREE.Vector3(0, .40, -.92).normalize(), qS = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis); const stg = st.build(); stg.applyQuaternion(qS)
  // ------------------------------------------------ 15-inch multi-spoke wheel (axle = local x, outer face +x)
  const R = DOGAN.radius, rimR = .203, lathe = (pts, n) => { const g = new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), n); return g.rotateZ(-Math.PI / 2) }
  const rim = new Geo(), PLS = [.80, .81, .83, .09, 1], SIL = [.50, .51, .53, .24, .95]
  rim.add(lathe([[rimR + .004, .094], [rimR + .008, .088], [rimR + .002, .080], [rimR - .010, .076], [rimR - .016, .050], [rimR - .020, .018], [rimR - .028, .010], [rimR - .032, -.06], [rimR + .002, -.088]].reverse(), 72), at(0, 0, 0), i => PLS); { const c = rim.count; for (let i = 0; i < c; i++) { const l = Math.hypot(rim.n[i * 3], rim.n[i * 3 + 1], rim.n[i * 3 + 2]); const y = rim.p[i * 3 + 1], z = rim.p[i * 3 + 2], d = (rim.n[i * 3 + 1] * y + rim.n[i * 3 + 2] * z); if (d > 0 && rim.p[i * 3] < .07 && rim.p[i * 3] > -.08) { rim.n[i * 3] *= -1; rim.n[i * 3 + 1] *= -1; rim.n[i * 3 + 2] *= -1 } } for (let i = 0; i < rim.i.length; i += 3) { const [a, b, q] = [rim.i[i], rim.i[i + 1], rim.i[i + 2]]; const e = k => [rim.p[k * 3], rim.p[k * 3 + 1], rim.p[k * 3 + 2]], A = e(a), B = e(b), C = e(q), u = B.map((v, k) => v - A[k]), v = C.map((w, k) => w - A[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (n[0] * rim.n[a * 3] + n[1] * rim.n[a * 3 + 1] + n[2] * rim.n[a * 3 + 2] < 0) { rim.i[i + 1] = q; rim.i[i + 2] = b } } }
  const NSP = 16; for (let k = 0; k < NSP; k++) for (const d of [-1, 1]) { const a0 = k / NSP * Math.PI * 2, a1 = a0 + d * Math.PI / NSP; const pt = (r, a, x) => [x, Math.sin(a) * r, Math.cos(a) * r]; rim.sweep([pt(.045, a0, .052), pt(.09, lerp(a0, a1, .2), .046), pt(.145, lerp(a0, a1, .65), .046), pt(rimR - .014, a1, .055)], .0105, .015, SIL, { up: [1, 0, 0], r: .55 }) }
  rim.add(lathe([[.060, .030], [.060, .050], [.052, .060], [.034, .064], [.030, .070], [.001, .072]].reverse(), 36), at(0, 0, 0), SIL); rim.add(new THREE.CylinderGeometry(.0275, .0275, .006, 28).rotateZ(-Math.PI / 2), at(.073, 0, 0), [.02, .06, .25, .12, .2])
  for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2; rim.add(new THREE.CylinderGeometry(.0038, .0038, .008, 6).rotateZ(-Math.PI / 2), at(.079, Math.sin(a) * (rimR - .005), Math.cos(a) * (rimR - .005)), CH) }
  for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + .4; rim.add(new THREE.CylinderGeometry(.007, .007, .014, 6).rotateZ(-Math.PI / 2), at(.058, Math.sin(a) * .043, Math.cos(a) * .043), STL) }
  const fixN = g => { for (let i = 0; i < g.i.length; i += 3) { const [a, b, q] = [g.i[i], g.i[i + 1], g.i[i + 2]]; const e = k => [g.p[k * 3], g.p[k * 3 + 1], g.p[k * 3 + 2]], A = e(a), B = e(b), C = e(q), u = B.map((v, k) => v - A[k]), v = C.map((w, k) => w - A[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (n[0] * g.n[a * 3] + n[1] * g.n[a * 3 + 1] + n[2] * g.n[a * 3 + 2] < 0) { g.i[i + 1] = q; g.i[i + 2] = b } } }
  const tyre = new Geo(), prof = [[rimR + .003, .086], [rimR + .012, .097], [rimR + .035, .104], [R - .030, .104], [R - .012, .098], [R - .003, .086], [R, .074]]
  tyre.surf(80, prof.length * 3, (u, v) => { const a = u * Math.PI * 2, f = v * (prof.length - 1), i = Math.min(prof.length - 2, Math.floor(f)), t = f - i, r = lerp(prof[i][0], prof[i + 1][0], t), x = lerp(prof[i][1], prof[i + 1][1], t); return [x, Math.sin(a) * r, Math.cos(a) * r] }, p => [.6, p[1], p[2]], [1, 1, 1, .84, 0])
  for (let i = 0; i < tyre.count; i++) { tyre.u[i * 2] = .5 - tyre.p[i * 3 + 2] / R * .5; tyre.u[i * 2 + 1] = .5 + tyre.p[i * 3 + 1] / R * .5 }
  const tread = new Geo(), RB = [.017, .017, .018, .9, 0], tp = [[.074, 0], [.050, 0], [.049, .007], [.044, .007], [.043, 0], [.016, 0], [.015, .007], [.009, .007], [.008, 0]], full = [...tp, ...tp.map(([x, d]) => [-x, d]).reverse(), [-.086, .003], [-.10, .02], [-.10, .07], [-.085, R - rimR]]
  for (let k = 0; k < full.length - 1; k++) tread.surf(80, 1, (u, v) => { const a = u * Math.PI * 2, r = R - lerp(full[k][1], full[k + 1][1], v), x = lerp(full[k][0], full[k + 1][0], v); return [x, Math.sin(a) * r, Math.cos(a) * r] }, p => [p[0] < -.08 ? -3 : 0, p[1], p[2]], RB)
  const disc = new Geo(); disc.surf(64, 5, (u, v) => { const a = u * Math.PI * 2, r = lerp(.075, .137, v); return [.004, Math.sin(a) * r, Math.cos(a) * r] }, [1, 0, 0], [.42, .42, .43, .34, 1]); disc.surf(64, 1, (u, v) => { const a = u * Math.PI * 2; return [.004 - v * .02, Math.sin(a) * .137, Math.cos(a) * .137] }, p => [0, p[1], p[2]], [.42, .42, .43, .34, 1]); disc.surf(40, 2, (u, v) => { const a = u * Math.PI * 2, r = lerp(.03, .075, v); return [.016 - v * .010, Math.sin(a) * r, Math.cos(a) * r] }, [1, 0, 0], [.10, .095, .09, .6, .6])
  const cal = new Geo(); cal.surf(16, 6, (u, v) => { const a = lerp(2.2, 3.3, u), r = lerp(.088, .148, v); return [.024 + .006 * Math.sin(v * Math.PI), Math.sin(a) * r, Math.cos(a) * r] }, [1, 0, 0], [.45, .008, .01, .3, .1]); cal.surf(16, 1, (u, v) => { const a = lerp(2.2, 3.3, u); return [.024 - v * .05, Math.sin(a) * .148, Math.cos(a) * .148] }, p => [0, p[1], p[2]], [.45, .008, .01, .3, .1])
  for (const g of [rim]) fixN(g)
  // badge + gauge textures
  const bc = document.createElement('canvas'); bc.width = 512; bc.height = 128; const b2 = bc.getContext('2d'); b2.fillStyle = '#d9dcdf'; b2.font = 'italic 900 88px Arial'; b2.textAlign = 'center'; b2.textBaseline = 'middle'; b2.fillText('DOĞAN', 256, 32 + 4, 500); b2.clearRect(0, 64, 512, 64); b2.save(); b2.beginPath(); b2.rect(0, 64, 512, 64); b2.clip(); b2.fillText('SLX', 128, 100, 250); b2.restore(); const bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace; bt.anisotropy = 8
  const bg = new Geo(); for (const [t, w, h, x, y, z, ry] of badges) { const o = bg.count, g = new THREE.PlaneGeometry(w, h); bg.add(g, at(x, y, z, 0, ry, 0), [1, 1, 1, .15, 1]); for (let i = o; i < bg.count; i++) { const u = bg.u[i * 2], v = bg.u[i * 2 + 1]; bg.u[i * 2] = t === 'SLX' ? u * .5 : u; bg.u[i * 2 + 1] = t === 'SLX' ? v * .5 : .5 + v * .5 } }
  const dc = document.createElement('canvas'); dc.width = 768; dc.height = 176; const d = dc.getContext('2d'); d.fillStyle = '#000'; d.fillRect(0, 0, 768, 176); d.textAlign = 'center'; d.textBaseline = 'middle'
  const dial = (x, r, n, mul, lab, red) => { for (let i = 0; i <= n * 2; i++) { const a = Math.PI * (.8 + 1.4 * i / (n * 2)), c = Math.cos(a), s = Math.sin(a); d.strokeStyle = i / 2 >= red ? '#ff4030' : '#e8f0ff'; d.lineWidth = i % 2 ? 2 : 4; d.beginPath(); d.moveTo(x + c * r, 92 + s * r); d.lineTo(x + c * (r - (i % 2 ? 8 : 14)), 92 + s * (r - (i % 2 ? 8 : 14))); d.stroke(); if (!(i % 2)) { d.fillStyle = '#dfe8f5'; d.font = 'bold 15px Arial'; d.fillText(String(i / 2 * mul), x + c * (r - 27), 92 + s * (r - 27)) } } d.font = '13px Arial'; d.fillText(lab, x, 128) }
  dial(250, 80, 9, 20, 'km/h', 99); dial(518, 80, 7, 1, 'x1000', 6); for (const [x, t] of [[80, 'BENZİN'], [688, 'HARARET']]) { d.strokeStyle = '#e8f0ff'; d.lineWidth = 3; d.beginPath(); d.arc(x, 104, 44, Math.PI * 1.1, Math.PI * 1.9); d.stroke(); d.fillStyle = '#dfe8f5'; d.font = '12px Arial'; d.fillText(t, x, 130); d.strokeStyle = '#ff7a20'; d.beginPath(); d.moveTo(x, 104); d.lineTo(x + 14, 66); d.stroke() }
  const lc = document.createElement('canvas'); lc.width = 768; lc.height = 176; const l2 = lc.getContext('2d'), dt = new THREE.CanvasTexture(lc); dt.colorSpace = THREE.SRGBColorSpace
  const gauge = { tex: dt, draw(car) { l2.drawImage(dc, 0, 0); l2.strokeStyle = '#ff7a20'; l2.lineWidth = 5; l2.lineCap = 'round'; for (const [x, r, f] of [[250, 68, Math.abs(car.kmh || 0) / 180], [518, 68, (car.active ? car.rpm || 900 : 0) / 7000]]) { const a = Math.PI * (.8 + 1.4 * Math.min(1.02, f)); l2.beginPath(); l2.moveTo(x - Math.cos(a) * 9, 92 - Math.sin(a) * 9); l2.lineTo(x + Math.cos(a) * r, 92 + Math.sin(a) * r); l2.stroke(); l2.fillStyle = '#222'; l2.beginPath(); l2.arc(x, 92, 7, 0, 7); l2.fill() } dt.needsUpdate = true } }
  return {
    body: [['paint', paint.build(), M.paint, 1], ['trim', trim.build(), M.trim({}), 1], ['inner', inner.build(), M.trim({ interior: true, mat: { side: THREE.DoubleSide } }), 0], ['lamp', lamp.build(), M.lamp, 0], ['plate', plate.build(), M.plate, 0],
      ['badge', bg.build(), M.trim({ key: 'badge', mat: { map: bt, transparent: true, alphaTest: .4 } }), 0], ['dash', dash.build(), M.trim({ interior: true, key: 'dash', mat: { emissive: 0xffffff, emissiveMap: dt }, uniforms: { uDash: M.uDash }, pars: 'uniform float uDash;', emis: 'totalEmissiveRadiance*=uDash*.8;' }), 0], ['glass', glass.build(), M.glass, 0]],
    gauge, steer: { geo: stg, pos: new THREE.Vector3(.35, .905, .24), axis },
    wheel: [['rim', rim.build(), M.trim({ wheel: true }), 1], ['disc', disc.build(), M.disc(null, null), 0], ['cal', cal.build(), M.trim({ wheel: true }), 0, 'fixed'], ['side', tyre.build(), M.trim({ wheel: true, mat: { map: M.tyreTex } }), 1], ['tread', tread.build(), M.trim({ wheel: true }), 0]],
    driver: K.driverGeo(.35, 1.10, -.16, false),
  }
}
