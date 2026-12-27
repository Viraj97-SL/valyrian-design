from lib import *
sc=start(4,-.05)
# board: oiled beech with a dusting of flour
wood=Mat((.2,.09,.03),.55); v=wood.vec((.35,4,4)); g=wood.noise(2.2,8,.6,v,.6)
wood.col(wood.ramp(g,[(.35,(.085,.036,.012)),(.52,(.23,.115,.04)),(.68,(.34,.19,.08))])); wood.bump(g,.25,.02)
fl=wood.ramp(wood.math('MULTIPLY',wood.noise(1.1,9,.72),wood.noise(38,3,.7)),[(.27,(0,0,0)),(.42,(1,1,1))])
mix=wood.n('Mix'); mix.data_type='RGBA'; wood.l(fl,mix.inputs[0]); wood.l(wood.b.inputs['Base Color'].links[0].from_socket,mix.inputs[6]); mix.inputs[7].default_value=(.82,.76,.64,1); wood.col(mix.outputs[2])
box('board',(30,20,1),(0,0,-.5),wood,.05)
# dough
d=Mat((.8,.62,.38),.62,Subsurface_Weight=1.0,Subsurface_Scale=.13,Specular_IOR_Level=.3)
d.b.inputs['Subsurface Radius'].default_value=(1,.62,.32)
patch=d.noise(1.3,5,.6); skin=d.ramp(patch,[(.35,(.74,.54,.29)),(.65,(.86,.71,.47))])
dust=d.ramp(d.math('MULTIPLY',d.noise(1.3,6,.7),d.noise(24,4,.75)),[(.22,(0,0,0)),(.34,(1,1,1))])
m2=d.n('Mix'); m2.data_type='RGBA'; d.l(dust,m2.inputs[0]); d.l(skin,m2.inputs[6]); m2.inputs[7].default_value=(.93,.89,.8,1); d.col(m2.outputs[2])
d.bump(d.noise(5,6,.55),.35,.09); d.bump(d.noise(38,4,.7),.55,.02)
A,B,HT=2.35,1.55,1.3
DIM=Vector((.25,-.12))
def top(u,v):
    th=2*math.pi*u; ph=v*math.pi/2   # 0 rim bottom, 1 apex
    c,s=math.cos(th),math.sin(th); e=lambda t,p:math.copysign(abs(t)**p,t)
    r=math.cos(ph)**.55 if v<1 else 0
    wob=1+.05*mn.noise(Vector((c*1.3,s*1.3,.4)))+.02*mn.noise(Vector((c*4,s*4,2)))
    x=A*e(c,.86)*r*wob; y=B*e(s,.86)*r*wob; z=HT*math.sin(ph)**.8
    tuck=1-.11*max(0,1-v/.22)**2; x*=tuck; y*=tuck
    z+=.09*mn.noise(Vector((x*.9,y*.9,3)))*math.sin(ph)+.025*mn.noise(Vector((x*3.2,y*3.2,7)))*math.sin(ph)
    for bx,by,br,bh in ((-1.25,.35,.2,.07),(1.5,.3,.14,.055),(-.7,-.75,.1,.035),(1.0,-.8,.17,.05),(-1.6,-.3,.09,.03)):
        z+=bh*math.exp(-((x-bx)**2+(y-by)**2)/br**2*1.6)
    q=math.hypot((x-DIM.x)/1.0,(y-DIM.y)/1.12)
    w=max(0,math.sin(ph))
    z-=w*(.62*math.exp(-(q/.40)**2.6)+.12*math.exp(-(q/.8)**2))
    z+=w*.07*math.exp(-((q-.78)/.24)**2)
    a=math.atan2(y-DIM.y,x-DIM.x)
    z+=w*.018*math.sin(a*11+mn.noise(Vector((x*2,y*2,0)))*5)*math.exp(-((q-.62)/.2)**2)
    return (x,y,z)
grid('dough',360,150,top,d,wrap=True)
# loose flour
fm=Mat((.9,.86,.76),.9)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=1); seed=bpy.context.object; seed.data.materials.append(fm.m); base=seed.data; bpy.data.objects.remove(seed)
for i in range(2600):
    a=random.uniform(0,6.283); k=abs(random.gauss(0,.45))+1.0
    o=link(bpy.data.objects.new('f',base)); o.location=(A*math.cos(a)*k+random.gauss(0,.12),B*math.sin(a)*k+random.gauss(0,.12),0); s=random.random()**3*.022+.004; o.scale=(s,s,s*.6)
# paper slip with the words (live HTML goes on it)
paper=Mat((.55,.38,.2),.85); paper.bump(paper.noise(40,4,.7),.3,.02); paper.col(paper.ramp(paper.noise(14,5,.7),[(.35,(.45,.3,.15)),(.65,(.6,.43,.24))]))
box('slip',(3.0,.82,.035),(.05,-2.38,.03),paper,.012,(0,0,-.035))
area((-5,2.5,4.5),2.5,520,(1,.87,.68)); area((5,-2,5),6,130,(.82,.88,1)); area((2,5,1.6),1.5,60,(1,.75,.5),sy=.4)
world((.3,.26,.22),.5)
camera((0,-8.6,10.2),(0,-.55,.35),66,.5,(0,-.6,.9))
render('dough',{'slip':rect(.05,-2.38,.05,2.8,.72,-.035)})
