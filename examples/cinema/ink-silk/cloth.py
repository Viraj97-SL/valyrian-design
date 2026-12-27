# The dress: one grid of cloth, draped on a torso form and dropped once, kept in cache/dress.npz.
# Columns go round the body (u), rows from neckline to hem (v). The film moves the same vertices, so the ribbon can become the dress.
# The bodice is shaped by hand (gathered at one shoulder, folds crossing the body) and pinned; the skirt is left to fall and pool.
#   python cloth.py          about half an hour on four cores
import bpy, math, os, time
import numpy as np
HERE=os.path.dirname(os.path.abspath(__file__))
NU,NV=301,271                                   # 81,300 points
def nsmooth(t): t=np.clip(t,0,1); return t*t*(3-2*t)
def wrap(a): return np.angle(np.exp(1j*a))

# torso form: height, half width (x), half depth (y)
TZ=np.array([.74,.79,.84,.90,.96,1.02,1.08,1.15,1.22,1.29,1.35,1.41,1.45,1.48,1.50,1.53,1.60])
TA=np.array([.118,.150,.160,.165,.160,.132,.112,.124,.142,.150,.162,.176,.160,.108,.062,.042,.040])
TB=np.array([.088,.110,.118,.122,.118,.098,.086,.098,.120,.112,.100,.086,.072,.056,.046,.040,.038])
def torso_r(th,z):
    from scipy.interpolate import PchipInterpolator as P
    a=P(TZ,TA)(np.clip(z,.74,1.6)); b=P(TZ,TB)(np.clip(z,.74,1.6))
    return 1/np.sqrt((np.cos(th)/a)**2+(np.sin(th)/b)**2)

SEAM=math.pi/2           # the seam is at the back
def theta(): return SEAM+2*math.pi*np.arange(NU-1)/(NU-1)
def neckline(th): return 1.345+.125*np.cos(th)+.012*np.cos(2*th)
TRAIN_AT=-.70*math.pi    # the train runs out to the front and to one side
def hipline(th): return .955+.085*np.cos(th)          # the bodice ends on a diagonal, high under the gathered shoulder

def crest(x): return (1-np.abs(np.sin(x/2)))**1.6      # a soft, narrow ridge with a broad valley

def start_shape():
    th=theta(); v=np.linspace(0,1,NV)
    T,V=np.meshgrid(th,v)
    zt=neckline(T)
    d=np.abs(wrap(T-TRAIN_AT))
    train=.85*np.exp(-(d/.80)**2)
    pool=.07+.05*np.sin(5*T+1.3)*np.sin(3*T)+train
    drop=zt-.022
    s=V*(drop+pool)
    z=np.maximum(zt-s,.022)
    over=np.maximum(s-drop,0)
    zh=hipline(T)
    body=torso_r(T,z)
    # bodice: folds that radiate from the gathered shoulder and cross to the other hip
    across=np.abs(wrap(T))*.15; down=np.maximum(neckline(0)+.03-z,0)
    ang=np.arctan2(down,across+.012); far=np.hypot(down,across)
    w1=ang*19+1.4*np.sin(ang*5+2.0*wrap(T))+far*3
    bod=(.022*crest(w1)*nsmooth(far/.05)*(1-.35*nsmooth((far-.3)/.3))+.009*crest(w1*2.1+1.9+4*far))*(.65+.35*np.sin(ang*11+1.0))
    bod=bod+.022*np.exp(-(far/.085)**2)*(.4+crest(ang*34))           # the gather itself stands proud
    bodice=nsmooth((z-zh+.05)/.09)
    # skirt: uneven columns that start on the diagonal and fall straight
    k=np.clip((zh-z)/zh,0,1)
    ph=T*9+2.6*(1-k)**2*np.cos(T)+1.5*np.sin(2*T+.6)+.5*np.sin(5*T)
    col=crest(ph)*(.75+.25*np.sin(3*T+2))+.45*crest(T*17+2.3*np.sin(3*T)+1.2)
    flare=.40*k**1.25+.035*nsmooth(k*4)
    skirt=flare+col*(.010+.125*k**.8)-.05*k
    hipr=torso_r(T,np.maximum(z,zh))
    r=np.where(z>zh, body+.007, hipr+.007+skirt)+bod*bodice+over*.93
    z=z+np.where(over>0,.010*(1+np.sin(13*T+over*22))*nsmooth(over/.1),0)
    P=np.stack([r*np.cos(T),r*np.sin(T),z],-1)
    pin=nsmooth((z-zh+.045)/.07)
    pin=np.where(V<.01,1.0,pin)
    return P,T,V,pin

