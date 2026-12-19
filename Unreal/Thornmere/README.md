# Thornmere · Native Realm V27

**Windows · Unreal Engine 5.9** · [Installation and troubleshooting](V27-Install.txt)

If V26 is already working, back up the project and close Unreal, Live Coding and the game. Merge the contents of the V27 patch into the folder containing `Thornmere.uproject`, replacing matching files. Keep Content and Saved. Run **Update-and-Play-V27.cmd**. It builds, imports and checks gameplay before launch. For a fresh checkout, complete the base, V25 and V26 installations below first.

### First ten minutes

- **Run the farm.** Press Enter at the title, then **2 → G → Enter** to place a farm. Move anyone standing inside it. Once construction finishes, select a villager and right-click the farm. Each of two occupied posts adds three food per day if the worker arrives. Woodcutters give three timber per worker and stores give one crown. A ground order releases a worker. Saved realms remember assignments.
- **Prepare for day four.** Grow to three cottages and two defenders. Recruit with **M** or **Shift+M**. Use **T** for escort, **V** to trade or heal, and **F** to fight as the lord. Defend your hall, build a tower and finish the charter.
- **Learn the timing.** At the title, **J** starts a practice duel. Close in, click or press **X**, and step out of reach during an enemy wind-up. Press **J** to reset. Practice never saves over your settlement.
- **Use Tab for controls** during play. **P** opens pause. Then press **S** to save or **L** to load. On the title and defeat screens **L** loads directly. **Y** hides the HUD. **7 / 8 / 9** select Low, Balanced or High. **I** toggles Lumen and **N** toggles sound.

### What's in this patch

Eight human meshes across four roles, an armed idle clip, a hearth lantern, weathered timber and roofing surfaces, forest material updates, staged farm plots, moonlight and a limited number of local lights. Directional hit reactions combine an animated torso with short physical responses on supported nearby characters. An optional Control Rig handles shoulders and the cape. The native pose remains available if the rig or physics import fails.

[Character models](Tests/native27_people_preview.jpg) · [Building surfaces](Tests/native27_architecture_preview.png) · Both previews were rendered in Blender.

Run **Verify-V27.cmd** to force a fresh gameplay check. The report at `Saved/Thornmere-v27-smoke.txt` includes lighting settings and which practice reaction path ran. Check for a partial import separately. The gameplay checks do not measure visual quality or frame rate. Earlier browser release notes below describe the separate Valley game.

## Native Realm V26 (historical controls)

## Update a working V25 project

Close Unreal Editor, Live Coding and the game. Back up the project. Extract the V26 patch into the directory containing `Thornmere.uproject` and replace matching files. Keep your existing assets and saves. Run **Verify-V26.cmd** first. After a gameplay PASS, run **Update-and-Play-V26.cmd**. See [V26-Install.txt](V26-Install.txt) for the exact controls, test report and error logs. For a fresh project, complete the base installation below, then V25, then V26. Close the game between each step.

**Try the first farm.** Press Enter at the menu, then **2**, **G**, **Enter**. The site finder pins an affordable plot. Rotate with R, release the plot with WASD or cancel with right-click. You can place while paused. Resume time and keep the footprint clear for construction to finish.

**Campaign.** Establish a farm, expand to three cottages and two defenders, build a tower and survive a raid, then hold two raids with ten people and twelve food. Each milestone pays once. The valley stays playable after the last one. Defend at least one town centre. Raiders arrive from day four at three-day intervals if the prior wave is cleared. Use V for the market and F5/F9 to save or load.

**Presentation.** Six new authored human motion clips, revised animal movement, smoother camera controls, masked woodland materials, meadow meshes, character and building surface maps and sixteen original sound cues. This Windows source update focuses on the single-player realm. The browser edition retains its separate network modes and other features.

**Verification scope.** The standalone check exercises gameplay inside your local Unreal build. Look for a fresh `Saved/Thornmere-smoke.txt` and check the console for separate asset warnings. The development host ran portable C++ rules, source checks, asset checks and mocked import tests. Unreal compilation, visuals and input still need Windows verification.

## Base project and earlier installation steps

**Native Unreal Engine 5.9 migration — Windows desktop.** This is a new local-play prototype of our original medieval strategy game. It no longer renders the HTML game in a WebBrowser widget. The 480 × 480 m seeded native valley, terrain collision, daylight, native skeletal characters and animals, building construction, economy, militia and frontier raids are implemented in C++.

## V25 patch for existing V24 installations

Extract the distributed Thornmere-V25-Patch.zip directly into this project folder, overwrite matching files, close Unreal Editor and run `Update-and-Play-V25.cmd`. The patch includes original updated tree meshes and textures; keep the already-imported V24 assets. Click a building card (or key 1–6), then click suitable ground. Right-click or Escape cancels placement. The new launcher builds, imports updated art, and starts standalone. V25 has not been compiled or playtested in Unreal on the development host; it requires on-PC verification.

## First launch (Windows)

