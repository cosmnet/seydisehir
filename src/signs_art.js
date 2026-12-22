// Canvas artwork for signs.js: shop fascia atlas + street furniture atlas
import * as THREE from 'three'
const TAU = Math.PI * 2
export const TW = 1024, TH = 128, COLS = 4, ROWS = 64, AW = TW * COLS, AH = TH * ROWS
const F = {
  black: '900 {s}px "Arial Black","Helvetica Neue",Arial,sans-serif', bold: '800 {s}px "Helvetica Neue",Arial,sans-serif',
  impact: '400 {s}px Impact,"Arial Narrow",sans-serif', futura: '700 {s}px Futura,"Century Gothic","Avenir Next",sans-serif',
  avenir: '800 {s}px "Avenir Next","Segoe UI",sans-serif', gill: '700 {s}px "Gill Sans","Trebuchet MS",sans-serif',
  serif: '700 {s}px Georgia,"Times New Roman",serif', script: 'italic 700 {s}px "Snell Roundhand","Brush Script MT","Segoe Script",cursive',
  rock: '700 {s}px Rockwell,"Roboto Slab",Georgia,serif', din: '700 {s}px "DIN Condensed","Arial Narrow",Impact,sans-serif',
  opt: '700 {s}px Optima,Candara,"Gill Sans",sans-serif', treb: '700 {s}px "Trebuchet MS",Verdana,sans-serif',
  round: '700 {s}px "Arial Rounded MT Bold","Varela Round",Verdana,sans-serif', copper: '700 {s}px Copperplate,"Times New Roman",serif',
}
export function fitText(g, t, font, x, y, maxW, size, align = 'left', spacing = 0) {
  let s = size; g.letterSpacing = spacing + 'px'
  g.font = (F[font] || F.bold).replace('{s}', s); let w = g.measureText(t).width
  if (w > maxW) { s = Math.max(8, s * maxW / w); g.letterSpacing = (spacing * s / size) + 'px'; g.font = (F[font] || F.bold).replace('{s}', s); w = g.measureText(t).width }
  g.textBaseline = 'alphabetic'; g.textAlign = 'left'
  const m = g.measureText(t), asc = m.actualBoundingBoxAscent, desc = m.actualBoundingBoxDescent
  const X = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x, Y = y + (asc - desc) / 2
  return { X, Y, w, s }
}
function shade(hex, k) { const c = new THREE.Color(hex).convertLinearToSRGB(); const f = v => Math.round(Math.min(1, Math.max(0, k < 0 ? v * (1 + k) : v + (1 - v) * k)) * 255); return `rgb(${f(c.r)},${f(c.g)},${f(c.b)})` }

const ICON = {
  cup(g) { g.beginPath(); g.moveTo(-26, -14); g.lineTo(20, -14); g.quadraticCurveTo(20, 24, -3, 26); g.quadraticCurveTo(-26, 24, -26, -14); g.fill(); g.lineWidth = 6; g.beginPath(); g.arc(22, 0, 11, -1.4, 1.5); g.stroke(); g.lineWidth = 4; for (const x of [-12, 4]) { g.beginPath(); g.moveTo(x, -20); g.bezierCurveTo(x - 8, -28, x + 8, -32, x, -42); g.stroke() } },
  scissors(g) { g.lineWidth = 7; for (const s of [-1, 1]) { g.beginPath(); g.arc(-22, 15 * s, 10, 0, TAU); g.stroke(); g.beginPath(); g.moveTo(-14, 9 * s); g.lineTo(38, -17 * s); g.stroke() } },
  pole(g) { g.save(); g.beginPath(); g.rect(-13, -36, 26, 72); g.fillStyle = '#fff'; g.fill(); g.clip(); for (let i = -4; i < 7; i++) { g.fillStyle = i & 1 ? '#c8161d' : '#1c3f94'; g.beginPath(); g.moveTo(-13, i * 17); g.lineTo(13, i * 17 - 14); g.lineTo(13, i * 17 - 6); g.lineTo(-13, i * 17 + 8); g.fill() } g.restore() },
  leaf(g) { g.beginPath(); g.moveTo(-28, 24); g.bezierCurveTo(-34, -22, 4, -36, 34, -28); g.bezierCurveTo(34, 8, 8, 34, -28, 24); g.fill(); g.globalCompositeOperation = 'source-atop' },
  bolt(g) { g.beginPath(); [[8, -40], [-22, 6], [-2, 6], [-10, 40], [24, -10], [4, -10]].forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.fill() },
  house(g) { g.beginPath(); [[0, -36], [38, 0], [26, 0], [26, 34], [7, 34], [7, 10], [-9, 10], [-9, 34], [-26, 34], [-26, 0], [-38, 0]].forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.fill() },
  glasses(g) { g.lineWidth = 7; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(22 * s, 2, 17, 15, 0, 0, TAU); g.stroke() } g.beginPath(); g.moveTo(-6, 0); g.quadraticCurveTo(0, -7, 6, 0); g.stroke() },
  gem(g) { g.beginPath(); [[-18, -26], [18, -26], [36, -6], [0, 34], [-36, -6]].forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.fill() },
  flame(g) { g.beginPath(); g.moveTo(2, -42); g.bezierCurveTo(8, -18, 34, -8, 24, 20); g.bezierCurveTo(16, 42, -20, 42, -26, 16); g.bezierCurveTo(-28, -2, -12, -6, -10, -22); g.bezierCurveTo(-2, -20, 6, -28, 2, -42); g.fill() },
  star(g) { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i & 1 ? 15 : 36, a = i * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r) } g.fill() },
  key(g) { g.lineWidth = 9; g.beginPath(); g.arc(-20, 0, 14, 0, TAU); g.stroke(); g.beginPath(); g.moveTo(-6, 0); g.lineTo(36, 0); g.moveTo(24, 0); g.lineTo(24, 13); g.moveTo(34, 0); g.lineTo(34, 13); g.stroke() },
  wheat(g) { g.lineWidth = 4; g.beginPath(); g.moveTo(0, 38); g.lineTo(0, -30); g.stroke(); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { g.beginPath(); g.ellipse(10 * s, 16 - i * 13, 5, 11, s * .7, 0, TAU); g.fill() } },
  book(g) { g.beginPath(); g.moveTo(0, -20); g.quadraticCurveTo(-20, -32, -38, -24); g.lineTo(-38, 22); g.quadraticCurveTo(-18, 16, 0, 28); g.quadraticCurveTo(18, 16, 38, 22); g.lineTo(38, -24); g.quadraticCurveTo(20, -32, 0, -20); g.fill() },
  phone(g) { g.beginPath(); g.roundRect(-18, -36, 36, 72, 7); g.fill(); g.clearRect },
  shirt(g) { g.beginPath(); [[-14, -32], [14, -32], [38, -14], [26, 4], [18, -2], [18, 34], [-18, 34], [-18, -2], [-26, 4], [-38, -14]].forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.fill() },
  drop(g) { g.beginPath(); g.moveTo(0, -38); g.bezierCurveTo(10, -14, 26, 0, 26, 14); g.arc(0, 14, 26, 0, Math.PI); g.bezierCurveTo(-26, 0, -10, -14, 0, -38); g.fill() },
  cross(g) { g.fillRect(-11, -32, 22, 64); g.fillRect(-32, -11, 64, 22) },
}
function icon(g, name, x, y, s, col) { if (!ICON[name]) return; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = g.strokeStyle = col; g.lineCap = g.lineJoin = 'round'; ICON[name](g); g.restore() }

