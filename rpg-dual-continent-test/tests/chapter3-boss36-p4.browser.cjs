'use strict';
// 3-6 formal-art batch (2026-12-13): A03 explosion judging QA view, A04 no infinite stagger.
// (A02 / P0-01 art checks are added to this file with their commits.)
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
  await page.goto(origin + '/rpg-dual-continent-test/?guest=1&sandbox=1&devtools=1&ch3test=3-6&b36=giant' + extra);
  await page.waitForFunction(() => typeof assetBootReady !== 'undefined' && assetBootReady && window.B36 && B36.intro, undefined, { timeout: 90000 });
  await page.locator('#btn-start-gate-go').click();
  await page.waitForFunction(() => gameState === 'playing' && boss36.debug().state === 'idle', undefined, { timeout: 30000 });
  await page.evaluate(() => {
    if (rpgActive) rpgClose('skipped');
    B36_PARAMS.idleBeforeAttackMs = B36_PARAMS.betweenAttacksMs = 600000; B36.core.S.spawner = false; B36.core.S.balloons.length = 0;
    B36.setState('idle'); player.invincible = 99999;
    window.T = {
      step(n) { for (let i = 0; i < n; i++) update(1, 16.667); },
      ms(n) { this.step(Math.round(n / 16.667)); },
      ground(x) { player.x = x; player.y = GROUND_Y - player.h; player.vx = player.vy = 0; player.onGround = true; for (const k in keys) keys[k] = false; },
      calm() { B36.combat.C.shots.length = 0; B36.combat.C.jet = null; B36.combat.C.gunSince = null; B36.core.releaseTurret(); B36.setState('idle'); },
      heAtBoss() { const h = B36.combat.hurtRect(); return B36.combat.explode(h.x + h.w / 2, h.y + h.h * 0.6, 'he', 'test'); },
      h2AtBoss() { const h = B36.combat.hurtRect(); return B36.combat.explode(h.x + h.w / 2, h.y + h.h * 0.6, 'h2', 'test'); },
    };
  });
  return { context, page, errors };
}

