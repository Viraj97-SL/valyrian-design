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
    d2=dx*dx+dy*dy                                                 # one small round spark, no cross
    s=1.1*np.exp(-d2/(r*.17)**2)+.30*np.exp(-d2/(r*.55)**2)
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
    # just under the line the water bends what is behind it, most at the surface
    near=np.exp(-np.clip(yy,0,None)/(h*.05))
    dy=(near*h*.016*(1+.35*np.sin(np.arange(w)[None,:]*.031+f*1.3))).astype(int)
    dx=(near*h*.006*np.sin(np.arange(w)[None,:]*.052+yy*.09+f)).astype(int)
    rows=np.clip(np.arange(h)[:,None]+dy,0,h-1); cols=np.clip(np.arange(w)[None,:]+dx,0,w-1)
    b=b[rows,cols]*np.array([.985,.998,1.0])
    out=a*(1-under)+b*under
    out=out*(1-.09*np.exp(-((yy-h*.005)/(h*.0045))**2))[...,None]    # a fine dark lip
    glint_=np.exp(-((yy+h*.001)/(h*.0016))**2)[...,None]
    return out+(1-out)*glint_*.55
for f in sorted(glob.glob(src+'/f[0-9][0-9][0-9].png')):
    a=np.asarray(Image.open(f).convert('RGB'),np.float32)/255
    u=f[:-4]+'_under.png'
    out_=f'{dst}/{os.path.basename(f)[:-4]}.webp'
    if os.path.exists(out_) and os.path.getmtime(out_)>os.path.getmtime(u if os.path.exists(u) else f): continue
    if os.path.exists(u): a=waterline(a,np.asarray(Image.open(u).convert('RGB'),np.float32)/255,int(os.path.basename(f)[1:4]))
    a=np.interp(a,x,lut)
    j=f[:-4]+'.json'
    if os.path.exists(j): a=glint(a,json.load(open(j)))
    name=os.path.basename(f)[:-4]
    Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save(f'{dst}/{name}.webp',quality=q,method=6)
