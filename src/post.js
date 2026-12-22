// Cinematic HDR pipeline: scene (MSAA4, half float, depth) -> AO -> SSR -> composite+haze -> bloom mips -> auto exposure
// -> light shafts -> merged tone pass (motion blur, dof, bloom, flare, curve, grade) -> FXAA+CAS+lens to screen.
import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { N8AOPass } from 'n8ao'
import * as S from './post_shaders.js'
export { WET_GLSL } from './wet.glsl.js'

// key: target mid level, ex: exposure clamp, cl: luminance clamp for metering, bloom, haze 1/m, hs sun in-scatter, shaft, flare, sat, con, vig, dry sheen, hi/sh split tone
const GRADE = {
  day:    { key: .30, ex: [.62, 1.35], cl: 6, bloom: .035, haze: 1.1e-4, hs: .22, shaft: .12, flare: .008, sat: 1.05, con: .52, vig: .32, dry: .30, hi: [1.015, 1.0, .975], sh: [-.008, .000, .012], sunC: [1, .93, .82] },
  golden: { key: .27, ex: [.55, 1.4], cl: 6, bloom: .06, haze: 2.6e-4, hs: .55, shaft: .26, flare: .012, sat: 1.10, con: .60, vig: .42, dry: .55, hi: [1.05, 1.0, .915], sh: [-.014, .004, .008], sunC: [1.25, .78, .42] },
  sunset: { key: .20, ex: [.6, 2.0],   cl: 5, bloom: .080, haze: 3.0e-4, hs: .55, shaft: .28, flare: .012, sat: 1.14, con: .56, vig: .45, dry: .55, hi: [1.05, .985, .93], sh: [-.016, .000, .030], sunC: [1.2, .62, .34] },
  rain:   { key: .23, ex: [.6, 1.7],   cl: 5, bloom: .085, haze: 5.5e-4, hs: .10, shaft: .10, flare: .004, sat: 1.02, con: .46, vig: .45, dry: .20, hi: [1.0, 1.0, 1.0],     sh: [-.012, .002, .018], sunC: [.8, .88, 1] },
  night:  { key: .075, ex: [.7, 2.2],  cl: 3, bloom: .095, haze: 1.6e-4, hs: .06, shaft: .05, flare: .006, sat: 1.12, con: .36, vig: .50, dry: .35, hi: [1.02, 1.0, .97],   sh: [-.010, .000, .020], sunC: [.5, .62, 1] },
}
const HF = THREE.HalfFloatType
const val = (u, d) => (u && u.value !== undefined ? u.value : d)

