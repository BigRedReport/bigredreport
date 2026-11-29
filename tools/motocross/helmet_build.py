import json, base64, struct
H=json.load(open('helmet_raw.json')); P=H['P']
xs=[p[0] for p in P]; ys=[p[1] for p in P]; zs=[p[2] for p in P]
cxz=((min(xs)+max(xs))/2,(min(zs)+max(zs))/2); top=max(ys); bot=min(ys)
k=17.5/(top-bot)
# a coordenadas de las cabezas del original: y hacia abajo, delante = +z
V=[[ (p[2]-cxz[1])*k, -12+(top-p[1])*k, -(p[0]-cxz[0])*k ] for p in P]
x0=min(xs)
tris=[]; cls=[]
for poly,mi in zip(H['polys'],H['MI']):
    c=0
    if mi==5:
        cx=sum(P[i][0] for i in poly)/len(poly); c=1 if cx<x0+1.6 else 2
    for j in range(1,len(poly)-1): tris+= [poly[0],poly[j],poly[j+1]]; cls.append(c)
sc=200
vb=struct.pack('<%dh'%(len(V)*3),*[round(v*sc) for p in V for v in p])
out={'v':base64.b64encode(vb).decode(),'f':base64.b64encode(struct.pack('<%dH'%len(tris),*tris)).decode(),'c':base64.b64encode(bytes(cls)).decode(),'sc':sc}
open('/home/claude/bigredreport/juego/js/mxhelmet_data.js','w').write('// Casco de motocross (cabeza del piloto): malla del modelo, generada por tools/helmet_build.py (colores lisos: carcasa del color del equipo, gafas y cinta)\nwindow.BRR = window.BRR || {}; BRR.MXHELMET_MESH = '+json.dumps(out)+';\n')
print(len(V),len(cls),[ (round(min(v[a] for v in V),1),round(max(v[a] for v in V),1)) for a in range(3)])
from collections import Counter; print(Counter(cls))
