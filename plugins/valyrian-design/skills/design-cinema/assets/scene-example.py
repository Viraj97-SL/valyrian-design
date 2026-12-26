"""A complete scroll-film scene: a sword that cools from forge heat to finished steel.

Rendered with Blender 5.3 as a Python module (pip install bpy, Python 3.13):
  python scene-example.py --w 800 --h 450 --spp 24 --frames 0,40,88,119 --out stills     look development
  python scene-example.py --w 480 --h 270 --spp 8 --frames 0:120:3 --out animatic        camera and story
  python scene-example.py --w 1280 --h 720 --spp 28 --frames all --out d                 final, desktop
  python scene-example.py --w 576 --h 1024 --spp 24 --frames all --out m                 final, phone
  python scene-example.py --w 1280 --h 720 --spp 36 --shots --out shots                  extra stills
The parts worth copying: noise contour lines as folded steel, heat as one animated number that also
drives the room light, area lights as reflections, and a spline through hand-placed camera keys.
"""
import bpy, bmesh, math, sys, os
from mathutils import Vector, Matrix
argv = sys.argv[1:]
def arg(n, d): return type(d)(argv[argv.index('--'+n)+1]) if '--'+n in argv else d
W, H, SPP = arg('w',960), arg('h',540), arg('spp',40)
OUT = arg('out','still'); FR = arg('frames','0'); N = arg('n',120)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine='CYCLES'; c=sc.cycles; c.device='CPU'; c.samples=SPP; c.use_adaptive_sampling=True; c.adaptive_threshold=.03
c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=6; c.glossy_bounces=4; c.transmission_bounces=6; c.caustics_reflective=False; c.caustics_refractive=False
c.sample_clamp_indirect=4
sc.render.resolution_x=W; sc.render.resolution_y=H; sc.render.use_persistent_data=True
sc.view_settings.view_transform='AgX'
try: sc.view_settings.look='AgX - Medium High Contrast'
except Exception as e: print(e)

def smooth(t): t=max(0,min(1,t)); return t*t*(3-2*t)
def ob(name, bm, mat, angle=28):
    me=bpy.data.meshes.new(name); bm.normal_update(); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); me.materials.append(mat)
    for p in me.polygons: p.use_smooth=True
    me.set_sharp_from_angle(angle=math.radians(angle)); return o
def loft(rings, cap=True):
    bm=bmesh.new(); vs=[[bm.verts.new(p) for p in r] for r in rings]
    for a,b in zip(vs,vs[1:]):
        for i in range(len(a)): bm.faces.new((a[i],a[(i+1)%len(a)],b[(i+1)%len(b)],b[i]))
    if cap:
        for r in (vs[0],vs[-1]):
            try: bm.faces.new(r)
            except ValueError: pass
    return bm

# --- node helpers ---
class G:
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear()
        s.out=s.n('OutputMaterial'); s.b=s.n('BsdfPrincipled'); s.l(s.b.outputs[0],s.out.inputs[0])
    def n(s,k,**kw):
        x=s.t.nodes.new('ShaderNode'+k)
        for a,v in kw.items(): setattr(x,a,v)
        return x
    def l(s,a,b): s.t.links.new(a,b)
    def math(s,op,a,b=None,c=None,clamp=False):
        x=s.n('Math',operation=op,use_clamp=clamp)
        for i,v in enumerate((a,b,c)):
            if v is None: continue
            if hasattr(v,'links'): s.l(v,x.inputs[i])
            else: x.inputs[i].default_value=v
        return x.outputs[0]
    def noise(s,vec,scale,detail=4,rough=.55,dist=0):
        x=s.n('TexNoise'); s.l(vec,x.inputs['Vector']); x.inputs['Scale'].default_value=scale; x.inputs['Detail'].default_value=detail; x.inputs['Roughness'].default_value=rough; x.inputs['Distortion'].default_value=dist
        return x.outputs[0]
    def mapv(s,scale):
        tc=s.n('TexCoord'); mp=s.n('Mapping'); s.l(tc.outputs['Object'],mp.inputs[0]); mp.inputs['Scale'].default_value=scale; return mp.outputs[0]
    def ramp(s,f,stops):
        x=s.n('ValToRGB'); s.l(f,x.inputs[0]); e=x.color_ramp.elements
        while len(e)<len(stops): e.new(.5)
        for i,(p,col) in enumerate(stops): e[i].position=p; e[i].color=(*col,1)
        return x.outputs[0]
    def bump(s,h,strength,dist):
        x=s.n('Bump'); s.l(h,x.inputs['Height']); x.inputs['Strength'].default_value=strength; x.inputs['Distance'].default_value=dist; s.l(x.outputs[0],s.b.inputs['Normal'])
    def set(s,**kw):
        for k,v in kw.items(): s.b.inputs[k.replace('_',' ')].default_value=v

