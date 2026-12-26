#!/usr/bin/env python3
# Mete las portadas hechas con hacer.py en juego/js/portadas_data.js. Uso: meter.py <carpeta de portadas>
import sys, os, glob, json, base64, re
D = sys.argv[1]; J = os.path.dirname(os.path.abspath(__file__)) + '/../../juego/js/'
u = {os.path.basename(f)[:-4]: 'data:image/jpeg;base64,' + base64.b64encode(open(f, 'rb').read()).decode() for f in sorted(glob.glob(D + '/*.jpg'))}
sf = u.pop('sf', None) or re.search(r'CITY3_COVER = "([^"]*)"', open(J + 'portadas_data.js', encoding='utf-8').read()).group(1)
gp = {'brrgp-' + k[3:]: v for k, v in u.items() if k[:3] == 'gt-'}; ot = {'brr' + k: v for k, v in u.items() if k[:3] != 'gt-'}
open(J + 'portadas_data.js', 'w').write('// Portadas: las del modo GP (los circuitos son los de la F1, que conservan la suya), las del Kanjo y las de las rutas de baja. Generado con tools/portadas\n"use strict";\n'
  'window.BRR = window.BRR || {}; BRR.GP_COVERS = ' + json.dumps(gp) + ';\n{ const C = ' + json.dumps(ot) + ';\n'
  "  C['brrkanjo-osaka-medio'] = C['brrkanjo-osaka-corto'] = C['brrkanjo-osaka']; C['brrkanjo-c1tokyo-in'] = C['brrkanjo-c1tokyo'];\n  for (const t of BRR.BUILTIN_TRACKS || []) if (C[t.id]) t.cover = C[t.id]; }\n" + 'BRR.CITY3_COVER = "' + sf + '";   // San Francisco\n')
for f in ('mx_data.js', 'kanjo_data.js'):   # las portadas viejas de esos mapas sobran
    s = open(J + f, encoding='utf-8').read(); n = re.sub(r'"cover": ?"data:image/jpeg;base64,[^"]*",? ?', '', s); n = n.replace(', }', '}').replace(',}', '}'); open(J + f, 'w', encoding='utf-8').write(n); print(f, len(s), len(n))
