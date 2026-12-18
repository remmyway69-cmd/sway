# Thornmere · The Hundred Shires

The following rules describe the short charter and shared simulation. The [dynasty guide](HUNDRED-SHIRES.md) extends these rules for 100 shires with different raid schedules, regional production, persistent skills and annual objectives. Press **R** for Realm.

**Playable scope** — A desktop, single-player real-time strategy campaign and one pitched battle on an original illustrated map. The engine host uses Unreal 5.9 Slate and an embedded web viewport. The browser and the Windows host share the same game files. All measures below describe the current rules. The final section lists separate production work.

## 13 · Rules of the valley

The player governs a market village with 36 people, seven six-bed cottages, a high hall, a woodcutter, a farm, a mill and oven, a market, a quarry and 18 pikemen. The village receives 86 timber, 38 stone, 30 grain, 70 food, 8 iron, 14 arms and 65 crowns. The opening loyalty is 74. The calendar advances one day every ten simulation seconds. Each season lasts ten days.

Build within 445 paces of any completed plot, off the riverbanks and clear of outcrops, the boundary and other foundations. A ghost image and rejection message show whether a site is valid. A worker builds a cottage in 3.2 seconds or another site in 5.5 seconds. Costs are paid at placement. The first tier of any completed player site can be upgraded once for 14 timber, 8 stone and 12 crowns. Dismantling needs confirmation, returns half the timber rounded down and can remove beds or storage. A hall survives until the player loses.

| Plan | Base price | Workers after completion | Base service per day or permanent effect |
|---|---|---:|---|
| Cottage | 12 timber | 0 | 6 beds |
| Woodcutter | 8 timber | 2 | 6 timber, or 9 within 290 paces of a woodland centre |
| Wheat farm | 14 timber | 3 | 6 / 9 / 12 / 0 grain by season, +1 in spring or summer rain |
| Mill & oven | 16 timber, 4 stone | 2 | Up to 6 grain converted at two food per grain |
| Quarry | 12 timber | 2 | 4 stone, or 6 within 260 paces of rock, plus 2 iron |
| Smithy | 18 timber, 10 stone | 2 | 2 iron and 2 timber become 3 arms |
| Granary | 14 timber, 4 stone | 1 | +120 capacity per good and prevents food spoilage |
| Market | 16 timber, 5 stone | 2 | 5 crowns, allows trading and standing orders |
| Abbey | 24 timber, 15 stone, 25 crowns | 2 | +2 daily loyalty per tier up to 3, improves estate opinions |
| Watchtower | 10 timber, 12 stone | 2 | 19 damage at up to 285 paces every 1.6 seconds |
| Garrison | 26 timber, 14 stone | 3 | Two additional companies and archer recruitment |

Each tier adds its base service again where applicable. Worker counts stay constant. Loyalty and company limits cap the corresponding benefits. Close a workplace in Stores to release its workers. Workers cover construction first, then completed sites in foundation order. Jobs that cannot be completely staffed stay idle. Labour equals the floor of 68% of population less one worker per five soldiers rounded up in each company.

## 14 · Input and platform

| Action | Desktop mouse | Desktop keyboard |
|---|---|---|
| Explore or return | Explore button, right-click to return | F |
| Move and sprint | — | WASD or arrows, Shift to sprint |
| Mount, jump and loot or claim | Buttons on the exploration card | Q, Space, E |
| Strike in exploration | Left-click to aim, or use Strike for automatic aim | X |
| Survey and track | Map, then select a diamond | Tab toggles the chart |
| Move view | Drag the ground or click the minimap | WASD or arrows |
| Zoom and recenter | Wheel at cursor, +/- near minimap, crest or house | +, −, Home |
| Build | Build → plan → dry land | B opens plans, hold Shift to repeat placement |
| Inspect | Click a building, hover a villager or resource | Esc closes the selection |
| Manage | Stores, Council, Muster, Chronicle, Guide | I, C, M, J, ? |
| March | Select blue banner or company, then right-click destination | Shift-click also marches |
| Cancel | Right-click outside a troop command, or × | Escape closes a panel then opens menu |
| Time | Lower-left pause and speed buttons | P or Space in strategy, 1, 2, 4 |
| Save, restore and settings | Lower-left menu | F5 quick save, Esc for menu |
| Skip film | Return to the valley | Any unmodified key |

