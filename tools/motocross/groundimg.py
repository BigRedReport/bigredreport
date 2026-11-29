import numpy as np, json, sys
from PIL import Image
b=sys.argv[1]; out=sys.argv[2]; px=float(sys.argv[3]) if len(sys.argv)>3 else 2  # pixels per terrain unit
m=json.load(open(b+'/trn.json')); n=m['size']
W=int((n-1)*px); img=Image.new('RGB',(W,W),(0,0,0))
tex={}
for x,z,s,t in m['tiles']:
    if t not in tex:
        sz=m['tex'][t]; lv=sz//2 if sz>128 else sz
        tex[t]=Image.frombytes('RGBA',(lv,lv),open('%s/tex%d.rgba'%(b,t),'rb').read()).convert('RGB')
    S=int(round(s*px)); img.paste(tex[t].resize((S,S)),(int(x*px),int(z*px)))
img.save(out); print(W)
