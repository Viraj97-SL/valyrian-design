from lib import *
sc=start(5,-.15)
sc.cycles.max_bounces=5
# wall: warm limestone plaster. Camera looks along +y, z is up
wall=Mat((.55,.47,.37),.85)
wall.col(wall.ramp(wall.noise(.7,10,.65),[(.3,(.47,.39,.29)),(.7,(.62,.54,.43))])); wall.bump(wall.noise(5,8,.65),.5,.08); wall.bump(wall.noise(34,4,.6),.35,.012)
box('wall',(40,1,24),(0,1.3,0),wall,0)
brass=Mat((.78,.55,.23),.2,Metallic=1.0); brass.col(brass.ramp(brass.noise(2.5,8,.7),[(.35,(.55,.36,.13)),(.65,(.85,.64,.3))])); brass.bump(brass.noise(60,4,.6),.1,.008)
# velvet
vel=Mat((.012,.09,.075),.9,Sheen_Weight=1.0,Sheen_Roughness=.35,Sheen_Tint=(.12,.55,.45,1))
vel.col(vel.ramp(vel.noise(5,5,.6),[(.35,(.004,.05,.042)),(.65,(.012,.1,.082))])); vel.bump(vel.noise(70,3,.7),.7,.018)
def lathe(name,prof,mat,base,axis,seg=64):
    """prof: (distance along axis, radius)"""
    a=Vector(axis).normalized(); u=a.orthogonal().normalized(); w=a.cross(u); b=Vector(base)
    V=[b+a*h+(u*math.cos(2*math.pi*j/seg)+w*math.sin(2*math.pi*j/seg))*r for h,r in prof for j in range(seg)]
    F=[(i*seg+j,i*seg+(j+1)%seg,(i+1)*seg+(j+1)%seg,(i+1)*seg+j) for i in range(len(prof)-1) for j in range(seg)]
    o=mesh(name,V,F,mat); o.data.set_sharp_from_angle(angle=math.radians(35)); return o
def torus(name,c,R,r,mat,u=(1,0,0),v=(0,0,1)):
    c,u,v=Vector(c),Vector(u),Vector(v); sweep(name,[c+u*R*math.cos(2*math.pi*i/64)+v*R*math.sin(2*math.pi*i/64) for i in range(65)],r,mat,seg=24,cap=False)

def rosette(x,z):
    lathe('ros',[(0,.56),(.06,.56),(.1,.5),(.12,.34),(.22,.3),(.26,.15),(.62,.12),(.68,.001)],brass,(x,1.0,z),(0,-1,0))
LX,LZ,RX,RZ=-3.75,1.0,3.75,1.0
def ring(x,z):   # one ring, turned a little to the camera so what passes through it reads
    torus('ring',(x,.22,z-.42),.42,.1,brass,(.86,-.5,0),(0,0,1))
rosette(LX,LZ+.1); rosette(RX,RZ+.1); ring(LX,LZ); ring(RX,RZ)
# the pile: fine tufts standing off the rope
pile=Mat((.02,.14,.11),.75,Sheen_Weight=1.0,Sheen_Roughness=.3,Sheen_Tint=(.25,.75,.6,1))
def tufts(pts,rad,n=26000):
    rng=random.Random(9); V=[]; F=[]; L=len(pts)-1
    for i in range(n):
        k=rng.random()*L; j=int(min(L-1,k)); f=k-j; p=pts[j].lerp(pts[j+1],f); t=(pts[j+1]-pts[j]).normalized()
        a=t.orthogonal().normalized(); b=t.cross(a); q=rng.random()*6.283; nrm=a*math.cos(q)+b*math.sin(q)
        root=p+nrm*(rad*.985); tip=root+(nrm*.55+t*.5+Vector((rng.uniform(-.3,.3),rng.uniform(-.3,.3),rng.uniform(-.55,.1))))*.075
        s=t.cross(nrm).normalized()*.007; n0=len(V); V+= [root-s,root+s,tip]; F.append((n0,n0+1,n0+2))
    mesh('pile',V,F,pile,False)
