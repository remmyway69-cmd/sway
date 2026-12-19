"""Thornmere V21 original asset studio. Run in Blender 4.x:
blender -b -t 4 -P Unreal/Thornmere/Art/BlenderAssets21.py
Creates a collection-per-asset editable .blend plus compact indexed browser meshes.
All units are metres, Z up, X forward. No downloaded meshes/textures.
"""
import bpy, math, json, base64, struct, os
from mathutils import Vector
from pathlib import Path
from math import sin,cos,pi
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'Content'/'Valley'
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
for c in list(bpy.data.collections):
 if c.name!='Collection': bpy.data.collections.remove(c)
materials={}
def mat(name,h,tag,rough=.72,metal=0):
 m=bpy.data.materials.new(name); rgb=tuple(((h>>sh)&255)/255 for sh in (16,8,0))
 m.diffuse_color=(*rgb,1);m.use_nodes=True
 bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*rgb,1);bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=metal
 m['ink']=h;m['tag']=tag;materials[name]=m
 return m
oak=mat('Oiled oak',0x72513a,11); edgewood=mat('Endgrain',0xad845a,11); ash=mat('Ash',0xc19a67,11); iron=mat('Forged iron',0x647078,7,.43,.8); steel=mat('Honed steel',0xaab1b4,7,.28,.95); gold=mat('Minted brass',0xd9b358,7,.33,.75); darkmetal=mat('Blackened iron',0x3d4545,7,.57,.65)
stone=mat('Sandstone',0x9d9885,13); lightstone=mat('Pale limestone',0xbeb4a1,13); darkstone=mat('Basalt',0x655f58,13); plaster=mat('Lime plaster',0xd3c9ae,12); leather=mat('Tanned leather',0x735039,9); sole=mat('Sole',0x352c26,9); stitch=mat('Waxed linen thread',0xbeaa82,8); canvas=mat('Linen canvas',0xb7a27f,8); grain=mat('Golden wheat',0xc7a35b,8); meat=mat('Cured provisions',0x8a4638,9); rind=mat('Pale rind',0xc29d7c,8); green=mat('Dyed wool',0x506856,8); red=mat('Red wool',0x875148,8); blue=mat('Blue wool',0x486775,8); wax=mat('Beeswax',0xd6b77b,8); paper=mat('Parchment',0xc9b991,8); fire=mat('Warm amber',0xe0a44c,0)
assets={}
active=None
def begin(name,category,anchor='ground'):
 global active
 active=bpy.data.collections.new(name);bpy.context.scene.collection.children.link(active);active['category']=category;active['anchor']=anchor
 assets[name]={'collection':active,'category':category,'anchor':anchor}
def own(obj,name,m,smooth=False):
 obj.name=name
 for c in list(obj.users_collection):c.objects.unlink(obj)
 active.objects.link(obj);obj.data.materials.append(m)
 if smooth:
  for p in obj.data.polygons:p.use_smooth=True
 return obj
def bevel(obj,amt=.025,segments=2):
 if amt:
  mod=obj.modifiers.new('Rounded crafted edges','BEVEL');mod.width=amt;mod.segments=segments
  mod=obj.modifiers.new('Weighted normals','WEIGHTED_NORMAL');mod.keep_sharp=True
 return obj
def box(name,loc,dims,m,bev=.015,rot=0):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=(0,0,rot));o=bpy.context.object;o.scale=dims
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 own(o,name,m);return bevel(o,bev)
def cyl(name,loc,r,depth,m,n=16,r2=None,axis=(0,0,1),smooth=True):
 bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=r if r2 is None else r2,depth=depth,location=loc)
 o=bpy.context.object;o.rotation_euler=Vector(axis).to_track_quat('Z','Y').to_euler();return own(o,name,m,smooth)
def rod(name,a,b,r,m,n=12,r2=None):
 a,b=Vector(a),Vector(b);return cyl(name,(a+b)*.5,r,(b-a).length,m,n,r2,b-a)
def ell(name,loc,scale,m,seg=16,rings=8):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=rings,location=loc);o=bpy.context.object;o.scale=scale;return own(o,name,m,True)
def ico(name,loc,scale,m,sub=1):
 bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub,location=loc);o=bpy.context.object;o.scale=scale;return own(o,name,m,False)
def mesh(name,pts,faces,m,smooth=False):
 d=bpy.data.meshes.new(name);d.from_pydata(pts,[],faces);d.update();o=bpy.data.objects.new(name,d);return own(o,name,m,smooth)
def rings(name,sections,m,n=20,caps=True):
 # sections (z, rx, ry, cx, cy)
 pts=[(cx+rx*cos(j*2*pi/n),cy+ry*sin(j*2*pi/n),z) for z,rx,ry,cx,cy in sections for j in range(n)]
 faces=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(sections)-1) for j in range(n)]
 if caps:faces += [tuple(reversed(range(n))),tuple(range((len(sections)-1)*n,len(sections)*n))]
 return mesh(name,pts,faces,m,True)
