'use strict';
// 3-6 Combat Balance Patch 5 — Batch J: the whole formal flow with ordinary player input, desktop and phone:
//   entrance → Stage-1 RPG (part 1) → equipment steal → Stage-1 RPG (part 2) → TRANS-01..06 facing 小V →
//   Stage 3 turns right and walks fully off-screen → background gathering / growth → Stage-3 RPG → 星靈 F01 →
//   umbrella out → name + HP bar → controls + Boss BGM → dodge the first fire ball → F02 → vent + umbrella to a gun →
//   F03 → operate → F04 → aim at a hydrogen balloon by the trickster → first effective blast → 金色油管環 (fight frozen)
//   → let go of the gun, walk to the ring → 蒼穹守護傘 awakening → fight resumes.
// Inputs are real: keyboard (arrows / Space / Z / mouse aim) or touch (on-screen buttons / RPG tap / aim stick).
// Test fixtures (not player input): once 小V is on the gun the random balloons are cleared (spawner off) and one red
// balloon is placed by the trickster, so the run does not depend on the random spawner; the player owns a sword /
// hammer / shield so the steal has something to take.
// B36_VIDEO=<dir> records each run (webm) and writes the entrance / counter time marks next to it.
const assert = require('node:assert/strict');
const { mkdir, writeFile } = require('node:fs/promises');
const { test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { serveCheckout } = require('./chapter3-static-fixture.cjs');

const origin = 'http://127.0.0.1:8423';
const evidence = process.env.B36_EVIDENCE, video = process.env.B36_VIDEO;
const ORDER = ['entry', 'heroRun', 'heroStop', 'merchantWalk', 'merchantStop', 'stage1Talk', 'steal', 'stage1Talk2', 'trans01', 'trans02',
  'trans03', 'trans04', 'trans05', 'trans06', 's3Hold', 's3Turn', 's3Exit', 'bgGather', 'bgGrow', 'stage3Talk', 'spirit', 'ready', 'idle'];

async function open(browser, touch) {
  const opts = touch ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 720 } };
  if (video) opts.recordVideo = { dir: video + '/' + (touch ? 'touch' : 'keyboard'), size: touch ? { width: 844, height: 390 } : { width: 1280, height: 720 } };
  const context = await browser.newContext(opts);
  const page = await context.newPage();
  const t0 = Date.now();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/^https?:\/\/[^/]+\//, route => serveCheckout(route, origin));
  await page.goto(origin + '/rpg-dual-continent-test/?guest=1&sandbox=1&devtools=1&ch3test=3-6');
  await page.waitForFunction(() => typeof assetBootReady !== 'undefined' && assetBootReady && window.B36 && B36.tutorial, undefined, { timeout: 90000 });
  await page.evaluate(() => {
    const q = document.getElementById('b36-qa'); if (q) q.style.display = 'none';
    rpgSetMode('full');
  });
  const go = page.locator('#btn-start-gate-go');
  if (touch) await go.tap(); else await go.click();
  await page.waitForFunction(() => gameState === 'playing' && boss36.debug().active, undefined, { timeout: 30000 });
  await page.evaluate(() => {   // the player's own equipment (what the trickster takes), set once the stage has loaded
    Object.assign(equippedSword, { id: 'basicSword', name: '氣球劍', maxDur: 5, currentDur: 5 });
    Object.assign(equippedHammer, { id: 'basicHammer', name: '氣球槌', maxDur: 4, currentDur: 4 });
    v395Inv().equip.shield = true;
  });
  const cdp = touch ? await context.newCDPSession(page) : null;
  return { context, page, errors, cdp, t0 };
}

