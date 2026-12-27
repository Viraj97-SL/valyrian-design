import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
setup(world=('#e8e6e0','#8b7560'),strength=.55,exposure=.0)
sd=(-.62,.6,.5); sun(sd,4.2,1.8,(1,.9,.75)); area((3,2,9),3.5,320,(1,.92,.8),target=(3,0,0)); area((-12,6,10),6,500,(.85,.9,1)); area((10,-2,12),9,300,(1,.95,.88))
wall=plaster('#cfc4b2'); box(-90,-60,1620,1020,-.6,0,wall,r=1,bevel=0)
# cabinet on the right: carcase, felt back, two open doors
X,Y,CW,CH=694,116,620,668
ow=wood('#4e3420','#6a482c','#87603c',along='y',rough=.38,scale=.9,coat=.35)
oh=wood('#4e3420','#6a482c','#87603c',along='x',rough=.38,scale=.9,coat=.35)
felt=M('felt','#33403f',.97,Sheen_Weight=.5,Specular_IOR_Level=.1); f=felt.noise(felt.coords(),30,4,.8); felt.bump(f,.6,.03)
box(X+24,Y+24,CW-48,CH-48,0,.08,felt.m,r=1,bevel=0)
box(X,Y,34,CH,0,.85,ow,r=3,bevel=.05); box(X+CW-34,Y,34,CH,0,.85,ow,r=3,bevel=.05)
box(X+34,Y,CW-68,34,0,.84,oh,r=3,bevel=.05); box(X+34,Y+CH-34,CW-68,34,0,.84,oh,r=3,bevel=.05)
box(X-22,Y-26,CW+44,30,0,1.02,oh,r=5,bevel=.09); box(X-12,Y+CH-4,CW+24,26,0,.96,oh,r=5,bevel=.07)
br=brass(.2); old=brass(.34,'#b88c48','#59401c'); iron=steel(.34,'#8d8a85'); slot=M('slot','#2a1c0c',.6,1).m
def door(hx,side):
    before=set(sc.collection.objects)
    w=CW/2; x0=hx if side>0 else hx-w
    box(x0,Y+4,44,CH-8,.80,.92,ow,r=3,bevel=.03); box(x0+w-44,Y+4,44,CH-8,.80,.92,ow,r=3,bevel=.03)
    box(x0+44,Y+4,w-88,48,.80,.915,oh,r=3,bevel=.03); box(x0+44,Y+CH-60,w-88,56,.80,.915,oh,r=3,bevel=.03)
    box(x0+40,Y+48,w-80,CH-104,.81,.85,ow,r=2,bevel=.02)
    kx=x0+(w-22 if side>0 else 22); disc(kx,Y+CH/2,11,.92,1.0,br,.07)
    bpy.context.view_layer.update()
    piv=P(hx,0,.9); R=Matrix.Translation(piv)@Matrix.Rotation(math.radians(-side*112),4,'Y')@Matrix.Translation(-piv)
    for o in set(sc.collection.objects)-before: o.matrix_world=R@o.matrix_world
door(X,1); door(X+CW,-1)
for hx in (X+2,X+CW-2):
    for hy in (Y+110,Y+CH-130): tube([P(hx,hy,.92),P(hx,hy+52,.92)],.065,br)
def hook(x,y):
    disc(x,y,11,.08,.14,br,.025)
    tube([P(x,y,.12),P(x,y+1,.42),P(x,y+8,.52),P(x,y+17,.50),P(x,y+19,.44),P(x,y+14,.40)],.036,br,res=6)
K=1.6
def key(x,y,sw,kind):
    """hangs from hook at (x,y); sw = swing angle"""
    m=(br,old,iron,old)[kind%4]; z=.44
    R=Matrix.Rotation(sw,4,'Z'); o=P(x,y+14,z)
    def q(dx,dy,dz=0): v=R@Vector((dx*K/100,-dy*K/100,0)); return o+v+Vector((0,0,dz/100))
    if kind%3==0: bow=[q(19*math.sin(a),19-19*math.cos(a)) for a in [i/40*2*math.pi for i in range(40)]]
    elif kind%3==1: bow=[q(24*math.sin(a),18-16*math.cos(a)+3*math.cos(4*a)) for a in [i/48*2*math.pi for i in range(48)]]
    else: bow=[q(16*math.sin(a)*(1+.22*math.cos(3*a)),18-18*math.cos(a)*(1+.1*math.cos(3*a))) for a in [i/48*2*math.pi for i in range(48)]]
    tube(bow,.075,m,True)
    tube([q(0,36),q(0,40),q(0,44),q(0,48)],.13,m,radii=[.7,1,1,.7])
    tube([q(0,40),q(0,122)],.082,m)
    tube([q(0,56),q(0,60)],.11,m)
    for yy,ln,h in ((100,24,9),(112,17,7),(121,25,6)):
        pts=[q(2,yy),q(ln,yy),q(ln,yy+h),q(2,yy+h)]
        prism([(p.x,p.y) for p in pts],o.z-.055,o.z+.055,m,.02)
def fob(x,y,sw):
    R=Matrix.Rotation(sw,4,'Z'); o=P(x,y+12,.34)
    def q(dx,dy,dz=0): v=R@Vector((dx/100,-dy/100,0)); return o+v+Vector((0,0,dz/100))
    tube([q(8,4,-8),q(34,40),q(44,100)],.012,M('cord','#d8c7a4',.9).m)
    c=q(46,134); r=.36
    prism([(c.x+r*math.cos(i/40*6.283),c.y+r*math.sin(i/40*6.283)) for i in range(40)],c.z-.03,c.z+.04,br,.02)
    tube([q(46,104,4),q(46,108,4)],.045,slot)
hooks={}
taken={2,5}
for r in range(2):
    for c in range(4):
        i=r*4+c; hx=X+82+c*130; hy=Y+84+r*292
        hook(hx,hy)
        if i not in taken:
            sw=random.uniform(-.05,.05); fob(hx+6,hy,sw); key(hx,hy,sw,i)
window_gobo(sd,height=9,cx=240,cy=40,w=2500,h=1900,bars=(2,2),bar=56,rot=.55)
render(sys.argv[sys.argv.index('--out')+1])
