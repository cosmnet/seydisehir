// Driving HUD in the language of Turkish road signs: the rev counter is the round blue mandatory sign, the gear a
// house-number tile, the lap guide a direction plate, the speed camera the red-ringed 50.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const BLUE = '#123f8c', RED = '#d8262c', INK = '#f6f4ee', AMBER = '#ffd34d', FONT = '"Avenir Next","Segoe UI",system-ui,sans-serif'
const CSS = `
#ch{position:fixed;inset:0;z-index:2;pointer-events:none;color:${INK};opacity:0;visibility:hidden;transition:opacity .35s,visibility .35s;font-variant-numeric:tabular-nums;--d:clamp(176px,31vmin,264px);--m:24px}
#ch.on{opacity:1;visibility:visible}body.ch-drive #keys,body.ch-drive #stick{display:none!important}
#ch .plate{position:absolute}
#ch-dial{position:absolute;right:max(var(--m),env(safe-area-inset-right));bottom:max(var(--m),env(safe-area-inset-bottom));width:var(--d);height:var(--d);filter:drop-shadow(0 7px 16px #0007)}
#ch-rec{position:absolute;right:calc(var(--d) + 40px);bottom:28px;text-align:right;font-size:13px;line-height:1.5;text-shadow:0 1px 3px #000c;white-space:nowrap}#ch-rec b{font-weight:700;font-size:15px}
#ch-lap{left:50%;top:24px;transform:translateX(-50%);display:none;align-items:center;gap:14px;padding:9px 20px 8px 12px;white-space:nowrap}#ch-lap.on{display:flex}
#ch-lap canvas{width:54px;height:54px;display:block}#ch-lap .t{font-size:30px;line-height:1.05;font-weight:700;min-width:5.2ch}#ch-lap .s{font-size:13px;font-weight:500;opacity:.88;line-height:1.3}
#ch-lap .g{padding-left:14px;border-left:2px solid #ffffff59;font-size:22px;font-weight:700;line-height:1.1;min-width:4.6ch}#ch-lap .g small{display:block;font-size:12px;font-weight:500;opacity:.85}
#ch-drift{left:50%;top:21%;transform:translate(-50%,-8px) scale(.97);opacity:0;transition:opacity .18s,transform .22s cubic-bezier(.2,.8,.3,1),background .12s;min-width:214px;padding:8px 16px 12px;display:grid;grid-template-columns:1fr auto;align-items:center;column-gap:14px;overflow:hidden}
#ch-drift.on{opacity:1;transform:translate(-50%,0)}#ch-drift.bad{background:${RED};box-shadow:inset 0 0 0 2px #fff,0 0 0 2px ${RED},0 6px 18px #0006}
#ch-drift .n{font-size:38px;line-height:1;font-weight:700;letter-spacing:-.01em}#ch-drift .l{font-size:14px;font-weight:600}#ch-drift .x{grid-row:1/3;grid-column:2;background:#fff;color:${BLUE};border-radius:3px;font-size:24px;font-weight:800;padding:7px 11px 5px;line-height:1;align-self:center}#ch-drift.bad .x{color:${RED}}
#ch-drift i{position:absolute;left:6px;right:6px;bottom:5px;height:3px;background:#fff;transform-origin:left;transform:scaleX(0)}
#ch-pop{position:absolute;left:50%;top:calc(21% + 96px);transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:5px;font-size:17px;font-weight:700;text-shadow:0 1px 4px #000d,0 0 1px #000a}#ch-pop span{transition:opacity .4s,transform .4s;animation:chp .22s cubic-bezier(.2,.8,.3,1)}#ch-pop span.go{opacity:0;transform:translateY(-8px)}@keyframes chp{from{opacity:0;transform:translateY(8px)}}
#ch-radar{position:absolute;left:max(24px,env(safe-area-inset-left));top:104px;display:flex;align-items:center;gap:12px;opacity:0;transform:translateX(-10px);transition:.25s;text-shadow:0 1px 3px #000c;font-size:14px;font-weight:600;line-height:1.3}#ch-radar.on{opacity:1;transform:none}
#ch-radar em{font-style:normal;width:58px;height:58px;border-radius:50%;background:#fff;box-shadow:inset 0 0 0 7px ${RED},0 0 0 1.5px #fff,0 5px 14px #0006;color:#17191b;display:grid;place-items:center;font-size:24px;font-weight:800;text-shadow:none;letter-spacing:-.04em}#ch-radar b{display:block;font-size:21px;font-weight:700}
#ch-count{position:absolute;left:50%;top:40%;width:176px;height:176px;margin:-88px;border-radius:50%;background:${BLUE};box-shadow:inset 0 0 0 5px ${BLUE},inset 0 0 0 11px #fff,0 12px 34px #0007;display:none;place-items:center;font-size:96px;font-weight:700;line-height:1;letter-spacing:-.03em}#ch-count.on{display:grid;animation:chc .28s cubic-bezier(.2,.8,.3,1)}#ch-count.w{font-size:50px;letter-spacing:-.02em}@keyframes chc{from{transform:scale(1.14);opacity:.3}}
#ch-flash{position:absolute;inset:0;background:#fff;opacity:0}#ch-flash.go{animation:chf .42s ease-out}@keyframes chf{0%{opacity:.78}100%{opacity:0}}
#ch-keys{position:absolute;left:24px;bottom:20px;font-size:13px;display:flex;flex-wrap:wrap;gap:4px 16px;max-width:min(52vw,calc(100vw - var(--d) - 230px));text-shadow:0 1px 3px #000a}#ch-keys b{font-weight:700}
#ch-touch{display:none}#ch-touch button{position:absolute;pointer-events:auto;touch-action:none;border:0;display:grid;place-items:center;font-size:15px;color:#fff;-webkit-tap-highlight-color:transparent;opacity:.86}#ch-touch button.dn{background:#1a52b3;opacity:1}
#ch-touch svg{width:44%;fill:none;stroke:#fff;stroke-width:3.4;stroke-linecap:round;stroke-linejoin:round}
@media(max-width:900px),(max-height:560px){#ch-lap .t{font-size:22px}#ch-lap .g{font-size:17px}#ch-lap canvas{width:40px;height:40px}#ch-drift .n{font-size:28px}#ch-drift{min-width:180px}#ch-radar em{width:46px;height:46px;font-size:19px;box-shadow:inset 0 0 0 5.5px ${RED},0 0 0 1.5px #fff}#ch-rec{display:none}}
@media(max-width:720px){#ch-lap{top:84px}#ch-drift{top:27%}#ch-pop{top:calc(27% + 78px)}#ch-radar{top:150px}#ch-keys{display:none}}
body.ch-touch #ch{--d:clamp(128px,27vmin,176px)}body.ch-touch #ch-touch{display:block}body.ch-touch #ch-keys,body.ch-touch #ch-rec{display:none}body.ch-touch #ch-dial{right:50%;transform:translateX(50%);bottom:10px}
#ch-touch .sl,#ch-touch .sr{width:84px;height:84px;bottom:30px;border-radius:50%}#ch-touch .sl{left:max(18px,env(safe-area-inset-left))}#ch-touch .sr{left:calc(max(18px,env(safe-area-inset-left)) + 98px)}#ch-touch .gas{right:max(18px,env(safe-area-inset-right));bottom:26px;width:72px;height:128px}#ch-touch .brk{right:calc(max(18px,env(safe-area-inset-right)) + 86px);bottom:26px;width:72px;height:80px}#ch-touch .hb{right:calc(max(18px,env(safe-area-inset-right)) + 86px);bottom:116px;width:72px;height:38px;font-size:13px;padding:0}
#ch-touch .k{height:34px;padding:0 12px;font-size:13px;bottom:128px;left:max(18px,env(safe-area-inset-left))}#ch-touch .k2{left:calc(max(18px,env(safe-area-inset-left)) + 52px)}#ch-touch .k3{left:calc(max(18px,env(safe-area-inset-left)) + 134px)}body.ch-touch.ch-drive #mbtn{display:block;bottom:auto;top:24px;right:230px}
@media(max-width:900px),(max-height:560px){body.ch-drive #ch-count{width:116px;height:116px;margin:-58px;top:44%;font-size:62px;box-shadow:inset 0 0 0 4px #123f8c,inset 0 0 0 8px #fff,0 10px 26px #0007}body.ch-drive #ch-count.w{font-size:34px}body.ch-drive #mini{width:104px;height:104px}body.ch-drive #next{display:none}body.ch-touch.ch-drive #mbtn{top:auto;bottom:168px;right:max(18px,env(safe-area-inset-right));padding:6px 12px;font-size:13px}}
body.ch-touch.ch-drive #toast{bottom:calc(clamp(128px,27vmin,176px) + 22px);font-size:14px}
@media(orientation:portrait){body.ch-touch #ch-dial{bottom:178px}body.ch-touch.ch-drive #toast{bottom:calc(clamp(128px,27vmin,176px) + 194px)}}
@media(prefers-reduced-motion:reduce){#ch-flash.go,#ch-count.on,#ch-pop span{animation:none!important}}`

