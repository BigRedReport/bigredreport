# Tokyo C1 (modo Kanjo): alturas reales (sube a los viaductos y baja a la trinchera y a los túneles), tramos en trinchera,
# aparcamiento y la ruta interior (el otro sentido). El perfil de alturas se tomó como guía de un mapa de referencia
# (solo la altura de la línea central, ajustada a nuestro trazado de OpenStreetMap; ningún modelo ni textura).
# Uso: python3 tools/kanjo/c1_mejoras.py perfil_exterior.npy perfil_interior.npy   (alturas por punto de nuestro trazado)
import sys, json, numpy as np
f = 'juego/js/kanjo_c1_data.js'; s = open(f, encoding='utf-8').read(); i = s.index('.concat(') + 8
T, end = json.JSONDecoder().raw_decode(s[i:]); t = [x for x in T if x['id'] == 'brrkanjo-c1tokyo'][0]
yo, yi = np.load(sys.argv[1]), np.load(sys.argv[2]); n = len(t['road']); assert len(yo) == n and len(yi) == n
t.setdefault('hs0', t['hs'])
R = np.array(t['road']) * 20.0; cs = np.r_[0, np.cumsum(np.hypot(*np.diff(np.vstack([R, R[:1]]), axis=0).T))]; fr = cs[:-1] / cs[-1]
def prof(y): return [round(float(np.clip(13 + v * 0.55, 5, 26)), 1) for v in y]
def spans(mask, f):
    out, st = [], None
    for k in range(len(mask) + 1):
        m = mask[k] if k < len(mask) else False
        if m and st is None: st = k
        if not m and st is not None:
            if f[min(k, len(f) - 1)] - f[st] > 0.008: out.append([round(float(f[st]), 4), round(float(f[min(k, len(f) - 1)]), 4)])
            st = None
    return out
inT = lambda fv, tun: any(a <= fv < b for a, b in tun)
t['hs'] = prof(yo); t['trench'] = spans([yo[k] < -4 and not inT(fr[k], t['tun']) for k in range(n)], fr)
t['pa'] = [0.3813, 170, 40, -1]; t['rev'] = 2
# ruta interior: el mismo trazado al revés, con su perfil; la salida en el mismo sitio
ri = [t['road'][0]] + t['road'][:0:-1]; yi2 = np.r_[yi[:1], yi[:0:-1]]; fi = np.r_[0, 1 - fr[:0:-1]]
tun_i = sorted([[round(1 - b, 4), round(1 - a, 4)] for a, b in t['tun']])
inn = {k: v for k, v in t.items() if k not in ('cover', 'hs0')}
inn.update({'id': 'brrkanjo-c1tokyo-in', 'name': 'Tokyo C1 · Interior', 'road': ri, 'hs': prof(yi2), 'tun': tun_i, 'trench': spans([yi2[k] < -4 and not inT(fi[k], tun_i) for k in range(n)], fi),
            'pa': [0.601, 170, 40, 1], 'desc': 'Ruta C1 de la Shuto Expressway en sentido interior (el otro carril de la circular).', 'rev': 1})
T = [x for x in T if x['id'] != 'brrkanjo-c1tokyo-in']; T.insert(T.index(t) + 1, inn)
s = s[:i] + json.dumps(T, ensure_ascii=False, separators=(',', ':')) + s[i + end:]
if 'brrkanjo-c1tokyo-in' not in s.split('BRR.KANJO_TRACKS')[-1]:
    s = s.replace('{"id":"brrkanjo-c1tokyo","name":"Tokyo C1","place":"Japón","laps":1}]', '{"id":"brrkanjo-c1tokyo","name":"Tokyo C1","place":"Japón","laps":1},{"id":"brrkanjo-c1tokyo-in","name":"Tokyo C1 · Interior","place":"Japón","laps":1}]')
open(f, 'w', encoding='utf-8').write(s)
print('exterior hs %.1f..%.1f trinchera %s' % (min(t['hs']), max(t['hs']), t['trench'])); print('interior trinchera', inn['trench'], 'tun', tun_i, 'pa', inn['pa'])
