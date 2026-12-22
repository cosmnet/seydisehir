// Driving audio. All synthesis lives in one self-contained DSP function so the same code runs in the
// AudioWorklet (stringified into a blob) and in an offline node render (tools-free sanity check).
export function makeDSP(sr) {
  // ---- helpers (must stay inside: the function is serialised with toString)
  let seed = 22695477
  const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296 }
  const wn = () => rnd() * 2 - 1
  const TAU = Math.PI * 2
  // topology-preserving state variable filter: safe to modulate every block
  const svf = (f, q) => ({ a: 0, b: 0, g: 0, k: 0, a1: 0, a2: 0, a3: 0, lp: 0, bp: 0, hp: 0, set(f, q) { const g = Math.tan(Math.PI * Math.min(f, sr * 0.45) / sr), k = 1 / q; this.g = g; this.k = k; this.a1 = 1 / (1 + g * (g + k)); this.a2 = g * this.a1; this.a3 = g * this.a2; return this }, run(x) { const v3 = x - this.b, v1 = this.a1 * this.a + this.a2 * v3, v2 = this.b + this.a2 * this.a + this.a3 * v3; this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b; this.lp = v2; this.bp = v1 * this.k; this.hp = x - this.k * v1 - v2; return this.bp } }).set(f, q)
  const lp1 = f => 1 - Math.exp(-TAU * f / sr)
  const comb = (sec, fb, damp) => { const n = Math.max(2, Math.round(sec * sr)), b = new Float32Array(n); let i = 0, z = 0; return x => { const y = b[i]; z += (y - z) * damp; b[i] = x + z * fb; if (++i >= n) i = 0; return x + y * fb * 0.9 } }
  const ks = t => 1 - Math.exp(-1 / (t * sr)), CB = 16, kc = t => 1 - Math.exp(-CB / (t * sr))
  // ---- the two cars
  const CAR = {
    concept: {
      n: 8, order: [0, 1, 1, 0, 1, 0, 0, 1], amp: [1, .95, 1.03, .9, 1, .97, .92, 1.04], width: 12, cyc: .06,
      runner: [.0052, .0061], rfb: -.52, header: [.00093, .00108], hfb: .34, cross: .34,
      form: [[118, 1.3, 1.2], [265, 1.7, .95], [620, 2.1, .62], [1450, 1.9, .75], [2900, 1.5, .7]], lpLo: 2100, lpHi: 9200, drive: 1.75, noise: .2, intake: [410, .55], turbo: 1, mech: .09, gain: .68
    },
    dogan: {
      n: 4, order: [0, 0, 0, 0], amp: [1, .8, .97, .72], width: 17, cyc: .13,
      runner: [.0074, .0074], rfb: -.6, header: [.0017, .0017], hfb: .42, cross: 0,
      form: [[88, 4.2, 1.5], [176, 3.6, 1.1], [430, 2.6, .55], [1180, 2.8, .85], [2300, 2, .5]], lpLo: 1900, lpHi: 5600, drive: 2.5, noise: .3, intake: [290, .4], turbo: 0, mech: .16, gain: 1.05
    }
  }
  const build = C => ({ C, run: C.runner.map((s, i) => comb(s, C.rfb, lp1(3400 - i * 200))), hd: C.header.map(s => comb(s, C.hfb, lp1(6000))), fm: [0, 1].map(() => C.form.map(f => svf(f[0], f[1]))), t: new Float32Array(C.n).fill(1e9), a: new Float32Array(C.n), lpL: svf(2000, .6), lpR: svf(2000, .6), ink: svf(C.intake[0], 1.6), ink2: svf(C.intake[0] * 2.7, 2.2), cyl: 0 })
  const ENG = { concept: build(CAR.concept), dogan: build(CAR.dogan) }
  // ---- control state: target (T) and per-sample smoothed (S)
  const T = { on: 0, rpm: 900, max: 7500, thr: 0, load: 0, v: 0, sqF: 0, sqR: 0, slideF: 0, slideR: 0, wet: 0, rain: 0, dirt: 0, pave: 0, rough: 0, horn: 0, inCar: 0, air: 0, vol: 1, scrape: 0, model: 'concept' }
  const S = { on: 0, rpm: 900, thr: 0, load: 0, v: 0, sqF: 0, sqR: 0, slideF: 0, slideR: 0, wet: 0, rain: 0, dirt: 0, pave: 0, rough: 0, horn: 0, inCar: 0, air: 0, vol: 0, scrape: 0, boost: 0 }
  const Kc = { on: kc(.12), rpm: kc(.014), a: kc(.02), b: kc(.03), c: kc(.08), d: kc(.035), e: kc(.06), f: kc(.3), h: kc(.012) }
  const smooth = () => { S.on += (T.on - S.on) * Kc.on; S.rpm += (T.rpm - S.rpm) * Kc.rpm; S.thr += (T.thr - S.thr) * Kc.a; S.load += (T.load - S.load) * Kc.b; S.v += (T.v - S.v) * Kc.c; S.sqF += (T.sqF - S.sqF) * Kc.d; S.sqR += (T.sqR - S.sqR) * Kc.d; S.slideF += (T.slideF - S.slideF) * Kc.e; S.slideR += (T.slideR - S.slideR) * Kc.e; S.wet += (T.wet - S.wet) * Kc.f; S.rain += (T.rain - S.rain) * Kc.f; S.dirt += (T.dirt - S.dirt) * Kc.e; S.pave += (T.pave - S.pave) * Kc.e; S.rough += (T.rough - S.rough) * Kc.a; S.horn += (T.horn - S.horn) * Kc.h; S.inCar += (T.inCar - S.inCar) * Kc.on; S.air += (T.air - S.air) * Kc.b; S.scrape += (T.scrape - S.scrape) * Kc.b; S.vol += (T.vol - S.vol) * Kc.e }
  // the few values that would zipper are ramped per sample
  let rRpm = 900, rOn = 0, rVol = 0, rHorn = 0, dRpm = 0, dOn = 0, dVol = 0, dHorn = 0, preL = 0, preR = 0
  let eng = ENG.concept, swap = 1, want = 'concept'
  let ph = 0, cut = 0, cutS = 1, lim = 0, limOn = 0, over = 0, popT = 0, pop = 0, popA = 0, popB = 0, idleN = 0, prevThr = 0, flut = 0, flutPh = 0, flutE = 0, wh = 0, dcL = 0, dcR = 0, hxL = 0, hxR = 0
  const popF = svf(520, .9), popF2 = svf(1700, 1.2), wF = svf(7600, 7), flF = svf(2100, 1.3), mechF = svf(3600, 1.4)
  const kPopA = Math.exp(-1 / (.011 * sr)), kPopB = Math.exp(-1 / (.055 * sr))
  // tyres
  const ax = [0, 1].map(i => ({ p: rnd(), j: 0, jt: 0, am: 0, b1: svf(760, 9), b2: svf(1180, 8), hs: svf(4200, .8), rb: svf(240, 1.1), base: i ? 690 : 830 }))
  // body noise
  const windL = svf(500, .7), windR = svf(560, .7), windH = svf(2400, 1.1), roarL = svf(140, .9), roarR = svf(165, .9), tread = svf(620, 1.4), sprL = svf(4600, .7), sprR = svf(5200, .7), rainL = svf(5600, .5), rainR = svf(6100, .5), roof = svf(880, 1.5), grav = svf(1900, .8), surf = svf(95, 1.2), sc1 = svf(1130, 5), sc2 = svf(2740, 6), sc3 = svf(310, 1.5)
  let pk = 0, pkA = 0, gust = 0, gustT = 0, drop = 0, dropA = 0, treadPh = 0, grv = 0, A2 = 0
  // one-shots
  const hits = []
  const ev = m => {
    if (m.t === 'shift') { cut = Math.max(cut, m.up ? .075 * sr : .045 * sr); if (m.up && S.rpm > T.max * .5) popT = sr * .07; if (!m.up) over = Math.max(over, .35); if (CAR[want].turbo && S.boost > .45 && m.up) { flutE = S.boost * .55; flutPh = 0 } }
    else if (m.t === 'pop') fire(1)
    else if (hits.length < 14) hits.push({ k: m.t, s: Math.min(1, Math.max(.05, m.s || .5)), n: 0, p: 0, p2: 0, z: 0, z2: 0, pan: m.pan || 0, r: .92 + rnd() * .16 })
  }
  const fire = s => { popA = Math.max(popA, s * (.7 + rnd() * .3)); popB = Math.max(popB, s * .55) }
  const hornV = { p: [0, 0, 0], f1: svf(1250, 1.4), f2: svf(2500, 1.6), l: 0 }
  // limiter with 3 ms look-ahead
  const LA = Math.round(.003 * sr), dl = new Float32Array(LA), dr = new Float32Array(LA); let li = 0, env = 0, gain = 1; const kr = ks(.16), kaL = ks(.0009)
  let blk = 0
  return {
    T, ev, reduction: () => gain,
    set(o) { for (const k in o) if (k in T && o[k] === o[k]) T[k] = o[k]; if (o.model && CAR[o.model]) want = o.model },
    process(L, R, n) {
      for (let i = 0; i < n; i++) {
        if ((blk & 15) === 0) { smooth(); dRpm = (S.rpm - rRpm) / CB; dOn = (S.on - rOn) / CB; dVol = (S.vol - rVol) / CB; dHorn = (S.horn - rHorn) / CB }
        rRpm += dRpm; rOn += dOn; rVol += dVol; rHorn += dHorn
        if (eng.C !== CAR[want]) { swap -= 1 / (.05 * sr); if (swap <= 0) { swap = 0; eng = ENG[want]; S.rpm = rRpm = T.rpm; dRpm = 0 } } else if (swap < 1) swap = Math.min(1, swap + 1 / (.12 * sr))
        const C = eng.C, x = Math.min(1.05, rRpm / T.max), thr = S.thr, load = S.load, v = S.v
        if ((blk++ & 31) === 0) {
          // block-rate modulation
          const br = Math.min(1, .1 + .62 * load + .42 * x * x), fc = C.lpLo + (C.lpHi - C.lpLo) * br * br
          eng.lpL.set(fc * .97, .62); eng.lpR.set(fc * 1.03, .62)
          eng.ink.set(C.intake[0] * (.72 + .75 * x), 1.7); eng.ink2.set(C.intake[0] * 2.6 * (.75 + .6 * x), 2.4)
          const tb = C.turbo ? Math.max(0, load * (x - .22) * 1.5) : 0; S.boost += (Math.min(1, tb) - S.boost) * (tb > S.boost ? .0016 : .006)
          wF.set(3400 + 7200 * S.boost, 9)
          windL.set(230 + v * 17, .62); windR.set(255 + v * 18.5, .62); windH.set(1500 + v * 34, .9)
          roarL.set(95 + v * 1.7, .8); roarR.set(108 + v * 1.8, .8); tread.set(380 + v * 9, 1.2)
          idleN += (wn() - idleN) * .02
          if (--gustT < 0) { gustT = 200 + rnd() * 900; gust = rnd() } pkA += (gust - pkA) * .003
          // rev limiter: two-on two-off ignition cut, rounded off below
          if (T.rpm > T.max * .982 && T.thr > .4) limOn = 1; else if (T.rpm < T.max * .955) limOn = 0
          lim = limOn ? (lim + 32 / sr * 17) % 1 : 0
          // lift-off: arms overrun crackle and the turbo flutter
          if (prevThr - T.thr > .35) { if (x > .42) over = Math.min(1.5, .5 + x); if (C.turbo && S.boost > .3) { flutE = S.boost; flutPh = 0 } prevThr = T.thr } else prevThr += (T.thr - prevThr) * (T.thr > prevThr ? .5 : .012)
          if (over > 0) { over -= 32 / sr; if (T.thr > .25) over = 0; else if (rnd() < 32 / sr * (C.turbo ? 17 : 8) * Math.min(1, over) * x) fire(.35 + rnd() * .65) }
          for (let a = 0; a < 2; a++) { const A = ax[a], s = a ? S.sqR : S.sqF; A.jt += wn() * .34 - A.jt * .06; A.j += (A.jt - A.j) * .12; const f = A.base * (1 + .16 * s + .05 * A.j) - Math.min(140, v * 1.6); A.f = f; A.b1.set(f, 8); A.b2.set(f * 1.62, 7); A.hs.set(3300 + 1500 * s, .8) }
        }
        // ------------------------------------------------ engine
        let eL = 0, eR = 0
        if (rOn > .0004) {
          const rpm = Math.max(300, rRpm + idleN * 42 * (1 - Math.min(1, x * 2.4))), dph = rpm / 120 / sr
          const o = ph; ph += dph; if (ph >= 1) ph -= 1
          if (cut > 0) cut--; if (popT > 0 && --popT === 0) fire(.8)
          const ig = (cut > 0 || (limOn && lim < .46)) ? 0 : 1; cutS += (ig - cutS) * .012
          const step = 1 / C.n, ci = Math.floor(ph / step), wS = C.width / 720 * (1.35 - .55 * load) / dph
          if (ci !== eng.cyl) { eng.cyl = ci; const fr = (ph - ci * step) / dph; eng.t[ci] = fr < 1.5 ? fr : 0; eng.a[ci] = C.amp[ci] * (1 + wn() * C.cyc * (1.6 - load)) * (.3 + .7 * load) * (.1 + .9 * cutS) }
          let bL = 0, bR = 0, tot = 0
          for (let c = 0; c < C.n; c++) { const t = eng.t[c] / wS; if (t < 9) { // blow-down pulse followed by the small scavenging dip
            const p = eng.a[c] * (t * Math.exp(1 - t) - .32 * (t > 2 ? (t - 2) * .5 * Math.exp(1 - (t - 2) * .5) : 0)); tot += p; if (C.order[c]) bR += p; else bL += p; eng.t[c]++ } }
          const nz = wn(), turb = nz * C.noise * (.25 + .75 * load); bL += bL * turb * 1.6; bR += bR * turb * 1.6
          // crackle feeds the exhaust itself, so it rings in the same pipes
          popA *= kPopA; popB *= kPopB; if (popA > .001 || popB > .001) { const q = wn(); popF.run(q * popB * 1.5); popF2.run(q * popA * 2); const pp = (popF.bp * 1.5 + popF2.bp * 1.1 + popA * .5) * 1.25; bL += pp; bR += pp * .85 }
          const iL = bL + bR * C.cross, iR = (C.n === 4 ? bL : bR) + bL * C.cross
          let l = eng.hd[0](eng.run[0](iL)), r = eng.hd[1](eng.run[1](iR))
          const dc = .0032; dcL += (l - dcL) * dc; dcR += (r - dcR) * dc; l -= dcL; r -= dcR
          let fl = l * .5, fr2 = r * .5; for (let q = 0; q < C.form.length; q++) { const g = C.form[q][2] * (q > 2 ? .35 + .9 * load : 1); fl += eng.fm[0][q].run(l) * g; fr2 += eng.fm[1][q].run(r) * g }
          const em = 2.2 + 3.4 * load, eL0 = l, eR0 = r; fl += (l - preL) * em; fr2 += (r - preR) * em; preL = eL0; preR = eR0
          const dv = C.drive * (.75 + .55 * load); l = Math.tanh(fl * dv) / (.6 + .4 * dv); r = Math.tanh(fr2 * dv) / (.6 + .4 * dv)
          eng.lpL.run(l); eng.lpR.run(r)
          // intake: induction noise gated by the crank, opens with the throttle
          const gate = .45 + .55 * Math.sin(TAU * (ph * C.n * .5 + .2)), inN = (nz * .55 + tot * .8) * gate * thr * (.25 + .75 * x); eng.ink.run(inN); eng.ink2.run(inN)
          const inn = (eng.ink.bp + eng.ink2.bp * .5) * C.intake[1]
          const mech = mechF.run(nz * (.4 + .6 * Math.max(0, Math.sin(TAU * ph * C.n)))) * C.mech * (.25 + x)
          let tb = 0
          if (C.turbo) { wh += (4100 + 7600 * S.boost + 220 * idleN) / sr; if (wh > 1) wh -= 1; const b2 = S.boost * S.boost; tb = Math.sin(TAU * wh) * b2 * .012 + wF.run(nz) * b2 * .05
            if (flutE > .004) { flutE *= 1 - 1 / (.3 * sr); flutPh += (31 - 12 * (1 - Math.min(1, flutE * 1.6))) / sr; const g = Math.max(0, Math.sin(TAU * flutPh)); flF.run(nz); tb += (flF.bp * 1.3 + flF.lp * .5) * g * g * flutE * .3 } }
          const eg = C.gain * (.62 + .24 * load + .22 * x) * rOn * swap
          eL = (eng.lpL.lp + inn + mech + tb) * eg; eR = (eng.lpR.lp + inn * .9 + mech * .8 + tb) * eg
        }
        // ------------------------------------------------ tyres
        let tL = 0, tR = 0
        const dry = (1 - S.wet) * (1 - S.dirt)
        for (let a = 0; a < 2; a++) {
          const A = ax[a], s = a ? S.sqR : S.sqF, sl = a ? S.slideR : S.slideF; if (s < .002 && sl < .002) continue
          const w = wn(); A.am += (w - A.am) * .0022
          A.p += A.f / sr; if (A.p > 1) A.p -= 1
          const saw = Math.tanh(2.6 * Math.sin(TAU * A.p + 1.5 * Math.sin(TAU * A.p)) + 1.2 * w * s), wob = Math.max(.15, 1 + A.am * 11)
          A.b1.run(saw * .5 + w * .9); A.b2.run(saw * .42 + w * .7)
          const sq = (A.b1.bp * .62 + A.b2.bp * .4) * wob * s * dry * .85
          A.hs.run(w); A.rb.run(w); const his = A.hs.bp * sl * (S.wet * .2 + .05 * dry), rub = A.rb.bp * sl * (.16 * dry + .5 * S.dirt)
          const o = sq + his + rub; tL += o * (a ? .92 : 1); tR += o * (a ? 1 : .88)
        }
        // ------------------------------------------------ air, road, water
        const n1 = wn(), n2 = wn(), v1 = Math.min(1.4, v / 55), v2 = v1 * v1; pk += (n1 - pk) * .04
        windL.run(n1); windR.run(n2); windH.run(n1 * .6 + n2 * .4)
        let aL = (windL.lp * .68 + windH.bp * .05) * v2 * (.8 + .4 * pkA), aR = (windR.lp * .68 + windH.bp * .05) * v2 * (1.15 - .3 * pkA)
        const gr = 1 - S.air
        roarL.run(n1); roarR.run(n2); tread.run(n1 * .5 + n2 * .5); treadPh += v * 7.5 / sr; if (treadPh > 1) treadPh -= 1
        const rr = v1 * (.75 + .5 * S.wet) * gr, hum = tread.bp * v1 * .07 * gr
        aL += roarL.lp * rr * .34 + hum; aR += roarR.lp * rr * .34 + hum
        if (S.pave > .002) { const tk = Math.max(0, Math.sin(TAU * treadPh)); const q = tk * tk * tk * (.5 + .5 * n1) * S.pave * Math.min(1, v / 9) * .16 * gr; aL += q; aR += q }
        if (S.dirt > .002) { if (rnd() < .0028 * v) grv = .4 + rnd() * .6; grv *= .985; grav.run(n1 * (grv + .12)); const q = grav.bp * S.dirt * Math.min(1, v / 10) * .55 * gr; aL += q * (.7 + n2 * .1); aR += q }
        if (S.rough > .002) { surf.run(n2); const q = surf.lp * S.rough * .95 * gr; aL += q; aR += q }
        if (S.scrape > .002) { const x = n1 * (.35 + .65 * Math.abs(A2 += (n2 - A2) * .01) * 14); sc1.run(x); sc2.run(x); sc3.run(x); const q = (sc1.bp * .55 + sc2.bp * .4 + sc3.bp * .7) * S.scrape * .95; aL += q; aR += q * .9 }
        if (S.wet > .002) { sprL.run(n1); sprR.run(n2); const g = S.wet * Math.min(1.1, v / 28) * Math.min(1, v / 7) * .2 * gr; aL += sprL.bp * g; aR += sprR.bp * g }
        if (S.rain > .002) { rainL.run(n1); rainR.run(n2); if (rnd() < 260 / sr * S.rain) dropA = .25 + rnd() * .75; dropA *= .9925; roof.run(wn() * dropA); const g = S.rain * (.075 - .03 * S.inCar), q = roof.bp * S.rain * .24 * (.35 + .65 * S.inCar); aL += rainL.bp * g + rainL.lp * g * .35 + q; aR += rainR.bp * g + rainR.lp * g * .35 + q * .8 }
        // ------------------------------------------------ one-shots
        let hL = 0, hR = 0
        for (let q = hits.length - 1; q >= 0; q--) {
          const h = hits[q], t = h.n / sr; h.n++; let o = 0, w = wn(), at = Math.min(1, t / .0015)
          if (h.k === 'impact') { h.p += (46 + 70 * Math.exp(-t * 26)) * h.r / sr; h.z += (w - h.z) * (.05 + .3 * h.s * Math.exp(-t * 18)); o = at * h.s * (Math.sin(TAU * h.p) * Math.exp(-t * 11) * .95 + h.z * Math.exp(-t * 15) * 1.7 + h.s * .2 * (Math.sin(TAU * 412 * h.r * t) * Math.exp(-t * 15) + Math.sin(TAU * 873 * h.r * t) * Math.exp(-t * 21) + .8 * Math.sin(TAU * 1534 * h.r * t) * Math.exp(-t * 30))); if (h.s > .45 && t < .5) { if (rnd() < 34 * Math.exp(-t * 7) / sr * 6) h.z2 = 1; h.z2 *= .994; o += w * h.z2 * .16 * h.s } if (t > .8) hits.splice(q, 1) }
          else if (h.k === 'land') { h.p += (38 + 36 * Math.exp(-t * 20)) / sr; h.z += (w - h.z) * .045; o = at * h.s * (Math.sin(TAU * h.p) * Math.exp(-t * 9) + h.z * Math.exp(-t * 17) * 1.5); if (t > .7) hits.splice(q, 1) }
          else if (h.k === 'shiftClunk') { h.z += (w - h.z) * .2; o = at * h.s * (.22 * h.z * Math.exp(-t * 70) + .1 * Math.sin(TAU * 96 * t) * Math.exp(-t * 40)); if (t > .2) hits.splice(q, 1) }
          else if (h.k === 'tick' || h.k === 'go') { const f = h.k === 'go' ? 988 : 659, d = h.k === 'go' ? .5 : .16; o = .13 * at * (Math.sin(TAU * f * t) + .25 * Math.sin(TAU * f * 2 * t)) * Math.exp(-t / d * 3.2); if (t > d * 2) hits.splice(q, 1) }
          else if (h.k === 'gate') { o = .1 * at * (Math.sin(TAU * 784 * t) * Math.exp(-t * 9) + (t > .09 ? Math.sin(TAU * 1175 * (t - .09)) * Math.min(1, (t - .09) / .002) * Math.exp(-(t - .09) * 7) : 0)); if (t > .8) hits.splice(q, 1) }
          else if (h.k === 'shutter') { const a = t < .012 ? 1 : t > .05 && t < .068 ? .8 : 0; h.z += (a - h.z) * .02; o = w * h.z * .22; if (t > .2) hits.splice(q, 1) }
          else hits.splice(q, 1)
          hL += o * (1 - Math.max(0, h.pan) * .6); hR += o * (1 + Math.min(0, h.pan) * .6)
        }
        // horn: two detuned reeds through a small trumpet
        if (rHorn > .001) { const f = want === 'dogan' ? [342, 404, 0] : [415, 523, 622], P = hornV.p; let s = 0; for (let q = 0; q < 3; q++) if (f[q]) { P[q] += f[q] / sr; if (P[q] > 1) P[q] -= 1; s += Math.tanh(3.2 * Math.sin(TAU * P[q]) + .9) } hornV.f1.run(s); hornV.f2.run(s); const o = (hornV.f1.bp * .5 + hornV.f2.bp * .28 + s * .05) * rHorn * .24; hL += o; hR += o }
        // ------------------------------------------------ bus and limiter
        let l = (eL + tL + aL + hL) * rVol * .86, r = (eR + tR + aR + hR) * rVol * .86
        hxL += (l - hxL) * .0026; hxR += (r - hxR) * .0026; l -= hxL; r -= hxR // 20 Hz rumble filter
        const m = Math.max(Math.abs(l), Math.abs(r)); env = m > env ? m : env + (m - env) * kr * .5
        const g = env > .8 ? .8 / env : 1; gain += (g - gain) * (g < gain ? kaL : kr)
        const ol = dl[li], or = dr[li]; dl[li] = l; dr[li] = r; if (++li >= LA) li = 0
        l = ol * gain; r = or * gain
        // everything above -2 dBFS folds softly, the output can never pass 0.97
        const sc = y => { const a = Math.abs(y); return a < .78 ? y : Math.sign(y) * (.78 + .19 * Math.tanh((a - .78) / .19)) }
        L[i] = sc(l); R[i] = sc(r)
      }
    }
  }
}
const WORKLET = () => `const makeDSP=${makeDSP.toString()};
registerProcessor('sds-engine',class extends AudioWorkletProcessor{constructor(){super();this.d=makeDSP(sampleRate);this.x=new Float32Array(128);this.port.onmessage=e=>{const m=e.data;if(m.ev)for(const q of m.ev)this.d.ev(q);if(m.p)this.d.set(m.p)}}process(i,o){const c=o[0],L=c[0],R=c[1]||this.x;this.d.process(L,R,L.length);return true}})`

