# Recorta los 11 diseños de la hoja de vallas de Big Red Report y los junta en una sola imagen: juego/js/vallas_img.js
# Uso: python3 tools/vallas/build_vallas.py hoja.png
import sys, os, json, base64, cv2, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); im = cv2.imread(sys.argv[1])
# esquinas (arriba izq., arriba der., abajo der., abajo izq.) en la hoja y tamaño en la imagen final
Q = {'largo': ([33, 134, 830, 134, 830, 295, 33, 296], (1240, 250)), 'ancho': ([405, 411, 927, 411, 927, 544, 405, 545], (780, 198)), 'normal': ([873, 133, 1252, 133, 1252, 302, 873, 303], (580, 260)),
     'chico': ([999, 424, 1257, 421, 1257, 540, 999, 541], (440, 204)), 'colgado': ([485, 717, 829, 717, 829, 904, 485, 903], (540, 294)), 'cuadro': ([42, 356, 334, 356, 334, 600, 42, 602], (440, 367)),
     'cartel': ([1115, 650, 1511, 653, 1511, 931, 1115, 931], (740, 520)), 'alto': ([1304, 135, 1503, 134, 1503, 553, 1304, 553], (340, 716)), 'fino': ([49, 676, 181, 674, 182, 940, 50, 940], (270, 540)),
     'punta': ([885, 657, 1069, 657, 1069, 933, 885, 933], (360, 540)), 'pluma': ([264, 640, 427, 640, 427, 952, 264, 952], (290, 555))}
AW, AH = 2048, 1288; TOP = [[6, 210], [10, 190], [25, 130], [50, 85], [90, 45], [140, 18], [190, 8], [240, 8], [277, 21]]; BOT = [[6, 540], [25, 518], [60, 473], [105, 433], [160, 403], [220, 385], [277, 380]]   # contorno de la bandera de pluma (px)
PUN = [10, 355, 428, 538, 184]   # pendón: lado izq., lado der., donde empieza la punta, la punta (y, x)
P = {'largo': (4, 4), 'ancho': (1248, 4), 'normal': (4, 262), 'chico': (592, 262), 'colgado': (1040, 262), 'cuadro': (1588, 262), 'cartel': (4, 564), 'alto': (752, 564), 'fino': (1100, 564), 'punta': (1378, 670), 'pluma': (1746, 670)}
A = np.zeros((AH, AW, 3), np.uint8); A[:] = (24, 18, 200); uv = {}
for n, (q, (w, h)) in Q.items():
    x, y = P[n]; M = cv2.getPerspectiveTransform(np.float32(q).reshape(4, 2), np.float32([[0, 0], [w, 0], [w, h], [0, h]])); t = cv2.warpPerspective(im, M, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); b = cv2.GaussianBlur(t, (0, 0), 1.6); t = cv2.addWeighted(t, 1.5, b, -.5, 0)
    assert x + w <= AW - 3 and y + h <= AH - 3, n
    if n in ('pluma', 'punta'):   # lo que queda fuera de la tela, oscuro (si no, de lejos asoma un borde blanco)
        pol = TOP + BOT[::-1] if n == 'pluma' else [[PUN[0], 0], [PUN[1], 0], [PUN[1], PUN[2]], [PUN[4], PUN[3]], [PUN[0], PUN[2]]]; m = np.zeros((h, w), np.uint8); cv2.fillPoly(m, [np.int32(pol)], 1); t[m == 0] = (24, 22, 24)
    e = cv2.copyMakeBorder(t, 3, 3, 3, 3, cv2.BORDER_REPLICATE); A[y - 3:y + h + 3, x - 3:x + w + 3] = e; uv[n] = [x / AW, y / AH, w / AW, h / AH, round(((q[2] - q[0])) / ((q[7] - q[1])), 4)]
rel = lambda L, n: [[round(a / Q[n][1][0], 4), round(b / Q[n][1][1], 4)] for a, b in L]
xs = sorted({a for a, _ in TOP + BOT}); w, h = Q['punta'][1]
F = {'top': rel(TOP, 'pluma'), 'bot': rel(BOT, 'pluma'), 'xs': [round(x / Q['pluma'][1][0], 4) for x in xs]}; PN = [round(v, 4) for v in (PUN[0] / w, PUN[1] / w, PUN[2] / h, PUN[3] / h, PUN[4] / w)]
ok, j = cv2.imencode('.jpg', A, [cv2.IMWRITE_JPEG_QUALITY, 88]); cv2.imwrite('/tmp/atlas.jpg', A)
open(H + '/../../juego/js/vallas_img.js', 'w').write('// Vallas publicitarias de Big Red Report (diseños propios), en una sola imagen. Generado con tools/vallas/build_vallas.py\n"use strict";\nwindow.BRR = window.BRR || {}; BRR.VALLAS = { w: %d, h: %d, uv: %s, pluma: %s, punta: %s, src: "data:image/jpeg;base64,%s" };\n' % (AW, AH, json.dumps(uv), json.dumps(F), json.dumps(PN), base64.b64encode(j.tobytes()).decode()))
print(len(j) // 1024, 'KB')
