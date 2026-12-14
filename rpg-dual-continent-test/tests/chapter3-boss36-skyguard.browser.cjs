// 3-6 SKYGUARD Integration V1.0 — 蒼穹守護傘 awakening (2-4 王權劍 show), equipment poses, HUD, freeze, reset
const assert = require('node:assert/strict');
const { mkdir } = require('node:fs/promises');
const { test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { serveCheckout } = require('./chapter3-static-fixture.cjs');

const origin = 'http://127.0.0.1:8413';
const evidence = process.env.B36_EVIDENCE;

test('3-6 SKYGUARD V1.0', { timeout: 600000 }, async t => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] });
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/^https?:\/\/[^/]+\//, route => serveCheckout(route, origin));
  await page.goto(origin + '/rpg-dual-continent-test/?guest=1&sandbox=1&devtools=1&ch3test=3-6&b36=giant');
  await page.waitForFunction(() => typeof assetBootReady !== 'undefined' && assetBootReady && window.B36 && B36.skyguard, undefined, { timeout: 90000 });
  await page.locator('#btn-start-gate-go').click();
  await page.waitForFunction(() => gameState === 'playing' && boss36.debug().state === 'idle', undefined, { timeout: 30000 });
  await page.evaluate(() => B36.prepareUmbrellaHero());
  await page.waitForFunction(() => boss36.debug().skyguard.loaded === boss36.debug().skyguard.total && ['idle', 'run1', 'jump', 'fall', 'hurt', 'block'].every(k => c2UmbArtReady(k)), undefined, { timeout: 60000 });
  await page.evaluate(() => {
    if (rpgActive) rpgClose('skipped');
    B36_PARAMS.idleBeforeAttackMs = B36_PARAMS.betweenAttacksMs = 600000; B36.core.S.spawner = false; B36.core.S.balloons.length = 0;
    B36.setState('idle'); player.invincible = 0;
    window.T = {
      step(n) { for (let i = 0; i < n; i++) update(1, 16.667); },
      // loader images are blob: URLs → identify them by object
      which(im) {
        for (const k in UMBRELLA_ART.frames) if (umbImgs[k] === im) return UMBRELLA_ART.frames[k].file;
        for (const k in B36.skyguard.SKY) if (B36.skyguard.img[k] === im) return B36.skyguard.SKY[k].file;
        return null;
      },
      ground(x) { player.x = x; player.y = GROUND_Y - player.h; player.vx = player.vy = 0; player.onGround = true; for (const k in keys) keys[k] = false; },
      // every umbrella pose; returns { pose: { key, src, k } } from the actual drawImage call of the hero
      poses() {
        const out = {}, P = CanvasRenderingContext2D.prototype, o = P.drawImage;
        const grab = name => { let last = null; P.drawImage = function (im, x, y, w) { const s = T.which(im); if (s) last = { src: s, k: +(w / im.naturalWidth).toFixed(5) }; return o.apply(this, arguments); };
          try { draw(); } finally { P.drawImage = o; } out[name] = { key: _heroLastArtKey, ...last }; };
        player.invincible = 0; T.ground(300); T.step(3); grab('idle');
        keys['ArrowRight'] = true; T.step(14); grab('run'); keys['ArrowRight'] = false;
        T.ground(300); keys['ArrowUp'] = true; T.step(1); keys['ArrowUp'] = false; T.step(5); grab('jump');
        player.x = CANVAS_W / 2 - player.w / 2; player.y = GROUND_Y - player.h; player.onGround = true; T.step(120); grab('vent');
        keys['ArrowLeft'] = true; T.step(20); grab('glide'); keys['ArrowLeft'] = false;
        T.ground(300); player.c2Block = true; grab('block'); player.c2Block = false;
        player.invincible = 40; player.popScare = 20; frameCount = Math.floor(frameCount / 6) * 6 + 4; grab('hurt'); player.invincible = 0; player.popScare = 0;
        T.ground(300); T.step(3);
        return out;
      },
    };
  });
  t.after(() => context.close());
  const shot = async name => { if (evidence) { await mkdir(evidence, { recursive: true }); await page.screenshot({ path: evidence + '/sg-' + name + '.png' }); } };

  let before;
  await t.test('A: before awakening every umbrella pose uses the ordinary 氣球雨傘 art', async () => {
    before = await page.evaluate(() => T.poses());
    for (const [n, p] of Object.entries(before)) assert.match(p.src || '', /^hero_umbrella_/, n + ' ' + JSON.stringify(p));
    assert.equal(before.idle.key, 'umb_idle'); assert.equal(before.vent.key, 'umb_fall'); assert.equal(before.block.key, 'umb_block');
  });

  await t.test('B/C: ring → frozen fight → pick up by walking → 2-4 cut-in with 蒼穹守護傘 → fight resumes; once only', async () => {
    const r1 = await page.evaluate(() => {
      T.ground(700); B36.actions.sgAwaken();
      return { state: boss36.debug().state, treasure: B36.combat.C.treasure && B36.combat.C.treasure.state };
    });
    assert.equal(r1.state, 'awakenWait');
    await page.waitForFunction(() => B36.combat.C.treasure.state === 'grounded', undefined, { timeout: 8000 });
    const frozen = await page.evaluate(() => {
      const C = B36.combat.C; T.step(240);                       // 4 s of game time: no attack starts
      return { state: boss36.debug().state, shots: C.shots.length, jet: !!C.jet };
    });
    assert.equal(frozen.state, 'awakenWait'); assert.equal(frozen.shots, 0); assert.equal(frozen.jet, false);
    // walk to the ring with the keyboard
    const ringX = await page.evaluate(() => B36.combat.C.treasure.x);
    await page.evaluate(x => { T.ground(x + 160); player.facingRight = false; }, ringX);
    await page.keyboard.down('ArrowLeft');
    await page.waitForFunction(() => B36.combat.C.treasure.state === 'collected', undefined, { timeout: 6000 });
    await page.keyboard.up('ArrowLeft');
    const c = await page.evaluate(() => ({ cut: !!royalCutin, text: ROYAL_CUTIN.text, img: !!royalCutinImg && royalCutinImg === B36.skyguard.img.cutin, blocking: advIsBlockingGame(), state: boss36.debug().state, awakened: B36.combat.C.awakened, f: frameCount }));
    assert.equal(c.cut, true); assert.equal(c.text, '蒼穹守護傘覺醒！'); assert.equal(c.img, true); assert.equal(c.blocking, true); assert.equal(c.state, 'awakenWait'); assert.equal(c.awakened, true);
    await page.waitForTimeout(1000);
    await shot('cutin');
    const mid = await page.evaluate(() => ({ f: frameCount, state: boss36.debug().state }));
    assert.equal(mid.f, c.f, 'world frozen during the cut-in (no update)'); assert.equal(mid.state, 'awakenWait');
    // pause during the cut-in holds it
    const tp = await page.evaluate(async () => { const t0 = royalCutin.t; gameState = 'paused'; await new Promise(r => setTimeout(r, 400)); const t1 = royalCutin.t; gameState = 'playing'; return t1 - t0; });
    assert.ok(tp < 1, 'cut-in held while paused: ' + tp);
    await page.waitForFunction(() => !royalCutin && boss36.debug().state === 'idle', undefined, { timeout: 5000 });
    const after = await page.evaluate(() => ({ text: ROYAL_CUTIN.text, img: !!royalCutinImg && royalCutinImg === B36.skyguard.img.cutin, frozenLog: B36.combat.C.frozenLog.length, cutins: boss36.debug().skyguard.cutins }));
    assert.equal(after.text, '王權劍覺醒！', '2-4 values restored'); assert.equal(after.img, false);
    assert.equal(after.cutins, 1);
    // a second hydrogen hit never repeats the awakening
    const again = await page.evaluate(() => { B36.combat.C.invulnMs = 0; const h = B36.combat.hurtRect(); B36.combat.explode(h.x + h.w / 2, h.y + h.h * 0.6, 'h2', 'qa'); T.step(5); return { state: boss36.debug().state, cutins: boss36.debug().skyguard.cutins, treasure: B36.combat.C.treasure.state }; });
    assert.notEqual(again.state, 'awakenWait'); assert.equal(again.cutins, 1); assert.equal(again.treasure, 'collected');
  });

  await t.test('A/D/E: awakened poses use the SKYGUARD frames at the same scale; feet and facing as before', async () => {
    await page.evaluate(() => { B36.setState('idle'); B36.combat.C.shots.length = 0; B36.combat.C.jet = null; });
    const now = await page.evaluate(() => T.poses());
    for (const [n, p] of Object.entries(now)) {
      assert.match(p.src || '', /^hero_skyguard_/, n + ' ' + JSON.stringify(p));
      assert.equal(p.key, before[n].key, n + ' same pose key');
      assert.equal(p.k, before[n].k, n + ' same draw scale (1254 refCanvasW)');
    }
    assert.equal(now.vent.src, 'hero_skyguard_fall.png'); assert.equal(now.glide.src, 'hero_skyguard_fall.png');
    await page.evaluate(() => { T.ground(300); player.facingRight = true; draw(); });
    await shot('idle-awakened');
  });

  await t.test('D: balloon hang uses its own art; gun = HERO-TURRET operating pose; both return to SKYGUARD; HUD shows 蒼穹守護傘 ∞ with the item icon', async () => {
    const r = await page.evaluate(() => {
      const S = B36.core.S, out = {};
      T.ground(300); const b = B36.core.spawnBalloon({ kind: 'blue', x: player.x + player.w / 2, y: player.y - 20 });
      B36.core.grabBalloon(b); T.step(2);
      { const P = CanvasRenderingContext2D.prototype, o = P.drawImage; out.hang = null; out.hangUmb = false;
        P.drawImage = function (im) { if (im === B36.images.core_floatPose) out.hang = 'floatPose'; if (T.which(im)) out.hangUmb = true; return o.apply(this, arguments); };
        try { draw(); } finally { P.drawImage = o; } }
      B36.core.releaseAll('qa'); S.balloons.length = 0;
      T.ground(300); T.step(5); draw(); out.afterHang = _heroLastArtKey;
      { const t = B36.core.turrets()[0]; player.x = t.x + 40; player.y = t.y - player.h; player.vx = player.vy = 0; player.onGround = true; B36.core.grabTurret(t); T.step(2);
        const P = CanvasRenderingContext2D.prototype, o = P.drawImage; out.gunUmb = false; out.gunPose = null;
        P.drawImage = function (im) { const w = T.which(im); if (w) out.gunUmb = w; for (const k of ['horizontal', 'up', 'down']) if (im === B36.images['heroTurret_' + k]) out.gunPose = k; return o.apply(this, arguments); };
        try { draw(); } finally { P.drawImage = o; }
        B36.core.releaseTurret(); T.step(5); P.drawImage = function (im) { const w = T.which(im); if (w) out.afterGun = w; return o.apply(this, arguments); };
        try { draw(); } finally { P.drawImage = o; } }
      const P = CanvasRenderingContext2D.prototype, of = P.fillText, txt = []; let icon = null; const od = P.drawImage;
      P.fillText = function (s) { txt.push(String(s)); return of.apply(this, arguments); };
      P.drawImage = function (im) { if (im && im === B36.skyguard.img.icon) icon = true; return od.apply(this, arguments); };
      try { draw(); } finally { P.fillText = of; P.drawImage = od; }
      out.name = txt.includes('蒼穹守護傘'); out.inf = txt.includes('∞'); out.icon = !!icon;
      return out;
    });
    assert.equal(r.hang, 'floatPose', 'hanging uses the existing 3-5 float pose'); assert.equal(r.hangUmb, false);
    assert.equal(r.afterHang, 'umb_idle');
    // HERO-TURRET V1.0: on the gun 小V uses the operating pose (no umbrella art); letting go returns to the SKYGUARD idle
    assert.equal(r.gunUmb, false, 'no umbrella art while operating'); assert.ok(['horizontal', 'up', 'down'].includes(r.gunPose), 'operating pose: ' + r.gunPose);
    assert.equal(r.afterGun, 'hero_skyguard_idle.png');
    assert.equal(r.name, true); assert.equal(r.inf, true); assert.equal(r.icon, true);
    await shot('hud');
  });

  await t.test('D: defeat → 回家整備 → 出發 → ordinary umbrella again (awakening is per attempt, like the 王權劍)', async () => {
    await page.evaluate(() => { player.hp = 1; player.invincible = 0; damagePlayer(); });
    await page.waitForFunction(() => gameState === 'failed', undefined, { timeout: 3000 });
    await page.locator('#btn-go-home-failed').click();
    await page.waitForFunction(() => homeEntryMode === 'failed', undefined, { timeout: 5000 });
    await page.evaluate(() => homeGoNextLevel());
    await page.waitForFunction(() => gameState === 'playing', undefined, { timeout: 8000 });
    const p = await page.evaluate(() => { B36.setState('idle'); if (rpgActive) rpgClose('skipped'); T.ground(300); T.step(3); const P = CanvasRenderingContext2D.prototype, o = P.drawImage; let src = null;
      P.drawImage = function (im) { const s = T.which(im); if (s) src = s; return o.apply(this, arguments); };
      try { draw(); } finally { P.drawImage = o; } return { src, awakened: boss36.debug().skyguard.awakened, text: ROYAL_CUTIN.text }; });
    assert.equal(p.awakened, false); assert.match(p.src || '', /^hero_umbrella_idle/); assert.equal(p.text, '王權劍覺醒！');
    assert.deepEqual(errors, []);
  });
});
