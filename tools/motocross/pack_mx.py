import json, base64, os, glob
G='/home/claude/bigredreport/juego'
T=json.load(open('/home/claude/mx/out/tracks.json'))
os.makedirs(G+'/mx',exist_ok=True)
for f in glob.glob(G+'/mx/*.js'): os.remove(f)
for t in T:
    i=t['id']; d=lambda f: 'data:image/jpeg;base64,'+base64.b64encode(open(f,'rb').read()).decode()
    open(G+'/mx/'+i+'.js','w').write('window.BRR=window.BRR||{};BRR.MX_IMG=BRR.MX_IMG||{};BRR.MX_IMG["%s"]="%s";BRR.MX_IMG["%s_o"]="%s";\n'%(i,d('out/mx/'+i+'.jpg'),i,d('out/mx/'+i+'_o.jpg')))
open(G+'/js/mx_data.js','w').write('// Modo Motocross: pistas convertidas de Motocross Madness 2 (terreno, suelo y recorrido), generadas con tools/motocross/build_mx.py\n"use strict";\nwindow.BRR = window.BRR || {}; BRR.BUILTIN_TRACKS = (BRR.BUILTIN_TRACKS || []).concat('+json.dumps(T,separators=(',',':'))+');\nBRR.MX_TRACKS = '+json.dumps([{'id':t['id'],'name':t['name'],'base':t['base']} for t in T],ensure_ascii=False)+';\n')
print([ (t['id'], os.path.getsize(G+'/mx/'+t['id']+'.js')//1024) for t in T], os.path.getsize(G+'/js/mx_data.js')//1024)
