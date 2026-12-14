'use strict';
// 3-6 Boss entrance — Combat Balance Patch 4 second batch (Batch D / E / F / G; replaces the B04-A provisional flow):
// black fade-in → 小V runs in → footsteps → merchant walks in (WALK V1.3) → stage-1 RPG → TRANS-01..06 with FX →
// giant growth into the background rig → stage-3 RPG → 星靈 → name + HP bar → controls, umbrella, Boss BGM.
// Also: lock during the whole entrance, pause / RPG freeze, retry (no conversation), RPG mode off, phone.
const assert = require('node:assert/strict');
const { mkdir } = require('node:fs/promises');
const { test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { serveCheckout } = require('./chapter3-static-fixture.cjs');

const origin = 'http://127.0.0.1:8412';
const evidence = process.env.B36_EVIDENCE;
const FLOW = ['entry', 'heroRun', 'heroStop', 'merchantWalk', 'merchantStop', 'stage1Talk', 'steal', 'stage1Talk2', 'trans01', 'trans02', 'trans03', 'trans04',
  'trans05', 'trans06', 's3Hold', 's3Turn', 's3Exit', 'bgGather', 'bgGrow', 'stage3Talk', 'spirit', 'ready', 'idle'];

async function arena(browser, touch) {
  const context = await browser.newContext(touch ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/^https?:\/\/[^/]+\//, route => serveCheckout(route, origin));
  await page.goto(origin + '/rpg-dual-continent-test/?guest=1&sandbox=1&devtools=1&ch3test=3-6');
  await page.waitForFunction(() => typeof assetBootReady !== 'undefined' && assetBootReady && window.B36 && B36.entrance, undefined, { timeout: 90000 });
  const go = page.locator('#btn-start-gate-go');
  if (touch) await go.tap(); else await go.click();
  await page.waitForFunction(() => gameState === 'playing' && boss36.debug().active, undefined, { timeout: 30000 });
  return { context, page, errors };
}
const dbg = page => page.evaluate(() => { const d = boss36.debug(); return { state: d.state, t: d.t, intro: d.intro, ent: d.entrance, hist: d.history.map(h => h.state), hp: d.combat && d.combat.hp, pose: d.pose, bgm: d.scene.bgm, stowed: d.scene.stowed }; });
const shot = async (page, name) => { if (evidence) { await mkdir(evidence, { recursive: true }); await page.screenshot({ path: evidence + '/ent-' + name + '.png' }); } };
const closeRpg = async (page, touch) => { await page.waitForTimeout(400); if (touch) await page.locator('#rpg-overlay .rpg-next').tap({ force: true }); else await page.keyboard.press('Space'); };
// Patch 5: the scenes have several pages — page through until this scene is gone
const closeScene = async (page, id, touch) => { for (let i = 0; i < 20 && await page.evaluate(i => !!rpgActive && rpgActive.id === i, id); i++) await closeRpg(page, touch); };

test('3-6 formal Boss entrance (Patch 4 D–G)', { timeout: 600000 }, async t => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] });
  t.after(() => browser.close());
  const { context, page, errors } = await arena(browser, false);
  t.after(() => context.close());

  await t.test('D1–4: fade-in with no BGM, 小V (empty-handed, facing right) runs in from off-screen left and stops; keys locked', async () => {
    let d = await dbg(page);
    assert.equal(d.state, 'entry'); assert.equal(d.intro.locked, true); assert.equal(d.intro.mode, 'first');
    assert.equal(await page.evaluate(() => player.x < 0), true, '小V starts off-screen left');
    await page.waitForFunction(() => boss36.debug().state === 'heroRun', undefined, { timeout: 3000 });
    const r = await page.evaluate(() => ({ umb: umbEquipped(), right: player.facingRight, vx: player.vx, art: _heroLastArtKey }));
    assert.equal(r.umb, false, 'no umbrella during the entrance'); assert.equal(r.right, true); assert.ok(r.vx > 3, 'running');
    await page.keyboard.down('ArrowLeft');                                   // held keys do nothing
    await page.waitForFunction(() => boss36.debug().state === 'heroStop', undefined, { timeout: 4000 });
    await page.keyboard.up('ArrowLeft');
    d = await dbg(page);
    assert.ok(Math.abs(d.ent.heroX - 150) < 6, 'stops at the staging point: ' + d.ent.heroX);
    assert.equal(d.bgm.playing, false, 'no BGM before the fight');
    assert.equal(await page.evaluate(() => typeof chapter3Bgm === 'undefined' || !chapter3Bgm || chapter3Bgm.paused), true, 'stage BGM silent');
    await shot(page, 'hero-stop');
  });

  await t.test('D5–7 / E: merchant walks in from the right on 1-2-3-4-5-4-3-2 at 180 ms, footsteps on footfalls, stops on a footfall', async () => {
    await page.waitForFunction(() => boss36.debug().state === 'merchantWalk', undefined, { timeout: 3000 });
    const seen = new Set(), xs = [];
    while (await page.evaluate(() => boss36.debug().state === 'merchantWalk')) {
      const m = await page.evaluate(() => boss36.debug().entrance.merchant);
      if (m) { seen.add(m.frame); xs.push(m.x); }
      await page.waitForTimeout(60);
    }
    const d = await dbg(page);
    assert.deepEqual([...seen].sort(), [1, 2, 3, 4, 5], 'frames 1–5 only (no 6–8)');
    assert.ok(xs.every((x, i) => i === 0 || x <= xs[i - 1]), 'moves left only');
    const log = d.ent.footfallLog;
    assert.ok(log.length >= 8, 'footsteps: ' + log.length);
    assert.ok(log.every(f => f.idx === 0 || f.idx === 4), 'sounds only on footfall frames 1 / 5');
    assert.ok(log[0].x > 960, 'first footsteps heard before he is on screen');
    const gaps = log.slice(1).map((f, i) => f.frame - log[i].frame);
    assert.ok(gaps.every(g => g >= 42 && g <= 45), 'one footstep every 720 ms (4 × 180 ms): ' + gaps);
    // no sliding: distance per step = the drawn stride
    const dx = log.slice(1).map((f, i) => log[i].x - f.x);
    assert.ok(dx.every(v => Math.abs(v - dx[0]) < 1.5) && Math.abs(dx[0] - 103 / 327 * 113.56) < 2, 'step length = stride: ' + dx);
    assert.ok(['b36Step1', 'b36Step2', 'b36Step3', 'b36Step4'].includes(log[0].key));
    assert.equal(d.ent.merchant.stopped, true); assert.ok([1, 5].includes(d.ent.merchant.frame), 'stops on a footfall frame');
    assert.ok(Math.abs(d.ent.merchant.x - 740) < 40);
    assert.equal(await page.evaluate(() => SFX_DEFS.b36Step1.path), 'chapter3/boss36/sfx_merchant_step_01.mp3');
    await shot(page, 'merchant-stop');
  });

  await t.test('D8 / Patch 5 B–C: stage-1 RPG part 1 (approved lines) → equipment steal → part 2; game paused while reading', async () => {
    await page.waitForFunction(() => rpgActive && rpgActive.id === 'rpg036_stage1', undefined, { timeout: 4000 });
    await page.waitForTimeout(500);
    const r = await page.evaluate(() => ({ gs: gameState, name: document.querySelector('#rpg-overlay .rpg-name').textContent, face: rpgActive.pages[0].face,
      img: rpgAssetState('b36_merchant'), first: rpgActive.pages[0].text, n: rpgActive.pages.length, save: rpgActive.saveHistory, step: boss36.debug().entrance.stepVoice }));
    assert.equal(r.gs, 'paused'); assert.equal(r.name, '神秘攤販'); assert.equal(r.face, 'b36_merchant'); assert.equal(r.img, 'loaded');
    assert.equal(r.first, '哎呀呀！我們又見面了。'); assert.equal(r.n, 6); assert.equal(r.save, true); assert.equal(r.step, false);
    await shot(page, 'stage1-rpg');
    await closeScene(page, 'rpg036_stage1', false);
    await page.waitForFunction(() => boss36.debug().state === 'steal', undefined, { timeout: 3000 });
    await page.waitForFunction(() => rpgActive && rpgActive.id === 'rpg036_stage1b', undefined, { timeout: 6000 });
    const d = await dbg(page);
    assert.equal(d.ent.stolen, true); assert.ok(d.ent.loot.length >= 1);
    assert.equal(await page.evaluate(() => rpgActive.pages[0].text), '咦？！我的裝備！你做了什麼？！');
    await closeScene(page, 'rpg036_stage1b', false);
  });

  await t.test('F / Patch 5 D: TRANS-01..06 facing 小V, Stage-3 turns and walks fully off-screen right, then the background rig grows', async () => {
    const seen = [];
    let startled = false, shook = false, charge = false, dust = false;
    const grow = [], exit = [], hiddenBefore = [];
    while (true) {
      const s = await page.evaluate(() => ({ s: boss36.debug().state, art: _heroLastArtKey, shake: B36.combat.C.shakeMs > 0, charge: boss36.debug().entrance.charge, pose: boss36.debug().pose, rpg: !!rpgActive,
        dust: B36.entrance.R.dust.length, exit: boss36.debug().entrance.exit }));
      if (!seen.includes(s.s)) seen.push(s.s);
      if (s.rpg) assert.ok(['stage3Talk'].includes(s.s), 'only the stage-3 RPG here, not ' + s.s);
      if (/^trans0[2-6]$|^s3|^bg/.test(s.s)) startled = true;
      shook = shook || s.shake; charge = charge || s.charge; dust = dust || s.dust > 0;
      if (/^trans|^s3|bgGather/.test(s.s)) hiddenBefore.push(s.pose.visible);
      if (s.s === 's3Exit' && s.exit) exit.push(s.exit);
      if (s.s === 'bgGrow') grow.push([s.pose.alpha, s.pose.scale]);
      if (s.s === 'stage3Talk') break;
      if (s.s === 'trans03') await shot(page, 'trans03');
      if (s.s === 's3Exit') await shot(page, 's3exit');
      if (s.s === 'bgGrow') await shot(page, 'bggrow');
      await page.waitForTimeout(70);
    }
    assert.deepEqual(seen.filter(s => /trans|^s3|^bg/.test(s)), ['trans01', 'trans02', 'trans03', 'trans04', 'trans05', 'trans06', 's3Hold', 's3Turn', 's3Exit', 'bgGather', 'bgGrow']);
    assert.ok(startled && shook && charge && dust);
    assert.ok(hiddenBefore.every(v => v === false), 'background Boss hidden until the Stage-3 walk is off-screen');
    assert.ok(exit.length > 3 && exit.every((e, i) => i === 0 || e.x >= exit[i - 1].x), 'walks right');
    assert.ok(grow.length && grow[0][1] < 0.6 && Math.max(...grow.map(g => g[0])) > 0.9, 'the rig grows / fades in: ' + JSON.stringify(grow));
    const d = await dbg(page);
    assert.equal(d.ent.exit.done, true); assert.ok(d.ent.exit.leftEdge > 960, 'whole body and cape left the screen: ' + d.ent.exit.leftEdge);
    assert.equal(d.pose.scale == null || d.pose.scale === 1, true, 'locked size after the growth');
    assert.ok(d.ent.footfallLog.some(f => f.who === 'stage3'), 'Stage-3 footsteps');
    for (const ev of ['enter:trans01', 'enter:trans02', 'sfx:burst', 'enter:trans06', 'enter:s3Exit', 'enter:bgGrow']) assert.ok(d.intro.events.includes(ev), ev);
    assert.deepEqual(d.ent.art, [], 'all formal art loaded');
  });

  await t.test('D16–20: stage-3 RPG (formal portrait), 星靈, then name + HP bar, controls, umbrella and the 2-4 Boss BGM', async () => {
    await page.waitForTimeout(400);
    const r = await page.evaluate(() => ({ id: rpgActive.id, name: document.querySelector('#rpg-overlay .rpg-name').textContent, face: rpgActive.pages[0].face, img: rpgAssetState('b36_s3B'), hud: B36.hudHidden() }));
    assert.equal(r.id, 'rpg036_stage3'); assert.equal(r.name, '詐術師'); assert.equal(r.face, 'b36_s3B'); assert.equal(r.img, 'loaded'); assert.equal(r.hud, true, 'HP bar still hidden');
    await shot(page, 'stage3-rpg');
    await closeScene(page, 'rpg036_stage3', false);
    await page.waitForFunction(() => rpgActive && rpgActive.id === 'rpg036_spirit_tip', undefined, { timeout: 4000 });
    const sp = await page.evaluate(() => rpgActive.pages.map(p => p.text).join(''));
    assert.ok(!/氫|氦/.test(sp), 'the tutorial does not reveal the hydrogen / helium answer');
    for (let i = 0; i < 6 && await page.evaluate(() => !!rpgActive); i++) await closeRpg(page, false);
    await page.waitForFunction(() => boss36.debug().state === 'ready', undefined, { timeout: 4000 });
    await page.waitForFunction(() => boss36.debug().state === 'ready' && !B36.hudHidden(), undefined, { timeout: 2000 });   // umbrella first, then name + HP bar
    assert.equal((await dbg(page)).bgm.playing, false, 'BGM not before the fight starts');
    await shot(page, 'ready');
    await page.waitForFunction(() => boss36.debug().state === 'idle', undefined, { timeout: 4000 });
    await page.waitForFunction(() => boss36.debug().scene.bgm.playing, undefined, { timeout: 15000 });
    const d = await dbg(page);
    assert.equal(d.intro.locked, false); assert.equal(d.stowed, false);
    assert.equal(await page.evaluate(() => umbEquipped()), true, 'umbrella out for the fight');
    assert.deepEqual(d.hist.slice(0, FLOW.length), FLOW);
    const x0 = await page.evaluate(() => player.x);
    await page.keyboard.down('ArrowRight'); await page.waitForTimeout(300); await page.keyboard.up('ArrowRight');
    assert.ok(await page.evaluate(x => player.x > x + 10, x0), 'controls are back');
    await shot(page, 'fight');
  });

  await t.test('pause during a transformation freezes it (and the charge sound); resume continues', async () => {
    const r = await page.evaluate(() => {
      B36.setState('trans01'); for (let i = 0; i < 20; i++) update(1, 16.667);
      const a = [boss36.debug().state, boss36.debug().t]; pauseGame(); draw();
      const charge = boss36.debug().entrance.charge;
      return { a, charge };
    });
    await page.waitForTimeout(400);
    const b = await page.evaluate(() => [boss36.debug().state, boss36.debug().t]);
    assert.deepEqual(b, r.a); assert.equal(r.charge, false, 'charge loop stops while paused');
    await page.evaluate(() => resumeGame());
    await page.waitForFunction(t0 => boss36.debug().t > t0 || boss36.debug().state !== 'trans01', r.a[1], { timeout: 3000 });
    await page.evaluate(() => { B36.setState('idle'); });
  });

  await t.test('defeat → 回家整備 → 出發: the entrance replays without the conversations; the fight is reset', async () => {
    await page.evaluate(() => { B36.combat.C.hp = 5; player.hp = 1; player.invincible = 0; damagePlayer(); });
    await page.waitForFunction(() => gameState === 'failed', undefined, { timeout: 3000 });
    await page.locator('#btn-go-home-failed').click();
    await page.waitForFunction(() => homeEntryMode === 'failed', undefined, { timeout: 5000 });
    await page.evaluate(() => homeGoNextLevel());
    await page.waitForFunction(() => gameState === 'playing' && boss36.debug().state === 'entry', undefined, { timeout: 5000 });
    let d = await dbg(page);
    assert.equal(d.intro.attempt, 2); assert.equal(d.intro.mode, 'retry'); assert.equal(d.hp, 8);
    await page.waitForFunction(() => boss36.debug().state === 'idle', undefined, { timeout: 40000 });
    d = await dbg(page);
    assert.deepEqual(d.hist.slice(0, FLOW.length), FLOW);
    for (const id of ['rpg036_stage1', 'rpg036_stage1b', 'rpg036_stage3']) assert.equal(d.ent.talks[id].skipped, 'already-shown-this-session', id);
    assert.equal(d.ent.stolen, true, 'the steal still plays on a retry (presentation), only the conversations are skipped');
    assert.equal(d.intro.spirit.requested, false, '星靈 not replayed (2-4 bossIntro rule)');
  });

  await t.test('RPG display mode "off" skips every conversation; all scenes use the bossIntro policy; no placeholder scene exists', async () => {
    const r = await page.evaluate(() => {
      const mode = rpgGetMode(); rpgSetMode('off'); B36.entrance.R.sessionShown = {};
      B36.actions.b04first();
      for (let i = 0; i < 4000 && boss36.debug().state !== 'idle'; i++) update(1, 16.667);
      const out = { state: boss36.debug().state, t1: boss36.debug().entrance.talks.rpg036_stage1, rpg: !!rpgActive };
      rpgSetMode(mode);
      out.policies = ['rpg036_stage1', 'rpg036_stage1b', 'rpg036_stage3'].map(id => rpgBuildScene(id).policy);
      out.oldSlot = rpgBuildScene('rpg036_trickster_intro');
      return out;
    });
    assert.equal(r.state, 'idle'); assert.equal(r.rpg, false); assert.equal(r.t1.skipped, 'mode-off');
    assert.deepEqual(r.policies, ['bossIntro', 'bossIntro', 'bossIntro']); assert.equal(r.oldSlot, null);
    assert.deepEqual(errors, []);
  });

  await t.test('phone: on-screen buttons do nothing during the entrance; the RPG pages close by tapping', async () => {
    const { context: c2, page: p2, errors: e2 } = await arena(browser, true);
    await p2.waitForFunction(() => boss36.debug().state === 'merchantWalk', undefined, { timeout: 6000 });
    const cdp = await c2.newCDPSession(p2), b = await p2.locator('#btn-left').boundingBox();
    const x0 = await p2.evaluate(() => player.x);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 0, x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
    await p2.waitForTimeout(400);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert.ok(await p2.evaluate(x => Math.abs(player.x - x) < 2, x0), '◀ ignored');
    for (let i = 0; i < 400 && await p2.evaluate(() => boss36.debug().state !== 'idle'); i++) {
      if (await p2.evaluate(() => !!rpgActive)) await closeRpg(p2, true); else await p2.waitForTimeout(100);
    }
    assert.equal(await p2.evaluate(() => boss36.debug().state), 'idle');
    assert.deepEqual(e2, []);
    await c2.close();
  });
});