def hoop(name,rx,ry,z,width,thick,m,n=24):
 sections=[(z-width/2,rx,ry,0,0),(z+width/2,rx,ry,0,0),(z+width/2,rx-thick,ry-thick,0,0),(z-width/2,rx-thick,ry-thick,0,0)]
 pts=[(cx+a*cos(j*2*pi/n),cy+b*sin(j*2*pi/n),h) for h,a,b,cx,cy in sections for j in range(n)]
 faces=[(i*n+j,i*n+(j+1)%n,((i+1)%4)*n+(j+1)%n,((i+1)%4)*n+j) for i in range(4) for j in range(n)]
 return mesh(name,pts,faces,m,True)
def plank_table(name='table',w=1.3,d=.65,h=.85):
 for x in [-w*.40,w*.40]:
  for y in [-d*.36,d*.36]:box('mortise leg',(x,y,h*.46),(.10,.10,h*.92),oak,.009)
 box('frame',(0,0,h-.13),(w*.87,d*.75,.11),oak)
 for j in range(4):box('top board',(0,(j-1.5)*d/4,h),(w,d/4-.006,.065),ash,.008)
def barrel_model(radius=.33,height=.76):
 rings('Stave body',[(.025,radius*.87,radius*.87,0,0),(.15,radius*.96,radius*.96,0,0),(height*.5,radius,radius,0,0),(height*.85,radius*.96,radius*.96,0,0),(height,radius*.86,radius*.86,0,0)],oak,18)
 for h,r in [(height*.14,radius*.972),(height*.45,radius*1.014),(height*.86,radius*.973)]:hoop('Forged hoop',r,r,h,.044,.018,darkmetal,18)
 cyl('Lid',(0,0,height+.011),radius*.84,.022,ash,18)
 for j in range(3):box('Lid joint',(0,(j-1)*radius*.42,height+.024),(radius*1.53,.012,.006),oak,0)
def chest_model(w=.8,d=.43,h=.5):
 box('Chest base',(0,0,h*.43),(w,d,h*.86),oak,.026);box('Hinged lid',(0,0,h*.94),(w*1.035,d*1.045,h*.17),ash,.032)
 for x in [-w*.32,w*.32]:box('Iron strap',(x,0,h*.52),(.052,d*1.07,h*1.02),darkmetal,.005)
 box('Lock plate',(0,-d*.535,h*.62),(.13,.027,.13),iron,.014);cyl('Lock boss',(0,-d*.574,h*.62),.035,.016,gold,12,axis=(0,1,0))
def sack_model(m=canvas):
 rings('Stitched sack',[(0,.19,.17,0,0),(.045,.25,.20,0,0),(.23,.27,.225,0,0),(.44,.23,.19,0,0),(.53,.13,.115,.018,0),(.59,.16,.135,.014,0)],m,18)
 hoop('Tied cord',.145,.132,.54,.022,.014,stitch,18)
 for k in range(6):rod('Twine stitch',(.24,-.014,.13+k*.049),(.247,.015,.15+k*.049),.006,stitch,6)

begin('wood','resource')
for x,y,z in [(-.22,0,.12),(.22,0,.12),(0,0,.35)]:
 rod('Barked timber',(x,-.37,z),(x,.37,z),.123,oak,14,.111)
 for sign in [-1,1]:cyl('Cut end',(x,sign*.377,z),.104,.015,edgewood,14,axis=(0,1,0));cyl('Heartwood',(x,sign*.386,z),.045,.007,ash,12,axis=(0,1,0))
 for i in range(3):rod('Bark ridge',(x+.108*cos(i*2.09),-.34,z+.108*sin(i*2.09)),(x+.106*cos(i*2.09),.34,z+.106*sin(i*2.09)),.012,sole,6)
begin('grain','resource');sack_model()
for j in range(8):
 a=j*2.39996;x=.10*cos(a);y=.09*sin(a)
 rod('Wheat stem',(x,y,.50),(x*1.6,y*1.6,.79+.04*sin(j)),.010,grain,6)
 ell('Wheat head',(x*1.6,y*1.6,.80+.04*sin(j)),(.025,.025,.068),grain,10,5)
begin('food','resource')
box('Provision tray',(0,0,.06),(.74,.51,.11),oak)
for x,y in [(-.20,.09),(.08,-.09),(.24,.08)]:
 ell('Crusted loaf',(x,y,.19),(.16,.105,.115),grain,16,8)
 for i in [-1,0,1]:rod('Scored loaf',(x+i*.055,y-.055,.277),(x+i*.055+.031,y+.055,.280),.009,ash,6)
