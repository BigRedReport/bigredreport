# Saca los trazos de los rótulos del menú de Navidad de la letra «Mountains of Christmas» (Tart Workshop, licencia Apache 2.0; npm @fontsource/mountains-of-christmas). Uso: python3 navidad_letras.py fuente.woff
import sys, json
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
f = TTFont(sys.argv[1]); gs = f.getGlyphSet(); cm = f.getBestCmap(); U = f['head'].unitsPerEm; o = {}
for k, t in (('nav', 'Merry Christmas'), ('ano', 'Happy New Year')):
    L = []
    for w in t.split(' ', 1):
        x = 0; p = SVGPathPen(gs, lambda v: str(round(v, 1)).rstrip('0').rstrip('.'))
        for c in w: g = gs[cm[ord(c)]]; g.draw(TransformPen(p, (100 / U, 0, 0, -100 / U, x, 0))); x += g.width * 100 / U
        L.append([round(x, 1), p.getCommands()])
    o[k] = L
print(json.dumps(o, separators=(',', ':')))
