# Bakes the fixed things the galleries stand on. /tmp/bpy/bin/python bake.py bench|pencils|lightbox|ring|cloth
import bpy,math,sys,os,random,io
import numpy as np
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__))
exec(open(HERE+'/scenes.py').read().split("scene,shot=")[0].split("P={")[0])
A=os.path.join(HERE,'../../../../plugins/valyrian-design/skills/design-pieces/assets/')
TMP=os.environ.get('OUT','/tmp/galleries'); os.makedirs(TMP,exist_ok=True)
# the material and mesh helpers of the stage 1 scenes
exec("def lin(h)"+open(HERE+'/scenes.py').read().split("def lin(h)")[1].split("# ------------------------------------------------------------ 1")[0].replace("p=f'{OUT}/tex_{scene}_{shot}_{name}.png'","p=f'{TMP}/{name}.png'"))
random.seed(11)
def start(w,h,spp=48,clear=False,exposure=0):
    global sc
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
    sc.render.engine='CYCLES'; c=sc.cycles; c.samples=spp; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=6; c.sample_clamp_indirect=4
    sc.render.resolution_x=w; sc.render.resolution_y=h; sc.view_settings.view_transform='Standard'; sc.view_settings.exposure=exposure
    sc.render.film_transparent=clear; sc.render.image_settings.color_mode='RGBA' if clear else 'RGB'
    globals()['sc']=sc
def top(width,z=30):
    cam=bpy.data.cameras.new('c'); o=link(bpy.data.objects.new('c',cam)); sc.camera=o; cam.type='ORTHO'; cam.ortho_scale=width; o.location=(0,0,z)
def save(piece,name,q=72,crop=False,size=None):
    sc.render.filepath=f'{TMP}/{name}.png'; bpy.ops.render.render(write_still=True)
    im=Image.open(sc.render.filepath)
    if im.mode=='RGBA': im.putalpha(im.getchannel('A').point(lambda v:0 if v<12 else v))   # the shadow catcher's faint square
    if crop: im=im.crop(im.getchannel('A').point(lambda v:255 if v>6 else 0).getbbox())
    if size: im=im.resize(size,Image.LANCZOS)
    im.save(f'{A}{piece}/{name}.webp',quality=q,method=6); print(name,im.size,os.path.getsize(f'{A}{piece}/{name}.webp'))
def catcher():
    o=box((60,60,.1),(0,0,-.05),mat('floor'),0); o.is_shadow_catcher=True

def bench():
    start(1600,1200,48); world(lin('cdd3da'),.35); top(30)
    box((60,60,.4),(0,0,-.2),wood('ply','b59770','d3bb93',.55,1.6,(.09,1.5,1.5)),0)
    sun((.62,-.25,-.55),2.2,(1,.9,.76),4); area((-6,9,9),(0,0,0),12,6,900,(.82,.89,1))
    save('contact-sheet','bench',62)

def pencils():
    # a thin china marker: matt paper wound in a spiral, rubbed at the ends, a blunt wax point
    for nm,col in (('pencil-red','a92e22'),('pencil-white','d9d4c6')):
        start(1100,180,64,True); world(lin('dfe3e8'),.45); top(8.6); catcher()
        r=.17; L=6.2; z=r
        paper=mat('wrap',noise=(lin(col),tuple(min(1,v*1.18+.006) for v in lin(col)),14,(1,3,3)),rough=.88,bump='noise',bscale=60,bstr=.45,bdist=.02)
        rot=(0,math.pi/2,0)
        cyl(r,L,(-.55,0,z),paper,rot,seg=48,bev=.02)
        seam=mat('seam',tuple(v*.45 for v in lin(col)),.9)
        for i in range(9):
            x=-3.4+i*.66+random.uniform(-.02,.02)
            cyl(r+.0015,.014,(x,0,z),seam,(0,math.pi/2,math.radians(9)),seg=48,bev=0)
        cyl(r*1.004,.34,(2.72,0,z),mat('under',lin('cbb28a'),.9,noise=(lin('b89c70'),lin('d9c39d'),30,(1,1,1)),bump='noise',bscale=50,bstr=.5),rot,seg=48,bev=0,r2=r*.8)
        cyl(r*.72,.55,(3.16,0,z),mat('wax',lin(col),.42,bump='noise',bscale=24,bstr=.5,bdist=.03),rot,seg=48,bev=.03,r2=r*.2)
        sun((.35,-.5,-.75),2.6,(1,.93,.82),12); area((-4,4,5),(0,0,0),6,3,160,(.85,.9,1))
        save('contact-sheet',nm,80,True)

