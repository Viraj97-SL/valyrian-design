# Stage 1 mock-ups only: python scenes.py <scene> <desk|phone>. SPP sets samples.
import bpy,bmesh,math,sys,os,random
import numpy as np
from mathutils import Vector
from PIL import Image,ImageDraw,ImageOps,ImageFilter
HERE=os.path.dirname(os.path.abspath(__file__)); R=os.path.join(HERE,'../../../../')+'plugins/valyrian-design/skills/design-templates/assets/sites/'
OUT=os.environ.get('OUT','/tmp/galleries'); os.makedirs(OUT,exist_ok=True); random.seed(7)
P={'dawn':'small-hotel/images/dawn','late':'small-hotel/images/late','lamp':'small-hotel/images/lamp','sill':'small-hotel/images/sill','wall':'small-hotel/images/wall','bath':'small-hotel/images/bath','table':'small-hotel/images/table','midday':'small-hotel/images/midday',
'fire':'restaurant-table/images/fire','laid':'restaurant-table/images/laid','eaten':'restaurant-table/images/eaten','bells':'strength-studio/images/bells','rope':'strength-studio/images/chalk','bar':'strength-studio/images/hero','chair':'furniture-shop/images/product-ash-oat','room':'restaurant-table/images/room'}
def pic(n): return Image.open(R+P[n]+'.webp').convert('RGB')
scene,shot=sys.argv[1],sys.argv[2]; PR=float(sys.argv[3]) if len(sys.argv)>3 else 1.0; TAG=sys.argv[4] if len(sys.argv)>4 else ''; PH=shot=='phone'; W,H=(780,1688) if PH else (1440,900)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
sc.render.engine='CYCLES'; c=sc.cycles; c.samples=int(os.environ.get('SPP','48')); c.use_adaptive_sampling=True; c.adaptive_threshold=.02; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=6; c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=4
sc.render.resolution_x=W; sc.render.resolution_y=H
sc.view_settings.view_transform='Standard'
def lin(h):
    return tuple(((int(h[i:i+2],16)/255)/12.92 if int(h[i:i+2],16)/255<=.04045 else (((int(h[i:i+2],16)/255)+.055)/1.055)**2.4) for i in (0,2,4))
def img(name,pil):
    p=f'{OUT}/tex_{scene}_{shot}_{name}.png'; pil.save(p); return bpy.data.images.load(p)
def mat(name,col=(.5,.5,.5),rough=.5,metal=0,tex=None,emit=0,sheen=0,bump=None,bscale=1,bstr=.3,bdist=.01,coat=0,trans=0,ior=1.45,alpha=1,noise=None):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; b=t.nodes['Principled BSDF']; l=t.links.new
    def I(k,v): b.inputs[k].default_value=v
    I('Base Color',(*col,1)); I('Roughness',rough); I('Metallic',metal); I('Coat Weight',coat); I('Transmission Weight',trans); I('IOR',ior); I('Alpha',alpha)
    if sheen: I('Sheen Weight',sheen); I('Sheen Roughness',.5)
    tc=t.nodes.new('ShaderNodeTexCoord')
    def nz(scale,stretch=(1,1,1),d=6):
        mp=t.nodes.new('ShaderNodeMapping'); l(tc.outputs['Object'],mp.inputs[0]); mp.inputs['Scale'].default_value=stretch
        n=t.nodes.new('ShaderNodeTexNoise'); l(mp.outputs[0],n.inputs['Vector']); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=d; n.inputs['Roughness'].default_value=.62; return n.outputs[0]
    if noise:
        a,bb,scale,stretch=noise; r=t.nodes.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.36; e[1].position=.66; e[0].color=(*a,1); e[1].color=(*bb,1); l(nz(scale,stretch),r.inputs[0]); l(r.outputs[0],b.inputs['Base Color'])
    if tex:
        x=t.nodes.new('ShaderNodeTexImage'); x.image=tex; x.extension='EXTEND'; l(x.outputs[0],b.inputs['Base Color'])
        if emit: l(x.outputs[0],b.inputs['Emission Color']); I('Base Color',(0,0,0,1))
    elif emit: I('Emission Color',(*col,1))
    if emit: I('Emission Strength',emit)
    if bump=='noise':
        n=nz(bscale); bm=t.nodes.new('ShaderNodeBump'); l(n,bm.inputs['Height']); bm.inputs['Strength'].default_value=bstr; bm.inputs['Distance'].default_value=bdist; l(bm.outputs[0],b.inputs['Normal'])
    if bump=='weave':
        outs=[]
        for d in ('X','Y'):
            w=t.nodes.new('ShaderNodeTexWave'); w.bands_direction=d; w.inputs['Scale'].default_value=bscale; w.inputs['Distortion'].default_value=2.5; w.inputs['Detail Scale'].default_value=2; l(tc.outputs['Object'],w.inputs['Vector']); outs.append(w.outputs['Fac'])
        ad=t.nodes.new('ShaderNodeMath'); ad.operation='MULTIPLY'; l(outs[0],ad.inputs[0]); l(outs[1],ad.inputs[1]); bm=t.nodes.new('ShaderNodeBump'); l(ad.outputs[0],bm.inputs['Height']); bm.inputs['Strength'].default_value=bstr; bm.inputs['Distance'].default_value=bdist; l(bm.outputs[0],b.inputs['Normal'])
    return m
