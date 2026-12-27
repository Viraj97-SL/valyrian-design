# Mean absolute difference between neighbouring pictures at 160 px wide, to find jumps.
#   python steps.py frames/d [from to]
import sys,glob,os
import numpy as np
from PIL import Image
d=sys.argv[1]; fs=sorted(glob.glob(d+'/f*.webp'))
ims=[]
for f in fs:
    im=Image.open(f).convert('RGB'); w=160 if im.width>im.height else 90
    ims.append(np.asarray(im.resize((w,round(im.height*w/im.width)),Image.BOX),float))
n=[int(os.path.basename(f)[1:4]) for f in fs]
D={n[i+1]:float(np.abs(ims[i+1]-ims[i]).mean()) for i in range(len(fs)-1) if n[i+1]==n[i]+1}
for k,v in D.items():
    near=[D[j] for j in range(k-3,k+4) if j!=k and j in D]
    if near and v>2*np.median(near) and v>3: print('jump into',k,round(v,1),'neighbours',round(float(np.median(near)),1))
if len(sys.argv)>3: print(' '.join(f'{k}:{D[k]:.0f}' for k in range(int(sys.argv[2]),int(sys.argv[3])+1) if k in D))