# --- blade material: contour lines of a noise field = folded steel ---
g=G('blade'); v=g.mapv((1,1,.20))
field=g.noise(v,62,3.6,.52,.9)
bands=g.math('SINE',g.math('MULTIPLY',field,96)); bands=g.math('MULTIPLY_ADD',bands,.5,.5)
fine=g.noise(g.mapv((1,1,.03)),900,2,.5)
pat=g.math('MULTIPLY_ADD',fine,.18,g.math('MULTIPLY',bands,.86))
g.l(g.ramp(pat,[(.15,(.10,.108,.12)),(.5,(.26,.27,.285)),(.88,(.56,.57,.59))]),g.b.inputs['Base Color'])
PATRAMP=g.b.inputs['Base Color'].links[0].from_socket; g.set(Metallic=1.0); g.bump(pat,.16,.00025)
# heat
heat=g.n('Value'); heat.name='HEAT'; heat.outputs[0].default_value=0
tc=g.n('TexCoord'); sep=g.n('SeparateXYZ'); g.l(tc.outputs['Object'],sep.inputs[0])
along=g.math('MULTIPLY',sep.outputs['Z'],-1.12)                       # 0 at guard, 1 at tip
blotch=g.noise(g.mapv((1,1,.42)),58,7,.72)
edge=g.math('ABSOLUTE',g.math('MULTIPLY',sep.outputs['X'],36))
fl=g.noise(g.mapv((1,1,.55)),120,6,.7,.4); FLAKE=g.math('MULTIPLY_ADD',g.math('SMOOTH_MIN',g.math('MULTIPLY',g.math('SUBTRACT',fl,.40),9,clamp=True),1,.1),.78,.22)
blotch=g.math('SUBTRACT',blotch,g.math('MULTIPLY',g.math('POWER',edge,3),.16))
prof=g.math('SUBTRACT',g.math('ADD',g.math('MULTIPLY',along,.55),g.math('MULTIPLY',blotch,.95)),.86)
T=g.math('ADD',heat.outputs[0],prof,clamp=True); T=g.math('MULTIPLY',T,g.math('GREATER_THAN',heat.outputs[0],.001))
g.l(g.ramp(T,[(0,(0,0,0)),(.2,(.018,.0004,0)),(.46,(.9,.04,0)),(.75,(1,.115,0)),(1,(1,.21,.002))]),g.b.inputs['Emission Color'])
g.l(g.math('MULTIPLY',g.math('MULTIPLY',g.math('POWER',T,1.5),1.12),FLAKE),g.b.inputs['Emission Strength'])
hot=g.math('MULTIPLY',T,2.4,clamp=True); mx=g.n('Mix',data_type='RGBA'); g.l(hot,mx.inputs[0]); g.l(PATRAMP,mx.inputs[6]); mx.inputs[7].default_value=(.02,.012,.01,1); g.l(mx.outputs[2],g.b.inputs['Base Color'])
g.l(g.math('MULTIPLY_ADD',hot,.45,g.math('MULTIPLY_ADD',pat,-.17,.40)),g.b.inputs['Roughness']); blade_m=g.m; HEAT=heat

def metal(name,dark,light,rough,scale=60,bumps=.25):
    g=G(name); v=g.mapv((1,1,1)); n=g.noise(v,scale,6,.65); g.l(g.ramp(n,[(.32,dark),(.62,light)]),g.b.inputs['Base Color'])
    g.set(Metallic=1.0); g.l(g.math('MULTIPLY_ADD',n,-.35,rough+.2),g.b.inputs['Roughness']); g.bump(n,bumps,.0008); return g.m
bronze=metal('bronze',(.055,.026,.012),(.62,.34,.13),.34); iron=metal('iron',(.02,.02,.022),(.2,.2,.21),.42,90)
gold=metal('gold',(.35,.17,.05),(1,.66,.28),.2,140,.08)
g=G('leather'); n=g.noise(g.mapv((1,1,1)),210,8,.7); g.l(g.ramp(n,[(.3,(.012,.004,.003)),(.7,(.085,.022,.014))]),g.b.inputs['Base Color']); g.set(Roughness=.48); g.bump(n,.6,.0009); leather=g.m
g=G('gem'); g.set(Base_Color=(.86,.012,.018,1),Roughness=.0,IOR=1.77,Transmission_Weight=1.0); gem=g.m

