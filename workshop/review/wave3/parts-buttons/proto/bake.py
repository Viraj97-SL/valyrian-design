import numpy as np, sys
from PIL import Image, ImageFilter
rng=np.random.default_rng(7)
H=112; W=256; CAP=56          # 2x pixels; middle = 144
def sdf(w,h,r):
    y,x=np.mgrid[0:h,0:w]+.5
    qx=np.abs(x-w/2)-(w/2-r); qy=np.abs(y-h/2)-(h/2-r)
    return -(np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-r)  # + inside
def blur(a,s):
    k=int(3*s)+1; g=np.exp(-.5*(np.arange(-k,k+1)/s)**2); g/=g.sum()
    for ax in(0,1):
        p=np.pad(a,[(k,k) if i==ax else (0,0) for i in range(2)],mode='edge')
        a=np.apply_along_axis(lambda v:np.convolve(v,g,'valid'),ax,p)
    return a
def normals(h,z=1.0):
    gy,gx=np.gradient(h); n=np.dstack((-gx*z,-gy*z,np.ones_like(h))); return n/np.linalg.norm(n,axis=2,keepdims=True)
def unit(v): v=np.array(v,float); return v/np.linalg.norm(v)
L=unit((-.62,-.62,.48))
def box(r,d,w,h,soft):
    d=unit(d); u=unit(np.cross((0,0,1) if abs(d[2])<.95 else (0,1,0),d)); v=np.cross(d,u)
    z=r@d; a=(r@u)/np.maximum(z,.1); b=(r@v)/np.maximum(z,.1)
    s=lambda t:np.clip((t+soft)/(2*soft),0,1)
    return s(w-np.abs(a))*s(h-np.abs(b))*(z>0)
def light(n,spec,rough,diff=1.0,f0=.05):
    d=np.clip(n@L,0,1)*.75+.35+(-n[...,1])*.10
    flat=np.clip(L[2],0,1)*.75+.35
    ratio=1+(d/flat-1)*diff
    r=2*n[...,2:3]*n-np.array((0,0,1.))
    e=box(r,(-.6,-.62,.5),.34,.24,rough)*1.0+box(r,(.7,.65,.35),.5,.08,rough+.1)*.10
    fres=f0+(1-f0)*(1-n[...,2])**3
    return ratio, e*spec*(.35+fres*3)
def over(ratio,spec,extra_dark=0,extra_light=0):
    dark=np.clip(1-ratio,0,.92); lite=np.clip((ratio-1)*.55,0,.6)
    dark=1-(1-dark)*(1-np.clip(extra_dark,0,1)); lite=1-(1-lite)*(1-np.clip(spec,0,1))*(1-np.clip(extra_light,0,1))
    a=1-(1-dark)*(1-lite); c=lite/np.maximum(a,1e-5)
    return np.dstack((c,c,c,a))
def save(name,rgba,q=90):
    Image.fromarray((np.clip(rgba,0,1)*255+.5).astype(np.uint8),'RGBA').save(name+'.webp',quality=q,alpha_quality=92,method=6)
def noise(n,m,lo,hi,sx=1,sy=1):   # tileable band noise, unit variance
    fy=np.fft.fftfreq(n)*n; fx=np.fft.fftfreq(m)*m; F=np.hypot(fx[None,:]*sx,fy[:,None]*sy)
    band=np.exp(-((F-(lo+hi)/2)/((hi-lo)/2+1e-6))**2)
    v=np.real(np.fft.ifft2(np.fft.fft2(rng.standard_normal((n,m)))*band)); return v/v.std()
def round_bevel(d,w,hgt): t=np.clip(d/w,0,1); return hgt*np.sqrt(1-(1-t)**2)
def dome(w,h,a): y=(np.arange(h)+.5)/h*2-1; return np.tile((a*(1-y*y))[:,None],(1,w))

def nine(name,r,bevel,hgt,spec,rough,dm=8,diff=1.0,f0=.05,extra=None):
    d=sdf(W,H,r); h=blur(round_bevel(d,bevel,hgt),1.0)+dome(W,H,dm)
    ratio,sp=light(normals(h),spec,rough,diff,f0)
    ex=extra(d) if extra else {}
    o=over(ratio,sp,ex.get('dark',0),ex.get('light',0)); o[...,3]*=np.clip(d,0,1); save(name,o)

