# The last move. One Blender scene, every shape made in code. Needs: pip install bpy numpy
# Run it from this folder. The first run sculpts the knight and bakes the stone into ./cache (a few minutes), then:
#   python scene.py --frames all --out raw/d --w 1280 --h 720 --spp 12       the film, 120 pictures
#   python scene.py --frames all --out raw/m --w 576 --h 1024 --spp 12       the film again, framed for phones
#   python scene.py --look mend,crown,foot --out stills --w 1280 --h 960      the close stills
#   python scene.py --track --out raw/d                                      numbers for TRACK in index.html
# Then save the pictures as WebP into frames/d and frames/m.
import bpy, bmesh, math, sys, os, time
import numpy as np
from mathutils import Vector, Matrix, Quaternion
HERE=os.path.dirname(os.path.abspath(__file__)); CACHE=os.path.join(HERE,'cache'); os.makedirs(CACHE,exist_ok=True)
argv=sys.argv[1:]
def arg(n,d): return type(d)(argv[argv.index('--'+n)+1]) if '--'+n in argv else d
W,H,SPP=arg('w',960),arg('h',540),arg('spp',28); OUT=arg('out','look'); FR=arg('frames',''); N=arg('n',120); TALL=H>W
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
sc.render.engine='CYCLES'; c=sc.cycles; c.device='CPU'; c.samples=SPP; c.use_adaptive_sampling=True; c.adaptive_threshold=arg('thr',.04); c.adaptive_min_samples=6; c.use_light_tree=False; PASS=arg('pass','both')
c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=3; c.glossy_bounces=3; c.diffuse_bounces=1; c.volume_bounces=0; c.transmission_bounces=2; c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=3; c.sample_clamp_direct=0
if '--threads' in argv: sc.render.threads_mode='FIXED'; sc.render.threads=arg('threads',4)
sc.render.resolution_x=W; sc.render.resolution_y=H; sc.render.use_persistent_data=True; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'
rng=np.random.default_rng(7)
def smooth(t): t=max(0,min(1,t)); return t*t*(3-2*t)
def lerp(a,b,t): return a+(b-a)*t

# ---------- materials ----------
class G:
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear(); s.out=s.n('OutputMaterial'); s.b=s.n('BsdfPrincipled'); s.l(s.b.outputs[0],s.out.inputs[0])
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
    def vec(s,scale=(1,1,1),spread=37.,rot=(0,0,0)):
        """object coordinates, moved by a random amount for each object so no two pieces share a vein"""
        tc=s.n('TexCoord'); mp=s.n('Mapping'); s.l(tc.outputs['Object'],mp.inputs[0]); mp.inputs['Scale'].default_value=scale; mp.inputs['Rotation'].default_value=rot
        r=s.n('Attribute',attribute_name='rnd').outputs['Fac']; cb=s.n('CombineXYZ')
        for i,k in enumerate((spread,spread*1.7,spread*2.3)): s.l(s.math('MULTIPLY',r,k),cb.inputs[i])
        s.l(cb.outputs[0],mp.inputs[1]); return mp.outputs[0]
    def noise(s,vec,scale,detail=4,rough=.55,dist=0,out=0):
        x=s.n('TexNoise'); s.l(vec,x.inputs['Vector'])
        for k,v in(('Scale',scale),('Detail',detail),('Roughness',rough),('Distortion',dist)): x.inputs[k].default_value=v
        return x.outputs[out]
    def warp(s,vec,scale,amt,detail=4):
        c=s.noise(vec,scale,detail,.6,0,1); a=s.n('VectorMath',operation='SUBTRACT'); s.l(c,a.inputs[0]); a.inputs[1].default_value=(.5,.5,.5); b=s.n('VectorMath',operation='SCALE'); s.l(a.outputs[0],b.inputs[0]); b.inputs['Scale'].default_value=amt; d=s.n('VectorMath',operation='ADD'); s.l(vec,d.inputs[0]); s.l(b.outputs[0],d.inputs[1]); return d.outputs[0]
    def vein(s,vec,scale,width,detail=3,rough=.5):
        """thin lines where a noise field crosses its middle value"""
        f=s.math('ABSOLUTE',s.math('SUBTRACT',s.noise(vec,scale,detail,rough),.5)); return s.math('SUBTRACT',1,s.math('DIVIDE',f,width),clamp=True)
    def ramp(s,f,stops):
        x=s.n('ValToRGB'); s.l(f,x.inputs[0]); e=x.color_ramp.elements
        while len(e)<len(stops): e.new(.5)
        for i,(p,col) in enumerate(stops): e[i].position=p; e[i].color=(*col,1)
        return x.outputs[0]
    def mix(s,f,a,b,blend='MIX'):
        x=s.n('Mix',data_type='RGBA',blend_type=blend)
        for i,v in((0,f),(6,a),(7,b)):
            if hasattr(v,'links'): s.l(v,x.inputs[i])
            else: x.inputs[i].default_value=v if i==0 else (*v,1)
        return x.outputs[2]
    def bump(s,*layers):
        prev=None
        for h,strength,dist in layers:
            x=s.n('Bump'); s.l(h,x.inputs['Height']); x.inputs['Strength'].default_value=strength; x.inputs['Distance'].default_value=dist
            if prev: s.l(prev,x.inputs['Normal'])
            prev=x.outputs[0]
        s.l(prev,s.b.inputs['Normal'])
    def set(s,**kw):
        for k,v in kw.items(): s.b.inputs[k.replace('_',' ')].default_value=v
def marble(name,warm,vein,rough,sss,scale=1.,grime=0,crack=False,strength=1.):
    g=G(name); v=g.vec((scale,scale,scale*.8),rot=(.5,.35,.2)); w=g.warp(v,1.7,.55)
    cloud=g.noise(w,1.6,6,.62); big=g.math('MULTIPLY',g.vein(w,.85,.055,5,.55),g.ramp(g.noise(v,1.3,2),[(.42,(0,0,0)),(.62,(1,1,1))])); fine=g.math('MULTIPLY',g.vein(g.warp(v,4,.22),2.3,.018,5,.6),g.ramp(g.noise(v,2.2,2),[(.46,(0,0,0)),(.66,(1,1,1))]))
    col=g.mix(g.ramp(cloud,[(.36,(0,0,0)),(.72,(1,1,1))]),warm,tuple(a*.80+b*.20 for a,b in zip(warm,vein)))
    col=g.mix(g.math('MULTIPLY',big,.62*strength,clamp=True),col,vein); col=g.mix(g.math('MULTIPLY',fine,.55*strength,clamp=True),col,tuple(a*.7 for a in vein))
    grain=g.noise(v,95,3,.6); smudge=g.noise(v,3.1,5,.65); scr=g.vein(g.vec((7,.6,.6),rot=(.3,.9,.5)),9,.012,2)
    r=g.math('ADD',g.math('MULTIPLY_ADD',smudge,.26,rough-.13),g.math('MULTIPLY',scr,.10))
    if grime:                                                                                  # old wax and soot stay in the hollows
        ao=g.n('AmbientOcclusion',samples=4); ao.inputs['Distance'].default_value=.10; d=g.math('POWER',ao.outputs['AO'],1.7); col=g.mix(g.math('MULTIPLY',g.math('SUBTRACT',1,d),grime,clamp=True),col,(.13,.095,.065))
    g.rough=r; g.col=col
    if crack:
        o=g.n('Attribute',attribute_name='crack').outputs['Fac']; au=g.n('Attribute',attribute_name='gold').outputs['Fac']; g.col=g.mix(au,g.mix(o,col,(.035,.026,.02)),(.90,.56,.20)); g.rough=g.math('MAXIMUM',g.math('MAXIMUM',r,g.math('MULTIPLY',o,.9)),g.math('MULTIPLY',au,.46))
    return g
def obsidian(name,rough=.07,sheen=1.):
    g=G(name); v=g.vec(rot=(.9,.2,0)); w=g.warp(v,1.2,.9); band=g.noise(w,2.2,7,.62); flake=g.noise(v,7,2,.5); fm=g.math('MULTIPLY',g.math('SUBTRACT',flake,.665),14,clamp=True); fm=g.math('MULTIPLY',fm,g.noise(v,60,3,.8))
    col=g.ramp(band,[(.44,(.0045,.0045,.0055)),(.56,(.014*sheen,.0075*sheen,.0045*sheen)),(.62,(.006,.005,.006)),(.72,(.026*sheen,.013*sheen,.006*sheen))]); g.col=g.mix(g.math('MULTIPLY',fm,.8),col,(.20,.20,.21))
    sm=g.noise(v,3.4,6,.7); g.rough=g.math('ADD',g.math('MULTIPLY_ADD',sm,.24,rough-.10),g.math('MULTIPLY',fm,.35),clamp=True); return g
def metal(name,dark,light,rough):
    g=G(name); v=g.vec(); n=g.noise(v,22,3,.65); g.l(g.ramp(n,[(.34,dark),(.6,light)]),g.b.inputs['Base Color']); g.set(Metallic=1.0); g.l(g.math('MULTIPLY_ADD',n,-.35,rough+.2),g.b.inputs['Roughness']); return g.m
def cloth():
    g=G('felt'); v=g.vec(); g.l(g.ramp(g.noise(v,90,2,.8),[(.3,(.010,.022,.016)),(.7,(.045,.085,.062))]),g.b.inputs['Base Color']); g.set(Roughness=1.,Sheen_Weight=.6); return g.m