begin('stone','resource')
for x,y,z,k in [(-.19,-.12,.115,0),(.18,-.1,.10,1),(-.04,.15,.14,2),(.04,-.03,.29,0)]:
 o=ico('Dressed rubble',(x,y,z),(.20,.17,.13),[stone,lightstone,darkstone][k],1);o.rotation_euler.z=k*.73
begin('iron','resource')
for x,y,z,a in [(-.16,-.13,.075,0),(.16,-.13,.075,0),(0,.15,.075,0),(0,-.03,.19,.25)]:
 box('Hammered iron billet',(x,y,z),(.29,.22,.126),iron,.023,a)
begin('gear','resource')
box('Armament crate',(0,0,.17),(.75,.48,.34),oak,.022)
for x in [-.27,.27]:box('Crate band',(x,0,.18),(.045,.50,.36),darkmetal,.006)
for i in [-1,1]:
 rod('Knife grip',(i*.18,-.16,.39),(i*.18,-.04,.39),.035,leather,8)
 box('Spare blade',(i*.18,.11,.39),(.073,.29,.027),steel,.008)
 box('Crossguard',(i*.18,-.034,.39),(.17,.037,.037),gold,.006)
begin('gold','resource')
for j in range(9):
 x=(j%3-1)*.12;y=(j//3-1)*.115;z=.022+(j%2)*.012
 cyl('Crown',(x,y,z),.068,.026,gold,20)
 cyl('Raised stamp',(x,y,z+.015),.049,.007,gold,16)
 for a in range(3):box('Minted crown relief',(x+(a-1)*.021,y,z+.019),(.012,.029,.004),steel,0)
cyl('Standing crown',(.05,.03,.13),.084,.025,gold,24,axis=(0,.93,.37))
# Actual rig attachments. Datum points match the browser skeleton.
begin('belt','wearable','waist')
hoop('Fitted oval leather belt',.190,.233,0,.060,.023,leather,28)
for y in [-.059,.059]:box('Buckle vertical',(.203,y,0),(.023,.014,.075),gold,.004)
for z in [-.037,.037]:box('Buckle horizontal',(.203,0,z),(.023,.126,.013),gold,.004)
box('Buckle tongue',(.214,0,0),(.013,.102,.012),iron,.002)
begin('pouch','wearable','belt rear')
rings('Pouch body',[(-.16,.070,.036,0,0),(-.13,.083,.051,0,0),(-.025,.090,.056,0,0),(.016,.071,.044,0,0)],leather,16)
box('Folded flap',(0,.044,-.025),(.148,.026,.091),sole,.01);cyl('Pewter clasp',(0,.062,-.05),.016,.008,gold,12,axis=(0,1,0))
for x in [-.048,.048]:rod('Belt loop',(x,-.039,.014),(x,-.041,.065),.012,leather,8)
begin('boot','wearable','ankle sole')
# Asymmetric forefoot last, heel and instep, normal-smoothed.
section=[(-.08,.050,.075),(-.055,.066,.143),(.02,.073,.139),(.09,.071,.111),(.16,.064,.064),(.198,.025,.037)]
pts=[];n=12
for x,ry,h in section:
 for j in range(n):
  a=2*pi*j/n;pts.append((x,ry*cos(a),.012+(h-.012)*max(0,sin(a))))
faces=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(section)-1) for j in range(n)]
faces +=[tuple(reversed(range(n))),tuple(range((len(section)-1)*n,len(section)*n))]
mesh('Fitted upper',pts,faces,leather,True)
plan=[(-.084,-.053),(-.065,-.072),(.08,-.072),(.183,-.050),(.205,0),(.183,.05),(.08,.072),(-.065,.072),(-.084,.053)]
verts=[(x,y,z) for z in [0,.018] for x,y in plan];n=len(plan)
mesh('Sewn sole',verts,[(j,(j+1)%n,(j+1)%n+n,j+n) for j in range(n)]+[tuple(reversed(range(n))),tuple(range(n,n*2))],sole)
for i in range(3):rod('Cross lacing',(.004+i*.029,-.044,.126-i*.012),(.021+i*.029,.044,.125-i*.012),.006,stitch,6)
begin('sword','weapon','hand, +X blade')
rod('Leather grip',(-.105,0,0),(.095,0,0),.036,leather,12);ell('Pommel',(-.14,0,0),(.052,.042,.042),iron,12,6)
box('Crossguard',(.115,0,0),(.047,.26,.045),gold,.012)
mesh('Forged blade',[(.135,-.052,0),(.135,0,.021),(.135,.052,0),(.135,0,-.021),(.90,-.038,0),(.90,0,.013),(.90,.038,0),(.90,0,-.013),(1.04,0,0)],[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,8),(5,6,8),(6,7,8),(7,4,8)],steel)
begin('knife','weapon','hand, +X blade')
rod('Grip',(-.085,0,0),(.055,0,0),.026,leather,12);box('Guard',(.066,0,0),(.022,.09,.026),iron,.005)
mesh('Knife blade',[(.078,-.028,0),(.078,.028,0),(.078,0,.013),(.078,0,-.013),(.25,-.018,0),(.31,0,0)],[(0,2,5,4),(2,1,5),(1,3,5),(3,0,4,5)],steel)
begin('axe','weapon','grip, +X shaft')
rod('Ash haft',(-.19,0,0),(.62,0,0),.038,ash,12,.032)
box('Socket',(.57,0,0),(.14,.10,.09),iron,.012)
mesh('Hewn edge',[(.49,-.04,-.02),(.62,-.04,-.02),(.75,-.15,-.035),(.79,-.25,-.02),(.51,-.27,-.016),(.49,.04,.02),(.62,.04,.02),(.75,-.15,.035),(.79,-.25,.02),(.51,-.27,.016)],[(0,1,2,3,4),(5,9,8,7,6),(0,5,6,1),(1,6,7,2),(2,7,8,3),(3,8,9,4),(4,9,5,0)],steel)
begin('spear','weapon','hand, +X shaft')
rod('Ash spear',(-.65,0,0),(1.08,0,0),.029,ash,12,.022)
cyl('Socket',(1.05,0,0),.036,.19,iron,12,axis=(1,0,0))
mesh('Leaf spear point',[(1.11,-.048,0),(1.11,0,.024),(1.11,.048,0),(1.11,0,-.024),(1.42,0,0)],[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],steel)
begin('shield','weapon','grip, X outward')
poly=[(-.29,.30),(.29,.30),(.27,-.12),(0,-.42),(-.27,-.12)]
pts=[(x,y,z) for x in [.02,.072] for y,z in poly];pts.append((.13,0,.02))
faces=[(j,(j+1)%5,(j+1)%5+5,j+5) for j in range(5)]+[tuple(reversed(range(5)))]+[(5+j,5+(j+1)%5,10) for j in range(5)]
mesh('Oak heater shield',pts,faces,blue)
for j,(y,z) in enumerate(poly):Y,Z=poly[(j+1)%5];rod('Rolled rim',(.074,y,z),(.074,Y,Z),.021,gold,8)
ell('Iron boss',(.14,0,.025),(.037,.081,.081),iron,14,7)
# Interior props
begin('table','furniture');plank_table()
begin('bench','furniture')
for x in [-.40,.40]:box('Trestle',(x,0,.205),(.13,.33,.41),oak)
box('Seat',(0,0,.45),(1.17,.36,.075),ash)
begin('cot','furniture')
for x in [-.69,.69]:
 for y in [-.29,.29]:box('Bed post',(x,y,.29),(.10,.10,.58),oak)