const tr = n => Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, '.')
const clockT = t => { t = Math.max(0, t); const m = t / 60 | 0, s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + (Math.floor(s * 10) / 10).toFixed(1).replace('.', ',') }
const signed = d => (d < 0 ? '−' : '+') + Math.abs(d).toFixed(2).replace('.', ',')
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { } }

// ---------------------------------------------------------------- route on the real road graph
function makeRoute(data) {
  const nodes = [], ix = new Map(), id = p => { const k = p[0].toFixed(1) + ',' + p[1].toFixed(1); let i = ix.get(k); if (i === undefined) { i = nodes.length; ix.set(k, i); nodes.push({ x: p[0], z: p[1], e: [] }) } return i }
  for (const r of data.roads) {
    if (!/^(primary|secondary|tertiary|residential|unclassified)/.test(r.k)) continue
    const P = r.p, L = P[P.length - 1], ring = P.length > 5 && Math.hypot(P[0][0] - L[0], P[0][1] - L[1]) < .2 // closed way = roundabout: counter-clockwise only
    for (let i = 0; i < P.length - 1; i++) { const a = id(P[i]), b = id(P[i + 1]); if (a === b) continue; const l = Math.hypot(P[i][0] - P[i + 1][0], P[i][1] - P[i + 1][1]), c = l * (/^(prim|sec)/.test(r.k) ? 1 : 1.8); nodes[a].e.push([b, c, r]); if (!r.o && !ring) nodes[b].e.push([a, c, r]) }
  }
  const near = (x, z) => { let b = 0, d = 1e9; nodes.forEach((n, i) => { const q = Math.hypot(n.x - x, n.z - z); if (q < d && n.e.length) { d = q; b = i } }); return b }
  const path = (s, t) => { const D = new Float64Array(nodes.length).fill(1e9), F = new Int32Array(nodes.length).fill(-1), W = new Array(nodes.length), done = new Uint8Array(nodes.length), open = [s]; D[s] = 0; while (open.length) { let q = 0; for (let i = 1; i < open.length; i++) if (D[open[i]] < D[open[q]]) q = i; const u = open.splice(q, 1)[0]; if (done[u]) continue; if (u === t) break; done[u] = 1; for (const [v, c, r] of nodes[u].e) if (D[u] + c < D[v]) { D[v] = D[u] + c; F[v] = u; W[v] = r; open.push(v) } } if (t !== s && F[t] < 0) return null; const o = []; for (let u = t; u !== s; u = F[u]) o.unshift([nodes[u].x, nodes[u].z, W[u]]); return o }
  // boulevard south, roundabout, Atatürk Caddesi north, M. Egemenlik Caddesi back to the boulevard
  const via = [[9.29, -181.16], [16.74, 10.5], [39.26, 120.34], [96.54, 343.07], [-176.77, 276.53], [-205.04, -44.26], [-162.36, -73.26], [-26.25, -197.79], [9.29, -181.16]].map(p => near(p[0], p[1]))
  const raw = [[nodes[via[0]].x, nodes[via[0]].z, null]]; for (let i = 0; i + 1 < via.length; i++) { const q = path(via[i], via[i + 1]); if (!q) return null; raw.push(...q) } raw[0][2] = raw[1][2]
  // resample every 4 m
  const pts = []; let s = 0, nxt = 0; for (let i = 0; i + 1 < raw.length; i++) { const a = raw[i], b = raw[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); while (l > 0 && nxt <= s + l) { const t = (nxt - s) / l; pts.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, r: b[2] }); nxt += 4 } s += l }
  return { pts, len: pts.length * 4 }
}
function gateAt(R, x, z, H) {
  let b = 0, d = 1e9; R.pts.forEach((p, i) => { const q = Math.hypot(p.x - x, p.z - z); if (q < d) { d = q; b = i } }); const N = R.pts.length, p = R.pts[b], a = R.pts[(b - 2 + N) % N], c = R.pts[(b + 2) % N], l = Math.hypot(c.x - a.x, c.z - a.z) || 1
  return { i: b, x: p.x, z: p.z, dx: (c.x - a.x) / l, dz: (c.z - a.z) / l, w: p.r?.w || 8, name: p.r?.n || '', y: H(p.x, p.z) }
}

