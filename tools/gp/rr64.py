import os, sys, json, numpy as np
from PIL import Image
def load(d):
    obj=[f for f in os.listdir(d) if f.endswith('.obj')][0]; mtl=obj[:-4]+'.mtl'
    M={}; cur=None
    for l in open(os.path.join(d,mtl)):
        p=l.split()
        if not p: continue
        if p[0]=='newmtl': cur=p[1]; M[cur]={}
        elif p[0]=='map_Kd': M[cur]['tex']=p[1]
        elif p[0]=='Kd': M[cur]['kd']=list(map(float,p[1:4]))
    V=[];T=[];F=[]; mat=None
    for l in open(os.path.join(d,obj)):
        p=l.split()
        if not p: continue
        if p[0]=='v': V.append(list(map(float,p[1:4])))
        elif p[0]=='vt': T.append(list(map(float,p[1:3])))
        elif p[0]=='usemtl': mat=p[1]
        elif p[0]=='f':
            idx=[q.split('/') for q in p[1:]]
            vi=[int(q[0])-1 for q in idx]; ti=[int(q[1])-1 if len(q)>1 and q[1] else None for q in idx]
            for k in range(1,len(vi)-1): F.append((vi[0],vi[k],vi[k+1],ti[0],ti[k],ti[k+1],mat))
    texc={}
    def tex(name):
        if name not in texc:
            f=os.path.join(d,name if name.endswith('.png') else name+'.png'); texc[name]=np.asarray(Image.open(f).convert('RGBA')).astype(float)/255 if os.path.exists(f) else None
        return texc[name]
    out=[]
    for a,b,c,ta,tb,tc,m in F:
        mm=M.get(m,{}); tn=mm.get('tex') or (m if os.path.exists(os.path.join(d,m+'.png')) else None); col=(0.6,0.6,0.6); alpha=1
        if tn is not None and ta is not None:
            im=tex(tn)
            if im is not None:
                h,w=im.shape[:2]; acc=[]
                for s in np.linspace(0.1,0.9,5):
                    for t in np.linspace(0.1,0.9-s+0.1,5):
                        u=T[ta][0]*(1-s-t*(1-s))+T[tb][0]*s+T[tc][0]*t*(1-s); v=T[ta][1]*(1-s-t*(1-s))+T[tb][1]*s+T[tc][1]*t*(1-s)
                        acc.append(im[int((1-v%1)*h)%h, int((u%1)*w)%w])
                acc=np.array(acc); alpha=acc[:,3].mean(); col=tuple((acc[:,:3]*acc[:,3:4]).sum(0)/max(1e-6,acc[:,3].sum()))
        out.append((V[a],V[b],V[c],col,alpha,m, (T[ta],T[tb],T[tc]) if ta is not None else None, tn))
    return out
if __name__=='__main__':
    from PIL import ImageDraw
    W=Image.new('RGB',(1600,1600),'white'); dr=ImageDraw.Draw(W)
    for k,d in enumerate(sorted(os.listdir(sys.argv[1]))):
        tris=load(os.path.join(sys.argv[1],d)); P=np.array([v for t in tris for v in t[:3]])
        mn,mx=P.min(0),P.max(0); print(d,len(tris),mn.round(2),mx.round(2))
        S=700/(mx-mn).max()
        for vi,(ax,ay,dp,ox,oy) in enumerate([(2,1,0,0,0),(0,2,1,800,0)]):
            for t in sorted(tris,key=lambda t:sum(v[dp] for v in t[:3])*(1 if vi==0 else -1)):
                if t[4]<0.3: continue
                dr.polygon([(ox+50+(v[ax]-mn[ax])*S, k*400+350-(v[ay]-mn[ay])*S*(1 if vi==0 else 1)) for v in t[:3]],fill=tuple(int(c*255) for c in t[3]))
    W.save('/tmp/claude-0/-home-claude/bbc30321-ff25-5f72-a952-9ccb5d19bb49/scratchpad/rr64.png')
def comps(tris):
    key=lambda v: tuple(round(x,3) for x in v); par={}
    def f(a):
        while par.setdefault(a,a)!=a: par[a]=par[par[a]]; a=par[a]
        return a
    for t in tris:
        k=[key(v) for v in t[:3]]
        for x in k[1:]: par[f(x)]=f(k[0])
    G={}
    for i,t in enumerate(tris): G.setdefault(f(key(t[0])),[]).append(i)
    return list(G.values())
