"""Round-trip FBX verification (run headless Blender from any directory)."""
import bpy, json, math
from pathlib import Path
root=Path(__file__).resolve().parent
manifest=json.loads((root/'manifest.json').read_text())['assets'];count=0;total=0
for a in manifest:
 path=root/a['source'];assert path.is_file(),path
 if a['kind']!='static_mesh':continue
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
 bpy.ops.import_scene.fbx(filepath=str(path))
 objects=[o for o in bpy.context.scene.objects if o.type=='MESH'];assert len(objects)==1,a['asset_name']
 o=objects[0];coords=[o.matrix_world@v.co for v in o.data.vertices]
 low=[min(p[j] for p in coords) for j in range(3)];high=[max(p[j] for p in coords) for j in range(3)]
 assert all(math.isfinite(p) for p in low+high)
 assert -.05<=low[2]<=.05,(a['asset_name'],low,high)
 assert 1.2<max(high[j]-low[j] for j in range(3))<17,a['asset_name']
 assert len(o.data.uv_layers)>=1 and len(o.data.materials)>=2
 o.data.calc_loop_triangles();n=len(o.data.loop_triangles);assert 100<n<7000
 # An actual UV layer and assigned textured material survive round trip.
 textures=[node.image for m in o.data.materials if m and m.use_nodes for node in m.node_tree.nodes if node.type=='TEX_IMAGE' and node.image]
 assert textures,(a['asset_name'],'missing material texture')
 count+=1;total+=n
 print('Verified',a['asset_name'],n,'triangles',len(textures),'texture slots',tuple(round(high[j]-low[j],2) for j in range(3)))
print(f'PASS {count} native static meshes, {total} triangles, ground pivots, UV/materials and real-world dimensions')
