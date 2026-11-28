// Shared helpers for the statue plates: marching-squares contours, line simplification,
// compact SVG paths and tone-driven hatching. Taken from the generator of the
// Taiwan Blue Magpie theme (same author), trimmed to what the statues use.
const W = 1600, H = 1066
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const lerp = (a, b, t) => a + (b - a) * t
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0, s / 4294967296) }
function vdc(i) { let r = 0, f = 0.5; i = i + 1; while (i) { if (i & 1) r += f; i >>= 1; f /= 2 } return r }
function noise2(seed) {
  const h = (i, j) => { let n = (i * 374761393 + j * 668265263 + seed * 982451653) | 0; n = (n ^ (n >>> 13)) * 1274126177 | 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967296 }
  return (x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); return lerp(lerp(h(i, j), h(i + 1, j), sx), lerp(h(i, j + 1), h(i + 1, j + 1), sx), sy) }
}
const nz = noise2(7)
const num = v => { let s = (Math.round(v * 10) / 10).toString(); if (s === '-0') s = '0'; return s.replace(/^(-?)0\./, '$1.') }
function nums(arr) { let o = '', prev = ''; for (const v of arr) { const s = num(v); o += !prev ? s : (s[0] === '-' || (s[0] === '.' && prev.includes('.'))) ? s : ' ' + s; prev = s } return o }
function inside(poly, x, y) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c } return c }
function segDist(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; const t = l ? clamp(((px - ax) * dx + (py - ay) * dy) / l) : 0; const qx = ax + t * dx - px, qy = ay + t * dy - py; return Math.sqrt(qx * qx + qy * qy) }
function sdf(poly) { return (x, y) => { let m = 1e9; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const d = segDist(x, y, poly[j][0], poly[j][1], poly[i][0], poly[i][1]); if (d < m) m = d } return inside(poly, x, y) ? m : -m } }
function bbox(poly, pad = 4) { const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]); return [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad] }

// 等值線（marching squares）：field 在 bbox 上取樣，levels 每一條都接成折線
function contours(field, bb, step, levels) {
  const [x0, y0, x1, y1] = bb, nx = Math.ceil((x1 - x0) / step) + 1, ny = Math.ceil((y1 - y0) / step) + 1
  const V = new Float64Array(nx * ny)
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[j * nx + i] = field(x0 + i * step, y0 + j * step)
  const res = []
  levels.forEach((L, li) => {
    const segs = [], ek = (i, j, d) => (j * nx + i) * 2 + d
    const ip = (i, j, d) => { const a = V[j * nx + i], b = d ? V[(j + 1) * nx + i] : V[j * nx + i + 1]; const t = (L - a) / (b - a); return d ? [x0 + i * step, y0 + (j + t) * step] : [x0 + (i + t) * step, y0 + j * step] }
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = V[j * nx + i] > L, b = V[j * nx + i + 1] > L, c = V[(j + 1) * nx + i + 1] > L, d = V[(j + 1) * nx + i] > L
      const idx = (a ? 8 : 0) | (b ? 4 : 0) | (c ? 2 : 0) | (d ? 1 : 0)
      if (idx === 0 || idx === 15) continue
      const T = [i, j, 0], R = [i + 1, j, 1], B = [i, j + 1, 0], Lf = [i, j, 1]
      const pairs = { 1: [[Lf, B]], 14: [[Lf, B]], 2: [[B, R]], 13: [[B, R]], 3: [[Lf, R]], 12: [[Lf, R]], 4: [[T, R]], 11: [[T, R]], 6: [[T, B]], 9: [[T, B]], 7: [[Lf, T]], 8: [[Lf, T]], 5: [[Lf, T], [B, R]], 10: [[T, R], [Lf, B]] }[idx]
      for (const [e1, e2] of pairs) segs.push([ek(...e1), ip(...e1), ek(...e2), ip(...e2)])
    }
    const adj = new Map()
    segs.forEach((s, k) => { for (const key of [s[0], s[2]]) { if (!adj.has(key)) adj.set(key, []); adj.get(key).push(k) } })
    const used = new Uint8Array(segs.length)
    for (let k = 0; k < segs.length; k++) {
      if (used[k]) continue
      used[k] = 1
      const fw = [segs[k][3]], bw = []
      const ext = (key, out) => { for (;;) { const c = (adj.get(key) || []).find(m => !used[m]); if (c === undefined) return; used[c] = 1; const s = segs[c]; if (s[0] === key) { out.push(s[3]); key = s[2] } else { out.push(s[1]); key = s[0] } } }
      ext(segs[k][2], fw); ext(segs[k][0], bw)
      res.push({ li, pts: bw.reverse().concat([segs[k][1]], fw) })
    }
  })
  return res
}

