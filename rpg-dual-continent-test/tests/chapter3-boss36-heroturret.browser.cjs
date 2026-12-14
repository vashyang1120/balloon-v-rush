'use strict';
// 3-6 HERO-TURRET Integration V1.0:
//   · 130° fan: left gun fires right, right gun fires left, ±65° from the line toward the arena centre; aim continuous
//     inside, held on the nearest limit outside (keyboard, mouse, phone aim stick)
//   · three layers base → barrel → 小V near-side pose; HORIZONTAL / UP / DOWN at ±15°; mirrored for the right gun
//   · V1.1: three fixed assemblies — the barrel ART shows UP 35° / HORIZONTAL 0° / DOWN −14° (approved preview), 小V's
//     grip on that barrel's handle, feet on the ledge, fixed per pose; the real aim / reticle / shell stay continuous and
//     the shell leaves the visible muzzle
//   · Z / action button grab and release unchanged; a Boss hit lets go and the normal umbrella art returns
const assert = require('node:assert/strict');
const { mkdir } = require('node:fs/promises');
const { test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { serveCheckout } = require('./chapter3-static-fixture.cjs');

const origin = 'http://127.0.0.1:8425';
const evidence = process.env.B36_EVIDENCE;

async function arena(browser, touch) {
  const context = await browser.newContext(touch ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/^https?:\/\/[^/]+\//, route => serveCheckout(route, origin));
  await page.goto(origin + '/rpg-dual-continent-test/?guest=1&sandbox=1&devtools=1&ch3test=3-6&b36=giant');
  await page.waitForFunction(() => typeof assetBootReady !== 'undefined' && assetBootReady && window.B36 && B36.core && B36.core.HERO_TURRET, undefined, { timeout: 90000 });
  const go = page.locator('#btn-start-gate-go');
  if (touch) await go.tap(); else await go.click();
  await page.waitForFunction(() => gameState === 'playing' && boss36.debug().state === 'idle' && ['horizontal', 'up', 'down'].every(k => B36.ready('heroTurret_' + k)), undefined, { timeout: 30000 });
  await page.evaluate(() => { B36_PARAMS.idleBeforeAttackMs = B36_PARAMS.betweenAttacksMs = 1e9; B36.core.S.spawner = false; B36.core.S.balloons.length = 0; player.invincible = 0; });
  return { context, page, errors };
}
// stand on a gun ledge (fixture) and grab it with the real key / button
async function grab(page, side, touch) {
  await page.evaluate(s => { const pl = platforms.find(q => q.b36Turret === s); player.x = pl.x + pl.w / 2 - player.w / 2; player.y = pl.y - player.h; player.vx = player.vy = 0; player.onGround = true; }, side);
  await page.waitForTimeout(150);
  if (touch) await touchBtn(page, '#btn-attack'); else { await page.keyboard.down('KeyZ'); await page.waitForTimeout(80); await page.keyboard.up('KeyZ'); }
  await page.waitForFunction(() => !!B36.core.S.turret, undefined, { timeout: 3000 });
}
async function touchBtn(page, sel) {
  const b = await page.locator(sel).boundingBox(), cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 3, x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
  await page.waitForTimeout(90);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test('3-6 HERO-TURRET Integration V1.0', { timeout: 600000 }, async t => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] });
  t.after(() => browser.close());
  const { context, page, errors } = await arena(browser, false);
  t.after(() => context.close());
  const shot = async name => { if (evidence) { await mkdir(evidence, { recursive: true }); await page.screenshot({ path: evidence + '/ht-' + name + '.png' }); } };

  await t.test('fan: ±65° from the facing (left gun → right, right gun → left); outside it the aim is held on the limit', async () => {
    const r = await page.evaluate(() => {
      const C = B36.core, out = {};
      for (const side of ['left', 'right']) {
        const t = C.turrets().find(q => q.b36Turret === side); C.grabTurret(t);
        const T = C.S.turret, p = C.turretPivot(t), test = (x, y) => { T.aim = { x: p.x + x, y: p.y + y }; const d = C.aimDir(T); return { e: +T.elev.toFixed(1) + 0, d: +(d * 180 / Math.PI).toFixed(1) + 0 }; };
        const f = side === 'left' ? 1 : -1;
        out[side] = { centre: test(f * 200, 0), up45: test(f * 200, -200), straightUp: test(0, -200), behind: test(-f * 200, -10), behindLow: test(-f * 200, 30), down: test(0, 200) };
        C.releaseTurret();
      }
      return out;
    });
    for (const side of ['left', 'right']) {
      const s = r[side];
      assert.equal(s.centre.e, 0); assert.equal(s.up45.e, 45); assert.equal(s.straightUp.e, 65); assert.equal(s.down.e, -65);
      assert.equal(s.behind.e, 65, side + ' behind / above → upper limit'); assert.equal(s.behindLow.e, -65, side + ' behind / below → lower limit');
    }
    assert.equal(r.left.centre.d, 0); assert.equal(Math.abs(r.right.centre.d), 180);
  });

  await t.test('V1.1 assemblies: > 15° UP, −15°…15° HORIZONTAL, < −15° DOWN; barrel shown at the pose angle; hand on the handle; fixed per pose; never rotated', async () => {
    const r = await page.evaluate(() => {
      const C = B36.core, out = {};
      for (const side of ['left', 'right']) {
        const t = C.turrets().find(q => q.b36Turret === side); C.grabTurret(t);
        const T = C.S.turret, p = C.turretPivot(t), rows = [];
        for (const e of [65, 40, 15.5, 15, 0, -15, -15.5, -40, -65]) {
          const d = C.dirOf(t, e); T.aim = { x: p.x + Math.cos(d) * 200, y: p.y + Math.sin(d) * 200 };
          update(1, 16.667);
          T.aim = { x: p.x + Math.cos(d) * 200, y: p.y + Math.sin(d) * 200 };
          // what is drawn: the pose image, its transform, and the order barrel → 小V
          const order = [], di = ctx.drawImage; let tf = null, pose = null;
          ctx.drawImage = function (im) {
            if (im === B36.images.cannon_barrel) order.push('barrel');
            for (const k of ['horizontal', 'up', 'down']) if (im === B36.images['heroTurret_' + k]) { order.push('hero'); pose = k; const m = ctx.getTransform(); tf = { a: +m.a.toFixed(3), b: +m.b.toFixed(3) }; }
            return di.apply(this, arguments);
          };
          draw(); ctx.drawImage = di;
          const L = C.S.heroTurretLast, sd = C.shownDir(T);
          rows.push({ e, pose, order: order.filter(o => o !== 'barrel' || order.indexOf('hero') > -1).join('>'), tf, sole: L.soleX, soleY: L.soleY, gap: L.gap, shown: +C.elevOf(t, sd).toFixed(2), ledge: t.y });
        }
        out[side] = rows; C.releaseTurret();
      }
      return out;
    });
    for (const side of ['left', 'right']) {
      const rows = r[side];
      assert.deepEqual(rows.map(x => x.pose), ['up', 'up', 'up', 'horizontal', 'horizontal', 'horizontal', 'down', 'down', 'down']);
      assert.ok(rows.every(x => /barrel.*>hero$/.test(x.order) || x.order.endsWith('barrel>hero')), 'barrel drawn before 小V: ' + rows.map(x => x.order).join(' | '));
      assert.ok(rows.every(x => x.tf.b === 0), '小V never rotated');
      assert.ok(rows.every(x => Math.sign(x.tf.a) === (side === 'left' ? 1 : -1)), side + ' gun: ' + (side === 'left' ? 'native' : 'mirrored'));
      const want = { up: 35, horizontal: 0, down: -14 };
      assert.ok(rows.every(x => Math.abs(x.shown - want[x.pose]) < 0.01), side + ' barrel shown at the pose angle: ' + rows.map(x => x.shown));
      assert.ok(rows.every(x => x.gap < 1), side + ' hand on the visible handle: ' + rows.map(x => x.gap));
      assert.ok(rows.every(x => x.soleY === x.ledge), 'feet on the ledge');
      for (const pose of ['up', 'horizontal', 'down']) { const s2 = rows.filter(x => x.pose === pose).map(x => x.sole); assert.ok(Math.max(...s2) - Math.min(...s2) < 0.01, side + ' ' + pose + ' fixed (no per-degree movement)'); }
      const at = pose => rows.find(x => x.pose === pose).sole;
      assert.ok(Math.abs(at('up') - at('horizontal')) < 30 && Math.abs(at('down') - at('horizontal')) < 12, side + ' switch moves ≤ 30 px: ' + [at('up'), at('horizontal'), at('down')]);
    }
  });

  await t.test('muzzle, reticle and shell direction agree with the barrel; continuous aim; firing works at both limits', async () => {
    const r = await page.evaluate(() => {
      const C = B36.core, out = [];
      for (const side of ['left', 'right']) {
        const t = C.turrets().find(q => q.b36Turret === side); C.grabTurret(t);
        const T = C.S.turret, p = C.turretPivot(t);
        for (const e of [65, 33.3, 0, -21.7, -65]) {
          const d = C.dirOf(t, e); T.aim = { x: p.x + Math.cos(d) * 150, y: p.y + Math.sin(d) * 150 };
          C.S.shells.length = 0; T.fireAt = frameCount;
          update(1, 16.667);
          const s = C.S.shells[0]; C.aimDir(T); const m = C.turretMuzzle(t, C.shownDir(T));       // V1.1: the visible muzzle
          const shellE = s ? C.elevOf(t, Math.atan2(s.vy - B36_PARAMS.turret.shellGravity, s.vx)) : null;
          const reticleE = C.elevOf(t, Math.atan2(T.aim.y - p.y, T.aim.x - p.x));
          out.push({ side, e, elev: +T.elev.toFixed(2), shellE: shellE == null ? null : +shellE.toFixed(1), reticleE: +reticleE.toFixed(2), start: s ? Math.hypot(s.x - s.vx - m.x, s.y - (s.vy - B36_PARAMS.turret.shellGravity) - m.y) : null });
        }
        C.releaseTurret();
      }
      return out;
    });
    for (const x of r) {
      assert.equal(x.elev, x.e, 'continuous elevation kept: ' + JSON.stringify(x));
      assert.ok(Math.abs(x.reticleE - x.e) < 0.05, 'reticle on the barrel line ' + JSON.stringify(x));
      assert.ok(x.shellE != null && Math.abs(x.shellE - x.e) < 0.6, 'shell leaves along the barrel ' + JSON.stringify(x));
      assert.ok(x.start < 1, 'shell starts at the visible muzzle ' + JSON.stringify(x));
    }
  });

  await t.test('keyboard: Z grabs; arrows sweep the aim and stop at +65° / −65°; mouse aims behind the gun → held on the limit; Z lets go', async () => {
    await grab(page, 'left', false);
    await page.keyboard.down('ArrowUp'); await page.waitForTimeout(1600); await page.keyboard.up('ArrowUp');
    const up = await page.evaluate(() => +B36.core.S.turret.elev.toFixed(1));
    await shot('left-max-up');
    await page.keyboard.down('ArrowDown'); await page.waitForTimeout(3200); await page.keyboard.up('ArrowDown');
    const down = await page.evaluate(() => +B36.core.S.turret.elev.toFixed(1));
    await shot('left-max-down');
    const box = await page.locator('#gameCanvas').boundingBox();
    await page.mouse.move(box.x + 5, box.y + box.height * 0.1);                                // up-left = behind the left gun
    await page.waitForTimeout(150);
    const behind = await page.evaluate(() => +B36.core.S.turret.elev.toFixed(1));
    await page.keyboard.down('KeyZ'); await page.waitForTimeout(80); await page.keyboard.up('KeyZ');
    await page.waitForFunction(() => !B36.core.S.turret, undefined, { timeout: 3000 });
    assert.equal(up, 65); assert.equal(down, -65); assert.equal(behind, 65);
  });

  await t.test('a Boss hit lets go of the gun and the normal umbrella art returns', async () => {
    await grab(page, 'right', false);
    const r = await page.evaluate(() => {
      player.invincible = 0; B36.combat.C.hits = B36.combat.C.hits || {};
      B36.run('playerHit', 'fire');
      const drawn = []; const di = ctx.drawImage;
      ctx.drawImage = function (im) { for (const k of ['horizontal', 'up', 'down']) if (im === B36.images['heroTurret_' + k]) drawn.push(k); return di.apply(this, arguments); };
      draw(); ctx.drawImage = di;
      return { turret: !!B36.core.S.turret, heroTurretDrawn: drawn.length, umb: umbEquipped(), art: _heroLastArtKey };
    });
    assert.equal(r.turret, false); assert.equal(r.heroTurretDrawn, 0); assert.equal(r.umb, true);
    assert.deepEqual(errors, []);
  });

  await t.test('phone: action button grabs; the aim stick aims inside the fan and is held on the limit when pushed backward', async () => {
    const { context: c2, page: p2, errors: e2 } = await arena(browser, true);
    await grab(p2, 'right', true);
    const res = [];
    for (const [ang, label] of [[Math.PI, 'toward centre'], [Math.PI + 0.6, 'up-centre'], [-0.3, 'backward-up'], [0.3, 'backward-down']]) {
      const s = await p2.locator('#b36-aim-stick').boundingBox(), cx = s.x + s.width / 2, cy = s.y + s.height / 2;
      const cdp = await c2.newCDPSession(p2);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 7, x: cx, y: cy }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ id: 7, x: cx + Math.cos(ang) * 40, y: cy + Math.sin(ang) * 40 }] });
      await p2.waitForTimeout(250);
      res.push([label, await p2.evaluate(() => +B36.core.S.turret.elev.toFixed(1) + 0)]);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    await touchBtn(p2, '#btn-attack');
    await p2.waitForFunction(() => !B36.core.S.turret, undefined, { timeout: 3000 });
    const m = Object.fromEntries(res);
    assert.equal(m['toward centre'], 0); assert.ok(m['up-centre'] > 30 && m['up-centre'] < 40, JSON.stringify(m));
    assert.equal(m['backward-up'], 65); assert.equal(m['backward-down'], -65);
    assert.deepEqual(e2, []);
    await c2.close();
  });
});
