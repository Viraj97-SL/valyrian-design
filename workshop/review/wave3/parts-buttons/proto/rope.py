from lib import *
sc=start(5,-.15)
# wall: warm limestone plaster. Camera looks along +y, z is up
wall=Mat((.55,.47,.37),.85)
wall.col(wall.ramp(wall.noise(.7,10,.65),[(.3,(.47,.39,.29)),(.7,(.62,.54,.43))])); wall.bump(wall.noise(5,8,.65),.5,.08); wall.bump(wall.noise(34,4,.6),.35,.012)
box('wall',(40,1,24),(0,1.3,0),wall,0)
brass=Mat((.78,.55,.23),.2,Metallic=1.0); brass.col(brass.ramp(brass.noise(2.5,8,.7),[(.35,(.55,.36,.13)),(.65,(.85,.64,.3))])); brass.bump(brass.noise(60,4,.6),.1,.008)
# velvet
vel=Mat((.012,.09,.075),.82,Sheen_Weight=1.0,Sheen_Roughness=.35,Sheen_Tint=(.12,.55,.45,1))
vel.col(vel.ramp(vel.noise(5,5,.6),[(.35,(.004,.05,.042)),(.65,(.012,.1,.082))])); vel.bump(vel.noise(70,3,.7),.7,.018)
def lathe(name,prof,mat,base,axis,seg=64):
    """prof: (distance along axis, radius)"""
    a=Vector(axis).normalized(); u=a.orthogonal().normalized(); w=a.cross(u); b=Vector(base)
    V=[b+a*h+(u*math.cos(2*math.pi*j/seg)+w*math.sin(2*math.pi*j/seg))*r for h,r in prof for j in range(seg)]
    F=[(i*seg+j,i*seg+(j+1)%seg,(i+1)*seg+(j+1)%seg,(i+1)*seg+j) for i in range(len(prof)-1) for j in range(seg)]
    o=mesh(name,V,F,mat); o.data.set_sharp_from_angle(angle=math.radians(35)); return o
def torus(name,c,R,r,mat,u=(1,0,0),v=(0,0,1)):
    c,u,v=Vector(c),Vector(u),Vector(v); sweep(name,[c+u*R*math.cos(2*math.pi*i/64)+v*R*math.sin(2*math.pi*i/64) for i in range(65)],r,mat,seg=24,cap=False)
# wall rosettes with rings
def rosette(x,z):
    lathe('ros',[(0,.62),(.06,.62),(.1,.56),(.11,.44),(.2,.4),(.24,.2),(.55,.14),(.62,.2),(.7,.19),(.76,.001)],brass,(x,.8,z),(0,-1,0))
    torus('ring',(x,.12,z-.34),.34,.085,brass)
rosette(-3.9,1.55); rosette(4.3,1.75)
# the rope hangs on the left ring; its right end is unhooked a little way short of the right ring
pts=cr([(-3.62,.05,.7),(-3.0,-.05,-.35),(-1.7,-.12,-1.2),(0,-.15,-1.45),(1.7,-.12,-1.0),(2.7,-.1,-.15),(3.2,-.08,.42)],30)
sweep('rope',pts,.36,vel,seg=40)
def fitting(end,into,hook):
    e=Vector(end); d=(Vector(end)-Vector(into)).normalized()
    lathe('cap',[(-.5,.001),(-.5,.39),(-.44,.43),(-.34,.39),(-.3,.405),(.16,.385),(.2,.43),(.3,.42),(.36,.28),(.46,.13),(.58,.11),(.62,.17),(.7,.16),(.74,.001)],brass,e,d)
    p=e+d*.72; side=d.cross(Vector((0,1,0))).normalized()
    if side.z<0: side=-side
    if not hook:
        torus('eye',p+d*.2,.22,.075,brass,d,side); return
    path=[p,p+d*.3,p+d*.6+side*.06,p+d*.86+side*.22,p+d*.9+side*.47,p+d*.72+side*.64,p+d*.47+side*.62,p+d*.36+side*.46]
    sweep('hook',cr(path,16),lambda t:.11-.035*t,brass,seg=24)
    lathe('ball',[(-.09,.001),(-.07,.07),(0,.095),(.07,.07),(.09,.001)],brass,p+d*.36+side*.46,-side)
    sweep('latch',[p+d*.22+side*.06,p+d*.38+side*.34],.05,brass)
fitting((-3.62,.05,.7),pts[12],False); torus('link',(-3.82,.08,1.0),.2,.06,brass,(0,1,0),(.6,0,-.8))
fitting((3.2,-.08,.42),pts[-14],True)
# engraved plate for the words
plate=Mat((.72,.5,.2),.34,Metallic=1.0); br=plate.noise(3,5,.6,plate.vec((1,1,90))); plate.bump(br,.25,.01)
plate.col(plate.ramp(plate.noise(1.6,6,.65),[(.35,(.62,.43,.17)),(.65,(.82,.63,.31))]))
box('plate',(4.6,.14,1.15),(.1,.72,1.85),plate,.05)
for sx in (-2.0,2.2): lathe('screw',[(0,.11),(.03,.11),(.07,.07),(.08,.001)],brass,(sx,.65,1.85),(0,-1,0))
area((-7,-4,6),2.5,850,(1,.86,.64),target=(0,0,0)); area((7,-7,1),7,240,(.85,.9,1)); area((5,-.8,5),.7,150,(1,.95,.88),sy=3)
world((.42,.36,.3),.45)
camera((.3,-17,.9),(.15,0,.25),62,.6,(0,-.15,0))
render('rope',{'plate':[(.1+x,.64,1.85+z) for x,z in ((-1.75,.45),(1.95,.45),(1.95,-.45),(-1.75,-.45))]})
