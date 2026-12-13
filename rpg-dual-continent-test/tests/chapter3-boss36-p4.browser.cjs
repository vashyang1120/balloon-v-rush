'use strict';
// 3-6 formal-art batch (2026-12-13): A03 explosion judging QA view, A04 no infinite stagger.
// A02 balloon / helium-pop art, P0-01 V1 formal cannon, D stage-1 merchant QA preview.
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
  // every 3-6 art file settled (the P0-02 rig adds 17 parts to the queue)
  await page.waitForFunction(() => Object.values(boss36.debug().assets).every(a => a.status !== 'loading'), undefined, { timeout: 60000 });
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

  await t.test('P0-01: formal cannon — manifest anchors, 360° aim, muzzle turns with the barrel, grip, no QA frame', async () => {
    const r = await page.evaluate(() => {
      const S = B36.core.S, K = B36.core.CANNON, k = B36_PARAMS.turret.cannonScale; T.calm(); T.ms(3200);
      const out = { ready: ['base', 'barrel', 'projectile', 'reticle'].every(n => B36.ready('cannon_' + n)), sides: {} };
      for (const side of ['left', 'right']) {
        const t = B36.core.turrets().find(q => q.b36Turret === side);
        player.x = t.x + 30; player.y = t.y - player.h; player.onGround = true; B36.core.grabTurret(t);
        const pv = B36.core.turretPivot(t), rows = [];
        for (let deg = 0; deg < 360; deg += 30) {
          const a = deg * Math.PI / 180; S.turret.aim = { x: pv.x + Math.cos(a) * 200, y: pv.y + Math.sin(a) * 200 }; S.turret.fireAt = frameCount + 9999;
          T.step(1); S.shells.length = 0;
          const dir = B36.core.aimDir(S.turret), m = B36.core.turretMuzzle(t, dir), raw = B36.core.barrelPoint(t, dir, K.barrel.muzzle);
          const md = Math.atan2(raw.y - pv.y, raw.x - pv.x), err = Math.abs(Math.atan2(Math.sin(md - dir), Math.cos(md - dir)));
          const g = B36.core.turretGrip(t, dir), hand = player.x + player.w * (player.facingRight ? 0.72 : 0.28);
          S.turret.fireAt = frameCount; T.step(1); const shell = S.shells[0];
          const sv = shell ? Math.atan2(shell.vy, shell.vx) : null;
          rows.push({ deg, err: +err.toFixed(3), muzzleDist: +Math.hypot(m.x - pv.x, m.y - pv.y).toFixed(1), gripGap: +Math.abs(g.x - hand).toFixed(1), facing: player.facingRight, fired: !!shell, sv });
        }
        out.sides[side] = { pivotAboveLedge: +(t.y - pv.y).toFixed(1), expectPivot: +((K.base.ground[1] - K.base.mount[1]) * k).toFixed(1), rows };
        B36.core.releaseTurret(); S.shells.length = 0;
      }
      // drawing: base / barrel / projectile / reticle art used, no '素材未入庫' frame text
      const t = B36.core.turrets()[0]; player.x = t.x + 30; player.y = t.y - player.h; B36.core.grabTurret(t);
      S.turret.aim = { x: 600, y: 200 }; S.turret.fireAt = frameCount; T.step(3);
      const used = new Set(), texts = []; const o = ctx.drawImage, f = ctx.fillText;
      ctx.drawImage = function (im) { for (const n of ['base', 'barrel', 'projectile', 'reticle']) if (im === B36.images['cannon_' + n]) used.add(n); return o.apply(this, arguments); };
      ctx.fillText = function (s) { texts.push(String(s)); return f.apply(this, arguments); };
      draw(); ctx.drawImage = o; ctx.fillText = f;
      out.used = [...used].sort(); out.frameText = texts.some(s => /素材未入庫|左火砲台|右火砲台/.test(s));
      out.missingList = Object.keys(B36.ART ? B36.ART.required || {} : {});
      B36.core.releaseTurret(); S.shells.length = 0;
      return out;
    });
    assert.equal(r.ready, true, 'P0-01 art loaded');
    assert.deepEqual(r.used, ['barrel', 'base', 'projectile', 'reticle']);
    assert.equal(r.frameText, false, 'QA turret frame removed');
    assert.ok(!r.missingList.some(n => n.includes('火砲台')), 'turret no longer listed as missing art');
    for (const side of ['left', 'right']) {
      const S = r.sides[side];
      assert.ok(Math.abs(S.pivotAboveLedge - S.expectPivot) < 0.5, side + ' pivot on the base mount');
      assert.equal(S.rows.length, 12);
      for (const row of S.rows) {
        assert.ok(row.err < 0.06, side + ' ' + row.deg + '° muzzle follows the barrel (' + row.err + ')');
        assert.ok(row.muzzleDist > 38, side + ' ' + row.deg + '° muzzle out at the barrel tip');
        assert.ok(row.fired, side + ' ' + row.deg + '° fires');
        if (row.deg % 180 !== 90) assert.equal(row.facing, Math.cos(row.deg * Math.PI / 180) > 0, side + ' ' + row.deg + '° faces along the barrel');   // straight up/down: either side
      }
      // grip: hand at the barrel grip when the grip lies over the ledge (it is clamped near the ledge ends)
      assert.ok(S.rows.filter(x => x.gripGap < 3).length >= 6, side + ' hand at the grip for most angles');
    }
  });

  await t.test('D: stage-1 merchant is a QA preview only (default off, A23 intro unchanged)', async () => {
    const r = await page.evaluate(() => {
      const count = () => { let n = 0; const o = ctx.drawImage; ctx.drawImage = function (im) { if (im === B36.images.stage1_merchant) n++; return o.apply(this, arguments); }; draw(); ctx.drawImage = o; return n; };
      const off = count(); B36.actions.b36stage1(); const on = count(); B36.actions.b36stage1();
      return { ready: B36.ready('stage1_merchant'), off, on, after: count(), a23: B36.ready('idle') };
    });
    assert.deepEqual(r, { ready: true, off: 0, on: 1, after: 0, a23: true });
  });

  await t.test('A03: QA judging view — explosion radii, Boss hit area, hit / miss results', async () => {
    const r = await page.evaluate(() => {
      const C = B36.combat.C; T.calm(); T.ms(3200);
      B36.actions.b05hits();                                   // QA switch on
      const h = B36.combat.hurtRect();
      C.firstDamage = true; C.invulnMs = 0;
      const hit = B36.combat.explode(h.x + h.w / 2, h.y + h.h * 0.5, 'h2', 'test');
      // Patch 4 B01: the hit area is head + torso + arms → pick test points by their real distance to it
      const pts = []; for (let x = 20; x <= 940; x += 10) for (let y = 30; y <= 450; y += 10) pts.push([x, y, B36.combat.hurtGap(x, y)]);
      const far = pts.find(p => p[2] > 92 + 40), near = pts.find(p => p[2] > 55 && p[2] < 65);
      const miss = B36.combat.explode(far[0], far[1], 'h2', 'test');                                // > 40 px beyond the 92 px radius
      const inv = B36.combat.explode(h.x + h.w / 2, h.y + h.h * 0.5, 'h2', 'test');               // within the 2000 ms invulnerability
      const he = B36.combat.explode(near[0], near[1], 'he', 'test');                               // ~60 px out → inside 84 px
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