DUSK=[]                                                                                     # value nodes that turn from 0 to 1 as the camera rises for the last picture
def dusk(g): x=g.n('Value'); DUSK.append(x.outputs[0]); return x.outputs[0]
def ground(kind):
    """what the board stands on. Far off and blurred it is dark slate; when the camera rises it is a worn floor"""
    g=G('table'); v=g.vec(spread=0); n=g.noise(v,1.3,6,.7,.1); f=g.noise(v,14,3,.7); slate_=g.ramp(n,[(.25,(.020,.020,.022)),(.75,(.050,.048,.047))]); k=dusk(g); rs=g.math('MULTIPLY_ADD',f,.5,.24)
    if kind=='wood':
        P=g.vec(spread=0,rot=(0,0,math.radians(97))); q=g.n('SeparateXYZ'); g.l(P,q.inputs[0]); x,y=q.outputs[0],q.outputs[1]; w=3.1; u=g.math('DIVIDE',y,w); row=g.math('FLOOR',u); fr=g.math('SUBTRACT',u,row)
        wn=g.n('TexWhiteNoise',noise_dimensions='1D'); g.l(row,wn.inputs['W']); r0=wn.outputs['Value']; off=g.math('MULTIPLY',r0,57.); cb=g.n('CombineXYZ'); g.l(g.math('ADD',g.math('MULTIPLY',x,.075),off),cb.inputs[0]); g.l(y,cb.inputs[1]); g.l(off,cb.inputs[2]); C=cb.outputs[0]
        ring=g.math('SINE',g.math('MULTIPLY',g.noise(C,.62,3,.5,.35),46.)); ring=g.math('POWER',g.math('MULTIPLY_ADD',ring,.5,.5),2.2)
        c2=g.n('CombineXYZ'); g.l(g.math('ADD',g.math('MULTIPLY',x,.55),off),c2.inputs[0]); g.l(g.math('MULTIPLY',y,13.),c2.inputs[1]); fib=g.noise(c2.outputs[0],1.6,6,.68); pore=g.noise(c2.outputs[0],5.5,2,.6)
        tone=g.math('ADD',g.math('ADD',g.math('MULTIPLY',ring,.30),g.math('MULTIPLY',fib,.62)),g.math('MULTIPLY',g.math('SUBTRACT',r0,.5),.24)); col=g.ramp(tone,[(.20,(.045,.021,.009)),(.42,(.145,.070,.030)),(.62,(.27,.145,.066)),(.85,(.40,.235,.115))])
        wear=g.noise(v,.33,4,.6); col=g.mix(g.ramp(wear,[(.42,(0,0,0)),(.75,(.45,.45,.45))]),col,(.36,.265,.17)); edge=g.math('MINIMUM',fr,g.math('SUBTRACT',1,fr)); gap=g.math('SUBTRACT',1,g.math('DIVIDE',edge,.012),clamp=True); col=g.mix(gap,col,(.006,.004,.003)); pr=g.math('SUBTRACT',g.math('MULTIPLY',g.math('SUBTRACT',pore,.62),5,clamp=True),0); col=g.mix(g.math('MULTIPLY',pr,.55),col,(.03,.015,.008))
        r=g.math('ADD',g.math('MULTIPLY_ADD',fib,-.25,.52),g.math('MULTIPLY',gap,.4)); h=g.math('SUBTRACT',g.math('ADD',g.math('MULTIPLY',fib,.35),g.math('MULTIPLY',ring,.12)),g.math('ADD',g.math('MULTIPLY',gap,2.6),g.math('MULTIPLY',pr,.3))); B=((h,.75,.035),)
    else:
        P=g.vec(spread=0,rot=(0,0,math.radians(8))); wp=g.warp(P,1.3,.10,3); br=g.n('TexBrick',offset=.43,offset_frequency=2,squash=1.35,squash_frequency=3); g.l(wp,br.inputs['Vector'])
        for a_,b_ in(('Scale',1.),('Mortar Size',.055),('Mortar Smooth',.55),('Brick Width',7.4),('Row Height',4.6),('Bias',0.)): br.inputs[a_].default_value=b_
        br.inputs['Color1'].default_value=(0,0,0,1); br.inputs['Color2'].default_value=(1,1,1,1); br.inputs['Mortar'].default_value=(.5,.5,.5,1); joint=br.outputs['Fac']; each=br.outputs['Color']
        cl=g.noise(g.warp(v,.5,.9),.55,8,.66); pit=g.noise(v,7,5,.75); pits=g.math('MULTIPLY',g.math('SUBTRACT',pit,.60),9,clamp=True); stain=g.noise(v,.21,5,.62)
        col=g.ramp(cl,[(.28,(.27,.215,.15)),(.5,(.42,.355,.265)),(.72,(.56,.49,.385))]); col=g.mix(.20,col,g.mix(each,(.30,.23,.155),(.62,.55,.45))); col=g.mix(g.ramp(stain,[(.45,(0,0,0)),(.72,(.55,.55,.55))]),col,(.20,.15,.098)); col=g.mix(g.math('MULTIPLY',pits,.5),col,(.12,.09,.06)); col=g.mix(joint,col,(.040,.030,.021))
        r=g.math('MULTIPLY_ADD',pit,.3,.45); h=g.math('SUBTRACT',g.math('ADD',g.math('MULTIPLY',cl,.9),g.math('MULTIPLY',pit,.22)),g.math('ADD',g.math('MULTIPLY',joint,1.6),g.math('MULTIPLY',pits,.35))); B=((h,.85,.11),)
    g.l(g.mix(k,slate_,col),g.b.inputs['Base Color']); g.l(g.math('ADD',g.math('MULTIPLY',rs,g.math('SUBTRACT',1,k)),g.math('MULTIPLY',r,k)),g.b.inputs['Roughness']); g.bump(*B); g.b.id_data.nodes['Bump'] ; g.l(k,[n_ for n_ in g.t.nodes if n_.type=='BUMP'][0].inputs['Strength']); return g.m
def baked(name,sss=0,wobble=0,attr=False,ior=1.5,tint=0,**kw):
    """the finished surface: colour and roughness were worked out once and stored, so each frame only has to look them up"""
    g=G(name)
    if attr:
        g.l(g.n('Attribute',attribute_name='col').outputs['Color'],g.b.inputs['Base Color']); g.l(g.n('Attribute',attribute_name='rgh').outputs['Fac'],g.b.inputs['Roughness'])
    else:
        for k,sock in(('col','Base Color'),('rgh','Roughness')): x=g.n('TexImage'); x.image=bpy.data.images.load(f'{BK}/{name}_{k}.png'); x.interpolation='Linear'; g.l(x.outputs[0],g.b.inputs[sock]); x.image.colorspace_settings.name='sRGB' if k=='col' else 'Non-Color'; x.extension='REPEAT'
    if tint: L=g.b.inputs['Base Color'].links[0]; q=L.from_socket; g.t.links.remove(L); g.l(g.mix(1.,q,(tint,)*3,'MULTIPLY'),g.b.inputs['Base Color'])
    g.set(IOR=ior,Subsurface_Weight=sss,**kw); g.b.subsurface_method='RANDOM_WALK'; g.b.inputs['Subsurface Radius'].default_value=(1,.74,.55); g.b.inputs['Subsurface Scale'].default_value=.07
    if wobble: g.bump((g.noise(g.vec(spread=0),2.7,1,.5),wobble,.02))
    return g
BK=CACHE
def bake(o,name,res,verts=False):
    """work out the procedural stone for one object and store it as pictures (or on the vertices of the knight)"""
    if (verts and os.path.exists(f'{BK}/{name}.npz')) or (not verts and os.path.exists(f'{BK}/{name}_rgh.png')): return
    print('bake',name,flush=True); keep=c.samples; c.samples=2; c.use_denoising=False; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; res_={}
    for k in('col','rgh'):
        if verts: at=o.data.color_attributes.new(k,'FLOAT_COLOR','POINT'); o.data.color_attributes.active_color=at
        else: im=bpy.data.images.new(name+k,*res); im.colorspace_settings.name='sRGB' if k=='col' else 'Non-Color'
        tmp=[]
        for sl in o.material_slots:
            g=BY[sl.material.name]; e=g.n('Emission'); q=g.col if k=='col' else g.rough; g.l(q,e.inputs[0]); g.l(e.outputs[0],g.out.inputs[0]); tmp.append((g,e))
            if not verts: ti=g.n('TexImage'); ti.image=im; g.t.nodes.active=ti; tmp.append((g,ti))
        bpy.ops.object.bake(type='EMIT',target='VERTEX_COLORS' if verts else 'IMAGE_TEXTURES',margin=6)
        for g,n_ in tmp: g.t.nodes.remove(n_)
        if verts: a_=np.empty(len(o.data.vertices)*4,np.float32); at.data.foreach_get('color',a_); res_[k]=a_.reshape(-1,4)
        else: im.filepath_raw=f'{BK}/{name}_{k}.png'; im.file_format='PNG'; im.save()
    if verts: np.savez(f'{BK}/{name}.npz',**res_)
    c.samples=keep; c.use_denoising=True
M_W=marble('marble',(.83,.785,.71),(.235,.225,.225),.21,.55,1.35,.55); M_K=marble('knight',(.78,.725,.645),(.15,.14,.14),.25,.45,1.7,1.0,True,1.45)
M_B=obsidian('obsidian'); M_LS=marble('light square',(.60,.565,.505),(.13,.125,.125),.17,.12,.95,0,False,1.15); M_BR=metal('brass',(.26,.13,.045),(.93,.60,.25),.22); M_F=cloth()
g=G('dark square'); v=g.vec((1,1,1),rot=(.2,.1,.6)); w=g.warp(v,1.5,.7); V=g.math('MULTIPLY',g.vein(w,1.1,.022,6,.6),g.ramp(g.noise(v,1.1,3),[(.44,(0,0,0)),(.60,(1,1,1))])); V2=g.math('MULTIPLY',g.vein(g.warp(v,5,.25),3.2,.013,4,.6),.38)
g.col=(g.mix(g.math('MAXIMUM',V,V2),g.ramp(g.noise(w,2.5,7,.6),[(.35,(.008,.009,.010)),(.7,(.024,.024,.025))]),(.30,.265,.225))); sm=g.noise(v,2.7,6,.68); g.rough=g.math('MULTIPLY_ADD',sm,.30,.02); M_DS=g
g=G('frame'); v=g.vec(spread=11); w=g.warp(v,1.1,.8); V=g.vein(w,1.0,.016,6,.6); g.col=(g.mix(g.math('MULTIPLY',V,.6),g.ramp(g.noise(w,3,8,.65),[(.35,(.006,.010,.009)),(.7,(.022,.032,.028))]),(.13,.155,.135))); sm=g.noise(v,2.2,6,.68); g.rough=g.math('MULTIPLY_ADD',sm,.35,.05); M_FR=g
g=G('grout'); g.set(Base_Color=(.012,.010,.009,1),Roughness=.9); M_G=g.m; M_T=ground(arg('ground','wood')); BY={g_.m.name:g_ for g_ in(M_W,M_K,M_B,M_LS,M_DS,M_FR)}; M_W,M_K,M_B,M_LS,M_DS,M_FR=[g_.m for g_ in(M_W,M_K,M_B,M_LS,M_DS,M_FR)]; STONE=(M_W,M_K,M_B)

