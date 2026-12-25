# Genera los circuitos de karts: juego/js/kart_data.js y juego/mx/<circuito>.js (alturas, suelo pintado, alrededores y objetos).
# Terreno, pintura y decoración propios; guia.json solo trae la línea central (metros). Uso: python3 tools/karts/build_kart.py [sj be oh lm fi or]   (portadas en tools/karts/portadas/<id>.jpg)
import sys, os, json, math, base64, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H + '/../drift')
from build_drift import *
from PIL import ImageDraw, ImageFont
H = os.path.dirname(os.path.abspath(__file__)); GU = json.load(open(H + '/guia.json')); G = H + '/../../juego'
RED, WHI, BLU, GREEN = [178, 58, 50], [222, 220, 212], [58, 124, 188], [104, 158, 134]
HO, PI, OT, SE_ = ('HO', 27, 1.1, 1.9), ('PI', 18, 1.0, 1.7), ('OT', 9, .9, 1.6), ('SE', 12, 1.2, 2.6)

class K:   # un circuito en construcción
    def __init__(k, key, id, c):
        k.c = c; P = np.array(GU[key]); w = c['w']; k.half = w / 2; L = P.max(0) - P.min(0); cell = float((L.max() + 2 * c.get('mar', 62)) / 256); n = len(P)
        Z = np.array([c['z'](p, i / n) for i, p in enumerate(P)]); Z = Z - Z.min() + 6; k.s = s = Map(id, P, Z, cell, w, c['seed']); s.block = []; k.o0 = s.o; half = k.half; k.idx = np.arange(s.n)
        yy, xx = np.mgrid[0:N, 0:N] * s.c; k.xx, k.yy = xx, yy; xy = np.stack([xx, yy], -1).reshape(-1, 2); n1, n2 = noise(N, 6, c['seed']), noise(N, 22, c['seed'] + 1); k.n1 = n1
        lift = np.zeros(s.n); keep = np.ones(s.n, bool); target = s.Z.copy(); k.cross = None
        if c.get('bridge'):   # puente: el tramo que se pasa primero va arriba, sobre un terraplén; el terreno se abre donde cruza el de abajo
            near = [(i, j) for i in range(0, s.n) for j in s.tree.query_ball_point(s.C[i], 1.6) if 60 < j - i < s.n - 60]; i, j = near[len(near) // 2]; Hb = c['bridge']; k.cross = (i, j); ang = abs(math.asin(np.clip(s.T[i][0] * s.T[j][1] - s.T[i][1] * s.T[j][0], -1, 1))); Lf = min(45, (half + 3) / max(.35, math.sin(ang)) + 3); d = np.abs(k.idx - i); u = np.clip(1 - np.maximum(0, d - Lf) / 80, 0, 1); lift = Hb * u * u * (3 - 2 * u)
            U = s.Z + lift; dk = np.where(d < Lf + 84)[0]; s.deck = [[round(float(s.C[q][0]), 1), round(float(-s.C[q][1]), 1), round(float(U[q]), 2)] for q in dk[::2]]; target = U - .12 * (lift > .02); keep = d > half + 7; k.lift = lift; k.U = U; s.Z = U; print('cruce', i, j, 'ángulo', round(math.degrees(ang)), 'Lf', round(Lf, 1))
        k.lift = lift; k.tg = target; acc = np.zeros(len(xy)); wt = np.zeros(len(xy))
        for i in range(0, s.n, 6): e = 1 / (((xy - s.C[i]) ** 2).sum(1) + 30) ** 1.6; acc += e * target[i]; wt += e
        D, I = cKDTree(s.C[keep]).query(xy); I = k.idx[keep][I].reshape(N, N); D = D.reshape(N, N); hl = c['hills']; A0 = (acc / wt).reshape(N, N) + (n2 - .5) * hl[0] * ss(half + 5, 30, D) + ss(18, 80, D) * hl[1] * ss(.3, .8, n1)
        if 'land' in c: A0 = c['land'](k, xx + s.o[0], yy + s.o[1], A0, D)
        wr = 1 - ss(half + 2.4, half + c.get('fall', 9), D); s.A = np.clip(A0 * (1 - wr) + target[I] * wr, .3, 250)
        # línea de protecciones: a c['rail'] metros del asfalto o, si no cabe, a medio camino entre dos tramos
        k.off = {}; L0 = half + c['rail']
        for sg in (1, -1):
            o = np.full(s.n, L0)
            for i in range(s.n):
                q = np.arange(half + .6, L0 + .01, .2); d = s.tree.query(s.C[i] + s.R[i] * (sg * q)[:, None])[0]; bad = np.where(d < q - .12)[0]
                if len(bad): o[i] = max(half + .6, q[bad[0]] - .2)
            k.off[sg] = o
        m = np.zeros((512, 512), bool); st = s.L / 512; y, x = np.mgrid[0:512, 0:512] * st; dd = s.tree.query(np.stack([x, y], -1).reshape(-1, 2))[0].reshape(512, 512); lb, _ = ni.label(dd > L0 + .3); k.ext = lambda p: lb[min(511, max(0, int(p[1] / st))), min(511, max(0, int(p[0] / st)))] == lb[2, 2]
        k.posts = []; k.paint0()
    def p(k, x, y): return np.array([x, y], float) - k.o0   # coordenadas de la guía → del mapa
    def i(k, f): return int(f * k.s.n) % k.s.n
    def at(k, f, o): return k.s.side(k.i(f), o)
    def put(self, n, f, o, r=0, face=None, **kw):   # objeto junto a la pista: f vuelta, o metros a la derecha (+) o izquierda (−); mira a la pista
        i = self.i(f); p = self.s.side(i, o); v = -self.s.R[i] * np.sign(o or 1) if face is None else face
        if r and self.s.dist(p) < self.half + r * .55 + .8: print('  no cabe', n, f, o); return
        self.s.put(n, p, v, **kw); r and self.s.block.append((*p, r))
    def paint0(k):
        c, s = k.c, k.s; k.n4, k.n5, k.n6 = noise(IM, 40, c['seed'] + 5), noise(IM, 380, 9, 2), noise(IM, 14, c['seed'] + 6); g = [[v * c.get('osc', .8) for v in q] for q in c['g']]; img = mix(rgb(g[0]), g[1], ss(.4, .62, k.n4)); img = mix(img, g[2], ss(.52, .7, k.n6) * .8)
        X, Y = np.meshgrid(np.arange(IM) * s.px - s.c / 2, np.arange(IM) * s.px - s.c / 2); k.X, k.Y = X, Y; Ii, Di = s.Ii, s.Di; k.lat = (X - s.C[Ii, 0]) * s.R[Ii, 0] + (Y - s.C[Ii, 1]) * s.R[Ii, 1]; k.sg = np.where(k.lat > 0, 1, -1)
        if 'ground' in c: img = c['ground'](k, img)
        k.img = img
    def paint(k, col, m): k.img = mix(k.img, col, np.clip(m, 0, 1))
    def finish_paint(k):
        c, s, half = k.c, k.s, k.half; Ii, Di, lat, sg = s.Ii, s.Di, k.lat, k.sg; kk = np.abs(s.k); e = Di + (k.n5 - .5) * .5
        k.paint(c['ar'], (1 - ss(half + .7, half + 1.9, e + (k.n5 - .5) * 1.6)) * .85)   # arcén gastado
        # pianos: por dentro en las curvas y por fuera a la salida
        ins = np.where(s.k > 0, -1, 1); on = ni.maximum_filter1d((kk > 1 / c.get('kr', 34)).astype(float), 13, mode='wrap'); inn = on * 1.; ex = np.zeros((2, s.n)); 
        for a, b, m, q in s.curves(1 / 34, 7):
            for t in range(-2, 17): ex[1 if q > 0 else 0, (b + t) % s.n] = 1
        KA, KB, KC = c['kerb']; ins_ = ins[Ii] == sg; wide = c.get('kw', 1.7); blk = (Ii // 2) % 2 == 0; al = np.where(blk[..., None], np.array(KA, float), np.array(KB, float))
        m = ((inn[Ii] > 0) & ins_ | (ex[(sg > 0).astype(int), Ii] > 0) & ~ins_) & (e < half + wide) & (Di > half - .6); k.img = np.where(m[..., None], al * (.86 + .28 * k.n5)[..., None], k.img)
        if KC is not None: m = ((inn[Ii] > 0) & ins_ | (ex[(sg > 0).astype(int), Ii] > 0) & ~ins_) & (e >= half + wide) & (e < half + wide + c.get('kb', 1.1)); k.img = np.where(m[..., None], np.array(KC, float) * (.86 + .28 * k.n5)[..., None], k.img)
        k.img *= (.92 + .16 * k.n5)[..., None]; 
        if c.get('dust', 1): k.paint(c['ar'], ss(.62, .8, k.n4) * (1 - ss(half + 1.5, half + 4, Di)) * .4)
    def letters(k, t, f, o, h, col=WHI, flip=False, sp=1.0):   # letras pintadas en el suelo, siguiendo la pista
        F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 96); s = k.s; n = len(t); st = h * .95 * sp; i0 = k.i(f)
        for q, ch in enumerate(t):
            g = Image.new('L', (110, 110), 0); ImageDraw.Draw(g).text((55, 55), ch, fill=255, font=F, anchor='mm'); g = np.asarray(g, float) / 255; d = (q - (n - 1) / 2) * st * (-1 if flip else 1); i = int(i0 + d) % s.n; p = s.side(i, o); r = s.T[i] * (-1 if flip else 1); up = np.array([-r[1], r[0]])
            x, y = k.X - p[0], k.Y - p[1]; u = (x * r[0] + y * r[1]) / h * 74 + 55; v = 55 - (x * up[0] + y * up[1]) / h * 74; ok = (u > 1) & (u < 108) & (v > 1) & (v < 108); m = np.zeros((IM, IM), np.float32); m[ok] = ni.map_coordinates(g, [v[ok], u[ok]], order=1); k.paint(col, m * .92 * (s.Di > k.half + .3))
    def barrier(k, style, gap=1.45, step=2.0):   # style(f, sg, ext) → lista de (objeto, metros extra hacia fuera) o None
        s = k.s; done = np.zeros((0, 3)); half = k.half
        for sg in (1, -1):
            o = ni.minimum_filter1d(k.off[sg], 3, mode='wrap'); C = s.C + s.R * (sg * o)[:, None]; C = np.stack([g1(C[:, 0], 1.2), g1(C[:, 1], 1.2)], 1); d = np.hypot(*(np.roll(C, -1, 0) - C).T); S = np.r_[0, np.cumsum(d)]; m = int(S[-1] / step); st = S[-1] / m; mine = []
            for q in range(m):
                a = np.interp([q * st, (q + 1) * st], S, np.arange(s.n + 1)); i = int(a.mean()) % s.n; u, v = [np.array([np.interp(t % s.n, np.arange(s.n + 1), np.r_[C[:, z], C[0, z]]) for z in (0, 1)]) for t in a]; p = (u + v) / 2; l = np.hypot(*(v - u))
                if l < step * .45 or s.dist(p) < half + .45 or k.lift[i] > .55: continue
                t = (v - u) / l
                if k.cross and max(abs(s.h(p) - k.tg[i]), abs(s.h(p + t) - s.h(p - t))) > .35: continue   # ni trepando por el terraplén del puente
                if k.cross and math.hypot(*(p - s.C[k.cross[0]])) < half + 9: continue
                if len(done) and (np.hypot(*(done[:, :2] - p).T) < gap).any(): continue
                if len(mine) and (np.hypot(*(np.array(mine)[:-2, :2] - p).T) < gap * .8).any(): continue
                # nunca atravesada: las dos puntas quedan fuera del asfalto
                if min(s.dist(p + t * step / 2), s.dist(p - t * step / 2)) < half + .35: continue
                mine.append((*p, sg)); nr = np.array([t[1], -t[0]]) * -sg; e = k.ext(s.C[i] + s.R[i] * sg * (o[i] + 1.6))
                for nm, dz in style(i / s.n, sg, e) or []:
                    pp = p - nr * dz
                    if dz == 0 or s.dist(pp) > half + .8 and s.dist(pp) > o[i] + dz - .5: s.put(nm, pp, nr)
            done = np.vstack([done, np.array(mine)]) if mine else done
        k.nb = len(done)
    def rowout(self, nm, f0, f1, sg, o, step, **kw):   # objetos seguidos por fuera, a o metros del eje
        s = self.s; i0, i1 = int(f0 * s.n), int(f1 * s.n); 
        for i in range(i0, i1, step):
            p = s.side(i, sg * o)
            if s.dist(p) > o - 1.2 and not any(math.hypot(p[0] - q[0], p[1] - q[1]) < q[2] for q in s.block): s.put(nm if isinstance(nm, str) else s.rnd.choice(nm), p, -s.R[i % s.n] * sg, **({q: (v() if callable(v) else v) for q, v in kw.items()}))
    def trees(k, cnt, dmin, L_, sep, lim=lambda p, d: True):
        s = k.s; R = s.rnd
        def tr(p, d): a = R.choice(L_); s.put(a[0] if not a[1] else 'MXT_%s%d' % (a[0], R.randrange(a[1])), p, k=R.uniform(a[2], a[3]))
        s.scatter(cnt, k.half + k.c['rail'] + dmin, lambda p, d: k.ext(p) and lim(p + k.o0, d), tr, sep)
    def end(k):
        s, c = k.s, k.c; k.finish_paint(); 'over' in c and c['over'](k); sh, sl = s.shade(s.A, .8); k.img *= sh[..., None]; k.img = mix(k.img, c.get('bank', c['ar']), ss(.45, .8, sl) * .9)
        n, ox, oz, oL, oh, X2, Y2, d2 = s.outerheights(c.get('ok', 5), lambda X, Y: c['far'](k, X, Y), 170); hh = np.asarray(Image.fromarray(oh.astype(np.float32)).resize((1024, 1024), Image.BICUBIC)); gy, gx = np.gradient(hh, oL * s.c / 1024); f = noise(1024, 200, 6, 2); fc = [[v * .84 for v in q] for q in c['fc']]
        o = mix(np.ones((1024, 1024, 3)) * fc[0], fc[1], ss(.4, .6, f)); o = mix(o, fc[2], ss(.35, .8, np.hypot(gx, gy)))
        s.save(k.img, (n, ox, oz, oL, oh, o * np.clip(1 + (gx * .55 - gy * .5) * .5, .6, 1.25)[..., None])); print('  protecciones', k.nb); return s

def far(h, c, sd, base=0):   # sierra suave alrededor
    def f(k, X, Y): L = k.s.L; r = np.hypot(X - L / 2, Y - L / 2) / L; n = noise(X.shape[0], c, sd); return base + 6 + ss(.75, 2.1, r) * h * ss(.42, .8, n) + (n - .5) * 3
    return f
flat = lambda p, f: 0.

def sanjavier():
    k = K('sj', 'brrkart-alcazares', dict(w=9.5, z=flat, seed=11, rail=3.6, hills=(.5, .6), g=([116, 124, 62], [134, 122, 74], [90, 112, 48]), ar=[158, 142, 108], kerb=(RED, WHI, BLU), far=far(60, 8, 3), fc=([128, 122, 74], [104, 116, 60], [128, 116, 92])))
    k.barrier(lambda f, sg, e: [('KPILA_R', 0)] if e and sg < 0 and (f > .965 or f < .06) else [('KTUBO_R', 0)])
    for f in (.985, .02): k.put('KFILA', f, -12.5, 5)
    k.put('KBAR_SJ', .0, -23, 11); k.put('KTALLER_A', .045, -21, 13); k.put('HINCHA', .955, -22, 6) if 0 else None
    k.put('PANTALLA', .085, 17, 7, face=-k.s.T[k.i(.085)], k=.62); k.put('KMETA', .004, 10.5, 2); k.put('KCARTEL_1', .965, -11.5, 3); k.put('KCARTEL_8', .1, -11.5, 3); k.put('KCARTEL_5', .44, 11.5, 3); k.put('KCARTEL_2', .72, 11.5, 3)
    for f, o in ((.17, 14), (.4, -13), (.55, 12), (.69, -13), (.87, -12), (.27, -13)): k.put('KFOCO', f, o, 2.5)
    k.rowout(['CIPRES'], .30, .43, -1 if 1 else 1, 14, 4, k=lambda: k.s.rnd.uniform(.5, .75)); k.rowout(['CIPRES'], .30, .43, 1, 14, 4, k=lambda: k.s.rnd.uniform(.5, .75)); k.rowout(['CIPRES'], .61, .74, 1, 14, 4, k=lambda: k.s.rnd.uniform(.5, .75)); k.rowout(['CIPRES'], .61, .74, -1, 14, 4, k=lambda: k.s.rnd.uniform(.5, .75))
    k.rowout('PALMERA', .06, .16, -1, 17, 13, k=.9); k.put('KRUEDA_R', .88, -7.8, 0); k.put('KSILO', .11, -34, 6); k.put('KNAVE', .93, 42, 19) if 0 else None
    k.trees(160, 14, [('PALMERA', 0, .7, 1.1), PI, ('CIPRES', 0, .7, 1.1), HO], 5); k.trees(120, 30, [('OLIVO', 0, 1, 1.5)], 7)
    return k.end(), dict(name='San Javier', laps=4, lon=-.83, lat=37.79, place='Murcia', desc='Llano y rápido junto al Mar Menor: pianos rojos y blancos, cipreses y la recta del bar')

def benidorm():
    def ground(k, img): m = ss(k.half + 5.2, k.half + 8, k.s.Di); return mix(np.ones_like(img) * [112, 112, 112] * (.92 + .16 * k.n4)[..., None], [124, 112, 84], m) if 0 else mix(img, [112, 112, 113], 1 - ss(k.half + 4, k.half + 5.4, k.s.Di))
    def over(k):   # islas de rayas azules
        s = k.s; m = (s.Di > k.half + 1.9) & (s.Di < k.half + 3.6) & ((s.Ii // 2) % 3 == 0); k.paint(BLU, m * .75)
    k = K('be', 'brrkart-benidorm', dict(w=9.5, z=flat, seed=23, mar=70, rail=3.8, hills=(.6, 1.5), g=([128, 118, 82], [108, 112, 66], [142, 128, 94]), ar=[120, 118, 114], kerb=([196, 88, 58], WHI, BLU), ground=ground, over=over, dust=0, far=far(110, 9, 6), fc=([124, 118, 82], [100, 112, 62], [134, 124, 104])))
    k.barrier(lambda f, sg, e: [('KTUBO_N', 0)] + ([('KCARTEL_%d' % (1 + int(f * 200) % 8), 1.6)] if e and .55 < f < .72 and int(f * 470 / 2) % 4 == 0 else []))
    k.put('KTALLER_W', .02, 22, 13); k.put('KBAR_BE', .965, 21, 9); k.put('PANTALLA', .1, 15, 7, face=-k.s.T[k.i(.08)], k=.6); k.put('KGRADA', .885, 15, 12); k.put('KGRADA', .835, 15, 12); k.put('KFILA', .055, 13, 5); k.put('KMETA', .004, 9.6, 2)
    for f, o in ((.2, 12), (.5, 12), (.66, 13), (.36, -10)): k.put('KFOCO', f, o, 2.5)
    k.rowout('REJA', .1, .5, 1, 12, 6)
    s = k.s; R = s.rnd   # los rascacielos, al fondo
    for q in range(46):
        a = R.uniform(1.9, 4.6) if q < 36 else R.uniform(-.3, .6); r = R.uniform(98, 128); p = np.array([s.L / 2 + math.cos(a) * r * 1.0, s.L / 2 + math.sin(a) * r]); p = np.clip(p, 12, s.L - 14)
        if s.dist(p) < 34 or any(math.hypot(p[0] - z[0], p[1] - z[1]) < z[2] + 9 for z in s.block): continue
        s.put(R.choice(['EDIF_6', 'EDIF_8', 'EDIF_6', 'EDIF_4', 'EDIF_3']), p, s.C[int(s.tree.query(p)[1])] - p, k=R.uniform(.8, 1.35)); s.block.append((*p, 11))
    k.trees(170, 6, [PI, PI, HO, ('PALMERA', 0, .7, 1.1), ('PINO', 0, .6, 1)], 5)
    return k.end(), dict(name='Benidorm', laps=8, lon=-.12, lat=38.55, place='Alicante', desc='Corto y sin respiro, con los rascacielos al fondo y barreras naranjas')

def orihuela():
    s_ = {}
    def over(k):   # islas pintadas de verde y rejilla de salida
        s = k.s; ro = np.where(k.sg > 0, k.off[1][s.Ii], k.off[-1][s.Ii]); ex = np.zeros((IM, IM), bool); st = IM // 256; g = np.array([[k.ext((x * s.px, y * s.px)) for x in range(0, IM, st)] for y in range(0, IM, st)]); ex = np.kron(g, np.ones((st, st))) > 0
        k.paint([74, 124, 92], (~ex) * ss(k.half + 2.3, k.half + 3, s.Di) * .9)
    k = K('oh', 'brrkart-orihuela', dict(w=8.5, z=flat, seed=31, rail=2.7, hills=(.6, .8), g=([142, 130, 88], [122, 122, 72], [156, 140, 100]), ar=[132, 126, 112], kerb=([206, 180, 82], [62, 116, 160], None), kw=1.75, over=over, far=far(45, 8, 13), fc=([146, 132, 90], [122, 124, 72], [142, 128, 100])))
    s = k.s; n = s.n; A = s.C[0]; d = np.hypot(*(s.C - A).T); d[:n // 6] = 1e9; d[-n // 6:] = 1e9; jb = int(d.argmin()); fb = jb / n; print('  la otra recta pasa por', round(fb, 3), 'a', round(float(d[jb]), 1))
    def st(f, sg, e):
        c = 'KRAIL_Y' if int(f * n * s.L / s.L / 5) % 2 else 'KRAIL_A'
        if e and .595 < f < .64: return [('JERSEY_R', 0)] if int(f * n) % 3 != 9 else None
        if e and fb + .015 < f < .56: return [(c.replace('_', '_P'), 0)]
        return [(c, 0)]
    k.barrier(st)
    # montones de ruedas en el vértice de las curvas
    for a, b, m, q in s.curves(1 / 26, 4):
        sg = -1 if q > 0 else 1
        for o in (k.half + 4.9, k.half + 6.2):
            p = s.side(m, sg * o)
            if s.dist(p) > k.half + 4.3 and not k.ext(p): s.put('KMONTON', p, s.T[m]); s.put('KTORRER', p + s.R[m] * sg * 3, s.T[m]) if s.dist(p + s.R[m] * sg * 3) > k.half + 3.8 else None; break
    mid = (A + s.C[jb]) / 2 + s.T[0] * 13;   # un poco después de la pancarta de salida
    s.put('KPASA', mid, s.T[0]); s.block.append((*(A - s.R[0] * 24), 6)); s.block.append((*(s.C[jb] + s.R[0] * 24), 6)); s.block += [(*(A - s.R[0] * 15), 4), (*(s.C[jb] + s.R[0] * 15), 4)]
    p = mid - s.T[jb] * -2.2; s.put('KMARCA', mid - s.T[jb] * 2.4, -s.T[jb])
    # boxes cubiertos, bar y terraza, por fuera de la recta de meta
    k.put('KTALLER_A', .045, -20, 13); k.put('KFILA', .038, -10.6, 5); k.put('KFILA', .052, -10.6, 5); k.put('KBAR_OH', .085, -19, 9)
    for f, o in ((.075, -10.5), (.095, -10.8), (.105, -11.4), (.068, -11.4)): k.put('KSOMBRI', f, o, 1.5)
    k.put('KMONO', .135, -27, 5); k.put('KMONO', .955, -24, 5); k.put('PANTALLA', .5, 0, 0) if 0 else None
    k.rowout('KSETO', .13, .205, -1, 11.6, 1); k.rowout('KCUADROS', .562, .592, -1, 9.4, 1); k.rowout('KRED', .642, .77, -1, 15, 3)
    k.put('KCASA', .475, -17, 8); k.put('KCASA', .805, -18, 8); k.put('KCASA', .54, -18, 8)
    k.rowout(['MXT_HO1', 'MXT_HO5', 'MXT_HO9', 'MXT_HO12'], fb + .02, .56, -1, 15.5, 4, k=lambda: s.rnd.uniform(3, 4.6)); k.rowout(['MXT_HO3', 'MXT_HO7'], .78, .85, -1, 15.5, 4, k=lambda: s.rnd.uniform(3, 4.4))
    for j, (f, o) in enumerate(((.18, -13.5), (.35, -12), (.6, -12.5), (.9, -12))): k.put('KCARTEL_%d' % (j * 2 + 1), f, o, 3)
    for f, o in ((.02, -13), (.16, -14), (.33, -12.5), (.6, -15), (.73, -12), (.88, -13)): k.put('KFOCO', f, o, 2.5)
    R = s.rnd
    for q in range(34):   # urbanizaciones alrededor
        a = R.uniform(0, 6.28); r = R.uniform(.4, .52) * s.L; p = np.clip(np.array([s.L / 2 + math.cos(a) * r, s.L / 2 + math.sin(a) * r]), 10, s.L - 12)
        if s.dist(p) < 38 or any(math.hypot(p[0] - z[0], p[1] - z[1]) < z[2] + 9 for z in s.block): continue
        s.put(R.choice(['EDIF_1', 'EDIF_2', 'KCASA', 'KCASA', 'EDIF_3']), p, s.C[int(s.tree.query(p)[1])] - p, k=R.uniform(.6, .85)); s.block.append((*p, 9))
    k.trees(190, 9, [('PALMERA', 0, .7, 1.15), ('HO', 27, 2.4, 4), ('PI', 18, 1.8, 3), ('PALMERA', 0, .6, 1)], 6)
    return k.end(), dict(name='Orihuela Costa', laps=4, lon=-.72, lat=37.94, place='Alicante', desc='Dos rectas pegadas bajo la pasarela de meta y curvas entre ruedas azules y amarillas')

def lamanga():
    def over(k): k.paint([206, 186, 142], (np.hypot(k.X - k.p(140, 122)[0], k.Y - k.p(140, 122)[1]) < 16) * (k.s.Di > k.half + 1.8) * .9)
    k = K('lm', 'brrkart-lamanga', dict(w=9.5, z=flat, seed=41, rail=3.8, hills=(.4, 1), g=([92, 130, 44], [78, 116, 38], [112, 138, 58]), ar=[128, 124, 104], kerb=(RED, WHI, [96, 168, 200]), kb=1.0, over=over, far=lambda k, X, Y: far(95, 9, 8)(k, X, Y), fc=([146, 134, 92], [122, 124, 74], [126, 116, 96])))
    def st(f, sg, e):
        if not e: return [('KPILA_C' if int(f * 14) % 3 else 'KPILA_N', 0)]
        if f > .95 or f < .06: return [('KPILA_C', 0)]
        if .75 < f < .835: return [('KPILA_R', 0)]
        if .6 < f < .75: return [('KPILA_W', 0)]
        if .835 < f < .95: return [('KTUBO_A', 0)]
        return [('KPILA_A', 0), ('KPILA_N', 1.5)]
    k.barrier(st)
    k.put('KTALLER_R', .79, 22, 13); k.put('KNAVE', .825, 28, 18); k.put('KSILO', .70, 17, 6); k.put('KNAVE', .655, 30, 18); k.put('KBAR_LM', .975, 24, 10); k.put('KFILA', .01, 12.8, 5); k.put('KFILA', .99, 12.8, 5); k.put('KMETA', .003, -9.5, 2); k.put('PANTALLA', .905, 17, 7, face=-k.s.T[k.i(.905)], k=.62)
    for j, f in enumerate((.86, .885, .925)): k.put('KCARTEL_%d' % (1 + j), f, 11.4, 3)
    for f, o in ((.14, -14), (.27, 13), (.36, -14), (.45, 13), (.62, -13), (.5, 14), (.8, -12), (.92, -14)): k.put('KFOCO', f, o, 2.5)
    s = k.s; R = s.rnd
    for q in range(30):   # las torres de La Manga, al nordeste
        p = np.array([R.uniform(s.L * .55, s.L - 14), s.L - R.uniform(9, 30)]) if q % 2 else np.array([s.L - R.uniform(10, 30), R.uniform(s.L * .5, s.L - 14)])
        if s.dist(p) < 34 or any(math.hypot(p[0] - z[0], p[1] - z[1]) < z[2] + 10 for z in s.block): continue
        s.put(R.choice(['EDIF_3', 'EDIF_6', 'EDIF_8']), p, s.C[int(s.tree.query(p)[1])] - p, k=R.uniform(.7, 1)); s.block.append((*p, 11))
    k.trees(170, 9, [('PALMERA', 0, .7, 1.15), HO, PI], 6)
    return k.end(), dict(name='La Manga', laps=4, lon=-.75, lat=37.63, place='Murcia', desc='Muros de ruedas azules y blancas, césped verde y curvas largas que no perdonan')

def finestrat():
    # la ladera del sur queda alta; la recta de boxes, abajo
    zf = lambda x, y, f: 9.5 * (1 - ss(28, 118, y)) + 1.6 * math.sin(x / 34) * .6
    def land(k, x, y, A, D): return A + ss(k.half + 6, 60, D) * (ss(30, -45, y) * 26 + ss(60, 250, y) * -2 + ss(20, -40, x) * 6)
    def over(k):
        s = k.s; Di, Ii, h = s.Di, s.Ii, k.half; ro = np.minimum(k.off[1][Ii], 99); ro = np.where(k.sg > 0, k.off[1][Ii], k.off[-1][Ii]); f = Ii / s.n
        z = (Di > h + 1.75) & (Di < ro + .3) & (((f > .2) & (f < .72)) | (f > .8)); k.paint([74, 152, 200], z * .92); k.paint(WHI, z * (np.abs(Di - (h + 2.6)) < .28) * ((Ii // 3) % 3 == 0) * ((np.abs(f - .285) > .017) | (k.sg > 0)) * ((np.abs(f - .625) > .017) | (k.sg < 0)) * .9)
        pit = (k.sg > 0) & ((f > .955) | (f < .085)) & (Di > h + 1.75) & (Di < h + 6.6); k.paint(GREEN, pit * .95); k.paint(WHI, pit * (np.abs(Di - (h + 2)) < .14))
        k.letters('FINESTRAT', .285, -(h + 3.3), 2.7, flip=False, sp=1.25); k.letters('FINESTRAT', .625, h + 3.3, 2.7, flip=True, sp=1.25); k.letters('BIG RED', .45, h + 5, 4, flip=True) if 0 else None
    k = K('fi', 'brrkart-finestrat', dict(w=9.5, z=lambda p, f: zf(p[0], p[1], f), seed=53, mar=70, rail=4.6, fall=13, hills=(1.6, 2), land=land, g=([146, 124, 78], [120, 118, 58], [166, 140, 94]), ar=[170, 152, 118], bank=[158, 124, 84], kerb=([196, 116, 88], WHI, [62, 132, 190]), kw=1.75, over=over,
        far=lambda k, X, Y: far(150, 8, 21)(k, X, Y) + ss(k.s.L * .3, -k.s.L * .8, Y) * 75, fc=([138, 126, 78], [96, 108, 54], [156, 134, 100])))
    k.off[1] = k.off[1].copy(); n = k.s.n
    for i in list(range(int(.955 * n), n)) + list(range(0, int(.085 * n))):   # boxes: la barrera, más allá del carril verde
        if k.s.dist(k.s.side(i, k.half + 7)) > k.half + 6.8: k.off[1][i] = k.half + 7
    k.barrier(lambda f, sg, e: [('KTUBO_A', 0)] + ([('KPILA_A', .9)] if .2 < f < .27 or .33 < f < .42 else []))
    k.put('KBAR_OH', .03, 27, 9) if 0 else k.put('KTALLER_A', .02, 25, 13); k.put('KFILA', .985, 16, 5); k.put('PANTALLA', .925, 17, 7, face=-k.s.T[k.i(.925)], k=.7); k.put('KMETA', .004, -10.4, 2)
    k.rowout(['KBAND_1', 'KBAND_2', 'KBAND_3'], .04, .085, 1, 14.6, 7); k.put('KGRADA', .675, 19, 12); k.put('KGRADA', .72, 20, 12) if 0 else None
    for q, (x, y) in enumerate(((62, -26), (95, -20), (110, 2))): p = k.p(x, y); k.s.put('KCARTEL_%d' % (1 + q * 2), p, np.array([0., 1.]), k=1.4); k.s.block.append((*p, 5))
    for n_, x, y in (('KLETRAS_K', 118, -34), ('KLETRAS_F', 152, -34)): p = k.p(x, y); k.s.put(n_, p, np.array([0., 1.])); k.s.block.append((*p, 11))
    for f, o in ((.14, 14), (.3, 14), (.5, -13), (.9, 14), (.76, -13)): k.put('KFOCO', f, o, 2.5)
    k.rowout('KSETO', .935, .955, 1, 13, 5); k.put('KRUEDA_Y', .245, 8.2, 0)
    k.trees(330, 7, [PI, PI, ('PINO', 0, .7, 1.2), SE_, HO, ('PINO', 0, .5, .9)], 4.5, lambda p, d: p[1] < 70 or d > 34); k.trees(60, 14, [('ROCK1', 0, .5, 1.2)] if 0 else [SE_], 6)
    return k.end(), dict(name='Finestrat', laps=5, lon=-.19, lat=38.54, place='Alicante', desc='Subes a la ladera, bajas a la recta y vuelta a empezar, entre bandas azules')

def oriokart():
    zf = lambda p, f: 1.5 * (1 - ss(20, 150, p[1])) + 2.0 * ss(60, 5, p[0]) * ss(90, 190, p[1])
    def land(k, x, y, A, D): return A + ss(k.half + 5, 34, D) * (ss(44, -38, x) * 30 + ss(262, 330, y) * 10 * ss(120, 40, x) - ss(140, 200, x) * 1.5)
    k = K('or', 'brrkart-oriokart', dict(w=7.4, z=zf, seed=67, mar=60, rail=2.4, bridge=4.6, fall=8, hills=(1.2, 1), land=land, g=([178, 150, 104], [160, 134, 88], [132, 126, 70]), ar=[178, 160, 124], bank=[188, 122, 70], kerb=(RED, WHI, None), kw=1.3, kr=22,
        over=lambda k: ov(k), far=lambda k, X, Y: far(120, 9, 27)(k, X, Y) + ss(k.s.L * .35, -k.s.L * .7, X) * 110, fc=([120, 116, 70], [92, 106, 54], [160, 128, 88])))
    def ov(k):   # la zona de colores del fondo
        s = k.s; f = s.Ii / s.n; m = (f > .675) & (f < .75) & (s.Di < k.half + 4) & (s.Di > k.half - .5); cs = [[182, 60, 52], [70, 122, 176], [226, 224, 216], [104, 142, 96]]; q = (s.Ii // 7) % 4
        for j in range(4): k.paint(cs[j], m * (q == j) * .85)
        c = 1 - ss(0, 6, np.maximum(np.abs(k.X - k.p(66, 0)[0]) - 38, np.abs(k.Y - k.p(0, 197)[1]) - 37)); k.paint([120, 118, 114], c * (s.Di > k.half + .6) * .8)   # suelo de hormigón bajo la nave
    def st(f, sg, e):
        b = [('KTUBO_R', 0)]
        if e and sg > 0 and .76 < f < .83: return [('KPILA_R', 0)]
        if .66 < f < .76: return b + [('KPIE_M', .75)]
        if .42 < f < .66: return b + ([('KPIE_W', .75)] if e or int(f * 60) % 3 == 0 else [])
        return b + ([('KPIE_Y' if .28 > f or f > .85 else 'KPIE_A', .75)] if e or int(f * 40) % 2 else [])
    k.barrier(st); s = k.s; X0 = s.C[k.cross[0]]
    # la nave: placas de 12 m; columna solo donde no estorba
    for a in range(7):
        for b in range(7):
            p = k.p(30 + a * 12, 161 + b * 12); d, i = s.tree.query(p)
            near = [q for q in range(0, s.n, 2) if k.lift[q] > .5 and np.abs(s.C[q] - p).max() < 6 + k.half + 1.5]
            if near or math.hypot(*(p - X0)) < 17 or p[0] + s.o[0] > 104: continue
            s.put('KTECHO_C' if d > k.half + 1.3 else 'KTECHO', p, np.array([0., 1.]), y=float(max(0, 13.2 - 7 - 0)) if 0 else None); s.block.append((*p, 8.4))
    for f, sg in ((.1, 0), (.18, 0), (.36, 0), (.465, 0), (.925, 0), (.90, 0)):   # ruedas gigantes en el vértice de las horquillas
        i = k.i(f); r = np.arange(i - 12, i + 12) % s.n; i = int(r[np.argmax(np.abs(s.k[r]))]); q = -1 if s.k[i] > 0 else 1; o = min(k.off[q][i] - 0.2 + 1.6, 1 / abs(s.k[i]) * .92); p = s.side(i, q * o); s.dist(p) > k.half + 1.4 and s.put('KRUEDA_R' if f in (.18, .925, .465) else 'KRUEDA_Y', p, s.T[i], k=.9)
    k.put('KGRUA', .985, 22, 9); k.put('KBAR_OH', .025, 21, 9); k.put('KFILA', .97, 13, 5); k.put('KMETA', .012, -9, 2); k.put('KPERGOLA', .035, 10.5, 3); k.put('KNAVE', .93, -46, 17) if 0 else None
    k.put('KCARTEL_2', .915, 9.5, 3); k.put('KCARTEL_1', .945, 9.5, 3); k.put('KCARTEL_6', .008, 9.2, 3); k.put('KCARTEL_7', .86, 9.5, 3)
    k.rowout('KVERJA', .03, .13, 1, 10.5, 4); k.rowout('KVERJA', .245, .30, 1, 10.5, 4); k.rowout('KVERJA', .345, .39, 1, 10.5, 4); k.rowout(['KBAND_1', 'KBAND_2', 'KBAND_3'], .04, .4, 1, 12.2, 17)
    for f, o in ((.13, 0),): 
        for a, b in ((74, 100), (79, 102), (70, 96)): p = k.p(a, b); s.dist(p) > k.half + 1.5 and s.put('KBIDON', p)
    for f, o in ((.07, 13), (.28, 12), (.8, 10.5), (.86, -9), (.72, 11)): k.put('KFOCO', f, o, 2.5)
    k.trees(360, 8, [PI, PI, ('PINO', 0, .7, 1.2), ('PINO', 0, .5, 1), HO], 4.5, lambda p, d: p[0] < 40 or p[1] > 255 or d > 45)
    return k.end(), dict(name='Oriokart', laps=4, lon=-.94, lat=38.11, place='Alicante', bridge=True, bridgeFirst=True, bridgeH=4.6, desc='Puente, nave cubierta y curvas imposibles entre ruedas de colores, al pie de la sierra')

F2 = {'sj': sanjavier, 'be': benidorm, 'oh': orihuela, 'lm': lamanga, 'fi': finestrat, 'or': oriokart}
def main():
    CF = H + '/pistas.json'; T = json.load(open(CF)) if os.path.exists(CF) else {}
    for q in (sys.argv[1:] or list(F2)):
        if q not in F2: continue
        s, m = F2[q](); T[q] = {'v': 1, 'brr': 'track', 'id': s.id, 'map': s.id, 'author': 'Big Red Report', 'pid': 'brr', 'hd': 1, 'kind': 'kart', 'base': 'CITY1', 'w': s.w, 'cellK': s.c / 8, 'road': [[round(float(a / s.c), 2), round(float(b / s.c), 2)] for a, b in s.road], 'ground': 'mx/' + s.id + '.jpg', 'outer': s.outer, 'objs': [], 'nitros': 0, 'surf': 'asfalto', 'roadTile': 0, 'rev': 10, 'skid': 1, 'kerbs': 0, 'off': 'tierra', 'paved': round(1.9 / s.c, 3), 'hora': 'dia', 'placeName': m['place'], **m}
    json.dump(T, open(CF, 'w')); L = [T[q] for q in F2 if q in T]
    for t in L:
        f = H + '/portadas/' + t['id'] + '.jpg'
        if os.path.exists(f): t['cover'] = 'data:image/jpeg;base64,' + base64.b64encode(open(f, 'rb').read()).decode()
    open(G + '/js/kart_data.js', 'w').write('// Circuitos de karts (terreno, suelo pintado y objetos en mx/<mapa>.js). Trazados inspirados en kartódromos de Murcia y Alicante (OpenStreetMap y vueltas grabadas). Generado con tools/karts/build_kart.py\n"use strict";\nwindow.BRR = window.BRR || {}; BRR.BUILTIN_TRACKS = (BRR.BUILTIN_TRACKS || []).concat(' + json.dumps(L, ensure_ascii=False, separators=(',', ':')) + ');\nBRR.KART_TRACKS = [' + ', '.join("{ id: '%s', name: '%s', place: '%s', laps: %d }" % (t['id'], t['name'], t['place'], t['laps']) for t in L) + '];\n')
if __name__ == '__main__': main()
