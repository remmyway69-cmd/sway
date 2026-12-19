"""Rebind the existing V24/25 skeletal meshes in the full Unreal Editor.
Palette.json is generated from the original FBXs and their Blender sources.
No mesh, skeleton, animation, physics or skin weight data is reimported.
"""
import json
from pathlib import Path
import re

import unreal

LIB = unreal.EditorAssetLibrary
MEL = unreal.MaterialEditingLibrary
TOOLS = unreal.AssetToolsHelpers.get_asset_tools()
PALETTE = Path(__file__).resolve().parents[1] / "Art/Native/Visual26/People/Palette.json"
FOLDER = "/Game/Native/Materials/Equipment26"
# The C++ alternate coat code creates dynamic instances at this exact path.
COAT_PATH = "/Game/Native/Materials/M_ThornmereFaunaCoat"


def _asset(path, cls, factory):
    if LIB.does_asset_exist(path):
        obj = LIB.load_asset(path)
    else:
        directory, name = path.rsplit("/", 1)
        obj = TOOLS.create_asset(name, directory, cls, factory())
    if not isinstance(obj, cls):
        raise RuntimeError("Cannot create or update " + path)
    return obj


def _save(obj):
    if not LIB.save_loaded_asset(obj, False):
        raise RuntimeError("Save failed for " + obj.get_path_name())



def _textures():
    # These authored RGB PNGs encode a linear 0.5 mean in display space.
    # Explicit import settings bypass the normal-map auto detector.
    textures = {}
    for kind in ("Weave", "Hammer", "Leather", "Fur"):
        name = "T26_" + kind
        source = PALETTE.with_name(name + ".png")
        if not source.is_file():
            raise RuntimeError("Missing " + str(source))
        job = unreal.AssetImportTask()
        for key, value in (("filename", str(source)), ("destination_path", FOLDER),
                           ("destination_name", name), ("automated", True),
                           ("replace_existing", True), ("save", True)):
            job.set_editor_property(key, value)
        TOOLS.import_asset_tasks([job])
        texture = LIB.load_asset(FOLDER + "/" + name)
        if not isinstance(texture, unreal.Texture2D):
            raise RuntimeError("Could not import " + name)
        texture.set_editor_property("compression_settings", unreal.TextureCompressionSettings.TC_DEFAULT)
        texture.set_editor_property("srgb", True)
        _save(texture)
        textures[kind] = texture
    return textures


def _finish(name):
    # (grain, repeat length in centimetres, strength)
    if not name.startswith("TM_"):
        part = name.split("_", 1)[1].lower()
        if part in ("coat", "under", "mane", "coat_0", "coat_1", "coat_2", "coat_3", "coat_4"):
            return ("Fur", 30., .83)
        return ("Leather", 16., 0. if part in ("eye", "coat_7", "coat_8") else .28)
    if any(word in name for word in ("Steel", "Brass", "Bronze", "Plate", "Mail")):
        return ("Hammer", 21., .65)
    if "Hair" in name or "Beard" in name:
        return ("Fur", 19., .65)
    if "Leather" in name or name in ("TM_Sole", "TM_AshTimber"):
        return ("Leather", 15., .75)
    if any(word in name for word in ("Skin", "Eye", "Iris", "Sclera", "Pupil")):
        return ("Leather", 12., .11 if "Skin" in name else 0.)
    return ("Weave", 24., .91)