# ---------- shapes ----------
def link(name,me,mats):
    for m in mats: me.materials.append(m)
    o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); return o
def fillet(P,n=5):
    """[(r,z,f)] to a smooth outline: f is the radius each corner is rounded by, so every edge has a bevel that can catch the light"""
    out=[]
    for i,p in enumerate(P):
        f=p[2] if len(p)>2 else 0; q=np.array(p[:2],float)
        if f and 0<i<len(P)-1:
            a=np.array(P[i-1][:2],float)-q; b=np.array(P[i+1][:2],float)-q; la,lb=np.hypot(*a),np.hypot(*b); f=min(f,la*.48,lb*.48); a,b=q+a/la*f,q+b/lb*f
            for t in np.linspace(0,1,n): out.append((1-t)**2*a+2*t*(1-t)*q+t*t*b)
        else: out.append(q)
    return out
def bez(p0,p1,p2,n=16): p0,p1,p2=map(np.array,(p0,p1,p2)); return [tuple((1-t)**2*p0+2*t*(1-t)*p1+t*t*p2) for t in np.linspace(0,1,n)]
def dense(P,step=.012):
    out=[P[0]]
    for a,b in zip(P,P[1:]):
        k=max(1,int(np.ceil(np.hypot(*(np.array(b)-a))/step)))
        for i in range(1,k+1): out.append(a+(np.array(b)-a)*i/k)
    return np.array(out)
SEG=192; TH=np.arange(SEG)*2*np.pi/SEG
def poly(n,soft=26,tw=0):
    """radius of a rounded n-sided bar, 1 at the corners"""
    a=np.stack([np.cos(TH+tw-2*np.pi*k/n) for k in range(n)]); return (np.cos(np.pi/n)*1.0)/(np.sum(np.clip(a,0,None)**soft,0)**(1/soft))
def turn(name,prof,shape=None,mat=None,chips=0,seed=0,link_=True):
    """turn an outline on the lathe; shape(r,z,theta)->(r,z) carves it"""
    P=dense(prof); r=np.repeat(P[:,:1],SEG,1); z=np.repeat(P[:,1:],SEG,1)
    if shape: r,z=shape(r,z,np.broadcast_to(TH,r.shape))
    V=np.stack([r*np.cos(TH),r*np.sin(TH),z],-1)
    R=np.random.default_rng(seed)
    if chips:                                                                                 # flakes knocked off the edges: flatten the surface onto a small random plane
        d1=np.gradient(P,axis=0); d1/=np.linalg.norm(d1,axis=1)[:,None]+1e-9; cu=np.linalg.norm(np.gradient(d1,axis=0),axis=1); pr=cu*P[:,0]**1.5; pr/=pr.sum()
        for _ in range(chips):
            i,j=R.choice(len(P),p=pr),R.integers(SEG); ctr=V[i,j].copy(); ra=.016+.034*R.random()**2.2; n=np.array([np.cos(TH[j]),np.sin(TH[j]),(R.random()-.35)*1.6])+R.normal(0,.3,3); n/=np.linalg.norm(n); d=V-ctr; l=np.linalg.norm(d,axis=-1); h=(d@n)+ra*.32+.10*ra*np.sin(d[...,2]*95+d[...,0]*70); k=(l<ra*1.5)&(h>0); V[k]-=(h[k][:,None]*n)
    n=len(P); idx=np.arange(n*SEG).reshape(n,SEG); F=np.stack([idx[:-1],np.roll(idx[:-1],-1,1),np.roll(idx[1:],-1,1),idx[1:]],-1).reshape(-1,4)
    me=bpy.data.meshes.new(name); me.from_pydata(V.reshape(-1,3),[],F.tolist()); arc_=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; arc_/=arc_[-1]; ii,jj=np.meshgrid(np.arange(n-1),np.arange(SEG),indexing='ij'); uv=np.stack([np.stack([jj/SEG,arc_[ii]],-1),np.stack([(jj+1)/SEG,arc_[ii]],-1),np.stack([(jj+1)/SEG,arc_[ii+1]],-1),np.stack([jj/SEG,arc_[ii+1]],-1)],2); me.uv_layers.new(name='UVMap').data.foreach_set('uv',uv.reshape(-1).astype(np.float32)); me.polygons.foreach_set('use_smooth',np.ones(len(F),bool)); me.set_sharp_from_angle(angle=math.radians(38)); me.update(); me.materials.append(mat); return me
def foot(R,neck):
    """the foot every piece shares: plinth, a groove for the brass band, and a cove"""
    return [(0.001,.02),(R-.02,.02,.006),(R,.035,.012),(R,.105,.02),(R-.028,.118,.006),(R-.028,.142,.006),(R-.012,.152,.008),(R-.022,.185,.014)]+bez((R-.055,.192),(neck+.035,.205),(neck+.012,.285),12)
def blend(z,a,b): t=np.clip((z-a)/(b-a),0,1); return t*t*(3-2*t)
def facet(n,z0,z1,soft=26,tw=0.,ease=.05,k=1.):
    p=poly(n,soft)
    def f(r,z,t):
        m=k*blend(z,z0,z0+ease)*(1-blend(z,z1-ease,z1))
        if tw:
            a=t+tw*(z-z0); q=np.stack([np.cos(a-2*np.pi*i/n) for i in range(n)]); pp=np.cos(np.pi/n)/(np.sum(np.clip(q,0,None)**soft,0)**(1/soft))
        else: pp=p
        return r*(1+(pp-1)*m),z
    return f
def compose(*fs):
    def f(r,z,t):
        for g_ in fs: r,z=g_(r,z,t)
        return r,z
    return f
PIECES={}
def stone(me,res=(1536,1024)):
    """swap the procedural stone on a finished shape for its baked copy"""
    k=me.materials[0]; me.attributes.new('rnd','FLOAT','POINT').data.foreach_set('value',np.full(len(me.vertices),(sum(map(ord,me.name))*.137)%1,np.float32)); o=bpy.data.objects.new('bake',me); sc.collection.objects.link(o); bake(o,me.name,res); bpy.data.objects.remove(o)
    me.materials[0]=baked(me.name,.55 if k is not M_B else 0,ior=1.5 if k is not M_B else 1.52,**({'Specular_IOR_Level':.62,'tint':.5} if k is M_B else {})).m; return me
def piece(kind,R,neck,upper,shape,chips,extra=lambda side:[]):
    for side,mat in(('w',M_W),('b',M_B)):
        prof=fillet(foot(R,neck)+upper); parts=[stone(turn(f'{kind}_{side}',prof,shape,mat,chips,(side=='b')*50+len(kind)))]
        parts.append(turn('band',fillet([(R-.05,.116),(R-.012,.118,.008),(R-.010,.130,.008),(R-.012,.142,.008),(R-.05,.144)],5),None,M_BR)); parts.append(turn('felt',fillet([(.001,0),(R-.03,0,.006),(R-.026,.021,.004),(.001,.022)]),None,M_F)); parts+=extra(side); PIECES[kind,side]=parts
# pawn: a hooded sentry
piece('pawn',.335,.175,[*bez((.165,.33),(.105,.47),(.112,.60),18),(.118,.622,.01),(.178,.640,.012),(.186,.662,.012),(.150,.686,.012),(.122,.694,.008),*bez((.136,.715),(.205,.765),(.182,.845),14),*bez((.176,.862),(.135,.945),(.040,.985),14),*bez((.030,.992),(.018,1.008),(.001,1.012),6)],
      compose(facet(8,.29,.615,30),lambda r,z,t:(r-.012*np.exp(-((z-.795)/.009)**2),z)),7)
# rook: a keep with cut stone courses, arrow slits and a hollow top
def keep(r,z,t):
    m=blend(z,.30,.33)*(1-blend(z,.80,.83)); r=r*(1+(poly(8,34)-1)*m); row=np.floor((z-.33)/.082); fz=np.abs((z-.33)/.082-np.round((z-.33)/.082))*.082; j=((t/(2*np.pi)*16+.5*(row%2))%1); fj=np.minimum(j,1-j)*(2*np.pi/16)*r
    g_=np.maximum(np.clip(1-fz/.009,0,1),np.clip(1-fj/.009,0,1)); r=r-.007*g_*m; a=(t+np.pi/8*0)%(np.pi/2); a=np.minimum(a,np.pi/2-a)*r; slit=np.clip((.021-a)/.006,0,1)*np.clip((.085-np.abs(z-.60))/.008,0,1); return r-.075*slit*m,z
def merlons(side):
    mat=M_W if side=='w' else M_B; bm=bmesh.new(); k=8; uvl=bm.loops.layers.uv.new('UVMap')
    for i in range(k):
        a0,a1=2*np.pi*(i+.16)/k,2*np.pi*(i+.84)/k; vs=[[[bm.verts.new((r*math.cos(a),r*math.sin(a),z)) for a in np.linspace(a0,a1,7)] for r in(.212,.318)] for z in(.925,1.075)]
        for u in range(6): bm.faces.new((vs[1][0][u],vs[1][1][u],vs[1][1][u+1],vs[1][0][u+1])); bm.faces.new((vs[0][1][u],vs[0][1][u+1],vs[1][1][u+1],vs[1][1][u])); bm.faces.new((vs[0][0][u+1],vs[0][0][u],vs[1][0][u],vs[1][0][u+1])); bm.faces.new((vs[0][0][u],vs[0][0][u+1],vs[0][1][u+1],vs[0][1][u]))
        for e in(0,6): bm.faces.new([vs[0][0][e],vs[0][1][e],vs[1][1][e],vs[1][0][e]][::1 if e==0 else -1])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); es=[e for e in bm.edges if e.calc_face_angle(0)>.6]; bmesh.ops.bevel(bm,geom=es,offset=.012,segments=3,affect='EDGES',profile=.6); 
    for f_ in bm.faces:
        a_=[math.atan2(l.vert.co.y,l.vert.co.x)/(2*math.pi)%1 for l in f_.loops]
        for l,q_ in zip(f_.loops,a_):
            if max(a_)-min(a_)>.5 and q_<.5: q_+=1
            l[uvl].uv=(q_,((l.vert.co.z-.92)+(math.hypot(l.vert.co.x,l.vert.co.y)-.2)*(1 if l.vert.co.z>1 else -.0)+.02)/.34)
    me=bpy.data.meshes.new('merlons_'+side); bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool)); me.set_sharp_from_angle(angle=math.radians(40)); me.materials.append(mat); return [stone(me,(1024,512))]
