"""Build an editable Forward Solve graph for the native impact overlay.

The runtime supplies global transform controls on an unbound reference rig.
Rotation alone enters the pose proxy, preserving the authored root and stride.
"""
import unreal

ASSET = '/Game/Native/Rigs/CR_ThornmereImpact27'
LIB = unreal.EditorAssetLibrary
JOINTS = (
    ('clavicle_l', 'Impact_L', .74, (.16, .48, 1.0)),
    ('clavicle_r', 'Impact_R', .74, (1., .24, .12)),
    ('cape_01', 'Impact_Cape', .83, (.95, .72, .16)),
)


def _pin(node, *names):
    for name in names:
        pin = node.find_pin(name)
        if pin:
            return pin.get_pin_path()
    raise RuntimeError(f'Missing {names} pin on {node.get_node_path()}')


def _connect(controller, source, target):
    if not controller.add_link(source, target, setup_undo_redo=False):
        raise RuntimeError(f'Cannot link {source} to {target}')


def _unit(controller, unit, label, x, y):
    node = controller.add_unit_node(unit.static_struct(), 'Execute', unreal.Vector2D(x, y), label, False)
    if not node:
        raise RuntimeError('Cannot create impact node ' + label)
    return node


def _default(controller, node, name, text):
    pin = node.find_pin(name)
    if not pin:
        raise RuntimeError(f'Cannot find {name} on {node.get_node_path()}')
    if str(pin.get_default_value()).lower() == text.lower():
        return
    if not controller.set_pin_default_value(pin.get_pin_path(), text, setup_undo_redo=False):
        raise RuntimeError('Cannot set ' + pin.get_pin_path() + ' to ' + text)


def _build(rig, mesh):
    rig.set_preview_mesh(mesh)
    hierarchy = rig.hierarchy
    editor = hierarchy.get_controller()
    editor.import_bones(mesh.get_editor_property('skeleton'))
    controller = rig.get_controller()
    last = _unit(controller, unreal.RigUnit_BeginExecution, 'ImpactForward', -400, 0)
    for i, (bone, control, weight, color) in enumerate(JOINTS):
        joint = unreal.RigElementKey(type=unreal.RigElementType.BONE, name=bone)
        if not hierarchy.contains(joint):
            raise RuntimeError('Missing Thornmere bone ' + bone)
        rest = hierarchy.get_global_transform(joint, initial=True)
        settings = unreal.RigControlSettings(
            animation_type=unreal.RigControlAnimationType.ANIMATION_CONTROL,
            control_type=unreal.RigControlType.EULER_TRANSFORM, display_name=control,
            shape_visible=True, shape_name='Circle_Thin', shape_color=unreal.LinearColor(*color, 1.))
        initial = unreal.RigHierarchy.make_control_value_from_euler_transform(unreal.EulerTransform())
        key = editor.add_control(control, unreal.RigElementKey(), settings, initial, setup_undo=False)
        if str(key.name) != control:
            raise RuntimeError('Unexpected control key ' + str(key))
        hierarchy.set_global_transform(key, rest, initial=True)
        hierarchy.set_global_transform(key, rest, initial=False)
        x = i * 660
        getter = _unit(controller, unreal.RigUnit_GetTransform, 'Read_' + control, x - 255, 305)
        setter = _unit(controller, unreal.RigUnit_SetTransform, 'Apply_' + bone, x + 40, 0)
        _default(controller, getter, 'Item', f'(Type=Control,Name="{control}")')
        _default(controller, setter, 'Item', f'(Type=Bone,Name="{bone}")')
        for node in (getter, setter):
            _default(controller, node, 'Space', 'GlobalSpace')
            _default(controller, node, 'bInitial' if node.find_pin('bInitial') else 'Initial', 'False')
        _default(controller, setter, 'Weight', f'{weight:.6f}')
        prop = 'bPropagateToChildren' if setter.find_pin('bPropagateToChildren') else 'PropagateToChildren'
        _default(controller, setter, prop, 'True')
        _connect(controller, _pin(getter, 'Transform', 'Value'), _pin(setter, 'Value', 'Transform'))
        _connect(controller, _pin(last, 'ExecutePin', 'ExecuteContext'),
                 _pin(setter, 'ExecutePin', 'ExecuteContext'))
        last = setter
    rig.recompile_vm()
    unreal.BlueprintEditorLibrary.compile_blueprint(rig)


def repair():
    if LIB.does_asset_exist(ASSET):
        rig = LIB.load_asset(ASSET)
        # A retry for another upgrade step must not overwrite an edited rig.
        if not isinstance(rig, unreal.ControlRigBlueprint) or LIB.get_metadata_tag(rig, 'ThornmereRig') != '27':
            raise RuntimeError('Existing, unrecognized rig at ' + ASSET)
    else:
        mesh = next((LIB.load_asset(path) for path in ('/Game/Native/Humans27/Human_Lord',
                     '/Game/Native/Humans/Human_Lord') if LIB.does_asset_exist(path)), None)
        if not isinstance(mesh, unreal.SkeletalMesh):
            raise RuntimeError('Import the Thornmere human skeleton first.')
        LIB.make_directory('/Game/Native/Rigs')
        rig = unreal.ControlRigBlueprintFactory.create_new_control_rig_asset(ASSET)
        if not rig:
            raise RuntimeError('Cannot create ' + ASSET)
        _build(rig, mesh)
        LIB.set_metadata_tag(rig, 'ThornmereRig', '27')
        if not LIB.save_loaded_asset(rig, False):
            raise RuntimeError('Cannot save ' + ASSET)
    if not LIB.load_blueprint_class(ASSET):
        raise RuntimeError('No generated Control Rig class at ' + ASSET)
    unreal.log('THORNMERE V27 Control Rig ready: ' + ASSET)
    return {'asset': ASSET, 'controls': len(JOINTS)}


if __name__ == '__main__':
    repair()