1. Extract the full GitHub repository ZIP. Open `Unreal/Thornmere`.
2. Close Unreal Editor and Live Coding. Install Visual Studio 2022 with Desktop/Game Development with C++, MSVC and a Windows SDK if not already installed. Your UE 5.9 folder can be `C:\Users\PCS\Epic Games\UE_5.9` — the launcher detects this path.
3. **Art:** either put the separately distributed `ThornmereNativeAssets.zip` directly into `Art/Native/` (do not unzip it), or install free Blender 4.3+ and let the launcher generate all art locally from the included original generators. No paid asset downloads are required.
4. Double-click `Build-and-Play.cmd`. It builds the C++ editor module, imports FBX art to `Content/Native`, generates materials and launches the native standalone game. The initial build, import and shader compilation take time. Subsequent launches reuse the prepared assets.
5. For Editor editing, run `Build-and-Play.cmd --editor` in a command prompt, then press **Play**. The starter map is an empty Engine Entry map prior to Play: the native mode generates the actual world at runtime. For a fresh asset import remove `Saved/NativeAssets.ready` and rerun the launcher.
6. If compilation or import fails, send `Thornmere-build.log` or `Thornmere-import.log`. The project has not yet been compiled or run on Unreal 5.9 here; the build and import must be verified on your PC.

### Controls
- **WASD**, **Q/E**, middle-mouse drag, mouse wheel: pan/rotate/zoom strategy camera. **H**: focus lord. **F**: toggle third-person, WASD/Shift move, left-click or **X** attack, **K** gather or harvest nearby tree.
- Left-click select, Shift-click multiple, right-click command. **M** muster guard / **Shift+M** archer, **T** army escort.
- **1–6** select house, farm, wood site, store, tower or hall; **B** build mode, **R** rotate footprint, left-click place, right-click cancel. Build a farm promptly and protect the hall.
- **Space** pause/resume, **- / =** simulation speed, **F1/F2/F3** performance/balanced/high graphics settings.

### Native art and performance
- Eight visually distinct human meshes (two per role), shared 27-bone rig, 10 original authored clips; nine articulated species with 20-bone rigs, 45 animal animation clips, alternative material coats.
- Controller-owned translation, distance-driven human gait, authored foot-contact motion, pose transitions, visibility-based pose updates and animation LOD. These are not recorded motion capture or final photoreal assets.
- Three detailed tree species with authored LODs, original materials, trunk collision, seeded instancing, tree harvesting and regrowth. Nine native architecture/prop meshes with original textures and staged construction.
- `Art/Native/*` contains the reproducible Blender generator source, manifests and validations. `Editor/ImportNativeAssets.py` turns source FBX/PNG into native assets; `Editor/PackNativeAssets.py` creates an offline art ZIP.
- The settings target scalable 60 FPS on Windows, not a measured guarantee. Native profiling, full mocap/retargeting, art refinement and Steam/mobile packaging still require engine testing.
- **Migration scope:** the browser V23 game remains unchanged. The native alpha has local gameplay only; full V23 road routing, inventories, campaign saves, building interiors, PvP and co-op are not yet migrated. This is the foundation for the future Unreal version, not a claim of a completed commercial game.

---

## Browser V23 · The Bell Siege

