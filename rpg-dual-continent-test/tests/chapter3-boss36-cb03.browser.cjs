'use strict';
// 3-6 Combat Balance Patch 3 — counter-gun usability (360° aim, no blocking, rotating muzzle), Z toggles the gun,
// rhythm parameters, sweep dodge room, water reaction time, approved sounds / A48 effect, and a full real-input
// counter run on desktop and phone.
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
  await page.goto(origin + '/rpg-dual-continent-test/?guest=1&sandbox=1&devtools=1&ch3test=3-6&b36=giant');
  await page.waitForFunction(() => typeof assetBootReady !== 'undefined' && assetBootReady && window.B36 && B36.intro, undefined, { timeout: 90000 });
  const go = page.locator('#btn-start-gate-go');
  if (touch) await go.tap(); else await go.click();
  await page.waitForFunction(() => gameState === 'playing' && boss36.debug().state === 'idle', undefined, { timeout: 30000 });
  await page.waitForFunction(() => Object.values(boss36.debug().assets).every(a => a.status !== 'loading'), undefined, { timeout: 60000 });   // P0-02 rig parts settled
  await page.evaluate(() => {
    if (rpgActive) rpgClose('skipped');
    B36.setState('idle'); B36.combat.C.patternIdx = 0;
  });
  return { context, page, errors };
}
const tap = async (page, key, ms = 90) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); };