test('3-6 formal-art batch: A03 judging view, A04 stagger limits', { timeout: 600000 }, async t => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] });
  t.after(() => browser.close());
  const { context, page, errors } = await arena(browser);
  t.after(() => context.close());

  await t.test('A02: BOSS-A03 V1.1 balloons (scale 0.52 × 小V height, hand at the string grip) and BOSS-C helium pop V1.1 (275 ms)', async () => {
    const r = await page.evaluate(() => {
      const S = B36.core.S, A = B36.core.A03; T.calm(); T.ms(3200);
      S.balloons.length = 0;
      const drawn = []; const o = ctx.drawImage;
      ctx.drawImage = function (im) { if (im === B36.images.a03_red || im === B36.images.a03_blue) drawn.push(im === B36.images.a03_red ? 'red' : 'blue'); return o.apply(this, arguments); };
      B36.core.spawnBalloon({ kind: 'red', x: 200, y: 260 }); B36.core.spawnBalloon({ kind: 'blue', x: 760, y: 260 });
      draw(); ctx.drawImage = o;
      // hold a balloon: hand (player.y) at the string grip
      T.ground(330); const b = B36.core.spawnBalloon({ kind: 'blue', x: 360, y: 300 }); T.step(2);
      keys['KeyZ'] = true; T.step(1); keys['KeyZ'] = false; T.step(10);
      const hold = { held: !!S.hold, grip: +(player.y - S.hold.y).toFixed(1), expect: +((A.grip[1] - A.body[1]) * A.scale).toFixed(1) };
      keys['KeyZ'] = true; T.step(1); keys['KeyZ'] = false; T.step(2);
      // helium pop frames
      const pops0 = S.pops.length; B36.combat.explode(700, 300, 'he', 'test'); const p1 = S.pops.length;
      T.ms(300); const p2 = S.pops.length;
      return { ready: B36.core.a03Ready(), pop: [0, 1, 2, 3, 4, 5].map(i => B36.ready('pop_' + i)), drawn, hold, pops: [pops0, p1, p2],
        bodyPx: +(225 * A.scale).toFixed(1) };
    });
    assert.ok(r.ready); assert.deepEqual(r.pop, [true, true, true, true, true, true]);
    assert.ok(r.drawn.includes('red') && r.drawn.includes('blue'));
    assert.ok(r.hold.held && Math.abs(r.hold.grip - r.hold.expect) <= 1.2, JSON.stringify(r.hold) + " (the balloon rises 1.15 px after the hold step)");
    assert.ok(Math.abs(r.bodyPx - 59) < 1, 'body ≈ 0.52 × 113.6 px: ' + r.bodyPx);
    assert.deepEqual(r.pops, [0, 1, 0], 'pop plays once and ends after 275 ms');
  });

  await t.test('A04: 1500 ms stagger; a burst during it neither extends nor restarts it', async () => {
    const r = await page.evaluate(() => {
      T.calm(); T.ground(200); B36.combat.C.resistUntil = -1;
      T.heAtBoss(); const s0 = boss36.debug().state;
      T.ms(1000); const t1 = B36.boss.t; const e = T.heAtBoss(); const t2 = B36.boss.t;
      let n = 0; while (boss36.debug().state === 'stagger' && n < 400) { T.step(1); n++; }
      return { s0, sameT: t1 === t2, result: e.result, totalMs: Math.round((60 + n) * 16.667), resist: boss36.debug().combat.resist };
    });
    assert.equal(r.s0, 'stagger'); assert.ok(r.sameT, 'not restarted'); assert.equal(r.result, 'stagger-active');
    assert.ok(Math.abs(r.totalMs - 1500) <= 40, 'not extended: ' + r.totalMs);
    assert.ok(Math.abs(r.resist - 180) <= 2, '3000 ms resistance starts when it ends: ' + r.resist);
  });

  await t.test('A04: during the 3000 ms resistance helium does not stagger or interrupt; hydrogen still hurts; afterwards helium works again', async () => {
    const r = await page.evaluate(() => {
      const C = B36.combat.C, out = {};
      // resistance is running from the previous test: start an attack and burst helium in its lock
      T.ground(200); B36.actions.b02fire(); T.until = (p, m = 600) => { for (let i = 0; i < m; i++) { if (p()) return i; T.step(1); } return -1; };
      T.until(() => boss36.debug().state === 'fireCharge');
      const e = T.heAtBoss();
      out.he = { result: e.result, state: boss36.debug().state, tele: !!B36.combat.telegraph() };
      C.firstDamage = true; C.invulnMs = 0; const hp = C.hp; T.h2AtBoss(); out.h2 = hp - C.hp;
      T.until(() => boss36.debug().state === 'recover', 600); T.calm();
      T.ms(3200);                                               // resistance over
      B36.actions.b02water(); T.until(() => boss36.debug().state === 'waterLock');
      const e2 = T.heAtBoss(); out.after = { result: e2.result, state: boss36.debug().state, jet: C.jet };
      T.until(() => boss36.debug().state === 'idle', 400); T.calm();
      return out;
    });
    assert.equal(r.he.result, 'resist'); assert.equal(r.he.state, 'fireCharge', 'attack not interrupted'); assert.ok(r.he.tele);
    assert.equal(r.h2, 1, 'hydrogen damage unaffected');
    assert.equal(r.after.result, 'stagger'); assert.equal(r.after.state, 'stagger');
  });

  await t.test('A03: QA judging view — explosion radii, Boss hit area, hit / miss results', async () => {
    const r = await page.evaluate(() => {
      const C = B36.combat.C; T.calm(); T.ms(3200);
      B36.actions.b05hits();                                   // QA switch on
      const h = B36.combat.hurtRect();
      C.firstDamage = true; C.invulnMs = 0;
      const hit = B36.combat.explode(h.x + h.w / 2, h.y + h.h * 0.5, 'h2', 'test');
      const miss = B36.combat.explode(h.x - 92 - 40, h.y + h.h * 0.5, 'h2', 'test');              // 40 px outside the column
      const inv = B36.combat.explode(h.x + h.w / 2, h.y + h.h * 0.5, 'h2', 'test');               // within the 300 ms invulnerability
      const he = B36.combat.explode(h.x + h.w + 60, h.y + h.h * 0.5, 'he', 'test');               // 60 px out → inside 84 px
      const texts = []; const o = ctx.fillText; ctx.fillText = function (s) { texts.push(String(s)); return o.apply(this, arguments); };
      draw(); ctx.fillText = o;
      return { log: boss36.debug().combat.hitLog.slice(-4), texts, on: boss36.debug().combat.hitView };
    });
    if (evidence) { await mkdir(evidence, { recursive: true }); await page.screenshot({ path: evidence + '/a03-hit-view.png' }); }
    assert.equal(r.on, true);
    assert.deepEqual(r.log.map(x => x.result), ['hit', 'miss', 'invulnerable', 'stagger']);
    assert.equal(r.log[0].r, 92); assert.equal(r.log[3].r, 84);
    for (const label of ['命中', '未命中', '無敵中', 'Boss 受擊區']) assert.ok(r.texts.some(s => s.includes(label)), label + ' drawn');
    await page.evaluate(() => B36.actions.b05hits());
    assert.equal(await page.evaluate(() => boss36.debug().combat.hitView), false);
    assert.deepEqual(errors, []);
  });
});
