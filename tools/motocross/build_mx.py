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
import random, re, zlib as _z
MAPS = {}
def seg_dist(px, pz, pts):
    if pts and isinstance(pts[0], list) and pts[0] and isinstance(pts[0][0], tuple): return min(seg_dist(px, pz, q) for q in pts)   # varias rutas (baja)
    best = 1e9
    for i in range(len(pts)):
        ax, az = pts[i]; bx, bz = pts[(i + 1) % len(pts)]; dx, dz = bx - ax, bz - az; l2 = dx * dx + dz * dz or 1
        t = max(0, min(1, ((px - ax) * dx + (pz - az) * dz) / l2)); d = math.hypot(px - ax - dx * t, pz - az - dz * t)
        if d < best: best = d
    return best
def scn_models(b):
    f = [x for x in os.listdir('conv/' + b) if x.lower().endswith('.scn')][0]; txt = open('conv/%s/%s' % (b, f), encoding='latin1').read()
    out = []; stadium = '[Stadium]' in txt
    for blk in re.split(r'\n\[', txt):
        if not blk.startswith('Model'): continue
        kv = dict(l.split('=', 1) for l in blk.splitlines() if '=' in l)
        if 'SLT' not in kv or 'Position' not in kv: continue
        P = [float(v) for v in kv['Position'].split(',')]; L = [float(v) for v in kv.get('LookVector', '0,0,1').split(',')]
        out.append((os.path.basename(kv['SLT'].replace('\\', '/')).lower(), P, L))
    return out, stadium
def obj_name(slt):
    h = _z.crc32(slt.encode()) % 3
    if 'triplebale' in slt: return 'PACA3'
    if 'tdbale' in slt or 'hchay' in slt: return 'PACA'
    if re.search(r'hb\.sl[bt]$', slt): return 'HB'
    if 'billboard' in slt or re.match(r'fox0\d', slt): return ['CARTEL_R', 'CARTEL_A', 'CARTEL_N'][h]
    if 'splitrail' in slt and 'post' not in slt: return 'VALLA_M'
    if 'lightpole' in slt or 'street-light' in slt: return 'FOCO'
    if 'fence' in slt: return 'VALLA_M'
    if 'shack' in slt or 'watertank' in slt or 'ruins' in slt: return 'CABANA'
    if 'grandstand' in slt or 'bleechers' in slt or 'stands1' in slt: return 'GRADA'
    if 'tdrock' in slt or re.match(r'rock', slt): return 'ROCA'
    if 'tirestack' in slt or 'kx_tire' in slt: return 'PILAN'
    if 'tent' in slt: return 'CARPA'
    if 'toilet' in slt: return 'WC'
    if 'cabin' in slt or 'rangerstation' in slt: return 'CABANA'
    return None
def tree_kind(name, base):
    n = name.lower()
    if 'saguaro' in n: return 'CACTUS'
    if 'palm' in n: return 'PALMERA'
    if 'tumbl' in n or 'grass' in n: return None
    if 'shrub' in n: return 'seco'
    snow = n.startswith('snow')
    if 'pine' in n or 'cypress' in n: return 'nieve' if snow else 'pino'
    if 'mesquite' in n or 'ocotillo' in n: return 'seco'
    if snow: return 'seco'
    return 'hoja'
NT = {'pino': 21, 'nieve': 21, 'hoja': 20, 'otono': 8, 'amarillo': 3, 'seco': 12}
def tree_obj(kind, x, z, hm, rnd):
    if kind in ('CACTUS', 'PALMERA'):
        return {'n': kind, 'x': x, 'z': z, 'r': rnd.randrange(360), **({'k': round(max(2, min(9, hm)), 2)} if kind == 'CACTUS' else {})}
    if kind == 'hoja' and rnd.random() < 0.18: kind = rnd.choice(['otono', 'amarillo'])
    return {'n': 'MXT_%s%d' % ({'pino': 'PI', 'nieve': 'NI', 'hoja': 'HO', 'otono': 'OT', 'amarillo': 'AM', 'seco': 'SE'}[kind], rnd.randrange(NT[kind])), 'x': x, 'z': z, 'r': rnd.randrange(360), 'k': round(max(3, min(22, hm)), 2)}
