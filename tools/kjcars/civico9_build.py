# Cívico 9 (Kanjo Loop): carrocería del modelo sin ruedas, pinzas, interior, motor ni emblemas; un color por material
import pickle, re, sys, json, base64, numpy as np, collections
T = pickle.load(open('/home/claude/civico9_tris.pkl', 'rb'))
GRID = float(sys.argv[1]) if len(sys.argv) > 1 else 0
DROP_PART = re.compile(r'^(polySurface|WheelFL|Interior|SteeringWheel)')
MAT = {  # material -> color ('paint','glass','brake' o rgb); None = fuera
 'M_CarPaint_Max1': 'paint', 'M_Glass_WindowFront_Low1': 'glass', 'M_Glass_WindowSurroundFront_Low1': [0.05, 0.05, 0.055],
 'M_Opaque_PlasticRoughBlack_Max1': [0.07, 0.07, 0.075], 'M_Opaque_PlasticSmoothBlack_Max1': [0.04, 0.04, 0.045], 'M_Chassis_Max1': [0.1, 0.1, 0.105],
 'M_GrilleA_Max1': [0.03, 0.03, 0.03], 'M_Opaque_ChromeSmooth_Max1': [0.78, 0.79, 0.82], 'M_Opaque_ChromeSmooth_Max_002': [0.78, 0.79, 0.82],
 'M_Opaque_NickelRough_Max1': [0.45, 0.46, 0.48], 'M_Opaque_NickelSmooth_Max1': [0.62, 0.63, 0.66], 'M_GlassOpaque_Mirror_Max1': [0.6, 0.65, 0.72],
 'M_LightBucket_Max1': None, 'M_LightGlassNormal_Clear_Low1': [0.86, 0.88, 0.9], 'M_LightGlass_Orange_Low1': [0.95, 0.5, 0.08],
 'M_LightGlassNormal_Orange_Low1': [0.95, 0.5, 0.08], 'M_LightGlassNormal_Red_Low1': 'brake',
 'M_Engine_Max1': None, 'M_Badge_Max1': None, 'M_RimBadge_Max1': None, 'M_Interior_Max1': None, 'M_InteriorTiledSimple_Max1': None, 'M_InteriorTiled_Common_Max1': None,
 'M_Rim_Main_Max1': None, 'M_Rim_NoTint_Max1': None}
keep = []
for t in T:
    m = t[3].replace('h:', '')
    if DROP_PART.match(t[4].replace('h:', '')) or not m.startswith('M_') or MAT.get(m, 0) is None: continue
    assert m in MAT, m
    keep.append(t)
print('tris', len(keep), collections.Counter(t[3] for t in keep).most_common(8))
cols = []; ci = []
for t in keep:
    c = MAT[t[3].replace('h:', '')]; c = c if isinstance(c, str) else tuple(c)
    if c not in cols: cols.append(c)
    ci.append(cols.index(c))
# a coordenadas del juego: morro hacia -z (giro de 180°), suelo en y=0
tf = lambda v: (-v[0], v[1] + 0.0172, -v[2])
sc = 4000; V = []; F = []; C = []; idx = {}
q = (lambda x: round(x / GRID) * GRID) if GRID else (lambda x: x)
seen = set()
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
V = np.array(V); print('final tris', len(F), 'verts', len(V))
mn, mx = V.min(0) / sc, V.max(0) / sc
out = {'body': {'v': base64.b64encode(np.array(V, '<i2').tobytes()).decode(), 'f': base64.b64encode(np.array(F, '<u2').tobytes()).decode(),
                'c': base64.b64encode(np.array(C, 'u1').tobytes()).decode(), 'sc': sc},
       'cols': [c if isinstance(c, str) else list(c) for c in cols],
       'wheels': {'front': [0.775, -1.27, 0.285, 0.2], 'rear': [0.775, 1.36, 0.285, 0.2]},
       'ext': [[round(x, 4) for x in mn], [round(x, 4) for x in mx]]}
assert len(V) < 65536
json.dump(out, open('/home/claude/civico9_mesh.json', 'w'))
print(out['ext'], len(json.dumps(out)) // 1024, 'KB')
