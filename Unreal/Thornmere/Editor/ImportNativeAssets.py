"""Unreal 5.9 Python commandlet. Builds project-local .uassets, never downloads assets."""
import hashlib, json, pathlib, runpy, traceback, zipfile
import unreal

ROOT = pathlib.Path(unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir())).resolve()
SOURCE = ROOT / "Art" / "Native"
PACK = SOURCE / "ThornmereNativeAssets.zip"
SAVED = ROOT / "Saved"
MARKER = SAVED / "NativeAssets.ready"
TOOLS = unreal.AssetToolsHelpers.get_asset_tools()
LIB = unreal.EditorAssetLibrary
MEL = unreal.MaterialEditingLibrary

def setprop(obj, name, value, optional=False):
    try:
        obj.set_editor_property(name, value)
    except Exception:
        if not optional:
            raise
        unreal.log_warning("Optional importer setting not supported: " + name)

def unpack():
    if PACK.exists():
        digest = hashlib.sha256(PACK.read_bytes()).hexdigest()
        with zipfile.ZipFile(PACK) as z:
            for item in z.infolist():
                path = (SOURCE / item.filename).resolve()
                if not path.is_relative_to(SOURCE.resolve()):
                    raise RuntimeError("Unsafe archive path: " + item.filename)
            z.extractall(SOURCE)
        return digest
    return None

def load_manifest():
    entries = []
    for directory in ("Humans", "Fauna", "Buildings", "Forest"):
        sub = SOURCE / directory
        data = json.loads((sub / "manifest.json").read_text(encoding="utf-8"))
        items = data if isinstance(data, list) else data["assets"]
        entries.extend((sub, item) for item in items)
    return entries

def import_one(sub, item):
    name, folder, kind = item["asset_name"], item["destination"], item["kind"]
    path = folder + "/" + name
    source = sub / item["source"]
    if not source.is_file():
        raise RuntimeError("Missing source " + str(source))
    task = unreal.AssetImportTask()
    for prop, value in (("filename",str(source)),("destination_path",folder),
                        ("destination_name",name),("automated",True),("replace_existing",True),("save",True)):
        setprop(task,prop,value)
    if kind != "texture":
        opts = unreal.FbxImportUI()
        setprop(task,"factory",unreal.FbxFactory(),True)
        setprop(opts,"automated_import_should_detect_type",False)
        setprop(opts,"import_materials",kind != "animation" and sub.name != "Buildings" and sub.parent.name != "Visual25")
        setprop(opts,"import_textures",kind != "animation" and sub.name != "Buildings" and sub.parent.name != "Visual25")
        setprop(opts,"import_as_skeletal",kind != "static_mesh")
        setprop(opts,"import_mesh",kind != "animation")
        setprop(opts,"import_animations",kind == "animation")
        types = unreal.FBXImportType
        setprop(opts,"mesh_type_to_import",{"static_mesh":types.FBXIT_STATIC_MESH,"skeletal_mesh":types.FBXIT_SKELETAL_MESH,"animation":types.FBXIT_ANIMATION}[kind])
        if kind == "static_mesh":
            data=opts.static_mesh_import_data
            setprop(data,"combine_meshes",True)
            setprop(data,"convert_scene",True,True)
            setprop(data,"convert_scene_unit",True,True)
            setprop(data,"auto_generate_collision",True)
            setprop(data,"vertex_color_import_option",unreal.VertexColorImportOption.REPLACE,True)
        else:
            skeleton_path=item.get("skeleton")
            skeleton=LIB.load_asset(skeleton_path) if skeleton_path and LIB.does_asset_exist(skeleton_path) else None
            if kind == "animation" and skeleton is None:
                raise RuntimeError("Missing skeleton before animation "+name)
            if skeleton:
                setprop(opts,"skeleton",skeleton)
            setprop(opts,"create_physics_asset",False,True)
            if kind == "animation":
                setprop(opts.anim_sequence_import_data,"animation_length",unreal.FBXAnimationLengthImportType.FBXALIT_EXPORTED_TIME,True)
        setprop(task,"options",opts)
    TOOLS.import_asset_tasks([task])
    expected={"texture":unreal.Texture2D,"static_mesh":unreal.StaticMesh,"skeletal_mesh":unreal.SkeletalMesh,"animation":unreal.AnimSequence}[kind]
    obj=LIB.load_asset(path) if LIB.does_asset_exist(path) else None
    if not isinstance(obj,expected):
        candidates=[o for o in task.get_objects() if isinstance(o,expected)]
        if len(candidates)!=1:
            raise RuntimeError("Import did not create expected "+kind+": "+path)
        obj=candidates[0]
        if not LIB.rename_asset(obj.get_path_name(),path):
            raise RuntimeError("Could not rename imported asset to "+path)
        obj=LIB.load_asset(path)
    if kind == "skeletal_mesh":
        skeleton=obj.get_editor_property("skeleton")
        target=item.get("skeleton",folder+"/"+name+"_Skeleton")
        if skeleton and not LIB.does_asset_exist(target):
            if not LIB.rename_asset(skeleton.get_path_name(),target):
                raise RuntimeError("Cannot name skeleton "+target)
        if not skeleton:
            raise RuntimeError("Skeletal mesh has no skeleton "+name)
    if kind == "static_mesh" and item.get("lods"):
        try:
            subsystem=unreal.get_editor_subsystem(unreal.StaticMeshEditorSubsystem)
            for lod, filename in enumerate(item["lods"],1):
                result=subsystem.import_lod(obj,lod,str(sub/filename))
                if result < 0:
                    unreal.log_warning("Could not import LOD "+filename)
        except Exception as exc:
            unreal.log_warning("Authored LOD import unavailable: "+str(exc))
    LIB.save_loaded_asset(obj,False)
    unreal.log("THORNMERE IMPORTED "+path)
    return path