The UI intercepts its own clicks. A drag over five pixels cancels a placement click. Modifier shortcuts for the browser are respected. In strategy mode, Space pauses construction and simulation but permits management orders. Some hosts reserve F5 and Esc, so menu controls are available. A keyboard and mouse at 1280 × 720 or larger are the design target. Gamepad, phone and console profiles have not been implemented.

## 15 · Movement and collision

The overhead camera can zoom between 0.53× and 3.6× with a viewport-dependent minimum. The map spans 9,120 × 5,820 units, with the earlier 3,040 × 1,940 valley at the centre. A bounded cache draws the visible terrain in tiles. Spatial queries narrow the list of trees and rocks used for collisions.

The lord moves on foot or on horseback. A 120 Hz movement step integrates velocity, acceleration and vertical gravity at 9.81 m/s² with 18 map units per metre. A controlled jump requires 12 stamina. A running start helps clear the practice rail southeast of the hall. Water, buildings, cliffs, trunks, stone deposits and waystations have contact shapes. On contact, only inward velocity is cancelled. Roads increase speed by 18%. Snow, rain, heather and frost affect either speed or traction. The lord can strike raiders but cannot block troop movement or take damage. This custom overhead simulation has no skeletal physics, interiors or ragdolls.

The settlement and armies use a separate 50 ms step. On entry, exploration resumes the game at 1×. The lord remains at real-time speed if the strategy clock is accelerated later. March speed is 41 paces per second for melee companies and 36 for bows. Rain and snow reduce company speed to 77%. Troops route across nine crossings and separate under 68 paces. The lord's contact rules apply to the individual character. Villager routes and company formations remain abstract.

## 16 · Tactical combat

Select a company to see range and choose stance. Hold stays put once a march ends and takes 24% less incoming melee damage. Guard pursues threats inside 250 paces. Advance engages within 540. The enemy pursues within 365, otherwise it heads for the hall. Orders override pursuit. Hold still permits a march order. The formation affects both the soldier layout and the combat calculation.

| Formation | Effect |
|---|---|
| Ranks | Standard speed, protection and output |
| Line | +13% frontal damage, +20% incoming arrow damage |
| Square | Cancels the rear attack bonus, moves at 75%, deals 87% damage |

Melee checks company centres within 76 paces every 1.13 seconds. Bows check 248 paces every 1.85 seconds, dropping to 164 in mist. Inside 86 paces bows inflict only 43% of normal damage. Eligible hits use remaining troops × 0.94 for melee or 1.25 for bows × a seeded 0.85–1.17 factor. Formation modifiers, defender facing and the friendly loyalty factor (0.82 + loyalty / 285) then apply. A strike from behind the defender's facing threshold deals 42% extra unless the defender is in square. Each 12 accumulated damage removes one soldier. Wind-up, follow-through, arrows, hit flashes, recoil, falls and a casualty count illustrate the exchange. Company damage is settled before the visual impacts. A hit below the next casualty threshold shows “Hit”.

Courage falls with damage. Friendly companies below 21 courage receive a retreat order toward the hall. Reinforcement can restore up to five lost troops and reset courage for 5 arms, 8 crowns and an available worker. Unopposed raiders within 86 paces damage the hall by six every 1.3 seconds. Restore 35 integrity with eight stone up to the cap of 100.

The lord swings for 0.706 seconds and spends 10 stamina. At 54% of the swing, a raider in front within 50 projected units and within 74 paces of its company centre takes 13 company damage on the next tick. With auto-aim the nearest company sets the facing. A search lasts 1.18 seconds and awards the contents at 54%. Exiting exploration early cancels any pending contact. Stamina recovers between actions.

