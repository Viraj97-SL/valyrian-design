from common import *
# light: open shade. A big soft sky, no sun, so nothing hard crosses the words
setup(world=('#dce8f4','#8b8074'),strength=.85,exposure=.28)
if WHAT=='wall': sc.view_settings.exposure=.85
if WHAT=='sign': sc.view_settings.exposure=.7
area((-8,6,11),10,520,(.9,.94,1)); area((9,1,9),6,130,(1,.93,.84))
br=brass(.2); slot=M('slot','#2a1c0c',.6,1).m
def chain(a,b):
    a,b=Vector(a),Vector(b); n=int((b-a).length/.11); d=(b-a).normalized(); s=d.cross(Vector((0,0,1))).normalized()
    for i in range(n+1):
        c=a+(b-a)*i/n; side=s if i%2 else Vector((0,0,1))
        tube([c+d*math.cos(k/16*2*math.pi)*.085+side*math.sin(k/16*2*math.pi)*.045 for k in range(16)],.019,br,True,res=4)
if WHAT=='wall':
    lib.canvas(1600,1100,1.0,False)
    w=plaster('#e6dece'); box(-80,-60,1760,1220,-.5,0,w,r=1,bevel=0); go('wall')
if WHAT=='sign':
    lib.canvas(380,300); 
    enamel=M('enamel','#f6efdc',.18,Coat_Weight=.8).m
    chain(P(190,18,.06),P(70,108,.1)); chain(P(190,18,.06),P(310,108,.1))
    disc(190,18,9,.02,.1,br,.04)
    box(14,94,352,194,-.04,.08,br,r=24,bevel=.035); box(24,104,332,174,.06,.11,enamel,r=17,bevel=.02)
    for x in (70,310): disc(x,112,8,.11,.14,br,.02)
    go('sign')
