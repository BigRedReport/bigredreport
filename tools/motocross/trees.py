from fbx import parse, find, child
import json, math
T=parse('/mnt/user-data/attachments/bbc30321-ff25-5f72-a952-9ccb5d19bb49/003660a9-LowPoly_Tree_Collection_01_fbx.FBX')
obj=next(find(T,'Objects')); con=next(find(T,'Connections'))
geo={c['p'][0]:c for c in obj['c'] if c['n']=='Geometry'}; mdl={c['p'][0]:c for c in obj['c'] if c['n']=='Model'}
g2m={}
for c in con['c']:
    if c['p'][0]=='OO' and c['p'][1] in geo and c['p'][2] in mdl: g2m[c['p'][1]]=c['p'][2]
gs=next(find(T,'GlobalSettings')); print({q['p'][0]:q['p'][4:] for q in child(gs,'Properties70')['c'] if 'Axis' in q['p'][0] or 'Unit' in q['p'][0]})
out=[]
for gid,g in geo.items():
    m=mdl[g2m[gid]]; pr={q['p'][0]:q['p'][4:] for q in child(m,'Properties70')['c']}
    V=child(g,'Vertices')['p'][0]; PI=child(g,'PolygonVertexIndex')['p'][0]
    uvl=child(g,'LayerElementUV'); UV=child(uvl,'UV')['p'][0]; UVI=child(uvl,'UVIndex')['p'][0] if child(uvl,'UVIndex') else None
    polys=[];cur=[];corner=[];cc=[]
    for k,i in enumerate(PI):
        if i<0: cur.append(-i-1); cc.append(k); polys.append(cur); corner.append(cc); cur=[]; cc=[]
        else: cur.append(i); cc.append(k)
    P=[V[i*3:i*3+3] for i in range(len(V)//3)]
    uvs=[[ (UV[UVI[k]*2],UV[UVI[k]*2+1]) if UVI else None for k in cc] for cc in corner]
    out.append({'name':m['p'][1].split('\x00')[0],'t':pr.get('Lcl Translation'),'r':pr.get('Lcl Rotation'),'s':pr.get('Lcl Scaling'),'P':P,'polys':polys,'uv':uvs})
json.dump(out,open('trees_raw.json','w'))
for o in out[:200:10]:
    P=o['P']; print(o['name'],len(P),len(o['polys']),[round(min(p[a] for p in P),1) for a in range(3)],[round(max(p[a] for p in P),1) for a in range(3)],o['t'],o['r'],o['s'])
