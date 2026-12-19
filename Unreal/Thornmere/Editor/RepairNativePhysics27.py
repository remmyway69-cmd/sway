"""Generate and validate the V27 shared ragdoll in the full Unreal Editor.

Run after RepairNativePeople27. A single unarmed source avoids fitting collision
to blades, shields, arrows and cloth. Gameplay enables simulation only on the
spine subtree, keeping the animated pelvis and feet under controller authority.
"""
import unreal

LIB = unreal.EditorAssetLibrary
DEST = "/Game/Native/Humans27"
RIG = "/Game/Native/Humans/Human_Villager_Skeleton"
PACKAGE = DEST + "/PA_Thornmere27"
TORSO = ("spine_01", "spine_02")
MESH_NAMES = tuple("Human_" + role + variant for role in ("Villager", "Lord", "Guard", "Archer")
                   for variant in ("", "_B"))


def _load(path, cls):
    obj = LIB.load_asset(path) if LIB.does_asset_exist(path) else None
    if not isinstance(obj, cls):
        raise RuntimeError("V27 physics needs " + path + ". Check the People import.")
    return obj


def _save(obj):
    if not LIB.save_loaded_asset(obj, False):
        raise RuntimeError("Could not save " + obj.get_path_name())


def _editor(module, subsystem):
    # UE lazy-loads PhysicsAssetEditor on first use. The unattended launcher
    # never opens PhAT, so request the module before looking up its UClass.
    if hasattr(unreal, "load_module"):
        try:
            unreal.load_module(module)
        except Exception as exc:
            unreal.log_warning(f"{module} load returned {exc}. Checking existing API.")
    cls = getattr(unreal, subsystem, None)
    if cls is None:
        return None
    if module == "SkeletalMeshEditor":  # Static methods are available directly.
        return cls
    try:
        return unreal.get_editor_subsystem(cls)
    except Exception as exc:
        unreal.log_warning(f"{module} unavailable: {exc}. Inspecting body subobjects.")
        return None


def _check_meshes(editor):
    skeleton = _load(RIG, unreal.Skeleton)
    meshes = []
    for name in MESH_NAMES:
        mesh = _load(DEST + "/" + name, unreal.SkeletalMesh)
        if mesh.get_editor_property("skeleton") != skeleton:
            raise RuntimeError(name + " does not use the Thornmere skeleton")
        if hasattr(editor, "get_bone_parent"):
            for child, parent in (("spine_01", "pelvis"), ("spine_02", "spine_01"),
                                  ("neck_01", "spine_02"), ("head", "neck_01")):
                actual = str(editor.get_bone_parent(mesh, child)).lower()
                if actual != parent:
                    raise RuntimeError(f"{name} expects {child} under {parent}, got {actual}")
        meshes.append(mesh)
    return meshes


def _create(editor, mesh):
    if LIB.does_asset_exist(PACKAGE):
        return _load(PACKAGE, unreal.PhysicsAsset)
    # Unlike a bare PhysicsAsset factory this utility auto-fits bodies and
    # constraints using FBX defaults. Defer assignment until after validation.
    try:
        asset = editor.create_physics_asset(mesh, False, 0)
    except TypeError:
        asset = editor.create_physics_asset(mesh, False)
    if not isinstance(asset, unreal.PhysicsAsset):
        raise RuntimeError("Could not fit a PhysicsAsset to Human_Villager LOD 0")
    generated = asset.get_path_name().split(".")[0]
    if not generated.startswith(DEST + "/"):
        raise RuntimeError("Unexpected physics asset location: " + generated)
    return asset


def _legacy_children(asset, property_name, class_name):
    # Some UE builds expose the body arrays to Python. Others only expose
    # the individual instanced subobjects, whose direct outer is the asset.
    try:
        return list(asset.get_editor_property(property_name))
    except Exception:
        cls = getattr(unreal, class_name, None)
        if not cls:
            cls = unreal.load_class(None, "/Script/Engine." + class_name)
        if not cls or not hasattr(unreal, "ObjectIterator"):
            raise RuntimeError("Physics asset body inspection unavailable for " + class_name)
        return [obj for obj in unreal.ObjectIterator(cls) if obj.get_outer() == asset]


def _validate(asset, phat):
    flag = unreal.PhysicsType.PHYS_TYPE_KINEMATIC
    inspect = all(hasattr(phat, method) for method in (
        "get_body_count", "get_body_bone_name", "get_constraint_count",
        "set_body_physics_type", "get_body_physics_type"))
    if inspect:
        names = [str(phat.get_body_bone_name(asset, index)).lower()
                 for index in range(phat.get_body_count(asset))]
        constraints = phat.get_constraint_count(asset)
    else:
        bodies = _legacy_children(asset, "skeletal_body_setups", "SkeletalBodySetup")
        names = [str(body.get_editor_property("bone_name")).lower() for body in bodies]
        constraints = len(_legacy_children(asset, "constraint_setup", "PhysicsConstraintTemplate"))
    drive = next((bone for bone in TORSO if bone in names), None)
    if "pelvis" not in names or not drive or not constraints:
        raise RuntimeError(f"Cannot anchor the V27 upper body: {names}, constraints={constraints}")
    if inspect and hasattr(phat, "get_constraint_bone_names"):
        pairs = [tuple(str(n).lower() for n in phat.get_constraint_bone_names(asset, i))
                 for i in range(constraints)]
        if not any("pelvis" in pair and drive in pair for pair in pairs):
            raise RuntimeError(f"Missing pelvis-to-{drive} constraint: {pairs}")
    hip = names.index("pelvis")
    if inspect:
        phat.set_body_physics_type(asset, hip, flag)
        pinned = phat.get_body_physics_type(asset, hip) == flag
    else:
        bodies[hip].set_editor_property("physics_type", flag)
        pinned = bodies[hip].get_editor_property("physics_type") == flag
    if not pinned:
        raise RuntimeError("The V27 pelvis did not remain kinematic")
    return {"body_names": names, "constraints": constraints, "anchor": "pelvis",
            "drive_root": drive, "kinematic": True}


def repair():
    editor = _editor("SkeletalMeshEditor", "SkeletalMeshEditorSubsystem")
    if not hasattr(editor, "create_physics_asset"):
        raise RuntimeError("Run V27 in the full Unreal Editor with SkeletalMeshEditor enabled.")
    meshes = _check_meshes(editor)
    phat = _editor("PhysicsAssetEditor", "PhysicsAssetEditorSubsystem")
    asset = _create(editor, meshes[0])
    report = _validate(asset, phat)
    # Only give a validated asset its durable name. Otherwise an interrupted
    # or invalid creation would block all future retries with a stale package.
    if asset.get_path_name().split(".")[0] != PACKAGE:
        if not LIB.rename_asset(asset.get_path_name(), PACKAGE):
            raise RuntimeError("Could not name the newly generated PhysicsAsset")
        asset = _load(PACKAGE, unreal.PhysicsAsset)
    _save(asset)
    for mesh in meshes:
        if mesh.get_editor_property("physics_asset") == asset:
            continue
        if hasattr(editor, "assign_physics_asset"):
            if not editor.assign_physics_asset(mesh, asset):
                raise RuntimeError("Incompatible V27 PhysicsAsset for " + mesh.get_name())
        else:
            mesh.set_editor_property("physics_asset", asset)
        if mesh.get_editor_property("physics_asset") != asset:
            raise RuntimeError("V27 PhysicsAsset assignment failed on " + mesh.get_name())
        _save(mesh)
    report.update(meshes=len(meshes), asset=PACKAGE)
    unreal.log("THORNMERE V27 PHYSICS " + str(report))
    return report
