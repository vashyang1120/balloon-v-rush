'use strict';
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { serveCheckout } = require('./chapter3-static-fixture.cjs');
const origin = 'http://127.0.0.1:8415';
const directory = '/rpg-dual-continent-test/';
const baseline = '93e3c2dee32c3a94f0d2eef917d15f99c6ce8805';
const integration = '6a70ea81db33626422c8ede7f9dfbd14546ba716';

function originalIndex(commit) {
  return execFileSync('git', ['show', commit + ':' + directory.slice(1) + 'index.html'], { cwd: __dirname });
}

async function snapshot(browser, variant, scene) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const errors = [];
  const templeRequests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (/\/chapter3-temple(?:\.(js|css)|-assets\/)/.test(request.url())) templeRequests.push(request.url());
  });
  try {
    const index = variant ? originalIndex(variant) : null;
    const originalMain = variant ? execFileSync('git',
      ['show', variant + ':' + directory.slice(1) + 'main.js'], { cwd: __dirname, maxBuffer: 4 * 1024 * 1024 }) : null;
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (index && url.origin === origin && url.pathname === directory)
        return route.fulfill({ contentType: 'text/html; charset=utf-8', body: index });
      if (originalMain && url.origin === origin && url.pathname === directory + 'main.js')
        return route.fulfill({ contentType: 'application/javascript', body: originalMain });
      // Original integration runtime is read from its pinned commit, not from the revised checkout.
      if (variant === integration && url.origin === origin && url.pathname === directory + 'chapter3-temple.js')
        return route.fulfill({ contentType: 'application/javascript', body: execFileSync('git',
          ['show', integration + ':' + directory.slice(1) + 'chapter3-temple.js'], { cwd: __dirname }) });
      return serveCheckout(route, origin);
    });
    await page.goto(origin + directory + '?guest=1&sandbox=1&devtools=1&ch3bag=stocked&ch3test=' + scene +
      (scene === 'pool' ? '&qago=dogpool' : ''));
    await page.locator('#btn-start-gate-go').waitFor({ timeout: 90000 });
    await page.locator('#btn-start-gate-go').click();
    if (scene === '3-4') {
      await page.waitForFunction(() => h2IsOpen());
      assert.equal(await page.evaluate(() => gameState === 'playing'), false);
      // Use the same baseline Home > Depart action that the PM's 3-4 shortcut uses.
      await page.evaluate(() => { nextBringDog=true; h2Go(); });
    }
    await page.waitForFunction(() => {
      if (rpgActive && !assetGateActive) rpgClose('skipped');
      return !assetGateActive && c34Is('3-4') && gameState === 'playing' &&
        (new URLSearchParams(location.search).get('ch3test') !== 'pool' || bringBalloonDog);
    }, undefined, { timeout: 90000 });
    const observed = await page.evaluate(scene => {
      // Same fixture for both commits: freeze rAF, re-anchor each sample, and step the real update.
      screenFreezeForTest = true;
      const lv = LEVELS[currentLevelIndex];
      if (scene === 'pool') { c34.level = 1; c34PlaceAtPool(); }
      else { player.x = lv.startX ?? 100; player.y = GROUND_Y - player.h; player.vx = 0; player.vy = 0; player.onGround = true; }
      elapsedSec = 0;
      const pick = (items, fields) => items.map(item => fields.map(field => item[field]));
      const round = value => Number.isFinite(value) ? Math.round(value * 100) / 100 : value;
      const fixture = {
        stage: lv.stageId, section: c34.section, hp: player.hp, width: player.w, height: player.h,
        bag: [playerInventory.coins, playerInventory.balloon260, playerInventory.roundBalloon],
        weapon: [activeSlot, equippedSword.id, equippedHammer.id, equippedUmbrella.id],
        dog: [bringBalloonDog, DOG_ART.scale],
        platforms: platforms.map(p => [p.x,p.c34Pad ? null : p.y,p.w,p.h,!!p.c34Pad]),
        treasures: pick(lv.hiddenTreasures || (lv.hiddenTreasure ? [lv.hiddenTreasure] : []), ['id','type','x','y']),
        rpg: typeof rpgGetMode === 'function' ? rpgGetMode() : null,
        hud: getChapterDisplayTitle(currentLevelIndex),
        water: c34Pool()?.baseY,
      };
      const movement = [];
      for (let i = 0; i < 45; i++) {
        keys.ArrowRight = i < 32;
        keys.Space = i === 16;
        if (rpgActive) rpgClose('skipped');
        update(1, 16.667);
        if (i % 5 === 4) movement.push([player.x, player.y, player.vx, player.vy, cameraX, player.hp, player.onGround, c34.swim, getHeroArtKey()].map(round));
      }
      keys.ArrowRight = keys.Space = false;
      draw();
      return { fixture, movement };
    }, scene);
    const beforeTemple = templeRequests.slice();
    if (!variant && scene === '3-4') {
      await page.evaluate(() => {
        screenFreezeForTest = false;
        // Exercise the existing clear and Home departure hooks in this isolated sandbox.
        c34Complete('3-4');
      });
      await page.waitForFunction(() => c2Is34Clear());
      // P3 requires a planned dog for the separate Home -> temple departure.
      const gate = await page.evaluate(() => {
        const before = h2DepartCheck();
        const dog = playerInventory.balloonDog;
        if (dog?.present && dog.turnsLeft > 0) nextBringDog = true;
        const after = h2DepartCheck();
        return { before: before.kind, fix: before.fix?.card, after: after.kind };
      });
      assert.deepEqual(gate, { before: 'blocked', fix: 'dog', after: 'go' });
      await page.evaluate(() => h2Go());
      await page.waitForFunction(() => LEVELS[currentLevelIndex]?.stageId === '3-5' &&
        document.getElementById('game-wrapper').classList.contains('c35-active'), undefined, { timeout: 15000 });
      assert.ok(templeRequests.some(url => url.includes('chapter3-temple.js')));
    }
    assert.deepEqual(errors, []);
    return { observed, templeRequests: beforeTemple };
  } finally {
    await context.close();
  }
}

test('3-4 parity at the same Home entry and dog-pool fixture', { timeout: 540000 }, async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', '--disable-dev-shm-usage'] }
    : { channel: 'chrome', args: ['--no-sandbox'] });
  try {
    for (const scene of ['3-4', 'pool']) {
      const expected = await snapshot(browser, baseline, scene);
      const original = await snapshot(browser, integration, scene);
      const revised = await snapshot(browser, null, scene);
      assert.ok(original.templeRequests.some(url => url.includes('chapter3-temple.js')));
      // The approved portal facade is part of 3-4's entrance. No temple runtime,
      // CSS or other temple assets may load before departure.
      assert.deepEqual(revised.templeRequests.filter(url =>
        new URL(url).pathname !== directory + 'chapter3-temple-assets/temple-portal.webp'), []);
      assert.deepEqual(original.observed.fixture, expected.observed.fixture);
      assert.deepEqual(revised.observed, expected.observed);
    }
  } finally {
    await browser.close();
  }
});