def lightbox():
    # seen square on, so that it can be cut in nine and stretched
    start(900,900,48); world(lin('222529'),.5); top(10)
    bench=mat('bench',noise=(lin('2c2e30'),lin('37393b'),5,(1,1,1)),rough=.6,bump='noise',bscale=60,bstr=.2)
    box((30,30,.4),(0,0,-.75),bench,0)
    alu=mat('alu',lin('aeb3b7'),.36,1,bump='noise',bscale=120,bstr=.05)
    O,I=4.62,4.18
    for s in (-1,1):
        box((2*O,O-I,.62),(0,s*(O+I)/2,-.29),alu,.09); box((O-I,2*I+.02,.62),(s*(O+I)/2,0,-.29),alu,.09)
    box((2*I+.1,2*I+.1,.1),(0,0,-.2),mat('opal',lin('e9e5da'),.45,emit=.93),0)
    black=mat('gap',lin('0c0d0e'),.6)
    for sx in (-1,1):
        for sy in (-1,1): cyl(.07,.03,(sx*(O+I)/2,sy*(O+I)/2,.022),alu,bev=.01); box((.09,.014,.02),(sx*(O+I)/2,sy*(O+I)/2,.04),black,0,(0,0,random.uniform(0,3)))
    area((-7,6,6),(0,0,0),3,9,420,(.82,.9,1)); area((8,-5,4),(0,0,0),1,8,200,(1,.84,.62))
    save('light-table','lightbox',78)

def ring():
    start(720,720,96,True); world(lin('c8d0da'),.55); R=2.0; top(2*(R+.55)); 
    black=mat('anod',lin('121315'),.36,.85,bump='noise',bscale=90,bstr=.06); chrome=mat('chrome',lin('d9dde0'),.16,1)
    lathe([(R+.34,.06),(R+.37,.14),(R+.22,.2),(R+.19,.82),(R+.24,.88),(R+.22,1.0),(R+.08,1.03),(R,.93),(R-.02,.5)],black,(0,0,0),192)
    lathe([(R+.235,.2),(R+.27,.23),(R+.27,.33),(R+.235,.36)],chrome,(0,0,0),192)
    for i in range(150):
        q=2*math.pi*i/150; box((.03,.042,.34),(math.cos(q)*(R+.21),math.sin(q)*(R+.21),.6),black,.008,(0,0,q))
    lathe([(R+.02,.93),(R+.02,.96),(R-.03,.97),(R-.04,.93)],chrome,(0,0,0),192)
    catcher()
    area((-5,4,6),(0,0,0),3,3,260,(.9,.94,1)); area((5,-4,3),(0,0,0),.6,6,170,(1,.85,.65)); area((0,6,2),(0,0,0),6,.6,120)
    save('light-table','ring',82,False,(600,600))

def cloth():
    start(1400,1000,48); world(lin('e8e2d8'),.55); top(30)
    box((60,60,.4),(0,0,-.2),mat('plaster',noise=(lin('b6ad9e'),lin('c6beb0'),.5,(1,1,1)),rough=.88,bump='noise',bscale=4,bstr=.55,bdist=.12),0)
    sun((.5,-.45,-.62),2.4,(1,.92,.8),7); area((9,6,8),(0,0,0),6,6,700,(.84,.9,1))
    save('sample-book','plaster',55)
    weave=lambda nm,c1,c2:mat(nm,noise=(lin(c1),lin(c2),30,(1,1,1)),rough=.93,sheen=.3,bump='weave',bscale=9,bstr=.55,bdist=.015)
    # the cover board, square on, to be cut in nine
    start(600,600,48,True); world(lin('e8e2d8'),.55); top(6.4); catcher()
    box((6,6,.34),(0,0,.17),weave('cover','1f3d3a','2d4f4b'),.14)
    sun((.5,-.45,-.62),2.6,(1,.92,.8),7); area((5,4,5),(0,0,0),4,4,200,(.84,.9,1))
    save('sample-book','cover',76)
    start(200,200,96,True); world(lin('e8e2d8'),.6); top(.78); catcher()
    brass=mat('brass',lin('c69a4e'),.26,1,bump='noise',bscale=40,bstr=.08)
    cyl(.3,.12,(0,0,.06),brass,bev=.05); cyl(.17,.1,(0,0,.15),brass,bev=.045); box((.25,.045,.04),(0,0,.195),mat('slot',lin('3a2a12'),.5,1),0,(0,0,.6))
    sun((.5,-.45,-.62),3,(1,.92,.8),9); area((2,1.5,2),(0,0,0),1.5,1.5,30,(.84,.9,1))
    save('sample-book','screw',86,False,(96,96))

for job in sys.argv[1:]: globals()[job]()
