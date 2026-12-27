import json,re,sys
import numpy as np
from PIL import Image
def lum(a):
    a=a/255; a=np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4); return a@np.array((.2126,.7152,.0722))
d=sys.argv[1]
for f,rs in json.load(open(d+'/rects.json')).items():
    im=np.array(Image.open(f'{d}/bg-{f}.png').convert('RGB'),float); worst={}
    for r in rs:
        px=lum(im[int(r['y']+2):int(r['y']+r['h']-2),int(r['x']):int(r['x']+r['w'])])
        v=[float(x) for x in re.findall(r'[\d.]+',r['c'])[:3]]; t=lum(np.array(v))
        cr=(np.maximum(px,t)+.05)/(np.minimum(px,t)+.05)
        k=r['kind']; v2=(round(float(np.percentile(cr,10)),1),round(float(np.median(cr)),1)); worst[k]=min(worst.get(k,(99,99)),v2)
    print(f,worst)
