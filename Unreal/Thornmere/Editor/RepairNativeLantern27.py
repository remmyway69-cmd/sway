"""Create a reusable painted copper lantern. Only vertex alpha marks lit glass."""
from pathlib import Path

import unreal

from RepairNativeForest26 import LIB, MEL, MP, _node, _output, _save, _scalar
from RepairNativeMeadow26 import _op

BASE = "/Game/Native/Lighting27"
ART = Path(__file__).resolve().parents[1] / "Art/Native/Visual27/Lantern/HearthLantern.fbx"


def repair():
    if not ART.is_file():
        raise FileNotFoundError(ART)
    if not LIB.does_directory_exist(BASE):
        LIB.make_directory(BASE)
    tools = unreal.AssetToolsHelpers.get_asset_tools()
    path = BASE + "/HearthLantern"
    if not LIB.does_asset_exist(path):
        task = unreal.AssetImportTask()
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
        for key, value in (("filename", str(ART)), ("destination_path", BASE),
                           ("destination_name", "HearthLantern"), ("automated", True),
                           ("save", True), ("factory", unreal.FbxFactory()), ("options", options)):
            task.set_editor_property(key, value)
        tools.import_asset_tasks([task])
    mesh = LIB.load_asset(path)
    if not isinstance(mesh, unreal.StaticMesh) or len(mesh.get_editor_property("static_materials")) != 1:
        raise RuntimeError("Lantern mesh has an unexpected material layout")
    name = "M_HearthLantern"
    mat_path = BASE + "/" + name
    mat = LIB.load_asset(mat_path) if LIB.does_asset_exist(mat_path) else tools.create_asset(
        name, BASE, unreal.Material, unreal.MaterialFactoryNew())
    if not isinstance(mat, unreal.Material):
        raise RuntimeError("Lantern shader could not be created")
    MEL.delete_all_material_expressions(mat)
    tint = _node(mat, "VertexColor", -1000, -70)
    _output(tint, "", MP.MP_BASE_COLOR)
    _output(_scalar(mat, .59, -290, -50), "", MP.MP_ROUGHNESS)
    level = _node(mat, "ScalarParameter", -1000, 240)
    level.set_editor_property("parameter_name", "Firelight")
    level.set_editor_property("default_value", 0.)
    mask = _op(mat, "Multiply", level, tint, -660, 240, "A")
    glow = _op(mat, "Multiply", mask, tint, -340, 260)
    _output(glow, "", MP.MP_EMISSIVE_COLOR)
    MEL.recompile_material(mat)
    _save(mat)
    mesh.set_material(0, mat)
    _save(mesh)
    return {"mesh": path, "material": mat_path}


if __name__ == "__main__":
    repair()
