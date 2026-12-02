# Coches del Grand Prix (modelos low-poly que mandó el usuario): sin las ruedas del modelo (van las del juego) ni la sombra; un color por cara (de su textura)
import sys, os, json, base64, struct, numpy as np
sys.path.insert(0, '/home/claude/tools'); import rr64
CARS = [('RRULTRA', 'Ultra_64'), ('RRAZUL', 'Blue_Mappy'), ('RRMANDA', 'Micro_Mouse_Mappy'), ('RRRYUKYU', 'RT_Ryukyu')]
out = {}
for key, d in CARS:
    T = rr64.load('/home/claude/rr64/' + d); C = rr64.comps(T)
    wb = []
    for c in C:
        P = np.array([v for i in c for v in T[i][:3]]); mn, mx = P.min(0), P.max(0)
        if 15 <= len(c) <= 40 and mn[1] < 0.1 and 0.5 < mx[1] - mn[1] < 1.0: wb.append((mn, mx))
    assert len(wb) == 4, (d, len(wb))
    def inwheel(t):
        for mn, mx in wb:
            if all(mn[0] - 0.08 <= v[0] <= mx[0] + 0.08 and mn[1] - 0.1 <= v[1] <= mx[1] + 0.12 and mn[2] - 0.12 <= v[2] <= mx[2] + 0.12 for v in t[:3]): return True
        return False
    body = [t for t in T if not inwheel(t) and max(v[1] for v in t[:3]) > 0.03 and t[4] > 0.3]
    # más detalle: cada cara se parte en trocitos (según cuántos píxeles de textura tiene) y cada trocito toma el color de su sitio en la textura,
    # suavizada antes (filtro de mediana) para que letras y dibujos de las pegatinas queden en manchas de color, no legibles
    from PIL import Image, ImageFilter
    TX = {}
    def texf(tn):
        if tn not in TX:
            f = os.path.join('/home/claude/rr64/' + d, tn if tn.endswith('.png') else tn + '.png'); im = Image.open(f).convert('RGBA')
            rgb = im.convert('RGB').filter(ImageFilter.MedianFilter(5)); TX[tn] = (np.asarray(rgb).astype(float) / 255, np.asarray(im)[:, :, 3].astype(float) / 255)
        return TX[tn]
    sub = []
    for t in body:
        uv, tn = t[6], t[7]
        if not uv or not tn: sub.append((t[0], t[1], t[2], t[3])); continue
        rgb, al = texf(tn); h, w = al.shape
        L = max(np.hypot((uv[i][0] - uv[j][0]) * w, (uv[i][1] - uv[j][1]) * h) for i, j in ((0, 1), (1, 2), (2, 0))); n = int(max(1, min(8, round(L / 3))))
        P0 = [np.array(v) for v in t[:3]]; U0 = [np.array(q) for q in uv]
        pt = lambda i, j: ((n - i - j) / n, i / n, j / n)
        def at(b): return sum(P0[k] * b[k] for k in range(3)), sum(U0[k] * b[k] for k in range(3))
        for i in range(n):
            for j in range(n - i):
                tris = [(pt(i, j), pt(i + 1, j), pt(i, j + 1))]
                if i + j < n - 1: tris.append((pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)))
                for B in tris:
                    ps = [at(b)[0] for b in B]; cu = sum(at(b)[1] for b in B) / 3; x = int((cu[0] % 1) * w) % w; y = int((1 - cu[1] % 1) * h) % h
                    c = tuple(rgb[y, x]) if al[y, x] > 0.3 else t[3]
                    sub.append((tuple(ps[0]), tuple(ps[1]), tuple(ps[2]), c))
    body = sub
    # paleta: como mucho 250 colores por coche
    allc = np.array([t[3] for t in body]); pim = Image.fromarray((allc.reshape(-1, 1, 3) * 255).clip(0, 255).astype(np.uint8)).quantize(250, method=Image.Quantize.MEDIANCUT)
    pal = np.array(pim.getpalette()[:750]).reshape(-1, 3) / 255; qi = np.asarray(pim).reshape(-1)
    body = [(t[0], t[1], t[2], tuple(pal[qi[k]])) for k, t in enumerate(body)]
    # girar 180° (el morro del modelo mira a +z; en el juego, a -z)
    tf = lambda v: (-v[0], v[1], -v[2])
    cols = []; ci = []
    for t in body:
        c = tuple(round(x * 1.15, 3) if x < 0.87 else 1.0 for x in t[3])   # un poco más vivos (el juego oscurece con la luz)
        if c not in cols: cols.append(c)
        ci.append(cols.index(c))
    sc = 4000; V = []; F = []; idx = {}
    for t in body:
        for v in t[:3]:
            k = tuple(round(x * sc) for x in tf(v))
            if k not in idx: idx[k] = len(V); V.append(k)
            F.append(idx[k])
    W = [(((mn + mx) / 2), (mx[1] - mn[1]) / 2, mx[0] - mn[0]) for mn, mx in wb]
    fr = [w for w in W if -w[0][2] < 0]; rr = [w for w in W if -w[0][2] > 0]
    wheel = lambda L: [round(float(np.mean([abs(w[0][0]) for w in L])), 3), round(float(-np.mean([w[0][2] for w in L])), 3), round(float(np.mean([w[1] for w in L])), 3), round(float(np.mean([w[2] for w in L])) * 0.9, 3)]
    P = np.array([tf(v) for t in body for v in t[:3]])
    out[key] = {'body': {'v': base64.b64encode(struct.pack('<%dh' % (len(V) * 3), *[c for v in V for c in v])).decode(), 'f': base64.b64encode(struct.pack('<%dH' % len(F), *F)).decode(), 'c': base64.b64encode(bytes(ci)).decode(), 'sc': float(sc)},
                'cols': cols, 'front': wheel(fr), 'rear': wheel(rr), 'ext': [P.min(0).round(3).tolist(), P.max(0).round(3).tolist()]}
    print(key, len(body), len(cols), out[key]['front'], out[key]['rear'], out[key]['ext'])
open('/home/claude/bigredreport/juego/js/rr64_data.js', 'w').write('// Coches del Grand Prix (modelos low-poly que mandó el usuario; generado por tools/gp/rr64_build.py): carrocería con un color por cara, sin ruedas (van las del juego)\nwindow.BRR = window.BRR || {}; BRR.RR_MESH = ' + json.dumps(out) + ';\n')
