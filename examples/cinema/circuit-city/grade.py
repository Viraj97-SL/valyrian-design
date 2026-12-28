# A print grade for a night film: a soft warm bloom round lamps and bright metal, a gentle curve, a vignette, then WebP.
#   python grade.py raw/d frames/d 86
# The number is the best WebP quality to use. Frames too big for the folder to stay under 5,000,000 bytes
# are stepped down, the largest first, so that the quiet frames keep the best quality.
import sys,os,glob,io,json
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
from concurrent.futures import ProcessPoolExecutor
HERE=os.path.dirname(os.path.abspath(__file__))
OUTLINE=json.load(open(f'{HERE}/outline.json'))
def keep_gold(im,n):
    """while the light changes from the room's to the city's, the contact and dome stay the brightest thing"""
    lift=float(np.interp(n,[76,80,84,87,91,95,100],[0,.25,.75,1.0,.75,.35,0]))
    if lift<=0: return im
    w,h=im.size; m=Image.new('L',(w,h))
    ImageDraw.Draw(m).polygon([(x*w,y*h) for x,y in OUTLINE['d' if w>h else 'm'][str(n)]],fill=255)
    m=np.asarray(m.filter(ImageFilter.GaussianBlur(max(w,h)/500)),np.float32)[...,None]/255
    a=np.asarray(im,np.float32)/255
    a=a+(1-(1-a)**(1+lift)-a)*m
    return Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8))
def grade(im):
    im=im.convert('RGB'); w,h=im.size; a=np.asarray(im,np.float32)/255
    # only warm, bright light blooms, so lamps spread like they do through a lens and grey metal stays crisp
    lum=a@np.array((.2126,.7152,.0722),np.float32); warm=np.clip((a[...,0]-a[...,2])/.25,0,1)
    hi=a*(np.clip((lum-.38)/.45,0,1)*warm)[...,None]
    src=Image.fromarray((hi*255).astype(np.uint8)); glow=np.zeros_like(a)
    for rad,k in ((w/420,.55),(w/110,.40),(w/32,.30)):
        glow+=np.asarray(src.filter(ImageFilter.GaussianBlur(rad)),np.float32)/255*k
    a=1-(1-a)*(1-np.clip(glow,0,.85))
    s=a*a*(3-2*a); a=a+(s-a)*.10
    a=a*(1-.006)+.006*np.array((1.0,.9,.85),np.float32)          # blacks are a warm near-black, not a hole
    yy,xx=np.mgrid[0:h,0:w].astype(np.float32)
    a*= (1-.18*np.clip(((xx/w-.55)**2+(yy/h-.5)**2)*2.0,0,1))[...,None]
    return Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8))
BUDGET=4_950_000
def one(job):
    f,top=job; im=grade(keep_gold(Image.open(f).convert('RGB'),int(os.path.basename(f)[1:4]))); out={}
    for q in [top]+[x for x in (80,74,68,62,56,50,44,38,32) if x<top]:
        b=io.BytesIO(); im.save(b,'WEBP',quality=q,method=6); out[q]=b.getvalue()
    return os.path.basename(f)[:-4],out
def fit(frames,cap):
    pick={}
    for n,v in frames:
        q=next((q for q in sorted(v,reverse=True) if len(v[q])<=cap),min(v)); pick[n]=(q,v[q])
    return pick
if __name__=='__main__':
    A,B,Q=sys.argv[1],sys.argv[2],int(sys.argv[3]); os.makedirs(B,exist_ok=True)
    with ProcessPoolExecutor(4) as p: frames=list(p.map(one,[(f,Q) for f in sorted(glob.glob(A+'/*.png'))]))
    lo,hi=1000,1_000_000
    while hi-lo>200:                                     # the largest size a frame may have and still fit
        mid=(lo+hi)//2
        if sum(len(b) for _,b in fit(frames,mid).values())<=BUDGET: lo=mid
        else: hi=mid
    pick=fit(frames,lo)
    for n,(q,b) in pick.items(): open(f'{B}/{n}.webp','wb').write(b)
    qs=[q for q,_ in pick.values()]
    print(len(qs),'frames, quality',min(qs),'to',max(qs),', cap',lo,',',sum(len(b) for _,b in pick.values()),'bytes')
