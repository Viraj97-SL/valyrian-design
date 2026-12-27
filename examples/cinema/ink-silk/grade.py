# The finish: a gentle print curve, one thin glint on the bead, and WebP under the size limit.
#   python grade.py raw/d frames/d [quality]
import sys,os,glob,json
import numpy as np
from PIL import Image
src,dst=sys.argv[1],sys.argv[2]; q=int(sys.argv[3]) if len(sys.argv)>3 else 80
os.makedirs(dst,exist_ok=True)
x=np.linspace(0,1,256)
# deeper shadows and mid-tones, highlights held under white
lut=np.interp(x,[0,.12,.35,.60,.80,.92,1],[0,.095,.325,.595,.815,.935,.985])
def glint(a,n):
    h,w,_=a.shape; g=n['glint']
    if g<=0: return a
    cx,cy,r=n['x']*w,n['y']*h,max(2.,n['r']*w)
    yy,xx=np.mgrid[0:h,0:w].astype(float)
    dx,dy=xx-(cx-r*.3),yy-(cy-r*.35)
    def ray(u,v,L): return np.exp(-(v/.75)**2)*np.exp(-np.abs(u)/L)
    s=.8*ray(dx,dy,r*1.3)+.55*ray(dy,dx,r*.7)+1.1*np.exp(-(dx*dx+dy*dy)/(r*.28)**2)
    s=np.clip(s*g,0,1)[...,None]
    return a+(np.array([1.,.97,.93])-a)*s*.95
for f in sorted(glob.glob(src+'/f*.png')):
    a=np.asarray(Image.open(f).convert('RGB'),np.float32)/255
    a=np.interp(a,x,lut)
    j=f[:-4]+'.json'
    if os.path.exists(j): a=glint(a,json.load(open(j)))
    name=os.path.basename(f)[:-4]
    Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save(f'{dst}/{name}.webp',quality=q,method=6)
