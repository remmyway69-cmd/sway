"""Contact sheet of the actual V27 FBX head and torso geometry in neutral studio light."""
from pathlib import Path
import bpy
import json
import math
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'Art/Native/Visual27/People'
palette=json.loads((SOURCE/'People27.json').read_text())['surfaces']
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
for i,role in enumerate(('Lord','Villager','Guard','Archer','Lord_B','Villager_B','Guard_B','Archer_B')):
    bpy.ops.import_scene.fbx(filepath=str(SOURCE/('Human_'+role+'.fbx')), use_anim=False)
    obj,=[o for o in bpy.context.selected_objects if o.type=='MESH']
    arm=obj.parent
    for material in obj.data.materials:
        p=palette[material.name.split('.')[0]]
        bsdf=material.node_tree.nodes['Principled BSDF']
        bsdf.inputs['Base Color'].default_value=(*p[:3],1.)
        bsdf.inputs['Roughness'].default_value=p[3]
        bsdf.inputs['Metallic'].default_value=p[4]
    arm.location=(0,(i%4-1.5)*.78,-(i//4)*.89)
    arm.rotation_euler.z=math.radians(18 if i<4 else -22)
# Trim at the upper torso, preserving measured scale.
for obj in list(scene.objects):
    if obj.type=='MESH':
        import bmesh
        bm=bmesh.new()
        bm.from_mesh(obj.data)
        # Hand-held weapon tips from a neighbouring portrait would appear
        # detached in this crop. Exclude hand equipment only in this preview.
        tips={v.index for v in obj.data.vertices if any(
            obj.vertex_groups[g.group].name.startswith('weapon_') for g in v.groups)}
        bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.z<1.115 or v.index in tips],context='VERTS')
        bm.to_mesh(obj.data)
        bm.free()
bpy.ops.object.camera_add(location=(7,0,1.067))
cam=bpy.context.object
cam.rotation_euler=Vector((-1,0,0)).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO'
cam.data.ortho_scale=3.13
scene.camera=cam
world=bpy.data.worlds.new('Studio')
scene.world=world
world.use_nodes=True
world.node_tree.nodes['Background'].inputs[0].default_value=(.095,.103,.125,1)
for x,y,z,size,power,col in ((1.9,-2,3.5,2,175,(1,.85,.71)),(2,2,1,2.5,75,(.73,.86,1)),(-1.9,0,3,2.3,250,(1,.9,.77))):
    bpy.ops.object.light_add(type='AREA',location=(x,y,z))
    obj=bpy.context.object
    obj.rotation_euler=Vector((-x,-y,1-z)).to_track_quat('-Z','Y').to_euler()
    obj.data.energy=power
    obj.data.color=col
    obj.data.shape='DISK'
    obj.data.size=size
scene.render.engine='CYCLES'
scene.cycles.samples=36
scene.cycles.max_bounces=3
scene.cycles.use_denoising=False
scene.render.resolution_x=1600
scene.render.resolution_y=900
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='JPEG'
scene.render.image_settings.quality=93
scene.render.filepath=str(Path(__file__).with_suffix('.jpg'))
bpy.ops.render.render(write_still=True)
