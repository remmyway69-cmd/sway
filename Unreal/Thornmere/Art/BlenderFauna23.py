"""Original Thornmere fauna studio (no third-party assets).
blender -b -t 4 -P Unreal/Thornmere/Art/BlenderFauna23.py
The authored, compact separate torso/skull pieces bind to the procedural
quadruped skeleton. X forward, Y left, Z up, origin at attachment point.
High and medium variants share the same outlines and skin palette.
"""
import bpy, math, json, base64, struct
from pathlib import Path
from math import sin,cos,pi
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'Content'/'Valley'
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for c in list(bpy.data.collections):
 if c.name!='Collection': bpy.data.collections.remove(c)
def mat(name,ink,tag=23,roughness=.85):
 m=bpy.data.materials.new(name)
 rgb=[((ink>>sh)&255)/255 for sh in (16,8,0)]
 m.diffuse_color=(*rgb,1);m.use_nodes=True
 bs=m.node_tree.nodes.get('Principled BSDF')
 bs.inputs['Base Color'].default_value=(*rgb,1);bs.inputs['Roughness'].default_value=roughness
 m['ink']=ink;m['tag']=tag
 return m
coat=mat('Coat · pigment master',0x9d8065);under=mat('Undercoat · lighter',0xc7b69e)
dorsal=mat('Spine · dark guard hairs',0x6f5947)
shaded=mat('Guard hair · low',0x8d735b);lit=mat('Guard hair · high',0xae9174)
mark=mat('Markings · contrasting coat',0x53463d)
nose=mat('Nose leather',0x3f332c,9,.5);eye=mat('Eye pupil',0x211e1c,10,.25)
iris=mat('Amber brown iris',0x8a7043,10,.40);lid=mat('Eyelid',0x4c4039,8)
eyeLight=mat('Eye glint',0xddd7bc,10,.27)
snout=mat('Muzzle skin',0x9b7369,10,.85)
pal=[coat,under,dorsal,shaded,lit,mark]
assets={}
active=None
def begin(name,category='animal'):
 global active
 active=bpy.data.collections.new(name);bpy.context.scene.collection.children.link(active)
 active['category']=category
 assets[name]=active
def own(obj,name,m,smooth=True):
 obj.name=name
 for c in list(obj.users_collection):c.objects.unlink(obj)
 active.objects.link(obj);obj.data.materials.append(m)
 for p in obj.data.polygons:p.use_smooth=smooth
 return obj
def mesh(name,points,faces,m,smooth=True):
 d=bpy.data.meshes.new(name);d.from_pydata(points,[],faces);d.update()
 return own(bpy.data.objects.new(name,d),name,m,smooth)
def ell(name,loc,scale,m,seg=12,rings=6):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=rings,location=loc)
 o=bpy.context.object;o.scale=scale;return own(o,name,m)
def rod(name,a,b,r,m,n=8,r2=None):
 a,b=Vector(a),Vector(b)
 bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=r if r2 is None else r2,depth=(b-a).length,location=(a+b)*.5)
 o=bpy.context.object;o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler();return own(o,name,m)