piece('rook',.385,.275,[(.272,.31),(.243,.80),*bez((.243,.825),(.262,.850),(.318,.862),8),(.330,.880,.012),(.330,.930,.012),(.205,.930,.01),(.200,.80,.02),(.001,.80)],keep,8,merlons)
# bishop: a hood split by one long cut, on a twisted stem
def hood(r,z,t):
    x,y=r*np.cos(t),r*np.sin(t); d=(z-1.115)*.72-(x)*.69; m=np.clip((.021-np.abs(d))/.005,0,1)*np.clip((x+.055)/.01,0,1)*(z>.93); return r*(1-m*.72),z
piece('bishop',.36,.19,[*bez((.178,.34),(.095,.55),(.104,.80),24),(.110,.822,.01),(.190,.836,.012),(.200,.856,.012),(.160,.876,.01),(.130,.888,.01),(.146,.908,.01),(.118,.926,.008),*bez((.128,.945),(.232,1.03),(.166,1.17),18),*bez((.158,1.188),(.105,1.305),(.040,1.372),14),(.030,1.385,.006),*bez((.050,1.395),(.056,1.43),(.001,1.445),8)],compose(facet(6,.30,.815,18,2.6,.08),hood),7)
# queen: fluted column, open crown of eight blades
def crown(r,z,t):
    k=blend(z,1.27,1.50); w=np.abs(np.cos(4*t))**1.5; return r*(1+.10*k*(w-.5)),z+(.115*w-.05)*k*(r>.155)
def flute(n,z0,z1,dep):
    def f(r,z,t): m=blend(z,z0,z0+.05)*(1-blend(z,z1-.05,z1)); return r*(1-dep*m*np.abs(np.sin(n*t/2))**.8),z
    return f
piece('queen',.395,.215,[*bez((.200,.34),(.112,.66),(.118,1.04),30),(.124,1.062,.01),(.205,1.078,.012),(.216,1.098,.012),(.172,1.120,.01),(.134,1.132,.01),(.156,1.156,.012),(.126,1.180,.01),*bez((.130,1.20),(.150,1.36),(.262,1.500),18),(.268,1.508,.004),(.250,1.508,.004),*bez((.236,1.490),(.170,1.40),(.120,1.405),12),*bez((.118,1.42),(.112,1.50),(.045,1.528),8),(.034,1.540,.004),*bez((.062,1.553),(.074,1.625),(.001,1.645),12)],compose(flute(12,.30,1.05,.17),crown),8)
# king: the tallest standing stone, closed crown, brass point
def ribs(r,z,t):
    k=blend(z,1.36,1.42)*(1-blend(z,1.64,1.70)); return r*(1-.13*k*(1-np.abs(np.cos(4*t))**6)),z
def point(side):
    me=turn('point',fillet([(.052,1.665),(.056,1.690,.006),(.034,1.702,.004),(.030,1.716,.004),(.074,1.800,.004),(.001,1.945)]),facet(6,1.700,2.1,60,0,.01),M_BR); return [me]
piece('king',.415,.25,[*bez((.236,.34),(.150,.70),(.150,1.12),30),(.156,1.140,.01),(.236,1.156,.014),(.250,1.180,.014),(.250,1.196,.012),(.196,1.216,.01),(.160,1.228,.01),*bez((.160,1.25),(.170,1.36),(.246,1.440),12),(.262,1.452,.01),(.262,1.488,.01),(.244,1.500,.01),*bez((.238,1.510),(.225,1.64),(.056,1.690),16),(.001,1.690)],compose(facet(8,.29,1.135,34),ribs),10,point)
# ---------- the knight: sculpted as a signed distance field. x = forward, y = across, z = up. 1 unit = 1 square ----------
def _hash(i,j,k,s): 
    n=(i*73856093)^(j*19349663)^(k*83492791)^(s*2654435); n=(n^(n>>13))*1274126177; return ((n^(n>>16))&0xffff).astype(np.float32)/65535
def noise(x,y,z,f,s=0):
    x,y,z=x*f+100,y*f+100,z*f+100; i,j,k=[np.floor(a).astype(np.int64) for a in(x,y,z)]; u,v,w=[(a-b).astype(np.float32) for a,b in((x,i),(y,j),(z,k))]
    u,v,w=[t*t*(3-2*t) for t in(u,v,w)]; r=0
    for a in(0,1):
        for b in(0,1):
            for c in(0,1): r=r+_hash(i+a,j+b,k+c,s)*(u if a else 1-u)*(v if b else 1-v)*(w if c else 1-w)
    return r*2-1
def fbm(x,y,z,f,s=0,o=3): return sum(noise(x,y,z,f*2**i,s+i)*.5**i for i in range(o))
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def cone(P,a,b,ra,rb,sq=1):
    """round cone from a to b; sq<1 flattens it across the body"""
    x,y,z=P; a=np.array(a,float); b=np.array(b,float); d=b-a; L=d@d; y=(y-a[1])/sq+a[1]
    if sq!=1: pass
    t=np.clip(((x-a[0])*d[0]+(y-a[1])*d[1]+(z-a[2])*d[2])/L,0,1); r=ra+(rb-ra)*t
    return (np.sqrt((x-a[0]-t*d[0])**2+(y-a[1]-t*d[1])**2+(z-a[2]-t*d[2])**2)-r)*(sq if sq<1 else 1)
def ell(P,c,r,rot=0):
    x,y,z=[p-q for p,q in zip(P,c)]; cs,sn=np.cos(rot),np.sin(rot); x,z=x*cs+z*sn,-x*sn+z*cs
    k=np.sqrt((x/r[0])**2+(y/r[1])**2+(z/r[2])**2); return (k-1)*min(r)
def chain(P,pts,k=.05,sq=1):
    d=None
    for (a,ra),(b,rb) in zip(pts,pts[1:]):
        c=cone(P,a,b,ra,rb,sq); d=c if d is None else smin(d,c,k)
    return d
def curve(pts,n):
    pts=np.array(pts,float); t=np.linspace(0,len(pts)-1,n); out=[]
    for u in t:
        i=min(int(u),len(pts)-2); f=u-i; p=[pts[max(0,min(len(pts)-1,i+d))] for d in(-1,0,1,2)]
        out.append(.5*((2*p[1])+(-p[0]+p[2])*f+(2*p[0]-5*p[1]+4*p[2]-p[3])*f*f+(-p[0]+3*p[1]-3*p[2]+p[3])*f**3))
    return np.array(out)
