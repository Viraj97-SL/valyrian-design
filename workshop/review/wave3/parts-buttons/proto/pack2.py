import json,io,os,sys,shutil
import numpy as np
from PIL import Image, ImageFilter, ImageChops
S='/tmp/claude-0/s/748574623635/scratchpad'
A='/home/user/valyrian-design/plugins/valyrian-design/skills/design-pieces/assets'
F='/home/user/valyrian-design/plugins/valyrian-design/skills/design-library/fonts'
def webp(im,path,limit,q=84,**kw):
    while True:
        b=io.BytesIO(); im.save(b,'webp',quality=q,method=6,**kw)
        if b.tell()<limit or q<=30: break
        q-=4
    open(path,'wb').write(b.getvalue()); return b.tell()
smooth=lambda t:t*t*(3-2*t)
def feathered(path,m=110):
    """the main render, fading into the wider one behind it"""
    im=Image.open(path).convert('RGBA'); w,h=im.size
    y,x=np.mgrid[0:h,0:w]
    a=smooth(np.clip(x/m,0,1))*smooth(np.clip((w-1-x)/m,0,1))*smooth(np.clip(y/m,0,1))*smooth(np.clip((h-1-y)/m,0,1))
    im.putalpha(Image.fromarray((a*255+.5).astype(np.uint8))); return im
def sprite(path,out,reach=34,limit=90000):
    """an object with its shadow: the shadow is kept near the object only, fading with distance, never to a straight edge"""
    im=Image.open(path).convert('RGBA'); a=np.array(im)[...,3].astype(float)/255
    solid=Image.fromarray(((a>.97)*255).astype(np.uint8)).resize((300,225),Image.BOX)
    near=solid.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(reach/3.5)).resize((1200,900),Image.BICUBIC)
    near=smooth(np.clip(np.array(near,float)/255*1.5,0,1))
    soft=np.clip((a-.04)/.96,0,1)
    a2=np.where(a>.97,a,soft*near)
    a2[a2<.012]=0
    px=np.array(im); px[...,3]=(a2*255+.5).astype(np.uint8); px[a2==0]=0
    im=Image.fromarray(px); box=im.getchannel('A').getbbox()
    webp(im.crop(box),out,limit,alpha_quality=80)
    x0,y0,x1,y1=box; return [x0,y0,x1-x0,y1-y0]