# --- blade ---
L=.9; rings=[]
for i in range(141):
    t=i/140; w=.0275*(1-.32*t); th=.0036*(1-.42*t)
    if t>.84: k=(t-.84)/.16; w*=max(.0,(1-k**1.9)); th*=max(.03,1-k**2.4)
    w=max(w,.00012); f=1-smooth((t-.60)/.12); z=-L*t
    half=[(1,0.02),(.62,.80),(.36,1),(.31,1-.10*f),(.24,1-.52*f),(.12,1.0-.64*f),(0,1.04-.70*f)]
    top=[(x*w,y*th) for x,y in half]+[(-x*w,y*th) for x,y in half[-2::-1]]
    rings.append([(x,-y,z) for x,y in top]+[(x,y,z) for x,y in top[::-1]])
ob('blade',loft(rings),blade_m,9)
# --- guard: a bar that droops and flares ---
rings=[]
for i in range(97):
    s=-1+2*i/96; a=abs(s); x=.108*s; z=.006-.034*a**2.6; rz=.0105*(1-.42*smooth(a*1.25))+.0105*smooth((a-.80)/.20); ry=.0118*(1-.38*a)+.003*smooth((a-.8)/.2)
    tilt=math.atan2(-.034*2.6*a**1.6*(1 if s>0 else -1),.108); r=[]
    if a>.985: rz*=.72; ry*=.72
    for j in range(32):
        q=2*math.pi*j/32; cy,cz=math.cos(q),math.sin(q); e=lambda u:math.copysign(abs(u)**.62,u); py,pz=ry*e(cy),rz*e(cz); r.append((x-pz*math.sin(tilt),py,z+pz*math.cos(tilt)))
    rings.append(r)
ob('guard',loft(rings),bronze,34)
def lathe(prof,mat,name,sx=1,sy=1,seg=64,ang=30):
    return ob(name,loft([[(r*sx*math.cos(2*math.pi*j/seg),r*sy*math.sin(2*math.pi*j/seg),z) for j in range(seg)] for z,r in prof]),mat,ang)
lathe([(-.010,.0001),(-.0095,.018),(-.004,.0205),(.014,.0205),(.018,.0165),(.0205,.0165)],bronze,'collar',1.0,.80)
# grip with wrapped cord
rings=[]
for i in range(601):
    t=i/600; z=.02+.142*t; base=.0128+.0026*math.sin(math.pi*min(1,t*1.12))**1.4-.0016*t; r=[]
    for j in range(56):
        q=2*math.pi*j/56; ph=(z*165-q/(2*math.pi))%1; ridge=.00115*math.sqrt(max(0,1-(2*ph-1)**2)); R=base+ridge; r.append((R*math.cos(q),R*.80*math.sin(q),z))
    rings.append(r)
