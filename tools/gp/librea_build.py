# Coches del Grand Prix: malla low-poly (la que mandó el usuario) con una textura nueva por coche, dibujada aquí de cero: decoración propia,
# cristales, faros, rejillas y escapes. No se usa ningún píxel de las texturas de los modelos. Uso: python3 librea_build.py <carpeta de modelos> <salida .js> [carpeta de vistas]
import sys, os, json, base64, struct, io, math, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import rr64
from PIL import Image, ImageDraw, ImageFont, ImageFilter
SRC, OUT = sys.argv[1], sys.argv[2]; PREV = sys.argv[3] if len(sys.argv) > 3 else None
N, SS = 1024, 2; FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-BoldOblique.ttf'
hx = lambda s: np.array([int(s[i:i + 2], 16) for i in (0, 2, 4)], float) / 255
# ---------- piezas (cristales, faros, rejillas…): formas en píxeles de la textura del modelo ----------
def R(k, x0, y0, x1, y1, r=1.5): return (k, 'r', (x0, y0, x1, y1), r)
def C(k, x, y, r): return (k, 'c', (x, y, r), 0)
def P(k, *p): return (k, 'p', p, 0)
def L(*p): return ('line', 'l', p, 0.55)
def mir(S, w=128):
    o = []
    for k, t, q, r in S:
        if t == 'r': q = (w - q[2], q[1], w - q[0], q[3])
        elif t == 'c': q = (w - q[0], q[1], q[2])
        else: q = tuple((w - x, y) for x, y in q)
        o.append((k, t, q, r))
    return o