// ---------------------------------------------------------------- 3D gates
function tube(out, a, b, r, n = 5, r2 = r) { const d = new THREE.Vector3().subVectors(b, a), l = d.length(), g = new THREE.CylinderGeometry(r2, r, l, n, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); out.push(g) }
function gateGeo(ctx, G, row, isStart) {
  // local frame: X across the road, Y up, Z along travel. Lattice aluminium legs and beam, enamel board, feather flags
  const st = [], bd = [], fl = [], V = (x, y, z) => new THREE.Vector3(x, y, z), hw = G.w / 2 + .75, top = 6.1, s = .15
  const rx = -G.dz, rz = G.dx, M = new THREE.Matrix4().makeBasis(V(-rx, 0, -rz), V(0, 1, 0), V(G.dx, 0, G.dz)).setPosition(G.x, 0, G.z)
  const yL = ctx.H(G.x - rx * -hw, G.z - rz * -hw), yR = ctx.H(G.x - rx * hw, G.z - rz * hw), y0 = Math.max(yL, yR)
  const lattice = (a, b, u, v) => { const L = a.distanceTo(b), n = Math.max(2, Math.round(L / .55)), c = [[1, 1], [1, -1], [-1, -1], [-1, 1]], at = (k, t) => a.clone().lerp(b, t).addScaledVector(u, c[k][0] * s).addScaledVector(v, c[k][1] * s); for (let k = 0; k < 4; k++) { tube(st, at(k, 0), at(k, 1), .026, 6); for (let i = 0; i < n; i++) { const o = (i + k) & 1; tube(st, at(o ? k : (k + 1) % 4, i / n), at(o ? (k + 1) % 4 : k, (i + 1) / n), .011, 4) } } }
  const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1)
  for (const q of [-1, 1]) { const g = (q < 0 ? yL : yR) - .1; lattice(V(q * hw, g, 0), V(q * hw, y0 + top, 0), X, Z); const f = new THREE.BoxGeometry(.95, .16, .95); f.translate(q * hw, g + .14, 0); st.push(f.toNonIndexed ? f : f) }
  lattice(V(-hw - s, y0 + top - s, 0), V(hw + s, y0 + top - s, 0), Y, Z)
  const bw = Math.min(G.w * .92, 8), bh = bw / 8 * 1.02, by = y0 + top - .55 - bh / 2
  const box = new THREE.BoxGeometry(bw + .06, bh + .06, .05); box.translate(0, by, 0); st.push(box); for (const q of [-.36, .36]) tube(st, V(bw * q, y0 + top - .3, 0), V(bw * q, by + bh / 2, 0), .02, 5)
  for (const q of [-1, 1]) { const p = new THREE.PlaneGeometry(bw, bh); if (q < 0) p.rotateY(Math.PI); p.translate(0, by, q * .034); const uv = p.attributes.uv; for (let i = 0; i < 4; i++) uv.setY(i, 1 - (row + 1 - uv.getY(i)) / 8); bd.push(p) }
  for (const q of [-1, 1]) for (const e of isStart ? [2.6, -2.6] : [1.7]) {
    const fx = q * (hw + .15), g = ctx.H(G.x - rx * fx + G.dx * e, G.z - rz * fx + G.dz * e) - .1, ht = 4.7, pole = t => V(fx + q * Math.pow(Math.max(0, t - .55) / .45, 2.1) * .62, g + t * ht - Math.pow(Math.max(0, t - .72) / .28, 2) * .16, e)
    for (let i = 0; i < 9; i++) tube(st, pole(i / 9), pole((i + 1) / 9), .026 - i * .0016, 5)
    const c = new THREE.PlaneGeometry(1, 1, 5, 40), a = c.attributes.position, w = new Float32Array(a.count), col = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { const u = a.getX(i) + .5, t = .2 + (a.getY(i) + .5) * .78, P = pole(t), wd = .74 * Math.min(1, (1.02 - t) * 5) * (t < .3 ? .55 + (t - .2) * 4.5 : 1); a.setXYZ(i, P.x - q * .02 + q * u * wd * (t > .9 ? .5 : 1), P.y, P.z); w[i] = u; const white = t > .52 && t < .6 || t > .3 && t < .325; const k = white ? [.86, .86, .84] : [.012, .058, .28]; col.set(k, i * 3) } c.setAttribute('aW', new THREE.BufferAttribute(w, 1)); c.setAttribute('color', new THREE.BufferAttribute(col, 3)); c.computeVertexNormals(); fl.push(c)
  }
  for (const L of [st, bd, fl]) for (const g of L) g.applyMatrix4(M); return { st, bd, fl }
}
function boardTexture(names) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 2048; const g = c.getContext('2d'), h = 256; g.textBaseline = 'alphabetic'
  names.forEach((n, i) => {
    const y = i * h; g.fillStyle = BLUE; g.fillRect(0, y, 2048, h); const sh = g.createLinearGradient(0, y, 0, y + h); sh.addColorStop(0, '#ffffff14'); sh.addColorStop(.5, '#ffffff00'); sh.addColorStop(1, '#00000022'); g.fillStyle = sh; g.fillRect(0, y, 2048, h)
    g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.roundRect(15, y + 15, 2018, h - 30, 16); g.stroke(); g.fillStyle = '#fff'
    if (n.radar) { g.fillStyle = '#fff'; g.beginPath(); g.arc(2048 / 2, y + h / 2, 100, 0, 7); g.fill(); return }
    const fit = (t, x, by, s, w, wt = 700) => { do g.font = `${wt} ${s}px ${FONT}`; while (g.measureText(t).width > w && --s > 20); g.fillText(t, x, by) }
    if (i === 0) { g.textAlign = 'center'; fit('Bulvar Turu', 1024, y + 172, 140, 1100); for (const q of [0, 1]) for (let a = 0; a < 9; a++) for (let b = 0; b < 4; b++) if ((a + b) & 1) { const s = 40; g.fillRect((q ? 2048 - 60 - 9 * s : 60) + a * s, y + 48 + b * s, s, s) } }
    else { g.textAlign = 'center'; g.fillRect(54, y + 48, 190, h - 96); g.fillStyle = BLUE; g.font = `800 150px ${FONT}`; g.fillText(i, 149, y + 182); g.fillStyle = '#fff'; g.textAlign = 'left'; fit(n.name, 300, y + 168, 118, 1500, 600); g.lineWidth = 20; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(1930, y + 190); g.lineTo(1930, y + 66); g.moveTo(1884, y + 112); g.lineTo(1930, y + 66); g.lineTo(1976, y + 112); g.stroke() }
  })
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}
function buildGates(ctx, gates, radars) {
  const names = gates.map((g, i) => i ? { name: g.name || 'Kontrol' } : { name: 'Bulvar Turu' }), tex = boardTexture(names), uN = ctx.uniforms.uNight, uT = ctx.uniforms.uTime, uAct = { value: 0 }
  const metal = new THREE.MeshStandardMaterial({ color: 0xb9bdc0, metalness: .82, roughness: .36 })
  const board = new THREE.MeshStandardMaterial({ map: tex, roughness: .28, metalness: .05 }); board.onBeforeCompile = s => { s.uniforms.uN = uN; s.uniforms.uT = uT; s.uniforms.uAct = uAct; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aId;varying float vId;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvId=aId;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uN,uT,uAct;varying float vId;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat act=1.-step(.5,abs(vId-uAct));totalEmissiveRadiance+=diffuseColor.rgb*(.04+uN*.55+act*(.35+.2*uN));') }; board.customProgramCacheKey = () => 'ch-board'
  const flag = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, side: THREE.DoubleSide }); flag.onBeforeCompile = s => { s.uniforms.uT = uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;attribute float aW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat fp=position.x*.7+position.z*.9;transformed+=normal*sin(uT*5.2-aW*4.4+position.y*1.3+fp)*.13*aW+normal*sin(uT*2.1+fp)*.12*aW;') }; flag.customProgramCacheKey = () => 'ch-flag'
  const set = ids => { const st = [], bd = [], fl = [], g = new THREE.Group(); for (const i of ids) { const q = gateGeo(ctx, gates[i], i, i === 0); st.push(...q.st); fl.push(...q.fl); for (const b of q.bd) { b.setAttribute('aId', new THREE.BufferAttribute(new Float32Array(b.attributes.position.count).fill(i), 1)); bd.push(b) } }
    if (ids[0] === 0) for (const r of radars) { // speed camera on its own post, right-hand kerb
      const px = r.x - r.dz * (r.w / 2 + 1), pz = r.z + r.dx * (r.w / 2 + 1), y = ctx.H(px, pz), a = Math.atan2(-r.dx, -r.dz); r.px = px; r.pz = pz; tube(st, new THREE.Vector3(px, y - .2, pz), new THREE.Vector3(px, y + 3.4, pz), .055, 10); const b = new THREE.BoxGeometry(.42, .62, .34); b.rotateY(a); b.translate(px, y + 3.5, pz); st.push(b); const l = new THREE.CylinderGeometry(.11, .11, .1, 16); l.rotateX(Math.PI / 2); l.translate(0, .08, .2); l.rotateY(a); l.translate(px, y + 3.5, pz); st.push(l) }
    const mk = (L, m, sh) => { const o = new THREE.Mesh(mergeGeometries(L.map(x => { if (x.index) x = x.toNonIndexed(); return x })), m); o.castShadow = sh; o.receiveShadow = true; g.add(o); return o }
    mk(st, metal, true); mk(bd, board, false); mk(fl, flag, true); g.visible = false; ctx.scene.add(g); return g }
  const start = set([0]), cps = set(gates.map((_, i) => i).slice(1))
  { // chequered line painted on the carriageway
    const G = gates[0], n = Math.round(G.w / .5), P = [], N = [], C = [], I = [], sx = -G.dz, sz = G.dx; for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const k = P.length / 3, w = (i + j) & 1 ? .78 : .03; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const u = (i + a) / n * G.w - G.w / 2, v = (j + b - 1.5) * .5, x = G.x + sx * u + G.dx * v, z = G.z + sz * u + G.dz * v; P.push(x, ctx.H(x, z) + .035, z); N.push(0, 1, 0); C.push(w, w, w) } I.push(k, k + 1, k + 2, k, k + 2, k + 3) }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); q.setIndex(I); const m = new THREE.Mesh(q, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, transparent: true, opacity: .88 })); m.receiveShadow = true; start.add(m) }
  return { start, cps, uAct }
}