ob('grip',loft(rings),leather,60)
cu=bpy.data.curves.new('wire','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.00062; cu.bevel_resolution=4; sp=cu.splines.new('POLY'); K=900; sp.points.add(K-1)
for i in range(K):
    t=i/(K-1); z=.0215+.139*t; q=2*math.pi*(z*165)*1.0/ 5; base=.0136+.0026*math.sin(math.pi*min(1,t*1.12))**1.4-.0016*t+.0006; sp.points[i].co=(base*math.cos(q),base*.80*math.sin(q),z,1)
w=bpy.data.objects.new('wire',cu); sc.collection.objects.link(w); cu.materials.append(gold)
# pommel: collar + thick disc facing the camera + gem
lathe([(.160,.0145),(.163,.0175),(.168,.0175),(.171,.013),(.176,.012)],bronze,'pcol',1,.85)
def disc(prof,mat,name,cz,seg=96,ang=30):
    return ob(name,loft([[(r*math.cos(2*math.pi*j/seg),y,cz+r*math.sin(2*math.pi*j/seg)) for j in range(seg)] for y,r in prof]),mat,ang)
cz=.2005
disc([(-.0062,.0001),(-.0066,.0128),(-.0118,.0134),(-.0135,.0150),(-.0135,.0172),(-.0112,.0192),(-.007,.0265),(0,.0282),(.007,.0265),(.0112,.0192),(.0135,.0172),(.0135,.0001)],bronze,'pommel',cz)
a=lambda j:2*math.pi*j/16
rr=[[(r1*math.cos(a(j)),-.0118+dy,cz+r1*math.sin(a(j))) for j in range(16)] for dy,r1 in ((.001,.0131),(-.0016,.0131))]
rr.append([((.0106 if j%2 else .0098)*math.cos(a(j)),-.0118-(.0044 if j%2 else .0052),cz+(.0106 if j%2 else .0098)*math.sin(a(j))) for j in range(16)])
rr.append([((.0074 if j%2 else .0068)*math.cos(a(j)),-.0118-.0072,cz+(.0074 if j%2 else .0068)*math.sin(a(j))) for j in range(16)])
gemo=ob('gem',loft(rr),gem,1)
for pp in gemo.data.polygons: pp.use_smooth=False
# facets behind the stone throw light back through it
fo2=ob('foil',loft([[(q1*math.cos(a(j)+.2),y1,cz+q1*math.sin(a(j)+.2)) for j in range(16)] for y1,q1 in ((-.0120,.0126),(-.0085,.0060),(-.0070,.0004))]),gold,1)
for pp in fo2.data.polygons: pp.use_smooth=False
# --- light ---
def area(name,loc,target,size,sy,power,col):
    l=bpy.data.lights.new(name,'AREA'); l.shape='RECTANGLE'; l.size=size; l.size_y=sy; l.energy=power; l.color=col; o=bpy.data.objects.new(name,l); sc.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; return o
area('key',(-.75,-.75,.35),(0,0,-.25),.22,1.7,11,(.72,.84,1)); area('rim',(.62,.42,.1),(0,0,-.3),.16,1.8,17,(1,.62,.34)); area('rimL',(-.55,.5,-.2),(0,0,-.35),.1,1.8,10,(.55,.72,1)); area('top',(.1,-.35,.85),(0,0,.1),.5,.3,5,(1,.93,.84))
area('front',(.35,-1.2,-.1),(0,0,-.2),.08,1.6,3.2,(1,.96,.9))
area('tip',(-.35,-.5,-1.0),(0,0,-.8),.25,.5,4,(.75,.86,1)); area('tipr',(.4,.35,-1.0),(0,0,-.8),.12,.6,5,(1,.66,.4))
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[0].default_value=(.010,.013,.020,1); wd.node_tree.nodes['Background'].inputs[1].default_value=.5
# smoky backdrop
m=bpy.data.materials.new('smoke'); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); o=t.nodes.new('ShaderNodeOutputMaterial'); em=t.nodes.new('ShaderNodeEmission'); t.links.new(em.outputs[0],o.inputs[0]); tc=t.nodes.new('ShaderNodeTexCoord'); nz=t.nodes.new('ShaderNodeTexNoise'); nz.noise_dimensions='4D'; nz.name='SMOKE'; nz.inputs['Scale'].default_value=1.5; nz.inputs['Detail'].default_value=7; nz.inputs['Distortion'].default_value=.9; t.links.new(tc.outputs['Object'],nz.inputs['Vector']); gr=t.nodes.new('ShaderNodeTexGradient'); gr.gradient_type='SPHERICAL'; mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.72,.72,.72); t.links.new(tc.outputs['Object'],mp.inputs[0]); t.links.new(mp.outputs[0],gr.inputs[0]); mu=t.nodes.new('ShaderNodeMath'); mu.operation='MULTIPLY'; t.links.new(nz.outputs[0],mu.inputs[0]); t.links.new(gr.outputs['Fac'],mu.inputs[1]); r=t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.06; r.color_ramp.elements[0].color=(.0016,.0022,.0036,1); r.color_ramp.elements[1].position=.52; r.color_ramp.elements[1].color=(.055,.075,.105,1); t.links.new(mu.outputs[0],r.inputs[0]); t.links.new(r.outputs[0],em.inputs[0]); em.inputs[1].default_value=.8
bpy.ops.mesh.primitive_plane_add(size=6,location=(0,1.7,-.2),rotation=(math.pi/2,0,0)); pl=bpy.context.object; pl.data.materials.append(m)
# forge glow light that follows the heat
fg=bpy.data.lights.new('forge','POINT'); fg.color=(1,.28,.05); fg.shadow_soft_size=.3; fo=bpy.data.objects.new('forge',fg); fo.location=(.12,.5,-.7); sc.collection.objects.link(fo)

# --- camera path: (progress, look-at, offset from it, roll degrees, lens, fstop) ---
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co; cam.sensor_width=36; cam.dof.use_dof=True; cam.clip_start=.005
KEY=[(0,(.0,0,-.66),(.10,-.40,.05),62,50,2.2),(.22,(0,0,-.52),(.03,-.26,.03),50,55,2.4),(.45,(0,0,-.22),(-.06,-.19,.02),24,55,2.6),(.62,(0,0,.0),(-.13,-.27,.05),6,52,2.8),(.78,(0.028 if W>=H else 0,0,.188 if W>=H else .165),(.10,-.30,.02),-6,62,3.2),(1,(0,0,-.345) if W>=H else (0,0,-.335),(0,-1.82,.0) if W>=H else (0,-2.75,0),-90 if W>=H else 0,46 if W>=H else 52,9)]
HK=[(0,.98),(.10,.90),(.30,.42),(.43,.0),(1,0)]
def cat(ks,p):
    for (a,*_),(b,*_) in zip(ks,ks[1:]):
        if p<=b: return ks.index(next(k for k in ks if k[0]==a)),(p-a)/(b-a)
    return len(ks)-2,1
