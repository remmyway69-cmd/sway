# First Watch | V28 patch review

Base is remmyway69-cmd/sway at cb2ab612c59412c236fd53973604938bc9247837
with all six postimages of Thornmere-V27-Shortcut-Review.diff. The patch
paths are relative to the repository root. No changes to assets, input bindings,
save schema, payout amounts, charter gates or launchers.

## Fields and Wells increment on the V28 HUD baseline

The preceding base and no-schema-change note describe the original First Watch patch.
With this separate increment, keep the command below for classic rules. Repeat it
in a fresh standalone process with -ThornmereFieldsWatchTest in place of
-ThornmereFirstWatchTest. Specify one switch and one -ThornmereSeed per run.
Fields fixtures cover 438125, 73, 1019, 4109 and 87211 in that order. Expected
Day 4 stocks are 31, 33, 32, 30 and 30. Classic still requires 32, or 34 in rain.
For 438125, spring base 7 plus zero soil and moisture adjustment replaces the
classic 8. Groundwater 43 plus half of Day 3 rain yields 51 on a clear Day 4.
Both runs require two on-site workers, no well, 18 food before midnight, and
defer arrivals. Both continue through the same real raid and duplicate-grant checks.
These flags are test-only and never load a campaign slot.

New games use Fields (27161). Title L continues Fields first, then classic if
Fields files are absent. Shift+L selects classic. Shift+click Continue imports
the original V27/V28 pair. Save and reload within a campaign stay in its family.
Use disposable saves only. Test Z and the separate well button in Fields, and
confirm the original six plan buttons retain their positions in both profiles.

## Expected play

Keep a hall standing through the first raid. The tower, third cottage and
two recruits are charter goals. They are not additional conditions for
repelling a raid. The horn sounds on crossing 18:00 on day 3. The approach
arrow appears only after enemies spawn. It follows the nearest living raider
relative to the camera pivot, and is not a prediction of the spawn bearing.

The first defence pays the existing seven crowns and up to four approval.
Watchfire pays a separate 15 crowns and 10 timber once eligible. The result
stays for 20 unpaused seconds even if both occur together. Losses count actual
deaths and destroyed buildings, not changes in employment or new arrivals.
Troop, lord and tower kills use the lethal damage source. Tower kills still
give no individual loot. A replacement recruit costs 5 food and 8 crowns.
The existing full charter still requires two defences, ten people and twelve
food after earlier milestones. Check the next objective in the left panel.

## Verification plan after approval

Use a disposable, asset-complete copy with its own Saved directory. The
following checks are proposed, not recorded passes. Use fresh logs per run.

1. Compile Tests/native28_watch.cpp with C++17 and assertions enabled.
   Run that executable and Tests/native27_hud.py, plus the existing V27 checks.
   The portable checks cover phase edges, charter gates and HUD hit boxes.
2. On a development editor build with WITH_DEV_AUTOMATION_TESTS, run
   Thornmere.Native.Campaign.CheckpointRoundTrip and
   Thornmere.Native.Campaign.FirstWatch2601 in Automation. The latter uses
   synthetic format-2601 records serialized entirely in memory.
3. In a separate standalone Game process use the following UnrealEditor
   arguments, with a real path to the isolated project. Do not combine with
   the V27 smoke flag. The controller ignores gameplay input in this mode.

       Thornmere.uproject -game -unattended -log -ThornmereSeed=438125 -ThornmereFirstWatchTest

   Require a fresh FirstWatch BEGIN and FirstWatch PASS for the same seed
   plus exit status zero. A normal launch, missing report, crash, timeout or
   V27 smoke PASS cannot substitute. Repeat on 73, 1019, 4109 and 87211.
   The 300-second watchdog requires ticking. Use an external timeout for hangs.

   The test constructs three buildings, pays for a guard and archer, observes
   actual worker movement, isolates 0/1/2 attendance and skips to late day 3.
   It postpones new settlers, checks a real daily food tick including weather,
   lets the scheduler spawn four enemies, buys two reinforcements and orders
   defenders toward the nearest threat. Require actual advance and combat,
   a surviving hall and tower for this fixture, four credited kills and exact
   reward accounting. Repeated resolution and charter calls must be inert.
   This is a controlled defence, not a hands-off balance or UI test.

## Manual acceptance

- In 1280x720 and 1920x1080 at 1x, 4x and pause, verify the countdown,
  single warning, correct raid bearing after Q/E, meter legibility, no
  click-through on either panel and the four-line impact log. Y hides the
  HUD, Tab shows controls, and J sparring never shows First Watch.
- Reproduce a misty approach behind roofs. Triangles identify enemies and
  shields identify friendlies, including over occluding roofs. Confirm the
  gold wind-up edge clears on impact or cancellation. Check a missed swing,
  a nonlethal lord hit and lethal guard, archer, tower and lord hits. Log
  actual health loss. No kill on a miss or individual loot for a tower kill.
- Circle a tower and the posts on both sides of a rotated farm with F.
  Check yaw and movement, close and far zoom, upward and downward pitch,
  rapid reversals, pause, death and return to strategy. Check for camera
  pumping or clipping. The temporary steeper angle uses approximate bounds.
- Allow the original two troops to fall, then muster replacements. The
  summary must still count the losses. If the hall stays at 100%, the
  summary and Watchfire grant must remain separate. At four people the
  charter must still require further growth. The next raid is due day 7
  for a day-4 clear. No assumption of a fixed bearing or survivor count.
- Win without a tower. Expect a first-defence result but no premature
  Watchfire grant. Build a tower later after prior milestones and confirm
  the grant once. Lose the last hall in a separate run. Expect defeat and
  the existing recovery menu, no wave payment. Check a capped approval of
  98 increases to 100 and the recap reports only +2.

## Save matrix

Use only duplicated fixtures in the isolated project. Compare pre/post file
hashes of the source copies. Never point tests at a live campaign.

- Cold load a real V27 and V27.1 pair in turn. Verify day, resources,
  partial construction, two distinct farm assignments and the next bonus.
  Test P then S, restart, L. A held movement key must not save.
- Load just before the warning and inside it. The latter restores the card
  silently. Reload during combat. Expect the same living units, orders,
  health and one wave, with pending strikes discarded as in V27. Losses
  and kills are explicitly counted since load. No earlier statistics carry.
- Reload immediately after payout and again after completing the charter.
  Compare gold, timber, food, raid count, charter stage and victory. No
  duplicate payout, phantom wave, stale result or lost full victory.
- In throwaway pairs only, invalidate the latest checkpoint. Expect fallback
  to the older valid slot. With both invalid, expect the current realm to
  remain intact. Sparring must never replace either realm slot.