def ground(path):
    im=Image.open(path).convert('RGB').resize((60,60)); px=sorted(im.getdata(),key=sum); return '#%02x%02x%02x'%px[len(px)//2]
def code(id,spec):
    s=open(f'{S}/js/{id}.js').read().replace('/*SPEC*/{}',json.dumps(spec,separators=(',',':')))
    open(f'{A}/{id}/{id}.js','w').write(s); shutil.copy(f'{S}/js/player.js',f'{A}/{id}/player.js')
    for f in ('stage-option.js','frames.webp' if id=='carabiner' else 'stage-option.js'):
        if os.path.exists(f'{A}/{id}/{f}'): os.remove(f'{A}/{id}/{f}')
def unglint(im):
    a=np.array(im).astype(float); h,w=a.shape[:2]; top=a[:int(h*.33)].sum(2); y,x=np.unravel_index(np.argmax(np.array(Image.fromarray((top/3).astype(np.uint8)).filter(ImageFilter.BoxBlur(9)))),top.shape)
    yy,xx=np.mgrid[0:h,0:w]; d=np.hypot(xx-x,(yy-y)*1.6); R=120
    ring=(d>R)&(d<R*1.5); A_=np.c_[np.ones(ring.sum()),xx[ring]-x,yy[ring]-y]; inside=d<R*1.3
    fit=np.stack([np.c_[np.ones(inside.sum()),xx[inside]-x,yy[inside]-y]@np.linalg.lstsq(A_,a[...,k][ring],rcond=None)[0] for k in range(3)],1)
    m=smooth(np.clip((R*1.3-d[inside])/(R*.4),0,1))[:,None]; noise=np.random.default_rng(1).normal(0,2.2,(inside.sum(),1))
    a[inside]=a[inside]*(1-m)+(fit+noise)*m; return Image.fromarray(np.clip(a,0,255).astype(np.uint8))
def atlas(n,id,N,border):
    """the moving frames in a grid, each fading out at its own edges except where it meets the picture's edge"""
    fr=[Image.open(f'{S}/c/{n}-{i}.png').convert('RGBA') for i in range(N)]; w,h=fr[0].size; x0,y0,x1,y1=border
    fade=lambda d:max(0,min(255,int((d-2)*255/18)))
    ramp=lambda L,lo,hi:[min(fade(i) if lo else 255,fade(L-1-i) if hi else 255) for i in range(L)]
    rx=Image.new('L',(w,1)); rx.putdata(ramp(w,x0>0,x1<1200)); ry=Image.new('L',(1,h)); ry.putdata(ramp(h,y0>0,y1<900))
    mask=ImageChops.multiply(rx.resize((w,h)),ry.resize((w,h))); sheet=Image.new('RGBA',(w*3,h*((N+2)//3)))
    for i,f in enumerate(fr): f.putalpha(mask); sheet.paste(f,((i%3)*w,(i//3)*h))
    print(id,'frames',webp(sheet,f'{A}/{id}/frames.webp',300000,80,alpha_quality=60))
def wide(n,id):
    im=Image.open(f'{S}/c/{n}-wide.png').convert('RGB')
    if n=='carbon': im=unglint(im)
    print(id,'wide',webp(im,f'{A}/{id}/wide.webp',110000,78))
def polish(im,quad,g):
    """lifts the surface the words sit on, inside its own outline"""
    from PIL import ImageDraw
    m=Image.new('L',(im.width*4,im.height*4),0); ImageDraw.Draw(m).polygon([(x*4,y*4) for x,y in quad],fill=255)
    m=np.array(m.resize(im.size,Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.2)),float)[...,None]/255
    a=np.array(im).astype(float); a[...,:3]=a[...,:3]*(1-m)+255*(a[...,:3]/255)**g*m; return Image.fromarray((a+.5).astype(np.uint8))
def grow(q,kx,ky):
    """from the box the words use to the whole plate or slip"""
    tl,tr,br,bl=[np.array(p) for p in q]; c=(tl+tr+br+bl)/4; u=((tr-tl)+(br-bl))/4; v=((bl-tl)+(br-tr))/4
    return [tuple(c+sx*u*kx+sy*v*ky) for sx,sy in ((-1,-1),(1,-1),(1,1),(-1,1))]
def base(n,id,name='base',lift=None):
    im=feathered(f'{S}/c/{n}-{name if name=="desk" else "base"}.png')
    if lift: im=polish(im,*lift)
    print(id,name,webp(im,f'{A}/{id}/{name}.webp',100000,alpha_quality=90))
for n,id,N,label,key in [('rope','rope-clasp',12,[460,104],'plate'),('dough','dough-button',8,[440,100],'slip')]:
    j=json.load(open(f'{S}/c/{n}.json')); base(n,id,lift=(grow(j[key],*((1.284,1.284) if n=='rope' else (1.076,1.132))),.6 if n=='rope' else .62)); wide(n,id)
    atlas(n,id,N,j['border'])
    code(id,{'frames':N,'cols':3,'border':j['border'],'quad':j[key],'hit':j['hit'],'ground':ground(f'{S}/c/{n}-wide.png'),'label':label,'core':[60,100,1150,760] if n=='rope' else [240,150,960,860]})
id='carabiner'; j=json.load(open(f'{S}/c/carabiner.json')); base('carabiner',id); wide('carabiner',id)
code(id,{'core':[110,0,1070,860],'quad':j['label'],'hit':j['hit'],'ground':ground(f'{S}/c/carabiner-wide.png'),'label':[420,156],'hinge':j['hinge'],
    'gate':sprite(f'{S}/c/carabiner-gate.png',f'{A}/{id}/gate.webp',26),'travel':sprite(f'{S}/c/carabiner-travel.png',f'{A}/{id}/loop.webp'),'seated':sprite(f'{S}/c/carabiner-seated.png',f'{A}/{id}/loop-on.webp')})
id='carbon-copy'; j=json.load(open(f'{S}/c/carbon.json')); base('carbon',id,'desk'); wide('carbon',id)
code(id,{'core':[150,20,1100,860],'quad':j['quad'],'copyQuad':[[x,y+20] for x,y in j['copyQuad']],'tuck':j['tuck'],'ground':ground(f'{S}/c/carbon-wide.png'),'label':[560,260],'copyLabel':[520,108],
    'copy':sprite(f'{S}/c/carbon-copy.png',f'{A}/{id}/copy.webp',80),'stack':sprite(f'{S}/c/carbon-stack.png',f'{A}/{id}/stack.webp',80,130000)})
