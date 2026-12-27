# The same scene and camera, with the frame opened out to (-700,-850)..(1900,1750) of the 1200x900 picture.
import sys,math,lib
name=sys.argv[1]; ns=lib.__dict__
src=open(name+'.py').read()
if name=='carbon':
    src=open('../b/carbon.py').read().split('\nrender(')[0]
else:
    src=src.split({'rope':'\nN=12','dough':'\nB=','carabiner':'\njson.dump'}[name])[0]
    src=src.replace('from lib import *','')
    src=src.replace("grid('cloth',480,300,lambda u,v:((u-.5)*20,(v-.5)*18+1.5,cloth((u-.5)*20,(v-.5)*18+1.5)),lin)","grid('cloth',760,900,lambda u,v:((u-.5)*44,(v-.5)*70+22,cloth((u-.5)*44,(v-.5)*70+22)),lin)")
    src=src.replace("grid('cloth',260,200,lambda u,v:((u-.5)*18,(v-.5)*14,cloth((u-.5)*18,(v-.5)*14)),fab)","grid('cloth',440,360,lambda u,v:((u-.5)*30,(v-.5)*28,cloth((u-.5)*30,(v-.5)*28)),fab)")
exec(src.replace('from lib import *',''),ns)
# what stands still in each
# (the carabiner: keeper, body and label only)
if name=='dough': ns['grid']('dough',520,220,ns['top'](0),ns['d'],wrap=True)
if name=='rope': ns['draw'](0)
import bpy
sc=bpy.context.scene; cam=sc.camera.data; k=1200/2600
if name=='carbon':
    for o in sc.collection.objects:
        if o.name.startswith('desk'): o.scale=(8,8,1)
        if o.type=='LIGHT': o.visible_glossy=False   # a lamp's mirror image would show far above the sheets
        if o.name.split('.')[0] in ('copy','carbon','top','clip'): o.hide_render=True
if name=='dough':   # the couche runs to the horizon on a tall screen
    ns['mesh']('far',[(-600,-30,-.3),(600,-30,-.3),(600,900,-.3),(-600,900,-.3)],[(0,1,2,3)],ns['lin'],False)
cam.sensor_fit='HORIZONTAL'; cam.lens*=k
if cam.dof.use_dof: cam.dof.aperture_fstop*=k
r=sc.render; r.resolution_x=r.resolution_y=1560; r.use_border=False; sc.cycles.samples=40; sc.cycles.adaptive_threshold=.03
r.filepath=name+'-wide.png'; r.image_settings.color_mode='RGB'; r.film_transparent=False
import os; r.filepath=os.path.abspath(name+'-wide.png'); bpy.ops.render.render(write_still=True)
