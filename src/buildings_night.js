import * as THREE from 'three'
// Night city: light pools that relight the ground (dst * (1 + light)), lamp cones, working traffic lights, festive strings near the Belediye.
const PERIOD = 52, GREEN = 21, AMBER = 3 // seconds; the crossing road runs half a period later
export const signalState = (t, ph) => { const k = (((t + ph) % PERIOD) + PERIOD) % PERIOD; return k < GREEN ? 'green' : k < GREEN + AMBER ? 'amber' : k > PERIOD - 2 ? 'redamber' : 'red' }
export function createNight(ctx) {
  const { scene, H, data } = ctx, U = ctx.uniforms, uWet = U.uWet || { value: 0 }, uRain = U.uRain || { value: 0 }
  const only = new THREE.Group(); only.visible = false; scene.add(only)
  const rd = (x, z) => ctx.roadDist ? ctx.roadDist(x, z) : { d: 9, r: null }
  let built = false, lx = 1e9, lz = 1e9
  const sets = [] // instanced sets, compacted to what is near the player
  const track = (ig, arrs, n, R) => { const src = arrs.map(([k, a]) => [ig.attributes[k], a.slice(), ig.attributes[k].itemSize]); for (const q of src) q[0].setUsage(THREE.DynamicDrawUsage); const X = src[0]; sets.push(p => { let m = 0; for (let i = 0; i < n; i++) { const s = X[2], dx = X[1][i * s] - p.x, dz = X[1][i * s + 2] - p.z; if (dx * dx + dz * dz > R * R) continue; for (const [at, a, w] of src) for (let c = 0; c < w; c++) at.array[m * w + c] = a[i * w + c]; m++ } ig.instanceCount = m; for (const [at, , w] of src) { at.clearUpdateRanges(); at.addUpdateRange(0, m * w); at.needsUpdate = true } }) }

  function pools(lamps, shops) {
    const n = lamps.length + shops.length; if (!n) return
    const g = new THREE.PlaneGeometry(1, 1, 4, 4).rotateX(-Math.PI / 2), ig = new THREE.InstancedBufferGeometry(); ig.index = g.index; ig.setAttribute('position', g.attributes.position)
    const aP = new Float32Array(n * 4), aS = new Float32Array(n * 4), aH = new Float32Array(n * 4), aC = new Float32Array(n * 4), c = new THREE.Color(), wm = new THREE.Color('#ffc890'), cl = new THREE.Color('#ffe2b8')
    const put = (i, x, z, sx, sz, ca, sa, col, type) => { const h = H(x, z); aP.set([x, h, z, type], i * 4); aS.set([sx, sz, ca, sa], i * 4); const f = (u, v) => { const a = u * sx * .5, b = v * sz * .5; return H(x + a * ca + b * sa, z - a * sa + b * ca) - h }; aH.set([f(-1, -1), f(1, -1), f(-1, 1), f(1, 1)], i * 4); aC.set([col.r, col.g, col.b, (Math.sin(x * 12.9 + z * 78.2) * 43758.5 % 1 + 1) % 1], i * 4) }
    lamps.forEach((l, i) => put(i, l.x, l.z, 31, 31, 1, 0, l.warm > .6 ? cl : wm, 0))
    shops.forEach((s, i) => { const h = Math.abs(Math.sin(s.x * 3.7 + s.z * 9.1)); c.set(s.bg || '#fff').lerp(h < .5 ? cl : new THREE.Color('#e8f3ff'), .72); put(lamps.length + i, s.x + s.nx * 3.6, s.z + s.nz * 3.6, s.w * 1.25, 7.2, s.nz, s.nx, c, 1) })
    for (const [k, a] of [['aP', aP], ['aS', aS], ['aH', aH], ['aC', aC]]) ig.setAttribute(k, new THREE.InstancedBufferAttribute(a, 4)); track(ig, [['aP', aP], ['aS', aS], ['aH', aH], ['aC', aC]], n, 380)
    const m = new THREE.ShaderMaterial({ uniforms: { uNight: U.uNight, uWet }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -10, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, ...(shops.length ? { blendSrc: THREE.OneFactor } : {}), // lamps relight the ground, shop spill is added on top
      vertexShader: `attribute vec4 aP;attribute vec4 aS;attribute vec4 aH;attribute vec4 aC;varying vec2 vQ;varying vec4 vC;varying float vT;
void main(){vec2 q=position.xz*2.;vQ=q;vC=aC;vT=aP.w;vec2 l=position.xz*aS.xy;vec2 w=vec2(l.x*aS.z+l.y*aS.w,-l.x*aS.w+l.y*aS.z);
vec2 e=q*.5+.5;float h=mix(mix(aH.x,aH.y,e.x),mix(aH.z,aH.w,e.x),e.y);h-=dot(aH,vec4(.25))*(1.-q.x*q.x)*(1.-q.y*q.y);
vec4 p=viewMatrix*vec4(aP.x+w.x,aP.y+h+(vT>.5?.05:.17),aP.z+w.y,1.);gl_Position=projectionMatrix*p;
float bias=vT>.5?.02+.014*length(p.xyz):.25+.055*length(p.xyz);vec4 pb=projectionMatrix*(p+vec4(0.,0.,min(bias,-p.z*.5),0.));if(p.z<-.4)gl_Position.z=pb.z/pb.w*gl_Position.w;if(-p.z>420.||(vT>.5&&-p.z>240.))gl_Position=vec4(2.,2.,2.,1.);}`,
      fragmentShader: `varying vec2 vQ;varying vec4 vC;varying float vT;uniform float uNight;uniform float uWet;
void main(){float k;if(vT<.5){float d=length(vQ);k=pow(max(0.,1.-d),1.7)*10.*(1.-.35*smoothstep(.22,.0,d));}
else{float x=abs(vQ.x),y=vQ.y*.5+.5;float bars=.72+.28*smoothstep(.02,.07,abs(fract(vQ.x*1.5+.25)-.5));k=smoothstep(1.,.45+.25*y,x)*exp(-y*2.5)*smoothstep(1.,.6,y)*.17*mix(bars,1.,y)*(vC.a<.16?.12:.55+.7*vC.a);}
gl_FragColor=vec4(vC.rgb*k*uNight*(1.+.35*uWet),1.);}` })
    const q = new THREE.Mesh(ig, m); q.frustumCulled = false; q.renderOrder = 1; q.name = 'night-pools'; only.add(q)
  }
  function cones(lamps) {
    if (!lamps.length) return
    const g = new THREE.CylinderGeometry(.06, 1, 1, 14, 4, true).translate(0, -.5, 0), ig = new THREE.InstancedBufferGeometry(); ig.index = g.index; ig.setAttribute('position', g.attributes.position); ig.setAttribute('normal', g.attributes.normal)
    const a = new Float32Array(lamps.length * 4), w = new Float32Array(lamps.length); lamps.forEach((l, i) => { a.set([l.x, l.y - .06, l.z, l.y - l.g], i * 4); w[i] = l.warm }); ig.setAttribute('aL', new THREE.InstancedBufferAttribute(a, 4)); ig.setAttribute('aW', new THREE.InstancedBufferAttribute(w, 1)); track(ig, [['aL', a], ['aW', w]], lamps.length, 280)
    const m = new THREE.ShaderMaterial({ uniforms: { uNight: U.uNight, uWet, uRain }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 aL;attribute float aW;varying float vH,vD,vW;varying vec3 vN,vV;void main(){vH=-position.y;vW=aW;vec3 p=vec3(position.x*aL.w*.52,position.y*aL.w,position.z*aL.w*.52)+aL.xyz;vec4 v=viewMatrix*vec4(p,1.);vD=length(v.xyz);vV=-v.xyz;vN=mat3(viewMatrix)*normal;gl_Position=projectionMatrix*v;if(vD>300.)gl_Position=vec4(2.,2.,2.,1.);}`,
      fragmentShader: `varying float vH,vD,vW;varying vec3 vN,vV;uniform float uNight,uWet,uRain;void main(){float e=abs(dot(normalize(vN),normalize(vV)));float a=pow(e,2.4)*(pow(1.-vH,2.4)*.17+.012*(1.-vH));a*=smoothstep(5.,24.,vD)*(1.-smoothstep(190.,290.,vD))*uNight*(1.+1.8*uRain+.5*uWet);gl_FragColor=vec4(mix(vec3(1.,.66,.34),vec3(1.,.86,.64),step(.6,vW))*a,1.);}` })
    const q = new THREE.Mesh(ig, m); q.frustumCulled = false; q.renderOrder = 6; q.name = 'lamp-cones'; only.add(q)
  }

  // ---------- traffic lights: clusters of main-road junction nodes, one mast per inbound approach
  function signals() {
    const main = data.roads.filter(r => /^(primary|secondary|tertiary|trunk)$/.test(r.k)), nodes = new Map(), J = []
    for (const r of main) r.p.forEach((p, i) => { const k = Math.round(p[0]) + '_' + Math.round(p[1]); let a = nodes.get(k); if (!a) nodes.set(k, a = { x: p[0], z: p[1], n: 0, w: 0 }); a.n += (i ? 1 : 0) + (i < r.p.length - 1 ? 1 : 0); a.w += r.k === 'tertiary' ? 1 : 2 })
    const list = [...nodes.values()].filter(a => a.n > 2).sort((a, b) => b.w - a.w)
    for (const a of list) { const c = J.find(c => Math.hypot(c.x - a.x, c.z - a.z) < 34); if (c) { c.m.push(a); c.x = c.m.reduce((s, q) => s + q.x, 0) / c.m.length; c.z = c.m.reduce((s, q) => s + q.z, 0) / c.m.length; c.w += a.w } else J.push({ x: a.x, z: a.z, m: [a], w: a.w }) }
    const out = []
    J.sort((a, b) => b.w - a.w).filter(j => Math.hypot(j.x, j.z) < 900).slice(0, 14).forEach((j, ji) => {
      const Rr = Math.min(34, Math.max(...j.m.map(q => Math.hypot(q.x - j.x, q.z - j.z)))) + 11
      for (const r of main) for (let i = 0; i < r.p.length - 1; i++) for (const s of r.o === 1 ? [1] : [1, -1]) {
        const a = s > 0 ? r.p[i] : r.p[i + 1], b = s > 0 ? r.p[i + 1] : r.p[i], da = Math.hypot(a[0] - j.x, a[1] - j.z), db = Math.hypot(b[0] - j.x, b[1] - j.z); if (!(da >= Rr && db < Rr)) continue
        let lo = 0, hi = 1; for (let k = 0; k < 14; k++) { const t = (lo + hi) / 2; Math.hypot(a[0] + (b[0] - a[0]) * t - j.x, a[1] + (b[1] - a[1]) * t - j.z) >= Rr ? lo = t : hi = t }
        const x = a[0] + (b[0] - a[0]) * lo, z = a[1] + (b[1] - a[1]) * lo, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L; if ((j.x - x) * dx + (j.z - z) * dz < Rr * .55) continue
        const o = r.w / 2 + .7, X = x - dz * o, Z = z + dx * o; if (ctx.buildingAt?.(X, Z) || rd(X, Z).d < .15 || out.some(q => Math.hypot(q.x - X, q.z - Z) < 7)) continue
        const group = Math.abs(dx) > Math.abs(dz) ? 1 : 0; out.push({ x: X, z: Z, dx, dz, w: r.w, ph: ji * 7.3 + group * PERIOD / 2, stop: [x, z] })
      }
    })
    if (!out.length) return out
    const P = [], N = [], C = [], A = [], I = [], col = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b] }
    const add = (g, c, l) => { const o = P.length / 3, p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(...c); A.push(l) } for (let i = 0; i < g.index.count; i++) I.push(o + g.index.getX(i)); g.dispose() }
    const galv = col('#9da3a4'), dark = col('#121416'), yel = col('#d8a91c'), box = (w, h, d, x, y, z, c) => add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c, -1)
    const headAt = (x, y, z, back) => { box(.34, 1.02, .22, x, y, z, dark); if (back) box(.62, 1.3, .03, x, y, z - .1, dark); [.32, 0, -.32].forEach((dy, k) => { add(new THREE.CircleGeometry(.118, 18).translate(x, y + dy, z + .125), [.02, .02, .02], k); add(new THREE.CylinderGeometry(.14, .14, .17, 12, 1, true, Math.PI * .5, Math.PI).rotateX(Math.PI / 2).translate(x, y + dy, z + .19), dark, -1) }) }
    add(new THREE.CylinderGeometry(.07, .11, 6, 10).translate(0, 3, 0), galv, -1); add(new THREE.CylinderGeometry(.17, .19, .5, 10).translate(0, .25, 0), col('#77736c'), -1); add(new THREE.CylinderGeometry(.045, .065, 4.4, 8).rotateZ(Math.PI / 2 - .05).translate(-2.15, 5.9, 0), galv, -1)
    for (const y of [.75, 1.15]) add(new THREE.CylinderGeometry(.112, .112, .2, 10).translate(0, y, 0), yel, -1); headAt(0, 2.75, .2, 0); headAt(-3.9, 5.45, .16, 1); box(.22, .3, .16, .02, 1.2, .14, yel)
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aL', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(I)
    g.setAttribute('aPh', new THREE.InstancedBufferAttribute(new Float32Array(out.map(o => o.ph)), 1))
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .25, side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'traffic-1'
    m.onBeforeCompile = s => { s.uniforms.uTime = U.uTime; s.uniforms.uNight = U.uNight
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aL;attribute float aPh;varying float vL;varying float vPh;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=aL;vPh=aPh;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime,uNight;varying float vL,vPh;').replace('#include <emissivemap_fragment>', `if(vL>-.5){float k=mod(uTime+vPh,${PERIOD}.);float G=step(k,${GREEN}.),Y=step(${GREEN}.,k)*step(k,${GREEN + AMBER}.),RA=step(${PERIOD - 2}.,k);
float on=vL<.5?1.-G-Y:(vL<1.5?max(Y,RA):G);vec3 c=vL<.5?vec3(1.,.045,.02):(vL<1.5?vec3(1.,.48,.03):vec3(.03,1.,.42));totalEmissiveRadiance+=c*mix(.03,mix(1.5,9.,uNight),on);}`) }
    const im = new THREE.InstancedMesh(g, m, out.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(1, 1, 1)
    out.forEach((o, i) => { im.setMatrixAt(i, M.compose(new THREE.Vector3(o.x, H(o.x, o.z) + .05, o.z), Q.setFromAxisAngle(Y, Math.atan2(-o.dx, -o.dz)), S)); o.state = () => signalState(U.uTime.value, o.ph); try { ctx.addCollider?.({ x: o.x, z: o.z, r: .16 }) } catch { } })
    im.computeBoundingSphere(); im.name = 'traffic-lights'; im.receiveShadow = true; scene.add(im); return out
  }

  // ---------- festive strings over the bulvar in front of the Belediye
  function festive() {
    const sh = data.roads.filter(r => /Seyit Harun Bul/.test(r.n || '') && r.o === 1 && r.p.length > 1), P = [], C = [], T = [], I = []; let spans = 0
    const quad = (a, b, c, d, col, t) => { const o = P.length / 3; for (const p of [a, b, c, d]) { P.push(...p); C.push(...col); T.push(t) } I.push(o, o + 1, o + 2, o, o + 2, o + 3) }
    const bulb = (x, y, z, r, col, t) => { const o = P.length / 3; for (const [a, b, c] of [[r, 0, 0], [-r, 0, 0], [0, r * 1.3, 0], [0, -r * 1.3, 0], [0, 0, r], [0, 0, -r]]) { P.push(x + a, y + b, z + c); C.push(...col); T.push(t) } for (const f of [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]]) I.push(o + f[0], o + f[1], o + f[2]) }
    const warm = [1, .62, .26], COL = [[1, .62, .26], [1, .06, .04], [1, .62, .26], [.05, .8, .25], [1, .62, .26], [.06, .3, 1]], wire = [.02, .02, .022]
    const at = z => { let best = null; for (const r of sh) for (let i = 0; i < r.p.length - 1; i++) { const a = r.p[i], b = r.p[i + 1]; if ((a[1] - z) * (b[1] - z) > 0 || a[1] === b[1]) continue; const t = (z - a[1]) / (b[1] - a[1]), x = a[0] + (b[0] - a[0]) * t; if (!best) best = [x, x, r.w, r.w]; else { if (x < best[0]) { best[0] = x; best[2] = r.w } if (x > best[1]) { best[1] = x; best[3] = r.w } } } return best }
    for (let z = -172; z <= -76; z += 12) {
      const q = at(z); if (!q) continue; let x0 = q[0] - q[2] / 2 - .8, x1 = q[1] + q[3] / 2 + .8; if (x1 - x0 < 9 || x1 - x0 > 46) continue; for (let k = 0; k < 8 && rd(x0, z).d < .3; k++) x0 -= .5; for (let k = 0; k < 8 && rd(x1, z).d < .3; k++) x1 += .5
      if (ctx.buildingAt?.(x0, z) || ctx.buildingAt?.(x1, z)) continue; const yt = Math.max(H(x0, z), H(x1, z)) + 7.4, L = x1 - x0, n = Math.round(L / .42), Y = t => yt - 1.15 * 4 * t * (1 - t)
      for (const x of [x0, x1]) { const g = H(x, z), r = .055; for (let k = 0; k < 4; k++) { const a = k * 1.5708, b = a + 1.5708; quad([x + Math.cos(a) * r, g, z + Math.sin(a) * r], [x + Math.cos(b) * r, g, z + Math.sin(b) * r], [x + Math.cos(b) * r, yt + .2, z + Math.sin(b) * r], [x + Math.cos(a) * r, yt + .2, z + Math.sin(a) * r], [.10, .105, .11], -1) } try { ctx.addCollider?.({ x, z, r: .1 }) } catch { } }
      for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1) / n; quad([x0 + L * t, Y(t), z], [x0 + L * u, Y(u), z], [x0 + L * u, Y(u) + .022, z], [x0 + L * t, Y(t) + .022, z], wire, -1); bulb(x0 + L * t, Y(t) - .07, z, .05, COL[(i + spans) % 6], i + spans * 7)
        if (i % 3 === 1) for (let k = 1; k < 2 + (i * 7 + spans * 3) % 4; k++) bulb(x0 + L * t, Y(t) - .07 - k * .24, z, .032, warm, 200 + i * 3 + k) }
      if (spans % 2 === 0) { const cx = (x0 + x1) / 2, cy = Y(.5) - 1.25; for (let k = 0; k < 26; k++) { const a = .62 + k / 25 * 5.04; bulb(cx - .2 + Math.cos(a) * .78, cy + Math.sin(a) * .78, z, .042, [1, .05, .03], 500 + k) } for (let k = 0; k < 18; k++) { const a = .85 + k / 17 * 4.58; bulb(cx + .02 + Math.cos(a) * .58, cy + Math.sin(a) * .58, z, .036, [1, .05, .03], 540 + k) } for (let k = 0; k < 10; k++) { const a = k * .6283 + .314, r = k & 1 ? .13 : .3; bulb(cx + .78 + Math.cos(a) * r, cy + Math.sin(a) * r, z, .042, [1, .9, .75], 570) } }
      spans++
    }
    if (!P.length) return 0
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1)); g.setIndex(I)
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'festive-1'
    m.onBeforeCompile = s => { s.uniforms.uTime = U.uTime; s.uniforms.uNight = U.uNight
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aT;varying float vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=aT;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime,uNight;varying float vT;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat fb=step(-.5,vT);float tw=.72+.28*sin(uTime*2.2+vT*1.9);diffuseColor.rgb*=mix(1.,mix(.55,9.*tw,uNight),fb);') }
    const q = new THREE.Mesh(g, m); q.name = 'festive'; scene.add(q); return spans
  }
  return { update(dt, pos) {
    if (!built && ctx.signs && ctx.signs.lamps) { built = true; const s = ctx.signs, t = performance.now(); for (const [n, f] of [['pools', () => pools(s.lamps, [])], ['spill', () => pools([], s.shops.filter(q => Math.hypot(q.x, q.z) < 1500))], ['cones', () => cones(s.lamps)], ['signals', () => { s.traffic = signals() }], ['festive', () => { s.festive = festive() }]]) try { f() } catch (e) { console.warn('night ' + n, e.stack || e) } console.log(`[stat] night: ${s.lamps.length} lamps, ${s.shops.length} shops, ${(s.traffic || []).length} signals, ${s.festive} light strings, ${Math.round(performance.now() - t)} ms`) }
    only.visible = U.uNight.value > .02
    if (only.visible && pos && Math.hypot(pos.x - lx, pos.z - lz) > 30) { lx = pos.x; lz = pos.z; for (const f of sets) f(pos) }
  } }
}