def fitting(end,into,hook):
    e=Vector(end); d=(Vector(end)-Vector(into)).normalized()
    lathe('cap',[(-.55,.001),(-.55,.42),(-.48,.455),(-.38,.415),(-.34,.425),(.16,.39),(.2,.44),(.3,.43),(.36,.29),(.46,.15),(.5,.001)],brass,e,d)
    if not hook: return
    # a swivel, then one heavy snap hook with its gap and its sprung latch in plain view
    p=e+d*.5; side=Vector((d.z,0,-d.x)).normalized()
    if side.x<0: side=-side
    lathe('swivel',[(0,.001),(0,.13),(.07,.2),(.16,.13),(.22,.1),(.28,.17),(.34,.001)],brass,p,d)
    q=p+d*.3
    path=[q,q+d*.28,q+d*.66-side*.06,q+d*1.0+side*.08,q+d*1.1+side*.38,q+d*.96+side*.62,q+d*.68+side*.66]
    sweep('hook',cr(path,16),lambda t:.15-.05*t,brass,seg=28)
    lathe('nose',[(-.11,.001),(-.08,.1),(0,.125),(.08,.1),(.11,.001)],brass,q+d*.68+side*.66,d)
    sweep('latch',[q+d*.24+side*.08,q+d*.4+side*.34,q+d*.6+side*.6],.055,brass)
    lathe('pin',[(-.14,.001),(-.13,.09),(.13,.09),(.14,.001)],brass,q+d*.24+side*.08,(0,1,0))
def smooth(t): t=max(0,min(1,t)); return t*t*(3-2*t)
# the right end: where the cap sits, hooked (t=0) and hanging free (t=1)
def pose(t):
    A=Vector((LX,.1,LZ-.95))
    hooked=[A,Vector((-3.1,-.05,-.55)),Vector((-1.8,-.12,-1.35)),Vector((0,-.15,-1.62)),Vector((1.5,-.05,-1.45)),Vector((2.2,0,-1.28)),Vector((2.62,.0,-.92))]
    free=[A,Vector((-3.55,0,-.9)),Vector((-3.0,-.1,-1.9)),Vector((-2.0,-.15,-2.5)),Vector((-.8,-.12,-2.72)),Vector((.35,-.1,-2.75)),Vector((1.25,-.08,-2.72))]
    u=smooth(t); pts=[a.lerp(b,u) for a,b in zip(hooked,free)]
    pts[-1].z+=.55*math.sin(math.pi*min(1,t/.3))*(t<.3); pts[-1].x-=.25*math.sin(math.pi*min(1,t/.3))*(t<.3)
    return cr(pts,30)
def draw(t):
    pts=pose(t); sweep('rope',pts[14:-14],.34,vel,seg=40); tufts(pts[14:-14],.34)
    fitting(pts[0],pts[14],False); torus('link',(LX,.14,LZ-.82),.24,.075,brass,(1,0,0),(0,0,1))
    fitting(pts[-1],pts[-15],True)
# engraved plate for the words
plate=Mat((.72,.5,.2),.34,Metallic=1.0); br=plate.noise(3,5,.6,plate.vec((1,1,90))); plate.bump(br,.25,.01)
plate.col(plate.ramp(plate.noise(1.6,6,.65),[(.35,(.62,.43,.17)),(.65,(.82,.63,.31))]))
box('plate',(5.0,.14,1.15),(0,.72,2.2),plate,.05)
for sx in (-2.22,2.22): lathe('screw',[(0,.11),(.03,.11),(.07,.07),(.08,.001)],brass,(sx,.65,2.2),(0,-1,0))
area((-7,-4,6),2.5,850,(1,.86,.64),target=(0,0,0)); area((7,-7,1),7,240,(.85,.9,1)); area((5,-.8,5),.7,150,(1,.95,.88),sy=3)
world((.42,.36,.3),.45)
camera((.3,-17.4,.6),(0,0,-.15),62,.6,(0,-.15,0))

N=12; B=(20,240,1190,880)
full=[(x,.64,2.2+z) for x,z in ((-1.95,.45),(1.95,.45),(1.95,-.45),(-1.95,-.45))]
json.dump({'plate':pixels(full),'border':B,'hit':pixels([(-4.4,0,1.6),(4.5,0,1.6),(4.5,0,-2.3),(-4.4,0,-2.3)])},open('rope.json','w'))
if not ARG: 
    o=made(lambda:draw(0)); shoot('rope-base.png'); gone(o)
for i in wanted(N):
    o=made(lambda:draw(i/(N-1))); shoot(f'rope-{i}.png',B,.75,48); gone(o)