both = lambda S: S + mir(S)
lampU = [R('black', 4, 1, 21, 19, 6), C('head', 12.5, 6.8, 5.4), C('head', 12.5, 14.6, 3.2)]
sideU = [L((16, 0), (28, 25), (69, 27), (74, 25), (74, 0)), R('black', 70, 3, 76, 5.2, 1)]
sideB = [L((61, 0), (61, 12)), P('black', (69, 13), (78, 13), (78, 22), (73, 27), (69, 20))]
sideM = [L((20, 0), (20, 20), (24, 24), (69, 24)), *[P('black', (57 + 5 * i, 12), (59.6 + 5 * i, 12), (63 + 5 * i, 25), (60.4 + 5 * i, 25)) for i in range(3)]]
sideR = [L((55, 0), (55, 27), (58, 30), (110, 30)), R('black', 104, 10, 110.5, 30, 2.5)]
PCS = {
 # Ultra Rojo
 '1D3F1FF9': [P('black', (21, 27), (25, 19), (36, 6), (43.6, 4), (43.6, 27)), R('glass', 44, 4, 100, 27, 3), R('glass', 107, 4, 140, 27, 3)],
 '1EF3072B': [R('black', 36, 19, 92, 29, 4), *both([R('black', 13, 9, 26, 36, 5), C('pipe', 19.5, 16.5, 5)])], '32F8FB24': [R('black', 31, 12, 97, 18, 1)], '34D17F74': [L((33, 0), (33, 32)), L((95, 0), (95, 32))],
 '477BC893': [R('mesh', 31, -4, 97, 9.5, 2), R('mesh', 37, 18, 91, 34, 4), *both([R('head', 13, 4, 25, 8, 1.6)])], 'B94F6E7': sideU, '4F056447': mir(sideU),
 '56C51D55': [R('mesh', 29, 8, 99, 20, 2), *both([R('black', 2, 7, 28, 21, 5), C('tail', 20, 13.8, 5.6), C('amber', 8.6, 13.8, 4)])], '77A7384B': [*both(lampU), R('mesh', 31, 21.5, 97, 40, 3)], '6731E1F8': [R('glass', 7, 43, 57, 57, 2)],
 # Rayo Azul
 '2AEC7F1A': [R('glass', 35, 3.5, 96, 31, 5), R('glass', 99, 3.5, 140, 31, 4)], '414967BC': [*both([R('black', 8.5, 3, 31, 9, 1.5), R('head', 10, 3.8, 21.5, 8.2, 1), R('amber', 22.5, 3.8, 29.5, 8.2, 1), R('mesh', 33, 3, 62, 13.5, 2.5), P('mesh', (9, 11), (33, 11), (33, 20), (19, 20), (9, 15))]), P('mesh', (33, 24), (43, 17), (85, 17), (95, 24))],
 '42CBC62F': [P('black', (38, 33), (41, 21.5), (87, 21.5), (90, 33)), *[C('pipe', x, 26.8, 4) for x in (44.5, 56, 72, 83.5)], *both([R('black', 4, 9, 32, 12, 1), R('black', 4, 17, 32, 20, 1)])], '4C2A142C': sideB, '547824F7': mir(sideB),
 '7D06ACB7': [R('black', 4, 6.8, 124, 18, 4), P('mesh', (33, 14), (36, 21.5), (92, 21.5), (95, 14)), R('tail', 33, 10.6, 95, 13, .5), *both([R('tail', 5.5, 8, 33.5, 13.2, 1.5), R('head', 20, 14, 33, 16.6, .8)])], 'DD7B798': [L((33, 0), (33, 26)), L((95, 0), (95, 26)), R('black', 34, 27, 61, 31, 1.5), R('black', 67, 27, 94, 31, 1.5)],
 'E405E6C': [L((33, 0), (33, 32)), L((95, 0), (95, 32)), *both([R('black', 40, 5.5, 58, 8.8, 1), R('black', 40, 11.5, 58, 14.8, 1)])], 'F222B25': [R('glass', 8, 35, 56, 63.4, 5)],
 # Mandarina
 '3867CC62': [R('black', 44, 1.5, 84, 5, 1), *both([R('black', 13, 19, 37, 31, 2), C('pipe', 19.4, 25, 4.4), C('pipe', 30.6, 25, 4.4)])], '47E8F4BA': [L((29, 3), (29, 29), (99, 29), (99, 3)), R('black', 33, 2, 95, 4.6, 1), R('black', 33, 7, 95, 9.6, 1), R('black', 33, 12, 95, 14.6, 1)],
 '48F1E079': [L((26.5, 0), (26.5, 32)), L((101.5, 0), (101.5, 32))], '611EC35': sideM, '49CBFD85': mir(sideM), '5289E12': [R('mesh', 38, 8, 90, 21, 2), *both([R('black', 2, 8, 37, 22, 2), C('amber', 8.5, 15, 4.6), C('tail', 19.5, 15, 4.6), C('tail', 30.5, 15, 4.6)])],
 '55656EF4': [R('glass', 30, 3, 75, 29, 3), R('glass', 81, 3, 118, 29, 3)], '6DCA9890': [*both([R('black', 2, 1, 23, 21, 2.5), C('head', 7.8, 9.5, 4), C('head', 17.2, 9.5, 4), R('amber', 5, 15.5, 20, 18.5, 1)]), L((26.5, 0), (26.5, 18), (28.5, 20), (99.5, 20), (101.5, 18), (101.5, 0))],
 '76C13F72': [R('mesh', 50, 4, 78, 17, 2), *both([R('amber', 30, 5, 41, 8, 1), R('black', 26, 12, 43, 16, 1.2), R('black', 30, 19, 43, 22, 1.2)])], 'D11C440': [R('glass', 4, 42, 60, 62, 3)],
 # Ryukyu
 '31A001B9': mir(sideR), '1820E9E9': sideR, '2EC22235': [R('glass', 5, 35, 60, 63, 6)], '30ECEFBC': [R('black', 2.5, 6, 125.5, 17, 3), R('mesh', 25, 8, 103, 16, 1), *both([R('tail', 4, 7.2, 23.5, 15.8, 2), R('amber', 3, 18.8, 14, 21.4, .6), R('head', 15, 18.8, 24, 21.4, .6)])],
 '4024C16B': [P('black', (33, 33), (35, 22), (93, 22), (95, 33)), *[C('pipe', x, 27.6, 4.2) for x in (42.5, 53.5, 74.5, 85.5)], *both([R('black', 3, 7, 24.5, 10, 1), R('black', 3, 13, 24.5, 16, 1)])], '46C4FEE1': [R('glass', 26, 2, 68, 30, 4), R('glass', 78, 2, 126, 30, 4)],
 '4ECF99FD': [*both([R('black', 9, 3.6, 24.5, 21.4, 3), R('head', 10.4, 5, 23.1, 20, 2)]), L((21, 0), (24, 14), (33, 20.4), (95, 20.4), (104, 14), (107, 0))], '5563D144': [P('mesh', (32, 6), (96, 6), (96, 14), (86, 17), (42, 17), (32, 14)), *both([R('amber', 9, 8.6, 20, 13, 1), P('mesh', (9, 18), (25, 18), (49, 23), (49, 27), (9, 27))])], '66D986EA': [L((21.5, 0), (21.5, 32)), L((107, 0), (107, 32))], '1F45E92F': [], '3A7B85A9': [], '948440C': [],
}
def piece(tn, w, h, K=16):   # -> rgb, alfa, luz (3 = faro o piloto)
    im = Image.new('RGBA', (w * K, h * K), (0, 0, 0, 0)); lt = Image.new('L', im.size, 0); D = ImageDraw.Draw(im); DL = ImageDraw.Draw(lt)
    for k, t, q, r in PCS.get(tn, []):
        m = Image.new('L', im.size, 0); d = ImageDraw.Draw(m)
        if t == 'r': d.rounded_rectangle([v * K for v in q], r * K, fill=255); bb = q
        elif t == 'c': d.ellipse([(q[0] - q[2]) * K, (q[1] - q[2]) * K, (q[0] + q[2]) * K, (q[1] + q[2]) * K], fill=255); bb = (q[0] - q[2], q[1] - q[2], q[0] + q[2], q[1] + q[2])
        elif t == 'p': d.polygon([(x * K, y * K) for x, y in q], fill=255); bb = (min(x for x, _ in q), min(y for _, y in q), max(x for x, _ in q), max(y for _, y in q))
        else: D.line([(x * K, y * K) for x, y in q], fill=(14, 14, 18, 255), width=int(r * K), joint='curve'); continue
        yy, xx = np.mgrid[0:h * K, 0:w * K] / K; u = np.clip((xx - bb[0]) / max(1e-6, bb[2] - bb[0]), 0, 1); v = np.clip((yy - bb[1]) / max(1e-6, bb[3] - bb[1]), 0, 1)
        if k == 'glass':   # luna oscura con reflejo diagonal
            c = np.stack([.035 + .10 * (1 - v) ** 2, .045 + .13 * (1 - v) ** 2, .065 + .17 * (1 - v) ** 2], -1); s = (u * (bb[2] - bb[0]) + v * (bb[3] - bb[1]) * .8); W0 = bb[2] - bb[0]
            for a, b in ((.30, .42), (.46, .50)): c = c + (((s > W0 * a) & (s < W0 * b))[..., None]) * np.array([.07, .09, .11])
        elif k == 'black': c = np.full((h * K, w * K, 3), .035)
        elif k == 'mesh': g = (((xx * 1.0 + yy) % 2.4 < .5) | ((xx - yy) % 2.4 < .5)); c = np.where(g[..., None], .13, .03) * np.ones(3)
        elif k == 'head': e = np.hypot(u - .5, v - .5); c = np.clip(np.stack([1.02 - e * .5, 1.02 - e * .42, 1.05 - e * .3], -1), 0, 1)
        elif k == 'tail': e = np.hypot(u - .5, v - .5); c = np.stack([1 - e * .5, .10 - e * .08, .09 - e * .08], -1).clip(0, 1)
        elif k == 'amber': e = np.hypot(u - .5, v - .5); c = np.stack([1 - e * .2, .58 - e * .3, .05 + 0 * e], -1)
        elif k == 'pipe': e = np.hypot(u - .5, v - .5) * 2; c = np.where((e > .72)[..., None], np.array([.72, .74, .78]) * (1.25 - v[..., None] * .6), .02).clip(0, 1)
        im.paste(Image.fromarray((c * 255).astype(np.uint8)), (0, 0), m)
        if k in ('head', 'tail', 'amber'): DL.bitmap((0, 0), m, fill=255)
        else: lt.paste(0, (0, 0), m)
    return np.asarray(im).astype(float) / 255, np.asarray(lt).astype(float) / 255
