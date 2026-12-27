import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
setup(world=('#dbe6ef','#8a7c6c'),strength=.6,exposure=.05)
sd=(-.5,.62,.6); sun(sd,3.4,2.5,(1,.91,.78)); area((-9,3,8),5,220,(.82,.9,1))
# layout in px: door on the left half, rendered wall on the right
DX,DW=80,600
wall=plaster('#e9e2d4')
# wall with the doorway left open
box(DX+DW,-60,900,1020,-1.6,-.1,wall,r=1,bevel=.03); box(-90,-60,DX+90,1020,-1.6,-.1,wall,r=1,bevel=.03); box(DX-2,-60,DW+4,98,-1.6,-.1,wall,r=1,bevel=.03)
pt=paint('#7f9bb0',.34,along='y'); ph=paint('#7f9bb0',.34,along='x')
# architrave
box(DX,38,44,900,-1.0,.16,pt,r=3,bevel=.06); box(DX+DW-44,38,44,900,-1.0,.16,pt,r=3,bevel=.06); box(DX+44,38,DW-88,44,-1.0,.155,ph,r=3,bevel=.06)
# door stiles, rails, glazing bead
br=brass(.22); slot=M('slot','#2a1c0c',.6,1).m
x0,x1=DX+50,DX+DW-50
box(x0,88,78,860,-.8,-.14,pt,r=3,bevel=.035); box(x1-78,88,78,860,-.8,-.14,pt,r=3,bevel=.035)
box(x0+78,88,x1-x0-156,78,-.8,-.142,ph,r=3,bevel=.035); box(x0+78,668,x1-x0-156,104,-.8,-.142,ph,r=3,bevel=.035); box(x0+78,772,x1-x0-156,180,-.8,-.36,pt,r=3,bevel=.03)
gx0,gx1,gy0,gy1=x0+78,x1-78,166,668
for a in ((gx0,gy0,gx1-gx0,14,ph),(gx0,gy1-14,gx1-gx0,14,ph),(gx0,gy0+14,14,gy1-gy0-28,pt),(gx1-14,gy0+14,14,gy1-gy0-28,pt)):
    box(a[0],a[1],a[2],a[3],-.4,-.2,a[4],r=2,bevel=.07)
box(x0+110,800,x1-x0-220,130,-.5,-.26,pt,r=3,bevel=.09)
# push plate and pull handle
box(x1-62,520,44,200,-.14,-.09,br,r=8,bevel=.02)
tube([P(x1-40,560,-.1),P(x1-40,566,.22),P(x1-40,590,.3),P(x1-40,660,.3),P(x1-40,684,.22),P(x1-40,690,-.1)],.085,br,res=8)
screw(x1-40,536,-.09,7,br,slot); screw(x1-40,708,-.09,7,br,slot)
# dim interior behind the glass: shelves, jars, a lamp
back=plaster('#4a3a2c'); box(gx0-200,gy0-200,gx1-gx0+400,gy1-gy0+400,-9,-8.5,back,r=1,bevel=0)
sh=wood('#4a2f1a','#6a4626','#80582f')
jar=[M('j',c,.16,Coat_Weight=.5).m for c in ('#9a7a50','#6d4a38','#b3a995','#56605b','#8a6248')]
for row,y in enumerate((250,420,590)):
    box(gx0-150,y,gx1-gx0+300,18,-8.5,-6.6,sh,r=2)
    x=gx0-90
    while x<gx1+90:
        rad=random.uniform(13,34); ht=random.uniform(34,124); c=P(x,y,random.uniform(-7.9,-7.0)); m=random.choice(jar)
        prof=random.choice([[(0,.8),(.05,1),(.55,1),(.75,.4),(1,.36)],[(0,.7),(.3,1.1),(.7,.95),(.86,.5),(1,.62)],[(0,.9),(.04,1),(.82,1),(.84,1.05),(1,1.02)]])
        tube([c+Vector((0,ht/100*t,0)) for t,_ in prof],rad/100,m,res=12,radii=[v for _,v in prof])
        x+=rad*2+random.uniform(16,75)
