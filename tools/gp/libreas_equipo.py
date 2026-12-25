# Decoraciones de carreras de los coches del Grand Prix, para teñirlas en el juego con el color del equipo. Parte de rr64_data.js (malla, y cristales, faros, rejillas y
# escapes ya dibujados por librea_build.py) y rehace solo la pintura: cada píxel guarda cuánto lleva de blanco (verde), de tono oscuro del equipo (azul) y de negro (rojo).
# Sin dorsales, sin tira de luces y sin degradados. Uso: python3 libreas_equipo.py entrada.js salida.js
import sys, json, base64, io, numpy as np
from PIL import Image, ImageDraw, ImageFont
SRC, OUT = sys.argv[1:3]; s = open(SRC).read(); D, _ = json.JSONDecoder().raw_decode(s[s.index('{', s.index('RR_MESH')):])
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-BoldOblique.ttf'; N = 1024; SS = 2; S = N * SS
def rot(k, t, h, z0, y0, x, y, z, side):   # rótulo en el costado, legible por los dos lados
    F = ImageFont.truetype(FONT, 200); bb = F.getbbox(t); im = Image.new('L', (bb[2] - bb[0], bb[3] - bb[1]), 0); ImageDraw.Draw(im).text((-bb[0], -bb[1]), t, font=F, fill=255); A = np.asarray(im) / 255.; K = im.height / h; W = im.width / K; o = np.zeros(len(x))
    for sd in (-1, 1): u = (z - z0) * -sd if sd > 0 else (z - z0); u = np.where(sd < 0, z - z0, z0 - z) + W / 2; v = y0 + h / 2 - y; m = side & (np.sign(x) == sd) & (u >= 0) & (u < W) & (v >= 0) & (v < h); o[m] = A[(v[m] * K).astype(int).clip(0, im.height - 1), (u[m] * K).astype(int).clip(0, im.width - 1)]
    return o
# cada una devuelve (blanco, oscuro): máscaras 0/1
def ultra(x, y, z, top, side):   # dos franjas de lado a lado del coche y cuchillada en la puerta
    a = abs(x); w = top & (a > .25) & (a < .37); w |= top & (a > .40) & (a < .425); s = z + y * .85; b = ~top & ((s > .52) & (s < .60) | (s > .66) & (s < .92)); d = ~top & (s > 1.0); w |= b; d |= ~top & side & (y < .27) & (s < .46); w |= ~top & side & (y >= .27) & (y < .30) & (s < .46); return w, d & ~w
def azul(x, y, z, top, side):   # flecha ancha que sube del morro a la cola
    a = abs(x); c = np.interp(z, [-2.1, -.9, .4, 2.2], [.30, .36, .52, .80]); h = np.interp(z, [-2.1, .2, 2.2], [.035, .085, .15]); t = ~top; w = t & (abs(y - c) < h); d = t & (y < c - h - .035); w |= top & (a > .56) & (a < .60) & (z < .9); d |= top & (a >= .60) & (z < .9); d |= top & (z > 1.25); w |= top & (z > 1.18) & (z <= 1.25); return w, d & ~w
def manda(x, y, z, top, side):   # partido en diagonal, con tres cortes
    a = abs(x); s = z + np.where(top, .62 - a * .55, y * .9); w = np.zeros(len(x), bool)
    for q, l in ((.30, .20), (.58, .11), (.76, .05)): w |= (s > q) & (s < q + l)
    d = s > .88; f = top & (z < -.5) & (a > .27) & (a < .33); w |= f; w |= ~top & (y < .33) & (y > .295) & (s < .22); d |= ~top & (y <= .295) & (s < .22); return w, d & ~w
def ryukyu(x, y, z, top, side):   # olas en los bajos y dos líneas que siguen el techo
    a = abs(x); q = .30 + (z + 2) * .085 + .055 * np.sin(z * 2.5 + .4); t = ~top; w = t & (y < q + .055) & (y > q); w |= t & (y < q - .05) & (y > q - .15); d = t & (y <= q) & ~w; c = .50 + .07 * np.sin(z * 1.7); w |= top & (abs(a - c) < .055); d |= top & (a > c + .085); return w, d & ~w
