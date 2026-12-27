# A print grade for First fold: a soft halo round the lamps, green-grey shadows at dusk, warm lights, then WebP.
#   python grade.py raw/d frames/d 82     the number is the best quality to try; it steps down until the set is under 5 MB
#   python grade.py raw/d frames/d 78 --new   only the pictures not there yet (used while rendering)
import sys,os,glob,re,subprocess
import numpy as np
from PIL import Image,ImageFilter
from concurrent.futures import ProcessPoolExecutor

def smooth(t): t=min(1.,max(0.,t)); return t*t*(3-2*t)
def grade(path):
    f=int(re.search(r'f(\d+)',os.path.basename(path)).group(1)); dusk=smooth((f-72)/24)
    im=Image.open(path).convert('RGB'); w,h=im.size; a=np.asarray(im,np.float32)/255
    lum=a@np.array((.2126,.7152,.0722),np.float32)
    warm=np.clip((a[...,0]-a[...,2])*3,0,1)
    hot=a*(np.clip((lum-.55)/.35,0,1)*warm)[...,None]                     # only lamp light blooms, never the sky
    src=Image.fromarray((np.clip(hot,0,1)*255).astype(np.uint8))
    halo=sum(np.asarray(src.filter(ImageFilter.GaussianBlur(w*r)),np.float32)*k for r,k in ((.004,.45),(.018,.35)))/255
    a=1-(1-a)*(1-np.clip(halo*dusk,0,1))
    l=(a@np.array((.2126,.7152,.0722),np.float32))[...,None]
    tint=np.array((.94,.99,1.05),np.float32); light=np.array((1.02,1.0,.975),np.float32)
    k=np.clip((l-.12)/.55,0,1)
    a=a*((1-dusk)*(1+(light-1)*.5*k)+dusk*(tint+(light-tint)*k))
    s=a*a*(3-2*a); a=a+(s-a)*(.10+.06*dusk)
    yy,xx=np.mgrid[0:h,0:w].astype(np.float32); r=((xx/w-.52)**2+(yy/h-.52)**2)*2
    a*=(1-.17*np.clip(r,0,1)**1.5)[...,None]
    return Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8))

def one(job):
    f,o,q=job
    if NEW and os.path.exists(o): return
    im=grade(f)
    subprocess.run(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{im.width}x{im.height}','-i','-','-c:v','libwebp','-preset','photo','-quality',str(q),'-compression_level','6',o],input=im.tobytes(),check=True)

NEW='--new' in sys.argv     # only pictures not made yet, at the quality given, with no budget check
if __name__=='__main__':
    A,B,Q=sys.argv[1],sys.argv[2],int(sys.argv[3]); os.makedirs(B,exist_ok=True); BUDGET=4_900_000
    jobs=[(f,f'{B}/{os.path.basename(f)[:-4]}.webp') for f in sorted(glob.glob(A+'/*.png'))]
    with ProcessPoolExecutor(4) as p:
        while True:
            list(p.map(one,[(f,o,Q) for f,o in jobs])); size=sum(os.path.getsize(o) for _,o in jobs)
            print(f'quality {Q}: {size/1e6:.2f} MB')
            if NEW or size<=BUDGET or Q<=40: break
            Q-=4
