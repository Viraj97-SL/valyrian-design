from lib import *
random.seed(11)
wall=M('wall','#d9d2c6',.92); co=wall.coords(); wall.l(wall.ramp(wall.noise(co,1.2,8,.6),[(.3,'#d2cabd'),(.7,'#ddd6ca')]),wall.b.inputs['Base Color']); wall.bump(wall.noise(co,22,8,.7),.35,.008)
obj('wall',[(-8,.55,-4),(8,.55,-4),(8,.55,4),(-8,.55,4)],[(0,1,2,3)],wall,smooth=False)
chrome=M('chrome','#e8e9ea',.07,1); brass=M('brass','#c29a5c',.25,1)
wood=M('wood','#a06c42',.34); co=wood.coords((3,30,30)); wood.l(wood.ramp(wood.noise(co,1,4,.6,.5),[(.38,'#7d4f2d'),(.62,'#bd8a58')]),wood.b.inputs['Base Color'])
RZ=.93
tube('rail',[(-3,0,RZ),(0,0,RZ),(3,0,RZ)],.026,chrome,48)
for x in (-1.62,1.55):
    tube('br',[(x,0,RZ),(x,.55,RZ)],.016,chrome,24); tube('fl',[(x,.52,RZ),(x,.56,RZ)],.07,chrome,48)
def cloth(name,color,weave=420,sheen=.4,rough=.86,tex=None,slub=.5):
    m=M(name,color,rough); co=m.coords()
    def wave(axis):
        x=m.n('TexWave',wave_type='BANDS',bands_direction=axis); m.l(co,x.inputs['Vector']); x.inputs['Scale'].default_value=weave/6.28; x.inputs['Distortion'].default_value=2.5; x.inputs['Detail Scale'].default_value=2; return x.outputs['Fac']
    h=m.n('Math',operation='ADD'); m.l(wave('X'),h.inputs[0]); m.l(wave('Z'),h.inputs[1])
    s=m.noise(m.coords((30,30,260)),1,3,.6); s2=m.noise(m.coords((260,30,30)),1,3,.6)
    if tex:
        t=m.tex(tex); base=t.outputs[0]
    else: base=(color)
    v=m.ramp(s,[(.3,'#c9c9c9'),(.7,'#ffffff')]); b=m.mix(slub,base,v,'MULTIPLY'); b=m.mix(slub,b,m.ramp(s2,[(.3,'#cfcfcf'),(.7,'#ffffff')]),'MULTIPLY')
    m.l(b,m.b.inputs['Base Color'])
    n1=m.bump(h.outputs[0],.35,.0016); m.bump(s,.3,.002,n1)
    m.set('Sheen Weight',sheen); m.set('Sheen Roughness',.4); m.set('Specular IOR Level',.2)
    return m
def interp(T,v):
    for (a,x),(b,y) in zip(T,T[1:]):
        if v<=b:
            t=(v-a)/(b-a); return x+(y-x)*t
    return T[-1][1]
def nz(*p): return noise.noise(Vector(p))
def garment(i,e,mat,prof,length,neck,hemwave=.012,depth=.052,fold=1.0):
    # prof: (v, half width); v 0 at the shoulder seam, 1 at the hem
    nx,ny=90,140
    def fn(side):
        def f(u,v):
            s=u*2-1; hw=interp(prof,v)
            x=s*hw
            hw=hw-(.032*max(0,1-v/.07)**2)*1.0; x=s*hw
            top=-.108*abs(s)**2.1 - (neck*(1-(abs(s)/.30)**2) if side<0 and abs(s)<.30 else (neck*.25*(1-(abs(s)/.30)**2) if abs(s)<.30 else 0))
            z=top*(1-v)-v*length + v**3*hemwave*math.sin(s*7+i)
            edge=max(0,1-abs(s)**6)**.5
            d=depth*edge*(.35+.65*min(1,v*5))
            f1=nz(x*11+i*7,z*1.6,side*.3); f2=nz(x*24,z*4+i,2.0); f3=nz(x*5-z*9,z*3+i*3,side)
            d+=edge*fold*(.040*f1*min(1,.25+v*1.3)+.010*f2+.012*f3)
            drag=math.exp(-((v-.22-.25*(1-abs(s)))/.035)**2)*.008*edge
            x+=.008*nz(z*5,i,s*.5)*v
            return Vector((x, side*max(.023 if v<.13 else .006,d+drag), z))
        return f
    for side in (-1,1): grid('body',nx,ny,fn(side),mat,parent=e)
    return fn(-1)
