"""Original Thornmere carriage workshop, Blender 4.3.
Run blender -b -t 4 -P Unreal/Thornmere/Art/BlenderProps23.py to regenerate
the editable .blend and browser mesh pack. Model units: metres, Z up, +X forward.
Separate authored high and low meshes; all geometry and palettes made here.
"""
import bpy, math, struct, json, base64
from pathlib import Path
from math import sin,cos,pi
from mathutils import Vector, Quaternion
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'Content'/'Valley'
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for c in list(bpy.data.collections):
 if c.name!='Collection': bpy.data.collections.remove(c)
assets={}
active=None
def material(name,ink,tag,rough=.75,metal=0):
 m=bpy.data.materials.new(name);rgb=tuple((ink>>sh&255)/255 for sh in (16,8,0))
 m.diffuse_color=(*rgb,1);m.use_nodes=True;m['ink']=ink;m['tag']=tag
 bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*rgb,1);bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=metal
 return m
oak=material('Weathered oak heartwood',0x70523b,20)
oaks=[oak,material('Dry oak',0x886947,20),material('Rain dark oak',0x604734,20),material('Grey settled oak',0x87765d,20)]
ash=material('Carved ash spokes',0xa1875e,20);end=material('Fresh-cut endgrain',0xb29b71,21)
bark=[material('Oak bark',0x5d4934,11),material('Ash bark',0x837760,11),material('Pine bark',0x71533b,11)]
iron=material('Oxidised wrought iron',0x474b49,7,.50,.73);band=material('Worn rim iron',0x7a7e75,7,.4,.83)
canvas=material('Oiled flax canvas',0xc1b38d,8);shade=material('Canvas in the shade',0x8f8065,8)
seam=material('Stitched linen seam',0xdfcda5,8);cloth=material('Faded red merchant cloth',0x925d4a,8)
rope=material('Hemp binding',0xb09b6e,8);sack=material('Coarse grain sack',0xb49c72,8);clay=material('Kiln fired stoneware',0x926c57,9);glaze=material('Black glaze',0x483d32,9)
water=material('Still trough water',0x738a78,7,.22)
def begin(name):
 global active
 active=bpy.data.collections.new(name);bpy.context.scene.collection.children.link(active)
 active['category']='prop';active['anchor']='ground';assets[name]=active
def mesh(name,pts,faces,m,smooth=False):
 d=bpy.data.meshes.new(name);d.from_pydata(pts,[],faces);d.update()
 o=bpy.data.objects.new(name,d);active.objects.link(o);d.materials.append(m)
 if smooth:
  for p in d.polygons:p.use_smooth=True
 return o
QUADS=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
UNIT=[(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]
def box(name,loc,dims,m,yaw=0):
 x,y,z=loc;u,v,w=(q*.5 for q in dims);c,s=cos(yaw),sin(yaw)
 return mesh(name,[(x+a*u*c-b*v*s,y+a*u*s+b*v*c,z+d*w) for a,b,d in UNIT],QUADS,m)
def beam(name,a,b,width,depth,m,taper=1):
 a,b=Vector(a),Vector(b);d=(b-a).normalized()
 helper=Vector((0,1,0)) if abs(d.y)<.9 else Vector((1,0,0))
 u=helper.cross(d).normalized()*width*.5;v=d.cross(u).normalized()*depth*.5
 points=[a+u*i+v*j for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
 points.extend([b+(u*i+v*j)*taper for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]])
 return mesh(name,points,QUADS,m)
def cylinder(name,a,b,r,m,n=12,r2=None,smooth=True):
 a,b=Vector(a),Vector(b);d=(b-a).normalized();axis=Vector((0,1,0)) if abs(d.y)<.92 else Vector((1,0,0))
 u=axis.cross(d).normalized();v=d.cross(u).normalized()
 pts=[p+(u*cos(i*2*pi/n)+v*sin(i*2*pi/n))*radius for p,radius in [(a,r),(b,r if r2 is None else r2)] for i in range(n)]
 f=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]+[tuple(reversed(range(n))),tuple(range(n,2*n))]
 return mesh(name,pts,f,m,smooth)
