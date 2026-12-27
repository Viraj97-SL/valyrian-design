import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
setup(world=('#eef1f3','#8c8276'),strength=.62,exposure=-.08)
sd=(-.55,.62,.56); sun(sd,2.8,2.5,(1,.93,.83)); area((-10,5,9),5,420,(.85,.9,1)); area((11,0,10),2.4,260,(1,.95,.88),sy=12); area((2,10,8),10,200)
# white glazed tiles, grout behind
grout=plaster('#a9a294'); box(-90,-60,1620,1020,-.9,-.16,grout,r=1,bevel=0)
tiles=[M('tile',c,.09,Coat_Weight=.5).m for c in ('#e9e6dd','#e4e2da','#ece9e1','#e1ded4')]
for t in tiles:
    n=t.node_tree; b=n.nodes['Principled BSDF']; g=n.nodes.new('ShaderNodeNewGeometry'); nz=n.nodes.new('ShaderNodeTexNoise'); n.links.new(g.outputs['Position'],nz.inputs['Vector']); nz.inputs['Scale'].default_value=1.1
    bp=n.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.25; bp.inputs['Distance'].default_value=.12; n.links.new(nz.outputs[0],bp.inputs['Height']); n.links.new(bp.outputs[0],b.inputs['Normal'])
TW,TH=232,116
for r in range(-1,9):
    for c in range(-1,8):
        x=c*TW+(TW/2 if r%2 else 0)-60; box(x+3,r*TH-20+3,TW-6,TH-6,-.3,random.uniform(-.012,.006),random.choice(tiles),r=5,bevel=.075)
red=paint('#b3271c',.16,brush=.15,coat=.8); cr=steel(.08,'#d8dadd'); br=brass(.2); slot=M('slot','#0c0a09',.7).m
CX,CY=1010,340
# wall plate
box(CX-105,CY-250,210,500,0,.14,cr,r=100,bevel=.06)
screw(CX,CY-220,.14,11,br,slot); screw(CX,CY+220,.14,11,br,slot)
# enamel drum with chrome ring
disc(CX,CY,205,.1,1.1,red,.34); 
tube([P(CX+176*math.cos(a),CY+176*math.sin(a),1.1) for a in [i/96*6.283 for i in range(96)]],.085,cr,True,res=10)
disc(CX,CY,128,1.0,1.2,cr,.05); disc(CX,CY,118,1.15,1.28,M('face','#f3ead6',.25,Coat_Weight=.6).m,.05)
# mouth
box(CX-124,CY+170,248,74,.45,1.34,red,r=26,bevel=.14); box(CX-104,CY+214,208,24,1.2,1.36,cr,r=8,bevel=.03)
box(CX-88,CY+221,176,9,1.36,1.365,slot,r=3,bevel=0)
# the ticket
tk=paper('#f6d9a8',.8,.6)
def ticket(a,b):
    x=CX-80+a*160; y=CY+226+b*300
    teeth=(7 if int(a*32)%2 else 0) if b>.999 else 0
    return P(x+b*b*10,y+teeth,1.4+.55*math.sin(b*2.2)*b)
o=grid(ticket,32,30,tk)
md=o.modifiers.new('s','SOLIDIFY'); md.thickness=.018
en=M('enamelw','#f1ece0',.14,Coat_Weight=.6).m
box(56,124,650,640,0,.12,cr,r=30,bevel=.04); box(66,134,630,620,.05,.17,en,r=22,bevel=.04)
for sx in (90,672):
    for sy in (158,730): screw(sx,sy,.17,10,br,slot)
window_gobo(sd,height=10,cx=260,cy=60,w=2400,h=1800,bars=(2,2),bar=52,rot=.5)
render(sys.argv[sys.argv.index('--out')+1])
