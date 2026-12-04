# Recorridos medio y corto del Osaka Loop (modo Kanjo): la forma del recorrido se tomó como guía de un mapa de referencia
# (solo la línea central, remuestreada y suavizada; ningún modelo ni textura). Salida: juego/js/kanjo_osk2_data.js
import sys, json, numpy as np
SRC = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/osaka_lines.npy'   # {'two_thirds': N×4 (x, y, z, s), 'mini': ...}
A = np.load(SRC, allow_pickle=True).item()
CELL = 20.0   # m por casilla (cellK 2.5)
def resample(P, step):
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(P[:, [0, 2]], axis=0).T))]; L = d[-1]; n = int(L / step)
    t = np.linspace(0, L, n, endpoint=False); return np.c_[[np.interp(t, d, P[:, k]) for k in range(3)]].T
def smooth(Q, w=2):
    out = Q.copy()
    for k in range(Q.shape[1]): out[:, k] = sum(np.roll(Q[:, k], j) for j in range(-w, w + 1)) / (2 * w + 1)
    return out
TRACKS = [('two_thirds', 'brrkanjo-osaka-medio', 'Osaka Loop · Medio', [[0.20, 0.245], [0.58, 0.62]], 0.36, [0.275, 170, 40, -1]),
          ('mini', 'brrkanjo-osaka-corto', 'Osaka Loop · Corto', [[0.30, 0.35]], 0.70, [0.811, 170, 40, -1])]   # pa: aparcamiento (fracción, largo, fondo, lado)
out = []
for key, tid, name, tun, start, pa in TRACKS:
    P = A[key][:, :3]; P = P[::-1]   # mismo sentido de marcha que el loop grande
    Q = smooth(resample(P, 30.0), 2)
    k0 = int(start * len(Q)); Q = np.roll(Q, -k0, axis=0)   # salida en una recta
    c = (Q[:, [0, 2]].max(0) + Q[:, [0, 2]].min(0)) / 2
    road = [[round((x - c[0]) / CELL + 128, 3), round((z - c[1]) / CELL + 128, 3)] for x, _, z in Q]
    y = Q[:, 1]; hs = [round(11 + (v - y.min()) * 1.4, 1) for v in y]
    L = float(np.hypot(*np.diff(np.vstack([Q, Q[:1]])[:, [0, 2]], axis=0).T).sum())
    out.append({'v': 1, 'brr': 'track', 'id': tid, 'name': name, 'author': 'Big Red Report', 'pid': 'brr', 'base': 'CITY1', 'w': 15, 'cellK': 2.5, 'kanjo': 1, 'kind': 'kanjo',
                'road': road, 'hs': hs, 'tun': tun, 'pa': pa, 'objs': [], 'laps': 2, 'nitros': 0, 'roadTile': 0, 'surf': 'asfalto', 'lon': 135.5, 'lat': 34.68, 'placeName': 'Japón',
                'desc': 'Recorrido %s del loop de Osaka (%.1f km): atajos por las calles de en medio.' % ('medio' if key == 'two_thirds' else 'corto', L / 1000), 'rev': 1})
    print(tid, len(road), '%.0f m' % L, 'hs %.1f..%.1f' % (min(hs), max(hs)))
js = ('// Modo Kanjo: recorridos medio y corto del loop de Osaka (generados con tools/kanjo/osaka_variantes.py). El decorado lo construye kanjo.js.\n'
      '"use strict";\nwindow.BRR = window.BRR || {}; BRR.BUILTIN_TRACKS = (BRR.BUILTIN_TRACKS || []).concat(' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ');\n'
      '// en la lista de circuitos del Kanjo, justo detrás del loop grande\n'
      'BRR.KANJO_TRACKS = BRR.KANJO_TRACKS || []; BRR.KANJO_TRACKS.splice(Math.max(0, BRR.KANJO_TRACKS.findIndex(g => g.id === "brrkanjo-osaka")) + 1, 0, ...' + json.dumps([{'id': t['id'], 'name': t['name'], 'place': 'Japón', 'laps': t['laps']} for t in out], ensure_ascii=False) + ');\n')
open(sys.argv[2] if len(sys.argv) > 2 else '/home/claude/bigredreport/juego/js/kanjo_osk2_data.js', 'w', encoding='utf-8').write(js)
