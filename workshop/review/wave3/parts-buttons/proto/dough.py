from lib import *
sc=start(4,-.05)
# a linen couche, floured: two pleats rise beside the loaf
lin=Mat((.42,.33,.22),.92,Sheen_Weight=.5,Sheen_Roughness=.5)
def wave(axis,scale):
    w=lin.n('TexWave'); w.bands_direction=axis; w.inputs['Scale'].default_value=scale; w.inputs['Distortion'].default_value=2.5; w.inputs['Detail'].default_value=3; lin.l(lin.vec(),w.inputs['Vector']); return w.outputs['Fac']
wx,wy=wave('X',7),wave('Y',7)
lin.bump(lin.math('MAXIMUM',wx,wy),.75,.03); lin.bump(lin.noise(3,5,.6),.2,.1)
slub=lin.ramp(lin.math('MULTIPLY',lin.noise(1,6,.7,lin.vec((1,22,1))),lin.noise(1,6,.7,lin.vec((22,1,1)))),[(.15,(.30,.22,.13)),(.35,(.50,.40,.27))])
fl=lin.ramp(lin.noise(.75,8,.66),[(.47,(0,0,0)),(.72,(.85,.85,.85))])
mx=lin.n('Mix'); mx.data_type='RGBA'; lin.l(fl,mx.inputs[0]); lin.l(slub,mx.inputs[6]); mx.inputs[7].default_value=(.78,.71,.58,1); lin.col(mx.outputs[2])
def cloth(x,y):
    z=.04*mn.noise(Vector((x*.7,y*.5,2)))+.012*mn.noise(Vector((x*2.6,y*2.2,5)))
    for c,h,w in ((-3.55,.95,.42),(3.65,.85,.46)):
        d=x-c-.22*mn.noise(Vector((y*.35,c,0))); z+=h*math.exp(-(d/w)**2)*(1+.2*mn.noise(Vector((y*.6,c,1))))
        z-=.09*math.exp(-((d-math.copysign(w*1.5,-c))/(w*.5))**2)
    return z
grid('cloth',480,300,lambda u,v:((u-.5)*20,(v-.5)*18+1.5,cloth((u-.5)*20,(v-.5)*18+1.5)),lin)
# dough: a round boule with a fine, tight skin
d=Mat((.8,.62,.38),.5,Subsurface_Weight=1.0,Subsurface_Scale=.08,Specular_IOR_Level=.35)
d.b.inputs['Subsurface Radius'].default_value=(1,.66,.36)
skin=d.ramp(d.noise(1.4,5,.6),[(.35,(.72,.53,.29)),(.65,(.82,.66,.42))])
dust=d.ramp(d.noise(1.15,9,.7),[(.36,(0,0,0)),(.66,(1,1,1))])
grain=d.ramp(d.noise(28,4,.7),[(.42,(.25,.25,.25)),(.6,(1,1,1))])
dust=d.math('MULTIPLY',dust,grain)
m2=d.n('Mix'); m2.data_type='RGBA'; d.l(dust,m2.inputs[0]); d.l(skin,m2.inputs[6]); m2.inputs[7].default_value=(.92,.89,.81,1); d.col(m2.outputs[2])
d.l(d.math('ADD',.42,d.math('MULTIPLY',dust,.45)),d.b.inputs['Roughness'])
d.bump(d.noise(4,4,.5),.18,.09); d.bump(d.noise(14,5,.7),.7,.045); d.bump(d.noise(48,2,.5),.5,.012)
R,HT=2.05,1.65
DIM=Vector((.85,-.85))
rng=random.Random(12); BUB=[]
for i in range(46):   # small blisters of gas under the skin
    a=rng.uniform(0,6.283); ph=rng.uniform(.25,1.35); r=R*math.cos(ph)**.5
    BUB.append((r*math.cos(a),r*math.sin(a),rng.uniform(.05,.11) if i>7 else rng.uniform(.13,.2)))
def top(k):
    def f(u,v):
        th=2*math.pi*u; ph=v*math.pi/2; c,s=math.cos(th),math.sin(th)
        r=math.cos(ph)**.5 if v<1 else 0
        wob=1+.022*mn.noise(Vector((c*1.2,s*1.2,.4)))
        x=R*c*r*wob; y=R*.97*s*r*wob; z=HT*math.sin(ph)**.9
        tuck=1-.13*max(0,1-v/.2)**2; x*=tuck; y*=tuck
        z+=.035*mn.noise(Vector((x*1.1,y*1.1,3)))*math.sin(ph)
        for bx,by,br in BUB:
            q2=((x-bx)**2+(y-by)**2)/br**2
            if q2<4: z+=br*.4*math.exp(-q2*1.5)
        q=math.hypot(x-DIM.x,(y-DIM.y)/1.08); w=max(0,math.sin(ph))
        z-=k*w*(.36*math.exp(-(q/.3)**2.4)+.09*math.exp(-(q/.6)**2))
        z+=k*w*.035*math.exp(-((q-.44)/.14)**2)
        a=math.atan2(y-DIM.y,x-DIM.x)
        z+=k*w*.016*math.sin(a*11+mn.noise(Vector((x*2,y*2,0)))*5)*math.exp(-((q-.44)/.14)**2)
        return (x,y,z+cloth(x,y)*.5+.02)
    return f
# the slip that carries the words
paper=Mat((.55,.38,.2),.85); paper.bump(paper.noise(40,4,.7),.3,.02); paper.col(paper.ramp(paper.noise(14,5,.7),[(.35,(.45,.3,.15)),(.65,(.6,.43,.24))]))
SY=-3.0
box('slip',(3.6,.86,.035),(0,SY,.09),paper,.012,(0,0,-.03))
area((-6.5,-.5,2.6),2.2,620,(1,.76,.5),target=(0,0,.6)); area((5,-3,5),6,120,(.84,.89,1)); area((2,5,3),2,110,(1,.86,.66),sy=.5)
world((.34,.3,.26),.45)
camera((0,-12.0,7.3),(0,-.75,.55),68,.55,(0,-1.0,1.2))
B=(230,140,970,640)
json.dump({'slip':pixels(rect(0,SY,.112,3.35,.76,-.03)),'border':B,'hit':pixels(rect(0,-.2,1.2,4.6,3.4)),'press':pixels([(DIM.x,DIM.y,HT)])},open('dough.json','w'))
N=8
def draw(i): grid('dough',300,130,top(i/(N-1)),d,wrap=True)
if not ARG:
    o=made(lambda:draw(0)); shoot('dough-base.png'); gone(o)
for i in wanted(N):
    o=made(lambda:draw(i)); shoot(f'dough-{i}.png',B,.75,48); gone(o)