Campaigns begin with one six-crown chest near the lord. Fallen enemy companies leave eight crowns and two arms in a chest, subject to stock limits. Forty unopened chests are retained. Stand within 31 paces and use E. Waystations use the same gesture. Dismantling takes 2.4 simulation seconds. The site stays active until removal, then half its base timber cost is returned. Demolition timers and unopened chests are saved.

## 17–19 · Progression, inventory and rewards

| Charter goal, in order | Reward |
|---|---|
| Finish an eighth cottage | 15 crowns and 10 timber |
| Finish a granary and hold 65 food | 18 timber and 8 stone |
| Build a smithy and hold 18 arms | 18 arms and 25 crowns |
| Field two companies | 15 stone and 25 food |
| Reach 48 people, an abbey and 65 loyalty | 80 crowns and 45 timber |
| Enter the second year with the hall standing | 100 crowns and 50 food, free play |

Completed conditions are checked in order and rewards trigger once. Borough and town titles appear at 45 and 60 residents. The local ledger sorts by quantity or name and shows day-to-day changes. Supplies are pooled. Each good has 110 capacity before granaries. Crowns have their own limit of 99,999. Excess deliveries are lost. Arms equip an entire levy on muster. There are no individual gear slots.

The hall supplies 2 timber and 3 food per day. Mill and forge batches require inputs and output space. Without an active granary, one in every 40 food spoils daily. Food demand is population × 0.16, 0.24 or 0.31 rounded up, plus one per company. Firewood consumes one timber per 30 residents, rising to one per seven in winter, rounded up. A village earns the floor of population × tax band (0, 1 or 2) / 8 crowns, then pays two per company.

The market trades five units at a time. The buy quote rotates with the day and rises by six crowns for food in winter. Sale proceeds are 65% of the quote rounded down. Optional standing orders buy five food below 45 and sell five timber above 75. They run once per dawn if funds, market staff and space permit. A company costs 15 arms, 25 crowns, eight food and three free workers. Capacity begins at two and tops out at eight. A defeated attack pays 40 crowns, six arms and six loyalty.

## 20–21 · Difficulty, time and persistence

Peaceful has no scheduled raids. Steward sends attackers every 12 days. Iron oath sends an extra, stronger company every eight days. A challenge summoned from Muster increases the raid counter. Numbers grow with the counter up to eight hostile companies of 32. Choosing a new difficulty starts a new campaign.

The menu, scenario briefing, prologue and result screens stop the simulation. Losing focus pauses the game. Speed settings are 1×, 2× and 4×. Save data includes the clock, stocks, RNG state, sites and construction, companies, positions, orders, cooldowns, opinions and achievements. Camera position, transient villagers, effects, music and menu selection are local presentation state. Local storage holds a manual slot and a dawn autosave. The direct battle link has its own namespace and always opens a fresh battle. To restore progress there use its menu. Browser profiles do not share saves with Unreal.

## 22–24 · Place, mission flow and teaching

Thornmere is a fictional river settlement on the old wool road. The high hall stands above the central market. Woodcutters favour the western stands. Quarrymen work the rock above the northern road. The eastern bank is the mustering ground for the rival barons. The three central bridges offer a direct route, a northern crossing and a southern flanking march.

The charter is one continuous map. The visible objective links to the relevant panel and advances when its conditions are satisfied. The first visit teaches housing and placement, then introduces food storage, the forge, recruitment, social stability and winter defence. The handbook can be reopened at any time. The standalone battle places four pike and four bow companies of 16 on the west against eight eastern companies of 18. Defeat all opponents before the hall falls. There is no campaign requirement to play the battle.

## 25–26 · Residents, politics and conversation

Up to 90 walking figures represent households. They alternate between home, work or the hall, and the market, and head for safety when a nearby threat comes within 160 paces. Hover to see the name and activity. Output follows aggregate job allocation rather than each walker's arrival. The region uses rule-driven decisions, with no external AI accounts or runtime services.

