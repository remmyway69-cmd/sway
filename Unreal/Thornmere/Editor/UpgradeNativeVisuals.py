"""Runs in the fully initialized Unreal 5.9 Editor with rendering enabled.
Upgrade the already-imported V24 game without rebuilding the other FBXs.
"""
from pathlib import Path
import sys, json, unreal, traceback
sys.path.insert(0, str(Path(__file__).resolve().parent))
import ImportNativeAssets as base
SOURCE=base.SOURCE/"Visual25"
MARKER=base.SAVED/"Visual25.ready"
LIB=base.LIB
MEL=base.MEL
TOOLS=base.TOOLS
FOREST="/Game/Native/ForestV25"
GROUND="/Game/Native/Materials"

def get(path):
    return LIB.load_asset(path) if LIB.does_asset_exist(path) else None

def mat(folder,name):
    material=get(folder+"/"+name) or TOOLS.create_asset(name,folder,unreal.Material,unreal.MaterialFactoryNew())
    if not material: raise RuntimeError("Could not create "+name)
    MEL.delete_all_material_expressions(material)
    return material

def node(m,kind,x=0,y=0):
    obj=MEL.create_material_expression(m,getattr(unreal,"MaterialExpression"+kind),x,y)
    if not obj: raise RuntimeError("Cannot create shader node "+kind)
    return obj
def constant(m,v,x=-400,y=120):
    n=node(m,"Constant",x,y); n.set_editor_property("r",v); return n
def texture(m,path,x=-750,y=0):
    tex=get(path)
    if not isinstance(tex,unreal.Texture2D): raise RuntimeError("Texture missing "+path)
    n=node(m,"TextureSample",x,y)
    n.set_editor_property("texture",tex)
    return n
def connect(a,out,b,pin):
    if not MEL.connect_material_expressions(a,out,b,pin):
        raise RuntimeError("Shader connection failed: "+str(pin))
def prop(a,out,p):
    if not MEL.connect_material_property(a,out,p):
        raise RuntimeError("Material output failed: "+str(p))
def op(m,kind,a,b,out_a="",out_b="",x=-240,y=0):
    n=node(m,kind,x,y)
    connect(a,out_a,n,"A");connect(b,out_b,n,"B")
    return n
def finish(m):
    MEL.recompile_material(m)
    if not LIB.save_loaded_asset(m,False): raise RuntimeError("Material save failed "+m.get_name())
    return m

def forest_material(name,tex,leaf):
    m=mat(FOREST,name)
    m.set_editor_property("two_sided",leaf)
    if leaf:
        m.set_editor_property("blend_mode",unreal.BlendMode.BLEND_MASKED)
    texnode=texture(m,FOREST+"/"+tex)
    prop(texnode,"RGB",unreal.MaterialProperty.MP_BASE_COLOR)
    prop(constant(m,.88 if not leaf else .75),"",unreal.MaterialProperty.MP_ROUGHNESS)
    if leaf:
        prop(texnode,"A",unreal.MaterialProperty.MP_OPACITY_MASK)
        # Keep the shader inexpensive and reliably compatible with masked
        # instanced foliage across graphics presets.
        try: m.set_editor_property("opacity_mask_clip_value",.36)
        except Exception: pass
        try:
            m.set_editor_property("shading_model",unreal.MaterialShadingModel.MSM_TWO_SIDED_FOLIAGE)
            prop(texnode,"RGB",unreal.MaterialProperty.MP_SUBSURFACE_COLOR)
        except Exception as exc:
            unreal.log_warning("Using default lit leaves: "+str(exc))
    return finish(m)

