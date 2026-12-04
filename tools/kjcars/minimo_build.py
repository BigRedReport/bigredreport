# Mínimo 50: carrocería nueva a partir de un modelo .glb de una sola pieza (pensado para imprimir en 3D, sin colores).
# El modelo marca con surcos cada pieza (faros, rejilla, pilotos, pasos de rueda...): se parte en "parches" por esas aristas vivas
# y cada parche se pinta según dónde está. Las ruedas del modelo se quitan (van las del Mini del juego). Luego se simplifica cada color por separado.
# Uso: python3 tools/kjcars/glb_extract.py modelo.glb tris.pkl && python3 tools/kjcars/minimo_build.py tris.pkl salida.js [triángulos]
import pickle, sys, os, json, base64, collections, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from qem import simplify
T = pickle.load(open(sys.argv[1], 'rb')); P = np.array([t[:3] for t in T]); TARGET = int(sys.argv[3]) if len(sys.argv) > 3 else 20000
s, zc = 0.07576, -14.7825   # escala (batalla igual a la del Mini del juego) y centro lateral del modelo
G = np.stack([(P[..., 2] - zc) * s, (P[..., 1] - 2) * s - 0.725, -1.27 + (41.8 - P[..., 0]) * s], -1)   # a coordenadas del Mini del juego (morro hacia -z)
WH = [(-1.27, -0.438), (1.215, -0.438)]
idx = {}; V = []; F = []
for t in G:
    f = []
    for v in t:
        k = tuple(np.round(v * 1e5).astype(int))
        if k not in idx: idx[k] = len(V); V.append(v)
        f.append(idx[k])
    if len(set(f)) == 3: F.append(f)
# cortar los triángulos por el plano del borde del techo (y = Y0), para que el techo blanco y los cristales tengan un borde limpio
Y0 = 0.625; V = list(V); cut = {}
def cutpt(a, b):
    k = (min(a, b), max(a, b))
    if k not in cut: t = (Y0 - V[a][1]) / (V[b][1] - V[a][1]); cut[k] = len(V); V.append(V[a] + (V[b] - V[a]) * t)
    return cut[k]
F2 = []
for f in F:
    up = [V[v][1] > Y0 for v in f]
    if all(up) or not any(up): F2.append(f); continue
    k = [i for i in range(3) if up[i] != (sum(up) == 2)][0]   # el vértice solo a un lado
    a, b, c = f[k], f[(k + 1) % 3], f[(k + 2) % 3]; p, q = cutpt(a, b), cutpt(a, c)
    F2 += [[a, p, q], [p, b, c], [p, c, q]]
V = np.array(V); F = np.array(F2); C = V[F].mean(1)
n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-15
# parches: caras unidas sin arista viva (> 30°)
E = collections.defaultdict(list)
for i, f in enumerate(F):
    for k in range(3): E[tuple(sorted((f[k], f[(k + 1) % 3])))].append(i)
par = list(range(len(F)))
def find(a):
    while par[a] != a: par[a] = par[par[a]]; a = par[a]
    return a
for e, fs in E.items():
    if len(fs) == 2 and n[fs[0]] @ n[fs[1]] > np.cos(np.radians(30)): par[find(fs[0])] = find(fs[1])
lab = np.array([find(i) for i in range(len(F))])
area = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1) / 2
PC = {}; PA = collections.Counter(); PN = {}
for l in np.unique(lab):
    m = lab == l; w = area[m] + 1e-12; PC[l] = (C[m] * w[:, None]).sum(0) / w.sum(); PA[l] = w.sum(); nn = (n[m] * w[:, None]).sum(0); PN[l] = nn / (np.linalg.norm(nn) + 1e-12)
x, y, z = C[:, 0], C[:, 1], C[:, 2]; ax = np.abs(x)
pc = np.array([PC[l] for l in lab]); pn = np.array([PN[l] for l in lab]); px_, py, pz = pc[:, 0], pc[:, 1], pc[:, 2]; pax = np.abs(px_)
# 1) ruedas del modelo: fuera
dw = np.min([np.hypot(z - zz, y - yy) for zz, yy in WH], axis=0); dpw = np.min([np.hypot(pz - zz, py - yy) for zz, yy in WH], axis=0)
wheel = (ax > 0.55) & (dw < 0.318)
col = np.zeros(len(F), int)   # 0 pintura (color del equipo)
# 2) techo blanco y cristales (todo el habitáculo es una pieza lisa: por altura)
big = PA.most_common(12)
green = max((l for l, a in big if 0.35 < PC[l][1] < 0.62 and abs(PC[l][0]) < 0.3), key=lambda l: PA[l])   # la pieza grande de los cristales
col[lab == green] = 2; col[(lab == green) & (y > Y0)] = 1
col[(y > 0.6) & (n[:, 1] > 0.5) & (lab != green)] = 1
# 3) pasos de rueda y estribos: piezas que rodean las ruedas
col[(dpw < 0.53) & (dpw > 0.2) & (pax > 0.55) & (py < -0.05) & (lab != green)] = 10
col[(py < -0.5) & (pax > 0.7)] = 10
# 4) delante (caras que miran al frente)
FR = (z < -1.3) & (n[:, 2] < -0.2)
for sx in (-1, 1):
    dh = np.hypot(x - sx * 0.611, y + 0.03); col[FR & (dh < 0.13)] = 4; col[FR & (dh < 0.104)] = 9   # faro: aro cromado y cristal
    df = np.hypot(x - sx * 0.59, y + 0.261); col[FR & (df < 0.047)] = 9   # antiniebla
