"""Repair the V25 woodland in place from an initialized Unreal Editor.

TMNativeForest uses HISM components. Their materials must contain the instanced
vertex factory permutation before standalone play starts. Both Crown and Leaf
sections in the V25 FBX files contain alpha-cutout cards at every LOD.
"""
import unreal

LIB = unreal.EditorAssetLibrary
MEL = unreal.MaterialEditingLibrary
MP = unreal.MaterialProperty
FOREST = "/Game/Native/ForestV25"
GROUND = "/Game/Native/Materials/M_ThornmereTerrain"
CLIP = 0.5


def _load(name, cls):
    path = FOREST + "/" + name
    obj = LIB.load_asset(path) if LIB.does_asset_exist(path) else None
    if not isinstance(obj, cls):
        raise RuntimeError("Missing V25 asset " + path + ". Run Update-and-Play-V25.cmd first.")
    return obj


def _save(obj):
    if not LIB.save_loaded_asset(obj, False):
        raise RuntimeError("Failed to save " + obj.get_path_name())


def _node(mat, kind, x, y):
    expr = MEL.create_material_expression(mat, getattr(unreal, "MaterialExpression" + kind), x, y)
    if expr is None:
        raise RuntimeError("Cannot create " + kind + " in " + mat.get_path_name())
    return expr


def _scalar(mat, value, x, y):
    expr = _node(mat, "Constant", x, y)
    expr.set_editor_property("r", value)
    return expr


def _output(expr, pin, prop):
    if not MEL.connect_material_property(expr, pin, prop):
        raise RuntimeError("Forest material output unavailable: " + str(prop))


def _has_instanced(mat):
    if hasattr(MEL, "has_material_usage"):
        try:
            return bool(MEL.has_material_usage(mat, unreal.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES))
        except Exception:
            pass
    return bool(mat.get_editor_property("used_with_instanced_static_meshes"))


def _instanced(mat):
    # set_material_usage may legitimately return False when already enabled.
    # Check the stored flag instead of interpreting the return as success.
    usage = unreal.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES
    for name, args in (("set_base_material_usage", (mat, usage, True)),
                       ("set_material_usage", (mat, usage))):
        if _has_instanced(mat):
            return
        setter = getattr(MEL, name, None)
        if setter:
            try:
                setter(*args)
            except Exception as exc:
                unreal.log_warning(name + " unavailable: " + str(exc))
    if not _has_instanced(mat):
        mat.set_editor_property("used_with_instanced_static_meshes", True)
    if not _has_instanced(mat):
        raise RuntimeError("Missing instanced static mesh usage on " + mat.get_name())


def _texture(texture_name, cutout):
    tex = _load(texture_name, unreal.Texture2D)
    edits = {"compression_settings": unreal.TextureCompressionSettings.TC_DEFAULT, "srgb": True}
    if cutout:
        edits["compression_no_alpha"] = False
    changed = False
    for key, value in edits.items():
        if tex.get_editor_property(key) != value:
            tex.set_editor_property(key, value)
            changed = True
    if cutout:
        # Keep leaf density in lower-resolution mip levels while preserving
        # the gaps between branches at strategy-camera distance.
        try:
            threshold = unreal.Vector4(0.0, 0.0, 0.0, CLIP)
            if tex.get_editor_property("alpha_coverage_thresholds") != threshold:
                tex.set_editor_property("alpha_coverage_thresholds", threshold)
                changed = True
            if not tex.get_editor_property("do_scale_mips_for_alpha_coverage"):
                tex.set_editor_property("do_scale_mips_for_alpha_coverage", True)
                changed = True
        except Exception as exc:
            unreal.log_warning("Using default foliage mip coverage: " + str(exc))
    if changed:
        _save(tex)
    return tex


def _forest_material(name, texture_name, cutout):
    tex = _texture(texture_name, cutout)
    path = FOREST + "/" + name
    if LIB.does_asset_exist(path):
        mat = _load(name, unreal.Material)
    else:
        mat = unreal.AssetToolsHelpers.get_asset_tools().create_asset(
            name, FOREST, unreal.Material, unreal.MaterialFactoryNew())
    if not mat:
        raise RuntimeError("Cannot create " + path)
    MEL.delete_all_material_expressions(mat)
    mat.set_editor_property("two_sided", cutout)
    mat.set_editor_property("blend_mode", unreal.BlendMode.BLEND_MASKED if cutout else unreal.BlendMode.BLEND_OPAQUE)
    if cutout:
        try:
            mat.set_editor_property("opacity_mask_clip_value", CLIP)
        except Exception as exc:
            unreal.log_warning("Keeping default clip threshold: " + str(exc))
    # Default lit, two-sided cutouts use the texture alpha directly. No
    # translucent sorting, vertex-color multiplication or special shading path.
    sample = _node(mat, "TextureSample", -540, -180)
    sample.set_editor_property("texture", tex)
    _output(sample, "RGB", MP.MP_BASE_COLOR)
    if cutout:
        _output(sample, "A", MP.MP_OPACITY_MASK)
    _output(_scalar(mat, .80 if cutout else .90, -270, 150), "", MP.MP_ROUGHNESS)
    _output(_scalar(mat, .16, -270, 250), "", MP.MP_SPECULAR)
    _instanced(mat)
    MEL.recompile_material(mat)
    _save(mat)
    if not _has_instanced(mat):
        raise RuntimeError("Instanced usage lost after compiling " + name)
    return mat


