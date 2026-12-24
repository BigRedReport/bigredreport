# Genera los circuitos del Grand Prix y la F1: juego/js/gp_data.js y juego/mx/brrgp-<circuito>.js (alturas, suelo pintado, alrededores y objetos).
# Terreno, pintura y decoración propios; guia.json solo trae números: línea central con su altura y dónde hay gradas y edificios.
# Uso: python3 tools/gp/build_gp.py [suz mug jer don ind car fue bra mon]   (portadas en tools/gp/portadas/<id>.jpg)
import sys, os, json, math, base64, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H + '/../drift')
from build_drift import *
H = os.path.dirname(os.path.abspath(__file__)); GU = json.load(open(H + '/guia.json')); G = H + '/../../juego'
def track(key, id, c):   # c: ajustes del circuito
    osc = c.get('osc', .74); c['g'] = [[v * osc for v in q] for q in c['g']]; c['mow'] = c.get('mow') and [v * osc for v in c['mow']]; c['fc'] = tuple([v * osc for v in q] for q in c['fc'][:3]) + (c['fc'][3],)
    g = GU[key]; K = c['k']; A = np.array(g['P']); P = A[::2, :2] * K; Z = A[::2, 2]; Z = Z - Z.min() + 5
    q = np.vstack([P, P[:1]]); L = P.max(0) - P.min(0); cell = float((L.max() + 2 * c.get('mar', 105)) / 256)
    w = c['w']; half = w / 2; o0 = (P.min(0) + P.max(0)) / 2 - 128 * cell; s = Map(id, P, Z, cell, w, c['seed']); s.block = []; T3 = lambda p: np.array(p) * K - o0
    yy, xx = np.mgrid[0:N, 0:N] * s.c; n1, n2, n3 = noise(N, 6, c['seed']), noise(N, 18, c['seed'] + 1), noise(N, 45, c['seed'] + 2)
    kk = np.abs(s.k); idx = np.arange(s.n)
    # cruce a distinto nivel (Suzuka): el terreno sigue al tramo de abajo; el de arriba lo levanta el juego con su puente
    lift = np.zeros(s.n); keep = np.ones(s.n, bool)
    if c.get('bridge'):
        near = [(i, j) for i in range(0, s.n, 3) for j in s.tree.query_ball_point(s.C[i], 5) if j - i > 200 and j - i < s.n - 200]; i, j = near[len(near) // 2]; Hb = c['bridge']; ang = abs(math.asin(np.clip(s.T[i][0] * s.T[j][1] - s.T[i][1] * s.T[j][0], -1, 1))); Lf = min(45, (half + 3) / max(.35, math.sin(ang)) + 3); d = np.abs(idx - j); u = np.clip(1 - np.maximum(0, d - Lf) / 80, 0, 1); lift = Hb * u * u * (3 - 2 * u); keep = lift < Hb * .55
        low = s.Z[i]; wq = np.clip(1 - d / 420, 0, 1); wq = wq * wq * (3 - 2 * wq); U = s.Z + wq * (low + Hb - s.Z[j]); s.Z = U - lift; dk = np.where(d < Lf + 84)[0]; s.deck = [[round(float(s.C[q][0]), 1), round(float(-s.C[q][1]), 1), round(float(U[q]), 2)] for q in dk[::3]]; print('cruce', i, j, 'alturas', low.round(1), 'puente', Hb)
    xy = np.stack([xx, yy], -1).reshape(-1, 2); acc = np.zeros(len(xy)); wt = np.zeros(len(xy))
    for i in range(0, s.n, 9): e = 1 / (((xy - s.C[i]) ** 2).sum(1) + 60) ** 1.5; acc += e * s.Z[i]; wt += e
    near_ = cKDTree(s.C[keep]); D, I = near_.query(xy); I = idx[keep][I].reshape(N, N); D = D.reshape(N, N); A0 = (acc / wt).reshape(N, N); hl = c['hills']
    A0 = A0 + (n2 - .5) * hl[0] * ss(half + 26, 75, D) + ss(50, 190, D) * (hl[1] * ss(.3, .8, n1) + hl[2]); wr = 1 - ss(half + 9, half + 24, D); s.A = A0 * (1 - wr) + s.Z[I] * wr
    if 'sea' in c: s.A = c['sea'](s, xx, yy, s.A, T3)
    s.A = np.clip(s.A, .3, 250)
    if c.get('bridge'): e, q = cKDTree(s.C[dk]).query(xy); s.A = np.where((e < half + 5).reshape(N, N) & (lift[dk][q] > .3).reshape(N, N), np.minimum(s.A, (U[dk][q] - np.maximum(lift[dk][q], .1)).reshape(N, N) + .0), s.A)   # nada de tierra asomando por el tablero
    # a qué lado y a qué distancia van las vallas: más lejos por fuera de las curvas
    out = np.where(s.k > 0, 1, -1); str_ = ss(1 / 170, 1 / 60, g1(kk, 14)); ro = {}
    for sg in (1, -1): e = (out == sg) * str_; ro[sg] = half + c['rail'] + c['esc'] * g1(np.maximum.reduce([np.roll(e, r) for r in range(-10, 42, 6)]), 18)
    def rail(name, off, step, on, gap=1.2, dz=0):
        for sg in (1, -1):
            C = s.C + s.R * ((ro[sg] + off) * sg)[:, None]; d = np.hypot(*(np.roll(C, -1, 0) - C).T); S = np.r_[0, np.cumsum(d)]; m = int(S[-1] / step); j = 0
            for q in range(m):
                a = np.interp([q * step, (q + 1) * step], S, np.arange(s.n + 1)); i = int(a.mean()) % s.n; u, v = C[int(a[0]) % s.n], C[int(a[1]) % s.n]; p = (u + v) / 2; l = np.hypot(*(v - u))
                if l < step * .4 or l > step * 1.8 or not on(i, sg) or s.dist(p) < min(ro[sg][i] + off, ro[-sg][i] + off) - gap or s.dist(p) < half + min(c['rail'], 6) * .7: continue
                if lift[i] > .3 and True: continue
                nr = np.array([(v - u)[1], -(v - u)[0]]) / l * -sg; nm = name(i, j, sg) if callable(name) else name; j += 1; nm and s.put(nm, p, nr)
    # ---- pintura ----
    n4, n5, n6 = noise(IM, 40, c['seed'] + 5), noise(IM, 420, 9, 2), noise(IM, 14, c['seed'] + 6); gr = c['g']; img = mix(rgb(gr[0]), gr[1], ss(.38, .62, n4)); img = mix(img, gr[2], ss(.55, .72, n6) * .7)
    X, Y = np.meshgrid(np.arange(IM) * s.px - s.c / 2, np.arange(IM) * s.px - s.c / 2); Ii = s.Ii; lat = (X - s.C[Ii, 0]) * s.R[Ii, 0] + (Y - s.C[Ii, 1]) * s.R[Ii, 1]; Di = s.Di
    if 'paint0' in c: img = c['paint0'](s, img, X, Y, T3, n4, n6)
    if c.get('mow'): b_ = 1 - ss(38, 60, Di); img = mix(img, c['mow'], (np.floor(Di / 5.5) % 2 > 0) * b_ * .45)
    sgI = np.where(lat > 0, 1, -1); roI = np.where(lat > 0, ro[1][Ii], ro[-1][Ii]); outI = out[Ii] == sgI
    grav = ss(1 / 130, 1 / 85, g1(kk, 10))[Ii] * outI
    if c.get('gravel') is not None:
        e = grav * ss(half + 3.4, half + 4.8, Di + (n5 - .5) * 1.5) * (1 - ss(-3, -1.6, Di - roI + (n4 - .5) * 3)); img = mix(img, c['gravel'], np.clip(e * 1.6, 0, 1)); img = mix(img, np.array(c['gravel']) * .84, np.clip(e * 1.6, 0, 1) * (np.sin(Di * 2.6) > .55) * .5)
    if c.get('esc_as'): e = grav * (1 - ss(half + c['esc_as'], half + c['esc_as'] + 1.2, Di)); img = mix(img, [104, 104, 106], np.clip(e * 1.6, 0, 1)); img = mix(img, c['esc_col'], np.clip(e * 1.6, 0, 1) * ss(half + c['esc_as'] - 1.6, half + c['esc_as'] - 1.2, Di) * .9)
    img = mix(img, c['ar'], (1 - ss(half + 1.2, half + 2.6, Di + (n5 - .5) * 1.4)) * .9)
    # ---- recta de boxes: explanada, muro y edificio ----
    ps = c['pit']; a0, a1 = c['pits']; pi = lambda i: int(i) % s.n; sm = np.zeros(s.n, bool); sm[np.arange(a0 - 40, a1 + 40) % s.n] = True; pdk = sm[Ii] * (sgI == ps); off0 = c.get('pitoff', 24)
    img = mix(img, [92, 92, 93], pdk * ss(half + 3.5, half + 4.5, Di) * (1 - ss(off0 + c.get('padk', 52), off0 + c.get('padk', 52) + 2, Di))); img = mix(img, [230, 230, 226], pdk * (np.abs(Di - (half + 5.2)) < .25)); pad = (pdk * (Di > half + 4) * (Di < off0 + 54)) > 0
    img *= (.9 + .2 * n5)[..., None]
    isp = lambda i, sg: sg == ps and sm[pi(i)]
    for i in range(a0, a1, 37): s.put('BOXES', s.side(i + 18, ps * off0), -s.R[pi(i + 18)] * ps); s.block.append((*s.side(i + 18, ps * off0), 20))
    s.put('TORRE_C', s.side(a0 - 12, ps * (off0 + 4)), -s.R[pi(a0)] * ps); s.block.append((*s.side(a0 - 12, ps * (off0 + 4)), 9))
    for i in range(a0 - 10, a1 + 10, 2): s.put('JERSEY_W' if i // 2 % 5 else 'JERSEY_R', s.side(i, ps * (half + 3.2)), -s.R[pi(i)] * ps)
    for i in range(a0 + 8, a1 - 10, 30): p = s.side(i, ps * (off0 + 27)); s.dist(p) > off0 + 20 and (s.put('HOSPI', p, s.R[pi(i)] * ps), s.block.append((*p, 9))); p = s.side(i + 15, ps * (off0 + 40)); s.dist(p) > off0 + 30 and (s.put('CAMION', p, s.R[pi(i)] * ps), s.block.append((*p, 9)))
    s.put('SEMAFORO', s.side(14, 0), s.T[14], k=max(1, (w + 7) / 22))
    # ---- gradas y edificios donde los hay de verdad ----
    used = []; rnd_ = s.rnd
    for x, y, bw, bd, ba, bh, ds, ix in sorted(g['B'], key=lambda b: -b[2] * b[3]):
        p = T3((x, y)); d, i = s.tree.query(p)
        if not (8 < p[0] < s.L - 8 and 8 < p[1] < s.L - 8): continue
        if d < 1e-3 or s.block and any(math.hypot(p[0] - q[0], p[1] - q[1]) < q[2] for q in s.block): continue
        v = (p - s.C[i]) / d; sg = 1 if v @ s.R[i] > 0 else -1; bw, bd = bw * K, bd * K
        if isp(i, sg) and d < off0 + 60: continue
        if c.get('city'):
            if c['tun'][0] - .012 < i / s.n < c['tun'][1] + .012 and (sg == c['tun'][2] or d < 30): continue
            if 'port' in c and c['port'](s, p, T3): kind, size = 'GRADA', 29.
            else: kind = 'EDIF_%d' % (rnd_.choice([1, 2, 3, 5, 7]) if d < 45 else rnd_.choice([3, 4, 5, 6, 8, 2])); size = {1: 18, 2: 22, 3: 26, 4: 16, 5: 30, 6: 20, 7: 22, 8: 18}[int(kind[-1])]
            k = float(np.clip(bw / size, .8, 1.5)) if kind != 'GRADA' else min(1.15, max(.7, bw / size)); dep = (5.4 if kind == 'GRADA' else 8.2) * k; need = ro[sg][i] + 1.5 + dep; p = s.C[i] + v * max(d, need); r = size * k * .5
        else:
            if bw < 12 or d > 120: 
                if bw > 9 and d < 150 and rnd_.random() < .5: kind, k, dep, r = 'NAVE', .7, 5, 8
                else: continue
            elif bw >= 16: k = float(np.clip(bw / 29., .75, 1.25)); kind, dep, r = 'GRADA', 5.6 * k, 14 * k
            else: kind, k, dep, r = 'HOSPI', 1, 5, 7
            p = s.C[i] + v * max(d, ro[sg][i] + 3 + dep)
        if s.dist(p) < half + 3 + dep or s.dist(p) < dep + min(ro[1][i], ro[-1][i]) - 1: continue
        if any(math.hypot(p[0] - q[0], p[1] - q[1]) < (q[2] + r) * .93 for q in used): continue
        used.append((*p, r)); s.block.append((*p, r + 1)); f = s.C[int(s.tree.query(p)[1])] - p; s.put(kind, p, f, k=k)
    # ---- vallas ----
    tn = c.get('tun'); inT = lambda i, m=0: tn and tn[0] - m < i / s.n < tn[1] + m
    rail('GUARDA', 0, 3, lambda i, sg: not isp(i, sg) and not inT(i)); hot = lambda i, sg: out[i] == sg and str_[pi(i - 12)] > .35
    if c.get('reja', 1): rail('REJA', .9, 6, lambda i, sg: not isp(i, sg) and not inT(i) and (c.get('city') or any(math.hypot(*(s.side(i, sg * (ro[sg][i] + 12)) - np.array(u[:2]))) < u[2] + 9 for u in used)))
    rail('PILAN', -1.3, 2.1, lambda i, sg: not isp(i, sg) and hot(i, sg) and kk[i] > 1 / 75 and not inT(i), 3)
    rail(lambda i, j, sg: 'PUBLI_%d' % (1 + (j // 3 * 5 + i // 200) % 8), -.7, 6.2, lambda i, sg: not isp(i, sg) and not hot(i, sg) and not inT(i) and (i // 62) % c.get('publi', 3) == 0, 2)
    for i in range(70, s.n - 40, 210):
        sg = out[i]; p = s.side(i, sg * (ro[sg][i] + 2.6)); 
        if not isp(i, sg) and not inT(i, .01) and s.dist(p) > ro[sg][i] and not c.get('city'): s.put('PUESTO', p, -s.R[i] * sg); s.block.append((*p, 4))
    if tn:
        for i in range(int(tn[0] * s.n), int(tn[1] * s.n), 6): s.put('TUNEL', s.side(i + 3, 0), -s.R[pi(i + 3)] * -tn[2])
    # frenadas, puentes y público de pie
    for a, b, m, sg in s.curves(1 / 75, 16):
        if np.abs(s.k[np.arange(a - 150, a - 30) % s.n]).mean() < 1 / 320:
            for d_, n_ in ((150, 'FRENO_150'), (100, 'FRENO_100'), (50, 'FRENO_50')):
                p = s.side(a - d_, sg * (half + 2.4)); not isp(a - d_, sg) and s.dist(p) > half + 2 and s.put(n_, p, -s.T[(a - d_) % s.n])
        if c.get('crowd', 1):
            for e in range(-3, 4): i = m + e * 7; p = s.side(i, sg * (ro[sg][pi(i)] + 3.5)); s.dist(p) > half + 5 and abs(s.h(p) - s.Z[pi(i)]) < 4 and not any(math.hypot(p[0] - q[0], p[1] - q[1]) < q[2] + 3 for q in s.block) and rnd_.random() < c.get('crowd', 1) and s.put('PUBLICO_%d' % rnd_.randint(1, 3), p, -s.R[pi(i)] * sg)
    br = []; cand = sorted(range(0, s.n, 12), key=lambda i: kk[np.arange(i - 20, i + 20) % s.n].sum())
    for i in cand:
        if len(br) >= c.get('puentes', 2): break
        if min(i, s.n - i) > 260 and lift[i] == 0 and not inT(i, .03) and all(min(abs(i - j), s.n - abs(i - j)) > 700 for j in br) and min(s.dist(s.side(i, 17)), s.dist(s.side(i, -17))) > 16 and not any(math.hypot(*(s.C[i] - np.array(q[:2]))) < q[2] + 20 for q in s.block): br.append(i)
    for q, i in enumerate(br): s.put('PUENTE_P%d' % (q % 2 + 1), s.C[i], s.T[i], k=max(1, (half + c['rail'] * .0 + 5.2) / 12.4)); s.block.append((*s.C[i], 18))
    # lo propio de cada sitio
    if 'extra' in c: img = c['extra'](s, dict(half=half, ro=ro, T3=T3, img=img, X=X, Y=Y, K=K, used=used, Di=Di, n4=n4, n6=n6, sm=sm, ps=ps, mix=mix, ss=ss)) if True else img
    railD = lambda p: (lambda d, i: d - (ro[1] if (p - s.C[i]) @ s.R[i] > 0 else ro[-1])[i])(*s.tree.query(p)); bad = c.get('nobosque', lambda s, p, T3: False)
    def okt(p, d):
        i = int(s.tree.query(p)[1]); 
        return railD(p) > 5 and not (sm[i] and ((p - s.C[i]) @ s.R[i] > 0) == (ps > 0) and d < off0 + 62) and not bad(s, p, T3)
    for cnt, dmin, L_, sep, lim in c['arb']:
        def tr(p, d): a = rnd_.choice(L_); s.put(a[0] if not a[1] else 'MXT_%s%d' % (a[0], rnd_.randrange(a[1])), p, k=rnd_.uniform(a[2], a[3]))
        s.scatter(cnt, dmin, lambda p, d: okt(p, d) and lim(s, p, d, n1), tr, sep)
    sh, sl = s.shade(s.A, .75); img *= sh[..., None]
    n, ox, oz, oL, oh, X2, Y2, d2 = s.outerheights(c.get('ok', 3.4), lambda X, Y: c['far'](s, X, Y, T3), 170); hh = np.asarray(Image.fromarray(oh.astype(np.float32)).resize((1024, 1024), Image.BICUBIC)); gy, gx = np.gradient(hh, oL * s.c / 1024); f = noise(1024, 200, 6, 2); fc = c['fc']
    o = mix(np.ones((1024, 1024, 3)) * fc[0], fc[1], ss(.4, .6, f)); o = mix(o, fc[2], ss(.5, .85, np.hypot(gx, gy)))
    if fc[3]: o = mix(o, [240, 244, 250], ss(fc[3], fc[3] + 25, hh + (f - .5) * 40))
    if 'sea' in c: o = mix(o, [44, 96, 128], 1. * (hh < 1.2))
    s.save(img, (n, ox, oz, oL, oh, o * np.clip(1 + (gx * .55 - gy * .5) * .5, .6, 1.25)[..., None])); return s
nz = lambda sd: noise(170, 9, sd)
def far(h, base=6, sd=3, r=0): return lambda s, X, Y, T3: base + h * ss(.35, .85, nz(sd)) * ss(r, r + 500, np.hypot(X - s.L / 2, Y - s.L / 2) - s.L * .35)
any_ = lambda s, p, d, n: True
bosque = lambda t: lambda s, p, d, n: n[int(p[1] / s.c), int(p[0] / s.c)] + s.rnd.uniform(-.06, .06) > t
HO, PI, OT, AM, SE = ('HO', 20, 7, 12), ('PI', 21, 8, 15), ('OT', 8, 7, 11), ('AM', 3, 7, 11), ('MXT_SE', 0, 3, 6)
def norm(e):   # objetos de paisaje repetidos por dentro
    return e
def suzuka():
    def ex(s, E):
        T3 = E['T3']; half = E['half']; p0 = s.side(250, 0); i = 150
        for i in (150, 175, 200): 
            q = s.side(i, -E['ps'] * 78); s.dist(q) > 60 and (s.put('NORIA', q, s.R[i], k=1.5), s.block.append((*q, 34)))
            if s.dist(q) > 60: break
        for v in range(26, s.n - 30, 58):
            for sg in (1, -1): p = s.side(v, sg * (E['ro'][sg][v] + 7)); s.dist(p) > 20 and s.rnd.random() < .45 and not any(math.hypot(p[0] - q[0], p[1] - q[1]) < q[2] + 3 for q in s.block) and s.put('SAKURA', p, k=s.rnd.uniform(1.2, 1.9))
        for v in range(20, 420, 17): p = s.side(v, -E['ps'] * (E['ro'][-E['ps']][v] + 1.8)); s.put(['NOBORI_R', 'NOBORI_A', 'NOBORI_M'][v % 3], p, -s.T[v])
        return E['img']
    s = track('suz', 'brrgp-suzuka', dict(k=1.0, w=14, seed=101, bridge=6, hills=(7, 22, 0), rail=9, esc=13, g=([62, 96, 38], [48, 80, 30], [84, 112, 48]), mow=[82, 122, 50], gravel=[176, 164, 138], ar=[118, 114, 102], pit=-1, pits=(-130, 120), extra=ex, crowd=.8, arb=[(2700, 26, [HO, HO, PI, OT, AM], 4, bosque(.44))], far=far(120, 8, 5), fc=([46, 76, 32], [66, 98, 44], [96, 104, 90], 0)))
    return s, dict(name='Suzuka', laps=2, bridge=1, bridgeH=6, lon=136.5, lat=34.8, place='Japón', desc='El ocho japonés: eses rápidas, puente sobre la pista y la noria junto a la recta')
def mugello():
    def ex(s, E):
        for _ in range(900):
            if sum(o['n'] == 'CASERIO' for o in s.objs) > 13: break
            p = np.array([s.rnd.uniform(20, s.L - 20), s.rnd.uniform(20, s.L - 20)]); d = s.dist(p)
            if d < 60 or any(math.hypot(p[0] - q[0], p[1] - q[1]) < q[2] + 30 for q in s.block): continue
            s.put('CASERIO', p, k=1.2); s.block.append((*p, 14)); f = s.C[int(s.tree.query(p)[1])] - p; f = f / np.hypot(*f)
            for j in range(10): q = p + f * (14 + 0 * j) + np.array([-f[1], f[0]]) * (j - 4.5) * 5; s.dist(q) > 40 and s.put('CIPRES', q, k=s.rnd.uniform(1, 1.5))
        return E['img']
    s = track('mug', 'brrgp-mugello', dict(k=1.1, w=15, seed=113, hills=(9, 40, 0), rail=11, esc=16, g=([84, 108, 44], [66, 92, 36], [134, 130, 66]), mow=[104, 130, 54], gravel=[196, 178, 142], ar=[124, 118, 104], pit=1, pits=(-140, 130), extra=ex, arb=[(1900, 30, [HO, HO, AM, PI], 4, bosque(.46)), (260, 34, [('CIPRES', 0, .9, 1.5), ('OLIVO', 0, 1, 1.6)], 7, any_)], far=far(210, 10, 8), fc=([74, 98, 42], [98, 116, 56], [112, 112, 92], 0)))
    return s, dict(name='Mugello', laps=2, lon=11.4, lat=44, place='Italia', desc='Entre colinas de la Toscana: subidas, bajadas, cipreses y una recta larguísima')
def jerez():
    def ex(s, E):
        i = 24; p = s.side(i, -E['ps'] * (E['ro'][-E['ps']][i] + 21)); s.objs = [o for o in s.objs if not (o['n'] in ('GRADA', 'REJA', 'HOSPI') and math.hypot(o['x'] * 8 - p[0], o['z'] * 8 - p[1]) < (26 if o['n'] == 'GRADA' else 2))]; s.put('TORRE', p, s.R[i] * E['ps'], k=1.25); s.block.append((*p, 24)); return E['img']
    s = track('jer', 'brrgp-jerez', dict(osc=.86, k=1.2, w=15, seed=127, hills=(6, 16, 0), rail=11, esc=15, g=([166, 146, 88], [142, 128, 72], [118, 116, 60]), mow=[150, 142, 78], gravel=[204, 176, 128], esc_as=4.4, esc_col=[172, 44, 40], ar=[150, 128, 92], pit=1, pits=(-130, 130), extra=ex, arb=[(1000, 28, [PI, PI, HO, SE_], 5, bosque(.45)), (420, 30, [('OLIVO', 0, 1, 1.6), ('PINO', 0, .8, 1.2)], 7, any_)], far=far(70, 6, 9), fc=([158, 140, 84], [132, 124, 68], [140, 122, 92], 0)))
    return s, dict(name='Jerez', laps=2, lon=-6.03, lat=36.7, place='España', desc='Campo andaluz, sol y gradas llenas: curvas encadenadas y la torre redonda en la recta'.replace('encadeadas', 'encadenadas'))
def donington():
    s = track('don', 'brrgp-donington', dict(k=1.15, w=15, seed=139, hills=(8, 22, 0), rail=10, esc=16, g=([72, 112, 46], [56, 94, 36], [92, 126, 56]), mow=[92, 138, 58], gravel=[198, 182, 144], ar=[118, 114, 100], pit=-1, pits=(-125, 90), pitoff=24, crowd=1, puentes=3, arb=[(2300, 28, [HO, HO, HO, OT, PI], 4, bosque(.45))], far=far(70, 8, 12), fc=([60, 94, 38], [84, 116, 50], [104, 106, 92], 0)))
    return s, dict(name='Donington Park', laps=2, lon=-1.38, lat=52.8, place='Inglaterra', desc='Bajada de vértigo entre árboles y dos horquillas para rematar la vuelta')
def indianapolis():
    def ex(s, E):
        ps = E['ps']; s.put('LADRILLOS', s.C[2], s.T[2], k=max(1, s.w / 20)); p = s.side(4, ps * 46); s.objs = [o for o in s.objs if not (o['n'] in ('HOSPI', 'CAMION', 'BOXES') and math.hypot(o['x'] * 8 - p[0], o['z'] * 8 - p[1]) < 19)]; s.put('PAGODA', p, -s.R[4] * ps, k=1.5); s.block.append((*p, 20)); return E['img']
    s = track('ind', 'brrgp-indianapolis', dict(k=1.1, w=17, seed=151, hills=(2, 3, 0), rail=8, esc=12, g=([78, 122, 48], [64, 106, 40], [96, 134, 58]), mow=[100, 146, 62], gravel=None, esc_as=5, esc_col=[196, 160, 60], ar=[122, 120, 112], pit=1, pits=(-190, 190), extra=ex, crowd=.5, publi=2, arb=[(520, 40, [HO, HO, AM], 6, bosque(.5))], far=far(16, 6, 14), fc=([76, 112, 46], [100, 130, 60], [110, 110, 100], 0)))
    return s, dict(name='Indianapolis', laps=2, lon=-86.2, lat=39.8, place='EE. UU. (este)', desc='La recta de los ladrillos, gradas gigantes y un interior revirado')
def cartagena():
    s = track('car', 'brrgp-cartagena', dict(osc=.86, k=1.4, w=14, seed=163, hills=(12, 48, 0), rail=11, esc=13, g=([188, 154, 104], [168, 134, 88], [146, 132, 82]), gravel=[214, 184, 134], ar=[166, 140, 102], pit=1, pits=(-110, 110), crowd=.7, publi=4, arb=[(430, 26, [('SE', 12, 2, 4.5), ('SE', 12, 2, 4)], 4, any_), (190, 30, [('PALMERA', 0, .8, 1.3), ('PIEDRA_R1', 0, 1.2, 4), ('PIEDRA_R3', 0, 1.2, 4)], 8, any_)], far=far(170, 8, 16), fc=([176, 144, 98], [152, 126, 84], [150, 118, 82], 0)))
    return s, dict(name='Cartagena', laps=2, lon=-1.05, lat=37.65, place='España', desc='Entre montes pelados del sur: técnico, revirado y con mucho polvo fuera')
def fuente():
    def ex(s, E):
        X, Y, img = E['X'], E['Y'], E['img']; fil = E['ss'](60, 72, E['Di']) * (E['n4'] > .5); img = E['mix'](img, [150, 112, 76], fil * (np.sin(X * .9) > .2) * .7)   # olivar en hileras
        for gx in np.arange(14, s.L - 14, 13.):
            for gy in np.arange(14, s.L - 14, 13.):
                p = np.array([gx, gy]); iy, ix = int(gy / s.px), int(gx / s.px); s.dist(p) > 74 and E['n4'][min(iy, IM - 1), min(ix, IM - 1)] > .5 and not any(math.hypot(p[0] - q[0], p[1] - q[1]) < q[2] + 3 for q in s.block) and s.rnd.random() < .8 and s.put('OLIVO', p, k=s.rnd.uniform(.9, 1.3))
        k = 0
        for a in range(400):
            p = np.array([s.rnd.uniform(20, s.L - 20), s.rnd.uniform(20, s.L - 20)])
            if s.dist(p) > 130 and k < 9 and not any(math.hypot(p[0] - q[0], p[1] - q[1]) < q[2] + 60 for q in s.block): s.put('EOLICO', p, np.array([-1, .3]), k=s.rnd.uniform(1, 1.3)); s.block.append((*p, 8)); k += 1
        return img
    s = track('fue', 'brrgp-fuentealamo', dict(osc=.86, k=1.3, w=15, seed=179, hills=(7, 30, 0), rail=11, esc=14, g=([172, 146, 92], [150, 130, 78], [122, 122, 64]), mow=[158, 140, 84], gravel=[208, 180, 130], ar=[152, 130, 94], pit=-1, pits=(-110, 100), extra=ex, crowd=.7, arb=[(260, 26, [('SE', 12, 2, 4), ('PINO', 0, .7, 1.1)], 6, any_)], far=far(110, 8, 18), fc=([160, 138, 88], [136, 124, 74], [142, 120, 88], 0)))
    return s, dict(name='Fuente Álamo', laps=2, lon=-1.17, lat=37.7, place='España', desc='Caracol entre olivos y molinos de viento: la curva que nunca termina de cerrarse')
def brands():
    def ex(s, E):
        n = 0
        for _ in range(2500):
            if n > 70: break
            p = np.array([s.rnd.uniform(20, s.L - 20), s.rnd.uniform(20, s.L - 20)]); d = s.dist(p)
            if 40 < d < 95 and p[1] > s.L * .42 and not any(math.hypot(p[0] - q[0], p[1] - q[1]) < q[2] + 5 for q in s.block): s.put(s.rnd.choice(['CARAVANA', 'CARPA', 'CARAVANA', 'WC']), p); s.block.append((*p, 4)); n += 1
        return E['img']
    s = track('bra', 'brrgp-brands', dict(k=1.25, w=14, seed=191, hills=(9, 20, 0), rail=7, esc=12, g=([66, 104, 40], [50, 86, 32], [88, 118, 50]), mow=[84, 126, 52], gravel=[186, 172, 138], ar=[116, 110, 94], pit=-1, pits=(-120, 95), pitoff=23, extra=ex, crowd=1.0, puentes=3, arb=[(1300, 24, [HO, HO, PI, OT], 3.6, lambda s, p, d, n: p[1] < s.L * .5 and d < 90), (1700, 34, [HO, HO, OT, PI], 4, bosque(.44))], far=far(60, 8, 20), fc=([54, 90, 34], [78, 110, 46], [100, 104, 88], 0)))
    return s, dict(name='Brands Hatch', laps=2, lon=.26, lat=51.35, place='Inglaterra', desc='Circuito clásico inglés: hondonadas, bosque cerrado y campistas en la ladera')
def monaco():
    # el mar queda al este del puerto: a la derecha del muelle y de la salida del túnel
    def seaD(s, x, y, T3):   # >0: metros mar adentro
        i = s.tree.query(np.stack([np.ravel(x), np.ravel(y)], 1)); d, i = i; f = i / s.n; dx = np.ravel(x) - s.C[i, 0]; dy = np.ravel(y) - s.C[i, 1]; lat = dx * s.R[i, 0] + dy * s.R[i, 1]; on = (f > .43) & (f < .9) & (lat * SEA > 0); o = np.where(on, d, -np.where(lat * SEA > 0, d, d)); return o.reshape(np.shape(x))
    SEA = -1
    def sea(s, xx, yy, A, T3): d = seaD(s, xx, yy, T3); e = ss(15, 24, d); s.seaD = d; return A * (1 - e) + (-1) * e
    def p0(s, img, X, Y, T3, n4, n6):
        d = seaD(s, X[::4, ::4], Y[::4, ::4], T3); import cv2; d = cv2.resize(d.astype(np.float32), (IM, IM), interpolation=cv2.INTER_LINEAR); st = mix(rgb([150, 146, 138]), [130, 127, 121], ss(.4, .6, n6)); jn = (X % 6 < .5) | (Y % 6 < .5); st[jn] *= .9
        img = mix(img, [150, 146, 138], 1 - ss(48, 70, s.Di)); img = np.where((s.Di < 50)[..., None], st, img); s.seaI = d; img = mix(img, [128, 122, 112], ss(9, 10, d)); return mix(img, [38, 92, 124], ss(16, 18, d))
    def ex(s, E):
        half, ro, T3 = E['half'], E['ro'], E['T3']; img = E['img']; n = 0
        dk = [(i, d) for i in range(int(.60 * s.n), int(.88 * s.n), 13) for d in (34,)]
        for i, d in dk:
            p = s.side(i, SEA * d); 
            if s.dist(p) > d - 3 and s.seaD[min(255, max(0, int(p[1] / s.c))), min(255, max(0, int(p[0] / s.c)))] > 24: s.put(s.rnd.choice(['YATE_1', 'YATE_2', 'VELERO', 'YATE_2']), p, s.T[i], y=1.1 - s.h(p) + .3)
        for _ in range(4000):
            if n > 46: break
            p = np.array([s.rnd.uniform(25, s.L - 25), s.rnd.uniform(25, s.L - 25)]); d = s.seaD[min(255, max(0, int(p[1] / s.c))), min(255, max(0, int(p[0] / s.c)))]
            if d < 62 or any(math.hypot(p[0] - q[0], p[1] - q[1]) < q[2] + 16 for q in s.block): continue
            nm = s.rnd.choice(['YATE_1', 'VELERO', 'YATE_2', 'VELERO', 'YATE_3']); s.put(nm, p, y=1.1 - s.h(p) + .3); s.block.append((*p, {'YATE_3': 28, 'YATE_2': 18}.get(nm, 10))); n += 1
        i = int(.262 * s.n)
        for i in range(int(.22 * s.n), int(.33 * s.n), 5):
            for sg in (1, -1):
                p = s.side(i, sg * (ro[sg][i] + 16)); 
                if s.dist(p) > half + 15 and not any(o['n'] == 'CASINO' for o in s.objs): s.objs = [o for o in s.objs if not ((o['n'].startswith('EDIF') or o['n'] == 'GRADA') and math.hypot(o['x'] * 8 - p[0], o['z'] * 8 - p[1]) < 36)]; s.put('CASINO', p, -s.R[i] * sg); s.block.append((*p, 30))
        for i in range(10, s.n, 17):
            if E['sm'][i] or .44 < i / s.n < .585: continue
            for sg in (1, -1): p = s.side(i, sg * (ro[sg][i] + 3.6)); s.dist(p) > half + 4 and not any(math.hypot(p[0] - q[0], p[1] - q[1]) < q[2] * .8 + 2 for q in s.block) and s.put('PALMERA', p, k=s.rnd.uniform(.7, 1.05))
        # casas monte arriba
        n = 0
        for _ in range(3000):
            if n > 90: break
            p = np.array([s.rnd.uniform(15, s.L - 15), s.rnd.uniform(15, s.L - 15)]); d = s.dist(p)
            if d < 55 or s.seaD[min(255, max(0, int(p[1] / s.c))), min(255, max(0, int(p[0] / s.c)))] > -25 or any(math.hypot(p[0] - q[0], p[1] - q[1]) < q[2] + 13 for q in s.block): continue
            s.put('EDIF_%d' % s.rnd.choice([1, 2, 3, 4, 5, 6, 8, 7]), p, s.C[int(s.tree.query(p)[1])] - p, k=s.rnd.uniform(.9, 1.3)); s.block.append((*p, 15)); n += 1
        return img
    port = lambda s, p, T3: s.seaD[min(255, max(0, int(p[1] / s.c))), min(255, max(0, int(p[0] / s.c)))] > -2 or .74 < s.tree.query(p)[1] / s.n < .97 and s.dist(p) < 32
    def fr(s, X, Y, T3): d = seaD(s, X, Y, T3); h = 6 + 190 * ss(.2, .8, nz(24)) * ss(40, 420, -d); return np.where(d > 15, -2, h)
    s = track('mon', 'brrgp-monaco', dict(osc=.86, k=1.3, w=13, seed=211, mar=120, hills=(3, 60, 0), rail=1.2, esc=0, g=([92, 104, 62], [76, 90, 50], [128, 118, 84]), gravel=None, ar=[126, 122, 116], pit=1, pits=(-75, 75), pitoff=22, padk=10, city=1, tun=(.458, .569, SEA), sea=sea, paint0=p0, port=port, extra=ex, crowd=0, puentes=1, publi=2, arb=[(500, 60, [HO, PI, ('CIPRES', 0, 1, 1.6)], 5, lambda s, p, d, n: s.seaD[min(255, max(0, int(p[1] / s.c))), min(255, max(0, int(p[0] / s.c)))] < -10)], nobosque=lambda s, p, T3: s.seaD[min(255, max(0, int(p[1] / s.c))), min(255, max(0, int(p[0] / s.c)))] > -4, far=fr, fc=([92, 104, 62], [116, 118, 78], [150, 144, 130], 0)))
    return s, dict(name='Mónaco', laps=2, off='asfalto', lon=7.42, lat=43.74, place='Mónaco', desc='Calles estrechas junto al mar: el casino, la horquilla, el túnel y el puerto lleno de yates')
SE_ = ('SE', 12, 2, 4)
F2 = {'suz': suzuka, 'car': cartagena, 'jer': jerez, 'don': donington, 'bra': brands, 'mug': mugello, 'fue': fuente, 'ind': indianapolis, 'mon': monaco}
def main():
    CF = H + '/pistas.json'; T = json.load(open(CF)) if os.path.exists(CF) else {}
    for k in (sys.argv[1:] or list(F2)):
        if k not in F2: continue
        s, m = F2[k](); T[k] = {'v': 1, 'brr': 'track', 'id': s.id, 'map': s.id, 'author': '', 'pid': 'brr', 'hd': 1, 'kind': 'gp', 'base': 'CITY1', 'w': s.w, 'cellK': s.c / 8, 'road': [[round(float(a / s.c), 2), round(float(b / s.c), 2)] for a, b in s.road], 'ground': 'mx/' + s.id + '.jpg', 'outer': s.outer, 'objs': [], 'nitros': 3, 'surf': 'asfalto', 'roadTile': 0, 'rev': 1, 'skid': 1, 'kerbs': 1, 'off': 'tierra', 'hora': 'dia', 'placeName': m['place'], **m}
    json.dump(T, open(CF, 'w')); L = [T[k] for k in F2 if k in T]
    for t in L:
        f = H + '/portadas/' + t['id'] + '.jpg'
        if os.path.exists(f): t['cover'] = 'data:image/jpeg;base64,' + base64.b64encode(open(f, 'rb').read()).decode()
    open(G + '/js/gp_data.js', 'w').write('// Circuitos del Grand Prix y la F1 (terreno, suelo pintado y objetos en mx/<mapa>.js). Generado con tools/gp/build_gp.py\n"use strict";\nwindow.BRR = window.BRR || {}; BRR.BUILTIN_TRACKS = (BRR.BUILTIN_TRACKS || []).concat(' + json.dumps(L, ensure_ascii=False, separators=(',', ':')) + ');\nBRR.GP_TRACKS = [' + ', '.join("{ id: '%s', name: '%s', place: '%s', laps: %d }" % (t['id'], t['name'], t['place'], t['laps']) for t in L) + '];\n')
if __name__ == '__main__': main()
