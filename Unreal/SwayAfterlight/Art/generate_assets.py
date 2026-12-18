"""Original procedural stylized 3D art. Run with Blender --background --python generate_assets.py."""
import bpy, math, random, pathlib
from mathutils import Vector
OUT=pathlib.Path(__file__).resolve().parent/'FBX'
OUT.mkdir(exist_ok=True)
random.seed(47)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
M={}
def material(name, color, rough=.75, metal=0):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*color,1); p.inputs['Roughness'].default_value=rough; p.inputs['Metallic'].default_value=metal
    M[name]=m;return m
palette={'Ink':(.025,.045,.07),'Hair':(.095,.045,.16),'HairLight':(.28,.12,.37),'Skin':(.94,.63,.48),'EyeWhite':(.98,.95,.88),'Iris':(.19,.69,.76),'Coat':(.08,.37,.41),'CoatLight':(.22,.62,.61),'Cream':(.89,.82,.64),'Trim':(.94,.48,.19),'Pants':(.075,.11,.17),'Boot':(.065,.067,.09),'Steel':(.36,.43,.45),'Glass':(.13,.37,.49),'Wood':(.39,.21,.13),'WoodLight':(.66,.41,.21),'Plaster':(.87,.75,.55),'Roof':(.22,.32,.37),'RoofRed':(.55,.17,.16),'Grass':(.18,.37,.18),'Leaf':(.24,.53,.26),'LeafLight':(.48,.66,.31),'Pink':(.91,.38,.55),'Ground':(.26,.19,.14),'Road':(.115,.14,.16),'Rust':(.42,.19,.09),'Gold':(.92,.68,.22),'White':(.83,.85,.80),'Red':(.72,.13,.14),'Blue':(.17,.42,.72)}
for k,c in palette.items():material(k,c)
def apply(o,m):
    o.data.materials.append(M[m]);return o
def cube(n,loc,size,m,bevel=.025):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=n;o.dimensions=size;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);apply(o,m)
    if bevel:
        mod=o.modifiers.new('Rounded edges','BEVEL');mod.width=bevel;mod.segments=2
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return o
def sphere(n,loc,scale,m,segments=20,rings=12):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=rings,location=loc);o=bpy.context.object;o.name=n;o.scale=scale;apply(o,m)
    for p in o.data.polygons:p.use_smooth=True
    return o
def cone(n,a,b,r1,r2,m,verts=10):
    a,b=Vector(a),Vector(b);d=b-a
    bpy.ops.mesh.primitive_cone_add(vertices=verts,radius1=r1,radius2=r2,depth=d.length,location=(a+b)/2)
    o=bpy.context.object;o.name=n;o.rotation_euler=d.to_track_quat('Z','Y').to_euler();apply(o,m);return o
def mesh(n,verts,faces,m):
    data=bpy.data.meshes.new(n);data.from_pydata(verts,[],faces);data.update();o=bpy.data.objects.new(n,data);bpy.context.collection.objects.link(o);apply(o,m);return o
