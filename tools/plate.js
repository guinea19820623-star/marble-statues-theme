// One statue plate in marble tones: brightness bands (filled, softly blurred) plus
// carved lines (dark creases) and a moonlit outline, from the maps maps.py writes.
// Settings come from environment variables (see statues.json and build.js).
// Run alone: STATUE_MAP=<maps folder> node plate.js x out.svg
const fs = require('fs'), path = require('path')
const L = require('./engrave.js')
const { clamp, sstep, contours, hatch, Ink, num, nums, simplify, W, H } = L

// 每尊雕像的設定（環境變數）：資料圖資料夾、下巴高度（雕像高 950 的單位）、縮放、右邊留白；預設是維納斯
const MAP = process.env.STATUE_MAP || (require.main === module && process.argv[2])
if (!MAP) throw new Error('STATUE_MAP: the folder maps.py wrote')
const CH = +(process.env.STATUE_CHIN || 122), MARGIN = +(process.env.STATUE_MARGIN || 10)
const meta = JSON.parse(fs.readFileSync(path.join(MAP, 'meta.json'), 'utf8'))
const MW = meta.w, MH = meta.h
const SC = MH / 950, K = +(process.env.STATUE_K || 0.82)
const R = r => Math.max(1, Math.round(r * SC))
const rd = (n, c = 1) => new Float32Array(fs.readFileSync(path.join(MAP, n + '.bin')).buffer.slice(0)).subarray(0, MW * MH * c)
const mask = rd('mask'), depth = rd('depth'), ao = rd('ao'), nrm = rd('normal', 3)
const ONES = new Float32Array(MW * MH).fill(1)

function blur(src, r, m = mask) {
  const tmp = new Float32Array(MW * MH), out = new Float32Array(MW * MH), wt = new Float32Array(MW * MH)
  for (let y = 0; y < MH; y++) {
    let s = 0, w = 0
    for (let k = -r; k <= r; k++) { const xx = k; if (xx < 0 || xx >= MW) continue; const i = y * MW + xx; s += src[i] * m[i]; w += m[i] }
    for (let x = 0; x < MW; x++) {
      tmp[y * MW + x] = s; wt[y * MW + x] = w
      const xo = x - r, xi = x + r + 1
      if (xo >= 0) { const i = y * MW + xo; s -= src[i] * m[i]; w -= m[i] }
      if (xi < MW) { const i = y * MW + xi; s += src[i] * m[i]; w += m[i] }
    }
  }
  for (let x = 0; x < MW; x++) {
    let s = 0, w = 0
    for (let k = -r; k <= r; k++) { if (k < 0 || k >= MH) continue; const i = k * MW + x; s += tmp[i]; w += wt[i] }
    for (let y = 0; y < MH; y++) {
      out[y * MW + x] = w > 1e-6 ? s / w : 0
      const yo = y - r, yi = y + r + 1
      if (yo >= 0) { const i = yo * MW + x; s -= tmp[i]; w -= wt[i] }
      if (yi < MH) { const i = yi * MW + x; s += tmp[i]; w += wt[i] }
    }
  }
  return out
}
const S = arr => (x, y) => {
  const fx = clamp(x, 0, MW - 1.001), fy = clamp(y, 0, MH - 1.001), i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, k = j * MW + i
  return (arr[k] * (1 - u) + arr[k + 1] * u) * (1 - v) + (arr[k + MW] * (1 - u) + arr[k + MW + 1] * u) * v
}
const ch = c => { const a = new Float32Array(MW * MH); for (let i = 0; i < MW * MH; i++) a[i] = nrm[i * 3 + c]; return a }
const DPX = depth.map(d => d / meta.scale)
let dmax = 0; for (let i = 0; i < MW * MH; i++) if (mask[i] && DPX[i] > dmax) dmax = DPX[i]
for (let i = 0; i < MW * MH; i++) if (!mask[i]) DPX[i] = dmax

// 頭部範圍（雕像高 950 的單位）：頸部 135～165 之間由頭部組淡出到身體組
const HEAD_Y0 = CH + 10, HEAD_Y1 = CH + 46
const headW = yy => 1 - sstep(HEAD_Y0, HEAD_Y1, yy)

