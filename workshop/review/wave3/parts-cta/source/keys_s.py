from common import *
# light: one hard window to the left, raking across the wall. A slatted blind only reaches the far right of the wall
setup(world=('#dfe3ea','#6f5a48'),strength=.42,exposure=.18)
sd=(-.86,.22,.46); sun(sd,4.6,1.2,(1,.87,.68)); area((10,4,11),9,240,(.85,.9,1)); area((0,6,10),7,120,(1,.93,.82))
br=brass(.2); old=brass(.32,'#c2974f','#66481f'); iron=steel(.3,'#a8a5a0'); slot=M('slot','#2a1c0c',.6,1).m
ow=wood('#4e3420','#6a482c','#87603c',along='y',rough=.36,scale=.55,coat=.4); oh=wood('#4e3420','#6a482c','#87603c',along='x',rough=.36,scale=.55,coat=.4)
if WHAT=='wall':
    lib.canvas(1600,1100,1.0,False)
    box(-80,-60,1760,1220,-.5,0,plaster('#d6c9b4'),r=1,bevel=0)
    d=Vector(sd).normalized(); off=d*(6/d.z); g=M('g','#000000',1).m
    for k in range(16):
        o=box(1290,-80+k*84,520,40,0,.02,g,r=2,bevel=0); o.location=off; o.visible_camera=False; o.visible_glossy=False
    go('wall')
if WHAT=='frame':
    lib.canvas(600,600); catcher(-.6)
    X,Y,CW,CH=24,30,552,540
    box(X,Y,40,CH,0,.85,ow,r=3,bevel=.06); box(X+CW-40,Y,40,CH,0,.85,ow,r=3,bevel=.06)
    box(X+40,Y,CW-80,40,0,.84,oh,r=3,bevel=.06); box(X+40,Y+CH-40,CW-80,40,0,.84,oh,r=3,bevel=.06)
    box(X-16,Y-20,CW+32,26,0,1.02,oh,r=5,bevel=.09); box(X-10,Y+CH-4,CW+20,24,0,.96,oh,r=5,bevel=.07)
    go('frame')
if WHAT=='felt':
    lib.canvas(480,480,1.0,False)
    felt=M('felt','#394947',.97,Sheen_Weight=.5,Specular_IOR_Level=.1); f=felt.noise(felt.coords(),34,4,.8); felt.bump(f,.7,.03)
    box(-40,-40,560,560,-.1,0,felt.m,r=1,bevel=0); go('felt')
if WHAT=='door':
    lib.canvas(130,620); catcher(-.3)
    box(14,30,100,540,.0,.12,ow,r=4,bevel=.04); box(30,56,68,488,.1,.17,ow,r=3,bevel=.05)
    for y in (130,440): tube([P(12,y,.14),P(12,y+50,.14)],.07,br)
    disc(98,300,11,.16,.26,br,.07); go('door')
if WHAT=='hook':
    lib.canvas(60,70); catcher(0)
    disc(30,20,11,0,.07,br,.025); tube([P(30,20,.05),P(30,21,.35),P(30,28,.45),P(30,37,.43),P(30,39,.37),P(30,34,.33)],.04,br,res=8); go('hook')
if WHAT.startswith('key'):
    kind=int(WHAT[-1]); lib.canvas(150,270); catcher(0)
    m=(br,old,iron,old)[kind]; z=.3; K=1.6; o=P(48,16,z)
    def q(dx,dy,dz=0): return o+Vector((dx*K/100,-dy*K/100,dz/100))
    if kind%3==0: bow=[q(19*math.sin(a),19-19*math.cos(a)) for a in [i/48*6.2832 for i in range(48)]]
    elif kind%3==1: bow=[q(23*math.sin(a),18-16*math.cos(a)+3*math.cos(4*a)) for a in [i/64*6.2832 for i in range(64)]]
    else: bow=[q(16*math.sin(a)*(1+.22*math.cos(3*a)),18-18*math.cos(a)*(1+.1*math.cos(3*a))) for a in [i/64*6.2832 for i in range(64)]]
    tube(bow,.072,m,True,res=10)
    tube([q(0,36),q(0,40),q(0,44),q(0,48)],.125,m,radii=[.7,1,1,.7],res=12); tube([q(0,40),q(0,126)],.08,m,res=12); tube([q(0,56),q(0,60)],.11,m,res=12)
    for yy,ln,h in ((102,22,9),(115,15,7),(125,23,6)):
        pts=[q(2,yy),q(-ln,yy),q(-ln,yy+h),q(2,yy+h)]; prism([(p.x,p.y) for p in pts],o.z-.055,o.z+.055,m,.02)
    # tag hangs to the right of the shank, never across it
    tube([P(54,22,.34),P(84,56,.42),P(100,128,.3)],.014,M('cord','#d8c7a4',.9).m)
    disc(100,170,42,.2,.27,br,.022); disc(100,170,36,.26,.285,M('ivory','#efe4c8',.3,Coat_Weight=.5).m,.008); disc(100,136,5,.27,.3,slot,.006)
    go(WHAT)
if WHAT=='btn':
    lib.canvas(360,96); catcher(-.02)
    box(8,8,344,78,0,.14,br,r=16,bevel=.05); box(18,18,324,58,.1,.17,brass(.34,'#e6bd70','#b58c46'),r=10,bevel=.02)
    for x in (33,327): screw(x,47,.17,7,br,slot)
    go('btn')
