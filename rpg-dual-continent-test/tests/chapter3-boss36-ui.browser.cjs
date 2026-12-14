// 3-6 producer UI fixes (2026-12-14): balloons > 小V > idle guns; phone action label 擋/抓 · 火砲 · 放手;
// phone 360° aim stick only while operating a gun
const assert = require('node:assert/strict');
const { mkdir } = require('node:fs/promises');
const { test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { serveCheckout } = require('./chapter3-static-fixture.cjs');

const origin = 'http://127.0.0.1:8414';
const evidence = process.env.B36_EVIDENCE;

test('3-6 UI: layering, phone action label, aim stick', { timeout: 600000 }, async t => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] });
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/^https?:\/\/[^/]+\//, route => serveCheckout(route, origin));
  await page.goto(origin + '/rpg-dual-continent-test/?guest=1&sandbox=1&devtools=1&ch3test=3-6&b36=giant');
  await page.waitForFunction(() => typeof assetBootReady !== 'undefined' && assetBootReady && window.B36 && B36.scene, undefined, { timeout: 90000 });
  await page.locator('#btn-start-gate-go').click();
  await page.waitForFunction(() => gameState === 'playing' && boss36.debug().state === 'idle', undefined, { timeout: 30000 });
  await page.evaluate(() => {
    if (rpgActive) rpgClose('skipped');
    B36_PARAMS.idleBeforeAttackMs = B36_PARAMS.betweenAttacksMs = 600000; B36.core.S.spawner = false; B36.core.S.balloons.length = 0;
    B36.setState('idle'); player.invincible = 0;
    window.T = {
      step(n) { for (let i = 0; i < n; i++) update(1, 16.667); },
      ground(x) { player.x = x; player.y = GROUND_Y - player.h; player.vx = player.vy = 0; player.onGround = true; for (const k in keys) keys[k] = false; },
      ledge(side) { const t = B36.core.turrets().find(p => p.b36Turret === side); player.x = t.x + 40; player.y = t.y - player.h; player.vx = player.vy = 0; player.onGround = true; return t; },
      order() {                       // what is drawn when: idle barrel / player / held barrel / balloon
        const out = [], P = CanvasRenderingContext2D.prototype, o = P.drawImage, bar = B36.images && null;
        const dp = window.drawPlayer, db = B36.core.drawBarrel;   // 'player' = 小V finished drawing
        window.drawPlayer = function () { const r = dp.apply(this, arguments); out.push('player'); return r; };
        B36.core.drawBarrel = function (t) { out.push('barrel:' + t.b36Turret + (B36.core.S.turret && B36.core.S.turret.p === t ? ':held' : '')); return db.apply(this, arguments); };
        try { draw(); } finally { window.drawPlayer = dp; B36.core.drawBarrel = db; }
        return out;
      },
    };
  });
  t.after(() => context.close());
  const shot = async name => { if (evidence) { await mkdir(evidence, { recursive: true }); await page.screenshot({ path: evidence + '/ui-' + name + '.png' }); } };
  const label = () => page.evaluate(() => document.getElementById('btn-attack').textContent);

  await t.test('layering: idle guns before 小V; the gun he operates after him; balloons above all', async () => {
    const r = await page.evaluate(() => {
      const tl = T.ledge('right'); T.step(3); const idle = T.order();
      B36.core.grabTurret(tl); T.step(2); const held = T.order(); B36.core.releaseTurret(); T.ground(300);
      return { idle, held, z: boss36.debug().scene.frontTop };
    });
    assert.ok(r.idle.indexOf('barrel:right') < r.idle.indexOf('player') && r.idle.indexOf('barrel:left') < r.idle.indexOf('player'), r.idle.join(','));
    assert.equal(r.held.some(x => x.startsWith('barrel:right')), false, 'the operated gun is not drawn behind 小V (front layer draws it): ' + r.held.join(','));
    assert.ok(r.held.indexOf('barrel:left') < r.held.indexOf('player'));
    assert.deepEqual(r.z, [10, 20, 25, 30]);
    await page.evaluate(() => { T.ledge('right'); T.step(3); draw(); });
    await shot('beside-gun');
  });

  await t.test('phone action label: 擋/抓 → 火砲 next to a gun → 放手 while operating; back to 擋/抓', async () => {
    await page.evaluate(() => { T.ground(300); T.step(3); draw(); });
    assert.equal(await label(), '擋/抓');
    await page.evaluate(() => { T.ledge('left'); T.step(3); draw(); });
    assert.equal(await label(), '火砲');
    await page.evaluate(() => { B36.core.grabTurret(B36.core.turrets().find(p => p.b36Turret === 'left')); T.step(2); draw(); });
    assert.equal(await label(), '放手');
    await page.evaluate(() => { B36.core.releaseTurret(); T.ground(300); T.step(3); draw(); });
    assert.equal(await label(), '擋/抓');
  });

  await t.test('holding a balloon → 放手; jump on the gun lets go and jumps (real key / phone 跳); hanging pose head = idle head', async () => {
    await page.evaluate(() => { T.ground(300); const b = B36.core.spawnBalloon({ kind: 'blue', x: player.x + player.w / 2, y: player.y - 20 }); B36.core.grabBalloon(b); T.step(2); draw(); });
    assert.equal(await label(), '放手');
    await page.evaluate(() => { B36.core.releaseAll('qa'); B36.core.S.balloons.length = 0; T.ground(300); T.step(3); draw(); });
    assert.equal(await label(), '擋/抓');
    // keyboard Space on the gun
    await page.evaluate(() => { const t = T.ledge('left'); B36.core.grabTurret(t); T.step(2); window.__y0 = player.y; });
    await page.keyboard.down('Space'); await page.waitForTimeout(120); await page.keyboard.up('Space');
    const k = await page.evaluate(() => ({ turret: !!B36.core.S.turret, rising: player.vy < 0 || player.y < __y0 - 5, log: B36.core.S.log.jumpRelease }));
    assert.equal(k.turret, false); assert.equal(k.rising, true, JSON.stringify(k));
    await page.waitForFunction(() => player.onGround, undefined, { timeout: 5000 });
    // phone 跳 button (real touch) on the gun
    await page.evaluate(() => { const t = T.ledge('right'); B36.core.grabTurret(t); T.step(2); window.__y0 = player.y; });
    const jb = await page.locator('#btn-jump').boundingBox(), cdp = await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 3, x: jb.x + jb.width / 2, y: jb.y + jb.height / 2 }] });
    await page.waitForTimeout(120);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const m = await page.evaluate(() => ({ turret: !!B36.core.S.turret, rising: player.vy < 0 || player.y < __y0 - 5 }));
    assert.equal(m.turret, false); assert.equal(m.rising, true, JSON.stringify(m));
    await page.waitForFunction(() => player.onGround, undefined, { timeout: 5000 });
    // ↑ (keyboard aim) on the gun does not let go
    await page.evaluate(() => { const t = T.ledge('left'); B36.core.grabTurret(t); T.step(2); });
    await page.keyboard.down('ArrowUp'); await page.waitForTimeout(150); await page.keyboard.up('ArrowUp');
    assert.equal(await page.evaluate(() => !!B36.core.S.turret), true, '↑ only aims');
    await page.evaluate(() => { B36.core.releaseTurret(); T.ground(300); });
    // hanging pose: drawn scale × 1.16 (head hair-top → chin 144 src px × s ≈ idle 38.8 px)
    const h = await page.evaluate(() => {
      const b = B36.core.spawnBalloon({ kind: 'blue', x: player.x + player.w / 2, y: player.y - 20 }); B36.core.grabBalloon(b); T.step(2);
      const P = CanvasRenderingContext2D.prototype, o = P.drawImage; let w = null;
      P.drawImage = function (im, x, y, dw) { if (im === B36.images.core_floatPose) w = dw; return o.apply(this, arguments); };
      try { draw(); } finally { P.drawImage = o; }
      B36.core.releaseAll('qa'); B36.core.S.balloons.length = 0; T.ground(300);
      const s = w / 410; return { head: +(144 * s).toFixed(1), idleHead: +(317 * player.w * 2 * 1.28 / 1254).toFixed(1) };
    });
    assert.ok(Math.abs(h.head - h.idleHead) < 1, JSON.stringify(h));
  });

  await t.test('aim stick only on the gun; ◀▶ hidden there; any direction (360°) by touch; off the gun ◀▶ back', async () => {
    const off = await page.evaluate(() => ({ stick: boss36.debug().scene.stick.shown, left: getComputedStyle(document.getElementById('btn-left')).visibility }));
    assert.equal(off.stick, false); assert.equal(off.left, 'visible');
    await page.evaluate(() => { const t = T.ledge('left'); B36.core.grabTurret(t); T.step(2); });
    const on = await page.evaluate(() => ({ stick: boss36.debug().scene.stick.shown, left: getComputedStyle(document.getElementById('btn-left')).visibility }));
    assert.equal(on.stick, true); assert.equal(on.left, 'hidden');
    await shot('stick');
    // drag the knob in 8 directions with real touch events; the barrel follows each one
    const angles = await page.evaluate(async () => {
      const el = document.getElementById('b36-aim-stick'), r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const res = [];
      const touch = (type, x, y) => { const t = new Touch({ identifier: 7, target: el, clientX: x, clientY: y }); el.dispatchEvent(new TouchEvent(type, { touches: type === 'touchend' ? [] : [t], changedTouches: [t], bubbles: true, cancelable: true })); };
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4, x = cx + Math.cos(a) * 40, y = cy + Math.sin(a) * 40;
        touch('touchstart', cx, cy); touch('touchmove', x, y); T.step(1);
        const T0 = B36.core.S.turret, d = B36.core.aimDir(T0);
        res.push(Math.round(((d - a) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI) === 0 ? 'ok' : (d * 180 / Math.PI).toFixed(0) + ' vs ' + (a * 180 / Math.PI));
        touch('touchend', x, y);
      }
      const keep = B36.core.aimDir(B36.core.S.turret); T.step(10); const kept = B36.core.aimDir(B36.core.S.turret);
      return { res, kept: Math.abs(keep - kept) < 1e-9, moved: player.vx };
    });
    assert.deepEqual(angles.res, Array(8).fill('ok'), JSON.stringify(angles.res));
    assert.equal(angles.kept, true, 'letting go keeps the aim');
    await page.evaluate(() => { B36.core.releaseTurret(); T.ground(300); T.step(2); });
    const back = await page.evaluate(() => ({ stick: boss36.debug().scene.stick.shown, left: getComputedStyle(document.getElementById('btn-left')).visibility }));
    assert.equal(back.stick, false); assert.equal(back.left, 'visible');
    assert.deepEqual(errors, []);
  });
});