def ring(name,center,outer,inner,thickness,n,m,segments=False):
 x,y,z=center
 # In the XZ plane, with axles along Y. Each spoke-free rim is a solid
 # annulus, not a disc, so daylight shows through from every angle.
 rows=[(y-thickness*.5,outer),(y+thickness*.5,outer),(y+thickness*.5,inner),(y-thickness*.5,inner)]
 pts=[(x+r*sin(i*2*pi/n),Y,z+r*cos(i*2*pi/n)) for Y,r in rows for i in range(n)]
 faces=[(k*n+i,k*n+(i+1)%n,((k+1)%4)*n+(i+1)%n,((k+1)%4)*n+i) for k in range(4) for i in range(n)]
 obj=mesh(name,pts,faces,m,False)
 if segments:
  for q in oaks[1:]:obj.data.materials.append(q)
  for p in obj.data.polygons:p.material_index=(p.index%n//max(1,n//8))%4
 return obj
def wheel(x,y,r,high):
 z=r;n=20 if high else 10;center=(x,y,z)
 if high:
  ring('Iron tyre',center,r,r-.022,.106,n,band)
  ring('Felloe rim',center,r-.021,r-.107,.09,n,oak,True)
 else:
  obj=ring('Simplified felloe with iron running face',center,r,r-.107,.104,n,oak)
  obj.data.materials.append(band)
  for p in obj.data.polygons:
   if p.index<n:p.material_index=1
 # Solid, tapered timber spokes are mortised to the hub and felloes.
 for k in range(10 if high else 5):
  t=k*2*pi/(10 if high else 5)
  a=(x+.09*sin(t),y,z+.09*cos(t));b=(x+(r-.085)*sin(t),y,z+(r-.085)*cos(t))
  beam('Mortised ash spoke',a,b,.048 if high else .055,.064,ash,.82)
 cylinder('Turned wooden nave',(x,y-.102,z),(x,y+.102,z),.119,oak,12 if high else 6,.105)
 if high:
  cylinder('Iron nave collar',(x,y-.126,z),(x,y-.100,z),.086,iron,12)
  cylinder('Axle pin',(x,y-.137,z),(x,y+.137,z),.039,band,8)
  for k in range(4):
   t=k*pi/2
   cylinder('Tyre rivet',(x+(r-.045)*sin(t),y-.061,z+(r-.045)*cos(t)),(x+(r-.045)*sin(t),y-.048,z+(r-.045)*cos(t)),.011,iron,6)
   cylinder('Tyre rivet',(x+(r-.045)*sin(t),y+.048,z+(r-.045)*cos(t)),(x+(r-.045)*sin(t),y+.061,z+(r-.045)*cos(t)),.011,iron,6)
def axle(x,r,width,high):
 cylinder('Wrought axle',(x,-width*.57,r),(x,width*.57,r),.052,iron,12 if high else 6)
 for sign in [-1,1]:wheel(x,sign*width*.50,r,high)
def underframe(length,width,z,high):
 for sign in [-1,1]:
  box('Mortised chassis rail',(0,sign*width*.35,z),(length,.125,.14),oak)
 for x in [-length*.35,length*.35]:
  box('Cross bearer',(x,0,z+.055),(.16,width*.92,.115),oaks[2])
 if high:
  for sign in [-1,1]:
   for x in [-length*.36,length*.36]:
    box('Forged bracket',(x,sign*width*.36,z-.045),(.23,.145,.025),iron)
    cylinder('Bracket rivet',(x,sign*width*.36,z-.063),(x,sign*width*.36,z-.049),.023,band,8)
def bed(length,width,z,high):
 count=6 if high else 3
 for i in range(count):
  box('Long floor board',(0,(i-(count-1)*.5)*width/count,z),(length,width/count-.008,.068),oaks[i%4])
def sidewall(length,width,z,high,h=.41):
 for sign in [-1,1]:
  n=3 if high else 2
  for j in range(n):
   box('Lapped side plank',(0,sign*(width*.5-.018),z+.039+(j+.5)*h/n),(length,.065,h/n-.009),oaks[(j+1)%4])
  for x in [-length*.44,0,length*.44]:
   box('External rail post',(x,sign*(width*.5+.019),z+h*.5),(.09,.105,h+.17),oak)
  box('Upper capping rail',(0,sign*(width*.5-.016),z+h+.061),(length+.09,.115,.065),ash)
  if high:
   for x in [-length*.44,length*.44]:
    for zz in [z+.12,z+h-.06]:
     cylinder('Rail bolt',(x,sign*(width*.5+.079),zz),(x,sign*(width*.5+.099),zz),.022,iron,8)
 for x in [-length*.5+.02,length*.5-.02]:
  box('Endboard',(x,0,z+h*.52),(.064,width-.06,h-.025),oaks[2])
def shaft(length,width,z,high,hand=False):
 # Shafts taper towards their grip/harness end. Actual axle wheels carry
 # the load; there are no floating unsupported underbodies.
 ext=1.0 if hand else 1.2
 for sign in [-1,1]:
  a=(length*.23,sign*width*.39,z-.09)
  b=(length*.5+ext,sign*(width*.38 if hand else width*.22),z+.22)
  beam('Ash shaft',a,b,.075,.10,oak,.74)
  if high:
   c=Vector(a)*.13+Vector(b)*.87
   cylinder('Worn handle or harness ferrule',c,b,.052,iron,9,.044)
 if not hand:
  box('Yoke',(length*.5+ext-.17,0,z+.20),(.095,width*.59,.075),ash)
  cylinder('Yoke eye',(length*.5+ext-.1,0,z+.24),(length*.5+ext-.1,0,z+.32),.044,iron,8)
def barrel(x,y,z,r,h,high):
 n=12 if high else 7;rows=[(z,r*.84),(z+.15*h,r*.96),(z+.5*h,r),(z+.85*h,r*.96),(z+h,r*.86)]
 pts=[(x+rad*cos(i*2*pi/n),y+rad*sin(i*2*pi/n),zz) for zz,rad in rows for i in range(n)]
 faces=[(k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i) for k in range(len(rows)-1) for i in range(n)]
 faces.extend([tuple(reversed(range(n))),tuple(range(4*n,5*n))])
 o=mesh('Crafted barrel staves',pts,faces,oak)
 for q in oaks[1:]:o.data.materials.append(q)
 for p in o.data.polygons:p.material_index=p.index%n%4
 for zz,rr in [(z+.16*h,r*.985),(z+.83*h,r*.985)]:
  cylinder('Barrel hoop',(x,y,zz-.021),(x,y,zz+.021),rr,iron,n)
 cylinder('Barrel lid',(x,y,z+h),(x,y,z+h+.018),r*.83,ash,n)
def crate(x,y,z,w,d,h,high):
 box('Slatted cargo box',(x,y,z+h*.5),(w,d,h),oaks[2])
 if high:
  for side in [-1,1]:
   for i in range(3):
    box('Crate face plank',(x,y+side*(d*.5+.005),z+(i+.5)*h/3),(w,.016,h/3-.006),oaks[i%4])
   for xx in [x-w*.37,x+w*.37]:
    box('Crate upright',(xx,y+side*(d*.5+.026),z+h*.5),(.055,.041,h+.028),ash)
def sack_at(x,y,z,r,h,high):
 n=14 if high else 7
 rows=[(0,.76),(.1,.98),(.48,1),(.79,.86),(.91,.43),(1,.52)]
 pts=[(x+r*rad*cos(i*2*pi/n),y+r*.84*rad*sin(i*2*pi/n),z+h*zz) for zz,rad in rows for i in range(n)]
 faces=[(k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i) for k in range(len(rows)-1) for i in range(n)]
 faces.extend([tuple(reversed(range(n))),tuple(range((len(rows)-1)*n,len(rows)*n))])
 mesh('Bound grain sack',pts,faces,sack,True)
 cylinder('Hemp throat tie',(x,y,z+h*.90),(x,y,z+h*.934),r*.48,rope,n)
def wagon(high,covered=False,logging=False):
 length=2.64 if logging else 2.86;width=1.26;z=.85
 axle(-.95,.54,1.66,high);axle(.87,.48,1.66,high);underframe(length,width,z-.12,high)
 bed(length,width,z,high);shaft(length,width,z,high)
 if logging:
  for xx in [-1.08,.99]:
   box('Heavy timber bunk',(xx,0,z+.07),(.22,1.42,.19),oaks[2])
   for y in [-.67,.67]:
    beam('Log restraining stanchion',(xx,y,z-.14),(xx,y*1.05,z+.69),.15,.13,oak,.83)
  # Asymmetric layered stack, individual bark and open end grain.
  groups=[(-.36,.19,.18),(.04,.19,.195),(.41,.17,.17),(-.18,.51,.17),(.20,.48,.17)]
  for i,(y,zz,r) in enumerate(groups):
   l=2.53+(i%3)*.17;x=-.13+(i%2)*.14;z0=z+zz+.07
   cylinder('Felled log',(x-l*.5,y,z0),(x+l*.5,y,z0+.025),r,bark[i%3],14 if high else 7,r*.91)
   for sign in [-1,1]:
    endx=x+sign*l*.5
    cylinder('Sawn timber end',(endx-.015*sign,y,z0+(.025 if sign>0 else 0)),(endx+.004*sign,y,z0+(.025 if sign>0 else 0)),r*.82,end,14 if high else 7)
    if high:
     cylinder('Visible growth-ring pith',(endx+.004*sign,y,z0+(.025 if sign>0 else 0)),(endx+.010*sign,y,z0+(.025 if sign>0 else 0)),r*.40,ash,9)
   if high:
    for j in range(3):
     a=(i+j)*2.09
     cylinder('Bark fissure relief',(x-l*.45,y+r*.96*cos(a),z0+r*.96*sin(a)),(x+l*.45,y+r*.87*cos(a),z0+.025+r*.87*sin(a)),.013,oaks[2],5)
  for xx in [-.82,.86]:
   path=[(xx,-.66,z+.17),(xx,-.56,z+.49),(xx,-.35,z+.74),(xx,.1,z+.79),(xx,.5,z+.65),(xx,.67,z+.21)]
   for a,b in zip(path,path[1:]):cylinder('Hemp cargo lash',a,b,.024,rope,7 if high else 4)
 else:
  sidewall(length,width,z,high,h=.40)
  # Front driver's seat and foot board stand apart from the cargo well.
  box('Coach bench',(.99,0,z+.65),(.36,width+.09,.088),ash)
  for sign in [-1,1]:beam('Seat bracket',(.99,sign*.39,z+.65),(.85,sign*.39,z+.14),.065,.08,oak)
  box('Coach footrest',(1.41,0,z+.12),(.38,width*.85,.075),oaks[1])
  if covered:
   # Weighted linen cover stretched over bent wooden bows. Both sides
   # and inner lining authored, with open expedition-style entrance.
   base=z+.41;r=.68;sz=.88;n=14 if high else 8;rows=7 if high else 2
   def point(i,j,inner=False):
    a=pi*j/n;X=-1.38+2.27*i/rows;fold=(.019*sin(i*2.9+j*.8) if high else 0)*sin(a)
    rad=r-.012 if inner else r
    return (X,-rad*cos(a),base+(sz-(.014 if inner else 0)+fold)*sin(a)+.008*sin(i*pi/rows))
   for inside in [False,True]:
    pts=[point(i,j,inside) for i in range(rows+1) for j in range(n+1)]
    faces=[]
    for i in range(rows):
     for j in range(n):
      f=(i*(n+1)+j,(i+1)*(n+1)+j,(i+1)*(n+1)+j+1,i*(n+1)+j+1)
      faces.append(tuple(reversed(f)) if inside else f)
    mesh('Interior canvas lining' if inside else 'Curved flax canopy',pts,faces,shade if inside else canvas,True)
   for i in [0,rows//2,rows]:
    pts=[point(i,j,True) for j in range(n+1)]
    for a,b in zip(pts,pts[1:]):cylinder('Bent ash bow',a,b,.031,ash,7 if high else 4)
   if high:
    for i in [0,rows//3,rows*2//3,rows]:
     pts=[point(i,j) for j in range(n+1)]
     for a,b in zip(pts,pts[1:]):cylinder('Raised waterproof stitched seam',a,b,.011,seam,4)
   for i in [0,rows]:
    # Rolled/cinch-back flap so the end is visibly open.
    for side in [-1,1]:
     X=-1.38 if i==0 else .89
     a=(X,side*.64,base);b=(X,side*.60,base+.34);c=(X,side*.38,base+.62)
     mesh('Pulled-back curtain',[a,b,c,(X,side*.19,base+.03)],[(0,1,2,3),(3,2,1,0)],cloth)
     cylinder('Curtain tie',a,(X,side*.41,base+.10),.020,rope,6)
   crate(-.75,-.26,z+.045,.48,.52,.41,high)
   sack_at(-.62,.30,z+.05,.22,.48,high)
  else:
   barrel(-.92,-.30,z+.046,.24,.58,high)
   barrel(-.92,.29,z+.046,.23,.53,high)
   crate(-.16,0,z+.045,.69,.93,.38,high)
   sack_at(.43,-.31,z+.044,.22,.44,high)
def handcart(high):
 length=1.58;width=.84;z=.56
 axle(-.21,.38,1.09,high);underframe(length,width,z-.11,high)
 shaft(length,width,z,high,True);bed(length,width,z,high)
 sidewall(length,width,z,high,.22)
 for sign in [-1,1]:beam('Resting support foot',(.55,sign*.30,z-.08),(.65,sign*.30,.03),.066,.064,oak)
 sack_at(-.34,-.18,z+.04,.23,.51,high)
 sack_at(-.29,.21,z+.04,.20,.46,high)
 crate(.32,0,z+.035,.50,.67,.30,high)
def trough(high):
 # A carved livestock trough and modest fodder rack, in one coherent yard prop.
 L=1.92;D=.73
 for xx in [-.72,.72]:
  beam('Trestle',(xx,-.24,.07),(xx,.22,.43),.13,.12,oak)
  beam('Trestle',(xx,.24,.07),(xx,-.22,.43),.13,.12,oak)
 box('Trough bed',(0,0,.40),(L,D,.10),oaks[2])
 for sign in [-1,1]:
  beam('Carved trough rim',(-L*.5,sign*.33,.62),(L*.5,sign*.33,.62),.115,.10,ash)
  mesh('Flared trough side',[(-L*.50,sign*.22,.42),(L*.50,sign*.22,.42),(L*.50,sign*.37,.65),(-L*.50,sign*.37,.65)],[(0,1,2,3),(3,2,1,0)],oak)
 for sign in [-1,1]:box('Endboard',(sign*.91,0,.53),(.10,.70,.27),oak)
 box('Water line',(0,0,.50),(1.72,.53,.014),water)
 # Leaning timber hay rack with realistic openings.
 for xx in [-.78,.78]:
  beam('Rack pillar',(xx,.45,.02),(xx,.55,1.02),.10,.10,oak)
 for z in [.53,.97]:
  box('Horizontal rack bearer',(0,.55,z),(1.72,.09,.09),ash)
 for i in range(7 if high else 4):
  x=-.69+1.38*i/(6 if high else 3)
  beam('Hay rack slat',(x,.39,.52),(x,.56,.97),.055,.06,oak)
 if high:
  for i in range(6):
   x=-.68+i*.25
   beam('Stalks protruding from rack',(x,.59,.62),(x+.03,.70,.86),.08,.055,sack)

# Build from independent editable primitives (not imported or derivative).
for label,f in [('freightwagon',lambda h:wagon(h)),('handcart',handcart),('loggingwagon',lambda h:wagon(h,logging=True)),('merchantwagon',lambda h:wagon(h,covered=True)),('troughrack',trough)]:
 for high,lod in [(True,'hi'),(False,'lo')]:
  begin(label+'23_'+lod);f(high)
# Browser exporter. All positions quantized in millimetres; triangle data
# retains material and smooth flag per face. Identical layout to V21 decoder.
palette=[];palette_index={}
def index(m):
 k=(int(m['ink']),int(m['tag']))
 if k not in palette_index:palette_index[k]=len(palette);palette.append(list(k))
 return palette_index[k]
def b64(raw):return base64.b64encode(raw).decode('ascii')
records={}
for name,collection in assets.items():
 points=[];triangles=[];lo=[1e9]*3;hi=[-1e9]*3
 for obj in collection.objects:
  data=obj.data;data.calc_loop_triangles();offset=len(points)//3
  for v in data.vertices:
   p=tuple(round(float(q)*1000) for q in v.co);points.extend(p)
   for i,n in enumerate(p):lo[i]=min(lo[i],n);hi[i]=max(hi[i],n)
  for tr in data.loop_triangles:
   pol=data.polygons[tr.polygon_index]
   ids=[offset+i for i in tr.vertices]
   triangles.append(struct.pack('<HHHBB',*ids,index(data.materials[pol.material_index]),int(pol.use_smooth)))
 records[name]=dict(category='prop',anchor='ground',bounds=[lo,hi],vertices=b64(struct.pack('<'+'h'*len(points),*points)),triangles=b64(b''.join(triangles)),count=len(triangles))
 print('PROP',name,len(points)//3,len(triangles),lo,hi)
(OUT/'blenderProps23.js').write_text("'use strict';\n// Original editable prop meshes generated by BlenderProps23.py.\nconst blenderPropsPalette23="+json.dumps(palette,separators=(',',':'))+";\nconst blenderProps23="+json.dumps(records,separators=(',',':'))+";\n")
# Keep every piece editable. Align each near/far model in its own space
# in the native file AFTER export so local browser origins remain at ground.
for i,(name,c) in enumerate(assets.items()):
 for obj in c.objects:obj.location.x+=(i%2)*7;obj.location.y+=(i//2)*5
bpy.context.scene.unit_settings.system='METRIC'
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'Art'/'ThornmereProps23.blend'),compress=True)
print('EXPORTED',len(assets),'LOD meshes from original source')
