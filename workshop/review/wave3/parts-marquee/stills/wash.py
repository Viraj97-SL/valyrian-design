from lib import *
random.seed(4)
# sunlit limewashed wall
wall=M('plaster','#cfc3ae',.93)
co=wall.coords(); wall.l(wall.ramp(wall.noise(co,1.6,8,.65),[(.3,'#c3b59e'),(.7,'#d8cdb9')]),wall.b.inputs['Base Color'])
n1=wall.bump(wall.noise(co,9,8,.7),.5,.02); wall.bump(wall.noise(co,70,4,.6),.45,.004,n1)
obj('wall',[(-6,.32,-4),(6,.32,-4),(6,.32,4),(-6,.32,4)],[(0,1,2,3)],wall,smooth=False)
tw=M('twine','#a58a62',.9); tw.l(tw.ramp(tw.noise(tw.coords(),120,4),[(.35,'#7c6342'),(.68,'#bda378')]),tw.b.inputs['Base Color'])
def lz(x): return .66+.16*(x/1.75)**2-.0
def line(x): return Vector((x,0,lz(x)))
for k in range(3):
    pts=[]
    for i in range(900):
        x=-2.2+4.4*i/899; a=x*75+k*2.094; pts.append((x,.0048*math.cos(a),lz(x)+.0048*math.sin(a)))
    tube('tw%d'%k,pts,.0052,tw,8)
wood=M('pegwood','#b98d5a',.55); co=wood.coords((60,60,4)); wood.l(wood.ramp(wood.noise(co,1,6,.6,1.2),[(.35,'#9a6f42'),(.65,'#d2ac77')]),wood.b.inputs['Base Color'])
steel=M('steel','#b9b9b6',.28,1)
def peg(x,tilt):
    e=empty(line(x),(0,tilt,0))
    for s in (-1,1):
        prof=[(.004,-.075),(.020,-.075),(.024,-.02),(.017,.0),(.024,.018),(.022,.07),(.012,.082),(.004,.05),(.009,0),(.004,-.02)]
        V=[(s*a,y,z) for y in (-.03,-.008) for a,z in prof]; n=len(prof)
        F=[tuple(range(n)),tuple(range(n,2*n))[::-1]]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
        obj('leg',V,F,wood,bevel=.0028,parent=e,sharp=35)
    for d in (-.008,0,.008):
        tube('coil',[(.0145*math.cos(q),-.034+.0,d*0+.0145*math.sin(q)+d*.0) for q in [2*math.pi*i/40 for i in range(41)]],.0022,steel,8,parent=e)
    tube('arm',[(-.0145,-.033,0),(-.02,-.033,-.035)],.0022,steel,8,parent=e); tube('arm2',[(.0145,-.033,0),(.02,-.033,-.035)],.0022,steel,8,parent=e)
INK=(34,30,28)
def proof(i,title,sub,col,art):
    w,h=1000,1300; im=Image.new('RGB',(w,h),(240,234,220)); d=ImageDraw.Draw(im)
    box=(80,80,920,900); d.rectangle(box,fill=col)
    a=Image.new('RGB',(840,820),col); ad=ImageDraw.Draw(a); art(ad); im.paste(a,(80,80))
    text_c(d,500,1010,title,font('fraunces',104,600),INK,860)
    text_c(d,500,1120,sub,font('instrumentsans',60,500),(66,58,52),820)
    for k in range(7): d.rectangle((300+k*60,1225,352+k*60,1247),fill=[(30,30,30),(190,60,40),(225,165,50),(60,110,90),(50,80,140),(150,150,145),(240,234,220)][k])
    for cx,cy in ((40,40),(960,40),(40,1260),(960,1260)):
        d.line((cx-24,cy,cx+24,cy),fill=INK,width=3); d.line((cx,cy-24,cx,cy+24),fill=INK,width=3); d.ellipse((cx-12,cy-12,cx+12,cy+12),outline=INK,width=3)
    p=f'proof{i}.png'; im.save(p); return p
def a1(d):
    d.ellipse((230,150,610,530),fill=(236,180,78))
    for k in range(9): d.polygon([(0,520+k*40),(280,470+k*44),(560,560+k*34),(840,500+k*40),(840,820),(0,820)],fill=(26+k*6,58+k*8,82+k*7))
def a2(d):
    for k in range(9): d.arc((420-60-k*48,620-60-k*48,420+60+k*48,620+60+k*48),180,360,fill=(238,228,206),width=26)
def a3(d):
    for y in range(9):
        for x in range(9):
            r=6+38*(1-math.hypot(x-4,y-4)/6); d.ellipse((60+x*90-r,60+y*88-r,60+x*90+r,60+y*88+r),fill=(34,36,52))
def a4(d):
    for k in range(7): d.rectangle((k*120,0,k*120+60,820),fill=(214,88,52))
    d.ellipse((220,200,620,600),fill=(240,234,220))
items=[('Autumn Fair','Posters, two colours',(34,62,86),a1),('Night Market','Every second Friday',(178,70,46),a2),('Halftone','Studio study no. 7',(226,178,82),a3),('Stripe & Sun','Risograph on cotton rag',(62,104,86),a4),('Open Studio','Sample proof',(34,62,86),a1)]
for i,(x,tilt) in enumerate(zip([-1.12,-.56,.01,.585,1.15],[.035,-.06,.025,.075,-.03])):
    w,h=.47,.611; top=line(x); e=empty((x,0,top.z-.035),(0,tilt,random.uniform(-.14,.14)))
    mp=paper('p%d'%i,proof(i,*items[i])); sx=random.choice([-1,1]); curl=random.uniform(.05,.1)
    grid('sheet',50,64,lambda u,v:Vector(((u-.5)*w, -.012 - curl*(1-v)**1.6*(.5+sx*(u-.5)*1.3) + .012*math.sin(u*3.1+i)*(1-v) -.004*math.cos((u-.5)*6.28*1)*(v**6), (v-1)*h)),mp,parent=e,solid=.0016)
    for px in (-.17,.17):
        pe=empty(); 
        peg(x+px*math.cos(tilt), tilt+random.uniform(-.09,.09))
sun((-.45,.62,-.62),4.3,'#ffd9a6',.8)
area((1.8,-2.2,.3),(0,0,.2),2,2,18,'#c8dcff'); world('#8fa4c0',.55)

# leaves outside the frame throw a soft dapple across the wall
leaf=M('leaf','#33421f',.6)
SD=Vector((-.45,.62,-.62)).normalized()
for cl in range(34):
    cx=random.gauss(.75,.42); cz=random.gauss(.92,.2)
    for k in range(60):
        hit=Vector((cx+random.gauss(0,.11),.32,cz+random.gauss(0,.09)))
        p=hit-SD*5.2; a=random.uniform(0,6.28); r=random.uniform(.03,.055)
        pts=[(p.x+math.cos(a)*r*math.cos(q)-math.sin(a)*r*.45*math.sin(q), p.y+random.uniform(-.01,.01), p.z+math.sin(a)*r*math.cos(q)+math.cos(a)*r*.45*math.sin(q)) for q in [i*.7854 for i in range(8)]]
        o=obj('lf',pts,[tuple(range(8))],leaf,smooth=False); o.visible_camera=False
camera((.30,-3.55,.22),(0,0,.355),62,2.4,(0,0,.34))
render()
