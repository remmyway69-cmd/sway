import bpy, math
from mathutils import Vector
from pathlib import Path
root=Path(__file__).resolve().parent.parent
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def import_model(name,location,rotation=0,scale=1):
    bpy.ops.import_scene.fbx(filepath=str(root/'Art'/'FBX'/(name+'.fbx')))
    for ob in bpy.context.selected_objects:
        ob.location+=Vector(location);ob.rotation_euler.z+=rotation;ob.scale*=scale
    return [o for o in bpy.context.selected_objects]
# Hero shot: large foreground survivor and town assets arranged behind.
import_model('SM_Survivor',(0,-3.5,0),-.22,2.1)
import_model('SM_Infected',(3.5,-.5,0),-.3,1.55)
import_model('SM_Cabin',(-5,3,0),.1)
import_model('SM_TradePost',(4.7,4,0),-.12)
import_model('SM_Van',(5.2,-3.4,0),-.55)
import_model('SM_Tree',(-7,-1,0))
import_model('SM_Tree',(8,6,0))
import_model('SM_Crate',(-2.8,-3,0),.5)
import_model('SM_Farm',(-6,-7,0))
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,-.22));o=bpy.context.object;o.dimensions=(27,24,.4)
m=bpy.data.materials.new('Meadow');m.diffuse_color=(.20,.35,.23,1);o.data.materials.append(m)
bpy.ops.mesh.primitive_cube_add(size=1,location=(1,-1.8,.005));o=bpy.context.object;o.dimensions=(21,2.0,.035);m=bpy.data.materials.new('Dusk pavement');m.diffuse_color=(.16,.20,.24,1);o.data.materials.append(m)
bpy.ops.object.camera_add(location=(13,-21,15));c=bpy.context.object;c.rotation_euler=(Vector((0,0,1.25))-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=22.5;bpy.context.scene.camera=c
s=bpy.context.scene;s.render.engine='BLENDER_WORKBENCH';s.display.shading.light='STUDIO';s.display.shading.studio_light='paint.sl';s.display.shading.color_type='MATERIAL';s.display.shading.show_shadows=True;s.display.shading.show_cavity=True;s.display.shading.cavity_type='BOTH';s.display.shading.show_object_outline=True;s.display.shading.background_type='WORLD';s.world.color=(.10,.13,.20)
s.render.resolution_x=1400;s.render.resolution_y=900;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=87;s.render.filepath=str(root/'Art'/'asset-preview.jpg')
bpy.ops.render.render(write_still=True)
