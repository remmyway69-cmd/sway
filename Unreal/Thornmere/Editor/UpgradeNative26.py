"""Apply the V26 upgrade to an already imported project in a rendered UE editor.

The launcher can start the game after either report. A partial report is kept
separate from the success marker so a later invocation can retry the upgrade.
"""
import importlib
import json
from pathlib import Path
import sys
import traceback

import unreal

EDITOR = Path(__file__).resolve().parent
sys.path.insert(0, str(EDITOR))
ROOT = Path(unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir())).resolve()
SAVED = ROOT / "Saved"
READY = SAVED / "Visual26.ready"
PARTIAL = SAVED / "Visual26.partial"
MATERIALS = "/Game/Native/Materials"
MODULES = ("Architecture", "Audio", "People", "Forest", "Motion", "Meadow")
PLANS = {"M_PlanReady": (.040, .75, .22), "M_PlanBlocked": (.95, .043, .025)}
LIB = unreal.EditorAssetLibrary
MEL = unreal.MaterialEditingLibrary


def _preview(name, rgb):
    """Make one independently reusable building preview for the strategy camera."""
    path = MATERIALS + "/" + name
    if LIB.does_asset_exist(path):
        mat = LIB.load_asset(path)
    else:
        tools = unreal.AssetToolsHelpers.get_asset_tools()
        mat = tools.create_asset(name, MATERIALS, unreal.Material, unreal.MaterialFactoryNew())
    if not isinstance(mat, unreal.Material):
        raise RuntimeError("Could not create placement material " + path)
    MEL.delete_all_material_expressions(mat)
    mat.set_editor_property("blend_mode", unreal.BlendMode.BLEND_TRANSLUCENT)
    mat.set_editor_property("two_sided", True)
    try:
        mat.set_editor_property("shading_model", unreal.MaterialShadingModel.MSM_UNLIT)
    except Exception as exc:
        # Emissive is also supported in a default-lit translucent material.
        unreal.log_warning("Placement preview uses the default shading model: " + str(exc))

    color = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant3Vector, -480, -90)
    strength = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant, -480, 140)
    if color is None or strength is None:
        raise RuntimeError("Cannot create preview nodes for " + name)
    color.set_editor_property("constant", unreal.LinearColor(*rgb, 1.0))
    strength.set_editor_property("r", .32)
    for node, prop in ((color, unreal.MaterialProperty.MP_EMISSIVE_COLOR),
                       (strength, unreal.MaterialProperty.MP_OPACITY)):
        if not MEL.connect_material_property(node, "", prop):
            raise RuntimeError(f"Cannot connect {name} to {prop}")
    MEL.recompile_material(mat)
    if not LIB.save_loaded_asset(mat, False):
        raise RuntimeError("Cannot save " + path)
    return path


def _repair(name):
    # Import each module inside its own error boundary. Importing the motion
    # helper exposes the FBX utilities without invoking the original bulk import.
    module = importlib.import_module("RepairNative" + name + "26")
    result = module.repair()
    # Audio catches per-clip exceptions internally. Motion supports a fallback
    # to older clips. Neither should be mistaken for a fully imported V26 pack.
    if name == "Audio":
        if result < 16:
            raise RuntimeError(f"Only {result} of 16 V26 sounds were imported")
    elif name == "People" and result.get("surface_maps",0) != 4:
        raise RuntimeError("Base materials applied, some character detail textures failed.")
    elif name == "Motion":
        missing = [clip for clip in ("Walk", "Run", "Attack", "Work", "Harvest", "Bow")
                   if not LIB.does_asset_exist("/Game/Native/Humans/Human_" + clip + "26")]
        if missing:
            raise RuntimeError("Missing V26 clips: " + ", ".join(missing))
        result = {"clips": 6}
    elif name == "Meadow":
        if any(result.get(key, 0) < 2 for key in ("MeadowGrass", "MeadowFlowers")):
            raise RuntimeError("Meadow upgrade requires both grass and flower LODs")
    return result


def main():
    SAVED.mkdir(parents=True, exist_ok=True)
    for old in (READY, PARTIAL):
        if old.exists():
            old.unlink()
    report = {"build": 26, "completed": {}, "failed": {}}
    steps = [(name, _repair, (name,)) for name in MODULES]
    steps.extend((name, _preview, (name, color)) for name, color in PLANS.items())
    for index, (name, action, arguments) in enumerate(steps, 1):
        unreal.log(f"THORNMERE V26 [{index}/{len(steps)}] {name}")
        try:
            report["completed"][name] = action(*arguments)
        except Exception as exc:
            report["failed"][name] = f"{type(exc).__name__}: {exc}"
            unreal.log_warning(f"THORNMERE V26 {name} failed. Continuing.\n{traceback.format_exc()}")
    report["status"] = "partial" if report["failed"] else "ready"
    marker = PARTIAL if report["failed"] else READY
    temporary = marker.with_suffix(".tmp")
    temporary.write_text(json.dumps(report, indent=2, default=str), encoding="utf-8")
    temporary.replace(marker)
    if report["failed"]:
        unreal.log_warning("THORNMERE V26 PARTIAL: " + ", ".join(report["failed"]) +
                           ". See Saved/Visual26.partial.")
    else:
        unreal.log("THORNMERE V26 UPGRADE COMPLETE")
    return report


if __name__ == "__main__":
    main()
