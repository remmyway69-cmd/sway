"""Blender 4.3.2. Bake measured gaits and four full-body actions for the existing human skeleton.
Run with blender -b --factory-startup -P BuildMotion26.py beside the published FBXs.
Needs the editable ThornmereHumans.blend produced by Humans/BuildHumans.py.
"""
from pathlib import Path
from math import sin, cos, pi, sqrt
import bpy
from mathutils import Vector, Matrix, Quaternion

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
def pose(run,t):
    # Work entirely in armature space before baking. Scene updates while
    # posing individual bones can otherwise restore the last keyed location.
    pose_m={}
    delta={}
    def point(name):
        parent=bones[name].parent
        return delta[parent.name]@bones[name].head_local if parent else bones[name].head_local.copy()
    def setbone(name,transform):
        pose_m[name]=transform
        delta[name]=transform@rest[name].inverted()
    def spin(name,quaternion,origin=None):
        m=quaternion@rest[name]
        m.translation=point(name) if origin is None else origin
        setbone(name,m)
    def aim(name,target):
        vec=bones[name].tail_local-bones[name].head_local
        spin(name,vec.rotation_difference(target-point(name)).to_matrix().to_4x4())
    def stride(phase):
        phase%=1.
        length,duty,raise_z=(1.98,.37,.222) if run else (1.28,.568,.108)
        if phase<duty:
            return length*(.5*duty-phase),0.,0.
        u=(phase-duty)/(1-duty)
        # Hermite ends match rearward contact velocity, avoiding foot snaps.
        x=length*(-.5*duty + duty*u*u*(3-2*u) - (1-duty)*u*(1-u)*(1-2*u))
        return x,raise_z*sin(pi*u)**2,(.48 if run else .28)*sin(2*pi*u)*sin(pi*u)
    swing=cos(2*pi*(t+(.06 if run else -.032)))
    rise=(-.111+.026*cos(4*pi*(t+.06))) if run else (-.066-.027*cos(4*pi*(t-.034)))
    lateral=-(.010 if run else .017)*sin(2*pi*t)
    setbone('root',rest['root'])
    spin('pelvis',rot('Z',.055*swing),Vector((0,lateral,.965+rise)))
    spin('spine_01',rot('Y',.12 if run else .037)@rot('Z',.018*swing))
    spin('spine_02',rot('Y',.15 if run else .045)@rot('Z',-(.105 if run else .080)*swing))
    spin('neck_01',rot('Y',.075 if run else .02))
    spin('head',rot('Y',.02+.012*sin(4*pi*t))@rot('Z',-.014*swing))
    for i in range(3):
        spin('cape_0'+str(i+1),rot('Y',(.37 if run else .18)+.08*sin(4*pi*t-.66*i))@rot('X',.045*sin(2*pi*t-.8*i)))
    for side,sg in (('l',-1),('r',1)):
        thigh,calf,foot,toe=['%s_%s'%(n,side) for n in ('thigh','calf','foot','ball')]
        x,z,pitch=stride(t+(.5 if sg>0 else 0))
        ankle=Vector((x,sg*.099,.078+z))
        hip=point(thigh)
        d=(ankle-hip).normalized()
        reach=min((ankle-hip).length,bones[thigh].length+bones[calf].length-.00005)
        mid=(bones[thigh].length**2-bones[calf].length**2+reach**2)/(2*reach)
        pole=Vector((1,sg*.064,0))
        pole=(pole-pole.dot(d)*d).normalized()
        knee=hip+mid*d+pole*sqrt(max(0,bones[thigh].length**2-mid**2))
        aim(thigh,knee)
        aim(calf,hip+d*reach)
        spin(foot,rot('Y',pitch))
        spin(toe,rot('Y',.72*pitch))
        upper,lower,hand,weapon=['%s_%s'%(n,side) for n in ('upperarm','lowerarm','hand','weapon')]
        setbone('clavicle_'+side,delta['spine_02']@rest['clavicle_'+side])
        # Shoulder pendulum plus bent elbow. Drive the carried equipment
        # from a stable wrist orientation, away from the chest and cape.
        a=sg*swing
        upper_arc=(-.40+.60*a) if run else (-.125+.355*a)
        lower_arc=(.94+.48*a) if run else (.38+.46*a)
        aim(upper,point(upper)+Vector((sin(upper_arc),sg*.254,-cos(upper_arc))))
        aim(lower,point(lower)+Vector((sin(lower_arc),sg*.10,-cos(lower_arc))))
        spin(hand,rot('Y',-.17-.115*a if run else -.085-.075*a))
        setbone(weapon,delta[hand]@rest[weapon])
    # Record independent local transforms. Animation translation lives in
    # the pelvis. The actor controller owns the stationary root's travel.
    for bone in bones:
        name=bone.name
        parent_inv=delta[bone.parent.name].inverted() if bone.parent else Matrix.Identity(4)
        local=rest[name].inverted()@parent_inv@pose_m[name]
        yield name, local.translation if name=='pelvis' else Vector((0,0,0)),local.to_quaternion()
