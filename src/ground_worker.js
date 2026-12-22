// Paints ground tiles off the main thread. Protocol: {init:data} once, then {id,job}.
import { makeField } from './ground_field.js'
let F = null
self.onmessage = e => {
  const m = e.data
  if (m.init) { try { const t = performance.now(); F = makeField(m.init); self.postMessage({ ready: 1, rails: m.first ? F.rails : null, ms: performance.now() - t }) } catch (x) { self.postMessage({ fail: String(x.stack || x) }) } return }
  try {
    const t = performance.now(), o = F.paint(m.job), tr = [o.A.buffer, o.B.buffer]
    for (const k of ['kerb', 'dec', 'furn']) if (o[k]) for (const a of Object.values(o[k])) tr.push(a.buffer)
    self.postMessage({ id: m.id, o, ms: performance.now() - t }, tr)
  } catch (x) { self.postMessage({ id: m.id, err: String(x.stack || x) }) }
}
