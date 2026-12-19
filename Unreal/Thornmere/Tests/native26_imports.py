"""Offline regression checks for V26 materials, LOD remapping, and sources.

Python 3 runs the editor contract tests without Unreal. Run under a fresh
background Blender process to also round-trip the original static FBXs.
Shader compilation and asset saving still require the actual Unreal Editor.
"""
import ast
import json
from pathlib import Path
import runpy
import sys
from types import SimpleNamespace as NS

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "Art/Native"
EDITOR = ROOT / "Editor"
NEW = ART / "Visual26"
manifest = json.loads((ART / "Buildings/manifest.json").read_text(encoding="utf-8"))
buildings = [item for item in manifest["assets"] if item["kind"] == "static_mesh"]
palette = json.loads((NEW / "People/Palette.json").read_text(encoding="utf-8"))
for script in EDITOR.glob("*26.py"):
    ast.parse(script.read_text(encoding="utf-8"), filename=str(script))


def png(path, alpha):
    header = path.read_bytes()[:26]
    assert header.startswith(b"\x89PNG\r\n\x1a\n"), path
    assert header[16:24] == (512).to_bytes(4, "big") * 2, path
    assert header[24] == 8 and header[25] == (6 if alpha else 2), path


class Asset:
    def __init__(self, **fields):
        self.props = fields

    def get_editor_property(self, key):
        return self.props[key]

    def set_editor_property(self, key, value):
        self.props[key] = value

    def get_name(self):
        return "fixture"


class Tree(Asset):
    def __init__(self):
        # Simulate importer reordering. First two LODs preserve valid mappings.
        names = ("TM_Leaf", "TM_LeafCrown", "TM_OakBark")
        super().__init__(static_materials=[Asset(imported_material_slot_name=n) for n in names])
        self.materials = {}
        self.lods = [[2, 1, 0], [0, 2, 1], [-1, 0, 0]]

    def set_material(self, index, mat):
        self.materials[index] = mat

    def get_num_lods(self):
        return len(self.lods)

    def get_num_sections(self, lod):
        return len(self.lods[lod])

    def get_lod_material_slot(self, mesh, lod, section):
        assert mesh is self
        return self.lods[lod][section]

    def set_lod_material_slot(self, mesh, target, lod, section):
        assert mesh is self
        self.lods[lod][section] = target


def mock_editor():
    # Only a small, explicit subset of the documented asset/editor APIs.
    api = NS(log=lambda message: None, EditorAssetLibrary=NS(save_loaded_asset=lambda *args: True),
             MaterialEditingLibrary=NS(), MaterialProperty=NS(),
             AssetToolsHelpers=NS(get_asset_tools=lambda: None),
             Paths=NS(project_dir=lambda: str(ROOT), convert_relative_path_to_full=str))
    assert "unreal" not in sys.modules, "Run outside Unreal"
    sys.modules["unreal"] = api
    try:
        forest = runpy.run_path(str(EDITOR / "RepairNativeForest26.py"))
        people = runpy.run_path(str(EDITOR / "RepairNativePeople26.py"))
        buildings26 = runpy.run_path(str(EDITOR / "RepairNativeArchitecture26.py"))
    finally:
        del sys.modules["unreal"]
    mesh = Tree()
    forest["_bind"](mesh, "bark", "cutout", mesh)
    assert mesh.materials == {0: "cutout", 1: "cutout", 2: "bark"}
    assert mesh.lods == [[2, 1, 0], [0, 2, 1], [2, 0, 0]]
    for name in ("ForestLeaf", "ForestNeedle"):
        png(ART / "Visual25/Forest" / (name + ".png"), True)
    for key, (kind, *_rest) in buildings26["SURFACES"].items():
        assert any(key in job["materials"] for job in buildings)
        png(NEW / "Architecture" / ("T26_" + kind + "_AR.png"), True)
        png(NEW / "Architecture" / ("T26_" + kind + "_N.png"), False)
    for job in buildings:
        names = job["materials"]
        for index, key in enumerate(reversed(names)):
            slot = Asset(imported_material_slot_name="Generated_" + key)
            assert buildings26["_slot_key"](slot, names, index) == key
    assert len(palette["meshes"]) == 17
    checked = set()
    for path, layout in palette["meshes"].items():
        for names in (layout["slots"], [layout["slots"][i] for i in layout["used"]]):
            slots = [Asset(imported_material_slot_name=n) for n in reversed(names)]
            bound = people["_bindings"](path, slots, layout)
            assert bound == names[::-1]
            for label in bound:
                values = palette["surfaces"][label]
                assert len(values) == 5 and all(0 <= x <= 1 for x in values)
                checked.add(people["_finish"](label)[0])
    assert checked == {"Hammer", "Leather", "Weave", "Fur"}
    for kind in checked:
        png(NEW / "People" / ("T26_" + kind + ".png"), False)
    print("PASS: V26 source channels, skeletal and building slots, tree LOD remap (mock editor).")


def check_blender():
    import bpy
    paths = [(ART / "Buildings" / item["source"], item["materials"]) for item in buildings]
    groups = [(ART / "Visual25/Forest", 9), (NEW / "Meadow", 4)]
    for group, count in groups:
        fbxs = sorted(group.glob("*.fbx"))
        assert len(fbxs) == count, group
        paths.extend((fbx, None) for fbx in fbxs)
    for path, expected in paths:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.fbx(filepath=str(path), use_anim=False)
        mesh, = [o.data for o in bpy.context.scene.objects if o.type == "MESH" and not o.name.startswith("UCX_")]
        slots = [mat.name for mat in mesh.materials]
        assert set(p.material_index for p in mesh.polygons) == set(range(len(slots))), path
        assert mesh.uv_layers, path
        if expected:
            assert slots == expected, path
        elif "Meadow" in path.name:
            weights = [c.color[3] for c in mesh.color_attributes[0].data]
            assert min(weights) < .05 and max(weights) > .5, path
        else:
            assert len(slots) == 3 and "Bark" in slots[0] and "Crown" in slots[1], path
    print(f"PASS: {len(paths)} static FBX imports and material slots in Blender.")


if __name__ == "__main__":
    mock_editor()
    if "bpy" in sys.modules:
        import bpy
        if not bpy.app.background:
            raise RuntimeError("Run this audit in a fresh background Blender process.")
        check_blender()
