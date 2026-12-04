# Lee un .obj (sin Blender): triángulos con material y pieza (o/g)
import sys, pickle
def load(path):
    V = []; tris = []; mat = '?'; part = '?'
    for ln in open(path, encoding='utf-8', errors='replace'):
        p = ln.split()
        if not p: continue
        if p[0] == 'v': V.append(tuple(map(float, p[1:4])))
        elif p[0] in ('o', 'g'): part = ' '.join(p[1:])
        elif p[0] == 'usemtl': mat = ' '.join(p[1:])
        elif p[0] == 'f':
            ix = [int(q.split('/')[0]) for q in p[1:]]; ix = [i - 1 if i > 0 else len(V) + i for i in ix]
            for k in range(1, len(ix) - 1): tris.append((V[ix[0]], V[ix[k]], V[ix[k + 1]], mat, part))
    return tris
if __name__ == '__main__':
    t = load(sys.argv[1]); pickle.dump(t, open(sys.argv[2], 'wb')); print(len(t), 'triángulos')
