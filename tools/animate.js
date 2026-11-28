// Opening, still and dissolve for one statue (settings from environment variables):
// the statue rises out of the dark (it fades in while a veil the color of the night
// lifts off it), its lines are drawn in, then its name is written in gold with a
// sparkler at the pen tip; the dissolve sinks it back into the dark.
// Usage: node animate.js [out folder]
const fs = require('fs'), path = require('path')
const P = require('./plate.js')
const L = require('./engrave.js')
const { num, nums, simplify, rng, W, H } = L
const G = require('./glyphs.json')
const OUT = process.argv[2] || path.join(__dirname, '..', 'out')
fs.mkdirSync(OUT, { recursive: true })
const { C, K, PL } = P

// ── 字形 → 路徑（與藍鵲題字同一套做法）──
function glyphD(d, tx, ty, s, tol = 0.1) {
  const tk = d.match(/[MLHVQCZ]|-?\d*\.?\d+(?:e-?\d+)?/g) || []
  const cs = []
  let cur = null, x = 0, y = 0, i = 0, cmd = ''
  const Pt = (px, py) => [tx + px * s, ty - py * s], nx = () => +tk[i++]
  while (i < tk.length) {
    if (/[A-Z]/.test(tk[i])) cmd = tk[i++]
    if (cmd === 'M') { x = nx(); y = nx(); cur = [Pt(x, y)]; cs.push(cur); cmd = 'L' }
    else if (cmd === 'L') { x = nx(); y = nx(); cur.push(Pt(x, y)) }
    else if (cmd === 'H') { x = nx(); cur.push(Pt(x, y)) }
    else if (cmd === 'V') { y = nx(); cur.push(Pt(x, y)) }
    else if (cmd === 'Q') { const x1 = nx(), y1 = nx(), x2 = nx(), y2 = nx(); for (let k = 1; k <= 6; k++) { const t = k / 6, a = (1 - t) ** 2, b = 2 * (1 - t) * t, c = t * t; cur.push(Pt(a * x + b * x1 + c * x2, a * y + b * y1 + c * y2)) } x = x2; y = y2 }
    else if (cmd === 'C') { const x1 = nx(), y1 = nx(), x2 = nx(), y2 = nx(), x3 = nx(), y3 = nx(); for (let k = 1; k <= 8; k++) { const t = k / 8, a = (1 - t) ** 3, b = 3 * (1 - t) ** 2 * t, c = 3 * (1 - t) * t * t, e = t ** 3; cur.push(Pt(a * x + b * x1 + c * x2 + e * x3, a * y + b * y1 + c * y2 + e * y3)) } x = x3; y = y3 }
    else if (cmd === 'Z') cmd = ''
    else i++
  }
  let out = ''
  for (const c of cs) {
    if (c.length < 3) continue
    const sp = simplify(c.concat([c[0]]), tol)
    let px = Math.round(sp[0][0] * 10) / 10, py = Math.round(sp[0][1] * 10) / 10, rel = []
    for (let k = 1; k < sp.length - 1; k++) { const qx = Math.round(sp[k][0] * 10) / 10, qy = Math.round(sp[k][1] * 10) / 10; if (qx === px && qy === py) continue; rel.push(qx - px, qy - py); px = qx; py = qy }
    out += 'M' + nums([Math.round(sp[0][0] * 10) / 10, Math.round(sp[0][1] * 10) / 10]) + 'l' + nums(rel) + 'z'
  }
  return out
}
function textLine(text, x0, base, em, tol) {
  const s = em / G.upm
  let x = x0, d = ''
  for (const ch of text) { const g = G.g[ch]; if (!g) { x += em * 0.25; continue } if (g.d) d += glyphD(g.d, x, base, s, tol); x += g.adv * s }
  return { d, w: x - x0 }
}