def _label(slot):
    labels = []
    for prop in ("imported_material_slot_name", "material_slot_name"):
        try:
            labels.append(str(slot.get_editor_property(prop)).lower())
        except Exception:
            pass
    return " ".join(labels)


def _bind(mesh, trunk, foliage, subsystem):
    slots = mesh.get_editor_property("static_materials")
    if len(slots) < 2:
        raise RuntimeError("Missing separate bark and canopy sections on " + mesh.get_name())
    labels = [_label(slot) for slot in slots]
    bark = {i for i, label in enumerate(labels) if "bark" in label}
    if not bark:
        # Blender emits bark first. An importer that reordered or renamed the
        # bark can still be identified by the explicit canopy names.
        unknown = [i for i, label in enumerate(labels)
                   if not any(word in label for word in ("leaf", "crown", "needle"))]
        if not unknown:
            raise RuntimeError("No bark slot on " + mesh.get_name())
        bark.add(unknown[0])
    canopy = set(range(len(slots))) - bark
    if not canopy:
        raise RuntimeError("No foliage slot on " + mesh.get_name())
    for index in range(len(slots)):
        mesh.set_material(index, trunk if index in bark else foliage)

    # FBX LOD imports sometimes create extra material slots. Keep any valid
    # named remap. Correct a collapsed/invalid section map using the verified
    # V25 source order only when a complete material class is absent.
    for lod in range(mesh.get_num_lods()):
        count = mesh.get_num_sections(lod)
        indices = [subsystem.get_lod_material_slot(mesh, lod, section) for section in range(count)]
        invalid = any(i < 0 or i >= len(slots) for i in indices)
        if count >= 2 and (invalid or bark.isdisjoint(indices) or canopy.isdisjoint(indices)):
            for section in range(count):
                target = min(bark) if section == 0 else min(canopy)
                subsystem.set_lod_material_slot(mesh, target, lod, section)
            indices = [subsystem.get_lod_material_slot(mesh, lod, section) for section in range(count)]
        if count < 2 or bark.isdisjoint(indices) or canopy.isdisjoint(indices):
            raise RuntimeError(f"{mesh.get_name()} LOD {lod} lacks bark or leaf sections: {indices}")
        unreal.log(f"THORNMERE {mesh.get_name()} LOD {lod} slots {indices}, bark {sorted(bark)}")
    _save(mesh)


def _tint_ground():
    # Keep the existing texture blend and use the terrain's seeded RGB paint
    # for large-scale meadow variation across repeated two-metre grass tiles.
    if not LIB.does_asset_exist(GROUND):
        return False
    mat = LIB.load_asset(GROUND)
    source = MEL.get_material_property_input_node(mat, MP.MP_BASE_COLOR)
    if not source:
        return False
    marker = "Thornmere V26 terrain tint"
    if source.get_editor_property("desc") == marker:
        return True
    output = MEL.get_material_property_input_node_output_name(mat, MP.MP_BASE_COLOR)
    if isinstance(source, unreal.MaterialExpressionTextureSample):
        output = "RGB"
    vc = _node(mat, "VertexColor", -600, 940)
    scaled = _node(mat, "Multiply", -350, 940)
    bias = _node(mat, "Add", -100, 940)
    tint = _node(mat, "Multiply", 260, 130)
    tint.set_editor_property("desc", marker)
    # Grass paint spans roughly .08-.26 in linear RGB. A neutral floor
    # retains the fine original texture in the cooler and darker meadows.
    for expr, pin, dest, name in (
        (vc, "", scaled, "A"), (_scalar(mat, 1.55, -600, 1110), "", scaled, "B"),
        (scaled, "", bias, "A"), (_scalar(mat, .57, -360, 1110), "", bias, "B"),
        (source, output or "", tint, "A"), (bias, "", tint, "B")):
        if not MEL.connect_material_expressions(expr, pin, dest, name):
            raise RuntimeError("Terrain tint input unavailable")
    _output(tint, "", MP.MP_BASE_COLOR)
    MEL.recompile_material(mat)
    _save(mat)
    return True


def repair():
    species = {name: _load(name, unreal.StaticMesh) for name in ("Oak", "Beech", "Pine")}
    oak = _forest_material("M26_OakBark", "ForestOakBark", False)
    beech = _forest_material("M26_BeechBark", "ForestBeechBark", False)
    leaves = _forest_material("M26_Leaves", "ForestLeaf", True)
    needles = _forest_material("M26_Needles", "ForestNeedle", True)
    subsystem = unreal.get_editor_subsystem(unreal.StaticMeshEditorSubsystem)
    for name, mesh in species.items():
        _bind(mesh, beech if name == "Beech" else oak, needles if name == "Pine" else leaves, subsystem)
    tinted = False
    try:
        tinted = _tint_ground()
    except Exception as exc:
        unreal.log_warning("Could not apply V26 terrain tint: " + str(exc))
    unreal.log(f"THORNMERE V26 forest materials repaired; terrain tint={tinted}")
    return {"forest_species": len(species), "terrain_tint": tinted}


if __name__ == "__main__":
    repair()
