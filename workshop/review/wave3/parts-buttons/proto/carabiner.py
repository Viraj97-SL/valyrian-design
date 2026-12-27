from lib import *
sc=start(8,-.1)
# pack fabric: coated ripstop
fab=Mat((.035,.085,.095),.62)
vx=fab.vec((1,1,1)); wv=[]
def wave(axis,scale):
    w=fab.n('TexWave'); w.bands_direction=axis; w.inputs['Scale'].default_value=scale; fab.l(fab.vec(),w.inputs['Vector']); return w.outputs['Fac']
weave=fab.math('MULTIPLY',wave('X',9),wave('Y',9)); rip=fab.math('ADD',fab.math('POWER',wave('X',1.15),14),fab.math('POWER',wave('Y',1.15),14))
fab.bump(weave,.6,.025); fab.bump(rip,.5,.04); fab.bump(fab.noise(9,4,.6),.3,.04)
def cloth(x,y):
    z=.20*mn.noise(Vector((x*.28,y*.33,1.7)))+.10*mn.noise(Vector((x*.8,y*.7,4)))
    return z-.35
grid('cloth',260,200,lambda u,v:((u-.5)*18,(v-.5)*14,cloth((u-.5)*18,(v-.5)*14)),fab)
# webbing loop sewn to the pack
web=Mat((.012,.012,.013),.55); wx=web.n('TexWave'); wx.inputs['Scale'].default_value=7; wx.bands_direction='Y'; web.l(web.vec(),wx.inputs['Vector']); web.bump(wx.outputs['Fac'],.7,.03)
thread=Mat((.75,.48,.12),.6)
def ribbon(name,path,w,th,mat):
    sweep(name,cr(path,16),1,mat,seg=28,sx=w,sz=th)
ribbon('loop',[(-.95,3.6,-.1),(-.95,2.7,.05),(-.8,2.1,.66),(-.75,1.72,.84),(-.73,1.4,.56),(-.76,1.64,.22),(-.9,2.3,-.08),(-.93,2.9,-.12)],.62,.07,web)
box('bar',(1.9,.7,.14),(-.93,3.1,-.02),web,.05)
def stitches(x0,y0,x1,y1,z,n):
    for i in range(n):
        a=Vector((x0,y0,z)).lerp(Vector((x1,y1,z)),(i+.1)/n); b=Vector((x0,y0,z)).lerp(Vector((x1,y1,z)),(i+.75)/n); m=(a+b)/2+Vector((0,0,.015))
        sweep('st',[a,m,b],.022,thread,seg=8)
for yy in (2.88,3.3): stitches(-1.75,yy,-.1,yy,.065,11)
stitches(-1.75,2.88,.0-1.75,3.3,.065,3); stitches(-.1,2.88,-.1,3.3,.065,3); stitches(-1.75,2.9,-.1,3.3,.065,12)
# carabiner: anodised body with a hinged gate, open a little (mid-action)
ano=Mat((.82,.2,.025),.27,Metallic=1.0); ano.bump(ano.noise(130,3,.6),.12,.01)
ano.b.inputs['Roughness'].default_value=.27
alu=Mat((.62,.63,.65),.3,Metallic=1.0); steel=Mat((.35,.36,.38),.22,Metallic=1.0)
def P(x,y,z=.52): return (x,y,z)
body=[P(.34,-.55),P(.25,-.95),P(-.15,-1.45),P(-.9,-1.55),P(-1.6,-1.15),P(-1.85,-.3),P(-1.78,.6),P(-1.5,1.35),P(-1.0,1.72),P(-.4,1.7),P(.02,1.45),P(.16,1.14)]
B=cr(body,14)
sweep('body',B,lambda t:.19+.035*math.exp(-((t-.5)/.2)**2),ano,seg=32)
sweep('nose',cr([P(.16,1.14),P(.25,.98),P(.13,.86)],10),lambda t:.19-.075*t,ano,seg=32)
hinge=Vector(P(.34,-.55)); tip=Vector(P(.20,.92))
d0=tip-hinge; ang=math.radians(19); d=Vector((d0.x*math.cos(ang)-d0.y*math.sin(ang),d0.x*math.sin(ang)+d0.y*math.cos(ang),0))
sweep('gate',[hinge+d*(i/20) for i in range(21)],.105,alu,seg=28)
sweep('knuckle',[hinge+Vector((0,0,z)) for z in (-.14,.09,.12,.135)],lambda t:.085 if t<.5 else .085*(1.3-t),steel,seg=24)
def lbl(t): return hinge+d*t
for k in range(14): sweep('kn',[lbl(.16+k*.022),lbl(.16+k*.022+.012)],.122,alu,seg=28)
# a second webbing loop hanging from the carabiner: the item going in
rw=Mat((.52,.34,.14),.7); ww=rw.n('TexWave'); ww.inputs['Scale'].default_value=8; rw.l(rw.vec(rot=(0,0,.7)),ww.inputs['Vector']); rw.bump(ww.outputs['Fac'],.7,.03)
ribbon('item',[(-.7,-3.3,-.15),(-.85,-2.3,.05),(-.95,-1.75,.3),(-.9,-1.5,.74),(-.82,-1.25,.4),(-.72,-1.7,.05),(-.45,-2.5,-.1),(-.3,-3.4,-.18)],.34,.05,rw)
# sewn woven label carrying the words
lab=Mat((.78,.72,.6),.8); w1=lab.n('TexWave'); w1.inputs['Scale'].default_value=18; lab.l(lab.vec(),w1.inputs['Vector']); lab.bump(w1.outputs['Fac'],.45,.012)
LX,LY,LA=2.2,-.05,.04
box('label',(3.0,1.35,.08),(LX,LY,-.05),lab,.035,(0,0,LA))
c,s=math.cos(LA),math.sin(LA)
def at(x,y): return (LX+x*c-y*s,LY+x*s+y*c)
for a,b,n in (((-1.36,.54),(1.36,.54),18),((-1.36,-.54),(1.36,-.54),18),((-1.36,-.54),(-1.36,.54),7),((1.36,-.54),(1.36,.54),7)):
    stitches(*at(*a),*at(*b),.0,n)
area((-5,3,5),2.2,600,(1,.92,.8)); area((5.5,1,3),.8,220,(.75,.86,1),sy=6); area((1,-5,6),7,110,(1,.97,.93))
world((.35,.37,.4),.45)
camera((.75,-4.3,13.2),(.65,0,.1),71,.45,(-.6,0,.5))
render('carabiner',{'label':rect(LX,LY,.0,2.7,1.0,LA)})
