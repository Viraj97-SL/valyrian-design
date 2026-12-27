from common import *
# light: dappled daylight through leaves. The leaves only reach the right of the wall, away from any words
setup(world=('#eef2f4','#8c8276'),strength=.7,exposure=.05)
sd=(-.55,.62,.56); sun(sd,3.0,1.6,(1,.93,.82)); area((-10,5,9),5,360,(.85,.9,1)); area((11,0,10),2.4,260,(1,.95,.88),sy=12); area((2,10,8),10,190)
red=paint('#b3271c',.16,brush=.15,coat=.8); cr=steel(.08,'#d8dadd'); br=brass(.2); slot=M('slot','#0c0a09',.7).m
if WHAT=='tiles':
    lib.canvas(1600,1100,1.0,False)
    box(-80,-60,1760,1220,-.9,-.16,plaster('#bdb6a8'),r=1,bevel=0)
    tiles=[M('tile',c,.09,Coat_Weight=.5).m for c in ('#ece9e0','#e8e6de','#efece4','#e5e2d8')]
    for t in tiles:
        n=t.node_tree; b=n.nodes['Principled BSDF']; g=n.nodes.new('ShaderNodeNewGeometry'); nz=n.nodes.new('ShaderNodeTexNoise'); n.links.new(g.outputs['Position'],nz.inputs['Vector']); nz.inputs['Scale'].default_value=1.1
        bp=n.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.25; bp.inputs['Distance'].default_value=.12; n.links.new(nz.outputs[0],bp.inputs['Height']); n.links.new(bp.outputs[0],b.inputs['Normal'])
    TW,TH=232,116
    for r in range(-1,11):
        for c in range(-1,9):
            x=c*TW+(TW/2 if r%2 else 0)-60; box(x+2,r*TH-20+2,TW-4,TH-4,-.3,random.uniform(-.012,.006),random.choice(tiles),r=5,bevel=.07)
    d=Vector(sd).normalized(); off=d*(7/d.z); g=M('g','#000000',1).m
    def leaf(x,y,a,L):
        pts=[]
        for i in range(24):
            t=i/24*6.2832; u=math.cos(t)*L; v=math.sin(t)*L*.38*(1-.35*math.cos(t)); c=P(x,y); pts.append((c.x+(u*math.cos(a)-v*math.sin(a))/100,c.y+(u*math.sin(a)+v*math.cos(a))/100))
        o=prism(pts,0,.01,g,0); o.location=off; o.visible_camera=False; o.visible_glossy=False
    for i in range(520):
        x=1600-abs(random.gauss(0,190)); y=abs(random.gauss(0,330))-60
        if x>1130: leaf(x,y,random.uniform(0,6.3),random.uniform(30,62))
    go('tiles')
if WHAT=='dispenser':
    lib.canvas(520,620); catcher(-.3)
    CX,CY=260,290
    box(CX-105,CY-270,210,520,-.1,.14,cr,r=100,bevel=.06); screw(CX,CY-240,.14,11,br,slot); screw(CX,CY+220,.14,11,br,slot)
    disc(CX,CY,205,.1,1.1,red,.34)
    tube([P(CX+176*math.cos(a),CY+176*math.sin(a),1.1) for a in [i/96*6.283 for i in range(96)]],.085,cr,True,res=10)
    disc(CX,CY,128,1.0,1.2,cr,.05); disc(CX,CY,118,1.15,1.28,M('face','#f5eeda',.22,Coat_Weight=.6).m,.05)
    box(CX-124,CY+170,248,74,.45,1.34,red,r=26,bevel=.14); box(CX-104,CY+214,208,24,1.2,1.36,cr,r=8,bevel=.03); box(CX-88,CY+221,176,9,1.36,1.365,slot,r=3,bevel=0)
    go('dispenser')
if WHAT=='ticket':
    lib.canvas(160,460,1.0,False)
    o=box(-20,-20,200,500,-.1,0,paper('#f7dcae',.8,.8),r=1,bevel=0); sc.view_settings.exposure=.6; go('ticket')
if WHAT=='board':
    lib.canvas(640,640); catcher(-.02)
    box(14,14,612,612,0,.12,cr,r=30,bevel=.05); box(26,26,588,588,.05,.17,M('en','#f4efe3',.14,Coat_Weight=.6).m,r=20,bevel=.04)
    for x in (48,592):
        for y in (48,592): screw(x,y,.17,9,br,slot)
    go('board')
if WHAT=='btn':
    lib.canvas(360,96); catcher(-.02)
    disc_=box(8,8,344,78,0,.1,cr,r=39,bevel=.035); box(15,15,330,64,.05,.22,red,r=32,bevel=.1); go('btn')
