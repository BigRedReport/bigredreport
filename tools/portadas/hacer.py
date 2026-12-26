#!/usr/bin/env python3
# Portadas de circuitos: captura del juego + bandera ondeando en el cielo + rótulo. Uso: hacer.py <carpeta con id.jpg> <salida> [id…]
import sys, os, glob, math
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter
W, H = 880, 550; F = '/usr/share/fonts/truetype/google-fonts/ofl/archivoblack/'; F = (glob.glob(F + '*.ttf') + ['DejaVuSans-Bold.ttf'])[0]
T = {'gp-suzuka': ('SUZUKA', 'jp'), 'gp-mugello': ('MUGELLO', 'it'), 'gp-jerez': ('JEREZ', 'es'), 'gp-donington': ('DONINGTON PARK', 'gb'), 'gp-indianapolis': ('INDIANAPOLIS', 'us'), 'gp-cartagena': ('CARTAGENA', 'es'), 'gp-fuentealamo': ('FUENTE ÁLAMO', 'es'), 'gp-brands': ('BRANDS HATCH', 'gb'), 'gp-monaco': ('MÓNACO', 'mc'),
     'kart-alcazares': ('SAN JAVIER', 'es'), 'kart-lamanga': ('LA MANGA', 'es'), 'kart-finestrat': ('FINESTRAT', 'es'), 'kart-benidorm': ('BENIDORM', 'es'), 'kart-orihuela': ('ORIHUELA COSTA', 'es'), 'kart-oriokart': ('ORIOKART', 'es'),
     'drift-redrock': ('RED ROCK CANYON', 'us'), 'drift-kami': ('KAMI ROAD', 'jp'), 'drift-stadium': ('DRIFT TRACK', 'jp'), 'drift-ye': ('LA YE', 'at'), 'drift-poligono': ('EL POLÍGONO', 'nl'), 'drift-mixto': ('MIXTO', 'fi'), 'drift-espiral': ('LA ESPIRAL', 'de')}
T.update({'gt-' + k[3:]: v for k, v in list(T.items()) if k.startswith('gp-')})   # modo GP: los mismos circuitos que la F1, con los coches del GP
T.update({'kanjo-osaka': ('OSAKA LOOP', None), 'kanjo-c1tokyo': ('TOKYO C1', None)})
T['sf'] = ('SAN FRANCISCO', 'us')   # CITY3 (va aparte: BRR.CITY3_COVER en city3.js)
BAJA = {'beachbums': ('BEACH BUMS', 4), 'bioco': ('ISLA DE BIOCO', 4), 'redcanyon': ('RED CANYON', 6), 'turtlerock': ('TURTLE ROCK', 6), 'wrek': ('WREK', 6), 'moonshine': ('MOONSHINE', 4), 'mesa': ('MESA BAJA', 2), 'beaver': ('BEAVER COUNTY', 3), 'cochabamba': ('COCHABAMBA', 3), 'mogollon': ('MOGOLLON RIM', 3)}
T.update({f'baja-{m}-r{i}': (n, None) for m, (n, k) in BAJA.items() for i in range(1, k + 1)})
SUB = {'sf': 'USA', 'gt': 'GRAND PRIX', 'kanjo': 'KANJO', 'baja': 'BAJA', 'gp': 'RACETRACK', 'kart': 'KARTING', 'drift': 'DRIFT', 'drift-stadium': 'STADIUM'}
RED, YEL, WHT, BLU, BLK = (200, 16, 30), (252, 196, 20), (246, 246, 246), (10, 40, 120), (20, 20, 22)
def flag(c):
    w, h = 900, 600; im = Image.new('RGB', (w, h), WHT); d = ImageDraw.Draw(im); hz = lambda *b: [d.rectangle((0, y0 * h, w, y1 * h), fill=k) for y0, y1, k in b]
    if c == 'es': hz((0, .25, RED), (.25, .75, YEL), (.75, 1, RED))
    if c == 'jp': d.ellipse((w * .38 - 165, h * .5 - 165, w * .38 + 165, h * .5 + 165), fill=(200, 8, 40))
    if c == 'it': d.rectangle((0, 0, w / 3, h), fill=(0, 140, 70)); d.rectangle((w * 2 / 3, 0, w, h), fill=(205, 33, 42))
    if c == 'mc': hz((0, .5, RED))
    if c == 'at': hz((0, 1 / 3, RED), (2 / 3, 1, RED))
    if c == 'nl': hz((0, 1 / 3, (174, 28, 40)), (2 / 3, 1, (33, 70, 139)))
    if c == 'de': hz((0, 1 / 3, BLK), (1 / 3, 2 / 3, (221, 0, 0)), (2 / 3, 1, (255, 206, 0)))
    if c == 'fi': d.rectangle((0, h * .37, w, h * .63), fill=(0, 53, 128)); d.rectangle((w * .28, 0, w * .43, h), fill=(0, 53, 128))
    if c == 'us':
        for i in range(0, 13, 2): d.rectangle((0, i * h / 13, w, (i + 1) * h / 13), fill=(190, 20, 45))
        d.rectangle((0, 0, w * .4, h * 7 / 13), fill=(30, 45, 100))
        for r in range(9):
            for q in range(6 - r % 2): x, y = w * .4 * (q * 2 + 1 + r % 2) / 12, h * 7 / 13 * (r + 1) / 10; d.polygon([(x + (15 if k % 2 == 0 else 6) * math.sin(k * math.pi / 5), y - (15 if k % 2 == 0 else 6) * math.cos(k * math.pi / 5)) for k in range(10)], fill=WHT)
    if c == 'gb':
        d.rectangle((0, 0, w, h), fill=(1, 33, 105)); d.line((0, 0, w, h), fill=WHT, width=120); d.line((0, h, w, 0), fill=WHT, width=120); d.line((0, 0, w, h), fill=RED, width=42); d.line((0, h, w, 0), fill=RED, width=42)
        d.rectangle((w / 2 - 100, 0, w / 2 + 100, h), fill=WHT); d.rectangle((0, h / 2 - 100, w, h / 2 + 100), fill=WHT); d.rectangle((w / 2 - 60, 0, w / 2 + 60, h), fill=RED); d.rectangle((0, h / 2 - 60, w, h / 2 + 60), fill=RED)
    return np.array(im)
