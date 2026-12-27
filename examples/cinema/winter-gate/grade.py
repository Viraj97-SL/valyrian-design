# The dawn through the gap, a light film grade, and WebP. Needs pillow, numpy and ffmpeg.
#   python grade.py raw/d frames/d 80      the number is the best quality to try; it steps down until the set is under 5 MB
import sys,os,glob,json,subprocess
import numpy as np
from PIL import Image,ImageFilter
from concurrent.futures import ProcessPoolExecutor

def rays(a,src,k):
    """light through the doors: the bright warm part of the picture, smeared away from where the sun sits"""
    h,w,_=a.shape; sw,sh=w//4,h//4
    small=np.asarray(Image.fromarray((a*255).astype(np.uint8)).resize((sw,sh),Image.BILINEAR),np.float32)/255
    lum=small@np.array((.3,.6,.1),np.float32); warm=np.clip((small[...,0]-small[...,2])*4+.2,0,1)
    hot=small*(np.clip((lum-.50)/.35,0,1)*warm)[...,None]
    cx,cy=src[0]*sw,src[1]*sh; yy,xx=np.mgrid[0:sh,0:sw].astype(np.float32)
    acc=np.zeros_like(hot); n=48
    for i in range(n):
        s=1-.62*i/n                                              # sample back towards the source
        X=np.clip(cx+(xx-cx)*s,0,sw-1).astype(np.int32); Y=np.clip(cy+(yy-cy)*s,0,sh-1).astype(np.int32)
        acc+=hot[Y,X]*(1-i/n)
    acc/=n*.5
    th=np.arctan2(yy-cy,xx-cx)                                   # shafts, not a plain haze
    beam=.62+.38*np.sin(th*23+1.7)*np.sin(th*11+.4)+.22*np.sin(th*47+2.1)
    acc*=np.clip(beam,.15,1.6)[...,None]
    def up(x,r): return np.asarray(Image.fromarray((np.clip(x,0,1)*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)).resize((w,h),Image.BICUBIC),np.float32)/255
    light=up(acc,1.2)*1.15*k+up(hot,sw/60)*.30+up(hot,sw/14)*.45*k
    light*=np.array((1.0,.82,.56),np.float32)
    return 1-(1-a)*(1-np.clip(light,0,1))

def grade(f):
    a=np.asarray(Image.open(f).convert('RGB'),np.float32)/255
    meta=f[:-4]+'.json'
    if os.path.exists(meta):
        x,y,k=json.load(open(meta))
        a=rays(a,(x,y),k)
    h,w,_=a.shape
    l=(a@np.array((.2126,.7152,.0722),np.float32))[...,None]
    a=l+(a-l)*1.08
    cool=np.array((.94,.99,1.07),np.float32); warm=np.array((1.05,1.0,.93),np.float32)
    a=a*(cool+(warm-cool)*np.clip((l-.15)/.55,0,1))              # blue shadows, gold highlights
    s=a*a*(3-2*a); a=a+(s-a)*.16
    yy,xx=np.mgrid[0:h,0:w].astype(np.float32); r=((xx/w-.5)**2+(yy/h-.5)**2)*2
    a*=(1-.22*np.clip(r,0,1)**1.6)[...,None]
    if h>w:                                                      # phones: hold back the near snow, so the beam keeps its grain
        near=np.clip((yy/h-.62)/.30,0,1); near=near*near*(3-2*near)
        lum=a@np.array((.2126,.7152,.0722),np.float32)
        a*=(1-.30*near*np.clip((lum-.45)/.45,0,1))[...,None]
    return Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8))

def one(job):
    f,o,q=job; im=grade(f)
    subprocess.run(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{im.width}x{im.height}','-i','-','-c:v','libwebp','-preset','photo','-quality',str(q),'-compression_level','6',o],input=im.tobytes(),check=True)

if __name__=='__main__':
    A,B,Q=sys.argv[1],sys.argv[2],int(sys.argv[3]); os.makedirs(B,exist_ok=True); BUDGET=4_900_000
    jobs=[(f,f'{B}/{os.path.basename(f)[:-4]}.webp') for f in sorted(glob.glob(A+'/*.png'))]
    with ProcessPoolExecutor(4) as p:
        while True:                                              # lower the quality until the set fits the budget
            list(p.map(one,[(f,o,Q) for f,o in jobs])); size=sum(os.path.getsize(o) for _,o in jobs)
            print(f'quality {Q}: {size/1e6:.2f} MB')
            if size<=BUDGET or Q<=30: break
            Q-=4
