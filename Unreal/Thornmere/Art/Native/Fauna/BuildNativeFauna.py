"""Thornmere original native Unreal quadrupeds.
Run: blender -b -t 4 --python Art/Native/Fauna/BuildNativeFauna.py
Source: our original BlenderFauna23 indexed skull/torso work, plus the
bespoke articulated skeleton, limbs, tails, ears and horse authored here.
No third-party animal assets or animation clips. Metres, X-forward, Z-up.
Produces a skeletal mesh FBX and five in-place animation-only FBXs per species.
"""
import bpy,math,json,struct,base64,os
from pathlib import Path
from mathutils import Vector,Quaternion,Matrix
from math import sin,cos,pi,sqrt,exp
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]
OUT=HERE/'FBX';OUT.mkdir(exist_ok=True)
raw=(ROOT/'Content/Valley/blenderFauna23.js').read_text()
PALETTE=json.loads(raw.split('const blenderFaunaPalette23=',1)[1].split(';',1)[0])
CATALOG=json.loads(raw.split('const blenderFauna23=',1)[1].split(';',1)[0])
# Body centre height, front/hind hip x, half stance width, head attach x/z,
# hip lengths, typical walk/run speed (metres/sec), anatomical coat/undercoat.
CONFIG={
 'Deer':(1.06,.46,-.50,.17,.82,1.62,.90,1.0,2.5,0xab8256,0xe0c9a6),
 'Boar':(.68,.40,-.44,.19,.65,.72,.53,.75,1.9,0x655041,0x9d8167),
 'Wolf':(.75,.40,-.44,.15,.75,1.03,.61,1.05,2.4,0x827b72,0xc5b8a3),
 'Hare':(.34,.19,-.23,.12,.28,.46,.24,.54,1.3,0x9f8768,0xe1d1b2),
 'Cow':(1.08,.58,-.62,.22,1.02,1.35,.92,.85,1.8,0xa69781,0xe1c9ae),
 'Sheep':(.73,.40,-.43,.20,.66,.95,.57,.65,1.55,0xc8bdac,0xe0d8c9),
 'Pig':(.63,.38,-.40,.18,.59,.70,.48,.68,1.65,0xc49585,0xdab3a2),
 'Goat':(.83,.43,-.46,.17,.69,1.08,.67,.84,1.95,0xad976f,0xd5c4a7),
 'Horse':(1.27,.59,-.65,.24,.95,1.92,1.11,1.24,3.0,0x79543e,0xb08d67)
}
CLIPS={'Idle':(2.0,0),'Walk':(1.16,1),'Run':(.79,2),'Graze':(3.2,0),'Fall':(1.07,0)}
fps=24
manifest=[]
def lerp(a,b,t):return a+(b-a)*t
def clamp(x,a=0,b=1):return max(a,min(b,x))
def smooth(x):x=clamp(x);return x*x*(3-2*x)
def quat(axis,a):return Quaternion(Vector(axis),a)
def tint(c,m):return sum(min(255,round(((c>>s)&255)*m))<<s for s in (0,8,16))
def material(name,c,rough=.78):
 m=bpy.data.materials.new(name);m.diffuse_color=(*[(((c>>s)&255)/255)**2.2 for s in (16,8,0)],1);m.use_nodes=True
 bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=m.diffuse_color;bs.inputs['Roughness'].default_value=rough
 return m
def clear():
 if bpy.context.object and bpy.context.object.mode!='OBJECT':bpy.ops.object.mode_set(mode='OBJECT')
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
 for ac in list(bpy.data.actions):
  bpy.data.actions.remove(ac)
 for me in list(bpy.data.meshes):
  if me.users==0:bpy.data.meshes.remove(me)
 for ma in list(bpy.data.materials):
  if ma.users==0:bpy.data.materials.remove(ma)
