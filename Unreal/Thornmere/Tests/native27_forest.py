"""Offline regression for V27 graph wiring, fallbacks and repeat runs.

Uses Python stand-ins for editor nodes. Actual GPU shading and shader compiler
compatibility still need to be exercised inside a rendered Unreal Editor.
"""
import importlib
from pathlib import Path
import sys
from types import SimpleNamespace as Namespace
from unittest.mock import patch


class Asset:
    def __init__(self, name="", **properties):
        self.name = name
        self.props = properties
        self.inputs = {}
        self.nodes = []

    def get_editor_property(self, key):
        return self.props.get(key)

    def set_editor_property(self, key, value):
        self.props[key] = value

    def get_name(self):
        return self.name


class Texture(Asset):
    pass


class Material(Asset):
    pass


class Mesh(Asset):
    def __init__(self, name):
        labels = (["TM_Leaf", "TM_BeechBark", "TM_LeafCrown"] if name == "Beech"
                  else ["TM_OakBark", "TM_NeedleCrown", "TM_Needle"] if name == "Pine"
                  else ["TM_OakBark", "TM_LeafCrown", "TM_Leaf"])
        super().__init__(name, static_materials=[Asset(imported_material_slot_name=s) for s in labels])
        self.slots = {}

    def get_num_lods(self):
        return 3

    def get_num_sections(self, lod):
        return 3

    def set_material(self, slot, mat):
        self.slots[slot] = mat


def verify():
    assets, saved = {}, set()
    folder = "/Game/Native/ForestV25/"
    ground = "/Game/Native/Materials/"
    for name in ("ForestLeaf", "ForestNeedle", "ForestOakBark", "ForestBeechBark"):
        assets[folder + name] = Texture(name, compression_no_alpha=True)
    for name in ("Oak", "Beech", "Pine"):
        assets[folder + name] = Mesh(name)
    for name in ("TM_GrassGround", "TM_EarthGround"):
        assets[ground + name] = Texture(name)
    terrain = assets[ground + "M_ThornmereTerrain"] = Material("Terrain")
    tools = Namespace(create_asset=lambda name, path, cls, factory:
                      assets.setdefault(path + "/" + name, cls(name)))
    lib = Namespace(load_asset=assets.get, does_asset_exist=assets.__contains__,
                    save_loaded_asset=lambda obj, _: saved.add(obj.name) is None)

    def add_node(mat, kind, x, y):
        expr = Asset(kind)
        expr.mat = mat
        mat.nodes.append(expr)
        return expr

    def wire(src, out, dest, pin):
        dest.inputs[pin] = (src, out)
        return True

    def clear(mat):
        mat.nodes.clear()
        mat.inputs.clear()

    mel = Namespace(delete_all_material_expressions=clear, create_material_expression=add_node,
                    connect_material_expressions=wire, connect_material_property=lambda src, out, p:
                    wire(src, out, src.mat, p), recompile_material=lambda m: None,
                    set_base_material_usage=lambda mat, flag, enabled: mat.set_editor_property(flag, enabled),
                    get_scalar_parameter_names=lambda mat: [n.props["parameter_name"] for n in mat.nodes
                                                           if n.name == "ScalarParameter"])
    props = ("BASE_COLOR", "OPACITY_MASK", "ROUGHNESS", "SPECULAR", "NORMAL", "SUBSURFACE_COLOR",
             "EMISSIVE_COLOR")
    fake = Namespace(AssetToolsHelpers=Namespace(get_asset_tools=lambda: tools), EditorAssetLibrary=lib,
                     MaterialEditingLibrary=mel, MaterialProperty=Namespace(**{"MP_" + p: p for p in props}),
                     BlendMode=Namespace(BLEND_MASKED="MASKED", BLEND_OPAQUE="OPAQUE"),
                     MaterialUsage=Namespace(MATUSAGE_INSTANCED_STATIC_MESHES="used_with_instanced_static_meshes"),
                     MaterialShadingModel=Namespace(MSM_TWO_SIDED_FOLIAGE="FOLIAGE", MSM_DEFAULT_LIT="LIT"),
                     MaterialSamplerType=Namespace(SAMPLERTYPE_COLOR="SRGB"), Texture2D=Texture,
                     MaterialFactoryNew=object, StaticMesh=Mesh, StaticMeshEditorSubsystem=object,
                     get_editor_subsystem=lambda cls: Namespace(get_lod_material_slot=lambda m, lod, i: i),
                     TextureCompressionSettings=Namespace(TC_DEFAULT="Default"),
                     Material=Material, LinearColor=lambda *c: c, Vector4=lambda *v: v,
                     log=lambda msg: None, log_warning=lambda msg: None)
    for kind in ("Constant", "Constant3Vector", "Multiply", "Add", "Saturate", "TextureSample",
                 "Subtract", "TwoSidedSign", "ScalarParameter", "TextureCoordinate", "Rotator",
                 "LinearInterpolate", "VertexColor"):
        setattr(fake, "MaterialExpression" + kind, kind)
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "Editor"))
    with patch.dict(sys.modules, {"unreal": fake}):
        script = importlib.import_module("RepairNativeForest27")
        first = script.repair()
        assert first["terrain"] == "layered"
        assert all(all(info.values()) for info in first["canopies"].values())
        assert len([n for n in terrain.nodes if n.name == "TextureSample"]) == 3
        rot = next(n for n in terrain.nodes if n.name == "Rotator")
        assert rot.inputs["Time"][0].name == "Constant"
        count = len(terrain.nodes)
        assert script.repair()["terrain"] == "existing"
        assert len(terrain.nodes) == count
        for name in ("Oak", "Beech", "Pine"):
            mesh = assets[folder + name]
            assert mesh.name in saved
            canopy = assets[folder + "M27_" + name + "Leaves"]
            bark = assets[folder + "M27_" + name + "Bark"]
            assert mesh.slots[1 if name == "Beech" else 0] is bark
            assert list(mesh.slots.values()).count(canopy) == 2
            assert canopy.props["shading_model"] == "FOLIAGE"
            assert canopy.inputs["OPACITY_MASK"][1] == "A"
            assert "SUBSURFACE_COLOR" in canopy.inputs and "NORMAL" in canopy.inputs
            assert "OPACITY_MASK" not in bark.inputs
            for mat in (canopy, bark):
                assert mat.props["used_with_instanced_static_meshes"]
                assert mat.name in saved
                bounce = mat.inputs["EMISSIVE_COLOR"][0]
                assert bounce.inputs["A"][0] is mat.inputs["BASE_COLOR"][0]
                assert 0 < bounce.inputs["B"][0].props["r"] < .04
        # Disabled optional shaders must not remove cutout alpha or bark.
        del fake.MaterialExpressionTwoSidedSign
        del fake.MaterialShadingModel.MSM_TWO_SIDED_FOLIAGE
        fallback = script.repair()
        assert not any(any(flags.values()) for flags in fallback["canopies"].values())
        assert canopy.inputs["OPACITY_MASK"][1] == "A"
    print("PASS: mocked V27 HISM, masks, lighting, fallback, species slots and stable terrain graph.")


if __name__ == "__main__":
    verify()
