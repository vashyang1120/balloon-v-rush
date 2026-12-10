'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { createPreview } = require('./preview-entry.cjs');

const params = '?guest=1&sandbox=1&devtools=1&nocomic=1';
const entry = '/rpg-continent1-universe/';
const hero = 'assets/adventure/hero/hero_run_v3_03.png';
const good = 'assets/adventure/hero/hero_run_v3_01.png';
const decoration = 'assets/adventure/backgrounds/chapter1/foreground/chapter1_fg_arrow_sign.png';
const ready = page => page.waitForFunction(() => typeof assetBootReady !== 'undefined' && assetBootReady);

async function withPage(run) {
  const server = createPreview();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ?
    { executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', '--disable-dev-shm-usage'] } :
    { channel: 'chrome' });
  try {
    const context = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    await page.route('**/*', route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
    await run(page, context, origin);
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}

test('required animation fails visibly and recovers after the connection returns without refetching good frames', { timeout: 50000 }, async () => {
  await withPage(async (page, context, origin) => {
    const hit = new Map();
    page.on('request', request => {
      const path = new URL(request.url()).pathname.slice(1);
      hit.set(path, (hit.get(path) || 0) + 1);
    });
    let disconnected = true;
    await page.route('**/' + hero + '*', route => disconnected ? route.abort('internetdisconnected') : route.continue());
    await page.goto(origin + entry + params, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-k="retry"]').waitFor();
    assert.equal(await page.evaluate(() => assetBootReady), false);
    assert.equal(await page.evaluate(path => getAssetStatus(path), hero), 'failed');
    const successfulRequests = hit.get(good);
    assert.equal(successfulRequests, 1);
    disconnected = false;
    await page.locator('[data-k="retry"]').tap();
    await ready(page);
    assert.equal(await page.evaluate(() => heroRunIsB() && heroSwordV2Ready()), true);
    assert.equal(hit.get(good), successfulRequests);
    assert.equal(hit.get(hero), 3);
    await page.waitForFunction(() => adventureAssetView?.state === 'complete');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await ready(page);
    assert.equal(hit.get(good), successfulRequests);
    assert.equal(await page.evaluate(() => AdventureAssetLoader.transport.metrics().cacheHits) > 20, true);
  });
});

test('optional decoration does not block startup or count as complete, and can recover separately', { timeout: 40000 }, async () => {
  await withPage(async (page, context, origin) => {
    let available = false;
    await page.route('**/' + decoration + '*', route => available ? route.continue() : route.fulfill({ status: 503 }));
    await page.goto(origin + entry + params, { waitUntil: 'domcontentloaded' });
    await ready(page);
    await page.waitForFunction(path => adventureAssetView?.missing.includes(path), decoration);
    assert.equal(await page.evaluate(() => adventureAssetView.state), 'partial');
    await page.locator('#btn-start-gate-go').tap();
    await page.waitForFunction(() => !gameStartGateActive);
    available = true;
    await page.locator('#adventure-asset-status button').evaluate(button => button.click());
    await page.waitForFunction(path => getAssetStatus(path) === 'loaded' && adventureAssetView.state === 'complete', decoration);
  });
});

test('old or corrupt cached assets cannot pollute a current build', { timeout: 40000 }, async () => {
  await withPage(async (page, context, origin) => {
    await page.goto(origin + '/tests/inexistent-page');
    await page.evaluate(async ({ path, origin }) => {
      const cache = await caches.open('balloon-v-adventure-assets-v1');
      const base = origin + '/' + path + '?v=adventure-v0.4.13-asset-loading-stability-release-';
      await cache.put(base + '1', new Response('old build', { headers: { 'content-type': 'image/png' } }));
      await cache.put(base + '2-test-1', new Response('bad decode', { headers: { 'content-type': 'image/png' } }));
    }, { path: hero, origin });
    await page.goto(origin + entry + params, { waitUntil: 'domcontentloaded' });
    await ready(page);
    const tried = await page.evaluate(path => ASSET_REGISTRY[path].tried, hero);
    assert.equal(tried.length, 2);
    assert.match(tried[0].result, /decode/i);
    assert.equal(tried[1].result, 'ok');
    assert.match(tried[1].url, /asset-attempt=1/);
    assert.ok(tried.every(row => new URL(row.url).searchParams.get('v').endsWith('2-test-1')));
  });
});

test('an embedded story retries missing images without replaying the successful image requests', { timeout: 65000 }, async () => {
  await withPage(async (page, context, origin) => {
    let unavailable = true;
    let goodRequests = 0;
    page.on('request', request => {
      if (new URL(request.url()).pathname.endsWith('/scene1_bg.png')) goodRequests++;
    });
    await page.route('**/intro_scene04b_bg.png*', route => unavailable ? route.fulfill({ status: 503 }) : route.continue());
    await page.goto(origin + entry + params, { waitUntil: 'domcontentloaded' });
    await ready(page);
    await page.evaluate(() => ocPlay(() => {}, 'qa'));
    const frame = page.frameLocator('#oc-frame');
    await frame.locator('#retryImages').waitFor({ timeout: 50000 });
    assert.equal(await frame.locator('#startBtn').isDisabled(), true);
    assert.equal(await frame.locator('#skipAllStart').isVisible(), true);
    assert.equal(goodRequests, 1);
    unavailable = false;
    await frame.locator('#retryImages').tap();
    await frame.locator('#startBtn:enabled').waitFor();
    assert.equal(goodRequests, 1);
    assert.equal(await frame.locator('#retryImages').isHidden(), true);
  });
});

test('a cached old main script is surfaced as a version error on new HTML', { timeout: 30000 }, async () => {
  await withPage(async (page, context, origin) => {
    await page.route('**/rpg-continent1-universe/main.js?*', route => route.fulfill({
      contentType: 'text/javascript', body: "const GAME_VERSION = 'adventure-v0.4.13-asset-loading-stability-release-1';"
    }));
    await page.goto(origin + entry + params, { waitUntil: 'domcontentloaded' });
    await page.locator('#adventure-build-error').waitFor();
    assert.equal(await page.locator('#adventure-build-error button').textContent(), '重試載入遊戲');
    await page.unroute('**/rpg-continent1-universe/main.js?*');
    await page.locator('#adventure-build-error button').tap();
    await ready(page);
    assert.equal(await page.locator('#adventure-build-error').count(), 0);
  });
});

test('verified transport copy falls back to the original PNG without refetching other sword frames', { timeout: 50000 }, async () => {
  await withPage(async (page, context, origin) => {
    const original = 'assets/adventure/hero/hero_sword_attack_v2_01.png';
    const optimized = original.replace('.png', '.lossless-001546ff.webp');
    const requests = new Map();
    page.on('request', request => {
      const path = new URL(request.url()).pathname.slice(1);
      requests.set(path, (requests.get(path) || 0) + 1);
    });
    await page.route('**/' + optimized + '*', route => route.fulfill({ status: 404 }));
    await page.goto(origin + entry + params, { waitUntil: 'domcontentloaded' });
    await ready(page);
    assert.equal(await page.evaluate(() => heroRunIsB() && heroSwordV2Ready()), true);
    assert.equal(requests.get(optimized), 1);
    assert.equal(requests.get(original), 1);
    const tried = await page.evaluate(path => ASSET_REGISTRY[path].tried, original);
    assert.match(tried[0].result, /404/);
    assert.equal(tried[1].result, 'ok');
    assert.ok(tried[1].bytes > 0);
    assert.equal(requests.get('assets/adventure/hero/hero_sword_attack_v2_02.png') || 0, 0);
    assert.equal(requests.get('assets/adventure/hero/hero_sword_attack_v2_02.lossless-d9830e5a.webp'), 1);
  });
});

test('1-1 omits only unused pit art while the full chapter manifest retains it', { timeout: 45000 }, async () => {
  await withPage(async (page, context, origin) => {
    const pit = [];
    page.on('request', request => {
      if (/chapter1_pit_/.test(request.url())) pit.push(request.url());
    });
    await page.goto(origin + entry + params, { waitUntil: 'domcontentloaded' });
    await ready(page);
    const groups = await page.evaluate(() => ({
      first: getAssetGroupsForLevelBase(0),
      removed: getAssetManifest().chapter1.filter(e => !getAssetManifest().entryChapter1.includes(e)).map(e => e.label).sort()
    }));
    assert.ok(groups.first.includes('entryChapter1'));
    assert.deepEqual(groups.removed, ['ch1:pitEdgeLeft', 'ch1:pitEdgeRight', 'ch1:pitShadow']);
    assert.deepEqual(pit, []);
  });
});

require('./asset-stability-p1-benchmark.cjs');
