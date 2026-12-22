// Geometry bag, sign atlas and materials used by petrol.js
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

const NOISE = `
float pH(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float pN(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(pH(i),pH(i+vec3(1,0,0)),f.x),mix(pH(i+vec3(0,1,0)),pH(i+vec3(1,1,0)),f.x),f.y),
mix(mix(pH(i+vec3(0,0,1)),pH(i+vec3(1,0,1)),f.x),mix(pH(i+vec3(0,1,1)),pH(i+vec3(1,1,1)),f.x),f.y),f.z);}`

// world-space grime: roughness breakup + faint darkening, vertical streaks on walls
function grime(mat, key, amt = 1, wood = 0) {
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float gA=pN(vWp*1.7)*.6+pN(vWp*7.3)*.4; float gS=pN(vec3(vWp.x*9.,vWp.y*.7,vWp.z*9.));
        ${wood ? 'float gW=pN(vec3(vWp.x*42.,vWp.y*42.,vWp.z*3.))*.5+pN(vec3(vWp.x*3.,vWp.y*50.,vWp.z*42.))*.5; diffuseColor.rgb*=.72+.5*gW;' : ''}
        diffuseColor.rgb*=1.-${(0.13 * amt).toFixed(3)}*smoothstep(.45,.9,gA)-${(0.09 * amt).toFixed(3)}*smoothstep(.55,.95,gS);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+(gA-.45)*${(0.35 * amt).toFixed(3)}+pN(vWp*23.)*.06,.04,1.);`)
  }
  mat.customProgramCacheKey = () => 'petrol_' + key
  return mat
}

export function makeKit(ctx) {
  const T = n => { try { return ctx.tex ? ctx.tex(n) : {} } catch { return {} } }
  const S = o => new THREE.MeshStandardMaterial(o)
  const AW = 4096, AH = 3072
  const cv = document.createElement('canvas'); cv.width = AW; cv.height = AH
  const g2 = cv.getContext('2d')
  const atlas = new THREE.CanvasTexture(cv)
  atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 16
  const V = { vertexColors: true }
  const mats = {
    alu: grime(S({ ...V, roughness: .34, metalness: .08 }), 'alu', 1),
    paint: grime(S({ ...V, roughness: .42 }), 'paint', .8),
    metal: grime(S({ ...V, roughness: .34, metalness: .92 }), 'metal', .8),
    matte: grime(S({ ...V, roughness: .88 }), 'matte', 1),
    wood: grime(S({ ...V, roughness: .7 }), 'wood', 1, 1),
    goods: S({ ...V, roughness: .5 }),
    leaf: S({ ...V, roughness: .78, side: THREE.DoubleSide }),
    conc: grime(S({ ...V, normalMap: T('pave').normalMap || null, roughnessMap: T('pave').roughnessMap || null, normalScale: new THREE.Vector2(.45, .45) }), 'conc', 2),
    slate: S({ ...V, ...T('pave'), color: new THREE.Color(1.7, 1.75, 1.85) }),
    stone: S({ ...V, ...T('stone'), color: new THREE.Color(1.8, 1.8, 1.8) }),
    turf: S({ ...V, ...T('grass') }),
    sign: S({ map: atlas, roughness: .45 }),
    lit: S({ map: atlas, roughness: .38, emissive: 0xffffff, emissiveMap: atlas, emissiveIntensity: .04 }),
    led: S({ map: atlas, roughness: .3, emissive: 0xffffff, emissiveMap: atlas, emissiveIntensity: 1.1 }),
    decal: S({ map: atlas, roughness: .8, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    rglow: grime(S({ ...V, roughness: .36, emissive: 0xd2121e, emissiveIntensity: 0 }), 'paint', .8),
    glow: S({ ...V, roughness: .3, emissive: 0xfff4e0, emissiveIntensity: .5 }),
    dglass: S({ ...V, roughness: .07, metalness: .25, envMapIntensity: 1.2 }),
    glass: S({ ...V, roughness: .04, metalness: 0, transparent: true, opacity: .06, depthWrite: false, envMapIntensity: 1.4 })
  }
  mats.glass.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float gfr=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
      diffuseColor.a=clamp(diffuseColor.a+gfr*.5+dot(outgoingLight,vec3(.05)),0.,.92);
      #include <opaque_fragment>`)
  }
  mats.glass.customProgramCacheKey = () => 'petrol_glass'
  const UVM = { conc: 2.4, slate: 1.9, stone: 1.6, turf: 2.2 }
  const noCast = { decal: 1, glass: 1, glow: 1, led: 1 }

  const bags = {}
  const stack = [new THREE.Matrix4()]
  const top = () => stack[stack.length - 1]
  const col = new THREE.Color(), v = new THREE.Vector3(), n = new THREE.Vector3()

  function put(mat, geo, color = '#ffffff') {
    const g = geo.index ? geo.toNonIndexed() : geo
    g.applyMatrix4(top())
    const N = g.attributes.position.count
    if (!g.attributes.normal) g.computeVertexNormals()
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(N * 2), 2))
    if (!g.attributes.color) {
      col.set(color); const c = new Float32Array(N * 3)
      for (let i = 0; i < N; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3))
    }
    if (UVM[mat]) {
      const s = UVM[mat], p = g.attributes.position, nn = g.attributes.normal, u = g.attributes.uv
      for (let i = 0; i < N; i++) {
        v.fromBufferAttribute(p, i); n.fromBufferAttribute(nn, i)
        const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z)
        if (ay >= ax && ay >= az) u.setXY(i, v.x / s, v.z / s)
        else if (ax > az) u.setXY(i, v.z / s, v.y / s)
        else u.setXY(i, v.x / s, v.y / s)
      }
    }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k)
    g.clearGroups(); (bags[mat] ||= []).push(g)
  }
  function at(x, y, z, ry, fn, rx = 0, rz = 0) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z)
    stack.push(top().clone().multiply(m))
    try { fn() } catch (e) { console.warn('petrol item', e) } finally { stack.pop() }
  }
  // y = bottom of the box, x/z = centre
  const box = (mat, c, x, y, z, w, h, d, r = .012) => {
    r = Math.min(r, w * .45, h * .45, d * .45)
    const g = r > .003 ? new RoundedBoxGeometry(w, h, d, 1, r) : new THREE.BoxGeometry(w, h, d)
    g.translate(x, y + h / 2, z); put(mat, g, c)
  }
  const bx = (mat, c, x, y, z, w, h, d) => box(mat, c, x, y, z, w, h, d, 0)
  const cyl = (mat, c, x, y, z, r, h, rt = r, seg = 16) => {
    const g = new THREE.CylinderGeometry(rt, r, h, seg); g.translate(x, y + h / 2, z); put(mat, g, c)
  }
  const lathe = (mat, c, x, y, z, pts, seg = 28) => {
    const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg); g.translate(x, y, z); put(mat, g, c)
  }
  const tube = (mat, c, pts, r, seg = 20, rs = 7) =>
    put(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, rs), c)
  const extr = (mat, c, shape, depth, x, y, z, bevel = .008) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 14 })
    g.translate(x, y, z); put(mat, g, c)
  }

  // --- atlas ---
  let yTop = 4; const cache = {}, shelves = []
  function cell(key, w, h, draw) {
    if (cache[key]) return cache[key]
    w = Math.round(w); h = Math.round(h)
    // best-fit shelf packing
    let sf = null
    for (const q of shelves) if (q.h >= h && q.x + w + 10 <= AW && (!sf || q.h < sf.h)) sf = q
    if (!sf || (sf.h > h * 1.6 && yTop + h + 700 < AH)) { if (yTop + h <= AH) { sf = { x: 4, y: yTop, h }; shelves.push(sf); yTop += h + 10 } }
    const sx = sf ? sf.x : 0, sy = sf ? sf.y : 0
    if (!sf) { console.warn('petrol atlas full', key); return { u0: 0, v0: 0, u1: .001, v1: .001 } }
    g2.save(); g2.translate(sx, sy); g2.beginPath(); g2.rect(-3, -3, w + 6, h + 6); g2.clip()
    try { draw(g2, w, h) } catch (e) { console.warn('petrol sign', key, e) }
    g2.restore()
    const c = { u0: sx / AW, u1: (sx + w) / AW, v0: 1 - (sy + h) / AH, v1: 1 - sy / AH }
    sf.x += w + 10; atlas.needsUpdate = true
    return cache[key] = c
  }
  // plane facing +z (local), centred on x,y
  function sign(mat, key, x, y, z, w, h, ppm, draw) {
    const c = cell(key, w * ppm, h * ppm, draw), g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) ? c.u1 : c.u0, u.getY(i) ? c.v1 : c.v0)
    g.translate(x, y, z); put(mat, g)
  }
  // ground decal following the terrain (world coordinates)
  function decal(key, x, z, w, d, ry, ppm, draw, lift = .03) {
    const c = cell(key, w * ppm, d * ppm, draw)
    const g = new THREE.PlaneGeometry(w, d, Math.ceil(w), Math.ceil(d)), u = g.attributes.uv, p = g.attributes.position
    for (let i = 0; i < u.count; i++) u.setXY(i, c.u0 + (c.u1 - c.u0) * u.getX(i), c.v0 + (c.v1 - c.v0) * u.getY(i))
    g.rotateX(-Math.PI / 2); g.rotateY(ry); g.translate(x, 0, z)
    for (let i = 0; i < p.count; i++) p.setY(i, ctx.H(p.getX(i), p.getZ(i)) + lift)
    g.computeVertexNormals(); put('decal', g)
  }
  // leaf quads scattered over a box (or ellipsoid) shell
  function foliage(x0, y0, z0, x1, y1, z1, count, size, rnd, cols, round = false) {
    const P = new Float32Array(count * 18), N = new Float32Array(count * 18), C = new Float32Array(count * 18)
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2, hy = (y1 - y0) / 2, hz = (z1 - z0) / 2
    const a = new THREE.Vector3(), b = new THREE.Vector3(), o = new THREE.Vector3(), q = new THREE.Vector3(), nn = new THREE.Vector3()
    const areas = [hy * hz, hx * hz * 1.0, hx * hy], sum = areas[0] * 2 + areas[1] + areas[2] * 2
    for (let i = 0; i < count; i++) {
      if (round) {
        const th = rnd() * 6.283, ph = Math.acos(1 - rnd() * 1.5); nn.set(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th))
        const k = .78 + rnd() * .26; o.set(cx + nn.x * hx * k, cy + nn.y * hy * k, cz + nn.z * hz * k)
      } else {
        let t = rnd() * sum; const s = rnd() * 2 - 1, t2 = rnd() * 2 - 1, k = .94 + rnd() * .12
        if ((t -= areas[0] * 2) < 0) { nn.set(rnd() < .5 ? -1 : 1, 0, 0); o.set(cx + nn.x * hx * k, cy + s * hy, cz + t2 * hz) }
        else if ((t -= areas[1]) < 0) { nn.set(0, 1, 0); o.set(cx + s * hx, cy + hy * k, cz + t2 * hz) }
        else { nn.set(0, 0, rnd() < .5 ? -1 : 1); o.set(cx + s * hx, cy + t2 * hy, cz + nn.z * hz * k) }
      }
      a.set(rnd() - .5, rnd() - .5, rnd() - .5).normalize(); b.crossVectors(a, nn).normalize()
      const L = size * (.6 + rnd() * .8); a.multiplyScalar(L); b.multiplyScalar(L * .45)
      const quad = [[-1, 0], [0, -1], [1, 0], [-1, 0], [1, 0], [0, 1]]
      col.set(cols[Math.floor(rnd() * cols.length)]).multiplyScalar(.7 + rnd() * .5)
      for (let j = 0; j < 6; j++) {
        q.copy(o).addScaledVector(a, quad[j][0]).addScaledVector(b, quad[j][1])
        const e = i * 18 + j * 3
        P[e] = q.x; P[e + 1] = q.y; P[e + 2] = q.z
        N[e] = nn.x * .7; N[e + 1] = nn.y * .7 + .5; N[e + 2] = nn.z * .7
        C[e] = col.r; C[e + 1] = col.g; C[e + 2] = col.b
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3))
    g.normalizeNormals(); put('leaf', g)
  }
  function flush(group) {
    for (const k in bags) {
      try {
        const g = mergeGeometries(bags[k], false), m = new THREE.Mesh(g, mats[k])
        m.name = 'petrol_' + k; m.castShadow = !noCast[k]; m.receiveShadow = k !== 'glass'
        if (k === 'glass') m.renderOrder = 5
        if (k === 'decal') m.renderOrder = 1
        group.add(m)
      } catch (e) { console.error('petrol merge ' + k, e) }
      delete bags[k]
    }
  }
  return { mats, atlas, put, at, box, bx, cyl, lathe, tube, extr, sign, cell, decal, foliage, flush }
}