lamp=M('lamp','#ffdcae',.5); lamp.b.inputs['Emission Color'].default_value=(1,.62,.28,1); lamp.b.inputs['Emission Strength'].default_value=9
c=P(gx0+100,232,-4.2); tube([c+Vector((0,t,0)) for t in (0,.12,.34,.46,.52)],.62,br,res=20,radii=[1,.92,.62,.3,.12]); sphere(c+Vector((0,-.05,0)),.2,lamp.m); tube([c+Vector((0,.5,0)),c+Vector((0,3,0))],.02,slot)
area(P(360,190,-3),2,90,(1,.72,.42),target=P(360,430,-8))
# glass: clear, with only the reflection of the street
g=bpy.data.materials.new('glass'); g.use_nodes=True; t=g.node_tree; t.nodes.clear(); o=t.nodes.new('ShaderNodeOutputMaterial'); mx=t.nodes.new('ShaderNodeMixShader'); tr=t.nodes.new('ShaderNodeBsdfTransparent'); gl=t.nodes.new('ShaderNodeEmission')
gm=t.nodes.new('ShaderNodeNewGeometry'); mp=t.nodes.new('ShaderNodeMapping'); t.links.new(gm.outputs['Position'],mp.inputs[0]); mp.inputs['Rotation'].default_value=(0,0,-.95); mp.inputs['Scale'].default_value=(.75,.04,0)
nz=t.nodes.new('ShaderNodeTexNoise'); t.links.new(mp.outputs[0],nz.inputs['Vector']); nz.inputs['Scale'].default_value=1; nz.inputs['Detail'].default_value=3
mr=t.nodes.new('ShaderNodeMapRange'); t.links.new(nz.outputs[0],mr.inputs[0]); mr.inputs[1].default_value=.44; mr.inputs[2].default_value=.75; mr.inputs[3].default_value=.025; mr.inputs[4].default_value=.26
gl.inputs[0].default_value=(*lin('#dceaf5'),1); gl.inputs[1].default_value=.8
t.links.new(mr.outputs[0],mx.inputs[0]); t.links.new(tr.outputs[0],mx.inputs[1]); t.links.new(gl.outputs[0],mx.inputs[2]); t.links.new(mx.outputs[0],o.inputs[0])
pane=box(gx0,gy0,gx1-gx0,gy1-gy0,-.32,-.31,g,r=1,bevel=0); pane.visible_shadow=False
# the sign: enamelled board on a brass chain from a hook
cx=DX+DW/2
disc(cx,212,15,-.3,-.2,br,.04); tube([P(cx,212,-.22),P(cx,212,-.05),P(cx,222,.02)],.04,br)
def chain(a,b):
    a,b=Vector(a),Vector(b); n=int((b-a).length/.11); d=(b-a).normalized(); s=d.cross(Vector((0,0,1))).normalized()
    for i in range(n+1):
        c=a+(b-a)*i/n; side=s if i%2 else Vector((0,0,1))
        tube([c+d*math.cos(k/16*2*math.pi)*.085+side*math.sin(k/16*2*math.pi)*.045 for k in range(16)],.017,br,True,res=4)
SY,SW,SH=322,330,196
chain(P(cx,224,.02),P(cx-120,SY+14,.04)); chain(P(cx,224,.02),P(cx+120,SY+14,.04))
enamel=M('enamel','#f4ecd8',.2,Coat_Weight=.7); 
box(cx-SW/2,SY,SW,SH,-.1,.02,br,r=22,bevel=.03); box(cx-SW/2+9,SY+9,SW-18,SH-18,0,.05,enamel.m,r=16,bevel=.02)
for dx in (-120,120): disc(cx+dx,SY+16,8,.05,.08,br,.02)
# step, boot scraper and a potted olive on the pavement side
stone=plaster('#b9b0a1',.7); box(-90,866,DX+DW+170,80,-.6,.9,stone,r=2,bevel=.06)
terra=plaster('#b4673f',.8)
c=P(752,866,.3)
tube([c+Vector((0,t,0)) for t in (0,.05,1.15,1.16,1.34,1.35)],1.0,terra,res=16,radii=[.44,.46,.66,.74,.74,.6])
leaf=M('olive','#77866a',.5).m; stem=M('stem','#5a4a36',.8).m
def leafat(p,a):
    n=8; L=random.uniform(.2,.34); d=Vector((math.cos(a),math.sin(a),random.uniform(-.3,.3))).normalized()
    tube([p+d*L*i/n for i in range(n+1)],.05,leaf,res=3,radii=[max(.05,math.sin(math.pi*i/n)) for i in range(n+1)])
for b in range(9):
    base=c+Vector((0,1.3,0)); tip=base+Vector((random.uniform(-.8,.8),random.uniform(.9,2.7),random.uniform(-.2,.4)))
    pts=[base.lerp(tip,i/10)+Vector((math.sin(i*.4+b)*.08,0,0)) for i in range(11)]; tube(pts,.022,stem,res=3)
    for i in range(3,11):
        for k in range(3): leafat(pts[i],random.uniform(0,6.28))
cam=sc.camera.data; cam.dof.use_dof=True; cam.dof.focus_distance=54; cam.dof.aperture_fstop=.14
window_gobo(sd,height=10,cx=1250,cy=60,w=2400,h=1700,bars=(2,2),bar=44,rot=.6)
render(sys.argv[sys.argv.index('--out')+1])