// 亮度：月光 × 環境遮蔽（遮蔽加重一點，衣褶的凹處更深）
const LV = (() => { const v = [-0.15, 0.6, 0.78], l = Math.hypot(...v); return v.map(c => c / l) })()
function brightness(nr, ar) {
  const NX = blur(ch(0), nr), NY = blur(ch(1), nr), NZ = blur(ch(2), nr), A = blur(ao, ar), B = new Float32Array(MW * MH)
  for (let i = 0; i < MW * MH; i++) {
    if (!mask[i]) continue
    const X = NX[i], Y = NY[i], Z = NZ[i], l = Math.hypot(X, Y, Z) || 1
    const lam = Math.max(0, (X * LV[0] + Y * LV[1] + Z * LV[2]) / l)
    B[i] = clamp(lam ** 1.25 * (0.22 + 0.78 * clamp((A[i] - 0.25) / 0.75)))
  }
  return B
}
const BRb = blur(brightness(R(1.5), R(4)), R(2)) // 身體
const BRh = blur(brightness(R(0.6), R(2)), R(0.6)) // 頭部：保留五官與髮絲
const Mb = blur(mask, 1, ONES), Me = blur(mask, R(4), ONES)
const m = S(Mb), me = S(Me), brb = S(BRb), brh = S(BRh)

// 折邊（深度的小模糊減大模糊過零，且夠陡）：身體用大尺度，頭部用小尺度
function edges(r1, r2) {
  const DS = blur(DPX, r1), DL = blur(DPX, r2), LOG = new Float32Array(MW * MH), GE = new Float32Array(MW * MH)
  for (let y = 1; y < MH - 1; y++) for (let x = 1; x < MW - 1; x++) { const i = y * MW + x; LOG[i] = DS[i] - DL[i]; GE[i] = Math.hypot(DS[i + 1] - DS[i - 1], DS[i + MW] - DS[i - MW]) / 2 }
  return { lg: S(LOG), ge: S(GE) }
}
const Eb = edges(R(1), R(5)), Eh = edges(R(0.4), R(1.8))

// 座標換算：資料圖 → 雕像高 950 的單位
const toU = lines => lines.map(({ li, pts }) => ({ li, pts: pts.map(([x, y]) => [x / SC, y / SC]) }))
const at = f => (x, y) => f(x * SC, y * SC)
const pathD = (pts, tol, close) => { const p = simplify(pts, tol); let px = Math.round(p[0][0] * 10) / 10, py = Math.round(p[0][1] * 10) / 10; let s = 'M' + nums([px, py]); const rel = []; for (let i = 1; i < p.length; i++) { const x = Math.round(p[i][0] * 10) / 10, y = Math.round(p[i][1] * 10) / 10; rel.push(x - px, y - py); px = x; py = y } return s + 'l' + nums(rel) + (close ? 'z' : '') }
const PAD = 4 * SC
const loops = (field, lv, step, tol, bb = [-PAD, -PAD, MW + PAD, MH + PAD]) => toU(contours(field, bb, step, [lv])).filter(c => c.pts.length > 4).map(c => pathD(c.pts, tol, true)).join('')