[**Main menu**](https://remmyway69-cmd.github.io/sway/Unreal/Thornmere/Content/Valley/menu.html?v=23) · [**Play the 3D siege**](https://remmyway69-cmd.github.io/sway/Unreal/Thornmere/Content/Valley/?mode=battle&v=23) · [Start a short charter](https://remmyway69-cmd.github.io/sway/Unreal/Thornmere/Content/Valley/?mode=charter&v=23) · [Continue the Hundred Shires](https://remmyway69-cmd.github.io/sway/Unreal/Thornmere/Content/Valley/?mode=realm&v=23)

## V23 · Timber & Steel

- **Original village architecture:** rustic cottages and working buildings now have individually shaped lapped logs, cross-cut ends, framed apertures, shingle courses and weathered materials; advanced buildings retain more elaborate half-timbered or masonry forms. Covered timber watchtowers have real gallery rails, exposed braces and access ladders. Construction stages and existing footprints remain.
- **Character roles:** 11 distinct professional villager clothing/equipment kits, dedicated archer, pike guard and axeman silhouettes, two-handed weapon grips, visible quivers and fletching, and a rebuilt mounted horse with shaped anatomy, stifle/hock articulation, hooves, saddlecloth, tack and reins. Near actors retain fitted and smooth assets; far soldiers use economical rig silhouettes.
- **Animals:** 32 original body/head mesh sets for deer, wolves, boars, hares, cattle, pigs, sheep and goats, at two geometry levels. Existing wildlife hunt/harvest, health and death rules remain. Domestic stock grazes and wanders beside farms as visual decoration; it is not yet a breeding or livestock production system.
- **Props:** ten original editable Blender meshes covering handcarts, open/covered/logging wagons and trough/rack, with two LODs each. Stable parking locations avoid roads, buildings, crop rows, trees and wet ground. These carts are visual props, not controllable vehicles.
- **Landscape and rendering:** distant terrain uses cached, stitched low-detail heightfield rings sampled from the same seeded world; richer forest crowns, branches and shrub volumes use shared wind-pose instances. Flower species and seasonal blooms, real horizontal timber grain, endgrain rings, cedar relief, fur shading and lighting refinements use the existing GPU pipeline without growing vertex stride. Existing terrain/navigation and graphics settings retained.
- **Animation:** controller-driven distance phase, planted feet and a short sequential recovery step for braking, blended into idle; existing spring secondary motion, anticipation, action keys and terrain contacts remain. This is hybrid authored/procedural motion, not a captured motion-matching database, full cloth or photoreal scanned characters.
- **Compatibility:** V23 is a visual/animation update retaining the V22 gameplay state and co-op/PvP wire protocol. Use the new V23 URL to load the correct script revision; both friends should refresh to V23.

Editable new source meshes: [ThornmereProps23.blend](Art/ThornmereProps23.blend) and [ThornmereFauna23.blend](Art/ThornmereFauna23.blend). Deterministic Blender exporters: [BlenderProps23.py](Art/BlenderProps23.py), [BlenderFauna23.py](Art/BlenderFauna23.py). These are all original geometry rather than imported or copied commercial miniature/village assets.

[Actual game-render character preview](Art/V23-CharacterPreview.webp) · [Actual game-render farm preview](Art/V23-FarmPreview.webp) (3440 × 1440 capture, downsampled for sharing).

Tests: `node Tests/motion23.cjs`, `roles23.cjs`, `fauna23.cjs`, `props23.cjs`, `terrain23.cjs`, `forest23.cjs`, `materials23.cjs`, `architecture18.cjs`, and both index script-order boots. Full 3440 × 1440 geometry/render captures are available using the existing Tests/Tools pipeline; GPU timing depends on the actual machine.

## V22 · Living Realms

- New games roll a reproducible 32-bit world seed; enter your own or roll again from the main menu. Seed changes terrain relief, biome composition, vegetation and geological deposits. River, crossings, major landmarks and starter settlement layout remain fixed for navigation. Existing worlds without a seed retain their original terrain.
- Weather and seasons drive soil moisture, crop condition and harvest. The underground aquifer grid exchanges water between neighboring cells; staffed wells withdraw groundwater for local drinking and irrigation. Rain replenishes it, dry weather depletes it, and seasonal shallow ponds are visible. Select farms and wells to inspect the network.
- Staffed woodcutters now harvest actual nearby trees; stumps and saplings grow back after seven to nine game days. Coal and gold ore are finite extractable deposits, physical cargo, trade goods and smelting inputs. Quarry/forge reports and world markers show reserves.
- Original eight-family medieval armor, articulated shoulder plates, fitted limb armor and five helmet styles. Authored movement and action keys blend with procedural foot contact and lightweight fixed-step inertial springs for near characters and animals; distant troops retain cheaper geometry. This is not motion capture, full cloth/ragdoll physics or photorealistic scanning.
- Exploration hotbar: **1–4** select weapons, **X** attack, **O** guard, **E** loot, **K** hunt/fish, **I** pack. Click a living animal with a bow selected to hunt it. Animal health bars and bow distance display use in-game paces. The existing host validates hunting target, stamina and range.
- CPU-aware actor and vegetation detail budgets complement adaptive render resolution. Visible army counts stay intact, and the graphics panel reports geometry build time and detail budget. Actual FPS depends on device, view and settings.
- V22 co-op and PvP invitations are incompatible with older versions. Both friends must open V22 and create a fresh invitation. PvP remains its independent turn-based strategy mode.

Tests: animation22, armor22, ecology22, forestry22, ore22, seeds22, hud22, inventory19, network, quicknet17 and index script-order smoke. All assets in this upgrade are original code-generated geometry; no new paid assets.

## V21 · Craft & Character

- **42 original Blender mesh sets**, including sculpted head variants, hair, hand, three helmet styles, fitted boots, belt, purse, sword, spear, axe, shield and knife; four continuous animal skulls and seven individually shaped commodities. Editable source: [ThornmereAssets21.blend](Art/ThornmereAssets21.blend); deterministic exporter: [BlenderAssets21.py](Art/BlenderAssets21.py). All meshes are authored here, with no downloaded models. Browser geometry uses an indexed millimetre-scale binary packing, loaded once on demand and streamed through the original material shader.
- Close-up characters use sculpted facial surfaces, seated eyes and ears, fitted armor, tighter shoulder drape, and animated leg clearance. World-space foot contact anchors follow turns and varying stride length, while distant formations retain their cheaper existing rigs. These are procedural animations, not motion capture or guaranteed photorealistic scans.
- Physical resources (timber, provisions, grain, stone, iron, gear, crowns) occupy distinct non-overlapping stockpile slots, and loot labels show their contents. No balance or inventory rules changed.
- **Solo interiors:** press F to explore; approach a completed building or supported monument's front entrance, then press Enter or the visit button. Walk inside furnished cutaway rooms and leave with Enter; V still changes perspective. Furniture has collision. Loading a save returns the player to the door. Interiors are offline-only in V21; multiplayer uses the existing world and V19 transport, with no client-authored teleport.
- V20 graphics controls, real-world sky clock, save format, co-op/PvP links and campaign progression remain in place. Render detail is distance-bounded; performance depends on hardware.
- Validation: original Blender source and runtime export, 111 integrated character/animal animation samples, commodity bounds and stance/room collision tests, plus existing gameplay regression tests and real 3440 × 1440 GLES rendering.

## V20 · Living World

- **Graphics** opens an in-game settings dialog. Low-end, Balanced, High and Ultra presets are local and persistent. Resolution, render scale, adaptive scaling, 30/60/120 FPS targets, 512–4096 shadows, texture filtering, actor detail, grass/tree density and precipitation can be adjusted independently. The live readout reports the actual internal render buffer and estimated frame rate. Auto selects a true 3440 × 1440 backing buffer on 43:18 ultrawide displays; adaptive scaling may lower the 3D render resolution, preserving the HUD. GPU capabilities may impose a lower limit.
- Frame pacing: three rotating mesh buffers; one packed transform upload shared by the shadow and color passes; throttled cartography/inspector updates; cached season-neutral terrain; bounded character/foliage detail and a CPU fallback. These improve stability, but 60 FPS is a target, not a hardware benchmark.
- **F** enters exploration without changing to first person. **V** or the camera button cycles overhead, third-person and first-person. Middle-drag looks around; first person also has an optional mouse-look button (Esc releases pointer lock). The close camera follows the body rather than the head mesh, uses bounded gait bob, and avoids drawing the local avatar over the lens.
- Player stature is closer to the visible NPC roster; close models have rounded higher-resolution meshes, more eye/face/hat detail, antialiased cloth microdetail and shaded animal surfaces. Start/stop blends, controlled turning, foot planting, human-scale walking speed and a separate landing pose supplement the existing rig.
- Wildlife: species-specific stride timing, directional turning, a staged stumble/buckle/roll/settle death pose, persistent carcasses during collection, individual cutting/packing animation for player and hunters, and synchronized knife, packing and animal cues. Harvest takes 2.4 seconds and is granted exactly once.
- Calendar materials transition across the final three days of a season, with smooth snow/green/brown coverage and leaf thinning. Rain, fog, snow, wetness and wind interpolate; gameplay seasons and weather remain host-simulated.
- Sound: an expanded original procedural PCM bank, spatial distance and building obstruction in exploration, category voice caps, quieter background work/steps at strategy zoom, natural variation, and priority for alarms, horns and end-of-battle sounds. Audio and models are original procedural approximations, not recorded actors or motion capture.
- V19 saves and multiplayer message protocol remain compatible. Use V20 on both clients for the same controls/visual experience.

### Animation coverage
| System | Current rig / feedback |
|---|---|
| Movement | Idle, breathing, walking, sprinting, carrying, turning, step contacts, jump, landing, mount/trot/gallop |
| Combat | Sword, axe, spear, bow, guard/parry, recoil, hit stun, fall, weapon stow, projectile flight, foley |
| Settlement | Hammering, chopping, crop harvesting, work gestures, trading/greeting, hauling, construction stages, building collapse |
| Wildlife | Grazing, walk, run, ear and tail motion, spook, species-specific feet, buckling fall and corpse |
| Hunting / fishing | Bow draw and release, arrow flight, crouch and cutting, wrap/collect, cast, line, ripple, pull and fish jump |
| Future production | Authored motion-capture transitions, individual facial expressions/lip sync, cloth and fur simulation, specialized animal interaction clips, recorded environmental sound libraries |

Regression: `node Tests/living20.cjs`, `node Tests/actors12.cjs`, `node Tests/wildart.cjs`, `node Tests/audio12.cjs`, `BOOT_ONLY=1 node Tests/render.cjs`. Optional real GLES capture in Tests/Tools supports WIDTH20=3440 HEIGHT20=1440.

## V19 · Spoils of War
- Timber, food, grain, stone, iron, arms and crowns now physically belong to completed halls, granaries and town centres. Real stocks remain visible over each storage building (wood and food counts), with crates, sacks and logs on the ground. Open **Stores → Stockpiles** to see each resource and locate its warehouse.
- The settlement's top resource bar counts stored goods only. The lord can carry 36 units; companies carry four per living soldier, up to 400. **F** explores, **E** plays the loot animation beside a drop, and **I** opens inventory. Choose deposits, withdrawals (10 units), and drops. Army orders in **Muster → Company cargo** collect nearby, march to a pile, toggle auto-looting, transfer to the lord or deliver to a selected store. Right-click a pile or completed storage building with a loaded company selected to send it there.
- Raiders can steal actual supplies, loot dropped cargo, destroy granaries, and retreat with their plunder. Destroyed or dismantled warehouses spill their contents, fallen companies and wounded lords drop cargo, and cleared outposts leave their one-time resource rewards on the ground. Captured outposts still generate daily income.
- Campaign/co-op only: PvP remains its separate seasonal economy. Host-authoritative transfers verify distance, ownership, capacity and available goods. Guests have private packs, can collect and deposit, and cannot withdraw shared goods or take army cargo for themselves. Host-approved Commanders can give recovery and delivery orders. Both clients need V19 and a fresh room invite.
- Existing campaign saves migrate without resetting the stored totals; inventories and piles persist in normal saves and portable backups. The economy remains pooled for production/consumption; villagers do not yet simulate every individual delivery trip. Stored goods may exceed the current staffing-adjusted global cap following a capacity loss; existing goods are preserved, but additional deposits are limited.
- Regression: `node Tests/inventory19.cjs` tests conservation, range/capacity, destruction/theft, concurrent claims, casualty spills, storage selection, save and packet validation; old network tests use the V19 protocol.

## V18 · Living Earth
- Original 1536×1536 photo-style material atlas for grass, gravel roads, weathered oak, plaster, masonry, clay shingles, bark, oak foliage and pine needles. The GPU renders the atlas with mipmaps and anisotropic filtering; the original geometry renderer remains the offline fallback.
- Real leaf silhouettes are alpha-clipped in both lighting and shadow passes. Branches and woodland assets use multiple LODs and instanced meshes. Meadow clumps sway in coherent gusts with a bounded geometry budget, and the original collision/road layout stays intact.
- Varied original medieval house silhouettes, jetty overhangs, masonry, thatch, window recesses and gatehouses. Cached complete buildings reduce repeated mesh generation. Characters have improved gait, original clothing, armor and smooth vertex-normal shading.
- Daylight follows the existing US time toggle, with cloud attenuation, solar direction, distance fog, wet materials, true world-space precipitation and shelter-aware rain effects. Use **US time** to switch to always-day lighting for a clear view at night.
- Rendering changes only: the co-op and PvP protocol remains version 17 compatible; fresh menu and shared quick-room links load V18. Campaign saves and road construction are unchanged.
- The original Meshy T2.5 cottage concept was generated with 5 existing free credits; it was not downloaded or redistributed because the task did not offer a downloadable file. The shipped houses, actors, foliage, texture atlas and animations are independently generated or built for Thornmere. No paid assets were purchased.
- Research for future physics work: [Awesome Game Physics](https://github.com/awelist/awesome-game-physics) is a catalog of libraries, references and simulation approaches; it is not a dependency. Any future library will be reviewed for browser performance, multiplayer determinism and its license before adoption.
- This is a real browser-rendered asset and lighting upgrade, not a claim of native AAA photorealism. Hardware FPS depends on GPU, resolution, zoom and scene complexity.

## V17 · The Iron Roads
- No automatic roads: only roads you plan and complete become visible travel routes. Villagers choose faster connected roads using weighted pathfinding; without roads they walk off-road at 73% base speed. Road ends and plots snap to four access points, including quarter-turn rotation. Construction, upgrades and removal refresh routes.
- Repeated woodland and distant animated soldier meshes use GPU instancing; nearby characters retain individual articulated rigs. Timber framing, roof tiles, stone foundations and clothing retain detail farther out. Graphics remain original procedural assets, not photogrammetry.
- In Co-op or PvP choose **Quick host** and share the private room code or link in Discord. Friends open the matching mode and join with the code. Quick join uses PeerJS public signaling; both peers must use the same current version. Manual WebRTC invites and optional TURN configuration remain available. The two modes are separate, with host-controlled co-op and a separate duel ruleset.
- **Campaign and co-op combat:** select a company in Muster, choose a role and elemental coating (fire, frost, poison or shock), supply arrows and repair equipment. On foot press **O** to guard; face the enemy and time the guard to parry. Proficiency, fatigue, morale, terrain line-of-sight, environmental hazards, reinforcement waves and a rolling combat report now affect tactical decisions.

## V16 · The Living Landscape
- Aerial view distance extended to 4,800 world units on GPU; actual 3D camera-frustum tests preserve visible terrain and geometry when tilting.
- Keep all visible physical trees; projected-size foliage LOD, multi-tier conifers, clustered broadleaf crowns and additional peripheral woodland.
- Distant terrain has richer low-frequency variation and baked woodland undergrowth; roofs and walls retain detail based on on-screen size.
- Standalone main menu with saved house crest, campaign difficulty, separate co-op/PvP entry points and audio settings. The world initializes behind a separate, stage-based loading screen; the title button returns to the menu.
- V16 multiplayer invites require both friends on V16 because the physical woodland layout changed. Browser graphics remain procedural; this is not a finished native Unreal release.

## V15 · The Crown and the Reliquary

- **Herald’s writs:** an immediately available rotating board, then fresh choices every five minutes of unpaused *active play*. Choose one of three commissions, complete new objectives in settlement building, exploration, hunting/fishing, recruitment, or raider campaigns and receive supplies and a rarity-tiered relic. No unattended/offline earnings or entry fees. Pause stops the countdown; inherited relics and the bell cycle survive new shires.
- **War Reliquary:** open Muster → War reliquary. Fifteen original artifacts across Uncommon, Rare, Epic and Legendary classes. Equip a battle standard, ward and march seal for actual army attack, defence and movement modifiers. Relics are earned from victories, camps, landmarks, completed commissions and caches; duplicate loot and fragments can restore artifacts at a staffed smithy using crowns and iron. Equipped relics persist through a dynasty. No real-money purchases.
- **Treasury:** Stores → Treasury. Order bulk supply caravans, sponsor households, buy emergency provisions, pay troops, repair the hall, fund public relief, and invest in caravan, migration and drill infrastructure. Paid shipments await available storage; actions validate costs and cooldowns.
- **Growth:** upgrade each of four town centres to a borough (Tier II) and citadel (Tier III). Final regional seats each support 15 companies of 36 soldiers (540 each; 2,160 across four) plus the high hall's companies. Each fully upgraded centre provides 108 beds and 180 additional storage per resource when staffed. Housing and food are still required. Muster allows atomic batches of 1, 3 or 5 companies. Existing 24-soldier companies and saves remain valid.
- **Original 3D models:** fitted helmet and human proportions, rounded anatomical meshes, articulated garment hems, layered armour, shutters, individual masonry/roof details, timber joinery and modeled trade goods. Detailed meshes are restricted to close camera distances while far armies use animated simplified 3D rigs. These procedural assets are not scan-quality or a finished AAA art library.
- **Performance:** crowd LOD, cached meshes, adaptive render resolution, vegetation LOD and budgeted worker pathfinding. Desktop starts at 1080p or better where supported; adaptive mode may lower internal resolution to avoid severe lag. Hardware FPS and mobile-device validation remain pending.
- **Multiplayer:** updated versioned invitations TM16C- and TM16P- require both peers on V16. Co-op treasure, relic equipment, treasury, and commissions are host-owned. Separate PvP uses its existing independent strategy rules. Direct peer connectivity can require a TURN relay.
- **Platform direction:** see [Steam and mobile release readiness](PLATFORM.md) for what is implemented and the remaining device testing, packaging and store work.

[**Co-op V23**](https://remmyway69-cmd.github.io/sway/Unreal/Thornmere/Content/Valley/?mode=realm&v=23&online=coop) · [**PvP V23**](https://remmyway69-cmd.github.io/sway/Unreal/Thornmere/Content/Valley/?mode=realm&v=23&online=pvp)

## V14 · Foundations and Frontiers

[**Separate co-op lobby**](https://remmyway69-cmd.github.io/sway/Unreal/Thornmere/Content/Valley/?mode=realm&v=14&online=coop) · [**Separate PvP lobby**](https://remmyway69-cmd.github.io/sway/Unreal/Thornmere/Content/Valley/?mode=realm&v=14&online=pvp)

- **Founding survival:** a new campaign starts with 8 settlers, two cottages, one woodcutter, a high hall and limited supplies (38 timber, 24 food, 10 stone, 6 grain, 18 crowns, no weapons/army). Two new settlers may arrive every three game days beginning day 4, if housing, food, firewood, loyalty and security permit. A blocked family retries next day. Early raids have a grace period; established campaigns and siege saves are retained. Choose the established village option in the new campaign screen if desired.
- **Physics:** a host-owned 60 Hz projectile service sweeps bolts and volleys against geometry, terrain and opposing companies; hits occur on contact, not at launch. Lords and formations slide along static collision volumes; soldiers' feet use resolved movement. Material-reactive physical debris bounces against nearby structures, interacts with other large fragments and timber can float. Destroyed fortifications leave temporary rubble. Debris remains cosmetic and cannot kill villagers. In-flight projectiles are transient and not retained in reloads.
- **Roads:** Build → Roads → Straight / drag or Curve · 3 points. Select a dirt or paved plan, click start, click end, then move and click a bend handle. The preview validates the actual curved footprint and charges by arc length; runs up to 480 paces. Click Remove selected and target constructed roads to restore terrain. Original background routes now use subdued terrain-blended trails rather than wide artificial bands; their route connectivity remains. Built track surfaces are painted into terrain instead of elevated yellow ribbons; paving retains stone detail.
- **Walls and gates:** Build → Defences → Straight / drag or Curve · 3 points. Wall, rampart and stake previews use connected angled segments. Drag a single gate along its intended orientation; Z adjusts the click-to-place angle by 15°. A curved run may use up to 12 sections, with oriented collision checks and atomic material costs. Remove selected salvages an existing defence (host only online).
- **Multiplayer:** co-op uses `TM14C-` invitations and a shared campaign; PvP uses `TM14P-` invitations and independent seasonal estates. Wrong-mode invitations and packets are rejected. Old V12/V13 invites are incompatible. Co-op movement uses a separate low-latency channel where available, reliable snapshots are paced, and PvP orders are sequence-checked and acknowledged. Both players must use V14. Optional TURN server fields can be supplied in connection settings; credentials remain session-local. No free relay or dedicated game server is bundled, and external peer connectivity depends on network configuration.

## Co-op with friends

1. Open the game in a Chromium-based desktop browser, press **Co-op**, and host your current world.
2. Copy the invite link or invite code into a private Discord message. Your friend opens the invite and generates their answer code.
3. Paste that answer into the host lobby. Repeat for additional guests, up to three.
4. Keep the host tab open and active. Guests control their own lord and receive only the settlement permissions the host explicitly assigns. Only the host saves the campaign.

This is private, direct WebRTC co-op, not a dedicated server or Discord bot. No Discord login is required. The exchange uses STUN to establish a direct connection; restrictive firewalls or NAT may prevent connection without a TURN relay. Only share invites with trusted friends.


## V13 · The living estate

- **Street view:** press F to explore at walking height using the perspective camera. Press V to toggle street/overhead while exploring; F returns to strategy. Use middle-mouse drag to orbit. U enables a separate wide perspective vista when commanding the settlement. H hides or restores the HUD.
- **Architecture:** original half-timber facades, masonry plinths, braces, shutters, roof tiles, atmospheric sky and terrain materials. Procedural 3D assets are stylized rather than photographic scans.
- **Construction:** select a building, press Z to rotate in 90° increments, and click to place. Press L to toggle multi-plot mode, then drag to preview up to 4×4 buildings. All plots must pass overlap, terrain, worker and resource checks before the entire batch is placed. Roads and fortification runs retain their drag tools.
- **Identity:** click the army crest/title to open the main menu or press Y to create a lord and shared army. Choose name, motto, outfit, skin and hair, crest, and two colors. The character preview uses the actual 3D mesh; colors and crest also appear on troops and banners. Identity is stored locally and carried into campaign saves. Only the co-op host may set the shared army identity.
- **Co-op safety:** new guests default to Adventurer permissions (personal lord only). Hosts may grant Builder, Commander, or Steward rights individually. Destructive shared orders remain host-only; host validates commands, applies per-peer order quotas and flood limits and can remove guests. This is defense in depth, not an anti-cheat guarantee: the host can modify the browser code/local save, and no independent authoritative server or relay is bundled. Both friends should use the current V15 release.
- **Physics roadmap:** [Simulation architecture and performance targets](PHYSICS.md).

## V12 · Living Kingdom

- **Build → Roads:** drag a track or dressed-stone road. Click an existing dirt run with Paved selected to upgrade. Free workers construct visible roadworks; completed roads speed travel and support trade.
- **Town expansion:** build four additional town centres, each with 36 housing places and 60 storage per resource when staffed. Each recruits up to nine 24-soldier companies (216 per centre; 864 additional soldiers across four). Recruit from your chosen seat in Muster. Armies require arms, food, crowns and workers.
- **Tiers:** all fourteen normal buildings have three distinct models and rising production or capacity. Tier III requires 48 residents. Secondary town centres are fixed-tier.
- **Wildlife:** Explore with F, use K at a suitable animal, fish pool, or carcass. Bow hunting, reeling and harvesting have timed actions, stamina and real food rewards. Assign NPC hunters or fishers in their inspector.
- **Escort:** choose Follow or Protect for a selected company in Muster, or use Call guard/Dismiss in Explore. Protect intercepts damage near the lord. Wounded lords recover at the high hall.
- **Progression:** Chronicle includes fifteen local estate accords. Fund research through sustained economy, discovery, road building, defense and wildlife gathering to unlock production, protection and trade benefits.
- **Terrain:** mountain ridges, hills, lowlands, varied vegetation, eight cave-mouth landmarks and caches. Caves are explorable from the entrance, not traversable underground levels.
- **Sound and visuals:** revised PBR-inspired procedural surfaces, shadows, foliage, character details and spatial sound, including human vocal synthesis, warhorns, alarm bells and outcome music. The 3D art remains stylized, not photorealistic scanned assets.

### Friends and PvP

Click **Co-op** for the shared 3D campaign, or **PvP** for the independent Rival Estates turn-based challenge. The two lobbies use incompatible invitations intentionally. A co-op room shares the campaign, while Rival Estates is a separate two-seat seasonal-strategy match with individual treasuries, three orders per season, construction, upgrades, trade, espionage, recruitment and staged raids/sieges. It does not change a campaign save. Rival Estates uses a strategy interface; it is not a separate free-roaming 3D multiplayer world.

For online sessions, generate the invite, send it privately in Discord, have your friend Join and send you their answer code, then paste the answer and click Connect friend. Both must keep the page open. Use the same current V15 release on both ends. Direct WebRTC can fail behind strict NAT/firewalls; a relay service is not bundled. Use Practice vs AI offline if a direct connection is unavailable.


## Real-world sky

The US clock defaults to Eastern Time and observes daylight saving. Click the clock to toggle real-world lighting versus always-day combat visibility. **Zone** cycles Eastern, Central, Mountain and Pacific. Simulation seasons, weather and economic production keep the fast campaign clock, so nightfall does not delay the campaign. Weather is simulated in the game, not a live forecast. Wind bends trees and grass, and rain and snow have animated layers and ground impact effects.

## First minute in the siege

You command 128 defenders against 144 raiders approaching from three directions. The battle starts paused. Read **Siege orders** to see which roads are threatened.

1. Click **Fortify** or press **B** and choose **Defences**. Drag an oak palisade across a road and leave a gap for a gate. Press **Z** to rotate a single wall or gate.
2. Place a lure bell and a powder cask on the enemy side of the line. Keep the cask at least 110 paces from structures you want to save.
3. Select a company and right-click to march. Keep the archers behind the pikes. Press **Space** to begin construction and the assault.
4. Activate the finished bell when raiders approach. It draws nearby bands for 12 seconds. Raiders can ignite casks by approaching them, and one blast can set off another. Keep friendly companies at least 128 paces away.

## See the valley up close

| Action | Desktop controls |
|---|---|
| Orbit, tilt and zoom | `[` and `]`, **V**, middle-mouse drag, mouse wheel |
| Pan and return to the hall | Drag or **WASD**, then **Home** |
| Follow an individual | Click a villager, **N** for the nearest or **Alt-click** a fighter. **Esc** releases the camera |
| Change weapon | **T** cycles sword, spear, bow and axe |
| Customize your lord | **Y** opens the identity editor |
| Hide or restore controls | **H** |
| Explore as the lord | **F** to enter or leave, **WASD** to move, **Shift** to sprint, **Q** to mount, **Space** to jump |
| Swing, search and claim | **X** to strike or click to aim. **E** at chests and waystations. Both actions dismount you |
| Map and time | **Tab** for the map, **P** to pause, **1**, **2**, **4** for speed |

Click or press a key to start sound. The 44.1 kHz original sound bank uses positional stereo and distance filtering. Listen for bowstrings, blades, hoofbeats, bells and workshop tools. The score changes as you leave town. **Esc** opens music, nature and volume controls.

## Raid the borderlands

Press **G** in a campaign to explore 40 outposts in 25 districts across a 15,200 × 9,700 map. Select a company, scout a camp, then order the expedition. Reinforce or recall from the same panel. A captured camp earns daily income and permits settlement expansion.

## Explore and command people

The map contains 38 waystations and landmarks (including eight cave sites), plus 40 capturable raider camps. Use **Tab** to locate them. Walk or ride there, search nearby, and press **E** to claim rewards and open nearby land for settlement. Press **T** to change weapons; ranges, stamina use and strike timing are different. Follow a villager with **N** or select one directly to speak and assign a new workplace. Named orders persist in the save and respect the available work roster and staffed slots.

## Shape a settlement

New building options include a **stone well**, **wayfarer inn**, and **fletcher workshop**. New defenses include **stone ramparts**, **cheval-de-frise stakes**, and an automatic **siege ballista**. All have separate usable 3D structures, construction phases, costs and effects.

In a campaign, press **B**, choose **Town** and place a cottage near a finished site. Watch the trees clear and the ground level. A work yard appears; draw your own dirt or paved roads between its four access points. Follow a carpenter or forester to see the work. Dismantling returns half the base timber cost, then the ground recovers over 120 simulation seconds. Explosions leave separate scorch marks.

The short charter has six goals. The [dynasty guide](HUNDRED-SHIRES.md) covers 100 shires, nine yearly writs per shire and persistent traditions. The [rules and controls](DESIGN.md) explain production, combat and the simulation limits.

**F5** saves manually. Dawn saves update daily. Each mode has separate slots. The battle link always starts a fresh siege. Restore an earlier save from the menu. Saves stay in the same browser profile and origin. Export dynasty backups before switching devices.

## Windows and Unreal Engine 5.9

Open a link above or extract the whole project and run **Play-in-Browser.cmd** in **Unreal/Thornmere**. Use a desktop keyboard and mouse.

For the Unreal host, close editors using Live Coding and run **Build-and-Play.cmd**. The script checks the Epic Games folders under your user profile and Program Files. An alternate engine folder can be its first argument. The Win64 Development build requires a compatible C++ toolchain and Windows SDK. Check **Thornmere-build.log** for diagnostics.

The browser and the Unreal Slate **SWebBrowser** viewport run the same local JavaScript game. The 3D renderer uses WebGL 2 with depth, shadows and an HD backing store, or a software triangle renderer that can adapt its resolution to maintain responsiveness. NPCs have procedurally varied body shapes, faces, hair, gear and work clothing, with original procedural motion. The Unreal project opens the Entry map and creates the viewport on Play. This release supplies source code. The Windows UE 5.9 host still needs a local build and playtest. Hardware requirements have not been benchmarked.