def _detail(m, default_map, finish, color, roughness):
    """Rest-pose triplanar projection. Covers animals without UVs and
    avoids stretch across clothing seams, even while the skeleton moves."""
    def node(kind, x, y, **values):
        expr = MEL.create_material_expression(m, getattr(unreal, "MaterialExpression" + kind), x, y)
        if expr is None:
            raise RuntimeError("Unavailable detail expression " + kind)
        for key, value in values.items():
            expr.set_editor_property(key, value)
        return expr

    def wire(src, dst, pin="", out=""):
        if not MEL.connect_material_expressions(src, out, dst, pin):
            raise RuntimeError(f"Could not connect {src.get_name()} to {dst.get_name()} {pin}")
        return dst

    def binary(kind, a, b, x, y, output=""):
        n = node(kind, x, y)
        wire(a, n, "A", output)
        return wire(b, n, "B")

    def mask(src, components, x, y):
        return wire(src, node("ComponentMask", x, y, r="r" in components, g="g" in components,
                              b="b" in components, a=False))

    def param(key, value, y):
        return node("ScalarParameter", -1930, y, parameter_name=key, default_value=value)

    # Interpolate rest-pose coordinates once across the triangle. Camera
    # movement, actor translation, and pose animation never change those UVs.
    p = wire(node("PreSkinnedPosition", -2200, -300), node("VertexInterpolator", -1960, -300))
    n = wire(node("PreSkinnedNormal", -2200, 380), node("VertexInterpolator", -1960, 380))
    n = wire(n, node("Normalize", -1740, 380))
    weights = binary("Multiply", n, n, -1530, 380)
    xyz = binary("Multiply", p, param("RepeatPerCm", 1. / finish[1], -100), -1540, -300)
    samples = []
    for i, (plane, normal) in enumerate((("gb", "r"), ("rb", "g"), ("rg", "b"))):
        y = -810 + 360 * i
        uv = mask(xyz, plane, -1330, y)
        sampler = node("TextureSampleParameter2D", -1110, y, texture=default_map, parameter_name="Grain" + plane)
        wire(uv, sampler, "UVs")
        samples.append(binary("Multiply", sampler, mask(weights, normal, -1110, y+255), -845, y, "R"))
    total = binary("Add", binary("Add", samples[0], samples[1], -635, -635), samples[2], -430, -390)
    centered = binary("Subtract", total, node("Constant", -380, -180, r=.5), -190, -390)
    grain = binary("Multiply", centered, param("GrainStrength", finish[2], 670), 35, -390)
    tint = binary("Add", grain, node("Constant", 60, -190, r=1.), 255, -390)
    diffuse = binary("Multiply", color, tint, 460, -390)
    response = binary("Multiply", grain, node("Constant", 60, 100, r=.6), 255, 65)
    rough = binary("Subtract", roughness, response, 460, 65)
    for src, output in ((diffuse, unreal.MaterialProperty.MP_BASE_COLOR),
                        (rough, unreal.MaterialProperty.MP_ROUGHNESS)):
        if not MEL.connect_material_property(src, "", output):
            raise RuntimeError("Could not bind surface response")


def _parent(path, two_sided, maps):
    m = _asset(path, unreal.Material, unreal.MaterialFactoryNew)
    MEL.delete_all_material_expressions(m)
    m.set_editor_property("blend_mode", unreal.BlendMode.BLEND_OPAQUE)
    # The cape, heater shield, straps and sword blades include open surfaces.
    m.set_editor_property("two_sided", two_sided)
    usage = unreal.MaterialUsage.MATUSAGE_SKELETAL_MESH
    if hasattr(MEL, "set_base_material_usage"):
        MEL.set_base_material_usage(m, usage, True)
    else:
        MEL.set_material_usage(m, usage)
    # Keep a parameter-only path available if optional texture import or
    # material expressions are unavailable in this engine build.
    nodes = []
    props = unreal.MaterialProperty
    params = [("Color", unreal.LinearColor(.35, .24, .14, 1.), props.MP_BASE_COLOR),
              ("Roughness", .84, props.MP_ROUGHNESS), ("Metallic", 0., props.MP_METALLIC)]
    for i, (key, value, output) in enumerate(params):
        cls = unreal.MaterialExpressionScalarParameter if i else unreal.MaterialExpressionVectorParameter
        node = MEL.create_material_expression(m, cls, -430, i * 185)
        if node is None:
            raise RuntimeError("Could not create material input " + key)
        nodes.append(node)
        node.set_editor_property("parameter_name", key)
        node.set_editor_property("default_value", value)
        if not MEL.connect_material_property(node, "", output):
            raise RuntimeError("Could not wire " + path + " " + key)
    if maps:
        style = _finish("TM_OchreWool" if two_sided else "Deer_coat")
        _detail(m, maps[style[0]], style, nodes[0], nodes[1])
    MEL.recompile_material(m)
    if not MEL.has_material_usage(m, usage):
        raise RuntimeError("Skeletal mesh shader usage unavailable on " + path)
    _save(m)
    return m