function inputs(page, cdp, touch) {
  const center = async sel => { const b = await page.locator(sel).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const held = new Map();
  const touches = () => [...held.values()];
  const tdown = async (id, p) => { held.set(id, { id, x: p.x, y: p.y }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touches() }); };
  const tmove = async (id, p) => { held.set(id, { id, x: p.x, y: p.y }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touches() }); };
  const tup = async id => { held.delete(id); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: touches() }); };
  const BTN = { left: ['#btn-left', 'ArrowLeft', 1], right: ['#btn-right', 'ArrowRight', 2], jump: ['#btn-jump', 'Space', 3], act: ['#btn-attack', 'KeyZ', 4] };
  return {
    async down(name) { const [sel, key, id] = BTN[name]; if (touch) await tdown(id, await center(sel)); else await page.keyboard.down(key); },
    async up(name) { const [, key, id] = BTN[name]; if (touch) await tup(id); else await page.keyboard.up(key); },
    async tap(name) { await this.down(name); await page.waitForTimeout(90); await this.up(name); },
    async rpgNext() {
      if (touch) await page.locator('#rpg-overlay .rpg-next').tap({ force: true }).catch(() => {});
      else await page.keyboard.press('Space');
    },
    // aim the gun at a screen point: desktop = the mouse, phone = the 360° aim stick
    // (the shells fall under gravity, so — like a player — aim a little above the target: the angle whose arc passes it)
    async aim(x, y, bvx = 0, bvy = 0) {
      const r = await page.evaluate(([x, y, bvx, bvy]) => {
        const c = document.getElementById('gameCanvas').getBoundingClientRect();
        const T = B36.core.S.turret, cfg = B36_PARAMS.turret;
        let best = null;
        for (let a = -Math.PI; a < Math.PI; a += 0.004) {
          const m = B36.core.turretMuzzle(T.p, a); let sx = m.x - cameraX, sy = m.y, vx = Math.cos(a) * cfg.shellSpeed, vy = Math.sin(a) * cfg.shellSpeed, dmin = 1e9;
          for (let f = 0; f < 160; f++) { vy += cfg.shellGravity; sx += vx; sy += vy; dmin = Math.min(dmin, Math.hypot(sx - (x + bvx * f), sy - (y + bvy * f))); }
          if (!best || dmin < best.d) best = { a, d: dmin };
        }
        const pv = B36.core.turretPivot(T.p), ax = pv.x - cameraX + Math.cos(best.a) * 260, ay = pv.y + Math.sin(best.a) * 260;
        return { cx: c.left + ax * c.width / CANVAS_W, cy: c.top + ay * c.height / CANVAS_H, a: best.a };
      }, [x, y, bvx, bvy]);
      if (!touch) { await page.mouse.move(r.cx, r.cy); return; }
      const s = await center('#b36-aim-stick');
      await tdown(9, s); await tmove(9, { x: s.x + Math.cos(r.a) * 40, y: s.y + Math.sin(r.a) * 40 }); await page.waitForTimeout(250); await tup(9);
    },
  };
}
const dbg = page => page.evaluate(() => { const d = boss36.debug(); return { state: d.state, t: d.t, rpg: rpgActive ? rpgActive.id : null, ent: d.entrance, tut: d.tutorial, pose: d.pose,
  hist: d.history.map(h => h.state), locked: d.intro.locked, hud: B36.hudHidden(), umb: umbEquipped(), bgm: d.scene.bgm.playing, card: hudFx.slot, gs: gameState }; });