CARS = dict(RRULTRA=(ultra, -.12, .215), RRAZUL=(azul, -.1, .235), RRMANDA=(manda, -.35, .255), RRRYUKYU=(ryukyu, -.25, .215)); INV = []
for key, (liv, tz, ty) in CARS.items():
    M = D[key]; un = lambda k, t: np.frombuffer(base64.b64decode(M[k]), t); V = un('v', np.int16).reshape(-1, 3) / M['sc']; U = un('uv', np.int16).reshape(-1, 2) / 16384 * N; F = un('f', np.uint16).reshape(-1, 3)
    I = np.asarray(Image.open(io.BytesIO(base64.b64decode(M['tex'].split(',')[1]))).convert('RGB')).copy(); kind = I[..., 0] & 3
    pos = np.zeros((S, S, 3)); nor = np.zeros((S, S, 3)); hit = np.zeros((S, S), np.uint8)
    for f in F:
        p = V[f]; A = U[f] * SS; n = np.cross(p[1] - p[0], p[2] - p[0]); l = np.linalg.norm(n); den = (A[1, 1] - A[2, 1]) * (A[0, 0] - A[2, 0]) + (A[2, 0] - A[1, 0]) * (A[0, 1] - A[2, 1])
        if l < 1e-9 or abs(den) < 1e-6: continue
        lo = np.floor(A.min(0) - 5).astype(int).clip(0, S - 1); hi = np.ceil(A.max(0) + 5).astype(int).clip(0, S - 1); yy, xx = np.mgrid[lo[1]:hi[1] + 1, lo[0]:hi[0] + 1]; xc, yc = xx + .5, yy + .5
        b0 = ((A[1, 1] - A[2, 1]) * (xc - A[2, 0]) + (A[2, 0] - A[1, 0]) * (yc - A[2, 1])) / den; b1 = ((A[2, 1] - A[0, 1]) * (xc - A[2, 0]) + (A[0, 0] - A[2, 0]) * (yc - A[2, 1])) / den; b2 = 1 - b0 - b1
        L = [np.linalg.norm(A[(j + 1) % 3] - A[(j + 2) % 3]) for j in range(3)]; di = np.minimum(np.minimum(b0 * abs(den) / L[0], b1 * abs(den) / L[1]), b2 * abs(den) / L[2]); m = (di >= 0) | ((di > -5) & (hit[yy, xx] < 2))
        pos[yy[m], xx[m]] = np.stack([b0, b1, b2], -1)[m] @ p; nor[yy[m], xx[m]] = n / l; hit[yy[m], xx[m]] = np.where(di[m] >= 0, 2, np.maximum(hit[yy[m], xx[m]], 1))
    ok = hit > 0; p = pos[ok]; n = nor[ok]; an = abs(n); top = (an[:, 1] > an[:, 0]) & (an[:, 1] > .38) & (an[:, 1] * 1.3 > an[:, 2] * .6); side = (an[:, 0] >= an[:, 1]) & (an[:, 0] > an[:, 2] * .8); x, y, z = p.T
    w, d = liv(x, y, z, top, side); w = w.astype(float); d = d.astype(float); lz = M.get('logoZ', -1.45); q = top & (abs(x) < .24) & (abs(z - lz) < .24); w[q] = d[q] = 0   # el sitio del logo, siempre del color del equipo
    t = rot(key, 'BIG RED', .075, tz, ty, x, y, z, side); w = np.maximum(w, t); d = d * (1 - t); under = (p[:, 1] < .16) & (an[:, 1] > .6); k = np.zeros(len(x)); 
    G = np.zeros((S, S, 3)); G[ok] = np.stack([k, w, d], -1); G = G.reshape(N, SS, N, SS, 3).mean((1, 3)); G = np.round(G * 15) / 15
    paint = (kind == 0) | (kind == 2); inside = ok.reshape(N, SS, N, SS).any((1, 3)); old = I.astype(float); blk = paint & (old.max(-1) < 60) & (old.min(-1) < 30)   # lo que ya era negro (bajos, pasos de rueda) y fuera de las piezas
    I2 = np.zeros((N, N, 3), np.uint8); I2[..., 1] = (G[..., 1] * 255).astype(np.uint8); I2[..., 2] = (G[..., 2] * 255).astype(np.uint8); I2[~inside] = (252, 0, 0)
    pc = ~paint; mx = old.max(-1); mn = old.min(-1); borde = pc & (kind == 1) & (mx > 70) & ((mx - mn) > .3 * mx); g = (old.mean(-1) * .35)[..., None].repeat(3, -1); old[borde] = g[borde]; I2[pc] = old[pc].astype(np.uint8); I2[..., 0] = np.where(pc, (I2[..., 0] & 0xFC) | np.where(kind == 3, 3, 1), I2[..., 0] & 0xFC)
    bio = io.BytesIO(); Image.fromarray(I2).save(bio, 'PNG', compress_level=9); M['tex'] = 'data:image/png;base64,' + base64.b64encode(bio.getvalue()).decode(); print(key, len(bio.getvalue()) // 1024, 'KB')
open(OUT, 'w').write('// Coches del Grand Prix (mallas low-poly que mandó el usuario, sin ruedas; decoración de carreras de tools/gp/libreas_equipo.py, que toma el color del equipo)\nwindow.BRR = window.BRR || {}; BRR.RR_MESH = ' + json.dumps(D, separators=(',', ':')) + ';\n')
