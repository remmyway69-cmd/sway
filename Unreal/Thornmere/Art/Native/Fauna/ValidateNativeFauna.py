"""Headless FBX round-trip checks. Run blender -b -t 4 -P this_file.py.
Checks original skeleton, weights, topology, identical animation bone hierarchy
and meaningful keyed pose changes. This does not replace UE editor validation.
"""
import bpy, json, math
from pathlib import Path
HERE=Path(__file__).resolve().parent
manifest=json.loads((HERE/'manifest.json').read_text())['assets']
def clear():
 if bpy.context.object and bpy.context.object.mode!='OBJECT':bpy.ops.object.mode_set(mode='OBJECT')
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
 for a in list(bpy.data.actions):
  if a.users==0:bpy.data.actions.remove(a)
def load(a):
 clear()
 p=HERE/a['source'];assert p.is_file(),str(p)
 bpy.ops.import_scene.fbx(filepath=str(p),use_anim=True,ignore_leaf_bones=False)
 ar=[o for o in bpy.context.scene.objects if o.type=='ARMATURE'];assert len(ar)==1,a['asset_name']
 return ar[0]
bone_names={};count=0
for a in manifest:
 rig=load(a);bones={b.name:(b.parent.name if b.parent else None) for b in rig.data.bones};skel=a['skeleton']
 if a['kind']=='skeletal_mesh':
  assert len(bones)==a['bones'] and 'Root' in bones and 'Body' in bones,a['asset_name']
  bone_names[skel]=bones
  meshes=[o for o in bpy.context.scene.objects if o.type=='MESH'];assert len(meshes)==1
  o=meshes[0];assert len(o.data.vertices)>500
  assert sum(max(1,len(p.vertices)-2) for p in o.data.polygons)==a['triangles']
  for v in o.data.vertices:
   assert all(math.isfinite(x) for x in v.co)
   assert v.groups and abs(sum(q.weight for q in v.groups)-1)<.02,(a['asset_name'],v.index)
  assert any(m.type=='ARMATURE' and m.object==rig for m in o.modifiers)
 else:
  assert bones==bone_names[skel],(a['asset_name'],'animation hierarchy does not match mesh')
  assert rig.animation_data and rig.animation_data.action,a['asset_name']
  action=rig.animation_data.action
  f0,f1=action.frame_range;assert f1-f0>10
  samples=[]
  for i in range(5):
   bpy.context.scene.frame_set(round(f0+(f1-f0)*i/4))
   samples.append([tuple(rig.pose.bones[k].matrix.translation) for k in ('Body','Head','Leg_F_L_Hoof','Tail02')])
   assert all(math.isfinite(x) for p in samples[-1] for x in p)
  assert max(math.dist(a,b) for sample in samples[1:] for a,b in zip(sample,samples[0]))>.001,(a['asset_name'],'static action')
  # The root bone must stay stationary, independent of the moving legs.
  bpy.context.scene.frame_set(round(f0));x=rig.pose.bones['Root'].matrix.translation.copy()
  bpy.context.scene.frame_set(round(f1));assert (rig.pose.bones['Root'].matrix.translation-x).length<1e-5
 count+=1;print('VALID',a['asset_name'],flush=True)
print('PASS',count,'native fauna FBX round trips')
