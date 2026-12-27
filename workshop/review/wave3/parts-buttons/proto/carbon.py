from lib import *
sc=start(11,.05)
# desk: sage linoleum
desk=Mat((.16,.23,.17),.55); desk.bump(desk.noise(14,8,.7),.3,.03); desk.col(desk.ramp(desk.noise(5,10,.75),[(.3,(.135,.2,.15)),(.7,(.19,.265,.195))]))
box('desk',(30,22,.5),(0,0,-.25),desk,0)
def paper(col,rough=.8):
    p=Mat(col,rough); p.bump(p.noise(28,5,.7),.3,.015); p.bump(p.noise(3,3,.5),.15,.05); return p
def sheet(name,cx,cy,z,w,h,a,mat,curl=0,perf=False):
    c,s=math.cos(a),math.sin(a)
    def f(u,v):
        x=(u-.5)*w; y=(v-.5)*h; lift=curl*max(0,(u-.55)/.45)**2*max(0,(.6-v)/.6)**1.5
        lift+=.006*mn.noise(Vector((x*1.2,y*1.2,z*9)))
        if perf and v>.999: y+=.03*abs(math.sin(u*w*24))-.012
        return (cx+x*c-y*s,cy+x*s+y*c,z+lift)
    o=grid(name,500,110,f,mat); m=o.modifiers.new('t','SOLIDIFY'); m.thickness=.014; m.offset=1; return o
# the duplicate, slid out below
dup=paper((.82,.7,.45)); DX,DY,DA=.85,-2.2,-.075
sheet('copy',DX,DY,.02,6.6,3.3,DA,dup,.6)
# the carbon between them: waxy, dark blue, creased
carb=Mat((.02,.035,.15),.28,Coat_Weight=.6,Coat_Roughness=.12,Metallic=.45); carb.bump(carb.noise(1.1,6,.65,dist=1.0),.3,.09); carb.bump(carb.noise(45,3,.6),.25,.008)
sheet('carbon',.3,-.6,.05,6.7,3.4,-.04,carb,.75)
top=paper((.85,.83,.77)); TX,TY,TA=-.3,.85,.025
sheet('top',TX,TY,.14,6.6,3.4,TA,top,.42,True)
# brass clip holding the stack at the top corner
brass=Mat((.75,.52,.2),.25,Metallic=1.0)
def clip(cx,cy,a):
    pts=[(.12,.3),(.12,-.55),(0,-.68),(-.12,-.55),(-.12,.55),(.03,.7),(.24,.55),(.24,-.72),(0,-.92),(-.24,-.72),(-.24,.3)]
    c,s=math.cos(a),math.sin(a)
    sweep('clip',cr([(cx+x*c-y*s,cy+x*s+y*c,.21) for x,y in pts],10),.033,brass,seg=16)
clip(-2.7,2.45,.18)
# a pencil along the top
pa=Vector((-.9,3.35,.2)); pb=Vector((4.2,2.95,.2))
def along(t): return pa.lerp(pb,t)
lac=Mat((.5,.06,.02),.22,Coat_Weight=.5)
sweep('pencil',[along(.1),along(.9)],.17,lac,seg=6)
sweep('wood',[along(0),along(.1)],lambda t:.03+.14*t,Mat((.55,.33,.16),.6),seg=6)
sweep('lead',[along(-.012),along(.022)],lambda t:.004+.055*t,Mat((.02,.02,.022),.35,Metallic=.6),seg=8)
sweep('ferrule',[along(.9),along(.96)],.18,brass,seg=32)
sweep('rubber',[along(.96),along(1.02)],.165,Mat((.55,.2,.18),.7),seg=32)
area((-7,3,3.2),1.6,720,(1,.9,.74)); area((6,-3,6),7,120,(.82,.9,1))
area((2,6,2.2),.6,200,(1,.96,.9),sy=7)
world((.4,.42,.44),.4)
camera((0,-5.2,18.0),(.15,-.65,0),66,.55,(0,0,.14))
def on(cx,cy,a,z,x,y,w,h):
    c,s=math.cos(a),math.sin(a); return rect(cx+x*c-y*s,cy+x*s+y*c,z,w,h,a)
render('carbon',{'top':on(TX,TY,TA,.155,-.35,-.05,5.2,2.3),'copy':on(DX,DY,DA,.035,-.5,-.85,5.2,1.1)})
