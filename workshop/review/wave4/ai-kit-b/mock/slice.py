import numpy as np
from PIL import Image
D='plugins/valyrian-design/skills/design-pieces/assets/streaming-answer'
def clean(f):
    a=np.array(Image.open(f).convert('RGBA')).astype(float)
    al=a[...,3]/255; bg=max(al[1,1],al[1,-2],al[-2,1])+.05; al=np.clip((al-bg)/(1-bg),0,1); h,w=al.shape
    fy=np.clip(np.minimum(np.arange(h),h-1-np.arange(h))/24,0,1)[:,None]; fx=np.clip(np.minimum(np.arange(w),w-1-np.arange(w))/20,0,1)[None,:]
    a[...,3]=np.where(al>.9,al,al*fy*fx)*255
    return Image.fromarray(a.astype('uint8'))
frames=[clean(f'out/roller{i}.png') for i in range(4)]
box=frames[0].getchannel('A').point(lambda v:255 if v>6 else 0).getbbox(); y0,y1=max(0,box[1]-2),min(230,box[3]+2); H=y1-y0
for name,x0,x1 in (('l',0,168),('m',600,1400),('r',1832,2000)):
    w,h=round((x1-x0)*.66),round(H*.66)
    sheet=Image.new('RGBA',(w,h*4))
    for i,f in enumerate(frames): sheet.paste(f.crop((x0,y0,x1,y1)).resize((w,h),Image.LANCZOS),(0,i*h))
    sheet.save(f'{D}/roller-{name}.webp',quality=86,method=6); print(name,sheet.size)