// ---------------------------------------------------------------- dial
function makeDial(cv) {
  const g = cv.getContext('2d'), face = document.createElement('canvas'), f = face.getContext('2d'); let S = 0, max = 0, red = 0, last = '', digW = 0
  const A0 = Math.PI * .75, A1 = Math.PI * 2.25, ang = r => A0 + (A1 - A0) * Math.min(1, Math.max(0, r / max))
  const drawFace = () => {
    const c = S / 2, R = S / 2 - S * .012; f.setTransform(1, 0, 0, 1, 0, 0); f.clearRect(0, 0, S, S)
    f.beginPath(); f.arc(c, c, R, 0, 7); f.fillStyle = BLUE; f.fill(); const e = f.createRadialGradient(c * .72, c * .5, S * .05, c, c, R); e.addColorStop(0, '#ffffff24'); e.addColorStop(.45, '#ffffff08'); e.addColorStop(1, '#00000030'); f.fillStyle = e; f.fill()
    f.lineWidth = S * .017; f.strokeStyle = '#fff'; f.beginPath(); f.arc(c, c, R - S * .024, 0, 7); f.stroke()
    // rev scale
    const r0 = R * .87, n = max / 1000; f.lineWidth = S * .03; f.strokeStyle = '#fff'; f.beginPath(); f.arc(c, c, R * .835, ang(red) - .012, A1 + .012); f.stroke(); f.lineWidth = S * .021; f.strokeStyle = RED; f.beginPath(); f.arc(c, c, R * .835, ang(red), A1); f.stroke()
    f.strokeStyle = '#fff'; for (let i = 0; i <= n * 5; i++) { const a = A0 + (A1 - A0) * i / (n * 5), big = i % 5 === 0, l = big ? .115 : .05; f.lineWidth = S * (big ? .0115 : .005); f.beginPath(); f.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0); f.lineTo(c + Math.cos(a) * (r0 - R * l), c + Math.sin(a) * (r0 - R * l)); f.stroke() }
    f.fillStyle = '#fff'; f.textAlign = 'center'; f.textBaseline = 'middle'; f.font = `600 ${S * .062}px ${FONT}`; for (let i = 0; i <= n; i++) { const a = A0 + (A1 - A0) * i / n; f.fillText(i, c + Math.cos(a) * R * .66, c + Math.sin(a) * R * .66 + S * .004) }
    f.font = `500 ${S * .043}px ${FONT}`; f.fillText('km/sa', c, c + S * .152); f.globalAlpha = .75; f.font = `500 ${S * .032}px ${FONT}`; f.fillText('devir ×1000', c, c - S * .215); f.globalAlpha = 1
    g.font = `700 ${S * .235}px ${FONT}`; digW = 0; for (let i = 0; i < 10; i++) digW = Math.max(digW, g.measureText(i).width)
  }
  return {
    draw(car, maxR) {
      const r = cv.getBoundingClientRect(), s = Math.round((r.width || 240) * Math.min(2, devicePixelRatio || 1)), m = Math.max(5000, Math.ceil(maxR / 1000 + .15) * 1000); if (s !== S || m !== max || red !== maxR * .92) { S = cv.width = cv.height = face.width = face.height = s; max = m; red = maxR * .92; drawFace(); last = '' }
      const kmh = Math.min(999, Math.round(Math.abs(car.kmh || 0))), gear = car.gear < 0 ? 'G' : car.gear === 0 ? 'B' : car.gear + '', hot = car.rpm > red, th = Math.max(0, Math.min(1, car.throttle || 0)), br = Math.max(0, Math.min(1, car.brake || 0)), hb = car.handbrake > .3
      const key = [kmh, gear, Math.round(car.rpm / 12), Math.round(th * 40), Math.round(br * 40), hb, car.shifting ? 1 : 0].join(); if (key === last) return; last = key
      const c = S / 2, R = S / 2 - S * .012, a = ang(car.rpm); g.clearRect(0, 0, S, S); g.drawImage(face, 0, 0)
      // sweep: translucent white enamel behind the needle, red past the line
      g.lineWidth = R * .115; g.strokeStyle = '#ffffff3d'; g.beginPath(); g.arc(c, c, R * .812, A0, Math.min(a, ang(red))); g.stroke(); if (hot) { g.strokeStyle = RED; g.beginPath(); g.arc(c, c, R * .812, ang(red), a); g.stroke() }
      g.save(); g.translate(c, c); g.rotate(a); g.shadowColor = '#0008'; g.shadowBlur = S * .012; g.shadowOffsetY = S * .006; g.beginPath(); g.moveTo(R * .895, 0); g.lineTo(R * .5, -S * .0125); g.lineTo(R * .5, S * .0125); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.shadowColor = 'transparent'; g.beginPath(); g.moveTo(R * .895, 0); g.lineTo(R * .72, -S * .0055); g.lineTo(R * .72, S * .0055); g.closePath(); g.fillStyle = RED; g.fill(); g.restore()
      g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff'; g.font = `700 ${S * .235}px ${FONT}`; const t = kmh + '', w = digW * .97; for (let i = 0; i < t.length; i++) g.fillText(t[i], c + (i - (t.length - 1) / 2) * w, c + S * .083)
      // gear tile, flanked by the two pedals
      const q = S * .135, gy = c + S * .235; g.fillStyle = hot ? RED : '#fff'; g.beginPath(); g.roundRect(c - q / 2, gy, q, q * 1.08, S * .014); g.fill(); g.fillStyle = hot ? '#fff' : BLUE; g.font = `800 ${S * .108}px ${FONT}`; g.fillText(gear, c, gy + q * .84)
      const bar = (x, v, col) => { const h = q * 1.08, bw = S * .021; g.fillStyle = '#ffffff38'; g.fillRect(x - bw / 2, gy, bw, h); g.fillStyle = col; g.fillRect(x - bw / 2, gy + h * (1 - v), bw, h * v) }; bar(c - q * .5 - S * .035, br, '#ff6a63'); bar(c + q * .5 + S * .035, th, '#fff')
      if (hb) { const x = c, y = c - S * .295; g.fillStyle = RED; g.beginPath(); g.arc(x, y, S * .042, 0, 7); g.fill(); g.lineWidth = S * .007; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.font = `800 ${S * .052}px ${FONT}`; g.fillText('P', x, y + S * .0185) }
    }
  }
}