# ---------- decoración: funciones de la posición sobre el coche ----------
class Cv:   # lienzo en metros (a: adelante -> atrás; b: alto o ancho), para números y dibujos
    def __init__(s, a0, a1, b0, b1, k=360): s.o = (a0, a1, b0, b1, k); s.i = Image.new('L', (int((a1 - a0) * k), int((b1 - b0) * k)), 0); s.d = ImageDraw.Draw(s.i)
    def xy(s, a, b): return ((a - s.o[0]) * s.o[4], (s.o[3] - b) * s.o[4])
    def poly(s, *p, f=255): s.d.polygon([s.xy(*q) for q in p], fill=f); return s
    def text(s, t, a, b, h, f=255, w=0, fl=False, rot=0):
        k = s.o[4]; F = ImageFont.truetype(FONT, int(h * k * 1.37)); bb = F.getbbox(t, stroke_width=int(w * k)); im = Image.new('L', (bb[2] - bb[0], bb[3] - bb[1]), 0); ImageDraw.Draw(im).text((-bb[0], -bb[1]), t, font=F, fill=255, stroke_width=int(w * k))
        if fl: im = im.transpose(Image.FLIP_LEFT_RIGHT)
        if rot: im = im.rotate(rot, expand=True)
        x, y = s.xy(a, b); s.i.paste(f, (int(x - im.width / 2), int(y - im.height / 2)), im); return s
    def at(s, a, b): A = np.asarray(s.i); x = ((a - s.o[0]) * s.o[4]).astype(int); y = ((s.o[3] - b) * s.o[4]).astype(int); ok = (x >= 0) & (y >= 0) & (x < A.shape[1]) & (y < A.shape[0]); return np.where(ok, A[y.clip(0, A.shape[0] - 1), x.clip(0, A.shape[1] - 1)] / 255., 0)