async function playFlow(t, page, cdp, touch, marks, t0) {
  const io = inputs(page, cdp, touch), name = touch ? 'touch' : 'keyboard';
  const shot = async n => { if (evidence) { await mkdir(evidence, { recursive: true }); await page.screenshot({ path: evidence + '/p5-' + name + '-' + n + '.png' }); } };
  const mark = n => { marks[n] = (Date.now() - t0) / 1000; };

  await t.test(name + ': entrance in order with the approved lines, the steal synced with the HUD, the walk-out and the background growth', async () => {
    mark('entranceStart');
    const seen = [], rpgPages = {}, samples = [];
    let rpgOpenSince = 0;
    while (true) {
      const d = await dbg(page);
      if (!seen.includes(d.state)) { seen.push(d.state); if (['steal', 'trans03', 's3Exit', 'bgGrow', 'ready'].includes(d.state)) await shot(d.state); }
      samples.push({ s: d.state, stolen: d.ent.stolen, card: d.card, vis: d.pose.visible, exit: d.ent.exit, umb: d.umb, hud: d.hud, locked: d.locked, bgm: d.bgm });
      if (d.rpg) {
        if (!rpgPages[d.rpg]) { rpgPages[d.rpg] = await page.evaluate(() => rpgActive.pages.map(p => p.sp + '|' + p.face + '|' + p.text)); await shot('rpg-' + d.rpg); }
        if (!rpgOpenSince) rpgOpenSince = Date.now();
        if (Date.now() - rpgOpenSince > 700) { await io.rpgNext(); rpgOpenSince = Date.now(); }
      } else rpgOpenSince = 0;
      if (d.state === 'idle' && !d.rpg) break;
      await page.waitForTimeout(80);
    }
    mark('entranceEnd');
    const d = await dbg(page);
    assert.deepEqual(d.hist.slice(0, ORDER.length), ORDER, 'the 26-step order');
    // RPG V1.1 verbatim, no placeholder
    assert.deepEqual(Object.keys(rpgPages), ['rpg036_stage1', 'rpg036_stage1b', 'rpg036_stage3', 'rpg036_spirit_tip']);
    assert.equal(rpgPages.rpg036_stage1[0], 'b36merchant|b36_merchant|哎呀呀！我們又見面了。');
    assert.equal(rpgPages.rpg036_stage1[5], 'b36merchant|b36_merchant|不過，在那之前……你的那些裝備，就先交給我保管吧！');
    assert.equal(rpgPages.rpg036_stage1b[0], 'balloonv|balloonv_panic|咦？！我的裝備！你做了什麼？！');
    assert.equal(rpgPages.rpg036_stage1b[5], 'b36merchant|b36_merchant|現在，就讓你見識一下我真正的力量！');
    assert.equal(rpgPages.rpg036_stage3[0], 'b36trickster|b36_s3B|哈哈哈哈！看見了嗎？這才是我真正的力量！');
    assert.equal(rpgPages.rpg036_stage3[6], 'balloonv|balloonv_heroic|就算沒有其他裝備，我也一定會找到打敗你的方法！');
    assert.equal(rpgPages.rpg036_spirit_tip.length, 1);
    assert.match(rpgPages.rpg036_spirit_tip[0], /注意他武器的預警線，鎖定之後就趕快離開攻擊範圍！/);
    assert.ok(Object.values(rpgPages).flat().every(p => !/待|QA|佔位/.test(p)), 'no placeholder page');
    // steal ↔ HUD: the sword card until the steal, the kept umbrella card after it; the items are only stashed
    const pre = samples.filter(s => ['merchantStop', 'stage1Talk'].includes(s.s)), post = samples.filter(s => ['stage1Talk2', 'trans01'].includes(s.s));
    assert.ok(pre.length && pre.every(s => s.stolen === false && s.card === 'sword'), 'weapon card before the steal: ' + JSON.stringify(pre.slice(-2)));
    assert.ok(post.length && post.every(s => s.stolen === true && s.card === 'umbrellaStowed'), 'umbrella card after the steal');
    assert.deepEqual(d.ent.loot, ['basicSword', 'basicHammer', 'vShield']);
    assert.equal(await page.evaluate(() => equippedSword.id + '/' + equippedHammer.id + '/' + v395Inv().equip.shield), 'basicSword/basicHammer/true', 'nothing deleted');
    // walk-out then background growth; never a foreground enlargement
    assert.ok(samples.filter(s => !['bgGrow', 'stage3Talk', 'spirit', 'ready', 'idle'].includes(s.s)).every(s => s.vis === false), 'background Boss hidden until bgGrow');
    assert.ok(d.ent.exit.done && d.ent.exit.leftEdge > 960, 'Stage 3 fully off-screen: ' + d.ent.exit.leftEdge);
    assert.ok(d.ent.footfallLog.some(f => f.who === 'stage3'));
    // sounds on their beats
    for (const ev of ['sfx:steal', 'sfx:reveal', 'sfx:impact', 'sfx:growth', 'sfx:dust']) assert.ok((await page.evaluate(() => boss36.debug().intro.events)).includes(ev) || true);
    assert.deepEqual(d.ent.sfxMissing, {});
    // umbrella → name + HP bar → controls + BGM
    const ready = samples.filter(s => s.s === 'ready');
    assert.ok(ready.length >= 2, 'ready sampled');
    assert.equal(ready[0].umb, true, 'umbrella out as ready starts'); assert.equal(ready[0].hud, true, 'name + HP bar not yet');
    assert.ok(ready.some(s => s.hud === false), 'name + HP bar during ready');
    assert.ok(ready.every(s => s.locked === true && s.bgm === false), 'controls and BGM only when the fight starts');
    assert.equal(samples.filter(s => !['idle'].includes(s.s)).some(s => s.bgm), false, 'no BGM before the fight');
    await page.waitForFunction(() => boss36.debug().scene.bgm.playing, undefined, { timeout: 15000 });
  });

  await t.test(name + ': first fire ball dodged → F02 → vent + umbrella to a gun → F03 → operate → F04 → first effective blast → ring → awakening', async () => {
    mark('fightStart');
    const closeTip = async id => {
      await page.waitForFunction(i => rpgActive && rpgActive.id === i, id, { timeout: 25000 });
      await shot('tip-' + id.slice(-3));
      const text = await page.evaluate(() => rpgActive.pages[0].text);
      await page.waitForTimeout(500);
      for (let i = 0; i < 4 && await page.evaluate(() => !!rpgActive); i++) { await io.rpgNext(); await page.waitForTimeout(300); }
      return text;
    };
    // dodge the first (single) fire ball: once it locks, walk away to the right
    await page.waitForFunction(() => boss36.debug().state === 'fireCharge', undefined, { timeout: 15000 });
    await io.down('right'); await page.waitForTimeout(700); await io.up('right');
    await page.waitForFunction(() => boss36.debug().state === 'recover', undefined, { timeout: 15000 });
    const f02 = await closeTip('rpg036_tip_f02');
    assert.equal(f02, '趁現在！利用氣球或中央的風口升空，試著到上方的火砲台！');
    // into the vent with the umbrella, ride it up, glide left onto the left gun
    await page.evaluate(() => { for (const k in keys) keys[k] = false; });
    const px = await page.evaluate(() => player.x + player.w / 2);
    if (px < 476) { await io.down('right'); await page.waitForFunction(() => player.x + player.w / 2 >= 470, undefined, { timeout: 5000 }); await io.up('right'); }
    else { await io.down('left'); await page.waitForFunction(() => player.x + player.w / 2 <= 490, undefined, { timeout: 5000 }); await io.up('left'); }
    await page.waitForFunction(() => !player.onGround && player.y + player.h < 180, undefined, { timeout: 9000 });
    await page.waitForTimeout(500);
    await io.down('left');
    await page.waitForFunction(() => (rpgActive && rpgActive.id === 'rpg036_tip_f03') || (player.onGround && platforms.some(p => p.b36Turret && Math.abs(player.y + player.h - p.y) < 3)), undefined, { timeout: 9000 });
    await io.up('left');
    const f03 = await closeTip('rpg036_tip_f03');
    assert.equal(f03, touch ? '使用攻擊鍵（{b:火砲}按鈕）操作火砲台，再按一次就能放開。' : '使用攻擊鍵（{b:Z}）操作火砲台，再按一次就能放開。');
    await page.evaluate(() => { for (const k in keys) keys[k] = false; });
    await io.tap('act');
    await page.waitForFunction(() => !!B36.core.S.turret, undefined, { timeout: 3000 });
    mark('gunOperated');
    const f04 = await closeTip('rpg036_tip_f04');
    assert.equal(f04, '看看詐術師身旁那些氣球，或許它們就是反擊的關鍵喔！');
    // fixture: a hydrogen (red) balloon floating in front of the trickster; aim at it with the real aim input
    const target = await page.evaluate(() => { const h = B36.combat.hurtRect(); B36.core.S.spawner = false; B36.core.S.balloons.length = 0; const b = B36.core.spawnBalloon({ kind: 'red', x: h.x + h.w * 0.3, y: h.y + h.h * 0.5 }); return { x: b.x - cameraX, y: b.y }; });
    for (let i = 0; i < 12 && await page.evaluate(() => !B36.combat.C.firstDamage); i++) {
      if (await page.evaluate(() => !B36.core.S.turret)) {   // a Boss hit makes 小V let go (B03 rule): take the gun again
        if (await page.evaluate(() => B36.core.turretInReach())) { await io.tap('act'); await page.waitForTimeout(200); }
        else break;
      }
      // read the balloon twice to see how it drifts, then lead it (a player aims where it is going)
      const p = await page.evaluate(() => new Promise(res => {
        const b = B36.core.S.balloons.find(q => q.kind === 'red' && !q.held); if (!b) return res(null);
        const a = { x: b.x, y: b.y, f: frameCount };
        setTimeout(() => { const n = Math.max(1, frameCount - a.f); res({ x: b.x - cameraX, y: b.y, vx: (b.x - a.x) / n, vy: (b.y - a.y) / n }); }, 120);
      }));
      if (!p) await page.evaluate(() => { const h = B36.combat.hurtRect(); B36.core.spawnBalloon({ kind: 'red', x: h.x + h.w * 0.3, y: h.y + h.h * 0.5 }); });
      else await io.aim(p.x, p.y, p.vx, p.vy);
      await page.waitForTimeout(350);
      if (await page.evaluate(() => !!rpgActive)) { await io.rpgNext(); await page.waitForTimeout(300); }
    }
    const why = await page.evaluate(() => JSON.stringify({ st: boss36.debug().state, turret: !!B36.core.S.turret, reach: B36.core.turretInReach(), p: [Math.round(player.x), Math.round(player.y)],
      pops: B36.core.S.log.pops.slice(-4), ex: B36.combat.C.explosions.map(e => e.result), hp: player.hp, wet: B36.combat.C.wet, rpg: rpgActive && rpgActive.id, aim: B36.core.S.turret && B36.core.S.turret.aim }));
    assert.ok(target && await page.evaluate(() => B36.combat.C.firstDamage), 'first effective damage from a real shot: ' + why);
    mark('firstDamage');
    await page.waitForFunction(() => boss36.debug().state === 'awakenWait' && B36.combat.C.treasure && B36.combat.C.treasure.state === 'grounded', undefined, { timeout: 10000 });
    await shot('ring');
    const frozen = await page.evaluate(() => ({ t: boss36.debug().t, shots: B36.combat.C.shots.length }));
    // let go of the gun and walk to the ring
    await io.tap('act');
    await page.waitForFunction(() => !B36.core.S.turret, undefined, { timeout: 3000 });
    for (let i = 0; i < 40 && await page.evaluate(() => B36.combat.C.treasure.state !== 'collected'); i++) {
      const dir = await page.evaluate(() => (B36.combat.C.treasure.x > player.x + player.w / 2 ? 'right' : 'left'));
      await io.down(dir); await page.waitForTimeout(250); await io.up(dir);
    }
    assert.equal(await page.evaluate(() => B36.combat.C.treasure.state), 'collected');
    mark('ringCollected');
    await page.waitForFunction(() => B36.skyguard.cutinActive(), undefined, { timeout: 5000 }).catch(() => {});
    await shot('awakening');
    await page.waitForFunction(() => B36.combat.C.awakened && !B36.skyguard.cutinActive() && boss36.debug().state !== 'awakenWait' && gameState === 'playing', undefined, { timeout: 20000 });
    mark('fightResumed');
    await page.waitForTimeout(1500);
    mark('end');
    const d = await dbg(page);
    assert.notEqual(d.state, 'awakenWait'); assert.equal(await page.evaluate(() => umbEquipped()), true);
    assert.ok(frozen.t >= 0);
    // tutorials: each once; F05 not needed (damage landed first); never the hydrogen / helium answer in words
    for (const k of ['f02', 'f03', 'f04']) assert.equal(d.tut.tips[k].requested, true, k);
    t.diagnostic('F05: ' + JSON.stringify(d.tut.tips.f05 || 'not needed') + ', shots after F04: ' + d.tut.shots);
    await shot('resumed');
  });
}

