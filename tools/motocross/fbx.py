import struct, zlib, sys
def parse(path):
    d=open(path,'rb').read(); ver=struct.unpack_from('<I',d,23)[0]; big=ver>=7500
    def node(p):
        if big: end,np_,pl=struct.unpack_from('<QQQ',d,p); p+=24
        else: end,np_,pl=struct.unpack_from('<III',d,p); p+=12
        nl=d[p]; p+=1
        if end==0: return None,p
        name=d[p:p+nl].decode('latin1'); p+=nl; props=[]
        for _ in range(np_):
            t=chr(d[p]); p+=1
            if t in 'YCILFD':
                f={'Y':'h','C':'?','I':'i','L':'q','F':'f','D':'d'}[t]; v=struct.unpack_from('<'+f,d,p)[0]; p+=struct.calcsize(f); props.append(v)
            elif t in 'fdlibc':
                n,enc,cl=struct.unpack_from('<III',d,p); p+=12; raw=d[p:p+cl]; p+=cl
                if enc: raw=zlib.decompress(raw)
                f={'f':'f','d':'d','l':'q','i':'i','b':'?','c':'B'}[t]; props.append(list(struct.unpack('<%d%s'%(n,f),raw)))
            elif t in 'SR':
                n=struct.unpack_from('<I',d,p)[0]; p+=4; v=d[p:p+n]; p+=n; props.append(v.decode('latin1') if t=='S' else v)
        kids=[]
        while p<end:
            k,p2=node(p)
            if k is None: p=p2; break
            kids.append(k); p=p2
        return {'n':name,'p':props,'c':kids},end
    p=27; out=[]
    while p<len(d)-13:
        k,p=node(p)
        if k is None: break
        out.append(k)
    return out
def find(nodes,name): 
    for n in nodes:
        if n['n']==name: yield n
def child(n,name): return next((c for c in n['c'] if c['n']==name),None)
if __name__=='__main__':
    T=parse(sys.argv[1])
    obj=next(find(T,'Objects'))
    for c in obj['c']:
        print(c['n'], c['p'][:3], [k['n'] for k in c['c']][:12])
    con=next(find(T,'Connections'))
    for c in con['c']: print('C',c['p'])
