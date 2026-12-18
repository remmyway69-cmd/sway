# Afterlight: sample integration and art direction

This project is an original single-player survival/settlement game. Its source upgrade uses design ideas from Epic's learning projects; the sample projects themselves are not bundled and have not been imported or tested here. Install compatible versions through Epic Games Launcher > Unreal Engine > Fab Library. Check the terms for each item. Keep sample projects separate and migrate only the assets you need, not their entire project configuration.

## First playable target

Start with a compact, visually coherent urban district: terracotta, concrete, amber street fixtures, roofed markets, industrial towers, roadside supply sites. The remaining 32 regions stay procedural. A finished hero, locomotion, richer city props and polished effects matter more than adding thousands of low-detail objects.

## Connect actual sample content

1. In the source sample project's Content Browser, select the meshes, materials, animations, sounds or Niagara systems you want. Right-click > Asset Actions > Migrate. Review all dependencies and choose the Afterlight project's **Content** directory. Do not move .uasset files individually. Don't overwrite an unrelated asset with the same name.
2. Open Afterlight. Tools > Execute Python Script > `Content/Python/sample_asset_inventory.py`. The script writes `Saved/AfterlightSampleAssets.txt` with local asset object paths and types. It does not copy or download any content.
3. Close Unreal, then open `Config/DefaultGame.ini` in Notepad. Under `[Afterlight.Assets]`, enter the desired asset paths (see examples below). Blank keys retain the built-in models. Restart the editor and Play.
4. Test scale, collision hulls, skeletal compatibility, material shaders, root motion and animation behavior. Static meshes must have appropriate centimeter scale/pivot and collision. For character assets, use a compatible skeletal mesh and a locomotion animation blueprint that reads character velocity, rather than a sample-specific player class. Retarget animations using Unreal's IK retargeting workflow as needed. Animation classes must use the generated class path ending in `_C`.
5. For packaging, add each migrated asset directory to Packaging > Additional Asset Directories to Cook. Runtime string references alone are not a guarantee of cooking. Do not redistribute an entire sample project.

Examples (illustrative only; use the actual paths from your installed content):

```ini
[Afterlight.Assets]
SM_Cabin=/Game/MyMigratedAssets/SM_House.SM_House
PlayerSkeletalMesh=/Game/MyMigratedAssets/SK_Hero.SK_Hero
PlayerAnimClass=/Game/MyMigratedAssets/ABP_Hero.ABP_Hero_C
HitFX=/Game/MyMigratedAssets/NS_Impact.NS_Impact
HitSound=/Game/MyMigratedAssets/S_Impact.S_Impact
```

Character roles: Player, Citizen, Infected each have SkeletalMesh and AnimClass keys. Both must resolve; otherwise the static model remains. Static slots: SM_Survivor, SM_Infected, SM_Cabin, SM_Farm, SM_TradePost, SM_Van, SM_Crate, SM_Tree. Effects/sound slots: HitFX, HitSound, LootFX, LootSound, BuildFX, BuildSound. Effects should be short non-looped systems.

## Sample-by-sample production roadmap

| Sample | Planned role in Afterlight | Integration status |
|---|---|---|
| Cropout | resource chains, job assignment, colony progression | original simplified economy in C++; no sample code imported |
| Lyra | camera, input, combat responsiveness, feedback | original combat/dodge and input; future GAS and multiplayer |
| Project Titan | distinctive regional world assets and environmental composition | static asset slots ready; actual environment not migrated |
| Parrot Game Sample | camera readability, stylized character silhouette and movement | original camera and feedback; no sample assets |
| Zebra Sample | stylized rigged character workflows | skeletal/animation slots; DMC/rigging not imported |
| City Sample | urban blocks, vehicles, crowds | district geometry and static mesh slots; traffic/Mass not integrated |
| Game Animation Sample | locomotion, transitions, traversal | skeletal/animation slots; retargeting and motion matching require local setup |
| MetaHuman Crowd Sample | visual diversity, crowd LOD and avoidance | original citizen schedules; Mass crowd integration deferred |
| MetaHuman Vampire Character Asset | stylized hero/infected character | optional skeletal slots; asset not included |
| Sports Broadcast: Motion Design Sample | clear, animated HUD transitions and layout | original HUD/journal; Motion Design not integrated |
| Niagara Examples Pack | impact, looting and construction VFX | Niagara triggers and asset slots wired; migrate actual systems locally |
| A-COM Animation Sample | stylized animation and expressive movement | optional compatible animation blueprint; assets not included |
| Cassini Sample | procedural modular placement | original deterministic districts; PCG graphs not imported |
| Automotive Substrate Materials | vehicle and environment surfaces | migrate materials onto meshes in editor; Substrate not forced |
| Electric Dreams Env | vegetation and biome composition | static tree mesh slot; actual PCG jungle not imported |
| Mutable Sample | appearance variation and customization | future; existing character slots are not Mutable |
| ML Deformer Sample | deformation and high-quality hero animation | future; requires compatible rig/trained model |
| Content Examples | physics, audio, material and animation recipes | reference and optional migrated assets; existing Chaos movement/props |
| Meerkat Demo | groom and character rendering studies | reference only; no groom integration |
| ICVFX Production Test | cinematics and render staging | reference only; no special hardware required for gameplay |
| In-Camera VFX Example | environmental lighting and virtual production | reference only |
| Valley of the Ancient | cinematic world, Lumen, art and traversal | original Lumen/SM6 configuration; World Partition and motion warping deferred |
| Slay Animation Sample | expressive cinematic character animation | compatible animation asset slots; cinematic content not included |
| Pixel Streaming Demo | eventual browser streaming of packaged Unreal build | deployment only; requires packaged build and GPU streaming infrastructure |
| Virtual Studio | cinematic camera production workflows | reference only; no studio/SDI hardware integration |

Official starting points:
- https://dev.epicgames.com/documentation/unreal-engine/samples-and-tutorials-for-unreal-engine
- https://dev.epicgames.com/documentation/unreal-engine/sample-game-projects-for-unreal-engine
- https://dev.epicgames.com/documentation/unreal-engine/migrating-assets-in-unreal-engine

## Acceptance checks (on Windows UE 5.9)
- Build-and-Open.cmd completes, run setup_afterlight.py, load Afterlight, Play.
- Walk with WASD, toggle camera V, sneak Ctrl, dodge Alt; verify stamina and attack telegraph.
- Loot three locations and claim reward via Tab then F7; build a cabin, defeat infected, recruit a settler, complete subsequent contracts.
- Craft at your trading post (C), assign nearby recruited settler (P), upgrade settlement (U).
- Save F5, restart, verify resources, contract progress, defeated enemy IDs and buildings persist.
- Migrate one static mesh and choose its path; restart to verify replacement. Repeat with a compatible skeletal mesh/AnimBP and a Niagara effect.
- Test performance after district spawn and travel to several regional hubs. No build or performance test has been run on UE 5.9 in the development workspace.
