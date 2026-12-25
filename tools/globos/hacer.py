#!/usr/bin/env python3
# Bolas del menú (Tierra, Marte, Venus y Luna) sin costuras: ruido calculado sobre la esfera. Costas: Natural Earth 1:50m (dominio público), paquete npm world-atlas.
# Uso: hacer.py <land-50m.json> → juego/js/globos_data.js
import sys, json, base64, os
import numpy as np, cv2
W, H = 1024, 512; R = np.random.RandomState(7); lon = (np.arange(W) + .5) / W * 2 * np.pi - np.pi; lat = np.pi / 2 - (np.arange(H) + .5) / H * np.pi; LO, LA = np.meshgrid(lon, lat); X = np.stack([np.cos(LA) * np.sin(LO), np.sin(LA), np.cos(LA) * np.cos(LO)], -1)
G = R.rand(64, 64, 64).astype(np.float32)
def noise(p):
    i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f); o = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1): o = o + G[(i[..., 0] + dx) & 63, (i[..., 1] + dy) & 63, (i[..., 2] + dz) & 63] * np.where(dx, f[..., 0], 1 - f[..., 0]) * np.where(dy, f[..., 1], 1 - f[..., 1]) * np.where(dz, f[..., 2], 1 - f[..., 2])
    return o
def fbm(p, s, n=5, off=0): return sum(noise(p * s * 2 ** k + 11.3 * k + off) * .5 ** k for k in range(n)) / sum(.5 ** k for k in range(n))
def ramp(t, cs): t = np.clip(t, 0, 1) * (len(cs) - 1); i = np.minimum(t.astype(int), len(cs) - 2); f = (t - i)[..., None]; c = np.array(cs, float); return c[i] * (1 - f) + c[i + 1] * f
norm = lambda a, lo=2, hi=98: np.clip((a - np.percentile(a, lo)) / (np.percentile(a, hi) - np.percentile(a, lo)), 0, 1)
warp = lambda s, k, off=0: X + k * (np.stack([fbm(X, s, 4, off + 3 * q) for q in range(3)], -1) - .5)
def relief(h, k):   # luz desde arriba a la izquierda, sin salto en los bordes
    e = np.concatenate([h[:, -2:], h, h[:, :2]], 1); gx = ((np.roll(e, -1, 1) - np.roll(e, 1, 1))[:, 2:-2]) / np.maximum(.12, np.cos(LA)); gy = np.gradient(h, axis=0); return np.clip(1 + k * (-gx * -1 + gy * 1), .55, 1.5)
def craters(n, r0, r1, seed):
    r = np.random.RandomState(seed); h = np.zeros((H, W))
    for _ in range(n):
        c = r.normal(size=3); c /= np.linalg.norm(c); a = r0 * (r1 / r0) ** (r.rand() ** 2.2); d = np.arccos(np.clip(X @ c, -1, 1)) / a; m = d < 1.7; q = d[m]; h[m] += a * (-1.1 * np.clip(1 - q ** 2, 0, 1) ** .6 + .75 * np.exp(-((q - 1.05) / .2) ** 2))
    return h
