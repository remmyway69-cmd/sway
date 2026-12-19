"""V27 woodland shading and seeded ground for the existing native meshes.

Run repair() in the full editor. Existing FBXs, texture alpha, collision,
harvesting records and all generated tree transforms remain unchanged.
"""
from pathlib import Path
import sys

import unreal

sys.path.insert(0, str(Path(__file__).resolve().parent))
from RepairNativeForest26 import (FOREST, GROUND, LIB, MEL, MP, _bind, _has_instanced,
                                  _instanced, _load, _node, _output, _save, _scalar, _texture)

# Linear-space correction per wood species and a small diffuse color floor.
# V25 uses the same bark image for oak and beech.
PALETTE = {
    "OakBark": ("ForestOakBark", (1.06, 1.03, .98), (.012, .009, .006)),
    "BeechBark": ("ForestBeechBark", (1.11, 1.28, 1.44), (.038, .038, .033)),
    "PineBark": ("ForestOakBark", (1.07, .87, .75), (.013, .008, .005)),
    "OakLeaves": ("ForestLeaf", (.84, 1.12, .94), (.014, .033, .009)),
    "BeechLeaves": ("ForestLeaf", (1.01, 1.24, .99), (.022, .036, .011)),
    "PineLeaves": ("ForestNeedle", (.86, 1.24, 1.27), (.012, .026, .016)),
}


def _wire(src, out, dst, pin):
    if not MEL.connect_material_expressions(src, out, dst, pin):
        if pin == "UVs" and MEL.connect_material_expressions(src, out, dst, ""):
            return
        raise RuntimeError("V27 material connection failed at " + str(pin))


def _op(mat, kind, a, b, x, y, a_out="", b_out=""):
    n = _node(mat, kind, x, y)
    _wire(a, a_out, n, "A")
    _wire(b, b_out, n, "B")
    return n


def _rgb(mat, values, x, y):
    n = _node(mat, "Constant3Vector", x, y)
    n.set_editor_property("constant", unreal.LinearColor(*values, 1.))
    return n


def _clamp(mat, expr, x, y):
    n = _node(mat, "Saturate", x, y)
    _wire(expr, "", n, "")
    return n


def _sample(mat, tex, x, y):
    n = _node(mat, "TextureSample", x, y)
    n.set_editor_property("texture", tex)
    n.set_editor_property("sampler_type", unreal.MaterialSamplerType.SAMPLERTYPE_COLOR)
    return n


def _light_canopy(mat, color):
    # A flat card has a horizontal (and often inverted) surface normal. Give
    # its leaves a sky-facing normal on either face and transmit a fraction
    # of backlight through them. Keep the standard masked graph as a fallback.
    flags = {"transmission": False, "sky_normals": False}
    try:
        mat.set_editor_property("shading_model", unreal.MaterialShadingModel.MSM_TWO_SIDED_FOLIAGE)
        transmitted = _op(mat, "Multiply", color, _scalar(mat, .66, -510, 310), -240, 280)
        _output(transmitted, "", MP.MP_SUBSURFACE_COLOR)
        flags["transmission"] = True
    except Exception as exc:
        unreal.log_warning("Canopy transmission unavailable: " + str(exc))
        try:
            mat.set_editor_property("shading_model", unreal.MaterialShadingModel.MSM_DEFAULT_LIT)
        except Exception:
            pass
    try:
        sign = _node(mat, "TwoSidedSign", -780, 550)
        up = _rgb(mat, (.0, .0, 1.), -780, 680)
        normal = _op(mat, "Multiply", up, sign, -390, 570)
        mat.set_editor_property("tangent_space_normal", False)
        _output(normal, "", MP.MP_NORMAL)
        flags["sky_normals"] = True
    except Exception as exc:
        unreal.log_warning("Using mesh canopy normals: " + str(exc))
    return flags


def _make_surface(key):
    texture_name, grade, floor = PALETTE[key]
    leaves = key.endswith("Leaves")
    texture = _texture(texture_name, leaves)
    name = "M27_" + key
    path = FOREST + "/" + name
    if LIB.does_asset_exist(path):
        mat = _load(name, unreal.Material)
    else:
        mat = unreal.AssetToolsHelpers.get_asset_tools().create_asset(
            name, FOREST, unreal.Material, unreal.MaterialFactoryNew())
    if not mat:
        raise RuntimeError("Cannot create " + path)
    MEL.delete_all_material_expressions(mat)
    mat.set_editor_property("two_sided", leaves)
    mat.set_editor_property("blend_mode", unreal.BlendMode.BLEND_MASKED
                            if leaves else unreal.BlendMode.BLEND_OPAQUE)
    _instanced(mat)
    sample = _sample(mat, texture, -1380, -320)
    dyed = _op(mat, "Multiply", sample, _rgb(mat, grade, -1380, -510), -1050, -320, "RGB")
    raised = _op(mat, "Add", dyed, _rgb(mat, floor, -1070, -100), -830, -290)
    surface = _clamp(mat, raised, -615, -290)
    _output(surface, "", MP.MP_BASE_COLOR)
    _output(_scalar(mat, .19 if leaves else .15, -290, 35), "", MP.MP_SPECULAR)
    # The terrain receives diffuse skylight. Supply a restrained texture-
    # dependent bounce term for the tightly layered, self-shadowed cards.
    bounce = _op(mat, "Multiply", surface, _scalar(mat, .027 if leaves else .014, -610, 90),
                 -345, -175)
    _output(bounce, "", MP.MP_EMISSIVE_COLOR)
    flags = {}
    if leaves:
        try:
            mat.set_editor_property("opacity_mask_clip_value", .5)
        except Exception as exc:
            unreal.log_warning("Using default leaf alpha clip: " + str(exc))
        _output(sample, "A", MP.MP_OPACITY_MASK)
        _output(_scalar(mat, .78, -290, 145), "", MP.MP_ROUGHNESS)
        flags = _light_canopy(mat, surface)
    else:
        # Bright exposed ridges have slightly different sheen from crevices.
        grain = _op(mat, "Multiply", sample, _scalar(mat, .23, -1060, 280), -830, 280, "R")
        roughness = _op(mat, "Subtract", _scalar(mat, .95, -630, 210), grain, -320, 230)
        _output(roughness, "", MP.MP_ROUGHNESS)
    MEL.recompile_material(mat)
    _save(mat)
    if not _has_instanced(mat):
        raise RuntimeError("Missing instanced shader usage on " + name)
    return mat, flags


