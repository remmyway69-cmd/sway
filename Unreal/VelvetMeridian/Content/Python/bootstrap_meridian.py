"""Create the local playable map and material without external asset downloads."""
import unreal

assets = unreal.EditorAssetLibrary
assets.make_directory("/Game/Meridian")
assets.make_directory("/Game/Maps")
material_path = "/Game/Meridian/M_Lounge"
if not assets.does_asset_exist(material_path):
    tool = unreal.AssetToolsHelpers.get_asset_tools()
    mat = tool.create_asset("M_Lounge", "/Game/Meridian", unreal.Material, unreal.MaterialFactoryNew())
    if not mat:
        raise RuntimeError("Could not create lounge material")
    lib = unreal.MaterialEditingLibrary
    tint = lib.create_material_expression(mat, unreal.MaterialExpressionVectorParameter, -350, 0)
    tint.set_editor_property("parameter_name", "Tint")
    tint.set_editor_property("default_value", unreal.LinearColor(0.14, 0.25, 0.24, 1))
    lib.connect_material_property(tint, "", unreal.MaterialProperty.MP_BASE_COLOR)
    roughness = lib.create_material_expression(mat, unreal.MaterialExpressionConstant, -350, 160)
    roughness.set_editor_property("r", 0.47)
    lib.connect_material_property(roughness, "", unreal.MaterialProperty.MP_ROUGHNESS)
    lib.recompile_material(mat)
    assets.save_loaded_asset(mat)
if not assets.does_asset_exist("/Game/Maps/Meridian"):
    levels = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    if not levels.new_level("/Game/Maps/Meridian"):
        raise RuntimeError("Could not create Meridian map")
    actors = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    actors.spawn_actor_from_class(unreal.PlayerStart, unreal.Vector(0, -800, 200))
    if not levels.save_current_level():
        raise RuntimeError("Could not save Meridian map")
unreal.log("VELVET MERIDIAN: map and material ready.")
