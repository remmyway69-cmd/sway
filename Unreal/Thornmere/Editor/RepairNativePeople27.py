"""Install V27 character meshes alongside the original playable V24–26 set.

The existing Human_Villager_Skeleton and clips remain the only animation
dependencies. This importer does not unpack the old optional source archive.
"""
import importlib.util
import json
from pathlib import Path

import unreal

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "Art/Native/Visual27/People"
DEST = "/Game/Native/Humans27"
MATERIALS = "/Game/Native/Materials/Equipment27"
SKELETON = "/Game/Native/Humans/Human_Villager_Skeleton"
LIB = unreal.EditorAssetLibrary


def _shader_helpers():
    # Give the existing, tested V26 shader builder an isolated output folder.
    # Keep the original instances and the regular V26 import module unchanged.
    script = ROOT / "Editor/RepairNativePeople26.py"
    spec = importlib.util.spec_from_file_location("tm27_surface", script)
    helper = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(helper)
    helper.FOLDER = MATERIALS
    return helper


def _materials(helper, surfaces):
    previous = "/Game/Native/Materials/Equipment26"
    maps = {}
    for kind in ("Weave", "Hammer", "Leather", "Fur"):
        path = previous + "/T26_" + kind
        if LIB.does_asset_exist(path):
            texture = LIB.load_asset(path)
            if isinstance(texture, unreal.Texture2D):
                maps[kind] = texture

    def build(textures):
        parent = helper._parent(MATERIALS + "/M27_Character", True, textures)
        return {label: helper._instance(parent, label, values, textures)
                for label, values in surfaces.items()}

    try:
        if len(maps) != 4:
            maps = helper._textures()
        return build(maps), len(maps)
    except Exception as exc:
        unreal.log_warning("V27 using plain character surfaces: " + str(exc))
        return build({}), 0


def _import(name, skeleton):
    options = unreal.FbxImportUI()
    for key, value in (
        ("automated_import_should_detect_type", False),
        ("mesh_type_to_import", unreal.FBXImportType.FBXIT_SKELETAL_MESH),
        ("import_as_skeletal", True), ("import_mesh", True),
        ("import_materials", False), ("import_textures", False),
        ("import_animations", False), ("create_physics_asset", False),
        ("skeleton", skeleton),
    ):
        options.set_editor_property(key, value)
    task = unreal.AssetImportTask()
    # Do not auto-save an unbound asset before the slot and rig checks.
    for key, value in (
        ("filename", str(SOURCE / (name + ".fbx"))),
        ("destination_path", DEST), ("destination_name", name),
        ("factory", unreal.FbxFactory()), ("options", options),
        ("automated", True), ("replace_existing", True), ("save", False),
    ):
        task.set_editor_property(key, value)
    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    candidates = [obj for obj in task.get_objects() if isinstance(obj, unreal.SkeletalMesh)]
    if len(candidates) != 1:
        raise RuntimeError("Expected one imported skeletal mesh for " + name)
    mesh = candidates[0]
    if mesh.get_editor_property("skeleton") != skeleton:
        raise RuntimeError("Wrong skeleton on " + name)
    return mesh


def repair():
    manifest = json.loads((SOURCE / "People27.json").read_text(encoding="utf-8"))
    expected = {"Human_" + role + suffix for role in ("Villager", "Lord", "Archer", "Guard")
                for suffix in ("", "_B")}
    if set(manifest["meshes"]) != expected:
        raise RuntimeError("V27 character manifest is incomplete")
    for name in expected:
        if not (SOURCE / (name + ".fbx")).is_file():
            raise RuntimeError("Missing V27 mesh " + name)
    skeleton = LIB.load_asset(SKELETON) if LIB.does_asset_exist(SKELETON) else None
    if not isinstance(skeleton, unreal.Skeleton):
        raise RuntimeError("Original Thornmere skeleton missing: " + SKELETON)
    try:
        unreal.SystemLibrary.execute_console_command(None, "Interchange.FeatureFlags.Import.FBX 0")
    except Exception as exc:
        unreal.log_warning("Using current FBX importer: " + str(exc))
    helper = _shader_helpers()
    materials, map_count = _materials(helper, manifest["surfaces"])
    count = 0
    for name, layout in manifest["meshes"].items():
        path = DEST + "/" + name
        mesh = _import(name, skeleton)
        slots = list(mesh.get_editor_property("materials"))
        labels = helper._bindings(path, slots, layout)
        for slot, label in zip(slots, labels):
            slot.set_editor_property("material_slot_name", label)
            slot.set_editor_property("material_interface", materials[label])
        mesh.set_editor_property("materials", slots)
        if [s.get_editor_property("material_interface") for s in mesh.get_editor_property("materials")] != [
                materials[label] for label in labels]:
            raise RuntimeError("V27 material assignment failed on " + name)
        if mesh.get_path_name().split(".")[0] != path:
            if not LIB.rename_asset(mesh.get_path_name(), path):
                raise RuntimeError("Could not name V27 character " + name)
            mesh = LIB.load_asset(path)
        helper._save(mesh)
        count += len(slots)
        unreal.log(f"THORNMERE V27 {name}: shared skeleton and {len(slots)} materials")
    return {"meshes": len(expected), "slots": count, "instances": len(materials), "surface_maps": map_count}
