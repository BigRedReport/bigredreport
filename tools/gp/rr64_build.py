# Coches del Grand Prix (modelos low-poly que mandó el usuario): sin las ruedas del modelo (van las del juego) ni la sombra; un color por cara (de su textura)
import sys, json, base64, struct, numpy as np
sys.path.insert(0, '/home/claude/tools'); import rr64
CARS = [('RRULTRA', 'Ultra_64'), ('RRAZUL', 'Blue_Mappy'), ('RRMANDA', 'Micro_Mouse_Mappy'), ('RRRYUKYU', 'RT_Ryukyu')]
out = {}
for key, d in CARS:
    T = rr64.load('/home/claude/rr64/' + d); C = rr64.comps(T)
    wb = []
    for c in C:
        P = np.array([v for i in c for v in T[i][:3]]); mn, mx = P.min(0), P.max(0)
        if 15 <= len(c) <= 40 and mn[1] < 0.1 and 0.5 < mx[1] - mn[1] < 1.0: wb.append((mn, mx))
    assert len(wb) == 4, (d, len(wb))
    def inwheel(t):
        for mn, mx in wb:
            if all(mn[0] - 0.08 <= v[0] <= mx[0] + 0.08 and mn[1] - 0.1 <= v[1] <= mx[1] + 0.12 and mn[2] - 0.12 <= v[2] <= mx[2] + 0.12 for v in t[:3]): return True
        return False
    body = [t for t in T if not inwheel(t) and max(v[1] for v in t[:3]) > 0.03 and t[4] > 0.3]
    # girar 180° (el morro del modelo mira a +z; en el juego, a -z)
    tf = lambda v: (-v[0], v[1], -v[2])
    cols = []; ci = []
    for t in body:
        c = tuple(round(x * 1.15, 3) if x < 0.87 else 1.0 for x in t[3])   # un poco más vivos (el juego oscurece con la luz)
        if c not in cols: cols.append(c)
        ci.append(cols.index(c))
    sc = 4000; V = []; F = []; idx = {}
    for t in body:
        for v in t[:3]:
            k = tuple(round(x * sc) for x in tf(v))
            if k not in idx: idx[k] = len(V); V.append(k)
            F.append(idx[k])
    W = [(((mn + mx) / 2), (mx[1] - mn[1]) / 2, mx[0] - mn[0]) for mn, mx in wb]
    fr = [w for w in W if -w[0][2] < 0]; rr = [w for w in W if -w[0][2] > 0]
    wheel = lambda L: [round(float(np.mean([abs(w[0][0]) for w in L])), 3), round(float(-np.mean([w[0][2] for w in L])), 3), round(float(np.mean([w[1] for w in L])), 3), round(float(np.mean([w[2] for w in L])) * 0.9, 3)]
    P = np.array([tf(v) for t in body for v in t[:3]])
    out[key] = {'body': {'v': base64.b64encode(struct.pack('<%dh' % (len(V) * 3), *[c for v in V for c in v])).decode(), 'f': base64.b64encode(struct.pack('<%dH' % len(F), *F)).decode(), 'c': base64.b64encode(bytes(ci)).decode(), 'sc': float(sc)},
                'cols': cols, 'front': wheel(fr), 'rear': wheel(rr), 'ext': [P.min(0).round(3).tolist(), P.max(0).round(3).tolist()]}
    print(key, len(body), len(cols), out[key]['front'], out[key]['rear'], out[key]['ext'])
open('/home/claude/bigredreport/juego/js/rr64_data.js', 'w').write('// Coches del Grand Prix (modelos low-poly que mandó el usuario; generado por tools/gp/rr64_build.py): carrocería con un color por cara, sin ruedas (van las del juego)\nwindow.BRR = window.BRR || {}; BRR.RR_MESH = ' + json.dumps(out) + ';\n')
