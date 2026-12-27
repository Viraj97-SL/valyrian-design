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
def waterline(a,b,f):
    # the camera sinks through the surface: below the line is the view from under it
    h,w,_=a.shape; k=(f-24)/6.
    k=k*k*(3-2*k)
    x=np.arange(w)/w
    line=h*(1.04-1.08*k)+h*(.010*np.sin(x*13+f*1.7)+.006*np.sin(x*31-f*2.3)+.003*np.sin(x*71+f))
    yy=np.arange(h)[:,None]-line[None,:]                          # pixels below the line
    under=np.clip(yy/2+.5,0,1)[...,None]
    bend=(np.exp(-np.abs(yy)/(h*.035))*h*.012*np.sin(np.arange(w)[None,:]*.045+f)).astype(int)
    rows=np.clip(np.arange(h)[:,None]+bend,0,h-1); cols=np.arange(w)[None,:]
    b=b[rows,cols]*np.array([.985,.998,1.0])
    out=a*(1-under)+b*under
    out=out*(1-.16*np.exp(-((yy-h*.010)/(h*.008))**2))[...,None]    # the dark lip of the meniscus
    glint_=np.exp(-((yy+h*.002)/(h*.0028))**2)[...,None]
    return out+(1-out)*glint_*.8
for f in sorted(glob.glob(src+'/f[0-9][0-9][0-9].png')):
    a=np.asarray(Image.open(f).convert('RGB'),np.float32)/255
    u=f[:-4]+'_under.png'
    if os.path.exists(u): a=waterline(a,np.asarray(Image.open(u).convert('RGB'),np.float32)/255,int(os.path.basename(f)[1:4]))
    a=np.interp(a,x,lut)
    j=f[:-4]+'.json'
    if os.path.exists(j): a=glint(a,json.load(open(j)))
    name=os.path.basename(f)[:-4]
    Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save(f'{dst}/{name}.webp',quality=q,method=6)