export function createEngineAudio(ctx) {
  let ac, node, dsp, ready = false, q = [], dead = false
  const p = { on: 0, rpm: 900, max: 7500, thr: 0, load: 0, v: 0, sqF: 0, sqR: 0, slideF: 0, slideR: 0, wet: 0, rain: 0, dirt: 0, pave: 0, rough: 0, horn: 0, inCar: 0, air: 0, vol: 1, scrape: 0, model: 'concept' }
  const comp = [0, 0, 0, 0]; let horn = 0, lastShift = -9, clock = 0, lastHit = -9
  const send = m => { if (node) node.port ? node.port.postMessage(m) : 0; else if (dsp) { m.ev?.forEach(dsp.ev); m.p && dsp.set(m.p) } }
  ctx.sfx = (t, s = .6) => { if (ready && q.length < 12) q.push({ t, s }) } // 'tick' | 'go' | 'gate' | 'shutter', used by the driving HUD
  if (typeof addEventListener !== 'undefined') {
    addEventListener('keydown', e => { if (e.code === 'KeyN' && !e.repeat) horn = 1 }); addEventListener('keyup', e => { if (e.code === 'KeyN') horn = 0 }); addEventListener('blur', () => horn = 0)
  }
  const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
  return {
    async start(context, destination) {
      if (ac || dead) return
      try {
        ac = context || new AudioContext(); const out = destination || ac.destination
        if (ac.audioWorklet) {
          const url = URL.createObjectURL(new Blob([WORKLET()], { type: 'text/javascript' }))
          await ac.audioWorklet.addModule(url); URL.revokeObjectURL(url)
          node = new AudioWorkletNode(ac, 'sds-engine', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] }); node.connect(out)
          node.onprocessorerror = () => { ready = false; console.error('engine audio: processor stopped') }
        } else { // insecure origins have no worklet
          dsp = makeDSP(ac.sampleRate); const s = ac.createScriptProcessor(1024, 0, 2); s.onaudioprocess = e => dsp.process(e.outputBuffer.getChannelData(0), e.outputBuffer.getChannelData(1), 1024); s.connect(out)
        }
        ready = true
      } catch (e) { dead = true; console.error('engine audio: ' + (e.message || e)) }
    },
    update(dt) {
      if (!ready) return
      const c = ctx.car, u = ctx.uniforms; clock += dt
      p.rain = u.uRain?.value || 0; p.vol = typeof document !== 'undefined' && document.hidden ? 0 : 1
      const act = c?.active ? 1 : 0; p.on = p.inCar = act; p.horn = act ? horn : 0
      if (act) {
        const w = c.wheels || []; p.model = c.model === 'dogan' ? 'dogan' : 'concept'; p.rpm = c.rpm || 900; p.max = c.rpmMax || 7500; p.v = Math.abs(c.speed || 0)
        p.thr = Math.max(0, c.throttle || 0); const cr = p.rpm / p.max
        // load: throttle opened against the engine; a trailing throttle keeps a little so idle still breathes
        p.load = Math.min(1, p.thr * (.62 + .38 * Math.min(1, cr * 1.6))) * (c.shifting ? .35 : 1)
        const V = c.vel ? Math.hypot(c.vel.x, c.vel.z) : p.v
        let f = 0, r = 0, wet = 0, dirt = 0, pave = 0, n = 0, rough = 0, contact = 0
        for (let i = 0; i < 4; i++) {
          const k = w[i]; if (!k) continue; const s = k.contact === false ? 0 : k.slip || 0; if (i < 2) f = Math.max(f, s); else r = Math.max(r, s); n++; if (k.contact !== false) contact++
          if (k.surface === 'road_wet') wet++; else if (k.surface === 'dirt' || k.surface === 'grass') dirt++; else if (k.surface === 'paving') pave++
          rough += Math.min(1, Math.abs((k.comp || 0) - comp[i]) / Math.max(dt, .004) * (Math.abs(k.comp || 0) > 1.5 ? .0004 : .35)); comp[i] = k.comp || 0
        }
        n = n || 1; p.wet = Math.max(wet / n, (u.uWet?.value || 0) * (dirt ? .5 : 1)); p.dirt = dirt / n; p.pave = pave / n; p.air = c.airborne || !contact && w.length ? 1 : 0
        // squeal needs both slip and movement (or a spinning driven axle at standstill)
        const spin = w[2] ? Math.min(1, Math.abs((w[2].omega || 0) * (w[2].radius || .33)) / 9) : 0, mv = Math.max(Math.min(1, V / 7), spin * .9), mf = Math.min(1, V / 7)
        p.sqF = sm(.28, 1, f) * mf * .85; p.sqR = sm(.28, 1, r) * mv; p.slideF = Math.min(1, f) * mf; p.slideR = Math.min(1, r) * mv
        p.rough = Math.min(1, rough / n * .6) * Math.min(1, V / 6)
        p.scrape = Math.max(0, p.scrape - dt * 7)
        if (c.events) for (const e of c.events) {
          if (e.scrape) p.scrape = Math.min(1, .25 + (e.strength || 0) * 2.2)
          else if (e.type === 'impact' && clock - lastHit > .07 && (e.strength || 0) > .02) { lastHit = clock; let pan = 0; if (e.pos && c.pos && c.right) pan = Math.max(-1, Math.min(1, (e.pos.x - c.pos.x) * c.right.x + (e.pos.z - c.pos.z) * c.right.z)); q.push({ t: 'impact', s: Math.min(1, .15 + (e.strength || 0)), pan }) }
          else if (e.type === 'land') q.push({ t: 'land', s: Math.min(1, .2 + (e.strength || .4)) })
          else if (e.type === 'shift' && clock - lastShift > .08) { lastShift = clock; q.push({ t: 'shift', up: !!e.up }, { t: 'shiftClunk', s: p.model === 'dogan' ? .9 : .5 }) }
          else if (e.type === 'backfire') q.push({ t: 'pop' })
        }
      } else { p.v = p.thr = p.load = p.sqF = p.sqR = p.slideF = p.slideR = p.scrape = p.rough = p.dirt = p.pave = 0; p.wet = 0; p.rpm = 700 }
      send(q.length ? { p, ev: q } : { p }); if (q.length) q = []
    }
  }
}
