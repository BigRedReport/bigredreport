# Mínimo 50: carrocería nueva a partir de un modelo .glb de una sola pieza (pensado para imprimir en 3D, sin colores).
# Se quita la parte de las ruedas (van las del Mini del juego), se simplifica y se pinta por zonas (techo, cristales, faros, pilotos, rejilla, pasos de rueda).
# Uso: python3 tools/kjcars/glb_extract.py modelo.glb tris.pkl && python3 tools/kjcars/minimo_build.py tris.pkl salida.js
import pickle, sys, os, json, base64, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from qem import simplify
T = pickle.load(open(sys.argv[1], 'rb')); P = np.array([t[:3] for t in T])
s, zc = 0.07576, -14.7825   # escala (batalla igual a la del Mini del juego) y centro lateral del modelo
G = np.stack([(P[..., 2] - zc) * s, (P[..., 1] - 2) * s - 0.725, -1.27 + (41.8 - P[..., 0]) * s], -1)   # a coordenadas del Mini del juego (morro hacia -z)
WH = [(-1.27, -0.438), (1.215, -0.438)]
def inwheel(c): return abs(c[0]) > 0.55 and any(np.hypot(c[2] - z, c[1] - y) < 0.318 for z, y in WH)
G = np.array([t for t in G if not inwheel(t.mean(0))])
idx = {}; V = []; F = []
for t in G:
    f = []
    for v in t:
        k = tuple(np.round(v * 1e4).astype(int))
        if k not in idx: idx[k] = len(V); V.append(v)
        f.append(idx[k])
    if len(set(f)) == 3: F.append(f)
V, F = simplify(np.array(V), F, int(sys.argv[3]) if len(sys.argv) > 3 else 20000); V = np.array(V); F = np.array(F)
C = V[F].mean(1); n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12
ax = np.abs(C[:, 0]); y = C[:, 1]; z = C[:, 2]
col = np.zeros(len(F), int)   # 0 pintura
arch = np.array([any(np.hypot(c[2] - zz, c[1] - yy) < 0.46 and c[1] > yy - 0.12 and (abs(c[0]) < 0.8 or np.hypot(c[2] - zz, c[1] - yy) > 0.33) and (abs(nn[0]) < 0.6 or np.hypot(c[2] - zz, c[1] - yy) > 0.36) for zz, yy in WH) for c, nn in zip(C, n)])   # paso de rueda: el borde y todo lo de dentro
col[arch] = 10; col[(y < -0.47) & (ax > 0.72)] = 10   # pasos de rueda y estribos negros
col[(z < -1.62) & (ax < 0.4) & (y > -0.3) & (y < 0.06)] = 3   # rejilla
col[(z < -1.3) & (ax > 0.42) & (ax < 0.83) & (y > -0.02) & (y < 0.2) & (n[:, 2] < 0.2) & (n[:, 1] < 0.75)] = 9   # faros
col[(z > 1.45) & (ax > 0.5) & (y > 0.0) & (y < 0.36)] = 6   # pilotos
glass = (y > 0.25) & (y < 0.645) & (np.abs(n[:, 1]) < 0.85) & (z > -0.98)
col[glass] = 2; col[(y > 0.6) & (n[:, 1] > 0.55) & (z > -0.6)] = 1   # cristales y techo blanco
sc = 4000; out = {'body': {'v': base64.b64encode(np.round(V * sc).astype('<i2').tobytes()).decode(), 'f': base64.b64encode(F.astype('<u2').tobytes()).decode(), 'c': base64.b64encode(col.astype('u1').tobytes()).decode(), 'sc': sc}}
open(sys.argv[2], 'w').write('// Mínimo 50: malla de la carrocería (generada por tools/kjcars/minimo_build.py a partir de un modelo de una sola pieza; colores por zonas)\nwindow.BRR = window.BRR || {}; BRR.MINIMO_MESH = ' + json.dumps(out, separators=(',', ':')) + ';\n')
print(len(F), 'triángulos', len(V), 'vértices', np.bincount(col, minlength=11))
