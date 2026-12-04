# Letras japonesas para el decorado del Kanjo (carteles de tiendas genéricas y letras pintadas en el asfalto).
# Se dibujan con la fuente Noto Sans CJK (licencia SIL Open Font) a 32×32 px, 1 bit por píxel. Salida: juego/js/kjglyph_data.js
import json, base64, numpy as np
from PIL import Image, ImageDraw, ImageFont
WORDS = ['ラーメン', 'たこ焼', '居酒屋', '焼肉', '寿司', '駐車場', 'カラオケ', '喫茶', 'うどん', '本屋', '電器', '薬局', 'ホテル', '中古車', '二十四時間', '不動産', '串カツ',
         'お好み焼', '大阪', '旅館', '銭湯', '珈琲', '弁当', '餃子', '洋服', '眼鏡', '酒', '質', '麻雀', '整骨院', '歯科', '天ぷら', 'そば', 'ゲーム', '時計', '花屋']
ROAD = ['速度落せ', '追越禁止', '注意']
chars = sorted(set(''.join(WORDS + ROAD)))
F = ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc', 30, index=0)   # index 0 = JP
S = 32; bits = bytearray()
for ch in chars:
    im = Image.new('L', (S, S), 0); d = ImageDraw.Draw(im); bb = d.textbbox((0, 0), ch, font=F)
    d.text(((S - (bb[2] - bb[0])) / 2 - bb[0], (S - (bb[3] - bb[1])) / 2 - bb[1]), ch, font=F, fill=255)
    a = (np.asarray(im) > 110).astype(np.uint8).reshape(-1); bits += np.packbits(a).tobytes()
out = {'size': S, 'chars': ''.join(chars), 'bits': base64.b64encode(bytes(bits)).decode(), 'words': WORDS, 'road': ROAD}
open('juego/js/kjglyph_data.js', 'w', encoding='utf-8').write('// Letras para los carteles y el asfalto del Kanjo (tools/kanjo/glifos.py; fuente Noto Sans CJK, SIL Open Font License)\nwindow.BRR = window.BRR || {}; BRR.KJ_GLYPHS = ' + json.dumps(out, ensure_ascii=False) + ';\n')
print(len(chars), 'letras', len(bits), 'bytes')