box('Bed frame',(0,0,.25),(1.55,.69,.20),oak)
box('Stuffed mattress',(0,0,.40),(1.48,.64,.14),canvas,.05)
box('Wool blanket',(.18,0,.49),(1.03,.65,.074),green,.02)
ell('Pillow',(-.54,0,.54),(.23,.25,.095),canvas,16,8)
begin('barrel','furniture');barrel_model()
begin('chest','furniture');chest_model()
begin('shelf','furniture')
for x in [-.43,.43]:box('Side post',(x,0,.65),(.075,.36,1.3),oak)
for z in [.12,.50,.91,1.28]:box('Shelf board',(0,0,z),(.93,.41,.057),ash)
for x in [-.27,0,.27]:ell('Earthenware jar',(x,0,.65),(.10,.10,.123),stone,12,7)
for x in [-.22,.20]:box('Folded bundle',(x,0,1.04),(.28,.26,.14),canvas,.03)
begin('altar','furniture')
box('Stone plinth',(0,0,.14),(1.24,.69,.28),darkstone)
box('Carved pedestal',(0,0,.54),(1.06,.55,.78),stone)
box('Altar slab',(0,0,1.04),(1.32,.76,.19),lightstone)
for x in [-.43,.43]:
 cyl('Candlestick',(x,0,1.22),.047,.21,gold,12);cyl('Wax taper',(x,0,1.40),.027,.21,wax,12);ell('Flame',(x,0,1.528),(.018,.018,.034),fire,10,5)
box('Votive book',(0,0,1.19),(.31,.24,.07),red,.013);box('Pages',(0,0,1.225),(.28,.22,.035),paper,.004)
begin('throne','furniture')
for x in [-.26,.26]:
 for y in [-.24,.24]:box('Carved leg',(x,y,.25),(.095,.095,.5),oak)