class Builder:
 def __init__(self,coat,under,species):
  self.v=[];self.f=[];self.m=[];self.w=[];self.names={}
  shades={0x9d8065:coat,0xc7b69e:under,0x6f5947:tint(coat,.72),0x8d735b:tint(coat,.91),0xae9174:tint(coat,1.09),0x53463d:0x533e31}
  self.materials=[]
  for n,(ink,tag) in enumerate(PALETTE):self.names[ink]=len(self.materials);self.materials.append(material(species+'_Coat_'+str(n),shades.get(ink,ink),.42 if tag==10 else .84))
  self.extra={}
  for k,col in [('coat',coat),('under',under),('hoof',0x413932),('horn',0xbea789),('mane',0x493429),('inner',0xb2867c),('skin',0x9b7369),('eye',0x292320)]:
   self.extra[k]=len(self.materials);self.materials.append(material(species+'_'+k,col,.33 if k=='eye' else .84))
 def add(self,pts,faces,mats,weights):
  off=len(self.v);self.v.extend([tuple(p) for p in pts]);self.f.extend([tuple(off+k for k in f) for f in faces])
  self.m.extend(mats if isinstance(mats,list) else [mats]*len(faces));self.w.extend(weights if isinstance(weights,list) else [weights]*len(pts))
 def asset(self,key,anchor,bone,pitch=0):
  raw=CATALOG[key];bv=base64.b64decode(raw['vertices']);bt=base64.b64decode(raw['triangles'])
  q=quat((0,1,0),-pitch)
  pts=[Vector(anchor)+q@Vector(tuple(u/1000 for u in p)) for p in struct.iter_unpack('<hhh',bv)]
  faces=[];m=[]
  for a,b,c,mat,_ in struct.iter_unpack('<HHHBB',bt):
   faces.append((a,b,c));m.append(mat)
  self.add(pts,faces,m,{bone:1})
 def loft(self,name,sections,mat,n=10):
  # (centre, ellipse radii, local tangent, weights); cross-sections maintain
  # continuous surface and weighted shared vertices at anatomical joints.
  pts=[];weights=[]
  for P,ry,rz,D,w in sections:
   D=Vector(D).normalized();Y=Vector((0,1,0))
   if abs(D.dot(Y))>.96:Y=Vector((1,0,0))
   Y=(Y-D*Y.dot(D)).normalized();Z=D.cross(Y).normalized()
   for j in range(n):
    a=j*2*pi/n;pts.append(Vector(P)+Y*ry*cos(a)+Z*rz*sin(a));weights.append(w)
  faces=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(sections)-1) for j in range(n)]
  faces.extend([tuple(reversed(range(n))),tuple(range((len(sections)-1)*n,len(sections)*n))])
  self.add(pts,faces,self.extra[mat],weights)
 def chain(self,points,radii,bones,mat,n=10):
  # Two intermediate rings per segment; neighbouring weights blend across
  # joints, with skin width tapered independently of limb length.
  ps=[Vector(p) for p in points];sc=[]
  for i in range(len(ps)-1):
   D=ps[i+1]-ps[i]
   for t in ([0,.24,.76] if i==0 else [.0,.24,.76]):
    P=ps[i].lerp(ps[i+1],t);r=tuple(lerp(a,b,t) for a,b in zip(radii[i],radii[i+1]))
    w={bones[i]:1.0}
    if t==0 and i>0 and bones[i-1]!=bones[i]:w={bones[i-1]:.42,bones[i]:.58}
    T=D if t!=0 or i==0 else (D.normalized()+(ps[i]-ps[i-1]).normalized())
    sc.append((P,r[0],r[1],T,w))
  D=ps[-1]-ps[-2];sc.append((ps[-1],*radii[-1],D,{bones[-1]:1}))
  self.loft('loft',sc,mat,n)
 def ellipse(self,c,r,bone,mat,n=10,rows=6):
  sections=[]
  for i in range(rows+1):
   a=lerp(-pi/2+.03,pi/2-.03,i/rows)
   sections.append((Vector(c)+Vector((r[0]*sin(a),0,0)),r[1]*cos(a),r[2]*cos(a),(1,0,0),{bone:1}))
  self.loft('ellipsoid',sections,mat,n)
 def ear(self,A,B,w,bone):
  A=Vector(A);B=Vector(B);P=A.lerp(B,.57);s=1 if A.y>0 else -1
  L=P+Vector((-w,0,-.12*w));R=P+Vector((w,0,.1*w));I=P+Vector((0,.26*w*s,0));O=P-Vector((0,.14*w*s,0))
  pts=[A,L,B,R,I,O,A.lerp(I,.3),L.lerp(I,.28),B.lerp(I,.34),R.lerp(I,.28)]
  faces=[(0,1,4),(1,2,4),(2,3,4),(3,0,4),(1,0,5),(2,1,5),(3,2,5),(0,3,5),(6,7,4),(7,8,4),(8,9,4),(9,6,4)]
  self.add(pts,faces,[self.extra['coat']]*8+[self.extra['inner']]*4,{bone:1})
 def finish(self,species,rig):
  me=bpy.data.meshes.new('Animal_'+species+'_Geometry');me.from_pydata(self.v,[],self.f);me.update()
  for m in self.materials:me.materials.append(m)
  for p,m in zip(me.polygons,self.m):p.material_index=m;p.use_smooth=True
  o=bpy.data.objects.new('Animal_'+species,me);bpy.context.collection.objects.link(o)
  for bone in rig.data.bones:o.vertex_groups.new(name=bone.name)
  for i,w in enumerate(self.w):
   for name,n in w.items():o.vertex_groups[name].add([i],n,'REPLACE')
  mod=o.modifiers.new('Skin','ARMATURE');mod.object=rig;mod.use_deform_preserve_volume=True;o.parent=rig
  return o
