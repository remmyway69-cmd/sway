"""Regenerate Palette.json only when original FBXs change.
Run in a clean Blender process with -b --factory-startup -P BuildPalette.py.
"""
import ast
import json
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
ART = HERE.parents[1]
tree = ast.parse((ART / "Humans/BuildHumans.py").read_text(encoding="utf-8"))
# FBX loses some surface parameters. Read authored roughness and metalness
# from the generator without running it or rebuilding the meshes.
human_params = {}
for node in tree.body:
    if isinstance(node, ast.Assign) and isinstance(node.value, ast.Call) and isinstance(node.value.func, ast.Name) and node.value.func.id == "mat":
        name, color, roughness, *metal = map(ast.literal_eval, node.value.args)
        human_params[name] = (color, roughness, metal[0] if metal else 0)
web = (ART.parents[1] / "Content/Valley/blenderFauna23.js").read_text(encoding="utf-8")
animal_params = json.loads(web.split("const blenderFaunaPalette23=", 1)[1].split(";", 1)[0])


def linear(channel):
    return channel / 12.92 if channel <= .04045 else ((channel + .055) / 1.055) ** 2.4


def surface(material):
    bsdf = material.node_tree.nodes.get("Principled BSDF")
    rgb = list(bsdf.inputs["Base Color"].default_value)[:3]
    name = material.name
    if name.startswith("TM_"):
        # The human generator writes uncorrected hex RGB to FBX. Interpret
        # those authored dye swatches as sRGB before feeding UE LinearColor.
        color, roughness, metal = human_params[name]
        assert [round(c * 255) for c in rgb] == [(color >> shift) & 255 for shift in (16, 8, 0)]
        rgb = [linear(c) for c in rgb]
    else:
        # Animal swatches are already linear in the FBX.
        roughness, metal = (.33 if name.endswith("_eye") else .84), 0
        if "_Coat_" in name and animal_params[int(name.rsplit("_", 1)[1])][1] == 10:
            roughness = .42
    return [round(channel, 6) for channel in rgb] + [roughness, metal]


palette = {"meshes": {}, "surfaces": {}}
for family in ("Humans", "Fauna"):
    directory = ART / family
    manifest = json.loads((directory / "manifest.json").read_text(encoding="utf-8"))
    for item in (manifest if isinstance(manifest, list) else manifest["assets"]):
        if item["kind"] != "skeletal_mesh":
            continue
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.fbx(filepath=str(directory / item["source"]), use_anim=False)
        mesh, = [obj.data for obj in bpy.context.scene.objects if obj.type == "MESH"]
        slots = [m.name for m in mesh.materials]
        used = sorted(set(face.material_index for face in mesh.polygons))
        assert len(set(slots)) == len(slots) and len(used) > 1
        palette["meshes"][item["destination"] + "/" + item["asset_name"]] = {"slots": slots, "used": used}
        for m in mesh.materials:
            values = surface(m)
            assert palette["surfaces"].setdefault(m.name, values) == values
assert len(palette["meshes"]) == 17
(HERE / "Palette.json").write_text(json.dumps(palette, separators=(",", ":")) + "\n", encoding="utf-8")
print("Palette built for", len(palette["meshes"]), "meshes and", len(palette["surfaces"]), "named surfaces.")