box('Seat',(0,0,.53),(.64,.58,.13),red,.025)
box('High back',(-.31,0,1.00),(.12,.59,.94),oak,.032)
box('Back upholstery',(-.234,0,.99),(.041,.49,.77),red,.028)
for y in [-.31,.31]:box('Arm',(0,y,.76),(.58,.08,.082),ash)
begin('brazier','furniture')
for a in range(3):rod('Wrought stand',(.23*cos(a*2*pi/3),.23*sin(a*2*pi/3),0),(.16*cos(a*2*pi/3),.16*sin(a*2*pi/3),.49),.035,darkmetal,8)
rings('Fire bowl',[(.42,.18,.18,0,0),(.48,.25,.25,0,0),(.62,.29,.29,0,0),(.66,.25,.25,0,0),(.56,.19,.19,0,0)],iron,18,False)
for j in range(4):ico('Ember',(.095*cos(j*1.9),.096*sin(j*1.9),.60),(.10,.10,.05),fire,1)
begin('hearth','furniture')
box('Hearth footing',(0,0,.09),(.97,.62,.18),darkstone)
for y in [-.24,.24]:box('Stone jamb',(0,y,.42),(.54,.15,.71),stone)
box('Lintel',(0,0,.80),(.55,.63,.15),lightstone);box('Back',(-.22,0,.46),(.15,.46,.61),stone)
for j in [-1,1]:rod('Firewood',(.0,-.13,.18),(j*.16,.12,.23),.065,oak,10)
begin('door','architecture','ground, opening along Y')
for i in range(5):box('Door plank',((i-2)*.14,0,.92),(.137,.082,1.84),oak,.009)
for z in [.29,1.53]:box('Hinge brace',(0,.052,z),(.68,.035,.085),iron,.005)
ell('Latch',(.22,.071,.91),(.042,.034,.035),gold,12,6)
begin('monolith','monument')
box('Step base',(0,0,.11),(1.45,1.45,.22),darkstone,.025)
box('Inscribed plinth',(0,0,.36),(1.03,1.03,.29),stone,.028)
mesh('Tapered standing stone',[(-.34,-.34,.50),(.34,-.34,.50),(.34,.34,.50),(-.34,.34,.50),(-.24,-.24,2.03),(.24,-.24,2.03),(.24,.24,2.03),(-.24,.24,2.03),(0,0,2.42)],[(0,1,2,3),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0),(4,8,5),(5,8,6),(6,8,7),(7,8,4)],lightstone)
for j in range(4):box('Carved band',(0,-.32,.78+j*.26),(.28,.018,.026),darkstone,.002)
begin('reliquary','monument')
box('Stone base',(0,0,.14),(1.42,.84,.28),darkstone)
box('Enshrined coffer',(0,0,.62),(1.18,.61,.70),stone,.035)
box('Slab lid',(0,0,1.035),(1.33,.76,.16),lightstone,.035)
for x in [-.4,.4]:box('Bronze inlay',(x,-.313,.65),(.05,.012,.58),gold,.002)
# Sculpted head variants. Surface cross-sections include the actual nasal
# bridge, brow, cheek, orbital recess and chin; no detached sphere noses.
complexion=mat('Complexion master',0xc49a7c,10,.79)
blush=mat('Lips and ears',0xa76b5c,10,.83)
lid=mat('Eye socket',0x77564a,10,.8)
ivory=mat('Eye ivory',0xcfc2b0,10,.55)
iris=mat('Iris',0x536052,10,.52)
pupil=mat('Pupil',0x241f1c,10,.45)
hair=mat('Hair master',0x493526,8,.88)
for variant in range(3):
 begin('head'+str(variant),'character','head centre')
 # z, front, back, width. 28 samples around each anatomical ring.
 prof=[(-.178,.048,.075,.047),(-.157,.108,.113,.078),(-.137,.136,.135,.091),
 (-.109,.144,.139,.113),(-.082,.151,.148,.126),(-.055,.148,.156,.134),
 (-.025,.150,.159,.142),(0,.143,.164,.142),(.024,.139,.167,.144),
 (.045,.147,.168,.145),(.067,.157,.170,.141),(.093,.150,.168,.138),
 (.120,.136,.155,.128),(.142,.116,.137,.102),(.163,.085,.105,.078),
 (.177,.042,.061,.039),(.181,.004,.006,.004)]
 wide=[.92,1,1.09][variant]; jawwide=[.98,.92,1.08][variant]; n=36
 def headpoint(row,j):
  z,front,back,width=prof[row];width*=wide*(jawwide if z<-.05 else 1);a=2*pi*j/n;u=cos(a);y=sin(a)*width
  if u>=0:
   x=front*(u**.55)
   # Nose / philtrum, inset sockets and cheek structure are contiguous.
   G=lambda q,r: math.exp(-(q/r)**2)
   nose=(.017*G(z-.035,.040)+.059*G(z+.020,.022)+.021*G(z+.045,.015))*G(y,.025+.005*variant)
   cheeks=.012*G(abs(y)-.087,.032)*G(z+.035,.037)
   sockets=.028*G(abs(y)-.058,.027)*G(z-.023,.020)
   brows=.010*G(abs(y)-.059,.045)*G(z-.056,.015)
   mouth=.009*G(y,.045)*G(z+.073,.017)
   x+=nose+cheeks-sockets+brows+mouth
  else:x=back*u
  return (x,y,z)
 pts=[headpoint(i,j) for i in range(len(prof)) for j in range(n)]
 faces=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(prof)-1) for j in range(n)]
 faces += [tuple(reversed(range(n))),tuple(range((len(prof)-1)*n,len(prof)*n))]
 mesh('Contiguous sculpted skull and facial structure',pts,faces,complexion,True)
 for side in [-1,1]:
  # Ear with concha, rim, tragus. Seated at side of skull.
  ell('Ear pinna',(-.012,side*(.137*wide),-.023),(.025,.019,.045),complexion,12,7)
  ell('Ear concha',(.000,side*(.151*wide),-.023),(.012,.006,.023),blush,10,5)
  cy=side*.057*wide
  def almond(name,center,width,height,depth,m):
   x,y,z=center;verts=[(x+depth,y,z)]
   for j in range(16):
    t=2*pi*j/16;verts.append((x-.009*cos(t)**2,y+width*cos(t),z+height*sin(t)*(0.35+.65*abs(sin(t)))))
   mesh(name,verts,[(0,j+1,(j+1)%16+1) for j in range(16)],m,True)
  almond('Recessed upper and lower eyelids',(.135,cy,.024),.029,.010,.007,lid)
  almond('Narrow eye opening',(.141,cy,.024),.021,.0057,.005,ivory)
  ell('Iris',(.147,cy-.001*side,.024),(.0035,.007,.0064),iris,10,6)
  ell('Pupil',(.150,cy-.001*side,.024),(.002,.003,.004),pupil,10,5)
  # The brow follows the orbital rim and tapers toward the temple.
  rod('Natural brow',(.150,cy-side*.025,.058),(.148,cy+side*.022,.054),.004,hair,7,.002)
  ell('Nostril',(.187,side*.018,-.036),(.004,.006,.0034),lid,8,5)
 # Lips contour follows the mouth instead of a bright cylinder.
 for side in [-1,1]:
  mesh('Upper lip',[(.154,side*.040,-.073),(.161,side*.018,-.068),(.163,0,-.072),(.161,0,-.077),(.157,side*.022,-.078)],[(0,1,2),(0,2,3),(0,3,4)],blush,True)
  mesh('Lower lip',[(.154,side*.040,-.073),(.161,0,-.077),(.161,0,-.084),(.155,side*.025,-.081)],[(0,1,2),(0,2,3)],blush,True)
