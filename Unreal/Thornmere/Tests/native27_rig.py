"""Offline control-rig graph contract. Does not execute Unreal's VM."""
from pathlib import Path
from types import SimpleNamespace as NS
import runpy
import sys

ROOT = Path(__file__).resolve().parents[1]
NATIVE = ROOT / 'Source/Thornmere/Native'
native = (NATIVE / 'TMNativeRig27.cpp').read_text()
motion = (NATIVE / 'TMNativeMotion.cpp').read_text()
assert 'TMResolveRigImpact(' in motion and 'RigPose.Joints' in motion
assert 'ResetPoseToInitial(ERigElementType::Bone)' in native
assert 'IsInGameThread()' in native and 'ImpactRig->Evaluate_AnyThread()' in native


class Graph:
    def __init__(self, execute):
        self.execute = execute
        self.links = []
        self.values = {}
        self.units = []

    def add_unit_node(self, unit, method, pos, label, undo):
        assert method == 'Execute' and not undo
        self.units.append(label)
        pins = {
            'entry': (self.execute,),
            'get': ('Item', 'Space', 'bInitial', 'Transform'),
            'set': ('Item', 'Space', 'bInitial', 'Value', 'Weight', 'bPropagateToChildren', self.execute)
        }[unit]
        def find(name):
            path = label + '.' + name
            if name in pins:
                return NS(get_pin_path=lambda: path, get_default_value=lambda: self.values.get(path, ''))
        return NS(find_pin=find)

    def set_pin_default_value(self, path, value, **kwargs):
        self.values[path] = value
        return True

    def add_link(self, source, target, **kwargs):
        self.links.append((source, target))
        return True


def unit(name):
    return NS(static_struct=lambda: name)


class Mesh:
    def get_editor_property(self, prop):
        assert prop == 'skeleton'
        return 'skeleton'


class Rig:
    def __init__(self):
        self.hierarchy = NS(get_controller=lambda: self, contains=lambda key: key.name in self.bones,
                            get_global_transform=lambda joint, initial: joint.name,
                            set_global_transform=lambda key, rest, initial: self.transforms.add((key.name, rest, initial)))
        self.controls = []
        self.transforms = set()
        self.tag = ''

    def import_bones(self, skeleton):
        assert skeleton == 'skeleton'
        self.bones = ('clavicle_l', 'clavicle_r', 'cape_01')

    def add_control(self, name, parent, settings, initial, setup_undo):
        self.controls.append(name)
        return NS(name=name)

    def set_preview_mesh(self, mesh):
        assert isinstance(mesh, Mesh)

    def get_controller(self):
        return graph

    def recompile_vm(self):
        assert len(graph.links) == 6


assert 'unreal' not in sys.modules
for execute in ('ExecutePin', 'ExecuteContext'):
    graph = Graph(execute)
    rig = Rig()
    saved = {'/Game/Native/Humans27/Human_Lord': Mesh()}
    def persist(obj, dirty):
        saved[script['ASSET']] = obj
        return True
    api = NS(EditorAssetLibrary=NS(does_asset_exist=saved.__contains__, load_asset=saved.get,
             make_directory=lambda name: True, get_metadata_tag=lambda obj, key: obj.tag,
             set_metadata_tag=lambda obj, key, val: setattr(obj, 'tag', val),
             save_loaded_asset=persist, load_blueprint_class=saved.get),
        ControlRigBlueprintFactory=NS(create_new_control_rig_asset=lambda path: rig),
        RigUnit_BeginExecution=unit('entry'), RigUnit_GetTransform=unit('get'), RigUnit_SetTransform=unit('set'),
        RigControlType=NS(EULER_TRANSFORM=1), RigControlAnimationType=NS(ANIMATION_CONTROL=1),
        RigControlSettings=NS, RigElementType=NS(BONE=0), RigElementKey=NS, EulerTransform=NS,
        RigHierarchy=NS(make_control_value_from_euler_transform=lambda value: value),
        LinearColor=lambda *args: args, Vector2D=lambda *args: args,
        BlueprintEditorLibrary=NS(compile_blueprint=lambda obj: True), SkeletalMesh=Mesh,
        ControlRigBlueprint=Rig, log=lambda msg: None)
    sys.modules['unreal'] = api
    try:
        script = runpy.run_path(str(ROOT / 'Editor/RepairNativeRig27.py'))
    finally:
        del sys.modules['unreal']
    assert script['repair']() == script['repair']()
    assert len(graph.units) == 7 and len(rig.controls) == 3
    assert script['ASSET'] + '.CR_ThornmereImpact27_C' in native
    last = 'ImpactForward'
    for bone, control, weight, _ in script['JOINTS']:
        assert f'TEXT("{bone}")' in native and f'TEXT("{control}")' in native
        assert (control, bone, True) in rig.transforms and (control, bone, False) in rig.transforms
        node = 'Apply_' + bone
        assert (last + '.' + execute, node + '.' + execute) in graph.links
        assert ('Read_' + control + '.Transform', node + '.Value') in graph.links
        assert float(graph.values[node + '.Weight']) == weight
        last = node
print('PASS: V27 impact graph, both execution pin variants, 3 controls, 6 links, repeat import and native bridge.')
