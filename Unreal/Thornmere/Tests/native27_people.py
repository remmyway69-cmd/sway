"""Run with blender -b --factory-startup --python-exit-code 1 -P Tests/native27_people.py."""
import bpy
from pathlib import Path
import json
import math
import sys

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'Art/Native/Visual27/People'
manifest = json.loads((SOURCE / 'People27.json').read_text(encoding='utf-8'))
assert len(manifest['meshes']) == 8


def load(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    assert 'FINISHED' in bpy.ops.import_scene.fbx(filepath=str(path),use_anim=False)
    arm, = [o for o in bpy.context.scene.objects if o.type == 'ARMATURE']
    obj, = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    bones = {b.name:(b.parent.name if b.parent else '',tuple(round(x,5) for row in b.matrix_local for x in row))
             for b in arm.data.bones}
    return obj, bones


_, reference = load(ROOT/'Art/Native/Humans/Human_Villager.fbx')
for name, layout in manifest['meshes'].items():
    obj, bones = load(SOURCE/(name+'.fbx'))
    assert bones == reference and len(bones)==layout['bones'], name
    assert len(obj.data.vertices) == layout['vertices'] <= 11000, name
    assert [m.name for m in obj.data.materials] == layout['slots'], name
    assert set(layout['slots']) <= set(manifest['surfaces']), name
    assert {p.material_index for p in obj.data.polygons} == set(layout['used']), name
    assert 1.75 < obj.dimensions.z < 2, (name,obj.dimensions)
    assert all(0 < len(v.groups) <= 4 and abs(sum(g.weight for g in v.groups)-1)<1e-5
               and all(math.isfinite(c) for c in v.co) for v in obj.data.vertices), name
    print('PASS',name,len(reference),'bones',len(layout['slots']),'materials',len(obj.data.vertices),'vertices')
print('V27 bind matrices, hierarchy, slot order, heights, weights and coordinates verified.')
