# Optional key art render. Run with Blender from the Thornmere directory.
from pathlib import Path
source=Path(__file__).with_name('render.py').read_text()
exec(source.split('for i in range(20):')[0])
def at(x,y,z=0):
    global origin
    origin=Vector((x,y,z))
at(0,0)
box(0,0,-1,170,170,1.9,'829347')
box(14,0,.02,7,113,.10,'46878a')
box(14,-6,.3,10,4,.48,'925832')
for y in (-8,-4):
    box(14,y,1.4,10,.16,.22,timber)
    for x in range(9,20):box(x,y,.82,.18,.18,1.42,timber)
box(-6,-6,.01,32,3,.04,'cda66b')
box(4,-6,.02,3,40,.04,'cda66b')
for i,x,y in [(0,0,2),(7,-12,0),(2,-6,-2),(10,7,-2),(3,8,6),(12,-8,8),(4,8,-11),(6,-3,-12),(1,-12,-10),(1,0,11),(11,21,-4)]:
    at(x,y);build(i)
for j in range(118):
    x=r()*95-47;y=r()*90-40
    if -16<x<12 and -16<y<15 or abs(x-14)<6 or abs(y+6)<2:continue
    at(x,y)
    if j%2:pine()
    else:oak(['315229','3e642a','678031','97a139'])
at(0,0)
for i in range(160):
    x=r()*70-30;y=r()*65-35
    if abs(x-14)<5 or abs(y+6)<3 or abs(x-4)<2:continue
    for j in range(6):
        cyl(x+r(),y+r(),0,.12,.025,.31+r()*.45,pick('bab54e','79853a','727e3f'),5)
for j in range(63):
    x=22+j%9*.9;y=-11-(j//9)*1.25
    cyl(x,y,0,.22,.28,.93,blue if j%2 else '8b2f22',7)
    cyl(x,y,1,.22,.17,.27,stone,7);cyl(x+.31,y-.1,0,.03,.02,2.06,timber,6)
    if j%16==0:flag(x,y,1.26)
exec(source[source.index("mesh=bpy.data.meshes"):source.index('sc.render.resolution_x=')])
sc.camera.data.ortho_scale=51
sc.camera.location+=up*2.3+right*2
sc.cycles.samples=12
sc.render.resolution_x=1600;sc.render.resolution_y=900;sc.render.resolution_percentage=100
sc.render.filepath=sys.argv[-1];bpy.ops.render.render(write_still=True)