# periodic noise over the 144 px middle, so round-repeat joins
def mid(lo,hi):
    p=noise(H,144,lo,hi); return np.tile(p,(1,3))[:,144-CAP:144-CAP+W]
def rgba(col,a): o=np.zeros(a.shape+(4,)); o[...,:3]=col; o[...,3]=np.clip(a,0,1); return o
def comp(o,col,m):
    m=np.clip(m,0,1); a=m+o[...,3]*(1-m)
    o[...,:3]=(np.asarray(col)*m[...,None]+o[...,:3]*(o[...,3]*(1-m))[...,None])/np.maximum(a,1e-5)[...,None]; o[...,3]=a; return o

nine('anod',14,6,4,.45,.14,2,.9,f0=.3)
nine('rubber',48,30,18,.07,.4,3,.95)
nine('wood',18,14,10,.1,.3,1,1.2,extra=lambda d:{'dark':np.exp(-((d-19)/3.4)**2)*.5,'light':np.exp(-((d-24.5)/2)**2)*.28})
nine('paper',10,4,2.6,.02,.5,0,1.5,extra=lambda d:{'dark':np.clip(1-d/2,0,1)*.1})
nine('felt',26,12,6,0,.5,1.5,.7)
nine('matt',22,7,4,.10,.3,2,.55,extra=lambda d:{'light':np.clip(1.6-np.abs(d-1),0,1)*np.clip(1.1-(np.mgrid[0:H,0:W][0]/H),0,1)*.30})
nine('ground',20,9,5,.12,.3,0,.45,extra=lambda d:{'light':np.clip(1-d/9,0,1)*.22+np.clip(1.5-np.abs(d-9),0,1)*.35,'dark':np.clip(1.3-np.abs(d-10.8),0,1)*.10})
nine('frost',28,7,5,.35,.06,0,.2,extra=lambda d:{'light':np.clip(1.4-np.abs(d-1.2),0,1)*np.linspace(.7,.15,H)[:,None]})

# glazed ceramic: bare clay at the rim, a thin glaze that thins on the shoulder and pools inside it
d=sdf(W,H,30); wob=mid(3,7)*.55+mid(10,20)*.2
edge=d+wob
h=blur(round_bevel(d,18,11),1.2)+blur(mid(2,4),5)*.3
n=normals(h); ratio,sp=light(n,.55,.015,.75)
o=over(ratio,sp*0)
o=comp(o,(.93,.90,.82),np.exp(-((edge-8)/2.6)**2)*.34)            # thin glaze lets the body show
o=comp(o,(.02,.05,.06),np.exp(-((edge-15)/5)**2)*.34+np.clip(mid(2,4)-.5,0,2)*.035*(d>8))  # pooled, and uneven
clay=np.clip(5.5-edge,0,1); speck=np.clip(mid(30,55)-1.3,0,1)
lit=np.clip(ratio,.55,1.3)[...,None]; body=np.clip((np.array((.80,.67,.50))*(1-speck[...,None]*.55))*lit+mid(40,70)[...,None]*.025,0,1)
o[...,:3]=o[...,:3]*(1-clay[...,None])+body*clay[...,None]; o[...,3]=o[...,3]*(1-clay)+clay
o=comp(o,(.2,.12,.05),np.exp(-((edge-6)/.8)**2)*.3)
o=comp(o,(1,1,1),sp*(1-clay)*1.3)
o[...,3]*=np.clip(d,0,1); save('glaze',o)