if WHAT in ('door-lit','door-dark'):
    lit=WHAT=='door-lit'
    lib.canvas(700,960,1.0); catcher(-1.0)
    pt=paint('#7d9ab0',.34,along='y'); ph=paint('#7d9ab0',.34,along='x')
    DX,DW=40,540
    box(DX,30,44,890,-1.0,.16,pt,r=3,bevel=.06); box(DX+DW-44,30,44,890,-1.0,.16,pt,r=3,bevel=.06); box(DX+44,30,DW-88,44,-1.0,.155,ph,r=3,bevel=.06)
    x0,x1=DX+44,DX+DW-44
    box(x0,80,70,840,-.8,-.14,pt,r=3,bevel=.035); box(x1-70,80,70,840,-.8,-.14,pt,r=3,bevel=.035)
    box(x0+70,80,x1-x0-140,74,-.8,-.142,ph,r=3,bevel=.035); box(x0+70,650,x1-x0-140,100,-.8,-.142,ph,r=3,bevel=.035); box(x0+70,750,x1-x0-140,170,-.8,-.36,pt,r=3,bevel=.03)
    gx0,gx1,gy0,gy1=x0+70,x1-70,154,650
    for x,y,w,h,m in ((gx0,gy0,gx1-gx0,13,ph),(gx0,gy1-13,gx1-gx0,13,ph),(gx0,gy0+13,13,gy1-gy0-26,pt),(gx1-13,gy0+13,13,gy1-gy0-26,pt)): box(x,y,w,h,-.4,-.2,m,r=2,bevel=.06)
    box(x0+100,780,x1-x0-200,116,-.5,-.26,pt,r=3,bevel=.09)
    box(x1-57,500,42,190,-.14,-.09,br,r=8,bevel=.02)
    tube([P(x1-36,540,-.1),P(x1-36,546,.22),P(x1-36,570,.3),P(x1-36,630,.3),P(x1-36,654,.22),P(x1-36,660,-.1)],.085,br,res=8)
    screw(x1-36,516,-.09,7,br,slot); screw(x1-36,678,-.09,7,br,slot)
    disc((gx0+gx1)/2,188,14,-.3,-.19,br,.04); tube([P((gx0+gx1)/2,188,-.2),P((gx0+gx1)/2,188,-.04),P((gx0+gx1)/2,197,.02)],.04,br)
    # inside the shop
    back=plaster('#4a3a2c' if lit else '#1d1a18'); box(gx0-6,gy0-6,gx1-gx0+12,gy1-gy0+12,-.99,-.96,back,r=1,bevel=0)
    sh=wood('#4a2f1a','#6a4626','#80582f')
    jar=[M('j',c,.16,Coat_Weight=.5).m for c in ('#9a7a50','#6d4a38','#b3a995','#56605b','#8a6248')]
    for y in (300,450,590):
        box(gx0,y,gx1-gx0,13,-.97,-.62,sh,r=2)
        x=gx0+30
        while x<gx1-30:
            rad=random.uniform(11,24); ht=random.uniform(30,100); c=P(x,y,-.8); m=random.choice(jar)
            prof=random.choice([[(0,.8),(.05,1),(.55,1),(.75,.4),(1,.36)],[(0,.7),(.3,1.1),(.7,.95),(.86,.5),(1,.62)],[(0,.9),(.04,1),(.82,1),(.84,1.05),(1,1.02)]])
            tube([c+Vector((0,ht/100*t,0)) for t,_ in prof],rad/130,m,res=12,radii=[v*1.3 for _,v in prof]); x+=rad*2+random.uniform(14,60)
    c=P(gx0+78,222,-.6)
    tube([c+Vector((0,t,0)) for t in (0,.12,.3,.4,.46)],.5,br,res=20,radii=[1,.92,.62,.3,.12]); tube([c+Vector((0,.44,0)),c+Vector((0,.8,0))],.018,slot)
    lm=M('lamp','#ffdcae' if lit else '#8d857a',.4)
    if lit:
        lm.b.inputs['Emission Color'].default_value=(1,.62,.28,1); lm.b.inputs['Emission Strength'].default_value=9
        area(P(gx0+90,250,-.35),.6,26,(1,.7,.4),target=P(gx0+170,520,-1)); area(P((gx0+gx1)/2,170,-.4),2.4,22,(1,.74,.46),target=P((gx0+gx1)/2,520,-1))
    sphere(c+Vector((0,-.04,0)),.15,lm.m)
    # clear glass with a faint reflection of the street
    g=bpy.data.materials.new('glass'); g.use_nodes=True; t=g.node_tree; t.nodes.clear(); o=t.nodes.new('ShaderNodeOutputMaterial'); mx=t.nodes.new('ShaderNodeMixShader'); tr=t.nodes.new('ShaderNodeBsdfTransparent'); gl=t.nodes.new('ShaderNodeEmission')
    gm=t.nodes.new('ShaderNodeNewGeometry'); mp=t.nodes.new('ShaderNodeMapping'); t.links.new(gm.outputs['Position'],mp.inputs[0]); mp.inputs['Rotation'].default_value=(0,0,-.95); mp.inputs['Scale'].default_value=(.75,.04,0)
    nz=t.nodes.new('ShaderNodeTexNoise'); t.links.new(mp.outputs[0],nz.inputs['Vector']); nz.inputs['Scale'].default_value=1; nz.inputs['Detail'].default_value=3
    mr=t.nodes.new('ShaderNodeMapRange'); t.links.new(nz.outputs[0],mr.inputs[0]); mr.inputs[1].default_value=.44; mr.inputs[2].default_value=.75; mr.inputs[3].default_value=.02; mr.inputs[4].default_value=.2
    gl.inputs[0].default_value=(*lin('#dceaf5'),1); gl.inputs[1].default_value=.8
    t.links.new(mr.outputs[0],mx.inputs[0]); t.links.new(tr.outputs[0],mx.inputs[1]); t.links.new(gl.outputs[0],mx.inputs[2]); t.links.new(mx.outputs[0],o.inputs[0])
    pane=box(gx0,gy0,gx1-gx0,gy1-gy0,-.32,-.31,g,r=1,bevel=0); pane.visible_shadow=False
    stone=plaster('#b9b0a1',.7); box(4,892,690,60,-.6,.8,stone,r=2,bevel=.06)
    terra=plaster('#b4673f',.8); c=P(628,894,.3)
    tube([c+Vector((0,t,0)) for t in (0,.05,1.0,1.01,1.18,1.19)],1.0,terra,res=16,radii=[.36,.38,.54,.61,.61,.5])
    leaf=M('olive','#77866a',.5).m; stem=M('stem','#5a4a36',.8).m
    def leafat(p,a):
        n=8; L=random.uniform(.18,.3); d=Vector((math.cos(a),math.sin(a),random.uniform(-.3,.3))).normalized()
        tube([p+d*L*i/n for i in range(n+1)],.045,leaf,res=3,radii=[max(.05,math.sin(math.pi*i/n)) for i in range(n+1)])
    for b in range(9):
        base=c+Vector((0,1.15,0)); tip=base+Vector((random.uniform(-.55,.4),random.uniform(.8,2.3),random.uniform(-.2,.4)))
        pts=[base.lerp(tip,i/10)+Vector((math.sin(i*.4+b)*.07,0,0)) for i in range(11)]; tube(pts,.02,stem,res=3)
        for i in range(3,11):
            for k in range(3): leafat(pts[i],random.uniform(0,6.28))
    go(WHAT)
if WHAT=='btn':
    lib.canvas(360,96); catcher(-.02)
    e=M('e','#27384a',.16,Coat_Weight=.8).m
    box(8,8,344,78,0,.12,br,r=18,bevel=.035); box(16,16,328,62,.08,.17,e,r=12,bevel=.035)
    go('btn')