CREST=[(-.235,.42),(-.30,.62),(-.295,.82),(-.225,1.02),(-.11,1.17),(.02,1.235)]
def field(x,y,z):
    P=(x,y,z); ay=np.abs(y); A=(x,ay,z)
    # neck and chest: a proud arch, deep in profile and narrow across
    d=chain(P,[((.015,0,.26),.30),((-.03,0,.44),.252),((-.09,0,.66),.195),((-.095,0,.86),.165),((-.02,0,1.02),.14)],.06,.84)
    d=smin(d,cone(A,(-.06,.10,.95),(.10,.13,.50),.055,.075),.06)   # the long neck muscle
    d=smin(d,ell(P,(.12,0,.47),(.20,.205,.20)),.10)                                     # breast
    neck=d
    # head, tucked in. it is sculpted at its own size, then scaled up about the poll
    HS=1.13; x0,y0_,z0=x,y,z; x=(x-.0)/HS+.0; y=y/HS; z=(z-1.10)/HS+1.10; P=(x,y,z); ay=np.abs(y); A=(x,ay,z)
    h=ell(P,(.055,0,1.055),(.165,.118,.145),-.5)
    h=smin(h,ell(P,(.068,0,.945),(.160,.112,.160)),.05)                                 # cheek plates
    h=smin(h,cone(P,(.13,0,1.045),(.375,0,.775),.098,.070,.80),.055)                     # nose bone
    h=smin(h,ell(P,(.392,0,.752),(.083,.074,.080),-.8),.04)                              # muzzle
    h=smin(h,cone(P,(.17,0,.90),(.325,0,.705),.075,.050,.85),.04)                        # lower jaw
    h=smin(h,ell(P,(.360,0,.672),(.050,.040,.034),-.5),.025)                             # chin
    d=smin(d/HS,h,.045)
    # throat groove so the cheek reads against the neck
    q=curve([(-.05,1.03),(-.075,.93),(-.03,.835),(.06,.79)],14); g=chain(A,[((a,.125,b),.012) for a,b in q],.01); d=smax(d,-g+.012,.035)
    # facial crest, brow, eye
    d=smin(d,cone(A,(.115,.093,1.00),(.27,.058,.86),.016,.007),.022)
    d=smin(d,cone(A,(.075,.100,1.105),(.20,.082,1.052),.017,.013),.018)
    d=smax(d,-ell(A,(.150,.128,1.034),(.058,.036,.038),-.55),.016)
    ball=ell(A,(.148,.076,1.036),(.043,.040,.034),-.55); iris=np.sqrt((x-.160)**2+((z-1.036)*1.15)**2); ball=ball+.0035*np.clip(1-np.abs(iris-.022)/.003,0,1)+.006*np.clip(1-iris/.011,0,1)
    F_,B_=(.198,.084,1.004),(.100,.108,1.050); q=lambda *a:[(tuple(p[:3]),p[3]) for p in curve(a,11)]; up=chain(A,q((*F_,.004),(.184,.099,1.044,.0085),(.150,.110,1.071,.0105),(.118,.112,1.066,.0085),(*B_,.005)),.006); lo=chain(A,q((*F_,.004),(.172,.100,1.005,.006),(.138,.107,1.012,.007),(*B_,.005)),.005)
    d=smin(d,ball,.003); d=smin(d,np.minimum(up,lo),.005); d=smin(d,chain(A,[((.210,.080,1.040),.006),((.165,.098,1.094),.013),((.105,.104,1.100),.010)],.01),.012)
    # nostril with a raised rim, mouth line, lips
    d=smin(d,ell(A,(.424,.050,.780),(.040,.026,.048),.25),.012)
    NOS=ell(A,(.438,.074,.782),(.016,.040,.032),.42); d=smax(d,-NOS,.005)
    m=curve([(.47,.700),(.42,.692),(.37,.690),(.328,.690)],10); w=np.linspace(.0075,.004,10)
    g=chain(P,[((a,0,b),r) for (a,b),r in zip(m,w)],.004,14); d=smax(d,-g,.008)
    for s,(a,b,c) in enumerate((((.36,.066,.80),(.30,.074,.83),.005),((.33,.072,.785),(.265,.082,.83),.005))): d=smax(d,-cone(A,a,b,c,.002),.008)
    # ears: the left is whole, the right was lost long ago
    ear=smin(cone(A,(-.030,.064,1.150),(-.030,.088,1.245),.027,.043),cone(A,(-.030,.088,1.245),(.018,.098,1.375),.043,.003),.03)
    ear=smax(ear,-smin(cone(A,(.004,.112,1.185),(.008,.124,1.255),.020,.027),cone(A,(.008,.124,1.255),(.030,.114,1.335),.027,.003),.01),.006)
    brk=(z-1.245)-.35*(x+.02)+fbm(x,y,z,22,5)*.014; ear=np.where(y<0,smax(ear,brk,.004),ear); d=smin(d,ear,.020)
    # forelock between the ears
    for a,b,c,r in(((-.02,.0,1.225),(.075,.012,1.175),(.165,.018,1.085),.034),((-.01,-.035,1.215),(.07,-.044,1.150),(.120,-.060,1.09),.026),((-.01,.035,1.215),(.06,.050,1.158),(.100,.066,1.11),.024)):
        l=smin(cone(P,a,b,r,r*.9,.8),cone(P,b,c,r*.9,.003,.8),.02); d=smin(d,l+.003*np.cos((y-a[1])*2*np.pi/.019),.006)
    d=d*HS; x,y,z=x0,y0_,z0; P=(x,y,z); ay=np.abs(y); A=(x,ay,z)
    # mane: carved in relief on the neck, in heavy locks that run back and break past the crest like a wave
    cr=curve(CREST,40); seg=np.hypot(*np.diff(cr,axis=0).T); S=np.r_[0,np.cumsum(seg)]; best=np.full(x.shape,9.,np.float32); arc=np.zeros_like(best); out=np.zeros_like(best)
    for i in range(39):
        a,b=cr[i],cr[i+1]; dv=b-a; L=dv@dv; t=((x-a[0])*dv[0]+(z-a[1])*dv[1])/L; t=np.clip(t,-9 if i==0 else 0,9 if i==38 else 1); px,pz=x-a[0]-t*dv[0],z-a[1]-t*dv[1]; r=np.hypot(px,pz); k=r<best
        best=np.where(k,r,best); arc=np.where(k,S[i]+t*seg[i],arc); out=np.where(k,(px*-dv[1]+pz*dv[0])/np.sqrt(L),out)
    core=smin(neck,chain(P,[((a+.035*np.cos(q),0,b-.02),.062) for (a,b),q in zip(cr[2::5],np.linspace(-.2,1.2,8))],.02),.03)
    rel=np.maximum(-out,0); o1=np.maximum(out,0); ph=(arc-.95*rel-1.6*rel*rel+.75*o1+.012*np.sin(rel*38))/S[-1]*8.5+.12*np.sin(arc*13); f=ph-np.floor(ph); idx=np.floor(ph)
    lock=np.sqrt(np.clip(1-(1.96*f-.98)**2,0,1)); strand=.0042*np.abs(np.sin(np.pi*(f*3+.10*np.sin(rel*30+idx))))**.6
    amt=.004+.026*lock+strand+.052*np.clip(o1/.05,0,1)*(1-f)**1.2*(.7+.3*np.sin(idx*2.2)); edge=.150+.032*lock+.016*np.sin(idx*2.7)-.05*np.clip(arc/S[-1],0,1)
    man=smax(core-amt,rel-edge,.012); man=smax(man,-(arc-.03),.02); man=smax(man,arc-S[-1]+.05,.03); d=smin(d,man*.8,.006)
    # muscle and chisel work
    d=d+.0045*np.sin((x*.8+z)*21+ay*9)*np.clip((.8-z)*4,0,1)*np.clip((z-.33)*8,0,1)*np.clip((x+.1)*8,0,1)
    d=d+fbm(x,y,z,9,11,2)*.0024+np.abs(noise(x,y,z,26,3))*.0008
    # stone foot it grows out of
    foot=smax(np.hypot(x,y)-(.325-.05*np.clip((z-.25)/.12,0,1)),z-.335,.02); d=smin(d,foot,.03)
    # battle damage: chips knocked off the edges
    for c,r,nn in(((.435,-.05,.850),.04,(.6,-.5,.62)),((.30,.17,.40),.11,(.75,.62,.2)),((.16,-.22,.60),.075,(.4,-.9,.15)),((-.10,.23,.33),.07,(-.3,.85,.45))):
        nn=np.array(nn)/np.linalg.norm(nn); loc=np.sqrt((x-c[0])**2+(y-c[1])**2+(z-c[2])**2); pl=(x-c[0])*nn[0]+(y-c[1])*nn[1]+(z-c[2])*nn[2]
        cut=pl+.012+fbm(x,y,z,14,c.__hash__()%97,3)*.012; d=np.where(loc<r*2.2,np.maximum(d,smin(cut,(r*1.5-loc),.01)),d)
    # cracks: warped sheets that wander through the stone. `gold` is the one that was mended with brass.
    wx=fbm(x,y,z,5,21,4)*.055+fbm(x,y,z,24,31,2)*.010; wy=fbm(x,y,z,6,41,4)*.05+fbm(x,y,z,26,51,2)*.009
    c1=np.abs((x-.02)*.52+(z-.69)*.85+y*.25+fbm(x,y,z,4.2,21,2)*.036+fbm(x,y,z,19,31,2)*.0075); m1=np.clip((x+.32)*9,0,1)*np.clip((.36-x)*7,0,1)*np.clip((.80-z)*9,0,1)
    c2=np.abs((x+.03)*.93-(z-.62)*.36+y*.2+wy); m2=np.clip((.60-z)*8,0,1)*np.clip((z-.30)*9,0,1)
    c3=np.abs((x-.17)*.75+(z-.55)*-.66+wx*1.2+.02); m3=np.clip((.62-z)*9,0,1)*np.clip((x+.0)*9,0,1)
    c4=np.abs((x-.335)*.85+(z-.90)*-.2+y*.55+wy*.8); m4=np.clip((z-.70)*9,0,1)*np.clip((x-.12)*12,0,1)*np.clip((y-.012)*16,0,1)
    fd=lambda c,m:np.where(m>.03,c+.010*(1-m)**2,9.); gold=fd(c1,m1); o=np.minimum(fd(c2,m2),fd(c4,m4)+.001)
    v=lambda c,w,dep:dep*np.clip(1-c/w,0,1)
    d=d+v(o,.0085,.017)+v(gold,.0115,.004)-.0042*np.clip(1-(gold/.0075)**2,0,1)
    o=np.where((np.abs(ball)<.014)&(iris<.0135),np.minimum(o,.001+iris*.42),o)
    o=np.minimum(o,np.clip(NOS,-.004,1)*.8+.006)
    return d,o,gold
def surface_nets(D,org,h):
    s=D<0; nx,ny,nz=D.shape; acc=np.zeros((nx-1,ny-1,nz-1,3),np.float32); cnt=np.zeros((nx-1,ny-1,nz-1),np.float32); C=[(a,b,c) for a in(0,1) for b in(0,1) for c in(0,1)]
    sl=lambda c:tuple(slice(o,n-1+o) for o,n in zip(c,(nx,ny,nz)))
    for a in C:
        for ax in range(3):
            if a[ax]: continue
            b=list(a); b[ax]=1; da,db=D[sl(a)],D[sl(b)]; k=(da<0)!=(db<0); t=np.where(k,da/np.where(k,da-db,1),0)
            for i in range(3): acc[...,i]+=np.where(k,a[i]+(t if i==ax else 0),0)
            cnt+=k
    act=cnt>0; ids=-np.ones(act.shape,np.int64); ids[act]=np.arange(act.sum()); I=np.argwhere(act); V=(I+acc[act]/cnt[act][:,None])*h+org; F=[]
    for ax in range(3):
        u,v=[(1,2),(2,0),(0,1)][ax]; b=[slice(None)]*3; b[ax]=slice(1,None); a_=[slice(None)]*3; a_[ax]=slice(None,-1); k=s[tuple(a_)]!=s[tuple(b)]; E=np.argwhere(k); E=E[(E[:,u]>0)&(E[:,v]>0)&(E[:,u]<D.shape[u]-1)&(E[:,v]<D.shape[v]-1)]
        inside=s[tuple(E.T)]; q=[]
        for du,dv in((1,1),(0,1),(0,0),(1,0)): e=E.copy(); e[:,u]-=du; e[:,v]-=dv; q.append(ids[tuple(e.T)])
        q=np.stack(q,1); q[~inside]=q[~inside][:,::-1]; F.append(q)
    return V.astype(np.float32),np.concatenate(F)