def spline(ks,p,get):
    i,u=cat(ks,p); P=[get(ks[max(0,min(len(ks)-1,i+d))]) for d in(-1,0,1,2)]; X=[ks[max(0,min(len(ks)-1,i+d))][0] for d in(-1,0,1,2)]
    d1=(P[2]-P[0])/max(1e-6,X[2]-X[0])*(X[2]-X[1]); d2=(P[3]-P[1])/max(1e-6,X[3]-X[1])*(X[2]-X[1]); u2,u3=u*u,u*u*u
    if i==0: d1=0
    if i==len(ks)-2: d2=0
    return (2*u3-3*u2+1)*P[1]+(u3-2*u2+u)*d1+(-2*u3+3*u2)*P[2]+(u3-u2)*d2
LS={o.name:(o.data.energy,tuple(o.data.color)) for o in sc.objects if o.type=='LIGHT' and o.name!='forge'}
em2=t.nodes.new('ShaderNodeMix'); em2.data_type='RGBA'; em2.blend_type='MULTIPLY'; em2.inputs[0].default_value=1; t.links.new(r.outputs[0],em2.inputs[6]); t.links.new(em2.outputs[2],em.inputs[0])
def tintlights(h):
    for n,(e,c) in LS.items():
        cool=c[2]>c[0]; bpy.data.objects[n].data.energy=e*(1-(.93 if cool else .45)*h)
    em2.inputs[7].default_value=(1+2.6*h,1-.22*h,1-.86*h,1)
def setup(p):
    look=Vector([spline(KEY,p,lambda k,j=j:k[1][j]) for j in range(3)]); off=Vector([spline(KEY,p,lambda k,j=j:k[2][j]) for j in range(3)]); roll=math.radians(spline(KEY,p,lambda k:k[3]))
    co.location=look+off; q=(-off).to_track_quat('-Z','Y'); co.rotation_mode='QUATERNION'; co.rotation_quaternion=q @ Matrix.Rotation(roll,4,'Z').to_quaternion()
    ln=spline(KEY,p,lambda k:k[4]); asp=W/H; cam.lens=ln if asp>=1 else ln*(.74+.26*smooth((p-.82)/.18)); cam.sensor_fit='HORIZONTAL' if asp>=1 else 'VERTICAL'; cam.dof.focus_distance=off.length-.004; cam.dof.aperture_fstop=spline(KEY,p,lambda k:k[5])
    i,u=cat(HK,p); h=HK[i][1]+(HK[i+1][1]-HK[i][1])*smooth(u); HEAT.outputs[0].default_value=h; fg.energy=6*h; tintlights(h); nz.inputs['W'].default_value=p*.7
def frames():
    if FR=='all': return range(N)
    if ':' in FR: a,b,s=map(int,FR.split(':')); return range(a,b,s)
    return [int(x) for x in FR.split(',')]
os.makedirs(OUT,exist_ok=True)
SHOTS={'grain':((0,0,-.40),(.10,-.115,.05),38,60,3.2),'grip':((0,0,.09),(-.20,-.24,.06),76,62,3.5),'tip':((0,0,-.80),(.05,-.36,-.10),66,58,3.2)}
def shot(n):
    global heatoff
    l,o,ro,ln,fs=SHOTS[n]; setup(.5); look,off=Vector(l),Vector(o); co.location=look+off; co.rotation_quaternion=(-off).to_track_quat('-Z','Y')@Matrix.Rotation(math.radians(ro),4,'Z').to_quaternion(); cam.lens=ln; cam.dof.focus_distance=off.length-.004; cam.dof.aperture_fstop=fs
if '--shots' in argv:
    sc.render.image_settings.file_format='PNG'
    for n in SHOTS: shot(n); sc.render.filepath=os.path.abspath(f'{OUT}/{n}.png'); bpy.ops.render.render(write_still=True)
    sys.exit()
sc.render.image_settings.file_format='PNG'
for f in frames():
    fp=os.path.abspath(f'{OUT}/f{f:03d}.png')
    if os.path.exists(fp) and FR=='all': continue
    setup(f/(N-1)); sc.render.filepath=fp; bpy.ops.render.render(write_still=True)
