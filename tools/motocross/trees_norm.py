import json
T=json.load(open('trees_raw.json'))
def col(uv):
    u=sum(q[0] for q in uv)/len(uv); v=sum(q[1] for q in uv)/len(uv)
    if v>0.84: return 0   # corteza
    if u<0.42: return 1
    if u<0.62: return 2
    if u<0.85: return 3
    return 4
out=[]
for o in T:
    P=o['P']; up=1 if abs(min(p[1] for p in P)+9625.4)<1 else 2
    # a y arriba
    Q=[(p[0], p[up], p[2] if up==1 else -p[1]) for p in P]
    lo=min(q[1] for q in Q); hi=max(q[1] for q in Q); H=hi-lo
    # centro del tronco: los puntos de abajo
    base=[q for q in Q if q[1]<lo+H*0.05]; cx=sum(q[0] for q in base)/len(base); cz=sum(q[2] for q in base)/len(base)
    V=[((q[0]-cx)/H,(q[1]-lo)/H,(q[2]-cz)/H) for q in Q]
    W=max(max(abs(v[0]) for v in V),max(abs(v[2]) for v in V))
    tris=[];C=[]
    for poly,uv in zip(o['polys'],o['uv']):
        c=col(uv)
        for k in range(1,len(poly)-1): tris+=[poly[0],poly[k],poly[k+1]]; C.append(c)
    cs=[C.count(i) for i in range(5)]
    out.append({'name':o['name'],'V':V,'F':tris,'C':C,'W':W,'cols':cs})
json.dump(out,open('trees_norm.json','w'))
from PIL import Image, ImageDraw
COL=[(110,78,52),(52,107,46),(84,140,51),(190,153,46),(204,90,38)]
im=Image.new('RGB',(2000,1000),'white'); d=ImageDraw.Draw(im)
for i,o in enumerate(out):
    ox=(i%20)*100+50; oy=(i//20)*100+95; V=o['V']; F=o['F']
    faces=sorted(range(len(o['C'])),key=lambda t: sum(V[F[t*3+j]][2] for j in range(3)))
    for t in faces:
        d.polygon([(ox+V[F[t*3+j]][0]*85, oy-V[F[t*3+j]][1]*85) for j in range(3)],fill=COL[o['C'][t]])
    d.text((ox-45,oy-95),o['name'],fill='black')
im.save('/tmp/claude-0/-home-claude/bbc30321-ff25-5f72-a952-9ccb5d19bb49/scratchpad/trees.png')
