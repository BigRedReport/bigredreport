# Genera los circuitos del modo drift: juego/js/drift_data.js y juego/mx/<mapa>.js (alturas, suelo pintado, alrededores y objetos).
# Terreno, pintura y decoración propios. Uso: python3 tools/drift/build_drift.py [rr|km|dt]   (portadas en tools/drift/portadas/<id>.jpg)
import json, sys, os, base64, zlib, io, math, random, numpy as np
from scipy import ndimage as ni
from scipy.spatial import cKDTree
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__)); G = H + '/../../juego'; N = 256; IM = 2048
REC = json.load(open(H + '/recorridos.json'))
g1 = lambda v, q: ni.gaussian_filter1d(v, q, mode='wrap')
def noise(n, c, seed, oct=4):
    r = np.random.default_rng(seed); o = np.zeros((n, n)); a = 1; t = 0
    for k in range(oct):
        m = max(2, int(c * 2 ** k)); q = r.random((m + 3, m + 3)); y, x = np.mgrid[0:n, 0:n] * (m / n) + 1; o += a * ni.map_coordinates(q, [y, x], order=3); t += a; a *= .5
    return o / t
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
class Map:
    def __init__(s, id, P, Z, cell, w, seed):
        s.id, s.c, s.w, s.seed = id, cell, w, seed; s.rnd = random.Random(seed); s.objs = []
        P = np.array(P, float); L = N * cell; s.o = (P.min(0) + P.max(0)) / 2 - L / 2; P = P - s.o; s.L = L; s.road = P
        q = np.r_[P[-1:], P, P[:2]]; o = []; zz = []; Z = np.array(Z, float)   # la misma curva (Catmull-Rom) que usa el juego
        for i in range(len(P)):
            a, b, c, d = q[i:i + 4]; m = max(2, math.ceil(np.hypot(*(c - b)))); t = np.arange(m)[:, None] / m
            o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (-a + 3 * b - 3 * c + d) * t ** 3)); zz.append(Z[i] + (Z[(i + 1) % len(P)] - Z[i]) * t[:, 0])
        C = np.concatenate(o); Z = np.concatenate(zz); d = np.hypot(*(np.roll(C, -1, 0) - C).T); S = np.r_[0, np.cumsum(d)]; n = int(S[-1]); u = np.linspace(0, S[-1], n, endpoint=False)
        ip = lambda v: np.interp(u, S, np.r_[v, v[:1]]); s.C = np.stack([ip(C[:, 0]), ip(C[:, 1])], 1); s.Z = g1(ip(Z), 12); s.n = n
        t = np.roll(s.C, -2, 0) - np.roll(s.C, 2, 0); s.T = t / np.hypot(*t.T)[:, None]; s.R = np.stack([s.T[:, 1], -s.T[:, 0]], 1)   # R: derecha
        th = np.unwrap(np.arctan2(s.T[:, 1], s.T[:, 0])); th = np.r_[th, th[:1] + 2 * np.pi * round((th[-1] - th[0]) / 2 / np.pi)]; s.k = g1(np.diff(th), 5)   # curvatura (+ izquierda)
        s.tree = cKDTree(s.C); y, x = np.mgrid[0:N, 0:N]; s.D, s.I = s.tree.query(np.stack([x, y], -1).reshape(-1, 2) * cell); s.D, s.I = s.D.reshape(N, N), s.I.reshape(N, N)
        y, x = np.mgrid[0:IM, 0:IM]; s.px = L / IM; d, i = s.tree.query(np.stack([x, y], -1).reshape(-1, 2) * s.px - cell / 2, workers=2); s.Di = d.reshape(IM, IM).astype(np.float32); s.Ii = i.reshape(IM, IM)
        print(id, 'largo', n, 'cota', s.Z.min().round(1), s.Z.max().round(1), 'pend', np.abs(np.gradient(s.Z)).max().round(3), 'radio min', round(1 / np.abs(s.k).max(), 1))
    def lift(s, A): y, x = np.mgrid[0:IM, 0:IM] * (s.px / s.c) - .5; return ni.map_coordinates(A.astype(np.float32), [y, x], order=1, mode='nearest')
    def flat(s, A, r0, r1): w = 1 - ss(r0, r1, s.D); return A * (1 - w) + s.Z[s.I] * w
    def h(s, p): x, y = np.clip(np.array(p) / s.c, 0, N - 1.01); return float(ni.map_coordinates(s.A, [[y], [x]], order=1)[0])
    def dist(s, p): return float(s.tree.query(p)[0])
    def put(s, n, p, f=None, k=None, y=None, r=None):   # f: hacia dónde mira (vector); si no, giro al azar
        if not (3 < p[0] < s.L - 6 and 3 < p[1] < s.L - 6): return
        a = r if r is not None else math.degrees(math.atan2(-f[0], -f[1])) if f is not None else s.rnd.uniform(0, 360)
        o = {'n': n, 'x': round(float(p[0]) / 8, 3), 'z': round(float(p[1]) / 8, 3), 'r': round(a, 1)}
        if k: o['k'] = round(k, 2)
        if y: o['y'] = round(y, 2)
        s.objs.append(o)
    def side(s, i, o): i = int(i) % s.n; return s.C[i] + s.R[i] * o
    def line(s, names, off, step, on, gap=.7):   # objetos seguidos en paralelo a la pista; on(i): si se pone ahí
        c = s.C + s.R * off; d = np.hypot(*(np.roll(c, -1, 0) - c).T); S = np.r_[0, np.cumsum(d)]; m = int(S[-1] / step); j = 0
        for q in range(m):
            a = np.interp([q * step, (q + 1) * step], S, np.arange(s.n + 1)); i = int(a.mean()) % s.n
            if not on(i): continue
            A = c[int(a[0]) % s.n]; B = c[int(a[1]) % s.n]; p = (A + B) / 2
            if s.dist(p) < abs(off) - gap: continue
            t = B - A; l = np.hypot(*t)
            if l < step * .4: continue
            nrm = np.array([t[1], -t[0]]) / l * (-1 if off > 0 else 1); nm = names[j % len(names)] if isinstance(names, list) else names; j += 1; s.put(nm, p, nrm)
    def curves(s, th, mn=8):   # tramos de curva: (inicio, fin, centro, signo)
        on = np.abs(s.k) > th; o = []; st = int(np.argmin(on)); i = 0
        while i < s.n:
            a = (st + i) % s.n
            if on[a]:
                e = i
                while e < s.n and on[(st + e) % s.n] and np.sign(s.k[(st + e) % s.n]) == np.sign(s.k[a]): e += 1
                if e - i >= mn: o.append((st + i, st + e, st + (i + e) // 2, int(np.sign(s.k[a]))))
                i = e
            else: i += 1
        return o
    def scatter(s, n, dmin, ok, f, sep=3):
        T = []; tr = 0
        while len(T) < n and tries_ok(tr, n):
            tr += 1; p = np.array([s.rnd.uniform(5, s.L - 8), s.rnd.uniform(5, s.L - 8)]); d = s.dist(p)
            if d < dmin or not ok(p, d): continue
            if any(abs(p[0] - q[0]) < sep and abs(p[1] - q[1]) < sep for q in T[-400:]) or any(math.hypot(p[0] - q[0], p[1] - q[1]) < q[2] for q in s.block): continue
            T.append(p); f(p, d)
    block = []
    def shade(s, A, k=1, sun=(-.55, .5, .67)):
        gy, gx = np.gradient(A, s.c); n = np.stack([-gx, -gy, np.ones_like(A)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); v = np.clip(n @ (np.array(sun) / np.linalg.norm(sun)), 0, 1) / .67; return s.lift(.55 + .45 * k * v + .45 * (1 - k)), s.lift(np.hypot(gx, gy))
    def save(s, img, outer):   # outer: (n, x, z, L en casillas, alturas m, imagen)
        jp = lambda a, q: 'data:image/jpeg;base64,' + base64.b64encode((lambda b: (Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(b, 'JPEG', quality=q), b.getvalue())[1])(io.BytesIO())).decode()
        z = lambda a: base64.b64encode((lambda c: c.compress(a.tobytes()) + c.flush())(zlib.compressobj(9, zlib.DEFLATED, -15))).decode()
        hf = np.clip(s.A * 256, 0, 65535).astype('<u2'); n, ox, oz, oL, oh, oi = outer; m = s.id
        js = 'window.BRR=window.BRR||{};BRR.MX_IMG=BRR.MX_IMG||{};BRR.MX_HF=BRR.MX_HF||{};BRR.MX_OBJS=BRR.MX_OBJS||{};' + ''.join('BRR.%s["%s"]=%s;' % (a, b, json.dumps(v, separators=(',', ':'))) for a, b, v in [('MX_IMG', m, jp(img, 82)), ('MX_IMG', m + '_o', jp(oi, 80)), ('MX_HF', m, z(hf)), ('MX_HF', m + '_o', z(np.clip(oh * 64, -32000, 32000).astype('<i2'))), ('MX_OBJS', m, s.objs)]) + '\n'
        open(G + '/mx/' + m + '.js', 'w').write(js); print(m, len(js) // 1024, 'KB', len(s.objs), 'objetos'); s.outer = {'n': n, 'x': ox, 'z': oz, 'L': oL}
    def outerheights(s, k, f, n=160):   # terreno de alrededor: f(x, y en m) → alturas; se cose con el borde del mapa
        Lc = 255 * k; o = (255 - Lc) / 2; q = o + np.arange(n) / (n - 1) * Lc; X, Y = np.meshgrid(q * s.c, q * s.c); hh = f(X, Y); cx, cy = np.clip(X / s.c, 0, 254.9), np.clip(Y / s.c, 0, 254.9)
        e = ni.map_coordinates(s.A, [cy, cx], order=1); d = np.hypot(X - cx * s.c, Y - cy * s.c); w = ss(0, 90, d); return n, float(o), float(o), float(Lc), e * (1 - w) + hh * w, X, Y, d
tries_ok = lambda t, n: t < n * 60
mix = lambda a, b, w: a * (1 - w[..., None]) + np.array(b, float) * w[..., None]
def rgb(c): return np.ones((IM, IM, 3), np.float32) * np.array(c, np.float32)
def edge(s, img, col, half, r=2.5):   # arcén de tierra junto al asfalto
    nz = noise(IM, 160, 5, 2); return mix(img, col, (1 - ss(half + .4, half + r, s.Di + (nz - .5) * 3)) * .85)

def redrock():
    R = REC['rr']; P = [[x, y] for x, y, _ in R]; z0 = min(p[2] for p in R); Z = [(p[2] - z0) * 1.25 + 6 for p in R]
    i0 = min(range(len(P)), key=lambda i: math.hypot(P[i][0] + 205, P[i][1] + 285)); P = P[i0:] + P[:i0]; Z = Z[i0:] + Z[:i0]
    s = Map('brrdrift-redrock', P, Z, 3.7, 16, 11)   # la salida, en el tramo más recto de esa zona
    c0 = min(range(-420, 421, 5), key=lambda i: np.abs(s.k[np.arange(i - 45, i + 40) % s.n]).sum() + abs(i) / 3000); i0 = int(np.argmin(np.hypot(*(s.road - s.C[c0 % s.n]).T))); print('salida', c0, i0)
    P = P[i0:] + P[:i0]; Z = Z[i0:] + Z[:i0]; s = Map('brrdrift-redrock', P, Z, 3.7, 16, 11); half = 8; s.block = []; n1, n2, n3 = noise(N, 5, 1), noise(N, 14, 2), noise(N, 40, 3)
    # sitio abierto junto a la salida (gasolinera y motel) y un par de valles
    best = None   # el hueco más despejado cerca de la salida
    for i in range(-160, 161, 4):
        for q in (1, -1):
            A0 = s.side(i, 36 * q); f = -s.R[i % s.n] * q; t = s.T[i % s.n]; m = min(s.dist(A0 + t * u + f * v) for u in (-46, -30, -15, 0, 15, 30, 46) for v in (-14, 0, 14, 22)) - abs(i) / 80
            if best is None or m > best[0]: best = (m, i % s.n, q)
    print('gasolinera', best); _, gs, sd = best; opened = np.zeros((N, N)); y, x = np.mgrid[0:N, 0:N] * s.c
    for i, o, r in [(gs, 38, 62), (int(s.n * .33), 30, 40), (int(s.n * .62), 30, 46)]:
        out = 1 if s.k[(i - 40) % s.n:][:80].mean() >= 0 else -1; q = s.side(i, o * (sd if i == gs else out)); opened = np.maximum(opened, 1 - ss(r * .75, r * 1.25, np.hypot(x - q[0], y - q[1])))
    fw = half + 5 + 24 * ss(.42, .72, n1); base = s.Z[s.I]; near = ni.gaussian_filter(base, 6); wall = 17 + 26 * ss(.35, .7, n2) ; D = s.D + (n3 - .5) * 5
    r = D - fw; up = .5 * ss(0, 7, r) + .15 * ss(9, 12, r) + .35 * ss(17, 24, r); up = up * (1 - opened)
    A = near + (n3 - .5) * 1.6 * ss(half + 2, half + 10, s.D) + up * wall + ss(24, 60, r) * (n1 - .5) * 14; A = ni.gaussian_filter(np.maximum(A, 1), .9); s.A = s.flat(A, half + 3, half + 7)
    sh, sl = s.shade(s.A, .85); Hh = s.lift(s.A) + (noise(IM, 24, 7, 3) - .5) * 5
    bands = np.array([[150, 62, 36], [176, 84, 48], [132, 50, 32], [188, 104, 62], [158, 68, 40], [118, 44, 30], [180, 92, 54]], np.float32); q = Hh / 3.1; rock = bands[np.floor(q).astype(int) % 7] * (1 - ss(.7, 1, q % 1))[..., None] + bands[(np.floor(q).astype(int) + 1) % 7] * ss(.7, 1, q % 1)[..., None]
    n4, n5 = noise(IM, 30, 8), noise(IM, 300, 9, 2); sand = mix(rgb([176, 98, 58]), [150, 74, 44], ss(.35, .65, n4)); sand = mix(sand, [122, 98, 56], ss(.62, .72, n4) * ss(.5, .6, n5) * .6)
    img = sand * (1 - ss(.45, .8, sl))[..., None] + rock * ss(.45, .8, sl)[..., None]; img = edge(s, img, [164, 104, 70], half, 4); img *= (sh * (.9 + .2 * n5))[..., None]
    # explanada de la gasolinera
    A0 = s.side(gs, 36 * sd); f = -s.R[gs] * sd; t = s.T[gs]; X, Y = np.meshgrid(np.arange(IM) * s.px - s.c / 2, np.arange(IM) * s.px - s.c / 2); u = (X - A0[0]) * t[0] + (Y - A0[1]) * t[1]; v = (X - A0[0]) * f[0] + (Y - A0[1]) * f[1]; img = mix(img, [118, 112, 106], (1 - ss(-1, 1.5, np.maximum(np.abs(u) - 44, np.maximum(-v - 13, v - 27)))) * .9)
    y0 = s.h(A0); s.put('GASOL', A0 + t * 16 - f * 2, f); s.put('MOTEL', A0 - t * 22 - f * 4, f); s.block += [(A0[0] + t[0] * 16, A0[1] + t[1] * 16, 24), (A0[0] - t[0] * 22, A0[1] - t[1] * 22, 26)]
    for i in range(6): s.put('PLAZA', A0 - t * (10 + i * 3) + f * 6, f)
    s.put('DEPOSITO', A0 + t * 38 - f * 6, f); s.put('MOLINO', A0 - t * 46 - f * 2, f); s.put('CHATARRA', A0 + t * 32 + f * 6, t); s.put('VALLAP_1', A0 + t * 48 + f * 15, f + t * .6)
    for i in range(6): s.put('CONO', A0 + f * 22 + t * (-12 + i * 5), f)
    for i in range(3): s.put('PUBLICO_%d' % (i + 1), A0 + f * 21 + t * (-34 + i * 6.2), f)
    # arcos de roca donde es recto, vallas, señales, público, postes
    st = sorted(range(0, s.n, 10), key=lambda i: np.abs(s.k[np.arange(i - 18, i + 18) % s.n]).sum()); arc = []
    for i in st:
        if all(min(abs(i - j), s.n - abs(i - j)) > 520 for j in arc) and min(i, s.n - i) > 260: arc.append(i)
        if len(arc) == 3: break
    for i in arc: s.put('ARCOROCA', s.C[i], s.T[i]); s.block.append((*s.C[i], 24))
    for a, b, c, sg in s.curves(1 / 70, 14):
        o = sg * (half + 2.2); R1 = 1 / np.abs(s.k[np.arange(a, b) % s.n]).max()
        if b - a > 24:
            s.line('GUARDA', o, 3, lambda i, a=a, b=b: (i - (a + 4)) % s.n < b - a - 4)
            for q in range(a + 4, b, 13): p = s.side(q, sg * (half + 4)); s.dist(p) > half + 3 and s.put('CHEV_D' if sg < 0 else 'CHEV_I', p, -s.T[q % s.n] - s.R[q % s.n] * sg * .8)
        if b - a > 34 and s.rnd.random() < .5:
            for e in (-1, 0, 1): p = s.side(c + e * 7, sg * (half + 6.5)); s.dist(p) > half + 5 and abs(s.h(p) - s.Z[c % s.n]) < 2.2 and s.put('PUBLICO_%d' % s.rnd.randint(1, 3), p, -s.R[c % s.n] * sg)
        if R1 < 45: s.put('FLECHAS', s.side(a - 22, 0), s.T[(a - 22) % s.n])
    for i in range(60, s.n, 46): 
        p = s.side(i, -(half + 9)); s.dist(p) > half + 8 and s.h(p) - s.Z[i % s.n] < 4 and s.put('POSTE', p, s.R[i])
    for q, i in enumerate([int(s.n * v) for v in (.13, .3, .47, .71, .86)]):
        for sg in (1, -1):
            p = s.side(i, sg * (half + 8))
            if s.dist(p) > half + 7: s.put('VALLAP_%d' % (q % 3 + 1), p, -s.T[i] - s.R[i] * sg * .5); s.block.append((*p, 9)); break
    for i, nm in [(int(s.n * .33), 'CARAVANA'), (int(s.n * .33) + 14, 'CARAVANA'), (int(s.n * .62), 'MOLINO'), (int(s.n * .62) + 22, 'CHATARRA'), (int(s.n * .62) - 24, 'CARAVANA')]:
        out = 1 if s.k[(i - 40) % s.n:][:80].mean() >= 0 else -1; p = s.side(i, out * 26); s.dist(p) > half + 8 and (s.put(nm, p, -s.R[i] * out), s.block.append((*p, 7)))
    gy, gx = np.gradient(s.A, s.c); slo = np.hypot(gx, gy); S = lambda p: slo[int(p[1] / s.c), int(p[0] / s.c)]
    s.scatter(420, half + 3.5, lambda p, d: S(p) < .5 and d < 90, lambda p, d: s.put('CACTUS', p, k=s.rnd.uniform(2.2, 6)))
    s.scatter(230, half + 4, lambda p, d: S(p) < .9 and d < 70, lambda p, d: s.put('PIEDRA_R%d' % s.rnd.randrange(4), p, k=s.rnd.uniform(.7, 1.5) if d < half + 9 else s.rnd.uniform(1.2, 5)))
    s.scatter(320, half + 1.6, lambda p, d: S(p) < .6 and d < 40, lambda p, d: s.put('PIEDRAS_R', p, k=s.rnd.uniform(.2, .6)), 1)
    s.scatter(150, half + 4, lambda p, d: S(p) < .5 and d < 80, lambda p, d: s.put('MXT_SE%d' % s.rnd.randrange(12), p, k=s.rnd.uniform(2, 5)))
    def far(X, Y): m = noise(160, 9, 21, 3); return 22 + 70 * ss(.55, .62, m) + 25 * ss(.68, .72, m) + (noise(160, 30, 22) - .5) * 6
    n, ox, oz, oL, oh, X, Y, d = s.outerheights(3.4, far); im = Image.fromarray(oh.astype(np.float32)).resize((1024, 1024), Image.BICUBIC); hh = np.asarray(im); gy, gx = np.gradient(hh, oL * s.c / 1024); w = ss(.35, .8, np.hypot(gx, gy)); q = hh / 5 + noise(1024, 30, 4) * 1.5; rk = bands[np.floor(q).astype(int) % 7]; sd2 = np.ones((1024, 1024, 3)) * [170, 94, 56] * (.85 + .3 * noise(1024, 40, 6))[..., None]
    sh2 = np.clip(1 + (gx * .55 - gy * .5) * .55, .55, 1.25); s.save(img, (n, ox, oz, oL, oh, (sd2 * (1 - w)[..., None] + rk * w[..., None]) * sh2[..., None]))
    return s, dict(name='Red Rock Canyon', base='CITY1', laps=2, center='a', off='tierra', hora='dia', lon=-111.8, lat=36.1, placeName='Red Rock Canyon', desc='Cañón rojo: curvas rápidas enlazadas entre paredes de roca')

def kami():
    R = REC['km']; P = [[x, y] for x, y, _ in R]; z0 = min(p[2] for p in R); Z = [(p[2] - z0) * .62 + 5 for p in R]
    s = Map('brrdrift-kami', P, Z, 3.9, 14, 23)
    # salida en mitad de la recta de abajo
    st = np.argmin(np.hypot(*(s.C + s.o - (-205, -170)).T)); i0 = int(np.argmin(np.hypot(*(s.road - s.C[st]).T))); s = Map('brrdrift-kami', P[i0:] + P[:i0], Z[i0:] + Z[:i0], 3.9, 14, 23); half = 7; s.block = []
    n1, n2, n3 = noise(N, 6, 1), noise(N, 18, 2), noise(N, 50, 3); y, x = np.mgrid[0:N, 0:N] * s.c
    # ladera: alturas de la carretera extendidas (media ponderada por distancia) + monte
    sub = np.arange(0, s.n, 6); xy = np.stack([x, y], -1).reshape(-1, 2); acc = np.zeros(len(xy)); wt = np.zeros(len(xy))
    for i in sub: w = 1 / (((xy - s.C[i]) ** 2).sum(1) + 20) ** 1.6; acc += w * s.Z[i]; wt += w
    A = (acc / wt).reshape(N, N); far = ss(14, 110, s.D); A = A + (n2 - .5) * 16 * ss(half + 4, 34, s.D) + (n3 - .5) * 2.4 * ss(half + 3, 16, s.D) + far * (95 * ss(.25, .75, n1) - 8) * (.35 + .65 * ss(.1, .8, y / s.L))
    lk = np.array([-195, 80]) - s.o; ld = np.hypot((x - lk[0]) / 1.25, y - lk[1]) + (n2 - .5) * 16; lz = float(ni.map_coordinates(A, [[lk[1] / s.c], [lk[0] / s.c]], order=1)[0]) - 2; lw = 1 - ss(34, 52, ld); lw *= ss(half + 5, half + 16, s.D); A = A * (1 - lw) + lz * lw; A -= 1.6 * (1 - ss(26, 33, ld)) * ss(half + 8, half + 18, s.D)
    s.A = np.clip(s.flat(A, half + 2.6, half + 7.5), 1, 250); sh, sl = s.shade(s.A, .8); n4, n5, n6 = noise(IM, 34, 8), noise(IM, 320, 9, 2), noise(IM, 90, 12, 3)
    gr = mix(rgb([58, 80, 36]), [38, 58, 27], ss(.35, .65, n4)); gr = mix(gr, [96, 84, 44], ss(.58, .72, n6) * .5); gr = mix(gr, [150, 84, 46], ss(.66, .74, n6) * .35); rock = mix(rgb([96, 93, 87]), [62, 62, 57], ss(.4, .6, n6)); w = ss(.75, 1.15, sl + (n6 - .5) * .5); img = gr * (1 - w)[..., None] + rock * w[..., None]
    img = edge(s, img, [112, 100, 82], half, 3.2); L1 = s.lift(ld); LD = s.lift((s.D > half + 8).astype(float)); img = mix(img, [150, 140, 118], (1 - ss(34, 38, L1)) * LD); img = mix(img, [52, 98, 112], (1 - ss(31, 33.5, L1 + (n5 - .5) * 2)) * LD); img = mix(img, [92, 146, 156], (1 - ss(29, 33, L1)) * LD * ss(.5, .7, n6) * .6); img *= (sh * (.88 + .24 * n5))[..., None]
    q = s.C[0]; near = lambda p: s.C[int(s.tree.query(p)[1])]
    # lago: pagoda, puente rojo, casa de té, faroles y cerezos
    s.put('PAGODA_J', lk + (6, 4), near(lk) - lk, k=1.25); s.block.append((*(lk + (0, 0)), 46)); v = near(lk) - lk; v = v / np.hypot(*v); pr = np.array([-v[1], v[0]]); s.put('CASA_J', lk + v * 14 - pr * 26, v); s.put('PUENTE_J', lk + pr * 27 - v * 6, v, k=1.3, y=.6)
    for a in np.arange(0, 6.28, .33):
        p = lk + np.array([math.cos(a) * 40 * 1.25, math.sin(a) * 40]); s.dist(p) > half + 5 and s.put('SAKURA' if int(a * 100) % 2 else 'PIEDRA_G1', p, k=s.rnd.uniform(1.1, 1.7))
    for a in np.arange(.15, 6.28, .8): p = lk + np.array([math.cos(a) * 35 * 1.25, math.sin(a) * 35]); s.dist(p) > half + 3 and s.put('FAROL_J', p, k=1.2)
    # islote de la pagoda
    yy = np.hypot(x - lk[0] - 6, y - lk[1] - 4); s.A = np.maximum(s.A, (lz + .35) * (yy < 13) + s.A * (yy >= 13)); I2 = s.lift(yy); img = mix(img, [104, 120, 70], (1 - ss(12, 14, I2)))
    # salida: zona de equipos
    t, r = s.T[0], s.R[0]; sg = 1 if s.dist(s.side(0, 26)) > 24 else -1
    for i in range(5): p = s.side(-46 + i * 9, sg * (half + 9)); s.dist(p) > half + 7 and s.put('CARPA', p, -r * sg)
    for i in range(6): p = s.side(8 + i * 6.2, sg * (half + 5)); s.dist(p) > half + 4 and s.put('PUBLICO_%d' % (i % 3 + 1), p, -r * sg)
    for i in range(14): p = s.side(-60 + i * 9, -sg * (half + 3)); s.dist(p) > half + 2 and s.put(['NOBORI_R', 'NOBORI_A', 'NOBORI_M'][i % 3], p, -t)
    p = s.side(-54, sg * (half + 6)); s.put('MAQ_R', p, -r * sg); s.put('MAQ_A', p + t * 1.3, -r * sg); s.block += [(*s.side(-20, sg * 16), 40), (*s.side(24, sg * 16), 26)]
    # torii sobre la carretera en rectas
    S0 = sorted(range(0, s.n, 10), key=lambda i: np.abs(s.k[np.arange(i - 14, i + 14) % s.n]).sum()); tor = []
    for i in S0:
        if all(min(abs(i - j), s.n - abs(i - j)) > 700 for j in tor) and min(i, s.n - i) > 200: tor.append(i)
        if len(tor) == 4: break
    for i in tor: s.put('TORII', s.C[i], s.T[i]); s.block.append((*s.C[i], 13))
    out = np.zeros(s.n)
    for a, b, c, sg in s.curves(1 / 80, 12):
        out[np.arange(a - 6, b + 6) % s.n] = sg; R1 = 1 / np.abs(s.k[np.arange(a, b) % s.n]).max(); tight = R1 < 32
        if b - a > 18:
            for q in range(a + 4, b, 11 if tight else 15): p = s.side(q, sg * (half + 2.6)); s.dist(p) > half + 2 and s.put(('CHEVR_' if tight else 'CHEV_') + ('D' if sg < 0 else 'I'), p, -s.T[q % s.n] - s.R[q % s.n] * sg * .8)
        if tight:
            s.put('FLECHAS', s.side(a - 18, 0), s.T[(a - 18) % s.n]); s.put('FLECHAS', s.side(a - 6, 0), s.T[(a - 6) % s.n])
            if s.rnd.random() < .7:
                for e in (-1, 0, 1): p = s.side(c + e * 8, sg * (half + 4.6)); s.dist(p) > half + 4 and abs(s.h(p) - s.Z[c % s.n]) < 2.2 and s.put('PUBLICO_%d' % s.rnd.randint(1, 3), p, -s.R[c % s.n] * sg)
        elif s.rnd.random() < .5: p = s.side(c, -sg * (half + 4)); s.dist(p) > half + 3.5 and s.put('SAKURA', p, k=1.5)
    # lado de fuera (y el del barranco): guardarraíl; lado del monte: muro de piedra
    for sg in (1, -1):
        dz = np.array([s.h(s.side(i, sg * (half + 9))) - s.Z[i] for i in range(s.n)]); dz = g1(dz, 8); rail = (out == sg) | (dz < -1.2); wall = (dz > 1.6) & ~rail; nst = np.minimum(np.arange(s.n), s.n - np.arange(s.n)) > 70
        s.line('GUARDA', sg * (half + 1.3), 3, lambda i: rail[i] and (nst[i] or out[i] == sg)); s.line('MURO_P', sg * (half + 2.0), 4, lambda i: wall[i] and nst[i])
        for i in range(30, s.n, 60):
            p = s.side(i, sg * (half + 3)); (i // 60) % 2 == (sg > 0) and s.dist(p) > half + 2.5 and s.put('FAROL_J', p, -s.R[i] * sg, k=1.3)
    gy, gx = np.gradient(s.A, s.c); slo = np.hypot(gx, gy); L = lambda p: ld[int(p[1] / s.c), int(p[0] / s.c)]; S = lambda p: slo[int(p[1] / s.c), int(p[0] / s.c)]
    def tr(p, d): q = n1[int(p[1] / s.c), int(p[0] / s.c)] + s.rnd.uniform(-.12, .12); sp = 'PI' if q > .5 else 'OT' if q > .43 else 'HO' if q > .36 else 'AM'; s.put('MXT_%s%d' % (sp, s.rnd.randrange({'PI': 21, 'HO': 20, 'OT': 8, 'AM': 3}[sp])), p, k=s.rnd.uniform(7, 14) if d > half + 8 else s.rnd.uniform(5, 8))
    s.scatter(2700, half + 4.2, lambda p, d: S(p) < 1.6 and L(p) > 44 and (d < 40 or s.rnd.random() < .45), tr, 3.0)
    s.scatter(90, half + 4, lambda p, d: d < 24 and L(p) > 40, lambda p, d: s.put('SAKURA', p, k=s.rnd.uniform(1.1, 1.8)), 6)
    s.scatter(170, half + 3.6, lambda p, d: d < 60 and L(p) > 36, lambda p, d: s.put('PIEDRA_G%d' % s.rnd.randrange(4), p, k=s.rnd.uniform(.6, 2.4)))
    def farh(X, Y): m = noise(160, 8, 21, 4); return 20 + 150 * ss(.3, .8, m)
    n, ox, oz, oL, oh, X, Y, d = s.outerheights(3.2, farh); hh = np.asarray(Image.fromarray(oh.astype(np.float32)).resize((1024, 1024), Image.BICUBIC)); gy, gx = np.gradient(hh, oL * s.c / 1024); f = noise(1024, 260, 6, 2); o = mix(np.ones((1024, 1024, 3)) * [34, 54, 28], [54, 74, 36], ss(.4, .6, f)); o = mix(o, [140, 96, 48], ss(.6, .7, noise(1024, 60, 7)) * .4); o = mix(o, [236, 240, 244], ss(120, 140, hh + (f - .5) * 20)); s.save(img, (n, ox, oz, oL, oh, o * np.clip(1 + (gx * .55 - gy * .5) * .6, .5, 1.3)[..., None]))
    return s, dict(name='Kami Road', base='CITY1', laps=1, center='w', off='tierra', hora='dia', lon=138.8, lat=36.4, placeName='Kami Road', desc='Puerto de montaña japonés: horquillas, torii, cerezos y una pagoda en el lago')

def drift():
    O = np.array([[129.3, 120.29], [127.51, 116.5], [123.43, 115.8], [119.16, 117.41], [115.3, 121.42], [114.02, 126.23], [115.19, 131.37], [117.6, 135.2], [121.71, 134.8], [123.61, 130.3], [121.0, 127.4], [118.61, 124.26], [120.22, 121.3], [123.6, 120.73], [126.4, 122.9], [127.77, 126.4], [129.4, 130.3], [133.96, 132.36], [138.45, 132.75], [144.35, 132.1], [149.4, 130.2], [152.05, 126.41], [152.4, 121.6], [150.77, 117.35], [146.94, 114.0], [141.0, 113.2], [137.0, 115.2], [135.09, 119.4], [136.8, 122.8], [140.0, 122.2], [142.2, 119.0], [145.6, 118.4], [148.0, 121.2], [147.8, 124.9], [144.6, 127.0], [139.6, 127.6], [134.6, 127.0], [131.3, 124.4]]) * 8 * 1.12
    O = np.roll(O, 3 - 0, 0) if 0 else O; P = np.roll(O, -17, 0)   # salida en la recta larga
    s = Map('brrdrift-stadium', P, [6] * len(P), 1.9, 20, 37); half = 10; s.block = []; y, x = np.mgrid[0:N, 0:N] * s.c; c = (s.C.min(0) + s.C.max(0)) / 2; e = (s.C.max(0) - s.C.min(0)) / 2 + 21
    box = lambda X, Y: np.maximum(np.abs(X - c[0]) - e[0], np.abs(Y - c[1]) - e[1]); b = box(x, y); s.A = 6 + ss(26, 70, b) * (6 + 16 * noise(N, 7, 3)) ; s.A = np.where(b < 26, 6, s.A)
    X, Y = np.meshgrid(np.arange(IM) * s.px - s.c / 2, np.arange(IM) * s.px - s.c / 2); B = box(X, Y); n4, n5, n6 = noise(IM, 40, 8), noise(IM, 420, 9, 2), noise(IM, 14, 10); gr = mix(rgb([56, 86, 36]), [40, 66, 27], ss(.4, .6, n4)); gr = mix(gr, [66, 98, 42], ((np.floor((X + Y) / 9) % 2) > 0) * (B < 0) * .5)
    pad = mix(rgb([92, 92, 92]), [78, 78, 79], ss(.35, .65, n6)); img = np.where((B > 2)[..., None] & (B < 24)[..., None], pad, gr); img = np.where((s.Di < half + 3.2)[..., None], rgb([118, 115, 108]), img); jn = ((X % 8 < .22) | (Y % 8 < .22)) & (B > 2) & (B < 24); img[jn] *= .8; img *= (.9 + .2 * n5)[..., None]
    out = np.array([box(*s.side(i, 14)) for i in range(s.n)]), np.array([box(*s.side(i, -14)) for i in range(s.n)])
    # barreras de hormigón rojas y blancas por los dos lados y pianos (los pone el juego); neumáticos por fuera de las curvas
    for sg in (1, -1): s.line(['JERSEY_R', 'JERSEY_W'], sg * (half + 2.6), 2, lambda i: True, .5)
    ce = lambda i: c - s.C[i % s.n]
    for a, b2, m, sg in s.curves(1 / 60, 14):
        for q in range(a, b2, 5): p = s.side(q, sg * (half + 4)); s.dist(p) > half + 3.6 and s.put('PILAN', p)
        for q in (m - 6, m + 6): p = s.side(q, -sg * (half + 1.2)); s.put('CONO', p)
        s.put('FLECHAS', s.side(a - 14, 0), s.T[(a - 14) % s.n])
        for q in range(a + 3, b2, 12): p = s.side(q, sg * (half + 4.8)); s.dist(p) > half + 4 and s.put('CHEVR_' + ('D' if sg < 0 else 'I'), p, -s.T[q % s.n] - s.R[q % s.n] * sg * .8)
    # gradas alrededor, mirando al centro
    def edgeobj(n, side, pos, dep=6, k=None): f = np.array([[0, -1], [0, 1], [-1, 0], [1, 0]][side], float); p = c + np.array([[pos, e[1] + dep], [pos, -e[1] - dep], [e[0] + dep, pos], [-e[0] - dep, pos]][side]); s.put(n, p, f, k=k); return p, f
    for i in range(-4, 5):
        if i != 0: edgeobj('GRADA', 0, i * 29.2, 9)
    edgeobj('PANTALLA', 0, 0, 10); 
    for i in (-1, 0, 1, 2): edgeobj('GRADA', 2, i * 29.2 - 14, 9); edgeobj('GRADA', 3, i * 29.2 - 14, 9)
    for i in (-2, -1, 0): edgeobj('BOXES', 1, i * 37 - 4, 14)
    edgeobj('JUECES', 1, 36, 6); edgeobj('GRADA', 1, 62, 10); edgeobj('GRADA', 1, 92, 10)
    for i in range(12): edgeobj('CARPA', 1, -98 + i * 7.4, 3) if i % 3 == 0 else edgeobj('PLAZA', 1, -98 + i * 7.4, 3)
    for i in range(-11, 12): edgeobj(['NOBORI_R', 'NOBORI_A', 'NOBORI_M'][i % 3], 0, i * 9.5, 2.5)
    for i in range(-5, 6): edgeobj(['NOBORI_M', 'NOBORI_R', 'NOBORI_A'][i % 3], 2, i * 9, 2.5); edgeobj(['NOBORI_M', 'NOBORI_R', 'NOBORI_A'][i % 3], 3, i * 9, 2.5)
    for sx in (-1, 1):
        for sy in (-1, 1): p = c + np.array([sx * (e[0] + 6), sy * (e[1] + 6)]); s.put('FOCO', p, c - p, k=1.5); [s.put(['CONTEN_R', 'CONTEN_A', 'CONTEN_V'][j % 3], p + np.array([sx * (8 + (j // 3) * 0), sy * (2 + (j % 3) * 2.7)]), np.array([0, 1.]), y=2.6 * (j // 3)) for j in range(5)]
    edgeobj('MAQ_R', 1, 26, 3); edgeobj('MAQ_A', 1, 27.4, 3); edgeobj('TORII', 1, 118, 16)
    # pórtico y paneles en las rectas del interior
    S0 = sorted(range(0, s.n, 6), key=lambda i: np.abs(s.k[np.arange(i - 8, i + 8) % s.n]).sum()); gt = []
    for i in S0:
        if min(i, s.n - i) > 120 and all(min(abs(i - j), s.n - abs(i - j)) > 300 for j in gt) and min(s.dist(s.side(i, 14)), s.dist(s.side(i, -14))) > 13.2: gt.append(i)
        if len(gt) == 2: break
    for i in gt: s.put('CELOSIA', s.C[i], s.T[i])
    # cerezos y farolillos en las islas de césped y alrededor
    s.scatter(80, half + 7, lambda p, d: box(*p) < -2, lambda p, d: s.put('SAKURA', p, k=s.rnd.uniform(.9, 1.5)), 6)
    s.scatter(750, half + 6, lambda p, d: box(*p) > 28, lambda p, d: s.put(*(('SAKURA', p, None, s.rnd.uniform(1.2, 2)) if s.rnd.random() < .45 else ('MXT_%s%d' % (s.rnd.choice(['PI', 'HO']), s.rnd.randrange(20)), p, None, s.rnd.uniform(7, 13)))), 6)
    sh, sl = s.shade(s.A, .7); img *= sh[..., None]
    def farh(X, Y): r = np.hypot(X - c[0] - 500, Y - c[1] - 900); return 10 + 60 * ss(.4, .8, noise(170, 9, 5)) + 300 * np.clip(1 - r / 620, 0, 1) ** 1.5   # al fondo, un volcán nevado
    n, ox, oz, oL, oh, X, Y, d = s.outerheights(6.5, farh, 170); hh = np.asarray(Image.fromarray(oh.astype(np.float32)).resize((1024, 1024), Image.BICUBIC)); gy, gx = np.gradient(hh, oL * s.c / 1024); f = noise(1024, 200, 6, 2); o = mix(np.ones((1024, 1024, 3)) * [40, 62, 28], [56, 78, 36], ss(.4, .6, f)); o = mix(o, [96, 104, 122], ss(90, 150, hh)); o = mix(o, [240, 244, 250], ss(165, 185, hh + (f - .5) * 40)); s.save(img, (n, ox, oz, oL, oh, o * np.clip(1 + (gx * .55 - gy * .5) * .5, .6, 1.25)[..., None]))
    return s, dict(name='Drift track', base='CITY1', laps=3, off='tierra', kerbs=1, skid=1, hora='dia', lon=140.4, lat=37.6, placeName='Drift track', desc='Estadio de drift: gradas llenas, pianos, cerezos y tres horquillas enlazadas')

F = {'rr': redrock, 'km': kami, 'dt': drift}; CF = H + '/pistas.json'; T = json.load(open(CF)) if os.path.exists(CF) else {}
for k in (sys.argv[1:] or list(F)):
    if k not in F: continue
    s, m = F[k](); T[k] = {'v': 1, 'brr': 'track', 'id': s.id, 'map': s.id, 'author': '', 'pid': 'brr', 'hd': 1, 'kind': 'drift', 'w': s.w, 'cellK': s.c / 8, 'road': [[round(float(a / s.c), 2), round(float(b / s.c), 2)] for a, b in s.road], 'ground': 'mx/' + s.id + '.jpg', 'outer': s.outer, 'objs': [], 'nitros': 3, 'surf': 'asfalto', 'roadTile': 0, 'rev': 1, 'skid': 1, **m}
json.dump(T, open(CF, 'w')); L = [T[k] for k in ('rr', 'km', 'dt') if k in T]
for t in L:
    f = H + '/portadas/' + t['id'] + '.jpg'
    if os.path.exists(f): t['cover'] = 'data:image/jpeg;base64,' + base64.b64encode(open(f, 'rb').read()).decode()
PL = {'brrdrift-redrock': 'EE. UU. (oeste)', 'brrdrift-kami': 'Japón', 'brrdrift-stadium': 'Japón'}
open(G + '/js/drift_data.js', 'w').write('// Circuitos del modo drift (terreno, suelo pintado y objetos en mx/<mapa>.js). Generado con tools/drift/build_drift.py\n"use strict";\nwindow.BRR = window.BRR || {}; BRR.BUILTIN_TRACKS = ' + json.dumps(L, ensure_ascii=False, separators=(',', ':')) + ';\nBRR.DRIFT_TRACKS = [' + ', '.join("{ id: '%s', name: '%s', place: '%s' }" % (t['id'], t['name'], PL[t['id']]) for t in L) + '];\n')