// [trade, icon, prop, styles...]
const TR = [
  ['BERBER', 'pole', ''], ['ERKEK KUAFÖRÜ', 'scissors', ''], ['BAYAN KUAFÖRÜ', 'scissors', ''], ['MARKET', 'leaf', 'market'], ['MANAV', 'leaf', 'manav'], ['KASAP', 'flame', 'awn'],
  ['EKMEK FIRINI', 'wheat', 'awn'], ['TERZİ', 'scissors', ''], ['EMLAK', 'house', ''], ['SİGORTA', 'star', ''], ['KIRTASİYE', 'book', 'rack'], ['ÇAY OCAĞI', 'cup', 'cafe'],
  ['LOKANTASI', 'flame', 'cafe'], ['PİDE SALONU', 'flame', 'cafe'], ['ELEKTRİK', 'bolt', ''], ['NALBUR', 'key', 'nalbur'], ['OPTİK', 'glasses', ''], ['GİYİM', 'shirt', 'rack'],
  ['AYAKKABI', 'star', 'rack'], ['KUYUMCUSU', 'gem', ''], ['TUHAFİYE', 'shirt', 'rack'], ['MOBİLYA', 'house', ''], ['HALI & PERDE', 'house', ''], ['TELEFON & AKSESUAR', 'phone', ''],
  ['BEYAZ EŞYA', 'bolt', ''], ['KURUYEMİŞ', 'leaf', 'market'], ['SU BAYİİ', 'drop', 'su'], ['ÇİÇEKÇİLİK', 'leaf', 'manav'], ['DÖNER & KEBAP', 'flame', 'cafe'], ['CAFE & BISTRO', 'cup', 'cafe'],
  ['OTO YEDEK PARÇA', 'key', ''], ['HUKUK BÜROSU', 'book', ''], ['UNLU MAMULLER', 'wheat', 'cafe'], ['ZÜCCACİYE', 'cup', 'nalbur'], ['TARIM & YEM', 'wheat', 'nalbur'], ['BİLGİSAYAR', 'bolt', ''],
]
const NM = 'YILMAZ,ÖZTÜRK,KÜPE,TOROS,YEŞİLDAĞ,ANADOLU,GÜVEN,ÖZLEM,SELÇUK,DOSTLAR,HUZUR,BEREKET,ÇINAR,PINAR,YÖREM,EMRE,KARDEŞLER,YILDIZ,AKSOY,DOĞAN,NUR,ÖZGÜR,MODA,SARAY,ELİT,BİZİM,HİLAL,UĞUR,ŞEN,GÖL,LİDER,MERKEZ,ESEN,ÖZ SEYDİŞEHİR,KUĞULU,ŞAHİN,USTA,EFE,ZÜMRÜT,LALE,PAŞA,MEVLANA'.split(',')
const PAL = [['#c4161c', '#ffffff', '#ffd800'], ['#0b4ea2', '#ffffff', '#ffd400'], ['#0c7a3d', '#ffffff', '#ffe600'], ['#f4f3ee', '#b5121b', '#1b1b1b'], ['#f6f5f1', '#0b3f8a', '#d2232a'], ['#1a1a1c', '#f3f0e6', '#d8a63a'], ['#ffd21a', '#1a1a1a', '#c4161c'], ['#e8641b', '#ffffff', '#3a1508'], ['#5d1a2b', '#f5e3c0', '#d8a63a'], ['#26323a', '#ffffff', '#45b8c8'], ['#6d2077', '#ffffff', '#ffd400'], ['#0f8a92', '#ffffff', '#ffef9a'], ['#f3f0ea', '#0c6b3a', '#c4161c'], ['#4a2f1d', '#f4e6cc', '#e2a04a']]