grille = FR & (y > -0.188) & (y < -0.045) & (ax < 0.32 + (-0.045 - y) / 0.143 * 0.125)
col[grille] = 3; col[FR & (y < -0.212) & (y > -0.26) & (ax < 0.45)] = 3   # rejilla y toma de abajo
col[FR & (y < -0.31) & (y > -0.36) & (ax > 0.32) & (ax < 0.73)] = 3   # rejillas laterales del paragolpes
col[FR & (y < -0.28) & (y > -0.40) & (ax < 0.27)] = 10   # hueco de la matrícula (sin matrícula)
# intermitentes laterales (el óvalo del guardabarros delantero)
col[(ax > 0.78) & (z > -1.2) & (z < -0.75) & (y > -0.05) & (y < 0.2) & (np.abs(n[:, 0]) > 0.5) & (np.array([PA[l] for l in lab]) < 0.004)] = 7
# 5) detrás (caras que miran atrás)
RR = (z > 1.3) & (n[:, 2] > 0.25)
col[RR & (ax > 0.54) & (ax < 0.72) & (y > -0.09) & (y < 0.19)] = 6   # pilotos
col[RR & (y < -0.218) & (y > -0.275) & (ax < 0.75)] = 3   # franja negra del paragolpes
col[RR & (y < -0.37) & (y > -0.44) & (ax < 0.06)] = 6   # antiniebla trasero
col[RR & (ax < 0.31) & (y > -0.035) & (y < 0.155) & (lab != green)] = 4   # tirador cromado del portón
# votación por parche: cada pieza (entre surcos) va entera de un color, el que cubra más de la mitad de su área; si no, pintura
col[wheel] = -1
for l in np.unique(lab):
    m = lab == l; w = area[m]; cs = col[m]; tot_a = w.sum() + 1e-15
    best = max(set(cs.tolist()), key=lambda c: w[cs == c].sum())
    frac = w[cs == best].sum() / tot_a
    if best in (2, 1) and l == green: continue   # el habitáculo se queda partido por altura (techo / cristales)
    col[m] = best if (frac > 0.5 or best == -1 and frac > 0.3) else 0
    c0 = PC[l]; sm = PA[l] < 0.02
    if abs(c0[0]) > 0.55 and min(np.hypot(c0[2] - zz, c0[1] - yy) for zz, yy in WH) < 0.12: col[m] = -1; continue   # pieza de la rueda del modelo (centrada en el eje)
    for sx in (-1, 1):   # faros: cada pieza del faro por su centro (cristal dentro, aro cromado alrededor)
        dh = np.hypot(c0[0] - sx * 0.611, c0[1] + 0.03); rf = (np.hypot(C[m, 0] - sx * 0.611, C[m, 1] + 0.03) * w).sum() / tot_a   # distancia media de la pieza al centro del faro
        if c0[2] < -1.3 and dh < 0.135 and rf < 0.14: col[m] = 9 if rf < 0.098 else 4
    if sm and l != green and ((c0[2] > 1.2 and 0.235 < c0[1] < 0.34 and abs(c0[0]) < 0.45) or (-1.0 < c0[2] < -0.7 and 0.28 < c0[1] < 0.42 and abs(c0[0]) < 0.7)): col[m] = 3   # limpiaparabrisas
keepF = col >= 0
print('caras', keepF.sum(), 'por color', np.bincount(col[keepF], minlength=11))
# simplificar cada color por separado (respetando los bordes entre colores)
OV = []; OF = []; OC = []; tot = keepF.sum()
for c in np.unique(col[keepF]):
    m = col == c; Fc = F[m]; used = np.unique(Fc); mp = {v: i for i, v in enumerate(used)}; Vc = V[used]; Fl = [[mp[a], mp[b], mp[d]] for a, b, d in Fc]
    tgt = max(16, int(len(Fl) * TARGET / tot))
    V2, F2 = simplify(Vc, Fl, tgt) if tgt < len(Fl) else (Vc, Fl)
    o = len(OV); OV += list(V2); OF += [[a + o, b + o, d + o] for a, b, d in F2]; OC += [c] * len(F2)
OV = np.array(OV); OF = np.array(OF); OC = np.array(OC); sc = 4000
# al tamaño del Mini del juego (fuera de Kanjo/GP: ruedas en z -1,156 y 0,859, eje a y -0,4375, vía ±0,594): batalla y anchura ×0,812, alto ×0,9
KH, KV = 0.812, 0.9; OV = np.c_[OV[:, 0] * KH, (OV[:, 1] + 0.43) * KV - 0.4375, -1.156 + (OV[:, 2] + 1.296) * KH]
out = {'body': {'v': base64.b64encode(np.round(OV * sc).astype('<i2').tobytes()).decode(), 'f': base64.b64encode(OF.astype('<u2').tobytes()).decode(), 'c': base64.b64encode(OC.astype('u1').tobytes()).decode(), 'sc': sc}}
assert len(OV) < 65536
open(sys.argv[2], 'w').write('// Mínimo 50: malla de la carrocería (generada por tools/kjcars/minimo_build.py a partir de un modelo de una sola pieza; colores por piezas)\nwindow.BRR = window.BRR || {}; BRR.MINIMO_MESH = ' + json.dumps(out, separators=(',', ':')) + ';\n')
print(len(OF), 'triángulos', len(OV), 'vértices')
np.save('/tmp/mseg.npy', {'V': V, 'F': F, 'lab': lab, 'n': n}, allow_pickle=True); np.save('/tmp/minimo_cols_full.npy', np.where(col < 0, 8, col))