def make_material(name, color, roughness, vertex=False, metallic=0.0, coat=False):
    folder="/Game/Native/Materials"
    path=folder+"/"+name
    mat=LIB.load_asset(path) if LIB.does_asset_exist(path) else TOOLS.create_asset(name,folder,unreal.Material,unreal.MaterialFactoryNew())
    if not mat:
        raise RuntimeError("Missing material "+name)
    MEL.delete_all_material_expressions(mat)
    if coat:
        node=MEL.create_material_expression(mat,unreal.MaterialExpressionVectorParameter,-350,0)
        setprop(node,"parameter_name","Color")
        setprop(node,"default_value",unreal.LinearColor(*color,1.0))
        setprop(mat,"used_with_skeletal_mesh",True,True)
    elif vertex:
        node=MEL.create_material_expression(mat,unreal.MaterialExpressionVertexColor,-350,0)
    else:
        node=MEL.create_material_expression(mat,unreal.MaterialExpressionConstant3Vector,-350,0)
        setprop(node,"constant",unreal.LinearColor(*color,1.0))
    MEL.connect_material_property(node,"",unreal.MaterialProperty.MP_BASE_COLOR)
    for value, prop in [(roughness,unreal.MaterialProperty.MP_ROUGHNESS),(metallic,unreal.MaterialProperty.MP_METALLIC)]:
        node=MEL.create_material_expression(mat,unreal.MaterialExpressionConstant,-350,150+int(value*200))
        setprop(node,"r",value)
        MEL.connect_material_property(node,"",prop)
    MEL.recompile_material(mat)
    LIB.save_loaded_asset(mat,False)

def main():
    SAVED.mkdir(exist_ok=True)
    if MARKER.exists():
        MARKER.unlink()
    try:
        unreal.SystemLibrary.execute_console_command(None,"Interchange.FeatureFlags.Import.FBX 0")
    except Exception:
        pass
    digest=unpack()
    entries=load_manifest()
    # Verify complete pack before changing Content.
    for sub,item in entries:
        if not (sub/item["source"]).is_file():
            raise RuntimeError("Asset source missing: "+str(sub/item["source"]))
    for sub,item in entries:
        import_one(sub,item)
    make_material("M_ThornmereFaunaCoat",(.35,.24,.14),.84,coat=True)
    runpy.run_path(str(SOURCE/"Buildings"/"BuildBuildingMaterials.py"),run_name="__main__")
    make_material("M_ThornmereTerrain",(.21,.25,.11),.89,True)
    make_material("M_ThornmereWater",(.043,.105,.09),.18,False,.14)
    if (SOURCE/"Forest"/"BuildForestMaterials.py").exists():
        try:
            runpy.run_path(str(SOURCE/"Forest"/"BuildForestMaterials.py"),run_name="__main__")
        except Exception:
            unreal.log_warning("Forest material enhancement failed; FBX materials remain usable.\n"+traceback.format_exc())
    LIB.save_directory("/Game/Native",False,True)
    MARKER.write_text(json.dumps({"pack_sha256":digest,"asset_count":len(entries)}),encoding="utf-8")
    unreal.log("THORNMERE NATIVE ASSET IMPORT COMPLETE: "+str(len(entries)))

if __name__=="__main__":
    try:
        main()
    except Exception:
        unreal.log_error(traceback.format_exc())
        raise
