from blend import Blend
import struct, sys, json
def idname(B,b):
    try: return B.get(None,'ID','name',base=B.get(b,B.stype(b),'id'))[2:]
    except Exception: return None
def layers(B, cdoff):
    L=[]; n=B.get(None,'CustomData','totlayer',base=cdoff); lp=B.get(None,'CustomData','layers',base=cdoff)
    lb=B.byptr.get(lp)
    if not lb: return L
    for i in range(n):
        L.append(dict(type=B.get(None,'CustomDataLayer','type',base=lb['off'],idx=i), name=B.get(None,'CustomDataLayer','name',base=lb['off'],idx=i), data=B.get(None,'CustomDataLayer','data',base=lb['off'],idx=i)))
    return L
def raw(B,p):
    b=B.byptr[p]; return B.d[b['off']:b['off']+b['len']]
def meshes(path):
    B=Blend(path); out={}
    for b in B.of('ME'):
        nm=idname(B,b); nv=B.get(b,'Mesh','totvert'); npo=B.get(b,'Mesh','totpoly'); nl=B.get(b,'Mesh','totloop')
        me=b['off']
        vd=layers(B,B.get(b,'Mesh','vdata')); pd=layers(B,B.get(b,'Mesh','pdata')); ld=layers(B,B.get(b,'Mesh','ldata'))
        pos=next(l for l in vd if l['name']=='position'); P=struct.unpack('<%df'%(nv*3),raw(B,pos['data'])[:nv*12])
        off=struct.unpack('<%di'%(npo+1),raw(B,B.get(b,'Mesh','poly_offset_indices'))[:(npo+1)*4])
        cv=next(l for l in ld if l['name']=='.corner_vert'); CV=struct.unpack('<%di'%nl,raw(B,cv['data'])[:nl*4])
        mi=next((l for l in pd if l['name']=='material_index'),None); MI=struct.unpack('<%di'%npo,raw(B,mi['data'])[:npo*4]) if mi else [0]*npo
        uvl=next((l for l in ld if l['type']==49),None)
        UV=struct.unpack('<%df'%(nl*2),raw(B,uvl['data'])[:nl*8]) if uvl else None
        nc=B.get(b,'Mesh','totcol'); mats=[]
        if nc:
            mp=raw(B,B.get(b,'Mesh','mat'))
            for k in range(nc):
                q=struct.unpack_from('<Q',mp,k*8)[0]; mb=B.byptr.get(q); mats.append(idname(B,mb) if mb else None)
        faces=[(list(CV[off[i]:off[i+1]]),MI[i],list(range(off[i],off[i+1]))) for i in range(npo)]
        out[nm]=dict(P=[P[i*3:i*3+3] for i in range(nv)],faces=faces,mats=mats,UV=UV,layers=[(l['name'],l['type']) for l in vd+pd+ld])
    return out
if __name__=='__main__':
    M=meshes(sys.argv[1])
    for k,m in M.items():
        P=m['P']; print(k,len(P),len(m['faces']),m['mats'],[ (min(p[a] for p in P),max(p[a] for p in P)) for a in range(3)], m['layers'])
