"""V27. Give existing architecture weathered, tileable surfaces in Unreal Editor.

Maps are precomputed by Art/Native/Visual27/Architecture/BuildArchitecture.cjs.
One sRGB albedo sample carries linear roughness in alpha. The second sample
is BC5 tangent-space relief. V24 UVs project at 1.15 repeats per metre.
"""
import json
from pathlib import Path
import unreal

ROOT = Path(unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir())).resolve()
SOURCE = ROOT / 'Art' / 'Native'
ART = SOURCE / 'Visual27' / 'Architecture'
TARGET = '/Game/Native/Buildings/Surfaces27'
LIB = unreal.EditorAssetLibrary
MEL = unreal.MaterialEditingLibrary
TOOLS = unreal.AssetToolsHelpers.get_asset_tools()
# Imported slot, source maps, span of one tile in metres and optional linear tint.
SURFACES = {
    'TM_Oak': ('Timber', 2.6, 1.3, None),
    'TM_Ash': ('Timber', 2.15, 1.1, (1.52, 1.75, 1.90)),
    'TM_Dark_Oak': ('Timber', 3.1, 1.5, (.49, .54, .59)),
    'TM_Weathered_Shingle': ('Cedar', 4.35, 3.04, None),
    'TM_Thatch': ('Reed', 3.54, 1.70, None),
    'FarmSiding': ('Siding', 4.60, 3.40, None),
    'StoreSiding': ('Siding', 4.23, 3.05, (.78, .84, .98)),
    'WoodSiding': ('Siding', 5.10, 3.76, (.88, .80, .69)),
}
# These meshes use the ash slot for the continuous infill between the
# principal posts. Other buildings use ash for small, solid timber components.
SIDING = {
    'Building_Farm': 'FarmSiding',
    'Building_Store': 'StoreSiding',
    'Building_Wood': 'WoodSiding',
}


def _save(asset):
    if not LIB.save_loaded_asset(asset, False):
        raise RuntimeError('Failed to save ' + asset.get_path_name())


def _maps():
    names = ['T27_' + kind + suffix for kind in sorted({v[0] for v in SURFACES.values()})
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


def _offset(mat, uv):
    # Offset repeated houses by their fixed XY origin. Both maps must receive
    # exactly the same offset. Never vary the texture with camera distance.
    # Only stationary siding and roofs opt in, so wagons keep their local UVs.
    pos = _node(mat, 'ActorPositionWS', -1970, -250)
    xy = _node(mat, 'ComponentMask', -1730, -250)
    for channel in ('r', 'g', 'b', 'a'):
        xy.set_editor_property(channel, channel in ('r', 'g'))
    _wire(pos, '', xy, '')
    scale = _node(mat, 'Multiply', -1490, -250)
    scale.set_editor_property('const_b', .001673)
    _wire(xy, '', scale, 'A')
    phase = _node(mat, 'Frac', -1270, -250)
    _wire(scale, '', phase, '')
    shifted = _node(mat, 'Add', -950, 30)
    _wire(uv, '', shifted, 'A')
    _wire(phase, '', shifted, 'B')
    return shifted


def _material(slot, maps):
    pattern, span_x, span_y, tint = SURFACES[slot]
    key = 'M27_' + slot.removeprefix('TM_')
    path = TARGET + '/' + key
    mat = (LIB.load_asset(path) if LIB.does_asset_exist(path)
           else TOOLS.create_asset(key, TARGET, unreal.Material, unreal.MaterialFactoryNew()))
    if not isinstance(mat, unreal.Material):
        raise RuntimeError('Cannot create ' + path)
    MEL.delete_all_material_expressions(mat)
    uv = _node(mat, 'TextureCoordinate', -1270, 30)
    uv.set_editor_property('u_tiling', 1. / (1.15 * span_x))
    uv.set_editor_property('v_tiling', 1. / (1.15 * span_y))
    if pattern != 'Timber':
        try:
            uv = _offset(mat, uv)
        except Exception as exc:
            # On engine builds without ActorPositionWS, retain the local maps.
            unreal.log_warning(f'Native {slot} using authored UVs only: {exc}')
    ar = _node(mat, 'TextureSample', -650, -300)
    ar.set_editor_property('texture', maps['T27_' + pattern + '_AR'])
    ar.set_editor_property('sampler_type', unreal.MaterialSamplerType.SAMPLERTYPE_COLOR)
    _wire(uv, '', ar, 'UVs')
    normal = _node(mat, 'TextureSample', -650, 140)
    normal.set_editor_property('texture', maps['T27_' + pattern + '_N'])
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
        siding = SIDING.get(entry['asset_name'])
        if siding:
            keys[keys.index('TM_Ash')] = siding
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
    unreal.log(f'THORNMERE V27: assigned weathered surfaces to {changed} sections on {len(jobs)} buildings and props.')
    return changed


if __name__ == '__main__':
    repair()