def _instance(parent, slot_name, values, maps):
    path = FOLDER + "/MI26_" + slot_name
    mat = _asset(path, unreal.MaterialInstanceConstant, unreal.MaterialInstanceConstantFactoryNew)
    MEL.set_material_instance_parent(mat, parent)
    color = unreal.LinearColor(*values[:3], 1.)
    MEL.set_material_instance_vector_parameter_value(mat, "Color", color)
    MEL.set_material_instance_scalar_parameter_value(mat, "Roughness", values[3])
    MEL.set_material_instance_scalar_parameter_value(mat, "Metallic", values[4])
    if maps:
        kind, length, strength = _finish(slot_name)
        for plane in ("gb", "rb", "rg"):
            MEL.set_material_instance_texture_parameter_value(mat, "Grain" + plane, maps[kind])
        MEL.set_material_instance_scalar_parameter_value(mat, "GrainStrength", strength)
        MEL.set_material_instance_scalar_parameter_value(mat, "RepeatPerCm", 1. / length)
    MEL.update_material_instance(mat)
    # Compare the values that will be used, even when an identical value was
    # already saved and the editor reports that no override needed changing.
    rgb = MEL.get_material_instance_vector_parameter_value(mat, "Color")
    actual = [rgb.r, rgb.g, rgb.b, MEL.get_material_instance_scalar_parameter_value(mat, "Roughness"),
              MEL.get_material_instance_scalar_parameter_value(mat, "Metallic")]
    if any(abs(x - y) > .0001 for x, y in zip(actual, values)):
        raise RuntimeError("Material parameter mismatch on " + path)
    _save(mat)
    return mat


def _labels(slot):
    for key in ("imported_material_slot_name", "material_slot_name"):
        try:
            yield str(slot.get_editor_property(key))
        except Exception:
            continue
    current = slot.get_editor_property("material_interface")
    if current:
        yield current.get_name()


def _bindings(path, slots, layout):
    names = layout["slots"]
    used = [names[i] for i in layout["used"]]
    # Some importers drop unused material slots. Use labels first, even
    # when the slot count matches, because sections may be reordered.
    order = names if len(slots) == len(names) else used if len(slots) == len(used) else None
    lookup = {name.lower(): name for name in names}
    result = []
    for index, slot in enumerate(slots):
        matched = None
        for label in _labels(slot):
            key = label.lower().removeprefix("mi26_")
            matched = lookup.get(key) or lookup.get(re.sub(r"[._]\d+$", "", key))
            if matched:
                break
        if not matched and order:
            matched = order[index]
            unreal.log_warning(f"{path} slot {index} uses FBX order fallback: {matched}")
        if not matched:
            raise RuntimeError(f"Unrecognized material on {path} slot {index}: {list(_labels(slot))}")
        result.append(matched)
    missing = set(used).difference(result)
    if missing:
        raise RuntimeError(f"{path} lacks required FBX material slots: {sorted(missing)}")
    return result


def repair():
    palette = json.loads(PALETTE.read_text(encoding="utf-8"))
    plans = []
    for path, layout in palette["meshes"].items():
        mesh = LIB.load_asset(path) if LIB.does_asset_exist(path) else None
        if not isinstance(mesh, unreal.SkeletalMesh):
            raise RuntimeError("Missing native skeletal mesh " + path + ". Complete the V24 asset import first.")
        bindings = _bindings(path, mesh.get_editor_property("materials"), layout)
        plans.append((mesh, bindings, "/Humans/" in path))
    try:
        maps = _textures()
        return _bind(plans, palette["surfaces"], maps)
    except Exception as exc:
        unreal.log_warning("V26 surface detail unavailable, rebuilding clean base shaders: " + str(exc))
        return _bind(plans, palette["surfaces"], {})


def _bind(plans, surfaces, maps):
    parents = {True: _parent(FOLDER + "/M26_Character", True, maps), False: _parent(COAT_PATH, False, maps)}
    instances = {}
    count = 0
    for mesh, bindings, is_human in plans:
        slots = list(mesh.get_editor_property("materials"))
        expected = []
        for slot, label in zip(slots, bindings):
            values = surfaces[label]
            key = (is_human, tuple(values), _finish(label))
            if key not in instances:
                instances[key] = _instance(parents[is_human], label, values, maps)
            mat = instances[key]
            expected.append(mat.get_path_name())
            slot.set_editor_property("material_interface", mat)
            # Preserve the original gameplay names used by GetCoatRGB.
            slot.set_editor_property("material_slot_name", label)
        mesh.set_editor_property("materials", slots)
        _save(mesh)
        saved = mesh.get_editor_property("materials")
        if [slot.get_editor_property("material_interface").get_path_name() for slot in saved] != expected:
            raise RuntimeError("Skeletal material assignment failed on " + mesh.get_name())
        count += len(slots)
        unreal.log(f"THORNMERE V26 {mesh.get_name()}: {len(slots)} material slots rebound")
    unreal.log(f"THORNMERE V26: {len(plans)} meshes, {count} slots, {len(instances)} shared material instances")
    return {"meshes": len(plans), "slots": count, "instances": len(instances), "surface_maps": len(maps)}


if __name__ == "__main__":
    repair()
