import os,sys
from PIL import Image
A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../../../plugins/valyrian-design/skills/design-pieces/assets')
# piece: {name: (source, width or None, quality)}
P={'visitors-book':{'table':('book_s/table',1400,70),'page-l':('book_s/page-l',None,80),'page-r':('book_s/page-r',None,80),'ribbon':('book_s/ribbon',None,82),'pen':('book_s/pen',None,82)},
'door-sign':{'wall':('door_s/wall',1200,70),'door-open':('door_s/door-lit',None,80),'door-closed':('door_s/door-dark',None,80),'sign':('door_s/sign',None,86),'button':('door_s/btn',None,86)},
'key-cabinet':{'wall':('keys_s/wall',1400,70),'frame':('keys_s/frame',None,80),'felt':('keys_s/felt',320,70),'leaf':('keys_s/door',None,80),'hook':('keys_s/hook',None,88),'key-0':('keys_s/key0',None,84),'key-1':('keys_s/key1',None,84),'key-2':('keys_s/key2',None,84),'key-3':('keys_s/key3',None,84),'button':('keys_s/btn',None,86)},
'queue-ticket':{'tiles':('queue_s/tiles',1400,72),'dispenser':('queue_s/dispenser',None,84),'paper':('queue_s/ticket',None,76),'board':('queue_s/board',None,82),'button':('queue_s/btn',None,86)},
'post-slot':{'door':('post_s/door',1400,70),'panel':('post_s/panel',None,78),'plate':('post_s/plate',None,84),'flap':('post_s/flap',None,86),'card':('post_s/card',None,74)}}
import numpy as np
def clean(im,name):
    """take the catcher's even veil off, and let what is left of the shadow die before the edge"""
    a=np.asarray(im).astype(np.float32)/255; al=a[...,3]
    edge=np.concatenate([al[1],al[-2],al[:,1],al[:,-2]]); edge=edge[edge<.6]
    a0=float(np.percentile(edge,60))+.012 if edge.size else 0
    soft=al<.97
    new=np.where(soft,np.clip((al-a0)/(1-a0),0,1),al)
    if name not in ('page-l','page-r','frame','board','panel'):
        h,w=al.shape; y,x=np.mgrid[0:h,0:w]; f=np.clip(np.minimum.reduce([x,w-1-x,y,h-1-y])/(.07*min(h,w)),0,1)
        new=np.where(soft,new*f,new)
    a[...,3]=new
    return Image.fromarray((a*255+.5).astype(np.uint8),'RGBA')
for piece,m in P.items():
    os.makedirs(f'{A}/{piece}',exist_ok=True)
    for name,(src,w,q) in m.items():
        im=Image.open(f'spr/{src}.png')
        if im.mode=='RGBA' and im.getextrema()[3][0]==255: im=im.convert('RGB')
        if im.mode=='RGBA': im=clean(im,name)
        if w: im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS)
        im.save(f'{A}/{piece}/{name}.webp',quality=q,method=6,alpha_quality=80)
    print(piece,sum(os.path.getsize(f'{A}/{piece}/{f}') for f in os.listdir(f'{A}/{piece}') if f.endswith('.webp'))//1024,'KB')
