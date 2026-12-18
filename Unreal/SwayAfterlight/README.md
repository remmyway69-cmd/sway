# SWAY: Afterlight — Founders Update (Unreal Engine 5.9)

## Founders update

This gameplay update adds six staged contracts, upgradeable equipment, resource-dependent settlement production, farmer/medic/guard jobs, morale and overnight raid consequences, deterministic variable loot, persistent defeated enemies, AI attack telegraphs, sneaking, dodging and a closer third-person camera. Markets, sidewalks, street fixtures, urban towers and in-world markers make the starting district denser. Press Tab for the journal and F7 to claim completed contracts. Ctrl toggles stealth; Alt dodges; C crafts at a trading post; P cycles nearby recruited settler work; U upgrades the settlement. The new save slot is AfterlightDirectorV3.sav; the old save is not overwritten.

**Actual Epic sample assets are not included.** [Sample integration guide](SAMPLE-INTEGRATION.md) documents all 24 requested samples and how to connect locally migrated art, animation, Niagara and sound assets. Run Content/Python/sample_asset_inventory.py inside Unreal to list asset object paths. UE 5.9 compilation and gameplay have not been verified here.


An original stylized survival and settlement game. The existing GitHub Pages browser game is not changed by this project. The former small Unreal village has been replaced by a geographically inspired, compressed national sandbox. The 37 × 25 kilometre grid has 925 one-kilometre cells (bounding area, not an accurate border), 32 regional hubs and 384 simulated citizens. Only the nine nearby cells are loaded, using custom runtime chunk streaming rather than World Partition. The map is fictional, with stylized urban, desert, highland, industrial, tropical and coastal districts; it is not a GPS/road/terrain replica.

![Original Blender asset preview, not Unreal gameplay](Art/asset-preview.jpg)

*Blender render of the included original models, not an in-engine screenshot.*

## Windows quick start / "project does not have any source code"

1. [Download the **whole repository ZIP**](https://github.com/remmyway69-cmd/sway/archive/refs/heads/main.zip), right-click it and choose **Extract All**.
2. Open the extracted `sway-main/Unreal/SwayAfterlight` folder. It must contain the `.uproject` file **and** `Source`, `Config`, `Art`, and `Content` folders. Do not download just the project file.
3. Double-click `Build-and-Open.cmd`. It checks required C++ files and calls Unreal's build script directly, so generating a Visual Studio solution by right-clicking the project is not required. It detects UE 5.9 in common folders and asks for the engine installation path if necessary. Install Visual Studio 2022 with the Game development with C++ workload and Windows SDK first.
4. If the build fails, send the generated `Afterlight-build.log` for diagnosis. If it succeeds, Unreal Editor launches. On the first launch, use **Tools > Execute Python Script** and select `Content/Python/setup_afterlight.py` as described below.
5. If you want a Visual Studio solution anyway, right-click the extracted `.uproject` and generate project files once the full source folder is present.

This helper is a Windows batch script; it has been statically checked in the development workspace but cannot be executed here because Windows Unreal Engine is unavailable.

## Requirements and setup (Windows)

- Unreal Engine **5.9** (Epic Games Launcher).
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
| M / [ / ] / Enter | Open country map / select region / fast travel (50 scrap) |
| T | Talk to nearby citizen, learn their job, activity, personality, health, cash and trust |
| B / N | Buy food/water from merchant / sell five timber |
| K | Complete paid work shift near working citizen |
| R / Y | Rest near your cabin / wash using water |
| Escape | Close the map or social club |
 
## Mexico expansion systems

- 32 named hubs (one for each of Mexico's federal entities), linked by a continuous procedural road grid and fast travel. Biomes, roadside hamlets, farmland, ponds, tree density, and urban/industrial rows change by region.
- Persistent citizen records: name, occupation, personality, family, food supply, hunger, thirst, hygiene, energy, mood, health, money, trust and interaction counts. Schedule-driven sleep, work, shopping, washing, recovery, and socializing; family pairs share supplies. Their needs and wages update even outside loaded regions.
- Visible citizen characters walk to their assigned locations; avoid obstacles using local traces, and flee nearby infected. Hire them when trust and housing allow. Traders have limited inventories and cash.
- Expanded life/economy loop: trade, paid work, relationship memory, fatigue, hygiene, resting, weather-dependent lighting and daily income. Time advances during travel and work shifts.
- Persistent Founders save slot: `AfterlightDirectorV3.sav`, separate from the old version.
 
## First session

Start with supplies and timber. Move towards the roadside buildings and supply crates to forage; collect wood from trees, then find open land off the road before placing a farm and cabin. Infected wander and pursue when they detect players. Sprinting increases their detection distance. Recruit survivors when there is housing. Daily settlement production consumes food and produces income. The optional card game uses credits that cannot be purchased or redeemed.

## Source and original art

- `Source/SwayAfterlight/`: C++ gameplay, Chaos character movement and physical crates, camera, HUD, saving, infected, crafting-like construction, settlement production, and blackjack.
- `Art/FBX/`: eight generated original meshes with material slots. No borrowed game assets.
- `Art/generate_assets.py`: reproducible Blender 4.3 source.
- `Content/Python/setup_afterlight.py`: repeatable editor import/bootstrap.
- `Config/`: default game mode, map, rendering and input.

**Prototype limitations:** No Unreal installation was available in the development workspace, so the project is source-only and has not been compiled in Unreal or packaged. FBX generation has been tested in Blender. Character models are stylized static meshes with procedural bobbing rather than rigged skeletal animation; Citizen behavior uses rule-based simulation and simple local steering; it is not a full navmesh, Mass AI or human-level intelligence. Named family groups share supplies, but there are no full dialogue trees, romance, or detailed genealogy. Recruits have persistent job state and settlement income but do not relocate to a custom base yet. Houses are exterior models, vans are props (fast travel is implemented, driving is not), and weather modifies lighting and hygiene rather than rendering rainfall. Map cells have flat colored terrain and simplified landmarks, not real elevation or satellite data. Real interiors, government and emergency services, clothing customization and World Partition are future work. This is not yet a AAA production build. Imported material appearance can differ between Blender and Unreal. To reset progress, delete the AfterlightDirectorV3.sav file under the project's Saved/SaveGames folder.