const C = { bg: '#10131d', bg2: '#080a11', ink: '#e6e9f2', cut: '#141824' }
let defs = '', body = ''
const SIL = loops((x, y) => m(x, y), 0.5, SC * 0.5, 0.3)
// 剪影可能有洞（兩腿之間、手臂與身體之間），用 evenodd 讓洞透出夜色
defs += `<clipPath id="sil"><path d="${SIL}" clip-rule="evenodd"/></clipPath>`
// 色階：陰影是中灰、亮面近白
const lo = [0x44, 0x4a, 0x5c], hi = [0xf4, 0xf6, 0xfa], hex = t => '#' + lo.map((c, k) => Math.round(c + (hi[k] - c) * t).toString(16).padStart(2, '0')).join('')
const bandsOf = n => Array.from({ length: n }, (_, k) => [k === 0 ? 0 : 0.04 + 0.9 * (k / n) ** 1.1, hex((k / (n - 1)) ** 0.9)])
const fieldOf = br => (x, y) => m(x, y) < 0.5 ? -1 : br(x, y)
// 身體組（頭部組蓋住的上方不畫，省字數；柔化 3，外框可以粗一點）
const parts = {}
{
  const bands = bandsOf(+(process.env.STATUE_BODYBANDS || 12)), f = fieldOf(brb), BT = +(process.env.STATUE_BODYTOL || 1.3), bb = [-PAD, (CH + 2) * SC, MW + PAD, MH + PAD]
  defs += `<filter id="soft" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="3"/></filter>`
  let g = `<path d="${SIL}" fill="${bands[0][1]}" fill-rule="evenodd"/>`
  for (const [lv, col] of bands.slice(1)) g += `<path d="${loops(f, lv, SC * 1.5 * BT / 1.3, BT, bb)}" fill="${col}" fill-rule="evenodd"/>`
  parts.bodyFill = `<g clip-path="url(#sil)"><g filter="url(#soft)">${g}</g></g>`
}
// 頭部組：柔化少、層數多，只取頸部以上，往下淡出
{
  const bands = bandsOf(+(process.env.STATUE_HEADBANDS || 13)), HT = +(process.env.STATUE_HEADTOL || 0.55), f = fieldOf(brh), bb = [-PAD, -PAD, MW + PAD, (HEAD_Y1 + 12) * SC]
  defs += `<filter id="softH" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="1.1"/></filter>`
  defs += `<linearGradient id="hg" gradientUnits="userSpaceOnUse" x1="0" y1="${HEAD_Y0}" x2="0" y2="${HEAD_Y1}"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`
  defs += `<mask id="hm" maskUnits="userSpaceOnUse" x="-20" y="-20" width="${num(MW / SC + 40)}" height="${HEAD_Y1 + 30}"><rect x="-20" y="-20" width="${num(MW / SC + 40)}" height="${HEAD_Y1 + 30}" fill="url(#hg)"/></mask>`
  let g = `<rect x="-20" y="-20" width="${num(MW / SC + 40)}" height="${HEAD_Y1 + 30}" fill="${bands[0][1]}"/>`
  for (const [lv, col] of bands.slice(1)) g += `<path d="${loops(f, lv, SC * 0.7 * HT / 0.55, HT, bb)}" fill="${col}" fill-rule="evenodd"/>`
  parts.headFill = `<g clip-path="url(#sil)"><g mask="url(#hm)"><g filter="url(#softH)">${g}</g></g></g>`
}
// 細部區（STATUE_DETAIL="x0,y0,x1,y1;x0,y0,x1,y1"，雕像高 950 的單位）：手指、胸前浮雕這類小東西，
// 用頭部那套「柔化少、層數多」的色塊蓋在身體上，邊緣用模糊的遮罩淡開
const DETAIL = (process.env.STATUE_DETAIL || '').split(';').filter(Boolean).map(t => t.split(',').map(Number))
const FEATHER = 10
const inBox = (x, y) => { let w = 0; for (const [x0, y0, x1, y1] of DETAIL) w = Math.max(w, sstep(x0 - FEATHER, x0 + FEATHER, x) * (1 - sstep(x1 - FEATHER, x1 + FEATHER, x)) * sstep(y0 - FEATHER, y0 + FEATHER, y) * (1 - sstep(y1 - FEATHER, y1 + FEATHER, y))); return w }
parts.detailFill = ''
if (DETAIL.length) {
  // 細部的亮度：比頭部稍微多柔化一點（掃描表面的粗糙才不會變成髒斑）
  const brd = S(blur(brightness(R(0.9), R(3)), R(1)))
  const bands = bandsOf(+(process.env.STATUE_DETAILBANDS || 13)), DT = +(process.env.STATUE_DETAILTOL || 0.6)
  defs += `<filter id="softD" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="1.1"/></filter><filter id="feather" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${FEATHER / 2}"/></filter>`
  defs += `<mask id="dm" maskUnits="userSpaceOnUse" x="-20" y="-20" width="${num(MW / SC + 40)}" height="990"><g filter="url(#feather)" fill="#fff">${DETAIL.map(([x0, y0, x1, y1]) => `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}"/>`).join('')}</g></mask>`
  let g = ''
  for (const [x0, y0, x1, y1] of DETAIL) {
    const bb = [(x0 - 20) * SC, (y0 - 20) * SC, (x1 + 20) * SC, (y1 + 20) * SC]
    // 區域外當成 -1：色塊在區域邊上自己收口，不會被直線硬封起來
    const f = (x, y) => (x < (x0 - 14) * SC || x > (x1 + 14) * SC || y < (y0 - 14) * SC || y > (y1 + 14) * SC || m(x, y) < 0.5) ? -1 : brd(x, y)
    // 底色只鋪在區域裡（區域外的 -1 與區域內的亮度之間收口），邊上不會露出深色
    g += `<path d="${loops(f, -0.5, SC * 0.6 * DT / 0.55, DT, bb)}" fill="${bands[0][1]}" fill-rule="evenodd"/>`
    for (const [lv, col] of bands.slice(1)) g += `<path d="${loops(f, lv, SC * 0.6 * DT / 0.55, DT, bb)}" fill="${col}" fill-rule="evenodd"/>`
  }
  parts.detailFill = `<g clip-path="url(#sil)"><g mask="url(#dm)"><g filter="url(#softD)">${g}</g></g></g>`
}

