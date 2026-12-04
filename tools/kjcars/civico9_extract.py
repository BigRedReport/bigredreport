# Extrae el modelo del FBX (sin Blender): triángulos en coordenadas del mundo, con material, nombre de pieza y UV
import sys, math, json, pickle, numpy as np; sys.path.insert(0,__import__('os').path.dirname(__file__)); import fbx
N=fbx.parse('/home/claude/civico9src/src/FNIAL_MODEL_00.fbx')
objs=next(n for n in N if n['n']=='Objects'); con=next(n for n in N if n['n']=='Connections')
byid={c['p'][0]:c for c in objs['c']}
nm=lambda n:n['p'][1].split('\x00')[0]
par={}; kids={}
for c in con['c']:
    if c['p'][0]=='OO': par.setdefault(c['p'][1],[]).append(c['p'][2]); kids.setdefault(c['p'][2],[]).append(c['p'][1])
def props(n):
    P={}; p70=fbx.child(n,'Properties70')
    for p in (p70['c'] if p70 else []): P[p['p'][0]]=p['p'][4:]
    return P
def rot(e):
    x,y,z=[math.radians(a) for a in e]
    Rx=np.array([[1,0,0],[0,math.cos(x),-math.sin(x)],[0,math.sin(x),math.cos(x)]]);Ry=np.array([[math.cos(y),0,math.sin(y)],[0,1,0],[-math.sin(y),0,math.cos(y)]]);Rz=np.array([[math.cos(z),-math.sin(z),0],[math.sin(z),math.cos(z),0],[0,0,1]])
    return Rz@Ry@Rx
def local(n):
    P=props(n); M=np.eye(4)
    R=rot(P.get('Lcl Rotation',(0,0,0)))@rot(P.get('PreRotation',(0,0,0))) if 'PreRotation' not in P else rot(P['PreRotation'])@rot(P.get('Lcl Rotation',(0,0,0)))
    M[:3,:3]=R@np.diag(P.get('Lcl Scaling',(1,1,1))); M[:3,3]=P.get('Lcl Translation',(0,0,0)); return M
def world(i):
    n=byid[i]; M=local(n)
    for p in par.get(i,[]):
        if p in byid and byid[p]['n']=='Model': return world(p)@M
    return M
tris=[]  # (p0,p1,p2, mat, part, uv0,uv1,uv2)
for i,n in byid.items():
    if n['n']!='Model': continue
    geo=[k for k in kids.get(i,[]) if k in byid and byid[k]['n']=='Geometry']
    mats=[nm(byid[k]) for k in kids.get(i,[]) if k in byid and byid[k]['n']=='Material']
    geo=[k for k in geo if fbx.child(byid[k],'Vertices')]
    if not geo: continue
    g=byid[geo[0]]; V=np.array(fbx.child(g,'Vertices')['p'][0]).reshape(-1,3); PI=fbx.child(g,'PolygonVertexIndex')['p'][0]
    W=world(i); Vw=(np.c_[V,np.ones(len(V))]@W.T)[:,:3]
    lm=fbx.child(g,'LayerElementMaterial'); mi=fbx.child(lm,'Materials')['p'][0] if lm else [0]; allsame=fbx.child(lm,'MappingInformationType')['p'][0]=='AllSame' if lm else True
    lu=fbx.child(g,'LayerElementUV'); UV=None
    if lu:
        UVa=np.array(fbx.child(lu,'UV')['p'][0]).reshape(-1,2); ui=fbx.child(lu,'UVIndex'); ui=ui['p'][0] if ui else None
        mapping=fbx.child(lu,'MappingInformationType')['p'][0]
    poly=[]; pi=0; pv=0; cnt=0
    for k,ix in enumerate(PI):
        if ix<0: ix=~ix; poly.append((ix,k)); 
        else: poly.append((ix,k)); continue
        m=mats[mi[0] if allsame else mi[pi]] if mats else '?'
        def uvof(t):
            if not lu: return (0,0)
            j=t[1] if mapping=='ByPolygonVertex' else t[0]
            return tuple(UVa[ui[j] if ui is not None else j])
        for a in range(1,len(poly)-1):
            q=[poly[0],poly[a],poly[a+1]]; tris.append((*[tuple(Vw[t[0]]) for t in q], m, nm(n), [uvof(t) for t in q]))
        poly=[]; pi+=1
pickle.dump(tris,open('/home/claude/civico9_tris.pkl','wb'))
P=np.array([[v for v in t[:3]] for t in tris]).reshape(-1,3); print(len(tris),P.min(0),P.max(0))
import collections; c=collections.Counter(t[3] for t in tris); print(c)