def put(c, m, col): m = np.asarray(m, float)[..., None]; return c * (1 - m) + np.asarray(col) * m
def grad(t, *cs): t = np.clip(t, 0, 1) * (len(cs) - 1); i = np.minimum(t.astype(int), len(cs) - 2); A = np.array(cs); f = (t - i)[..., None]; return A[i] * (1 - f) + A[i + 1] * f
WHITE, INK = hx('f6f8ff'), hx('0b0c14')
def numbers(c, g, num, col, edge, za, yb, h, roof):   # dorsal en las puertas (legible por los dos lados) y en el techo
    for sd, fl in ((-1, False), (1, True)):   # lado izquierdo: morro a la izquierda; derecho: al revés
        A = Cv(-2.6, 2.6, -.1, 1.5).text(num, za, yb, h, w=.028, fl=fl); B = Cv(-2.6, 2.6, -.1, 1.5).text(num, za, yb, h, fl=fl); s = g['side'] & (np.sign(g['x']) == sd)
        c = put(c, A.at(g['z'], g['y']) * s, edge); c = put(c, B.at(g['z'], g['y']) * s, col)
    A = Cv(-1.2, 1.2, -1.2, 1.2).text(num, 0, 0, .5, w=.026); B = Cv(-1.2, 1.2, -1.2, 1.2).text(num, 0, 0, .5); u, v = g['x'], -(g['z'] - roof)   # techo: se lee desde atrás
    s = g['top'] & (g['y'] > .85) & (abs(v) < .45); c = put(c, A.at(u, v) * s, edge); return put(c, B.at(u, v) * s, col)
def words(c, g, t, za, yb, h, col, hood=None):
    for sd, fl in ((-1, False), (1, True)): c = put(c, Cv(-2.6, 2.6, -.1, 1.5).text(t, za, yb, h, fl=fl).at(g['z'], g['y']) * (g['side'] & (np.sign(g['x']) == sd)), col)
    if hood: u, v = g['x'], -(g['z'] - hood[0]); c = put(c, Cv(-1.2, 1.2, -1.2, 1.2).text(hood[1], 0, 0, hood[2]).at(-u, -v) * (g['top'] & (g['y'] < .9) & (g['z'] < 0)), col)   # capó: se lee desde delante
    return c
def ultra(g):   # rojo -> magenta -> violeta, cuchilladas negras y cian
    x, y, z = g['x'], g['y'], g['z']; ax = abs(x); s = z + y * .75 - ax * .25
    c = grad((s + 1.6) / 4.0, hx('ff1424'), hx('ff1230'), hx('ff1470'), hx('c012ff'), hx('5a18ff'))
    for a, w, col in ((.95, .34, INK), (1.38, .10, hx('00e8ff')), (1.60, .05, WHITE), (1.80, .22, INK), (2.12, .06, hx('00e8ff'))): c = put(c, (s > a) & (s < a + w), col)
    f = abs(ax - .33 - .10 * (z + 2)) ; c = put(c, g['top'] & (z < -.55) & (f < .055), WHITE); c = put(c, g['top'] & (z < -.55) & (abs(ax - .47 - .10 * (z + 2)) < .025), hx('00e8ff'))
    c = words(c, g, 'BIG RED', -.1, .245, .07, WHITE); return c, '07', WHITE, INK
