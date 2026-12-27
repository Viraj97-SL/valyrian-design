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
# carabiner: anodised body, and a solid gate hinged inside it, as a real one is
ano=Mat((.82,.2,.025),.27,Metallic=1.0); ano.bump(ano.noise(130,3,.6),.12,.01)
alu=Mat((.66,.67,.69),.24,Metallic=1.0); steel=Mat((.3,.31,.33),.2,Metallic=1.0)
def P(x,y,z=.52): return (x,y,z)
# one forged piece from the nose round to the hinge boss
body=[P(.20,.98),P(.27,1.2),P(.02,1.45),P(-.4,1.7),P(-1.0,1.72),P(-1.5,1.35),P(-1.78,.6),P(-1.85,-.3),P(-1.6,-1.15),P(-.9,-1.55),P(-.15,-1.45),P(.28,-1.0),P(.34,-.55),P(.36,-.32)]
B=cr(body,14)
sweep('body',B,lambda t:(.19+.035*math.exp(-((t-.5)/.2)**2))*(1 if t>.04 else .55+t*11),ano,seg=32)
hinge=Vector(P(.36,-.45)); seat=Vector(P(.22,1.0))
def gate():
    d=seat-hinge
    sweep('gate',[hinge+d*(.04+.96*i/20) for i in range(21)],lambda t:.135 if t<.12 else (.105 if t<.9 else .105-(t-.9)*.35),alu,seg=28)
    for k in range(7): sweep('kn',[hinge+d*(.2+k*.028),hinge+d*(.2+k*.028+.014)],.116,alu,seg=28)
    sweep('rivet',[hinge+Vector((0,0,z)) for z in (.10,.15,.165)],lambda t:.075 if t<.5 else .075*(1.4-t),steel,seg=24)
# the item's own hang loop: a closed loop of webbing with a sewn join, whole in itself
rw=Mat((.52,.34,.14),.7); ww=rw.n('TexWave'); ww.inputs['Scale'].default_value=8; rw.l(rw.vec(rot=(0,0,.7)),ww.inputs['Vector']); rw.bump(ww.outputs['Fac'],.7,.03)
def item():
    path=[(-.96,-2.15,.0),(-.99,-1.82,.22),(-.92,-1.5,.76),(-.8,-1.22,.45),(-.68,-1.56,.08),(-.52,-2.05,0),(-.54,-2.4,-.05),(-.75,-2.6,-.08),(-.93,-2.46,-.05)]
    sweep('item',cr(path,16,True),1,rw,seg=28,sx=.24,sz=.05,cap=False)
    box('join',(.68,.3,.16),(-.74,-2.4,.0),rw,.05,(0,0,.12))
    for yy in (-2.49,-2.31): stitches(-1.02,yy-.035,-.46,yy+.035,.1,5)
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
camera((1.0,-4.3,13.6),(.85,0,.1),70,.45,(-.6,0,.5))

json.dump({'label':pixels(rect(LX,LY,.0,2.7,1.0,LA)),'hit':pixels(rect(1.1,0,0,6.2,3.6)),'hinge':pixels([tuple(hinge)])[0],'seat':pixels([tuple(seat)])[0],'item':pixels([(-.82,-1.25,.45)])[0]},open('carabiner.json','w'))
floor=[o for o in bpy.context.scene.collection.objects if o.name=='cloth']
body_o=[o for o in bpy.context.scene.collection.objects if o.name.split('.')[0] in ('body','nose')]
everything=list(bpy.context.scene.collection.objects)
g=made(gate); it=made(item)
def only(vis,holdout=()):
    for o in everything+g+it:
        if o.type=='MESH': o.hide_render=o not in vis and o not in holdout and o not in floor; o.is_holdout=o in holdout
def catch(on):
    for o in floor: o.is_shadow_catcher=on
only([o for o in everything if o.type=='MESH']); shoot('carabiner-base.png',samples=80)
catch(True)
labels=[o for o in everything if o.name.split('.')[0] in ('label','st')]
only(g,labels); shoot('carabiner-gate.png',samples=64,transparent=True)
only(it,labels); shoot('carabiner-travel.png',samples=64,transparent=True)
only(it,body_o+labels); shoot('carabiner-seated.png',samples=64,transparent=True)
