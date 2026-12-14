// 3-6 Combat Balance Patch 4 — first delivery (Batch A / B / C):
//   A01 bigger, lower Boss (hat under the HP bar, hands in the frame) + producer arena (gun ledges at the sides,
//       low stone platforms removed) · A02 new water-gun art · A03 橘子王-style warnings
//   B01 hit area = head + torso + arms · B02 2000 ms invulnerability + blink · B03 stagger / resistance · B04 LOCK
//   C   awakening ring: formal art, the whole fight frozen until pickup + show, then resumes
const assert = require('node:assert/strict');
const { mkdir } = require('node:fs/promises');
const { test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { serveCheckout } = require('./chapter3-static-fixture.cjs');

const origin = 'http://127.0.0.1:8412';
const evidence = process.env.B36_EVIDENCE;

test('3-6 Patch 4 first delivery (A / B / C)', { timeout: 600000 }, async t => {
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
  await page.waitForFunction(() => Object.values(boss36.debug().assets).every(a => a.status !== 'loading') && !!B36.images.goldenRing, undefined, { timeout: 60000 });
  await page.evaluate(() => {
    if (rpgActive) rpgClose('skipped');
    B36_PARAMS.idleBeforeAttackMs = B36_PARAMS.betweenAttacksMs = 600000; B36.core.S.spawner = false; B36.core.S.balloons.length = 0;
    B36.setState('idle'); player.invincible = 99999;
    window.T = {
      step(n) { for (let i = 0; i < n; i++) update(1, 16.667); },
      until(fn, max = 900) { for (let i = 0; i < max; i++) { if (fn()) return i; update(1, 16.667); } return -1; },
      ground(x) { player.x = x; player.y = GROUND_Y - player.h; player.vx = player.vy = 0; player.onGround = true; for (const k in keys) keys[k] = false; },
      calm() { const C = B36.combat.C; C.shots.length = 0; C.jet = null; C.gunSince = null; C.invulnMs = 0; C.resistUntil = -1; B36.core.releaseTurret(); B36.setState('idle'); },
    };
  });
  t.after(() => context.close());
  const shot = async name => { if (evidence) { await mkdir(evidence, { recursive: true }); await page.screenshot({ path: evidence + '/p4b-' + name + '.png' }); } };

  await t.test('A01: hat top at y 100 under the HP bar; face / hat clear of the HP bar and both guns; hands in the frame', async () => {
    const r = await page.evaluate(() => {
      T.calm(); T.step(60);
      const tf = B36.rig.tf(), R = B36.rig.lib.RIG, P = R.parts;
      const headTop = tf.y + (P.body.neck[1] - P.headIdle.neck[1]) * tf.k;
      // head art box on screen vs the HP bar (y 62–96 incl. label) and the gun bases / ledges
      const hx0 = tf.x + (P.body.neck[0] - P.headIdle.neck[0]) * tf.k, hx1 = hx0 + P.headIdle.w * tf.k, hy1 = headTop + P.headIdle.h * tf.k;
      const k = B36_PARAMS.turret.cannonScale, occ = [{ x: 322, y: 62, w: 316, h: 34, n: 'HP' }];
      for (const t of B36.core.turrets()) occ.push({ x: t.x + t.w / 2 - 298 * k, y: t.y - 445 * k, w: 596 * k, h: 461 * k + 22, n: t.b36Turret });
      const overlap = occ.filter(o => o.x < hx1 && o.x + o.w > hx0 && o.y < hy1 && o.y + o.h > headTop).map(o => o.n);
      // hands / weapons stay in the frame for targets all over the arena, while tracking
      const off = [], keep = B36.rig.state.goal;
      for (const kind of ['fire', 'water']) for (let x = 40; x <= 920; x += 80) for (const y of [120, 260, 420]) {
        B36.rig.state.st = { fire: {}, water: {} }; B36.rig.state.sol = null;
        B36.rig.setGoal(k2 => k2 === kind ? { point: [x, y] } : null);
        for (let i = 0; i < 60; i++) B36.rig.step();
        const a = B36.rig.solution().arms[kind], m = B36.rig.screen(a.muzzle), w = B36.rig.screen(a.wrist);
        if (!(m.x >= 0 && m.x <= CANVAS_W && m.y <= GROUND_Y && w.x >= 0 && w.x <= CANVAS_W && w.y <= GROUND_Y)) off.push([kind, x, y, Math.round(m.x), Math.round(m.y)]);
      }
      B36.rig.state.goal = keep; B36.rig.state.st = { fire: {}, water: {} }; B36.rig.state.sol = null;
      return { headTop: Math.round(headTop), scale: tf.k, overlap, off, place: { ...B36.rig.place } };
    });
    assert.ok(Math.abs(r.headTop - 100) <= 1, 'hat top ' + r.headTop);
    assert.ok(r.scale > 0.79, 'bigger than P0-02 (0.79): ' + r.scale);
    assert.deepEqual(r.overlap, [], 'nothing in front of the face / hat');
    assert.deepEqual(r.off, [], 'weapons out of the frame');
  });

  await t.test('A01 arena (producer): only the two gun ledges, at the sides, 250 px up (out of jump reach)', async () => {
    const r = await page.evaluate(() => boss36.debug().platforms);
    assert.deepEqual(r.map(p => [p.id, p.x, p.y, p.w, p.turret]), [['TL', 30, 210, 140, 'left'], ['TR', 790, 210, 140, 'right']]);
  });

  await t.test('A02: producer water gun (資產 1) replaces the outward water grip; anchors on the cut art', async () => {
    const r = await page.evaluate(() => { const P = B36.rig.lib.RIG.parts.waterOut, im = B36.images.rig_waterOut; return { P, w: im.naturalWidth, h: im.naturalHeight }; });
    assert.deepEqual([r.w, r.h], [245, 189]); assert.deepEqual([r.P.w, r.P.h], [245, 189]);
    assert.deepEqual(r.P.wrist, [14, 125]); assert.deepEqual(r.P.muzzle, [211, 52]); assert.deepEqual(r.P.rear, [55, 80]);
  });

  await t.test('A03: 橘子王-style warnings — dashed 3 px round lines with glow, ⚠, faint band = real water width, locked blink', async () => {
    const r = await page.evaluate(() => {
      const rec = () => { const calls = []; const st = ctx.stroke, ft = ctx.fillText, fr = ctx.fillRect;
        ctx.stroke = function () { calls.push({ k: 'stroke', dash: ctx.getLineDash().join(','), w: ctx.lineWidth, cap: ctx.lineCap, col: String(ctx.strokeStyle), blur: ctx.shadowBlur }); return st.apply(this, arguments); };
        ctx.fillText = function (s) { calls.push({ k: 'text', s: String(s) }); return ft.apply(this, arguments); };
        ctx.fillRect = function (x, y, w, h) { calls.push({ k: 'rect', w, h, col: String(ctx.fillStyle) }); return fr.apply(this, arguments); };
        try { draw(); } finally { ctx.stroke = st; ctx.fillText = ft; ctx.fillRect = fr; } return calls; };
      const pick = calls => calls.filter(c => c.k === 'stroke' && c.dash === '14,10');
      T.calm(); T.ground(700); B36.actions.b02sweep(); T.step(20);
      const fireTrack = rec();
      T.until(() => boss36.debug().state === 'fireCharge'); const a = rec(); const cols = new Set(); let b = a;
      for (let i = 0; i < 16; i++) { T.step(1); const c = rec(); const l = pick(c)[0]; if (l) { cols.add(l.col); if (l.col !== pick(a)[0].col) b = c; } }
      T.calm(); T.ground(100); B36.actions.b02water(); T.until(() => boss36.debug().state === 'waterLock'); T.step(3);
      const water = rec();
      T.calm();
      return { blinkCols: cols.size, fireTrack: pick(fireTrack), fireLockA: pick(a), fireLockB: pick(b), warn: fireTrack.some(c => c.k === 'text' && c.s === '⚠'),
        water: pick(water), band: water.filter(c => c.k === 'rect' && Math.abs(c.h - B36_PARAMS.water.width) < 0.01), width: B36_PARAMS.water.width };
    });
    assert.equal(r.fireTrack.length, 3, 'three sweep lines while tracking');
    for (const c of [...r.fireTrack, ...r.fireLockA, ...r.water]) { assert.equal(c.w, 3); assert.equal(c.cap, 'round'); assert.ok(c.blur >= 6, 'glow'); }
    assert.ok([...r.fireTrack, ...r.fireLockA].every(c => /255,\s*128,\s*64|#ff8040/.test(c.col)), 'orange-red ' + r.fireTrack[0].col);
    assert.ok(r.water.every(c => /130,\s*228,\s*255|#82e4ff/.test(c.col)), 'cyan ' + r.water[0].col);
    assert.equal(r.water.length, 2, 'water: both band edges'); assert.equal(r.band.length, 1, 'faint fill = the jet width ' + r.width);
    assert.ok(r.warn, '⚠ drawn');
    assert.ok(r.blinkCols >= 2, 'locked warning blinks (120 ms)');
    assert.notEqual(r.fireTrack[0].col, r.fireLockA[0].col === r.fireTrack[0].col ? r.fireLockB[0].col : r.fireLockA[0].col, 'tracking and locked look different');
  });

  await t.test('B01: hit area = head + torso + both arms (not the guns); side balloons near the arms count, far corners do not', async () => {
    const r = await page.evaluate(() => {
      T.calm(); T.step(30);
      const shapes = B36.combat.hurtShapes().map(s => s.part), sol = B36.rig.solution();
      const R = B36_PARAMS.explosion.h2Radius;
      const fireWrist = B36.rig.screen(sol.arms.fire.wrist), waterWrist = B36.rig.screen(sol.arms.water.wrist);
      const fireMuzzle = B36.rig.muzzle('fire');
      return { shapes, R,
        sideL: B36.combat.hurtGap(fireWrist.x - 40, fireWrist.y + 30) <= R, sideR: B36.combat.hurtGap(waterWrist.x + 40, waterWrist.y + 30) <= R,
        cornerL: B36.combat.hurtGap(20, 440) <= R, cornerR: B36.combat.hurtGap(940, 440) <= R, topL: B36.combat.hurtGap(30, 30) <= R,
        muzzleGap: Math.round(B36.combat.hurtGap(fireMuzzle.x, fireMuzzle.y)) };
    });
    assert.deepEqual(r.shapes, ['head', 'torso', 'fireUpper', 'fireForearm', 'waterUpper', 'waterForearm']);
    assert.ok(r.sideL && r.sideR, 'a blast by the hands at the sides reaches the arm');
    assert.ok(!r.cornerL && !r.cornerR && !r.topL, 'far corners still miss');
    assert.ok(r.muzzleGap > 0, 'the gun itself is not part of the hit area (gap ' + r.muzzleGap + ')');
  });

  await t.test('B02: 2000 ms invulnerability after a hydrogen hit; repeat blasts play but do not hurt or extend it; blink', async () => {
    const r = await page.evaluate(() => {
      const C = B36.combat.C; T.calm(); C.firstDamage = true; const h = B36.combat.hurtRect(), x = h.x + h.w / 2, y = h.y + h.h * 0.6;
      const hp0 = C.hp; const e1 = B36.combat.explode(x, y, 'h2', 't');
      const inv0 = C.invulnMs, flash0 = B36.boss.hurtMs;
      T.step(30); const blasts = C.blasts.length; const e2 = B36.combat.explode(x, y, 'h2', 't'); const inv1 = C.invulnMs, blasts2 = C.blasts.length;
      const n = T.until(() => C.invulnMs <= 0, 400);
      const e3 = B36.combat.explode(x, y, 'h2', 't');
      return { hp: [hp0, C.hp], e: [e1.result, e2.result, e3.result], inv0, inv1, flash0, endMs: Math.round((30 + n) * 16.667), blastAdded: blasts2 > blasts, P: B36_PARAMS.bossInvulnMs, dmg: B36_PARAMS.h2BossDamage };
    });
    assert.equal(r.P, 2000); assert.equal(r.dmg, 1, 'one hydrogen hit = 1 (unchanged)');
    assert.deepEqual(r.e, ['hit', 'invulnerable', 'hit']); assert.equal(r.hp[0] - r.hp[1], 2);
    assert.equal(r.inv0, 2000); assert.ok(r.inv1 < 2000 - 400, 'not extended by the invalid hit: ' + r.inv1);
    assert.ok(Math.abs(r.endMs - 2000) <= 34, 'ends at 2000 ms: ' + r.endMs);
    assert.ok(r.blastAdded, 'the blocked blast still plays its effect'); assert.ok(r.flash0 >= 2000, 'blinks for the invulnerability');
  });

  await t.test('B03 / B04: stagger 1500 ms (no reset), 3000 ms resistance (no stagger, no interrupt), helium no HP, independent of invulnerability; LOCK', async () => {
    const r = await page.evaluate(() => {
      const C = B36.combat.C; T.calm(); C.firstDamage = true; const h = B36.combat.hurtRect(), x = h.x + h.w / 2, y = h.y + h.h * 0.6;
      B36.combat.explode(x, y, 'h2', 't');                     // invulnerable now…
      const hp = C.hp, s1 = B36.combat.explode(x, y, 'he', 't').result; T.step(30);   // …helium still staggers
      const s2 = B36.combat.explode(x, y, 'he', 't').result, tAfter = B36.boss.t;
      const n = T.until(() => boss36.debug().state !== 'stagger', 400);
      T.ground(700); B36.actions.b02fire(); T.step(5);
      const s3 = B36.combat.explode(x, y, 'he', 't').result, st3 = boss36.debug().state;
      return { s: [s1, s2, s3], st3, hpSame: C.hp === hp, staggerMs: Math.round((30 + n) * 16.667), resetT: tAfter, P: { ...B36_PARAMS, fire: { ...B36_PARAMS.fire }, water: { ...B36_PARAMS.water }, gunWarn: { ...B36_PARAMS.gunWarn } } };
    });
    await page.evaluate(() => T.calm());
    assert.deepEqual(r.s, ['stagger', 'stagger-active', 'resist']); assert.equal(r.st3, 'fireAim', 'resistance: the attack is not interrupted');
    assert.ok(r.hpSame, 'helium does no HP'); assert.ok(Math.abs(r.staggerMs - 1500) <= 34, 'stagger ' + r.staggerMs);
    const P = r.P;   // B04 LOCK (Patch 3 rhythm)
    assert.equal(P.fire.trackMs, 800); assert.equal(P.water.trackMs, 800); assert.equal(P.fire.chargeMs, 2000); assert.equal(P.water.lockMs, 2000);
    assert.equal(P.fire.recoverMs, 6000); assert.equal(P.water.recoverMs, 6000); assert.equal(P.gunWarn.arrivalGraceMs, 4000); assert.equal(P.gunWarn.warnExtraMs, 1500);
    assert.equal(P.water.jetMs, 500); assert.equal(P.fire.sweepSpreadDeg, 50); assert.equal(P.staggerMs, 1500); assert.equal(P.staggerResistMs, 3000);
  });

  await t.test('C: first damage → formal golden ring; the whole fight freezes (harmless) until pickup + show; then resumes', async () => {
    const r = await page.evaluate(async () => {
      const C = B36.combat.C, S = B36.core.S; T.calm(); player.invincible = 0; player.hp = 3;
      C.hp = B36_PARAMS.maxHp; C.firstDamage = false; C.awakened = false; C.treasure = null;
      // a fire ball and a water jet in flight, floating balloons, 小V on the left gun
      T.ground(860); B36.actions.b02sweep(); T.until(() => C.shots.length >= 1);
      S.spawner = true; B36.core.spawnBalloon({ kind: 'blue', x: 300, y: 300 });
      const ball = C.shots[0], ballAt = [ball.x, ball.y], bal = S.balloons.find(b => !b.held), balAt = [bal.x, bal.y];
      const tl = B36.core.turrets().find(t => t.b36Turret === 'left'); player.x = tl.x + 30; player.y = tl.y - player.h; player.onGround = true; B36.core.grabTurret(tl);
      const shells0 = S.log.shots ?? null;
      C.resistUntil = frameCount + 100; const resistLeft0 = C.resistUntil - frameCount;
      const h = B36.combat.hurtRect(); B36.combat.explode(h.x + h.w / 2, h.y + h.h * 0.6, 'h2', 't');
      const st0 = boss36.debug().state, inv0 = C.invulnMs, firedBefore = S.turret.shots || 0, balloons0 = S.balloons.length;
      // move the frozen ball onto 小V: still harmless
      T.step(120);
      ball.x = player.x + player.w / 2; ball.y = player.y + player.h / 2; T.step(5);
      const frozen = { state: boss36.debug().state, ballSame: C.shots.includes(ball) && Math.abs(C.shots[0].vx - ball.vx) < 1e-9, ballMoved: C.shots.includes(ball) ? [ball.x, ball.y] : null,
        balloon: [bal.x, bal.y], balAt, inv: C.invulnMs, inv0, fired: (S.turret && S.turret.shots || 0) - firedBefore, hp: player.hp, balloons: S.balloons.length, balloons0,
        resistLeft: C.resistUntil - frameCount, treasure: C.treasure && C.treasure.state };
      // drawn with the formal ring art (no QA box text)
      const imgs = []; const di = ctx.drawImage, ft = ctx.fillText, texts = [];
      ctx.drawImage = function (im) { imgs.push(im); return di.apply(this, arguments); }; ctx.fillText = function (s) { texts.push(String(s)); return ft.apply(this, arguments); };
      draw(); ctx.drawImage = di; ctx.fillText = ft;
      const ringDrawn = imgs.includes(B36.images.goldenRing), qaBox = texts.some(s => /QA 框/.test(s));   // (the QA status line may name the state; the ring itself has no text)
      // 小V walks to the ring (normal movement)
      B36.core.releaseTurret(); ball.x = 900; ball.y = 100;
      const ring = C.treasure; T.ground(ring.x - 200); keys['ArrowRight'] = true;
      const n = T.until(() => C.treasure.state === 'collected', 400); keys['ArrowRight'] = false;
      const show = boss36.debug().state, cutin = !!royalCutin;
      T.step(90); const showHeld = boss36.debug().state;            // SKYGUARD: frozen for as long as the cut-in plays
      await new Promise(res => { const iv = setInterval(() => { if (!royalCutin) { clearInterval(iv); res(); } }, 40); });
      const nr = boss36.debug().state === 'idle' ? 0 : T.until(() => boss36.debug().state === 'idle', 200);
      const after = { resistLeft: C.resistUntil - frameCount, inv: C.invulnMs, ballMoving: C.shots.includes(ball) ? (T.step(1), ball.x !== 900) : 'gone', frozenLog: C.frozenLog.slice(-1)[0] };
      S.spawner = false; S.balloons.length = 0; C.shots.length = 0;
      return { st0, frozen, ringDrawn, qaBox, walkFrames: n, show, cutin, showHeld, showFrames: nr, after, resistLeft0 };
    });
    await shot('awaken');
    assert.equal(r.st0, 'awakenWait');
    assert.equal(r.frozen.state, 'awakenWait'); assert.equal(r.frozen.treasure, 'grounded');
    assert.ok(r.frozen.ballSame, 'the fire ball is frozen in place'); assert.deepEqual(r.frozen.balloon, r.frozen.balAt, 'floating balloons stop');
    assert.equal(r.frozen.balloons, r.frozen.balloons0, 'no new balloons'); assert.equal(r.frozen.fired, 0, 'the gun does not auto-fire');
    assert.equal(r.frozen.hp, 3, 'frozen hazards are harmless'); assert.equal(r.frozen.inv, r.frozen.inv0, 'invulnerability paused');
    assert.ok(r.ringDrawn, 'formal golden ring art'); assert.ok(!r.qaBox, 'no QA box / text stand-in');
    assert.ok(r.walkFrames > 0, '小V walked to it'); assert.equal(r.show, 'awakenWait', 'still frozen during the awakening show');
    assert.equal(r.cutin, true, 'the awakening cut-in plays'); assert.equal(r.showHeld, 'awakenWait'); assert.ok(r.showFrames >= 0 && r.showFrames < 5, 'resumes right after the cut-in: ' + r.showFrames);
    assert.equal(r.after.resistLeft > 0, true, 'combat timers resume where they stopped'); assert.equal(r.after.ballMoving, true, 'the ball flies on');
    assert.ok(r.after.frozenLog.frames > 120);
    assert.deepEqual(errors, []);
  });

  await t.test('P4-R01: the jet is the approved waterfall texture turned to the attack, clipped to the hit width, from the muzzle', async () => {
    await page.waitForFunction(() => B36.combat.JET_FRAMES.filter(Boolean).length === 4, undefined, { timeout: 30000 });
    const r = await page.evaluate(() => {
      const C = B36.combat.C; T.calm(); player.invincible = 9999; T.ground(150); B36.actions.b02water();
      T.until(() => boss36.debug().state === 'waterJet'); T.step(2);
      const used = [], clips = []; const di = ctx.drawImage, rc = ctx.rect, fr = ctx.fillRect;
      ctx.drawImage = function (im) { if (B36.combat.JET_FRAMES.includes(im)) used.push(ctx.getTransform()); return di.apply(this, arguments); };
      ctx.rect = function (x, y, w, h) { clips.push([x, y, w, h]); return rc.apply(this, arguments); };
      let plain = false; ctx.fillRect = function (x, y, w, h) { if (Math.abs(h - B36_PARAMS.water.width) < 0.01 && String(ctx.fillStyle).includes('120')) plain = true; return fr.apply(this, arguments); };
      draw(); ctx.drawImage = di; ctx.rect = rc; ctx.fillRect = fr;
      const m = B36.combat.muzzle('water'), dir = C.jet.dir;
      const band = clips.find(c => c[0] === 0 && Math.abs(c[3] - B36_PARAMS.water.width) < 0.01);
      let n = 0; while (boss36.debug().state === 'waterJet') { T.step(1); n++; }
      T.calm();
      return { frames: used.length, band, plain, m, dir, jetMs: Math.round((n + 3) * 16.667), w: B36_PARAMS.water.width, L: B36_PARAMS.water.length };
    });
    assert.ok(r.frames >= 2, 'texture layers drawn: ' + r.frames); assert.ok(!r.plain, 'no plain blue rectangle');
    assert.deepEqual(r.band, [0, -r.w / 2, r.L, r.w], 'clipped to the jet width / length from the muzzle');
    assert.ok(Math.abs(r.jetMs - 500) <= 34, 'jet ' + r.jetMs + ' ms');
  });

  await t.test('P4-R03: 小V uses the existing umbrella animation set (idle / run / jump / float / block / hurt)', async () => {
    await page.evaluate(() => B36.prepareUmbrellaHero());
    await page.waitForFunction(() => ['idle', 'run1', 'jump', 'fall', 'hurt', 'block'].every(k => c2UmbArtReady(k)), undefined, { timeout: 30000 });
    const r = await page.evaluate(() => {
      const k = () => { draw(); return _heroLastArtKey; }, out = {};
      T.calm(); player.invincible = 0; T.ground(300); T.step(3); out.idle = k();
      keys['ArrowRight'] = true; T.step(12); out.run = k(); keys['ArrowRight'] = false;
      T.ground(300); keys['ArrowUp'] = true; T.step(1); keys['ArrowUp'] = false; T.step(5); out.jump = k();
      player.x = CANVAS_W / 2 - player.w / 2; player.y = GROUND_Y - player.h; player.onGround = true; T.step(120); out.vent = k();
      T.ground(300); player.c2Block = true; out.block = k(); player.c2Block = false;
      player.invincible = 40; player.popScare = 20; out.hurt = k(); player.invincible = 0; player.popScare = 0;
      out.equipped = umbEquipped(); T.ground(300);
      return out;
    });
    assert.equal(r.equipped, true);
    assert.equal(r.idle, 'umb_idle'); assert.match(r.run, /^umb_run[1-5]$/); assert.equal(r.jump, 'umb_jump');
    assert.equal(r.vent, 'umb_fall'); assert.equal(r.block, 'umb_block'); assert.equal(r.hurt, 'umb_hurt');
  });
});
