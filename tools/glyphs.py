# 從 IM FELL English Italic 取出「Venus de Milo」需要的字（SVG 路徑，字型座標 y 向上）
import json, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
f = TTFont(sys.argv[1], lazy=True)
gs, cmap, hmtx = f.getGlyphSet(), f.getBestCmap(), f['hmtx']
out = {'upm': f['head'].unitsPerEm, 'g': {}}
for ch in sorted(set(sys.argv[3])):
    name = cmap.get(ord(ch))
    if name is None: print('missing', ch); continue
    pen = SVGPathPen(gs); gs[name].draw(pen)
    out['g'][ch] = {'d': pen.getCommands(), 'adv': hmtx[name][0]}
json.dump(out, open(sys.argv[2], 'w', encoding='utf-8'))
print(out['upm'], len(out['g']), sum(len(g['d']) for g in out['g'].values()))