# x, transverse radius, vertical radius, local vertical centre.
# Closed silhouette includes forequarter/rump/muscle transition, meaningful
# withers, tapered belly, shoulder and pelvic masses instead of spheres.
body={
 'deer':[(-.82,.018,.032,.045),(-.73,.145,.18,.01),(-.59,.237,.286,-.018),(-.42,.246,.284,-.02),(-.24,.224,.27,-.015),(-.05,.216,.252,.00),(.18,.24,.283,.024),(.36,.256,.323,.025),(.51,.212,.293,.058),(.65,.148,.214,.105),(.73,.02,.025,.135)],
 'boar':[(-.77,.02,.035,-.045),(-.64,.152,.193,-.035),(-.48,.22,.267,-.016),(-.27,.251,.3,0),(-.05,.283,.334,.01),(.16,.31,.368,.028),(.34,.317,.398,.048),(.48,.263,.365,.039),(.61,.187,.285,.016),(.70,.06,.151,-.025),(.745,.017,.039,-.043)],
 'wolf':[(-.72,.024,.024,-.07),(-.64,.132,.165,-.05),(-.48,.216,.244,-.045),(-.32,.2,.225,-.04),(-.14,.185,.208,-.015),(.04,.202,.248,.012),(.23,.242,.3,.03),(.39,.242,.284,.055),(.51,.21,.236,.092),(.63,.118,.145,.119),(.69,.023,.04,.126)],
 'hare':[(-.48,.015,.032,-.02),(-.4,.119,.158,-.006),(-.31,.17,.211,.02),(-.2,.18,.209,.014),(-.07,.163,.181,.008),(.04,.137,.15,.012),(.16,.119,.144,.033),(.25,.095,.111,.063),(.31,.042,.075,.077),(.34,.012,.025,.086)],
 'sheep':[(-.63,.02,.034,.02),(-.55,.16,.20,.02),(-.42,.265,.288,.04),(-.24,.327,.338,.025),(-.05,.339,.35,.014),(.12,.333,.335,.028),(.31,.29,.298,.043),(.45,.245,.274,.055),(.55,.144,.188,.064),(.61,.025,.03,.073)],
 'cow':[(-.97,.035,.04,.03),(-.89,.225,.31,.035),(-.70,.294,.388,.026),(-.52,.321,.385,.015),(-.33,.352,.398,-.01),(-.11,.361,.41,-.015),(.12,.349,.425,.002),(.33,.322,.41,.035),(.52,.297,.376,.04),(.70,.244,.288,.057),(.83,.138,.188,.085),(.9,.02,.04,.09)],
 'pig':[(-.68,.02,.039,.00),(-.58,.175,.211,.015),(-.4,.253,.291,.016),(-.21,.272,.315,.01),(0,.284,.32,0),(.23,.279,.313,.005),(.4,.231,.267,.006),(.54,.173,.211,.012),(.65,.075,.122,.02),(.69,.018,.03,.01)],
 'goat':[(-.66,.025,.04,.04),(-.58,.161,.201,.023),(-.44,.219,.28,.005),(-.28,.212,.282,-.012),(-.08,.219,.268,-.01),(.15,.225,.278,.012),(.31,.231,.288,.037),(.46,.208,.273,.063),(.57,.13,.18,.085),(.64,.02,.03,.09)]
}
# x, width, height, z; eye and muzzle dimensions and jaw profile.
heads={
 'deer':([(-.22,.05,.08,.008),(-.17,.105,.14,0),(-.08,.139,.167,.004),(.02,.141,.159,0),(.11,.111,.128,-.006),(.19,.093,.103,-.024),(.27,.079,.08,-.039),(.36,.064,.065,-.043),(.39,.042,.037,-.04)],(.055,.129,.05),(.395,0,-.037),(.036,.065,.047)),
 'boar':([(-.29,.061,.08,.026),(-.21,.165,.214,.039),(-.11,.201,.228,.027),(0,.205,.221,0),(.12,.176,.182,-.026),(.25,.137,.126,-.084),(.38,.103,.096,-.125),(.49,.115,.083,-.145),(.53,.075,.056,-.145)],(.114,.171,.065),(.532,0,-.143),(.031,.121,.071)),
 'wolf':([(-.23,.056,.076,.004),(-.16,.145,.142,.01),(-.06,.159,.171,.018),(.04,.157,.167,.008),(.12,.131,.122,-.006),(.19,.102,.093,-.036),(.30,.079,.079,-.044),(.38,.064,.057,-.055),(.406,.038,.027,-.052)],(.092,.143,.052),(.41,0,-.043),(.038,.065,.043)),
 'hare':([(-.17,.04,.052,0),(-.12,.098,.131,0),(-.04,.126,.151,.005),(.04,.135,.144,-.004),(.1,.102,.112,-.008),(.16,.071,.071,-.028),(.211,.053,.05,-.034),(.23,.029,.026,-.033)],(.059,.124,.035),(.23,0,-.028),(.029,.04,.027)),
 'sheep':([(-.19,.032,.055,.006),(-.14,.089,.133,.008),(-.055,.116,.151,.001),(.042,.121,.145,-.004),(.14,.095,.119,-.02),(.24,.081,.095,-.04),(.30,.064,.066,-.047),(.34,.045,.045,-.044)],(.062,.111,.029),(.346,0,-.048),(.025,.063,.03)),
 'cow':([(-.31,.069,.113,.018),(-.22,.151,.219,.035),(-.09,.188,.222,.02),(.04,.179,.209,.006),(.15,.157,.172,-.031),(.29,.15,.142,-.061),(.41,.167,.122,-.078),(.48,.13,.094,-.088),(.51,.07,.06,-.078)],(.099,.167,.069),(.517,0,-.082),(.04,.169,.094)),
 'pig':([(-.23,.055,.068,.028),(-.15,.141,.171,.03),(-.05,.181,.198,.027),(.05,.181,.182,.001),(.17,.14,.136,-.035),(.29,.108,.095,-.095),(.39,.113,.077,-.115),(.416,.073,.05,-.113)],(.106,.159,.047),(.418,0,-.109),(.033,.121,.071)),
 'goat':([(-.23,.05,.077,.009),(-.15,.109,.142,.012),(-.05,.126,.147,.01),(.045,.128,.143,-.01),(.14,.092,.115,-.028),(.23,.079,.085,-.055),(.29,.064,.071,-.066),(.34,.039,.036,-.065)],(.063,.116,.043),(.347,0,-.06),(.026,.055,.036))
}
def loft(name,sections,species,high,head=False):
 n=24 if high else 12
 if not high and len(sections)>8 and not head:
  sections=[q for i,q in enumerate(sections) if i%2==0 or i==len(sections)-1]
 pts=[]
 for i,(x,w,h,z) in enumerate(sections):
  for k in range(n):
   a=2*pi*k/n
   # Soft, anatomically placed longitudinal groove at the upper shoulder;
   # sheep fleece irregular but continuous, never a disconnected ball cluster.
   wool=(.045*cos(a*7+i*1.34)+.031*sin(a*11+i*.79)) if species=='sheep' else .014*cos(a*5+i*1.1)+.011*sin(a*3+i*.73)
   if species=='sheep' and head:wool*=.3
   f=1+wool*sin(pi*i/max(1,len(sections)-1))
   pts.append((x,w*cos(a)*f,z+h*sin(a)*f))
 faces=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(sections)-1) for j in range(n)]
 faces.extend([tuple(reversed(range(n))),tuple(range((len(sections)-1)*n,len(sections)*n))])
 o=mesh(name,pts,faces,coat);[o.data.materials.append(m) for m in pal[1:]]
 for p in o.data.polygons:
  x,y,z=p.center;idx=p.index
  i=min(idx//n,len(sections)-2);k=idx%n;a=(k+.5)*2*pi/n
  patch=sin(x*11+cos(z*9)*1.4)+.7*cos(y*14-z*15)+.25*sin((x+y)*23)
  if idx>=n*(len(sections)-1):v=0
  elif sin(a)<(-.48 if species!='wolf' else -.22):v=1
  elif sin(a)>.64 and species in ('deer','wolf','boar','goat'):v=2 if patch>-.2 else 3
  elif species=='cow' and patch>.46:v=5
  elif species=='goat' and (head and abs(y)>.07 and x>.025 and patch>.3 or not head and patch>1.28):v=5
  else:v=3 if patch<-.8 else 4 if patch>.9 else 0
  if high and not head and species=='deer' and sin(a)>.06 and sin(a)<.65 and x<.4 and (i*11+k*7)%17==0:v=1
  p.material_index=v
 return o
for species in heads:
 for high in (False,True):
  lod='h' if high else 'm'
  begin('faun23_'+species+'_body_'+lod)
  loft('Continuous anatomical torso',body[species],species,high)
  begin('faun23_'+species+'_head_'+lod)
  pr,ey,ns,nsz=heads[species]
  loft('Contoured skull · brow, muzzle, jaw',pr,species,high,True)
  ell('Nasal pad',ns,nsz,snout if species in ('pig','cow','boar') else nose,12 if high else 8,6 if high else 4)
  for sign in (-1,1):
   x,y,z=ey;r=.036 if species in ('cow','deer','wolf') else .029
   yy=sign*y
   ell('Seated eyelid',(x,yy,z),(r*1.08,r*.40,r*.73),lid,10 if high else 8,5 if high else 4)
   ell('Glossy eyeball',(x+.002,yy+sign*r*.30,z),(r*.75,r*.30,r*.51),eye,10 if high else 6,5 if high else 4)
   if high:
    ell('Iris',(x+.007,yy+sign*r*.57,z),(r*.42,r*.11,r*.35),iris,8,4)
    # goats and sheep have horizontal pupils, not the round canine pupil.
    ell('Pupil',(x+.007,yy+sign*r*.65,z),(r*(.37 if species in ('sheep','goat','cow') else .22),r*.06,r*(.12 if species in ('sheep','goat','cow') else .30)),eye,8,4)
   # Muzzle crease nested on the profile. Pig and boar snouts include paired nostrils.
   p2,p3=pr[-3],pr[-2]
   rod('Mouth crease',(p2[0],sign*p2[1]*.86,p2[3]-p2[2]*.40),(p3[0],sign*p3[1]*.86,p3[3]-p3[2]*.36),.0038,nose,6,.0025)
   if species in ('pig','cow','boar'):
    ell('Nostril',(ns[0]+nsz[0]*.92,sign*nsz[1]*.5,ns[2]+nsz[2]*.16),(.005,.019,.012),eye,8 if high else 6,4)
# Binary browser format, same indexed mesh and smooth/flat flags as V21.
deps=bpy.context.evaluated_depsgraph_get();palette=[];palette_index={}
def ink(m):
 k=(int(m['ink']),int(m['tag']))
 if k not in palette_index:palette_index[k]=len(palette);palette.append(list(k))
 return palette_index[k]
def encoded(x):return base64.b64encode(x).decode('ascii')
records={}
for name,col in assets.items():
 coords=[];faces=[];lo=[1e9]*3;hi=[-1e9]*3
 for obj in col.objects:
  ob=obj.evaluated_get(deps);me=ob.to_mesh();me.calc_loop_triangles();idx=[]
  for v in me.vertices:
   p=ob.matrix_world@v.co;key=tuple(round(float(q)*1000) for q in p)
   assert all(-32768<x<32768 for x in key)
   for i in range(3):lo[i]=min(lo[i],key[i]);hi[i]=max(hi[i],key[i])
   idx.append(len(coords)//3);coords.extend(key)
  for tr in me.loop_triangles:
   pol=me.polygons[tr.polygon_index];faces.append(struct.pack('<HHHBB',*[idx[i] for i in tr.vertices],ink(me.materials[pol.material_index]),int(pol.use_smooth)))
  ob.to_mesh_clear()
 assert len(coords)//3<=65535
 records[name]=dict(category='animal',anchor='anatomical datum',bounds=[lo,hi],vertices=encoded(struct.pack('<'+'h'*len(coords),*coords)),triangles=encoded(b''.join(faces)),count=len(faces))
 print('FAUNA',name,len(coords)//3,len(faces))
(OUT/'blenderFauna23.js').write_text("'use strict';\n// Original Blender-authored fauna; compact indexed browser meshes.\nconst blenderFaunaPalette23="+json.dumps(palette,separators=(',',':'))+";\nconst blenderFauna23="+json.dumps(records,separators=(',',':'))+";\n")
for i,(name,col) in enumerate(assets.items()):
 for obj in col.objects:obj.location.x+=(i%8)*2.4;obj.location.y-=i//8*1.8
bpy.context.scene.render.engine='BLENDER_EEVEE_NEXT'
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'Art'/'ThornmereFauna23.blend'),compress=True)
