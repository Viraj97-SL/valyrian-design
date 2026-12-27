import bpy,math,random,os
from mathutils import Vector
random.seed(5); bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; c=sc.cycles; c.samples=48; c.use_denoising=True
sc.render.resolution_x=640; sc.render.resolution_y=360; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'
def mat(col,r,**kw):
    m=bpy.data.materials.new('m'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=r
    for k,v in kw.items(): b.inputs[k].default_value=v
    return m
def sph(p,s,m,sc3=(1,1,1),rot=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,radius=s,location=p); o=bpy.context.object; o.scale=sc3; o.rotation_euler=rot; o.data.materials.append(m); bpy.ops.object.shade_smooth()
bpy.ops.mesh.primitive_plane_add(size=40); bpy.context.object.data.materials.append(mat((.55,.36,.22),.6))
fruit=[mat((.8,.22,.015),.35),mat((.75,.04,.02),.25),mat((.85,.5,.02),.4)]
for i,(x,y,s) in enumerate([(-1.5,.2,.62),(-.45,-.5,.5),(.7,.1,.68),(1.9,-.3,.52),(.1,1.2,.55)]): sph((x,y,s),s,fruit[i%3])
leaf=[mat((.025,.16,.02),.35),mat((.09,.24,.03),.4)]
for i in range(70):
    x=random.uniform(-4,4); y=random.uniform(.6,3.5); z=random.uniform(.2,2.6)
    sph((x,y,z),.4,leaf[i%2],(1,.45,.06),(random.uniform(-1,1),random.uniform(-1,1),random.uniform(0,6)))
def area(loc,size,e,col):
    l=bpy.data.lights.new('a','AREA'); l.size=size; l.energy=e; l.color=col; o=bpy.data.objects.new('a',l); sc.collection.objects.link(o); o.location=loc; o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler()
area((-4,-2,5),1.2,700,(1,.86,.66)); area((5,1,3),4,200,(.65,.8,1))
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']; bg.inputs[0].default_value=(.45,.55,.6,1); bg.inputs[1].default_value=.5
cam=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',cam); sc.collection.objects.link(o); sc.camera=o; o.location=(0,-6.5,3); t=Vector((0,.2,.7)); o.rotation_euler=(t-o.location).to_track_quat('-Z','Y').to_euler(); cam.lens=62; cam.dof.use_dof=True; cam.dof.focus_distance=(t-o.location).length; cam.dof.aperture_fstop=.35
sc.render.filepath=os.path.abspath('photo.png'); bpy.ops.render.render(write_still=True)
