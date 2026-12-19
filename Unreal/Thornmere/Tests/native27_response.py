"""Blender regression for human reactions. Run blender -b -t 2 --python-exit-code 1 -P Tests/native27_response.py."""
from pathlib import Path
import math
import bpy
from mathutils import Matrix, Quaternion

ROOT = Path(__file__).resolve().parents[1]
SOURCE = (ROOT/'Source/Thornmere/Native/TMNativeMotion.cpp').read_text()
assert SOURCE.count('ApplyHitResponse(Output.Pose);') == 2
assert 'ParentFrame.Inverse() * Offset * ParentFrame * Pose[Index].GetRotation()' in SOURCE
assert 'ImpactAngles = Motion->HitAngles;' in SOURCE
assert 'ImpactFlinch = Motion->HitFlinch;' in SOURCE
assert 'Index.GetInt() == INDEX_NONE' in SOURCE
assert 'Pose[Index].SetTranslation' not in SOURCE
assert SOURCE.index('TMResolveRigImpact(') < SOURCE.index('virtual bool Evaluate(')
assert 'TMResolveRigImpact(' not in SOURCE[SOURCE.index('virtual bool Evaluate('):]
assert 'Joint.Bone != Cape && Joint.Bone != Left && Joint.Bone != Right' in SOURCE

def bend(local, parents, back, right, twist, flinch, rig=False, arm_weight=1.):
    out = {}
    joints = {'spine_01': (.42*back,.42*right,.32*twist),
              'spine_02': (.58*back - 2*flinch,.58*right,.68*twist),
              'neck_01': (.08*back - 8*flinch,.08*right,-.18*twist),
              'head': (-5*flinch,-.12*right,-.10*twist)}
    if rig:
        # Synthetic accessory controls test the snapshot boundary even when
        # Blender runs without the optional Unreal rig asset.
        joints['cape_01'] = (7*flinch,2*flinch,5*flinch)
        for side,sign in [('l',-1),('r',1)]:
            joints['clavicle_'+side] = (0,sign*arm_weight*4*flinch,0)
    for name, joint in local.items():
        parent = out.get(parents[name], Matrix.Identity(4))
        if name in joints:
            b,r,t = map(math.radians,joints[name])
            base = parent.to_quaternion()
            offset = Quaternion((0,0,1), t) @ Quaternion((0,1,0), -b) @ Quaternion((1,0,0), -r)
            rot = (base.inverted() @ offset @ base @ joint.to_quaternion()).normalized()
            joint = Matrix.LocRotScale(joint.translation,rot,joint.to_scale())
        out[name] = parent @ joint
    return out

def distance(a,b):
    return max(abs(v-w) for x,y in zip(a,b) for v,w in zip(x,y))

def check(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(path),use_anim=True)
    rig, = [o for o in bpy.context.scene.objects if o.type == 'ARMATURE']
    parents = {b.name: b.parent.name if b.parent else '' for b in rig.data.bones}
    assert parents['spine_01']=='pelvis' and parents['spine_02']=='spine_01'
    assert parents['neck_01']=='spine_02' and parents['head']=='neck_01'
    assert all(parents['clavicle_'+side]=='spine_02' for side in 'lr')
    first,last=map(round,rig.animation_data.action.frame_range)
    def localize(poses):
        return {n: poses[p].inverted() @ poses[n] if p else poses[n].copy()
                for n,p in parents.items()}
    rest={b.name:b.matrix_local.copy() for b in rig.data.bones}
    for i,sign in [(0,-1),(1,1)]:
        args=[0.,0.,0.,0.]
        args[i]=12
        hit=bend(localize(rest),parents,*args)
        change=hit['head'].translation-rest['head'].translation
        assert sign*change[i]>.065 and abs(change[1-i])<.0001, change
    grip_error = 0.
    leg_error = 0.
    two_handed=path.stem.startswith(('Human_Work','Human_Bow','Human_Harvest'))
    if two_handed: assert f'TEXT("{path.stem}")' in SOURCE
    for frame in range(first,last+1):
        bpy.context.scene.frame_set(frame)
        poses={b.name:b.matrix.copy() for b in rig.pose.bones}
        local=localize(poses)
        phase=(frame-first)/(last-first)
        amp=math.sin(math.pi*phase)**2
        hit=bend(local,parents,18*amp,-11*amp,13*amp,amp)
        rig_hit=bend(local,parents,18*amp,-11*amp,13*amp,amp,True,0. if two_handed else 1.)
        for key in ['root','pelvis']+[n+s for n in ('thigh_','calf_','foot_','ball_') for s in 'lr']:
            leg_error=max(leg_error,distance(hit[key],poses[key]),distance(rig_hit[key],poses[key]))
        for key in ['weapon_l','weapon_r','hand_r','hand_l']:
            before=poses['spine_02'].inverted() @ poses[key]
            after=hit['spine_02'].inverted() @ hit[key]
            grip_error=max(grip_error,distance(before,after))
            if two_handed:
                grip_error=max(grip_error,distance(hit[key],rig_hit[key]))
        for side in 'lr':
            grip=rig_hit['hand_'+side].inverted() @ rig_hit['weapon_'+side]
            grip_error=max(grip_error,distance(local['weapon_'+side],grip))
        if amp>.95:
            assert distance(rig_hit['cape_01'],hit['cape_01'])>.01
            if not two_handed: assert distance(rig_hit['clavicle_r'],hit['clavicle_r'])>.01
        if amp<1e-7:
            assert max(distance(poses[n],hit[n]) for n in parents)<.00003
    assert max(leg_error,grip_error)<.00003
    print(f'{path.name} {last-first+1} frames. Max lower-body error {leg_error:.2g}; local grip error {grip_error:.2g}')
    return last-first+1

assets=ROOT/'Art/Native'
paths=sorted((assets/'Visual26/Motion').glob('Human_*26.fbx'))+[assets/'Visual27/Motion/Human_ArmedIdle27.fbx']
assert len(paths)==7
print(f'PASS. {sum(map(check,paths))} frames with directional spine offset and unchanged lower-body and grip transforms.')
