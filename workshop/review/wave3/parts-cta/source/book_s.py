from common import *
# light: one warm reading lamp close on the upper left, a dim cool room
setup(world=('#9fb0c8','#4a3626'),strength=.34,exposure=.05)
if WHAT.startswith('page'): sc.view_settings.exposure=.62
if WHAT in ('pen','ribbon'): sc.view_settings.exposure=.35
area((-7,5,7),2.6,620,(1,.8,.56),target=(-1,1,0)); area((8,-2,10),9,170,(.8,.86,1))
cover=leather('#4e2318',.42); pg=paper('#f6eedc'); edge=paper('#e3d8bd'); br=brass(.22)
def page(side):
    # side -1 left page (gutter at its right), +1 right page (gutter at its left)
    W_,H_=760,940
    lib.canvas(W_,H_,1.0); catcher(-.66)
    g=W_ if side<0 else 0; far=44 if side<0 else W_-44
    box(14 if side<0 else -60,16,W_+46,H_-32,-.64,-.42,cover,r=22,bevel=.09)
    def height(u): return -.40+.62*(1-math.exp(-u*7.5))*(1-.22*u)
    X=lambda u: g+(far-g)*u
    T,B=42,H_-42
    grid(lambda a,b: P(X(a),T+b*(B-T),height(a)),120,6,pg)
    for yy in (T,B): grid(lambda a,b: P(X(a),yy,-.42+b*(height(a)+.42)),120,1,edge)
    grid(lambda a,b: P(X(1),T+b*(B-T),-.42+a*(height(1)+.42)),1,6,edge)
    dk=M('leaf','#b4a37e',.9).m
    for k in range(1,9):
        for yy in (T-1,B+1): tube([P(X(i/50),yy,-.42+k/9*(height(i/50)+.42)) for i in range(51)],.0035,dk,res=2)
        tube([P(far+side*1,T,-.42+k/9*(height(1)+.42)),P(far+side*1,B,-.42+k/9*(height(1)+.42))],.0035,dk,res=2)
if WHAT=='page-l': page(-1); go('page-l')
if WHAT=='page-r': page(1); go('page-r')
if WHAT=='ribbon':
    lib.canvas(90,940); catcher(-.05)
    rib=M('satin','#9c2a20',.27,Sheen_Weight=.8,Coat_Weight=.35).m
    def f(a,b):
        cx=45+9*math.sin(b*4.2); half=15
        a2=a*2-1
        return P(cx+a2*half, 6+b*890 - (28*(1-abs(a2)) if b>.999 else 0), .14+.07*(1-a2*a2)+.03*math.sin(b*11+a2))
    o=grid(f,12,120,rib); md=o.modifiers.new('s','SOLIDIFY'); md.thickness=.045
    for x in (-13,-6,0,6,13): tube([f((x/15+1)/2,i/90)+Vector((0,0,.008)) for i in range(91)],.006,rib,res=2)
    go('ribbon')
if WHAT=='pen':
    lib.canvas(200,460); catcher(-.2)
    lac=M('lac','#15100d',.1,Coat_Weight=.7).m
    a,b=P(150,30,.02),P(56,430,-.04); d=b-a
    def seg(t0,t1,r0,r1,m): tube([a+d*(t0+(t1-t0)*i/12) for i in range(13)],1.0,m,res=12,radii=[r0+(r1-r0)*i/12 for i in range(13)])
    seg(0,.04,.06,.14,lac); seg(.04,.60,.15,.155,lac); seg(.60,.618,.165,.165,br); seg(.618,.79,.135,.12,lac); seg(.79,.807,.13,.13,br); seg(.807,.875,.112,.08,lac); seg(.875,.94,.075,.048,br); seg(.94,1.0,.048,.004,br)
    go('pen')
if WHAT=='table':
    lib.canvas(1600,1100,1.0,False)
    oak=wood('#2f1c0f','#47301c','#62452a',rough=.36,scale=.7,coat=.25)
    for k in range(7): box(-120,-70+k*190,1840,187,-.6,0,oak,r=3,bevel=.025)
    go('table')