# Each channel carries an authored time profile. Tangent-limited Hermite
# interpolation preserves held poses, with continuous speed through a sweep.
def sample(rows,t):
    for i,(a,b) in enumerate(zip(rows,rows[1:])):
        if t>b[0]: continue
        dt=b[0]-a[0]
        u=max(0.,min(1.,(t-a[0])/dt))
        def tangent(j,k):
            if j==0 or j==len(rows)-1: return 0.
            r,s,w=rows[j-1:j+2]
            x=(s[k]-r[k])/(s[0]-r[0])
            y=(w[k]-s[k])/(w[0]-s[0])
            return 0. if x*y<=0 else 2*x*y/(x+y)
        return tuple(a[k]+(b[k]-a[k])*u*u*(3.-2.*u)+
                     dt*u*(1.-u)*((1.-u)*tangent(i,k)-u*tangent(i+1,k))
                     for k in range(1,len(a)))
    return rows[-1][1:]

# Pelvis forward, lateral, vertical; chest flexion, yaw and lateral bend.
# Blade and hand tracks are keyed separately from torso recoil and wrist lag.
body={
  'Attack':[(0,0,0,0,0,0,0),(.15,-.025,.019,-.045,-.04,.19,.02),
    (.28,-.06,.042,-.088,-.10,.43,.08),(.48,.064,-.035,-.083,.2,-.31,-.08),
    (.60,.094,-.045,-.104,.32,-.57,-.12),(.79,.02,-.021,-.068,.13,-.16,-.07),(1,0,0,0,0,0,0)],
  'Work':[(0,0,0,0,0,0,0),(.15,-.04,0,-.071,.14,.16,.018),
    (.34,-.04,.018,-.050,-.10,.18,.025),(.54,.01,-.015,-.15,.41,-.13,-.065),
    (.65,-.014,-.01,-.11,.28,-.08,-.05),(.8,-.025,0,-.065,.21,.03,.03),(1,0,0,0,0,0,0)],
  'Harvest':[(0,0,0,0,0,0,0),(.13,-.01,-.018,-.045,.15,.04,-.03),
    (.37,-.13,-.036,-.31,.74,-.18,-.11),(.46,-.14,-.021,-.334,.85,-.30,-.15),
    (.6,-.118,-.026,-.284,.66,-.10,-.06),(.71,-.13,-.031,-.309,.76,-.22,-.09),
    (.91,-.014,0,-.035,.085,.07,.01),(1,0,0,0,0,0,0)],
  'Bow':[(0,0,0,0,0,0,0),(.12,-.01,.018,-.059,.12,.19,.045),
    (.34,.009,-.028,-.064,.01,.59,.035),(.61,-.012,-.018,-.062,-.035,.83,.014),
    (.68,-.009,-.016,-.065,-.035,.82,.01),(.745,.011,-.03,-.07,.017,.74,.04),
    (.85,0,-.015,-.049,.06,.38,.022),(1,0,0,0,0,0,0)]}
