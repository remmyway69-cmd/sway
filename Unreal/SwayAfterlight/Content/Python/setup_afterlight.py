"""Run inside Unreal Editor 5.4 with Python Editor Script Plugin enabled."""
import unreal
from pathlib import Path
project=Path(unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir()))
assets=project/'Art'/'FBX'
folder='/Game/Afterlight/Meshes'
unreal.EditorAssetLibrary.make_directory(folder)
tasks=[]
for model in sorted(assets.glob('*.fbx')):
    ui=unreal.FbxImportUI()
    ui.set_editor_property('import_mesh',True)
    ui.set_editor_property('import_as_skeletal',False)
    ui.set_editor_property('import_materials',True)
    ui.set_editor_property('import_textures',False)
    ui.set_editor_property('mesh_type_to_import',unreal.FBXImportType.FBXIT_STATIC_MESH)
    options=ui.get_editor_property('static_mesh_import_data')
    options.set_editor_property('combine_meshes',True)
    options.set_editor_property('auto_generate_collision',True)
    t=unreal.AssetImportTask()
    t.set_editor_property('filename',str(model))
    t.set_editor_property('destination_path',folder)
    t.set_editor_property('destination_name',model.stem)
    t.set_editor_property('automated',True)
    t.set_editor_property('replace_existing',True)
    t.set_editor_property('save',True)
    t.set_editor_property('options',ui)
    tasks.append(t)
if len(tasks)!=8: raise RuntimeError('Expected eight FBX files in Art/FBX')
tools=unreal.AssetToolsHelpers.get_asset_tools()
tools.import_asset_tasks(tasks)
missing=[m.stem for m in assets.glob('*.fbx') if not unreal.EditorAssetLibrary.does_asset_exist(folder+'/'+m.stem)]
if missing: raise RuntimeError('Import failed: '+', '.join(missing))
# Flat, tweakable world-color master material for road and terrain.
mat_path='/Game/Afterlight/M_World'
m=unreal.EditorAssetLibrary.load_asset(mat_path)
if not m:
    m=tools.create_asset('M_World','/Game/Afterlight',unreal.Material,unreal.MaterialFactoryNew())
    lib=unreal.MaterialEditingLibrary
    node=lib.create_material_expression(m,unreal.MaterialExpressionVectorParameter,-300,0)
    node.set_editor_property('parameter_name','Tint')
    node.set_editor_property('default_value',unreal.LinearColor(.18,.30,.15,1))
    lib.connect_material_property(node,'',unreal.MaterialProperty.MP_BASE_COLOR)
    lib.recompile_material(m)
    unreal.EditorAssetLibrary.save_loaded_asset(m)
map_path='/Game/Maps/Afterlight'
if unreal.EditorAssetLibrary.does_asset_exist(map_path):
    unreal.EditorLevelLibrary.load_level(map_path)
else:
    unreal.EditorAssetLibrary.make_directory('/Game/Maps')
    if not unreal.EditorLevelLibrary.new_level(map_path):
        raise RuntimeError('Could not create starter map')
    actor_subsystem=unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    actor_subsystem.spawn_actor_from_class(unreal.PlayerStart,unreal.Vector(0,800,140))
    actor_subsystem.spawn_actor_from_class(unreal.SkyAtmosphere,unreal.Vector(0,0,0))
    unreal.EditorLevelLibrary.save_current_level()
unreal.EditorAssetLibrary.save_directory('/Game/Afterlight')
unreal.log('AFTERLIGHT READY: open /Game/Maps/Afterlight and click Play.')