# cast resin: deep and clear. Light enters top left and gathers bottom right; one sharp glint
d=sdf(W,H,26); h=round_bevel(d,16,11)
n=normals(h); ratio,sp=light(n,1.0,.012,.35,.04)
yy,xx=np.mgrid[0:H,0:W]+.5
toward=np.clip((n[...,0]*.6+n[...,1]*.8),0,1)      # walls facing away from the light
o=over(ratio,sp*0)
o=comp(o,(.20,.04,0),np.exp(-((d-3)/3)**2)*(1-toward)*.55+np.clip(1-d/2,0,1)*.4)
o=comp(o,(1,.80,.32),np.exp(-((d-8)/5)**2)*toward**.6*.95)
o=comp(o,(1,.97,.9),np.exp(-((d-4)/1.6)**2)*toward*.45)
glint=np.exp(-((xx-24)/13)**2-((yy-11)/2.6)**2)
glint=np.clip(glint*2.2-.25,0,1)*(d>2)
o=comp(o,(1,1,1),glint)
o[...,3]*=np.clip(d,0,1); save('resin',o)

# the thing cast inside: a pressed sprig
from PIL import ImageDraw
S=4; im=Image.new('RGBA',(96*S,112*S),(0,0,0,0)); dr=ImageDraw.Draw(im)
def bez(p0,p1,p2,t): return tuple((1-t)**2*a+2*(1-t)*t*b+t*t*c for a,b,c in zip(p0,p1,p2))
P=((34,100),(42,62),(66,14))
dr.line([tuple(v*S for v in bez(*P,i/30)) for i in range(31)],fill=(74,62,20,255),width=2*S)
def leaf(x,y,a,l,col):
    pts=[]
    for k,sg in ((range(0,11),1),(range(10,-1,-1),-1)):
        for i in k:
            t=i/10; u=t*l; v=sg*np.sin(np.pi*t)**.9*l*.22
            pts.append(((x+np.cos(a)*u-np.sin(a)*v)*S,(y+np.sin(a)*u+np.cos(a)*v)*S))
    dr.polygon(pts,fill=col); dr.line([(x*S,y*S),((x+np.cos(a)*l*.9)*S,(y+np.sin(a)*l*.9)*S)],fill=(150,128,52,255),width=S//2)
for i,t in enumerate((.18,.34,.5,.66,.82)):
    x,y=bez(*P,t); l=27-i*3.5
    leaf(x,y,-2.6+i*.12,l,(92,86,30,255)); leaf(x,y,-.25+i*-.12,l*.92,(112,92,28,255))
leaf(*bez(*P,.97),-1.15,16,(120,100,34,255))
for _ in range(16):
    x,y=rng.random()*80+8,rng.random()*96+8; r=rng.random()*1.3+.5
    dr.polygon([((x+np.cos(q)*r*rng.uniform(.6,1.6))*S,(y+np.sin(q)*r*rng.uniform(.6,1.6))*S) for q in np.linspace(0,6.28,6)],fill=(255,214,110,230))
im=im.resize((96,112),Image.LANCZOS)
al=np.array(im,float)[...,3]/255
sh=Image.fromarray((np.roll(np.roll(blur(al,2.2),7,0),7,1)*140).astype(np.uint8))
base=Image.new('RGBA',(96,112),(90,30,0,0)); base.putalpha(sh); base.alpha_composite(im); base.save('sprig.webp',quality=85,method=6)

# stamped tin: rolled rim, a pressed bead, paint rubbed to bare metal at the edge
d=sdf(W,H,22); h=round_bevel(d,9,7)+5*np.exp(-((d-17)/4.5)**2)+dome(W,H,1)
ratio,sp=light(normals(h),.75,.09,1.0,.25); o=over(ratio,sp)
wear=np.clip((noise(H,W,6,30)*.5+noise(H,W,30,60)*.35+(9-d)*.28-.5),0,1)*(d<13)
metal=np.clip(.62*ratio+sp*.6,0,1)
for k,t in enumerate((.98,.97,.93)): o[...,k]=o[...,k]*(1-wear)+metal*t*wear
o[...,3]=np.maximum(o[...,3],wear*.95)*np.clip(d,0,1); save('tin',o)

# hard enamel: colour sits level inside a polished brass wall
d=sdf(W,H,56); rim=9
h=np.where(d<rim,7*np.sqrt(np.clip(1-((d-rim/2)/(rim/2))**2,0,1)),0.0); h=blur(h,.8)+np.where(d>=rim,dome(W,H,2),0)
n=normals(h); ratio,sp=light(n,.7,.02,.45); o=over(ratio,sp,np.exp(-((d-rim-2)/2.5)**2)*.4)
r=2*n[...,2:3]*n-np.array((0,0,1.))
env=.30+.5*np.clip(-(r[...,1]+r[...,0])+.3,0,1)+box(r,(-.6,-.62,.5),.4,.3,.06)*.6+box(r,(.8,.3,.5),.1,.7,.05)*.5-.22*np.exp(-((r[...,1]-.25)/.14)**2)+box(r,(0,.85,.5),.8,.2,.1)*.3
m=np.clip((rim+.8-d),0,1)
for k,t in enumerate((1.02,.80,.45)): o[...,k]=o[...,k]*(1-m)+np.clip(env*t+(env>1)*.2,0,1)*m
o[...,3]=(o[...,3]*(1-m)+m)*np.clip(d,0,1); save('enamel',o)

# stitched leather: skived edge, creased line, saddle stitches (period 24, middle 144)
d=sdf(W,H,26); h=round_bevel(d,12,7)-3.2*np.exp(-((d-14)/3)**2)+dome(W,H,1.5)
ratio,sp=light(normals(h),.18,.18); o=over(ratio,sp)
line=np.zeros((H,W)); th=np.zeros((H,W)); hole=np.zeros((H,W))
y,x=np.mgrid[0:H,0:W]+.5
def stitch(cx,cy,ang,ln=15):
    global th,hole,line
    c,s=np.cos(ang),np.sin(ang); u=(x-cx)*c+(y-cy)*s; v=-(x-cx)*s+(y-cy)*c
    cap=np.hypot(np.maximum(np.abs(u)-ln/2,0),v)
    body=np.clip(2.6-cap,0,1); th=np.where(body>th,body,th); line=np.where(body>0,np.clip(.55+.45*(-v/2.6)+.12*np.sin(u*1.3+v*2),0,1),line)
    for e in(-1,1): hole=np.maximum(hole,np.clip(3-np.hypot(u-e*(ln/2+2.5),v),0,1))
ins=14; r=26-ins
for k in range(-1,7):
    cx=CAP+12+k*24
    if CAP-6<=cx<=W-CAP+6:
        for cy in(ins,H-ins): stitch(cx,cy,-.22)
for side,sx in((0,26),(1,W-26)):
    for i,a in enumerate(np.linspace(-1.35,1.35,5)):
        px=sx+(-1 if side==0 else 1)*np.cos(a)*r; py=H/2+np.sin(a)*(H/2-ins)
        stitch(px,py,np.arctan2(np.cos(a),-np.sin(a)*(1 if side==0 else -1))-.22,12)
sh=np.roll(np.roll(blur(th,1.6),3,0),1,1)
def paint(o,m,col):
    for k in range(3): o[...,k]=o[...,k]*(1-m)+col[...,k]*m
    o[...,3]=o[...,3]*(1-m)+m
paint(o,hole*.75,np.zeros((H,W,3))+(.08,.04,.02))
paint(o,sh*.5*(1-th),np.zeros((H,W,3)))
paint(o,th,np.dstack([.30+line*.66,.25+line*.62,.18+line*.52])); o[...,3]*=np.clip(d,0,1); save('leather',o)

# --- tiles (seamless) ---
def tile(name,h,z,diff,spec=0,dark=0,q=62):
    n=normals(np.pad(h,2,mode='wrap'),z)[2:-2,2:-2]
    d=np.clip(n@L,0,1); ratio=1+(d/L[2]-1)*diff; sp=np.clip(d/L[2]-1.12,0,1)*spec
    save(name,over(ratio,sp,dark),q)
N=128
def cells(n,count):
    pts=rng.random((count,2))*n; y,x=np.mgrid[0:n,0:n]; x=x+noise(n,n,4,9)*1.6; y=y+noise(n,n,4,9)*1.6
    f1=np.full((n,n),1e9); f2=f1.copy()
    for px,py in pts:
        dx=(x-px+n/2)%n-n/2; dy=(y-py+n/2)%n-n/2; d=np.hypot(dx,dy)
        f2=np.minimum(f2,np.maximum(f1,d)); f1=np.minimum(f1,d)
    return f2-f1
c=cells(N,240); tile('t-leather',np.clip(c/3,0,1)**.6*1.5+noise(N,N,40,80)*.12,1,.34,.2,np.clip(1-c/1.6,0,1)*.08)
tile('t-rubber',noise(N,N,60,110)*.22,1,.35,0,np.clip(noise(N,N,70,120)-2.2,0,1)*.2)
tile('t-paper',noise(N,N,30,55)*.14+noise(N,N,5,10)*.14,1,.1,.07)
# felt: thousands of crossing fibres
from PIL import ImageDraw
def fibres(count,ln,w,lo,hi):
    im=Image.new('L',(N*3,N*3),128); dr=ImageDraw.Draw(im)
    for _ in range(count):
        px,py=rng.random(2)*N*2; a=rng.random()*6.283; l=ln*(.5+rng.random()); g=int(rng.integers(lo,hi))
        pts=[(px,py)]
        for s in range(3):
            a+=rng.normal()*.6; px+=np.cos(a)*l/3*2; py+=np.sin(a)*l/3*2; pts.append((px,py))
        for ox in(-N*2,0,N*2):
            for oy in(-N*2,0,N*2): dr.line([(p+ox,q+oy) for p,q in pts],fill=g,width=w)
    return np.array(im.crop((0,0,N*2,N*2)).resize((N,N),Image.LANCZOS),float)/255
f=fibres(3600,14,2,40,235)
a=(f-.5); save('t-felt',np.dstack([(a>0)*1.0]*3+[np.clip(np.abs(a)*np.where(a>0,.55,.8),0,1)]),55)
p=fibres(200,10,1,30,230)-.5; save('t-fibre',np.dstack([(p>0)*1.0]*3+[np.abs(p)*.5]),80)
# wood: warped rings plus pores, grain along x
n,m=128,384
y=np.mgrid[0:n,0:m][0]/n
warp=noise(n,m,1,3,3,1)*.35+noise(n,m,3,8,4,1)*.10
ring=np.abs(np.sin((y*7+warp)*np.pi)); late=ring**.35
pore=np.clip(noise(n,m,30,70,7,1)-.9,0,1)
g=(1-late)*.26+pore*.2+np.clip(noise(n,m,20,50,9,1),0,2)*.07
li=np.clip(noise(n,m,6,16,6,1)*.07,0,1)
save('t-wood',over(np.ones((n,m)),li*0,np.clip(g,0,.75),li),85)
# newsprint: grey fibrous stock and uneven ink
tile('t-grain',noise(N,N,45,75)*.16,1,.3)
tile('t-news',noise(N,N,40,100)*.3+noise(N,N,3,9)*.35,1,.22,0,np.clip(noise(N,N,60,120)-1.7,0,1)*.28)
m=np.clip(noise(N,N,50,100)*.6+noise(N,N,5,12)*.3-1.1,0,1)*.3; save('t-ink',np.dstack([np.ones((N,N,3))*.93,m]),80)
# resin inclusions: fine bubbles and flecks
m=np.clip(noise(N,N,55,100)-2.0,0,1)*.6; save('t-speck',np.dstack([np.zeros((N,N,3))+(.16,.11,.07),m]),85)
o=np.zeros((N,N,4))
y,x=np.mgrid[0:N,0:N]
for _ in range(90):
    px,py=rng.random(2)*N; r=.7+rng.random()**4*4
    dx=(x-px+N/2)%N-N/2; dy=(y-py+N/2)%N-N/2; d=np.hypot(dx,dy)
    ring=np.exp(-((d-r)/.7)**2)*.3; hi=np.clip(1.2-np.hypot(dx+r*.35,dy+r*.35),0,1)*.9
    o[...,:3]=np.where((hi>o[...,3])[...,None],1.0,o[...,:3]); o[...,3]=np.maximum(o[...,3],np.maximum(hi,ring*(dy<0)*.6))
    dk=ring*(dy>0); o[...,3]=np.maximum(o[...,3],dk)
save('t-resin',o,85)
brush=noise(N,N,70,120,40,1)*.55+noise(N,N,30,60,30,1)*.15
a=brush; save('t-brush',np.dstack([(a>0)*1.0]*3+[np.clip(np.abs(a)*.09,0,1)]),80)
