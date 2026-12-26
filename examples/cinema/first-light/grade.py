# a light print grade: a little more depth and warmth, then WebP
import sys,os,glob,subprocess
import numpy as np
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
A,B,Q=(sys.argv[1],sys.argv[2],int(sys.argv[3])) if len(sys.argv)>3 else ('','',0)
def grade(im):
    a=np.asarray(im.convert('RGB'),np.float32)/255; l=(a@np.array((.2126,.7152,.0722),np.float32))[...,None]
    c=l+(a-l)*(1.11-.05*l); t=c; s=t*t*(3-2*t); c=t+(s-t)*.34; c=c*np.array((1.012,1.0,.985),np.float32)+.004
    return Image.fromarray((np.clip(c,0,1)*255+.5).astype(np.uint8))
def one(f):
    im=grade(Image.open(f)); o=f'{B}/{os.path.basename(f)[:-4]}.webp'
    subprocess.run(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{im.width}x{im.height}','-i','-','-c:v','libwebp','-preset','photo','-quality',str(Q),'-compression_level','6',o],input=im.tobytes(),check=True)
if __name__=='__main__':
    os.makedirs(B,exist_ok=True)
    with ProcessPoolExecutor(4) as p: list(p.map(one,sorted(glob.glob(A+'/*.png'))))
