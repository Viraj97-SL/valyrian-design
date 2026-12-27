# A print grade: teal in the shadows, gold in the light, a soft glow round the brightest places, then WebP.
#   python grade.py raw/d frames/d 80
import sys,os,glob,subprocess
import numpy as np
from PIL import Image, ImageFilter
from concurrent.futures import ProcessPoolExecutor
def grade(im):
    im=im.convert('RGB'); a=np.asarray(im,np.float32)/255
    hi=Image.fromarray((np.clip((a-.74)/.26,0,1)*255).astype(np.uint8))
    g=np.asarray(hi.filter(ImageFilter.GaussianBlur(im.width*.012)),np.float32)/255
    a=1-(1-a)*(1-g*.28)
    l=(a@np.array((.2126,.7152,.0722),np.float32))[...,None]
    sh=np.clip((.44-l)/.28,0,1); sh=sh*sh*(3-2*sh); hl=np.clip((l-.45)/.55,0,1)
    a=a+(l*np.array((.50,1.10,1.22),np.float32)-a)*sh*.48+hl*np.array((.012,.004,-.018),np.float32)
    a=np.clip(a,0,1); s=a*a*(3-2*a); a=a+(s-a)*.20
    h,w=a.shape[:2]; yy,xx=np.mgrid[0:h,0:w].astype(np.float32)
    v=1-.16*np.clip(((xx/w-.55)**2+(yy/h-.52)**2)*2.2,0,1); a=a*v[...,None]
    return Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8))
def one(job):
    f,out,q=job; im=grade(Image.open(f)); o=f'{out}/{os.path.basename(f)[:-4]}.webp'
    subprocess.run(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{im.width}x{im.height}','-i','-','-c:v','libwebp','-preset','photo','-quality',str(q),'-compression_level','6',o],input=im.tobytes(),check=True)
if __name__=='__main__':
    A,B,Q=sys.argv[1],sys.argv[2],int(sys.argv[3]); os.makedirs(B,exist_ok=True)
    with ProcessPoolExecutor(4) as p: list(p.map(one,[(f,B,Q) for f in sorted(glob.glob(A+'/*.png'))]))
