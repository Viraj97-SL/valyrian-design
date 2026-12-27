import json,re,sys,shutil,io,os
from PIL import Image, ImageChops
S='/tmp/claude-0/s/748574623635/scratchpad'
A='/home/user/valyrian-design/plugins/valyrian-design/skills/design-pieces/assets'
F='/home/user/valyrian-design/plugins/valyrian-design/skills/design-library/fonts'
def webp(im,path,limit,q=86,**kw):
    while True:
        b=io.BytesIO(); im.save(b,'webp',quality=q,method=6,**kw)
        if b.tell()<limit or q<=40: break
        q-=4
    open(path,'wb').write(b.getvalue()); return b.tell()
def ground(im):
    w,h=im.size; px=[im.getpixel((x,y)) for x in range(0,w,20) for y in (2,h-3)]+[im.getpixel((x,y)) for y in range(0,h,20) for x in (2,w-3)]
    return '#%02x%02x%02x'%tuple(sorted(p[i] for p in px)[len(px)//2] for i in range(3))
def code(name,id,spec):
    s=open(f'{S}/js/{id}.js').read().replace('/*SPEC*/{}',json.dumps(spec,separators=(',',':')))
    open(f'{A}/{id}/{id}.js','w').write(s)
def common(id,fonts):
    for f in fonts:
        for n in (f+'.woff2',f+'-OFL.txt'): shutil.copy(f'{F}/{n}',f'{A}/{id}/{n}')
for n,id,N,label,key,font in [('rope','rope-clasp',12,[460,104],'plate','ebgaramond'),('carabiner','carabiner',12,[420,156],'label','figtree'),('dough','dough-button',8,[440,100],'slip','fraunces')]:
    if len(sys.argv)>1 and id not in sys.argv: continue
    os.makedirs(f'{A}/{id}',exist_ok=True)
    j=json.load(open(f'{S}/c/{n}.json'))
    base=Image.open(f'{S}/c/{n}-base.png').convert('RGB')
    # each frame fades out at its edges, so no seam shows where it lies on the still
    fr=[Image.open(f'{S}/c/{n}-{i}.png').convert('RGBA') for i in range(N)]
    w,h=fr[0].size; cols=3; atlas=Image.new('RGBA',(w*cols,h*((N+cols-1)//cols)))
    x0,y0,x1,y1=j['border']
    fade=lambda d:max(0,min(255,int((d-2)*255/18)))   # not on a side that is the picture's own edge
    ramp=lambda L,lo,hi:[min(fade(i) if lo else 255,fade(L-1-i) if hi else 255) for i in range(L)]
    rx=Image.new('L',(w,1)); rx.putdata(ramp(w,x0>0,x1<1200)); ry=Image.new('L',(1,h)); ry.putdata(ramp(h,y0>0,y1<900))
    mask=ImageChops.multiply(rx.resize((w,h)),ry.resize((w,h)))
    for i,f in enumerate(fr): f.putalpha(mask); atlas.paste(f,((i%cols)*w,(i//cols)*h))
    a=webp(base,f'{A}/{id}/base.webp',90000); b=webp(atlas,f'{A}/{id}/frames.webp',300000,80,alpha_quality=60)
    print(id,base.size,atlas.size,a,b,ground(base))
    code(n,id,{'frames':N,'cols':cols,'border':j['border'],'quad':j[key],'hit':j['hit'],'ground':ground(base),'label':label})
    shutil.copy(f'{S}/js/player.js',f'{A}/{id}/player.js'); common(id,[font])
if len(sys.argv)<2 or 'carbon-copy' in sys.argv:
    id='carbon-copy'; os.makedirs(f'{A}/{id}',exist_ok=True)
    j=json.load(open(f'{S}/c/carbon.json'))
    desk=Image.open(f'{S}/c/carbon-desk.png').convert('RGB')
    print(webp(desk,f'{A}/{id}/desk.webp',90000),webp(Image.open(f'{S}/c/carbon-copy.png').convert('RGBA'),f'{A}/{id}/copy.webp',90000,alpha_quality=85),webp(Image.open(f'{S}/c/carbon-stack.png').convert('RGBA'),f'{A}/{id}/stack.webp',130000,alpha_quality=85),ground(desk))
    code('carbon',id,{'quad':j['quad'],'copyQuad':j['copyQuad'],'tuck':j['tuck'],'ground':ground(desk),'label':[560,260],'copyLabel':[520,108]})
    shutil.copy(f'{S}/js/player.js',f'{A}/{id}/player.js'); common(id,['spacemono','figtree'])