# Hands in world metres + tool pitch and yaw. Positive pitch drives blade down.
wrists={
  'Attack_r':[(.12,.125,.33,1.105,-.65,.32),(.28,-.18,.374,1.476,-1.32,.47),
    (.36,.04,.418,1.532,-1.60,.68),(.46,.458,.241,1.273,-.25,.21),
    (.56,.576,-.021,1.004,.35,-.77),(.65,.428,-.161,.846,.56,-1.07),
    (.79,.321,.135,.803,.39,-.34),(.91,.156,.287,.883,.016,.09)],
  'Attack_l':[(.17,.218,-.35,1.05,-.37,-.19),(.30,.373,-.32,1.15,-.21,-.37),
    (.46,.112,-.419,1.061,-.025,-.2),(.61,-.103,-.41,.932,.01,.06),
    (.79,.081,-.341,.981,-.18,-.035)],
  'Bow_l':[(.13,.188,-.29,.996,-.13,-.07),(.31,.565,-.175,1.427,.012,-.073),
    (.55,.655,-.116,1.493,.005,0),(.68,.655,-.11,1.49,.0,.0),
    (.75,.656,-.132,1.483,-.065,-.031),(.85,.435,-.198,1.242,.09,-.05)],
  'Bow_r':[(.14,.215,.13,1.062,-.51,-.37),(.31,.359,-.084,1.41,-.76,-.42),
    (.60,.067,.065,1.528,-.72,-.49),(.68,.065,.065,1.526,-.718,-.49),
    (.74,-.137,.172,1.49,-.25,-.2),(.83,-.089,.28,1.275,-.06,.08)],
  'Work_r':[(.19,.26,.169,1.13,-.55,-.29),(.34,.085,.185,1.631,-1.25,-.13),
    (.4,.228,.193,1.596,-1.21,-.16),(.545,.427,.071,.789,.35,-.08),
    (.63,.383,.101,.902,-.04,.01),(.76,.332,.136,.83,.07,.03)],
  'Work_l':[(.15,.26,-.19,.954,-.35,.23),(.34,.295,-.156,1.284,-.56,.21),
    (.55,.459,-.114,.801,.17,.06),(.64,.43,-.118,.808,.11,.06),(.78,.391,-.133,.862,-.05,.04)],
  'Harvest_r':[(.14,.134,.289,.861,-.05,-.11),(.35,.372,.16,.454,.27,-.07),
    (.47,.459,.156,.407,.319,.05),(.60,.354,.19,.604,.04,.08),
    (.715,.433,.186,.457,.29,.14),(.85,.303,.252,.818,-.18,.07)],
  'Harvest_l':[(.15,.136,-.305,.867,-.06,.06),(.39,.184,-.337,.598,-.06,.14),
    (.56,.221,-.329,.697,-.06,.15),(.72,.168,-.339,.61,-.1,.18),
    (.86,.167,-.314,.845,-.21,.095)]}