def sleeve(i,e,mat,s,hw,length,w0=.082,w1=.052,out=.075):
    nx,ny=28,80
    def f(u,v):
        q=u*2*math.pi
        cx=s*(hw-.025+out*math.sin(min(1,v*1.6)*1.57)*.9+ .012*math.sin(v*3)); cz=-.112-v*length
        r=w0+(w1-w0)*v
        if v<.14: r*=.3+.7*math.sin(v/.14*1.57); cx-=s*.014*(1-v/.14)
        x=cx+math.cos(q)*r*.82; y=math.sin(q)*.034+.012+.008*nz(v*7+i,q,s)+.006*nz(v*3,u*5,i*2.0)
        x+=.004*nz(v*9,u*3+i,s*4.0)
        return Vector((x,y,cz+.003*math.sin(q*2+v*14)*v))
    grid('slv',nx,ny,f,mat,parent=e)
    grid('cuff',nx,3,lambda u,v:f(u,.965+v*.035)*1.0+Vector((0,-.003,0)),mat,parent=e,solid=.006)
def hanger(e):
    pts=catmull([(-.215,0,-.098),(-.13,0,-.048),(-.04,0,-.012),(0,0,-.006),(.04,0,-.012),(.13,0,-.048),(.215,0,-.098)],10)
    tube('hg',pts,lambda t:.017+.005*math.sin(t*math.pi),wood,20,parent=e)
    hook=[(0,0,0),(0,0,.045),(-.002,0,.07),(-.04,0,.108),(-.038,0,.15),(0,0,.168),(.035,0,.148),(.040,0,.122)]
    tube('hk',catmull(hook,10),.0062,chrome,16,parent=e)
    tube('fer',[(0,0,-.008),(0,0,.022)],.012,brass,24,parent=e)
def tag(e,name,sub,px,pz,i):
    im=Image.new('RGB',(520,760),(196,160,112)); d=ImageDraw.Draw(im)
    d.ellipse((232,40,288,96),outline=(110,84,52),width=12)
    words=name.split(' '); y=260
    for wd in words: text_c(d,260,y,wd,font('fraunces',104,600),(36,26,18),460); y+=112
    d.line((120,y+10,400,y+10),fill=(90,66,40),width=3); text_c(d,260,y+90,sub,font('instrumentsans',50,500),(58,42,28),440)
    d.text((260,710),'SAMPLE',font=font('instrumentsans',34,600),fill=(70,50,32),anchor='mm')
    p=f'tag{i}.png'; im.save(p); m=paper('tg%d'%i,p,.8,.001)
    w,h=.158,.231
    te=empty((px,-.105,pz),(0,random.uniform(-.09,.09),random.uniform(-.2,.2))); te.parent=e
    outline=[(-w/2,-h),(w/2,-h),(w/2,-.03),(w*.24,0),(-w*.24,0),(-w/2,-.03)]
    obj('tag',[(x,0,z) for x,z in outline],[tuple(range(6))],m,[(x/w+.5,z/h+1) for x,z in outline],smooth=False,solid=.003,parent=te)
    tube('str',catmull([(px,-.108,pz-.02),(px-.015,-.09,pz+.09),(px*.45,-.06,-.07),(.0,-.03,.005)],10),.0017,brass if False else M('cord%d'%i,'#3a2c1e',.8),8,parent=e)
def place(x,tilt,yaw):
    e=empty((x,0,RZ-.152),(0,tilt,yaw)); hanger(e); return e
def art(path,kind):
    im=Image.new('RGB',(900,1500),(232,222,200)); d=ImageDraw.Draw(im)
    d.rectangle((70,520,830,1330),fill=(34,66,92)); d.ellipse((230,610,670,1050),fill=(231,170,70))
    for k in range(7): d.polygon([(70,920+k*58),(330,860+k*60),(560,960+k*50),(830,880+k*58),(830,1330),(70,1330)],fill=(30+k*9,74+k*10,92+k*6))
    text_c(d,450,1415,'Your picture here',font('fraunces',74,600),(44,36,30),760)
    im.save(path); return path