// ── 題字：左側，金色，從左到右寫出，筆尖星火 ──
// 題字的文字與位置（環境變數）；TITLE_RIGHT 給了就靠右對齊到那個 x
const TTEXT = process.env.STATUE_TITLE || 'Venus de Milo', TBASE = +(process.env.TITLE_BASE || 812), TEM = +(process.env.TITLE_EM || 40)
const TX = process.env.TITLE_RIGHT ? +process.env.TITLE_RIGHT - textLine(TTEXT, 0, 0, TEM, 0.12).w : +(process.env.TITLE_X || 268)
const NAME = process.env.STATUE_NAME || 'venus'
function title(t0, anim) {
  const T = textLine(TTEXT, TX, TBASE, TEM, 0.12), w = T.w
  const ruleY = TBASE + 14
  let defs = `<linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="0" y1="${TBASE - TEM * 0.75}" x2="0" y2="${TBASE + 6}"><stop offset="0" stop-color="#fff2c2"/><stop offset=".45" stop-color="#f4c95e"/><stop offset="1" stop-color="#d0922e"/></linearGradient>` +
    `<filter id="gl" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`
  if (!anim) return { defs, body: `<g filter="url(#gl)" fill="url(#gold)"><path d="${T.d}"/></g><path d="M${nums([TX, ruleY])}h${num(w)}" stroke="url(#gold)" stroke-width=".8" opacity=".6"/>`, end: t0 }
  const dur = 2.8
  let rays = ''
  for (let k = 0; k < 8; k++) { const a = k * 45 + (k % 2) * 17, l = 5 + (k % 3) * 2.5; rays += `<path class="r r${k % 4}" d="M0 0l${num(Math.cos(a * Math.PI / 180) * l)} ${num(Math.sin(a * Math.PI / 180) * l)}"/>` }
  defs += `<radialGradient id="sg"><stop offset="0" stop-color="#fffbe6"/><stop offset=".35" stop-color="#ffd877" stop-opacity=".75"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>` +
    `<g id="spark"><circle r="9" fill="url(#sg)"/><g stroke="#ffe39a" stroke-width=".9" stroke-linecap="round">${rays}</g><circle r="1.7" fill="#fffdf2"/></g>` +
    `<mask id="me" maskUnits="userSpaceOnUse" x="${TX - 20}" y="${TBASE - TEM}" width="${num(w + 50)}" height="${num(TEM * 1.5)}"><rect class="wp" x="${TX - 14}" y="${TBASE - TEM}" width="${num(w + 40)}" height="${num(TEM * 1.5)}" fill="#fff" style="--t:${t0.toFixed(2)}s;--u:${dur}s"/></mask>`
  const wave = `M${nums([TX - 4, TBASE - TEM * 0.3])}C${nums([TX + w * 0.3, TBASE - TEM * 0.55, TX + w * 0.6, TBASE - TEM * 0.05, TX + w + 6, TBASE - TEM * 0.35])}`
  const body = `<g filter="url(#gl)" fill="url(#gold)"><path mask="url(#me)" d="${T.d}"/></g>` +
    `<path class="rl" d="M${nums([TX, ruleY])}h${num(w)}" stroke="url(#gold)" stroke-width=".8" opacity=".6" style="--d:${Math.ceil(w + 2)};--t:${(t0 + dur * 0.7).toFixed(2)}s"/>` +
    `<use class="sp" href="#spark" opacity="0" style="offset-path:path('${wave}');--t:${t0.toFixed(2)}s;--u:${dur}s"/>`
  return { defs, body, end: t0 + dur + 0.8 }
}

const CSS_BASE =
  // 線一段段畫出（同一條 path 裡的每一筆一起畫，長度取最長的一筆）
  '.ln path{stroke-dasharray:var(--d) var(--d);animation:dr calc(var(--d)*.0045s + .4s) var(--t) cubic-bezier(.35,.05,.3,1) both}' +
  '@keyframes dr{0%{stroke-dashoffset:var(--d);stroke-opacity:0}3%{stroke-opacity:1}100%{stroke-dashoffset:0}}' +
  // 題字
  '.wp{transform-box:fill-box;transform-origin:0 50%;animation:wp var(--u) linear var(--t) both}@keyframes wp{from{transform:scaleX(0)}}' +
  '.rl{stroke-dasharray:var(--d) var(--d);animation:dr 1.2s var(--t) ease-out both}' +
  'use.sp{offset-rotate:0deg;animation:pen var(--u) cubic-bezier(.45,.05,.45,1) var(--t)}' +
  '@keyframes pen{from{opacity:1;offset-distance:0%}to{opacity:1;offset-distance:100%}}' +
  '.r{animation:crk .32s linear infinite}.r1{animation-delay:-.08s}.r2{animation-delay:-.16s}.r3{animation-delay:-.24s}' +
  '@keyframes crk{0%{transform:scale(.25);opacity:1}100%{transform:scale(1.35);opacity:0}}'