Tenants respond to rations, shortages and crowding. Guilds watch the market and taxes. Retainers watch the treasury, hall integrity and incursions. Each estate below 35 removes two daily loyalty and imposes a particular penalty. Tenants withhold three grain, guilds cost five crowns and retainers lose six courage. At 60 loyalty and with beds available, up to three people arrive on even days. Hunger, lack of fuel, overcrowding or loyalty below 30 can drive two residents away each day. Zero loyalty, fewer than six people or a destroyed hall ends a campaign.

Four named petitioners bring a choice of two replies. Alys asks for relief, Gareth for a repair decision, Wren for shelter and Oswin for a feast. Response costs, beds and resource limits matter. The council remembers its latest ruling and the chronicle records earlier ones. The next petitioner becomes available every six days after the previous one has been heard. Choices move the relevant estate by +7 or −5. Dialogue is authored and finite.

## 27–28 · Balance and honours

The first short charter raid gives a Steward player 110 simulation seconds to prepare. A workable opening is cottage, granary, smithy, abbey, second pike company and two well-sited towers. The automated test plays that route to day 42 and verifies identical results after serializing and restoring the first raid. Separate checks exercise defeat, both crossing directions, market spread, level limits and the standalone battle.

Beyond charter rewards, the first 300 crowns, two defended raids, four petitions resolved and 50 residents each trigger a named honour and 20 crowns once. A single deterministic campaign check establishes reachability. Economy tuning and difficulty across many player strategies still need longer playtests.

## 29–34 · Visual and sound production

| Item | Art and interaction specification | Delivered scope |
|---|---|---|
| 29 · Art direction | Warm plaster, dark oak, slate and terracotta roofs against meadow green. Oxblood and gilt mark authority. Blue-green marks friendlies and red marks raiders. | Original detailed cutouts, a fallback Blender atlas, custom crest, icons and a seasonal palette. |
| 30 · Characters | Field figures read as heads, tunics, moving legs, pikes, bows or shields. A blue or red pennant and count identify companies. Villagers move between destinations, wait and flee. | Articulated character and horse rigs baked to 2,490 frames. Five rendered camera angles yield eight facings with reflection. Formation members close ranks and plant their feet to strike. |
| 31 · Environment | Nine stone bridges, clustered tree lines, planted fields, resource outcrops and plot paths frame the settlement. Seasonal colour, moving water, sails, birds and chimney smoke give it motion. | A shared valley layout, 52 detailed cutouts, a meadow texture, 20 fallback atlas cells, seeded scenery and runtime effects. |
| 32 · UI | The left charter guides the next move. The top ledger shows critical stocks. The bottom strip controls time, construction, trade, council, armies and camera. | Desktop pointer and keyboard layout. The browser campaign was checked live. Platform certification and a full accessibility audit remain open. |
| 33 · Effects and sound | Rain streaks, snowfall, fog tint, smoke, falling rafters, flying chips, coin glints and arrow arcs separate weather from game feedback. Bell tones mark progress, low horns warn of raids. | Canvas compositing, procedural Web Audio cues, an original two-part score, nature layers and volume controls. The game uses no custom Unreal shaders or Niagara systems. |
| 34 · Cinematics and artwork | A 13-second camera move follows the eastern road to the hall while three lines establish the conflict. Any key skips. | Open Guide → Watch the prologue. The separate cover render is Art/Thornmere.webp. Art/poster.py reproduces the 3D scene. |

### Remaining production scope

The current game uses flat terrain and pre-rendered art. It does not contain a freely rotating native 3D Unreal landscape, physics-driven individual soldiers, multiplayer, full character rigs, voiced cutscenes or console builds. The Windows host has not been compiled in the development environment. The first Windows acceptance run should check viewport focus, sound after a click, input capture, two save slots, file staging and browser-plugin availability in a packaged build.
