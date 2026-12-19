"""Optional post-import task, executed INSIDE Unreal Editor Python.

Assign original forest textures and vertex-weighted world position offset.
The FBX static mesh import must preserve vertex colors (REPLACE). The
foliage path uses actual mesh geometry so no transparent sorting is needed.
"""
import unreal

FOLDER = "/Game/Native/Forest"
MEL = unreal.MaterialEditingLibrary

def make_mat(name, texture_name, color, foliage=False):
    path=FOLDER+"/"+name
    material=unreal.EditorAssetLibrary.load_asset(path)
    if material is None:
        material=unreal.AssetToolsHelpers.get_asset_tools().create_asset(name,FOLDER,unreal.Material,unreal.MaterialFactoryNew())
    if material is None:
        raise RuntimeError("Could not create "+path)
    MEL.delete_all_material_expressions(material)
    material.set_editor_property("two_sided",foliage)
    if foliage:
        try:
            material.set_editor_property("shading_model",unreal.MaterialShadingModel.MSM_TWO_SIDED_FOLIAGE)
        except Exception as exc:
            unreal.log_warning(f"{name}: foliage shading model unavailable; using default lit: {exc}")

    def node(kind,x,y):
        return MEL.create_material_expression(material,getattr(unreal,"MaterialExpression"+kind),x,y)
    def scalar(value,x,y):
        n=node("Constant",x,y); n.set_editor_property("r",value);return n
    def wire(a,b,pin,output=""):
        # Empty output/input uses the first expression pin (unary nodes).
        if not MEL.connect_material_expressions(a,output,b,pin):
            raise RuntimeError("Missing material pin: "+str(pin)+" on "+str(b.get_class().get_name()))
    def op(kind,a,b,x,y,aout="",bout=""):
        n=node(kind,x,y);wire(a,n,"A",aout);wire(b,n,"B",bout);return n
    tex=unreal.EditorAssetLibrary.load_asset(FOLDER+"/"+texture_name)
    if tex:
        rgb=node("TextureSample",-1080,-500);rgb.set_editor_property("texture",tex);out="RGB"
    else:
        rgb=node("Constant3Vector",-1080,-500);rgb.set_editor_property("constant",unreal.LinearColor(*color,1));out=""
    if not MEL.connect_material_property(rgb,out,unreal.MaterialProperty.MP_BASE_COLOR):
        if not MEL.connect_material_property(rgb,"",unreal.MaterialProperty.MP_BASE_COLOR):
            raise RuntimeError(f"{name}: base color connection failed")
    MEL.connect_material_property(scalar(.75 if foliage else .89,-280,-440),"",unreal.MaterialProperty.MP_ROUGHNESS)
    if foliage:
        try:
            MEL.connect_material_property(rgb,out,unreal.MaterialProperty.MP_SUBSURFACE_COLOR)
        except Exception as exc:
            unreal.log_warning(f"{name}: subsurface pin unavailable: {exc}")
    # The same world-space sway for trunk, leaf and crown prevents cracks.
    # Time and instance phase move the upper tree by 12–18 cm, while
    # vertex red channel fade squares the normalized height toward the root.
    try:
        t=node("Time",-1400,0); phase=node("PerInstanceRandom",-1400,240)
        a=op("Multiply",t,scalar(.31,-1400,120),-1120,0)
        b=op("Multiply",phase,scalar(2.8,-1400,360),-1120,240)
        p=op("Add",a,b,-880,90)
        phaseY=op("Add",p,scalar(.27,-880,270),-650,240)
        sx=node("Sine",-650,0);wire(p,sx,"")
        sy=node("Sine",-440,240);wire(phaseY,sy,"")
        weight=node("VertexColor",-650,490)
        dx=op("Multiply",sx,scalar(18,-440,0),-250,0)
        dy=op("Multiply",sy,scalar(12,-440,390),-250,230)
        dx=op("Multiply",dx,weight,-50,0,bout="R")
        dy=op("Multiply",dy,weight,-50,230,bout="R")
        xy=op("AppendVector",dx,dy,160,100)
        xyz=op("AppendVector",xy,scalar(0,160,290),380,100)
        if not MEL.connect_material_property(xyz,"",unreal.MaterialProperty.MP_WORLD_POSITION_OFFSET):
            raise RuntimeError("Could not connect GPU wind output")
    except Exception as exc:
        # Keep the already connected color, roughness and subsurface graph.
        # Unconnected wind nodes are discarded by the shader compiler.
        unreal.log_warning(f"{name}: GPU wind graph unavailable; keeping static textured foliage: {exc}")
    MEL.recompile_material(material)
    unreal.EditorAssetLibrary.save_loaded_asset(material,False)
    return material

def configure():
    materials={
        "OakBark":make_mat("M_TM_ForestOakBark","ForestOakBark",(.16,.11,.07)),
        "BeechBark":make_mat("M_TM_ForestBeechBark","ForestBeechBark",(.45,.43,.36)),
        "LeafCrown":make_mat("M_TM_ForestLeafCrown","ForestLeafCrown",(.09,.16,.05),True),
        "Leaf":make_mat("M_TM_ForestLeaf","ForestLeaf",(.12,.23,.07),True),
        "NeedleCrown":make_mat("M_TM_ForestNeedleCrown","ForestNeedleCrown",(.045,.12,.045),True),
        "Needle":make_mat("M_TM_ForestNeedle","ForestNeedle",(.06,.17,.07),True)
    }
    for species,slots in {
        "Oak":("OakBark","LeafCrown","Leaf"),
        "Beech":("BeechBark","LeafCrown","Leaf"),
        "Pine":("OakBark","NeedleCrown","Needle")
    }.items():
        mesh=unreal.EditorAssetLibrary.load_asset(FOLDER+"/"+species)
        if not mesh:
            unreal.log_warning("Forest material pass skipped missing mesh "+species)
            continue
        # FBX import may reorder material slots; prefer authored slot names.
        try:
            imported=mesh.get_editor_property("static_materials")
            for idx,slot in enumerate(imported):
                slot_name=str(slot.get_editor_property("imported_material_slot_name"))
                key=next((candidate for candidate in slots if slot_name=="TM_"+candidate),None)
                if key is None and idx<len(slots):
                    key=slots[idx]
                if key is not None:
                    mesh.set_material(idx,materials[key])
        except Exception as exc:
            unreal.log_warning(f"{species}: slot lookup unavailable; assigning by FBX order: {exc}")
            for idx,key in enumerate(slots):
                mesh.set_material(idx,materials[key])
        unreal.EditorAssetLibrary.save_loaded_asset(mesh,False)
    unreal.log("Thornmere forest: authored textures assigned; see log warnings for optional wind support.")

if __name__ == "__main__":
    configure()