def export(name):
    bpy.ops.object.select_all(action='DESELECT')
    objs=[o for o in bpy.context.scene.objects if o.type=='MESH']
    for o in objs:o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]
    bpy.ops.object.join();o=bpy.context.object;o.name=name
    bpy.context.scene.cursor.location=(0,0,0);bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.export_scene.fbx(filepath=str(OUT/(name+'.fbx')),use_selection=True,object_types={'MESH'},axis_forward='-Y',axis_up='Z',apply_unit_scale=True,add_leaf_bones=False,bake_anim=False)
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def human(infected=False):
    coat='Rust' if infected else 'Coat'
    skin='LeafLight' if infected else 'Skin'
    # fitted jacket, bag, shirt inset and belt
    sphere('jacket',(0,0,.98),(.245,.15,.32),coat)
    cube('shirt',(0,-.137,1.00),(.16,.035,.32),'Cream',.02)
    cube('waist',(0,0,.68),(.36,.26,.15),'Pants',.04)
    cube('belt',(0,-.02,.721),(.37,.265,.045),'Ink',.007)
    cube('buckle',(0,-.163,.72),(.065,.025,.045),'Gold',.01)
    cube('satchel',(0,.16,.98),(.31,.20,.34),'Wood',.04)
    for x in [-.14,.14]:
        cube('bag strap',(x,-.153,1.00),(.045,.024,.37),'Wood',.009)
        cone('leg',(x,0,.68),(x,-.015,.19),.11,.075,'Pants')
        cube('knee patch',(x,-.09,.39),(.145,.038,.18),'Steel',.02)
        cube('boot',(x,-.055,.105),(.18,.29,.19),'Boot',.044)
        cone('upper arm',(x*1.85,0,1.18),(x*2.03,-.025,.89),.095,.075,coat)
        cone('sleeve',(x*2.03,-.025,.89),(x*2.15,-.04,.68),.07,.053,'CoatLight' if not infected else 'Rust')
        sphere('hand',(x*2.15,-.04,.64),(.06,.06,.083),skin)
    # big anime head, pointed chin and distinctive two-tone swept hair
    sphere('neck',(0,0,1.28),(.09,.085,.13),skin)
    sphere('head',(0,-.015,1.52),(.225,.18,.25),skin)
    for x in [-.215,.215]:sphere('ear',(x,-.013,1.51),(.039,.045,.061),skin)
    sphere('hair cap',(0,.035,1.62),(.246,.19,.208),'Hair')
    for x,tip in [(-.18,-.24),(-.11,-.04),(-.03,.11),(.07,.20),(.16,.245)]:
        cone('bang',(x,-.103,1.77),(tip,-.20,1.48+abs(tip)*.25),.105,.006,'HairLight' if x>.04 else 'Hair',7)
    for x in [-.22,.22]:cone('sidelock',(x,.017,1.69),(x*.86,-.02,1.34),.105,.012,'Hair',8)
    for x in [-.089,.089]:
        sphere('eye outline',(x,-.164,1.535),(.069,.026,.061),'Ink')
        sphere('sclera',(x,-.18,1.536),(.057,.017,.05),'EyeWhite')
        sphere('iris',(x,-.193,1.53),(.032,.014,.044),'Red' if infected else 'Iris')
        sphere('pupil',(x,-.203,1.53),(.014,.009,.029),'Ink')
        sphere('spark',(x-.01,-.211,1.551),(.01,.006,.012),'White')
        cube('brow',(x,-.177,1.613),(.085,.015,.014),'Ink',.005)
    sphere('nose',(0,-.193,1.477),(.023,.035,.026),skin)
    cube('mouth',(0,-.182,1.419),(.061,.012,.013),'Rust',.004)
    if not infected:
        cube('scarf',(0,-.02,1.29),(.25,.21,.08),'Trim',.03)
        cone('scarf tail',(.08,.08,1.3),(.16,.28,1.04),.07,.035,'Trim')
    export('SM_Infected' if infected else 'SM_Survivor')
def roof(w,d,z,m):
    # pitched roof, length along X
    v=[(-w/2,-d/2,z),(w/2,-d/2,z),(w/2,d/2,z),(-w/2,d/2,z),(-w/2,0,z+1.25),(w/2,0,z+1.25)]
    mesh('roof shingles',v,[(0,1,5,4),(3,4,5,2),(0,4,3),(1,2,5),(0,3,2,1)],m)
    for i in range(-int(w*2),int(w*2)+1):
        x=i*.25
        if abs(x)<w/2:
            cone('seam',(x,-d/2,z+.04),(x,0,z+1.29),.018,.018,'Ink',5)
            cone('seam',(x,d/2,z+.04),(x,0,z+1.29),.018,.018,'Ink',5)
def window(x,y,z):
    cube('frame',(x,y,z),(1.22,.10,.91),'Wood',.035);cube('pane',(x,y-.06,z),(1.02,.04,.72),'Glass',.008)
    cube('vertical',(x,y-.09,z),(.055,.04,.76),'Cream',.003);cube('horizontal',(x,y-.09,z),(1.05,.04,.055),'Cream',.003)
