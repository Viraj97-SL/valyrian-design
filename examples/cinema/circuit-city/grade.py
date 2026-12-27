# A print grade for a night film: a soft warm bloom round lamps and bright metal, a gentle curve, a vignette, then WebP.
#   python grade.py raw/d frames/d 80
import sys,os,glob,io
import numpy as np
from PIL import Image, ImageFilter
from concurrent.futures import ProcessPoolExecutor
CAP_D,CAP_M=66000,60000     # bytes a frame; most frames are far smaller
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
    d=np.random.default_rng(1).random((h,w,1)).astype(np.float32)-.5     # the same dither in every frame, against banding
    return Image.fromarray((np.clip(a+d/255,0,1)*255+.5).astype(np.uint8))
def one(job):
    f,out,q=job; im=grade(Image.open(f))
    cap=CAP_D if im.width>im.height else CAP_M
    while True:                      # the best quality that keeps the folder under 5,000,000 bytes
        b=io.BytesIO(); im.save(b,'WEBP',quality=q,method=6)
        if b.tell()<=cap or q<=40: break
        q-=3
    open(f'{out}/{os.path.basename(f)[:-4]}.webp','wb').write(b.getvalue())
    return q
if __name__=='__main__':
    A,B,Q=sys.argv[1],sys.argv[2],int(sys.argv[3]); os.makedirs(B,exist_ok=True)
    with ProcessPoolExecutor(4) as p: qs=list(p.map(one,[(f,B,Q) for f in sorted(glob.glob(A+'/*.png'))]))
    total=sum(os.path.getsize(f) for f in glob.glob(B+'/*.webp'))
    print(len(qs),'frames, quality',min(qs),'to',max(qs),',',total,'bytes')
