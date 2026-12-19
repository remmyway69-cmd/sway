"""Generate the four original Thornmere clumps. blender -b -P BuildMeadow.py"""
import math
from pathlib import Path
import random
import bpy
from mathutils import Vector

OUT = Path(__file__).resolve().parent
TAU = 2 * math.pi
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system = 'METRIC'
bpy.context.scene.unit_settings.scale_length = 1.
slot = bpy.data.materials.new("TM_Meadow")


def axis(angle):
    return Vector((math.cos(angle), math.sin(angle), 0))


UP = Vector((0., 0., 1.))


def patch(bloom, lod):
    rng = random.Random(44762 if bloom else 92177)
    vertices, colors, faces = [], [], []

    def point(p, rgb):
        vertices.append(tuple(p))
        # Alpha encodes stem flex. The material never uses it for transparency.
        colors.append((*rgb, max(0., min(1., p.z * 2.2))))
        return len(vertices) - 1

    def blade(origin, angle, h, w, lean, tip, base):
        tangent = axis(angle + .5 * math.pi) * w
        direction = axis(angle)
        a = point(origin - tangent, base)
        b = point(origin + tangent, base)
        t = point(origin + direction * lean + UP * h, tip)
        if lod:
            faces.append((a, b, t))
        else:
            bent = origin + direction * (lean * .25) + UP * (.63 * h)
            mid = tuple(x * .30 + y * .70 for x, y in zip(base, tip))
            c = point(bent - .60 * tangent, mid)
            d = point(bent + .60 * tangent, mid)
            faces.extend(((a, b, c), (b, d, c), (c, d, t)))

    for i in range(14):
        pos = axis(i * 2.39996 + rng.uniform(-.35, .35)) * (.83 * math.sqrt(i / 14.))
        pos.y *= .78
        pos.z = -.028
        size = rng.uniform(.63, 1.12)
        base = (.022, .034, .009)
        for j in range(5):
            angle = rng.uniform(0., TAU)
            h = rng.uniform(.15, .37) * size
            w = rng.uniform(.008, .018) * size
            lean = rng.uniform(.05, .19)
            tint = rng.uniform(.67, 1.12)
            upper = (.20, .26, .060) if j < 4 else (.33, .265, .079)
            if lod == 0 or j < 2:
                blade(pos + axis(angle) * .04, angle, h,
                      w * (1.9 if lod else 1.), lean, tuple(v * tint for v in upper), base)

    if bloom:
        for i in range(6):
            orient = rng.uniform(0., TAU)
            base = axis(i * 2.39996) * (.22 + .095 * i) - UP * .025
            tip = base + UP * rng.uniform(.34, .53) + axis(orient) * rng.uniform(.04, .16)
            shade = [(.67, .60, .39), (.32, .117, .45), (.58, .27, .043)][i % 3]
            if lod and i in (3, 5):
                continue
            side = axis(orient + math.pi * .5) * (.009 if lod else .005)
            trunk = (.066, .15, .027)
            a, b = point(base - side, trunk), point(base + side, trunk)
            c, d = point(tip - side * .6, trunk), point(tip + side * .6, trunk)
            faces.extend(((a, b, c), (b, d, c)))
            if not lod:
                for j in range(2):
                    anchor = base.lerp(tip, .32 + j * .22)
                    blade(anchor, orient + math.pi * j, .06, .018, .11, (.12, .22, .041), trunk)
            center = point(tip, (.33, .117, .008))
            count = 4 if lod else 6
            radius = .064 if lod else .052
            for j in range(count):
                phase = TAU * j / count
                extent = tip + axis(phase + orient) * radius
                extent.z += .012 + math.cos(phase) * .019
                side = axis(phase + orient + .5 * math.pi) * (.040 if lod else .022)
                if lod:
                    faces.append((center, point(extent - side, shade), point(extent + side, shade)))
                else:
                    outer = extent + axis(phase + orient) * .012 + UP * .006
                    a = point(extent - side, shade)
                    b = point(outer, shade)
                    c = point(extent + side, shade)
                    faces.extend(((center, a, b), (center, b, c)))
    name = "MeadowFlowers" if bloom else "MeadowGrass"
    if lod: name += "_LOD1"
    me = bpy.data.meshes.new(name)
    me.from_pydata(vertices, [], faces)
    me.update()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    me.materials.append(slot)
    layer = me.color_attributes.new(name="MeadowTint", type="BYTE_COLOR", domain="POINT")
    me.color_attributes.active_color = layer
    for i, color in enumerate(colors):
        layer.data[i].color = color
    # Non-degenerate UVs for FBX tangent generation. No texture sampling.
    uv = me.uv_layers.new(name="UVMap")
    for poly in me.polygons:
        for index, pair in zip(poly.loop_indices, ((0, 0), (1, 0), (.5, 1))):
            uv.data[index].uv = pair
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.fbx(filepath=str(OUT / (name + ".fbx")), use_selection=True,
        object_types={'MESH'}, axis_forward='-Y', axis_up='Z', apply_unit_scale=True,
        apply_scale_options='FBX_SCALE_UNITS', mesh_smooth_type='FACE', bake_anim=False,
        colors_type='LINEAR')
    print("MEADOW", name, len(faces), "triangles", flush=True)
    bpy.data.objects.remove(obj, do_unlink=True)


for flowers in (False, True):
    for level in (0, 1):
        patch(flowers, level)
