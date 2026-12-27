import io,glob,os
from PIL import Image,ImageDraw
R='/home/user/valyrian-design/workshop/review/wave3/parts-buttons'
D='/home/user/valyrian-design/plugins/valyrian-design/skills/design-pieces/assets/button-set'
def save(im,path,limit):
    for q in range(86,20,-4):
        b=io.BytesIO(); im.save(b,'webp',quality=q,method=6)
        if b.tell()<limit: break
    open(path,'wb').write(b.getvalue())
for f in glob.glob(R+'/set-*.webp'): os.remove(f)
save(Image.open('w-leather-1200.png').convert('RGB'),D+'/still.webp',145000)
fams='leather matt tin news glaze anod paper enamel rubber felt wood frost resin ground plain'.split()
for i in range(4):
    part=fams[i*4:i*4+4]
    s=Image.new('RGB',(1440,1140),'white')
    for k,f in enumerate(part):
        im=Image.open(f'w-{f}-1440.png').convert('RGB').resize((720,int(Image.open(f'w-{f}-1440.png').height/2)))
        s.paste(im,((k%2)*720,(k//2)*570))
    save(s,f'{R}/set-worlds-1440-{i+1}.webp',198000)
for i in range(3):
    part=fams[i*5:i*5+5]
    ims=[Image.open(f'w-{f}-390.png').convert('RGB') for f in part]
    s=Image.new('RGB',(390*5,max(x.height for x in ims)),'white')
    for k,x in enumerate(ims): s.paste(x,(390*k,0))
    save(s,f'{R}/set-worlds-390-{i+1}.webp',198000)
    st=[Image.open(f'states-{f}.png').convert('RGB').crop((0,0,1320,226)) for f in part]
    s=Image.new('RGB',(1320,226*5),'white')
    for k,x in enumerate(st): s.paste(x,(0,226*k))
    save(s,f'{R}/set-states-{i+1}.webp',198000)
