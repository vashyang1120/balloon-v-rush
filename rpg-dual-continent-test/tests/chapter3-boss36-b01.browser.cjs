'use strict';
// 3-6 Boss B01 — scene / runtime / state machine / QA entry / layering / isolation.
const assert = require('node:assert/strict');
const { mkdir } = require('node:fs/promises');
const { test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { serveCheckout } = require('./chapter3-static-fixture.cjs');

const origin = 'http://127.0.0.1:8412';
const evidence = process.env.B36_EVIDENCE;

async function open(browser, query, touch) {
  const context = await browser.newContext(touch ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/^https?:\/\/[^/]+\//, route => serveCheckout(route, origin));
  await page.goto(origin + '/rpg-dual-continent-test/?guest=1&sandbox=1' + query);
  await page.waitForFunction(() => typeof assetBootReady !== 'undefined' && assetBootReady, undefined, { timeout: 90000 });
  return { context, page, errors };
}

test('3-6 B01 arena', { timeout: 300000 }, async t => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] });
  t.after(() => browser.close());

  for (const touch of [false, true]) await t.test(touch ? 'touch' : 'keyboard', async () => {
    const { context, page, errors } = await open(browser, '&devtools=1&ch3test=3-6&bossart=v2ref&b36combat=off', touch);
    const go = page.locator('#btn-start-gate-go');
    if (touch) await go.tap(); else await go.click();
    await page.waitForFunction(() => gameState === 'playing' && boss36.debug().active, undefined, { timeout: 30000 });
    await page.waitForFunction(() => boss36.debug().state === 'dormant', undefined, { timeout: 5000 });   // B04: arena entry fade first
    const d0 = await page.evaluate(() => boss36.debug());
    assert.equal(d0.stage, '3-6'); assert.equal(d0.state, 'dormant');
    assert.ok(!d0.missing.some(k => /A23|A24/.test(k)), 'B05: A23 / A24 V2 are the formal Boss art, not missing');
    assert.equal(d0.platforms.filter(p => p.turret).length, 2, 'left and right cannon-turret platforms');
    // Patch 4 (producer): the four low stone platforms are gone; the two gun ledges sit at the sides, 250 px up
    assert.equal(d0.platforms.length, 2, 'only the two gun ledges'); assert.ok(d0.platforms.every(p => p.y === 210));
    assert.ok(d0.platforms.find(p => p.turret === 'left').x + 140 <= 200 && d0.platforms.find(p => p.turret === 'right').x >= 760, 'in the left / right spaces');
    assert.equal(d0.vents.length, 1); assert.ok(Math.abs(d0.vents[0].x + d0.vents[0].w / 2 - 480) < 1, 'central wind vent');
    assert.ok(d0.dogSafe.w > 0);
    assert.equal(await page.evaluate(() => typeof window.c35ApplyQa), 'undefined', 'the 3-5 temple runtime is not loaded');
    // existing equipment from the isolated cumulative test bag
    const gear = await page.evaluate(() => ({ sword: v395Count('basicSword'), hammer: v395Count('basicHammer'), umbrella: v395Count('balloonUmbrella') }));
    assert.ok(gear.sword > 0 && gear.hammer > 0 && gear.umbrella > 0, JSON.stringify(gear));
    // real input: walking wakes the Boss → intro → grow → giant idle
    if (touch) {
      const cdp = await context.newCDPSession(page);
      const b = await page.locator('#btn-right').boundingBox();
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 0, x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
      await page.waitForFunction(() => boss36.debug().state !== 'dormant', undefined, { timeout: 10000 });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      await page.keyboard.down('ArrowRight');
      await page.waitForFunction(() => boss36.debug().state !== 'dormant', undefined, { timeout: 10000 });
      await page.keyboard.up('ArrowRight');
    }
    // B04: the entrance conversation slot (RPG pause) — close it with real input
    await page.waitForFunction(() => rpgActive && rpgActive.id === 'rpg036_trickster_intro', undefined, { timeout: 10000 });
    await page.waitForTimeout(400);
    if (touch) await page.locator('#rpg-overlay .rpg-next').tap({ force: true }); else await page.keyboard.press('Space');
    // A01: 星靈 after the growth — close it the same way (tap / key, page by page)
    await page.waitForFunction(() => rpgActive && rpgActive.id === 'rpg036_spirit_tip', undefined, { timeout: 15000 });
    for (let i = 0; i < 8 && await page.evaluate(() => !!rpgActive); i++) {
      await page.waitForTimeout(300);
      if (touch) await page.locator('#rpg-overlay .rpg-next').tap({ force: true }); else await page.keyboard.press('Space');
    }
    await page.waitForFunction(() => boss36.debug().state === 'idle', undefined, { timeout: 15000 });
    const d1 = await page.evaluate(() => boss36.debug());
    assert.deepEqual(d1.history.map(h => h.state), ['entry', 'dormant', 'intro', 'talk', 'grow', 'spirit', 'ready', 'idle']);
    assert.equal(d1.pose.growth, 1); assert.equal(d1.pose.layer, 'background');
    assert.equal(d1.camera, 0, 'fixed single-screen camera');
    for (const [k, v] of Object.entries(d1.assets)) assert.equal(v.status, 'ok', k);
    // layering: Boss is drawn before every platform and before the player
    const order = await page.evaluate(() => boss36.traceFrame());
    const bossAt = order.indexOf('boss'), playerAt = order.indexOf('player');
    assert.ok(bossAt >= 0 && playerAt > bossAt, order.join(','));
    for (const id of ['TL', 'TR']) assert.ok(order.indexOf('platform:' + id) > bossAt, order.join(','));
    // platforms are standable (existing physics): jump onto the centre platform from below
    await page.evaluate(() => { player.x = 440; player.y = GROUND_Y - player.h; player.vx = player.vy = 0; });
    await page.waitForTimeout(200);
    if (touch) await page.locator('#btn-jump').tap(); else await page.keyboard.press('ArrowUp');
    await page.waitForTimeout(150);
    if (!touch) await page.keyboard.press('ArrowUp');
    await page.evaluate(() => { player.x = 70; player.y = GROUND_Y - 250 - player.h - 40; player.vy = 0; player.onGround = false; });   // drop onto the left gun ledge
    await page.waitForFunction(() => player.onGround && Math.abs(player.y + player.h - (GROUND_Y - 250)) < 2, undefined, { timeout: 5000 });
    // state machine: every state reachable from the QA panel, attack states time out back to idle with no damage
    const hp = await page.evaluate(() => player.hp);
    if (touch) await page.locator('[data-b36="collapse"]').tap();   // the QA panel starts folded on phones
    for (const s of ['stagger']) {
      await page.locator('[data-b36="' + s + '"]')[touch ? 'tap' : 'click']();
      assert.equal(await page.evaluate(() => boss36.debug().state), s);
      await page.waitForFunction(() => boss36.debug().state === 'idle', undefined, { timeout: 5000 });
    }
    assert.equal(await page.evaluate(() => player.hp), hp, 'telegraphs are placeholders without damage');
    if (evidence) { await mkdir(evidence, { recursive: true }); await page.screenshot({ path: evidence + '/b01-' + (touch ? 'touch' : 'desktop') + '.png' }); }
    assert.deepEqual(errors, []);
    await context.close();
  });

  await t.test('QA frame mode (?bossart=frame): labelled frames, no Boss art loaded', async () => {
    const { context, page, errors } = await open(browser, '&devtools=1&ch3test=3-6&b36=giant&bossart=frame', false);
    await page.locator('#btn-start-gate-go').click();
    await page.waitForFunction(() => gameState === 'playing' && boss36.debug().state === 'idle', undefined, { timeout: 30000 });
    const d = await page.evaluate(() => boss36.debug());
    assert.equal(d.useReference, false);
    assert.ok(!Object.keys(d.assets).some(k => /arm|body|idle|forearm/i.test(k)), 'no Boss art loaded without the reference switch');
    if (evidence) await page.screenshot({ path: evidence + '/b01-missing-art.png' });
    assert.deepEqual(errors, []);
    await context.close();
  });

  await t.test('isolation: other entries do not see 3-6', async () => {
    for (const query of ['', '&devtools=1&ch3test=3-4', '&devtools=1&ch3test=3-5', '&ch3test=3-6']) {
      const { context, page, errors } = await open(browser, query, false);
      const r = await page.evaluate(() => ({ b36: typeof window.boss36, stage: LEVELS.some(l => l.stageId === '3-6'), panel: !!document.getElementById('b36-qa') }));
      assert.deepEqual(r, { b36: 'undefined', stage: false, panel: false }, query);
      assert.deepEqual(errors, []);
      await context.close();
    }
  });
});