test('3-6 Combat Balance Patch 3', { timeout: 900000 }, async t => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] });
  t.after(() => browser.close());
  const { context, page, errors } = await arena(browser, false);
  t.after(() => context.close());
  await page.evaluate(() => {
    B36_PARAMS.idleBeforeAttackMs = B36_PARAMS.betweenAttacksMs = 600000; B36.core.S.spawner = false; B36.core.S.balloons.length = 0;
    window.T = {
      step(n) { for (let i = 0; i < n; i++) update(1, 16.667); },
      onLedge(side) { const t = B36.core.turrets().find(q => q.b36Turret === side); player.x = t.x + 30; player.y = t.y - player.h; player.vx = player.vy = 0; player.onGround = true; return t; },
      ground(x) { player.x = x; player.y = GROUND_Y - player.h; player.vx = player.vy = 0; player.onGround = true; for (const k in keys) keys[k] = false; },
      calm() { B36.combat.C.shots.length = 0; B36.combat.C.jet = null; B36.combat.C.gunSince = null; B36.core.releaseTurret(); B36.core.S.shells.length = 0; B36.setState('idle'); },
    };
  });

  await t.test('both guns shoot across their whole 130° fan (HERO-TURRET V1.0, was 360°): shells start outside the platforms, are not blocked, pop balloons', async () => {
    const r = await page.evaluate(() => {
      const S = B36.core.S, out = {};
      player.invincible = 99999;
      for (const side of ['left', 'right']) {
        T.calm(); const t = T.onLedge(side); B36.core.grabTurret(t);
        const pv = B36.core.turretPivot(t), res = [];
        for (const deg of [-60, -30, 0, 30, 60]) {                          // elevation, + up, toward the arena centre
          const a = B36.core.dirOf(t, deg);
          // a red balloon 170 px away in that direction (above the floor), aim at it, let the gun fire
          // (Patch 4: the guns stand near the screen edges — keep the target balloon on screen)
          const bx = Math.max(24, Math.min(CANVAS_W - 24, pv.x + Math.cos(a) * 170)), by = Math.max(24, Math.min(GROUND_Y - 40, pv.y + Math.sin(a) * 170));
          S.balloons.length = 0; S.shells.length = 0;
          const b = B36.core.spawnBalloon({ kind: 'blue', x: bx, y: by }); b.rise = 0;
          const pops0 = S.log.pops.length;
          S.turret.aim = { x: bx, y: by }; S.turret.fireAt = frameCount;
          const firstShell = [];
          { const push = S.shells.push; S.shells.push = function (x) { firstShell.push({ ...x }); return push.apply(this, arguments); }; T.step(1); delete S.shells.push; }
          const sh = firstShell[0];
          const inside = platforms.some(q => sh.x > q.x && sh.x < q.x + q.w && sh.y > q.y && sh.y < q.y + 22);
          let popped = false;
          for (let i = 0; i < 60 && !popped; i++) { b.y = by; b.x = bx; T.step(1); popped = S.log.pops.length > pops0; if (B36.boss.state === 'stagger') B36.setState('idle'); }
          res.push({ deg, start: [Math.round(sh.x), Math.round(sh.y)], inside, popped });
          S.turret.fireAt = frameCount + 9999;
        }
        out[side] = res;
        B36.core.releaseTurret();
      }
      // a shell fired straight through the background Boss keeps flying (direct hit: no HP, not absorbed)
      T.calm(); const t = T.onLedge('left'); B36.core.grabTurret(t);
      const h = B36.combat.hurtRect(), hp = B36.combat.C.hp;
      S.turret.aim = { x: h.x + h.w * 0.7, y: h.y + h.h * 0.5 }; S.turret.fireAt = frameCount; T.step(1);
      const sh = S.shells[0]; S.turret.fireAt = frameCount + 9999;
      T.step(25);
      out.boss = { alive: S.shells.includes(sh), x: Math.round(sh.x), hp: B36.combat.C.hp === hp, direct: S.log.bossDirect };
      B36.core.releaseTurret(); S.balloons.length = 0; T.calm();
      return out;
    });
    for (const side of ['left', 'right']) for (const d of r[side]) {
      assert.equal(d.inside, false, side + ' ' + d.deg + '° shell starts inside a platform ' + d.start);
      assert.ok(d.popped, side + ' ' + d.deg + '° did not pop the balloon');
    }
    assert.ok(r.boss.alive && r.boss.hp && r.boss.direct >= 1, JSON.stringify(r.boss));
  });

  await t.test('Z toggles the gun (press = grab, press again = let go; holding never repeats); no E key, no extra phone button', async () => {
    await page.evaluate(() => { T.calm(); T.onLedge('left'); });
    await page.waitForTimeout(100);
    await tap(page, 'KeyZ');
    assert.ok(await page.evaluate(() => !!B36.core.S.turret), 'Z grabs');
    await page.keyboard.down('KeyZ'); await page.waitForTimeout(800); await page.keyboard.up('KeyZ');   // held for 0.8 s
    const held = await page.evaluate(() => ({ turret: !!B36.core.S.turret, rel: B36.core.S.log.zRelease || 0 }));
    assert.equal(held.turret, false, 'second press lets go');
    await tap(page, 'KeyE');
    assert.equal(await page.evaluate(() => !!B36.core.S.turret), false, 'E does nothing');
    await tap(page, 'KeyZ');
    assert.ok(await page.evaluate(() => !!B36.core.S.turret), 'grab again');
    // forced release rules kept
    await page.evaluate(() => B36.hooks.playerHit.forEach(fn => fn('water')));
    assert.equal(await page.evaluate(() => !!B36.core.S.turret), false, 'water forces release');
    assert.equal(await page.evaluate(() => document.getElementById('b36-release')), null, 'no separate release button');
    assert.match(await page.evaluate(() => { const l = []; B36.hooks.status.forEach(fn => fn(l)); return l.join(' '); }), /^(?!.*E 放手)/);
  });

  await t.test('rhythm parameters (Patch 3) and nothing fills the counter window', async () => {
    const r = await page.evaluate(() => {
      const P = B36_PARAMS;
      const params = { fireLock: P.fire.chargeMs, waterLock: P.water.lockMs, fireRec: P.fire.recoverMs, waterRec: P.water.recoverMs, grace: P.gunWarn.arrivalGraceMs, extra: P.gunWarn.warnExtraMs, jet: P.water.jetMs, stagger: P.staggerMs, resist: P.staggerResistMs };
      T.calm(); T.ground(200); player.invincible = 99999;
      P.idleBeforeAttackMs = 1100; P.betweenAttacksMs = 400; B36.combat.C.patternIdx = 0;
      const seen = []; let last = '', recAt = -1, attackInRecover = 0, both = 0;
      for (let f = 0; f < 60 * 75; f++) {
        T.step(1); const s = boss36.debug().state;
        if (B36.combat.C.jet && ['fireAim', 'fireCharge', 'fireShoot'].includes(s)) both++;
        if (s !== last) {
          if (last === 'recover') seen.push({ rec: Math.round((f - recAt) * 16.667) });
          if (s === 'recover') recAt = f;
          if (['fireAim', 'waterAim'].includes(s) && last === 'recover') attackInRecover++;
          if (['fireAim', 'waterAim'].includes(s)) seen.push({ attack: B36.combat.C.current, at: Math.round(f * 16.667) });
          last = s;
        }
      }
      P.idleBeforeAttackMs = P.betweenAttacksMs = 600000; T.calm();
      return { params, seen, attackInRecover, both };
    });
    assert.deepEqual(r.params, { fireLock: 2000, waterLock: 2000, fireRec: 6000, waterRec: 6000, grace: 4000, extra: 1500, jet: 500, stagger: 1500, resist: 3000 });
    const recs = r.seen.filter(x => x.rec).map(x => x.rec);
    assert.ok(recs.length >= 4 && recs.every(x => x >= 5980), 'counter windows ' + recs.join(','));
    assert.equal(r.attackInRecover, 0); assert.equal(r.both, 0);
    assert.deepEqual(r.seen.filter(x => x.attack).slice(0, 4).map(x => x.attack), ['fire', 'water', 'fireSweep', 'water']);
  });

  await t.test('3-shot sweep leaves a walkable gap from every floor / platform position; lines = trajectories', async () => {
    const r = await page.evaluate(() => {
      const C = B36.combat.C, out = [];
      const spots = [];
      const vent = windVents[0];   // standing inside the central vent lifts 小V, so it is not a standing spot
      for (let x = 60; x <= 880; x += 60) if (x + player.w < vent.x || x > vent.x + vent.w) spots.push({ x, y: GROUND_Y });
      for (const p of platforms.filter(q => !q.b36Turret)) spots.push({ x: p.x + p.w / 2 - player.w / 2, y: p.y });
      for (const s of spots) {
        T.calm(); player.invincible = 99999;
        // simulate: lock on 小V here, then find the nearest floor x (walkable during the 2 s lock) that no ball touches
        player.x = s.x; player.y = s.y - player.h; player.vx = player.vy = 0; player.onGround = true;
        B36.actions.b02sweep();
        T.step(Math.round(B36_PARAMS.fire.trackMs / 16.667) + 2);
        const tele = B36.combat.telegraph(); const m = tele.muzzle;
        const hits = x => tele.angles.some(a => {
          // straight balls (gravity 0): distance from the 小V box to the line
          const box = { x: x + 6, y: s.y - player.h + 6, w: player.w - 12, h: player.h - 6 };
          for (let d = 0; d < 1400; d += 6) { const px = m.x + Math.cos(a) * d, py = m.y + Math.sin(a) * d;
            const nx = Math.max(box.x, Math.min(px, box.x + box.w)), ny = Math.max(box.y, Math.min(py, box.y + box.h));
            if ((px - nx) ** 2 + (py - ny) ** 2 <= (B36_PARAMS.fire.radius) ** 2) return true; }
          return false;
        });
        // dodge options at a reachable x: stay on this surface, drop to the floor (from a platform), or jump
        // (box lifted 140 px, below the 176 px jump apex) as the ball passes
        const hitsAt = (x, y) => { const save = s.y; s.y = y; const h = hits(x); s.y = save; return h; };
        let best = null, how = null;
        for (let dx = 0; dx <= 400 && best === null; dx += 4) for (const sg of [1, -1]) {
          const x = s.x + sg * dx; if (x < 0 || x > CANVAS_W - player.w) continue;
          if (!hitsAt(x, s.y)) { best = dx; how = 'walk'; break; }
          if (s.y !== GROUND_Y && !hitsAt(x, GROUND_Y)) { best = dx; how = 'drop'; break; }
          if (!hitsAt(x, s.y - 140)) { best = dx; how = 'jump'; break; }
        }
        out.push({ x: s.x, y: s.y, safeShift: best, how, spreadDeg: +((tele.angles[2] - tele.angles[0]) * 180 / Math.PI).toFixed(1) });
        T.calm();
      }
      // how far 小V walks in 1.2 s (the 2 s lock minus 0.8 s to react)
      T.calm(); T.ground(100); keys['ArrowRight'] = true; T.step(72); keys['ArrowRight'] = false; const reach = player.x - 100; T.ground(200);
      return { out, reach };
    });
    for (const s of r.out) assert.ok(s.safeShift !== null && s.safeShift <= r.reach, 'no reachable gap (reach ' + Math.round(r.reach) + ' px) from ' + JSON.stringify(s));
    assert.equal(r.out[0].spreadDeg, 50);
    console.log('# sweep: walk reach in 1.2 s = ' + Math.round(r.reach) + ' px; largest shift needed ' + Math.max(...r.out.map(s => s.safeShift)) + ' px; ' + JSON.stringify(r.out.map(s => [s.x, s.y, s.safeShift, s.how])));
  });

  await t.test('water: 2 s fixed warning gives time to walk out; jet 500 ms', async () => {
    const r = await page.evaluate(() => {
      T.calm(); T.ground(300); player.invincible = 0; B36.combat.C.wet = 0;
      B36.actions.b02water();
      while (boss36.debug().state !== 'waterLock') T.step(1);
      T.step(30);                                                    // 小V notices after 0.5 s …
      keys['ArrowRight'] = true; T.step(40); keys['ArrowRight'] = false;   // … and walks 0.67 s
      let jet = 0; while (boss36.debug().state !== 'recover') { T.step(1); if (B36.combat.C.jet) jet++; }
      return { wet: B36.combat.C.wet, jetMs: Math.round(jet * 16.667) };
    });
    assert.equal(r.wet, 0, 'dodged'); assert.ok(Math.abs(r.jetMs - 500) <= 34);
    await page.evaluate(() => T.calm());
  });

  await t.test('approved sounds and the A48 explosion: hydrogen = 3-5 explosion sound, helium = balloon pop; no wall-impact / pickup', async () => {
    const r = await page.evaluate(() => {
      const played = []; const o = window.sfxPlay; window.sfxPlay = function (k) { played.push(k); return o.apply(this, arguments); };
      B36.combat.C.firstDamage = true;
      B36.combat.explode(150, 300, 'h2', 'test'); B36.combat.explode(800, 300, 'he', 'test');
      const blasts = B36.combat.C.blasts.length;
      draw(); window.sfxPlay = o;
      return { played, blasts, def: SFX_DEFS.b36H2Explosion, a48: ['a48_sheet', 'a48_flash', 'a48_wave', 'a48_sparks'].map(k => B36.ready(k)) };
    });
    assert.deepEqual(r.played, ['b36H2Explosion', 'balloonPop']);
    assert.equal(r.def.path, 'chapter3/temple/sfx_hydrogen_explosion.mp3');
    assert.equal(r.blasts, 1); assert.deepEqual(r.a48, [true, true, true, true]);
  });

  await t.test('full counter run with real input (desktop): dodge → balloon → gun → Z → aim at balloons in different directions → pop → Z', async () => {
    await page.evaluate(() => {
      T.calm(); T.ground(120); player.invincible = 0; player.hp = 3; B36.combat.C.hits.fire = 0;
      B36_PARAMS.idleBeforeAttackMs = 1100; B36_PARAMS.betweenAttacksMs = 400; B36.combat.C.patternIdx = 0; B36.combat.C.firstDamage = true;
      B36.core.S.spawner = false; B36.core.S.balloons.length = 0;
      window.__states = []; B36.hooks.state.push(s => __states.push({ s, t: performance.now() }));
    });
    const shot = async name => { if (evidence) { await mkdir(evidence, { recursive: true }); await page.screenshot({ path: evidence + '/cb03-' + name + '.png' }); } };
    // 1) dodge the first (single) fire attack: once it locks, walk away from the line
    await page.waitForFunction(() => boss36.debug().state === 'fireCharge', undefined, { timeout: 8000 });
    await shot('1-fire-locked');
    await page.keyboard.down('ArrowRight'); await page.waitForTimeout(700); await page.keyboard.up('ArrowRight');
    await page.waitForFunction(() => boss36.debug().state === 'recover', undefined, { timeout: 6000 });
    const t0 = await page.evaluate(() => performance.now());
    // 2) Patch 4: the gun ledges moved to the sides, out of the vent's glide range → walk under the left ledge and
    //    ride a balloon up (it lets go at the ceiling), land on the ledge
    for (let i = 0; i < 80; i++) {
      const dx = await page.evaluate(() => 100 - (player.x + player.w / 2));
      if (Math.abs(dx) < 12) break;
      await page.keyboard.down(dx > 0 ? 'ArrowRight' : 'ArrowLeft'); await page.waitForTimeout(Math.min(120, Math.abs(dx) * 4)); await page.keyboard.up(dx > 0 ? 'ArrowRight' : 'ArrowLeft');
    }
    await page.evaluate(() => { B36.core.spawnBalloon({ kind: 'blue', x: player.x + player.w / 2, y: player.y - 20 }); });
    await tap(page, 'KeyZ');
    await page.waitForFunction(() => !!B36.core.S.hold, undefined, { timeout: 2000 });
    await shot('2-balloon');
    await page.waitForFunction(() => player.onGround && Math.abs(player.y + player.h - (GROUND_Y - 250)) < 3, undefined, { timeout: 6000 });
    await tap(page, 'KeyZ');
    await page.waitForFunction(() => !!B36.core.S.turret, undefined, { timeout: 2000 });
    const tGun = await page.evaluate(() => performance.now());
    // 4) aim with the mouse at balloons in different directions and pop them
    const box = await page.locator('#gameCanvas').boundingBox();
    const toScreen = (x, y) => ({ x: box.x + x * box.width / 960, y: box.y + y * box.height / 540 });
    // (Patch 4: the left gun now stands at the left edge — targets within its unassisted aiming range; shells drop)
    const targets = [{ kind: 'blue', x: 230, y: 330 }, { kind: 'red', x: 320, y: 300 }, { kind: 'blue', x: 280, y: 140 }];
    for (const [i, tg] of targets.entries()) {
      const pops0 = await page.evaluate(() => B36.core.S.log.pops.length);
      await page.evaluate(tg => { const b = B36.core.spawnBalloon(tg); window.__tgt = b; }, tg);
      for (let k = 0; k < 40; k++) {
        // aim like a player would from the edge gun: a little above the balloon to allow for the shell's drop
        const pos = await page.evaluate(() => { if (!__tgt) return null; const T = B36_PARAMS.turret, g = B36.core.turretPivot(B36.core.S.turret.p);
          const d = Math.hypot(__tgt.x - g.x, __tgt.y - g.y), tt = d / T.shellSpeed; return { x: __tgt.x, y: __tgt.y - 0.5 * T.shellGravity * tt * tt - 6 * tt * 0.2 }; });
        if (await page.evaluate(n => B36.core.S.log.pops.length > n, pops0)) break;
        const s = toScreen(pos.x, pos.y); await page.mouse.move(s.x, s.y);
        await page.waitForTimeout(80);
        if (await page.evaluate(() => boss36.debug().state === 'stagger')) await page.waitForTimeout(10);
      }
      assert.ok(await page.evaluate(n => B36.core.S.log.pops.length > n, pops0), 'balloon ' + i + ' popped');
      if (i === 0) await shot('3-he-stagger');
      if (i === 1) { await page.waitForTimeout(150); await shot('4-h2-blast'); }
      if (i === 2) await shot('5-he-resist');
    }
    // 5) let go with Z
    await tap(page, 'KeyZ');
    assert.equal(await page.evaluate(() => !!B36.core.S.turret), false);
    const r = await page.evaluate(t0 => ({
      states: __states.filter(x => x.t >= t0).map(x => x.s), hits: B36.combat.C.hits.fire, hp: player.hp, wet: B36.combat.C.hits.waterWet,
      bossHp: B36.combat.C.hp, now: performance.now(),
    }), t0);
    // Patch 4: with the guns moved to the screen edges (producer), walking there and riding a balloon up takes
    // longer than one 6 s counter window — recorded for the PM (see PATCH4.md); the run itself must still work
    t.diagnostic('counter window: gun grabbed ' + Math.round(tGun - t0) + ' ms after recover started; attack states during the run: ' + r.states.filter(s => /Aim|Charge|Lock|Jet|Shoot/.test(s)).join(','));
    assert.equal(r.hits, 0, 'never hit'); assert.equal(r.hp, 3);
    assert.ok(r.bossHp < 8, 'hydrogen hit the Boss');
    console.log('# counter run: recover start → gun grabbed ' + Math.round(tGun - t0) + ' ms, → done ' + Math.round(r.now - t0) + ' ms; states ' + r.states.join(' > '));
    await page.evaluate(() => { B36_PARAMS.idleBeforeAttackMs = B36_PARAMS.betweenAttacksMs = 600000; T.calm(); });
    assert.deepEqual(errors, []);
  });

  await t.test('phone: same action button toggles the gun, relative aim pad shoots down / sideways, no blocking', async () => {
    const { context: c2, page: p2, errors: e2 } = await arena(browser, true);
    await p2.evaluate(() => { B36_PARAMS.idleBeforeAttackMs = B36_PARAMS.betweenAttacksMs = 600000; B36.core.S.spawner = false; B36.core.S.balloons.length = 0;
      const t = B36.core.turrets().find(q => q.b36Turret === 'right'); player.x = t.x + 30; player.y = t.y - player.h; player.onGround = true; });
    const cdp = await c2.newCDPSession(p2);
    const press = async (sel, ms = 120) => { const b = await p2.locator(sel).boundingBox(); const pt = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, ...pt }] }); await p2.waitForTimeout(ms);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p2.waitForTimeout(60); };
    await press('#btn-attack');
    assert.ok(await p2.evaluate(() => !!B36.core.S.turret), 'tap grabs');
    // relative aim: drag down-left on the left control area
    const pad = await p2.locator('#ctrl-left-group').boundingBox();
    const start = { x: pad.x + pad.width / 2, y: pad.y + pad.height / 2 };
    const d0 = await p2.evaluate(() => B36.core.S.turret.aim.y);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 2, ...start }] });
    for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ id: 2, x: start.x - i * 4, y: start.y + i * 10 }] }); await p2.waitForTimeout(30); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const aim = await p2.evaluate(() => ({ y: B36.core.S.turret.aim.y, dir: B36.core.aimDir(B36.core.S.turret) }));
    assert.ok(aim.y > d0 + 40, 'aim moved down');
    await p2.waitForTimeout(700);
    const sh = await p2.evaluate(() => { const S = B36.core.S; return S.shells.map(s => ({ x: s.x, y: s.y })); });
    assert.ok(sh.length >= 1, 'auto fire');
    await press('#btn-attack', 700);                                   // long press = one toggle
    assert.equal(await p2.evaluate(() => !!B36.core.S.turret), false, 'tap again lets go');
    assert.equal(await p2.evaluate(() => document.getElementById('b36-release')), null);
    if (evidence) await p2.screenshot({ path: evidence + '/cb03-phone.png' });
    assert.deepEqual(e2, []);
    await c2.close();
  });
});