def waving(c):   # bandera deformada en ondas, con luces y sombras de los pliegues
    f = flag(c); y, x = np.mgrid[0:H, 0:W].astype(np.float32); ph = x / 118 + y / 210; am = 5 + 17 * np.clip(x / W, 0, 1)
    s = np.sin(ph) + .45 * np.sin(ph * 2.3 + 1.1 + y / 160); sx = (x + 30 + 9 * np.cos(ph)) * 900 / 760; sy = (y + 46 + am * s + x * .05) * 600 / 415
    o = cv2.remap(f, sx, sy, cv2.INTER_AREA if 0 else cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    g = np.cos(ph) + .9 * np.cos(ph * 2.3 + 1.1 + y / 160); li = 1 + .2 * g; o = o * li[..., None] + np.clip(g - 1, 0, 1)[..., None] * 34
    e = np.clip((1.02 - (x / (W * .86)) ** 1.5 - np.clip((y - 40) / 420, 0, 2) ** 2.2 + .05 * s) / .34, 0, 1); return np.clip(o, 0, 255), e * e * (3 - 2 * e)
def sky(im, mn=22):   # cielo: azules unidos con el borde de arriba
    a = im.astype(np.int16); r, g, b = a[..., 0], a[..., 1], a[..., 2]; m = ((b > 150) & (b - r > mn) & (g - r > 6) & (b - g > 8)).astype(np.uint8); n, l = cv2.connectedComponents(m, connectivity=4); k = set(np.unique(l[0])) - {0}
    k = {q for q in k if m[l == q].any()}; s = np.isin(l, list(k)).astype(np.float32); return cv2.GaussianBlur(s, (0, 0), .7)
def text(t, size, top, bot, maxw):
    while True:
        f = ImageFont.truetype(F, size); x0, y0, x1, y1 = f.getbbox(t); sh = .24
        if (x1 - x0) + sh * (y1 - y0) <= maxw: break
        size -= 2
    p = 34; w, h = x1 - x0 + 2 * p + int(sh * size), y1 - y0 + 2 * p; m = Image.new('L', (w * 2, h * 2)); ImageDraw.Draw(m).text(((p - x0) * 2, (p - y0) * 2), t, font=ImageFont.truetype(F, size * 2), fill=255)
    m = m.transform(m.size, Image.AFFINE, (1, sh, -sh * (h - p) * 2, 0, 1, 0), Image.BICUBIC).resize((w, h), Image.LANCZOS); a = np.array(m).astype(np.float32) / 255; bk = np.array(m.filter(ImageFilter.MaxFilter(13)).filter(ImageFilter.GaussianBlur(1.1))).astype(np.float32) / 255; bk = np.clip(bk * 1.3, 0, 1)
    yy = np.clip((np.arange(h) - p) / (y1 - y0), 0, 1)[:, None, None]; col = np.array(top) * (1 - yy) + np.array(bot) * yy; col = np.where((yy > .5) & (yy < .56), col * .86, col); col = np.broadcast_to(col, (h, w, 3)).copy()
    inn = np.array(m.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(.8))).astype(np.float32) / 255; rim = np.clip(a - inn, 0, 1); hi = np.roll(rim, 0, 0); lgt = np.clip((np.roll(a, 2, 0) < .5) * rim, 0, 1); dk = np.clip((np.roll(a, -2, 0) < .5) * rim, 0, 1)
    col += lgt[..., None] * 70 - dk[..., None] * 60; return np.clip(col, 0, 255), a, bk, y1 - y0, p, x1 - x0 + sh * (y1 - y0)
