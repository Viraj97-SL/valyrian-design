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
    start(1600,1200,48); world(lin('cdd3da'),.4); top(30)
    board=mat('board',noise=(lin('8e8a83'),lin('9b9790'),2.2,(1,1,1)),rough=.9,bump='noise',bscale=22,bstr=.5,bdist=.04)
    box((60,60,.4),(0,0,-.2),board,0)
    for i in range(1500):   # paper fibres in the pulp
        box((random.uniform(.06,.2),.012,.004),(random.uniform(-15,15),random.uniform(-12,12),.001),mat('f%d'%(i%3),lin(('6e6a63','b9b5ac','59564f')[i%3]),.9),0,(0,0,random.uniform(0,3.14)))
    sun((.62,-.25,-.55),2.0,(1,.92,.8),4); area((-6,9,9),(0,0,0),12,6,800,(.84,.9,1))
    save('contact-sheet','bench',60)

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

# wood that reads as wood: sawn grain mapped by the object's own size
exec("def grain("+open(HERE+'/looks.py').read().split("def grain(")[1].split("def slides():")[0].replace(".36*late+.22*pores",".26*late+.14*pores").replace("smooth(300,200,.16)","smooth(300,200,.1)"))

def slats():
    start(1400,1000,48); world(lin('dcd6cc'),.45); top(30)
    box((60,60,.4),(0,0,-.2),mat('lime',noise=(lin('cbc2b2'),lin('d8d0c0'),.6,(1,1,1)),rough=.92,bump='noise',bscale=3.2,bstr=.75,bdist=.14),0)
    sun((.72,-.45,-.42),2.6,(1,.9,.75),4); area((-9,6,8),(0,0,0),7,7,600,(.86,.91,1))
    save('turning-slats','lime',55)
    start(900,900,64,True); world(lin('dcd6cc'),.45); top(9.6); catcher()
    wn=boxmap('walnut',grain('walnut',21,(112,70,42),(54,30,17),12),(.11,.6,.6),.3); wv=boxmap('walnutv',grain('walnutv',22,(112,70,42),(54,30,17),12),(.6,.11,.6),.3)
    O,I=4.5,3.88
    for s_ in (-1,1):
        box((2*O,O-I,.7),(0,s_*(O+I)/2,.36),wn,.1); box((O-I,2*I,.66),(s_*(O+I)/2,0,.34),wv,.1)
    sun((.6,-.55,-.58),2.8,(1,.9,.75),6); area((-6,5,5),(0,0,0),5,5,300,(.86,.91,1))
    save('turning-slats','frame',80)
    start(160,160,96,True); world(lin('dcd6cc'),.55); top(1.05); catcher()
    brass=mat('brass',lin('c69a4e'),.24,1,bump='noise',bscale=30,bstr=.06)
    lathe([(0,0),(.36,.01),(.38,.14),(.3,.2),(.3,.26),(.36,.3),(.33,.42),(.2,.5),(0,.52)],brass,(0,0,0))
    sun((.6,-.55,-.58),3,(1,.9,.75),10); area((-2,1.5,2),(0,0,0),1.5,1.5,40,(.86,.91,1))
    save('turning-slats','knob',86,False,(96,96))

def mount_card():
    start(660,480,64,True); world(lin('e4e2dc'),.6); top(5.5); catcher()
    paper=mat('card',lin('e9e4d8'),.88,bump='noise',bscale=55,bstr=.35,bdist=.015)
    def rect(x0,y0,x1,y1): box((x1-x0,y1-y0,.09),((x0+x1)/2,(y0+y1)/2,.05),paper,0)
    # the window: 564 by 360 pixels, 48 in from the sides and 36 from the top
    px=lambda x:x/120-2.75; py=lambda y:2-y/120
    o=box((5.42,3.92,.09),(0,0,.05),paper,.05)
    cut=box((564/120,360/120,1),((px(48)+px(612))/2,(py(36)+py(396))/2,.05),paper,0); cut.hide_render=True; cut.hide_viewport=True
    md=o.modifiers.new('w','BOOLEAN'); md.operation='DIFFERENCE'; md.object=cut; md.solver='EXACT'
    sun((.35,-.5,-.79),2.2,(1,.93,.83),20); area((-3,3,4),(0,0,0),4,4,90,(.9,.93,1))
    save('slide-drawer','mount',80)