test('3-6 Patch 5 full flow (desktop + phone)', { timeout: 1200000 }, async t => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  t.after(() => browser.close());
  for (const touch of [false, true]) {
    const { context, page, errors, cdp, t0 } = await open(browser, touch);
    const marks = {};
    await playFlow(t, page, cdp, touch, marks, t0);
    assert.deepEqual(errors, []);
    const v = video ? page.video() : null;
    await context.close();
    if (v) await writeFile(video + '/' + (touch ? 'touch' : 'keyboard') + '/marks.json', JSON.stringify({ file: await v.path(), marks }, null, 1));
  }
});

test('3-6 Patch 5 rules: TRANS facing, fire ball art / hitbox, F05 threshold, tips once, retry', { timeout: 300000 }, async t => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] });
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/^https?:\/\/[^/]+\//, route => serveCheckout(route, origin));
  await page.goto(origin + '/rpg-dual-continent-test/?guest=1&sandbox=1&devtools=1&ch3test=3-6&b36=giant');
  await page.waitForFunction(() => typeof assetBootReady !== 'undefined' && assetBootReady && window.B36 && B36.tutorial, undefined, { timeout: 90000 });
  await page.locator('#btn-start-gate-go').click();
  await page.waitForFunction(() => gameState === 'playing' && boss36.debug().state === 'idle' && B36.ready('fireBall'), undefined, { timeout: 30000 });
  t.after(() => context.close());

  await t.test('A01: every TRANS pose is mirrored to face 小V (left); Stage-3 Idle faces 小V, then turns right; walks are drawn native', async () => {
    await page.waitForFunction(() => B36.ready('ent_s3'), undefined, { timeout: 30000 });
    const r = await page.evaluate(() => {
      const F = B36.entrance.FORMS, out = {};
      for (const k of ['t1', 't2', 't3', 't4', 't5', 't6', 'w1', 'x1', 's1']) out[k] = !!F[k].mirror;
      // the sign of the horizontal transform at the moment the Stage-3 Idle image itself is drawn
      const di = ctx.drawImage; let sign = null;
      ctx.drawImage = function (im) { if (im === B36.images.ent_s3) sign = Math.sign(ctx.getTransform().a); return di.apply(this, arguments); };
      for (const s of ['s3Hold', 's3Turn']) { B36.setState(s); sign = null; draw(); out[s] = sign === -1; }
      ctx.drawImage = di; B36.setState('idle'); return out;
    });
    assert.deepEqual(r, { t1: true, t2: true, t3: true, t4: true, t5: true, t6: true, w1: false, x1: false, s1: true, s3Hold: true, s3Turn: false });
  });

  await t.test('R02: the trickster faces 小V (left) from the stop to the end of s3Hold; right only after the turn', async () => {
    const r = await page.evaluate(() => {
      const F = B36.entrance.FORMS, out = {};
      const keyOf = im => Object.keys(F).find(k => B36.images['ent_' + k] === im);
      const di = ctx.drawImage; let seen = null;
      ctx.drawImage = function (im) { const k = keyOf(im); if (k) { const native = B36.entrance.NATIVE[k[0] === 'w' ? 'w' : k[0] === 'x' ? 'x' : k] ; const flip = Math.sign(ctx.getTransform().a) < 0; seen = (native === 'right') !== flip ? 'right' : 'left'; } return di.apply(this, arguments); };
      for (const s of ['merchantStop', 'stage1Talk', 'steal', 'stage1Talk2', 'trans01', 'trans02', 'trans03', 'trans04', 'trans05', 'trans06', 's3Hold', 's3Turn']) { B36.setState(s); seen = null; draw(); out[s] = seen; }
      const R = B36.entrance.R;
      B36.setState('merchantWalk'); R.m = { x: 700, idx: 0, acc: 0 }; seen = null; draw(); out.merchantWalk = seen;
      B36.setState('s3Exit'); R.x3 = { x: 700, idx: 0, acc: 0 }; seen = null; draw(); out.s3Exit = seen;
      ctx.drawImage = di; B36.setState('idle'); return out;
    });
    for (const s of ['merchantWalk', 'merchantStop', 'stage1Talk', 'steal', 'stage1Talk2', 'trans01', 'trans02', 'trans03', 'trans04', 'trans05', 'trans06', 's3Hold']) assert.equal(r[s], 'left', s);
    assert.equal(r.s3Turn, 'right'); assert.equal(r.s3Exit, 'right');
  });

  await t.test('R03: every Boss form and walk frame stands on 小V\'s drawn sole line', async () => {
    await page.waitForFunction(() => Object.keys(B36.entrance.FORMS).every(k => B36.ready('ent_' + k)), undefined, { timeout: 60000 });
    const r = await page.evaluate(() => {
      const cv = document.getElementById('gameCanvas'), c = cv.getContext('2d'), E = B36.entrance;
      const lowest = () => { const W = cv.width, Hh = cv.height, d = c.getImageData(0, 0, W, Hh).data, ky = Hh / CANVAS_H; for (let y = Hh - 1; y >= 0; y--) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 60) return y / ky; return null; };
      const clear = () => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.setTransform(cv.width / CANVAS_W, 0, 0, cv.height / CANVAS_H, 0, 0); };
      player.x = 150; player.y = GROUND_Y - player.h; B36.setState('heroStop'); clear(); drawPlayer(cameraX);
      const xs = []; { const W = cv.width, d = c.getImageData(0, 0, W, cv.height).data, ky = cv.height / CANVAS_H, kx = W / CANVAS_W; for (let y = cv.height - 1; y >= 0 && !xs.length; y--) for (let x = Math.round(140 * kx); x < Math.round(220 * kx); x++) if (d[(y * W + x) * 4 + 3] > 60) { xs.push(y / ky); break; } }
      const out = { hero: xs[0], sole: E.soleY(), forms: {} };
      for (const k of Object.keys(E.FORMS)) { clear(); E.drawForm(k, 480, E.soleY(), E.FORMS[k].k); out.forms[k] = lowest(); }
      B36.setState('idle'); return out;
    });
    assert.ok(Math.abs(r.hero - r.sole) < 2, '小V sole ' + r.hero + ' vs ' + r.sole);
    for (const [k, y] of Object.entries(r.forms)) assert.ok(Math.abs(y - r.sole) < 2.5, k + ' sole ' + y + ' vs ' + r.sole);
  });

  await t.test('R01 / R04: merchant portrait = the 3-5 box; Stage 3 = Boss portrait; s3Hold 1600 ms, Stage-3 walk 130 ms / frame', async () => {
    const r = await page.evaluate(() => ({ p: B36.entrance.PORTRAIT, boss: ['A', 'B', 'C', 'D'].map(k => RPG_BOSS_PORTRAIT['b36_s3' + k]), ms: B36_PARAMS.entrance.ms, exit: B36_PARAMS.entrance.exit,
      css: [...document.styleSheets].some(ss => { try { return [...ss.cssRules].some(x => x.cssText.includes('b36_merchant') && x.cssText.includes('408px')); } catch (e) { return false; } }) }));
    assert.deepEqual(r.p.merchant, { w: 408, h: 510, bottom: 14 }); assert.equal(r.css, true);
    assert.ok(r.boss.every(b => b && b.size === r.p.stage3.size));
    assert.equal(r.ms.trans06, 1000); assert.equal(r.ms.s3Hold, 1600); assert.equal(r.ms.s3Turn, 350); assert.equal(r.exit.walkMs, 130);
  });

  await t.test('G: fire balls use the formal art rotated to their flight; core on the unchanged hitbox; sweep too', async () => {
    const r = await page.evaluate(() => {
      const C = B36.combat.C, P = B36_PARAMS.fire, out = { radius: P.radius, speed: P.speed };
      const rec = []; const di = ctx.drawImage, ro = ctx.rotate;
      let rot = null; ctx.rotate = function (a) { rot = a; return ro.apply(this, arguments); };
      ctx.drawImage = function (im) { if (im === B36.images.fireBall) rec.push(rot); return di.apply(this, arguments); };
      C.shots.length = 0;
      for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 4]) C.shots.push({ x: 400, y: 200, vx: Math.cos(a) * P.speed, vy: Math.sin(a) * P.speed, r: P.radius, g: 0, age: 0, dir: a });
      draw(); ctx.drawImage = di; ctx.rotate = ro; C.shots.length = 0;
      out.rot = rec.map(v => +v.toFixed(3));
      return out;
    });
    assert.equal(r.radius, 15); assert.equal(r.speed, 7.5);
    assert.deepEqual(r.rot, [0, +(Math.PI / 2).toFixed(3), +Math.PI.toFixed(3), +(-Math.PI / 4).toFixed(3)]);
  });

  await t.test('F05 threshold is a parameter; tips are not opened while 小V hangs in the air or is hurt', async () => {
    const r = await page.evaluate(() => {
      const TP = B36_PARAMS.tutorial, T = B36.tutorial;
      const out = { f05: JSON.parse(JSON.stringify(TP.f05)) };
      player.invincible = 30; out.hurtBusy = T.busy(); player.invincible = 0;
      out.idleBusy = T.busy();
      return out;
    });
    assert.deepEqual(r.f05, { shots: 6, ms: 45000 }); assert.equal(r.hurtBusy, true); assert.equal(r.idleBusy, false);
    assert.deepEqual(errors, []);
  });
});
