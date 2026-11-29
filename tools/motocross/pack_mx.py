import json, base64, os, glob
G='/home/claude/bigredreport/juego'
T=json.load(open('/home/claude/mx/out/tracks.json'))
# portadas: la imagen de presentación de cada pista original (la de Woods recortada: va llena de logos de marcas)
from PIL import Image
import io
SRC={'brrmx-10lapper':'10lapper','brrmx-denver':'2001denver','brrmx-woods':'ARunThroughTheWoods','brrmx-arctic':'ArcticRide','brrmx-arizona':'Arizona-Acres','brrmx-carpal':'HDS_CarpalTunnelSX','brrmx-severed':'Severed2','brrmx-suixycle':'suixycle'}
for t in T:
    d='/home/claude/mx/x/'+SRC[t['id']]; f=[x for x in os.listdir(d) if x.lower().endswith('.tga') and 150000<os.path.getsize(os.path.join(d,x))<310000][0]
    im=Image.open(os.path.join(d,f)).convert('RGB')
    if t['id']=='brrmx-woods': im=im.crop((75,92,213,161))
    im=im.resize((452,220),Image.LANCZOS); bio=io.BytesIO(); im.save(bio,'JPEG',quality=85); t['cover']='data:image/jpeg;base64,'+base64.b64encode(bio.getvalue()).decode()
os.makedirs(G+'/mx',exist_ok=True)
for f in glob.glob(G+'/mx/*.js'): os.remove(f)
for t in T:
    i=t['id']; d=lambda f: 'data:image/jpeg;base64,'+base64.b64encode(open(f,'rb').read()).decode()
    open(G+'/mx/'+i+'.js','w').write('window.BRR=window.BRR||{};BRR.MX_IMG=BRR.MX_IMG||{};BRR.MX_IMG["%s"]="%s";BRR.MX_IMG["%s_o"]="%s";\n'%(i,d('out/mx/'+i+'.jpg'),i,d('out/mx/'+i+'_o.jpg')))
open(G+'/js/mx_data.js','w').write('// Modo Motocross: pistas convertidas de Motocross Madness 2 (terreno, suelo y recorrido), generadas con tools/motocross/build_mx.py\n"use strict";\nwindow.BRR = window.BRR || {}; BRR.BUILTIN_TRACKS = (BRR.BUILTIN_TRACKS || []).concat('+json.dumps(T,separators=(',',':'))+');\nBRR.MX_TRACKS = '+json.dumps([{'id':t['id'],'name':t['name'],'base':t['base']} for t in T],ensure_ascii=False)+';\n')
print([ (t['id'], os.path.getsize(G+'/mx/'+t['id']+'.js')//1024) for t in T], os.path.getsize(G+'/js/mx_data.js')//1024)
