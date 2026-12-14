# M04 P6 — readiness / regression audit (2026-12-13 Taipei)
Base: `4f49d6c7d982a6b01408c8fc7ebc979ec296d90d` (P5 PASS, locked).
No main merge, deployment, 3-6 work, or change to the flight model.

## P6-02: Claude B01's five existing failures
Baseline reproduction: 106 tests = 101 pass + 5 fail.

| Test | Cause | Revised coverage |
|---|---|---|
| merchant success dialog follows exactly one completed debit ... | Old per-purchase popup expectation; P3 intentionally allows multiple successful purchases while shopping | Each debit and delivery once; insufficient balance has no effect; one thanks only on explicit return after purchase, none without purchase or implicit close. |
| First well trap waits for downward crossing ... | VM fixture missing scarab lesson, actual well bounds and openWellFor terrain update | Real openWellFor, crossing threshold, correct world opening, terrain state before persistence and dialogue; reentry. |
| A previous ledge cannot bypass the next wall ... | VM fixture missing nearWell, current flame coordinates and torch bounds | Keep wall threshold and same two torch contacts, H accident/He14→13→12 once per site. |
| Surface stone slab collision follows the visible rising panel | Old hard-coded button position and removed single state.gateTravel | Strike actual west gate control; blocking during lift, open pass, other gate stays closed, reclose. |
| walking into the button from the side ... | Old x+23 outside-narrow-button assertion conflicts with approved full body width | x+45 outside, x+42 inside, upward/side entry below the top still does not activate. |

These are stale expectations or missing fixtures, not a reason to change locked runtime.

## P6-03: A41 V4 hall readiness
Source: approved six-zone world spec and M04-P1-HALL-WORLD-REFERENCE.svg. Formal PNGs await PM PASS.
Core X intervals: A 0–1343; B 1343–3200; C 3200–4450; D 4450–5900; E 5900–7305; F 7305–8085. 8085×540 world, 2× delivery, PNG height 1080. Each internal seam must have at least 64 world px combined safety bleed (manifest supplies explicit left/right extent; each ≤64). Crop only the supplied bleed to exact core, not any old background, no stretching/mirroring/blending. All six decoded dimensions must match before switching; otherwise entire P5 temporary backdrop remains. No absent files requested. Formal renderer uses world camera X; no decorative modular duplicate. Seven human statues (692/1105/1500/1940/2820/5192/5318), Pompom 248 and Eric 7465 remain independent with existing visible anchors/eyes. Eric niche 7271–7659 crosses E/F at 7305; terrain, gate/guard assets, pickups, torches, light effects and actors remain independent. Rear sill 460, soles 448, ground 470, beam bottom 105. Well mouth 1227–1343; hall shaft opening center 7725; goal 7935. 
After PM approves final ZIP: adapt actual manifest to `approvedV4Manifest` in chapter3-temple-hall.js (region id/start/end/leftBleed/rightBleed/width/height/file, 2×); six images are then loaded via existing officialArt loader. Confirm art pixel continuity and layer overlap at all five seams including Eric. No asset filename is assumed at this stage.

## P6-01: A57 ladder — Asset Unblock complete
Approved attachment `ART-A57-ladder-seam-fix(1).zip`, 5,427,189 bytes, SHA-256 `0c71dd57d01cac3c7af2a84d41159011087e138024e80ba1fb01c2e7723dda72`. Three original PNGs and manifest placed under `rpg-dual-continent-test/chapter3-temple-assets/shaft/A57/ladder-seam-fix/`; no redraw or source conversion. Verified dimensions 887×1090 / 887×442 / 887×826, exact alpha bounds, all three adjacent edge RGBA max differences **0**. Original four-piece assembly reproduced byte-exact in decoded RGBA. Author's [original seam reference](A57-LADDER-SEAM-REFERENCE.png) and [runtime layout comparison (scaled art preview, not game screenshot)](A57-LADDER-RUNTIME-COMPARISON.png).
Uniform scale = 126/1724 ≈0.07308585; rung pitch 221×scale≈16.15 world px. Existing shaft ladder uses top+middle+bottom; shaft outlet and hall opening use top+bottom. Draw a cached joined source-resolution canvas once at world scale to avoid subpixel seam artifacts. Engineering placeholder removed. Collision, climb speed, shaft and hall return coordinates, P5 systems and A57 current character animation unmodified. A57 V2.1 was independent of the P6 ladder; subsequently integrated and accepted in P8 (see acceptance record below). A41 V4 remains independent.


## M04 P8 — producer acceptance / LOCK (2026-12-13 Taipei)
**Status: PASS — producer completed actual gameplay acceptance.**
**Locked playable SHA:** `cf10fe2d9dfc5666f26a9b4dbd69b66e2d33a7b5` (Draft PR #52, `test/ch3-5-integration`). This acceptance record is documentation only; it does not supersede the locked playable SHA.

- P5 and P6: all previously accepted mechanics, flight physics, terrain, shaft platforms, fire/punch hazards, ladder art and collision, climb speed and return coordinates remain locked.
- P7: shared permanent Adventure Notes collection, pause/home reader and dual categories, gas note, Orange King and 3-4 flight note retained. A55 V2 approved art integrated at `5e58abc18954d8650e775c5396951cc23937e92d`; shared `c35-boss-weakness-note` ID retained, no duplicate acquisition.
- P8-01: ART-A57 V2.1, 320×410, eight frames at 140 ms, original approved sheet and dog layer, Idle head-height-based scale, per-frame feet and dog carrying anchors, up/down climb and exit continuity accepted. P6 ladder body unchanged.
- P8-02: dungeon Boss note accepted at existing shaft deck #13 (X5244–5346, Y−570), center X5295, Y−608, trigger X5245–5345. Ground-note position and shared collection ID unchanged.
- Engineering QA at locked SHA: 126/126 automated tests passed; producer actual gameplay acceptance supersedes the previous pending visual review.

[Fixed-SHA playable version](https://raw.githack.com/vashyang1120/balloon-v-rush/cf10fe2d9dfc5666f26a9b4dbd69b66e2d33a7b5/rpg-dual-continent-test/index.html?guest=1&sandbox=1&devtools=1&ch3test=3-5&qaopen=1).

**Remaining M04 work:** A41 V4 formal six-zone hall backdrop integration only after approved delivery. Preserve every accepted gameplay feature and coordinate. No new gameplay, main merge, deployment, 3-6 work, or unapproved loading-optimization commits.
