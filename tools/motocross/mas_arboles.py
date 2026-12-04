# Mapas de baja: más vegetación. Parte de los objetos que trae cada mapa (versión de git HEAD o la indicada) y añade
# arboledas (o cactus y matorral en los desiertos) por todo el mapa, lejos de todas las rutas y sin taparlas.
# Uso: python3 tools/motocross/mas_arboles.py [commit de partida]   (reescribe juego/mx/brrbaja-*.js)
import json, re, io, base64, random, zlib, subprocess, numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
G = 'juego'
import sys; BASE = sys.argv[1] if len(sys.argv) > 1 else 'c211dc6^'   # versión de los mapas sin la vegetación añadida
NT = {'PI': 21, 'HO': 20, 'OT': 8, 'AM': 3, 'SE': 12}
# mapa: (árboles a añadir, mezcla de especies [(clave, peso)], cactus a añadir)
PLAN = {'brrbaja-turtlerock': (500, [('SE', 1)], 1300), 'brrbaja-moonshine': (500, [('SE', 1)], 1200), 'brrbaja-mesa': (500, [('SE', 1)], 1300),
        'brrbaja-beaver': (3300, [('PI', 3), ('HO', 2), ('OT', 1)], 0), 'brrbaja-cochabamba': (3000, [('HO', 2), ('SE', 2), ('AM', 1)], 0),
        'brrbaja-mogollon': (3300, [('PI', 3), ('HO', 2), ('AM', 1)], 0), 'brrbaja-wrek': (3000, [('PI', 3), ('HO', 2)], 0),
        'brrbaja-beachbums': (0, [('SE', 1)], 0), 'brrbaja-bioco': (0, [('HO', 1)], 0), 'brrbaja-redcanyon': (0, [('SE', 1)], 0)}
ROCKS = (260, 450)   # piedras grandes (chocan) y chinas pequeñas (no chocan), en todos los mapas
data = open(G + '/js/mx_data.js', encoding='utf-8').read()
def tracks(mid):
    out = []
    for m in re.finditer(r'\{"v":1,"brr":"track","id":"%s-r\d+"' % mid, data):
        t, _ = json.JSONDecoder().raw_decode(data[m.start():]); out.append(t)
    return out
def seg_dist(P, R):   # distancia mínima de los puntos P (N,2) a la polilínea R (M,2)
    d = np.full(len(P), 1e9)
    for a, b in zip(R[:-1], R[1:]):
        ab = b - a; l2 = ab @ ab or 1; t = np.clip(((P - a) @ ab) / l2, 0, 1); q = a + t[:, None] * ab; d = np.minimum(d, np.hypot(*(P - q).T))
    return d