def earth(path):
    j = json.load(open(path)); s, t = j['transform']['scale'], j['transform']['translate']; arcs = []
    for a in j['arcs']: p = np.cumsum(np.array(a), 0) * s + t; arcs.append(p)
    M = np.zeros((H * 4, W * 4), np.uint8); geo = j['objects']['land']['geometries']
    for g in geo:
        for poly in (g['arcs'] if g['type'] == 'MultiPolygon' else [g['arcs']]):
            rings = [np.concatenate([arcs[k] if k >= 0 else arcs[~k][::-1] for k in ring]) for ring in poly]; m = np.zeros_like(M)
            pts = []
            for r in rings:   # anillos que cruzan el meridiano 180: se desenrollan y se pintan también una vuelta a cada lado
                x = r[:, 0].copy(); d = np.diff(x); x[1:] -= np.cumsum(np.where(d > 180, 360, np.where(d < -180, -360, 0))); y = r[:, 1]
                if abs(x[-1] - x[0]) > 180: x = np.concatenate([x, [x[-1], x[0]]]); y = np.concatenate([y, [-90, -90]])   # la Antártida rodea el polo
                pts.append(np.stack([(x + 180) / 360 * W * 4, (90 - y) / 180 * H * 4], 1))
            for q in (-1, 0, 1): cv2.fillPoly(m, [np.round(z + [q * W * 4, 0]).astype(np.int32) for z in pts], 255)
            M |= m

    L = cv2.resize(M, (W, H), interpolation=cv2.INTER_AREA) / 255.; L[-14:] = 1
    e = np.concatenate([M[:, -80:], M, M[:, :80]], 1); d = np.minimum(cv2.distanceTransform(e, cv2.DIST_L2, 5) + cv2.distanceTransform(255 - e, cv2.DIST_L2, 5), 99)[:, 80:-80]; d = cv2.resize(d, (W, H), interpolation=cv2.INTER_AREA) / 4 * np.maximum(.25, np.cos(LA)) ** .5
    w = warp(2.2, 1.1); o = norm(fbm(w * [1, 1.9, 1], 2.6, 6) + .25 * fbm(X, 1.3, 3, 40)); sea = ramp(o, [(16, 10, 92), (28, 24, 148), (34, 64, 178), (58, 134, 200), (104, 196, 222)])
    b = norm(fbm(warp(4, .5, 9), 5, 6, 20)); land = ramp(b, [(70, 0, 30), (112, 0, 46), (150, 4, 62), (182, 22, 84)]) * relief(b * 6, .16)[..., None]
    c = sea * (1 - L[..., None]) + land * L[..., None]; k = np.exp(-(d / .85) ** 2)[..., None] * .85; return c * (1 - k) + np.array([10, 2, 14]) * k
def mars():
    a = norm(fbm(warp(2, .9, 5), 2.1, 6)); b = norm(fbm(warp(5, .4, 60), 6, 5, 9)); c = ramp(.7 * a + .3 * b, [(96, 6, 28), (150, 14, 44), (196, 32, 66), (226, 74, 104), (240, 122, 146)]); h = craters(260, .012, .11, 3); c = c * relief(h * 34 + b * 1.6, .5)[..., None]
    cap = np.clip((np.abs(LA) - 1.4 + .24 * (b - .5)) / .07, 0, 1)[..., None]; return c * (1 - cap) + np.array([250, 214, 220]) * cap
def moon():
    a = norm(fbm(warp(1.6, .8, 5), 1.7, 5, 33)); b = norm(fbm(X, 9, 5, 9)); t = np.clip((a - .32) / .3, 0, 1); c = ramp(.75 * t + .25 * b, [(108, 92, 62), (142, 122, 86), (186, 164, 122), (214, 194, 152), (232, 214, 176)]); h = craters(620, .009, .12, 5); return c * relief(h * 38 + b * 1.2, .5)[..., None]
def venus():
    w = warp(1.8, 1.0, 5); a = norm(fbm(w * [1, 2.6, 1], 2.0, 6)); b = norm(fbm(warp(4, .8, 60) * [1, 1.8, 1], 5, 5, 9)); return ramp(.72 * a + .28 * b, [(70, 18, 2), (124, 40, 6), (176, 74, 12), (216, 122, 28), (244, 184, 74)])
if __name__ == '__main__':
    out = {}
    for n, im in (('tierra', earth(sys.argv[1])), ('marte', mars()), ('venus', venus()), ('luna', moon())):
        im = np.clip(im, 0, 255).astype(np.uint8)[..., ::-1]; cv2.imwrite(f'/tmp/globo_{n}.png', im); out[n] = 'data:image/jpeg;base64,' + base64.b64encode(cv2.imencode('.jpg', im, [cv2.IMWRITE_JPEG_QUALITY, 86, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, 0x111111])[1]).decode()
    p = os.path.dirname(os.path.abspath(__file__)) + '/../../juego/js/globos_data.js'; open(p, 'w').write('// Bolas del menú: mapas equirectangulares propios, sin costuras (tools/globos/hacer.py; costas de Natural Earth, dominio público)\n"use strict";\nwindow.BRR = window.BRR || {}; BRR.GLOBOS = ' + json.dumps(out) + ';\n'); print({k: len(v) for k, v in out.items()})
