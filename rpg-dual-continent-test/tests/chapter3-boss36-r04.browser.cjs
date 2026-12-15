// 3-6 Patch 4 add-on fixes:
//   P4-R04 central vent uses the formal 3-1～3-4 vent / flow art (no prototype arrows); art follows the lift box
//   P4-R07 umbrella + central vent reaches BOTH gun ledges with real key presses; jumps / boots still cannot
//   P4-R08 free balloons drawn above gun bases / barrels / ledges / Boss / 小V; explosions above balloons; HUD on top
const assert = require('node:assert/strict');
const { mkdir } = require('node:fs/promises');
const { test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { serveCheckout } = require('./chapter3-static-fixture.cjs');

const origin = 'http://127.0.0.1:8412';
const evidence = process.env.B36_EVIDENCE;

test('3-6 Patch 4 R04 / R07 / R08', { timeout: 600000 }, async t => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] });
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/^https?:\/\/[^/]+\//, route => serveCheckout(route, origin));
  await page.goto(origin + '/rpg-dual-continent-test/?guest=1&sandbox=1&devtools=1&ch3test=3-6&b36=giant');
  await page.waitForFunction(() => typeof assetBootReady !== 'undefined' && assetBootReady && window.B36 && B36.intro, undefined, { timeout: 90000 });
  await page.locator('#btn-start-gate-go').click();
  await page.waitForFunction(() => gameState === 'playing' && boss36.debug().state === 'idle', undefined, { timeout: 30000 });
  await page.waitForFunction(() => boss36.debug().scene.ventArt.vent && boss36.debug().scene.ventArt.flow, undefined, { timeout: 60000 });
  await page.evaluate(() => {
    if (rpgActive) rpgClose('skipped');
    B36_PARAMS.idleBeforeAttackMs = B36_PARAMS.betweenAttacksMs = 600000; B36.core.S.spawner = false; B36.core.S.balloons.length = 0;
    B36.setState('idle'); player.invincible = 99999;
  });
  t.after(() => context.close());
  const shot = async name => { if (evidence) { await mkdir(evidence, { recursive: true }); await page.screenshot({ path: evidence + '/r04-' + name + '.png' }); } };

  await t.test('R04: formal vent art drawn from the lift box; no prototype grille / arrows; vent physics box unchanged', async () => {
    const r = await page.evaluate(() => {
      const d0 = boss36.debug().scene.ventArt; draw(); const d1 = boss36.debug().scene.ventArt;
      const v = windVents[0], g = c3VentGeom(v);
      return { formal: d1.formalDraws - d0.formalDraws, fallback: d1.fallbackDraws - d0.fallbackDraws, v: { x: v.x, w: v.w, y: v.y, h: v.h, maxUp: v.maxUp },
        poolCx: g.poolCx, baseBottom: g.baseBottom };
    });
    assert.equal(r.formal, 1); assert.equal(r.fallback, 0);
    assert.deepEqual(r.v, { x: 440, w: 80, y: 460, h: 490, maxUp: 2.5 }, 'position / width / height / max rise speed unchanged');
    assert.equal(r.poolCx, 480, 'pool centred on the lift box');
    await shot('vent');
  });

  await t.test('R07: real keys — walk into the vent with the umbrella, rise, glide left onto TL and right onto TR', async () => {
    const results = {};
    for (const [dir, ledge] of [['ArrowLeft', 'TL'], ['ArrowRight', 'TR']]) {
      await page.evaluate(() => { player.x = 330; player.y = GROUND_Y - player.h; player.vx = player.vy = 0; player.onGround = true; for (const k in keys) keys[k] = false; });
      await page.waitForTimeout(200);
      assert.equal(await page.evaluate(() => umbEquipped()), true, 'umbrella in hand');
      // walk right into the vent (normal input), stop in the column
      await page.keyboard.down('ArrowRight');
      await page.waitForFunction(() => player.x + player.w / 2 >= 476, undefined, { timeout: 4000 });
      await page.keyboard.up('ArrowRight');
      await page.waitForFunction(() => !player.onGround && player.y + player.h < 175, undefined, { timeout: 8000 });
      await page.waitForTimeout(600);
      if (dir === 'ArrowLeft') await shot('hover');
      await page.keyboard.down(dir);
      const got = await page.waitForFunction(() => {
        if (!player.onGround) return false;
        const t = platforms.find(p => p.b36Turret && Math.abs(player.y + player.h - p.y) < 3 && player.x + player.w > p.x && player.x < p.x + p.w);
        return t ? t.b36Id : 'floor';
      }, undefined, { timeout: 8000 }).then(h => h.jsonValue());
      await page.keyboard.up(dir);
      results[dir] = { got, x: await page.evaluate(() => Math.round(player.x)) };
      assert.equal(got, ledge, JSON.stringify(results));
      if (dir === 'ArrowLeft') await shot('landed-TL');
    }
    t.diagnostic('vent glide: ' + JSON.stringify(results));
  });

  await t.test('R07: jumps and winged boots alone still never reach a ledge; the glide cap is 3-6 vent-only', async () => {
    const r = await page.evaluate(() => {
      const turrets = platforms.filter(p => p.b36Turret);
      const onTurret = () => player.onGround && turrets.some(t => Math.abs(player.y + player.h - t.y) < 3 && player.x + player.w > t.x && player.x < t.x + t.w);
      let reached = 0, runs = 0, capSeen = 0;
      for (const boots of [false, true]) {
        B36.core.S.testBoots = boots;
        for (let x = 30; x <= 870; x += 30) for (const dir of ['ArrowLeft', 'ArrowRight']) for (const delay of [0, 8, 'spam']) {
          if (x + player.w > 430 && x < 530) continue;           // the vent column itself is the legal route
          runs++;
          player.x = x; player.y = GROUND_Y - player.h; player.vx = player.vy = 0; player.onGround = true; player.windT = 0;
          for (const k in keys) keys[k] = false; keys[dir] = true;
          for (let f = 0; f < 300; f++) {
            keys['Space'] = delay === 'spam' ? (f % 3 === 0) : f === delay;
            update(1, 16.667);
            if (boss36.debug().scene.ventGlide.on && !player.windInfo) capSeen++;
            if (onTurret()) { reached++; break; }
          }
        }
      }
      for (const k in keys) keys[k] = false; B36.core.S.testBoots = false;
      player.x = 330; player.y = GROUND_Y - player.h;
      return { reached, runs, umbrellaRule: UMBRELLA_TUNING.fallMaxVy };
    });
    assert.ok(r.runs > 250); assert.equal(r.reached, 0, JSON.stringify(r));
    assert.equal(r.umbrellaRule, 2.6, 'shared umbrella fall rule untouched');
  });

  await t.test('R08: balloons over gun base / barrel / 小V; explosions over balloons; HUD on top', async () => {
    const r = await page.evaluate(() => {
      const S = B36.core.S, tl = platforms.find(p => p.b36Id === 'TL');
      S.balloons.length = 0;
      const b = B36.core.spawnBalloon({ kind: 'red', x: tl.x + 95, y: tl.y - 40 });
      player.x = 300; player.y = GROUND_Y - player.h;
      const order = [];
      const wrap = (obj, name, label) => { const o = obj[name]; obj[name] = function () { order.push(label); return o.apply(this, arguments); }; return () => { obj[name] = o; }; };
      const un = [wrap(window, 'drawPlayer', 'player'), wrap(window, 'drawChapter3PlatformArt', 'platform')];
      const front = B36.hooks.front.slice(), top = B36.hooks.frontTop.slice();
      B36.hooks.front.unshift(() => order.push('front-start')); B36.hooks.frontTop.unshift(() => order.push('balloons-next'));
      draw();
      B36.hooks.front.splice(0, B36.hooks.front.length, ...front); B36.hooks.frontTop.splice(0, B36.hooks.frontTop.length, ...top);
      un.forEach(f => f());
      // pixel: the balloon body colour wins over the gun base at the balloon centre
      const c = document.getElementById('gameCanvas').getContext('2d').getImageData(Math.round(tl.x + 95), Math.round(tl.y - 40), 1, 1).data;
      return { order: order.filter((v, i, a) => a.indexOf(v) === i), z: boss36.debug().scene.frontTop, px: [c[0], c[1], c[2]] };
    });
    assert.deepEqual(r.z, [5, 6, 10, 20, 25, 30], 'entrance ceiling dust < steal icons < balloons < explosions < damage numbers < aim reticle');
    assert.ok(r.order.indexOf('balloons-next') > r.order.indexOf('front-start') && r.order.indexOf('front-start') > r.order.indexOf('player') && r.order.indexOf('player') > r.order.indexOf('platform'), r.order.join(','));
    assert.ok(r.px[0] > 150 && r.px[1] < 90 && r.px[2] < 90, 'red balloon visible over the gun base: ' + r.px);
    await shot('balloon-over-gun');
    await page.evaluate(() => { B36.core.S.balloons.length = 0; });
    assert.deepEqual(errors, []);
  });
});