def build(species,cfg):
 z,front,rear,half,hx,hz,hipz,walkspeed,runspeed,coat,under=cfg
 arm=bpy.data.armatures.new('FaunaSkeleton');rig=bpy.data.objects.new('FaunaRig',arm);bpy.context.collection.objects.link(rig);bpy.context.view_layer.objects.active=rig;rig.select_set(True)
 bpy.ops.object.mode_set(mode='EDIT')
 bones={}
 def bone(name,a,b,parent=None):
  q=arm.edit_bones.new(name);q.head=a;q.tail=b
  if parent:q.parent=arm.edit_bones[parent]
  bones[name]=(Vector(a),Vector(b),parent)
 bone('Root',(0,0,0),(0,0,.16))
 bone('Body',(0,0,z),(.31,0,z),'Root')
 shoulder=Vector((front*.76,0,z+.04));head=Vector((hx,0,hz));bone('Neck',shoulder,head,'Body')
 bone('Head',head,head+Vector((.26,0,0)),'Neck')
 tailA=Vector((rear-.15,0,z+.14));tailB=tailA+Vector((-.24,0,.03 if species=='Goat' else -.10));tailC=tailB+Vector((-.24 if species in ('Wolf','Horse','Cow') else -.08,0,-.22 if species in ('Horse','Cow') else -.02))
 bone('Tail01',tailA,tailB,'Body');bone('Tail02',tailB,tailC,'Tail01')
 B=Builder(coat,under,species)
 if species!='Horse':
  B.asset('faun23_'+species.lower()+'_body_h',(0,0,z),'Body')
  B.asset('faun23_'+species.lower()+'_head_h',head,'Head')
 else:
  profile=[(-.99,.10,.14,.02),(-.78,.285,.365,.03),(-.53,.33,.38,.015),(-.25,.31,.38,-.01),(0,.32,.4,.015),(.27,.31,.39,.04),(.49,.25,.35,.06),(.68,.18,.25,.12),(.80,.04,.08,.17)]
  B.loft('Horse torso',[(Vector((x,0,z+c)),w,h,(1,0,0),{'Body':1}) for x,w,h,c in profile],'coat',22)
  pr=[(-.25,.06,.08,.03),(-.12,.13,.18,.03),(.02,.14,.19,.015),(.20,.13,.15,-.065),(.37,.11,.13,-.13),(.53,.10,.112,-.176),(.57,.064,.07,-.19)]
  B.loft('Horse skull',[(head+Vector((x,0,c)),w,h,(1,0,0),{'Head':1}) for x,w,h,c in pr],'coat',18)
  B.ellipse(head+Vector((.555,0,-.18)),(.039,.104,.083),'Head','skin',12,5)
  for sign in (-1,1):B.ellipse(head+Vector((.075,.137*sign,.062)),(.034,.016,.026),'Head','eye',12,5)
 neckR=.25 if species in ('Cow','Horse') else .17 if species in ('Deer','Wolf') else .13 if species in ('Sheep','Goat') else .14 if species!='Hare' else .09
 B.chain([shoulder,shoulder.lerp(head,.5),head],[(neckR,neckR*1.17),(neckR*.86,neckR*.95),(neckR*.58,neckR*.64)],['Neck','Neck'],'coat',14)
 if species=='Horse':
  for i in range(8):
   C=shoulder.lerp(head,i/8)+Vector((-.065,0,.12));B.ellipse(C,(.14,.073,.14),'Neck','mane',8,4)
 for side,L in ((1,'L'),(-1,'R')):
  w=.14 if species in ('Horse','Cow','Boar','Pig') else .11
  a=head+Vector((-.09,w*.75*side,.11));b=head+Vector((-.16,w*1.72*side,.43 if species=='Hare' else .32 if species in ('Horse','Deer','Wolf','Boar','Pig') else .20))
  E='Ear_'+L;bone(E,a,b,'Head');B.ear(a,b,.075 if species!='Cow' else .11,E)
 horns=species in ('Deer','Goat','Cow')
 if horns:
  for side in (-1,1):
   a=head+Vector((-.07,side*.065,.15));b=head+Vector((-.16,side*.17,.37 if species!='Cow' else .22));c=head+Vector((-.30,side*.29,.58 if species=='Deer' else .43 if species=='Goat' else .29))
   B.chain([a,b,c],[(.046,.046),(.022,.022),(.004,.004)],['Head','Head'],'horn',7)
   if species=='Deer':B.chain([b,b+Vector((.14,.04*side,.20))],[(.018,.018),(.004,.004)],['Head'],'horn',6)
 if species=='Boar':
  for side in (-1,1):B.chain([head+Vector((.25,.12*side,-.14)),head+Vector((.35,.14*side,-.10)),head+Vector((.38,.14*side,-.025))],[(.03,.03),(.02,.02),(.003,.003)],['Head','Head'],'horn',6)
 if species=='Goat':B.chain([head+Vector((.14,0,-.12)),head+Vector((.07,0,-.30))],[(.045,.055),(.004,.008)],['Head'],'mane',7)
 B.chain([tailA,tailB,tailC],[(.11 if species in ('Wolf','Horse') else .052,.10 if species in ('Wolf','Horse') else .050),(.08 if species in ('Wolf','Horse') else .033,.07 if species in ('Wolf','Horse') else .029),(.014,.013)],['Tail01','Tail02'],'mane' if species=='Horse' else 'coat',10)
 legs=[]
 for sign,fore in ((1,True),(-1,True),(1,False),(-1,False)):
  side='L' if sign>0 else 'R';tag=('F' if fore else 'H')+'_'+side
  X=front if fore else rear;Y=half*sign
  A=Vector((X,Y,hipz));C=Vector((X+(.045 if fore else -.04),Y,.075 if species not in ('Hare',) else .05))
  bend=.13 if fore else .18
  if species=='Hare':bend=.075
  # Hind legs preserve pronounced flexed hock; longer equine limbs are slim.
  K=A.lerp(C,.53)+Vector((-bend if fore else bend,0,0))
  names=['Leg_'+tag+'_Upper','Leg_'+tag+'_Lower','Leg_'+tag+'_Hoof']
  bone(names[0],A,K,'Body');bone(names[1],K,C,names[0]);D=C+Vector((.13 if species not in ('Hare',) else .16,0,-.025));bone(names[2],C,D,names[1])
  r=(.095 if fore else .132)*(1.15 if species in ('Cow','Horse') else .8 if species in ('Goat','Sheep','Hare') else 1)
  B.chain([A,K,C],[(r,r*1.12),(r*.55,r*.58),(r*.36,r*.38)],names[:2],'coat',10)
  if species in ('Wolf','Hare'):
   B.ellipse(C+Vector((.05,0,-.014)),(.086 if species=='Wolf' else .108,.064 if species=='Wolf' else .046,.045),names[2],'coat',10,5)
   if species=='Wolf':
    for toe in (-1,0,1):B.ellipse(C+Vector((.113,toe*.034,-.025)),(.034,.024,.025),names[2],'hoof',7,4)
  elif species=='Horse':B.ellipse(C+Vector((.027,0,-.02)),(.10,.066,.055),names[2],'hoof',10,5)
  else:
   for toe in (-1,1):B.ellipse(C+Vector((.04,toe*.027,-.020)),(.075,.025,.048),names[2],'hoof',9,5)
  legs.append(dict(A=A,K=K,C=C,D=D,names=names,fore=fore,sign=sign,L1=(K-A).length,L2=(C-K).length))
 bpy.ops.object.mode_set(mode='OBJECT')
 obj=B.finish(species,rig)
 return rig,obj,bones,legs,head,shoulder
