from common import *
# light: low evening sun from one side, no window and no frame
setup(world=('#c9d8ee','#6a4a3a'),strength=.55,exposure=.05)
sd=(-.9,.18,.4); sun(sd,3.4,3,(1,.82,.6)); area((9,3,11),8,230,(.82,.88,1)); area((-2,8,9),6,110,(1,.9,.8))
col='#9c4124'; br=brass(.17); slot=M('slot','#120b06',.8).m
pv=paint(col,.32,along='y',coat=.35); ph=paint(col,.32,along='x',coat=.35)
if WHAT=='door':
    lib.canvas(1600,1100,1.0,False)
    box(-80,-60,1760,1220,-1,-.3,paint(col,.36,along='y'),r=1,bevel=0)
    for x in (-60,250,1330,1600-20): box(x,-60,120,1220,-.3,0,pv,r=1,bevel=.05)
    for y in (-40,1010): box(-60,y,1760,130,-.29,-.004,ph,r=1,bevel=.05)
    go('door')
if WHAT=='panel':
    lib.canvas(600,600); catcher(-.3)
    for a in ((16,16,568,30,ph),(16,554,568,30,ph),(16,46,30,508,pv),(554,46,30,508,pv)): box(a[0],a[1],a[2],a[3],-.3,0,a[4],r=2,bevel=.12)
    box(62,62,476,476,-.3,-.06,pv,r=2,bevel=.14); go('panel')
if WHAT=='plate':
    lib.canvas(620,220); catcher(-.1)
    box(20,15,580,190,-.1,.16,br,r=26,bevel=.09); box(74,62,472,66,.14,.175,slot,r=10,bevel=.01)
    for x in (48,572): screw(x,110,.16,12,br,slot)
    go('plate')
if WHAT=='flap':
    lib.canvas(480,96); catcher(-.2)
    box(12,8,456,74,.0,.07,br,r=10,bevel=.028); tube([P(20,10,.05),P(460,10,.05)],.07,br); tube([P(120,68,.09),P(360,68,.09)],.045,br); go('flap')
if WHAT=='card':
    lib.canvas(480,640,1.0,False)
    box(-30,-30,540,700,-.1,0,paper('#f8f2e2',.75,.8),r=1,bevel=0); sc.view_settings.exposure=.75; go("card")
