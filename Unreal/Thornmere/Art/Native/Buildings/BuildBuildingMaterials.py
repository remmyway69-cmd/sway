"""Required post-import pass for original native Thornmere buildings.

Run inside Unreal Editor Python after Buildings/manifest.json assets import.
Textures are kept in their own folder, separate from FBX slot names and actual
materials. Explicit assignment avoids relying on FBX/Interchange auto-material
creation, which can otherwise produce grey/incompatible placeholder materials.
"""
import json
from pathlib import Path
import unreal

ROOT=Path(__file__).resolve().parent
BASE="/Game/Native/Buildings"
LIB=unreal.EditorAssetLibrary
TOOLS=unreal.AssetToolsHelpers.get_asset_tools()
MEL=unreal.MaterialEditingLibrary
# Each tuple stores original RGB fallback, roughness, metallic, two-sided.
META={
 "TM_Oak":(0x765638,.80,0,False),
 "TM_Ash":(0xac926b,.80,0,False),
 "TM_Dark_Oak":(0x5c4632,.83,0,False),
 "TM_Limewash":(0xd9cfb4,.89,0,False),
 "TM_Rubble":(0x858277,.92,0,False),
 "TM_Weathered_Shingle":(0x5e5447,.87,0,False),
 "TM_Thatch":(0xb19a5e,.94,0,False),
 "TM_Bark":(0x6b513a,.91,0,False),
 "TM_Endgrain":(0xb7a17a,.81,0,False),
 "TM_Forged_Iron":(0x565752,.47,.77,False),
 "TM_Polished_Iron":(0x878981,.36,.80,False),
 "TM_Dark_Recess":(0x282b25,.75,0,False),
 "TM_Canvas":(0xc9b99b,.82,0,True),
 "TM_Oxide_Red_Linen":(0x943f35,.84,0,True),
 "TM_Sackcloth":(0xb7a47d,.93,0,False),
 "TM_Hemp":(0xa38a5f,.86,0,False)
}
def load(path):
    return LIB.load_asset(path) if LIB.does_asset_exist(path) else None
def normalized(value):
    return ''.join(c for c in str(value).lower() if c.isalnum())
def make_material(key, textured):
    ink,rough,metal,two_sided=META[key]
    name="M_"+key
    folder=BASE+"/Materials"
    path=folder+"/"+name
    mat=load(path) or TOOLS.create_asset(name,folder,unreal.Material,unreal.MaterialFactoryNew())
    if not mat:
        raise RuntimeError("Could not create building material "+path)
    MEL.delete_all_material_expressions(mat)
    mat.set_editor_property("two_sided",two_sided)
    if key in textured:
        tex=load(BASE+"/Textures/"+key)
        if not isinstance(tex,unreal.Texture2D):
            raise RuntimeError("No original building texture imported: "+key)
        node=MEL.create_material_expression(mat,unreal.MaterialExpressionTextureSample,-540,-150)
        node.set_editor_property("texture",tex)
        if not MEL.connect_material_property(node,"RGB",unreal.MaterialProperty.MP_BASE_COLOR):
            if not MEL.connect_material_property(node,"",unreal.MaterialProperty.MP_BASE_COLOR):
                raise RuntimeError("Could not wire building albedo: "+key)
    else:
        node=MEL.create_material_expression(mat,unreal.MaterialExpressionConstant3Vector,-540,-150)
        rgb=[(ink>>j&255)/255.0 for j in (16,8,0)]
        node.set_editor_property("constant",unreal.LinearColor(*rgb,1))
        if not MEL.connect_material_property(node,"",unreal.MaterialProperty.MP_BASE_COLOR):
            raise RuntimeError("Could not wire building color: "+key)
    for i,(value,pin) in enumerate(((rough,unreal.MaterialProperty.MP_ROUGHNESS),(metal,unreal.MaterialProperty.MP_METALLIC))):
        scalar=MEL.create_material_expression(mat,unreal.MaterialExpressionConstant,-540,40+i*120)
        scalar.set_editor_property("r",value)
        if not MEL.connect_material_property(scalar,"",pin):
            raise RuntimeError("Could not wire building response: "+key)
    MEL.recompile_material(mat)
    LIB.save_loaded_asset(mat,False)
    return mat

def configure():
    entries=json.loads((ROOT/"manifest.json").read_text(encoding="utf-8"))["assets"]
    textured={e["asset_name"] for e in entries if e["kind"]=="texture"}
    materials={key:make_material(key,textured) for key in META}
    count=0
    for item in entries:
        if item["kind"]!="static_mesh":
            continue
        path=item["destination"]+"/"+item["asset_name"]
        mesh=load(path)
        if not isinstance(mesh,unreal.StaticMesh):
            raise RuntimeError("Building static mesh missing: "+path)
        slots=mesh.get_editor_property("static_materials")
        order=item["materials"]
        if len(slots)!=len(order):
            raise RuntimeError(f"{path}: FBX material section count {len(slots)} != authored slots {len(order)}")
        for i,slot in enumerate(slots):
            candidates=[]
            for prop in ("imported_material_slot_name","material_slot_name"):
                try:candidates.append(normalized(slot.get_editor_property(prop)))
                except Exception:pass
            # Exact named slots are robust even if import reordered sections.
            pick=next((key for key in order if normalized(key) in candidates),None)
            if pick is None:
                pick=next((key for key in order if any(v.endswith(normalized(key)) for v in candidates)),None)
            if pick is None:
                pick=order[i]
                unreal.log_warning(f"{path}: unnamed material slot {i}; using the verified FBX material order")
            mesh.set_material(i,materials[pick])
            count+=1
        LIB.save_loaded_asset(mesh,False)
    unreal.log(f"THORNMERE BUILDINGS: {count} authored material slots assigned to original albedo masters.")

if __name__=="__main__":
    configure()
