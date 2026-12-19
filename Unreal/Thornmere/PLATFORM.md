# Thornmere · Windows / Steam / mobile release plan

**V15 is the browser game, not a native packaged Unreal product.** The playable source is `Content/Valley/`, including original art, local audio, world simulation, save format and renderer. The Unreal project in this directory is a separate starter project; it does not yet contain the complete Valley campaign. Releasing a browser build on GitHub Pages is not releasing the game on Steam, Google Play or the App Store.

## 1. Play today: mouse, keyboard and touch

Desktop retains the existing controls. The V15 touch adapter is activated on coarse-pointer devices or by adding `&touch=1` to the game's URL. It uses the same command dispatch and simulation as desktop; it does not introduce a second ruleset.

| Touch action | Effect |
|---|---|
| Single-finger tap | Select a building, company, person, landmark or target |
| Single-finger map drag | Pan the camera when no building plan is active |
| Two-finger pinch / twist | Zoom and orbit; a gesture cancels accidental tap orders |
| Arrow pad | Move the lord during exploration, pan otherwise |
| Hold Run | Sprint during exploration |
| Explore / Strategy | Enter or leave the third-person expedition |
| Strike / Claim / Weapon | Attack, loot or cycle weapon via the existing world rules |
| Hunt / Jump / Mount / Guard | Exploration, equipment and escort commands |
| Select a company, Map view, March, tap terrain | March the selected company to a valid point using the existing order validator |
| Plans, select building, Map view | Temporarily hide the panel to construct without discarding the chosen plan |
| Show panel | Reopen the map-side plan or company panel |
| Atlas | Open the world survey; map diamonds are interactive |
| Camera controls | Turn, tilt and zoom with buttons, alternative to gestures |
| Scroll top resource strip / bottom order dock | Access buttons when the display is narrow |
| Co-op / PvP | Existing independent lobbies; not store-account matchmaking |

The responsive touch HUD has physical 44 px controls, a scrollable ledger and safe-area offsets. Touch movement clears when focus is lost or a modal opens. Full client play on Android/iOS hardware, real-device pointer capture and accessibility review are still release gates, not already certified features.

## 2. Choose one production platform path

**Recommended for near-term release: preserve the browser game and package the same versioned local assets.** This keeps economies, armies, campaign migration and PvP rules consistent between targets. Prefer a game window with offline assets rather than a launcher that redirects users to the public GitHub site.

| Target | Candidate implementation | Still required |
|---|---|---|
| Windows desktop / Steam | Sandboxed Chromium desktop process (for example Electron) carrying all Valley assets and launching a local owned origin | Build scripts with pinned dependency lockfile, executable/icon, code signing as appropriate, app-data save directory, crash and shutdown recovery, offline cold-boot, DLC/updates policy |
| Android | Native Capacitor runtime and local Valley assets rendered in an Android WebView | Android Studio project and permissions, orientation/safe areas, GPU/thermal/device capability tests, lifecycle save bridge, release signing and Android App Bundle |
| iPhone/iPad | Native Capacitor runtime with WKWebView and bundled assets | macOS/Xcode build and signing, touch UI / safe areas, lifecycle and memory testing, store review, platform-native share/export/restore |
| Full Unreal 5.9 native game | Separate long-term port using UE 5.9 engine/runtime | Reimplement and test all campaign rules, save migration, content pipelines, skeletal rigs, lighting, navigation, networking and shaders; build packaged Windows/mobile targets using Unreal Automation Tool and platform SDKs |

Do not use an operating-system browser executable as a fake native game build. For any packaged wrapper, bundle local textures/audio/scripts in each release. Prevent arbitrary remote navigation and JavaScript access to system APIs. In Electron keep Node access disabled for the renderer, context isolation enabled and sandbox enabled; expose only narrow, validated file/save actions. Restrict network and link opening to the minimum necessary and verify any deep links. Never place signing keys, store credentials, TURN secrets or privileged service tokens in the repository.

## 3. Input, storage and platform service boundary

The shared world owns persistent campaign state and validates all gameplay transactions; the touch adapter synthesizes existing command intent, not new privileged mechanics.

For native release, add a small platform adapter with:

- `save(slot, snapshot)` / `load(slot)`: atomic, versioned local storage, backup, migration and corruption recovery.
- `onSuspend` / `onResume`: pause the simulation safely; preserve the active-time event clock and outstanding resource contracts. Do not simulate missed hours or process runaway catch-up batches on resume.
- `shareInvite` / `openInvite`: only accept bounded, validated version/mode tokens; never expose TURN credentials. Cross-platform co-op needs real phone/PC interoperability tests.
- `exportSave` / `importSave`: explicit user-selected files and the existing campaign validation. No arbitrary filesystem reads.
- `graphicsProfile`: quality settings mapped to renderer target, shadow size, LOD, vegetation and particle budgets with device-specific startup defaults.
- `platformIdentity`: platform account ID only if required. Do not use an editable local profile name as authenticated multiplayer identity.

Platform integrations must not be required to complete offline single-player. Steam Cloud and achievements, Game Center/Google Play Games integration, gamepad and Steam Deck inputs are separate future integration tasks. Current local browser saves are scoped to the site/profile; desktop/mobile wrappers do not automatically have access to them. Export a campaign backup before switching targets.

## 4. Performance targets and QA (go/no-go)

Targets only, not measurements from customer hardware:

