'use strict';
const assert = require('node:assert/strict');
const { existsSync, readdirSync, statSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { createPreview } = require('./preview-entry.cjs');
const root = resolve(__dirname, '..');

async function withBrowser(run) {
  const server = createPreview();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  let browser;
  try {
    browser = await chromium.launch(process.env.CHROMIUM_PATH ?
      { executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', '--disable-dev-shm-usage'] } :
      { channel: 'chrome' });
    await run(browser, origin);
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
}

function verifyPath(path) {
  let lookup = root;
  for (const part of path.split('/')) {
    assert.ok(existsSync(lookup) && readdirSync(lookup).includes(part), 'Missing exact path: ' + path);
    lookup = join(lookup, part);
  }
  assert.ok(statSync(lookup).isFile() && statSync(lookup).size > 0, 'Empty asset: ' + path);
}

test('both browser manifests resolve to non-empty case-exact files and use the same loader', { timeout: 90000 }, async () => {
  await withBrowser(async (browser, origin) => {
    const paths = new Set(['assets/player.png']);
    for (const entry of ['rpg-continent1-universe', 'rpg-dual-continent-test']) {
      const page = await browser.newPage();
      const pageErrors = [];
      page.on('pageerror', error => pageErrors.push(error.message));
      await page.goto(origin + '/' + entry + '/?guest=1&sandbox=1&devtools=1&nocomic=1', { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => assetBootReady);
      const manifest = await page.evaluate(() => ({
        enabled: !!window.AdventureAssetLoader,
        files: Object.values(getAssetManifest()).flat().map(({ path }) => path),
        wind: getAssetManifest().wdart.map(e => [e.path, e.completeRequired])
      }));
      assert.ok(manifest.enabled);
      for (const path of manifest.files) paths.add(path);
      assert.equal(manifest.wind.length, 4);
      assert.ok(manifest.wind.every(([, required]) => required));
      assert.deepEqual(pageErrors, []);
      await page.close();
    }
    for (const path of paths) verifyPath(path);
    console.log('Verified', paths.size, 'distinct manifest paths and the player fallback');
  });
});

test('3-4 transparently retries 429 and lets players restore the missing wind image', { timeout: 120000 }, async () => {
  await withBrowser(async (browser, origin) => {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
    const requests = new Map();
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    page.on('request', req => {
      const path = new URL(req.url()).pathname;
      requests.set(path, (requests.get(path) || 0) + 1);
    });
    let limited = 0;
    await page.route('**/wind_redirector_base.png*', route => {
      if (++limited === 1) return route.fulfill({ status: 429, headers: { 'Retry-After': '1' } });
      return route.continue();
    });
    let unavailable = true;
    await page.route('**/wind_redirector_nozzle.png*', route =>
      unavailable ? route.fulfill({ status: 404 }) : route.continue());
    await page.goto(origin + '/rpg-dual-continent-test/?guest=1&sandbox=1&devtools=1&ch3test=start&nocomic=1', { waitUntil: 'domcontentloaded' });
    await page.locator('#btn-start-gate-go').tap({ timeout: 45000 });
    await page.locator('[data-k=retry]').waitFor({ timeout: 50000 });
    const blocked = await page.evaluate(() => ({
      stage: LEVELS[currentLevelIndex].stageId,
      wind: summarizeAssetGroup('wdart'),
      ready: wdArtReady()
    }));
    assert.notEqual(blocked.stage, '3-4');
    assert.equal(blocked.wind.loaded, 3);
    assert.equal(blocked.wind.completeFailedPaths.length, 1);
    assert.equal(blocked.ready, false);
    assert.equal(limited, 2);
    await page.locator('[data-k=cont]').tap();
    await page.waitForFunction(() => LEVELS[currentLevelIndex].stageId === '3-4' && adventureAssetStatus.state === 'simplified');
    assert.equal(await page.evaluate(() => wdArtReady()), false);
    unavailable = false;
    await page.locator('#adventure-asset-status button').tap();
    await page.waitForFunction(() => wdArtReady() && adventureAssetStatus.state === 'complete', null, { timeout: 18000 });
    assert.equal(requests.get('/assets/adventure/props/chapter3/wind_redirector_strike_pad.png'), 1);
    assert.equal(requests.get('/assets/adventure/props/chapter3/wind_redirector_wind_flow.png'), 1);
    assert.equal(requests.get('/assets/adventure/props/chapter3/wind_redirector_nozzle.png'), 3);
    assert.deepEqual(pageErrors, []);
    if (process.env.ASSET_STABILITY_SCREENSHOT) {
      await page.evaluate(() => {
        if (rpgActive) rpgClose('skipped');
        screenFreezeForTest = true;
        player.x = WD_TUNING.deviceX - 155;
        cameraX = WD_TUNING.deviceX - 430;
        draw();
      });
      await page.screenshot({ path: process.env.ASSET_STABILITY_SCREENSHOT });
    }
  });
});