// ---------------------------------------------------------------- HUD
export function createCarHUD(ctx) {
  const Q = new URLSearchParams(location.search), quiet = Q.has('noui') && !Q.has('hud')
  const css = document.createElement('style'); css.textContent = CSS; document.head.append(css)
  const el = document.createElement('div'); el.id = 'ch'; const ic = { l: '<svg viewBox="0 0 24 24"><path d="M15 4 7 12l8 8"/></svg>', r: '<svg viewBox="0 0 24 24"><path d="m9 4 8 8-8 8"/></svg>' }
  el.innerHTML = `<div id="ch-flash"></div><div id="ch-lap" class="plate"><canvas width="108" height="108"></canvas><div><div class="t"></div><div class="s"></div></div><div class="g"></div></div><div id="ch-radar"><em>50</em><div></div></div><div id="ch-drift" class="plate"><div class="l"></div><div class="x"></div><div class="n"></div><i></i></div><div id="ch-pop" role="status"></div><div id="ch-count"></div><div id="ch-rec"></div><canvas id="ch-dial"></canvas><div id="ch-keys"><span><b>W S</b> gaz, fren</span><span><b>A D</b> direksiyon</span><span><b>Space</b> el freni</span><span><b>C</b> kamera</span><span><b>R</b> düzelt</span><span><b>F</b> in</span><span><b>Y</b> hava</span><span><b>G</b> tur</span><span><b>N</b> korna</span></div><div id="ch-touch"><button class="plate sl" aria-label="Sola">${ic.l}</button><button class="plate sr" aria-label="Sağa">${ic.r}</button><button class="plate gas">Gaz</button><button class="plate brk">Fren</button><button class="plate hb">El freni</button><button class="plate k" data-k="KeyF">İn</button><button class="plate k k2" data-k="KeyC">Kamera</button><button class="plate k k3" data-k="KeyG">Tur</button></div>`
  document.body.append(el)
  if (Q.has('touch') || globalThis.matchMedia?.('(pointer:coarse)').matches) document.body.classList.add('ch-touch')
  const $ = s => el.querySelector(s), E = { lap: $('#ch-lap'), arrow: $('#ch-lap canvas'), lt: $('#ch-lap .t'), ls: $('#ch-lap .s'), lg: $('#ch-lap .g'), drift: $('#ch-drift'), dn: $('#ch-drift .n'), dl: $('#ch-drift .l'), dx: $('#ch-drift .x'), db: $('#ch-drift i'), pop: $('#ch-pop'), radar: $('#ch-radar'), rt: $('#ch-radar div'), count: $('#ch-count'), rec: $('#ch-rec'), flash: $('#ch-flash') }
  const text = (n, t) => { if (n._t !== t) { n._t = t; n.textContent = t } }, html = (n, t) => { if (n._t !== t) { n._t = t; n.innerHTML = t } }, cls = (n, c, v) => { const k = '_' + c; if (n[k] !== !!v) { n[k] = !!v; n.classList.toggle(c, !!v) } }
  const again = (n, c) => { n.classList.remove(c); void n.offsetWidth; n.classList.add(c) }
  const pop = m => { const s = document.createElement('span'); s.textContent = m; E.pop.append(s); while (E.pop.children.length > 3) E.pop.firstChild.remove(); setTimeout(() => s.classList.add('go'), 1700); setTimeout(() => s.remove(), 2200) }
  const dial = makeDial($('#ch-dial')), sfx = (t, s) => ctx.sfx?.(t, s)
  // ---- route, gates, radar
  let R = null, gates = [], world = null, radars = []
  try {
    R = makeRoute(ctx.data)
    if (R) {
      gates = [[13, 0], [66, 215], [-40, 350], [-190, 175], [-201, 30], [-101, -126], [10.8, -128]].map(p => gateAt(R, p[0], p[1], ctx.H)); gates.forEach(g => { g.off = ctx.roadDist ? ctx.roadDist(g.x, g.z).d : 0 })
      const cam = (x, z) => { let b = null, d = 1e9; for (const r of ctx.data.roads) if (r.o && r.n === 'Seyit Harun Bulvarı') for (let i = 0; i + 1 < r.p.length; i++) { const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], l = Math.hypot(bx - ax, bz - az), t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (l * l || 1))), qx = ax + (bx - ax) * t, qz = az + (bz - az) * t, q = Math.hypot(x - qx, z - qz); if (q < d) { d = q; b = { x: qx, z: qz, dx: (bx - ax) / l, dz: (bz - az) / l, w: r.w } } } return b }
      radars = [cam(31, 80), cam(24, -70)].filter(Boolean); radars.forEach((r, i) => { r.id = i; r.name = r.dz > 0 ? 'güney yönü' : 'kuzey yönü'; r.peak = 0; r.ps = -1e9 })
      world = buildGates(ctx, gates, radars)
      console.log('[stat] carhud lap ' + R.len + ' m, gates ' + gates.map(g => `${g.x.toFixed(0)},${g.z.toFixed(0)} ${g.name || 'göbek yolu'} (${g.off.toFixed(1)})`).join(' | '))
    }
  } catch (e) { console.error('carhud gates: ' + (e.stack || e)) }
  // ---- state
  let on = false, hidden = false, T = 0, prev = null, lastImpact = -9
  const best = load('sds_lap', null), rec = Object.assign({ top: 0, drift: 0, radar: [0, 0], total: 0 }, load('sds_drive', {})); let bestLap = best, dirty = 0
  const lap = { st: 'idle', t: 0, cd: 0, next: 0, sp: [], idx: 0, res: 0, armed: 0, gone: false, dl: '' }
  const chain = { on: false, pts: 0, mul: 1, grace: 0, hold: 0, sign: 0, show: 0, label: '' }
  const seen = new WeakMap()
  const setState = s => { lap.st = s; if (world) { world.cps.visible = on && (s === 'run' || s === 'count'); world.uAct.value = s === 'run' ? (lap.next % gates.length) : 0 } }
  const project = c => { // nearest route sample, searched locally unless we are lost
    const N = R.pts.length; let b = lap.idx, d = 1e9; const scan = (a, z) => { for (let k = a; k <= z; k++) { const i = (k + N) % N, p = R.pts[i], q = (p.x - c.pos.x) ** 2 + (p.z - c.pos.z) ** 2; if (q < d) { d = q; b = i } } }; scan(lap.idx - 6, lap.idx + 24); if (d > 900) scan(0, N - 1); lap.idx = b; return Math.sqrt(d) }
  const begin = () => { lap.cd = 3.2; lap.t = 0; lap.sp = []; lap.next = 0; lap.gone = false; lap.dl = ''; lap.shown = ''; lap.ox = ctx.car.pos.x; lap.oz = ctx.car.pos.z; setState('count') }
  const cancel = m => { setState('idle'); E.count.classList.remove('on'); lap.shown = ''; if (m) pop(m) }
  const onG = () => {
    if (!gates.length) return; const c = ctx.car, G = gates[0], d = Math.hypot(c.pos.x - G.x, c.pos.z - G.z)
    if (lap.st === 'run' || lap.st === 'count') return cancel('Tur iptal'); if (d < 26 && Math.abs(c.speed || 0) < 9) return begin()
    if (lap.st === 'guide' && T - lap.armed < 6) { const D = window.__g?.drive; if (D?.enter) { const x = G.x - G.dx * 9, z = G.z - G.dz * 9; D.enter(x, z, Math.atan2(G.dx, -G.dz), c.model); prev = null; for (const g of gates) g.ps = null; lap.idx = G.i; return begin() } }
    lap.armed = T; setState('guide'); pop('Başlangıç işaretlendi, hemen gitmek için tekrar G')
  }
  addEventListener('keydown', e => { if (e.repeat || !on || !ctx.car?.active) return; if (e.code === 'KeyG') onG(); if (e.code === 'KeyH') { hidden = !hidden; paint() } })
  const paint = () => { el.classList.toggle('on', on && !hidden && !quiet); document.body.classList.toggle('ch-drive', on) }
  // ---- touch: buttons write intent, update() ramps it so a tap is not full lock
  const tc = { l: 0, r: 0, g: 0, b: 0, h: 0, st: 0, used: false }, bind = (s, k) => { const b = $(s); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId) } catch { } tc[k] = 1; tc.used = true; b.classList.add('dn') }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => { tc[k] = 0; b.classList.remove('dn') }) }
  bind('.sl', 'l'); bind('.sr', 'r'); bind('.gas', 'g'); bind('.brk', 'b'); bind('.hb', 'h')
  el.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => { for (const t of ['keydown', 'keyup']) dispatchEvent(new KeyboardEvent(t, { code: b.dataset.k })) })); el.addEventListener('contextmenu', e => e.preventDefault())
  // ---- arrow on the lap plate
  const ag = E.arrow.getContext('2d'); let la = 9; const arrow = a => { if (Math.abs(a - la) < .02) return; la = a; ag.clearRect(0, 0, 108, 108); ag.save(); ag.translate(54, 54); ag.rotate(a); ag.beginPath(); ag.moveTo(0, -46); ag.lineTo(36, -4); ag.lineTo(14, -4); ag.lineTo(14, 44); ag.lineTo(-14, 44); ag.lineTo(-14, -4); ag.lineTo(-36, -4); ag.closePath(); ag.fillStyle = '#fff'; ag.lineJoin = 'round'; ag.lineWidth = 5; ag.strokeStyle = '#fff'; ag.fill(); ag.stroke(); ag.restore() }
  const bearing = (c, x, z) => { const dx = x - c.pos.x, dz = z - c.pos.z, f = dx * c.fwd.x + dz * c.fwd.z, r = dx * -c.fwd.z + dz * c.fwd.x; return Math.atan2(r, f) }
  // forward plane crossing with the whole carriageway (and a bit of pavement) as the opening
  const crossed = (G, c) => { const x = c.pos.x - G.x, z = c.pos.z - G.z, s = x * G.dx + z * G.dz, l = Math.abs(-x * G.dz + z * G.dx), p = G.ps; G.ps = l < G.w / 2 + 5 && Math.abs(s) < 60 ? s : null; return p != null && G.ps != null && p < 0 && s >= 0 }

  const bank = ok => {
    if (!chain.on) return; chain.on = false; const total = Math.round(chain.pts * chain.mul); chain.show = ok ? 1.7 : 1.5
    if (ok && total >= 80) { rec.total += total; let m = total > 9000 ? 'Usta işi' : total > 3000 ? 'Güzel kaydı' : 'Temiz viraj'; if (total > rec.drift) { if (rec.drift) m += ', rekor'; rec.drift = total } dirty = 1; text(E.dl, m); text(E.dn, '+' + tr(total)) } else if (!ok && total >= 80) { cls(E.drift, 'bad', 1); text(E.dl, 'Çarptın'); text(E.dn, tr(total) + ' gitti') } else chain.show = 0
    chain.pts = 0; chain.mul = 1
  }
  const add = (p, label) => { if (!chain.on) { chain.on = true; chain.pts = 0; chain.mul = 1; chain.hold = 0; chain.sign = 0; cls(E.drift, 'bad', 0) } chain.pts += p; chain.grace = 1.35; if (label) chain.label = label }

  function scoring(c, dt) {
    for (const e of c.events || []) if (e.type === 'impact' && !e.scrape && (e.strength ?? 0) > .14) { lastImpact = T; bank(false) }
    const V = Math.hypot(c.vel.x, c.vel.z), f = c.vel.x * c.fwd.x + c.vel.z * c.fwd.z, s = c.vel.x * -c.fwd.z + c.vel.z * c.fwd.x, a = Math.atan2(Math.abs(s), f) * 57.3, ok = V > 6.5 && a > 13 && a < 115 && !c.airborne && T - lastImpact > .5
    if (ok) { const sg = Math.sign(s); add(Math.min(a, 70) * V * .4 * dt, 'Yan!'); chain.hold += dt; if (chain.sign && sg !== chain.sign && chain.hold > .4) { chain.mul = Math.min(6, chain.mul + 1); chain.hold = 0; pop('Savrulma, çarpan ×' + chain.mul) } else if (chain.hold > 1.7) { chain.mul = Math.min(6, chain.mul + 1); chain.hold = 0 } chain.sign = sg } else if (chain.on) { chain.grace -= dt; if (chain.grace <= 0) bank(true) }
    // near misses: the moment a moving car passes our flank
    const mv = ctx.vehicles?.movers || ctx.vehicleMovers; if (mv) for (const m of mv) {
      const dx = m.x - c.pos.x, dz = m.z - c.pos.z; if (dx * dx + dz * dz > 400) { seen.delete(m); continue } const along = dx * c.fwd.x + dz * c.fwd.z, side = Math.abs(dx * -c.fwd.z + dz * c.fwd.x), o = seen.get(m), rv = Math.hypot(c.vel.x - (m.dx || 0) * (m.v || 0), c.vel.z - (m.dz || 0) * (m.v || 0))
      if (o && o.a > 0 && along <= 0 && side > 1.5 && side < 3 && rv > 10 && V > 9 && T - lastImpact > .8 && T - (o.t || -9) > 3) { const p = Math.round((3.1 - side) * rv * 9 / 10) * 10; add(p); chain.mul = Math.min(6, chain.mul + 1); pop('Kıl payı +' + tr(p)); seen.set(m, { a: along, t: T }) } else seen.set(m, { a: along, t: o?.t })
    }
    if (chain.on) { const p = chain.pts * chain.mul; if (p > 60) { cls(E.drift, 'on', 1); text(E.dl, ok ? 'Yan!' : chain.label === 'Yan!' ? 'Toparla' : 'Zincir'); text(E.dn, tr(chain.pts)); text(E.dx, '×' + chain.mul); E.db.style.transform = `scaleX(${Math.max(0, chain.grace / 1.35).toFixed(3)})` } } else if (chain.show > 0) { chain.show -= dt; E.db.style.transform = 'scaleX(0)'; if (chain.show <= 0) cls(E.drift, 'on', 0) } else cls(E.drift, 'on', 0)
  }
  function radar(c, dt) {
    let show = null, sd = 1e9
    for (const r of radars) {
      const x = c.pos.x - r.x, z = c.pos.z - r.z, s = x * r.dx + z * r.dz, l = Math.abs(-x * r.dz + z * r.dx), inLane = l < r.w / 2 + 2.5, fw = c.vel.x * r.dx + c.vel.z * r.dz
      if (inLane && fw > 1 && s < 0 && s > -160 && -s < sd) { show = r; sd = -s } if (inLane && s > -60 && s <= 4 && fw > 1) r.peak = Math.max(r.peak, Math.abs(c.kmh)); else if (s < -70 || s > 30 || !inLane) r.peak = 0
      if (r.ps < 0 && r.ps > -40 && s >= 0 && inLane && fw > 2) { const v = Math.round(r.peak || Math.abs(c.kmh)), old = rec.radar[r.id] || 0; r.res = 3.4; r.v = v; r.isRec = v > old; if (v > 50) { again(E.flash, 'go'); sfx('shutter', .9) } if (v > old) { rec.radar[r.id] = v; dirty = 1 } r.peak = 0 } r.ps = s; if (r.res > 0) r.res -= dt
    }
    const d = radars.find(r => r.res > 0); if (d) { cls(E.radar, 'on', 1); html(E.rt, `<b>${d.v} km/sa</b>${d.isRec ? 'Radarda yeni rekorun' : 'Rekorun ' + rec.radar[d.id]}`) } else if (show) { cls(E.radar, 'on', 1); html(E.rt, `<b>Radar ${Math.max(10, Math.round(sd / 10) * 10)} m</b>${rec.radar[show.id] ? 'Rekorun ' + rec.radar[show.id] + ' km/sa' : 'Bulvar, ' + show.name}`) } else cls(E.radar, 'on', 0)
  }
  function timing(c, dt) {
    if (!gates.length) return; const G0 = gates[0], N = R.pts.length, slow = Math.abs(c.kmh) < 32, cr = gates.map(g => crossed(g, c)); project(c)
    if (lap.res > 0 && (lap.res -= dt) <= 0) lap.dl = ''
    if (lap.st === 'idle' || lap.st === 'guide') { if (cr[0] && slow) begin() }
    else if (lap.st === 'count') {
      lap.cd -= dt; const n = Math.ceil(lap.cd - .2), s = n > 0 ? n + '' : 'Git!'; if (n <= 3 && s !== lap.shown) { lap.shown = s; text(E.count, s); cls(E.count, 'w', n <= 0); again(E.count, 'on'); sfx(n > 0 ? 'tick' : 'go', 1) }
      const early = Math.hypot(c.pos.x - lap.ox, c.pos.z - lap.oz) > 7; if (early && lap.cd > .2) { pop('Erken çıktın, süre başladı'); lap.cd = .2 }
      if (lap.cd <= .2) { lap.next = 1; lap.t = 0; lap.hide = .7; setState('run'); if (early) E.count.classList.remove('on') }
    }
    if (lap.st === 'run') {
      lap.t += dt; if (lap.hide > 0 && (lap.hide -= dt) <= 0) E.count.classList.remove('on')
      if (cr[lap.next % gates.length]) {
        lap.sp[lap.next - 1] = lap.t; const b = bestLap?.sp?.[lap.next - 1], d = b ? lap.t - b : null
        if (lap.next === gates.length) { const t = lap.t, isB = !bestLap || t < bestLap.t; lap.dl = isB ? 'Yeni rekor' : signed(t - bestLap.t); lap.final = t; if (isB) { bestLap = { t, sp: lap.sp.slice() }; save('sds_lap', bestLap) } lap.res = 9; sfx('go', 1); pop('Tur ' + clockT(t) + (isB ? ', yeni rekor' : '')); setState('done') }
        else { lap.next++; lap.dl = d == null ? '' : signed(d); lap.dlT = 3; sfx('gate', 1); pop('Kontrol ' + (lap.next - 1) + (d == null ? '' : '  ' + signed(d))); setState('run') }
      } if (lap.dlT > 0 && (lap.dlT -= dt) <= 0) lap.dl = ''
    }
    if (lap.st === 'done' && lap.res <= 0) setState('idle')
    // ---- plate
    const d0 = Math.hypot(c.pos.x - G0.x, c.pos.z - G0.z), run = lap.st === 'run', near = lap.st === 'idle' && d0 < 70 && bearing(c, G0.x, G0.z) ** 2 < 2.2, vis = run || lap.st === 'count' || lap.st === 'guide' || lap.st === 'done' || near; cls(E.lap, 'on', vis); if (!vis) return
    if (run) { const G = gates[lap.next % gates.length]; let left = ((G.i - lap.idx + N) % N) * 4; const direct = Math.hypot(G.x - c.pos.x, G.z - c.pos.z); if (left > R.len * .8 || direct < 24) left = direct; const q = left > 34 ? R.pts[(lap.idx + 8) % N] : G; arrow(bearing(c, q.x, q.z)); text(E.lt, clockT(lap.t)); text(E.ls, lap.dl ? 'Rekora göre ' + lap.dl : bestLap ? 'Rekor ' + clockT(bestLap.t) : 'İlk tur'); html(E.lg, `${tr(left > 100 ? Math.round(left / 10) * 10 : left)} m<small>${lap.next < gates.length ? 'Kontrol ' + lap.next + ' / ' + (gates.length - 1) : 'Bitiş'}</small>`) }
    else { arrow(lap.st === 'count' ? 0 : bearing(c, G0.x, G0.z)); if (lap.st === 'done') { text(E.lt, clockT(lap.final)); text(E.ls, lap.dl === 'Yeni rekor' ? 'Bulvar Turu, yeni rekor' : 'Rekora göre ' + lap.dl) } else { text(E.lt, 'Bulvar Turu'); text(E.ls, lap.st === 'count' ? 'Hazırlan' : near ? 'Kapıdan yavaş geç ya da G' : 'Başlangıç kapısına git') } html(E.lg, lap.st === 'count' || lap.st === 'done' || near ? (bestLap ? clockT(bestLap.t) + '<small>Rekor</small>' : (R.len / 1000).toFixed(1).replace('.', ',') + ' km<small>6 kontrol</small>') : tr(d0) + ' m<small>Başlangıç</small>') }
  }
  let recT = 0
  return {
    show(v) { on = !!v; if (world) world.start.visible = on; if (!on) { bank(true); if (lap.st !== 'idle') cancel(); ctx.input && (ctx.input.touch = null); tc.l = tc.r = tc.g = tc.b = tc.h = tc.st = 0; if (dirty) { save('sds_drive', rec); dirty = 0 } } setState(on ? lap.st : 'idle'); for (const g of gates) g.ps = null; prev = null; paint() },
    toast: pop, get lap() { return lap }, get gates() { return gates }, begin,
    update(dt) {
      const c = ctx.car; if (!c || !on) return; dt = Math.min(.1, Math.max(0, dt)); T += dt
      if (prev && Math.hypot(c.pos.x - prev.x, c.pos.z - prev.z) > 12 + Math.abs(c.speed || 0) * dt * 2) { for (const g of gates) g.ps = null; bank(true); if (lap.st === 'run') cancel('Tur iptal') } prev = prev || { x: 0, z: 0 }; prev.x = c.pos.x; prev.z = c.pos.z
      if (ctx.input && (tc.used || ctx.input.touch)) { const tg = tc.r - tc.l, r = (Math.abs(tg) > .01 ? 2.7 : 5.5) * dt; tc.st += Math.max(-r, Math.min(r, tg - tc.st)); const t = ctx.input.touch || (ctx.input.touch = {}); t.throttle = tc.g; t.brake = tc.b; t.handbrake = tc.h; t.steer = Math.abs(tc.st) < .01 ? 0 : tc.st }
      scoring(c, dt); radar(c, dt); timing(c, dt)
      const k = Math.abs(c.kmh || 0); if (k > rec.top + .5 && !c.airborne) { rec.top = k; dirty = 1 }
      if (el.classList.contains('on')) dial.draw(c, c.rpmMax || 7500)
      if ((recT -= dt) < 0) { recT = .5; html(E.rec, (rec.top > 5 ? `En yüksek <b>${Math.round(rec.top)}</b> km/sa` : '') + (rec.drift ? `<br>En iyi yan <b>${tr(rec.drift)}</b><br>Toplam <b>${tr(rec.total)}</b> puan` : '')); if (dirty && k < 40) { save('sds_drive', rec); dirty = 0 } }
    }
  }
}
