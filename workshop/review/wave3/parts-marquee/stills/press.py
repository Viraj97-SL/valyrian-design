from lib import *
random.seed(2)
steel=M('steel','#cfd0d2',.16,1); co=steel.coords((3,260,3)); n=steel.noise(co,1,5,.6)
steel.l(steel.ramp(n,[(.35,'#aeb0b4'),(.65,'#dcdde0')]),steel.b.inputs['Base Color']); steel.bump(n,.12,.001)
dark=M('frame','#20262a',.45,.8); dark.bump(dark.noise(dark.coords(),60,6),.3,.004)
brass=M('brass','#b78a48',.28,1)
floor=M('floor','#3a302a',.5); floor.bump(floor.noise(floor.coords(),8,7,.65),.4,.02)
obj('floor',[(-8,-6,-.75),(8,-6,-.75),(8,5,-.75),(-8,5,-.75)],[(0,1,2,3)],floor,smooth=False)
obj('back',[(-8,1.6,-2),(8,1.6,-2),(8,1.6,4),(-8,1.6,4)],[(0,1,2,3)],floor,smooth=False)
HW=.46
P=2.1; RA=.27; RB=.085
C=[]
for k in range(-2,3):
    C.append((Vector((k*P-.25,0)),RA,1)); C.append((Vector((k*P-.25+P/2,.0)),RB,-1))
def V2(a): return Vector((math.cos(a),math.sin(a)))
normals=[]
for (a,ra,sa),(b,rb,sb) in zip(C,C[1:]):
    d=b-a; th=math.atan2(d.y,d.x)+sa*math.acos((ra+rb)/d.length)
    normals.append(th)   # contact normal angle at a (from a's centre)
path=[]
def add(p):
    if not path or (p-path[-1]).length>.004: path.append(p)
for i in range(1,len(C)-1):
    (c,r,s)=C[i]; a_in=normals[i-1]+math.pi; a_out=normals[i]
    # sweep from incoming to outgoing contact, clockwise over a top roller, anticlockwise under a bottom one
    d=(a_out-a_in)%(2*math.pi)
    if s==1: d=d-2*math.pi if d>0 else d
    for k in range(41): add(c+V2(a_in+d*k/40)*(r+.006))
    nxt=C[i+1]; p0=c+V2(a_out)*(r+.006); p1=nxt[0]+V2(a_out+math.pi)*(nxt[1]+.006)
    for k in range(1,80): add(p0.lerp(p1,k/80))
S=[0]
for a,b in zip(path,path[1:]): S.append(S[-1]+(b-a).length)
def at_x(x): return min(range(len(path)),key=lambda i:abs(path[i].x-x))
# newsprint page, one long texture
px=900; L=S[-1]; Wt=int(L*px); Ht=int(2*HW*px)
im=Image.new('RGB',(Wt,Ht),(226,219,203)); d=ImageDraw.Draw(im)
ink=(28,26,25); red=(150,34,26)
heads=['Spring timetable starts Monday','Your headline goes here','Studio open late on Fridays','Sample notice: hall to reopen','Orders close at noon','A longer headline wraps itself neatly']
kick=['TRAVEL','NOTICES','EVENTS','SAMPLE','SHOP','COMMUNITY']
body='This is sample copy. Your own words are set here in narrow columns, line after line, as they would be on the press. '.split()
def wrap(s,f,w):
    out=['']
    for word in s.split():
        t=(out[-1]+' '+word).strip()
        if d.textlength(t,font=f)>w and out[-1]: out.append(word)
        else: out[-1]=t
    return out
