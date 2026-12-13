'use strict';
// 3-6 Combat Balance Patch 2 — rhythm, fire / sweep / water timelines, gun-ledge warning, helium interrupt,
// visible telegraphs that match the real attack direction, gradual introduction with tutorial slots.
// Timelines are stepped frame by frame (update(1, 16.667)) so the checks are exact and machine-independent.
const assert = require('node:assert/strict');
const { mkdir } = require('node:fs/promises');
const { test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { serveCheckout } = require('./chapter3-static-fixture.cjs');

const origin = 'http://127.0.0.1:8412';
const evidence = process.env.B36_EVIDENCE;
const FR = 16.667;

test('3-6 Combat Balance Patch 2', { timeout: 600000 }, async t => {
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
  await page.waitForFunction(() => Object.values(boss36.debug().assets).every(a => a.status !== 'loading'), undefined, { timeout: 60000 });   // P0-02 rig parts settled
  t.after(() => context.close());
  // shared helpers inside the page
  await page.evaluate(() => {
    const P = B36_PARAMS;
    P.idleBeforeAttackMs = P.betweenAttacksMs = 600000;
    B36.core.S.spawner = false; B36.core.S.balloons.length = 0;
    if (rpgActive) rpgClose('skipped');                    // a tutorial slot may already be open from the idle timer
    window.T = {
      step(n) { for (let i = 0; i < n; i++) update(1, 16.667); },
      ground(x) { player.x = x; player.y = GROUND_Y - player.h; player.vx = player.vy = 0; player.onGround = true; player.invincible = 99999; for (const k in keys) keys[k] = false; B36.core.S.turret = null; B36.core.S.hold = null; },
      calm() { B36.combat.C.shots.length = 0; B36.combat.C.jet = null; B36.combat.C.gunSince = null; B36.setState('idle'); },
      // run until the state changes; returns [state, frames]
      until(pred, max = 1200) { for (let i = 0; i < max; i++) { if (pred()) return i; update(1, 16.667); } return -1; },
      _x: 0,
      tele() { const t = B36.combat.telegraph(); return t && { kind: t.kind, locked: t.locked, muzzle: t.muzzle, angles: t.angles.map(a => +a.toFixed(4)), charge: t.charge }; },
    };
    T.calm();
  });

  await t.test('single fire: track 800 ms (telegraph follows) → lock + charge 1200 ms (fixed) → 1 ball along the telegraph → 2500 ms recover', async () => {
    const r = await page.evaluate(() => {
      T.calm(); T.ground(200); B36.actions.b02fire(); T.step(1);
      const out = { states: [] };
      // tracking: 小V runs right, the orange line follows
      const a0 = T.tele().angles[0]; out.trackLocked = T.tele().locked;
      player.x = 600; const nTrack = T.until(() => boss36.debug().state !== 'fireAim');
      out.trackMs = Math.round((nTrack + 1) * 16.667); out.a1 = T.tele().angles[0]; out.a0 = a0;
      out.lockedTele = T.tele();
      // locked: moving 小V does not move the line
      player.x = 860; T.step(30); out.lockedTele2 = T.tele();   // (Patch 4: away from the fire hand, so the ball is not stopped at once)
      const nCharge = T.until(() => boss36.debug().state !== 'fireCharge');
      out.chargeMs = Math.round((nCharge + 30) * 16.667);
      T.step(1);
      out.shots = boss36.debug().combat.shots.map(s => +Math.atan2(s.vy, s.vx).toFixed(4));
      out.teleAtShot = T.tele();
      const v0 = boss36.debug().combat.shots[0]; player.x = 800; T.step(20); const v1 = boss36.debug().combat.shots[0];
      out.steer = !!v1 && (v0.vx !== v1.vx || v0.vy !== v1.vy);
      const nRec = T.until(() => boss36.debug().state === 'idle');
      out.recoverMs = Math.round((nRec + 21) * 16.667); out.P = B36_PARAMS.fire;
      return out;
    });
    assert.equal(r.trackLocked, false);
    assert.ok(Math.abs(r.trackMs - 800) <= 34, 'track ' + r.trackMs);
    assert.notEqual(r.a0, r.a1, 'line moved while tracking');
    assert.equal(r.lockedTele.locked, true);
    assert.deepEqual(r.lockedTele2.angles, r.lockedTele.angles, 'fixed after lock');
    assert.ok(Math.abs(r.chargeMs - r.P.chargeMs) <= 34, 'charge ' + r.chargeMs);
    assert.equal(r.shots.length, 1);
    assert.ok(Math.abs(r.shots[0] - r.lockedTele.angles[0]) < 1e-3, 'ball follows the telegraph: ' + r.shots[0] + ' vs ' + r.lockedTele.angles[0]);
    assert.equal(r.teleAtShot, null, 'telegraph removed on firing');
    assert.equal(r.steer, false, 'no steering after the shot');
    assert.ok(Math.abs(r.recoverMs - r.P.recoverMs) <= 60, 'recover ' + r.recoverMs);
  });

  await t.test('3-shot sweep: three balls on exactly the three telegraph lines; 5-shot sweep only from QA', async () => {
    const r = await page.evaluate(() => {
      const one = enhanced => {
        T.calm(); T.ground(120);   // P0-02: real muzzle on the rig — stand where the ball leaves the gun well before 小V
        if (enhanced) B36.actions.b02sweep5(); else B36.actions.b02sweep();
        T.until(() => boss36.debug().state === 'fireCharge');
        const tele = T.tele();
        const got = [];
        T.until(() => { boss36.debug().combat.shots.forEach(s => { const a = +Math.atan2(s.vy, s.vx).toFixed(4); if (!got.includes(a)) got.push(a); }); return boss36.debug().state === 'recover'; });
        return { tele: tele.angles, got };
      };
      return { three: one(false), five: one(true), patternHas5: B36_PARAMS.pattern.includes('fireSweep5'), enhancedDefault: B36_PARAMS.enhancedSweep };
    });
    assert.equal(r.three.tele.length, 3); assert.equal(r.three.got.length, 3);
    const dA = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));   // same direction (angles may differ by 2π)
    r.three.tele.forEach((a, i) => assert.ok(dA(a, r.three.got[i]) < 1e-3, i + ': ' + a + ' / ' + r.three.got[i]));
    assert.equal(r.five.tele.length, 5); assert.equal(r.five.got.length, 5);
    assert.equal(r.enhancedDefault, false); assert.equal(r.patternHas5, false);
  });

  await t.test('water: track 800 ms → tracking stops ≥ 1 s (cyan band fixed) → 500 ms jet on the same direction → recover', async () => {
    const r = await page.evaluate(() => {
      T.calm(); T.ground(400); B36.actions.b02water();
      T.until(() => boss36.debug().state === 'waterLock');
      const lock = T.tele(); player.x = 120; T.step(10); const lock2 = T.tele();
      const n = T.until(() => boss36.debug().state === 'waterJet');
      const lockMs = Math.round((n + 10) * 16.667);
      const dirs = new Set(); let jetFrames = 0;
      while (boss36.debug().state === 'waterJet') { dirs.add(+boss36.debug().combat.jet.dir.toFixed(5)); player.x = 300 + jetFrames * 5; T.step(1); jetFrames++; }
      const teleJet = null;
      const rec = T.until(() => boss36.debug().state === 'idle');
      return { lock, lock2, lockMs, dirs: [...dirs], jetMs: Math.round(jetFrames * 16.667), recMs: Math.round(rec * 16.667), P: B36_PARAMS.water };
    });
    assert.equal(r.lock.kind, 'water'); assert.equal(r.lock.locked, true);
    assert.deepEqual(r.lock2.angles, r.lock.angles);
    assert.ok(r.lockMs >= r.P.lockMs - 17, 'tracking stopped ≥ lockMs: ' + r.lockMs);
    assert.equal(r.dirs.length, 1, 'direction fixed during the jet');
    assert.ok(Math.abs(r.dirs[0] - r.lock.angles[0]) < 1e-3, 'jet = telegraph');
    assert.ok(Math.abs(r.jetMs - 500) <= 34, 'jet ' + r.jetMs);
    assert.ok(r.recMs >= r.P.recoverMs - 50, 'safe window ' + r.recMs);
  });

  await t.test('gun ledge: lock lasts 800 ms longer; arriving at a gun never starts an attack at once', async () => {
    const r = await page.evaluate(() => {
      const ledge = platforms.find(p => p.b36Turret === 'left');
      const onLedge = () => { player.x = ledge.x + 30; player.y = ledge.y - player.h; player.vx = player.vy = 0; player.onGround = true; };
      // extended warning
      T.calm(); onLedge(); T.step(2); B36.actions.b02fire();
      T.until(() => boss36.debug().state === 'fireCharge');
      const ext = { lockFrames: boss36.debug().combat.lockFrames, extended: boss36.debug().combat.turretExtended };
      const n = T.until(() => boss36.debug().state !== 'fireCharge', 600);
      T.until(() => boss36.debug().state === 'idle');
      // arrival grace: idle timers say "attack now", but 小V just reached the gun
      T.ground(330); T.calm(); B36.combat.C.patternIdx = 1; T.step(2);
      onLedge(); T.step(1);                                   // 小V arrives at the gun …
      B36_PARAMS.betweenAttacksMs = 0;                       // … at a moment the Boss would otherwise attack at once
      const graceFrames = T.until(() => boss36.debug().state !== 'idle', 600);
      B36_PARAMS.betweenAttacksMs = 600000; B36.combat.C.gunSince = null; T.calm(); T.ground(200);
      return { ext, chargeFrames: n + 1, graceMs: Math.round(graceFrames * 16.667), P: B36_PARAMS };
    });
    assert.equal(r.ext.extended, true);
    assert.ok(Math.abs(r.chargeFrames * FR - (r.P.fire.chargeMs + r.P.gunWarn.warnExtraMs)) <= 34, 'charge + gun extra = ' + Math.round(r.chargeFrames * FR));
    assert.ok(r.graceMs >= r.P.gunWarn.arrivalGraceMs - 50, 'no attack right after arriving at the gun: ' + r.graceMs);
  });

  await t.test('helium: stagger (A04: 1500 ms), cancels charge / jet / unfired sweep shots, fired balls keep flying, no HP', async () => {
    const r = await page.evaluate(() => {
      const he = () => B36.actions.b02he();
      const C = B36.combat.C, out = {};
      // during the fire charge → nothing is fired
      T.calm(); T.ground(200); B36.actions.b02fire(); T.until(() => boss36.debug().state === 'fireCharge'); T.step(10);
      const hp = C.hp; he();
      out.charge = { state: boss36.debug().state, tele: T.tele(), hp: C.hp === hp };
      const st = T.until(() => boss36.debug().state !== 'stagger', 600); out.staggerMs = Math.round((st) * 16.667);
      out.chargeShots = C.shots.length;
      T.step(Math.ceil(B36_PARAMS.staggerResistMs / 16.667) + 2);       // A04: wait out the helium resistance
      // during a 5-shot sweep after the first ball → the other 4 are cancelled, the first keeps flying
      T.calm(); T.ground(60); B36.actions.b02sweep5(); T.until(() => C.shots.length === 1);   // (Patch 4: far from the fire hand)
      const ball = C.shots[0], v = [ball.vx, ball.vy];
      T.ground(850);                                           // step out of the ball's path so it keeps flying
      he();
      T.step(4);                                               // P0-02: the muzzle is lower now — check before it lands
      out.sweep = { shots: C.shots.length, same: C.shots[0] === ball && C.shots[0].vx === v[0] && C.shots[0].vy === v[1], interrupted: C.interrupts[C.interrupts.length - 1] };
      T.until(() => boss36.debug().state === 'idle', 800);
      T.step(Math.ceil(B36_PARAMS.staggerResistMs / 16.667) + 2);
      // during the water jet → the jet ends at once
      T.calm(); T.ground(400); B36.actions.b02water(); T.until(() => boss36.debug().state === 'waterJet'); T.step(5);
      he(); out.jet = { jet: C.jet, state: boss36.debug().state };
      T.until(() => boss36.debug().state === 'idle', 800);
      out.hp = C.hp; out.P = B36_PARAMS;
      return out;
    });
    assert.equal(r.charge.state, 'stagger'); assert.equal(r.charge.tele, null); assert.ok(r.charge.hp, 'no HP');
    assert.ok(Math.abs(r.staggerMs - r.P.staggerMs) <= 34, 'stagger ' + r.staggerMs);
    assert.equal(r.chargeShots, 0, 'nothing fired after the interrupted charge');
    assert.equal(r.sweep.shots, 1); assert.ok(r.sweep.same, 'fired ball unchanged'); assert.equal(r.sweep.interrupted.unfired, 4);
    assert.equal(r.jet.jet, null); assert.equal(r.jet.state, 'stagger');
    assert.equal(r.hp, 8);
  });

  await t.test('full rhythm: single → water → 3-sweep → water …, one weapon at a time, every attack ends in a counter gap', async () => {
    const r = await page.evaluate(() => {
      T.calm(); T.ground(200); B36.combat.C.patternIdx = 0;
      B36_PARAMS.idleBeforeAttackMs = 1100; B36_PARAMS.betweenAttacksMs = 400;
      const seq = [], gaps = []; let last = 'idle', recStart = -1, both = 0, f = 0;
      for (; f < 60 * 80; f++) {
        T.step(1);
        const d = boss36.debug(), s = d.state;
        if (d.combat.jet && ['fireAim', 'fireCharge', 'fireShoot'].includes(s)) both++;
        if (s !== last) {
          if (s === 'fireAim' || s === 'waterAim') seq.push(d.combat.current);
          if (s === 'recover') recStart = f;
          if (last === 'recover') gaps.push(Math.round((f - recStart) * 16.667));
          last = s;
        }
      }
      B36_PARAMS.idleBeforeAttackMs = B36_PARAMS.betweenAttacksMs = 600000; T.calm();
      return { seq, gaps, both };
    });
    assert.deepEqual(r.seq.slice(0, 6), ['fire', 'water', 'fireSweep', 'water', 'fire', 'water']);
    assert.equal(r.both, 0, 'never two weapons at once');
    assert.ok(r.gaps.length >= 5 && r.gaps.every(g => g >= 5950), 'counter gaps: ' + r.gaps.join(','));
  });

  await t.test('visible telegraphs are drawn (no text): orange line, cyan band, muzzle charge glow', async () => {
    const r = await page.evaluate(async () => {
      const hints = []; const oh = window.showHint; window.showHint = function (m) { hints.push(m); return oh.apply(this, arguments); };
      const probe = () => {
        // sample pixels around the telegraph mid-point
        const tl = T.tele(), m = tl.muzzle, a = tl.angles[Math.floor(tl.angles.length / 2)];
        draw();
        const c = document.getElementById('gameCanvas'), k = c.width / CANVAS_W, x = (m.x + Math.cos(a) * 120) * k, y = (m.y + Math.sin(a) * 120) * k;
        const px = c.getContext('2d').getImageData(Math.round(x), Math.round(y), 1, 1).data;
        const mz = c.getContext('2d').getImageData(Math.round(m.x * k), Math.round(m.y * k), 1, 1).data;
        // Patch 4 A03: the water warning is a faint band with dashed edges → also sample along the upper edge
        const hw = B36_PARAMS.water.width / 2, edge = [];
        for (let d = 60; d <= 240; d += 4) { const ex = (m.x + Math.cos(a) * d + Math.cos(a - Math.PI / 2) * hw) * k, ey = (m.y + Math.sin(a) * d + Math.sin(a - Math.PI / 2) * hw) * k;
          edge.push([Math.round(ex), Math.round(ey), [...c.getContext('2d').getImageData(Math.round(ex), Math.round(ey), 1, 1).data].slice(0, 3)]); }
        return { px: [...px].slice(0, 3), mz: [...mz].slice(0, 3), locked: tl.locked, at: [Math.round(x), Math.round(y)], edge };
      };
      const probe0 = at => { draw(); return [...document.getElementById('gameCanvas').getContext('2d').getImageData(at[0], at[1], 1, 1).data].slice(0, 3); };
      T.calm(); T.ground(500); B36.actions.b02fire(); T.until(() => boss36.debug().state === 'fireCharge'); T.step(40);
      const fire = probe();
      T.calm(); T.ground(300); B36.actions.b02water(); T.until(() => boss36.debug().state === 'waterLock'); T.step(40);
      const water = probe();
      // P0-02: the translucent band may lie over the purple Boss → compare with the same pixel without the band
      { const st = B36.boss.state; B36.boss.state = 'idle'; water.base = probe0(water.at); water.edgeBase = water.edge.map(e => probe0([e[0], e[1]])); B36.boss.state = st; }
      T.calm(); T.ground(300); B36.actions.b02sweep(); T.until(() => boss36.debug().state === 'fireCharge'); T.step(30);
      draw();
      window.showHint = oh;
      return { fire, water, hints };
    });
    if (evidence) { await mkdir(evidence, { recursive: true }); await page.screenshot({ path: evidence + '/cb02-sweep-telegraph.png' }); }
    assert.ok(r.fire.px[0] > 180 && r.fire.px[0] > r.fire.px[2] + 60, 'orange-red line pixel ' + r.fire.px);
    assert.ok((r.water.px[2] - r.water.px[0]) - (r.water.base[2] - r.water.base[0]) > 4, 'faint cyan band fill ' + r.water.px + ' over ' + r.water.base);
    assert.ok(r.water.edge.some((e, i) => (e[2][2] - e[2][0]) - (r.water.edgeBase[i][2] - r.water.edgeBase[i][0]) > 60), 'cyan dashed band edge');
    assert.ok(r.fire.mz[0] > 200 && r.fire.mz[1] > 150, 'muzzle charge glow ' + r.fire.mz);
    assert.deepEqual(r.hints, [], 'no text hint used for the telegraph');
    await page.evaluate(() => T.calm());
  });

  await t.test('gradual introduction without QA boxes: single → water → 3-sweep; no 星靈 QA slot before attacks (A01); counter hint off', async () => {
    const r = await page.evaluate(() => {
      const C = B36.combat.C, P = B36_PARAMS;
      C.patternIdx = 0; T.ground(200); T.calm(); P.idleBeforeAttackMs = 0; P.betweenAttacksMs = 0;
      const seq = [], rpg = [];
      for (let i = 0; i < 60 * 35 && seq.length < 3; i++) {
        T.step(1);
        if (rpgActive) { rpg.push(rpgActive.id); rpgClose('finished'); }
        const s = boss36.debug().state; if ((s === 'fireAim' || s === 'waterAim') && seq[seq.length - 1]?.t !== B36.combat.C.attackLog.length) seq.push({ k: C.current, t: B36.combat.C.attackLog.length });
      }
      P.idleBeforeAttackMs = P.betweenAttacksMs = 600000; T.calm();
      return { seq: seq.map(x => x.k), rpg, hint: P.revealCounterHint, state: typeof B36.STATES.tutorial };
    });
    assert.deepEqual(r.seq, ['fire', 'water', 'fireSweep']);
    assert.deepEqual(r.rpg, [], 'no QA tutorial boxes');
    assert.equal(r.state, 'undefined');
    assert.equal(r.hint, false);
    assert.deepEqual(errors, []);
  });
});