export function createPost(ctx, { hq = true, test = false } = {}) {
  const { renderer, scene, camera } = ctx, U = ctx.uniforms || {}
  const mk = (o = {}) => { const t = new THREE.WebGLRenderTarget(4, 4, { type: HF, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false, ...o }); return t }
  const sceneRT = mk({ depthBuffer: true, samples: hq ? 4 : 2 })
  sceneRT.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); sceneRT.depthTexture.minFilter = sceneRT.depthTexture.magFilter = THREE.NearestFilter
  const comp = mk(), ldr = mk({ type: THREE.UnsignedByteType }), aoRT = mk({ type: THREE.UnsignedByteType, format: THREE.RedFormat }), ssr = mk(), ssrB = mk(), sh0 = mk(), sh1 = mk()
  const NB = hq ? 6 : 5, down = [], up = []; for (let i = 0; i < NB; i++) { down.push(mk()); if (i < NB - 1) up.push(mk()) }
  const ex = [mk({ minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), mk({ minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })]; ex.forEach(t => t.setSize(1, 1)); let exI = 0

  // ---- shared uniforms
  const M = () => new THREE.Matrix4(), V3 = () => new THREE.Vector3(), V2 = () => new THREE.Vector2(), V4 = () => new THREE.Vector4()
  const sh = {
    tD: { value: sceneRT.depthTexture }, uIP: { value: camera.projectionMatrixInverse }, uMW: { value: camera.matrixWorld }, uNF: { value: V2() }, uP: { value: camera.projectionMatrix }, uV: { value: camera.matrixWorldInverse },
    tG: { value: null }, uG: { value: V4() }, uAsp: { value: 1 }, uFull: { value: V2() }, uSun: { value: V3() }, uFrame: { value: 0 }, uTime: U.uTime || { value: 0 }, uWet: U.uWet || { value: 0 }, uRain: U.uRain || { value: 0 }, uHQ: { value: hq ? 1 : 0 },
  }
  const mat = (fs, u) => new THREE.ShaderMaterial({ vertexShader: S.VS, fragmentShader: fs, uniforms: { ...sh, ...u }, depthTest: false, depthWrite: false, toneMapped: false })
  const v = (x = null) => ({ value: x })
  const mSSR = mat(S.SSR, { tS: v(sceneRT.texture), uDry: v(.3) }), mSB = mat(S.SSRBLUR, { tR: v(ssr.texture), uPx: v(V2()) })
  const mComp = mat(S.COMP, { tS: v(sceneRT.texture), tAO: v(aoRT.texture), tR: v(ssrB.texture), uEx: v(1), uHaze: v(1e-4), uHazeSun: v(.3), uCarOn: v(0), uFog: v(new THREE.Color()), uSunC: v(new THREE.Color()), uSunD: v(V3()), uCam: v(V3()), uCarI: v(M()) })
  const mDown = mat(S.DOWN, { tI: v(), uPx: v(V2()), uK: v(0) }), mUp = mat(S.UP, { tI: v(), tB: v(), uPx: v(V2()), uK: v(.68) }), mEx = mat(S.EXPO, { tI: v(), tPrev: v(), uE: v(V4()), uRate: v(1) })
  const mSh = mat(S.SHAFT, {}), mShB = mat(S.SHAFTB, { tI: v(sh0.texture) })
  const mTone = mat(S.TONE, { tC: v(comp.texture), tB0: v(down[0].texture), tB: v(up[0].texture), tF: v(up[2].texture), tL: v(sh1.texture), tE: v(), uPVP: v(M()), uCarD: v(M()), uMB: v(0), uBloom: v(.05), uDof: v(0), uShaft: v(0), uFlare: v(0), uSat: v(1), uCon: v(.4), uVig: v(.3), uGain: v(1), uShC: v(new THREE.Color()), uHi: v(V3()), uSh: v(V3()), uRes: v(V2()) })
  const mFin = mat(S.FINAL, { tI: v(ldr.texture), uPx: v(V2()), uSpeed: v(0), uSharp: v(.55), uGrain: v(.012) })
  const quad = new FullScreenQuad(mComp)
  const pass = (m, rt) => { quad.material = m; renderer.setRenderTarget(rt); quad.render(renderer) }

  // ---- AO: n8ao computes into its own half-res buffers, reading our scene depth, and writes only the AO term
  let ao = null
  if (hq) {
    ao = new N8AOPass(scene, camera, 4, 4); ao.autoDetectTransparency = false
    const c = ao.configuration; c.transparencyAware = false; ao.autoDetectTransparency = false
    Object.assign(c, { aoRadius: 2.4, distanceFalloff: 1, intensity: 2.3, gammaCorrection: false, halfRes: true, autoRenderBeauty: false, color: new THREE.Color(0, 0, 0) }); ao.setQualityMode('Medium'); c.renderMode = 1
    ao.beautyRenderTarget?.dispose?.(); ao.beautyRenderTarget = { texture: sceneRT.texture, depthTexture: sceneRT.depthTexture, setSize() {}, dispose() {} }
  }

  // ---- ground map around the camera: R = terrain height - base, G = distance to road edge
  const GN = 128, GS = 2.5, GR = GN * GS; let gCur = null, gJob = null
  const mkG = () => { const t = new THREE.DataTexture(new Uint16Array(GN * GN * 2), GN, GN, THREE.RGFormat, HF); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t }
  const gT = [mkG(), mkG()]; let gI = 0
  // distance to the road edge; planted medians (road on two opposite sides) count as soil, not as wet paving
  const DIR = [[1, 0], [0, 1], [.707, .707], [.707, -.707]]
  function edge(x, z) {
    if (!ctx.roadDist) return 0
    const d = ctx.roadDist(x, z).d
    if (d > .2 && d < 4) for (const [a, b] of DIR) { const l = 5.5; if (ctx.roadDist(x + a * l, z + b * l).d < 0 && ctx.roadDist(x - a * l, z - b * l).d < 0) return 9 }
    return Math.max(-9, Math.min(60, d))
  }
  function groundStep(px, pz, budget) {
    if (!gJob && (!gCur || Math.hypot(px - gCur.cx, pz - gCur.cz) > 28)) { const sp = ctx.car?.active ? ctx.car.vel : null; const cx = Math.round((px + (sp?.x || 0) * .8) / GS) * GS, cz = Math.round((pz + (sp?.z || 0) * .8) / GS) * GS; gJob = { cx, cz, i: 0, base: ctx.H ? ctx.H(cx, cz) : 0, t: gT[gI ^= 1] } }
    if (!gJob) return
    const J = gJob, D = J.t.image.data, x0 = J.cx - GR / 2, z0 = J.cz - GR / 2, t0 = performance.now(), hf = THREE.DataUtils.toHalfFloat
    while (J.i < GN) { const z = z0 + (J.i + .5) * GS; for (let i = 0; i < GN; i++) { const x = x0 + (i + .5) * GS, k = (J.i * GN + i) * 2; D[k] = hf(THREE.MathUtils.clamp((ctx.H ? ctx.H(x, z) : 0) - J.base, -900, 900)); D[k + 1] = hf(edge(x, z)) } J.i++; if (performance.now() - t0 > budget) break }
    if (J.i >= GN) { J.t.needsUpdate = true; gCur = J; gJob = null; sh.tG.value = J.t; sh.uG.value.set(x0, z0, 1 / GR, J.base) }
  }

  // ---- state
  const fake = test ? +(new URLSearchParams(location.search).get('postfake') || 0) : 0
  let G = GRADE.day, tod = null, W = 4, Hh = 4, frame = 0, settle = 20
  const prevVP = M(), prevPos = V3(), VP = M(), carM = M(), carP = M(), tmp = M(), one = new THREE.Vector3(1, 1, 1), s3 = V3(); let carWas = false, shutter = 0
  function setTime(n) {
    tod = n; G = GRADE[n] || GRADE.day; settle = Math.max(settle, 8)
    mEx.uniforms.uE.value.set(G.key, G.ex[0], G.ex[1], G.cl); const t = mTone.uniforms
    t.uBloom.value = G.bloom; t.uSat.value = G.sat; t.uCon.value = G.con; t.uVig.value = G.vig; t.uHi.value.set(...G.hi); t.uSh.value.set(...G.sh)
    mSSR.uniforms.uDry.value = G.dry; mComp.uniforms.uHaze.value = G.haze; mComp.uniforms.uHazeSun.value = G.hs; mComp.uniforms.uEx.value = Math.sqrt(G.ex[0] * G.ex[1])
  }
  function setSize(w, h, pr = 1) {
    W = Math.max(8, Math.floor(w * pr)); Hh = Math.max(8, Math.floor(h * pr)); const hw = W >> 1, hh = Hh >> 1
    sceneRT.setSize(W, Hh); comp.setSize(W, Hh); ldr.setSize(W, Hh)
    if (hq) { aoRT.setSize(W, Hh); ssr.setSize(hw, hh); ssrB.setSize(hw, hh); sh0.setSize(W >> 2, Hh >> 2); sh1.setSize(W >> 2, Hh >> 2); ao.setSize(W, Hh) }
    for (let i = 0; i < NB; i++) { const a = Math.max(2, W >> (i + 1)), b = Math.max(2, Hh >> (i + 1)); down[i].setSize(a, b); up[i]?.setSize(a, b) }
    sh.uFull.value.set(W, Hh); sh.uAsp.value = W / Hh; mSB.uniforms.uPx.value.set(1 / hw, 1 / hh); mTone.uniforms.uRes.value.set(W, Hh); mFin.uniforms.uPx.value.set(1 / W, 1 / Hh); settle = Math.max(settle, 6)
  }
  function chain() {
    // everything after the scene render
    if (hq) { ao.render(renderer, aoRT, null, 0, false); pass(mSSR, ssr); pass(mSB, ssrB) }
    pass(mComp, comp)
    let src = comp
    for (let i = 0; i < NB; i++) { mDown.uniforms.tI.value = src.texture; mDown.uniforms.uPx.value.set(1 / src.width, 1 / src.height); mDown.uniforms.uK.value = i === 0 ? .25 : 0; pass(mDown, down[i]); src = down[i] }
    for (let i = NB - 2; i >= 0; i--) { mUp.uniforms.tI.value = src.texture; mUp.uniforms.tB.value = down[i].texture; mUp.uniforms.uPx.value.set(1 / src.width, 1 / src.height); pass(mUp, up[i]); src = up[i] }
    const p = ex[exI], n = ex[exI ^= 1]; mEx.uniforms.tI.value = down[Math.min(3, NB - 1)].texture; mEx.uniforms.tPrev.value = p.texture; pass(mEx, n); mTone.uniforms.tE.value = n.texture
    if (mTone.uniforms.uShaft.value > .0005) { pass(mSh, sh0); pass(mShB, sh1) }
    pass(mTone, ldr); pass(mFin, null)
  }
  function render(dt = 1 / 60) {
    if (ctx.tod && ctx.tod !== tod) setTime(ctx.tod); else if (!tod) setTime('day')
    frame++; sh.uFrame.value = frame % 97; dt = Math.max(dt, 1 / 240)
    const car = ctx.car, carOn = !!(car && car.active && car.pos && car.quat), rain = val(U.uRain, 0), night = val(U.uNight, 0), sunD = val(U.uSunDir, null)
    camera.updateMatrixWorld(); const e = camera.matrixWorld.elements, cx = e[12], cy = e[13], cz = e[14]
    if (hq) groundStep(cx, cz, gCur ? .8 : 1e9)
    // premultiplied particles (fx smoke/spray): keep colour blending, let the unused alpha channel store transmittance so SSR/AO fade behind smoke
    if (hq && (frame === 2 || frame % 240 === 8)) scene.traverse(o => { const m = o.material; if (m && !Array.isArray(m) && m.transparent && !m.depthWrite && m.blending === THREE.CustomBlending && m.blendSrc === THREE.OneFactor && m.blendDst === THREE.OneMinusSrcAlphaFactor && m.blendSrcAlpha !== THREE.ZeroFactor) { m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor } })
    // scene
    const ac = renderer.autoClear, tm = renderer.toneMapping; renderer.autoClear = true
    renderer.setRenderTarget(sceneRT); renderer.render(scene, camera)
    renderer.autoClear = false
    const sm = renderer.shadowMap.autoUpdate, sn = renderer.shadowMap.needsUpdate; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false
    // matrices
    sh.uNF.value.set(camera.near, camera.far); VP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    const jump = frame < 3 || prevPos.distanceTo(s3.set(cx, cy, cz)) > 9 || carOn !== carWas
    if (carOn) { carP.copy(carM); carM.compose(car.pos, car.quat, one); if (jump) carP.copy(carM) }
    const mt = mTone.uniforms, mc = mComp.uniforms
    mt.uPVP.value.copy(jump ? VP : prevVP); mt.uCarD.value.identity(); mc.uCarOn.value = carOn ? 1 : 0
    if (carOn) { mc.uCarI.value.copy(carM).invert(); mt.uCarD.value.multiplyMatrices(carP, mc.uCarI.value) }
    prevVP.copy(VP); prevPos.set(cx, cy, cz); carWas = carOn
    const kmh = carOn ? Math.abs(car.kmh ?? (car.speed || 0) * 3.6) : 0, sp = Math.min(1, kmh / 180)
    shutter = carOn ? 1 / 240 + (1 / 85 - 1 / 240) * THREE.MathUtils.smoothstep(kmh, 8, 90) : 1 / 300
    mt.uMB.value = hq ? Math.min(1.2, shutter / dt) : 0; mt.uDof.value = hq && carOn ? .35 : 0; mFin.uniforms.uSpeed.value = sp
    if (fake > 0) { const f = s3.set(-e[8], -e[9], -e[10]).multiplyScalar(-fake / 3.6 * dt); tmp.copy(camera.matrixWorld); tmp.elements[12] += f.x; tmp.elements[13] += f.y; tmp.elements[14] += f.z; mt.uPVP.value.multiplyMatrices(camera.projectionMatrix, tmp.invert()); mt.uMB.value = 1 / 85 / dt; mt.uDof.value = .35; mFin.uniforms.uSpeed.value = Math.min(1, fake / 180) }
    // sun, haze
    const day = 1 - night, bgI = scene.backgroundIntensity ?? 1
    if (scene.fog) mc.uFog.value.copy(scene.fog.color); mc.uCam.value.set(cx, cy, cz)
    mc.uHaze.value = G.haze * (1 + rain * 2.2); mc.uSunC.value.setRGB(...G.sunC); mt.uShC.value.setRGB(...G.sunC)
    let vis = 0
    if (sunD) { mc.uSunD.value.copy(sunD).normalize(); const q = s3.copy(sunD).normalize().transformDirection(camera.matrixWorldInverse); if (q.z < -.05) { q.applyMatrix4(camera.projectionMatrix); vis = 1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(q.x), Math.abs(q.y)), 1, 1.8); sh.uSun.value.set(q.x * .5 + .5, q.y * .5 + .5, vis) } }
    mt.uShaft.value = hq ? G.shaft * vis * (1 - rain * .8) : 0; mt.uFlare.value = hq ? G.flare * (.35 + .65 * vis) : 0
    mEx.uniforms.uRate.value = settle > 0 ? 1 : 1 - Math.exp(-dt * 1.6); if (settle > 0) settle--
    chain()
    if (test && frame === 10 && /postbench/.test(location.search)) bench()
    renderer.shadowMap.autoUpdate = sm; renderer.shadowMap.needsUpdate = sn; renderer.autoClear = ac; renderer.toneMapping = tm; renderer.setRenderTarget(null)
  }
  function bench() {
    const gl = renderer.getContext(), px = new Uint8Array(4), hf = new Uint16Array(4)
    const sync = rt => { if (!rt) { renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) } else renderer.readRenderTargetPixels(rt, 0, 0, 1, 1, rt.texture.type === HF ? hf : px) }
    const run = (f, n, rt = null) => { f(); sync(rt); const r = []; for (let i = 0; i < n; i++) { const t = performance.now(); f(); sync(rt); r.push(performance.now() - t) } r.sort((a, b) => a - b); return +r[n >> 1].toFixed(2) }
    const o = { size: W + 'x' + Hh, sync: run(() => {}, 9), scene: run(() => { renderer.autoClear = true; renderer.setRenderTarget(sceneRT); renderer.render(scene, camera); renderer.autoClear = false }, 9, sceneRT), chain: run(chain, 21) }
    if (hq) { o.ssr = run(() => { pass(mSSR, ssr); pass(mSB, ssrB) }, 11, ssrB); o.aoComp = run(() => { ao.render(renderer, aoRT, null, 0, false); pass(mComp, comp) }, 11, comp) }
    o.comp = run(() => pass(mComp, comp), 11, comp); o.tone = run(() => pass(mTone, ldr), 11, ldr); o.fin = run(() => pass(mFin, null), 11)
    renderer.readRenderTargetPixels(ex[exI], 0, 0, 1, 1, hf); o.exposure = +THREE.DataUtils.fromHalfFloat(hf[0]).toFixed(3); o.tod = tod
    console.log('[stat] post ' + JSON.stringify(o)); chain()
  }
  const s0 = renderer.getSize(V2()); setSize(s0.x || 1280, s0.y || 720, renderer.getPixelRatio()); if (ctx.tod) setTime(ctx.tod)
  return { render, setSize, setTime, ao, grade: GRADE, uniforms: { tone: mTone.uniforms, final: mFin.uniforms, comp: mComp.uniforms, ssr: mSSR.uniforms }, targets: { sceneRT, comp, ssrB, aoRT, down, up } }
}
