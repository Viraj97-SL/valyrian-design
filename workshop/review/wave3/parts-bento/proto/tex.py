import numpy as np
from PIL import Image
S=1024; rng=np.random.default_rng(7)
def noise(fx,fy,seed):
    g=np.random.default_rng(seed).random((fy,fx))
    x=np.linspace(0,fx,S,endpoint=False); y=np.linspace(0,fy,S,endpoint=False)
    xi=x.astype(int); yi=y.astype(int); tx=x-xi; ty=y-yi; tx=tx*tx*(3-2*tx); ty=ty*ty*(3-2*ty)
    a=g[np.ix_(yi%fy,xi%fx)]; b=g[np.ix_(yi%fy,(xi+1)%fx)]; c=g[np.ix_((yi+1)%fy,xi%fx)]; d=g[np.ix_((yi+1)%fy,(xi+1)%fx)]
    return (a*(1-tx)+b*tx)*(1-ty[:,None])+(c*(1-tx)+d*tx)*ty[:,None]
# wood, grain along x
warp=noise(3,5,1)*.7+noise(9,11,2)*.25
yy=np.linspace(0,1,S,endpoint=False)[:,None]+warp*.11
rings=(np.sin(yy*2*np.pi*13)*.5+.5)**3
fib=noise(24,500,3)*.55+noise(90,900,4)*.45
pores=np.clip((noise(110,700,5)-.68)*5,0,1)
tone=np.clip(.50+.30*noise(4,14,6)-.30*rings+.34*(fib-.5)-.35*pores,0,1)
def ramp(t,stops):
    p=[s[0] for s in stops]; return np.stack([np.interp(t,p,[s[1][i] for s in stops]) for i in range(3)],-1)
wood=ramp(tone,[(0,(26,17,11)),(.35,(62,41,26)),(.6,(96,66,43)),(1,(142,106,73))])
Image.fromarray(wood.astype(np.uint8)).save('wood.webp',quality=90)
# R: fine grain, G: broad mottle, B: brushed lines along x, A unused
fine=noise(512,512,8)*.6+noise(1024,1024,9)*.4
mott=noise(6,6,10)*.5+noise(17,17,11)*.3+noise(53,53,12)*.2
brush=noise(6,620,13)*.55+noise(20,1000,14)*.45
Image.fromarray((np.stack([fine,mott,brush],-1)*255).astype(np.uint8)).save('noise.png')
# hammered glass height
from PIL import ImageFilter
h=noise(26,26,20)*.62+noise(61,61,21)*.16+noise(9,9,22)*.4
h=np.array(Image.fromarray((h/h.max()*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(6)),float)/255
h=(h-h.min())/(h.max()-h.min())
seed=np.zeros((S,S)); Y,X=np.mgrid[0:S,0:S]
for _ in range(260):
    cx,cy=rng.integers(8,S-8,2); r=rng.random()**2*3.2+.9
    s=slice(cy-6,cy+7),slice(cx-6,cx+7); seed[s]=np.maximum(seed[s],np.clip(r-np.hypot(X[s]-cx,Y[s]-cy),0,1))
Image.fromarray((np.stack([h,seed,noise(4,40,23)],-1)*255).astype(np.uint8)).save('glass.png')
