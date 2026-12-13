# M04 P10 — browser regression follow-up (3-5 only)

Baseline: `91678dc4176d769f056cfc847696fc3f3c947733` (P10-B, Draft PR #52). Source report: [Claude B04-C COMPAT-3-5.md](https://github.com/vashyang1120/balloon-v-rush/blob/8bf475c773ac5b208152c15a1c45d73cc5eae9c3/docs/development/chapter3-boss36/COMPAT-3-5.md), section 5. No 3-6 files, merges or deployment.

## Original browser failures, independently reproduced

Full checkout of the exact SHA; Node 24.14.0, Chrome 158.0.8127.108, Playwright-core via a local executable-path adapter (no test logic changed). Original `serveCheckout` route supplies local assets, rejects outside origins. Both original tests failed before any test corrections.

```text
3-4 parity at the same Home entry and dog-pool fixture (51980.6004ms)
page.waitForFunction: Timeout 15000ms exceeded.
    at snapshot (rpg-dual-continent-test/tests/chapter3-temple-baseline.browser.cjs:97:18)
    at async TestContext.<anonymous> (rpg-dual-continent-test/tests/chapter3-temple-baseline.browser.cjs:116:23)
    name: 'TimeoutError', log: []

Temple gas tutorial, touch shop, heat and reload-safe medical recovery (15739.7092ms)
page.waitForFunction: Timeout 12000ms exceeded.
    at playingTrack (rpg-dual-continent-test/tests/chapter3-temple-integration.browser.cjs:80:36)
    at TestContext.<anonymous> (rpg-dual-continent-test/tests/chapter3-temple-integration.browser.cjs:84:11)
    name: 'TimeoutError', log: []
```

Diagnostic reruns, same baseline:

- Parity: `stage=3-4`, `gameState=clear`, `dog={present:true,turnsLeft:2}`, `nextBringDog=false`, `h2DepartCheck().kind=blocked`, `fix.card=dog`. After explicit plan the unchanged runtime entered 3-5; the next stale assertion compared `['http://127.0.0.1:8415/rpg-dual-continent-test/chapter3-temple-assets/temple-portal.webp']` to `[]`.
- Gas: local hall and underground BGM HTTP 206; both Audio elements readyState 4, no media error; underground `scene=under`, `mode=play`, `gameState=paused`, `rpg=rpg006a_dog_treasure`, `document.hidden=false`, both tracks paused; selector of current track is undefined during the paused RPG. The old wait for playing underground audio before processing the dialogue created a deadlock. After moving the wait, vendor position was stale; the corrected position additionally triggered `rpg006b_dog_woof` while paused. The real tutorial, shop, charge, heat and medical recovery continued after handling that dialogue. An artificial underground teleport had never executed `landingTalk`, so the later firstLandingSeen assertion was invalid for that fixture. The real trap/landing event now precedes the feature checks.

## First identifiable incompatible changes (source history)

| Symptom | First identifiable change | Evidence |
|---|---|---|
| Parity 15s Home departure timeout | M04 P3 `b8524db8f68d8a2b14e6a1a9117f10dba40a68bd` | Parent `7a88c4efc0dde9dcef14dcef4d3229d07ec1f75a` returned go for `c2Is34Clear`; P3 added `templeDogDeparture()` with the planned-dog gate. |
| Parity latent portal-asset assertion | `7439bb6f8772927ede64ff51304c1b52e386a36c` | Entry script began referencing `temple-portal.webp` for visible 3-4 entrance; earlier entry test asserted absolutely no temple assets. PR #52 Revision 9 Patch 3 historical record also identifies this portal request. |
| Gas 12s underground music timeout | Revision 6.1 `a09cc3d982af3e434eebaa1077d360445b7a4a44` | Parent `e4ec7ac90b23ed14302dee957e04e75ccac73a46` allowed any `rpgIsActive()` to play BGM; this revision restricts that exception to vendor dialogue. |
| Gas latent merchant-coordinate wait | Revision 6.1 Patch 2C `cae189eea3ff2a2edc3c1beb77371c97ffea8879` | Parent `f76ab1504dff0d23051651dd3ffb405a4c74ba8f` used `SHOP=2080`; 2C set `SHOP=1880`. Runtime interaction range is <110px. |
| Gas latent merchant disguise assertion after H | Revision 7 Batch A `316fd896db2586c6c47c4229c274cf505fef1c51` | PM-approved rule: only gold star (`U`) accident exposes disguise, H-only does not. |

The commit boundary is source-history evidence, not a claim to have run every historical checkout or obtained Claude's unrecorded raw log. Raw errors above were independently reproduced on P10-B. No network outage was necessary to reproduce either timeout.

## Test-only corrections; no runtime defect identified in these paths

- Parity: verify planned-dog rejection and success, then run existing departure. Allow only the approved entrance facade out of the previously forbidden temple request set. Keep strict no early temple runtime/CSS/other assets, all original pinned baseline fixture/movement comparisons, and the original 15s timeout.
- Gas: actually trigger the existing well trap and hay landing, assert persisted `firstLandingSeen` and `wellOpened`, assert BGM paused during discovery RPG and playing after tutorial (original 12s limit). Use `SHOP+80`, handle actual dog dialogue, wait for transaction thank-you and native equipment readiness before real touch input. Keep purchase/HP/debit, inflation, empty-tank, helium heat loss, hydrogen incident, medical timer/reload, stage coin balance and replay checks. Verify H-only keeps the normal shop and U/mixed incident removes the floating balloon listing after a second real recovery; no fabricated save state or relaxed assertion.

Scope: `tests/chapter3-temple-baseline.browser.cjs`, `tests/chapter3-temple-integration.browser.cjs`, this report. Confirmed individual passes: parity 1/1 (19.29s), gas 1/1 (42.91s). Full exact checkout unit suite 164/164; this extends the 151 reported in the P10-A/B targeted local QA subset. No change to production gameplay, assets, dog, BGM, flight, notes, P8 LOCK, A41 V4 plan or 3-6. Physical-device inspection is not implied by headless Chrome mobile emulation.

Final sequential rerun using the actual updated original filenames and existing static fixture (`node --test --test-concurrency=1 ...baseline.browser.cjs ...integration.browser.cjs`):

| Browser case | Result / duration |
|---|---|
| 3-4 parity at the same Home entry and dog-pool fixture | PASS / 20.07s |
| Temple gas tutorial, touch shop, heat and reload-safe medical recovery | PASS / 43.57s |
| 3-4 requires a planned dog and settles exactly once at the temple portal | PASS / 5.52s |
| Ordinary 3-4 portal preserves a learned recipe without granting a hammer | PASS / 5.39s |

Total 4 PASS, 0 fail, 0 skipped, 0 TODO (75.20s). No increase in test timeouts or production runtime changes.
