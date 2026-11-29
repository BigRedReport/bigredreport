import json, base64, struct
T=json.load(open('dirtbike_tris.json'))
MATS=['Body','Metal','Black Metal','Rubber','Decale']
def pack(tris, off=(0,0,0), sc=4000):
    V=[]; idx={}; F=[]; C=[]
    for t in tris:
        for v in t[:3]:
            k=tuple(round((v[a]-off[a])*sc) for a in range(3))
            if k not in idx: idx[k]=len(V); V.append(k)
            F.append(idx[k])
        C.append(MATS.index(t[3]))
    assert len(V)<65536
    return {'v':base64.b64encode(struct.pack('<%dh'%(len(V)*3),*[c for v in V for c in v])).decode(),'f':base64.b64encode(struct.pack('<%dH'%len(F),*F)).decode(),'c':base64.b64encode(bytes(C)).decode(),'sc':float(sc)}
def bb(tris):
    P=[v for t in tris for v in t[:3]]; return [min(p[a] for p in P) for a in range(3)],[max(p[a] for p in P) for a in range(3)]
fw=[t for t in T if t[4]=='FrontWheel_GEO']; rw=[t for t in T if t[4]=='RearWheel_GEO']; body=[t for t in T if t[4] not in ('FrontWheel_GEO','RearWheel_GEO')]
def wc(tr):
    mn,mx=bb(tr); c=[(mn[a]+mx[a])/2 for a in range(3)]; return c,(mx[1]-mn[1])/2,(mx[0]-mn[0])
cf,rf,wf=wc(fw); cr,rr,wr=wc(rw)
mn,mx=bb(T)
seat=[t for t in body if t[4]=='Body_GEO' and t[3]=='Rubber']; smn,smx=bb(seat)
out={'body':pack(body),'wf':pack(fw,cf),'wr':pack(rw,cr),'front':[cf[1],cf[2],rf,wf],'rear':[cr[1],cr[2],rr,wr],'ext':[mn,mx],'seat':[smn,smx]}
open('/home/claude/bigredreport/juego/js/dirtbike_data.js','w').write('// Moto de cross (Motocross): malla del modelo, generada por tools/dirtbike_build.py desde el .blend (piezas colocadas en sus huesos); ruedas aparte para que giren\nwindow.BRR = window.BRR || {}; BRR.DIRTBIKE_MESH = '+json.dumps(out)+';\n')
print('front',cf,rf,'rear',cr,rr,'ext',mn,mx,'seat',smn,smx)