export const BRANDS = {
  'A101': { t: 'A101', bg: '#00a3b4', fg: '#ffffff', st: 'brand', f: 'black', band: '#e2001a', sub: 'HARCA HARCA BİTMEZ', kind: 'market' },
  'BİM': { t: 'BİM', bg: '#e30613', fg: '#ffffff', st: 'brand', f: 'black', band: '#12438f', kind: 'market' },
  'Şok': { t: 'ŞOK', bg: '#ffd800', fg: '#e2001a', st: 'brand', f: 'black', band: '#e2001a', sub: 'MARKET', kind: 'market' },
  'Migros': { t: 'MİGROS', bg: '#f57f17', fg: '#ffffff', st: 'brand', f: 'round', kind: 'market' }, 'Migros Jet': { t: 'MİGROS JET', bg: '#f57f17', fg: '#ffffff', st: 'brand', f: 'round', kind: 'market' },
  'Türkiye Tarım Kredi Kooperatif Market': { t: 'TARIM KREDİ', bg: '#0b7a3b', fg: '#ffffff', st: 'brand', f: 'avenir', sub: 'KOOPERATİF MARKET', kind: 'market' },
  'Ziraat Bankası': { t: 'Ziraat Bankası', bg: '#e10514', fg: '#ffffff', st: 'brand', f: 'avenir', ic: 'wheat' },
  'Türkiye İş Bankası': { t: 'TÜRKİYE İŞ BANKASI', bg: '#12307c', fg: '#ffffff', st: 'brand', f: 'avenir' }, 'Vakıfbank': { t: 'VakıfBank', bg: '#fdb913', fg: '#1c1a17', st: 'brand', f: 'avenir' },
  'Şekerbank': { t: 'ŞEKERBANK', bg: '#0a8f3e', fg: '#ffffff', st: 'brand', f: 'avenir', ic: 'leaf' }, 'Yapı Kredi': { t: 'Yapı Kredi', bg: '#0d2f6b', fg: '#ffffff', st: 'brand', f: 'avenir' },
  'Garanti Bankası': { t: 'Garanti', bg: '#0a7d45', fg: '#ffffff', st: 'brand', f: 'avenir', ic: 'leaf' }, 'QNB': { t: 'QNB', bg: '#6b1550', fg: '#ffffff', st: 'brand', f: 'avenir' },
  'Akbank': { t: 'AKBANK', bg: '#e1000f', fg: '#ffffff', st: 'brand', f: 'black' }, 'Denizbank': { t: 'DenizBank', bg: '#0b4da0', fg: '#ffffff', st: 'brand', f: 'avenir', ic: 'drop' },
  'LC Waikiki': { t: 'LC WAIKIKI', bg: '#0a4aa3', fg: '#ffffff', st: 'brand', f: 'avenir', kind: 'rack' }, 'PTT': { t: 'PTT', bg: '#ffcf00', fg: '#123a86', st: 'brand', f: 'black', sub: 'SEYDİŞEHİR MERKEZ MÜDÜRLÜĞÜ' },
  'Köfteci Yusuf': { t: 'KÖFTECİ YUSUF', bg: '#c5161d', fg: '#ffffff', st: 'brand', f: 'rock', kind: 'cafe' },
}
export const OBS = [
  ['SUNNY', -35, -40, [1, 0], { bg: '#5b2a86', fg: '#ffffff', st: 'brand', f: 'black', sub: 'ELEKTRONİK' }], ['karaca', -35, -25, [1, 0], { bg: '#141414', fg: '#f6f4ef', st: 'channel', f: 'futura' }],
  ['ALBERO', -35, -8, [1, 0], { bg: '#f7c600', fg: '#191919', st: 'brand', f: 'futura', sub: 'GİYİM' }], ['SHE', 51, -16, [-1, 0], { bg: '#d3141c', fg: '#ffffff', st: 'channel', f: 'futura', kind: 'rack' }],
  ['GAMESTATION', 66, 26, [-1, 0], { bg: '#15161c', fg: '#39d0ff', st: 'channel', f: 'impact', sub: 'PLAYSTATION CAFE' }], ['BİZİM ÇORBACI', 50, -75, null, { bg: '#7d1a16', fg: '#ffe9bd', st: 'light', f: 'rock', ic: 'flame', kind: 'cafe', ph: 1 }],
  ['MİSS ÇORBA', 57, 12, null, { bg: '#c41a1f', fg: '#ffffff', st: 'light', f: 'round', ic: 'cup', kind: 'cafe', ph: 1 }], ['KASAP AKKOYUNLAR', 122, 356, null, { bg: '#f4f3ee', fg: '#b5121b', st: 'light', f: 'black', ic: 'flame', kind: 'awn', ph: 1 }],
  ['TURKCELL', 134, 352, null, { bg: '#ffc900', fg: '#123a7c', st: 'brand', f: 'avenir' }], ['SARRAF YAVUZ', 138, 366, null, { bg: '#17130f', fg: '#e2b653', st: 'gold', f: 'serif', ic: 'gem' }],
  ['KOÇACINAR', 126, 372, null, { bg: '#0b4ea2', fg: '#ffffff', st: 'light', f: 'gill', ph: 1 }], ['AKDEMİR ALIŞVERİŞ MERKEZİ', 0, 288, null, { bg: '#c4161c', fg: '#ffffff', st: 'light', f: 'black', kind: 'market', wide: 1 }],
  ['ÇARŞI RESTAURANT', 80, 560, null, { bg: '#4a2f1d', fg: '#f4e6cc', st: 'gold', f: 'copper', ic: 'flame', kind: 'cafe' }],
]

