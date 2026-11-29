# Convierte pistas de Motocross Madness 2 (ya leídas por mxconv) en circuitos del juego (modo Motocross)
import json, math, sys, zlib, base64, struct, os
import numpy as np
from PIL import Image
sys.path.insert(0, '/home/claude/mx/tools')
from course import course
FT = 0.3048
def loop_of(nodes):
    seen = []; i = 0
    while i not in seen: seen.append(i); i = nodes[i]['links'][0]
    L = seen[seen.index(i):]; pts = []
    for k in L:
        for s in nodes[k]['S']:
            p = (s[0] * FT, s[2] * FT)
            if not pts or math.hypot(p[0] - pts[-1][0], p[1] - pts[-1][1]) > 0.5: pts.append(p)
    if math.hypot(pts[0][0] - pts[-1][0], pts[0][1] - pts[-1][1]) < 0.5: pts.pop()
    return pts
def build(b, tid, name, base, out_js_list, out_img_dir, extra):
    m = json.load(open('conv/%s/trn.json' % b)); n = m['size']; sc = m['scale']
    H = np.fromfile('conv/%s/heights.f32' % b, dtype=np.float32).reshape(n, n) * sc * FT   # metros; fila = z
    nodes, st = course(b); pts = loop_of(nodes)
    # empieza en la línea de salida (si la hay), en el sentido de la marcha
    if st:
        import re
        v = [list(map(float, re.findall(r'-?[\d.]+(?:e-?\d+)?', g))) for g in re.findall(r'\[([^\]]+)\]', st)]
        sp = (v[0][0] * FT, v[0][2] * FT); k = min(range(len(pts)), key=lambda i: math.hypot(pts[i][0] - sp[0], pts[i][1] - sp[1])); pts = pts[k:] + pts[:k]
    xs = [p[0] for p in pts]; zs = [p[1] for p in pts]
    MARG = extra.get('margin', 24)
    L = max(max(xs) - min(xs), max(zs) - min(zs)) + 2 * MARG; cell = L / 255.0
    x0 = (max(xs) + min(xs)) / 2 - L / 2; z0 = (max(zs) + min(zs)) / 2 - L / 2
    # alturas en los vértices (bilineal)
    gi = (x0 + np.arange(256) * cell) / (sc * FT); gj = (z0 + np.arange(256) * cell) / (sc * FT)
    def samp(ix, iz):
        ix = np.clip(ix, 0, n - 1.001); iz = np.clip(iz, 0, n - 1.001); a = np.floor(ix).astype(int); c = np.floor(iz).astype(int); u = ix - a; w = iz - c
        return (H[c, a] * (1 - u) + H[c, a + 1] * u) * (1 - w) + (H[c + 1, a] * (1 - u) + H[c + 1, a + 1] * u) * w
    IX, IZ = np.meshgrid(gi, gj); hm = samp(IX, IZ)   # [z][x]
    hu = hm / 0.25; hu = hu - hu.min() + 8
    assert hu.max() < 1000, hu.max()
    q = np.round(hu * 64).astype('<u2')
    co = zlib.compressobj(9, zlib.DEFLATED, -15); hz = co.compress(q.tobytes()) + co.flush()
    road = [[round((p[0] - x0) / cell, 2), round((p[1] - z0) / cell, 2)] for p in pts]
    # suelo: la textura de la pista vista desde arriba
    W = extra.get('img', 2048); tiles = m['tiles']; tex = {}
    img = np.zeros((W, W, 3), np.uint8)
    PX = x0 + (np.arange(W) + 0.5) / W * (L + cell) - cell / 2; PZ = z0 + (np.arange(W) + 0.5) / W * (L + cell) - cell / 2
    SX = PX / (sc * FT); SZ = PZ / (sc * FT)
    # mosaico por baldosas
    TS = None
    for x, z, s, t in tiles:
        if t not in tex: sz = m['tex'][t]; tex[t] = np.frombuffer(open('conv/%s/tex%d.rgba' % (b, t), 'rb').read(), np.uint8).reshape(sz, sz, 4)[:, :, :3]
    tmap = {}
    for x, z, s, t in tiles: tmap[(x, z)] = (s, t)
    TSZ = tiles[0][2]
    cx = np.floor(SX / TSZ).astype(int); cz = np.floor(SZ / TSZ).astype(int)
    for j in range(W):
        for kx in np.unique(cx):
            sel = cx == kx; key = (int(kx) * TSZ, int(cz[j]) * TSZ)
            if key not in tmap: continue
            s, t = tmap[key]; T = tex[t]; ts = T.shape[0]
            u = ((SX[sel] - key[0]) / s * ts).astype(int).clip(0, ts - 1); v = int(((SZ[j] - key[1]) / s * ts)); v = min(max(v, 0), ts - 1)
            img[j, sel] = T[v, u]
    # alrededores (solo para ver): todo el terreno de la pista, a menos resolución
    NO = 160; Lf = (n - 1) * sc * FT; go = np.arange(NO) / (NO - 1) * (n - 1)
    OX, OZ = np.meshgrid(go, go); ho = samp(OX, OZ)
    huo = ho / 0.25 - (hm / 0.25).min() + 8
    qo = np.clip(np.round(huo * 16), -32000, 32000).astype('<i2'); co2 = zlib.compressobj(9, zlib.DEFLATED, -15); hoz = co2.compress(qo.tobytes()) + co2.flush()
    WO = 1024; imo = np.zeros((WO, WO, 3), np.uint8); so = (np.arange(WO) + 0.5) / WO * (n - 1)
    ocx = np.floor(so / TSZ).astype(int)
    for j in range(WO):
        czj = int(so[j] // TSZ)
        for kx in np.unique(ocx):
            sel = ocx == kx; key = (int(kx) * TSZ, czj * TSZ)
            if key not in tmap: continue
            s_, t_ = tmap[key]; Tt = tex[t_]; ts = Tt.shape[0]
            u = ((so[sel] - key[0]) / s_ * ts).astype(int).clip(0, ts - 1); v = min(max(int((so[j] - key[1]) / s_ * ts), 0), ts - 1)
            imo[j, sel] = Tt[v, u]
    outer = {'n': NO, 'x': round(-x0 / cell, 3), 'z': round(-z0 / cell, 3), 'L': round(Lf / cell, 3), 'hz': base64.b64encode(hoz).decode()}
    os.makedirs(out_img_dir, exist_ok=True)
    Image.fromarray(imo).save(os.path.join(out_img_dir, tid + '_o.jpg'), quality=70, optimize=True)
    Image.fromarray(img).save(os.path.join(out_img_dir, tid + '.jpg'), quality=extra.get('q', 80), optimize=True)
    T = {'v': 1, 'brr': 'track', 'id': tid, 'name': name, 'author': extra.get('author', ''), 'pid': 'brr', 'base': base, 'w': extra.get('w', 12), 'cellK': round(cell / 8, 5), 'mx': 1, 'kind': 'mx',
         'road': road, 'hfz': base64.b64encode(hz).decode(), 'ground': 'mx/' + tid + '.jpg', 'outer': outer, 'objs': [], 'laps': extra.get('laps', 3), 'nitros': 0, 'surf': extra.get('surf', 'tierra'), 'rev': 1}
    for k in ('hora', 'clima', 'desc', 'placeName'):
        if k in extra: T[k] = extra[k]
    out_js_list.append(T)
    print(b, tid, 'L=%.0fm cell=%.2fm h=%.1f..%.1f m pts=%d' % (L, cell, hm.min(), hm.max(), len(road)), 'hz=%dKB' % (len(T['hfz']) // 1024))
    return T
if __name__ == '__main__':
    TR = [('10lapper', 'brrmx-10lapper', '10 Lapper', 'DIRT2', {'author': 'TDM Destroyer_X'}),
          ('2001denver', 'brrmx-denver', 'Denver Arena-X', 'DIRT2', {'author': 'tk_xero'}),
          ('ARunThroughTheWoods', 'brrmx-woods', 'A Run Through The Woods', 'DIRT2', {'author': 'MxPro318'}),
          ('ArcticRide', 'brrmx-arctic', 'Arctic Ride', 'SNOW1', {'author': 'hkr thuxter', 'surf': 'nieve'}),
          ('Arizona-Acres', 'brrmx-arizona', 'Arizona Acres', 'RUF2', {'author': 'Rocket Creations'}),
          ('HDS_CarpalTunnelSX', 'brrmx-carpal', 'Carpal Tunnel SX', 'DIRT2', {'author': 'VRT MCMnut'}),
          ('Severed2', 'brrmx-severed', 'Severed 2', 'DIRT2', {'hora': 'noche'}),
          ('suixycle', 'brrmx-suixycle', 'SuiXycle', 'DIRT2', {'author': 'mudfugga'})]
    if len(sys.argv) > 1: TR = [t for t in TR if t[0] in sys.argv[1:]]
    out = []
    for b, tid, nm, base, ex in TR: build(b, tid, nm, base, out, '/home/claude/mx/out/mx', ex)
    json.dump(out, open('/home/claude/mx/out/tracks.json', 'w'))