def select(rig,obj=None):
 bpy.ops.object.select_all(action='DESELECT');rig.select_set(True)
 if obj:obj.select_set(True)
 bpy.context.view_layer.objects.active=rig
def export(path,animated,mesh):
 bpy.ops.export_scene.fbx(filepath=str(path),use_selection=True,object_types={'ARMATURE','MESH'} if mesh else {'ARMATURE'},axis_forward='-Y',axis_up='Z',apply_unit_scale=True,apply_scale_options='FBX_SCALE_UNITS',add_leaf_bones=False,use_armature_deform_only=True,
  bake_anim=animated,bake_anim_use_all_actions=False,bake_anim_use_nla_strips=False,bake_anim_simplify_factor=.40,bake_anim_step=1.0,armature_nodetype='NULL',mesh_smooth_type='FACE',use_custom_props=False,embed_textures=False,path_mode='STRIP')
def posed_bone(rest,a,b):
 r=rest.to_quaternion();v=r@Vector((0,1,0));d=(b-a).normalized()
 Q=v.rotation_difference(d)@r
 return Matrix.Translation(a)@Q.to_matrix().to_4x4()
def ik(A,C,L1,L2,fore):
 d=C-A;length=d.length
 if length<1e-6:d=Vector((0,0,-1));length=1
 v=d/length;D=clamp(length,abs(L1-L2)+.001,L1+L2-.002);C=A+v*D
 mid=(L1*L1-L2*L2+D*D)/(2*D);offset=sqrt(max(0,L1*L1-mid*mid))
 normal=Vector((-v.z,0,v.x)).normalized()
 return A+v*mid+normal*offset*(-1 if fore else 1),C