def block(x,w,i):
    f=font('newsreader',96,800); fk=font('instrumentsans',30,700); fb=font('newsreader',27,400)
    d.text((x,70),kick[i%6],font=fk,fill=red); d.rectangle((x,112,x+w,117),fill=ink)
    y=135
    for ln in wrap(heads[i%6],f,w)[:3]: d.text((x,y),ln,font=f,fill=ink); y+=100
    y+=16; d.line((x,y,x+w,y),fill=ink,width=2); y0=y+18
    cols=3; cw=(w-(cols-1)*26)/cols; k=i*7
    for c_ in range(cols):
        y=y0; cx=x+c_*(cw+26)
        if c_: d.line((cx-13,y0,cx-13,Ht-60),fill=(120,112,100),width=1)
        line=''
        while y<Ht-80:
            word=body[k%len(body)]; t=(line+' '+word).strip()
            if d.textlength(t,font=fb)>cw: d.text((cx,y),line,font=fb,fill=(52,48,44)); y+=33; line=word
            else: line=t
            k+=1
d.rectangle((0,24,Wt,30),fill=ink); d.rectangle((0,38,Wt,41),fill=ink); d.line((0,Ht-42,Wt,Ht-42),fill=ink,width=3)
# place headlines so the middle of the view holds one
mid=S[at_x(-.25)]*px
BW=int(.9*px); gap=int(.09*px); start=(mid-BW*.5)%(BW+gap)-(BW+gap); i=0; x=start
i0=int(round((mid-BW*.5-start)/(BW+gap)))
while x<Wt:
    block(int(x),BW,(i-i0+1)%6); d.line((x+BW+gap/2,70,x+BW+gap/2,Ht-60),fill=ink,width=4); x+=BW+gap; i+=1
im.save('page.png')
pm=paper('news','page.png',.82,.0009)
n=len(path); ny=24
def pt(u,v):
    i=min(n-1,int(round(u*(n-1)))); p=path[i]
    return Vector((p.x,(v-.5)*2*HW,p.y+.0015*math.sin(v*11+p.x*3)))
V=[];U=[];F=[]
for i in range(n):
    for j in range(ny+1):
        V.append(pt(i/(n-1),j/ny)); U.append((S[i]/L,j/ny))
for i in range(n-1):
    for j in range(ny):
        a=i*(ny+1)+j; F.append((a,a+ny+1,a+ny+2,a+1))
obj('web',V,F,pm,U,solid=.002,sharp=60)
def roller(c,r):
    cx,cz=c.x,c.y
    def cyl(y0,y1,rad,mat,bev=.008):
        tube('c',[(cx,y0,cz),(cx,y0+(y1-y0)*.5,cz),(cx,y1,cz)],rad,mat,96)
        o=sc.collection.objects[-1]; md=o.modifiers.new('b','BEVEL'); md.width=bev; md.segments=3; md.limit_method='ANGLE'; md.angle_limit=math.radians(50)
    cyl(-HW-.06,HW+.06,r,steel,.014); cyl(-HW-.13,-HW-.06,r*.36,brass); cyl(-HW-.17,-HW-.13,r*.17,dark,.004); cyl(HW+.06,HW+.2,r*.36,brass)
    for k in range(6):
        a=k*math.pi/3+.4
        tube('bolt',[(cx+math.cos(a)*r*.68,-HW-.075,cz+math.sin(a)*r*.68),(cx+math.cos(a)*r*.68,-HW-.045,cz+math.sin(a)*r*.68)],r*.055,dark,8)
for c,r,s in C: roller(c,r)
for y in (HW+.2,):
    obj('rail',[(-5,y,-.52),(5,y,-.52),(5,y,-.2),(-5,y,-.2),(-5,y+.08,-.52),(5,y+.08,-.52),(5,y+.08,-.2),(-5,y+.08,-.2)],[(0,1,2,3),(4,7,6,5),(3,2,6,7),(0,4,5,1)],dark,smooth=False,bevel=.01)
area((-1.6,-.3,1.7),(0,0,0),.5,2.4,48,'#ffe4c2'); area((1.8,.9,1.3),(0,0,0),3,.25,34,'#bcd4ff'); area((.3,-2.6,.5),(0,0,0),3.5,.18,9,'#fff4e6'); area((0,-.2,2.6),(0,0,0),3,1,30,'#fff0dc')
world('#57504a',.8)
camera((.3,-2.85,3.05),(-.14,0,.02),62,1.6,(-.22,-.1,.27))
render()