def link(o):
    sc.collection.objects.link(o); return o
def mesh(name,verts,faces,m,uvs=None,smooth=False):
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.update()
    if uvs:
        u=me.uv_layers.new()
        for p in me.polygons:
            for li in p.loop_indices: u.data[li].uv=uvs[me.loops[li].vertex_index]
    for p in me.polygons: p.use_smooth=smooth
    o=bpy.data.objects.new(name,me); me.materials.append(m); return link(o)
def box(size,loc,m,bev=.02,rot=(0,0,0)):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=size,verts=bm.verts); me=bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new('b',me); me.materials.append(m); link(o); o.location=loc; o.rotation_euler=rot
    if bev:
        md=o.modifiers.new('bev','BEVEL'); md.width=min(bev,min(size)*.45); md.segments=3
        for p in me.polygons: p.use_smooth=True
        md.harden_normals=True
    return o
def card(w,h,loc,m,rot=(0,0,0),crop=(0,0,1,1)):
    u0,v0,u1,v1=crop
    o=mesh('c',[(-w/2,-h/2,0),(w/2,-h/2,0),(w/2,h/2,0),(-w/2,h/2,0)],[(0,1,2,3)],m,[(u0,v0),(u1,v0),(u1,v1),(u0,v1)]); o.location=loc; o.rotation_euler=rot; return o
def cyl(r,h,loc,m,rot=(0,0,0),seg=96,bev=.01,r2=None):
    bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r,radius2=r if r2 is None else r2,depth=h); me=bpy.data.meshes.new('y'); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth=True
    me.set_sharp_from_angle(angle=math.radians(35))
    o=bpy.data.objects.new('y',me); me.materials.append(m); link(o); o.location=loc; o.rotation_euler=rot
    if bev: md=o.modifiers.new('bev','BEVEL'); md.width=bev; md.segments=3; md.limit_method='ANGLE'
    return o
def lathe(prof,m,loc,seg=128,ang=35):
    V=[(r*math.cos(2*math.pi*j/seg),r*math.sin(2*math.pi*j/seg),z) for r,z in prof for j in range(seg)]
    F=[(i*seg+j,i*seg+(j+1)%seg,(i+1)*seg+(j+1)%seg,(i+1)*seg+j) for i in range(len(prof)-1) for j in range(seg)]
    o=mesh('l',V,F,m,smooth=True); o.data.set_sharp_from_angle(angle=math.radians(ang)); o.location=loc; return o
def area(loc,target,sx,sy,power,col=(1,1,1),cam=False):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=power; l.color=col; o=link(bpy.data.objects.new('a',l)); o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=cam; return o
def sun(dirv,strength,col,angle):
    l=bpy.data.lights.new('s','SUN'); l.energy=strength; l.color=col; l.angle=math.radians(angle); o=link(bpy.data.objects.new('s',l)); o.rotation_euler=Vector(dirv).to_track_quat('-Z','Y').to_euler(); return o