for mid, (ntree, mix, ncac) in PLAN.items():
    f = G + '/mx/' + mid + '.js'
    src = subprocess.run(['git', 'show', BASE + ':juego/mx/' + mid + '.js'], capture_output=True, text=True).stdout or open(f).read()
    O = json.loads(re.search(r'BRR\.MX_OBJS\["[^"]+"\]=(\[.*?\]);', src).group(1))
    T = tracks(mid); k = T[0]['cellK']; half = T[0].get('w', 30) / 2 / 8   # unidades de objeto: 8 m
    routes = [np.array(t['road']) * k for t in T]; L = 255 * k
    img = re.search(r'BRR\.MX_IMG\["%s"\]="data:image/jpeg;base64,([^"]+)"' % mid, src).group(1)
    im = Image.open(io.BytesIO(base64.b64decode(img))).convert('RGB'); im.thumbnail((1024, 1024)); A = np.asarray(im).astype(float); H, W = A.shape[:2]
    col = lambda P: A[np.clip((P[:, 1] / (256 * k) * H).astype(int), 0, H - 1), np.clip((P[:, 0] / (256 * k) * W).astype(int), 0, W - 1)]
    RP = np.vstack([np.c_[np.interp(np.linspace(0, len(r) - 1, len(r) * 8), np.arange(len(r)), r[:, 0]), np.interp(np.linspace(0, len(r) - 1, len(r) * 8), np.arange(len(r)), r[:, 1])] for r in routes])
    dirt = np.median(col(RP), 0)   # color de la tierra de las pistas
    rnd = random.Random(zlib.crc32(mid.encode())); rng = np.random.default_rng(zlib.crc32(mid.encode()))
    # densidad por manchas (arboledas): ruido suave
    nz = rng.random((12, 12)); dens = lambda P: np.array([nz[min(11, int(y / L * 12)), min(11, int(x / L * 12))] for x, y in P])
    old = np.array([[o['x'], o['z']] for o in O]) if O else np.zeros((0, 2))
    def place(n, minsep, thr):
        out = []; tries = 0
        while len(out) < n and tries < 40:
            tries += 1; P = rng.uniform(3 * k, 252 * k, (n * 3, 2)); P = P[dens(P) > thr]
            d = np.min([seg_dist(P, r) for r in routes], axis=0); P = P[d > half + 0.9]; d = np.min([seg_dist(P, r) for r in routes], axis=0)
            c = col(P); keep_ = ~((np.abs(c - dirt).sum(1) < 60) & (d < 6)); keep_ &= (d < 22) | (rng.random(len(P)) < 0.3); P = P[keep_]   # tampoco sobre caminos de tierra junto a las rutas; más cerca de las rutas, donde se ven
            for p in P:
                if len(out) >= n: break
                ref = np.vstack([old] + ([np.array(out)] if out else []))
                if len(ref) and np.hypot(*(ref - p).T).min() < minsep: continue
                out.append(p)
        return out
    add = []
    for p in place(ntree, 0.45, 0.25):
        sp = rnd.choices([m for m, _ in mix], [w for _, w in mix])[0]
        add.append({'n': 'MXT_%s%d' % (sp, rnd.randrange(NT[sp])), 'x': round(float(p[0]), 3), 'z': round(float(p[1]), 3), 'r': rnd.randrange(360), 'k': round(rnd.uniform(5, 15) if sp != 'SE' else rnd.uniform(3, 9), 2)})
    old = np.vstack([old, np.array([[o['x'], o['z']] for o in add])]) if add else old
    for p in place(ncac, 0.3, 0.1):
        add.append({'n': 'CACTUS', 'x': round(float(p[0]), 3), 'z': round(float(p[1]), 3), 'r': rnd.randrange(360), 'k': round(rnd.uniform(2.5, 8.5), 2)})
    pal = 'R' if T[0]['base'].startswith('RUF') else 'G'; old = np.vstack([old, np.array([[o['x'], o['z']] for o in add])]) if add else old
    def place2(n, minsep, dmin):   # sin manchas: repartidas por todo el mapa
        out = []; P = rng.uniform(3 * k, 252 * k, (n * 6, 2)); d = np.min([seg_dist(P, r) for r in routes], axis=0); P = P[d > half + dmin]
        for p in P:
            if len(out) >= n: break
            ref = np.vstack([old] + ([np.array(out)] if out else []))
            if len(ref) and np.hypot(*(ref - p).T).min() < minsep: continue
            out.append(p)
        return out
    for p in place2(ROCKS[0], 0.6, 1.2):   # grandes: de 1 a 6 m (la aguja, más alta)
        add.append({'n': 'PIEDRA_%s%d' % (pal, rnd.randrange(4)), 'x': round(float(p[0]), 3), 'z': round(float(p[1]), 3), 'r': rnd.randrange(360), 'k': round(rnd.choice([rnd.uniform(0.8, 1.6), rnd.uniform(1.6, 3), rnd.uniform(3, 5)]), 2)})
    old = np.vstack([old, np.array([[o['x'], o['z']] for o in add])]) if add else old
    for p in place2(ROCKS[1], 0.25, 0.25):   # chinas: de 20 a 60 cm, también cerca de las rutas (no chocan)
        add.append({'n': 'PIEDRAS_' + pal, 'x': round(float(p[0]), 3), 'z': round(float(p[1]), 3), 'r': rnd.randrange(360), 'k': round(rnd.uniform(0.2, 0.6), 2)})
    O2 = O + add
    s = open(f).read(); s = re.sub(r'(BRR\.MX_OBJS\["[^"]+"\]=)\[.*?\];', lambda m: m.group(1) + json.dumps(O2, separators=(',', ':')) + ';', s, count=1)
    open(f, 'w').write(s); print(mid, len(O), '->', len(O2))