def terrain_material():
    # The terrain already supplies continuous centimetre-aligned UVs and
    # interpolated colors. Use warm soil versus green grass vertex ratios
    # to vary the two high-frequency original textures.
    m=mat(GROUND,"M_ThornmereTerrain")
    m.set_editor_property("blend_mode",unreal.BlendMode.BLEND_OPAQUE)
    grass=texture(m,GROUND+"/TM_GrassGround",-950,-400)
    prop(grass,"RGB",unreal.MaterialProperty.MP_BASE_COLOR)
    try:
        soil=texture(m,GROUND+"/TM_EarthGround",-950,-50)
        uv=node(m,"TextureCoordinate",-1200,-260)
        uv.set_editor_property("u_tiling",2.0); uv.set_editor_property("v_tiling",2.0)
        connect(uv,"",grass,"UVs"); connect(uv,"",soil,"UVs")
        vc=node(m,"VertexColor",-950,300)
        diff=op(m,"Subtract",vc,vc,"R","G",-680,320)
        scaled=op(m,"Multiply",diff,constant(m,7.,-900,500),x=-520,y=320)
        bias=op(m,"Add",scaled,constant(m,.12,-800,640),x=-350,y=320)
        mask=node(m,"Saturate",-180,320); connect(bias,"",mask,"")
        blend=node(m,"LinearInterpolate",50,0)
        connect(grass,"RGB",blend,"A");connect(soil,"RGB",blend,"B");connect(mask,"",blend,"Alpha")
        prop(blend,"",unreal.MaterialProperty.MP_BASE_COLOR)
    except Exception as exc:
        unreal.log_warning("Using single grass ground texture: "+str(exc))
        prop(grass,"RGB",unreal.MaterialProperty.MP_BASE_COLOR)
    prop(constant(m,.87),"",unreal.MaterialProperty.MP_ROUGHNESS)
    finish(m)

def main():
    base.SAVED.mkdir(exist_ok=True)
    if MARKER.exists(): MARKER.unlink()
    if not LIB.does_asset_exist("/Game/Native/Humans/Human_Villager"):
        base.main()
    try: unreal.SystemLibrary.execute_console_command(None,"Interchange.FeatureFlags.Import.FBX 0")
    except Exception: pass
    forest=SOURCE/"Forest"
    manifest=json.loads((forest/"manifest.json").read_text(encoding="utf-8"))
    for entry in manifest["assets"]:
        adjusted=dict(entry,destination=FOREST)
        base.import_one(forest,adjusted)
    for name in ("TM_GrassGround","TM_EarthGround"):
        base.import_one(SOURCE/"Terrain",dict(source=name+".png",destination=GROUND,asset_name=name,kind="texture"))
    bark=forest_material("M25_Bark","ForestOakBark",False)
    beech=forest_material("M25_Beech","ForestBeechBark",False)
    leaves=forest_material("M25_Leaves","ForestLeaf",True)
    needles=forest_material("M25_Needles","ForestNeedle",True)
    for species,trunk,canopy in (("Oak",bark,leaves),("Beech",beech,leaves),("Pine",bark,needles)):
        mesh=get(FOREST+"/"+species)
        if not isinstance(mesh,unreal.StaticMesh): raise RuntimeError("Missing visual tree "+species)
        slots=mesh.get_editor_property("static_materials")
        if len(slots)<2: raise RuntimeError("Tree material slots were not imported: "+species)
        for index,slot in enumerate(slots):
            label=str(slot.get_editor_property("imported_material_slot_name")).lower()
            is_bark=("bark" in label) or (index==0 and not any(t in label for t in ("leaf","needle","crown")))
            mesh.set_material(index,trunk if is_bark else canopy)
        LIB.save_loaded_asset(mesh,False)
    terrain_material()
    LIB.save_directory(FOREST,False,True)
    LIB.save_directory(GROUND,False,True)
    MARKER.write_text(json.dumps({"build":"25.1","trees":3,"terrain":"original textured atlas"},indent=2),encoding="utf-8")
    unreal.log("THORNMERE V25 ASSET UPGRADE COMPLETE")
if __name__=="__main__":
    try: main()
    except Exception:
        unreal.log_error(traceback.format_exc())
        raise
