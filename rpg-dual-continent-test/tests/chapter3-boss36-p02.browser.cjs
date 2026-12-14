// 3-6 P0-02 — producer-approved Boss sheet as a working rig: independent transparent parts, measured anchors,
// grip-pose switching, layering, combat alignment (telegraph / charge glow / attack origin on the real muzzle),
// expressions, QA anchor view. Timing / damage parameters unchanged.
const assert = require('node:assert/strict');
const { mkdir, readFile } = require('node:fs/promises');
const path = require('node:path');
const { test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { serveCheckout } = require('./chapter3-static-fixture.cjs');
const Rig = require('../chapter3-boss36-rig.js');

const origin = 'http://127.0.0.1:8412';
const evidence = process.env.B36_EVIDENCE;
const PACK = path.join(__dirname, '..', 'chapter3-temple-assets', 'boss36', 'P0-02-V1');

test('P0-02 pack: rig.json = the rig in code; every part is an independent transparent PNG of the stated size', async () => {
  const json = JSON.parse(await readFile(path.join(PACK, 'rig.json'), 'utf8'));
  for (const [k, p] of Object.entries(Rig.RIG.parts)) {
    const { sourceCrop, source, ...rest } = json.parts[k];
    assert.deepEqual(rest, p, k);
    assert.equal(sourceCrop.length, 4);
    const buf = await readFile(path.join(PACK, p.file));
    assert.equal(buf.toString('ascii', 1, 4), 'PNG', p.file);
    assert.equal(buf.readUInt32BE(16), p.w, p.file + ' width'); assert.equal(buf.readUInt32BE(20), p.h, p.file + ' height');
    assert.equal(buf[25], 6, p.file + ' is RGBA');
  }
  assert.deepEqual(json.arms, Rig.RIG.arms); assert.deepEqual(json.limits, Rig.RIG.limits);
  assert.deepEqual(json.layers, Rig.RIG.layers); assert.deepEqual(json.heads, Rig.RIG.heads);
  // weapon / joint anchors are measured points, never the PNG centre
  for (const [k, p] of Object.entries(Rig.RIG.parts)) for (const [a, v] of Object.entries(p)) {
    if (!Array.isArray(v) || a === 'sourceCrop') continue;
    assert.ok(!(v[0] === p.w / 2 && v[1] === p.h / 2), k + '.' + a + ' is not the PNG centre');
  }
});

test('P0-02 rig geometry (pure): rigid lengths, exact barrel axis, no flicker, continuous wrist', () => {
  const k = 0.79, ox = 480 - 183 * k, oy = 459 - 349 * k, D = Math.PI / 180;
  const base = {};
  for (const kind of ['fire', 'water']) {
    let exact = 0, total = 0;
    for (let x = 20; x <= 940; x += 40) for (let y = 60; y <= 440; y += 40) {
      const s = Rig.aimAt(kind, [(x - ox) / k, (y - oy) / k], null);
      base[kind] = base[kind] || s.lengths;
      assert.ok(Math.abs(s.lengths.upper - base[kind].upper) < 1e-6 && Math.abs(s.lengths.forearm - base[kind].forearm) < 1e-6, 'rigid arm');
      total++;
      if (!s.axis) continue;                     // target inside the hand: no exact axis possible
      exact++;
      const e = Math.atan2((y - oy) / k - s.grip[1], (x - ox) / k - s.grip[0]) - s.aim;
      assert.ok(Math.abs(Math.atan2(Math.sin(e), Math.cos(e))) < 1e-3, kind + ' barrel axis through the target at ' + x + ',' + y);
      assert.ok(['in', 'out'].includes(s.pose));
    }
    assert.ok(exact / total > 0.95, kind + ' exact aim for ' + exact + '/' + total + ' arena points');
  }
  // grip art follows the aim side: fire arm pointing left → outward art, pointing right → inward art (and mirrored for water)
  assert.equal(Rig.aimAt('fire', [(40 - ox) / k, (300 - oy) / k], null).weapon.part, 'fireOut');
  assert.equal(Rig.aimAt('fire', [(900 - ox) / k, (420 - oy) / k], null).weapon.part, 'fireIn');
  assert.equal(Rig.aimAt('water', [(920 - ox) / k, (300 - oy) / k], null).weapon.part, 'waterOut');
  assert.equal(Rig.aimAt('water', [(60 - ox) / k, (420 - oy) / k], null).weapon.part, 'waterIn');
  // a target jittering on a threshold for 3 s: no rapid flicker — the grip art (in / out) never flips again within
  // 0.5 s, the arm hold never changes again within 0.75 s (joints glide between holds); the wrist never jumps
  let minPoseGap = Infinity, minHoldGap = Infinity, jump = 0;
  for (const kind of ['fire', 'water']) for (let x = 20; x <= 940; x += 20) for (let y = 60; y <= 440; y += 20) {
    const st = {}; let last = null, prevW = null, lastPose = null, poseAt = null, holdAt = null;
    for (let i = 0; i < 240; i++) {
      const s = Rig.stepArm(st, kind, { point: [(x + Math.sin(i / 6) * 6 - ox) / k, (y + Math.cos(i / 7) * 4 - oy) / k] });
      if (i > 60) {
        if (last && st.hold !== last) { if (holdAt != null) minHoldGap = Math.min(minHoldGap, i - holdAt); holdAt = i; }
        if (lastPose && st.pose !== lastPose) { if (poseAt != null) minPoseGap = Math.min(minPoseGap, i - poseAt); poseAt = i; }
        if (prevW) jump = Math.max(jump, Math.hypot(s.wrist[0] - prevW[0], s.wrist[1] - prevW[1]) * k);
      }
      last = st.hold; lastPose = st.pose; prevW = s.wrist;
    }
  }
  assert.ok(minPoseGap >= 30, 'grip art flips again after ' + minPoseGap + ' frames');
  assert.ok(minHoldGap >= 45, 'hold changes again after ' + minHoldGap + ' frames');
  assert.ok(jump < 25, 'largest wrist move in one frame ' + jump.toFixed(1) + ' px');
});

test('3-6 P0-02 formal Boss rig in the fight', { timeout: 600000 }, async t => {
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
  await page.waitForFunction(() => Object.values(boss36.debug().assets).every(a => a.status !== 'loading'), undefined, { timeout: 60000 });
  await page.evaluate(() => {
    if (rpgActive) rpgClose('skipped');
    B36_PARAMS.idleBeforeAttackMs = B36_PARAMS.betweenAttacksMs = 600000; B36.core.S.spawner = false; B36.core.S.balloons.length = 0;
    B36.setState('idle'); player.invincible = 99999;
    window.T = {
      step(n) { for (let i = 0; i < n; i++) update(1, 16.667); },
      until(fn, max = 900) { for (let i = 0; i < max; i++) { if (fn()) return i; update(1, 16.667); } return -1; },
      ground(x) { player.x = x; player.y = GROUND_Y - player.h; player.vx = player.vy = 0; player.onGround = true; for (const k in keys) keys[k] = false; },
      calm() { B36.combat.C.shots.length = 0; B36.combat.C.jet = null; B36.combat.C.gunSince = null; B36.core.releaseTurret(); B36.setState('idle'); },
      drawn() {   // which images are drawn this frame and with which transform
        const out = []; const o = ctx.drawImage;
        ctx.drawImage = function (im) { out.push({ im, m: ctx.getTransform() }); return o.apply(this, arguments); };
        try { draw(); } finally { ctx.drawImage = o; }
        return out;
      },
    };
  });
  t.after(() => context.close());
  const shot = async name => { if (evidence) { await mkdir(evidence, { recursive: true }); await page.screenshot({ path: evidence + '/p02-' + name + '.png' }); } };

  await t.test('the giant Boss is the rig: separate parts drawn, no A24 merchant parts, no sheet / assembly image', async () => {
    const r = await page.evaluate(() => {
      T.calm(); T.step(40);
      const d = T.drawn(), names = new Set();
      for (const { im } of d) for (const [k, v] of Object.entries(B36.images)) if (v === im) names.add(k);
      return { names: [...names], ready: B36.rig.ready(), dbg: boss36.debug().rig };
    });
    assert.equal(r.ready, true);
    for (const n of ['rig_body', 'rig_upperArmR', 'rig_upperArmL', 'rig_forearmR', 'rig_forearmL', 'rig_headIdle', 'rig_fireOut', 'rig_waterOut'])
      assert.ok(r.names.includes(n), n + ' drawn');
    for (const n of ['body', 'upperArmRight', 'upperArmLeft', 'forearmRightFire', 'forearmLeftWater']) assert.ok(!r.names.includes(n), 'A24 ' + n + ' not drawn');
    // Patch 4 A01: bigger / lower Boss — at rest both arms hold their weapons out at the sides (in the frame)
    assert.equal(r.dbg.head, 'idle'); assert.equal(r.dbg.arms.fire.pose, 'out'); assert.equal(r.dbg.arms.water.pose, 'out');
    await shot('idle');
  });

  await t.test('head on the neck anchor; arms on the shoulder anchors; drawn muzzle = combat muzzle', async () => {
    const r = await page.evaluate(() => {
      const sol = B36.rig.solution(), tf = B36.rig.tf(), R = B36.rig.lib.RIG;
      const d = T.drawn(), by = im => d.find(x => x.im === im);
      const head = by(B36.images.rig_headIdle).m, body = by(B36.images.rig_body).m;
      const neck = B36.rig.screen(R.parts.body.neck), sh = B36.rig.screen(R.parts.body.shoulderR);
      const up = by(B36.images.rig_upperArmR).m;
      return { head: [head.e, head.f], neck: [neck.x, neck.y], body: [body.e, body.f], tf: [tf.x, tf.y], up: [up.e, up.f], sh: [sh.x, sh.y],
        mz: B36.combat.muzzle('water'), rigMz: B36.rig.muzzle('water') };
    });
    const near = (a, b, m) => assert.ok(Math.abs(a[0] - b[0]) < 0.6 && Math.abs(a[1] - b[1]) < 0.6, m + ' ' + a + ' / ' + b);
    near(r.head, r.neck, 'head translate = neck anchor'); near(r.body, r.tf, 'body origin'); near(r.up, r.sh, 'upper arm on the shoulder');
    near([r.mz.x, r.mz.y], [r.rigMz.x, r.rigMz.y], 'combat muzzle = rig muzzle');
  });

  await t.test('fire: tracking / lock / sweep start on the drawn muzzle, barrel on the telegraph line; timing unchanged', async () => {
    const r = await page.evaluate(() => {
      const out = {};
      T.calm(); T.ground(150); B36.actions.b02sweep();
      T.until(() => boss36.debug().state === 'fireAim'); T.step(30);
      const aimT = B36.combat.telegraph(), aimR = B36.rig.solution().arms.fire;
      out.track = { teleMz: aimT.muzzle, rigMz: B36.rig.muzzle('fire'), center: aimT.angles[1], barrel: aimR.aim, head: B36.rig.head() };
      const t0 = T.until(() => boss36.debug().state === 'fireCharge');
      const lockT = B36.combat.telegraph();
      out.lock = { teleMz: lockT.muzzle, rigMz: B36.rig.muzzle('fire'), center: lockT.angles[1], barrel: B36.rig.aim('fire'), locked: B36.combat.C.aimLocked };
      const shots = []; const before = B36.combat.C.shots.length;
      T.until(() => { const C = B36.combat.C; for (const s of C.shots) if (!shots.includes(s)) shots.push(s); return boss36.debug().state === 'recover'; });
      out.shots = shots.map(s => ({ dir: s.dir, x0: s.x - s.vx * s.age, y0: s.y - ((s.vy - s.g * s.age) * s.age + s.g * s.age * (s.age + 1) / 2) }));
      out.after = { mz: B36.rig.muzzle('fire'), barrel: B36.rig.aim('fire') };
      out.P = { fire: B36_PARAMS.fire, water: B36_PARAMS.water, staggerMs: B36_PARAMS.staggerMs, resist: B36_PARAMS.staggerResistMs, gunWarn: B36_PARAMS.gunWarn };
      T.calm();
      return out;
    });
    const near = (a, b, m, tol = 0.6) => assert.ok(Math.abs(a.x - b.x) < tol && Math.abs(a.y - b.y) < tol, m + ' ' + JSON.stringify([a, b]));
    near(r.track.teleMz, r.track.rigMz, 'tracking telegraph from the drawn muzzle');
    assert.ok(Math.abs(r.track.center - r.track.barrel) < 1e-6, 'tracking telegraph along the barrel');
    assert.equal(r.track.head, 'attack');
    near(r.lock.teleMz, r.lock.rigMz, 'locked telegraph / charge glow on the drawn muzzle');
    assert.ok(Math.abs(r.lock.locked - r.lock.barrel) < 1e-6 && Math.abs(r.lock.center - r.lock.barrel) < 1e-6, 'locked line = barrel');
    assert.equal(r.shots.length, 3);
    for (const s of r.shots) near({ x: s.x0, y: s.y0 }, r.lock.rigMz, 'ball starts at the muzzle', 1.5);
    // existing timing / spread parameters (Patch 3 / A04) are untouched by the art
    assert.equal(r.P.fire.trackMs, 800); assert.equal(r.P.fire.chargeMs, 2000); assert.equal(r.P.fire.recoverMs, 6000); assert.equal(r.P.fire.sweepSpreadDeg, 50);
    assert.equal(r.P.water.trackMs, 800); assert.equal(r.P.water.lockMs, 2000); assert.equal(r.P.water.jetMs, 500); assert.equal(r.P.water.recoverMs, 6000);
    assert.equal(r.P.staggerMs, 1500); assert.equal(r.P.resist, 3000); assert.equal(r.P.gunWarn.warnExtraMs, 1500);
  });

  await t.test('water: lock and jet start on the drawn muzzle; jet along the barrel', async () => {
    const r = await page.evaluate(() => {
      T.calm(); T.ground(780); B36.actions.b02water();
      T.until(() => boss36.debug().state === 'waterLock'); T.step(20);
      const lock = { tele: B36.combat.telegraph(), mz: B36.rig.muzzle('water'), barrel: B36.rig.aim('water') };
      T.until(() => boss36.debug().state === 'waterJet'); T.step(3);
      const jet = { dir: B36.combat.C.jet.dir, mz: B36.combat.muzzle('water'), rig: B36.rig.muzzle('water'), barrel: B36.rig.aim('water') };
      T.calm();
      return { lock, jet };
    });
    assert.ok(Math.abs(r.lock.tele.muzzle.x - r.lock.mz.x) < 0.6 && Math.abs(r.lock.tele.muzzle.y - r.lock.mz.y) < 0.6);
    assert.ok(Math.abs(r.lock.tele.angles[0] - r.lock.barrel) < 1e-6);
    assert.ok(Math.abs(r.jet.dir - r.jet.barrel) < 1e-6 && Math.abs(r.jet.mz.x - r.jet.rig.x) < 0.6 && Math.abs(r.jet.mz.y - r.jet.rig.y) < 0.6);
  });

  await t.test('expressions: idle → attack → hurt (hydrogen) → stagger (helium) → idle', async () => {
    const r = await page.evaluate(() => {
      const heads = () => { const d = T.drawn(); return ['headIdle', 'headAttack', 'headHurt', 'headStagger'].filter(h => d.some(x => x.im === B36.images['rig_' + h])); };
      const o = {};
      T.calm(); T.step(2); o.idle = heads();
      T.ground(150); B36.actions.b02fire(); T.until(() => boss36.debug().state === 'fireAim'); T.step(2); o.attack = heads();
      T.calm(); B36.combat.C.firstDamage = true; B36.combat.C.invulnMs = 0; const h = B36.combat.hurtRect();   // firstDamage: skip the awakening pause
      B36.combat.explode(h.x + h.w / 2, h.y + h.h * 0.6, 'h2', 'test'); T.step(2); o.hurt = heads();
      T.step(Math.ceil(B36_PARAMS.bossInvulnMs / 16.667) + 2); o.afterHurt = heads();   // hurt face lasts the invulnerability (Patch 4 B02)
      B36.combat.C.resistUntil = -1; o.he = B36.combat.explode(h.x + h.w / 2, h.y + h.h * 0.6, 'he', 'test').result; o.st = boss36.debug().state; T.step(2); o.stagger = heads();
      T.until(() => boss36.debug().state === 'idle'); T.step(2); o.back = heads();
      return o;
    });
    assert.deepEqual(r.idle, ['headIdle']); assert.deepEqual(r.attack, ['headAttack']);
    assert.ok(r.hurt.includes('headHurt'), 'hurt face ' + r.hurt); assert.deepEqual(r.afterHurt, ['headIdle']);
    assert.ok(r.stagger.includes('headStagger'), 'stagger face ' + r.stagger + ' ' + r.he + ' ' + r.st); assert.deepEqual(r.back, ['headIdle']);
  });

  await t.test('QA: shoulder / elbow / wrist / neck / muzzle anchors only when switched on', async () => {
    const r = await page.evaluate(() => {
      const labels = () => { const out = []; const f = ctx.fillText; ctx.fillText = function (s) { out.push(String(s)); return f.apply(this, arguments); }; try { draw(); } finally { ctx.fillText = f; } return out; };
      T.calm(); T.step(2);
      const off = labels().filter(s => /肩|肘|腕|頸|砲口/.test(s));
      B36.rig.toggleAnchors(); const on = labels().filter(s => /肩|肘|腕|頸|砲口/.test(s));
      return { off, on };
    });
    assert.deepEqual(r.off, []);
    for (const l of ['火肩', '火肘', '火腕', '水肩', '水肘', '水腕', '頸']) assert.ok(r.on.includes(l), l);
    assert.ok(r.on.some(s => s.startsWith('火砲口')) && r.on.some(s => s.startsWith('水砲口')));
    await shot('anchors');
    await page.evaluate(() => B36.rig.toggleAnchors());
    assert.deepEqual(errors, []);
  });
});
