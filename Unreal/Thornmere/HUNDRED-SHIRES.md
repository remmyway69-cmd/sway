# The Hundred Shires

[Play the campaign](https://remmyway69-cmd.github.io/sway/Unreal/Thornmere/Content/Valley/?mode=realm&v=8) · [Open the short charter](https://remmyway69-cmd.github.io/sway/Unreal/Thornmere/Content/Valley/?mode=charter&v=8) · [Fight the field battle](https://remmyway69-cmd.github.io/sway/Unreal/Thornmere/Content/Valley/?mode=battle&v=8)

A generation ago, the eastern barons chained the river and collected a toll at every bridge. Each charter you earn frees a stretch of the road. Start in Alderwick. Finish in Crownmere.

## Your first winter

1. Press **Space** to stop the clock. Press **B**, pick **Cottage** and place it on open ground near the town. Resume time. When 48 tenants have arrived, open **Realm → Writ** and sign. The reward goes straight into your stores.
2. Build a granary, a smithy and an abbey. Click the wheat farm and upgrade it, then upgrade the mill. Stockpile food before winter. Watch your free workers in **Stores → Workplaces**.
3. From **Muster**, raise a second company. On Steward the first attack starts on day 20. Cover the central bridge with watchtowers in Alderwick. Other barons may use the side crossings. Read **Realm → Writ** for the current enemy.
4. On the fifth day of each season, open **Realm** for a dispute. **Council** has local petitions separately. Both influence the families who supply your town.
5. After at least 40 days, finish the current writ and drive out all invaders. At the assize, save the milestone or continue. At the start of the next year, use **Realm → Legacy** to train your house. Your town stays with you until its ninth year is sealed.

## The road

There are 25 marches with four shires apiece. Each shire uses a seeded variant of the nine-district valley. The central road network is shared. Woods, outlying fields, building assignments, weather, local productivity, opponents and commissions vary. Each shire is a fresh settlement. Renown, seals, learned traditions and the record of previous towns carry forward.

| Province | Effect |
|---|---|
| Green Downs | Two extra grain per farm tier outside winter, frequent summer rain |
| Pine Reach | Four extra timber daily, frequent mist |
| Salt Marsh | Two extra food daily, frequent rain, six stone upkeep every ten days |
| Copper Hills | Two extra iron per quarry tier, one less grain per farm tier outside winter |
| Frost Heath | Six extra crowns per day, three extra timber needed on winter days |

Peaceful has no scheduled raids. Steward tests the defences every 20 days. Iron oath sends larger forces every 12 days. Only one scheduled force occupies the valley at a time. House Harrow uses squares in the centre. The Red Kites favour archers on the northern road. The Salt Brothers divide their troops between the two outside bridges. The Thorn Guard bring additional soldiers to the southern crossing.

## The yearly writ

Press **R** to open Realm. The first eight years use combinations of sixteen economic, military, social and civic goals. Targets scale by year and position in the march. A goal can be revised twice for 40 crowns per revision. Deliveries can be made in batches. Once the target is met, sign to bank the result, earn 50 crowns, 20 food and 100 renown. An unfinished writ extends the year. The ninth writ requires completion of the six local goals shown in **Chronicle**. This final writ cannot be changed.

**Pacts** sends one convoy at a time. The bread convoy favours guilds, supplying the watch favours retainers, and rebuilding hamlets favours tenants. Returning convoys add ten standing and eight renown. Resolving a border dispute earns ten renown and raises one group's standing by twelve while lowering the other by five. When a new dispute replaces an unanswered one, you lose four loyalty and five standing with the first group. At 75 standing, tenants give two food daily, guilds give five crowns and retainers give one arms. At 70 with all three, collect eight extra crowns each day. A truce costs 120 crowns and 20 standing with retainers, needs at least 60 standing and cancels the next scheduled attack.

**Legacy** awards a seal after the first, fifth and ninth years of every shire. Hearth improves food and storage. Craft improves timber and stone. Banners strengthens both soldiers and towers. Coin improves revenue and discounts the reconstruction convoy. Mercy helps weaker estates and repairs the hall in peacetime. Each tradition has five ranks. After all five are complete, extra seals can buy emergency supplies.

## Waystations

Explore on foot or by horse with **F**. Press **Tab** to pick a destination, then follow the compass and approach within 115 paces. On the ground, use **E** to claim the supplies and open the area for construction within 445 paces. The gift is paid once per location in each shire, subject to storage limits. All twelve earn the Keeper of the roads honour and 200 crowns. Your waystations and position are saved in the current shire. A new shire has a fresh road network to claim.

## Field orders

Open **Muster** and scroll to **Optional field order**. One of six missions becomes available each season. After accepting, select a company and click **Send to field marker**. Hold the gold ring for six seconds without enemies nearby. The marker on the minimap shows where to go. You have ten days from acceptance. Armed opponents can ambush your company on Steward and Iron oath. Send reinforcements or return to the circle after fighting. A completed mission gives supplies, 35 renown, 12 standing and a veteran rank to each company in the ring. Each rank adds 10% damage, up to three ranks. March back to protect the village. A pending field order must resolve or expire before the year closes.

## Saves and duration

The dynasty has independent manual, dawn and start-of-year slots. **Esc** opens the menu. **F5** saves manually. After defeat, retry from the last spring or restore your manual slot. Use the same browser, origin and profile to resume. Private browsing, clearing site data or switching to an offline copy can make earlier saves unavailable.

On desktop browsers, **Esc → Export backup** downloads the active dynasty as a JSON file. **Import dynasty** previews a backup and asks before replacing the autosave and retry checkpoint. The manual slot is kept. File downloads depend on the host browser.

The campaign consists of 900 annual commissions. They use 17 objective types and 12 recurring border disputes. Each of the 36,000 minimum days runs for ten seconds at normal speed. The nominal clock is 100 hours at 1×, 50 at 2× and 25 at 4×. Pausing, missed objectives, battles and retries change actual time. The campaign ends with an account of charters, battles and total days. Its length measures simulated play at normal speed. Story events, maps and goals are assembled from recurring systems.

## Reproduce the campaign tests

Run from the Thornmere folder with Node. Each test uses the normal 50 ms simulation step. The test player places buildings, hires troops, answers petitions, trades, dispatches convoys and signs writs through game actions. At each yearly transition it serializes and reloads the state. The tests skip rendering and wall-clock delays.

```
node Tests/campaign.cjs
node Tests/orders.cjs
node Tests/travel.cjs
node Tests/realm.cjs 0
node Tests/realm.cjs 1
node Tests/realm.cjs 2
```

The first two complete dynasty simulations reached their final charters with 7,200,000 ticks on Peaceful and 7,245,250 on Steward. These runs establish reachability under one strategy. They do not measure how long an individual player stays engaged. The same defensive strategy lost on shire 54 on Iron oath. Placing a second line of towers before the first attack in later shires reached the final charter in 7,252,255 ticks. The test script uses that variation for Iron oath.