def clip_animation(rig,bones,legs,head,shoulder,species,cfg,label,duration):
 scene=bpy.context.scene;scene.render.fps=fps;scene.frame_start=1;end=round(duration*fps)+1;scene.frame_end=end
 act=bpy.data.actions.new('Animal_'+species+'_'+label);rig.animation_data_create();rig.animation_data.action=act
 rest={p.name:p.bone.matrix_local.copy() for p in rig.pose.bones};inv={n:r.inverted() for n,r in rest.items()}
 order=list(bones)
 z,front,rear,half,hx,hz,hipz,walkspeed,runspeed,coat,under=cfg
 prev={}
 for f in range(1,end+1):
  t=(f-1)/(end-1);phase=t*2*pi
  gait=label in ('Walk','Run');run=label=='Run';graze=label=='Graze';fall=label=='Fall'
  g=smooth(min(t/.22,(1-t)/.22)) if graze else 0;down=smooth((t-.10)/.74) if fall else 0
  breath=(.008 if species!='Hare' else .004)*sin(phase)
  bob=((.018 if run else .011)*cos(phase*2)-.01 if gait else breath)
  if species=='Hare' and gait:bob+=(.09 if run else .035)*sin(phase*.5)**2
  bodyAngle=(.021 if run else .010)*sin(phase*2) if gait else .006*sin(phase)
  bodyHead=bones['Body'][0]+Vector((0,0,bob))
  if fall:bodyHead.z=lerp(z,.26 if species!='Hare' else .14,down);bodyAngle=.18*sin(pi*t)*(1-down)
  R=quat((1,0,0),1.56*down)@quat((0,1,0),bodyAngle)
  world={'Root':rest['Root'],'Body':Matrix.Translation(bodyHead)@R.to_matrix().to_4x4()@rest['Body'].to_3x3().to_4x4()}
  body=world['Body']@inv['Body']
  A=body@shoulder
  H=body@head
  # Grazing bends the neck to a low muzzle and then lifts smoothly. Tail lag,
  # ears and head counter-rotation remain additive over the body cycle.
  if not fall and g>0:
   # Rotate toward grass directly beneath the neck attachment, preserving
   # reach and length instead of stretching bones toward a distant target.
   grazing=A+body.to_3x3()@Vector((.14,0,-1.0));H=H.lerp(grazing,g)
  if gait:H+=Vector((.006*cos(phase),0,.02*sin(phase*2+.4)))
  # The actual fixed-length neck segment reaches toward the lowered target;
  # do not stretch the skeleton when lowering a long neck.
  H=A+(H-A).normalized()*(head-shoulder).length
  world['Neck']=posed_bone(rest['Neck'],A,H)
  pitch=(-.76*g if graze else .06*sin(phase+.4) if gait else .02*sin(phase))
  if fall:pitch=.20*down
  Hdir=body.to_3x3()@(quat((0,1,0),-pitch)@Vector((1,0,0)))
  world['Head']=posed_bone(rest['Head'],H,H+Hdir)
  for n in ['Ear_L','Ear_R','Tail01','Tail02']:
   p=bones[n][2];base=world[p]@inv[p]@rest[n]
   a=(.07*sin(phase+(.8 if n.endswith('R') else 0))+.13*g) if n.startswith('Ear') else (.13 if gait else .08)*sin(phase-(.8 if n=='Tail02' else 0))
   world[n]=base@quat((1,0,0) if n.startswith('Ear') else (0,0,1),a*(1-down)).to_matrix().to_4x4()
  for L in legs:
   fore,sign=L['fore'],L['sign'];A=body@L['A'];C=L['C'].copy()
   if gait:
    # stance phase shifts by side and diagonal pair; in-place contact speed
    # approximately matches the actor's movement in native game space.
    off=(.0 if fore and sign>0 else .50 if fore else .68 if sign>0 else .18)
    if run:off=(.0 if fore and sign>0 else .17 if fore else .50 if sign>0 else .67)
    if species=='Hare':off=.0 if fore else .46
    q=(t+off)%1;duty=.46 if run else .68
    stride=min((runspeed if run else walkspeed)*duration*duty,hipz*.82)
    if q<duty:offset=stride*(.5-q/duty);lift=0
    else:
     u=(q-duty)/(1-duty);v=-(1-duty)/duty
     offset=stride*(-.5+3*u*u-2*u*u*u+v*(u-3*u*u+2*u*u*u));lift=(.18 if run else .10)*(hipz/.75)*sin(pi*u)**2
    C.x+=offset;C.z+=lift;C.z=max(.045,C.z)
   if fall:
    C=body@L['C'];C+=body.to_3x3()@Vector((.11*down if fore else -.11*down,0,.25*down))
   K,C=ik(A,C,L['L1'],L['L2'],fore)
   u,l,h=L['names'];world[u]=posed_bone(rest[u],A,K);world[l]=posed_bone(rest[l],K,C)
   dir=(body.to_3x3()@Vector((1,0,-.12))) if fall else Vector((1,0,-.12))
   world[h]=posed_bone(rest[h],C,C+dir)
  for n in order:
   pb=rig.pose.bones[n];parent=bones[n][2]
   baseline=(world[parent]@inv[parent]@rest[n]) if parent else rest[n]
   basis=baseline.inverted()@world[n];pos,rot,scale=basis.decompose()
   if n in prev and prev[n].dot(rot)<0:rot.negate()
   prev[n]=rot.copy();pb.rotation_mode='QUATERNION';pb.location=pos;pb.rotation_quaternion=rot;pb.scale=(1,1,1)
   pb.keyframe_insert('location',frame=f,group=n);pb.keyframe_insert('rotation_quaternion',frame=f,group=n)
 scene.frame_set(1)
 return act
