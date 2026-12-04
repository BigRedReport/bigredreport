# Cívico (Kanjo Loop): hatchback japonés de finales de los 80. Carrocería del modelo .glb sin ruedas, frenos, interior, matrícula ni emblemas.
# Uso: python3 tools/kjcars/glb_extract.py modelo.glb tris.pkl && python3 tools/kjcars/civico4_build.py tris.pkl [rejilla_m]
import pickle, re, sys, os, json, base64, collections, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from qem import simplify
T = pickle.load(open(sys.argv[1], 'rb')); RATIO = float(sys.argv[2]) if len(sys.argv) > 2 else 0.07; GRID = 0; SC = 0.311   # el modelo viene a escala ×3,2
DROP = re.compile(r'^(tire|rim|brakedisk|interior|LicPlate|logo)')
MAT = {'Material.001': 'paint', 'Material.002': [0.05, 0.05, 0.055], 'Material.004': 'glass', 'Material.003': 'glass', 'Material.005': [0.86, 0.88, 0.9], 'Material.009': [0.72, 0.73, 0.76],
       'Material.007': 'brake', 'Material.006': [0.95, 0.5, 0.08], 'Material.012': [0.08, 0.08, 0.085], 'mirror': [0.6, 0.65, 0.72], 'Material.008': [0.72, 0.73, 0.76]}
keep = [t for t in T if not DROP.match(t[4]) and t[3] in MAT]
print('tris', len(keep), 'fuera', sorted({t[3] for t in T if not DROP.match(t[4]) and t[3] not in MAT}))
# simplificar cada pieza (pieza + material) por separado, con sus bordes respetados
G = collections.defaultdict(list)
for t in keep: G[(t[4], t[3])].append(t)
keep = []
for (part, m), L in G.items():
    idx = {}; V = []; F = []
    for t in L:
        f = []
        for v in t[:3]:
            k = tuple(round(x * 2e4) for x in v)
            if k not in idx: idx[k] = len(V); V.append(v)
            f.append(idx[k])
        if len(set(f)) == 3: F.append(f)
    tgt = max(8, int(len(F) * RATIO)) if len(F) > 40 else len(F)
    V2, F2 = simplify(np.array(V), F, tgt) if tgt < len(F) else (np.array(V), F)
    keep += [(tuple(V2[a]), tuple(V2[b]), tuple(V2[c]), m, part) for a, b, c in F2]
print('simplificado', len(keep))
cols = []; ci = []
for t in keep:
    c = MAT[t[3]]; c = c if isinstance(c, str) else tuple(c)
    if c not in cols: cols.append(c)
    ci.append(cols.index(c))
tf = lambda v: (-v[0] * SC, v[1] * SC, -v[2] * SC)   # morro hacia -z
sc = 4000; V = []; F = []; C = []; idx = {}; seen = set(); q = lambda x: x
for k, t in enumerate(keep):
    ids = []
    for v in t[:3]:
        key = tuple(round(q(x) * sc) for x in tf(v)) + (ci[k],)
        if key not in idx: idx[key] = len(V); V.append(key[:3])
        ids.append(idx[key])
    if len(set(ids)) < 3: continue
    s = tuple(sorted(ids)) + (ci[k],)
    if s in seen: continue
    seen.add(s); F.append(ids); C.append(ci[k])
V = np.array(V); print('final', len(F), 'tris', len(V), 'verts'); assert len(V) < 65536
mn, mx = V.min(0) / sc, V.max(0) / sc
out = {'body': {'v': base64.b64encode(np.array(V, '<i2').tobytes()).decode(), 'f': base64.b64encode(np.array(F, '<u2').tobytes()).decode(), 'c': base64.b64encode(np.array(C, 'u1').tobytes()).decode(), 'sc': sc},
       'cols': [c if isinstance(c, str) else list(c) for c in cols], 'wheels': {'front': [0.74, -1.204, 0.277, 0.095], 'rear': [0.74, 1.264, 0.277, 0.095]},
       'ext': [[round(float(x), 4) for x in mn], [round(float(x), 4) for x in mx]]}
json.dump(out, open('/home/claude/civico4_mesh.json', 'w')); print(out['ext'])
