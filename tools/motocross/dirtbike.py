from blend import Blend
from blendmesh import meshes, idname
import sys, json
SRC=sys.argv[1]
B=Blend(SRC); M=meshes(SRC)
bones={}
def walk(lb):
    p=B.get(None,'ListBase','first',base=lb)
    while p:
        bb=B.byptr[p]; bones[B.get(bb,'Bone','name')]=(B.get(bb,'Bone','arm_mat'),B.get(bb,'Bone','length')); walk(B.get(bb,'Bone','childbase')); p=B.get(bb,'Bone','next')
walk(B.get(B.of('AR')[0],'bArmature','bonebase'))
tris=[]   # (p0,p1,p2, mat, part)
for b in B.of('OB'):
    if B.get(b,'Object','type')!=1: continue
    me=B.byptr[B.get(b,'Object','data')]; nm=idname(B,me); m=M[nm]
    A,L=bones[B.get(b,'Object','parsubstr')]
    def xf(p):
        q=[p[0],p[1]+L,p[2]]
        w=[A[0]*q[0]+A[4]*q[1]+A[8]*q[2]+A[12], A[1]*q[0]+A[5]*q[1]+A[9]*q[2]+A[13], A[2]*q[0]+A[6]*q[1]+A[10]*q[2]+A[14]]
        return [-w[0], w[2], w[1]]   # al sistema del juego: y arriba, delante = -z
    P=[xf(p) for p in m['P']]
    for idx,mi,_ in m['faces']:
        mat=m['mats'][mi] if m['mats'] else 'Metal'
        for k in range(1,len(idx)-1): tris.append((P[idx[0]],P[idx[k]],P[idx[k+1]],mat,nm))
json.dump(tris,open('/home/claude/tools/dirtbike_tris.json','w'))
ys=[v[1] for t in tris for v in t[:3]]; zs=[v[2] for t in tris for v in t[:3]]; xs=[v[0] for t in tris for v in t[:3]]
print(len(tris), (min(xs),max(xs)),(min(ys),max(ys)),(min(zs),max(zs)))
