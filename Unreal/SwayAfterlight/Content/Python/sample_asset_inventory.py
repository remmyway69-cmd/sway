"""List local migrated assets that can be used with Afterlight's configurable art slots."""
import unreal
from pathlib import Path

registry = unreal.AssetRegistryHelpers.get_asset_registry()
items = registry.get_assets_by_path("/Game", recursive=True)
wanted = {"StaticMesh", "SkeletalMesh", "AnimBlueprint", "NiagaraSystem", "SoundWave", "SoundCue", "MetaSoundSource", "Material", "MaterialInstanceConstant"}
lines = ["AFTERLIGHT LOCAL ASSET INVENTORY", "Copy the object path into Config/DefaultGame.ini [Afterlight.Assets].", "For AnimBlueprint use the generated class path ending in _C.", ""]
for item in sorted(items, key=lambda a: str(a.package_name)):
    kind = str(item.asset_class_path.asset_name)
    if kind not in wanted:
        continue
    path = str(item.package_name) + "." + str(item.asset_name)
    if kind == "AnimBlueprint":
        path += "_C"
    lines.append(f"{kind}\t{path}")
saved = Path(unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_saved_dir()))
saved.mkdir(parents=True, exist_ok=True)
result = saved / "AfterlightSampleAssets.txt"
result.write_text("\n".join(lines), encoding="utf-8")
unreal.log(f"Afterlight inventory: {result} ({len(lines)-4} matching assets)")
