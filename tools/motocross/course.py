import json, math, sys
def course(b):
    L=open('conv/%s/tdf.lines'%b).read().splitlines(); nodes=[]; cur=None; start=None
    for l in L:
        p=l.split()
        if p[0]=='N': cur={'links':eval(l[l.index('['):]),'S':[]}; nodes.append(cur)
        elif p[0]=='S': v=list(map(float,p[1:])); cur['S'].append(v)
        elif p[0]=='START': start=l
    return nodes,start
if __name__=='__main__':
  import os
  for b in sorted(os.listdir('conv')):
    nodes,st=course(b); m=json.load(open('conv/%s/trn.json'%b))
    P=[s[:3] for n in nodes for s in n['S']]
    xs=[p[0] for p in P]; zs=[p[2] for p in P]
    L=sum(math.hypot(P[i+1][0]-P[i][0],P[i+1][2]-P[i][2]) for i in range(len(P)-1))
    W=[math.hypot(s[3]-s[6],s[5]-s[8]) for n in nodes for s in n['S']]
    print('%-22s nodes=%d pts=%d bbox=%.0fx%.0f m  len=%.0f m  ancho=%.0f m terreno=%.0f m'%(b,len(nodes),len(P),(max(xs)-min(xs))*.3048,(max(zs)-min(zs))*.3048,L*.3048,sum(W)/len(W)*.3048,(m['size']-1)*m['scale']*.3048), [ (len(n['S']),n['links']) for n in nodes])
