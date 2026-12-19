"""V26. Give existing architecture weathered, tileable surfaces in Unreal Editor.

Maps are precomputed by Art/Native/Visual26/Architecture/BuildSurfaces.cjs.
One sRGB albedo sample carries linear roughness in alpha. The second sample
is BC5 tangent-space relief. V24 UVs project at 1.15 repeats per metre.
"""
import json
from pathlib import Path
import unreal

ROOT = Path(unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir())).resolve()
SOURCE = ROOT / 'Art' / 'Native'
ART = SOURCE / 'Visual26' / 'Architecture'
TARGET = '/Game/Native/Buildings/Surfaces26'
LIB = unreal.EditorAssetLibrary
MEL = unreal.MaterialEditingLibrary
TOOLS = unreal.AssetToolsHelpers.get_asset_tools()
# Imported slot, source maps, span of one tile in metres and optional linear tint.
SURFACES = {
    'TM_Limewash': ('Lime', 4.3, 3.5, None),
    'TM_Rubble': ('Stone', 2.5, 2.0, None),
    'TM_Oak': ('Oak', 2.6, 1.5, None),
    'TM_Ash': ('Oak', 2.2, 1.7, (1.52, 1.75, 1.90)),
    'TM_Dark_Oak': ('Oak', 3.1, 1.4, (.49, .54, .59)),
    'TM_Weathered_Shingle': ('Shingle', 2.72, 1.95, None),
    'TM_Thatch': ('Straw', 1.77, 1.50, None),
}


def _save(asset):
    if not LIB.save_loaded_asset(asset, False):
        raise RuntimeError('Failed to save ' + asset.get_path_name())


def _maps():
    names = ['T26_' + kind + suffix for kind in sorted({v[0] for v in SURFACES.values()})
             for suffix in ('_AR', '_N')]
    tasks = []
    for name in names:
        filename = ART / (name + '.png')
        if not filename.is_file():
            raise FileNotFoundError(str(filename))
        task = unreal.AssetImportTask()
        for key, value in (('filename', str(filename)), ('destination_path', TARGET),
                           ('destination_name', name), ('automated', True),
                           ('replace_existing', True), ('save', True)):
            task.set_editor_property(key, value)
        tasks.append(task)
    TOOLS.import_asset_tasks(tasks)
    maps = {}
    for name in names:
        tex = LIB.load_asset(TARGET + '/' + name)
        if not isinstance(tex, unreal.Texture2D):
            raise RuntimeError('Missing native building texture ' + name)
        normal = name.endswith('_N')
        compression = unreal.TextureCompressionSettings
        tex.set_editor_property('compression_settings',
                                compression.TC_NORMALMAP if normal else compression.TC_DEFAULT)
        tex.set_editor_property('srgb', not normal)
        if not normal:
            tex.set_editor_property('compression_no_alpha', False)
        _save(tex)
        maps[name] = tex
    return maps


def _node(mat, kind, x, y):
    obj = MEL.create_material_expression(mat, getattr(unreal, 'MaterialExpression' + kind), x, y)
    if not obj:
        raise RuntimeError('Cannot create building material node ' + kind)
    return obj


def _wire(src, out, dst, pin):
    if MEL.connect_material_expressions(src, out, dst, pin):
        return
    # Texture sample UVs are always the first input.
    if pin == 'UVs' and MEL.connect_material_expressions(src, out, dst, ''):
        return
    raise RuntimeError('Cannot connect building material pin ' + pin)


def _output(src, out, prop):
    if not MEL.connect_material_property(src, out, prop):
        raise RuntimeError('Cannot connect building material output ' + str(prop))


def _material(slot, maps):
    pattern, span_x, span_y, tint = SURFACES[slot]
    key = 'M26_' + slot[3:]
    path = TARGET + '/' + key
    mat = (LIB.load_asset(path) if LIB.does_asset_exist(path)
           else TOOLS.create_asset(key, TARGET, unreal.Material, unreal.MaterialFactoryNew()))
    if not isinstance(mat, unreal.Material):
        raise RuntimeError('Cannot create ' + path)
    MEL.delete_all_material_expressions(mat)
    uv = _node(mat, 'TextureCoordinate', -940, 30)
    uv.set_editor_property('u_tiling', 1. / (1.15 * span_x))
    uv.set_editor_property('v_tiling', 1. / (1.15 * span_y))
    ar = _node(mat, 'TextureSample', -650, -300)
    ar.set_editor_property('texture', maps['T26_' + pattern + '_AR'])
    ar.set_editor_property('sampler_type', unreal.MaterialSamplerType.SAMPLERTYPE_COLOR)
    _wire(uv, '', ar, 'UVs')
    normal = _node(mat, 'TextureSample', -650, 140)
    normal.set_editor_property('texture', maps['T26_' + pattern + '_N'])
    normal.set_editor_property('sampler_type', unreal.MaterialSamplerType.SAMPLERTYPE_NORMAL)
    _wire(uv, '', normal, 'UVs')
    if tint:
        color = _node(mat, 'Constant3Vector', -620, -525)
        color.set_editor_property('constant', unreal.LinearColor(*tint, 1.))
        dyed = _node(mat, 'Multiply', -250, -225)
        _wire(ar, 'RGB', dyed, 'A')
        _wire(color, '', dyed, 'B')
        _output(dyed, '', unreal.MaterialProperty.MP_BASE_COLOR)
    else:
        _output(ar, 'RGB', unreal.MaterialProperty.MP_BASE_COLOR)
    _output(ar, 'A', unreal.MaterialProperty.MP_ROUGHNESS)
    _output(normal, 'RGB', unreal.MaterialProperty.MP_NORMAL)
    MEL.recompile_material(mat)
    _save(mat)
    return mat


def _norm(label):
    return ''.join(c for c in str(label).lower() if c.isalnum())


def _slot_key(slot, order, index):
    for prop in ('imported_material_slot_name', 'material_slot_name'):
        try:
            label = _norm(slot.get_editor_property(prop))
        except Exception:
            continue
        for key in order:
            if label.endswith(_norm(key)):
                return key
    # V24 authored order when the FBX importer strips section labels.
    return order[index]


def repair():
    manifest = json.loads((SOURCE / 'Buildings' / 'manifest.json').read_text(encoding='utf-8'))
    jobs = []
    for entry in manifest['assets']:
        if entry['kind'] != 'static_mesh':
            continue
        path = entry['destination'] + '/' + entry['asset_name']
        mesh = LIB.load_asset(path)
        if not isinstance(mesh, unreal.StaticMesh):
            raise RuntimeError('Missing imported architecture ' + path)
        slots = mesh.get_editor_property('static_materials')
        order = entry['materials']
        if len(slots) != len(order):
            raise RuntimeError('Architecture section count changed on ' + path)
        keys = [_slot_key(slot, order, i) for i, slot in enumerate(slots)]
        if sorted(keys) != sorted(order):
            raise RuntimeError('Ambiguous building section names on ' + path)
        jobs.append((mesh, keys))
    maps = _maps()
    masters = {slot: _material(slot, maps) for slot in SURFACES}
    changed = 0
    for mesh, keys in jobs:
        for index, key in enumerate(keys):
            if key in masters:
                mesh.set_material(index, masters[key])
                changed += 1
        _save(mesh)
    unreal.log(f'THORNMERE V26: assigned weathered surfaces to {changed} sections on {len(jobs)} buildings and props.')
    return changed


if __name__ == '__main__':
    repair()
