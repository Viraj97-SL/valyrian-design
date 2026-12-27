# The dress: one grid of cloth, dropped once onto a torso form and kept in cache/dress.npz.
# Columns go round the body (u), rows from neckline to hem (v). The film moves the same vertices, so the ribbon can become the dress.
#   python cloth.py
import bpy, math, os, time
import numpy as np
HERE=os.path.dirname(os.path.abspath(__file__))
NU,NV=241,201
def nsmooth(t): t=np.clip(t,0,1); return t*t*(3-2*t)

# torso form: height, half width (x), half depth (y)
TZ=np.array([.84,.90,.96,1.02,1.08,1.15,1.22,1.29,1.35,1.41,1.45,1.48,1.50,1.53,1.60])
TA=np.array([.150,.165,.160,.132,.112,.124,.142,.150,.162,.176,.160,.108,.062,.042,.040])
TB=np.array([.105,.122,.118,.098,.086,.098,.120,.112,.100,.086,.072,.056,.046,.040,.038])
def torso_r(th,z):
    from scipy.interpolate import PchipInterpolator as P
    a=P(TZ,TA)(np.clip(z,.84,1.6)); b=P(TZ,TB)(np.clip(z,.84,1.6))
    return 1/np.sqrt((np.cos(th)/a)**2+(np.sin(th)/b)**2)

SEAM=math.pi/2           # the seam is at the back
def theta(): return SEAM+2*math.pi*np.arange(NU-1)/(NU-1)
def neckline(th): return 1.350+.120*np.cos(th)+.012*np.cos(2*th)

def start_shape():
    th=theta(); v=np.linspace(0,1,NV)
    T,V=np.meshgrid(th,v)
    zt=neckline(T)
    d=np.angle(np.exp(1j*(T-.45)))
    train=.78*np.exp(-(d/.80)**2)                     # the train runs out to one side and a little back
    drop=zt-.025                                      # length from neckline to the floor
    s=V*(drop+train)
    z=np.maximum(zt-s,.028)
    over=np.maximum(s-drop,0)
    body=torso_r(T,z)
    flare=.34*nsmooth((1.02-z)/1.0)**1.25
    low=nsmooth((1.05-z)/.45)
    pleat=(np.sin(13*T+2.2*np.sin(2*T)+.6*V)*.7+np.sin(23*T+1.7)*.3)
    bodice=.0045*np.sin(2*math.pi*(V*17+1.3*np.sin(T)))*nsmooth((z-1.09)/.06)*nsmooth(V/.04)   # soft ruching across the bust
    r=body+.008+flare+over*.92+pleat*(.006+.072*low)*nsmooth(V/.05)+bodice
    z=z+np.where(over>0,.012*(1+np.sin(17*T+4*over*9)),0)
    P=np.stack([r*np.cos(T),r*np.sin(T),z],-1)
    return P,T,V

def build_form(seg=96):
    z=np.linspace(.84,1.585,90); th=np.linspace(0,2*math.pi,seg,endpoint=False)
    V=[]
    for zz in z:
        r=torso_r(th,np.full_like(th,zz))
        k=1.0
        if zz<.855: k=.8+.2*(zz-.84)/.015
        V+= [(k*a*math.cos(t),k*a*math.sin(t),zz) for a,t in zip(r,th)]
    F=[]
    for i in range(len(z)-1):
        for j in range(seg):
            a=i*seg+j; b=i*seg+(j+1)%seg
            F.append((a,b,b+seg,a+seg))
    F.append(tuple(range(seg))[::-1]); F.append(tuple((len(z)-1)*seg+j for j in range(seg)))
    return V,F

def mesh(name,V,F):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(map(float,p)) for p in V],[],F); me.update()
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); return o

def simulate(frames=70):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc=bpy.context.scene; sc.frame_start=1; sc.frame_end=frames
    P,T,V=start_shape(); n=NU-1
    F=[]
    for i in range(NV-1):
        for j in range(n):
            a=i*n+j; b=i*n+(j+1)%n
            F.append((a,a+n,b+n,b))
    o=mesh('dress',P.reshape(-1,3),F)
    g=o.vertex_groups.new(name='pin')
    Z=P[...,2].ravel()
    pins=np.where((V.ravel()<.012)|(np.abs(Z-1.085)<.010)&(V.ravel()<.6))[0]
    g.add([int(i) for i in pins],1.0,'REPLACE')
    fv,ff=build_form(); form=mesh('form',fv,ff)
    form.modifiers.new('col','COLLISION'); form.collision.thickness_outer=.004; form.collision.cloth_friction=6
    fl=mesh('floor',[(-4,-4,.018),(4,-4,.018),(4,4,.018),(-4,4,.018)],[(0,1,2,3)])
    fl.modifiers.new('col','COLLISION'); fl.collision.thickness_outer=.004; fl.collision.cloth_friction=30
    m=o.modifiers.new('cloth','CLOTH'); s=m.settings
    s.quality=7; s.mass=.12; s.air_damping=2.5
    s.tension_stiffness=25; s.compression_stiffness=18; s.shear_stiffness=8; s.bending_stiffness=.25
    s.tension_damping=12; s.compression_damping=12; s.shear_damping=8; s.bending_damping=1.0
    s.vertex_group_mass='pin'
    c=m.collision_settings; c.use_collision=True; c.distance_min=.004; c.collision_quality=3
    c.use_self_collision=True; c.self_distance_min=.0035; c.self_friction=4
    m.point_cache.frame_start=1; m.point_cache.frame_end=frames
    t=time.time()
    for f in range(1,frames+1):
        sc.frame_set(f); dg=bpy.context.evaluated_depsgraph_get()
        ev=o.evaluated_get(dg).data
        co=np.empty(len(ev.vertices)*3,np.float32); ev.vertices.foreach_get('co',co)
        if f%10==0: print('cloth frame',f,round(time.time()-t),'s',flush=True)
    P=co.reshape(NV,n,3).astype(np.float64)
    # take the grid-scale crumple out, keep the folds
    for it in range(14):
        Q=P.copy()
        Q[1:-1]=P[1:-1]*.6+.1*(P[2:]+P[:-2]+np.roll(P,1,1)[1:-1]+np.roll(P,-1,1)[1:-1])
        Q[...,2]=np.maximum(Q[...,2],.016); P=Q
    P=np.concatenate([P,P[:,:1]],1)          # close the seam: the last column sits on the first
    os.makedirs(os.path.join(HERE,'cache'),exist_ok=True)
    np.savez_compressed(os.path.join(HERE,'cache','dress.npz'),P=P.astype(np.float32))

if __name__=='__main__': simulate()