# 1 oatmeal linen shirt
def shirt(x,tilt,yaw,i,color,name,sub,length=.74):
    e=place(x,tilt,yaw); m=cloth('c%d'%i,color)
    f=garment(i,e,m,[(0,.228),(.16,.218),(.3,.192),(.6,.196),(1,.222)],length,.085)
    for s in (-1,1): sleeve(i,e,m,s,.205,length*.86)
    for s in (-1,1):
        col=[(s*.012,-.064,-.088),(s*.062,-.066,-.042),(s*.072,-.03,-.012),(s*.02,.01,.004)]
        low=[(s*.006,-.075,-.118),(s*.098,-.076,-.082),(s*.10,-.035,-.035),(s*.03,.02,-.012)]
        grid('collar',20,6,lambda u,v,a=col,b=low:catmull(a,20)[int(u*60)].lerp(catmull(b,20)[int(u*60)],v),m,parent=e,solid=.007)
    grid('placket',3,100,lambda u,v:f(.5+(u-.5)*.075,.02+v*.975)+Vector((0,-.005,0)),m,parent=e,solid=.003)
    horn=M('horn%d'%i,'#4a3524',.3)
    for k in range(6):
        p=f(.5,.09+k*.15)+Vector((0,-.01,0)); tube('btn',[p,p+Vector((0,-.006,0))],.011,horn,20,parent=e)
    grid('pocket',16,16,lambda u,v:f(.64+u*.21,.20+v*.15+(.02*math.sin(u*3.14) if v>.9 else 0))+Vector((0,-.006,0)),m,parent=e,solid=.003)
    tag(e,name,sub,-.13,-.33,i)
def smock(x,tilt,yaw,i,color,name,sub):
    e=place(x,tilt,yaw); m=cloth('c%d'%i,color,360,.5)
    garment(i,e,m,[(0,.218),(.12,.20),(.25,.168),(.34,.150),(.6,.215),(1,.29)],1.0,.11,.01,.055,1.9)
    for s in (-1,1): sleeve(i,e,m,s,.19,.30,.078,.062,.05)
    tag(e,name,sub,.135,-.40,i)
def drop(x,tilt,yaw,i,name,sub):
    e=place(x,tilt,yaw); m=cloth('c%d'%i,'#e8dec8',460,.3,.9,art('drop.png',0),.35)
    w=.44; L=.86; plain=cloth('p%d'%i,'#e8dec8',460,.3,.9)
    tube('bar',[(-.21,0,-.10),(.21,0,-.10)],.014,wood,20,parent=e)
    def front(u,v):
        s=u*2-1; z=-.092-v*L
        d=.022+.022*v*math.sin(s*9+nz(v*2,s,i)*2)+.012*nz(s*6,v*3,i*1.0)*v
        return Vector((s*w/2*(1-.05*math.sin(v*3.14))+.01*nz(v*4,s,2)*v,-d*min(1,.25+v*4),z+.010*math.sin(s*4)*v**2))
    grid('drop',90,120,lambda u,v:front(u,1-v),m,parent=e,solid=.004)
    grid('back',60,40,lambda u,v:Vector(((u-.5)*w*.99,.022+.01*v,-.092-v*.5)),plain,parent=e,solid=.004)
    grid('over',40,12,lambda u,v:Vector(((u-.5)*w,-.018*math.cos(v*3.14),-.092+.016*math.sin(v*3.14))),plain,parent=e,solid=.004)
    for k in range(70):
        u=k/69; p=front(u,1); tube('fr',[p,p+Vector((random.uniform(-.006,.006),0,-.035-random.random()*.012))],.0017,M('fr%d'%k,'#d8ccb0',.9),5,parent=e)
    tag(e,name,sub,-.15,-.36,i)
shirt(-1.22,.02,.18,1,'#8b9a93','Overshirt','Washed sage',.7)
smock(-.61,-.025,-.1,2,'#b25a36','Linen smock','Rust')
drop(.035,.018,.05,3,'Printed cloth','Any picture')
shirt(.67,-.03,-.14,4,'#cbbb9b','Field shirt','Oat linen')
smock(1.28,.03,.16,5,'#2e4256','Studio dress','Ink')
sun((-.55,.55,-.55),2.6,'#fff0dc',6)
area((-2.6,-1.4,1.2),(0,0,.2),1.2,2.6,38,'#fff3e2'); area((2.6,-1.0,.6),(0,0,.2),.25,2.4,20,'#dbe8ff'); area((0,-2.0,2.2),(0,0,.4),3,.5,14,'#ffffff'); world('#b9bec4',.45)
camera((.3,-3.95,.40),(0,0,.29),64,2.2,(0,-.06,.45))
render()
