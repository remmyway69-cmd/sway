"""Install the locomotion and action clips alongside the original V24 animations."""
import unreal
import ImportNativeAssets as base


def repair():
    source = base.SOURCE / "Visual26" / "Motion"
    folder = "/Game/Native/Humans"
    skeleton = folder + "/Human_Villager_Skeleton"
    if not base.LIB.does_asset_exist(skeleton):
        raise RuntimeError("Original Thornmere human skeleton missing: " + skeleton)
    try:
        unreal.SystemLibrary.execute_console_command(None, "Interchange.FeatureFlags.Import.FBX 0")
    except Exception as exc:
        unreal.log_warning("Using the current FBX importer: " + str(exc))
    for name in ("Human_Walk26", "Human_Run26", "Human_Attack26",
                 "Human_Work26", "Human_Harvest26", "Human_Bow26"):
        if not (source / (name + ".fbx")).is_file():
            unreal.log_warning("Using previous clip for missing " + name)
            continue
        path = base.import_one(source, dict(
            source=name + ".fbx", destination=folder, asset_name=name,
            kind="animation", skeleton=skeleton))
        clip = base.LIB.load_asset(path)
        if not isinstance(clip, unreal.AnimSequence):
            raise RuntimeError("Failed to load " + path)
        if clip.get_editor_property("skeleton") != base.LIB.load_asset(skeleton):
            raise RuntimeError("Unexpected skeleton for " + path)
    unreal.log("THORNMERE V26: checked locomotion, combat and work clips.")
