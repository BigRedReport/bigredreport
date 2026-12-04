# Osaka Loop: subidas y bajadas suaves sobre la altura del tablero (hs) de cada punto del trazado.
# Se aplica sobre kanjo_data.js; guarda las alturas de partida en hs0 para poder repetirlo.
import json, math
f = 'juego/js/kanjo_data.js'; s = open(f, encoding='utf-8').read(); i = s.index('.concat(') + 8
T, end = json.JSONDecoder().raw_decode(s[i:]); t = T[0]
base = t.get('hs0') or t['hs']; t['hs0'] = base   # alturas de partida (las del trazado real), para poder volver a aplicarlo
R = t['road']; d = [0.0]
for a, b in zip(R, R[1:]): d.append(d[-1] + math.hypot(b[0] - a[0], b[1] - a[1]) * 20)
hs = []
for h0, s_ in zip(base, d):
    w = 7.5 * math.sin(2 * math.pi * s_ / 1450 + 0.8) + 4.0 * math.sin(2 * math.pi * s_ / 610 + 2.1) + 2.5 * math.sin(2 * math.pi * s_ / 3300)
    hs.append(round(max(7.0, h0 + w), 1))
t['hs'] = hs; t['cuestas'] = 1
s = s[:i] + json.dumps(T, ensure_ascii=False, separators=(',', ':')) + s[i + end:]
open(f, 'w', encoding='utf-8').write(s); print('hs', min(hs), max(hs))
