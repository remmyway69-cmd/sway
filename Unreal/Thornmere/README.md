# Thornmere · The Hundred Shires

[**Play the dynasty**](https://remmyway69-cmd.github.io/sway/Unreal/Thornmere/Content/Valley/?mode=realm&v=9) · [Short charter](https://remmyway69-cmd.github.io/sway/Unreal/Thornmere/Content/Valley/?mode=charter&v=9) · [272-soldier battle](https://remmyway69-cmd.github.io/sway/Unreal/Thornmere/Content/Valley/?mode=battle&v=9)

Rule a town, defend the river crossings and use each charter to free another stretch of the river. Your traditions and record travel with you between settlements. The long campaign spans 100 shires and 900 yearly commissions, with a minimum of 100 simulated hours at 1×. Missions and maps use recurring rules and assets. See the [campaign guide](HUNDRED-SHIRES.md) for progression, saves and test results, or the [design checklist](DESIGN.md) for items 13–34.

## Moving and fighting · version 9

Press **F** to see the new knight close up. Walk a circle, run with **Shift** and try the same route on horseback with **Q**. Feet and hooves follow distance travelled. The gait stops when a wall blocks movement.

- **E** beside the travel chest makes the lord kneel, open it and collect six crowns. Defeated companies in the campaign drop chests with eight crowns and two arms. A chest takes priority over a nearby waystation.
- **X** swings at a nearby raider. Left-click to aim a swing. Each strike costs ten stamina. Attacking or looting dismounts you. The lord can assist in a fight and takes no damage.
- **B** opens building plans in strategy view. Zoom in to watch builders assemble the frame, walls and roof. Select a finished building and confirm **Dismantle** to see it come down. Timber is recovered after 2.4 simulation seconds.
- In the standalone battle, press **Space** and zoom toward the bridge to watch shield lines close, pikes thrust and arrows fly. Campaign saves stay separate.

## Explore the outer roads

Press **F** or choose **Explore** to follow your lord. Ride west from the hall toward Tollgate Camp. Use **WASD** or the arrow keys to move, **Q** to mount or dismount, **Shift** to sprint, **Space** to jump and **P** to pause. Press **E** near the camp to collect its gift and unlock building rights nearby. Tap **F** to return to town management, then press **B** to place a building at the camp. **Home** moves the camera to the hall. Your lord stays where you left them.

Open **Map** or press **Tab** to see nine districts, nine bridges and twelve waystations. Select a diamond to update your compass. Click open ground to inspect a location. The cyan dot shows your lord. The map extends a full valley in every direction around older saves. Earlier save files gain a lord at the high hall.

Click or press a key to start the sound. The music button toggles the score. The Esc menu has separate music, nature, mute and volume controls. **Hearthsong** plays near the village. **Old Road** fades in as you travel away. Both are original stereo loops with bowed strings, plucked harp and a wooden flute sound. Wind, birds, water, rain, footsteps and hoofbeats respond to the world.

## Play on Windows

- Open the link above, or extract the whole archive and double-click **Play-in-Browser.cmd** inside **Unreal/Thornmere**. Opening **Content/Valley/index.html** directly also works in a modern desktop browser. Keep the other files beside it.
- For the Unreal build, close any editor with Live Coding active, then run **Build-and-Play.cmd**. It looks for UE 5.9 under your user folder or Program Files, both inside Epic Games. An alternate engine folder can be passed as its first argument. It builds ThornmereEditor Win64 Development with your C++ toolchain. Compiler output goes to **Thornmere-build.log**.
- The Windows Unreal project uses an SWebBrowser Slate viewport and a local HTML/Canvas game. It uses the engine Entry map and creates the viewport on Play. You can edit the host in C++ and the game directly in Content/Valley. The renderer layers cutout sprites over seeded terrain, with a fallback Blender atlas. No FBX import, Python setup, account, third-party API or external game asset download is needed to play.
- This is a source project. The Windows UE 5.9 host still needs an on-device compile and playtest. Desktop keyboard and mouse are the intended controls. Use a 1280 × 720 or larger window. A packaged Windows release has not been produced.

## First orders

A fresh visit opens the Hundred Shires on Steward. Press **R** to open Realm and sign annual writs. Older visits may reopen a saved charter. Choose Realm to start the dynasty. Space pauses time. Press **B**, choose **Cottage**, then click open land near another building. Unpause to finish construction. A granary, smithy and abbey lead toward the charter. Look for a bridge east of your hall. Put a tower near the crossing and raise a second company before the first raid on day 20 in the dynasty or day 12 in the short charter.

Click **Muster**, select a company and right-click to march. Select **Hold** to defend a position. The camera follows a drag, WASD or the arrow keys. The mouse wheel zooms. Click the crest or press Home to return to town. The Guide lists the remaining controls.

For the standalone battle, open the bottom-left menu, choose **New campaign or field battle**, then **Battle at the ford**. You command 128 soldiers against 144 attackers. The scenario starts paused. Select your banners before pressing Space.

Use the menu or F5 for a manual save. Each new day also updates a separate autosave. Browser and Unreal storage are local to each profile. Each mode has its own slots. Starting over in a mode replaces its autosave. The dynasty also saves a checkpoint at each new year. Local storage can be restricted in embedded or private browsers. Save manually before switching campaigns.

## Verification and asset source

Run `node Tests/motion.cjs` to check movement cycles, sword contact, loot, demolition saves and formation rendering. The nine character sheets were baked from original 3D geometry using `Art/motion.cpp`. The Linux rebuild command is at the top of that file. The shipped game needs only the WebP files.

Run `node Tests/travel.cjs` to test movement, contact resolution, crossings, claims and portable saves. Run `node Tests/campaign.cjs` from this folder for deterministic campaign, replay, inventory, difficulty, crossing and battle tests. The renderer uses the checked-in sprite atlas. The detailed rider, hearth, field and folk sprites and meadow texture were AI-generated for this game. To reproduce the fallback atlas with Blender 4.3 and ImageMagick, run the following from the project directory.

```
blender -b -t 8 -P Art/render.py -- valley.png
magick valley.png -quality 90 Content/Valley/valley.webp
```

To synthesize the two Ogg Vorbis tracks again, run `python3 Audio/score.py` with NumPy, SciPy and FFmpeg installed.

The art, map, scenarios, simulated society and user interface are original to this project. See the design checklist for the simulation limits, production choices and testing scope.