function svgOf(defs, css, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMaxYMid slice">` +
    `<defs><radialGradient id="paper" gradientUnits="userSpaceOnUse" cx="1248" cy="480" r="1300"><stop offset="0" stop-color="${C.bg}"/><stop offset="1" stop-color="${C.bg2}"/></radialGradient>${P.defs}${P.fadeDefs}${defs}</defs>` +
    (css ? `<style>${css}</style>` : '') + `<rect width="${W}" height="${H}" fill="url(#paper)"/>` + body + '</svg>'
}
const statueG = inner => `<g transform="translate(${num(PL.x)} ${PL.y}) scale(${K})">${P.wrap(inner)}</g>`

// ── 畫完 ──
function still() {
  const TL = title(0, false)
  return svgOf(TL.defs, '', statueG(`${P.bodyFill}${P.detailFill}${P.headFill}${P.cuts()}${P.rim()}`) + TL.body)
}
// 暗紗：夜色、裁成雕像的剪影，蓋在雕像上（沒有動畫時是透明的）
const VEIL = `<rect class="vl" x="-20" y="-20" width="${num(P.size.w + 40)}" height="990" fill="${C.bg}" clip-path="url(#sil)"/>`
// ── 淡入淡出：直接從黑暗中浮現、線條慢慢清晰；淡淡沉回黑暗 ──
function openingFade() {
  const TL = title(6.4, true)
  const css = CSS_BASE +
    // 大理石從黑暗中慢慢亮起：雕像淡入，上面一層夜色的「暗紗」同時褪去（只動透明度，不動濾鏡，播起來才順）
    '.fl,.vl{will-change:opacity}.fl{animation:fi 3.2s cubic-bezier(.35,0,.25,1) .3s both}@keyframes fi{from{opacity:0}}' +
    '.vl{opacity:0;animation:veil 4.4s cubic-bezier(.35,0,.25,1) .3s both}@keyframes veil{0%{opacity:.85}100%{opacity:0}}'
  const body = statueG(`<g class="fl">${P.bodyFill}${P.detailFill}${P.headFill}${VEIL}</g>` +
    `<g class="ln">${P.cuts({ t0: 2.6, span: 1.8 })}${P.rim({ t0: 2.2, span: 1.6 })}</g>`) + TL.body
  return { svg: svgOf(TL.defs, css, body), end: TL.end }
}
function dissolveFade() {
  const TL = title(0, false)
  // 沉回黑暗：暗紗先蓋上來、雕像再淡出（同樣只動透明度）
  const css = '.fd,.vl,.tt{will-change:opacity}.fd{animation:sink 2.4s cubic-bezier(.45,0,.55,1) both}@keyframes sink{to{opacity:0}}' +
    '.vl{opacity:0;animation:dark 1.8s cubic-bezier(.4,0,.6,1) both}@keyframes dark{from{opacity:0}to{opacity:.8}}' +
    '.tt{animation:out 1.6s .1s both}@keyframes out{to{opacity:0}}'
  return svgOf(TL.defs, css, `<g class="fd">${statueG(`${P.bodyFill}${P.detailFill}${P.headFill}${P.cuts()}${P.rim()}${VEIL}`)}</g><g class="tt">${TL.body}</g>`)
}

const S = still(), OF = openingFade(), DF = dissolveFade()
fs.writeFileSync(path.join(OUT, `${NAME}-open.svg`), OF.svg)
fs.writeFileSync(path.join(OUT, `${NAME}-still.svg`), S)
fs.writeFileSync(path.join(OUT, `${NAME}-dissolve.svg`), DF)
console.log(NAME, 'opening', OF.svg.length, 'still', S.length, 'dissolve', DF.length)
