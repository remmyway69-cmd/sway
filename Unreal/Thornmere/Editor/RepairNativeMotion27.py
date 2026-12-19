"""Install a separate armed idle for the original shared Thornmere skeleton."""
import unreal
import ImportNativeAssets as base

def repair():
    source = base.SOURCE / "Visual27" / "Motion"
    folder = "/Game/Native/Humans"
    name = "Human_ArmedIdle27"
    skeleton = folder + "/Human_Villager_Skeleton"
    if not (source / (name + ".fbx")).is_file():
        unreal.log_warning("Armed idle FBX absent. Keeping previous idle.")
        return
    try:
        unreal.SystemLibrary.execute_console_command(None, "Interchange.FeatureFlags.Import.FBX 0")
    except Exception as exc:
        unreal.log_warning("Using current FBX importer: " + str(exc))
    path = base.import_one(source, dict(source=name+".fbx", destination=folder,
        asset_name=name, kind="animation", skeleton=skeleton))
    obj = base.LIB.load_asset(path)
    if not isinstance(obj, unreal.AnimSequence) or obj.get_editor_property("skeleton") != base.LIB.load_asset(skeleton):
        raise RuntimeError("Missing or incompatible animation: " + path)
    unreal.log("THORNMERE V27 loaded armed idle for the lord and guards.")
