# Thornmere · The Bell Siege

[**Play the 3D siege**](https://remmyway69-cmd.github.io/sway/Unreal/Thornmere/Content/Valley/?mode=battle&v=11) · [Start a short charter](https://remmyway69-cmd.github.io/sway/Unreal/Thornmere/Content/Valley/?mode=charter&v=11) · [Continue the Hundred Shires](https://remmyway69-cmd.github.io/sway/Unreal/Thornmere/Content/Valley/?mode=realm&v=11)

## Co-op with friends

1. Open the game in a Chromium-based desktop browser, press **Co-op**, and host your current world.
2. Copy the invite link or invite code into a private Discord message. Your friend opens the invite and generates their answer code.
3. Paste that answer into the host lobby. Repeat for additional guests, up to three.
4. Keep the host tab open and active. Guests control their own lord and share settlement orders with the host. Only the host saves the campaign.

This is private, direct WebRTC co-op, not a dedicated server or Discord bot. No Discord login is required. The exchange uses STUN to establish a direct connection; restrictive firewalls or NAT may prevent connection without a TURN relay. Only share invites with trusted friends.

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
| Customize your lord | **Y** cycles River Crown, Stag of Iron, Ember Guard and Ashwood Warden |
| Hide or restore controls | **H** |
| Explore as the lord | **F** to enter or leave, **WASD** to move, **Shift** to sprint, **Q** to mount, **Space** to jump |
| Swing, search and claim | **X** to strike or click to aim. **E** at chests and waystations. Both actions dismount you |
| Map and time | **Tab** for the map, **P** to pause, **1**, **2**, **4** for speed |

Click or press a key to start sound. The 44.1 kHz original sound bank uses positional stereo and distance filtering. Listen for bowstrings, blades, hoofbeats, bells and workshop tools. The score changes as you leave town. **Esc** opens music, nature and volume controls.

## Raid the borderlands

Press **G** in a campaign to explore 40 outposts in 25 districts across a 15,200 × 9,700 map. Select a company, scout a camp, then order the expedition. Reinforce or recall from the same panel. A captured camp earns daily income and permits settlement expansion.

## Explore and command people

The map contains 30 waystations and landmarks, plus 40 capturable raider camps. Use **Tab** to locate them. Walk or ride there, search nearby, and press **E** to claim rewards and open nearby land for settlement. Press **T** to change weapons; ranges, stamina use and strike timing are different. Follow a villager with **N** or select one directly to speak and assign a new workplace. Named orders persist in the save and respect the available work roster and staffed slots.

## Shape a settlement

New building options include a **stone well**, **wayfarer inn**, and **fletcher workshop**. New defenses include **stone ramparts**, **cheval-de-frise stakes**, and an automatic **siege ballista**. All have separate usable 3D structures, construction phases, costs and effects.

In a campaign, press **B**, choose **Town** and place a cottage near a finished site. Watch the trees clear and the ground level. A work yard appears and nearby plots on the same bank gain access roads. Follow a carpenter or forester to see the work. Dismantling returns half the base timber cost, then the ground recovers over 120 simulation seconds. Explosions leave separate scorch marks.

The short charter has six goals. The [dynasty guide](HUNDRED-SHIRES.md) covers 100 shires, nine yearly writs per shire and persistent traditions. The [rules and controls](DESIGN.md) explain production, combat and the simulation limits.

**F5** saves manually. Dawn saves update daily. Each mode has separate slots. The battle link always starts a fresh siege. Restore an earlier save from the menu. Saves stay in the same browser profile and origin. Export dynasty backups before switching devices.

## Windows and Unreal Engine 5.9

Open a link above or extract the whole project and run **Play-in-Browser.cmd** in **Unreal/Thornmere**. Use a desktop keyboard and mouse.

For the Unreal host, close editors using Live Coding and run **Build-and-Play.cmd**. The script checks the Epic Games folders under your user profile and Program Files. An alternate engine folder can be its first argument. The Win64 Development build requires a compatible C++ toolchain and Windows SDK. Check **Thornmere-build.log** for diagnostics.

The browser and the Unreal Slate **SWebBrowser** viewport run the same local JavaScript game. The 3D renderer uses WebGL 2 with depth, shadows and an HD backing store, or a software triangle renderer that can adapt its resolution to maintain responsiveness. NPCs have procedurally varied body shapes, faces, hair, gear and work clothing, with original procedural motion. The Unreal project opens the Entry map and creates the viewport on Play. This release supplies source code. The Windows UE 5.9 host still needs a local build and playtest. Hardware requirements have not been benchmarked.