def main():
 scene=bpy.context.scene;scene.unit_settings.system='METRIC';scene.unit_settings.scale_length=1.0
 species_filter=os.environ.get('THORNMERE_FAUNA_SPECIES','').split(',')
 for species,cfg in CONFIG.items():
  if species_filter!=[''] and species not in species_filter:continue
  clear();rig,obj,bones,legs,head,shoulder=build(species,cfg)
  select(rig,obj);name='Animal_'+species;path=OUT/(name+'.fbx')
  export(path,False,True)
  skeleton='/Game/Native/Fauna/'+name+'_Skeleton'
  manifest.append(dict(source='FBX/'+path.name,destination='/Game/Native/Fauna',asset_name=name,kind='skeletal_mesh',skeleton=skeleton,triangles=sum(max(1,len(p.vertices)-2) for p in obj.data.polygons),bones=len(rig.data.bones),walk_speed_cm=round(min(cfg[7],cfg[6]*.82/(CLIPS['Walk'][0]*.68))*100),run_speed_cm=round(min(cfg[8],cfg[6]*.82/(CLIPS['Run'][0]*.46))*100)))
  for label,(duration,_) in CLIPS.items():
   act=clip_animation(rig,bones,legs,head,shoulder,species,cfg,label,duration)
   select(rig);clip_name=name+'_'+label;path=OUT/(clip_name+'.fbx');export(path,True,False)
   manifest.append(dict(source='FBX/'+path.name,destination='/Game/Native/Fauna',asset_name=clip_name,kind='animation',skeleton=skeleton,duration=duration,loop=label!='Fall'))
   rig.animation_data.action=None;bpy.data.actions.remove(act)
  print('FAUNA',species,len(rig.data.bones),len(obj.data.vertices),flush=True)
 (HERE/'manifest.json').write_text(json.dumps({'version':1,'assets':manifest},indent=2)+'\n')
if __name__=='__main__':main()
