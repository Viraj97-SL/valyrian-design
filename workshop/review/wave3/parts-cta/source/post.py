import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
setup(world=('#e6ecf2','#7d5a45'),strength=.6,exposure=.0)
sd=(-.55,.66,.52); sun(sd,3.6,1.8,(1,.9,.76)); area((-10,5,9),5,330,(.83,.89,1)); area((9,-4,10),6,240,(1,.93,.85))
col='#a44626'
pv=paint(col,.3,along='y',coat=.35); ph=paint(col,.3,along='x',coat=.35)
box(-90,-60,1620,1020,-1,-.3,paint(col,.34,along='y'),r=1,bevel=0)
# stiles, rails and raised panels of a painted door
box(-90,-60,170,1020,-.3,0,pv,r=1,bevel=.05); box(1360,-60,170,1020,-.3,0,pv,r=1,bevel=.05); box(520,-60,130,1020,-.3,0,pv,r=1,bevel=.05)
for x,w in ((80,440),(650,710)):
    box(x,-60,w,130,-.3,-.003,ph,r=1,bevel=.05); box(x,820,w,140,-.3,-.003,ph,r=1,bevel=.05)
    for a in ((x,70,w,26,ph),(x,794,w,26,ph),(x,96,26,698,pv),(x+w-26,96,26,698,pv)): box(a[0],a[1],a[2],a[3],-.32,-.05,a[4],r=2,bevel=.11)
    box(x+56,126,w-112,638,-.34,-.1,pv,r=2,bevel=.16)
br=brass(.17); slot=M('slot','#120b06',.8).m
# letter plate
X,Y,PW,PH=714,104,580,190
box(X,Y,PW,PH,-.1,.16,br,r=26,bevel=.09)
box(X+54,Y+50,PW-108,PH-100,.14,.175,slot,r=10,bevel=.01)
for sx in (X+28,X+PW-28): screw(sx,Y+PH/2,.16,12,br,slot)
# flap, pushed open by the card: hinged along the bottom edge
def flap():
    before=set(sc.collection.objects)
    box(X+62,Y+48,PW-124,86,.2,.26,br,r=10,bevel=.028)
    bpy.context.view_layer.update(); piv=P(0,Y+52,.2); R=Matrix.Translation(piv)@Matrix.Rotation(math.radians(-66),4,'X')@Matrix.Translation(-piv)
    for o in set(sc.collection.objects)-before: o.matrix_world=R@o.matrix_world
    tube([P(X+70,Y+48,.22),P(X+PW-70,Y+48,.22)],.07,br)
flap()
# the reply card, half posted: its top is in the slot
card=paper('#f7f1e2',.75,.8)
CW,CH=470,648; CX=X+PW/2-CW/2; TY=Y+94
def cardpt(a,b):
    y=TY+b*CH; z=.19+1.05*min(1,(b*3))**.8 if b<.34 else 1.24+.25*(b-.34)
    return P(CX+a*CW+(a-.5)*b*12,y,z)
o=grid(cardpt,8,60,card); md=o.modifiers.new('s','SOLIDIFY'); md.thickness=.03; md.offset=0
window_gobo(sd,height=10,cx=360,cy=20,w=2400,h=1800,bars=(2,2),bar=52,rot=.55)
render(sys.argv[sys.argv.index('--out')+1])