# Hair has an open face, actual silhouette and contoured scalp rather than
# a second intersecting head. Three silhouettes reuse the exact head datum.
for style in range(3):
 begin('hair'+str(style),'character','head centre')
 n=32;rows=7;pts=[]
 for i in range(rows+1):
  v=i/rows
  for j in range(n):
   a=2*pi*j/n;front=max(0,cos(a));rear=max(0,-cos(a))
   edge=.99+.30*(1-front)+.39*rear+(style==2)*.16*rear
   p=.025+edge*v
   wave=1+.035*cos(a*9+i*.3+style)
   pts.append((-.025+.174*wave*sin(p)*cos(a),.158*wave*sin(p)*sin(a),.018+.177*cos(p)+.010*cos(3*a)*v))
 faces=[(i*n+j,(i+1)*n+j,(i+1)*n+(j+1)%n,i*n+(j+1)%n) for i in range(rows) for j in range(n)]
 mesh('Sculpted swept hair silhouette',pts,faces,hair,True)
 if style==2:
  ell('Tied hair at nape',(-.166,0,-.07),(.063,.09,.088),hair,14,8)
  ell('Short tied tail',(-.183,0,-.152),(.038,.044,.081),hair,12,7)

# Fitted palm/knuckle mesh for articulated hands. The grip opening lies on
# the local X axis, matching sword, axe and spear attachment coordinates.
begin('hand','character','grip')
ell('Palm',(-.020,0,.011),(.054,.037,.062),complexion,14,8)
for j in range(4):
 y=(j-1.5)*.018
 rod('Proximal finger',(.012,y,.045),(.041,y,.018),.011,complexion,8,.009)
 rod('Bent finger',(.041,y,.018),(.029,y,-.013),.0095,complexion,8,.008)
 ell('Finger pad',(.025,y,-.019),(.012,.009,.013),complexion,10,5)
