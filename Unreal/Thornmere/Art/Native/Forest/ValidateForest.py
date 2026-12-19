"""Reimport the actual exported FBX assets into Blender and check scale/LOD/UV/colors."""
import bpy, math, json
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parent
m=json.loads((ROOT/'manifest.json').read_text())
assert m['version']==1
for entry in m['assets']:
    assert (ROOT/entry['source']).is_file(),entry
    if entry['kind']!='static_mesh':continue
    name=entry['asset_name'];lods=[entry['source']]+entry['lods'];counts=[]
    for lod,source in enumerate(lods):
        bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
        bpy.ops.import_scene.fbx(filepath=str(ROOT/source))
        meshes=[o for o in bpy.context.scene.objects if o.type=='MESH' and not o.name.startswith('UCX_')]
        assert len(meshes)==1,(source,[ob.name for ob in meshes])
        ob=meshes[0]
        points=[ob.matrix_world @ Vector(c) for c in ob.bound_box]
        hi=max(p.z for p in points);lo=min(p.z for p in points)
        assert -0.25 < lo < .12 and 8 < hi < 16,(source,lo,hi)
        assert all(math.isfinite(v) for p in points for v in p)
        assert ob.data.uv_layers,source
        col=ob.data.color_attributes.active_color or next(iter(ob.data.color_attributes),None)
        assert col is not None,(source,'Missing wind vertex channel')
        values=[c.color[0] for c in col.data]
        assert min(values)<.02 and max(values)>.9,(source,min(values),max(values))
        ob.data.calc_loop_triangles();n=len(ob.data.loop_triangles);counts.append(n)
        if lod==0:
            hulls=[ob for ob in bpy.context.scene.objects if ob.name.startswith('UCX_'+name)]
            assert len(hulls)==1,source
            assert 2010<n<32000
        elif lod==1:assert 1000<n<7000
        else:assert 100<n<1100
    assert counts[0]>counts[1]*2 and counts[1]>counts[2]*2
    print(name,'reimported FBX triangle LODs',counts,'metre height',round(hi,2),'UV/vertex flex/trunk collision validated',flush=True)
print('PASS original native forest FBX assets',flush=True)