export function drawTile(g, o, R) {
  const W = TW, H = TH, bg = o.bg, fg = o.fg, ac = o.ac || fg
  g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip()
  let gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, shade(bg, .1)); gr.addColorStop(.5, bg); gr.addColorStop(1, shade(bg, -.14)); g.fillStyle = gr; g.fillRect(0, 0, W, H)
  const metal = (a, b, c) => { const q = g.createLinearGradient(0, 24, 0, 104); q.addColorStop(0, a); q.addColorStop(.45, b); q.addColorStop(.52, c); q.addColorStop(1, a); return q }
  if (o.st === 'channel' || o.st === 'gold') { // composite panels with raised letters
    g.globalAlpha = .03; for (let i = 0; i < 160; i++) { g.fillStyle = R() < .5 ? '#fff' : '#000'; g.fillRect(0, R() * H, W, 1) } g.globalAlpha = 1
    g.fillStyle = 'rgba(0,0,0,.45)'; for (let x = 256; x < W; x += 256) g.fillRect(x, 0, 2, H)
  } else if (o.st === 'swoosh') {
    g.fillStyle = ac; g.globalAlpha = .9; g.beginPath(); g.moveTo(0, H); g.bezierCurveTo(W * .3, H * .84, W * .6, H * 1.06, W, H * .86); g.lineTo(W, H); g.fill(); g.globalAlpha = .22; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W * .4, 0); g.bezierCurveTo(W * .25, H * .4, W * .1, H * .3, 0, H * .7); g.fill(); g.globalAlpha = 1
  } else if (o.st === 'wood') {
    for (let y = 0; y < H; y += 26) { g.fillStyle = `rgba(${R() < .5 ? '0,0,0' : '255,220,170'},${.05 + R() * .12})`; g.fillRect(0, y, W, 26); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, y, W, 2); for (let k = 0; k < 10; k++) { g.fillStyle = 'rgba(20,8,0,.13)'; g.fillRect(R() * W, y + R() * 24, 80 + R() * 300, 1.5) } }
  }
  if (o.band) { g.fillStyle = o.band; g.fillRect(0, H - 17, W, 17) }
  let l = 34, r = W - 34
  if (o.ic) { if (o.st !== 'brand' && o.st !== 'gold' && R() < .6) { g.fillStyle = fg; g.beginPath(); g.arc(70, 64, 48, 0, TAU); g.fill(); icon(g, o.ic, 70, 64, .82, bg) } else icon(g, o.ic, 74, 64, 1.1, o.st === 'gold' ? '#d9ab4d' : ac); l = 140 }
  if (o.ph) { // phone block at right
    const ph = o.phone; g.fillStyle = ac; const p = fitText(g, ph, 'din', W - 30, 88, 220, 34, 'right'); g.fillText(ph, p.X, p.Y)
    g.fillStyle = fg; const q = fitText(g, o.tag || 'TEL', 'bold', W - 30, 42, 220, 21, 'right'); g.fillText(o.tag || 'TEL', q.X, q.Y); r = Math.min(p.X, q.X) - 30
    g.globalAlpha = .5; g.fillRect(r + 12, 22, 2, 84); g.globalAlpha = 1
  }
  const cy = o.sub ? 50 : o.band ? 56 : 64, size = o.sub ? 78 : o.st === 'brand' ? 98 : 86
  const al = o.ph || (o.ic && R() < .5) ? 'left' : 'center'
  const p = fitText(g, o.t, o.f, al === 'center' ? (l + r) / 2 : l, cy, r - l, size, al, o.sp || 0)
  if (o.st === 'channel' || o.st === 'gold') {
    g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 9; g.shadowOffsetX = 5; g.shadowOffsetY = 8; g.fillStyle = shade(fg, -.55); g.fillText(o.t, p.X, p.Y); g.shadowColor = 'transparent'
    for (let i = 5; i > 0; i--) g.fillText(o.t, p.X + i * .7, p.Y + i * .8)
    g.fillStyle = o.st === 'gold' ? metal('#8c6420', '#fbe6a6', '#c08f35') : o.brushed ? metal('#8d9296', '#f4f6f7', '#b9bec2') : fg; g.fillText(o.t, p.X, p.Y)
  } else {
    if (o.outline) { g.lineWidth = 9; g.lineJoin = 'round'; g.strokeStyle = o.outline; g.strokeText(o.t, p.X, p.Y) } else if (o.st !== 'brand') { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillText(o.t, p.X + 3, p.Y + 3) }
    g.fillStyle = fg; g.fillText(o.t, p.X, p.Y)
  }
  if (o.sub) { g.fillStyle = o.st === 'gold' ? '#d9ab4d' : o.st === 'swoosh' ? fg : ac; const q = fitText(g, o.sub, 'avenir', al === 'center' ? (l + r) / 2 : l, o.band ? 98 : o.st === 'swoosh' ? 98 : 106, r - l, 25, al, 5); g.fillText(o.sub, q.X, q.Y) }
  // weathering: sun fade, grime, streaks, panel joints
  g.globalAlpha = 1; const wth = o.st === 'brand' ? .5 : .5 + R()
  if (R() < .45 && o.st !== 'brand') { g.fillStyle = `rgba(235,230,215,${.05 + R() * .13})`; g.fillRect(0, 0, W, H) }
  gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, `rgba(40,32,22,${.26 * wth})`); gr.addColorStop(.14, 'rgba(40,32,22,.02)'); gr.addColorStop(.85, 'rgba(40,32,22,0)'); gr.addColorStop(1, `rgba(40,32,22,${.3 * wth})`); g.fillStyle = gr; g.fillRect(0, 0, W, H)
  for (let i = 0; i < 26 * wth; i++) { const x = R() * W, h = 20 + R() * 100; const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, `rgba(45,36,26,${.05 + R() * .13})`); q.addColorStop(1, 'rgba(45,36,26,0)'); g.fillStyle = q; g.fillRect(x, 0, 1 + R() * 7, h) }
  g.fillStyle = 'rgba(0,0,0,.16)'; if (o.st !== 'channel' && o.st !== 'gold') { g.fillRect(W / 3 | 0, 0, 1.5, H); g.fillRect(W * 2 / 3 | 0, 0, 1.5, H) }
  g.restore()
}

