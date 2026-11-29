# Escribe juego/js/mx_data.js (circuitos de motocross y baja) y juego/mx/<mapa>.js (alturas, suelo y alrededores de cada mapa, se cargan al correr)
import json, base64, os, glob, io, sys, re
from PIL import Image
G = '/home/claude/bigredreport/juego'
T = json.load(open('/home/claude/mx/out/tracks.json')); MAPS = json.load(open('/home/claude/mx/out/maps.json')); ORIG = json.load(open('/home/claude/mx/out/orig.json'))
withOrig = True   # (las tres bajas originales de Motocross Madness 2 van incluidas: el usuario lo ha pedido)
T = [t for t in T if (withOrig or not ORIG.get(t['map'])) and t.get('baja')]   # solo la baja (los circuitos de motocross se quitaron)
SRC = {'brrmx-10lapper': '10lapper', 'brrmx-denver': '2001denver', 'brrmx-woods': 'ARunThroughTheWoods', 'brrmx-arctic': 'ArcticRide', 'brrmx-arizona': 'Arizona-Acres', 'brrmx-carpal': 'HDS_CarpalTunnelSX', 'brrmx-severed': 'Severed2', 'brrmx-suixycle': 'suixycle',
       'brrbaja-beachbums': 'beachbums', 'brrbaja-bioco': 'idb', 'brrbaja-redcanyon': 'redcanyon', 'brrbaja-turtlerock': 'turtlerock', 'brrbaja-wrek': 'wrek', 'brrbaja-moonshine': 'msc', 'brrbaja-mesa': 'mesabaja', 'brrbaja-beaver': 'BAJA01', 'brrbaja-cochabamba': 'BAJA02', 'brrbaja-mogollon': 'BAJA04'}
def cover(t):
    d = '/home/claude/mx/conv/' + SRC[t['map']]
    if t.get('baja'):   # la imagen de cada ruta
        k = int(t['id'].rsplit('-r', 1)[1]); L = sorted(x for x in os.listdir(d) if x.lower().endswith('.tga') and re.search(r'\d\d\.tga$', x.lower()))
        f = os.path.join(d, L[0 if t['id'] == 'brrbaja-beachbums-r4' else min(k - 1, len(L) - 1)])   # (la 4ª de Beach Bums no tiene imagen propia)
    else:
        d = '/home/claude/mx/x/' + SRC[t['map']]; f = os.path.join(d, [x for x in os.listdir(d) if x.lower().endswith('.tga') and 150000 < os.path.getsize(os.path.join(d, x)) < 310000][0])
    im = Image.open(f).convert('RGB')
    if t['id'] == 'brrmx-woods': im = im.crop((75, 92, 213, 161))
    im = im.resize((340, 166) if t.get('baja') else (452, 220), Image.LANCZOS); bio = io.BytesIO(); im.save(bio, 'JPEG', quality=80 if t.get('baja') else 85); return 'data:image/jpeg;base64,' + base64.b64encode(bio.getvalue()).decode()
for t in T: t['cover'] = cover(t)
OBJS = {}
for t in T: OBJS[t['map']] = t['objs']; t['objs'] = []
os.makedirs(G + '/mx', exist_ok=True)
for f in glob.glob(G + '/mx/*.js'): os.remove(f)
for mid in sorted({t['map'] for t in T}):
    d = lambda f: 'data:image/jpeg;base64,' + base64.b64encode(open(f, 'rb').read()).decode()
    open(G + '/mx/' + mid + '.js', 'w').write('window.BRR=window.BRR||{};BRR.MX_IMG=BRR.MX_IMG||{};BRR.MX_HF=BRR.MX_HF||{};BRR.MX_IMG["%s"]="%s";BRR.MX_IMG["%s_o"]="%s";BRR.MX_HF["%s"]="%s";BRR.MX_HF["%s_o"]="%s";BRR.MX_OBJS=BRR.MX_OBJS||{};BRR.MX_OBJS["%s"]=%s;\n' % (
        mid, d('out/mx/' + mid + '.jpg'), mid, d('out/mx/' + mid + '_o.jpg'), mid, MAPS[mid]['hf'], mid, MAPS[mid]['ho'], mid, json.dumps(OBJS[mid], separators=(',', ':'))))
open(G + '/js/mx_data.js', 'w').write('// Modo Motocross: circuitos y baja convertidos de pistas de Motocross Madness 2 (recorrido, objetos y árboles); el terreno y el suelo de cada mapa van en mx/<mapa>.js. Generado con tools/motocross/build_mx.py y pack_mx.py\n"use strict";\nwindow.BRR = window.BRR || {}; BRR.BUILTIN_TRACKS = (BRR.BUILTIN_TRACKS || []).concat(' + json.dumps(T, separators=(',', ':')) + ');\nBRR.MX_TRACKS = ' + json.dumps([{'id': t['id'], 'name': t['name'], 'base': t['base'], **({'baja': 1} if t.get('baja') else {})} for t in T], ensure_ascii=False) + ';\n')
print(len(T), 'pistas', os.path.getsize(G + '/js/mx_data.js') // 1024, 'KB', [(f[-30:], os.path.getsize(f) // 1024) for f in sorted(glob.glob(G + '/mx/*.js'))])
