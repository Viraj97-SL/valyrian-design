exec(open('carbon.py').read().split('\nrender(')[0])
# three layers for the page: the desk, the duplicate that slides, and the carbon with the top sheet and clip.
# The upper two keep their own shadows: the desk catches them and nothing else of it is drawn.
objs=list(bpy.context.scene.collection.objects)
desk_o=[o for o in objs if o.name=='desk'][0]
def named(*p): return [o for o in objs if o.name.split('.')[0] in p]
copy_o=named('copy'); stack=named('carbon','top','clip'); rest=named('pencil','wood','lead','ferrule','rubber')
def show(vis,catch):
    for o in copy_o+stack+rest+[desk_o]: o.hide_render=o not in vis
    desk_o.is_shadow_catcher=catch
if not ARG:
    show(rest+[desk_o],False); shoot('carbon-desk.png',samples=64)
    show(copy_o+[desk_o],True); shoot('carbon-copy.png',samples=64,transparent=True)
    show(stack+[desk_o],True); shoot('carbon-stack.png',samples=64,transparent=True)
def on(cx,cy,a,z,x,y,w,h):
    c,s=math.cos(a),math.sin(a); return rect(cx+x*c-y*s,cy+x*s+y*c,z,w,h,a)
def px(pts): return pixels(pts)
# tucked away, the duplicate sits this far up its own length
a=px([(DX,DY,.02)])[0]; b=px([(DX-math.sin(DA)*-1.7,DY+math.cos(DA)*1.7,.02)])[0]
json.dump({'quad':px(on(TX,TY,TA,.155,-.3,-.12,5.4,2.5)),'copyQuad':px(on(DX,DY,DA,.035,-.45,-.86,5.3,1.1)),'tuck':[round(b[0]-a[0],1),round(b[1]-a[1],1)]},open('carbon.json','w'))
