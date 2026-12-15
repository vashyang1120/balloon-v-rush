'use strict';
// 3-6 Boss B02 — combat self-check (fire cannon / water gun / umbrella / explosions / HP / awakening).
const assert = require('node:assert/strict');
const { mkdir } = require('node:fs/promises');
const { test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { serveCheckout } = require('./chapter3-static-fixture.cjs');

const origin = 'http://127.0.0.1:8412';
const evidence = process.env.B36_EVIDENCE;

async function arena(browser, extra = '') {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/^https?:\/\/[^/]+\//, route => serveCheckout(route, origin));
  await page.goto(origin + '/rpg-dual-continent-test/?guest=1&sandbox=1&devtools=1&ch3test=3-6&b36=giant&bossart=v2ref' + extra);
  await page.waitForFunction(() => typeof assetBootReady !== 'undefined' && assetBootReady && window.B36 && B36.combat, undefined, { timeout: 90000 });
  await page.locator('#btn-start-gate-go').click();
  await page.waitForFunction(() => gameState === 'playing' && boss36.debug().state === 'idle', undefined, { timeout: 30000 });
  await page.waitForFunction(() => Object.values(boss36.debug().assets).every(a => a.status !== 'loading'), undefined, { timeout: 60000 });   // P0-02 rig parts settled
  await page.evaluate(() => { window.__g = setInterval(() => { if (rpgActive) rpgClose('skipped'); }, 50); B36.combat.P.idleBeforeAttackMs = B36.combat.P.betweenAttacksMs = 60000; });
  return { context, page, errors };
}
const d = page => page.evaluate(() => boss36.debug());
const place = (page, x, faceRight) => page.evaluate(([x, f]) => { player.x = x; player.y = GROUND_Y - player.h; player.vx = player.vy = 0; player.facingRight = f; player.invincible = 0; if (B36.core) { B36.core.S.spawner = false; B36.core.S.balloons.length = 0; B36.core.S.hold = null; } }, [x, faceRight]);

test('3-6 B02 combat', { timeout: 400000 }, async t => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] });
  t.after(() => browser.close());
  const { context, page, errors } = await arena(browser);
  t.after(() => context.close());

  await t.test('fire cannon: limited tracking (no prediction), no tracking after the shot', async () => {
    await place(page, 300, true);
    await page.evaluate(() => B36.actions.b02fire());
    // run right during the aim: the aim point lags behind (limited tracking) and leads by at most maxLeadPx
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(700);
    const mid = await page.evaluate(() => { const c = boss36.debug().combat; return { aim: c.aim, px: player.x + player.w / 2, vx: player.vx, lead: B36.combat.P.fire.maxLeadPx }; });
    await page.keyboard.up('ArrowRight');
    assert.ok(mid.aim.x <= mid.px + mid.lead + 1, 'aim never further ahead than maxLeadPx: ' + JSON.stringify(mid));
    await page.waitForFunction(() => boss36.debug().combat.shots.length === 1, undefined, { timeout: 8000 });
    const s0 = (await d(page)).combat.shots[0];
    await place(page, 120, false);                          // 小V jumps far away after the shot left
    await page.waitForTimeout(250);
    const s1 = (await d(page)).combat.shots[0];
    if (s1) { assert.equal(s1.vx, s0.vx); assert.equal(s1.vy, s0.vy); }   // straight, no steering
    await page.waitForFunction(() => boss36.debug().state === 'idle', undefined, { timeout: 15000 });
  });

  await t.test('fire sweep: 3 shots across an angle (CB02: normal sweep = 3)', async () => {
    await place(page, 420, true);
    await page.evaluate(() => { window.__dirs = []; B36.actions.b02sweep(); });
    await page.waitForFunction(() => { const s = boss36.debug().combat.shots; s.forEach(x => { const a = Math.atan2(x.vy, x.vx).toFixed(3); if (!__dirs.includes(a)) __dirs.push(a); }); return __dirs.length >= 3; }, undefined, { timeout: 6000, polling: 16 });
    await page.waitForFunction(() => boss36.debug().state === 'idle', undefined, { timeout: 15000 });
  });

  await t.test('fire hits 小V (umbrella does not block fire)', async () => {
    await page.evaluate(() => { player.hp = player.maxHp || 3; activeSlot = 'umbrella'; });
    const hp = await page.evaluate(() => player.hp);
    const hits0 = await page.evaluate(() => boss36.debug().combat.hits.fire);
    await place(page, 160, false);                          // face the Boss's fire side? (fire muzzle is screen-left of centre)
    await page.keyboard.down('KeyZ');                       // holding the umbrella block
    await page.evaluate(() => B36.actions.b02fire());
    await page.waitForFunction(h => player.hp < h, hp, { timeout: 12000 });
    await page.keyboard.up('KeyZ');
    assert.equal(await page.evaluate(() => boss36.debug().combat.hits.fire), hits0 + 1);
    await page.waitForFunction(() => boss36.debug().state === 'idle', undefined, { timeout: 15000 });
  });

  await t.test('water gun: no HP, wet like 3-4, forced release', async () => {
    await page.evaluate(() => { player.hp = 3; activeSlot = 'sword'; window.__released = []; B36.hooks.playerHit.push(k => __released.push(k)); });
    await place(page, 600, true);
    await page.evaluate(() => B36.actions.b02water());
    await page.waitForFunction(() => boss36.debug().combat.wet > 0, undefined, { timeout: 8000 });
    const r = await page.evaluate(() => ({ hp: player.hp, wet: boss36.debug().combat.wet, steps: C34.water.steps, motion: c34Motion(), released: __released }));
    assert.equal(r.hp, 3);
    assert.ok(r.wet > r.steps - 60);
    assert.deepEqual([r.motion.move, r.motion.height], [0.7, 0.7]);
    assert.deepEqual(r.released, ['water']);
    if (evidence) { await mkdir(evidence, { recursive: true }); await page.screenshot({ path: evidence + '/b02-water.png' }); }
    await page.waitForFunction(() => boss36.debug().state === 'idle', undefined, { timeout: 15000 });
    await page.evaluate(() => { B36.combat.C.wet = 0; });
  });

  await t.test('block pressed before the jet arrives: auto left/right toward the source, any facing / angle, slide back, not wet', async () => {
    await page.evaluate(() => { activeSlot = 'umbrella'; });
    const m = await page.evaluate(() => B36.combat.muzzle('water'));
    // facing AWAY from the water gun (screen right), on the ground
    for (const [x, face] of [[560, false], [300, true]]) {
      await place(page, x, face);
      const x0 = await page.evaluate(() => player.x);
      await page.keyboard.down('KeyZ');
      await page.evaluate(() => B36.actions.b02water());
      await page.waitForFunction(() => boss36.debug().combat.jet, undefined, { timeout: 8000 });
      await page.waitForTimeout(500);
      const r = await page.evaluate(() => ({ x: player.x, wet: boss36.debug().combat.wet, face: player.facingRight, blocked: boss36.debug().combat.hits.waterBlocked }));
      await page.waitForFunction(() => boss36.debug().state === 'idle', undefined, { timeout: 15000 });   // keep blocking until the jet ends
      await page.keyboard.up('KeyZ');
      const wetAfter = await page.evaluate(() => boss36.debug().combat.wet);
      assert.equal(r.wet, 0, 'not wet: ' + JSON.stringify(r));
      assert.equal(wetAfter, 0, 'not wet for the whole jet');
      assert.equal(r.face, true, 'turned toward the source (screen right)');
      assert.ok(r.x < x0 - 20 && r.x > x0 - 120, 'short slide away from the source: ' + x0 + ' → ' + r.x + ' (muzzle ' + m.x + ')');
    }
    // steep angle from above, blocking in the air (falling with the umbrella)
    await page.evaluate(() => { player.x = 700; player.y = 200; player.vx = 0; player.vy = 0; player.onGround = false; player.facingRight = false; player.invincible = 0; });
    await page.keyboard.down('KeyZ');
    await page.evaluate(() => { B36.actions.b02water(); });
    await page.waitForFunction(() => boss36.debug().state === 'waterJet', undefined, { timeout: 8000 });
    await page.evaluate(() => { player.x = 700; player.y = 200; player.vy = 0; });
    await page.waitForTimeout(300);
    const air = await page.evaluate(() => ({ wet: boss36.debug().combat.wet, dir: boss36.debug().combat.jet && boss36.debug().combat.jet.dir }));
    await page.waitForFunction(() => boss36.debug().state === 'idle', undefined, { timeout: 15000 });
    await page.keyboard.up('KeyZ');
    assert.equal(air.wet, 0, 'blocked in the air at any angle: ' + JSON.stringify(air));
    // no block pressed: wet
    await place(page, 560, true);
    await page.evaluate(() => B36.actions.b02water());
    await page.waitForFunction(() => boss36.debug().combat.wet > 0, undefined, { timeout: 8000 });
    await page.waitForFunction(() => boss36.debug().state === 'idle', undefined, { timeout: 15000 });
    await page.evaluate(() => { B36.combat.C.wet = 0; });
  });

  await t.test('helium: stagger, no HP', async () => {
    await page.evaluate(() => B36.actions.b02he());
    const r = await d(page);
    assert.equal(r.state, 'stagger'); assert.equal(r.combat.hp, 8);
    await page.waitForFunction(() => boss36.debug().state === 'idle', undefined, { timeout: 15000 });
  });

  await t.test('hydrogen: hurts 小V nearby and the Boss; first damage → awakening flow', async () => {
    await page.evaluate(() => { player.hp = 3; player.invincible = 0; const c = { x: player.x + player.w / 2, y: player.y + 20 }; B36.combat.explode(c.x, c.y, 'h2', 'test'); });
    assert.equal(await page.evaluate(() => player.hp), 2, 'hydrogen hurts 小V');
    await place(page, 120, true);
    await page.evaluate(() => B36.actions.b02h2());
    let r = await d(page);
    assert.equal(r.combat.hp, 7); assert.equal(r.state, 'awakenWait'); assert.equal(r.combat.shots.length, 0);
    // battle paused until pickup: no attack starts even with short idle timers
    await page.evaluate(() => { B36.combat.P.idleBeforeAttackMs = B36.combat.P.betweenAttacksMs = 100; });
    await page.waitForFunction(() => boss36.debug().combat.treasure === 'grounded', undefined, { timeout: 5000 });
    await page.waitForTimeout(800);
    assert.equal((await d(page)).state, 'awakenWait');
    if (evidence) await page.screenshot({ path: evidence + '/b02-awaken.png' });
    // walk to the treasure (real input)
    await page.keyboard.down('ArrowRight');
    await page.waitForFunction(() => boss36.debug().combat.awakened, undefined, { timeout: 8000 });
    await page.keyboard.up('ArrowRight');
    r = await d(page);
    assert.equal(r.combat.treasure, 'collected'); assert.equal(r.state, 'awakenWait', 'Patch 4 C: still frozen during the awakening show');
    await page.waitForFunction(() => boss36.debug().state === 'idle', undefined, { timeout: 4000 });
    await page.evaluate(() => { B36.combat.P.idleBeforeAttackMs = B36.combat.P.betweenAttacksMs = 60000; });
    // later damage keeps going down, no second awakening; invulnerability window blocks double hits
    // Patch 4 B02: 2000 ms invulnerability after a hit (frozen while the ring waited) — wait it out first
    await page.waitForFunction(() => B36.combat.C.invulnMs <= 0, undefined, { timeout: 5000 });
    await page.evaluate(() => { B36.actions.b02h2(); B36.actions.b02h2(); });
    r = await d(page);
    assert.equal(r.combat.hp, 6); assert.equal(r.state, 'idle');
  });

  await t.test('umbrella durability never drops in 3-6', async () => {
    const r = await page.evaluate(() => { const before = equippedUmbrella.currentDur; c2UmbConsume('block'); return [before, equippedUmbrella.currentDur]; });
    assert.equal(r[0], r[1]);
    assert.deepEqual(errors, []);
  });
});