// 線分成上下 NB 段，開場時由上往下一段段畫出
const NB = 6
function BandInk() { const inks = Array.from({ length: NB }, () => Ink()); return { inks, add(c, s, p, len) { inks[clamp(Math.floor(p[1] / 950 * NB), 0, NB - 1)].add(c, s, p, len) } } }
// 畫線：anim 給 { t0, span } 時，每段帶 --d（最長一筆的長度）與 --t（開始時間）
const grp = (bi, wid, anim) => bi.inks.map((ink, b) => Object.keys(ink.d).sort().map(key => { const [c] = key.split('|').map(Number); const st = anim ? ` style="--d:${Math.ceil(ink.L[key] * 1.04 + 1)};--t:${(anim.t0 + anim.span * b / NB).toFixed(2)}s"` : ''; return `<path d="${ink.d[key]}" stroke-width="${num(wid[c])}"${st}/>` }).join('')).join('')
// 刻痕線：深色、依陡度分粗細
const WIDC = [0.55, 0.85, 1.2]
const cut = BandInk(), cutH = BandInk()
const strength = (E, a, b, w) => (x, y) => { const e = sstep(a, b, E.ge(x, y)) * sstep(0.97, 0.995, me(x, y)) * w(y / SC); return e < 0.06 ? -1 : e }
hatch(cut, toU(contours(Eb.lg, [0, 0, MW, MH], SC * 0.5, [0])), (() => { const f = at(strength(Eb, +(process.env.STATUE_CUT || 0.6), 2.2 + (+(process.env.STATUE_CUT || 0.6) - 0.6), yy => sstep(CH - 10, CH + 13, yy))); return (x, y) => { const w = DETAIL.length ? 1 - inBox(x, y) : 1, v = f(x, y); return v < 0 || w < 0.5 ? -1 : v } })(), { tol: +(process.env.STATUE_CUTTOL || 0.4), jit: 0.05, minLen: +(process.env.STATUE_CUTLEN || 7), rank: () => 0.1, cls: t => t < 0.4 ? 0 : t < 0.8 ? 1 : 2 })
hatch(cutH, toU(contours(Eh.lg, [0, 0, MW, (CH + 6) * SC], SC * 0.4, [0])), at(strength(Eh, +(process.env.STATUE_CUTH || 0.45), 1.6 + (+(process.env.STATUE_CUTH || 0.45) - 0.45), yy => 1 - sstep(CH - 12, CH + 4, yy))), { tol: +(process.env.STATUE_CUTHTOL || 0.25), jit: 0.05, minLen: +(process.env.STATUE_CUTHLEN || 4.5), rank: () => 0.1, cls: t => t < 0.45 ? 0 : t < 0.85 ? 1 : 2 })
// 細部區的細線（和頭部同一套小尺度），只畫在細部區裡；同一區的大尺度刻痕線拿掉，免得重疊
const cutD = BandInk()
if (DETAIL.length) {
  for (const [x0, y0, x1, y1] of DETAIL) hatch(cutD, toU(contours(Eh.lg, [(x0 - 12) * SC, (y0 - 12) * SC, (x1 + 12) * SC, (y1 + 12) * SC], SC * 0.4, [0])), at((x, y) => { const w = inBox(x / SC, y / SC), e = sstep(+(process.env.STATUE_CUTD || 0.45), 1.6, Eh.ge(x, y)) * sstep(0.97, 0.995, me(x, y)) * w; return e < 0.06 ? -1 : e }), { tol: 0.25, jit: 0.05, minLen: +(process.env.STATUE_CUTDLEN || 4), rank: () => 0.1, cls: t => t < 0.45 ? 0 : t < 0.85 ? 1 : 2 })
}
parts.cuts = anim => `<g stroke="${C.cut}" stroke-opacity=".82" fill="none" stroke-linecap="round" stroke-linejoin="round">${grp(cut, WIDC, anim)}${grp(cutH, [0.4, 0.6, 0.85], anim)}${grp(cutD, [0.4, 0.6, 0.85], anim)}</g>`
// 外輪廓：受光側亮、背光側淡
const rim = BandInk(), litAt = (x, y) => { const i = Math.round(clamp(y, 0, MH - 1)) * MW + Math.round(clamp(x, 0, MW - 1)); return y / SC < HEAD_Y1 ? BRh[i] : BRb[i] }
hatch(rim, toU(contours((x, y) => m(x, y), [-2, -2, MW + 2, MH + 2], SC * 0.5, [0.5])), at((x, y) => clamp(0.15 + 1.1 * litAt(x, y))), { tol: 0.3, jit: 0.04, minLen: 4, rank: () => 0.12 })
parts.rim = anim => `<g stroke="${C.ink}" fill="none" stroke-linecap="round" stroke-linejoin="round">${grp(rim, [0.66, 0.96, 1.3], anim)}</g>`

