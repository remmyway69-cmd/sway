# Thornmere · The Hundred Shires

[**Play the dynasty**](https://remmyway69-cmd.github.io/sway/Unreal/Thornmere/Content/Valley/?mode=realm&v=6) · [Short charter](https://remmyway69-cmd.github.io/sway/Unreal/Thornmere/Content/Valley/?mode=charter&v=6) · [272-soldier battle](https://remmyway69-cmd.github.io/sway/Unreal/Thornmere/Content/Valley/?mode=battle&v=6)

Rule a town, defend three river crossings and use each charter to free another stretch of the river. Your traditions and record travel with you between settlements. The long campaign spans 100 shires and 900 yearly commissions, with a minimum of 100 simulated hours at 1×. Missions and maps use recurring rules and assets. See the [campaign guide](HUNDRED-SHIRES.md) for progression, saves and test results, or the [design checklist](DESIGN.md) for items 13–34.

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

Run `node Tests/campaign.cjs` from this folder for deterministic campaign, replay, inventory, difficulty, crossing and battle tests. The renderer uses the checked-in sprite atlas. The detailed hearth, field and folk sprites and meadow texture were AI-generated for this game. To reproduce the fallback atlas with Blender 4.3 and ImageMagick, run the following from the project directory.

```
blender -b -t 8 -P Art/render.py -- valley.png
magick valley.png -quality 90 Content/Valley/valley.webp
```

The art, map, scenarios, simulated society and user interface are original to this project. See the design checklist for the simulation limits, production choices and testing scope.
