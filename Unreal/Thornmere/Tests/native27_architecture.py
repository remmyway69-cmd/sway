"""Run the V27 architecture upgrade against shuffled material slots offline.

These lightweight contract checks exercise asset and node wiring. Shader
compilation and visual review still need Unreal Editor.
"""
import json
from pathlib import Path
import runpy
import sys
from types import SimpleNamespace as NS

ROOT = Path(__file__).resolve().parents[1]
manifest = json.loads((ROOT / 'Art/Native/Buildings/manifest.json').read_text(encoding='utf-8'))
entries = [entry for entry in manifest['assets'] if entry['kind'] == 'static_mesh']
assets = {}
warnings = []


class Asset:
    def __init__(self, **properties):
        self.props = properties
        self.inputs = {}

    def set_editor_property(self, key, value):
        self.props[key] = value

    def get_editor_property(self, key):
        return self.props[key]


class Mesh(Asset):
    def set_material(self, index, mat):
        self.props['static_materials'][index].mat = mat


class Material(Asset):
    pass


class Texture(Asset):
    pass


def create(name, folder, kind, factory):
    asset = kind(name=name)
    assets[folder + '/' + name] = asset
    return asset


def import_maps(tasks):
    assert len(tasks) == 8
    for task in tasks:
        p = task.props
        assert p['automated'] and p['save']
        assert Path(p['filename']).stem == p['destination_name']
        create(p['destination_name'], p['destination_path'], Texture, None)


def connect(source, output, target, pin):
    target.inputs[pin] = source, output
    return True


def compile_mat(mat):
    normal, rgb = mat.inputs['normal']
    color, alpha = mat.inputs['roughness']
    assert rgb == 'RGB' and alpha == 'A'
    assert color.inputs['UVs'] == normal.inputs['UVs']
    assert (color.props['sampler_type'], normal.props['sampler_type']) == ('color', 'normal')
    ar = color.props['texture'].props
    n = normal.props['texture'].props
    assert ar['srgb'] and not n['srgb'] and not ar['compression_no_alpha']
    assert ar['name'].removesuffix('_AR') == n['name'].removesuffix('_N')
    assert 'base' in mat.inputs
    shifted = color.inputs['UVs'][0].props['kind'] == 'Add'
    assert shifted == ('Timber' not in ar['name'] and hasattr(api, 'MaterialExpressionActorPositionWS'))


mel = NS(create_material_expression=lambda mat, kind, x, y: Asset(mat=mat, kind=kind),
         connect_material_expressions=connect,
         connect_material_property=lambda src, out, pin: connect(src, out, src.props['mat'], pin),
         delete_all_material_expressions=lambda mat: mat.inputs.clear(),
         recompile_material=compile_mat)
api = NS(Paths=NS(convert_relative_path_to_full=str, project_dir=lambda: ROOT),
         EditorAssetLibrary=NS(load_asset=assets.get, does_asset_exist=assets.__contains__,
                               save_loaded_asset=lambda *args: True),
         AssetToolsHelpers=NS(get_asset_tools=lambda: NS(create_asset=create, import_asset_tasks=import_maps)),
         AssetImportTask=Asset, Texture2D=Texture, StaticMesh=Mesh, Material=Material, MaterialFactoryNew=Asset,
         MaterialEditingLibrary=mel, LinearColor=lambda *args: args,
         MaterialSamplerType=NS(SAMPLERTYPE_NORMAL='normal', SAMPLERTYPE_COLOR='color'),
         TextureCompressionSettings=NS(TC_NORMALMAP='normal', TC_DEFAULT='default'),
         MaterialProperty=NS(MP_BASE_COLOR='base', MP_NORMAL='normal', MP_ROUGHNESS='roughness'),
         log=print, log_warning=warnings.append)
for name in ('TextureCoordinate', 'ActorPositionWS', 'ComponentMask', 'Multiply', 'Frac', 'Add',
             'TextureSample', 'Constant3Vector'):
    setattr(api, 'MaterialExpression' + name, name)
for entry in entries:
    slots = [Asset(imported_material_slot_name='FBX_' + label) for label in reversed(entry['materials'])]
    assets[entry['destination'] + '/' + entry['asset_name']] = Mesh(static_materials=slots)

assert 'unreal' not in sys.modules
sys.modules['unreal'] = api
try:
    script = runpy.run_path(str(ROOT / 'Editor/RepairNativeArchitecture27.py'))
finally:
    del sys.modules['unreal']
repair = script['repair']
count = repair()
assert count == sum(key in script['SURFACES'] for e in entries for key in e['materials'])
assert not warnings
for entry in entries:
    name = entry['asset_name']
    mesh = assets[entry['destination'] + '/' + name]
    for label, slot in zip(reversed(entry['materials']), mesh.props['static_materials']):
        if label not in script['SURFACES']:
            assert not hasattr(slot, 'mat')
            continue
        expected = label.removeprefix('TM_')
        if label == 'TM_Ash' and name in ('Building_Farm', 'Building_Wood', 'Building_Store'):
            expected = name.removeprefix('Building_') + 'Siding'
        assert slot.mat.props['name'] == 'M27_' + expected
del api.MaterialExpressionActorPositionWS
assert repair() == count and len(warnings) == 5
mesh.props['static_materials'].pop()
try:
    repair()
except RuntimeError as exc:
    assert 'section count changed' in str(exc)
else:
    raise AssertionError('Changed mesh must not be rebound by index')
print('PASS: reversed slots, texture settings, UVs, repeat upgrade, optional phase fallback, invalid mesh.')
