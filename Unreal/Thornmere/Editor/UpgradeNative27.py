"""Update native V26 projects. The launcher retries incomplete passes."""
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
READY, PARTIAL = (SAVED / ("Visual27." + suffix) for suffix in ("ready", "partial"))
MODULES = ("Architecture", "People", "Motion", "Forest", "Lantern", "Physics", "Rig")


def main():
    SAVED.mkdir(parents=True, exist_ok=True)
    for old in (READY, PARTIAL):
        if old.exists():
            old.unlink()
    report = {"build": 27, "completed": {}, "failed": {}}
    for index, name in enumerate(MODULES, 1):
        unreal.log(f"THORNMERE V27 [{index}/{len(MODULES)}] {name}")
        try:
            module = importlib.import_module("RepairNative" + name + "27")
            result = module.repair()
            if name == "Motion" and not unreal.EditorAssetLibrary.does_asset_exist("/Game/Native/Humans/Human_ArmedIdle27"):
                raise RuntimeError("Missing armed idle animation")
            if name == "People":
                if result.get("surface_maps", 0) != 4:
                    raise RuntimeError("Character surfaces incomplete")
                for role in ("Lord", "Villager", "Guard", "Archer"):
                    for suffix in ("", "_B"):
                        path = "/Game/Native/Humans27/Human_" + role + suffix
                        if not unreal.EditorAssetLibrary.does_asset_exist(path):
                            raise RuntimeError("Missing model " + path)
            report["completed"][name] = result
        except Exception as exc:
            report["failed"][name] = f"{type(exc).__name__}: {exc}"
            unreal.log_warning(f"THORNMERE V27 {name} failed. Continuing.\n{traceback.format_exc()}")
    report["status"] = "partial" if report["failed"] else "ready"
    marker = PARTIAL if report["failed"] else READY
    temporary = marker.with_suffix(".tmp")
    temporary.write_text(json.dumps(report, indent=2, default=str), encoding="utf-8")
    temporary.replace(marker)
    if report["failed"]:
        unreal.log_warning("THORNMERE V27 PARTIAL: " + ", ".join(report["failed"]) +
                           ". See Saved/Visual27.partial.")
    else:
        unreal.log("THORNMERE V27 UPGRADE COMPLETE")
    return report


if __name__ == "__main__":
    main()