rod('Opposed thumb',(-.023,-.034,.029),(.015,-.043,-.015),.015,complexion,10,.011)
ell('Thumb pad',(.027,-.028,-.026),(.015,.012,.015),complexion,10,5)
# Hand-built armor shells with clearance around the sculpted face. An open
# sallet and nasal bascinet expose facial anatomy instead of painting eyes on metal.
for k in range(3):
 begin('helmet'+str(k),'wearable','head centre')
 n=28
 if k==0:
  rings('Sallet crown',[(.050,.185,.184,-.018,0),(.11,.181,.180,-.025,0),(.18,.145,.150,-.038,0),(.231,.074,.085,-.043,0),(.245,.008,.010,-.049,0)],steel,n)
  hoop('Hammered rim',.210,.209,.055,.028,.019,iron,n)
  for sign in [-1,1]:
   pts=[(-.174,sign*.128,.061),(.07,sign*.171,.05),(.048,sign*.169,-.106),(-.119,sign*.151,-.119),(-.191,sign*.087,-.064)]
   mesh('Curved cheek and nape protection',pts,[tuple(range(5))],iron)
   for y in [sign*.168]:ell('Rivet',(.041,y,.057),(.014,.012,.014),gold,10,6)
 elif k==1:
  rings('Raised bascinet',[(.047,.187,.181,-.015,0),(.097,.17,.172,-.016,0),(.18,.122,.132,-.039,0),(.252,.072,.084,-.061,0),(.282,.009,.011,-.074,0)],steel,n)
  hoop('Brow ring',.19,.191,.055,.024,.014,iron,n)
  rod('Nasal guard',(.184,0,.073),(.188,0,-.043),.017,iron,12,.013)
  for sign in [-1,1]:
   rod('Cheek plate',(-.042,sign*.17,.05),(-.062,sign*.16,-.115),.035,iron,10,.043)
   ell('Helmet clasp',(.012,sign*.173,.054),(.012,.014,.013),gold,10,6)
 else:
  # Actual raised faceplate with two open eye slots, ventilated lower plates.
  rings('Greathelm shell',[(-.142,.189,.195,-.014,0),(.00,.193,.194,-.019,0),(.148,.184,.184,-.025,0),(.195,.14,.148,-.033,0),(.207,.021,.025,-.043,0)],steel,n,False)
  # Cut the front sector from the cylindrical shell; bridge and brow are
  # separated so the eyes are not painted onto a solid surface.
  obj=bpy.data.objects.get('Greathelm shell');polys=[tuple(p.vertices) for p in obj.data.polygons if not all(obj.data.vertices[i].co.x>.083 for i in p.vertices)]
  pts=[tuple(v.co) for v in obj.data.vertices];obj.data.clear_geometry();obj.data.from_pydata(pts,[],polys);obj.data.update()
  if not obj.data.materials:obj.data.materials.append(steel)
  box('Forged upper visor',(.165,0,.096),(.048,.253,.101),steel,.012)
  box('Ventilated lower faceplate',(.166,0,-.078),(.045,.26,.127),iron,.012)
  box('Nose bridge',(.184,0,.008),(.026,.024,.071),gold,.006)
  for sign in [-1,1]:
   for j in range(3):ell('Ventilation hole',(.191,sign*(.045+j*.029),-.070),(.003,.008,.008),darkmetal,8,4)

