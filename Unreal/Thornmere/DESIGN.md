# Thornmere · The Hundred Shires

The following rules describe the short charter and shared simulation. The [dynasty guide](HUNDRED-SHIRES.md) extends these rules for 100 shires with different raid schedules, regional production, persistent skills and annual objectives. Press **R** for Realm.

**Version 11** supports single-player desktop play in a 3D valley. The browser and Unreal 5.9 Slate host share one JavaScript simulation and renderer. [Play the Bell Siege](https://remmyway69-cmd.github.io/sway/Unreal/Thornmere/Content/Valley/?mode=battle&v=11) for a standalone defence.

## 13 · Rules of the valley

The player governs a market village with 36 people, seven six-bed cottages, a high hall, a woodcutter, a farm, a mill and oven, a market, a quarry and 18 pikemen. The village receives 86 timber, 38 stone, 30 grain, 70 food, 8 iron, 14 arms and 65 crowns. The opening loyalty is 74. The calendar advances one day every ten simulation seconds. Each season lasts ten days.

Build within 445 paces of any completed plot, off the riverbanks and clear of outcrops, the boundary and other foundations. A placement preview and rejection message show whether a site is valid. A worker builds a cottage in 3.2 seconds or another site in 5.5 seconds. Costs are paid at placement. The first tier of any completed player site can be upgraded once for 14 timber, 8 stone and 12 crowns. Dismantling takes 2.4 simulated seconds after confirmation. It returns half the base timber cost rounded down and can remove beds or storage. A hall survives until the player loses.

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

New plots clear nearby trees, level the ground and lay a yard. An access lane connects to the nearest older site or waystation on the same riverbank within 515 paces. Farms add furrows. Demolished sites leave disturbed ground that regrows over 120 simulated seconds. Powder explosions leave separate blast scars.

## 14 · Input and platform

| Action | Desktop mouse | Desktop keyboard |
|---|---|---|
| Explore or return | Explore button, right-click to return | F |
| Move and sprint | — | WASD or arrows, Shift to sprint |
| Mount, jump and loot or claim | Buttons on the exploration card | Q, Space, E |
| Strike in exploration | Left-click to aim, or use Strike for automatic aim | X |
| Survey and track | Map, then select a diamond | Tab toggles the chart |
| Orbit and tilt | — | `[` and `]` turn, **V** changes pitch |
| Hide or restore the interface | — | H |
| Follow a person | Click a villager or Alt-click a fighter | N follows the nearest villager, Esc releases the camera |
| Move view | Drag the ground or click the minimap | WASD or arrows |
| Zoom and recenter | Wheel at cursor, +/- near minimap, crest or house | +, −, Home |
| Build | Build → plan → dry land | B opens plans, hold Shift to repeat placement |
| Fortify | Build → Defences, click once or drag a palisade line | Z rotates a wall or gate plan |
| Inspect | Click a building or defence, hover a resource | Esc closes the selection |
| Manage | Stores, Council, Muster, Chronicle, Guide | I, C, M, J, ? |
| March | Select blue banner or company, then right-click destination | Shift-click also marches |
| Cancel | Right-click outside a troop command, or × | Escape closes a panel then opens menu |
| Time | Lower-left pause and speed buttons | P or Space in strategy, 1, 2, 4 |
| Save, restore and settings | Lower-left menu | F5 quick save, Esc for menu |
| Skip film | Return to the valley | Any unmodified key |

The UI intercepts its own clicks. A drag pans the map or lays a palisade when its plan is active. In strategy mode, Space pauses construction and simulation but permits management orders. Some hosts reserve F5 and Esc, so menu controls are available. A keyboard and mouse at 1280 × 720 or larger are the design target. Gamepad, phone and console profiles have not been implemented.

## 15 · Movement and collision

An orthographic camera looks over 15,200 × 9,700 map units. Orbit and tilt change the projection. Middle-drag or the bracket keys rotate the camera; V changes tilt. Y cycles four distinct player armor, horse and heraldry styles. Picking converts a screen position back to the terrain, accounting for the height of the ground.

The lord moves on foot or on horseback. A 120 Hz movement step integrates velocity, acceleration and vertical gravity at 9.81 m/s² with 18 map units per metre. A controlled jump requires 12 stamina. A running start helps clear the practice rail southeast of the hall. Water, buildings, cliffs, trunks, stone deposits and waystations have contact shapes. On contact, only inward velocity is cancelled. Roads increase speed by 18%. Snow, rain, heather and frost affect either speed or traction. The lord can strike raiders but cannot block troop movement or take damage. Characters use procedural joint motion. Buildings have exterior collision shapes.

The settlement and armies use a separate 50 ms step. On entry, exploration resumes the game at 1×. The lord remains at real-time speed if the strategy clock is accelerated later. March speed is 41 paces per second for melee companies and 36 for bows. Rain and snow reduce company speed to 77%. Troops route across nine crossings and separate under 68 paces. The lord's contact rules apply to the individual character. Villagers find routes around buildings and closed gates. Company combat uses group positions and individual animated ranks.

## 16 · Tactical combat

Select a company to see range and choose stance. Hold stays put once a march ends and takes 24% less incoming melee damage. Guard pursues threats inside 250 paces. Advance engages within 540. In campaigns, idle Guard companies within 680 paces of the hall also respond to enemies within 320 of it. Raiders usually pursue within 365 paces or head for the hall. Obstacles and an active lure can redirect them. Orders override pursuit. Hold still permits a march order. The formation affects both the soldier layout and the combat calculation.

| Formation | Effect |
|---|---|
| Ranks | Standard speed, protection and output |
| Line | +13% frontal damage, +20% incoming arrow damage |
| Square | Cancels the rear attack bonus, moves at 75%, deals 87% damage |

Melee checks company centres within 76 paces every 1.13 seconds. Bows check 248 paces every 1.85 seconds, dropping to 164 in mist. Inside 86 paces bows inflict only 43% of normal damage. Eligible hits use remaining troops × 0.94 for melee or 1.25 for bows × a seeded 0.85–1.17 factor. Formation modifiers, defender facing and the friendly loyalty factor (0.82 + loyalty / 285) then apply. A strike from behind the defender's facing threshold deals 42% extra unless the defender is in square. Each 12 accumulated damage removes one soldier. Wind-up, follow-through, arrows, hit flashes, recoil, falls and a casualty count illustrate the exchange. Company damage is settled before the visual impacts.

Courage falls with damage. Friendly companies below 21 courage receive a retreat order toward the hall. Reinforcement can restore up to five lost troops and reset courage for 5 arms, 8 crowns and an available worker. Unopposed raiders within 86 paces damage the hall by six every 1.3 seconds. Restore 35 integrity with eight stone up to the cap of 100.

### Fortifications and siege orders

| Defence | Price | Build time | Durability |
|---|---|---|---|
| Oak palisade | 5 timber per 64-pace section | 2.4 s | 132 |
| Guard gate | 8 timber and 4 stone | 3.3 s | 190 |
| Lure bell | 9 timber and 2 iron | 3.8 s | 90 |
| Powder cask | 3 timber and 5 crowns | 1.4 s | 15 |

Place defences within 520 paces of a completed site or 440 of a claimed waystation. Drag up to 12 wall sections at once, with a limit of 160 defences. Check the full cost before committing. A gate can open or close after completion. Raiders attack closed obstacles within 30 paces. Repair a damaged defence for three timber.

One bell at a time can draw raiders within 680 paces for 12 seconds. Field sentries ignore it. Each bell recharges in 30 seconds. A cask has a one-second manual fuse and can ignite when a raider approaches within 50 paces. A blast pushes and damages companies on both sides within 128 paces, weakens fortifications and chains to other casks within 110. Keep defenders well back.

The high hall shoots at enemies within 267 paces every 1.42 seconds. Staffed towers strengthen its campaign volley in addition to firing their own shots.

### The lord

The lord swings for 0.706 seconds and spends 10 stamina. At 54% of the swing, a raider in front within 50 projected units and within 74 paces of its company centre takes 13 company damage on the next tick. With auto-aim the nearest company sets the facing. A search lasts 1.18 seconds and awards the contents at 54%. Exiting exploration early cancels any pending contact. Stamina recovers between actions.

Campaigns begin with one six-crown chest near the lord. Fallen enemy companies leave eight crowns and two arms in a chest, subject to stock limits. Forty unopened chests are retained. Stand within 31 paces and use E. Waystations use the same gesture. Demolition timers and unopened chests are saved.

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

Peaceful has no scheduled raids. Steward sends attackers every 12 days. Iron oath sends an extra, stronger company every eight days. A challenge summoned from Muster increases the raid counter. Numbers grow with the counter up to eight hostile companies of 32. Raiders can arrive from any compass quarter. A raid of three to five companies uses two fronts and a larger one uses three. The next scheduled force changes its lead direction. Choosing a new difficulty starts a new campaign.

The menu, scenario briefing, prologue and result screens stop the simulation. Losing focus pauses the game. Speed settings are 1×, 2× and 4×. Save data includes the clock, stocks, RNG state, sites and construction, companies, positions, orders, fortifications, fuses, blast scars, cooldowns, opinions and achievements. Camera position, transient villagers, effects, music and menu selection are local presentation state. Local storage holds a manual slot and a dawn autosave. The direct battle link has its own namespace and always opens a fresh battle. To restore progress there use its menu. Browser profiles do not share saves with Unreal.

## 22–24 · Place, mission flow and teaching

Thornmere is a fictional river settlement on the old wool road. The high hall stands above the central market. Woodcutters favour the western stands. Quarrymen work the rock above the northern road. Nine bridges link the riverbanks. Check the approaching banners before committing a reserve.

The charter is one continuous map. The visible objective links to the relevant panel and advances when its conditions are satisfied. The first visit teaches housing and placement, then introduces food storage, the forge, recruitment, social stability and winter defence. The handbook can be reopened at any time. The Bell Siege starts paused. Four pike and four bow companies of 16 defend the hall against eight companies of 18 approaching from three fronts. Defeat every hostile company before the hall falls. The scenario is available independently of campaign progress.

## 25–26 · Residents, politics and conversation

Up to 480 named residents follow a work, delivery, home and social routine. Foresters chop and carry wood, reapers gather wheat, millers fill sacks and smiths forge blades. Households reserve different standing places and plan routes around obstacles using a bounded A* search. Residents seek shelter if raiders come within 165 paces. Click a person to follow their actions. The labour ledger determines production even if a resident is still travelling.

Tenants respond to rations, shortages and crowding. Guilds watch the market and taxes. Retainers watch the treasury, hall integrity and incursions. Each estate below 35 removes two daily loyalty and imposes a particular penalty. Tenants withhold three grain, guilds cost five crowns and retainers lose six courage. At 60 loyalty and with beds available, up to three people arrive on even days. Hunger, lack of fuel, overcrowding or loyalty below 30 can drive two residents away each day. Zero loyalty, fewer than six people or a destroyed hall ends a campaign.

Four named petitioners bring a choice of two replies. Alys asks for relief, Gareth for a repair decision, Wren for shelter and Oswin for a feast. Response costs, beds and resource limits matter. The council remembers its latest ruling and the chronicle records earlier ones. The next petitioner becomes available every six days after the previous one has been heard. Choices move the relevant estate by +7 or −5. Dialogue is authored and finite.

## 27–28 · Balance and honours

The first short charter raid gives a Steward player 110 simulation seconds to prepare. A workable opening is cottage, granary, smithy, abbey, second pike company and two well-sited towers. The campaign test checks day 42 and compares the original battle with a restored copy. Separate checks exercise defeat, both crossing directions, market spread, level limits and the standalone battle.

Beyond charter rewards, the first 300 crowns, two defended raids, four petitions resolved and 50 residents each trigger a named honour and 20 crowns once. A single deterministic campaign check establishes reachability. Economy tuning and difficulty across many player strategies still need longer playtests.

## Offensive expeditions

The 25 districts contain 40 fortified outposts. Use the Outposts panel (G), choose an eligible company, pay food proportional to route and company size, and march. Defenders activate when approached. Reinforce or withdraw; clear and occupy the camp to receive supplies, daily income and a new expansion site.

## Version 11 · Shared settlement and expanded village

The private WebRTC room is host-authoritative. Friends exchange an offer link and answer code over Discord. The host owns supplies, production, construction, claims, battle damage and saving. Guests send movement and checked orders, receive state snapshots and see one another’s avatars. A restrictive network may require a TURN relay that is not included. Closing the host ends the session; guests return to their own local saves.

Named resident work orders reserve real workforce slots and prioritize the selected site’s full staff. Orders can be released back to automatic staffing, and disappear when their target is no longer a valid job. The NPC inspector provides dialogue and work reassignment. Thirty persistent waystations provide extra rewards and settlement anchors.

Stone wells reduce spoilage and improve loyalty; inns exchange food for crowns and loyalty; fletcher workshops convert timber into arms and crowns. Ramparts are tougher than palisades, stakes hurt approaching enemies, and ballistas fire long-range bolts. Player weapons are sword, spear, longbow and axe, with different stamina, windup, reach and contact arcs.

The US sky clock is based on the device’s time in a selected US time zone and observes daylight saving. Economic time is still accelerated and weather is game-simulated; turning off real-world daylight does not affect the simulation. Gust fields, animated foliage, wet terrain and rainfall run independently of the day counter.

## 29–34 · Visual and sound production

| Item | In-game implementation |
|---|---|
| 29 · Art direction | Warm plaster, dark oak, slate, terracotta and gilt. Blue-green identifies defenders and red marks raiders. |
| 30 · Characters | Three-dimensional people and horses use articulated limbs. Gaits track distance. Combat, hauling, harvesting, hammering and looting have separate poses. |
| 31 · Environment | A height mesh changes with foundations. Timber frames, trusses, walls and roofs appear in stages. Windmill sails rotate and the lure bell swings. |
| 32 · UI | Siege orders show attackers by direction and hall integrity. The building panel separates Town and Defences. An inspector follows people. H clears the display. |
| 33 · Effects and sound | Original 44.1 kHz positional Web Audio cues include bowstrings, arrow flight, blade contacts, bells, fuses, explosions and material-dependent steps. The music blends Hearthsong and Old Road with distance. |
| 34 · Cinematics and artwork | The optional prologue follows the road to the hall. The cover render is in Art/Thornmere.webp. |

### Renderer and test scope

The 3D world uses WebGL 2, depth testing and real-time shadows. The HD backing store targets 1920 × 1080 in normal landscape viewports. A software renderer consumes the same triangles at adaptive resolution when WebGL 2 is unavailable. The HUD, maps and menus are two-dimensional. The Unreal project displays the game in a Slate SWebBrowser viewport. The models are generated at runtime in JavaScript. The Windows UE 5.9 host still needs a local rebuild, packaged-file checks and input and audio tests. No PC hardware benchmark is claimed.