def house(shop=False):
    w,d=7,6
    cube('raised stone base',(0,0,.14),(w+.35,d+.35,.28),'Steel',.05)
    cube('walls',(0,0,1.61),(w,d,2.7),'Plaster')
    for k in range(7):
        cube('siding',(0,-3.03,.45+k*.36),(6.95,.035,.035),'WoodLight',0)
    for x in [-3.45,3.45]:cube('pillar',(x,-3.08,1.65),(.16,.18,2.73),'Wood',.015)
    cube('entry',(0,-3.07,1.31),(1.15,.12,2.06),'Wood',.05)
    cube('door inset',(0,-3.15,1.46),(.77,.035,1.18),'Glass',.02)
    sphere('handle',(.4,-3.23,1.18),(.065,.04,.065),'Gold')
    for x in [-2.05,2.05]:window(x,-3.1,1.65)
    roof(7.7,6.8,3.0,'RoofRed' if shop else 'Roof')
    cube('chimney',(2.2,1.1,3.9),(.55,.55,1.7),'Rust',.025)
    cube('steps',(0,-3.48,.15),(1.8,.7,.3),'Steel')
    for x in [-2.0,2.0]:
        cube('planter',(x,-3.48,.27),(1.1,.45,.48),'Wood',.03)
        for j in range(3):sphere('flower',(x+(j-1)*.25,-3.5,.57),(.18,.17,.19),'Pink',10,6)
    if shop:
        cube('signboard',(0,-3.23,2.64),(3.3,.17,.55),'Ink')
        # stylized decorative lettering (graphic stripes, no fonts)
        for i in range(7):cube('sign mark',(-1.23+i*.41,-3.34,2.64),(.25,.03,.22),'Gold',.02)
        cube('awning',(0,-3.50,2.2),(6.2,1.15,.13),'Red',.015)
        for i in range(10):cube('awning stripe',(-2.78+i*.61,-3.50,2.28),(.30,1.15,.028),'Cream',0)
        for x in [-2.65,2.65]:
            cone('awning pole',(x,-4.02,.05),(x,-4.02,2.22),.052,.052,'Steel')
            sphere('lantern',(x,-3.65,1.99),(.15,.15,.23),'Red',14,8)
    export('SM_TradePost' if shop else 'SM_Cabin')
def tree():
    cone('trunk',(0,0,0),(.09,.08,3.2),.29,.105,'Wood')
    for i in range(9):
        ang=i*2.399; y=2.1+random.random()*1.3; x=math.cos(ang)*(0.7+random.random()*.65);z=math.sin(ang)*(0.7+random.random()*.65)
        cone('branch',(0,0,1.6),(x,z,y),.11,.025,'Wood')
        sphere('leaf crown',(x,z,y+.25),(.95,.83,.81),'Leaf' if i%3 else 'LeafLight',10,7)
    sphere('main canopy',(0,.1,3.8),(1.2,1.05,1.15),'LeafLight',12,8);export('SM_Tree')
def van():
    cube('chassis',(0,0,.55),(2.05,4.4,.55),'Rust',.12)
    cube('body',(0,.35,1.22),(2.02,3.55,1.35),'Cream',.14)
    cube('hood',(0,-1.62,.86),(1.98,1.1,.45),'Blue',.10)
    cube('windscreen',(0,-1.16,1.58),(1.77,.055,.62),'Glass',.08)
    for x in [-1.04,1.04]:
        for y in [-.64,.74]:cube('window',(x,y,1.61),(.065,.95,.57),'Glass',.03)
        for y in [-1.35,1.32]:
            cone('tire',(x-.13,y,.42),(x+.13,y,.42),.39,.39,'Ink',16)
            cone('wheel hub',(x-.15,y,.42),(x+.15,y,.42),.20,.20,'Steel',12)
    for x in [-.7,.7]:cube('headlamp',(x,-2.21,.81),(.47,.06,.26),'Gold',.04)
    cube('bumper',(0,-2.25,.47),(2.15,.19,.22),'Steel',.045)
    export('SM_Van')
def farm():
    cube('soil',(0,0,.09),(6,6,.18),'Ground',.01)
    for i in range(5):
        cube('raised soil',(-2.4+i*1.2,0,.18),(.82,5.6,.16),'Wood',.02)
        for j in range(6):
            for a in [-.3,.3]:
                x=-2.4+i*1.2+a;y=-2.5+j
                cone('stem',(x,y,.18),(x,y,.72),.035,.015,'Grass',6)
                sphere('crop',(x,y,.65),(.19,.13,.18),'LeafLight',8,6)
    export('SM_Farm')
def crate():
    cube('box',(0,0,.45),(.9,.9,.9),'WoodLight')
    for z in [.08,.82]:
        cube('band',(0,-.465,z),(.94,.05,.11),'Wood',.01)
        cube('band',(0,.465,z),(.94,.05,.11),'Wood',.01)
    for x in [-.38,.38]:cube('upright',(x,-.48,.45),(.095,.04,.87),'Wood',.01)
    export('SM_Crate')
human();human(True);house();house(True);tree();van();farm();crate()
print('Generated',len(list(OUT.glob('*.fbx'))),'original FBX assets')