def rayo(g):   # azul eléctrico con rayos amarillos y cian
    x, y, z = g['x'], g['y'], g['z']; ax = abs(x); c = grad((z + 2.2) / 4.4, hx('00b4ff'), hx('0a62ff'), hx('1228ff'), hx('2a10b8'))
    def bolt(a, b, o, w): zig = np.interp(a, [-2.3, -1.35, -1.15, -.1, .12, 1.1, 1.3, 2.4], [.30, .52, .34, .60, .36, .66, .46, .80]) + o; return abs(b - zig) < w * np.interp(a, [-2.3, -1, 1, 2.3], [.25, .8, 1.1, 1.5])
    sd = ~g['top']; c = put(c, sd & bolt(z, y, -.02, .135), INK); c = put(c, sd & bolt(z, y, 0, .095), hx('ffe600')); c = put(c, sd & bolt(z, y, .012, .035), WHITE)
    t = np.interp(z, [-2.3, -1.6, -1.45, -.9, -.75, 0, .3, 1.2, 1.35, 2.3], [.10, .42, .22, .55, .34, .46, .5, .42, .62, .5]); c = put(c, g['top'] & (abs(ax - t) < .10), INK); c = put(c, g['top'] & (abs(ax - t) < .068), hx('00f0ff')); c = put(c, g['top'] & (abs(ax - t) < .024), WHITE)
    c = words(c, g, 'VOLTIO', -.2, .245, .07, hx('00f0ff')); return c, '23', WHITE, INK
def manda(g):   # naranja que se deshace en puntos hacia el violeta, con franja turquesa
    x, y, z = g['x'], g['y'], g['z']; ax = abs(x); c = grad((z + 2.2) / 3.4, hx('ffb000'), hx('ff7a00'), hx('ff4a00'))
    a = np.where(g['top'], x, y); p = .135; sh = (np.floor(z / (p * .866)) % 2) * .5; u = (a / p + sh) % 1 - .5; v = (z / (p * .866)) % 1 - .5; r = np.clip((z - .15 + .25 * np.sin(a * 2.4)) / 1.55, 0, 1.2) * .78
    c = put(c, np.hypot(u, v * .866) < r, hx('6a11ff')); c = put(c, (z > 1.55 + .1 * np.sin(a * 5)), hx('6a11ff'))
    w = .19 + .10 * np.sin((z + 2) * 1.35); c = put(c, ~g['top'] & (abs(y - w - .06) < .075), WHITE); c = put(c, ~g['top'] & (abs(y - w - .06) < .05), hx('00e0b8'))
    c = put(c, g['top'] & (z < -.5) & (ax < .24) & (ax > .17), WHITE); c = put(c, g['top'] & (z < -.5) & (ax < .15), hx('00e0b8')); c = words(c, g, 'ZUMO', -.28, .32, .07, hx('3a0a90')); return c, '36', WHITE, hx('3a0a90')
def ryukyu(g):   # verde neón con olas turquesa y azules y hexágonos
    x, y, z = g['x'], g['y'], g['z']; ax = abs(x); c = grad((z + 2.2) / 4.4, hx('b4ff00'), hx('3dff2a'), hx('00e65a'), hx('00c878'))
    b = np.where(g['top'], .95 - ax * .55, y); q = lambda o, A, f, ph: b < o + (z + 2) * .13 + A * np.sin(z * f + ph)
    for o, A, f, ph, col in ((.36, .07, 3.0, .4, WHITE), (.315, .07, 3.0, .4, hx('00d8ff')), (.20, .06, 3.6, 1.7, WHITE), (.165, .06, 3.6, 1.7, hx('0a5cff')), (.02, .05, 4.2, .2, hx('1a18a0'))): c = put(c, ~g['top'] & q(o, A, f, ph), col)
    p = .17; u, v = x / p, z / p; e = np.full(x.shape, 9.); 
    for ou, ov in ((0, 0), (.5, .866)): du = (u - ou + .5) % 1 - .5; dv = (v - ov + .866) % 1.732 - .866; e = np.minimum(e, np.maximum(abs(du), abs(du) * .5 + abs(dv) * .866))
    c = put(c, g['top'] & (e > .43) & (z < -.45), hx('0a5c30')); c = put(c, g['top'] & (abs(ax - .56 - .1 * np.sin(z * 2)) < .07), WHITE); c = put(c, g['top'] & (abs(ax - .56 - .1 * np.sin(z * 2)) < .045), hx('ff2bd0'))
    c = words(c, g, 'MAREA', -.2, .26, .07, WHITE); return c, '54', WHITE, hx('10107a')