parts.defs = defs
parts.C = C
parts.size = { w: MW / SC, h: 950 }
// 雕像實際的左右邊（資料圖兩側可能有空白），右緣貼齊畫面右邊再留 MARGIN
let sx0 = MW, sx1 = 0
for (let y = 0; y < MH; y += 2) for (let x = 0; x < MW; x++) if (mask[y * MW + x]) { if (x < sx0) sx0 = x; if (x > sx1) sx1 = x }
parts.box = { x0: sx0 / SC, x1: sx1 / SC }
// STATUE_LEFT：雕像改放左邊，左緣對齊這個 x（畫面座標）
const LEFT = process.env.STATUE_LEFT
parts.PL = { x: LEFT !== undefined ? +LEFT - sx0 / SC * K : W - sx1 / SC * K - MARGIN, y: Math.round((H - 950 * K) / 2) + +(process.env.STATUE_DY || 0) }
// 半身像的底部是平切面：STATUE_FADE＝從底部往上淡出到夜色的高度（雕像高 950 的單位）
const FADE = +(process.env.STATUE_FADE || 0)
parts.fadeDefs = FADE ? `<linearGradient id="fb" gradientUnits="userSpaceOnUse" x1="0" y1="${950 - FADE}" x2="0" y2="945"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="fbm" maskUnits="userSpaceOnUse" x="-20" y="-20" width="${num(MW / SC + 40)}" height="990"><rect x="-20" y="-20" width="${num(MW / SC + 40)}" height="990" fill="url(#fb)"/></mask>` : ''
parts.wrap = inner => FADE ? `<g mask="url(#fbm)">${inner}</g>` : inner
parts.K = K
module.exports = parts

if (require.main === module) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMaxYMid slice">` +
    `<defs><radialGradient id="paper" gradientUnits="userSpaceOnUse" cx="1248" cy="480" r="1300"><stop offset="0" stop-color="${C.bg}"/><stop offset="1" stop-color="${C.bg2}"/></radialGradient>${defs}${parts.fadeDefs}</defs>` +
    `<rect width="${W}" height="${H}" fill="url(#paper)"/>` +
    `<g transform="translate(${num(parts.PL.x)} ${parts.PL.y}) scale(${K})">${parts.wrap(parts.bodyFill + parts.detailFill + parts.headFill + parts.cuts() + parts.rim())}</g></svg>`
  const out = process.argv[3] || path.join(__dirname, 'venus-A2.svg')
  fs.writeFileSync(out, svg)
  console.log('A2 svg', svg.length, 'chars', 'body', parts.bodyFill.length, 'head', parts.headFill.length, 'cuts', parts.cuts().length, 'rim', parts.rim().length)
}
