"""Original native Thornmere architectural kit. Blender 4.3+:
blender -b -t 4 -P Art/Native/Buildings/GenerateBuildings.py
Metres, ground-centred pivot, Z up, +X length / wall axis.
Source objects stay editable in the .blend; joined copies export to FBX.
No external mesh or texture assets. Deterministic, locally generated albedo.
"""
from pathlib import Path
import bpy, math, random, json, array
from math import sin,cos,pi
from mathutils import Vector
ROOT=Path(__file__).resolve().parent
TEX=ROOT/'Textures';TEX.mkdir(exist_ok=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
for c in list(bpy.data.collections):
 if c.name!='Collection':bpy.data.collections.remove(c)
bpy.context.scene.unit_settings.system='METRIC';bpy.context.scene.unit_settings.scale_length=1.
R=random.Random(82391)
def hashnoise(x,y):
 n=(x*73856093^y*19349663^82391)&0xffffffff;n=((n^(n>>13))*1274126177)&0xffffffff;return ((n^(n>>16))&65535)/65535
def clamp01(f):return max(0.,min(1.,f))
def texture(name,base,style):
 size=256;img=bpy.data.images.new('TM_'+name,width=size,height=size,alpha=False)
 pixels=array.array('f')
 for y in range(size):
  for x in range(size):
   n=hashnoise(x,y);m=hashnoise(x//12,y//12)
   if style=='wood':
    grain=.075*sin(y*.35+1.7*sin(x*.036)+.6*sin(x*.087))+ .075*sin(y*.14+sin(x*.019)*3)+.13*(n-.5)+.10*(m-.5)
    if y%43<2:grain-=.14
   elif style=='stone':
    bx=(x+(y//37%2)*28)%56;by=y%37
    grain=.19*(m-.5)+.18*(n-.5)
    if bx<2 or by<2:grain-=.27
    elif bx<4 or by<4:grain+=.08
   elif style=='roof':
    row=y//29;u=(x+(row%2)*16)%32;v=y%29;tile=hashnoise((x+(row%2)*16)//32,row)
    grain=.18*(tile-.5)+.13*(n-.5)+.035*sin(x*.62)
    if v<3 or u<2:grain-=.28
    elif v<5:grain+=.12
   elif style=='plaster':
    grain=.08*sin(x*.064+y*.036)+.12*(m-.5)+.16*(n-.5)
    if hashnoise(x//6,y//5)>.92:grain-=.09
   elif style=='thatch':
    grain=.12*sin(x*.92+sin(y*.05))+.08*sin(x*.36)+.17*(n-.5)+.08*(m-.5)
    if y%48<3:grain-=.12
   elif style=='bark':
    grain=.13*sin(x*.30+1.5*sin(y*.036))+.17*sin(x*.12+sin(y*.02))+.16*(n-.5)
   elif style=='end':
    r=math.hypot(x-127.5,y-127.5);grain=.11*sin(r*.29+.8*sin(x*.047))+.14*(n-.5)
   elif style=='cloth':
    grain=.04*sin(x*pi)+.06*sin(y*pi*.33)+.10*(n-.5)+.08*(m-.5)
   else:grain=.13*(n-.5)+.10*(m-.5)
   pixels.extend([clamp01(c*(1+grain)) for c in base]);pixels.append(1.)
 img.pixels.foreach_set(pixels);img.filepath_raw=str(TEX/('TM_'+name+'.png'));img.file_format='PNG';img.save()
 return img
def mat(name,ink,style,rough=.80,metal=0):
 base=tuple((ink>>j&255)/255 for j in (16,8,0))
 m=bpy.data.materials.new('TM_'+name);m.diffuse_color=(*base,1);m.use_nodes=True
 bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*base,1);bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=metal
 if style:
  node=m.node_tree.nodes.new('ShaderNodeTexImage');node.image=texture(name,base,style);node.extension='REPEAT'
  m.node_tree.links.new(node.outputs['Color'],bs.inputs['Base Color'])
 return m
wood=mat('Oak',0x765638,'wood');ash=mat('Ash',0xac926b,'wood');dark=mat('Dark_Oak',0x5c4632,'wood')
plaster=mat('Limewash',0xd9cfb4,'plaster');stone=mat('Rubble',0x858277,'stone');roof=mat('Weathered_Shingle',0x5e5447,'roof')
thatch=mat('Thatch',0xb19a5e,'thatch');bark=mat('Bark',0x6b513a,'bark');end=mat('Endgrain',0xb7a17a,'end')
iron=mat('Forged_Iron',0x565752,None,.47,.77);hinge=mat('Polished_Iron',0x878981,None,.36,.8)
glass=mat('Dark_Recess',0x282b25,None,.75);canvas=mat('Canvas',0xc9b99b,'cloth')
flag=mat('Oxide_Red_Linen',0x943f35,'cloth');sack=mat('Sackcloth',0xb7a47d,'cloth');rope=mat('Hemp',0xa38a5f,None)
assets={};active=None
def begin(name):
 global active
 active=bpy.data.collections.new(name);bpy.context.scene.collection.children.link(active);assets[name]=active
def mesh(name,pts,faces,material,smooth=False,uvscale=1.15):
 d=bpy.data.meshes.new(name);d.from_pydata(pts,[],faces);d.update();o=bpy.data.objects.new(name,d);active.objects.link(o);d.materials.append(material)
 uv=d.uv_layers.new(name='UVMap')
 for p in d.polygons:
  ax=max(range(3),key=lambda i:abs(p.normal[i]));u,v=[k for k in range(3) if k!=ax]
  if material.name in ('TM_Oak','TM_Ash','TM_Dark_Oak','TM_Bark'):
   d1=max(co[u] for co in pts)-min(co[u] for co in pts);d2=max(co[v] for co in pts)-min(co[v] for co in pts)
   if (d2>d1 and material.name!='TM_Bark') or (d1>d2 and material.name=='TM_Bark'):u,v=v,u
  # Locally projected seams use a consistent texel density. UVs are not
  # normalized per plank, so timber grain and masonry repeat at real scale.
  for j in p.loop_indices:
   c=d.vertices[d.loops[j].vertex_index].co
   uv.data[j].uv=(float(c[u])*uvscale,float(c[v])*uvscale)
  if smooth:p.use_smooth=True
 return o
UNIT=[(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]
QUADS=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
def box(name,loc,dims,m,yaw=0):
 x,y,z=loc;u,v,w=[a*.5 for a in dims];C,S=cos(yaw),sin(yaw)
 return mesh(name,[(x+a*u*C-b*v*S,y+a*u*S+b*v*C,z+d*w) for a,b,d in UNIT],QUADS,m)
def beam(name,a,b,w,d,m,taper=1):
 a,b=Vector(a),Vector(b);D=(b-a).normalized()
 ref=Vector((0,1,0)) if abs(D.y)<.93 else Vector((1,0,0))
 U=ref.cross(D).normalized()*w*.5;V=D.cross(U).normalized()*d*.5
 pts=[a+U*i+V*j for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
 pts += [b+(U*i+V*j)*taper for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
 return mesh(name,pts,QUADS,m)
def cyl(name,a,b,r,m,n=12,r2=None,smooth=True):
 a,b=Vector(a),Vector(b);D=(b-a).normalized();ref=Vector((0,1,0)) if abs(D.y)<.93 else Vector((1,0,0))
 U=ref.cross(D).normalized();V=D.cross(U).normalized()
 pts=[p+(U*cos(i*2*pi/n)+V*sin(i*2*pi/n))*rr for p,rr in [(a,r),(b,r if r2 is None else r2)] for i in range(n)]
 f=[(j,(j+1)%n,(j+1)%n+n,j+n) for j in range(n)]+[tuple(reversed(range(n))),tuple(range(n,2*n))]
 return mesh(name,pts,f,m,smooth)
def plinth(L,D,h=.39):
 box('Continuous rubble foundation',(0,0,h*.5),(L+.16,D+.16,h),stone)
 # Staggered individual stone blocks are modelled at exposed perimeter.
 for sign in [-1,1]:
  count=math.ceil(L/.58)
  for j in range(count):
   x=-L*.5+(j+.5)*L/count
   box('Stone plinth facing',(x,sign*(D*.5+.07),h*.49),(L/count-.015,.16,h*.83),stone)
  count=math.ceil(D/.55)
  for j in range(count):
   y=-D*.5+(j+.5)*D/count
   box('Stone plinth facing',(sign*(L*.5+.07),y,h*.49),(.16,D/count-.015,h*.83),stone)
def door(y,x,base,width=1.12,height=2.0):
 sign=1 if y>0 else -1;fy=y+sign*.065
 box('Recessed oak door shadow',(x,fy,base+height*.5),(width+.14,.10,height+.08),glass)
 for i in range(5):
  xx=x+(i-2)*width/5
  box('Door plank',(xx,fy+sign*.075,base+height*.5),(width/5-.011,.085,height),wood if i%2 else dark)
 for xx in [x-width*.5-.10,x+width*.5+.10]:box('Door jamb',(xx,fy+sign*.082,base+height*.5),(.16,.20,height+.17),ash)
 box('Massive lintel',(x,fy+sign*.082,base+height+.10),(width+.36,.22,.18),wood)
 for z in [base+.34,base+height-.38]:
  box('Forged strap hinge',(x-width*.29,fy+sign*.13,z),(width*.38,.045,.075),iron)
  for dx in [-.1,.12]:cyl('Rivet',(x-width*.29+dx,fy+sign*.122,z),(x-width*.29+dx,fy+sign*.152,z),.021,hinge,8)
 box('Latch',(x+width*.30,fy+sign*.145,base+.94),(.15,.05,.05),iron)
 box('External threshold',(x,fy+sign*.22,base-.10),(width+.32,.50,.20),stone)
def window(x,y,z,w=.75,h=.75):
 sign=1 if y>0 else -1;fy=y+sign*.05
 box('Recessed mullioned window',(x,fy,z),(w,.09,h),glass)
 for i in [-1,1]:box('Window jamb',(x+i*w*.52,fy+sign*.055,z),(.085,.14,h+.12),ash)
 for i in [-1,1]:box('Window sill and lintel',(x,fy+sign*.055,z+i*h*.52),(w+.21,.16,.10),wood)
 box('Window mullion',(x,fy+sign*.083,z),(.068,.065,h),wood)
 box('Window transom',(x,fy+sign*.083,z),(w,.065,.06),wood)
 for sign2 in [-1,1]:
  xx=x+sign2*(w*.79)
  box('Open wooden shutter',(xx,fy+sign*.08,z),(.38,.095,h),oaksafe(sign2),yaw=sign2*.14)
  for zz in [-.22,.22]:box('Shutter strap',(xx,fy+sign*.15,z+zz),(.29,.035,.046),iron)
def oaksafe(i):return wood if i>0 else dark
def gablewalls(L,D,eave,rise,kind,base=.39):
 # Long walls, framed bays, central door, attic gables. Structural posts
 # occupy edges; lime infill lies visibly behind the outer timber grid.
 m=plaster if kind!='planks' else ash
 h=eave-base
 for sign in [-1,1]:
  y=sign*D*.5
  box('Wall infill',(0,y,base+h*.5),(L,.22,h),m)
  n=max(2,round(L/2.0));step=L/n
  for j in range(n+1):
   x=-L/2+j*step
   box('Principal frame post',(x,y+sign*.13,base+h*.5),(.20,.23,h+.15),wood)
  for z in [base+.09,eave-.12,base+h*.52]:
   box('Frame plate',(0,y+sign*.145,z),(L+.20,.22,.19),wood)
  for j in range(n):
   x=-L*.5+j*step
   # Diagonal half timber braces restricted to lower and upper corner bays.
   if j in [0,n-1]:
    a=(x+.13,y+sign*.166,base+.24);b=(x+step-.12,y+sign*.166,base+h*.52-.15)
    if j==n-1:a,b=(x+step-.12,y+sign*.166,base+.24),(x+.13,y+sign*.166,base+h*.52-.15)
    beam('Diagonal wind brace',a,b,.12,.17,wood)
  if kind!='planks':
   for xx in [-L*.28,L*.28]:
    window(xx,y,base+1.69,.70,.80)
   if eave>4.15:
    for xx in [-L*.30,0,L*.30]:window(xx,y,eave-.83,.72,.78)
  else:
   for xx in [-L*.32,L*.32]:window(xx,y,eave-.75,.48,.39)
 for sign in [-1,1]:
  x=sign*L*.5
  box('Gable wall infill',(x,0,base+h*.5),(.24,D,h),m)
  pts=[(x+sign*.025,-D*.5,eave),(x+sign*.025,D*.5,eave),(x+sign*.025,0,eave+rise)]
  mesh('Gable triangle',pts,[(0,1,2) if sign>0 else (2,1,0)],m)
  for y in [-D*.5,0,D*.5]:
   box('Gable frame post',(x+sign*.14,y,base+h*.5),(.22,.20,h),wood)
  box('Gable tie beam',(x+sign*.16,0,eave-.06),(.22,D+.23,.19),wood)
  beam('Gable principal brace',(x+sign*.12,0,eave+rise-.10),(x+sign*.12,-D*.5,eave),.17,.20,wood)
  beam('Gable principal brace',(x+sign*.12,0,eave+rise-.10),(x+sign*.12,D*.5,eave),.17,.20,wood)
  beam('Gable king post',(x+sign*.16,0,eave+.03),(x+sign*.16,0,eave+rise-.12),.16,.19,wood)
def pitched_roof(L,D,eave,rise,m,thick=.13):
 half=D*.5+.39;run=D*.5;drop=.39*rise/run;length=L+.65
 for sign in [-1,1]:
  # Solid pitched roof with overlapped course lips and exposed rafter ends.
  A=(-length*.5,0,eave+rise+.04);B=(length*.5,0,eave+rise+.04)
  C=(length*.5,sign*half,eave-drop);D0=(-length*.5,sign*half,eave-drop)
  pts=[A,B,C,D0]+[(x,y,z-thick) for x,y,z in [A,B,C,D0]]
  faces=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)] if sign<0 else [(0,1,2,3),(4,7,6,5),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]
  mesh('Layered roof slope',pts,faces,m)
  # Fine repeated eave/course edges catch physically real sunlight.
  for j in range(1,8):
   u=j/8;y=sign*half*u;z=eave+rise+.04-(rise+drop+.04)*u
   beam('Roof lap edge',(-length*.5,y,z+.013),(length*.5,y,z+.013),.027,.04,m)
  for j in range(round(L/.67)+1):
   x=-L*.5+j*L/max(1,round(L/.67))
   beam('Exposed rafter tail',(x,sign*(run-.18),eave+.15),(x,sign*half,eave-drop-.11),.11,.15,wood)
  beam('Eave fascia',(-length*.5,sign*half,eave-drop-.015),(length*.5,sign*half,eave-drop-.015),.17,.115,dark)
  for x in [-length*.5,length*.5]:
   beam('Rake fascia',(x,0,eave+rise+.06),(x,sign*half,eave-drop+.015),.15,.16,wood)
 beam('Roof ridge cap',(-length*.5,0,eave+rise+.10),(length*.5,0,eave+rise+.10),.15,.19,m)
def chimney(x,y,z,h=1.2):
 box('Stone flue',(x,y,z+h*.5),(.61,.61,h),stone)
 for j in range(3):
  box('Chimney string course',(x,y,z+.13+j*h/3),(.65,.65,.075),stone)
 box('Chimney crown',(x,y,z+h),(.82,.82,.15),stone)
 box('Dark chimney opening',(x,y,z+h+.083),(.46,.46,.015),glass)
def barrel(x,y,z,r=.27,h=.70):
 n=16;rows=[(z,r*.84),(z+h*.16,r*.97),(z+h*.5,r),(z+h*.85,r*.96),(z+h,r*.84)]
 p=[(x+rad*cos(j*2*pi/n),y+rad*sin(j*2*pi/n),a) for a,rad in rows for j in range(n)]
 f=[(k*n+j,k*n+(j+1)%n,(k+1)*n+(j+1)%n,(k+1)*n+j) for k in range(4) for j in range(n)]+[tuple(reversed(range(n))),tuple(range(4*n,5*n))]
 mesh('Coopered barrel staves',p,f,wood,True)
 for zz in [z+h*.18,z+h*.82]:cyl('Forged barrel hoop',(x,y,zz-.025),(x,y,zz+.025),r*.989,iron,n)
 cyl('Barrel lid',(x,y,z+h),(x,y,z+h+.018),r*.83,ash,n)
def grainbag(x,y,z,r=.23,h=.58):
 n=12;rows=[(0,.78),(.12,1),(.52,1),(.78,.85),(.92,.42),(1,.48)]
 p=[(x+r*b*cos(j*2*pi/n),y+r*.85*b*sin(j*2*pi/n),z+a*h) for a,b in rows for j in range(n)]
 f=[(k*n+j,k*n+(j+1)%n,(k+1)*n+(j+1)%n,(k+1)*n+j) for k in range(len(rows)-1) for j in range(n)]+[tuple(reversed(range(n))),tuple(range(5*n,6*n))]
 mesh('Grain sack',p,f,sack,True)
 cyl('Sack throat cord',(x,y,z+h*.89),(x,y,z+h*.94),r*.47,rope,10)
def crate(x,y,z,w=.52,d=.48,h=.45):
 box('Shipping crate',(x,y,z+h*.5),(w,d,h),dark)
 for side in [-1,1]:
  for k in range(3):box('Crate slat',(x,y+side*(d*.5+.009),z+(k+.5)*h/3),(w,.028,h/3-.008),ash)
  for k in [-1,1]:box('Crate corner strap',(x+k*w*.39,y+side*(d*.5+.035),z+h*.5),(.07,.055,h+.04),wood)

begin('Building_House')
plinth(7.8,4.8,.37);gablewalls(7.7,4.7,2.87,2.04,'plaster',.37);door(-2.35,0,.37);door(2.35,0,.37)
pitched_roof(7.7,4.7,2.87,2.04,roof);chimney(1.75,.78,3.34,1.81)
barrel(-2.95,2.52,.04,.27,.68)
begin('Building_Farm')
plinth(8.7,5.55,.32);gablewalls(8.6,5.4,2.76,2.15,'planks',.32);door(-2.70,0,.32,2.27,2.10)
pitched_roof(8.6,5.4,2.76,2.15,thatch,.20)
# The open grain threshing shelter is attached to an actual post-and-beam frame.
for x in [-3.6,0,3.6]:
 box('Open lean-to column',(x,3.43,1.23),(.21,.22,2.46),wood)
 beam('Knee brace',(x,3.43,1.94),(x+(.54 if x<=0 else -.54),3.43,2.44),.15,.18,wood)
beam('Lean-to outer girt',(-4.3,3.43,2.49),(4.3,3.43,2.49),.19,.22,wood)
mesh('Lean-to shingle roof',[(-4.48,2.54,2.75),(4.48,2.54,2.75),(4.48,3.68,2.42),(-4.48,3.68,2.42)],[(0,1,2,3),(3,2,1,0)],thatch)
for k in range(3):grainbag(-2.88+k*.53,3.13,.03,.23,.60)
begin('Building_Store')
plinth(8.4,5.65,.68);gablewalls(8.25,5.5,3.47,2.06,'planks',.68);door(-2.75,0,.68,2.22,2.22)
pitched_roof(8.25,5.5,3.47,2.06,roof)
box('Loading platform',(0,-3.31,.56),(3.15,1.34,.24),ash)
for x in [-1.32,1.32]:beam('Loading ramp rail',(x,-3.79,.50),(x,-4.02,.10),.105,.12,wood)
for j in range(3):box('Stone loading step',(0,-3.78-j*.20,.45-j*.155),(2.35,.31,.16),stone)
for x in [-3.1,3.05]:
 barrel(x,-2.99,.02,.31,.82)
 crate(x,2.96,.04,.57,.53,.48)
begin('Building_Wood')
plinth(7.2,4.4,.28);gablewalls(7.0,4.28,2.62,1.94,'planks',.28);door(-2.14,0,.28,1.72,2.00)
pitched_roof(7.0,4.28,2.62,1.94,roof)
# A separate sawhorse and rough-cut stack in the side workshop.
for x in [-2.7,-1.45]:
 for sign in [-1,1]:beam('Sawhorse leg',(x,2.92+sign*.28,.035),(x,2.77,.83),.15,.13,wood)
beam('Sawhorse top',(-3.14,2.77,.91),(-1.05,2.77,.91),.18,.17,ash)
for j,(yy,zz) in enumerate([(2.55,.17),(2.98,.17),(2.76,.47)]):
 cyl('Cut log',(.75,yy,zz),(3.04,yy,zz+.026),.18,bark,14,.16)
 cyl('Endgrain',(3.035,yy,zz+.026),(3.055,yy,zz+.026),.155,end,14)
begin('Building_Hall')
plinth(13.3,7.7,.54);gablewalls(13.0,7.4,4.75,2.92,'plaster',.54);door(-3.70,0,.54,2.22,2.61)
pitched_roof(13,7.4,4.75,2.92,roof)
# Court entrance porch and carved timber arcade, stone stair, linen heraldry.
for x in [-2.0,2.0]:
 box('Porch footing',(x,-4.58,.26),(.63,.63,.52),stone)
 box('Porch pillar',(x,-4.58,1.92),(.30,.30,3.15),wood)
 beam('Porch knee brace',(x,-4.58,2.46),(x*.60,-4.58,3.46),.23,.20,wood)
beam('Carved porch head',(-2.4,-4.58,3.47),(2.4,-4.58,3.47),.29,.29,ash)
before=set(o.name for o in active.objects)
pitched_roof(4.1,2.1,3.55,.83,roof)
# Move ONLY the small roof's own parts towards the entrance.
for o in active.objects:
 if o.name not in before:
  for v in o.data.vertices:v.co.y-=4.12
for j in range(3):box('Court entrance step',(0,-4.2-j*.24,.48-j*.15),(3.75-j*.30,.66,.16),stone)
chimney(-3.45,.99,5.67,2.12);chimney(3.33,-.86,5.72,2.08)
for x in [-2.69,2.69]:
 y=-3.87;box('Banner crossbar',(x,y,4.04),(1.08,.095,.09),iron)
 mesh('Dyed hall banner',[(x-.44,y-.025,3.98),(x+.44,y-.025,3.98),(x+.44,y-.055,2.84),(x,y-.08,2.66),(x-.44,y-.055,2.84)],[(0,1,2,3,4),(4,3,2,1,0)],flag)
begin('Building_Tower')
plinth(3.20,3.20,.68)
for x in [-1.42,1.42]:
 for y in [-1.42,1.42]:
  box('Tower corner pillar',(x,y,3.17),(.29,.29,5.05),wood)
  box('Stone pillar footing',(x,y,.53),(.50,.50,1.06),stone)
for z in [1.03,3.25,5.10]:
 for sign in [-1,1]:
  box('Horizontal tower tie beam',(0,sign*1.42,z),(3.18,.21,.22),wood)
  box('Horizontal tower tie beam',(sign*1.42,0,z),(.21,3.18,.22),wood)
for sign in [-1,1]:
 for z in [1.15,3.33]:
  beam('Diagonal tower brace',(-1.26,sign*1.40,z),(1.26,sign*1.40,z+1.74),.19,.22,wood)
  beam('Diagonal tower brace',(1.26,sign*1.40,z),(-1.26,sign*1.40,z+1.74),.17,.20,dark)
  beam('Diagonal tower brace',(sign*1.40,-1.26,z),(sign*1.40,1.26,z+1.74),.19,.22,wood)
  beam('Diagonal tower brace',(sign*1.40,1.26,z),(sign*1.40,-1.26,z+1.74),.17,.20,dark)
box('Lookout deck',(0,0,5.28),(3.73,3.73,.29),ash)
for sign in [-1,1]:
 box('Lookout balustrade',(0,sign*1.78,5.86),(3.71,.17,.86),wood)
 box('Lookout balustrade',(sign*1.78,0,5.86),(.17,3.71,.86),wood)
 for j in range(6):
  x=-1.52+j*.60
  box('Upper parapet upright',(x,sign*1.79,6.40),(.16,.17,.34),dark)
  box('Upper parapet upright',(sign*1.79,x,6.40),(.17,.16,.34),dark)
 for x in [-1.48,1.48]:box('Canopy support',(x,sign*1.48,6.67),(.20,.20,1.94),wood)
pitched_roof(3.30,3.30,7.55,1.36,roof)
begin('Building_Wall')
for j in range(11):
 x=-1.83+j*.365;r=.174+R.random()*.013;h=2.75+R.random()*.16
 cyl('Hewn palisade log',(x,0,0),(x,0,h-.32),r,bark,9,r*.91)
 cyl('Fire-hardened sharpened top',(x,0,h-.32),(x+.02,0,h),r*.91,end,9,.009)
for z in [.92,2.05]:box('Behind palisade crossrail',(0,.14,z),(4.02,.22,.19),wood)
for x in [-1.60,1.60]:beam('Grounded wall support',(x,.95,.03),(x,.15,1.40),.14,.15,wood)
begin('Building_Gate')
for x in [-1.76,1.76]:
 box('Gate stone footing',(x,0,.28),(.58,.65,.56),stone)
 box('Gate principal post',(x,0,1.69),(.36,.45,3.00),wood)
 cyl('Gate sharpened post head',(x,0,3.19),(x,0,3.42),.23,end,8,.01)
beam('Gate lintel',(-2.12,0,3.07),(2.12,0,3.07),.35,.38,wood)
for side in [-1,1]:
 for j in range(7):
  x=side*(.13+j*.22);box('Independent gate leaf plank',(x,0,1.39),(.21,.20,2.78),wood)
 for z in [.53,2.29]:
  box('Gate forged strap',(side*.85,-.14,z),(1.49,.09,.14),iron)
  for x in [side*.32,side*1.40]:cyl('Iron gate bolt',(x,-.20,z),(x,-.15,z),.05,hinge,8)
 beam('Gate diagonal brace',(side*.18,.14,.25),(side*1.58,.14,2.56),.17,.17,dark)
box('Gate central crossbar',(0,.16,1.35),(2.94,.18,.15),wood)
begin('Building_Wagon')
for x,r in [(-.96,.52),(.85,.47)]:
 cyl('Axle',(x,-.98,r),(x,.98,r),.06,iron)
 for side in [-1,1]:
  y=side*.83;n=20;rows=[(y-.05,r),(y+.05,r),(y+.05,r-.10),(y-.05,r-.10)]
  pts=[(x+rr*sin(j*2*pi/n),Y,r+rr*cos(j*2*pi/n)) for Y,rr in rows for j in range(n)]
  f=[(k*n+j,k*n+(j+1)%n,((k+1)%4)*n+(j+1)%n,((k+1)%4)*n+j) for k in range(4) for j in range(n)]
  o=mesh('Wooden felloes with iron tyre',pts,f,wood);o.data.materials.append(iron)
  for p in o.data.polygons:
   if p.index<n:p.material_index=1
  for j in range(10):
   a=j*.2*pi;beam('Wheel mortised spoke',(x+.10*sin(a),y,r+.10*cos(a)),(x+(r-.08)*sin(a),y,r+(r-.08)*cos(a)),.05,.06,ash)
  cyl('Wheel hub',(x,y-.11,r),(x,y+.11,r),.12,wood,12)
for side in [-1,1]:
 box('Chassis rail',(0,side*.48,.73),(2.82,.12,.18),wood)
 beam('Draw shaft',(.63,side*.48,.73),(2.45,side*.31,1.02),.10,.095,wood,.72)
 for j in range(2):
  box('Wagon sideboard',(0,side*.63,.95+j*.18),(2.84,.075,.172),ash)
 for x in [-1.26,0,1.26]:box('Wagon guard post',(x,side*.66,1.01),(.10,.10,.53),wood)
for j in range(6):box('Wagon bed board',(0,(j-2.5)*.205,.80),(2.84,.197,.07),wood)
for x in [-1.39,1.39]:box('Wagon endboard',(x,0,1.01),(.08,1.19,.42),wood)
barrel(-.75,-.28,.85,.23,.58);barrel(-.75,.28,.85,.23,.55);crate(.05,0,.85,.65,.89,.44);grainbag(.74,.15,.85,.22,.47)

# Join/export copies per collection, preserving all independently editable
# source objects and their origins. UE gets one mesh asset with material slots.
manifest=[]
for img in bpy.data.images:
 if img.name.startswith('TM_') and img.filepath_raw:
  manifest.append(dict(source='Textures/'+Path(img.filepath_raw).name,destination='/Game/Native/Buildings/Textures',asset_name=Path(img.filepath_raw).stem,kind='texture'))
for name,col in assets.items():
 bpy.ops.object.select_all(action='DESELECT')
 copies=[]
 for src in col.objects:
  dup=src.copy();dup.data=src.data.copy();bpy.context.scene.collection.objects.link(dup);dup.select_set(True);copies.append(dup)
 bpy.context.view_layer.objects.active=copies[0]
 bpy.ops.object.join();o=bpy.context.object;o.name=name;o.data.name=name
 o.data.calc_loop_triangles();print(name,'triangles',len(o.data.loop_triangles))
 # Make material image links relative to the FBX, keeping one shared set.
 bpy.ops.export_scene.fbx(filepath=str(ROOT/(name+'.fbx')),use_selection=True,object_types={'MESH'},axis_forward='-Y',axis_up='Z',apply_unit_scale=True,apply_scale_options='FBX_SCALE_UNITS',bake_anim=False,add_leaf_bones=False,path_mode='RELATIVE',embed_textures=False,use_mesh_modifiers=True)
 slots=[m.name for m in o.data.materials]
 bpy.data.objects.remove(o,do_unlink=True)
 manifest.append(dict(source=name+'.fbx',destination='/Game/Native/Buildings',asset_name=name,kind='static_mesh',materials=slots))
(ROOT/'manifest.json').write_text(json.dumps(dict(assets=manifest),indent=2)+'\n')
for i,(name,col) in enumerate(assets.items()):
 for o in col.objects:o.location.x+=(i%3)*20;o.location.y+=(i//3)*15
# Keep image file paths portable and packed for source editing.
for image in bpy.data.images:
 if image.name.startswith('TM_'):image.pack()
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'ThornmereNativeBuildings.blend'),compress=True)
print('NATIVE KIT COMPLETE',len(assets),'meshes')
