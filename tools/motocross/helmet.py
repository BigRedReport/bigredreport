from fbx import parse, find, child
import sys, json
T=parse(sys.argv[1]); obj=next(find(T,'Objects'))
g=next(c for c in obj['c'] if c['n']=='Geometry'); mdl=next(c for c in obj['c'] if c['n']=='Model')
V=child(g,'Vertices')['p'][0]; PI=child(g,'PolygonVertexIndex')['p'][0]
lm=child(g,'LayerElementMaterial'); MI=child(lm,'Materials')['p'][0]; print('mapping',child(lm,'MappingInformationType')['p'])
mats=[c for c in obj['c'] if c['n']=='Material']
for m in mats:
    pr={q['p'][0]:q['p'][4:] for q in child(m,'Properties70')['c']}
    print(m['p'][1].split('\x00')[0], pr.get('DiffuseColor'), pr.get('Opacity'), pr.get('TransparencyFactor'))
pr={q['p'][0]:q['p'][4:] for q in child(mdl,'Properties70')['c']}; print('model',{k:v for k,v in pr.items() if 'Lcl' in k or 'Pre' in k})
gs=next(find(T,'GlobalSettings')); print({q['p'][0]:q['p'][4:] for q in child(gs,'Properties70')['c'] if 'Axis' in q['p'][0] or 'Unit' in q['p'][0]})
# polígonos
polys=[]; cur=[]
for i in PI:
    if i<0: cur.append(-i-1); polys.append(cur); cur=[]
    else: cur.append(i)
P=[V[i*3:i*3+3] for i in range(len(V)//3)]
print(len(P),len(polys),len(MI), [ (round(min(p[a] for p in P),3),round(max(p[a] for p in P),3)) for a in range(3)])
from collections import Counter; print(Counter(MI))
json.dump({'P':P,'polys':polys,'MI':MI},open('/home/claude/tools/helmet_raw.json','w'))
