"""Import original colored grass and wildflower tufts with one shared HISM shader."""
from pathlib import Path
import sys
import unreal

sys.path.insert(0, str(Path(__file__).resolve().parent))
from RepairNativeForest26 import _instanced, _node, _output, _save, _scalar

SOURCE = Path(__file__).resolve().parents[1] / "Art/Native/Visual26/Meadow"
DEST = "/Game/Native/Meadow26"
LIB = unreal.EditorAssetLibrary
MEL = unreal.MaterialEditingLibrary
MP = unreal.MaterialProperty
TOOLS = unreal.AssetToolsHelpers.get_asset_tools()


def _wire(source, target, pin, out=""):
    if not MEL.connect_material_expressions(source, out, target, pin):
        raise RuntimeError(f"Cannot connect meadow shader pin {pin}")


def _op(mat, kind, a, b, x, y, b_pin=""):
    node = _node(mat, kind, x, y)
    _wire(a, node, "A")
    _wire(b, node, "B", b_pin)
    return node


def _material():
    name = "M26_Meadow"
    path = DEST + "/" + name
    mat = (LIB.load_asset(path) if LIB.does_asset_exist(path)
           else TOOLS.create_asset(name, DEST, unreal.Material, unreal.MaterialFactoryNew()))
    if not mat:
        raise RuntimeError("Cannot create " + path)
    MEL.delete_all_material_expressions(mat)
    mat.set_editor_property("two_sided", True)
    mat.set_editor_property("blend_mode", unreal.BlendMode.BLEND_OPAQUE)
    _instanced(mat)
    tint = _node(mat, "VertexColor", -500, -130)
    _output(tint, "", MP.MP_BASE_COLOR)
    _output(_scalar(mat, .91, -350, 30), "", MP.MP_ROUGHNESS)
    _output(_scalar(mat, .11, -350, 150), "", MP.MP_SPECULAR)
    # Geometry is entirely opaque. Vertex alpha stores root-to-tip bend
    # weights. Evaluate the small phase-shifted breeze on the GPU.
    try:
        time = _node(mat, "Time", -1410, 330)
        speed = _op(mat, "Multiply", time, _scalar(mat, .39, -1410, 490), -1170, 330)
        phase = _node(mat, "PerInstanceRandom", -1170, 550)
        wave = _op(mat, "Add", speed, phase, -970, 350)
        sine = _node(mat, "Sine", -810, 350)
        _wire(wave, sine, "")
        flex = _op(mat, "Multiply", sine, tint, -590, 350, "A")
        direction = _node(mat, "Constant3Vector", -590, 540)
        direction.set_editor_property("constant", unreal.LinearColor(2.1, .75, .0, 1.))
        bend = _op(mat, "Multiply", flex, direction, -330, 410)
        _output(bend, "", MP.MP_WORLD_POSITION_OFFSET)
    except Exception as exc:
        unreal.log_warning("Meadow wind disabled: " + str(exc))
    MEL.recompile_material(mat)
    _save(mat)
    return mat


def _import(name, mat, subsystem):
    path = DEST + "/" + name
    if not LIB.does_asset_exist(path):
        options = unreal.FbxImportUI()
        for key, value in (("automated_import_should_detect_type", False),
                           ("import_as_skeletal", False), ("import_mesh", True),
                           ("mesh_type_to_import", unreal.FBXImportType.FBXIT_STATIC_MESH),
                           ("import_materials", False), ("import_textures", False),
                           ("import_animations", False)):
            options.set_editor_property(key, value)
        data = options.static_mesh_import_data
        data.set_editor_property("combine_meshes", True)
        data.set_editor_property("vertex_color_import_option", unreal.VertexColorImportOption.REPLACE)
        data.set_editor_property("auto_generate_collision", False)
        data.set_editor_property("generate_lightmap_u_vs", False)
        task = unreal.AssetImportTask()
        for key, value in (("filename", str(SOURCE / (name + ".fbx"))),
                           ("destination_path", DEST), ("destination_name", name),
                           ("automated", True), ("save", True), ("factory", unreal.FbxFactory()),
                           ("options", options)):
            task.set_editor_property(key, value)
        TOOLS.import_asset_tasks([task])
    mesh = LIB.load_asset(path)
    if not isinstance(mesh, unreal.StaticMesh):
        raise RuntimeError("Meadow FBX import failed: " + path)
    if mesh.get_num_lods() < 2:
        result = subsystem.import_lod(mesh, 1, str(SOURCE / (name + "_LOD1.fbx")))
        if result < 0:
            raise RuntimeError("Meadow LOD import failed: " + path)
    try:
        if not subsystem.set_lod_screen_sizes(mesh, [1., .067]):
            unreal.log_warning("Using automatic meadow LOD distances for " + name)
    except Exception as exc:
        unreal.log_warning("Using automatic meadow LOD distances: " + str(exc))
    slots = mesh.get_editor_property("static_materials")
    if not len(slots):
        raise RuntimeError("Missing meadow material slots: " + path)
    for index in range(len(slots)):
        mesh.set_material(index, mat)
    _save(mesh)
    unreal.log(f"THORNMERE meadow {name}: {mesh.get_num_lods()} LODs")
    return mesh.get_num_lods()


def repair():
    for species in ("MeadowGrass", "MeadowFlowers"):
        for suffix in (".fbx", "_LOD1.fbx"):
            source = SOURCE / (species + suffix)
            if not source.is_file():
                raise RuntimeError("Missing meadow source " + str(source))
    if not LIB.does_directory_exist(DEST):
        LIB.make_directory(DEST)
    try:
        unreal.SystemLibrary.execute_console_command(None, "Interchange.FeatureFlags.Import.FBX 0")
    except Exception:
        pass
    mat = _material()
    subsystem = unreal.get_editor_subsystem(unreal.StaticMeshEditorSubsystem)
    return {name: _import(name, mat, subsystem) for name in ("MeadowGrass", "MeadowFlowers")}


if __name__ == "__main__":
    repair()
