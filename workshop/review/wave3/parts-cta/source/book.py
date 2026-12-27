import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
setup(world=('#dfe4ea','#7a5c42'),strength=.42,exposure=.12)
sd=(-.55,.6,.62); sun(sd,4.0,1.4,(1,.9,.76)); area((8,-5,9),7,260,(.8,.87,1))
window_gobo(sd,height=9,cx=1230,cy=60,w=2500,h=1700,bars=(2,2),bar=52,rot=.5)
# table
oak=wood('#5b3c24','#73502f','#8a633c',rough=.45,scale=.7)
for k in range(5):
    box(-120,-40+k*200,1700,197,-1.0,-.62,oak,r=3,bevel=.03)
# book: cover, page blocks, ribbon
cover=leather('#5a2a1c',.42)
box(90,70,1260,770,-.62,-.4,cover,r=18,bevel=.09)
pg=paper('#faf5e8'); edge=paper('#e9dfc6')
L,R,T,B,G=118,1322,92,816,720
def height(u):  # u: 0 at gutter, 1 at fore edge
    return -.4+.50*(1-math.exp(-u*9))*(1-.16*u)+.02
for side in (-1,1):
    X=lambda u: G+side*u*(R-G)
    grid(lambda a,b: P(X(a), T+b*(B-T), height(a)), 90,4,pg)
    for edgey in (T,B):
        grid(lambda a,b: P(X(a),edgey, -.4+b*(height(a)+.4)), 90,1,edge)
    grid(lambda a,b: P(X(1),T+b*(B-T), -.4+a*(height(1)+.4)), 1,4,edge)
    dk=M('leaf','#b8aa8a',.9).m
    for k in range(1,8):
        z=-.4+k/8*(height(1)+.4)
        for yy in (T-.6,B+.6): tube([P(X(i/40),yy,-.4+k/8*(height(i/40)+.4)) for i in range(41)],.0032,dk,res=2)
        tube([P(X(1)+side*.6,T,z),P(X(1)+side*.6,B,z)],.0032,dk,res=2)
# ribbon
rib=M('silk','#8e2f22',.38,Sheen_Weight=.6).m
grid(lambda a,b: P(G+4+b*20+14*math.sin(a*3.0), T-6+a*(B-T+72), .10*(a<.93)+(-.3 if a>.95 else 0)+.035*math.sin(a*9)+.01),2,80,rib)
# fountain pen on the right page, lower right
lac=M('lac','#14100e',.12,Coat_Weight=.6).m; br=brass(.2)
def pen(a,b):
    a,b=Vector(a),Vector(b); d=b-a
    def seg(t0,t1,r0,r1,m): tube([a+d*(t0+(t1-t0)*i/12) for i in range(13)],1.0,m,res=10,radii=[r0+(r1-r0)*i/12 for i in range(13)])
    seg(0,.04,.06,.13,lac); seg(.04,.60,.14,.145,lac); seg(.60,.615,.155,.155,br); seg(.615,.79,.125,.11,lac); seg(.79,.805,.12,.12,br); seg(.805,.875,.105,.075,lac)
    seg(.875,.94,.07,.045,br); seg(.94,1.0,.045,.004,br)
pen(P(1366,540,.02),P(1236,856,-.05))
render(sys.argv[sys.argv.index('--out')+1])
