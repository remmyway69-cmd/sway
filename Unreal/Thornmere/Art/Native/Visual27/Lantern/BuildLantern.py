"""Original single-draw entry lantern, in metres. Run in Blender background mode."""
import math
from pathlib import Path
import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system = "METRIC"
bpy.context.scene.unit_settings.scale_length = 1.0
verts, faces, colors = [], [], []
iron = (.042, .036, .029, 0.)
rim = (.22, .122, .042, 0.)
metal = (.088, .065, .044, 0.)
glass = (.57, .23, .045, 1.)


def tube(a, b, bottom, top, ink, n=8):
    """Closed faceted stem with orthogonal cross sections and sealed ends."""
    a, b = Vector(a), Vector(b)
    axis = (b - a).normalized()
    seed = Vector((1., 0., 0.)) if abs(axis.x) < .8 else Vector((0., 1., 0.))
    right = axis.cross(seed).normalized()
    up = axis.cross(right)
    first = len(verts)
    for p, radius in ((a, bottom), (b, top)):
        for i in range(n):
            angle = math.tau * i / n
            verts.append(p + radius * (math.cos(angle) * right + math.sin(angle) * up))
            colors.append(ink)
    for i in range(n):
        p, q = first + i, first + (i+1) % n
        faces.append((p, q, q+n, p+n))
    faces.extend((tuple(reversed(range(first, first+n))), tuple(range(first+n, first+2*n))))


# Backplate sinks into the timber. The bracket projects along Blender -Y.
tube((0,.055,.113), (0,-.070,.113), .092,.078,iron)
tube((0,-.07,.113), (0,-.083,.113), .079,.065,rim)
tube((0,-.050,.125), (0,-.31,.297), .021,.018,metal,6)
tube((0,-.045,.276), (0,-.369,.276), .022,.020,iron,6)
tube((0,-.363,.276), (0,-.39,.276), .032,.025,rim,8)
def band(low, high, a, b, ink):
    tube((0,-.305,low), (0,-.305,high),a,b,ink)
band(.187,.277,.013,.013,metal)
band(.151,.209,.020,.032,rim)
band(.119,.175,.146,.039,metal)
band(.109,.129,.149,.149,rim)
band(-.116,.114,.092,.111,glass)
band(-.12,-.098,.117,.117,rim)
band(-.158,-.120,.046,.117,iron)
band(-.18,-.155,.025,.027,rim)
for i in range(8):
    t = math.tau*i/8
    x,y = math.sin(t), math.cos(t)
    tube((.094*x,-.305+.094*y,-.11),(.115*x,-.305+.115*y,.116),.009,.009,iron,5)

me = bpy.data.meshes.new("HearthLantern")
me.from_pydata(verts, [], faces)
me.update()
assert not me.validate()
obj = bpy.data.objects.new("HearthLantern",me)
bpy.context.collection.objects.link(obj)
me.materials.append(bpy.data.materials.new("Lantern_Enamel"))
layer = me.color_attributes.new(name="LanternTint",type="BYTE_COLOR", domain="POINT")
me.color_attributes.active_color = layer
for i, rgb in enumerate(colors):
    layer.data[i].color = rgb
uv = me.uv_layers.new(name="UVMap")
for poly in me.polygons:
    for k, idx in enumerate(poly.loop_indices):
        t = math.tau * k / len(poly.loop_indices)
        uv.data[idx].uv = (.5+.49*math.cos(t),.5+.49*math.sin(t))
obj.select_set(True)
bpy.context.view_layer.objects.active = obj
path = Path(__file__).resolve().with_name("HearthLantern.fbx")
bpy.ops.export_scene.fbx(filepath=str(path), use_selection=True, object_types={'MESH'},
    axis_forward='-Y', axis_up='Z', apply_unit_scale=True,apply_scale_options='FBX_SCALE_UNITS',
    mesh_smooth_type='FACE', bake_anim=False, colors_type='LINEAR')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=str(path),colors_type='LINEAR')
check = next(o for o in bpy.context.scene.objects if o.type=='MESH')
mesh = check.data
assert len(mesh.vertices) == len(verts) and len(mesh.materials)==1
assert .47 < check.dimensions.z < .52
lit = {round(c.color[3],2) for c in mesh.color_attributes[0].data}
assert lit=={0.,1.},lit
mesh.calc_loop_triangles()
assert len(mesh.loop_triangles)<750
print("PASS lantern", len(mesh.loop_triangles),"triangles, height",check.dimensions.z, "emissive mask",lit)