def world(col,s):
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(*col,1); b.inputs[1].default_value=s
def camera(loc,look,lens,fstop=None,focus=None,shift=(0,0)):
    cam=bpy.data.cameras.new('c'); o=link(bpy.data.objects.new('c',cam)); sc.camera=o; cam.sensor_width=36; cam.sensor_fit='AUTO'; cam.lens=lens; cam.shift_x,cam.shift_y=shift
    o.location=loc; o.rotation_euler=(Vector(look)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    if fstop: cam.dof.use_dof=True; cam.dof.aperture_fstop=fstop; cam.dof.focus_distance=(Vector(focus or look)-Vector(loc)).length
def wood(name,a,b,rough=.42,scale=3,stretch=(.12,1.6,1.6)):
    return mat(name,noise=(lin(a),lin(b),scale*2,stretch),rough=rough,bump='noise',bscale=scale*14,bstr=.18,bdist=.01)

# ------------------------------------------------------------ 1 light table
CAP={'dawn':'Room three, dawn','laid':'Table, laid','wall':'North shutters','bells':'Bells in a row','fire':'Embers','chair':'Ash chair'}
def table():
    world(lin('232a31'),.6)
    bench=mat('bench',noise=(lin('2b2e31'),lin('3a3d40'),3,(1,1,1)),rough=.55,bump='noise',bscale=40,bstr=.25)
    box((40,40,.4),(0,0,-.62),bench,.02)
    alu=mat('alu',lin('b9bec3'),.34,1,bump='noise',bscale=60,bstr=.08)
    tw,th=(8.6,16.4) if PH else (14.6,9.4)
    box((tw,th,.6),(0,0,-.32),alu,.16)
    box((tw-.9,th-.9,.04),(0,0,-.012),mat('opal',(.86,.9,.93),.25,emit=.7),.01)
    def film(n,x,y,w,ang,z=.022):
        im=pic(n); h=w*im.height/im.width; im.thumbnail((1100,1100))
        a=math.radians(ang)
        base=mat('rebate',lin('0b0a09'),.16)
        card(w+.24,h+.44,(x,y,z),base,(0,0,a))
        card(w,h,(x,y,z+.004),mat('f'+n,tex=img(n,im),emit=.93,rough=.14),(0,0,a))
        t=card(min(w*.62,2.6),.24,(x+math.sin(a)*(h/2+.11),y-math.cos(a)*(h/2+.11),z+.006),mat('t'+n,tex=img('t'+n,label(CAP[n],(520,48),hand=True)),emit=.8,rough=.4),(0,0,a))
        return (x,y,w,h,a,n)
    if PH:
        film('dawn',-.5,4.7,5.6,-3); hero=film('laid',.3,.2,6.0,2,.04); film('wall',-1.7,-4.6,3.1,-5); film('bells',1.9,-3.6,3.2,5,.06)
        lx,ly,lr=1.8,-.9,1.55
    else:
        film('dawn',-4.3,1.9,4.3,-3); film('fire',-4.2,-2.0,4.2,4); hero=film('laid',.45,.15,5.2,1.5,.04); film('wall',5.0,.4,2.9,-4); film('chair',3.4,-2.75,2.4,6,.07)
        lx,ly,lr=1.75,-.75,1.45
    x,y,w,h,a,n=hero
    # what the glass shows: the same transparency, enlarged about the loupe's centre
    mag=2.3; u=((lx-x)*math.cos(a)+(ly-y)*math.sin(a))/w+.5; v=(-(lx-x)*math.sin(a)+(ly-y)*math.cos(a))/h+.5
    S=600; src=pic(n); sw,sh=src.size; r=lr/mag
    crop=src.transform((S,S),Image.AFFINE,(2*r/w*sw/S,0,(u-r/w)*sw,0,2*r/h*sh/S,((1-v)-r/h)*sh),resample=Image.BICUBIC)
    yy,xx=np.mgrid[0:S,0:S]; d=np.hypot(xx-S/2,yy-S/2)/(S/2); arr=np.asarray(crop).astype(float)*np.clip(1.06-.55*np.clip(d-.62,0,1)**1.3*2,0,1)[...,None]
    crop=Image.fromarray(np.clip(arr,0,255).astype(np.uint8))
    seg=128; V=[(0,0,0)]+[(lr*math.cos(2*math.pi*j/seg),lr*math.sin(2*math.pi*j/seg),0) for j in range(seg)]
    o=mesh('lens',V,[(0,1+j,1+(j+1)%seg) for j in range(seg)],mat('mag',tex=img('mag',crop),emit=.97,rough=.04),[(.5+p[0]/lr/2,.5+p[1]/lr/2) for p in V]); o.location=(lx,ly,.62)
    black=mat('anod',lin('101113'),.3,.85,bump='noise',bscale=90,bstr=.06)
    chrome=mat('chrome',lin('d9dde0'),.14,1)
    lathe([(lr+.34,.06),(lr+.36,.12),(lr+.2,.18),(lr+.17,.95),(lr+.22,1.0),(lr+.2,1.12),(lr+.06,1.14),(lr,1.05),(lr,.63)],black,(lx,ly,0))
    lathe([(lr+.215,.2),(lr+.25,.23),(lr+.25,.33),(lr+.215,.36)],chrome,(lx,ly,0))
    for i in range(110):
        q=2*math.pi*i/110; box((.03,.045,.42),(lx+(lr+.19)*math.cos(q),ly+(lr+.19)*math.sin(q),.68),black,.008,(0,0,q))
    lathe([(lr+.34,.03),(lr+.37,.07),(lr+.33,.1),(lr-.02,.1),(lr-.02,.62)],mat('skirt',(.9,.92,.94),.08,trans=.92,ior=1.05,alpha=.35),(lx,ly,0))
    area((-6,3,6),(0,0,0),3,8,420,(.8,.88,1)); area((7,-2,3),(0,0,0),.6,7,260,(1,.82,.6)); area((2,6,5),(0,0,0),5,2,200)
    camera((0,-4.2,26) if PH else (0,-7.2,19.5),(0,-.2 if PH else -.25,0),56 if PH else 52,fstop=.28,focus=(lx,ly,.7))

# ------------------------------------------------------------ 2 slide drawer at a window
def grain(name,seed,base,dark,rings=15):
    # sawn oak seen along the board: growth lines that wander, short open pores, a little figure
    g=np.random.default_rng(seed); W_,H_=2048,512
    def smooth(sw,sh,amp): return (np.asarray(Image.fromarray((g.random((sh,sw))*255).astype(np.uint8)).resize((W_,H_),Image.BICUBIC)).astype(float)/255-.5)*amp
    y=np.linspace(0,1,H_)[:,None]+smooth(5,6,.14)+smooth(14,20,.03)+smooth(60,70,.006)
    t=(y*rings+smooth(3,30,2.4))%1
    late=np.clip(1-((t-.82)/.13)**2,0,1)**1.5
    pores=np.clip((smooth(520,300,1)+.5-.60)*6,0,1)*np.clip(late*1.4+.2,0,1)
    v=np.clip(.36*late+.22*pores+smooth(3,9,.6)+smooth(300,200,.16)+smooth(900,512,.14),0,1)[...,None]
    col=np.array(base)*(1-v)+np.array(dark)*v
    return img(name,Image.fromarray(np.clip(col,0,255).astype(np.uint8)))
def boxmap(name,image,scale,rough):
    m=mat(name,rough=rough,coat=.15); t=m.node_tree; b=t.nodes['Principled BSDF']; tc=t.nodes.new('ShaderNodeTexCoord'); mp=t.nodes.new('ShaderNodeMapping'); x=t.nodes.new('ShaderNodeTexImage')
    x.image=image; x.projection='BOX'; x.projection_blend=.2; mp.inputs['Scale'].default_value=scale; mp.inputs['Location'].default_value=(.13,.37,.41)
    t.links.new(tc.outputs['Object'],mp.inputs[0]); t.links.new(mp.outputs[0],x.inputs[0]); t.links.new(x.outputs[0],b.inputs['Base Color'])
    bm=t.nodes.new('ShaderNodeBump'); t.links.new(x.outputs[0],bm.inputs['Height']); bm.inputs['Strength'].default_value=.3; bm.inputs['Distance'].default_value=.012; t.links.new(bm.outputs[0],b.inputs['Normal'])
    return m
def thin(name,col,through,rough=.6):
    # card or film that the window shines through
    m=mat(name,col,rough); t=m.node_tree; b=t.nodes['Principled BSDF']; o=t.nodes['Material Output']
    tr=t.nodes.new('ShaderNodeBsdfTranslucent'); tr.inputs['Color'].default_value=(*through,1); ad=t.nodes.new('ShaderNodeAddShader')
    t.links.new(b.outputs[0],ad.inputs[0]); t.links.new(tr.outputs[0],ad.inputs[1]); t.links.new(ad.outputs[0],o.inputs[0]); return m
def slides():
    world(lin('dfe6ee'),.28)
    sill=mat('sill',noise=(lin('cfc8bb'),lin('ddd7cb'),4,(1,1,1)),rough=.7,bump='noise',bscale=60,bstr=.35)
    box((30,14,.6),(0,-2.5,-.3),sill,.08)
    n=512; yy=np.linspace(0,1,n)
    col=np.array([np.interp(yy,[0,.3,.55,.715,.722,.8,1],ch) for ch in zip((150,184,214),(188,210,228),(240,226,208),(232,214,202),(112,140,160),(132,156,170),(176,178,170))]).T
    sky=np.repeat(col[:,None,:],n,1)+np.random.default_rng(2).normal(0,3,(n,n,1))
    card(30,22,(0,8,8),mat('sky',tex=img('sky',Image.fromarray(np.clip(sky,0,255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2))),emit=.85),(math.pi/2,0,0))
    paint=mat('paint',lin('e6e2d8'),.38,bump='noise',bscale=25,bstr=.15)
    for x in ((-4.9,4.9,-14.2,14.4) if not PH else (-4.3,4.3)): box((.42,.4,22),(x,6.4,8),paint,.07)
    for z in (.9,10.6 if not PH else 13.4): box((34,.45,.55),(0,6.35,z),paint,.08)
    gi=grain('grain',9,(176,124,72),(86,52,28)); oak=boxmap('oak',gi,(.13,.42,.42),.34); oakE=boxmap('oakend',grain('grain2',12,(150,102,58),(70,42,22)),(.3,.16,.5),.42)
    dw,dd=(7.0,4.6) if PH else (9.6,4.4); dy=-.9
    box((dw,dd,.2),(0,dy,.1),oak,.03)
    for s_ in (-1,1): box((.26,dd,1.05),(s_*(dw/2),dy,.62),oakE,.05)
    box((dw+.26,.26,1.05),(0,dy+dd/2,.62),oak,.05); box((dw+.3,.34,1.3),(0,dy-dd/2,.75),oak,.06)
    # finger joints at the corners
    for s_ in (-1,1):
        for k_ in range(3): box((.27,.36,.2),(s_*(dw/2+.02),dy-dd/2,.33+k_*.42),oakE,.012)
    brass=mat('brass',lin('c69a4e'),.3,1,bump='noise',bscale=30,bstr=.1)
    yf=dy-dd/2-.19
    box((2.3,.05,.66),(0,yf,.8),brass,.015); card(2.02,.42,(0,yf-.03,.8),mat('lab',tex=img('lab',label('SPRING VISITS',(480,100))),rough=.8),(math.pi/2,0,0))
    for s_ in (-1,1): cyl(.09,.14,(s_*1.42,yf,.8),brass,(math.pi/2,0,0),bev=.03)
    names=['laid','fire','sill','bells','wall','chair','rope','table','bath','eaten','lamp','room']
    films=[mat('w%d'%i,tex=img('w%d'%i,ImageOps.fit(pic(n_),(330,220))),emit=.55,rough=.12) for i,n_ in enumerate(names)]
    mounts=[thin('mt%d'%i,lin(h),lin(t_),.75) for i,(h,t_) in enumerate((('e9e5da','6b5330'),('dcd8d0','5a4a30'),('cfd5da','3c4652')))]
    rows=5 if PH else 6; cols=[-1.55,1.55] if PH else [-3.05,0,3.05]
    k=0
    for ci,cx in enumerate(cols):
        for j in range(rows):
            y=dy-dd/2+.55+j*(dd-1.0)/rows; tilt=math.radians(-17+random.uniform(-4,4)); z=.98+j*.05+random.uniform(-.05,.09); lean=random.uniform(-.02,.02); xx=cx+random.uniform(-.07,.07)
            o=box((2.5,.05,1.9),(xx,y,z),mounts[k%3],.01,(tilt,lean,0))
            bpy.context.view_layer.update(); f=card(2.06,1.38,(0,0,0),films[k%len(films)]); f.location=o.matrix_world@Vector((0,-.028,.14)); f.rotation_euler=(math.pi/2+tilt,lean,0)
            k+=1
    # the one that rises: PR 0 in its slot, 1 held to the window
    w=5.4 if PH else 5.0; top_=6.1 if PH else 4.75; x=.15; y=-1.3
    z=1.7+(top_-1.7)*PR; glow=.16+.89*PR**1.6
    im=ImageOps.fit(pic('dawn'),(1200,800)); fw,fh=w*.82,w*.82/1.5; mh=w*.8
    hold=(math.pi/2-.05-(1-PR)*.22,math.radians(-3*PR),0)
    m=box((w,mh,.09),(x,y,z),thin('held',lin('ebe7dc'),lin('8a6a3c') if PR>.6 else lin('3c2e1a'),.7),.05,hold)
    hb=m.data.materials[0].node_tree.nodes['Principled BSDF']; hb.inputs['Emission Color'].default_value=(*lin('ffc98c'),1); hb.inputs['Emission Strength'].default_value=.3*PR**2
    bpy.context.view_layer.update(); Mx=m.matrix_world.copy()
    def on(obj,dx,dyy,dzz): obj.location=Mx@Vector((dx,dyy,dzz)); obj.rotation_euler=hold
    a_=card(fw+.14,fh+.14,(0,0,0),mat('edge',lin('17110d'),.35)); on(a_,0,.14,.05)
    b_=card(fw,fh,(0,0,0),mat('slide',tex=img('slide',im),emit=glow,rough=.06)); on(b_,0,.14,.053)
    t_=card(w*.68,.46,(0,0,0),mat('cap',tex=img('cap',label('Room three, first light   12',(900,86),hand=True)),rough=.85)); on(t_,0,-mh/2+.42,.05)
    # colour thrown down on the slides behind it as the light comes through
    area((x,y+.1,z),(x,y-1.5,0),fw*.8,fh*.6,45*PR**2,(1,.74,.5))
    sun((-.45,.25,-.75),1.7,(1,.9,.74),6); area((-7,-6,7),(0,0,2),5,5,300,(.92,.95,1)); area((0,6.2,6.5),(0,-3,0),10,6,520,(.93,.95,1))
    if PH: camera((0,-27,14),(0,-.4,3.6),72,fstop=.3,focus=(x,y,z))
    else: camera((0,-21,12),(0,-.6,2.7),66,fstop=.28,focus=(x,y,z))

def label(text,size,hand=False):
    from PIL import ImageFont
    im=Image.new('RGB',size,(235,230,217)); d=ImageDraw.Draw(im)
    f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif%s.ttf'%('' if hand else '-Bold'),int(size[1]*.52))
    d.text((size[0]/2,size[1]/2),text,fill=(38,32,28),font=f,anchor='mm'); return im

# ------------------------------------------------------------ 3 contact sheet
def contact():
    world(lin('cdd3da'),.35)
    ply=wood('ply','b79a74','d6bd96',.5,2,(.1,1.4,1.4)); box((60,60,.4),(0,0,-.22),ply,.01)
    cols,rows=(3,6) if PH else (5,4)
    order=['dawn','laid','bells','chair','fire','wall','lamp','rope','table','eaten','sill','bar','bath','late','midday','room','laid','dawn','chair','fire']
    fw,fh,gx,gy,mg=480,320,22,96,90
    SW,SH=mg*2+cols*fw+(cols-1)*gx, mg*2+rows*fh+(rows-1)*gy+70
    sheet=Image.new('RGB',(SW,SH),(236,233,226)); d=ImageDraw.Draw(sheet)
    from PIL import ImageFont
    mono=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf',22)
    d.text((mg,34),'SAMPLE ROLL 04   OUR OWN RENDERS',fill=(40,38,36),font=mono)
    boxes=[]
    for r in range(rows):
        y=mg+40+r*(fh+gy)
        d.rectangle([mg-30,y-38,SW-mg+30,y+fh+38],fill=(17,15,14))
        for i in range((SW-2*mg+40)//42):
            for yy in (y-29,y+fh+11): d.rounded_rectangle([mg-20+i*42,yy,mg-20+i*42+20,yy+17],4,fill=(226,222,214))
        for q in range(cols):
            i=r*cols+q; x=mg+q*(fw+gx)
            p=pic(order[i])
            if p.width<p.height:
                t=ImageOps.fit(p,(int(fh*.8),fh)); sheet.paste((28,24,22),(x,y,x+fw,y+fh)); sheet.paste(t,(x+(fw-t.width)//2,y))
            else: sheet.paste(ImageOps.fit(p,(fw,fh)),(x,y))
            d.text((x+8,y+fh+40),f'{i+1:>2}A',fill=(70,60,30),font=mono)
            boxes.append((x,y))
    # grease pencil: a waxy, broken stroke
    mask=Image.new('L',(SW,SH),0); md=ImageDraw.Draw(mask); markY=mask.copy(); yd=ImageDraw.Draw(markY)
    def stroke(dr,pts,w=17):
        for a,b in zip(pts,pts[1:]):
            dr.line([a,b],fill=255,width=int(w*random.uniform(.8,1.15))); dr.ellipse([b[0]-w/2,b[1]-w/2,b[0]+w/2,b[1]+w/2],fill=255)
    def ring(dr,i):
        x,y=boxes[i]; cx,cy=x+fw/2,y+fh/2
        stroke(dr,[(cx+(fw*.54+7*math.sin(t*2.1)+t*3)*math.cos(t-2.4),cy+(fh*.57+5*math.sin(t*3)+t*3)*math.sin(t-2.4)) for t in np.linspace(0,7.0,110)])
    hero,second,reject=(4,9,2) if PH else (6,13,3)
    ring(md,hero); ring(yd,second)
    x,y=boxes[reject]
    stroke(md,[(x+60+t*(fw-120),y+40+t*(fh-80)+9*math.sin(t*9)) for t in np.linspace(0,1,40)]); stroke(md,[(x+fw-70-t*(fw-140),y+46+t*(fh-90)+7*math.sin(t*7)) for t in np.linspace(0,1,40)])
    grain=np.random.default_rng(3).random((SH//3+1,SW//3+1))
    grain=np.asarray(Image.fromarray((grain*255).astype(np.uint8)).resize((SW,SH),Image.BILINEAR))/255
    for mk,col in ((mask,(206,38,30)),(markY,(238,190,30))):
        a=np.asarray(mk.filter(ImageFilter.GaussianBlur(1.2))).astype(float)/255*np.clip((grain-.12)*3.2,0,1)*.96
        sheet=Image.composite(Image.new('RGB',(SW,SH),col),sheet,Image.fromarray((a*255).astype(np.uint8)))
    w=8.6 if PH else 13.2; h=w*SH/SW
    # sheet of paper with a slight curl
    nx,ny=60,60; V=[];U=[];F=[]
    for j in range(ny+1):
        for i in range(nx+1):
            u,v=i/nx,j/ny; z=.015+.28*max(0,u-.8)**2*6*max(0,.35-v)*1.6+.05*max(0,.06-u)/.06
            V.append(((u-.5)*w,(v-.5)*h,z)); U.append((u,v))
    for j in range(ny):
        for i in range(nx):
            a=j*(nx+1)+i; F.append((a,a+1,a+nx+2,a+nx+1))
    o=mesh('sheet',V,F,mat('sheet',tex=img('sheet',sheet),rough=.3,bump='noise',bscale=9,bstr=.08),U,True); o.location=(0,.9 if PH else .25,0); o.rotation_euler=(0,0,math.radians(-.8))
    def pencil(col,x,y,ang,L=5.2):
        paper=mat('wrap',col,.55,bump='noise',bscale=50,bstr=.2); wax=mat('wax',col,.32)
        a=math.radians(ang); d_=Vector((math.cos(a),math.sin(a),0)); c0=Vector((x,y,.27))
        rot=(0,math.pi/2,a)
        cyl(.26,L,c0,paper,rot,seg=8,bev=.03)
        cyl(.262,.55,c0+d_*(L/2+.26),mat('cut',lin('d9c6a2'),.8),rot,seg=48,bev=0,r2=.19)
        cyl(.19,.7,c0+d_*(L/2+.86),wax,rot,seg=48,bev=.02,r2=.045)
        cyl(.265,.12,c0+d_*(-L/2+.5),mat('band',lin('e9e4d8'),.5),rot,seg=8,bev=.01)
        for i in range(3): cyl(.268,.02,c0+d_*(L/2-.3-i*.5),mat('slit',lin('2a1a14'),.6),rot,seg=8,bev=0)
    if PH: pencil(lin('b3261d'),.6,-6.6,14,4.6); pencil(lin('d9a514'),-.9,-7.1,-6,4.0)
    else: pencil(lin('b3261d'),3.6,-4.45,6); pencil(lin('d9a514'),-4.4,-4.55,-4,3.8)
    sun((.62,-.25,-.55),2.3,(1,.9,.76),4); area((-3,6,9),(0,0,0),9,4,520,(.82,.89,1))
    camera((0,-5.4,28) if PH else (0,-7.6,19.6),(0,-.3 if PH else -.45,0),62 if PH else 51,fstop=.3,focus=(0,0,0))

# ------------------------------------------------------------ 4 cloth sample book
def cloth():
    world(lin('e8e2d8'),.55)
    plaster=mat('plaster',noise=(lin('b9b0a1'),lin('c9c1b3'),1.4,(1,1,1)),rough=.85,bump='noise',bscale=9,bstr=.45,bdist=.05); box((60,60,.4),(0,0,-.25),plaster,.01)
    LW,LH=(7.4,8.8) if PH else (6.6,8.2)
    def printed(n,cap,no,tint=(232,224,208)):
        S=(1000,int(1000*LH/LW)); im=Image.new('RGB',S,tint); p=pic(n); p=ImageOps.contain(p,(860,int(S[1]*.7))); im.paste(p,((S[0]-p.width)//2,90))
        from PIL import ImageFont
        d=ImageDraw.Draw(im); f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf',40)
        d.text((80,p.height+140),cap,fill=(45,38,32),font=f); d.text((S[0]-80,p.height+140),no,fill=(110,96,80),font=f,anchor='ra')
        a=np.asarray(im).astype(float); g=np.random.default_rng(5)
        warp=np.repeat(g.normal(1,.045,(S[1],S[0]//3+1)).mean(0,keepdims=True)+g.normal(0,.025,(1,S[0]//3+1)),3,1)[:,:S[0]]
        weft=np.repeat(g.normal(1,.03,(S[1]//3+1,1)),3,0)[:S[1]]
        a=a*warp[...,None]*weft[...,None]*g.normal(1,.035,(S[1],S[0]))[...,None]
        return Image.fromarray(np.clip(a,0,255).astype(np.uint8))
    linen=lambda nm,**kw:mat(nm,rough=.93,sheen=.35,bump='weave',bscale=11,bstr=.5,bdist=.012,**kw)
    # a leaf: pinked on the three free edges, bendable about the binding
    def leaf(m,x0,y0,z,turn=0,ang=0,lift=0):
        NX,NY=90,110; V=[];U=[];F=[]
        tooth=lambda s:abs((s/.22)%1-.5)*.2
        px=0;pz=0;prev=0
        prof=[]
        for i in range(NX+1):
            u=i/NX; s=u*LW
            th=turn*(u**.8) if turn else lift*math.sin(u*math.pi)*.05
            if i: px+=math.cos(th)*LW/NX; pz+=math.sin(th)*LW/NX
            prof.append((px,pz))
        for j in range(NY+1):
            v=j/NY
            for i in range(NX+1):
                u=i/NX; sx,sz=prof[i]; y=(v-.5)*LH; ex=0;ey=0
                if i==NX: ex=-tooth(v*LH)
                if j==0: ey=tooth(u*LW)
                if j==NY: ey=-tooth(u*LW)
                V.append((sx+ex,y+ey,sz+(.02*math.sin(v*5+u*3)*u if not turn else .25*u*u*(v-.5)))); U.append((u,v))
        for j in range(NY):
            for i in range(NX):
                a=j*(NX+1)+i; F.append((a,a+1,a+NX+2,a+NX+1))
        o=mesh('leaf',V,F,m,U,True); o.location=(x0,y0,z); o.rotation_euler=(0,0,math.radians(ang))
        md=o.modifiers.new('t','SOLIDIFY'); md.thickness=.045; md.offset=0; return o
    cover=linen('cover',noise=(lin('22423f'),lin('2e524e'),22,(1,1,1)))
    bx=-3.5 if PH else -.14
    if not PH: box((LW+.5,LH+.6,.3),(bx+(LW+.5)/2-.5,0,.1),cover,.12); box((LW+.3,LH+.5,.14),(bx-(LW+.3)/2-.1,0,.06),cover,.07)
    else: box((LW+.4,LH+.6,.3),(bx+(LW+.4)/2-.4,0,.1),cover,.12)
    tones=['ece4d3','c2663f','d8cdb6','5f7b86','c99b3f','e6ddcc']
    for i,h in enumerate(tones*2):
        o=leaf(linen('under%d'%i,col=lin(h)),bx+.1,0,.3+i*.055,ang=random.uniform(-1.1,1.1))
        o.scale=(1.0+random.uniform(-.0,.015),1,1)
    top=.3+12*.055
    if not PH:
        for i in range(5):
            o=leaf(linen('left%d'%i,col=lin(tones[(i+2)%6])),bx-.3,0,.2+i*.055,ang=180+random.uniform(-1,1))
        left=printed('sill','Sill, open window','11',(226,216,198))
        o=leaf(linen('lp',tex=img('left',left.rotate(0))),bx-.3-LW,0,.5)
    leaf(linen('page',tex=img('page',printed('laid','Table, laid for two','13'))),bx+.12,0,top)
    under=printed('fire','Embers, late','14')
    leaf(linen('turn',tex=img('turn',printed('wall','Shutters, north wall','12',(238,232,220)))),bx+.14,0,top+.12,turn=math.radians(58) if PH else math.radians(70))
    brass=mat('brass',lin('c69a4e'),.24,1,bump='noise',bscale=30,bstr=.08)
    strip=linen('strip',noise=(lin('22423f'),lin('2e524e'),22,(1,1,1)))
    box((.95,LH+.5,.22),(bx+.14,0,top+.3),strip,.08)
    for y in (-LH*.32,LH*.32):
        cyl(.3,.14,(bx+.14,y,top+.48),brass,bev=.06); cyl(.16,.1,(bx+.14,y,top+.57),brass,bev=.04); box((.24,.04,.04),(bx+.14,y,top+.62),mat('slot',lin('3a2a12'),.5,1),0,(0,0,.6))
    sun((.5,-.45,-.62),2.6,(1,.92,.8),7); area((8,4,7),(0,0,0),6,6,420,(.84,.9,1))
    if PH: camera((0,-9,26),(.1,-.3,0),52,fstop=.4,focus=(0,0,1.2))
    else: camera((0,-11,25),(0,0,.6),47,fstop=.35,focus=(0,0,1.3))

# ------------------------------------------------------------ 5 turning slats, before and after
def slats():
    world(lin('dcd6cc'),.45)
    wall=mat('lime',noise=(lin('cfc6b6'),lin('dcd4c6'),.7,(1,1,1)),rough=.9,bump='noise',bscale=3.5,bstr=.7,bdist=.12)
    box((60,.6,60),(0,1.6,0),wall,0)
    before=ImageOps.fit(pic('laid'),(1440,1080) if not PH else (900,1200),centering=(.5,.5)); after=ImageOps.fit(pic('eaten'),before.size)
    w=7.4 if PH else 11.6; h=w*before.height/before.width; N=9 if PH else 15; s=w/N
    mb=mat('before',tex=img('before',before),rough=.55,bump='noise',bscale=30,bstr=.1); ma=mat('after',tex=img('after',after),rough=.55,bump='noise',bscale=30,bstr=.1)
    side=wood('maple','a9855a','cfae80',.45,3,(1.6,1.6,.1)); cap=mat('pin',lin('c69a4e'),.25,1)
    L_=5.5 if PH else 8.0
    front=PR*(N+L_)
    bead=mat('bead',lin('e0b56a'),.22,1); core=mat('core',lin('2a1a10'),.6)
    for i in range(N):
        t=min(1,max(0,(front-i)/L_)); t=.35*t+.65*t*t*(3-2*t)
        r=s*.94/math.sqrt(3); a=t*2*math.pi/3
        pts=[(r*math.cos(math.radians(g)),r*math.sin(math.radians(g))) for g in (210,330,90)]
        x0=-w/2+s*(i+.5); y0=.45
        for f,m in ((0,mb),(1,side),(2,ma)):
            p,q=pts[f],pts[(f+1)%3]
            o=mesh('face',[(p[0],p[1],-h/2),(q[0],q[1],-h/2),(q[0],q[1],h/2),(p[0],p[1],h/2)],[(0,1,2,3)],m,[(i/N,0),((i+1)/N,0),((i+1)/N,1),(i/N,1)])
            o.location=(x0,y0,0); o.rotation_euler=(0,0,a)
        ring_=[(px*math.cos(a)-py*math.sin(a),px*math.sin(a)+py*math.cos(a)) for px,py in pts]
        for zz in (-h/2,h/2): mesh('end',[(px,py,zz) for px,py in ring_],[(0,1,2)],side).location=(x0,y0,0)
        for px,py in (pts if .03<t<.97 else []):
            cx_=x0+px*math.cos(a)-py*math.sin(a); cy_=y0+px*math.sin(a)+py*math.cos(a)
            cyl(.022,h,(cx_,cy_,0),bead,seg=16,bev=0)
        for zz in (-h/2-.05,h/2+.05): cyl(.07,.16,(x0,y0,zz),cap,bev=.02)
    box((w,.1,h),(0,.45+s*.62,0),core,0)
    walnut=wood('walnut','3d2416','7a4d2c',.34,2.4); walv=wood('walv','3d2416','7a4d2c',.34,2.4,(1.6,1.6,.12))
    for sgn in (-1,1):
        box((w+1.3,.8,.6),(0,1.0,sgn*(h/2+.62)),walnut,.12); box((.6,.8,h+.7),(sgn*(w/2+.34),1.0,0),walv,.12)
    brass=mat('brass',lin('c69a4e'),.24,1,bump='noise',bscale=30,bstr=.08)
    zb=-h/2-1.5
    box((w*.82,.24,.14),(0,.1,zb),mat('slotm',lin('1c120c'),.5),.05)
    for sgn in (-1,1): cyl(.2,.2,(sgn*w*.43,.05,zb),brass,(math.pi/2,0,0),bev=.05)
    kx=-w*.41+w*.82*PR
    cyl(.14,.7,(kx,-.2,zb),brass,(math.pi/2,0,0),bev=.03)
    lathe([(0,-.2),(.28,-.18),(.38,0),(.3,.16),(.12,.22),(0,.23)],brass,(kx,-.66,zb)).rotation_euler=(math.pi/2,0,0)
    sun((.72,.55,-.42),3.6,(1,.88,.72),3); area((-9,-8,3),(0,0,0),6,8,220,(.86,.91,1)); area((11,-7,2),(0,0,0),4,8,160,(.9,.93,1))
    if PH: camera((2.4,-35,9),(0,.4,-.55),66,fstop=.3,focus=(0,0,0))
    else: camera((3,-31,9),(0,.4,-.55),63,fstop=.3,focus=(0,0,0))

{'light-table':table,'slide-drawer':slides,'contact-sheet':contact,'sample-book':cloth,'turning-slats':slats}[scene]()
sc.render.resolution_percentage=int(os.environ.get('PCT','100'))
sc.render.filepath=f'{OUT}/{scene}-{shot}{TAG}.png'; bpy.ops.render.render(write_still=True)