def build(h=.005,B=12):
    """coarse pass first, then only the blocks near the surface at full detail"""
    lo=np.array((-.46,-.36,.20)); n=(np.ceil(np.array((1.03,.72,1.26))/h/B).astype(int))*B+1; ax=[(lo[i]+np.arange(n[i])*h).astype(np.float32) for i in range(3)]
    cs=[(a[:-1:B]+B*h/2) for a in ax]; X,Y,Z=np.meshgrid(*cs,indexing='ij'); d=np.concatenate([field(*q)[0].ravel() for q in zip(*(np.array_split(a,8,0) for a in(X,Y,Z)))]).reshape(X.shape)
    D=np.repeat(np.repeat(np.repeat(d,B,0),B,1),B,2); D=np.pad(D,((0,1),)*3,mode='edge').astype(np.float32); D=np.where(np.abs(D)<1e-6,1e-6,D); O=np.full_like(D,9); Gd=np.full_like(D,9)
    near=np.repeat(np.repeat(np.repeat(np.abs(d)<B*h*1.25+.03,B,0),B,1),B,2); near=np.pad(near,((0,1),)*3,mode='edge'); I=np.argwhere(near)
    for q in np.array_split(I,max(1,len(I)//400000)): t=tuple(q.T); D[t],O[t],Gd[t]=field(*(ax[i][q[:,i]] for i in range(3)))
    D[:,:,0]=np.maximum(D[:,:,0],.01); V,F=surface_nets(D,np.array([a[0] for a in ax]),h); _,o,g=field(*V.T.astype(np.float32)); return V,F,o,g
kn=os.path.join(CACHE,'knight.npz')
if not os.path.exists(kn):
    V,F,o_,g_=build(.0034); np.savez(kn,V=V,F=F,o=o_,g=g_)
d=np.load(kn); kme=bpy.data.meshes.new('knight'); kme.from_pydata(d['V'],[],d['F'].tolist()); kme.polygons.foreach_set('use_smooth',np.ones(len(kme.polygons),bool))
for n_,v_ in(('crack',np.clip(1.15-d['o']/.0075,0,1)),('gold',np.clip((1-d['g']/.0085)*3,0,1))): kme.attributes.new(n_,'FLOAT','POINT').data.foreach_set('value',v_.astype(np.float32))
kb=kme.copy(); kb.name='knight_b'; kme.name='knight_w'
for me,m in((kme,M_K),(kb,M_B)):
    me.materials.append(m); me.attributes.new('rnd','FLOAT','POINT').data.foreach_set('value',np.full(len(me.vertices),.37,np.float32)); f_=f'{BK}/{me.name}.npz'
    if not os.path.exists(f_): o=bpy.data.objects.new('bake',me); sc.collection.objects.link(o); bake(o,me.name,None,True); bpy.data.objects.remove(o)
    q=np.load(f_)
    for k_ in('col','rgh'):
        if k_ in me.attributes: me.attributes.remove(me.attributes[k_])
        a_=me.attributes.new(k_,'FLOAT_COLOR','POINT') if k_=='col' else me.attributes.new(k_,'FLOAT','POINT'); a_.data.foreach_set('color' if k_=='col' else 'value',q[k_].ravel() if k_=='col' else q[k_][:,0].copy())
    g=baked(me.name,.45 if m is M_K else 0,0,True,tint=.5 if m is M_B else 0)
    if m is M_K:
        au=g.n('Attribute',attribute_name='gold').outputs['Fac']; o_=g.n('Attribute',attribute_name='crack').outputs['Fac']; g.l(au,g.b.inputs['Metallic']); g.l(g.math('MULTIPLY',.45,g.math('SUBTRACT',1,g.math('MAXIMUM',o_,au))),g.b.inputs['Subsurface Weight'])
    me.materials[0]=g.m
for side,me,mat in(('w',kme,M_W),('b',kb,M_B)):
    R=.385; PIECES['knight',side]=[me,stone(turn('kfoot_'+side,fillet(foot(R,.27)[:-12]+[(.325,.205,.01),(.30,.225,.01),(.001,.225)]),None,mat,9,5),(1536,384)),turn('band',fillet([(R-.05,.116),(R-.012,.118,.008),(R-.010,.130,.008),(R-.012,.142,.008),(R-.05,.144)],5),None,M_BR),turn('felt',fillet([(.001,0),(R-.03,0,.006),(R-.026,.021,.004),(.001,.022)]),None,M_F)]
def put(kind,side,x,y,rot=0,z=0):
    e=bpy.data.objects.new(f'{kind}_{side}_{x}_{y}',None); sc.collection.objects.link(e); e.location=(x,y,z); e.rotation_euler=(0,0,math.radians(rot))
    for me in PIECES[kind,side]: o=bpy.data.objects.new(me.name,me); sc.collection.objects.link(o); o.parent=e
    return e
def square(s): return 'abcdefgh'.index(s[0]),int(s[1])-1
# The position. White to play: the queen goes from d1 to d8, and it is mate.
j=lambda:float(rng.normal(0,.022))
MEN={}
for side,txt in(('w','kg1 qd1 rf1 bb3 ne5 pa2 pe4 pf2 pg2 ph3'),('b','kg8 qc3 rc2 bb7 nc4 pa6 pb5 pe6 pf7 pg7 ph7')):
    for t in txt.split():
        k={'k':'king','q':'queen','r':'rook','b':'bishop','n':'knight','p':'pawn'}[t[0]]; x,y=square(t[1:]); MEN[side+t]=put(k,side,x+(0 if t in('qd1','kg8') else j()),y+(0 if t in('qd1','kg8') else j()),{'wne5':196,'bnc4':-70}.get(side+t,float(rng.uniform(-20,20))))
QUEEN,KING=MEN['wqd1'],MEN['bkg8']
TZ=-.62
for k,s,x,y,r,lie in(('pawn','b',9.55,7.9,0,0),('rook','b',10.4,8.5,20,0),('pawn','w',11.1,7.7,60,1),('pawn','w',-2.5,2.0,0,0),('pawn','b',-2.7,5.1,-60,1),('rook','w',-3.1,3.1,30,0),('knight','w',-2.6,6.6,150,0)):
    e=put(k,s,x,y,r,TZ)
    if lie: e.rotation_euler=(math.radians(90-(6 if k=='pawn' else 5)),0,math.radians(r)); e.location.z=TZ+.335*math.cos(math.radians(6))-.02
# board
def slab(name,sx,sy,sz,bev,mat,seg=3):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=(sx,sy,sz),verts=bm.verts); bmesh.ops.bevel(bm,geom=bm.edges[:],offset=bev,segments=seg,affect='EDGES',profile=.6); me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool)); me.set_sharp_from_angle(angle=math.radians(50)); me.materials.append(mat); return me
def add(me,loc,rot=(0,0,0)): o=bpy.data.objects.new(me.name,me); sc.collection.objects.link(o); o.location=loc; o.rotation_euler=rot; return o
sq=[slab('dark',.986,.986,.2,.016,M_DS),slab('light',.986,.986,.2,.016,M_LS)]; TOP=[]
def rnd(me,v): me.attributes.new('rnd','FLOAT','POINT').data.foreach_set('value',np.full(len(me.vertices),v,np.float32)); return me
for x in range(8):
    for y in range(8): TOP.append(add(rnd(sq[(x+y)%2].copy(),rng.random()),(x,y,-.1+rng.normal(0,.0012)),(rng.normal(0,.0011),rng.normal(0,.0011),0)))
add(slab('grout',8.1,8.1,.3,.01,M_G),(3.5,3.5,-.17))
for i in range(4):
    a=i*math.pi/2; cx,cy=3.5+4.07*math.cos(a),3.5+4.07*math.sin(a); add(slab('inlay',.055,8.195,.2,.008,M_BR),(cx,cy,-.099),(0,0,a))
    bm=bmesh.new(); hw=4.115; q=[(hw,-hw),(5.0,-5.0),(5.0,5.0),(hw,hw)]; lo=[bm.verts.new((x,y,TZ)) for x,y in q]; hi=[bm.verts.new((x,y,.004)) for x,y in q]; bm.faces.new(hi); bm.faces.new(lo[::-1])
    for u in range(4): bm.faces.new((lo[u],lo[(u+1)%4],hi[(u+1)%4],hi[u]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bmesh.ops.bevel(bm,geom=bm.edges[:],offset=.022,segments=4,affect='EDGES',profile=.6); me=bpy.data.meshes.new('frame'); bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool)); me.set_sharp_from_angle(angle=math.radians(50)); me.materials.append(M_FR); TOP.append(add(rnd(me,rng.random()),(3.5,3.5,0),(0,0,a)))
bpy.ops.object.select_all(action='DESELECT')
for o in TOP: o.select_set(True)
bpy.context.view_layer.objects.active=TOP[0]; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); bpy.ops.object.join(); o=bpy.context.object; o.name='board'; me=o.data; co_=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',co_); co_=co_.reshape(-1,3); vi=np.empty(len(me.loops),np.int32); me.loops.foreach_get('vertex_index',vi); q=co_[vi]-(3.5,3.5,0); far=np.abs(q[:,:2]).max(1)>4.9
q2=q[:,:2]+np.where(far[:,None]&(np.abs(q[:,:2])>4.9),np.sign(q[:,:2])*np.clip(-q[:,2:],0,1),0); me.uv_layers.new(name='UVMap').data.foreach_set('uv',(q2/11.3+.5).astype(np.float32).ravel()); hold=MEN_ROOTS=[x for x in sc.objects if x is not o]
for x in hold: x.hide_render=True
bake(o,'board',(arg('boardres',5120),)*2)
for x in hold: x.hide_render=False
gb=baked('board',0,.05); L=gb.b.inputs['Base Color'].links[0]; q=L.from_socket; gb.t.links.remove(L); gm=gb.n('Gamma'); gb.l(q,gm.inputs[0]); gb.l(gb.math('MULTIPLY_ADD',dusk(gb),arg('lift',.80)-1,1.),gm.inputs[1]); gb.l(gm.outputs[0],gb.b.inputs['Base Color']); me.materials.clear(); me.materials.append(gb.m); me.polygons.foreach_set('material_index',np.zeros(len(me.polygons),np.int32))
bpy.ops.mesh.primitive_plane_add(size=160,location=(3.5,3.5,TZ)); bpy.context.object.data.materials.append(M_T)

# ---------- light ----------
sun=bpy.data.lights.new('sun','SUN'); so=bpy.data.objects.new('sun',sun); sc.collection.objects.link(so); sun.angle=math.radians(1.6)
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; t=wd.node_tree; bgn=t.nodes['Background']; wd.cycles.sampling_method='MANUAL'; wd.cycles.sample_map_resolution=256
class WG(G):
    def __init__(s): s.t=t