CARS = [('RRULTRA', 'Ultra_64', ultra, dict(za=-.12, yb=.50, h=.32)), ('RRAZUL', 'Blue_Mappy', rayo, dict(za=-.22, yb=.49, h=.32)), ('RRMANDA', 'Micro_Mouse_Mappy', manda, dict(za=-.3, yb=.55, h=.30)), ('RRRYUKYU', 'RT_Ryukyu', ryukyu, dict(za=-.2, yb=.51, h=.32))]
tf = lambda v: (-v[0], v[1], -v[2]); out = {}
for key, d, liv, NB in CARS:
    T = rr64.load(os.path.join(SRC, d)); wb = []
    for c in rr64.comps(T):
        Q = np.array([v for i in c for v in T[i][:3]]); mn, mx = Q.min(0), Q.max(0)
        if 15 <= len(c) <= 40 and mn[1] < .1 and .5 < mx[1] - mn[1] < 1: wb.append((mn, mx))
    assert len(wb) == 4
    inw = lambda t: any(all(mn[a] - (.08, .1, .12)[a] <= v[a] <= mx[a] + (.08, .12, .12)[a] for v in t[:3] for a in range(3)) for mn, mx in wb)
    body = [t for t in T if not inw(t) and max(v[1] for v in t[:3]) > .03 and t[4] > .3]
    # cuadrados de las ruedas del modelo (planos, por fuera de la carrocería): fuera; el hueco de las ruedas y lo de debajo, a un solo color
    WT = {'1458B394', '23C61CA3', '751AB364', '61786B40'}; tname = lambda t: (t[7] or '').replace('.png', '').replace('_c', '')
    body = [t for t in body if not (tname(t) in WT and np.ptp([v[0] for v in t[:3]]) < .01 and np.ptp([u[0] for u in t[6]]) > .5)]
    tri = []; plain = []
    for t in body:
        p = np.array([tf(v) for v in t[:3]]); n = np.cross(p[1] - p[0], p[2] - p[0]); a = np.linalg.norm(n)
        if a < 1e-7: continue
        n = n / a; k = int(np.argmax(abs(n) * np.array([1, 1.15, 1.0]))); (plain if tname(t) in WT or tname(t) == '7D22F283' else tri).append(dict(p=p, n=n, a=a, view=k * 2 + (n[k] > 0), t=t))
    # islas: triángulos vecinos que miran al mismo lado
    par = list(range(len(tri)))
    def f(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    E = {}
    for i, q in enumerate(tri):
        ks = [tuple((v * 1000).round().astype(int)) for v in q['p']]
        for a in range(3): e = tuple(sorted((ks[a], ks[(a + 1) % 3]))) + (q['view'],); (par.__setitem__(f(i), f(E[e])) if e in E else E.__setitem__(e, i))
    G = {}
    for i in range(len(tri)): G.setdefault(f(i), []).append(i)
    AX = {0: (2, 1), 1: (1, 2)}; isl = []
    for ids in G.values():
        k = tri[ids[0]]['view'] // 2; ua, va = (2, 1) if k == 0 else (2, 0) if k == 1 else (0, 1); q = np.array([tri[i]['p'] for i in ids]).reshape(-1, 3); isl.append(dict(ids=ids, ua=ua, va=va, u0=q[:, ua].min(), v0=q[:, va].min(), w=np.ptp(q[:, ua]), h=np.ptp(q[:, va])))
    isl.sort(key=lambda s: -s['h'])
    def pack(D):
        x = y = 2; H = 0; pos = []
        for s in isl:
            w, h = math.ceil(s['w'] * D) + 5, math.ceil(s['h'] * D) + 5
            if x + w > N - 1: x = 2; y += H; H = 0
            pos.append((x + 2, y + 2)); x += w; H = max(H, h)
            if w > N - 3 or y + H > N - 1: return None
        return pos
    D = 340
    while not pack(D): D -= 2
    pos = pack(D); S = N * SS; pm = np.full((S, S, 3), np.nan); nm = np.zeros((S, S, 3)); uvt = np.zeros((S, S, 2)); tid = np.full((S, S), -1, int); tns = []; uvs = [None] * len(tri)
    for s, (x0, y0) in zip(isl, pos):
        for i in s['ids']:
            q = tri[i]; P2 = np.stack([(q['p'][:, s['ua']] - s['u0']) * D + x0, (q['p'][:, s['va']] - s['v0']) * D + y0], 1); uvs[i] = P2 / N; A = P2 * SS
            lo = np.floor(A.min(0) - 3).astype(int).clip(0, S - 1); hi = np.ceil(A.max(0) + 3).astype(int).clip(0, S - 1); yy, xx = np.mgrid[lo[1]:hi[1] + 1, lo[0]:hi[0] + 1]; xc, yc = xx + .5, yy + .5
            den = (A[1, 1] - A[2, 1]) * (A[0, 0] - A[2, 0]) + (A[2, 0] - A[1, 0]) * (A[0, 1] - A[2, 1])
            if abs(den) < 1e-6: continue
            b0 = ((A[1, 1] - A[2, 1]) * (xc - A[2, 0]) + (A[2, 0] - A[1, 0]) * (yc - A[2, 1])) / den; b1 = ((A[2, 1] - A[0, 1]) * (xc - A[2, 0]) + (A[0, 0] - A[2, 0]) * (yc - A[2, 1])) / den; b2 = 1 - b0 - b1
            ins = (b0 >= 0) & (b1 >= 0) & (b2 >= 0); L0 = [np.linalg.norm(A[(j + 1) % 3] - A[(j + 2) % 3]) for j in range(3)]; di = np.minimum(np.minimum(b0 * abs(den) / L0[0], b1 * abs(den) / L0[1]), b2 * abs(den) / L0[2])
            m = ins | ((di > -4.2) & (tid[yy, xx] < 0)); B = np.stack([b0, b1, b2], -1)
            pm[yy[m], xx[m]] = B[m] @ q['p']; nm[yy[m], xx[m]] = q['n']; tn = q['t'][7]; tn = (tn or '').replace('.png', '').replace('_c', '')
            if tn not in tns: tns.append(tn)
            uvt[yy[m], xx[m]] = B[m] @ np.array(q['t'][6] or [(0, 0)] * 3); tid[yy[m], xx[m]] = np.where(ins[m], tns.index(tn), np.where(tid[yy[m], xx[m]] < 0, tns.index(tn), tid[yy[m], xx[m]]))
    ok = tid >= 0; p = pm[ok]; n = nm[ok]; an = abs(n); top = (an[:, 1] > an[:, 0]) & (an[:, 1] > .38) & (an[:, 1] * 1.3 > an[:, 2] * .6); side = (an[:, 0] >= an[:, 1]) & (an[:, 0] > an[:, 2] * .8)
    g = dict(x=p[:, 0], y=p[:, 1], z=p[:, 2], top=top, side=side); c, num, nc, ne = liv(g); c = np.clip(c, 0, 1)
    # tira RGB (se anima en el juego): por los bajos, todo alrededor, y en el borde del alerón
    yt = g['y']; led = np.zeros(len(p), bool); al = an[:, 1] < .75   # el canto de abajo de cada costado, del morro y de la trasera (no en los pasos de rueda)
    for vw, co, sg in ((side, g['z'], n[:, 0]), (~side & al, g['x'], n[:, 2])):
        for sd in (-1, 1):
            m = np.where(vw & al & (np.sign(sg) == sd) & (yt < .5) & (~np.isin(np.array(tns)[tid[ok]], ['7D22F283'])))[0]; b = np.floor(co[m] / .04).astype(int); bb = b - b.min(); lo = np.full(bb.max() + 1, 9.); np.minimum.at(lo, bb, yt[m]); base = np.median(lo[lo < 9]); led[m] |= (yt[m] < lo[bb] + .052) & (lo[bb] < base + .13)
    mxy = g['y'].max()
    led |= (g['y'] > mxy - .055) & (g['z'] > .8) & (an[:, 2] > .6)
    rz = np.median(g['z'][(g['y'] > np.percentile(g['y'][abs(g['z']) < .6], 97)) & (abs(g['z']) < .9) & top]) if key else 0
    c = numbers(c, g, num, nc, ne, roof=rz, **NB); under = n[:, 1] < -.6; c = put(c, under, INK); dark = np.zeros(len(p), bool)
    kind = np.zeros(len(p), np.uint8); led &= ~under; c[led] = hx('ff00a0'); kind[led] = 2; ti = tid[ok]; uv = uvt[ok]
    for k, tn in enumerate(tns):
        m = ti == k
        if tn == '7D22F283' or tn not in PCS: c[m] = INK; kind[m] = 1; print(' negro:', tn, m.sum()); continue
        w, h = (64, 64) if tn in ('6731E1F8', 'F222B25', 'D11C440', '2EC22235') else (128, 24) if tn in ('56C51D55', '77A7384B', '414967BC', '7D06ACB7', '5289E12', '6DCA9890', '30ECEFBC', '4ECF99FD') else (128, 32)
        A, LT = piece(tn, w, h); H, W = A.shape[:2]; U = uv[m]; ix = np.clip(U[:, 0] * W, 0, W - 1).astype(int) if U[:, 0].max() < 1.02 and U[:, 0].min() > -.02 else (U[:, 0] % 1 * W).astype(int); iy = np.clip((1 - U[:, 1]) * H, 0, H - 1).astype(int) if U[:, 1].max() < 1.02 and U[:, 1].min() > -.02 else ((1 - U[:, 1] % 1) * H).astype(int) % H
        q = A[iy, ix % W]; al = q[:, 3:4]; c[m] = c[m] * (1 - al) + q[:, :3] * al; kk = kind[m]; kk[al[:, 0] > .5] = 1; kk[LT[iy, ix % W] > .5] = 3; kind[m] = kk
    spots = {}
    for nm, sg in (('headl', -1), ('brk', 1)):   # dónde están los faros y los pilotos (para los haces y el brillo al frenar)
        m = (kind == 3) & (g['z'] * sg > .8) & ((c[:, 2] > .8) if sg < 0 else (c[:, 1] < .2)) & (g['y'] > .25); L2 = []
        for sd in (-1, 1): q = p[m & (np.sign(p[:, 0]) == sd)]; L2.append(q.mean(0).round(3).tolist())
        spots[nm] = L2
    img = np.zeros((S, S, 3)) + .04; img[ok] = c; K = np.ones((S, S), np.uint8); K[ok] = kind
    im = Image.fromarray((img * 255).round().astype(np.uint8)).resize((N, N), Image.BOX); Kd = K.reshape(N, SS, N, SS).transpose(0, 2, 1, 3).reshape(N, N, -1); Kd = np.where((Kd == 2).sum(-1) >= 2, 2, np.where((Kd == 3).sum(-1) >= 2, 3, np.where((Kd == 1).sum(-1) > 2, 1, 0)))
    pi = im.quantize(250, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE); a = np.asarray(pi.convert('RGB')).copy()
    a[..., 0] = (a[..., 0] & 0xFC) | Kd   # qué es cada píxel va en los dos bits bajos del rojo: 0 pintura, 1 pieza, 2 tira RGB, 3 luz
    bio = io.BytesIO(); Image.fromarray(a).save(bio, 'PNG', compress_level=9); png = bio.getvalue()
    sc = 4000; V = []; F = []; idx = {}; UV = []; a[-3:, -3:] = (13, 12, 20)   # esquina: negro liso para bajos y pasos de rueda
    Image.fromarray(a).save(bio := io.BytesIO(), 'PNG', compress_level=9); png = bio.getvalue()
    for i, q in enumerate(tri + plain):
        for v, u in zip(q['p'], uvs[i] if i < len(tri) else [((N - 1.5) / N,) * 2] * 3):
            kk = tuple(round(x * sc) for x in v) + tuple(round(float(x) * 16384) for x in u)
            if kk not in idx: idx[kk] = len(V); V.append(kk[:3]); UV.append(kk[3:])
            F.append(idx[kk])
    WL = [(((mn + mx) / 2), (mx[1] - mn[1]) / 2, mx[0] - mn[0]) for mn, mx in wb]; wheel = lambda Q: [round(float(np.mean([abs(w[0][0]) for w in Q])), 3), round(float(-np.mean([w[0][2] for w in Q])), 3), round(float(np.mean([w[1] for w in Q])), 3), round(float(np.mean([w[2] for w in Q])) * .9, 3)]
    Pp = np.array([q['p'] for q in tri + plain]).reshape(-1, 3); b64 = lambda f, L: base64.b64encode(struct.pack('<%d%s' % (len(L), f), *L)).decode(); prim = {'RRULTRA': 'ff1428', 'RRAZUL': '0a5cff', 'RRMANDA': 'ff7a00', 'RRRYUKYU': '2cf03c'}[key]
    out[key] = dict(v=b64('h', [x for v in V for x in v]), uv=b64('h', [x for v in UV for x in v]), f=b64('H', F), sc=sc, tex='data:image/png;base64,' + base64.b64encode(png).decode(), **spots, prim=[int(prim[i:i + 2], 16) for i in (0, 2, 4)], front=wheel([w for w in WL if -w[0][2] < 0]), rear=wheel([w for w in WL if -w[0][2] > 0]), ext=[Pp.min(0).round(3).tolist(), Pp.max(0).round(3).tolist()])
    print(key, len(tri), 'tri', len(isl), 'islas', D, 'px/m', len(png) // 1024, 'KB', out[key]['front'], out[key]['rear'], out[key]['ext'], 'techo', rz, spots)
    if PREV: Image.fromarray(a).save(os.path.join(PREV, key + '.png'))
open(OUT, 'w').write('// Coches del Grand Prix (mallas low-poly que mandó el usuario, sin ruedas; decoración nueva dibujada por tools/gp/librea_build.py)\nwindow.BRR = window.BRR || {}; BRR.RR_MESH = ' + json.dumps(out, separators=(',', ':')) + ';\n')
