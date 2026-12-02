# Asset Loading Stability | Integration Test 1

This branch begins at `93e3c2d`, the live Pages build examined in Investigation 1. Both active Adventure entries load the shared transport in `assets/adventure/asset-loader.js`.

- Four concurrent managed downloads. The active loading animation has one lane, background prefetch has one lane, and required scene assets take precedence over optional scene assets and prefetch. RPG portraits can be promoted when their dialogue is requested. The third chapter reuses the chapter-one spike from a small group. A direct 3-4 shortcut skips first-chapter scenery.
- Waiting in the scheduler consumes no timeout. Once dispatched, a request has a header/body inactivity deadline. A flowing response can exceed that duration. Each failed candidate gets a bounded retry. HTTP 429 pauses new traffic to that origin, using a bounded Retry-After delay.
- Available media finishes in the background and reports actual readiness. The gate can proceed while audio is pending. Optional failures report partial availability. The four wind-redirector images are independently decoded and prepared for canvas use. Missing wind art requires an explicit retry or acceptance of simplified mode. Players can retry from that mode without reloading the page.
- Active entries resolve the recorded assets and alternate filenames against the selected deployment rather than mixing with mutable Raw main. Historical archives keep their original behavior.

## Immutable preview

From the checked-out branch, run:

```sh
node tools/asset-stability/package-preview.cjs /absolute/path/to/empty/dist FULL_COMMIT_SHA
```

Serve that directory as the root of an isolated static host. It includes the original-quality assets and mini-games, a build stamp, and forced guest sandbox before game scripts run. `build.json` and the launch screen expose the source commit. The two game pages include the commit in their asset cache keys. Unstamped working-copy pages show an unstamped build attribute and version-based cache keys. Keep the official GitHub Pages deployment pointed at its existing source.

## Regression commands

```sh
node --test tests/asset-stability.test.cjs
node --test tests/asset-stability.browser.cjs
node tools/sync-check/check-cross-continent-sync.cjs --archived
```

Browser tests require Playwright and Chrome. The review branch can be integrated into the 3-5 and Adventure Notes branches after approval. Recheck their script order, registered paths, initial asset priorities, save isolation, and the 3-4 to 3-5 transition after merging.