q=WG(); geo=q.n('TexCoord').outputs['Generated']; SUNV=q.n('CombineXYZ'); dot=q.n('VectorMath',operation='DOT_PRODUCT'); q.l(geo,dot.inputs[0]); q.l(SUNV.outputs[0],dot.inputs[1]); el=q.n('SeparateXYZ'); q.l(geo,el.inputs[0]); z=q.math('MAXIMUM',el.outputs[2],0)
flat=q.math('POWER',q.math('MULTIPLY_ADD',dot.outputs['Value'],.5,.5,clamp=True),13); tight=q.math('POWER',q.math('MAXIMUM',dot.outputs['Value'],0),60); low=q.math('EXPONENT',q.math('MULTIPLY',z,-5.5)); cl=q.n('Mapping'); q.l(geo,cl.inputs[0]); cl.inputs['Scale'].default_value=(1,1,5); clouds=q.math('MULTIPLY_ADD',q.noise(cl.outputs[0],2.1,3,.6,0),1.5,.25)
SKY={k:q.n('RGB') for k in('top','low','glow')}
def scaled(col,f): return q.mix(1.,col,q.mix(f,(0,0,0),(1,1,1)),'MULTIPLY')
s1=q.mix(low,SKY['top'].outputs[0],SKY['low'].outputs[0]); s1=scaled(s1,q.math('MULTIPLY',clouds,.8,clamp=True)); s2=scaled(SKY['glow'].outputs[0],q.math('MULTIPLY',flat,q.math('MULTIPLY_ADD',low,.8,.2))); s3=scaled(SKY['glow'].outputs[0],tight); q.l(q.mix(1.,q.mix(1.,s1,s2,'ADD'),s3,'ADD'),bgn.inputs[0])
for n_ in t.nodes:
    if n_.type=='MIX': n_.clamp_factor=False
# air: thin haze that the low sun can draw shafts in
g=G('air'); g.t.nodes.remove(g.b); vs=g.n('VolumePrincipled'); vs.inputs['Density'].default_value=arg('air',.012); vs.inputs['Anisotropy'].default_value=.72; vs.inputs['Color'].default_value=(1,.95,.88,1); g.l(vs.outputs[0],g.out.inputs['Volume'])
air=add(slab('air',60,60,5.2,.01,g.m,1),(3.5,3.5,TZ+2.58)); air.visible_shadow=True
def area(name,loc,target,sx,sy,power,col):
    l=bpy.data.lights.new(name,'AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=power; l.color=col; o=bpy.data.objects.new(name,l); sc.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; o.visible_volume_scatter=False; return o
cool=area('cool',(9,3.5,8),(3.5,3.5,0),9,2.2,45,(.55,.72,1)); strip=area('strip',(3.5,13,5),(4,6,.8),8,.7,40,(.62,.77,1))
# time of day: (progress, sun azimuth, sun height, sun power, sun colour, sky top, sky low, glow, exposure)
DAY=[(0,152,1.8,.5,(1,.36,.14),(.005,.009,.021),(.014,.016,.028),(.20,.065,.026)),
     (.15,147,6,5.4,(1,.47,.19),(.012,.024,.055),(.030,.034,.055),(.80,.29,.10)),
     (.42,129,11,7.6,(1,.58,.30),(.018,.034,.072),(.046,.050,.068),(.95,.40,.15)),
     (.53,133,12,7.6,(1,.59,.31),(.019,.035,.073),(.048,.052,.068),(1.0,.43,.17)),
     (.65,188,13,10.5,(1,.60,.32),(.020,.036,.074),(.052,.054,.068),(1.1,.47,.18)),
     (.86,206,16,12.5,(1,.64,.34),(.023,.040,.076),(.064,.064,.072),(1.2,.55,.22)),
     (1,220,25,15,(1,.62,.28),(.045,.060,.095),(.15,.12,.09),(1.5,.78,.34))]
GOLD=(arg('az',216),arg('el',17),arg('pw',24.),(1,.60,.27),(.050,.070,.115),(.20,.15,.10),(1.9,.95,.40))
wall=add(slab('wall',60,60,.1,.01,M_G,1),(0,0,-50)); wall.visible_camera=False; wall.visible_glossy=False; wall.visible_diffuse=False                # a wall out of sight: its shadow leaves a quiet place for the words
AIRK=[1.]
def daylight(p,over=None):
    i=max(k for k in range(len(DAY)-1) if DAY[k][0]<=p) if p<1 else len(DAY)-2; a,b=DAY[i],DAY[i+1]; u=(p-a[0])/(b[0]-a[0]); m=lambda k:tuple(lerp(x,y,u) for x,y in zip(a[k],b[k])) if isinstance(a[k],tuple) else lerp(a[k],b[k],u)
    az,hi=math.radians(m(1)),math.radians(m(2)); d=Vector((math.cos(az)*math.cos(hi),math.sin(az)*math.cos(hi),math.sin(hi))); so.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); sun.energy=m(3); sun.color=m(4)
    for k,v in enumerate(d): SUNV.inputs[k].default_value=v
    for k,n_ in((5,'top'),(6,'low'),(7,'glow')): SKY[n_].outputs[0].default_value=(*m(k),1)
    gold=smooth((p-.875)/.05); AIRK[0]=1-.62*smooth((p-.88)/.12)
    for v_ in DUSK: v_.default_value=gold
    if p>.86:
        u=(p-.86)/.14; e=smooth(u*1.15); B_=(1,206,16,12.5,(1,.64,.34),(.023,.040,.076),(.064,.064,.072),(1.2,.55,.22)); mm=lambda i:tuple(lerp(x,y,e) for x,y in zip(B_[i+1],GOLD[i])) if isinstance(GOLD[i],tuple) else lerp(B_[i+1],GOLD[i],e)
        az,hi=math.radians(mm(0)),math.radians(mm(1)); d=Vector((math.cos(az)*math.cos(hi),math.sin(az)*math.cos(hi),math.sin(hi))); so.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); sun.energy=mm(2); sun.color=mm(3)
        for k_,v_ in enumerate(d): SUNV.inputs[k_].default_value=v_
        for k_,n_ in((4,'top'),(5,'low'),(6,'glow')): SKY[n_].outputs[0].default_value=(*mm(k_),1)
    WE=arg('wall',11.2); d=(so.rotation_euler.to_matrix()@Vector((0,0,1))); side=Vector((.30,1,0) if TALL else (1,arg('wsl',.35),0)).normalized(); q_=(-d).to_track_quat('-Z','Y'); on=WE<90 and p>.875
    if on: n1=(side-d*side.dot(d)).normalized(); n2=d.cross(n1); wall.rotation_euler=Matrix((n1,n2,d)).transposed().to_euler(); wall.location=Vector((3.5,13.2,TZ) if TALL else (WE,3.5,TZ))+d*26+n1*30
    else: wall.location=(0,0,-90)
    k=.12+.88*smooth(p/.2); cool.data.energy=45*k; strip.data.energy=40*k*(1+5.5*smooth((p-.75)/.03)*(1-smooth((p-.92)/.06)) if TALL else 1)

# ---------- action ----------
KV=np.concatenate([np.array([v.co for v in me.vertices]) for me in PIECES['king','b']]); KR=.415-.02
def low_point(a,part=slice(None)): v=KV[part]; return float(np.min(np.cos(a)*v[:,2]+np.sin(a)*(v[:,0]+KR)))    # lowest vertex after tipping by a towards -x about the rim
REST=next(a for a in np.linspace(1.3,1.9,2400) if low_point(a,KV[:,2]>.6)<=low_point(a,KV[:,2]<.6))
Q0,Q1,K0,K1=.625,.745,.755,.905
def fall(u):
    """tip angle: a hesitation, the long fall, one hard knock, a small bounce"""
    hit=.66
    if u<=0: return 0
    if u<hit: s=u/hit; a=3.9; return REST*(math.exp(a*s)-1-a*s)/(math.exp(a)-1-a)
    for h0,h1,amp in((hit,.82,.075),(.82,.91,.022)):
        if u<h1: s=(u-h0)/(h1-h0); return REST-amp*4*s*(1-s)
    return REST
def action(p):
    s=smooth((p-Q0)/(Q1-Q0)); s=lerp(s,smooth(s),.25); QUEEN.location=(3+.02*math.sin(s*3.1),7*s,0); QUEEN.rotation_euler=(0,0,math.radians(18*s))
    u=(p-K0)/(K1-K0); a=fall(u); piv=Vector((6-KR,7,0)); roll=0 if u<.66 else .30*math.sin(min(1,(u-.66)/.34)*math.pi*1.35)*math.exp(-2.2*(u-.66)/.34); KING.rotation_mode='QUATERNION'; R_=Quaternion((0,1,0),-a); KING.location=piv+R_@Vector((KR,0,0)); KING.rotation_quaternion=R_@Quaternion((0,0,1),roll+.2)
    KING.location.z-=min(0,low_point(a))

# ---------- camera ----------
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co; cam.sensor_width=36; cam.dof.use_dof=True; cam.clip_start=.01; cam.clip_end=400; cam.dof.aperture_blades=9; co.rotation_mode='QUATERNION'
def aim(pos,look,lens,ap,focus=None,roll=0):
    pos,look=Vector(pos),Vector(look); co.location=pos; d=look-pos; co.rotation_quaternion=d.to_track_quat('-Z','Y')@Quaternion((0,0,1),math.radians(roll)); cam.sensor_fit='VERTICAL' if TALL else 'HORIZONTAL'; cam.lens=lens; f=Vector(focus) if focus else look; cam.dof.focus_distance=max(.05,(f-pos).dot(d.normalized())); cam.dof.aperture_fstop=lens/1000/ap
# the walk: (progress, position, look-at, lens, aperture, focus). phones get their own framing.
WALK=[(0,(8.5,-2.5,.74),(4.6,2.2,1.05),40,.055,(6,0,1.2)),(.15,(7.35,-1.95,.60),(4.3,2.2,1.0),38,.055,(5.5,0,1.0)),(.235,(5.05,-2.0,.50),(4.0,2.8,.98),34,.045,(4,3,.8)),(.31,(3.92,-.35,.48),(3.85,3.6,.96),32,.045,(4,3.5,.9)),(.38,(3.2,1.35,.58),(3.95,4.0,.90),40,.045,(4,4,.95)),
 (.445,(2.86,2.45,.72),(3.97,4.0,.90),47,.03,(3.84,3.82,.98)),(.525,(2.62,2.92,.88),(3.93,4.0,.92),50,.03,(3.80,3.85,.98)),(.595,(2.95,5.75,.76),(5.6,6.75,.92),36,.045,(5.9,6.9,1.1)),(.66,(4.75,9.55,.60),(3.75,4.6,.86),32,.05,(3.1,4.6,.9)),
 (.745,(4.65,10.5,.52),(4.60,7,.90),29,.05,(3.6,7.1,.9)),(.85,(4.55,10.2,.44),(4.50,7,.70),30,.05,(4.6,7,.5)),(.905,(4.15,9.45,.62),(4.15,7,.30),33,.05,(4.0,7,.3)),(.955,(4.7,11.2,6.6),(4.75,5.4,.1),30,.05,(4.2,6,0)),(1,(6.1,13.6,14.2),(6.1,4.05,0),32,.03,(5.95,3.75,0))]
