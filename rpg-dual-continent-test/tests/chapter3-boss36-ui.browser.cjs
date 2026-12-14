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
    assert.deepEqual(r.z, [5, 6, 10, 20, 25, 30]);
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

  await t.test('umbrella stow: Tab and the phone switch button put it away / take it out; empty hands still grab', async () => {
    await page.evaluate(() => { B36.core.releaseAll('qa'); T.ground(300); T.step(3); });
    assert.equal(await page.evaluate(() => umbEquipped()), true);
    await page.keyboard.press('Tab');
    const a = await page.evaluate(() => { T.step(2); draw(); return { umb: umbEquipped(), stowed: boss36.debug().scene.stowed, label: document.getElementById('btn-attack').textContent }; });
    assert.deepEqual(a, { umb: false, stowed: true, label: '抓' });
    const hud = await page.evaluate(() => { const P = CanvasRenderingContext2D.prototype, of = P.fillText, txt = []; P.fillText = function (x) { txt.push(String(x)); return of.apply(this, arguments); }; try { draw(); } finally { P.fillText = of; } return txt; });
    assert.ok(hud.includes('空手'), 'HUD shows 空手');
    // empty hands: Z grabs a balloon, but blocking / sword swing do nothing
    const g = await page.evaluate(() => {
      T.step(30);                                                     // regrab cooldown from the earlier release
      const b = B36.core.spawnBalloon({ kind: 'blue', x: player.x + player.w / 2, y: player.y - 20 });
      keys['KeyZ'] = true; T.step(2); keys['KeyZ'] = false; T.step(2);
      const held = !!B36.core.S.hold; B36.core.releaseAll('qa'); B36.core.S.balloons.length = 0; T.ground(300);
      keys['KeyZ'] = true; T.step(3); const block = !!player.c2Block, swing = player.swordAnimTimer > 0 || player.attackActive > 0; keys['KeyZ'] = false; T.step(30);
      return { held, block, swing };
    });
    assert.deepEqual(g, { held: true, block: false, swing: false });
    await shot('stowed');
    // phone switch button (real touch) takes it out again
    const sb = await page.locator('#btn-switch-weapon').boundingBox(), cdp = await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 5, x: sb.x + sb.width / 2, y: sb.y + sb.height / 2 }] });
    await page.waitForTimeout(80);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const b = await page.evaluate(() => { T.step(2); draw(); return { umb: umbEquipped(), label: document.getElementById('btn-attack').textContent, cards: !!document.querySelector('#adventure-equipment-cards:not([hidden])') }; });
    assert.equal(b.umb, true); assert.equal(b.label, '擋/抓'); assert.equal(b.cards, false, 'no equipment cards in 3-6');
  });

  await t.test('Boss fire balls pop balloons: red explodes (hurts 小V, never the Boss); blue only pops; held balloon drops 小V; jet passes', async () => {
    const r = await page.evaluate(() => {
      const C = B36.combat.C, S = B36.core.S, out = {};
      const fire = (x, y) => { C.shots.push({ x, y, vx: -4, vy: 0, g: 0, r: 14, age: 0 }); };
      // red next to 小V → explosion hurts 小V; Boss HP unchanged, no awakening
      T.ground(300); player.hp = 3; player.invincible = 0; C.hp = B36_PARAMS.maxHp; C.firstDamage = false; C.invulnMs = 0;
      const h = B36.combat.hurtRect();
      const red = B36.core.spawnBalloon({ kind: 'red', x: player.x + player.w / 2 + 40, y: player.y + 10 }); red.vx = red.vy = 0;
      fire(red.x + 30, red.y); T.step(12);
      out.red = { hp: player.hp, boss: C.hp, state: boss36.debug().state, gone: !S.balloons.includes(red), result: C.hitLog.slice(-1)[0].result };
      player.invincible = 0; player.hp = 3; T.step(150);
      // red right in front of the Boss's hurt area → still no Boss damage
      const red2 = B36.core.spawnBalloon({ kind: 'red', x: h.x + h.w / 2, y: h.y + h.h * 0.5 }); fire(red2.x + 30, red2.y); T.step(12);
      out.red2 = { boss: C.hp, awakened: C.awakened, state: boss36.debug().state };
      // blue: pop only
      T.ground(300); player.hp = 3; player.invincible = 0;
      const blue = B36.core.spawnBalloon({ kind: 'blue', x: player.x + player.w / 2 + 40, y: player.y + 10 }); fire(blue.x + 30, blue.y); T.step(12);
      out.blue = { hp: player.hp, state: boss36.debug().state, gone: !S.balloons.includes(blue), pops: S.pops.length > 0 };
      // held balloon popped by fire: 小V lets go
      T.ground(300); const hb = B36.core.spawnBalloon({ kind: 'blue', x: player.x + player.w / 2, y: player.y - 20 }); B36.core.grabBalloon(hb); T.step(2);
      fire(hb.x + 30, hb.y); T.step(12); out.held = { holding: !!S.hold, gone: !S.balloons.includes(hb) };
      // water jet passes through a balloon
      T.ground(860); const wb = B36.core.spawnBalloon({ kind: 'red', x: 700, y: 300 }); wb.vx = wb.vy = 0;
      B36.combat.startAttack('water'); T.step(240); out.jet = { still: S.balloons.includes(wb) };
      B36.setState('idle'); C.shots.length = 0; C.jet = null; S.balloons.length = 0; T.ground(300); player.hp = 3;
      return out;
    });
    assert.equal(r.red.gone, true); assert.equal(r.red.hp < 3, true, 'hydrogen explosion hurts 小V'); assert.equal(r.red.boss, 8); assert.equal(r.red.result, 'boss-fire');
    assert.equal(r.red2.boss, 8, 'never hurts the Boss'); assert.equal(r.red2.awakened, false);
    assert.equal(r.blue.gone, true); assert.equal(r.blue.hp, 3, 'helium pop is harmless'); assert.notEqual(r.blue.state, 'stagger'); assert.equal(r.blue.pops, true);
    assert.deepEqual(r.held, { holding: false, gone: true });
    assert.equal(r.jet.still, true, 'the jet does not pop balloons');
  });

  await t.test('wet like 3-1～3-4: drop gauge over the head, drips; vent / glide dry ×4 with the wind-dry animation', async () => {
    await page.evaluate(() => B36.combat.prepareWetArt());
    const r = await page.evaluate(() => {
      const C = B36.combat.C; T.ground(300); B36.combat.wetPlayer(); T.step(10);
      const P = CanvasRenderingContext2D.prototype, o = P.drawImage, seen = new Set();
      P.drawImage = function (im) { const s = (im && im.src) || ''; seen.add(s); return o.apply(this, arguments); };
      const files = () => [...seen];
      try { draw(); } finally { P.drawImage = o; }
      const groundDrawn = seen.size;
      const w0 = C.wet; T.step(30); const groundRate = (w0 - C.wet) / 30;
      player.x = 450; player.y = GROUND_Y - player.h; T.step(40); const w1 = C.wet; T.step(30); const ventRate = (w1 - C.wet) / 30;
      draw(); return { groundRate, ventRate, dry: c34.dryingWindStart != null, wet: c34.wet === C.wet, drop: !!c34Art.image('10_wetness_drop'), groundDrawn };
    });
    assert.equal(r.groundRate, 1); assert.equal(r.ventRate, 4, 'the vent dries ×4 (3-4 windDryRate)'); assert.equal(r.dry, true, 'wind-dry animation running');
    assert.equal(r.wet, true); assert.equal(r.drop, true, 'drop gauge art loaded');
    await page.evaluate(() => draw()); await shot('wet-vent');
    await page.evaluate(() => { B36.combat.C.wet = 0; T.ground(300); T.step(2); });
  });

  await t.test('fight music = 2-4 橘子王 Boss BGM (own audio), chapter-3 stage BGM silent; drops at world sizes', async () => {
    await page.waitForFunction(() => boss36.debug().scene.bgm.playing, undefined, { timeout: 15000 });
    const r = await page.evaluate(() => {
      const b = B36.bgm.BGM.a;
      const c3 = (typeof chapter3Bgm !== 'undefined' && chapter3Bgm) ? chapter3Bgm.paused : true;
      const S = B36.core.S; S.drops.length = 0;
      S.drops.push({ kind: 'coin', x: 300, y: GROUND_Y - 18, vx: 0, vy: 0, state: 'grounded', life: 9999 }, { kind: 'balloon', x: 360, y: GROUND_Y - 26, vx: 0, vy: 0, state: 'grounded', life: 9999 }, { kind: 'bandage', x: 420, y: GROUND_Y - 26, vx: 0, vy: 0, state: 'grounded', life: 9999 });
      const P = CanvasRenderingContext2D.prototype, o = P.drawImage, seen = [];
      P.drawImage = function (im, x, y, w, h) { if (y < 300) return o.apply(this, arguments); /* HUD counters */ if (im === getAdventureItemIconImg('coin')) seen.push(['coin', Math.round(w)]); if (im === getAdventureItemIconImg('b260')) seen.push(['b260', Math.round(w)]); if (/item_bandage/.test(im && im.src || '')) seen.push(['bandage', Math.round(Math.max(w, h))]); return o.apply(this, arguments); };
      try { draw(); } finally { P.drawImage = o; }
      S.drops.length = 0;
      return { vol: b.volume, loop: b.loop, c3paused: c3, seen, coinW: Math.round(getAdventureItemIconImg('coin').naturalWidth * ADVENTURE_ITEM_ICON.coinIconScale), b260W: Math.round(getAdventureItemIconImg('b260').naturalWidth * ADVENTURE_ITEM_ICON.balloon260IconScale) };
    });
    assert.equal(r.vol, 0.42); assert.equal(r.loop, true); assert.equal(r.c3paused, true);
    assert.deepEqual(r.seen, [['coin', r.coinW], ['b260', r.b260W], ['bandage', 42]]);
    // (the browser's resource-timing list holds 250 entries — with more art loaded the BGM entry can scroll out — and the
    //  loader plays a blob URL, so check the source the 3-6 music module loads and that it is decoded and playing)
    const src = await page.evaluate(() => { const a = B36.bgm.BGM.a; return /orange_king_boss_bgm\.mp3$/.test(ORANGE_KING_BGM_PATH) && B36.bgm.BGM.status === 'ok' && !a.paused && a.readyState >= 2; });
    assert.equal(src, true, 'the 2-4 file is loaded and playing');
  });

  await t.test('aim stick only on the gun; ◀▶ hidden there; follows the touch inside the 130° fan (held on the limit outside); off the gun ◀▶ back', async () => {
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
        // HERO-TURRET V1.0: the stick direction is followed inside the 130° fan and held on the nearest limit outside it
        const T0 = B36.core.S.turret; B36.core.aimDir(T0);
        const want = B36.core.clampElev(B36.core.elevOf(T0.p, a));
        res.push(Math.abs(T0.elev - want) < 0.5 ? 'ok' : T0.elev.toFixed(1) + ' vs ' + want.toFixed(1));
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
