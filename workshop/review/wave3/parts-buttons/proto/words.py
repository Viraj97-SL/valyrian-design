import json,re
import numpy as np
from PIL import Image
def lum(a):
    a=a/255; a=np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4); return a@np.array((.2126,.7152,.0722))
worst={}
for s in json.load(open('words.json')):
    im=np.array(Image.open(s['f']).convert('RGB'),float)
    for r in s['rects']:
        px=im[int(r['y']+r['h']*.16):int(r['y']+r['h']*.84),int(r['x']+1):int(r['x']+r['w']-1)]
        if not px.size: continue
        t=np.array([float(v) for v in re.findall(r'[\d.]+',r['c'])[:3]])
        a=r['a']; fg=lum(t*a+px*(1-a)) if a<1 else lum(t)
        bg=lum(px); cr=(np.maximum(bg,fg)+.05)/(np.minimum(bg,fg)+.05)
        k=(s['id'],r['t']); v=(round(float(cr.min()),2),round(float(np.median(cr)),1))
        if k not in worst or v[0]<worst[k][0]: worst[k]=v
for (i,t),(mn,md) in worst.items(): print(f'{i:13} {mn:5} (median {md:5})  {t}')