WALK_M=[(0,(8.3,-2.7,.70),(5.2,1.9,1.22),36,.055,(6,0,1.2)),(.15,(7.3,-2.05,.58),(4.6,2.0,1.15),34,.055,(5.5,0,1.0)),(.235,(5.05,-2.0,.50),(4.0,2.8,1.12),32,.045,(4,3,.8)),(.31,(3.92,-.45,.48),(3.85,3.6,1.10),30,.045,(4,3.5,.9)),(.38,(3.15,1.2,.58),(3.95,4.0,.98),38,.045,(4,4,.95)),
 (.445,(2.70,2.15,.74),(3.90,4.0,.80),44,.03,(3.84,3.82,.98)),(.525,(2.42,2.72,.90),(3.88,4.0,.80),46,.03,(3.80,3.85,.98)),(.595,(2.85,5.55,.74),(5.6,6.75,1.02),34,.045,(5.9,6.9,1.1)),(.627,(3.35,7.25,.52),(4.25,4.9,.80),27,.045,(4,5,.7)),(.665,(3.70,8.45,.42),(3.12,3.6,.98),24,.04,(3.0,4.2,.9)),
 (.745,(3.85,8.80,.42),(3.12,7,.98),20,.04,(3.0,7.2,1.0)),(.79,(3.72,8.0,.42),(5.95,7,.98),20,.04,(5.8,7.05,1.1)),(.856,(2.50,8.30,.58),(4.47,7,.72),20,.045,(4.2,7.05,.35)),(.905,(2.85,8.8,1.9),(4.30,6.9,.05),20,.045,(4.2,7,.3)),(.955,(3.3,13.0,10.5),(3.7,5.8,0),27,.05,(4.2,6,0)),(1,(3.5,22.0,25.6),(3.5,7.1,0),32,.03,(3.5,3.5,0))]
KEY=WALK_M if TALL else WALK
def spline(p,get):
    i=max(k for k in range(len(KEY)-1) if KEY[k][0]<=p); at=lambda k:KEY[max(0,min(len(KEY)-1,k))]; X=[at(i+d)[0] for d in(-1,0,1,2)]; P=[get(at(i+d)) for d in(-1,0,1,2)]; u=(p-X[1])/(X[2]-X[1]); d=X[2]-X[1]
    d1=0 if i==0 else (P[2]-P[0])/(X[2]-X[0])*d; d2=0 if i==len(KEY)-2 else (P[3]-P[1])/(X[3]-X[1])*d; u2,u3=u*u,u*u*u; return (2*u3-3*u2+1)*P[1]+(u3-2*u2+u)*d1+(-2*u3+3*u2)*P[2]+(u3-u2)*d2
def setup(p):
    v=[[spline(p,lambda k,j=j,m=m:k[m][j]) for j in range(3)] for m in(1,2,5)]; daylight(p); action(p); aim(v[0],v[1],spline(p,lambda k:k[3]),spline(p,lambda k:k[4]),v[2])
# look-development stills: position, look-at, lens, aperture width in squares, time of day, focus
LOOK={'mend':((2.75,2.95,.86),(3.93,3.93,.66),74,.028,.47,(3.80,3.80,.66)),'crown':((4.15,8.55,1.72),(3.02,7,1.42),62,.03,.80,(3.1,7.15,1.45)),'foot':((5.05,9.35,.42),(5.95,7.05,.20),74,.035,.70,(5.9,7.4,.15))}
# ---------- rendering: the stone and the lit air are separate pictures, added together in linear light ----------
os.makedirs(OUT,exist_ok=True); isf=sc.render.image_settings; SOLID=[o for o in sc.objects if o.type=='MESH' and o is not air]; AIRW=arg('airw',400)
def shoot(stem):
    isf.file_format='OPEN_EXR'; isf.color_mode='RGB'; isf.color_depth='16'; isf.exr_codec='DWAA'
    for k in(('stone','air') if PASS=='both' else (PASS,) if PASS!='comp' else ()):
        fp=os.path.abspath(f'{OUT}/{k}/{stem}.exr')
        if os.path.exists(fp): continue
        q=k=='air'; air.hide_render=not q; f=AIRW/max(W,H) if q else 1; sc.render.resolution_x,sc.render.resolution_y=round(W*f),round(H*f); c.samples=14 if q else SPP
        if SOLID[0].is_holdout!=q:
            for o in SOLID: o.is_holdout=q
        bgn.inputs[1].default_value=0 if q else 1; T0=time.time(),time.process_time(); sc.render.filepath=fp; bpy.ops.render.render(write_still=True); print('TIME',k,stem,round(time.time()-T0[0],1),'cpu',round(time.process_time()-T0[1],1),flush=True)
    a,b=f'{OUT}/stone/{stem}.exr',f'{OUT}/air/{stem}.exr'
    if os.path.exists(a) and os.path.exists(b): develop(a,b,f'{OUT}/{stem}.png')
def pix(path):
    im=bpy.data.images.load(os.path.abspath(path)); w,h=im.size; a=np.empty(w*h*4,np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(h,w,4)[...,:3]
def blur(a,r):
    """three box blurs, close to a gaussian"""
    r=max(1,int(r)); n=2*r+1
    for ax in(0,1):
        for _ in range(3):
            p=np.concatenate([np.repeat(a.take([0],ax),r+1,ax),a,np.repeat(a.take([-1],ax),r,ax)],ax); q=np.cumsum(p,ax,dtype=np.float64); m=a.shape[ax]; a=((q.take(range(n,n+m),ax)-q.take(range(0,m),ax))/n).astype(np.float32)
    return a
def grow(a,w,h):
    y=np.clip((np.arange(h)+.5)*a.shape[0]/h-.5,0,a.shape[0]-1); x=np.clip((np.arange(w)+.5)*a.shape[1]/w-.5,0,a.shape[1]-1); y0,x0=y.astype(int),x.astype(int); y1,x1=np.minimum(y0+1,a.shape[0]-1),np.minimum(x0+1,a.shape[1]-1); fy,fx=(y-y0)[:,None,None],(x-x0)[None,:,None]
    return (a[y0][:,x0]*(1-fx)+a[y0][:,x1]*fx)*(1-fy)+(a[y1][:,x0]*(1-fx)+a[y1][:,x1]*fx)*fy
AIR_GAIN=arg('airgain',.62)
def develop(stone,air_,png):
    """add the air, let bright edges glow a little as they do in a lens, then make the print"""
    a=pix(stone); h,w=a.shape[:2]; a=a+grow(blur(pix(air_),3),w,h)*AIR_GAIN*AIRK[0]; k=4; s_=a[:h//k*k,:w//k*k].reshape(h//k,k,w//k,k,3).mean((1,3)); L=max(w,h)/k; hot=np.minimum(s_,6)*np.clip((s_.max(-1,keepdims=True)-.75)/1.2,0,1); g_=blur(hot,L/220)*.10+blur(hot,L/60)*.08+blur(hot,L/18)*.07; a=a+grow(g_,w,h)
    im=bpy.data.images.new('print',w,h,float_buffer=True); im.colorspace_settings.name='Linear Rec.709'; im.pixels.foreach_set(np.concatenate([a,np.ones((h,w,1),np.float32)],-1).astype(np.float32).ravel()); isf.file_format='PNG'; isf.color_mode='RGB'; isf.color_depth='8'; im.save_render(os.path.abspath(png),scene=sc); bpy.data.images.remove(im)
print('SETUP cpu',round(time.process_time(),1),flush=True)
if '--look' in argv:
    for n_ in arg('look','').split(','): pos,look,lens,ap,p,f=LOOK[n_]; daylight(p); action(p); aim(pos,look,lens,ap,f); shoot(n_)
    sys.exit()
if '--track' in argv:                                                                         # numbers the page needs: where the sun and the fall are on screen, where you stand on the plan
    import json; from bpy_extras.object_utils import world_to_camera_view as wcv; T=dict(sun=[],cam=[],queen=[],king=[]); hitp=K0+.66*(K1-K0)
    def see(v): bpy.context.view_layer.update(); q=wcv(sc,co,Vector(v)); return q.x,1-q.y,q.z
    for f in range(N):
        p=f/(N-1); setup(p); bpy.context.view_layer.update(); d=so.matrix_world.to_quaternion()@Vector((0,0,1)); x,y,z=see(co.location+d*300)
        if z<=0: loc=co.matrix_world.inverted().to_3x3()@d; x,y=(2.2 if loc.x>0 else -1.2),.1
        T['sun'].append([round(max(-1.2,min(2.2,x)),3),round(max(-1.5,min(1,y)),3)]); fw=co.matrix_world.to_quaternion()@Vector((0,0,-1)); T['cam'].append([round(co.location.x,2),round(co.location.y,2),round(math.degrees(math.atan2(fw.x,fw.y)))]); T['queen'].append(round(QUEEN.location.y,2)); T['king'].append(round(max(0,min(1,fall((p-K0)/(K1-K0))/REST)),2))
    setup(hitp); x,y,_=see((4.1,7,.1)); T['hit']=[round(x,3),round(y,3)]; json.dump(dict(hit=round(hitp,4),t=T),open(f'{OUT}/track.json','w'),separators=(',',':')); sys.exit()
def frames():
    if FR=='all': return range(N)
    if ':' in FR: a,b,s_=map(int,FR.split(':')); return range(a,b,s_)
    return [int(x) for x in FR.split(',')]
for f in frames():
    if os.path.exists(f'{OUT}/f{f:03d}.png') and PASS!='comp': continue
    setup(f/(N-1)); shoot(f'f{f:03d}')