// 道格拉斯-普克簡化
function simplify(pts, tol) {
  if (pts.length < 3) return pts
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1
  const st = [[0, pts.length - 1]]
  while (st.length) {
    const [a, b] = st.pop(); let md = 0, mi = -1
    for (let i = a + 1; i < b; i++) { const d = segDist(pts[i][0], pts[i][1], pts[a][0], pts[a][1], pts[b][0], pts[b][1]); if (d > md) { md = d; mi = i } }
    if (md > tol) { keep[mi] = 1; st.push([a, mi], [mi, b]) }
  }
  return pts.filter((_, i) => keep[i])
}
// 折線 → 相對座標的 path（四捨五入誤差不累積）
function polyD(pts) {
  let px = Math.round(pts[0][0] * 10) / 10, py = Math.round(pts[0][1] * 10) / 10
  let d = 'M' + nums([px, py]), rel = []
  for (let i = 1; i < pts.length; i++) {
    const x = Math.round(pts[i][0] * 10) / 10, y = Math.round(pts[i][1] * 10) / 10
    rel.push(x - px, y - py); px = x; py = y
  }
  return d + 'l' + nums(rel)
}
const plen = pts => { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return l }
// Line weights in three steps: light, medium, dark
const WID = [0.66, 0.96, 1.3]
const cls = t => t < 0.5 ? 0 : t < 0.78 ? 1 : 2
// Ink: collects path data per weight class; L keeps the longest stroke, for draw-in animation
function Ink() { return { d: {}, L: {}, add(c, s, p, len = 0) { const k = c + '|0'; this.d[k] = (this.d[k] || '') + s; this.L[k] = Math.max(this.L[k] || 0, len) } } }
function hatch(ink, lines, tone, o = {}) {
  const jit = o.jit ?? 0.08, minLen = o.minLen ?? 2.5, tol = o.tol ?? 0.3, rk = o.rank || (li => 0.04 + 0.92 * vdc(li))
  for (const { li, pts } of lines) {
    const r = rk(li)
    let run = [], rc = -1
    const flush = () => { if (run.length > 1 && plen(run) >= minLen) { const sp = simplify(run, tol); ink.add(rc, polyD(sp), sp[0], plen(sp)) } run = [] }
    const hid = o.occ ? pts.map(p => o.occ(p[0], p[1])) : null
    for (let k = 0; k < pts.length; k++) {
      const p = pts[k]
      const t = tone(p[0], p[1]), vis = t > r + (nz(p[0] / 9, p[1] / 9) - 0.5) * 2 * jit && !(hid && hid[k] && (k === 0 || hid[k - 1]) && (k === pts.length - 1 || hid[k + 1]))
      const c = o.cls ? o.cls(t) : cls(t)
      if (!vis) { flush(); rc = -1; continue }
      if (c !== rc && run.length) { run.push(p); const keep = run[run.length - 1]; flush(); run = [keep] }
      rc = c; run.push(p)
    }
    flush()
  }
}
const levels = (a, b, s) => { const L = []; for (let v = a; v <= b; v += s) L.push(v); return L }
module.exports = { W, H, clamp, sstep, lerp, rng, vdc, nz, num, nums, inside, sdf, bbox, contours, simplify, polyD, plen, WID, cls, Ink, hatch, levels }
