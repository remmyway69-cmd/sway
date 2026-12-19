"""Re-import generated FBX files in Blender, verify exact skeleton compatibility,
measured human scale, all vertices normalized to valid skin groups, finite animated
joint transforms, loop continuity and in-place root. No Unreal installation needed."""
import bpy,math,json
from pathlib import Path
from mathutils import Vector
from collections import Counter
ROOT=Path(__file__).resolve().parent
entries=json.loads((ROOT/'manifest.json').read_text())
assert len(entries)==18 and len({e['source'] for e in entries})==18
assert sum(e['kind']=='skeletal_mesh' for e in entries)==8
def clear():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for a in list(bpy.data.actions):
        if a.users==0:bpy.data.actions.remove(a)
def read(e):
    clear()
    bpy.ops.import_scene.fbx(filepath=str(ROOT/e['source']),use_anim=True,automatic_bone_orientation=False)
    arms=[o for o in bpy.context.scene.objects if o.type=='ARMATURE']
    assert len(arms)==1,(e,len(arms))
    return arms[0]
def skeleton(a):
    return {b.name:(b.parent.name if b.parent else '',tuple(round(x,5) for v in b.matrix_local for x in v)) for b in a.data.bones}
ref=None
report=[]
for e in entries:
    a=read(e)
    S=skeleton(a)
    if ref is None:ref=S
    else:
        assert ref.keys()==S.keys(),(e,'Bone names mismatch')
        for k in ref:
            assert ref[k][0]==S[k][0],(e,k,'Parent mismatch')
            delta=max(abs(x-y) for x,y in zip(ref[k][1],S[k][1]))
            assert delta<.0005,(e,k,'Bind transform mismatch',delta)
    assert 'root' in S and len(S)==27,(len(S),S.keys())
    if e['kind']=='skeletal_mesh':
        meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
        assert len(meshes)==1,(e,meshes)
        o=meshes[0];coords=[o.matrix_world@v.co for v in o.data.vertices]
        assert .01>=min(p.z for p in coords)>=-.02 and 1.70<=max(p.z for p in coords)<=2.02,(e,min(p.z for p in coords),max(p.z for p in coords))
        broken=0
        for v in o.data.vertices:
            w=[g.weight for g in v.groups if o.vertex_groups[g.group].name in S]
            if not w or abs(sum(w)-1)>.003:broken+=1
        assert broken==0,(e,'unweighted',broken)
        data={'asset':e['asset_name'],'vertices':len(coords),'height_m':round(max(p.z for p in coords),4),'skin_normalized':True}
    else:
        assert a.animation_data and a.animation_data.action,(e,'No animation')
        act=a.animation_data.action;start,end=act.frame_range
        scene=bpy.context.scene
        frames=[round(start),round(start+(end-start)*.23),round(start+(end-start)*.51),round(end)]
        mats=[]
        for f in frames:
            scene.frame_set(f);bpy.context.view_layer.update()
            m={pb.name:tuple(float(x) for v in pb.matrix for x in v) for pb in a.pose.bones}
            assert all(math.isfinite(x) for r in m.values() for x in r)
            mats.append(m)
        assert mats[0]!=mats[1] or mats[1]!=mats[2],(e,'Static clip')
        # In-place root body motion lives below root. The FBX root bind is stable.
        root=mats[0]['root']
        assert all(max(abs(x-y) for x,y in zip(root,m['root']))<.001 for m in mats)
        if e['loop']:
            delta=max(abs(x-y) for n in ref for x,y in zip(mats[0][n],mats[-1][n]))
            assert delta<.006,(e,delta)
        data={'asset':e['asset_name'],'frames':round(end-start+1),'loop':e['loop'],'inplace':True}
    report.append(data);print('VERIFIED',data,flush=True)
print('PASS: all FBX roles and clips share the same normalized 27-bone rig.')
(ROOT/'verification.json').write_text(json.dumps(report,indent=2)+'\n')
