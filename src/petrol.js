// Ali Bilir Petrol (Lukoil) – hero starting scene, small park to the south, Yapı Kredi ground floor
import * as THREE from 'three'
import { makeKit } from './petrol_kit.js'

const RED = '#d2121e', WHITE = '#f6f3ec', NAVY = '#0b2a63', DARK = '#23262a', GREY = '#8b9095', STEEL = '#c3c8cc', BLUE = '#1257a8'
const F = '"Helvetica Neue",Arial,sans-serif', FB = '"Arial Black","Helvetica Neue",Arial,sans-serif'

function fillText(g, t, x, y, px, color, font = F, weight = 'bold', align = 'center', maxW) {
  g.fillStyle = color; g.font = `${weight} ${px}px ${font}`; g.textAlign = align; g.textBaseline = 'middle'
  maxW ? g.fillText(t, x, y, maxW) : g.fillText(t, x, y)
}
function drop(g, cx, cy, r) { // droplet path, tip up
  g.beginPath(); g.moveTo(cx, cy - r * 1.65)
  g.bezierCurveTo(cx + r * .35, cy - r * .95, cx + r, cy - r * .55, cx + r, cy + r * .1)
  g.arc(cx, cy + r * .1, r, 0, Math.PI); g.bezierCurveTo(cx - r, cy - r * .55, cx - r * .35, cy - r * .95, cx, cy - r * 1.65)
}
function lukBlock(g, w, h) {
  g.fillStyle = RED; g.fillRect(-3, -3, w + 6, h + 6)
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,.10)'); gr.addColorStop(1, 'rgba(0,0,0,.10)')
  g.fillStyle = gr; g.fillRect(0, 0, w, h)
  g.fillStyle = '#fff'; drop(g, w * .5, h * .36, w * .16); g.fill()
  g.fillStyle = RED; drop(g, w * .5, h * .39, w * .075); g.fill()
  fillText(g, 'ЛУК', w / 2, h * .74, h * .34, '#fff', FB, '900', 'center', w * .86)
}
function turkFlag(g, w, h) {
  g.fillStyle = '#e30a17'; g.fillRect(-3, -3, w + 6, h + 6)
  const G = h, c = G / 2
  g.fillStyle = '#fff'; g.beginPath(); g.arc(.5 * G, c, .25 * G, 0, 7); g.fill()
  g.fillStyle = '#e30a17'; g.beginPath(); g.arc(.5625 * G, c, .2 * G, 0, 7); g.fill()
  const sx = (.5625 - .2 + 1 / 3 + .125) * G, R = .125 * G
  g.fillStyle = '#fff'; g.beginPath()
  for (let i = 0; i < 10; i++) { const a = Math.PI + i * Math.PI / 5, r = i % 2 ? R * .381966 : R; g.lineTo(sx + Math.cos(a) * r, c + Math.sin(a) * r) }
  g.fill()
}

const letterShapes = (() => {
  const S = pts => { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); s.closePath(); return s }
  const t = .25
  const U = new THREE.Shape()
  U.moveTo(0, 1); U.lineTo(0, .36); U.bezierCurveTo(0, -.12, .76, -.12, .76, .36); U.lineTo(.76, 1); U.lineTo(.76 - t, 1); U.lineTo(.76 - t, .36)
  U.bezierCurveTo(.76 - t, .14, t, .14, t, .36); U.lineTo(t, 1); U.closePath()
  const dr = (P, cx, cy, r) => { P.moveTo(cx, cy + r * 1.62); P.bezierCurveTo(cx + r * .3, cy + r * 1.05, cx + r, cy + r * .6, cx + r, cy); P.absarc(cx, cy, r, 0, -Math.PI, true); P.bezierCurveTo(cx - r, cy + r * .6, cx - r * .3, cy + r * 1.05, cx, cy + r * 1.62); return P }
  const O = dr(new THREE.Shape(), .43, .42, .43); O.holes.push(dr(new THREE.Path(), .43, .4, .19))
  return {
    L: [S([[0, 0], [.62, 0], [.62, .23], [t, .23], [t, 1], [0, 1]]), .62],
    U: [U, .76],
    K: [S([[0, 0], [t, 0], [t, .36], [.36, .48], [.56, 0], [.86, 0], [.55, .64], [.84, 1], [.53, 1], [t, .66], [t, 1], [0, 1]]), .84],
    O: [O, .86], I: [S([[0, 0], [t, 0], [t, 1], [0, 1]]), t]
  }
})()