| Class | Stress-test scenario | Proposed target |
|---|---|---|
| Minimum PC: i5-4670/FX-4350, 8 GB, GTX 1050/RX-460/A380 | Large town, camera zoom across 200 units and active construction | Stable 30 FPS at 1080p low/medium; no sustained input backlog |
| Recommended PC: i5-7600/Ryzen 3 2200G, 12 GB, GTX 1060-class or better | Four developed centres, field battle, weather and moving camera | Aim for 60 FPS at 1080p; minimize 1% low frame time spikes |
| Midrange Android/iOS | 100 visible animated units near town, weather and pinch/orbit | Stable 30 FPS with adaptive quality; no thermal runaway in 30-minute session |
| Late-game stress | All centre upgrades and army allotments, 25 districts, hundreds of structures; mixed strategic/ground-level camera | Bounded memory and simulation batches; rendering may reduce distant per-soldier detail, but not live counts, damage or economic state |

Measure median and 95th/99th percentile frame time, simulation time, draw calls, geometry submitted, CPU/GPU memory, startup time, mobile heat, network snapshot size and reconnect behavior. Verify quality reductions are render-only and do not alter the host-owned tactical rules. Do not declare performance improved solely because a synthetic test passed. Test low-end hardware, integrated GPUs, restrictive NAT, high latency, packet loss, low bandwidth, browser backgrounding, sleep and app suspension.

Required tests before any release:

1. Fresh install and offline cold boot; no missing art/scripts/audio. Hardware graphics fallback or graceful unsupported-device notice.
2. Founding settlement → housing, resources, sponsored settlers, rare loot, equipment, raids, building upgrades, and army recruitment; simulate a large campaign over multiple years.
3. Save/load/migrate an older campaign, malformed backup rejection, interrupted saves, storage-full handling, app update preserving saves; test old-world import recovery.
4. Mouse, keyboard, touch, zoom/rotation, draw walls/roads, inspect NPCs, drag building rows, pause, dialogs, keyboard focus, modal visibility. Test 360×640 portrait, 640×360 landscape, 1280×720 tablet and 1920×1080 desktop; check scroll reachability and touch targets with actual devices.
5. Co-op and PvP sessions on two independent networks and mobile/PC combinations; host permissions, invalid input, wrong-mode invite, packet sequencing, reconnect and TURN configuration. Current WebRTC is peer-hosted: there is no dedicated authoritative server, relay or cheat-proof matchmaking.
6. Signed application installs and updates on clean test devices. Verify store launch options, packaged assets, executable name, crash logs and save paths.
7. Original asset licenses / provenance, trademark, fiction/violence rating, accessibility settings, accurate screenshots, accurate description and privacy/data disclosures for platform and online features. No paid/randomized real-money loot purchases are part of the V15 browser economy.

## 5. Store submission path

### Steam

- Establish a developer/partner account and authorized project. Obtain the actual application ID, agreements and store submission requirements through Steamworks.
- Create the product metadata, platform depots, supported OS and hardware claims based on tested builds. Configure the executable launch path; assemble all game assets in the depot.
- Build and install a candidate locally, then configure a private testing branch and invite authorized testers. Submit the final candidate and store listing for Steam review; only set public release state when approval and actual build readiness are confirmed.
- Add storefront capsules, trailer and screenshots of the actual playable release; no promotional renders presented as native gameplay.
- Official references: [SteamPipe build and upload workflow](https://partner.steamgames.com/doc/sdk/uploading), [Steamworks review process](https://partner.steamgames.com/doc/store/Review_Process), [Electron security guidance](https://www.electronjs.org/docs/latest/tutorial/security/).

### Mobile

- Create separate Android and iOS projects with the checked-in game assets. Use a persistent app-data save directory; implement resume/suspend, offline boot, orientation/safe areas, share and file pickers.
- Device-test on at least a midrange and low-end Android phone, a recent iPhone and an iPad. Run internal/beta testing before submission.
- Configure Android release signing and upload the generated app bundle; build/archive/sign the iOS project on macOS using Xcode and the authorized Apple developer account.
- Review platform privacy disclosures, content ratings and data permissions. Verify the native app provides meaningful offline gameplay, integrated UI and standalone functionality; a thin web redirect alone is not a release plan.
- Official references: [Capacitor iOS integration](https://capacitorjs.com/docs/ios), [Android app signing](https://developer.android.com/studio/publish/app-signing), [Apple review guidance (including minimum functionality)](https://developer.apple.com/app-store/review/guidelines/).

**Current delivery boundary:** browser touch interface and shared rules can be developed and tested in this repository without store access. Native executables/APKs/AABs/IPAs, signed builds, Steamworks depots, live relay/dedicated servers, store approval and platform-specific performance certification are not included in V15.

## Visual production: the next quality gate

Higher-fidelity **3D assets**, not promotional screenshots, are the first art priority. Commission or produce original, historically informed modular architecture (timber-frame houses, stone gates, slate and thatch roofing), hand-authored foliage, anatomically proportioned modular human meshes, clothing, weapons and working props. Author detailed masters in a DCC package; create game meshes with UVs, baked normal/roughness maps, optimized materials, collision proxies, skeletons and animation sets. Use close/medium/far geometry budgets and consistent texel density; use the same buildings for placement, upgrades, construction and destruction. Test neighboring asset seams, deformation, animation contact, weathering and day/night materials at street and strategy distances.

For a genuinely photorealistic PC target, evaluate a native engine renderer and high-quality meshes before committing to the entire campaign port. A mobile renderer should use scalable materials, baked detail, simplified silhouettes and texture compression rather than forcing the high-end PC preset onto every phone. No photo-real or store-ready visual-quality claim is supported by current procedural art. Asset source files, licenses and ownership should be tracked before distributing any external models. Desktop GPU profiles: default adaptive, append **&quality=high** for native resolution (can be slower), or **&quality=performance** to start with a reduced internal scale.