# Continuous animal skull/muzzle profiles authored as a single curved mesh;
# no overlapping ball-shaped snouts. Ear and antler rig remains animated.
fur_master=mat('Animal coat master',0x9d8065,8,.91)
fur_under=mat('Animal undercoat',0xc7b69e,8,.94)
animalnose=mat('Animal nose',0x3f332c,9,.62)
animaleye=mat('Animal eye',0x25221f,10,.43)
animaliris=mat('Animal iris',0x806747,10,.52)
animal_profiles={
 'deerhead':([(-.21,.082,.113,.008),(-.15,.12,.157,0),(-.03,.137,.161,0),(.10,.117,.135,-.008),(.21,.087,.100,-.018),(.31,.069,.071,-.028),(.36,.050,.048,-.029)],(.068,.12,.045),(.36,.0,-.024),(.034,.060,.039)),
 'boarhead':([(-.28,.133,.179,.03),(-.18,.194,.224,.024),(-.03,.207,.223,0),(.13,.172,.18,-.035),(.28,.122,.117,-.091),(.43,.103,.082,-.13),(.52,.113,.071,-.14)],(.128,.171,.057),(.53,0,-.138),(.031,.12,.068)),
 'harehead':([(-.16,.085,.101,0),(-.10,.118,.143,.005),(0,.132,.15,.0),(.09,.107,.118,-.008),(.16,.082,.067,-.033),(.215,.05,.048,-.034)],(.064,.119,.028),(.215,0,-.026),(.022,.034,.023)),
 'wolfhead':([(-.22,.115,.142,.015),(-.13,.157,.17,.01),(.015,.163,.174,0),(.13,.118,.123,-.013),(.23,.088,.086,-.037),(.32,.077,.069,-.045),(.40,.05,.047,-.048)],(.092,.143,.053),(.404,0,-.042),(.030,.061,.049))
}
for name,(sections,eye,nose,nscale) in animal_profiles.items():
 begin(name,'animal','head centre')
 n=20
 # +X down muzzle. A broad brow slopes naturally into narrow cheek and nose.
 pts=[(x,ry*cos(j*2*pi/n),cz+rz*sin(j*2*pi/n)) for x,ry,rz,cz in sections for j in range(n)]
 faces=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(sections)-1) for j in range(n)]
 faces += [tuple(reversed(range(n))),tuple(range((len(sections)-1)*n,len(sections)*n))]
 obj=mesh('Anatomically shaped skull and muzzle',pts,faces,fur_master,True)
 obj.data.materials.append(fur_under)
 for p in obj.data.polygons:
  if p.center.z<-.055 and p.center.x>.025:p.material_index=1
 ell('Nose leather',nose,nscale,animalnose,14,8)
 for sign in [-1,1]:
  x,y,z=eye;loc=(x,sign*y,z)
  ell('Orbital rim',(x,sign*y,z),(.041,.018,.033),fur_under,12,7)
  ell('Recessed dark eyelid',(x,sign*(y+.011),z),(.031,.011,.019),animaleye,12,7)
  ell('Eye iris',(x+.008,sign*(y+.022),z),(.013,.005,.014),animaliris,10,5)
  ell('Pupil',(x+.010,sign*(y+.026),z),(.006,.003,.011),animaleye,10,5)
  if name=='boarhead':
   ell('Nostril',(nose[0]+.023,sign*.047,nose[2]+.011),(.007,.018,.014),animaleye,10,6)
  # Subtle mouth seam follows the actual length of the muzzle.
  r=sections[-2];end=sections[-1];rod('Mouth line',(r[0],sign*r[1]*.77,r[3]-.048),(end[0]-.01,sign*end[1]*.78,end[3]-.026),.004,animalnose,7,.002)

# Export indexed local geometry with material IDs and per-face smooth flag.
deps=bpy.context.evaluated_depsgraph_get()
palette=[];palette_index={}
def ink(m):
 k=(int(m['ink']),int(m['tag']))
 if k not in palette_index:palette_index[k]=len(palette);palette.append(list(k))
 return palette_index[k]
def encoded(x):return base64.b64encode(x).decode('ascii')
records={}
for name,data in assets.items():
 coords=[];faces=[];lookup={};lo=[1e9]*3;hi=[-1e9]*3
 for obj in data['collection'].objects:
  ob=obj.evaluated_get(deps);me=ob.to_mesh();me.calc_loop_triangles()
  # Weld only per object, preserving individual part material boundaries.
  vi=[]
  for v in me.vertices:
   pos=ob.matrix_world@v.co;key=tuple(round(float(q)*1000) for q in pos)
   if any(abs(x)>32767 for x in key):raise ValueError(name)
   for i in range(3):lo[i]=min(lo[i],key[i]);hi[i]=max(hi[i],key[i])
   vi.append(len(coords)//3);coords.extend(key)
  for tr in me.loop_triangles:
   pol=me.polygons[tr.polygon_index];m=me.materials[pol.material_index]
   ids=[vi[i] for i in tr.vertices];faces.append(struct.pack('<HHHBB',*ids,ink(m),int(pol.use_smooth)))
  ob.to_mesh_clear()
 if len(coords)//3>65535:raise ValueError(name)
 records[name]=dict(category=data['category'],anchor=data['anchor'],bounds=[lo,hi],vertices=encoded(struct.pack('<'+'h'*len(coords),*coords)),triangles=encoded(b''.join(faces)),count=len(faces))
 print('ASSET',name,len(coords)//3,len(faces))
(OUT/'blenderAssets21.js').write_text("'use strict';\n// Generated by BlenderAssets21.py in Blender 4.3, original indexed geometry.\nconst blenderPalette21="+json.dumps(palette,separators=(',',':'))+";\nconst blenderAssets21="+json.dumps(records,separators=(',',':'))+";\n")
# Store each collection side by side for convenient editing rather than overlap at origin.
for i,(name,data) in enumerate(assets.items()):
 for obj in data['collection'].objects:obj.location.x+=(i%6)*4;obj.location.y+=(i//6)*4
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'Art'/'ThornmereAssets21.blend'),compress=True)
print('EXPORTED',len(records),'assets')