export function buildAtlas(ctx, rng) {
  const cv = document.createElement('canvas'); cv.width = AW; cv.height = AH; const g = cv.getContext('2d'), R = rng(4242)
  g.fillStyle = '#fff'; g.fillRect(0, 0, AW, AH)
  const tiles = []; const byName = {}
  const add = (key, o) => { const i = tiles.length; if (i >= COLS * ROWS - 4) return i - 1; o.phone = o.phone || `0332 582 xx xx`; tiles.push(o); if (key) byName[key] = i; g.save(); g.translate((i % COLS) * TW, (i / COLS | 0) * TH); try { drawTile(g, o, R) } catch (e) { } g.restore(); return i }
  for (const [n, , , , o] of OBS) add('obs:' + n, { t: n, ...o, key: n })
  for (const k in BRANDS) add('brand:' + k, { ...BRANDS[k], key: k })
  const kinds = { pharmacy: 1, restaurant: 1, cafe: 1, pastry: 1, butcher: 1, notary: 1, convenience: 1, clothes: 1 }
  for (const p of ctx.data.pois || []) {
    if (!p.name || !kinds[p.kind] || BRANDS[p.brand] || byName['poi:' + p.name] !== undefined || Math.hypot(p.x, p.z) > 1700) continue
    const nm = p.name.replace(/i/g, 'İ').replace(/ı/g, 'I').toUpperCase(), q = R()
    const o = p.kind === 'pharmacy' ? { t: q < .5 ? p.name : nm, bg: q < .75 ? '#f7f7f4' : '#d5121b', fg: q < .75 ? '#d5121b' : '#ffffff', st: 'light', f: ['avenir', 'bold', 'treb', 'gill'][R() * 4 | 0], ic: 'cross', ph: R() < .5, tag: 'ECZANE', kind: 'ecz' }
      : p.kind === 'notary' ? { t: 'SEYDİŞEHİR NOTERLİĞİ', bg: '#b5121b', fg: '#ffffff', st: 'light', f: 'bold', sub: 'T.C.' }
        : { t: nm, bg: ['#3a2418', '#17201f', '#7b1b22', '#f3ede0'][R() * 4 | 0], fg: '#f7e8c8', st: R() < .5 ? 'gold' : 'channel', f: ['script', 'serif', 'rock', 'copper'][R() * 4 | 0], ic: p.kind === 'pastry' || p.kind === 'cafe' ? 'cup' : 'flame', kind: 'cafe' }
    if (o.bg === '#f3ede0') { o.fg = '#5a2a18'; o.st = 'light' }
    if (o.f === 'script') o.t = p.name
    add('poi:' + p.name, o)
  }
  const gen0 = tiles.length; const fs = Object.keys(F).filter(f => f !== 'script')
  for (let i = 0; tiles.length < COLS * ROWS - 4; i++) {
    const [tr, ic, kind] = TR[i % TR.length], pal = PAL[(i * 5 + (R() * PAL.length | 0)) % PAL.length], nm = NM[(i * 11 + (i / TR.length | 0) * 7) % NM.length], q = R()
    const st = tr.includes('KUYUM') ? 'gold' : q < .42 ? 'light' : q < .62 ? 'swoosh' : q < .82 ? 'channel' : q < .9 ? 'wood' : 'light'
    const o = { bg: pal[0], fg: pal[1], ac: pal[2], st, f: fs[R() * fs.length | 0], ic: R() < .72 ? ic : null, kind, ph: R() < .5 }
    if (st === 'gold') { o.bg = R() < .5 ? '#1a1512' : '#4b0f1a'; o.fg = '#e2b653' }
    if (st === 'channel') { o.bg = ['#1d1f22', '#2f3437', '#3a2a20', '#75787a', '#1b2b3f', '#5c1620'][R() * 6 | 0]; o.fg = ['#f6f4ef', '#ffffff', '#ffcf4a'][R() * 3 | 0]; o.ac = o.fg; o.brushed = R() < .4 }
    if (st === 'wood') { o.bg = ['#6a4526', '#4d321d', '#7a5836'][R() * 3 | 0]; o.fg = '#f7ecd6'; o.ac = '#ffd98a' }
    if (R() < .5) o.t = `${nm} ${tr}`; else { o.t = nm; o.sub = tr }
    if (R() < .12 && !o.sub) o.t = tr
    if (st === 'light' && R() < .2) o.outline = shade(o.bg, -.5)
    o.tag = R() < .5 ? 'SİPARİŞ HATTI' : 'TEL'; o.key = tr; add(null, o)
  }
  // blades 128x128 in the last 3 tiles; the very last tile stays white
  const bl = [['E', '#ffffff', '#e1000f'], ['BERBER', '#1c3f94', '#ffffff', 'pole'], ['KUAFÖR', '#6d2077', '#ffffff', 'scissors'], ['DÖNER', '#c4161c', '#ffe600', 'flame'], ['ÇAY', '#5d1a2b', '#ffffff', 'cup'], ['CAFE', '#2c1a10', '#f4d9a8', 'cup'], ['EMLAK', '#ffd21a', '#1a1a1a', 'house'], ['OPTİK', '#0b4ea2', '#ffffff', 'glasses'],
  ['MARKET', '#0c7a3d', '#ffffff', 'leaf'], ['EKMEK', '#e8a33a', '#4a2200', 'wheat'], ['ALTIN', '#17130f', '#e2b653', 'gem'], ['TERZİ', '#f4f3ee', '#26323a', 'scissors'], ['KASAP', '#ffffff', '#c4161c', 'flame'], ['KIRTASİYE', '#0f8a92', '#ffffff', 'book'], ['GSM', '#ffc900', '#123a7c', 'phone'], ['ANAHTAR', '#26323a', '#ffd400', 'key'],
  ['GİYİM', '#d3145a', '#ffffff', 'shirt'], ['SU', '#1a86d0', '#ffffff', 'drop'], ['SİGORTA', '#ffffff', '#0b4ea2', 'star'], ['PİDE', '#e8641b', '#ffffff', 'flame'], ['ELEKTRİK', '#1a1a1c', '#ffd400', 'bolt'], ['DİŞ', '#ffffff', '#0f8a92', 'cross'], ['DURAK', '#0b4ea2', '#ffffff', 'star'], ['AÇIK', '#0a7d45', '#ffffff', 'star']]
  const b0 = COLS * ROWS - 4, blades = []
  bl.forEach(([t, bg, fg, ic], i) => {
    const ti = b0 + (i / 8 | 0), x = (ti % COLS) * TW + (i % 8) * 128, y = (ti / COLS | 0) * TH; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, 128, 128); g.clip(); g.fillStyle = bg; g.fillRect(0, 0, 128, 128); g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(7, 7, 114, 114); g.fillStyle = fg
    if (t === 'E') { const p = fitText(g, 'E', 'black', 64, 66, 110, 112, 'center'); g.fillText('E', p.X, p.Y) } else { icon(g, ic, 64, 48, .82, fg); g.fillStyle = fg; const p = fitText(g, t, 'bold', 64, 103, 104, 26, 'center'); g.fillText(t, p.X, p.Y) }
    g.restore(); blades.push([x / AW, 1 - (y + 128) / AH, (x + 128) / AW, 1 - y / AH])
  })
  const W = COLS * ROWS - 1, white = [((W % COLS) * TW + 512) / AW, 1 - ((W / COLS | 0) * TH + 64) / AH]
  const uv = i => { const x = (i % COLS) * TW, y = (i / COLS | 0) * TH; return [(x + 3) / AW, 1 - (y + TH - 3) / AH, (x + TW - 3) / AW, 1 - (y + 3) / AH] }
  return { cv, tiles, byName, gen0, blades, bladeNames: bl.map(b => b[0]), white, uv }
}