export function create(ctx) {
  const K = makeKit(ctx), { at, box, bx, cyl, lathe, tube, extr, sign, decal, foliage, put, mats } = K
  const H = ctx.H || (() => 0), group = new THREE.Group(); group.name = 'petrol'
  const rnd = (ctx.rng || (s => () => { s = (s * 16807) % 2147483647; return s / 2147483647 }))(4501)
  const uni = ctx.uniforms || { uTime: { value: 0 }, uNight: { value: 0 } }
  const collide = o => { try { ctx.addCollider && ctx.addCollider(o) } catch { /* optional */ } }
  const rect = (x0, z0, x1, z1) => collide({ poly: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] })
  const free = (x, z, r = .5) => { try { return ctx.isFree ? ctx.isFree(x, z, r) : true } catch { return true } }
  const step = (name, fn) => { try { fn() } catch (e) { console.error('petrol ' + name, e) } }
  const word = (str, h, mat, color, depth) => { // extruded word centred on x, baseline y=0, facing +z
    const gap = .16; let w = 0; for (const c of str) w += letterShapes[c][1] + gap; w -= gap
    let x = -w / 2
    for (const c of str) {
      const [s, cw] = letterShapes[c], g = new THREE.ExtrudeGeometry(s, { depth: depth / h, bevelEnabled: true, bevelSize: .012, bevelThickness: .015, bevelSegments: 1, curveSegments: 12 })
      g.translate(x, 0, 0); g.scale(h, h, h); put(mat, g, color); x += cw + gap
    }
  }

  // ───────────────────────── canopy ─────────────────────────
  const CX = -4.6, CZ = -.6, CW = 9, CL = 17, B = H(CX, CZ), UND = 4.9
  const isl = [CX - 2.35, CX + 2.35]
  step('canopy', () => at(CX, B, CZ, 0, () => {
    const hx = CW / 2, hz = CL / 2
    bx('matte', '#d9dbd9', 0, UND + .32, 0, CW - .16, .5, CL - .16)          // deck
    bx('matte', '#3a3d40', 0, UND + .16, 0, CW - .1, .03, CL - .1)            // dark void above slats
    for (let x = -hx + .14; x < hx - .1; x += .2) bx('alu', '#e4e7e7', x, UND + .06, 0, .184, .05, CL - .12) // slat soffit
    for (const [ry, off, len] of [[0, hz, CW], [Math.PI, hz, CW], [Math.PI / 2, hx, CL], [-Math.PI / 2, hx, CL]]) at(0, UND, 0, ry, () => {
      const n = Math.round(len / 1.5), w = len / n
      for (let i = 0; i < n; i++) box('alu', WHITE, -len / 2 + (i + .5) * w, 0, off - .03, w - .012, .9, .07, .012)
      bx('matte', '#6a6e72', 0, .02, off - .055, len - .05, .86, .04)
      box('alu', '#cfd3d4', 0, .895, off - .04, len + .04, .05, .14, .012)     // drip cap
      box('rglow', RED, 0, -.035, off - .035, len + .01, .05, .085, .012)      // thin red edge line
      if (ry === Math.PI) return
      // diagonal corner chevrons
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
        const a = .34 - i * .08, x0 = (len / 2 - .06 - i * .46) * s, sh = new THREE.Shape(), k = .5 * s
        const p = [[x0, .03], [x0 - a * s, .03], [x0 - a * s - k, .87], [x0 - k, .87]]
        if (i === 0) { p[3][0] = x0; }
        p.forEach((q, j) => j ? sh.lineTo(...q) : sh.moveTo(...q)); sh.closePath()
        extr('rglow', RED, sh, .012, 0, 0, off + .006, .003)
      }
      at(0, .18, off + .02, 0, () => word('LUKOIL', .5, 'rglow', RED, .07))
    })
    // recessed LED downlights
    for (const x of [-3.4, 0, 3.4]) for (const z of [-6.6, -3.3, 0, 3.3, 6.6]) {
      box('paint', '#f6f6f4', x, UND + .035, z, .62, .035, .62, .01); bx('glow', '#ffffff', x, UND + .028, z, .5, .012, .5)
      for (const q of [-.12, 0, .12]) bx('matte', '#b9bcbc', x + q, UND + .022, z, .008, .008, .5)
    }
    // columns
    let num = 1
    for (const x of [-2.35, 2.35]) for (const z of [-4.7, 4.7]) {
      box('alu', WHITE, x, .14, z, .46, UND - .1, .46, .025)
      box('metal', STEEL, x, .14, z, .5, .28, .5, .012); box('paint', RED, x, 3.9, z, .475, .1, .475, .01)
      for (let y = 1.4; y < 4.6; y += 1.2) bx('matte', '#9da1a3', x, y, z, .464, .006, .464)
      const nn = num++
      for (const s of [-1, 1]) at(x + s * .36, 2.75, z, 0, () => {
        box('paint', RED, 0, 0, 0, .3, .3, .05, .012)
        for (const r of [0, Math.PI]) at(0, .15, 0, r, () => sign('sign', 'num' + nn, 0, 0, .027, .28, .28, 260, (g, w, h) => { g.fillStyle = RED; g.fillRect(-3, -3, w + 6, h + 6); fillText(g, nn, w / 2, h * .54, h * .82, '#fff', FB, '900') }))
      })
      // downpipe + extinguisher + no smoking plate
      cyl('metal', '#d6d9da', x - .19, .4, z + .255, .03, 4.5, .03, 10)
      collide({ x: CX + x, z: CZ + z, r: .4 })
      at(x, 1.45, z + .235, 0, () => sign('sign', 'nosmoke', .04, 0, .003, .24, .34, 420, (g, w, h) => {
        g.fillStyle = '#fff'; g.fillRect(-3, -3, w + 6, h + 6); const r = w * .36, cx = w / 2, cy = h * .37
        g.fillStyle = '#222'; g.fillRect(cx - r * .7, cy - 4, r * 1.2, 8); g.strokeStyle = RED; g.lineWidth = 9; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.moveTo(cx - r * .7, cy - r * .7); g.lineTo(cx + r * .7, cy + r * .7); g.stroke()
        fillText(g, 'SİGARA', w / 2, h * .76, h * .1, '#111'); fillText(g, 'İÇİLMEZ', w / 2, h * .88, h * .1, '#111')
      }))
    }
  }))

  // ───────────────────────── pump islands ─────────────────────────
  const dispenser = id => {
    box('matte', '#2b2e31', 0, 0, 0, 1.24, .1, .56, .02)
    box('paint', '#f3f4f2', 0, .1, 0, 1.18, .98, .5, .035)
    box('paint', '#f3f4f2', 0, 1.06, 0, 1.18, .62, .42, .035)
    box('paint', RED, -.6, .1, 0, .1, 2.02, .54, .03); box('paint', RED, .6, .1, 0, .1, 2.02, .54, .03)
    box('paint', RED, 0, 1.82, 0, 1.3, .34, .5, .04)
    box('metal', '#aeb4b8', 0, 1.67, 0, 1.12, .16, .34, .01)
    const kinds = [['Motorin', '#17191c', '#fff'], ['Kurşunsuz 95', '#0f8a45', '#fff'], ['LPG', '#1361b5', '#fff']]
    for (const r of [0, Math.PI]) at(0, 0, 0, r, () => {
      sign('lit', 'pumphead', 0, 1.99, .253, 1.1, .24, 420, (g, w, h) => { g.fillStyle = RED; g.fillRect(-3, -3, w + 6, h + 6); fillText(g, 'LUKOIL', w * .37, h * .54, h * .7, '#fff', FB, '900', 'center', w * .56); fillText(g, 'ecto', w * .82, h * .52, h * .6, '#fff', F, 'italic bold', 'center', w * .26) })
      box('matte', '#0d0f12', 0, 1.12, .2, .86, .5, .035, .012)
      sign('led', 'disp' + (id % 2), 0, 1.37, .2195, .82, .46, 520, (g, w, h) => {
        g.fillStyle = '#0a0d0f'; g.fillRect(-3, -3, w + 6, h + 6)
        const rows = id % 2 ? [['TL', '1.250,00'], ['LİTRE', '19,42'], ['TL/L', '64,36']] : [['TL', '0,00'], ['LİTRE', '0,00'], ['TL/L', '62,84']]
        rows.forEach((q, i) => { const y = h * (.18 + i * .31); g.fillStyle = '#93a58d'; g.fillRect(w * .05, y - h * .125, w * .66, h * .25); fillText(g, q[1], w * .69, y + 2, h * .25, '#10150f', '"Courier New",monospace', 'bold', 'right', w * .6); fillText(g, q[0], w * .85, y, h * .1, '#c9ced2') })
      })
      // keypad + card slot
      box('metal', '#8f969b', .33, .93, .245, .2, .15, .025, .006)
      for (let i = 0; i < 9; i++) bx('matte', '#e8e8e6', .27 + (i % 3) * .06, .945 + Math.floor(i / 3) * .042, .259, .04, .03, .008)
      sign('sign', 'qr', -.33, 1.005, .2535, .2, .15, 420, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(-3, -3, w + 6, h + 6); fillText(g, 'KONTAK KAPAT', w / 2, h * .25, h * .16, RED); fillText(g, 'TELEFON KULLANMA', w / 2, h * .52, h * .12, '#222'); fillText(g, '112 / 110', w / 2, h * .8, h * .2, '#222') })
      kinds.forEach((k, i) => {
        const x = -.36 + i * .36
        box('matte', '#1d2023', x, .5, .235, .24, .36, .05, .02)                 // holster recess
        sign('sign', 'fuel' + i, x, .395, .2535, .32, .13, 460, (g, w, h) => { g.fillStyle = k[1]; g.fillRect(-3, -3, w + 6, h + 6); fillText(g, k[0], w / 2, h * .53, h * .5, k[2], F, 'bold', 'center', w * .9) })
        // nozzle: handle, guard, spout
        at(x, .8, .3, 0, () => {
          box('paint', k[1], 0, -.12, 0, .07, .2, .07, .02); box('metal', '#9aa1a6', 0, -.16, -.01, .05, .07, .09, .01)
          tube('metal', '#c7ccd0', [[0, -.14, 0], [0, -.2, -.02], [0, -.3, -.045]], .012, 6, 6)
          tube('matte', '#16181a', [[0, .06, .02], [0, .03, .085], [0, -.08, .09], [0, -.12, .03]], .008, 8, 5)
        })
        const s = x + .1
        tube('matte', '#141517', [[s, 1.075, .2], [s + .01, 1.06, .3], [s + .04, .92, .385], [s + .045, .55, .43], [s + .01, .26, .43], [x + .05, .2, .42], [x - .02, .3, .415], [x - .04, .55, .4], [x - .005, .84, .36], [x, .87, .31]], .017, 40, 7)
        cyl('metal', '#aab0b4', s, 1.06, .225, .03, .04, .03, 10)
      })
      box('metal', '#a7adb1', 0, .13, .252, 1.02, .2, .008, .003)
    })
  }
  step('islands', () => {
    isl.forEach((ix, k) => at(ix, B, CZ, 0, () => {
      const L = 12.2, W = 1.3, sh = new THREE.Shape(), r = W / 2
      sh.moveTo(-r, -L / 2 + r); sh.absarc(0, -L / 2 + r, r, Math.PI, 0, false); sh.lineTo(r, L / 2 - r); sh.absarc(0, L / 2 - r, r, 0, Math.PI, false); sh.closePath()
      const g = new THREE.ExtrudeGeometry(sh, { depth: .2, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 2, curveSegments: 14 })
      g.rotateX(Math.PI / 2); g.translate(0, .15, 0); put('conc', g, '#c9c8c3')
      // steel/yellow nose rims
      for (const s of [-1, 1]) {
        const pts = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10; pts.push([Math.cos(a) * (r + .035), .1, s * (L / 2 - r + Math.sin(a) * (r + .035))]) }
        tube('paint', '#e6b517', pts, .035, 24, 8)
        tube('metal', '#cfd4d7', [[-.42, .1, s * 5.35], [-.42, .8, s * 5.35], [-.3, .95, s * 5.35], [.3, .95, s * 5.35], [.42, .8, s * 5.35], [.42, .1, s * 5.35]], .045, 40, 10) // hoop bollard
        cyl('paint', RED, -.42, .45, s * 5.35, .05, .14, .05, 12); cyl('paint', RED, .42, .45, s * 5.35, .05, .14, .05, 12)
      }
      for (const [i, z] of [[0, -2.1], [1, 2.1]]) at(0, .175, z, Math.PI / 2, () => dispenser(k * 2 + i))
      // extinguisher, bucket, bin
      const e = k ? 3.9 : -3.9
      cyl('paint', RED, .38, .18, e, .08, .44, .075, 18); lathe('paint', RED, .38, .62, e, [[.075, 0], [.06, .05], [.025, .08], [.02, .1]], 16); box('matte', '#17191b', .38, .71, e, .05, .06, .11, .01)
      tube('matte', '#141517', [[.38, .74, e + .04], [.38, .72, e + .13], [.38, .5, e + .12], [.38, .36, e + .1]], .012, 12, 6)
      const q = -e * .97
      lathe('paint', '#1c62b8', .36, .18, q, [[0, 0], [.1, 0], [.135, .27], [.142, .28], [.128, .27], [.12, .2], [0, .2]], 20)
      tube('metal', '#c9ced1', [[.4, .32, q], [.3, .75, q + .06], [.24, .95, q + .1]], .011, 8, 6); at(.24, .95, q + .1, .6, () => box('matte', '#1a1b1d', 0, 0, 0, .24, .035, .05, .008))
      box('metal', '#a9afb3', 0, .18, 0, .4, .78, .4, .02); box('paint', RED, 0, .96, 0, .43, .1, .43, .03); box('matte', '#0e0f10', 0, .8, .19, .26, .1, .03, .004); box('matte', '#0e0f10', 0, .8, -.19, .26, .1, .03, .004)
    }))
    isl.forEach(ix => rect(ix - .72, CZ - 6.15, ix + .72, CZ + 6.15))
  })

  // ───────────────────────── market ─────────────────────────
  step('market', () => {
    let mx = -12.95; const MW = 4.7, z0 = -4.5, z1 = 8, ML = z1 - z0
    for (let t = 0; t < 4; t++) { const hit = [-1, 1].some(s => [z0, (z0 + z1) / 2, z1].some(z => ctx.buildingAt && ctx.buildingAt(mx + s * MW / 2, z))); if (!hit) break; mx += .5 }
    const mz = (z0 + z1) / 2, y = H(mx + MW / 2, mz), FL = .32
    // local frame: +z = street front (east), x runs along the facade (local x+ = north → z-)
    at(mx + MW / 2, y, mz, Math.PI / 2, () => {
      const D = MW, W = ML, HH = 3.75
      bx('conc', '#a9a8a3', 0, -.4, -D / 2, W + .1, .4 + FL - .02, D + .1)             // plinth
      bx('goods', '#d8d6d0', 0, FL - .02, -D / 2, W - .3, .025, D - .3)               // tile floor
      for (let i = -9; i <= 9; i++) bx('matte', '#aaa8a2', i * .6, FL + .004, -D / 2, .006, .003, D - .3)
      for (let i = 1; i < 8; i++) bx('matte', '#aaa8a2', 0, FL + .004, -i * .6, W - .3, .003, .006)
      const nb = 9                                                                    // composite wall panels
      for (let i = 0; i < nb; i++) box('alu', WHITE, -W / 2 + (i + .5) * W / nb, FL, -D + .06, W / nb - .01, HH - FL, .12, .01)
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) box('alu', WHITE, s * (W / 2 - .06), FL, -(i + .5) * D / 3, .12, HH - FL, D / 3 - .01, .01)
      bx('goods', '#eceae4', 0, FL + 2.85, -D / 2, W - .3, .03, D - .3)               // ceiling
      bx('matte', '#c2c4c2', 0, HH - .05, -D / 2, W + .06, .1, D + .06)
      box('alu', '#dfe2e2', 0, HH, -D / 2, W + .2, .1, D + .2, .02)
      // red band + name board
      box('paint', RED, 0, 2.98, .06, W + .16, .82, .34, .025); box('metal', STEEL, 0, 2.93, .07, W + .18, .06, .36, .01)
      for (const s of [-1, 1]) box('paint', RED, s * (W / 2 + .03), 2.98, -D / 2, .1, .82, D, .02)
      sign('lit', 'albilir', 1.6, 3.39, .234, 7.4, .72, 190, (g, w, h) => { g.fillStyle = RED; g.fillRect(-3, -3, w + 6, h + 6); fillText(g, 'ALİ BİLİR PETROL', w / 2, h * .56, h * .74, '#fff', FB, '900', 'center', w * .97) })
      sign('lit', 'mlk', -4.3, 3.39, .234, 2.5, .6, 220, (g, w, h) => { g.fillStyle = RED; g.fillRect(-3, -3, w + 6, h + 6); fillText(g, 'LUK', w * .29, h * .56, h * .74, '#fff', FB, '900', 'center', w * .46); g.fillStyle = '#fff'; drop(g, w * .615, h * .57, h * .26); g.fill(); g.fillStyle = RED; drop(g, w * .615, h * .6, h * .11); g.fill(); fillText(g, 'IL', w * .8, h * .56, h * .74, '#fff', FB, '900') })
      // facade: glazing bays with mullions, automatic door in the middle
      const doorX = 1.1, dw = 1.9, gz = -.05
      const bay = (a, b) => {
        const n = Math.max(1, Math.round((b - a) / 1.45)), w = (b - a) / n
        for (let i = 0; i <= n; i++) box('paint', '#f4f5f4', a + i * w, FL, gz, .07, 2.64, .12, .01)
        for (const [yy, hh] of [[FL, .32], [2.2, .06], [2.9, .08]]) box('paint', '#f4f5f4', (a + b) / 2, yy, gz, b - a, hh, .11, .01)
        bx('glass', '#dfeceb', (a + b) / 2, FL + .3, gz, b - a, 2.32, .012)
      }
      bay(-W / 2 + .1, doorX - dw / 2 - .05); bay(doorX + dw / 2 + .05, W / 2 - .1)
      for (const s of [-1, 1]) {
        const c = doorX + s * dw / 4
        for (const e of [-1, 1]) box('metal', '#c9ced1', c + e * (dw / 4 - .03), FL, gz + .03, .05, 2.2, .05, .008)
        box('metal', '#c9ced1', c, FL, gz + .03, dw / 2 - .02, .1, .05, .008); box('metal', '#c9ced1', c, FL + 2.12, gz + .03, dw / 2 - .02, .08, .05, .008)
        bx('glass', '#dfeceb', c, FL + .1, gz + .03, dw / 2 - .08, 2.04, .012)
        tube('metal', '#dfe3e5', [[doorX + s * .1, FL + .8, gz + .1], [doorX + s * .1, FL + 1.35, gz + .1]], .014, 4, 8)
      }
      box('paint', '#e7e9e8', doorX, 2.56, gz + .05, dw + .1, .38, .16, .02); box('matte', '#101214', doorX, 2.62, gz + .14, .22, .07, .04, .01)
      sign('sign', 'auto', doorX - .48, FL + 1.32, gz + .062, .3, .2, 420, (g, w, h) => { g.fillStyle = '#0f8a45'; g.fillRect(-3, -3, w + 6, h + 6); fillText(g, 'AÇIK', w / 2, h * .4, h * .42, '#fff'); fillText(g, '7 / 24', w / 2, h * .78, h * .24, '#fff') })
      // steps + mat + handrails
      box('conc', '#bdbcb6', doorX, -.05, .3, dw + 1.1, .05 + FL - .01, .6, .015); box('conc', '#bdbcb6', doorX, -.05, .72, dw + 1.4, .05 + FL / 2, .4, .015)
      bx('matte', '#2d2f31', doorX, FL - .01, .3, 1.5, .015, .5)
      for (const s of [-1, 1]) tube('metal', STEEL, [[doorX + s * 1.42, 0, .85], [doorX + s * 1.42, .95, .8], [doorX + s * 1.42, 1.15, .1], [doorX + s * 1.42, .3, .06]], .022, 26, 8)
      // posters on glass
      const poster = (k, x, yy, c1, c2, a, b, c) => sign('sign', 'poster' + k, x, yy, gz + .012, .7, .98, 330, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(-3, -3, w + 6, h + 6)
        g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.arc(w * .75, h * .5, w * .42, 0, 7); g.fill()
        fillText(g, a, w / 2, h * .16, h * .11, '#fff', FB, '900', 'center', w * .9); fillText(g, b, w / 2, h * .5, h * .19, '#ffe14a', FB, '900', 'center', w * .9); fillText(g, c, w / 2, h * .84, h * .07, '#fff', F, 'bold', 'center', w * .9)
      })
      poster(0, -4.8, 1.55, '#b5121b', '#5c0a10', 'SICAK ÇAY', '15 TL', 'Simit + Çay 35 TL'); poster(1, -2, 1.5, '#0d3f8f', '#08224f', 'ecto', 'DIESEL', 'Yüksek performans'); poster(2, 4.4, 1.55, '#1b7d3f', '#0c4522', 'OTO YIKAMA', '%20', 'Akaryakıt alana indirim')
      // interior: ceiling panels, shelves with goods, fridges, counter
      for (const x of [-4.6, -2.3, 0, 2.3, 4.6]) bx('glow', '#ffffff', x, FL + 2.82, -D / 2, 1.2, .03, .6)
      const cols = ['#d9202b', '#f2b61c', '#1c67b8', '#1f9a4b', '#f0ede4', '#e8731d', '#6b2d86', '#12a3b5', '#7a4a25', '#e24b86', '#222629']
      const goods = (x0, x1, yy, zz, dir) => { let x = x0, c = cols[Math.floor(rnd() * cols.length)], left = 0; while (x < x1) { if (left-- <= 0) { c = cols[Math.floor(rnd() * cols.length)]; left = 3 + Math.floor(rnd() * 4) } const w = .07 + rnd() * .05; bx('goods', c, x + w / 2, yy, zz + dir * .03 * rnd(), w * .9, .14 + rnd() * .12, .14); x += w } }
      for (const x of [-4.4, -2.3]) { // gondolas
        for (let l = 0; l < 4; l++) { box('paint', '#e9ebea', x, FL + .12 + l * .37, -2.1, 1.6, .03, .7, .006); goods(x - .78, x + .78, FL + .15 + l * .37, -1.88, 1); goods(x - .78, x + .78, FL + .15 + l * .37, -2.32, -1) }
        bx('paint', '#d6d9d9', x, FL, -2.1, 1.6, 1.62, .04)
      }
      for (let l = 0; l < 5; l++) { bx('paint', '#e6e8e7', -2.2, FL + .2 + l * .42, -D + .32, 3.4, .03, .4); goods(-3.85, -.55, FL + .23 + l * .42, -D + .34, 1) }
      for (let i = 0; i < 3; i++) { // drinks fridges
        const x = -5.3 + 0 * i, zz = -D + .5; if (i > 1) break
        const fx = .15 + i * .95
        box('paint', i ? '#b9141f' : '#14408a', fx, FL, zz - .05, .9, 2.15, .6, .02); bx('glow', '#f4fbff', fx, FL + .25, zz + .24, .78, 1.62, .02)
        for (let l = 0; l < 4; l++) for (let b = 0; b < 8; b++) cyl('goods', cols[(b * (l + 2) + i) % cols.length], fx - .34 + b * .097, FL + .28 + l * .41, zz + .32, .034, .24, .026, 8)
        bx('glass', '#dff', fx, FL + .22, zz + .4, .82, 1.68, .01); box('metal', '#ccd', fx + .36, FL + .8, zz + .43, .025, .5, .03, .006)
      }
      box('paint', RED, 4.1, FL, -1.9, 2.5, .95, .6, .03); box('wood', '#6b4a30', 4.1, FL + .95, -1.9, 2.6, .05, .72, .012); box('paint', '#f1f1ef', 3, FL, -2.8, .5, .95, 1.6, .02)
      box('matte', '#15171a', 4.5, FL + 1.05, -1.95, .36, .28, .04, .01); box('matte', '#15171a', 4.5, FL + 1, -1.95, .16, .08, .16, .01); box('goods', '#e8e8e6', 3.7, FL + 1, -1.85, .22, .14, .22, .01)
      for (let l = 0; l < 4; l++) { bx('paint', '#3a3d40', 4.4, FL + 1.05 + l * .38, -D + .28, 2.9, .03, .3); goods(3, 5.8, FL + 1.08 + l * .38, -D + .3, 1) }
      // roof kit, wall lamps, CCTV
      for (const x of [-3.5, 3]) { box('paint', '#e4e6e4', x, HH + .16, -3, .95, .7, .4, .03); cyl('matte', '#2a2d30', x - .12, HH + .5, -2.79, .24, .01, .24, 20); at(x - .12, HH + .5, -2.79, 0, () => cyl('matte', '#2a2d30', 0, 0, 0, .26, .02, .26, 24), Math.PI / 2) }
      for (const x of [-5.9, 5.9]) { box('paint', '#f2f2f0', x, 2.7, .2, .09, .09, .22, .02); box('matte', '#0c0d0e', x, 2.715, .315, .06, .06, .02, .008) }
      // air/water unit at the south end, gas cage at the north end, oil display by the door
      at(-W / 2 + .9, 0, .5, 0, () => {
        box('paint', '#1b5fb3', 0, 0, 0, .55, 1.45, .4, .04); box('paint', '#f3f4f2', 0, 1.2, .02, .48, .2, .4, .02)
        sign('lit', 'hava', 0, 1.02, .204, .46, .3, 420, (g, w, h) => { g.fillStyle = '#1b5fb3'; g.fillRect(-3, -3, w + 6, h + 6); fillText(g, 'HAVA', w / 2, h * .3, h * .4, '#fff', FB, '900'); fillText(g, 'SU', w / 2, h * .74, h * .4, '#fff', FB, '900') })
        for (const s of [-1, 1]) { const p = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * Math.PI * 5; p.push([s * .31 + s * (i / 26) * .05, .72 + Math.cos(a) * .2, Math.sin(a) * .2]) } tube('matte', s > 0 ? '#121416' : '#c81d25', p, .014, 70, 6) }
        cyl('metal', '#d9dde0', 0, .6, .2, .07, .02, .07, 20)
      })
      at(W / 2 - 1.15, 0, .62, 0, () => { // LPG bottle cage
        const w = 1.9, d = .8, h = 1.75
        for (const x of [-1, 0, 1]) for (const z of [-1, 1]) box('metal', '#9aa0a4', x * w / 2, 0, z * d / 2, .045, h, .045, .008)
        for (const yy of [.08, .88, h]) for (const z of [-1, 1]) box('metal', '#9aa0a4', 0, yy, z * d / 2, w, .035, .035, .006)
        for (const yy of [.08, .88, h]) for (const x of [-1, 1]) box('metal', '#9aa0a4', x * w / 2, yy, 0, .035, .035, d, .006)
        for (let i = 1; i < 19; i++) bx('metal', '#b0b6ba', -w / 2 + i * .1, .08, d / 2, .008, h - .08, .008)
        bx('paint', '#cfd2d2', 0, h + .03, 0, w + .1, .03, d + .1); bx('metal', '#8b9195', 0, .86, 0, w, .02, d); bx('metal', '#8b9195', 0, .06, 0, w, .02, d)
        for (const l of [.09, .89]) for (let i = 0; i < 5; i++) for (const z of [-.17, .19]) {
          const c = (i + (l > .5 ? 1 : 0)) % 3 === 0 ? '#8e979d' : '#2f74b9', x = -.74 + i * .37
          lathe('paint', c, x, l, z, [[0, .02], [.12, .02], [.15, .07], [.152, .4], [.13, .49], [.06, .53], [.03, .54], [.03, .57]], 18)
          lathe('paint', c, x, l + .5, z, [[.09, 0], [.095, .12], [.085, .12], [.08, 0]], 14); cyl('metal', '#b98f3c', x, l + .55, z, .02, .06, .02, 8)
        }
        sign('sign', 'tup', 0, h - .16, d / 2 + .03, 1.1, .24, 330, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(-3, -3, w + 6, h + 6); g.fillStyle = '#1b62b0'; g.fillRect(0, h * .82, w, h * .2); fillText(g, 'TÜP SATILIR', w / 2, h * .43, h * .6, '#1b62b0', FB, '900') })
      })
      at(-1.5, 0, .5, 0, () => { // motor-oil display
        for (let l = 0; l < 4; l++) { box('paint', '#c9141f', 0, .12 + l * .36, 0, .95, .03, .36, .006); for (let i = 0; i < 6; i++) { const c = l % 2 ? '#c4c9cc' : (i < 3 ? RED : '#1c1f22'); box('paint', c, -.38 + i * .152, .15 + l * .36, .02, .12, .2, .09, .018); cyl('goods', '#e9b817', -.41 + i * .152, .35 + l * .36, .02, .02, .035, .02, 8) } }
        for (const x of [-1, 1]) box('paint', '#c9141f', x * .48, 0, 0, .03, 1.7, .36, .006)
        sign('sign', 'yag', 0, 1.6, .185, .92, .2, 330, (g, w, h) => { g.fillStyle = RED; g.fillRect(-3, -3, w + 6, h + 6); fillText(g, 'MOTOR YAĞLARI', w / 2, h * .54, h * .56, '#fff', FB, '900', 'center', w * .94) })
      })
    })
    rect(mx - MW / 2, z0, mx + MW / 2 + .15, z1); rect(mx + MW / 2, 6.3, mx + MW / 2 + .8, 8); rect(mx + MW / 2, z0, mx + MW / 2 + 1.1, z0 + 2.2)
  })

  // ───────────────────────── car wash / oil bay ─────────────────────────
  step('bay', () => {
    const x1 = -10.3, D = 5.8, zc = 13.1, W = 5.8, y = H(x1, zc)
    if (ctx.buildingAt && (ctx.buildingAt(x1 - D, zc) || ctx.buildingAt(x1, zc))) return
    at(x1, y, zc, Math.PI / 2, () => {
      const h = 4.1
      bx('conc', '#8d8e8b', 0, -.4, -D / 2, W, .43, D)
      box('alu', '#e2e4e2', 0, 0, -D + .08, W, h, .16, .01)
      for (const x of [-1, 0, 1]) box('alu', '#e6e8e6', x * (W / 2 - .1), 0, -D / 2, .2, h, D, .015)
      box('alu', '#d8dbda', 0, h, -D / 2, W + .2, .16, D + .2, .02); bx('matte', '#c9ccca', 0, h - .06, -D / 2, W - .3, .05, D - .2)
      box('paint', BLUE, 0, h - .82, .08, W + .1, .95, .26, .025)
      sign('lit', 'wash', 0, h - .35, .214, 5.6, .78, 190, (g, w, h) => { g.fillStyle = BLUE; g.fillRect(-3, -3, w + 6, h + 6); fillText(g, 'OTO YIKAMA', w * .3, h * .55, h * .52, '#fff', FB, '900', 'center', w * .54); fillText(g, 'YAĞ DEĞİŞİM', w * .78, h * .55, h * .4, '#ffe04a', FB, '900', 'center', w * .38); g.fillStyle = '#fff'; g.fillRect(w * .575, h * .2, 3, h * .6) })
      for (const x of [-1.45, 1.45]) { // tiled dado, light tubes, half-raised shutter
        bx('goods', x < 0 ? '#5f8fb5' : '#c9cdc9', x, 0, -D + .17, 2.6, 1.9, .02); for (let i = 1; i < 8; i++) bx('matte', '#e8ecec', x, i * .25, -D + .183, 2.6, .012, .003)
        bx('glow', '#ffffff', x, h - .1, -D / 2, .12, .04, 2.6)
        for (let i = 0; i < 6; i++) box('metal', '#b9bfc3', x, h - .92 - i * .1, -.08, 2.56, .095, .03, .012)
      }
      // wash side: pressure washer, hose loop, bucket. Oil side: 2-post lift, drums, tool chest
      box('paint', '#e6b517', -2.3, .05, -4.6, .5, .7, .7, .04); cyl('matte', '#17191b', -2.3, .1, -4.2, .15, .08, .15, 16)
      { const p = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 7; p.push([-2.68 + .05, 1.5 + Math.cos(a) * .28, -2.6 + Math.sin(a) * .28 + i * .004]) } tube('matte', '#17191b', p, .016, 110, 6) }
      for (const x of [.5, 2.35]) { box('paint', BLUE, x, 0, -3, .3, 3, .34, .02); box('metal', '#8f969a', x, .3, -2.8, .2, .12, .5, .01) }
      for (const [x, c] of [[2.2, BLUE], [1.55, RED]]) { cyl('paint', c, x, .03, -5, .29, .88, .29, 24); for (const q of [.3, .6]) cyl('paint', c, x, q, -5, .302, .03, .302, 24) }
      box('paint', RED, .6, .1, -5.1, .75, .85, .45, .02); for (let i = 0; i < 5; i++) box('metal', '#cfd3d6', .6, .18 + i * .15, -4.87, .6, .02, .02, .004)
      for (const x of [-2.6, 2.6]) { cyl('paint', '#e6b517', x, 0, .45, .07, .9, .07, 14); cyl('matte', '#17191b', x, .3, .45, .072, .16, .072, 14) }
    })
    rect(x1 - D, zc - W / 2, x1 + .1, zc + W / 2)
  })

  // ───────────────────────── totem ─────────────────────────
  step('totem', () => {
    const x = 4.5, z = -22, y = H(x, z)
    at(x, y, z, 0, () => {
      box('conc', '#b4b3ad', 0, -.3, 0, 2.7, .48, 1.1, .03)
      box('metal', '#a8aeb2', -.92, .1, 0, .16, 7.9, .4, .02); box('metal', '#a8aeb2', .92, .1, 0, .16, 7.9, .4, .02)
      box('alu', '#e9ebea', 0, .55, 0, 1.72, 7.4, .34, .02); box('paint', RED, 0, 5.95, 0, 2.1, 2.1, .46, .04)
      box('matte', '#0e1013', 0, 1.75, 0, 1.8, 2.75, .39, .02); box('metal', '#8f969a', 0, .2, 0, 1.66, .4, .36, .01)
      const P = [['Motorin', '64,36', '#ff4a30'], ['Kurşunsuz 95', '62,84', '#ff4a30'], ['ecto Diesel', '65,02', '#ff4a30'], ['LPG', '31,27', '#ff4a30']]
      for (const r of [0, Math.PI]) at(0, 0, 0, r, () => {
        sign('lit', 'luk', 0, 7, .234, 2.0, 2.0, 250, lukBlock)
        at(0, 5.32, .172, 0, () => word('LUKOIL', .34, 'rglow', RED, .035))
        sign('lit', 'ecto', 0, 4.83, .1745, 1.6, .5, 230, (g, w, h) => { g.fillStyle = '#e9ebea'; g.fillRect(-3, -3, w + 6, h + 6); g.fillStyle = '#0e4fa0'; g.beginPath(); g.roundRect(w * .06, h * .06, w * .88, h * .88, h * .2); g.fill(); fillText(g, 'ecto', w / 2, h * .48, h * .76, '#fff', F, 'italic bold') })
        sign('led', 'price', 0, 3.125, .198, 1.72, 2.6, 260, (g, w, h) => {
          g.fillStyle = '#0c0e11'; g.fillRect(-3, -3, w + 6, h + 6)
          P.forEach((p, i) => {
            const y = h * (.125 + i * .25); if (i) { g.fillStyle = '#3a3f45'; g.fillRect(w * .04, h * i * .25 - 1, w * .92, 3) }
            fillText(g, p[0], w * .06, y - h * .075, h * .052, '#dfe3e6', F, 'bold', 'left'); fillText(g, 'TL/L', w * .94, y - h * .075, h * .034, '#8f979d', F, 'bold', 'right')
            g.fillStyle = '#2a0f0c'; seg(g, '88,88', w * .94, y - h * .032, h * .125); g.fillStyle = p[2]; seg(g, p[1], w * .94, y - h * .032, h * .125)
          })
        })
        sign('lit', 'svc', 0, 1.2, .1745, 1.6, .8, 230, (g, w, h) => { g.fillStyle = '#e9ebea'; g.fillRect(-3, -3, w + 6, h + 6); ['MARKET', 'OTO YIKAMA', 'HAVA - SU'].forEach((t, i) => { g.fillStyle = [RED, '#1257a8', '#1b7d3f'][i]; g.beginPath(); g.roundRect(w * .05, h * (.05 + i * .32), w * .9, h * .27, 8); g.fill(); fillText(g, t, w / 2, h * (.19 + i * .32), h * .18, '#fff') }) })
      })
    })
    rect(x - 1.2, z - .45, x + 1.2, z + .45)
  })
  function seg(g, str, right, yTop, h) { // seven-segment digits, right aligned
    const w = h * .54, t = h * .13, M = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' }
    let x = right
    for (const c of [...str].reverse()) {
      if (c === ',') { x -= t * 1.7; g.fillRect(x + t * .3, yTop + h - t, t, t); continue }
      x -= w; const on = M[c] || '', R = (a, b, c2, d) => g.fillRect(x + a, yTop + b, c2, d)
      if (on.includes('a')) R(t * .6, 0, w - t * 1.2, t); if (on.includes('g')) R(t * .6, h / 2 - t / 2, w - t * 1.2, t); if (on.includes('d')) R(t * .6, h - t, w - t * 1.2, t)
      if (on.includes('f')) R(0, t * .5, t, h / 2 - t * .7); if (on.includes('b')) R(w - t, t * .5, t, h / 2 - t * .7)
      if (on.includes('e')) R(0, h / 2 + t * .2, t, h / 2 - t * .7); if (on.includes('c')) R(w - t, h / 2 + t * .2, t, h / 2 - t * .7)
      x -= t * 1.1
    }
  }

  // ───────────────────────── grass strip ─────────────────────────
  step('strip', () => {
    // the boulevard side follows the slightly skewed pavement edge
    const xe = z => 12.12 + (Math.min(z, 6) + 34.17) * .1035 - 4.25 - 2.42, skew = Math.atan(.1035)
    for (let z = -16.86; z < -12.3; z += 1.33) for (let i = 0; i < 4; i++) { // concrete vehicle crossing in the gap
      const w = (xe(z) + .1 - 4) / 4, x = 4 + (i + .5) * w; bx('conc', i % 2 ? '#8d8a82' : '#85827a', x, H(x, z + .66) - .1, z + .66, w - .012, .135, 1.318)
    }
    ctx.stationGrass = (x, z) => x > 4.25 && x < xe(z) - .15 && ((z > -23.4 && z < -17.2 && Math.abs(z + 22) > .8) || (z > -11.2 && z < 7.8)) // hook read by vegetation
    for (const [a, b] of [[-23.6, -17], [-11.4, 8]]) {
      const x0 = 4.1 - (a < -20 ? 1.3 : 0), n = Math.round((b - a) / 1.5), L = (b - a) / n
      for (let i = 0; i < n; i++) {
        const z = a + (i + .5) * L, x1 = xe(z), xm = (x0 + x1) / 2
        box('conc', '#c4c2bc', x0, H(x0, z) - .15, z, .16, .3, L - .012, .025)
        at(x1, H(x1, z) - .15, z, z < 6 ? skew : 0, () => box('conc', '#c4c2bc', 0, 0, 0, .16, .3, L - .008, .025))
        bx('turf', '#a9b58c', xm, H(xm, z) - .15, z, x1 - x0 - .08, .26, L)
      }
      for (const z of [a, b]) { const x1 = xe(z), m = Math.round((x1 - x0) / .9), w = (x1 - x0 + .16) / m; for (let i = 0; i < m; i++) { const x = x0 - .08 + (i + .5) * w; box('conc', '#c4c2bc', x, H(x, z) - .15, z, w - .012, .3, .16, .025) } }
      // blades
      const cnt = Math.round((b - a) * 3.6 * 230), P = new Float32Array(cnt * 9), N = new Float32Array(cnt * 9), C = new Float32Array(cnt * 9), c = new THREE.Color()
      const gc = ['#5d7a33', '#6f8a3c', '#4d6a2b', '#8a9450', '#7c8f45']
      for (let i = 0; i < cnt; i++) {
        const z = a + .1 + rnd() * (b - a - .2), x = x0 + .1 + rnd() * (xe(z) - x0 - .2), y = H(x, z) + .1, an = rnd() * 6.283, h = .05 + rnd() * .09, bw = .006 + rnd() * .006, lx = (rnd() - .5) * .07, lz = (rnd() - .5) * .07
        P.set([x - Math.cos(an) * bw, y, z - Math.sin(an) * bw, x + Math.cos(an) * bw, y, z + Math.sin(an) * bw, x + lx, y + h, z + lz], i * 9)
        N.set([lx * 4, 1, lz * 4, lx * 4, 1, lz * 4, lx * 4, 1, lz * 4], i * 9); c.set(gc[Math.floor(rnd() * 5)])
        C.set([c.r * .5, c.g * .5, c.b * .5, c.r * .5, c.g * .5, c.b * .5, c.r * 1.15, c.g * 1.15, c.b * 1.1], i * 9)
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.normalizeNormals(); put('leaf', g)
      // clipped shrubs near the ends
      for (const z of a < -20 ? [b - 1] : [a + 1, b - 1]) foliage(4.9, H(5.4, z) + .05, z - .5, 5.9, H(5.4, z) + .8, z + .5, 900, .05, rnd, ['#3f5e2a', '#4e7031', '#35522a'], true)
    }
  })

  // ───────────────────────── flags ─────────────────────────
  const flags = []
  const flagMat = new THREE.MeshStandardMaterial({ map: K.atlas, side: THREE.DoubleSide, roughness: .75 })
  flagMat.onBeforeCompile = s => {
    s.uniforms.uTime = uni.uTime
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <beginnormal_vertex>', `float ph=modelMatrix[3].x*1.7+modelMatrix[3].z; float fu=position.x/1.8; float ft=uTime*4.2+ph;
        float fa=position.x*3.6-ft+position.y*.9; float amp=.16*fu; float dz=amp*3.6*cos(fa)+.09*sin(fa);
        vec3 objectNormal=normalize(vec3(-dz,-amp*.9*cos(fa),1.));`)
      .replace('#include <begin_vertex>', `vec3 transformed=position; transformed.z+=amp*sin(fa)+.05*fu*sin(ft*1.7+position.y*3.); transformed.y-=.16*fu*fu+.03*fu*sin(ft*.7); transformed.x*=.965;`)
  }
  flagMat.customProgramCacheKey = () => 'petrol_flag'
  step('flags', () => {
    const list = [[5.4, 9.8, 'tr'], [5.4, 11.4, 'lk'], [5.4, 13, 'tr'], [5.4, 14.6, 'lk']]
    const uv = { tr: K.cell('flag_tr', 540, 360, turkFlag), lk: K.cell('flag_lk', 540, 360, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(-3, -3, w + 6, h + 6); g.fillStyle = RED; g.fillRect(-3, h * .8, w + 6, h * .2 + 4); g.save(); g.translate(w * .36, h * .07); lukBlock(g, w * .28, h * .4); g.restore(); fillText(g, 'LUKOIL', w / 2, h * .64, h * .22, RED, FB, '900') }) }
    for (const [x, z, k] of list) {
      if (!free(x, z, .2)) continue
      const y = H(x, z)
      cyl('conc', '#b8b7b1', x, y - .1, z, .24, .28, .22, 18); cyl('metal', '#dfe3e5', x, y + .15, z, .05, 7.4, .03, 14)
      lathe('metal', '#d8b54a', x, y + 7.55, z, [[0, 0], [.05, .03], [.06, .07], [.03, .12], [0, .13]], 12); tube('matte', '#e9e9e6', [[x + .05, y + 1.1, z], [x + .055, y + 4, z], [x + .035, y + 7.5, z]], .004, 4, 4)
      const g = new THREE.PlaneGeometry(1.8, 1.2, 26, 10), c = uv[k], u = g.attributes.uv
      for (let i = 0; i < u.count; i++) u.setXY(i, c.u0 + (c.u1 - c.u0) * u.getX(i), c.v0 + (c.v1 - c.v0) * u.getY(i))
      g.translate(.9, 0, 0); const m = new THREE.Mesh(g, flagMat); m.position.set(x + .04, y + 6.85, z); m.rotation.y = -.55 + z * .01; m.castShadow = true; m.frustumCulled = true
      group.add(m); flags.push(m); collide({ x, z, r: .25 })
    }
  })

  // ───────────────────────── forecourt props + decals ─────────────────────────
  step('props', () => {
    at(2.2, H(2.2, 9.4), 9.4, .9, () => { // sandwich board
      for (const s of [1, -1]) at(0, 0, 0, s > 0 ? 0 : Math.PI, () => at(0, .04, .27, 0, () => {
        box('metal', '#9aa1a5', 0, 0, 0, .7, 1.1, .03, .01)
        sign('sign', 'aboard', 0, .57, .017, .62, .98, 330, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(-3, -3, w + 6, h + 6); g.fillStyle = RED; g.fillRect(-3, -3, w + 6, h * .26); fillText(g, 'LUKOIL', w / 2, h * .13, h * .13, '#fff', FB, '900', 'center', w * .9); ['OTO YIKAMA', 'YAĞ DEĞİŞİMİ', 'MARKET', 'TAZE ÇAY'].forEach((t, i) => fillText(g, t, w / 2, h * (.37 + i * .16), h * .085, i % 2 ? RED : '#1a1c1f', F, 'bold', 'center', w * .9)) })
      }, -.22))
    })
    const cone = (x, z) => { const y = H(x, z); bx('matte', '#1c1d1f', x, y, z, .34, .04, .34); lathe('paint', '#ee5a1c', x, y + .04, z, [[.13, 0], [.025, .55], [0, .56]], 16); lathe('paint', '#f4f4f2', x, y + .04, z, [[.1, .2], [.071, .35]], 16) }
    cone(-8.7, 10.6); cone(-8.7, 15.8)
    // drain channel across the forecourt
    for (let x = -9; x < 3; x += .5) { const y = H(x + .25, 9.3); box('metal', '#6d7377', x + .25, y - .04, 9.3, .49, .065, .24, .006); for (let i = 0; i < 8; i++) bx('matte', '#0c0d0e', x + .06 + i * .056, y + .0235, 9.3, .022, .004, .19) }
    const stain = (k, r0) => (g, w, h) => { const r = ctx.rng ? ctx.rng(r0) : rnd; for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = Math.pow(r(), 1.6) * w * .3, x = w / 2 + Math.cos(a) * d, y = h / 2 + Math.sin(a) * d, q = w * (.04 + r() * .15), gr = g.createRadialGradient(x, y, 0, x, y, q); gr.addColorStop(0, `rgba(18,16,14,${.12 + r() * .16})`); gr.addColorStop(.7, 'rgba(18,16,14,.07)'); gr.addColorStop(1, 'rgba(18,16,14,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill() } }
    const spots = [[-9.2, -3, 1.8], [-9, 1.6, 1.4], [-4.7, -2.8, 2.2], [-4.4, 1.9, 1.9], [-.2, -2.4, 1.7], [-.4, 2.2, 2.1], [-4.6, 5.2, 1.3], [1.8, 5.8, 1.5], [-8.6, 13, 2.4], [-6.5, 11, 1.4], [.8, 13, 1.6], [-4.2, -7, 1.6], [2, -8, 1.8]]
    spots.forEach(([x, z, s], i) => decal('stain' + i % 3, x, z, s, s, i * 1.3, 150 / s * 1.6, stain(i, 11 + i % 3), .032))
    const tyre = (g, w, h) => { for (let i = 0; i < 90; i++) { const x = w * (.2 + .6 * ((i * 37) % 90) / 90); g.fillStyle = 'rgba(25,24,23,.035)'; g.fillRect(x, h * .02 * (i % 7), w * .1, h * (1 - .04 * (i % 7))) } }
    for (const x of [-9.4, -5.4, -3.8, .4, 1.9]) decal('tyre', x, -.4, .5, 13, 0, 60, tyre, .029)
    const arrow = t => (g, w, h) => { g.fillStyle = 'rgba(240,238,228,.86)'; g.fillRect(w * .41, h * .3, w * .18, h * .36); g.beginPath(); g.moveTo(w * .5, h * .03); g.lineTo(w * .82, h * .32); g.lineTo(w * .18, h * .32); g.fill(); fillText(g, t, w / 2, h * .84, h * .19, 'rgba(240,238,228,.86)', FB, '900', 'center', w * .96); g.globalCompositeOperation = 'destination-out'; const r = ctx.rng ? ctx.rng(7) : rnd; for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(0,0,0,${r() * .6})`; g.beginPath(); g.arc(r() * w, r() * h, r() * 3.4, 0, 7); g.fill() } g.globalCompositeOperation = 'source-over' }
    decal('giris', 2.1, 15.6, 1.9, 3.4, .25, 110, arrow('GİRİŞ'), .034); decal('cikis', 2, -13.6, 1.9, 3.4, -1.15, 110, arrow('ÇIKIŞ'), .034)
    decal('giris', -4.6, 11.8, 1.6, 2.9, 0, 110, arrow('GİRİŞ'), .034)
  })

  // ───────────────────────── park ─────────────────────────
  step('park', () => {
    const X0 = -17, X1 = 6, Z0 = 26, Z1 = 40.6, S = 1
    const pos = [], ok = (x, z) => free(x, z, .4)
    for (let x = X0; x < X1; x += S) for (let z = Z0; z < Z1; z += S) {
      const z2 = Math.min(z + S, Z1); if (!ok(x + .5, z + .5)) continue
      const p = [[x, z], [x, z2], [x + S, z2], [x, z], [x + S, z2], [x + S, z]]
      for (const [a, b] of p) pos.push(a, H(a, b) + .13, b)
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); put('slate', g, '#7e868e')
    const kerb = (xa, za, xb, zb) => { const L = Math.hypot(xb - xa, zb - za), n = Math.round(L / 1), dx = (xb - xa) / n, dz = (zb - za) / n; for (let i = 0; i < n; i++) { const x = xa + (i + .5) * dx, z = za + (i + .5) * dz; if (ok(x, z)) at(x, H(x, z) - .12, z, Math.atan2(-dz, dx), () => box('conc', '#b9b8b3', 0, 0, 0, L / n - .01, .27, .14, .02)) } }
    kerb(X0, Z0, X1, Z0); kerb(X1, Z0, X1, Z1); kerb(X0, Z0, X0, Z1); kerb(X0, Z1, X1, Z1)
    const T1 = '#4a2f1f', T2 = '#5a3a26'
    for (const [px, pz, ry] of [[-12.6, 33.4, .04], [-5.6, 33, -.03], [1.2, 33.4, .02]]) {
      if (!ok(px, pz)) continue
      at(px, H(px, pz) + .13, pz, ry, () => {
        const w = 1.75, h = 2.45
        for (const x of [-w, w]) for (const z of [-w, w]) { box('metal', '#3b3e41', x, 0, z, .17, .1, .17, .01); box('wood', T1, x, .06, z, .13, h, .13, .014); at(x, h - .42, z, x * z > 0 ? -Math.PI / 4 : Math.PI / 4, () => 0) }
        for (const z of [-w, w]) box('wood', T1, 0, h, z, w * 2 + .9, .17, .08, .012)
        for (const x of [-w, w]) box('wood', T1, x, h + .02, 0, .08, .15, w * 2 + .7, .012)
        for (let i = 0; i < 14; i++) box('wood', i % 2 ? T1 : T2, -w - .3 + i * (w * 2 + .6) / 13, h + .17, 0, .05, .12, w * 2 + .9, .008)
        for (const s of [-1, 1]) { // benches with back rest
          for (let i = 0; i < 4; i++) box('wood', T2, 0, .43, s * (.98 + i * .11), 1.9, .035, .095, .01)
          for (let i = 0; i < 3; i++) box('wood', T2, 0, .58 + i * .13, s * (1.43 + i * .025), 1.9, .1, .03, .01)
          for (const x of [-.8, .8]) { box('metal', '#2c2f31', x, 0, s * 1.1, .05, .43, .05, .008); box('metal', '#2c2f31', x, 0, s * 1.42, .05, .95, .05, .008); box('metal', '#2c2f31', x, .39, s * 1.2, .05, .04, .46, .008) }
        }
        for (let i = 0; i < 6; i++) box('wood', T2, 0, .74, -.32 + i * .128, 1.7, .04, .118, .01)
        for (const x of [-.65, .65]) { box('wood', T1, x, 0, 0, .1, .74, .1, .01); box('wood', T1, x, .02, 0, .1, .07, .7, .01) }
      })
      for (const x of [-1.75, 1.75]) for (const z of [-1.75, 1.75]) collide({ x: px + x, z: pz + z, r: .18 })
      rect(px - .85, pz - .4, px + .85, pz + .4)
    }
    for (const [x, z] of [[-9.1, 29], [-2.2, 29], [4.2, 30], [-9.1, 38], [-2.2, 38], [-15.4, 29]]) { // stone planters
      if (!ok(x, z)) continue; const y = H(x, z) + .12
      lathe('stone', '#cfc8bb', x, y, z, [[.45, 0], [.5, .06], [.62, .48], [.68, .52], [.68, .6], [.57, .6], [.55, .5], [0, .5]], 32)
      foliage(x - .55, y + .35, z - .55, x + .55, y + 1.15, z + .55, 1500, .036, rnd, ['#4c7030', '#5f8238', '#3c5c29'], true)
      for (let i = 0; i < 16; i++) { const a = rnd() * 6.283, r = .2 + rnd() * .3; lathe('goods', ['#d8345a', '#f0c33a', '#e9e5ee'][i % 3], x + Math.cos(a) * r, y + .98 - r * .5 + rnd() * .12, z + Math.sin(a) * r, [[0, 0], [.045, .02], [.05, .035], [0, .02]], 7) }
      collide({ x, z, r: .7 })
    }
    for (const [x, z] of [[-9, 33.4], [-2.2, 33.4], [-15.8, 38], [4.8, 38]]) { // lamps
      if (!ok(x, z)) continue; const y = H(x, z) + .12
      lathe('metal', '#1d2022', x, y, z, [[.16, 0], [.16, .05], [.1, .12], [.065, .5], [.05, .55], [.045, 3.1], [.08, 3.15], [.09, 3.22], [0, 3.22]], 16)
      put('glow', new THREE.SphereGeometry(.19, 20, 14).translate(x, y + 3.38, z), '#fdf8ea'); lathe('metal', '#1d2022', x, y + 3.52, z, [[.17, 0], [.1, .07], [0, .1]], 16); collide({ x, z, r: .2 })
    }
    const hedge = (xa, za, xb, zb, h = .6) => { for (let x = xa; x < xb; x += 2) { const xe = Math.min(x + 2, xb), xm = (x + xe) / 2, zm = (za + zb) / 2; if (!ok(xm, zm)) continue; const y = H(xm, zm) + .08; box('leaf', '#26381b', xm, y, zm, xe - x, h - .06, zb - za - .1, .05); foliage(x, y, za, xe, y + h, zb, Math.round((xe - x) * 520), .042, rnd, ['#3f5f2b', '#527434', '#34502a', '#5d7d39']) } }
    hedge(-16.6, 26.4, -11, 27); hedge(-8, 26.4, 1, 27); hedge(-16.6, 39.7, -1, 40.3)
    // litter bins
    for (const [x, z] of [[-9, 31.3], [3.9, 35.8]]) if (ok(x, z)) at(x, H(x, z) + .12, z, 0, () => { cyl('metal', '#3a3e41', 0, 0, 0, .04, 1, .04, 10); cyl('wood', T2, 0, .32, .2, .17, .5, .19, 18); cyl('metal', '#2c2f31', 0, .82, .2, .2, .03, .2, 18) })
    // billboard on blue posts
    at(3, H(3, 26), 26, -.35, () => {
      for (const x of [-1.5, 1.5]) { box('paint', '#1b55a5', x, 0, 0, .16, 5, .16, .02); box('metal', '#8f969a', x, 0, 0, .34, .03, .34, .005) }
      box('paint', '#1b55a5', 0, 2.2, 0, 4.2, 2.8, .16, .03); box('metal', '#9aa1a5', 0, 5.04, .2, 3.4, .04, .04, .008)
      for (const r of [0, Math.PI]) at(0, 0, 0, r, () => sign('lit', 'bill', 0, 3.6, .084, 3.96, 2.56, 215, (g, w, h) => {
        const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#3f8fd0'); s.addColorStop(.55, '#cfe6f2'); s.addColorStop(1, '#f3ead0'); g.fillStyle = s; g.fillRect(-3, -3, w + 6, h + 6)
        const ridge = (c, b, a, f, p) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, b * h - a * h * (.5 + Math.sin(x * f + p) * .28 + Math.sin(x * f * 2.3 + p * 2) * .16 + Math.sin(x * f * 5.1 + p * 5) * .07 + Math.sin(x * f * 13 + p * 3) * .035 + Math.sin(x * f * 29) * .015)); g.lineTo(w, h); g.fill() }
        ridge('#8fa9ba', .66, .24, .006, 1); ridge('#5f8278', .76, .18, .008, 2.4); ridge('#3d6a43', .9, .13, .011, .4)
        g.fillStyle = '#1b55a5'; g.fillRect(-3, h * .84, w + 6, h * .16 + 4)
        fillText(g, "SEYDİŞEHİR'E", w / 2, h * .16, h * .13, '#fff', FB, '900'); fillText(g, 'HOŞ GELDİNİZ', w / 2, h * .32, h * .15, '#fff', FB, '900'); fillText(g, 'Küpe Dağı  •  Kuğulu Park  •  Seyit Harun Veli', w / 2, h * .925, h * .062, '#fff')
      }))
      collide({ x: 3 - 1.4, z: 26 - .5, r: .2 }); collide({ x: 3 + 1.4, z: 26 + .5, r: .2 })
    })
  })

  // ───────────────────────── Yapı Kredi ─────────────────────────
  step('yapikredi', () => {
    let best = null, bd = 100
    for (const b of (ctx.data && ctx.data.buildings) || []) { let x = 0, z = 0; for (const p of b.p) { x += p[0]; z += p[1] } x /= b.p.length; z /= b.p.length; const d = Math.hypot(x + 2, z - 51); if (d < bd) { bd = d; best = b } }
    if (!best || bd > 8) return
    const P = best.p, y = best.y ?? Math.min(...P.map(p => H(p[0], p[1]))), gh = best.gh || 4.2
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < 6) continue
      const nx = dz / L, nz = -dx / L, north = nz < -.8, east = nx > .8; if (!north && !east) continue
      at((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, Math.atan2(nx, nz), () => {
        const W = L - .1, top = gh - .12, fh = 1.02
        box('paint', NAVY, 0, top - fh, .2, W, fh, .42, .02); box('metal', '#aeb4b8', 0, top - fh - .03, .21, W, .04, .44, .006); box('paint', '#dfe2e4', 0, top - .01, .2, W + .04, .04, .46, .008)
        for (let q = -W / 2 + 1.6; q < W / 2; q += 1.6) bx('matte', '#050f26', q, top - fh + .02, .4115, .008, fh - .04, .003)
        for (const x of W > 14 ? [-W * .27, W * .27] : [0]) sign('lit', 'yk', x, top - fh / 2, .4185, 5.4, .78, 190, (g, w, h) => { g.fillStyle = NAVY; g.fillRect(-3, -3, w + 6, h + 6); fillText(g, 'YapıKredi', w / 2, h * .5, h * .86, '#fff', F, 'bold', 'center', w * .96) })
        box('matte', '#3c4046', 0, 0, .07, W, .35, .14, .01)
        const n = Math.round(W / 2.1), w = W / n
        for (let k = 0; k < n; k++) {
          const x = -W / 2 + (k + .5) * w
          box('dglass', '#1d2a35', x, .35, .06, w - .06, top - fh - .38, .06, .004)
          sign('sign', 'ykband', x, 1.05, .0925, w - .1, .22, 160, (g, w, h) => { g.fillStyle = NAVY; g.fillRect(-3, -3, w + 6, h + 6); fillText(g, 'YapıKredi', w / 2, h / 2, h * .7, '#fff') })
          box('paint', '#e8eaeb', x - w / 2, .2, .08, .07, top - fh - .22, .12, .008)
        }
        box('paint', '#e8eaeb', W / 2, .2, .08, .07, top - fh - .22, .12, .008)
        const door = north ? 1 : -2
        box('metal', '#c3c9cd', door, .02, .1, 1.9, 2.4, .08, .01); box('dglass', '#22303b', door - .46, .1, .125, .86, 2.24, .05, .004); box('dglass', '#22303b', door + .46, .1, .125, .86, 2.24, .05, .004)
        for (const s of [-1, 1]) tube('metal', '#dde1e3', [[door + s * .1, .85, .2], [door + s * .1, 1.5, .2]], .016, 4, 8)
        if (east) for (const x of [2.4, 3.9]) { // ATMs
          box('paint', NAVY, x, 0, .3, 1.05, 2.3, .5, .03); box('metal', '#aab0b5', x, .75, .5, .78, .95, .14, .02)
          sign('led', 'atm', x - .06, 1.42, .5725, .46, .36, 330, (g, w, h) => { g.fillStyle = '#0c3b8a'; g.fillRect(-3, -3, w + 6, h + 6); fillText(g, 'Hoş geldiniz', w / 2, h * .36, h * .17, '#fff'); fillText(g, 'Kartınızı takınız', w / 2, h * .64, h * .11, '#bcd4ff') })
          sign('lit', 'atmh', x, 2.06, .554, .95, .3, 330, (g, w, h) => { g.fillStyle = NAVY; g.fillRect(-3, -3, w + 6, h + 6); fillText(g, 'ATM', w / 2, h * .54, h * .74, '#fff', FB, '900') })
          at(x, .98, .58, 0, () => { box('metal', '#8d9499', 0, 0, 0, .5, .03, .22, .008); for (let q = 0; q < 12; q++) box('matte', '#e2e4e4', -.15 + (q % 4) * .06, .03, -.05 + Math.floor(q / 4) * .05, .045, .012, .035, .004) }, .25)
        }
      })
    }
  })

  K.flush(group); ctx.scene.add(group)

  // night lighting: canopy + shop
  const l1 = new THREE.PointLight(0xfff1dc, 0, 22, 1.5); l1.position.set(CX, B + 2.9, CZ); group.add(l1)
  const spots = [-4.6, 4.6].map(z => { const l = new THREE.SpotLight(0xfff1dc, 0, 26, 1.22, .9, 1.6); l.position.set(CX, B + 4.8, CZ + z); l.target.position.set(CX, B, CZ + z); group.add(l, l.target); return l })
  const l2 = new THREE.PointLight(0xffecd0, 0, 11, 1.7); l2.position.set(-12.4, B + 2.7, 1.5); group.add(l2)
  return {
    update() {
      const n = uni.uNight ? uni.uNight.value : 0
      mats.lit.emissiveIntensity = .14 + n * 1.1; mats.led.emissiveIntensity = .95 + n * .5; mats.glow.emissiveIntensity = .45 + n * 5
      mats.rglow.emissiveIntensity = n * 1.3; l1.intensity = n * 26; for (const l of spots) l.intensity = n * 230; l2.intensity = 2 + n * 26
    }
  }
}
