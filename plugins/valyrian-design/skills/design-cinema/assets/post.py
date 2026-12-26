# Adds a soft glow to hot orange light and writes WebP frames. Needs Pillow.
# python post.py rendered_folder frames_folder 86
import sys,os,glob
from PIL import Image,ImageFilter,ImageChops
from concurrent.futures import ProcessPoolExecutor
A,B,Q=sys.argv[1],sys.argv[2],int(sys.argv[3])
def one(f):
    o=f'{B}/{os.path.basename(f)[:-4]}.webp'
    if os.path.exists(o): return
    im=Image.open(f).convert('RGB'); w,h=im.size; s=im.resize((w//4,h//4),Image.BILINEAR)
    r,g,b=s.split(); hot=ImageChops.subtract(r,b).point(lambda v:min(255,max(0,(v-60))*255//110))   # only orange light blooms
    hi=Image.composite(s,Image.new('RGB',s.size),hot); acc=None
    for rad,k in((w/320,.30),(w/80,.55),(w/22,.75)):
        g=hi.filter(ImageFilter.GaussianBlur(rad)).point(lambda v,k=k:int(v*k)); acc=g if acc is None else ImageChops.add(acc,g)
    ImageChops.screen(im,acc.resize((w,h),Image.BICUBIC)).save(o,quality=Q,method=6)
if __name__=='__main__':
    os.makedirs(B,exist_ok=True)
    with ProcessPoolExecutor(3) as p: list(p.map(one,sorted(glob.glob(A+'/*.png'))))