def room():
    start(1600,1100,48); world(lin('dfe6ee'),.3)
    n=512; yy=np.linspace(0,1,n)
    col=np.array([np.interp(yy,[0,.3,.55,.715,.722,.8,1],ch) for ch in zip((150,184,214),(188,210,228),(240,226,208),(232,214,202),(112,140,160),(132,156,170),(176,178,170))]).T
    sky=np.repeat(col[:,None,:],n,1)+np.random.default_rng(2).normal(0,3,(n,n,1))
    card(34,20,(0,9,5.2),mat('sky',tex=img('sky',Image.fromarray(np.clip(sky,0,255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2))),emit=.85),(math.pi/2,0,0))
    box((30,11,.6),(0,-1,-.3),mat('sill',noise=(lin('cfc8bb'),lin('ddd7cb'),4,(1,1,1)),rough=.7,bump='noise',bscale=45,bstr=.4),.08)
    paint=mat('paint',lin('e6e2d8'),.38,bump='noise',bscale=25,bstr=.15)
    for x in (-4.6,4.6,-13.6,13.6): box((.4,.4,22),(x,6.4,8),paint,.07)
    for z in (.9,10.4): box((34,.45,.55),(0,6.35,z),paint,.08)
    sun((-.45,.25,-.75),1.7,(1,.9,.74),6); area((-7,-6,7),(0,0,2),5,5,300,(.92,.95,1)); area((0,6.2,6.5),(0,-3,0),10,6,520,(.93,.95,1))
    camera((0,-22,6.4),(0,0,3.4),52,fstop=.16,focus=(0,-1,0))
    save('slide-drawer','window',68)

def drawer():
    from bpy_extras.object_utils import world_to_camera_view
    W_,D_=10.0,4.4
    for part in ('back','front'):
        start(1400,680,64,True); world(lin('dfe6ee'),.4)
        oak=boxmap('oak',grain('oak',9,(172,122,72),(112,74,42),11),(.11,.42,.42),.36); end=boxmap('end',grain('end',12,(150,102,58),(88,56,30),9),(.3,.16,.5),.44)
        brass=mat('brass',lin('c69a4e'),.3,1,bump='noise',bscale=30,bstr=.1)
        if part=='back':
            catcher()
            box((W_,D_,.2),(0,0,.1),oak,.03)
            for s_ in (-1,1): box((.28,D_,1.05),(s_*W_/2,0,.62),end,.05)
            box((W_+.28,.28,1.05),(0,D_/2,.62),oak,.05)
        else:
            box((W_+.34,.36,1.35),(0,-D_/2,.72),oak,.06)
            for s_ in (-1,1):
                for k_ in range(3): box((.29,.38,.2),(s_*(W_/2+.02),-D_/2,.3+k_*.43),end,.012)
            yf=-D_/2-.2
            box((3.5,.05,.74),(0,yf,.76),brass,.015); box((3.14,.04,.5),(0,yf-.025,.76),mat('tape',lin('efdcae'),.7,bump='noise',bscale=60,bstr=.2),.008)
            for s_ in (-1,1): cyl(.1,.16,(s_*2.05,yf,.76),brass,(math.pi/2,0,0),bev=.035)
        sun((-.45,.45,-.75),2.0,(1,.9,.74),8); area((-7,-6,7),(0,0,1),5,5,360,(.92,.95,1)); area((0,5,6),(0,-1,0),9,5,330,(.93,.95,1))
        camera((0,-19.6,10),(0,-.2,.8),70)
        save('slide-drawer',f'drawer-{part}',78)
    bpy.context.view_layer.update()
    def at(p):
        v=world_to_camera_view(sc,sc.camera,Vector(p)); return (round(v.x,4),round(1-v.y,4))
    for name,p in (('floor front left',(-4.86,-D_/2+.5,.2)),('floor front right',(4.86,-D_/2+.5,.2)),('floor back left',(-4.86,D_/2-.35,.2)),('floor back right',(4.86,D_/2-.35,.2)),
                   ('label left',(-1.57,-D_/2-.25,1.01)),('label right',(1.57,-D_/2-.25,.51)),('front top',(0,-D_/2,1.4)),('front bottom',(0,-D_/2-.18,.05))):
        print('AT',name,at(p))

for job in sys.argv[1:]: globals()[job]()
