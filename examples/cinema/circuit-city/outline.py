# Where the contact, then the dome, falls on screen, so grade.py can keep it the brightest thing while the
# light changes. Writes outline.json. Run from this folder after changing the camera: python outline.py
import sys,json,math
src=open('scene.py').read(); src=src[:src.index('os.makedirs(OUT')]
import bpy
from bpy_extras.object_utils import world_to_camera_view
def hull(p):
    p=sorted(set(p))
    def half(q):
        out=[]
        for x in q:
            while len(out)>1 and (out[-1][0]-out[-2][0])*(x[1]-out[-2][1])-(out[-1][1]-out[-2][1])*(x[0]-out[-2][0])<=0: out.pop()
            out.append(x)
        return out[:-1]
    return half(p)+half(p[::-1])
result={}
for name,w,h in (('d',1280,720),('m',576,1024)):
    sys.argv=['x','--w',str(w),'--h',str(h)]; g={'__file__':'scene.py'}; exec(src,g); result[name]={}
    for f in range(76,101):
        g['setup'](g['pchip'](f,g['STORY'])); g['bpy'].context.view_layer.update()
        o=g['seed']; pts=[]
        for v in list(o.data.vertices)[::37]:
            c=world_to_camera_view(g['sc'],g['sc'].camera,o.matrix_world@v.co); pts.append((round(c.x,4),round(1-c.y,4)))
        result[name][f]=hull(pts)
json.dump(result,open('outline.json','w'),separators=(',',':'))
