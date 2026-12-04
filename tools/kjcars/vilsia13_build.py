# Vilsia 13 (Kanjo Loop): coupé japonés de finales de los 80. Carrocería del modelo .obj sin ruedas, frenos, interior, matrícula ni emblemas.
# Uso: python3 tools/kjcars/obj_extract.py modelo.obj tris.pkl && python3 tools/kjcars/vilsia13_build.py tris.pkl
import pickle, re, sys, json, base64, numpy as np
T = pickle.load(open(sys.argv[1], 'rb'))
DROP = re.compile(r'^(wheel|brakes|logos|numbers|focus_int)')
MAT = {'body_paint': 'paint', 'body_paint2': 'paint', 'Material.004': 'brake', 'blinker_glass': [0.95, 0.5, 0.08], 'body_chrome': [0.7, 0.71, 0.74], 'body_mirror': [0.6, 0.65, 0.72],
       'body_pianoblack': [0.03, 0.03, 0.035], 'body_plastic': [0.09, 0.09, 0.095], 'body_rubber': [0.04, 0.04, 0.04], 'body_win': 'glass', 'body_win_frame': [0.04, 0.04, 0.045],
       'headlight_chrome': [0.74, 0.75, 0.78], 'headlight_front_glass_tex': [0.86, 0.88, 0.9], 'headlight_pl': [0.2, 0.2, 0.21], 'logo_panel.005': [0.05, 0.05, 0.055],
       'exh_chrome': [0.62, 0.63, 0.66], 'wipper_plastic': [0.05, 0.05, 0.055], 'wipper_rubber': [0.04, 0.04, 0.04], 'body_focus': [0.06, 0.06, 0.065]}
keep = [t for t in T if not DROP.match(t[4])]
miss = sorted({t[3] for t in keep if t[3] not in MAT}); assert not miss, miss
cols = []; ci = []
for t in keep:
    c = MAT[t[3]]; c = c if isinstance(c, str) else tuple(c)
    if c not in cols: cols.append(c)
    ci.append(cols.index(c))
tf = lambda v: (-v[0], v[1], -v[2])   # morro hacia -z
sc = 4000; V = []; F = []; C = []; idx = {}; seen = set()
for k, t in enumerate(keep):
    ids = []
    for v in t[:3]:
        key = tuple(round(x * sc) for x in tf(v)) + (ci[k],)
        if key not in idx: idx[key] = len(V); V.append(key[:3])
        ids.append(idx[key])
    if len(set(ids)) < 3: continue
    s = tuple(sorted(ids)) + (ci[k],)
    if s in seen: continue
    seen.add(s); F.append(ids); C.append(ci[k])
V = np.array(V); print('final', len(F), 'tris', len(V), 'verts')
mn, mx = V.min(0) / sc, V.max(0) / sc
out = {'body': {'v': base64.b64encode(np.array(V, '<i2').tobytes()).decode(), 'f': base64.b64encode(np.array(F, '<u2').tobytes()).decode(), 'c': base64.b64encode(np.array(C, 'u1').tobytes()).decode(), 'sc': sc},
       'cols': [c if isinstance(c, str) else list(c) for c in cols], 'wheels': {'front': [0.73, -1.235, 0.3, 0.1], 'rear': [0.73, 1.24, 0.3, 0.1]},
       'ext': [[round(float(x), 4) for x in mn], [round(float(x), 4) for x in mx]]}
json.dump(out, open('/home/claude/vilsia13_mesh.json', 'w')); print(out['ext'])