def place_objs(b, base, pts, x0, z0, cell, n, sc, extra, hat=None, gcol=None):
    rnd = random.Random(_z.crc32(b.encode())); objs = []; half = extra.get('w', 12) / 2
    inside = lambda mx, mz: 3 * cell < mx - x0 < 252 * cell and 3 * cell < mz - z0 < 252 * cell
    ox = lambda mx: round((mx - x0) / 8, 3); oz = lambda mz: round((mz - z0) / 8, 3)
    models, stadium = scn_models(b); cnt = {}
    floor = 0
    if stadium and hat:
        hs = sorted(hat(x0 + i * cell * 8, z0 + j * cell * 8) for i in range(32) for j in range(32)); floor = hs[len(hs) // 8]
    for slt, P, L in models:
        nm = obj_name(slt)
        if not nm: continue
        if nm == 'HB': nm = rnd.choice(['PACA_R', 'PACA_A', 'PACA_M', 'PACA', 'PACA'])
        mx, mz = P[0] * FT, P[2] * FT
        if not inside(mx, mz): continue
        dd = seg_dist(mx, mz, pts)
        if dd < (2.5 if nm.startswith('PACA') or nm in ('PILAN', 'VALLA_M', 'FOCO') else half + 3): continue   # nada en medio del trazado (carteles, focos, carpas… fuera; las balas, no encima de la línea)
        a = math.degrees(math.atan2(-L[0], L[2]))
        if nm.startswith('PACA'): a += 90   # las balas del original van a lo largo de la pista
        objs.append({'n': nm, 'x': ox(mx), 'z': oz(mz), 'r': round(a, 1)}); cnt[nm] = cnt.get(nm, 0) + 1
    # gradas alrededor de los estadios (mirando hacia la pista)
    if stadium:
        L = 255 * cell; c0 = (x0 + L / 2, z0 + L / 2)
        for side in range(4):
            for t in np.arange(20, L - 20, 31):
                d = 6.5
                mx, mz, a = [(x0 + t, z0 + d, 180), (x0 + L - d, z0 + t, 90), (x0 + t, z0 + L - d, 0), (x0 + d, z0 + t, 270)][side]
                if seg_dist(mx, mz, pts) < half + 14: continue
                if hat and any(hat(mx + u, mz + v) > floor + 0.35 for u in (-16, -8, 0, 8, 16) for v in (-8, 0, 8)): continue   # ni encima de la pista
                objs.append({'n': 'GRADA', 'x': ox(mx), 'z': oz(mz), 'r': a}); cnt['GRADA'] = cnt.get('GRADA', 0) + 1
    # árboles: los del ecosistema de la pista (.esb), donde estaban; y de fondo, alrededor
    trees = []
    ef = 'conv/%s/esb.lines' % b
    if os.path.exists(ef):
        sp = {}; O = []
        for l in open(ef):
            q = l.split()
            if q[0] == 'P': sp[int(q[1])] = q[2]
            elif q[0] == 'O': O.append((int(q[1]), int(q[2]), int(q[4]), float(q[5])))
        span = (n - 1) * sc
        for s_, ux, uz, h in O:
            k = tree_kind(sp.get(s_, ''), base)
            if not k: continue
            mx, mz = ux * span / 65536 * FT, uz * span / 65536 * FT
            if inside(mx, mz): trees.append((k, mx, mz, h * FT))
    rnd.shuffle(trees); keep = []
    # el color de la tierra de la pista (sobre la línea del recorrido): ningún árbol encima de un suelo de ese color cerca del recorrido
    dirt = None
    if gcol:
        PL = pts if not (pts and isinstance(pts[0], list)) else [p for q in pts for p in q]
        C = np.array([gcol(p[0], p[1]) for p in PL for _ in [0]], float); dirt = np.median(C, 0)
    def on_dirt(mx, mz):
        if dirt is None: return False
        c = np.array(gcol(mx, mz), float); return np.abs(c - dirt).sum() < 70 and seg_dist(mx, mz, pts) < 45
    for k, mx, mz, hm in trees:
        if len(keep) >= extra.get('trees', 700): break
        if seg_dist(mx, mz, pts) < half + 4: continue
        if on_dirt(mx, mz): continue
        keep.append(tree_obj(k, ox(mx), oz(mz), hm, rnd))
    # de fondo: por el borde de la zona de carrera
    env = re.sub(r'\d', '', base); bg = {'DIRT': ['pino', 'hoja', 'hoja'], 'SNOW': ['nieve'], 'RUF': ['seco', 'CACTUS', 'seco']}.get(env, ['hoja'])
    L = 255 * cell; want = 0 if stadium else extra.get('bgtrees', 260 if len(keep) < 150 else 80); tries = 0; nb = 0
    while nb < want and tries < want * 40:
        tries += 1; e = rnd.random() * (14 if stadium else 30)
        t = rnd.random() * (L - 8) + 4; side = rnd.randrange(4)
        mx, mz = [(x0 + t, z0 + 4 + e), (x0 + L - 4 - e, z0 + t), (x0 + t, z0 + L - 4 - e), (x0 + 4 + e, z0 + t)][side]
        if seg_dist(mx, mz, pts) < half + 10: continue
        if stadium and 4 + e < 13: continue   # detrás de las gradas
        if on_dirt(mx, mz): continue
        keep.append(tree_obj(rnd.choice(bg), ox(mx), oz(mz), rnd.uniform(6, 14), rnd)); nb += 1
    objs += keep
    print('   objetos', cnt, 'árboles', len(keep))
    return objs
def build(b, tid, name, base, out_js_list, out_img_dir, extra):
    m = json.load(open('conv/%s/trn.json' % b)); n = m['size']; sc = m['scale']
    H = np.fromfile('conv/%s/heights.f32' % b, dtype=np.float32).reshape(n, n) * sc * FT   # metros; fila = z
    routes = None
    if extra.get('baja'):   # baja: rutas de waypoints (puntos de control), sin trazado; empieza en el primero mirando hacia donde dice
        routes = []
        for w in sorted(f for f in os.listdir('conv/' + b) if f.lower().endswith('.wpt')):
            t = open('conv/%s/%s' % (b, w), encoding='latin1').read(); g = lambda k: [float(v) for v in re.findall(r'Point\d+%s=([-\d.]+)' % k, t)]
            X, Z, LX, LZ = g('X'), g('Z'), g('LookX'), g('LookZ')
            if len(X) < 3: continue
            routes.append({'pts': [(x * FT, z * FT) for x, z in zip(X, Z)], 'look': (LX[0], LZ[0]), 'file': w})
        pts = [p for r in routes for p in r['pts']]; st = None
    else:
        nodes, st = course(b); pts = loop_of(nodes)
    # empieza en la línea de salida (si la hay), en el sentido de la marcha
    if st:
        v = [list(map(float, re.findall(r'-?[\d.]+(?:e-?\d+)?', g))) for g in re.findall(r'\[([^\]]+)\]', st)]
        sp = (v[0][0] * FT, v[0][2] * FT); k = min(range(len(pts)), key=lambda i: math.hypot(pts[i][0] - sp[0], pts[i][1] - sp[1])); pts = pts[k:] + pts[:k]
    if extra.get('reverse'): pts = [pts[0]] + pts[1:][::-1]   # en el sentido contrario al del archivo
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
    def gcol(mx, mz):
        i = int((mx - x0 + cell / 2) / (L + cell) * W); j = int((mz - z0 + cell / 2) / (L + cell) * W)
        return img[min(max(j, 0), W - 1), min(max(i, 0), W - 1)] if True else None
    MAPS[tid] = {'hf': base64.b64encode(hz).decode(), 'ho': outer.pop('hz')}
    if routes:
        objs = place_objs(b, base, [r['pts'] for r in routes], x0, z0, cell, n, sc, extra, None, gcol)
        for k, r in enumerate(routes):
            P = r['pts']; lk = (P[1][0] - P[0][0], P[1][1] - P[0][1]); ll = math.hypot(*lk) or 1; d = (lk[0] / ll, lk[1] / ll)   # mirando hacia el siguiente waypoint
            pre = (P[0][0] - d[0] * 30, P[0][1] - d[1] * 30)   # un punto detrás de la salida: la parrilla mira hacia el primer tramo
            road = [[round((p[0] - x0) / cell, 2), round((p[1] - z0) / cell, 2)] for p in P + [pre]]
            T = {'v': 1, 'brr': 'track', 'id': '%s-r%d' % (tid, k + 1), 'map': tid, 'name': '%s · %s' % (name, extra['rnames'][k]) if k < len(extra.get('rnames', [])) else '%s · ruta %d' % (name, k + 1), 'author': extra.get('author', ''), 'pid': 'brr', 'base': base, 'w': extra.get('w', 30), 'cellK': round(cell / 8, 5), 'mx': 1, 'baja': 1, 'kind': 'mx',
                 'road': road, 'ground': 'mx/' + tid + '.jpg', 'outer': outer, 'objs': objs, 'laps': 1, 'nitros': 0, 'surf': extra.get('surf', 'tierra'), 'rev': 1}
            for kk in ('hora', 'clima', 'desc', 'placeName'):
                if kk in extra: T[kk] = extra[kk]
            out_js_list.append(T)
        print(b, tid, 'baja L=%.0fm cell=%.2fm h=%.1f..%.1f m rutas=%d' % (L, cell, hm.min(), hm.max(), len(routes)))
        return
    hat = lambda mx, mz: float(samp(np.array(mx / (sc * FT)), np.array(mz / (sc * FT))))
    objs = place_objs(b, base, pts, x0, z0, cell, n, sc, extra, hat, gcol)
    T = {'v': 1, 'brr': 'track', 'id': tid, 'map': tid, 'name': name, 'author': extra.get('author', ''), 'pid': 'brr', 'base': base, 'w': extra.get('w', 12), 'cellK': round(cell / 8, 5), 'mx': 1, 'kind': 'mx',
         'road': road, 'ground': 'mx/' + tid + '.jpg', 'outer': outer, 'objs': objs, 'laps': extra.get('laps', 3), 'nitros': 0, 'surf': extra.get('surf', 'tierra'), 'rev': 1}
    for k in ('hora', 'clima', 'desc', 'placeName'):
        if k in extra: T[k] = extra[k]
    out_js_list.append(T)
    print(b, tid, 'L=%.0fm cell=%.2fm h=%.1f..%.1f m pts=%d' % (L, cell, hm.min(), hm.max(), len(road)))
    return T
if __name__ == '__main__':
    TR = [('10lapper', 'brrmx-10lapper', '10 Lapper', 'DIRT2', {'author': 'TDM Destroyer_X', 'reverse': 1}),
          ('2001denver', 'brrmx-denver', 'Denver Arena-X', 'DIRT2', {'author': 'tk_xero'}),
          ('ARunThroughTheWoods', 'brrmx-woods', 'A Run Through The Woods', 'DIRT2', {'author': 'MxPro318', 'w': 24}),
          ('ArcticRide', 'brrmx-arctic', 'Arctic Ride', 'SNOW1', {'author': 'hkr thuxter', 'surf': 'nieve', 'w': 18}),
          ('Arizona-Acres', 'brrmx-arizona', 'Arizona Acres', 'RUF2', {'author': 'Rocket Creations', 'w': 20}),
          ('HDS_CarpalTunnelSX', 'brrmx-carpal', 'Carpal Tunnel SX', 'DIRT2', {'author': 'VRT MCMnut', 'reverse': 1}),
          ('Severed2', 'brrmx-severed', 'Severed 2', 'DIRT2', {'hora': 'noche', 'reverse': 1}),
          ('suixycle', 'brrmx-suixycle', 'SuiXycle', 'DIRT2', {'author': 'mudfugga'})]
    TR += [('beachbums', 'brrbaja-beachbums', 'Beach Bums', 'RUF2', {'baja': 1, 'margin': 140, 'trees': 500, 'bgtrees': 120}),
           ('idb', 'brrbaja-bioco', 'Isla de Bioco', 'DIRT2', {'baja': 1, 'margin': 140, 'trees': 600, 'bgtrees': 120}),
           ('redcanyon', 'brrbaja-redcanyon', 'Red Canyon', 'RUF2', {'rnames': ['Hop, Skip & Jump', 'Desert Fire', 'River Runs Red', 'Mud Skipper', 'Leap of Faith', 'Road Runner Chase'], 'baja': 1, 'margin': 160, 'trees': 600, 'bgtrees': 80}),
           ('turtlerock', 'brrbaja-turtlerock', 'Turtle Rock', 'RUF2', {'rnames': ['Hillbilly Stomp', 'Billy Goat', 'Hump the Turtle', 'Sidehill!!!', 'Turtle Swirl', 'Trail of Drunken Tortoise'], 'baja': 1, 'margin': 160, 'trees': 600, 'bgtrees': 80}),
           ('wrek', 'brrbaja-wrek', 'Wrek', 'DIRT2', {'baja': 1, 'margin': 140, 'trees': 600, 'bgtrees': 100}),
           ('msc', 'brrbaja-moonshine', 'Moonshine', 'RUF2', {'baja': 1, 'margin': 140, 'trees': 600, 'bgtrees': 80}),
           ('mesabaja', 'brrbaja-mesa', 'Mesa Baja', 'RUF2', {'baja': 1, 'margin': 140, 'trees': 600, 'bgtrees': 80}),
           ('BAJA01', 'brrbaja-beaver', 'Beaver County', 'DIRT2', {'baja': 1, 'margin': 140, 'trees': 600, 'bgtrees': 100, 'orig': 1}),
           ('BAJA02', 'brrbaja-cochabamba', 'Cochabamba', 'RUF2', {'baja': 1, 'margin': 140, 'trees': 600, 'bgtrees': 100, 'orig': 1}),
           ('BAJA04', 'brrbaja-mogollon', 'Mogollon Rim', 'DIRT2', {'baja': 1, 'margin': 140, 'trees': 600, 'bgtrees': 100, 'orig': 1})]
    if len(sys.argv) > 1: TR = [t for t in TR if t[0] in sys.argv[1:]]
    out = []
    for b, tid, nm, base, ex in TR: build(b, tid, nm, base, out, '/home/claude/mx/out/mx', ex)
    json.dump(out, open('/home/claude/mx/out/tracks.json', 'w')); json.dump(MAPS, open('/home/claude/mx/out/maps.json', 'w'))
    json.dump({t[1]: t[4].get('orig', 0) for t in TR}, open('/home/claude/mx/out/orig.json', 'w'))