def build_form(seg=96):
    z=np.linspace(.74,1.585,100); th=np.linspace(0,2*math.pi,seg,endpoint=False)
    V=[]
    for zz in z:
        r=torso_r(th,np.full_like(th,zz))
        k=1.0
        if zz<.77: k=.55+.45*math.sin((zz-.74)/.03*math.pi/2)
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

def simulate(frames=80):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc=bpy.context.scene; sc.frame_start=1; sc.frame_end=frames
    P,T,V,pin=start_shape(); n=NU-1
    F=[]
    for i in range(NV-1):
        for j in range(n):
            a=i*n+j; b=i*n+(j+1)%n
            F.append((a,a+n,b+n,b))
    o=mesh('dress',P.reshape(-1,3),F)
    g=o.vertex_groups.new(name='pin')
    for i,w in enumerate(pin.ravel()):
        if w>.02: g.add([i],float(w),'REPLACE')
    fv,ff=build_form(); form=mesh('form',fv,ff)
    form.modifiers.new('col','COLLISION'); form.collision.thickness_outer=.004; form.collision.cloth_friction=6
    fl=mesh('floor',[(-4,-4,.012),(4,-4,.012),(4,4,.012),(-4,4,.012)],[(0,1,2,3)])
    fl.modifiers.new('col','COLLISION'); fl.collision.thickness_outer=.004; fl.collision.cloth_friction=25
    m=o.modifiers.new('cloth','CLOTH'); s=m.settings
    s.quality=6; s.mass=.16; s.air_damping=2.0
    s.tension_stiffness=30; s.compression_stiffness=22; s.shear_stiffness=2.5; s.bending_stiffness=.22
    s.tension_damping=14; s.compression_damping=14; s.shear_damping=6; s.bending_damping=.6
    s.vertex_group_mass='pin'
    c=m.collision_settings; c.use_collision=True; c.distance_min=.003; c.collision_quality=3
    c.use_self_collision=True; c.self_distance_min=.0028; c.self_friction=3
    m.point_cache.frame_start=1; m.point_cache.frame_end=frames
    t=time.time()
    os.makedirs(os.path.join(HERE,'cache'),exist_ok=True)
    for f in range(1,frames+1):
        sc.frame_set(f); dg=bpy.context.evaluated_depsgraph_get()
        ev=o.evaluated_get(dg).data
        co=np.empty(len(ev.vertices)*3,np.float32); ev.vertices.foreach_get('co',co)
        if f%10==0:
            print('cloth frame',f,round(time.time()-t),'s',flush=True)
            save(co.reshape(NV,n,3))

def save(co):
    P=co.astype(np.float64)
    for it in range(3):                              # only the grid-scale crumple comes out
        Q=P.copy()
        Q[1:-1]=P[1:-1]*.6+.1*(P[2:]+P[:-2]+np.roll(P,1,1)[1:-1]+np.roll(P,-1,1)[1:-1])
        Q[...,2]=np.maximum(Q[...,2],.012); P=Q
    P=np.concatenate([P,P[:,:1]],1)                  # close the seam: the last column sits on the first
    np.savez_compressed(os.path.join(HERE,'cache','dress.npz'),P=P.astype(np.float32))

if __name__=='__main__': simulate()
