"""Bake an original four-second resting guard stance for Thornmere's wielders.
Run headless with Blender 4.3 and the editable Humans/ThornmereHumans.blend.
"""
from pathlib import Path
from math import sin,cos,pi,sqrt
import bpy
from mathutils import Vector,Matrix
OUT=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(OUT.parents[1]/'Humans'/'ThornmereHumans.blend'))
scene=bpy.context.scene
scene.render.fps=30
arm=bpy.data.objects['TM_HumanRig_Villager']
mesh=bpy.data.objects['Human_Villager']
arm.name='Armature'
for obj in scene.objects:
    if not obj.hide_get(): obj.select_set(False)
for obj in (arm,mesh):
    obj.hide_set(False)
    obj.select_set(True)
bpy.context.view_layer.objects.active=arm
bones=arm.data.bones
rest={b.name:b.matrix_local.copy() for b in bones}
assert len(rest)==27

def rot(axis,angle):
    return Matrix.Rotation(angle,4,axis)

def armed_idle(t):
    # Local FK keeps hands at the weapon grip. Use two-bone IK for the feet
    # so the weight shift and the quieter breathing motion leave both soles flat.
    poses={}
    delta={}
    def head(name):
        parent=bones[name].parent
        return delta[parent.name]@bones[name].head_local if parent else bones[name].head_local.copy()
    def set_pose(name,m):
        poses[name]=m
        delta[name]=m@rest[name].inverted()
    def turn(name,r,at=None):
        m=r@rest[name]
        m.translation=head(name) if at is None else at
        set_pose(name,m)
    def aim(name,target):
        axis=bones[name].tail_local-bones[name].head_local
        turn(name,axis.rotation_difference(target-head(name)).to_matrix().to_4x4())
    def solve(first,second,goal,pole):
        start=head(first)
        d=(goal-start).normalized()
        a,b=bones[first].length,bones[second].length
        n=min(a+b-.00005,max(abs(a-b)+.0001,(goal-start).length))
        m=(a*a-b*b+n*n)/(2*n)
        elbow=start+d*m+(pole-d*pole.dot(d)).normalized()*sqrt(max(0,a*a-m*m))
        aim(first,elbow)
        aim(second,start+d*n)
    phase=2*pi*t
    weight=sin(phase)
    breath=sin(phase*2-.45)
    glance=.17*max(0.,sin(phase-.26))**4-.09*max(0.,sin(phase+2.8))**3
    set_pose('root',rest['root'])
    turn('pelvis',rot('Z',.111+.015*weight),Vector((-.022,.022*weight,.934+.004*breath)))
    turn('spine_01',rot('Z',.14+.027*weight)@rot('X',-.022*weight)@rot('Y',.028-.016*breath))
    turn('spine_02',rot('Z',.19+.024*weight)@rot('Y',.019-.034*breath))
    turn('neck_01',rot('Z',.078+glance*.40)@rot('Y',.036))
    turn('head',rot('Z',glance)@rot('Y',.026+.019*cos(phase*2)))
    for i in range(3):
        turn('cape_0'+str(i+1),rot('Z',.165-.036*i)@rot('X',.042*sin(phase-i*.43))@rot('Y',.054+.036*sin(phase*2-i*.3)))
    for side,sg in [('l',-1),('r',1)]:
        thigh,calf,foot,toe=['%s_%s'%(n,side) for n in ('thigh','calf','foot','ball')]
        solve(thigh,calf,Vector((-.021-.106*sg,sg*.135,.078)),Vector((1,sg*.16,0)))
        for n in (foot,toe): turn(n,rot('Z',.11*sg))
        upper,lower,hand,weapon=['%s_%s'%(n,side) for n in ('upperarm','lowerarm','hand','weapon')]
        place='clavicle_'+side
        set_pose(place,delta['spine_02']@rest[place])
        if sg>0:
            wrist=(.089+.015*weight,.302+.012*weight,.921+.009*breath)
            orientation=rot('Z',.20+.033*weight)@rot('Y',.783+.039*sin(phase*2-.8))@rot('X',-.245)
        else:
            wrist=(.218+.013*breath,-.305+.013*weight,1.049+.017*breath)
            orientation=rot('Z',.13+.028*breath)@rot('Y',-.105+.031*weight)@rot('X',.18)
        solve(upper,lower,Vector(wrist),Vector((-.86,sg*.53,-.4)))
        turn(hand,orientation)
        set_pose(weapon,delta[hand]@rest[weapon])
    for bone in bones:
        name=bone.name
        inv=delta[bone.parent.name].inverted() if bone.parent else Matrix.Identity(4)
        local=rest[name].inverted()@inv@poses[name]
        yield name,local.translation if name=='pelvis' else Vector((0,0,0)),local.to_quaternion()

scene.frame_start=1
scene.frame_end=121
arm.animation_data_clear()
arm.animation_data_create().action=bpy.data.actions.new('Human_ArmedIdle27')
prev={}
for i in range(121):
    for key,pos,quat in armed_idle((i%120)/120.):
        b=arm.pose.bones[key]
        if key in prev and quat.dot(prev[key])<0: quat.negate()
        prev[key]=quat.copy()
        b.rotation_mode='QUATERNION'
        b.rotation_quaternion=quat
        b.location=pos
        b.scale=(1,1,1)
        b.keyframe_insert(data_path='rotation_quaternion',frame=i+1,group=key)
        b.keyframe_insert(data_path='location',frame=i+1,group=key)
scene.frame_set(1)
bpy.ops.export_scene.fbx(filepath=str(OUT/'Human_ArmedIdle27.fbx'),use_selection=True,
    object_types={'ARMATURE','MESH'},global_scale=1.0,apply_unit_scale=True,
    apply_scale_options='FBX_SCALE_UNITS',axis_forward='-Y',axis_up='Z',
    add_leaf_bones=False,use_armature_deform_only=False,
    mesh_smooth_type='FACE',use_mesh_modifiers=True,bake_anim=True,
    bake_anim_use_all_bones=True,bake_anim_use_nla_strips=False,
    bake_anim_use_all_actions=False,bake_anim_force_startend_keying=True,
    bake_anim_step=1.0,bake_anim_simplify_factor=0.0,path_mode='AUTO')