def action_pose(clip,t):
    poses={}
    delta={}
    def point(name):
        parent=bones[name].parent
        return delta[parent.name]@bones[name].head_local if parent else bones[name].head_local.copy()
    def place(name,m):
        poses[name]=m
        delta[name]=m@rest[name].inverted()
    def turn(name,r,at=None):
        m=r@rest[name]
        m.translation=point(name) if at is None else at
        place(name,m)
    def aim(name,target):
        base=bones[name].tail_local-bones[name].head_local
        turn(name,base.rotation_difference(target-point(name)).to_matrix().to_4x4())
    def reach(first,second,goal,pole):
        anchor=point(first)
        offset=goal-anchor
        d=offset.normalized()
        a,b=bones[first].length,bones[second].length
        span=min(a+b-.00005,max(abs(a-b)+.0001,offset.length))
        along=(a*a-b*b+span*span)/(2*span)
        normal=(pole-pole.dot(d)*d).normalized()
        joint=anchor+along*d+normal*sqrt(max(0,a*a-along**2))
        aim(first,joint)
        aim(second,anchor+d*span)
    x,y,z,bend,yaw,lean=sample(body[clip],t)
    place('root',rest['root'])
    turn('pelvis',rot('Z',.40*yaw)@rot('Y',.17*bend),Vector((x,y,.965+z)))
    turn('spine_01',rot('Z',.73*yaw)@rot('Y',.77*bend)@rot('X',lean*.7))
    turn('spine_02',rot('Z',yaw)@rot('Y',bend)@rot('X',lean))
    turn('neck_01',rot('Z',yaw*.48)@rot('Y',bend*.67))
    turn('head',rot('Z',yaw*.10)@rot('Y',bend*(.86 if clip=='Harvest' else .46)))
    # A delayed cloth reaction after release and changes of direction.
    for i in range(3):
        lag=sample(body[clip],max(0.,t-.044*(i+1)*min(1.,(1.-t)/.15)))
        flutter=(.08+.02*i)*sin(4*pi*t-i*.52)*sin(pi*t)**2
        turn('cape_0'+str(i+1),rot('Z',lag[4]*.34)@
             rot('Y',.38*lag[3]+flutter+.14*abs(lag[4]))@rot('X',lag[5]-.04*flutter))
    for side,sg in [('l',-1),('r',1)]:
        thigh,calf,foot,toe=['%s_%s'%(n,side) for n in ('thigh','calf','foot','ball')]
        step=lift=0.
        if side=='l' and clip in ('Attack','Bow'):
            step,lift=sample([(0,0,0),(.11,.5,.047),(.22,1,0),(.76,1,0),(.87,.5,.039),(1,0,0)],t)
        target=Vector((-.018+step*(.226 if clip=='Attack' else .155),sg*(.097+.068*step),.078+lift))
        reach(thigh,calf,target,Vector((1.,sg*.19,0.)))
        turn(foot,rot('Y',lift*2.2))
        turn(toe,rot('Y',lift*1.4))
        upper,lower,hand,weapon=['%s_%s'%(n,side) for n in ('upperarm','lowerarm','hand','weapon')]
        place('clavicle_'+side,delta['spine_02']@rest['clavicle_'+side])
        neutral=(.04,sg*.271,.889,-.15,0.)
        keys=[(0,*neutral),*wrists[clip+'_'+side],(1,*neutral)]
        px,py,pz,tilt,sweep=sample(keys,t)
        # Guide elbows out and down even while the wrists cross centre.
        reach(upper,lower,Vector((px,py,pz)),Vector((-.85,sg*.86,-.56)))
        turn(hand,rot('Z',sweep)@rot('Y',tilt)@rot('X',-.27*sg))
        place(weapon,delta[hand]@rest[weapon])
    for bone in bones:
        name=bone.name
        inverse=delta[bone.parent.name].inverted() if bone.parent else Matrix.Identity(4)
        local=rest[name].inverted()@inverse@poses[name]
        yield name,local.translation if name=='pelvis' else Vector((0,0,0)),local.to_quaternion()

for clip,frames in [('Walk',30),('Run',20),('Attack',24),('Work',42),('Harvest',41),('Bow',38)]:
    scene.frame_start=1
    scene.frame_end=frames+1
    arm.animation_data_clear()
    act=bpy.data.actions.new('Human_'+clip+'26')
    arm.animation_data_create().action=act
    prev={}
    for i in range(frames+1):
        iterator=pose(clip=='Run',(i%frames)/frames) if clip in ('Walk','Run') else action_pose(clip,i/frames)
        for key,pos,quat in iterator:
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
    bpy.ops.export_scene.fbx(filepath=str(OUT/('Human_'+clip+'26.fbx')),use_selection=True,
        object_types={'ARMATURE','MESH'},global_scale=1.0,apply_unit_scale=True,
        apply_scale_options='FBX_SCALE_UNITS',axis_forward='-Y',axis_up='Z',
        add_leaf_bones=False,use_armature_deform_only=False,
        mesh_smooth_type='FACE',use_mesh_modifiers=True,bake_anim=True,
        bake_anim_use_all_bones=True,bake_anim_use_nla_strips=False,
        bake_anim_use_all_actions=False,bake_anim_force_startend_keying=True,
        bake_anim_step=1.0,bake_anim_simplify_factor=0.0,path_mode='AUTO')
