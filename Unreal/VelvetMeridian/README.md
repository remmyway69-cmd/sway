# Velvet Meridian
An original Unreal Engine 5.9 virtual-chip casino collection, separate from SWAY: Afterlight and the existing browser game.

## Play on Windows
1. Extract the whole repository archive. Open `Unreal/VelvetMeridian`.
2. Close Unreal Editor and double-click **Build-and-Play.cmd**. It detects the user's UE 5.9 installation, compiles the editor module, automatically generates the map and material, and launches the game in a window. The first build and shader compilation may take time.
3. Click a game, choose a wager, and start a round. Click View Lounge (or Tab) to see the original runtime-generated 3D casino interior.
4. To edit the project rather than play directly, use **Edit-in-Unreal.cmd**. If you are in the editor, press Play to generate and view the casino and HUD.

Requires Windows, Unreal Engine 5.9 and a working C++ toolchain. Build errors are written to `Meridian-build.log`; map creation errors are written to `Meridian-setup.log`. The map and lounge material are generated locally; there are no external sample assets to download. No Lumen or hardware ray tracing required.

## Four playable tables
- **Blackjack:** shuffled standard 52-card deck, hit, stand, double down, natural pays 3:2, push returns stake, dealer stands on all 17s. No split, insurance or surrender.
- **European roulette:** 37 equally likely pockets, red/black/even/odd, zero and individual number bets. Outside bets return 2x on a win; straight bets return 36x. Zero loses on outside bets. Wheel animation lands on the drawn pocket.
- **Gem reels:** three equal six-symbol reels. Exact pair returns 2x; triples return 10x, 7x, 5x, 4x, 3x or 3x; otherwise zero. Complete triple outcomes total 32 stake-equivalents out of 216; exact pairs contribute 180 out of 216, for 98.148% theoretical return.
- **High/low dice:** two fair six-sided dice. Low (2–6) and high (8–12) each have 15/36 probability and return 2x; seven has 6/36 probability and returns 5x. Payout multipliers include original wager.

Choose stakes of 10, 20, 50, 100 or 200 fictional chips. Start with 1,000 demo chips. Your bank, round count, wins, pushes, net chip change, highest balance and twelve latest results are saved after every completed round. Use Reset demo bank twice to restore the starting balance and clear statistics. Leaving in mid-round restores the last completed profile on next launch. There are no real-money deposits, cashouts, purchases, token exchanges, online competition or external services.

## Controls
- Mouse: select tables, stakes, outcomes and actions.
- 1–4: table selection; Enter: deal/spin/roll; H: hit; S: stand; D: double; Tab: lounge view.
- Table selection and stakes are locked during an active round.

## Source and design
The casino environment is generated entirely using Unreal's built-in meshes, an original tintable material, warm lights, geometric floor, Art Deco-inspired furniture and casino tables. The table screens are original Canvas HUD artwork and custom click regions. Game outcomes use Unreal random draws, independently of animation and current balance; no hidden odds adjustments. The program is single-player only.

## Verification status
Source and configuration have been statically checked in the development workspace. Unreal Engine 5.9 is not installed there, so the project still requires a real local build, UI/playtest and performance verification. Source-only project; no compiled executable or pre-generated map is committed.