def _ground_sample(mat, tex, u, v, y, rotate=False):
    uv = _node(mat, "TextureCoordinate", -2510, y)
    uv.set_editor_property("u_tiling", u)
    uv.set_editor_property("v_tiling", v)
    if rotate:
        # A wired constant prevents the default rotator from scrolling over time.
        try:
            rot = _node(mat, "Rotator", -2250, y)
            rot.set_editor_property("speed", 1.)
            _wire(uv, "", rot, "Coordinate")
            _wire(_scalar(mat, .73, -2500, y + 130), "", rot, "Time")
            uv = rot
        except Exception:
            unreal.log_warning("Using scaled secondary grass layer without UV rotation.")
    sample = _sample(mat, tex, -1990, y)
    _wire(uv, "", sample, "UVs")
    return sample


def _ground():
    # Preserve the working terrain until the entire replacement graph is
    # wired. Add a material parameter to allow artists to tune the blend and
    # to keep repeated upgrades from piling up disconnected nodes.
    mat = LIB.load_asset(GROUND)
    if not isinstance(mat, unreal.Material):
        raise RuntimeError("Missing imported ground material")
    parameter = "TM27_GrassVariation"
    if parameter in {str(name) for name in MEL.get_scalar_parameter_names(mat)}:
        return "existing"
    folder = GROUND.rsplit("/", 1)[0]
    grass = LIB.load_asset(folder + "/TM_GrassGround")
    soil = LIB.load_asset(folder + "/TM_EarthGround")
    if not all(isinstance(tex, unreal.Texture2D) for tex in (grass, soil)):
        raise RuntimeError("Missing original V25 terrain textures")
    # Existing terrain UVs span 4 m. Mix two incommensurate repeats and an
    # independently scaled soil layer against the seeded ground vertex paint.
    fine = _ground_sample(mat, grass, 2.07, 2.07, -2150)
    wide = _ground_sample(mat, grass, .813, .891, -1770, True)
    earth = _ground_sample(mat, soil, 1.23, 1.18, -1340)
    variation = _node(mat, "ScalarParameter", -1970, -2330)
    variation.set_editor_property("default_value", .39)
    variation.set_editor_property("parameter_name", parameter)
    turf = _op(mat, "LinearInterpolate", fine, wide, -1560, -1980, "RGB", "RGB")
    _wire(variation, "", turf, "Alpha")
    paint = _node(mat, "VertexColor", -2290, -1030)
    ratio = _op(mat, "Subtract", paint, paint, -2070, -1030, "R", "G")
    dirt = _op(mat, "Multiply", ratio, _scalar(mat, 7., -2070, -855), -1820, -1040)
    bias = _op(mat, "Add", dirt, _scalar(mat, .155, -1820, -850), -1590, -1020)
    mix = _clamp(mat, bias, -1360, -1020)
    diffuse = _op(mat, "LinearInterpolate", turf, earth, -1110, -1700, "", "RGB")
    _wire(mix, "", diffuse, "Alpha")
    pigment = _op(mat, "Multiply", paint, _scalar(mat, 1.82, -1480, -705), -1160, -745)
    tint = _op(mat, "Add", pigment, _scalar(mat, .63, -1160, -560), -890, -740)
    result = _op(mat, "Multiply", diffuse, tint, -530, -1420)
    _output(result, "", MP.MP_BASE_COLOR)
    MEL.recompile_material(mat)
    _save(mat)
    return "layered"


def repair():
    trees = {name: _load(name, unreal.StaticMesh) for name in ("Oak", "Beech", "Pine")}
    subsystem = unreal.get_editor_subsystem(unreal.StaticMeshEditorSubsystem)
    materials = {}
    report = {"forest_species": len(trees), "canopies": {}}
    for name in PALETTE:
        mat, flags = _make_surface(name)
        materials[name] = mat
        if flags:
            report["canopies"][name] = flags
    for name, mesh in trees.items():
        _bind(mesh, materials[name + "Bark"], materials[name + "Leaves"], subsystem)
    try:
        report["terrain"] = _ground()
    except Exception as exc:
        report["terrain"] = "unavailable"
        unreal.log_warning("V27 terrain layering unavailable: " + str(exc))
    unreal.log("THORNMERE V27 forest and terrain: " + str(report))
    return report


if __name__ == "__main__":
    repair()
