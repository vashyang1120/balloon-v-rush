'use strict';
// 3-6 Boss B05-C — formal Boss art by default (A23 / A24 V2), natural static idle, hit feedback aligned with the
// 2-4 橘子王 formal rule, retry rule (2-4) with the short retry kept for QA only.
const assert = require('node:assert/strict');
const { mkdir } = require('node:fs/promises');
const { test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { serveCheckout } = require('./chapter3-static-fixture.cjs');

const origin = 'http://127.0.0.1:8412';
const evidence = process.env.B36_EVIDENCE;

test('3-6 B05-C combat engineering', { timeout: 300000 }, async t => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] });
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/^https?:\/\/[^/]+\//, route => serveCheckout(route, origin));
  await page.goto(origin + '/rpg-dual-continent-test/?guest=1&sandbox=1&devtools=1&ch3test=3-6&b36=giant');   // no bossart switch
  await page.waitForFunction(() => typeof assetBootReady !== 'undefined' && assetBootReady && window.B36 && B36.intro, undefined, { timeout: 90000 });
  await page.locator('#btn-start-gate-go').click();
  await page.waitForFunction(() => gameState === 'playing' && boss36.debug().state === 'idle', undefined, { timeout: 30000 });
  await page.waitForFunction(() => Object.values(boss36.debug().assets).every(a => a.status !== 'loading'), undefined, { timeout: 60000 });   // P0-02 rig parts settled
  await page.evaluate(() => { B36.combat.P.idleBeforeAttackMs = B36.combat.P.betweenAttacksMs = 600000; B36.core.S.spawner = false; B36.core.S.balloons.length = 0; player.invincible = 9999; });
  t.after(() => context.close());

  await t.test('formal Boss art loads by default: A23 + A24 V2, no "未入庫" frames', async () => {
    await page.waitForFunction(() => ['idle', 'body', 'upperArmRight', 'upperArmLeft', 'forearmRightFire', 'forearmLeftWater']
      .every(k => boss36.debug().assets[k]?.status === 'ok'), undefined, { timeout: 20000 });
    const d = await page.evaluate(() => boss36.debug());
    assert.equal(d.useReference, true);
    assert.ok(!d.missing.some(k => /A23|A24/.test(k)), d.missing.join(','));
    // the labelled frame is not drawn: no fillText with the old label
    const labels = await page.evaluate(() => {
      const seen = []; const o = ctx.fillText; ctx.fillText = function (s) { seen.push(String(s)); return o.apply(this, arguments); };
      try { draw(); } finally { ctx.fillText = o; }
      return seen;
    });
    assert.ok(!labels.some(s => /未入庫|QA 框/.test(s) && !/火砲台|素材未入庫/.test(s)), labels.filter(s => /入庫|QA/.test(s)).join(' | '));
    if (evidence) { await mkdir(evidence, { recursive: true }); await page.screenshot({ path: evidence + '/b05-formal-art.png' }); }
  });

  await t.test('natural static idle: the giant Boss does not bob between frames', async () => {
    const ys = await page.evaluate(() => {
      // P0-02: the giant Boss is the formal rig; its body part is placed by the canvas transform
      const out = []; const body = B36.images.rig_body; const o = ctx.drawImage;
      ctx.drawImage = function (im, x, y) { if (im === body) out.push(Math.round((ctx.getTransform().f + y) * 100) / 100); return o.apply(this, arguments); };
      try { for (let i = 0; i < 40; i++) { update(1, 16.667); draw(); } } finally { ctx.drawImage = o; }
      return out;
    });
    assert.ok(ys.length >= 40);
    assert.equal(new Set(ys).size, 1, 'same y every frame: ' + [...new Set(ys)].join(','));
  });

  await t.test('hit feedback = 橘子王 rule: blink for the whole invulnerability (Patch 4: 2000 ms), red "-1", 160 ms shake; no borrowed hurt sound', async () => {
    const r = await page.evaluate(() => {
      const played = []; const o = window.sfxPlay; window.sfxPlay = function (k) { played.push(k); return o.apply(this, arguments); };
      B36.combat.C.firstDamage = true;                                   // skip the awakening pause for this check
      const hp0 = B36.combat.C.hp; B36.combat.C.invulnMs = 0;
      B36.combat.damageBoss(1, 480, 200);
      const d0 = boss36.debug().combat.feedback;
      const shake = getOrangeKingShakeOffset();
      const trace = boss36.traceFrame();
      for (let i = 0; i < 128; i++) update(1, 16.667);                  // 2133 ms later
      const d1 = boss36.debug().combat.feedback;
      window.sfxPlay = o;
      return { hp: [hp0, B36.combat.C.hp], d0, d1, shake, flash: trace.includes('boss-flash'), played };
    });
    assert.equal(r.hp[1], r.hp[0] - 1);
    assert.ok(r.d0.hurtMs >= 2000 && r.d0.hurtMs < 2120, 'blink ' + r.d0.hurtMs); assert.deepEqual(r.d0.floats, ['-1']); assert.equal(r.d0.shakeMs, 160);
    assert.ok(r.shake && Math.abs(r.shake.x) <= 3 && Math.abs(r.shake.y) <= 1.8, JSON.stringify(r.shake));
    assert.ok(r.flash, 'white flash pass drawn');
    assert.equal(r.d1.hurtMs, 0); assert.equal(r.d1.shakeMs, 0);
    assert.ok(!r.played.includes('bossHurt'), 'the 2-4 hurt sound is not borrowed: ' + r.played.join(','));
    await page.waitForTimeout(700);
    assert.equal(await page.evaluate(() => getOrangeKingShakeOffset()), null);
  });

  await t.test('retry rule: 2-4 formal rule by default; the short retry is a QA-only switch', async () => {
    const r = await page.evaluate(() => ({ mode: B36_PARAMS.intro.retry, label: document.getElementById('b36-qa').textContent }));
    assert.equal(r.mode, 'full');
    if (!/QA 精簡重試/.test(r.label)) {
      await page.locator('#b36-qa [data-b36="collapse"]').click();
    }
    assert.match(await page.evaluate(() => document.getElementById('b36-qa').textContent), /QA 精簡重試 OFF/);
    assert.deepEqual(errors, []);
  });
});
