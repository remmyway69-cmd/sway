# SWAY: Afterlight — Unreal Engine anime survival

An original stylized survival and settlement game. The existing GitHub Pages browser game is not changed by this project.

![Original Blender asset preview, not Unreal gameplay](Art/asset-preview.jpg)

*Blender render of the included original models, not an in-engine screenshot.*

## Requirements and setup (Windows)

- Unreal Engine **5.4** (Epic Games Launcher).
- Visual Studio 2022, with the **Game development with C++** workload and Windows SDK.
- Extract or clone the full repository. Open `Unreal/SwayAfterlight/SwayAfterlight.uproject`. If prompted, permit UE to rebuild the project module. Alternatively, right-click the project, generate Visual Studio project files, then build the **Development Editor / Win64** target.
- On the first launch, if the startup map does not exist, open a blank level. Enable Python Editor Script Plugin and Editor Scripting Utilities if the editor requests a restart.
- In the editor select **Tools → Execute Python Script** and choose `Content/Python/setup_afterlight.py` from this project. It imports the eight supplied original FBX assets, creates a world material and prepares `/Game/Maps/Afterlight`.
- Open that map and press **Play**. The game mode creates the town, road network, supply crates, vehicles, trees and infected at runtime.
- To package: first run setup, then make sure Afterlight is the selected Game Default Map. Use Unreal's Platforms → Windows → Package Project. Include `/Game/Afterlight` in Project Settings → Packaging → Additional Asset Directories to Cook, because meshes load at runtime.

## Controls

| Input | Action |
|---|---|
| WASD / mouse | Move / orbit |
| Shift / Space | Sprint / jump |
| E / left mouse | Scavenge nearby objects / melee |
| 1 / 2 / 3 | Eat / drink / bandage |
| V | Toggle wide overhead camera |
| F1 / F2 / F3 | Place a cabin / farm / trading post in front of you |
| F4 / F5 | Recruit a survivor / save |
| F6 | Open/close the fictional-credit social club |
| G / H / J | Deal / hit / stand |
 
## First session

Start with supplies and timber. Move towards the roadside buildings and supply crates to forage; collect wood from trees, then find open land off the road before placing a farm and cabin. Infected wander and pursue when they detect players. Sprinting increases their detection distance. Recruit survivors when there is housing. Daily settlement production consumes food and produces income. The optional card game uses credits that cannot be purchased or redeemed.

## Source and original art

- `Source/SwayAfterlight/`: C++ gameplay, Chaos character movement and physical crates, camera, HUD, saving, infected, crafting-like construction, settlement production, and blackjack.
- `Art/FBX/`: eight generated original meshes with material slots. No borrowed game assets.
- `Art/generate_assets.py`: reproducible Blender 4.3 source.
- `Content/Python/setup_afterlight.py`: repeatable editor import/bootstrap.
- `Config/`: default game mode, map, rendering and input.

**Prototype limitations:** No Unreal installation was available in the development workspace, so the project is source-only and has not been compiled in Unreal or packaged. FBX generation has been tested in Blender. Character models are stylized static meshes with procedural bobbing rather than rigged skeletal animation; AI is a simple direct pursuit/wander prototype, not a full navigation system. Houses are exterior models, vans are props, and recruits are currently represented by settlement counts. This is not yet a AAA production build. Imported material appearance can differ between Blender and Unreal. To reset progress, delete the AfterlightSaveV1.sav file under the project's Saved/SaveGames folder.