export function buildMisc(names, rng) {
  const W = 2048, H = 4096, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), R = rng(99), at = {}
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H)
  const reg = (k, x, y, w, h, fn) => { at[k] = [(x + 1) / W, 1 - (y + h - 1) / H, (x + w - 1) / W, 1 - (y + 1) / H]; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); try { fn(w, h) } catch (e) { } g.restore() }
  const T = (t, f, x, y, mw, s, col, al = 'center') => { g.fillStyle = col; const p = fitText(g, t, f, x, y, mw, s, al); g.fillText(t, p.X, p.Y) }
  const disc = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(128, 128, r, 0, TAU); g.fill() }, poly = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.closePath(); g.fill() }
  const S = (k, i, fn) => reg(k, (i % 8) * 256, (i / 8 | 0) * 256, 256, 256, () => { g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); fn() })
  S('keep', 0, () => { g.fillStyle = '#0a50a8'; g.fillRect(0, 0, 256, 256); disc(126, '#fff'); disc(119, '#0a50a8'); g.save(); g.translate(128, 128); g.rotate(Math.PI / 4); g.fillStyle = '#fff'; g.fillRect(-72, -14, 92, 28); poly([[10, -46], [82, 0], [10, 46]], '#fff'); g.restore() })
  S('dur', 1, () => { g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); g.save(); g.translate(128, 128); const o = r => Array.from({ length: 8 }, (_, i) => [Math.cos((i + .5) * TAU / 8) * r, Math.sin((i + .5) * TAU / 8) * r]); poly(o(128), '#fff'); poly(o(120), '#c8101a'); g.restore(); T('DUR', 'bold', 128, 130, 190, 96, '#fff') })
  S('yol', 2, () => { g.fillStyle = '#c8101a'; g.fillRect(0, 0, 256, 256); poly([[42, 48], [214, 48], [128, 198]], '#fff') })
  S('yaya', 3, () => { g.fillStyle = '#0a50a8'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(8, 8, 240, 240); poly([[128, 34], [226, 206], [30, 206]], '#fff'); g.strokeStyle = g.fillStyle = '#111'; g.lineCap = 'round'; g.beginPath(); g.arc(130, 88, 10, 0, TAU); g.fill(); g.lineWidth = 12; g.beginPath(); g.moveTo(128, 104); g.lineTo(125, 142); g.lineTo(106, 180); g.moveTo(125, 142); g.lineTo(148, 180); g.stroke(); g.lineWidth = 8; g.beginPath(); g.moveTo(104, 134); g.lineTo(127, 112); g.lineTo(152, 132); g.stroke(); for (let i = 0; i < 5; i++) g.fillRect(62 + i * 28, 188, 16, 10) })
  S('park', 4, () => { g.fillStyle = '#c8101a'; g.fillRect(0, 0, 256, 256); disc(126, '#c8101a'); disc(100, '#0a50a8'); g.save(); g.translate(128, 128); g.rotate(Math.PI / 4); g.fillStyle = '#c8101a'; g.fillRect(-110, -13, 220, 26); g.restore() })
  S('h50', 5, () => { g.fillStyle = '#c8101a'; g.fillRect(0, 0, 256, 256); disc(126, '#c8101a'); disc(97, '#fff'); T('50', 'bold', 128, 130, 160, 118, '#111') })
  S('h30', 6, () => { g.fillStyle = '#c8101a'; g.fillRect(0, 0, 256, 256); disc(97, '#fff'); T('30', 'bold', 128, 130, 160, 118, '#111') })
  S('chev', 7, () => { g.fillStyle = '#ffcc00'; g.fillRect(0, 0, 256, 256); for (let i = -1; i < 5; i++) poly([[i * 88, 0], [i * 88 + 44, 0], [i * 88 + 108, 128], [i * 88 + 44, 256], [i * 88, 256], [i * 88 + 64, 128]], '#111') })
  S('durak', 8, () => { g.fillStyle = '#0a50a8'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#fff'; g.fillRect(28, 28, 200, 150); g.fillStyle = '#111'; g.beginPath(); g.roundRect(52, 62, 152, 80, 12); g.fill(); g.fillStyle = '#fff'; for (let i = 0; i < 4; i++) g.fillRect(62 + i * 34, 74, 28, 28); g.fillStyle = '#111'; for (const x of [84, 172]) { g.beginPath(); g.arc(x, 144, 14, 0, TAU); g.fill() } T('DURAK', 'bold', 128, 214, 200, 46, '#fff') })
  S('mh', 9, () => { g.fillStyle = '#4a4845'; g.fillRect(0, 0, 256, 256); disc(126, '#393836'); disc(114, '#54524e'); g.save(); g.beginPath(); g.arc(128, 128, 108, 0, TAU); g.clip(); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.fillStyle = (x + y) & 1 ? '#3c3a38' : '#65625d'; g.fillRect(x * 16 + 2, y * 16 + 2, 12, 12) } g.restore(); disc(38, '#4b4945'); T('SU', 'bold', 128, 128, 60, 40, '#6f6c66') })
  S('dolmus', 10, () => { g.fillStyle = '#f2b705'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#111'; g.lineWidth = 8; g.strokeRect(10, 10, 236, 236); T('D', 'black', 128, 100, 180, 130, '#111'); T('DOLMUŞ', 'bold', 128, 206, 210, 44, '#111') })
  S('elec', 11, () => { g.fillStyle = '#a9aca6'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#6d706b'; g.lineWidth = 4; g.strokeRect(8, 8, 118, 240); g.strokeRect(130, 8, 118, 240); g.fillStyle = '#7d807b'; for (let i = 0; i < 9; i++) { g.fillRect(28, 26 + i * 8, 76, 3); g.fillRect(152, 26 + i * 8, 76, 3) } poly([[67, 118], [100, 176], [34, 176]], '#ffd200'); g.save(); g.translate(67, 154); g.scale(.45, .45); ICON.bolt(Object.assign(g, { fillStyle: '#111' })); g.restore(); for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(70,50,30,.15)'; g.fillRect(R() * 256, 190 + R() * 60, 4 + R() * 20, 60) } })
  // fridge fronts
  const fr = (k, x, c, n) => reg(k, x, 512, 256, 512, () => { g.fillStyle = c; g.fillRect(0, 0, 256, 512); T(n, 'round', 128, 40, 220, 52, '#fff'); g.fillStyle = '#1b2226'; g.fillRect(18, 78, 220, 400); for (let s = 0; s < 5; s++) { const y = 88 + s * 78; g.fillStyle = 'rgba(225,238,245,.35)'; g.fillRect(18, y, 220, 72); for (let i = 0; i < 9; i++) { const bx = 24 + i * 24, col = ['#c8161d', '#e8741b', '#1a7f3c', '#2a7fd0', '#f1f1ea', '#5a2410', '#ffd21a'][(s * 2 + (i / 3 | 0)) % 7]; g.fillStyle = col; g.fillRect(bx, y + 22, 18, 48); g.fillRect(bx + 5, y + 10, 8, 14); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(bx, y + 38, 18, 12); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(bx + 14, y + 22, 4, 48) } g.fillStyle = '#d5dadd'; g.fillRect(18, y + 70, 220, 5) } const q = g.createLinearGradient(18, 78, 238, 300); q.addColorStop(0, 'rgba(255,255,255,.28)'); q.addColorStop(.35, 'rgba(255,255,255,.04)'); q.addColorStop(.4, 'rgba(255,255,255,.16)'); q.addColorStop(.6, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(18, 78, 220, 400) })
  fr('fr0', 0, '#b8121a', 'soğuk içecek'); fr('fr1', 256, '#0b4ea2', 'dondurma')
  const mount = (w, h, y0, c1, c2) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, c1); q.addColorStop(1, c2); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let l = 0; l < 4; l++) { g.fillStyle = ['#8fa9bb', '#64869a', '#41685f', '#274a34'][l]; g.beginPath(); g.moveTo(0, h); let y = y0 + l * h * .1; for (let x = 0; x <= w; x += 16) { y += (R() - .5) * 26; g.lineTo(x, y + Math.sin(x / w * (5 + l) + l * 2) * h * .07) } g.lineTo(w, h); g.fill() } }
  const clp = (k, x, fn) => reg(k, x, 512, 340, 512, fn)
  clp('ad0', 512, (w, h) => { mount(w, h, 210, '#4aa0dc', '#e8f3f5'); T('KUĞULU', 'futura', w / 2, 62, 300, 62, '#fff'); T('TABİAT PARKI', 'futura', w / 2, 112, 300, 36, '#fff'); g.fillStyle = '#1c86a8'; g.fillRect(0, 410, w, 102); T('SEYDİŞEHİR', 'avenir', w / 2, 462, 290, 40, '#fff') })
  clp('ad1', 852, (w, h) => { const q = g.createRadialGradient(w / 2, 260, 10, w / 2, 260, 300); q.addColorStop(0, '#ffcf7a'); q.addColorStop(.4, '#b5651d'); q.addColorStop(1, '#1c0d06'); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { const x = R() * w, up = R() < .6; g.fillStyle = `rgba(${40 + R() * 60},${20 + R() * 30},10,.85)`; const L = 60 + R() * 150; poly(up ? [[x - 14, 0], [x + 14, 0], [x, L]] : [[x - 16, h], [x + 16, h], [x, h - L]], g.fillStyle) } T('TINAZTEPE', 'copper', w / 2, 230, 300, 56, '#fff'); T('MAĞARASI', 'copper', w / 2, 280, 300, 42, '#ffe2a8') })
  clp('ad2', 1192, (w, h) => { g.fillStyle = '#0c6b3a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd21a'; g.beginPath(); g.arc(w / 2, 300, 130, 0, TAU); g.fill(); T('TAZE', 'black', w / 2, 80, 300, 84, '#fff'); T('YÖRESEL ÜRÜNLER', 'avenir', w / 2, 140, 300, 30, '#ffe600'); icon(g, 'wheat', w / 2, 300, 2.6, '#7a4a10'); T('Seydişehir Pazarı', 'script', w / 2, 466, 300, 38, '#fff') })
  const bb = (k, x, fn) => reg(k, x, 1024, 1024, 512, fn)
  bb('bb0', 0, (w, h) => { mount(w, h, 250, '#2f8fd6', '#fbe9c8'); T("KÜPE DAĞI'NIN ETEĞİNDE", 'avenir', w / 2, 90, 900, 54, '#fff'); T('SEYDİŞEHİR', 'futura', w / 2, 178, 900, 116, '#fff') ; T('SEYDİŞEHİR BELEDİYESİ', 'avenir', w / 2, 476, 700, 34, '#fff') })
  bb('bb1', 1024, (w, h) => { g.fillStyle = '#c4161c'; g.fillRect(0, 0, w, h); poly([[620, 0], [1024, 0], [1024, 512], [480, 512]], '#ffd21a'); T('YAZ', 'black', 270, 130, 420, 130, '#fff'); T('KAMPANYASI', 'black', 290, 250, 480, 74, '#fff'); T("%30'a varan indirim", 'avenir', 270, 350, 430, 44, '#ffe9a0'); T('%30', 'black', 790, 260, 380, 200, '#c4161c') })
  // street names: 8 x 32 plates
  names.slice(0, 256).forEach((n, i) => reg('n:' + n, (i % 8) * 256, 2048 + (i / 8 | 0) * 64, 256, 64, () => { g.fillStyle = '#0b3f94'; g.fillRect(0, 0, 256, 64); g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(4, 4, 248, 56); T('SEYDİŞEHİR BELEDİYESİ', 'avenir', 128, 14, 200, 9, '#dfe9ff'); T(n, 'bold', 128, 38, 232, 30, '#fff') }))
  reg('white', 1600, 512, 64, 64, () => { g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64) }); const w = at.white; at.w = [(w[0] + w[2]) / 2, (w[1] + w[3]) / 2]
  return { cv, at }
}