def put(im, T_, x, y):
    col, a, bk, h, p, w = T_; x -= p; y -= p; hh, ww = a.shape; sh = cv2.GaussianBlur(bk, (0, 0), 7); 
    for al, c, dx, dy in ((sh * .75, 0, 7, 9), (bk, 8, 3, 4), (bk, 8, 0, 0), (a, col, 0, 0)):
        X, Y = int(x + dx), int(y + dy); x0, y0, x1, y1 = max(0, X), max(0, Y), min(W, X + ww), min(H, Y + hh); s = (slice(y0 - Y, y1 - Y), slice(x0 - X, x1 - X)); A = al[s][..., None]; im[y0:y1, x0:x1] = im[y0:y1, x0:x1] * (1 - A) + (c[s] if hasattr(c, 'shape') else c) * A
def neon(o, name, sub):   # Kanjo: de noche, con el rótulo iluminado como un neón
    A = text(name, 104, (255, 255, 255), (150, 225, 255), 640); B = text(sub, 62, (255, 90, 170), (225, 20, 110), 430); x = W - 34 - A[5]
    for t, X, Y, c in ((A, x, 44, (0, 170, 255)), (B, min(W - 40 - B[5], x + A[5] * .5 - B[5] * .38), 44 + A[3] + 20, (255, 20, 130))):
        m = np.zeros((H, W), np.float32); a = t[1]; X0, Y0 = int(X - t[4]), int(Y - t[4]); h = min(a.shape[0], H - Y0); w = min(a.shape[1], W - X0); m[Y0:Y0 + h, X0:X0 + w] = a[:h, :w]; g = cv2.GaussianBlur(m, (0, 0), 26) * .9 + cv2.GaussianBlur(m, (0, 0), 11) * .7; o = np.clip(o + g[..., None] * np.array(c, np.float32), 0, 255)
    put(o, B, min(W - 40 - B[5], x + A[5] * .5 - B[5] * .38), 44 + A[3] + 20); put(o, A, x, 44); return Image.fromarray(o.astype(np.uint8))
def make(src, id):
    X0 = {'gp-suzuka': 250}.get(id, 125); q = Image.open(src).convert('RGB').resize((1130, 550)); im = np.array(q.crop((X0, 0, X0 + W, H)));   # las tarjetas del menú son 16:10
    k = id.split('-')[0]; name, c = T[id]; o = im.astype(np.float32); o = np.clip((o - 128) * 1.08 + 132, 0, 255)
    if c: S = sky(im, 62 if id == 'drift-ye' else 22); fl, al = waving(c); a = (al * S)[..., None]; o = o * (1 - a) + fl * a
    if k == 'kanjo': return neon(o, name, SUB[k])
    A = text(name, 104, (255, 255, 255), (178, 182, 190), 640); B = text(SUB.get(id, SUB[k]), 62, (240, 40, 40), (170, 8, 14), 430); x = W - 34 - A[5]; put(o, B, min(W - 40 - B[5], x + A[5] * .5 - B[5] * .38), 44 + A[3] + 20); put(o, A, x, 44); return Image.fromarray(o.astype(np.uint8))
if __name__ == '__main__':
    for id in sys.argv[3:] or T:
        s = f'{sys.argv[1]}/{id}.jpg'
        if os.path.exists(s): make(s, id).resize((480, 300) if id[:4] == 'baja' else (600, 375), Image.LANCZOS).save(f'{sys.argv[2]}/{id}.jpg', quality=80 if id[:4] == 'baja' else 86); print(id)
