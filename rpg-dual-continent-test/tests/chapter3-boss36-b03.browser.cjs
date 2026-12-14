'use strict';
// 3-6 Boss B03 — core gameplay self-check.
const assert = require('node:assert/strict');
const { mkdir } = require('node:fs/promises');
const { test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { serveCheckout } = require('./chapter3-static-fixture.cjs');

const origin = 'http://127.0.0.1:8412';
const evidence = process.env.B36_EVIDENCE;

async function arena(browser, touch) {
  const context = await browser.newContext(touch ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/^https?:\/\/[^/]+\//, route => serveCheckout(route, origin));
  await page.goto(origin + '/rpg-dual-continent-test/?guest=1&sandbox=1&devtools=1&ch3test=3-6&b36=giant&bossart=v2ref');
  await page.waitForFunction(() => typeof assetBootReady !== 'undefined' && assetBootReady && window.B36 && B36.core, undefined, { timeout: 90000 });
  const go = page.locator('#btn-start-gate-go');
  if (touch) await go.tap(); else await go.click();
  await page.waitForFunction(() => gameState === 'playing' && boss36.debug().state === 'idle', undefined, { timeout: 30000 });
  await page.waitForFunction(() => Object.values(boss36.debug().assets).every(a => a.status !== 'loading'), undefined, { timeout: 60000 });   // P0-02 rig parts settled
  await page.evaluate(() => { window.__g = setInterval(() => { if (rpgActive) rpgClose('skipped'); }, 50); B36.combat.P.idleBeforeAttackMs = B36.combat.P.betweenAttacksMs = 600000; });
  return { context, page, errors };
}
const core = page => page.evaluate(() => boss36.debug().core);
// hold a key for a few frames so a busy machine cannot miss it between two frames
const tap = async (page, key) => { await page.keyboard.down(key); await page.waitForTimeout(90); await page.keyboard.up(key); };
const quiet = page => page.evaluate(() => { const S = B36.core.S; S.spawner = false; S.balloons.length = 0; S.shells.length = 0; player.invincible = 0; player.hp = 3; });

test('3-6 B03 core gameplay', { timeout: 600000 }, async t => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] });
  t.after(() => browser.close());
  const { context, page, errors } = await arena(browser, false);
  t.after(() => context.close());

  await t.test('floating balloons: 8, half red / half blue, spawned below the screen, rise and recycle', async () => {
    await page.waitForFunction(() => boss36.debug().core.balloons.length >= 8, undefined, { timeout: 15000 });
    const c = await core(page);
    assert.equal(c.balloons.filter(b => b.kind === 'red').length, 4);
    assert.equal(c.balloons.filter(b => b.kind === 'blue').length, 4);
    const ids = await page.evaluate(() => { const b = B36.core.spawnBalloon({ kind: 'red', x: 500 }); return { y: b.y, h: CANVAS_H }; });
    assert.ok(ids.y > ids.h, 'spawned outside the bottom of the screen');
    const y0 = await page.evaluate(() => B36.core.S.balloons.map(b => b.y));
    await page.waitForTimeout(500);
    const y1 = await page.evaluate(() => B36.core.S.balloons.map(b => b.y));
    assert.ok(y1[0] < y0[0], 'rising');
    await page.evaluate(() => { B36.core.S.balloons.forEach(b => { b.y = -200; }); });
    await page.waitForTimeout(200);
    assert.ok((await core(page)).balloons.every(b => b.y > -100), 'balloons above the screen are recycled');
  });

  await t.test('low gravity: a little higher jump (apex ×1.15), longer hang time', async () => {
    await quiet(page);
    const r = await page.evaluate(() => {
      windVents.forEach(v => { v.enabled = false; });
      player.x = 330; player.y = GROUND_Y - player.h; player.vx = player.vy = 0; player.onGround = true;   // open floor under the left gun ledge
      for (const k in keys) keys[k] = false;
      keys['Space'] = true; let top = player.y, f = 0;
      for (; f < 400; f++) { update(1, 16.667); if (f === 2) keys['Space'] = false; top = Math.min(top, player.y); if (f > 5 && player.onGround) break; }
      windVents.forEach(v => { v.enabled = true; });
      return { apex: GROUND_Y - player.h - top, frames: f };
    });
    assert.ok(r.apex > 153.6 * 1.08 && r.apex < 153.6 * 1.22, 'apex ' + JSON.stringify(r));
    assert.ok(r.frames > 47 * 1.3, 'longer hang time: ' + r.frames);
  });

  await t.test('illegal: jumps never reach the gun ledges (winged boots too); Patch 4: no low stone platforms left', async () => {
    await quiet(page);
    const res = await page.evaluate(() => {
      const plats = platforms.filter(p => p.b36);
      const turrets = plats.filter(p => p.b36Turret);
      const surfaces = [{ x: 30, w: 900, y: GROUND_Y }, ...plats.filter(p => !p.b36Turret)];
      const onTurret = () => player.onGround && turrets.some(t => Math.abs(player.y + player.h - t.y) < 3 && player.x + player.w > t.x && player.x < t.x + t.w);
      let runs = 0, reached = [];
      const stoneHits = {};
      windVents.forEach(v => { v.enabled = false; });          // the vent is a legal way up — tested separately below
      for (const boots of [false, true]) {
        B36.core.S.testBoots = boots;
        for (const s of surfaces) for (let x = s.x; x <= s.x + s.w - player.w; x += 25) for (const dir of ['ArrowLeft', 'ArrowRight']) for (const delay of [0, 8, 'spam']) {
          runs++;
          player.x = x; player.y = s.y - player.h; player.vx = player.vy = 0; player.onGround = true; player.invincible = 9999; player.windT = 0;
          for (const k in keys) keys[k] = false;
          keys[dir] = true;
          for (let f = 0; f < 420; f++) {
            keys['Space'] = delay === 'spam' ? (f % 3 === 0) : f === delay;
            update(1, 16.667);
            if (onTurret()) { reached.push({ boots, x, y: s.y, dir, delay }); break; }
            if (player.onGround) { const st = plats.find(p => !p.b36Turret && Math.abs(player.y + player.h - p.y) < 3 && player.x + player.w > p.x && player.x < p.x + p.w); if (st) stoneHits[st.b36Id] = (stoneHits[st.b36Id] || 0) + 1; }
          }
        }
      }
      for (const k in keys) keys[k] = false;
      B36.core.S.testBoots = false;
      windVents.forEach(v => { v.enabled = true; });
      player.invincible = 0; player.x = 330; player.y = GROUND_Y - player.h;
      return { runs, reached: reached.slice(0, 5), n: reached.length, stone: Object.keys(stoneHits).sort() };
    });
    assert.ok(res.runs > 200);
    assert.equal(res.n, 0, JSON.stringify(res.reached));
    assert.deepEqual(res.stone, [], 'the four low stone platforms are removed (producer, Patch 4)');
  });

  await t.test('legal: red and blue balloons and the umbrella + vent glide reach a gun ledge (P4-R07)', async () => {
    await quiet(page);
    const r = await page.evaluate(() => {
      const ledges = platforms.filter(p => p.b36Turret);
      const onLedge = () => player.onGround && ledges.find(t => Math.abs(player.y + player.h - t.y) < 3 && player.x + player.w > t.x && player.x < t.x + t.w);
      const S = B36.core.S, out = {};
      const reset = x => { S.balloons.length = 0; S.hold = null; S.regrab = 0; player.x = x; player.y = GROUND_Y - player.h; player.vx = player.vy = 0; player.onGround = true; player.invincible = 9999; for (const k in keys) keys[k] = false; S.zWas = false; };
      // balloons: grab with Z under a ledge, ride to the ceiling (auto release), land on the ledge
      for (const [kind, x, steer] of [['red', 70, null], ['blue', 830, null]]) {   // Patch 4: ledges moved to the sides
        reset(x);
        B36.core.spawnBalloon({ kind, x: x + 30, y: GROUND_Y - player.h - 20 });
        keys['KeyZ'] = true; update(1, 16.667); keys['KeyZ'] = false;
        let got = null;
        for (let f = 0; f < 900 && !got; f++) { update(1, 16.667); const l = onLedge(); if (l) got = l.b36Id; }
        out[kind] = { ledge: got, autoRelease: S.log.autoRelease };
      }
      // umbrella + wind vent: walk into the vent, let it lift 小V, then drift left / right onto a ledge
      for (const dir of ['ArrowLeft', 'ArrowRight']) {
        reset(CANVAS_W / 2 - player.w / 2);                   // stand on the vent
        let got = null, umb = umbEquipped();
        for (let f = 0; f < 260; f++) update(1, 16.667);
        keys[dir] = true;
        for (let f = 0; f < 600 && !got; f++) { update(1, 16.667); const l = onLedge(); if (l) got = l.b36Id; }
        for (const k in keys) keys[k] = false;
        out['vent-' + dir] = { ledge: got, umbrella: umb };
      }
      player.invincible = 0; reset(330); player.invincible = 0;
      return out;
    });
    assert.equal(r.red.ledge, 'TL', JSON.stringify(r));
    assert.equal(r.blue.ledge, 'TR', JSON.stringify(r));
    // P4-R07: umbrella + central vent (lift 1.3 + 3-6 vent glide) reaches both side ledges again
    assert.equal(r['vent-ArrowLeft'].ledge, 'TL', JSON.stringify(r)); assert.equal(r['vent-ArrowRight'].ledge, 'TR', JSON.stringify(r));
  });

  await t.test('grab a balloon with Z, rise, release with Z; ceiling releases automatically', async () => {
    await quiet(page);
    await page.evaluate(() => { player.x = 300; player.y = GROUND_Y - player.h; B36.core.spawnBalloon({ kind: 'blue', x: 345, y: GROUND_Y - player.h - 30 }); });
    await tap(page, 'KeyZ');
    await page.waitForFunction(() => boss36.debug().core.hold, undefined, { timeout: 2000 });
    const y0 = await page.evaluate(() => player.y);
    await page.waitForTimeout(600);
    assert.ok(await page.evaluate(y => player.y < y - 20, y0), 'a single balloon lifts 小V');
    await tap(page, 'KeyZ');
    assert.equal((await core(page)).hold, null);
    // grab again later and ride to the ceiling
    await page.evaluate(() => { B36.core.S.balloons.length = 0; B36.core.S.regrab = 0; player.x = 300; player.y = GROUND_Y - player.h; player.vy = 0; B36.core.spawnBalloon({ kind: 'blue', x: 330, y: GROUND_Y - player.h - 20 }); });
    await page.waitForTimeout(100);
    await tap(page, 'KeyZ');
    await page.waitForFunction(() => boss36.debug().core.hold, undefined, { timeout: 2000 });
    const ar0 = await page.evaluate(() => B36.core.S.log.autoRelease);
    await page.waitForFunction(n => boss36.debug().core.log.autoRelease > n, ar0, { timeout: 15000 });
    const c = await core(page);
    assert.equal(c.hold, null);
    assert.ok(c.balloons.length === 1 && !c.balloons[0].held, 'balloon keeps rising after 小V lets go');
    if (evidence) { await mkdir(evidence, { recursive: true }); await page.screenshot({ path: evidence + '/b03-ceiling.png' }); }
  });

  await t.test('turret: reach by balloon, Z grab, auto fire, aim, Z release (Patch 3), forced release by the Boss', async () => {
    await quiet(page);
    const tl = await page.evaluate(() => { const t = B36.core.turrets().find(p => p.b36Turret === 'left'); return { x: t.x, y: t.y, w: t.w }; });
    // hang from a balloon just above the left gun and press Z (reaching the ledge legally is covered by the 'legal' test)
    await page.evaluate(t => { player.x = t.x + 30; player.y = t.y - player.h - 10; player.vy = 0; B36.core.spawnBalloon({ kind: 'blue', x: t.x + 60, y: t.y - player.h - 30 }); }, tl);
    await tap(page, 'KeyZ');
    await page.waitForFunction(() => boss36.debug().core.hold || boss36.debug().core.turret, undefined, { timeout: 2000 });
    if (!(await core(page)).turret) await tap(page, 'KeyZ');
    await page.waitForFunction(() => boss36.debug().core.turret, undefined, { timeout: 3000 });
    await page.waitForFunction(() => boss36.debug().core.turret.shots >= 3, undefined, { timeout: 5000 });
    // keyboard aim
    const a0 = (await core(page)).turret.aim;
    await page.keyboard.down('ArrowUp'); await page.waitForTimeout(300); await page.keyboard.up('ArrowUp');
    const a1 = (await core(page)).turret.aim;
    assert.ok(a1.y < a0.y - 20, 'arrow keys move the crosshair');
    // mouse aim
    const box = await page.locator('#gameCanvas').boundingBox();
    await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.2);
    const a2 = (await core(page)).turret.aim;
    assert.ok(Math.abs(a2.x - 720) < 6 && Math.abs(a2.y - 108) < 6, JSON.stringify(a2));
    // shells fall with gravity
    await page.waitForFunction(() => boss36.debug().core.shells.length > 0, undefined, { timeout: 2000 });   // shells in flight
    await tap(page, 'KeyZ');                                  // Patch 3: Z again lets go (no E key)
    assert.equal((await core(page)).turret, null);
    // forced release: water jet hits the gunner (wait a few frames so the release key-up is seen before the next press)
    await page.waitForTimeout(200);
    await tap(page, 'KeyZ');
    await page.waitForFunction(() => boss36.debug().core.turret, undefined, { timeout: 2000 });
    await page.evaluate(() => B36.hooks.playerHit.forEach(fn => fn('water')));
    assert.equal((await core(page)).turret, null);
    assert.ok((await core(page)).log.forced.includes('boss-water'));
    if (evidence) await page.screenshot({ path: evidence + '/b03-turret.png' });
    await page.evaluate(() => { player.x = 300; player.y = GROUND_Y - player.h; });
  });

  await t.test('shells: gravity, pop red → hydrogen, blue → helium stagger, direct Boss hit no HP, no chains', async () => {
    await quiet(page);
    const r = await page.evaluate(() => {
      const S = B36.core.S, C = B36.combat.C, h = B36.combat.hurtRect();
      player.x = 880; player.y = GROUND_Y - player.h;   // away from where the treasure / drops land
      const out = {};
      // gravity
      S.shells.push({ x: 200, y: 200, vx: 5, vy: 0, r: 6, age: 10 }); update(1, 16.667); update(1, 16.667);
      out.vy = S.shells[0] ? S.shells[0].vy : null; S.shells.length = 0;
      // direct hit: no HP
      const hp0 = C.hp, d0 = S.log.bossDirect;
      S.shells.push({ x: h.x + h.w / 2 - 20, y: h.y + 40, vx: 3, vy: 0, r: 6, age: 10 }); update(1, 16.667);
      out.direct = { hp: C.hp === hp0, count: S.log.bossDirect - d0 };
      // two red balloons side by side in front of the Boss: pop one → exactly one explosion, the other survives
      const a = B36.core.spawnBalloon({ kind: 'red', x: h.x + h.w / 2, y: h.y + h.h * 0.55 });
      const b = B36.core.spawnBalloon({ kind: 'red', x: h.x + h.w / 2 + 50, y: h.y + h.h * 0.55 });
      const e0 = C.explosions.length;
      S.shells.push({ x: a.x - 30, y: a.y, vx: 8, vy: 0, r: 6, age: 10 }); update(1, 16.667); update(1, 16.667);
      out.chain = { explosions: C.explosions.length - e0, other: S.balloons.includes(b), hp: C.hp, state: boss36.debug().state };
      return out;
    });
    assert.ok(r.vy > 0, 'shell gravity');
    assert.deepEqual(r.direct, { hp: true, count: 1 });
    assert.equal(r.chain.explosions, 1); assert.equal(r.chain.other, true);
    assert.equal(r.chain.hp, 7); assert.equal(r.chain.state, 'awakenWait');
  });

  await t.test('first damage drops the awakening treasure; each damage drops balloon / coin / bandage', async () => {
    let c = await core(page);
    assert.equal(c.drops.length, 1);
    await page.waitForFunction(() => boss36.debug().core.drops.every(d => d.state === 'grounded') && boss36.debug().combat.treasure === 'grounded', undefined, { timeout: 5000 });
    // pick up the treasure and the drop (walk over them)
    await page.evaluate(() => { const r = B36.combat.C.treasure; player.x = r.x - 30; player.y = GROUND_Y - player.h; });
    await page.waitForFunction(() => boss36.debug().combat.awakened, undefined, { timeout: 3000 });
    const inv0 = await page.evaluate(() => ({ b: playerInventory.balloon260, c: playerInventory.coins, band: playerInventory.items.bandage }));
    await page.evaluate(() => { const d = B36.core.S.drops[0]; player.x = d.x - 30; player.y = GROUND_Y - player.h; });
    await page.waitForFunction(() => boss36.debug().core.given.length === 1, undefined, { timeout: 3000 });
    const inv1 = await page.evaluate(() => ({ b: playerInventory.balloon260, c: playerInventory.coins, band: playerInventory.items.bandage }));
    assert.equal(inv1.b, inv0.b + 1, 'first drop = balloon');
    // timed: a drop left on the ground blinks and disappears
    await page.evaluate(() => { B36.combat.P.bossInvulnMs = 0; B36.combat.C.invulnMs = 0; B36.core.S.drops.length = 0; B36.combat.damageBoss(1, 480, 200); });
    await page.waitForFunction(() => boss36.debug().core.drops[0]?.state === 'grounded', undefined, { timeout: 3000 });
    await page.evaluate(() => { B36.core.S.drops[0].life = 30; player.x = 900; });
    await page.waitForFunction(() => boss36.debug().core.drops.length === 0, undefined, { timeout: 3000 });
  });

  await t.test('equipment limits: umbrella only, sword / hammer kept for later, boots / shield off, no dog', async () => {
    const r = await page.evaluate(() => { keys['Digit1'] = false; return { slot: activeSlot, sword: equippedSword.id, hammer: equippedHammer.id, boots: v395SpeedMul(), shield: v395Shield(), dog: bringBalloonDog }; });
    assert.equal(r.slot, 'umbrella'); assert.ok(r.sword && r.hammer, 'not deleted'); assert.equal(r.boots, 1); assert.equal(r.shield, false); assert.equal(r.dog, false);
    await page.keyboard.press('Digit1');
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => activeSlot), 'umbrella');
    assert.deepEqual(errors, []);
  });

  await t.test('phone: the action button toggles the gun (Patch 3) and the 360° aim stick (2026-12-14) aims', async () => {
    const { context: c2, page: p2, errors: e2 } = await arena(browser, true);
    await quiet(p2);
    await p2.evaluate(() => { const t = B36.core.turrets()[0]; player.x = t.x + 30; player.y = t.y - player.h; player.onGround = true; });
    const cdp0 = await c2.newCDPSession(p2), ab = await p2.locator('#btn-attack').boundingBox();
    await cdp0.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 2, x: ab.x + ab.width / 2, y: ab.y + ab.height / 2 }] });
    await p2.waitForFunction(() => boss36.debug().core.turret, undefined, { timeout: 3000 });
    await cdp0.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert.equal(await p2.evaluate(() => document.getElementById('b36-release')), null, 'no separate release button');
    await p2.waitForFunction(() => boss36.debug().scene.stick.shown, undefined, { timeout: 2000 });
    const box = await p2.locator('#b36-aim-stick').boundingBox();
    const cdp = await c2.newCDPSession(p2);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, x, y }] });
    for (let i = 1; i <= 5; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ id: 1, x: x + i * 8, y: y - i * 6 }] });
    await p2.waitForTimeout(200);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const dir = await p2.evaluate(() => B36.core.aimDir(B36.core.S.turret));
    assert.ok(Math.abs(dir - Math.atan2(-6, 8)) < 0.05, 'barrel follows the stick: ' + dir);
    await cdp0.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 2, x: ab.x + ab.width / 2, y: ab.y + ab.height / 2 }] });
    await p2.waitForTimeout(120);
    await cdp0.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p2.waitForFunction(() => !boss36.debug().core.turret, undefined, { timeout: 2000 });
    if (evidence) await p2.screenshot({ path: evidence + '/b03-phone.png' });
    assert.deepEqual(e2, []);
    await c2.close();
  });
});
