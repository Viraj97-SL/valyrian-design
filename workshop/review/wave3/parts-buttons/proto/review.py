import io
from PIL import Image
A='/home/user/valyrian-design/plugins/valyrian-design/skills/design-pieces/assets'
R='/home/user/valyrian-design/workshop/review/wave3/parts-buttons'
def save(im,path,limit):
    for q in range(88,30,-4):
        b=io.BytesIO(); im.save(b,'webp',quality=q,method=6)
        if b.tell()<limit: break
    open(path,'wb').write(b.getvalue())
o=lambda n:Image.open(n+'.png').convert('RGB')
best={'rope-clasp':'mid','carabiner':'end','dough-button':'mid','carbon-copy':'end'}
for id,m in best.items():
    save(o(f'{id}-1200-{m}'),f'{A}/{id}/still.webp',145000)
    save(o(f'{id}-1440-rest'),f'{R}/{id}-1440.webp',195000)
    save(o(f'{id}-390-rest'),f'{R}/{id}-390.webp',195000)
    strip=Image.new('RGB',(2000,375),'white')
    for i,n in enumerate([f'{id}-s-focus',f'{id}-1200-mid',f'{id}-1200-end',f'{id}-s-failed']): strip.paste(o(n).resize((500,375),Image.LANCZOS),(i*500,0))
    save(strip,f'{R}/{id}-states.webp',195000)
sheet=Image.new('RGB',(2000,1500),'white')
for i,id in enumerate(best): sheet.paste(Image.open(f'{R}/{id}-states.webp'),(0,i*375))
sheet.resize((1600,1200)).save('all-states.png')
