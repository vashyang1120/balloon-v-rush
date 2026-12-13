'use strict';
// 3-6 Boss B04-A — entrance presentation: arena entry, control lock / unlock, entrance, conversation slot,
// growth, battle hand-off, first entry vs retry, pause, cue / animation events.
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
  await page.goto(origin + '/rpg-dual-continent-test/?guest=1&sandbox=1&devtools=1&ch3test=3-6&bossart=v2ref');
  await page.waitForFunction(() => typeof assetBootReady !== 'undefined' && assetBootReady && window.B36 && B36.intro, undefined, { timeout: 90000 });
  const go = page.locator('#btn-start-gate-go');
  if (touch) await go.tap(); else await go.click();
  await page.waitForFunction(() => gameState === 'playing' && boss36.debug().active, undefined, { timeout: 30000 });
  return { context, page, errors };
}
const dbg = page => page.evaluate(() => { const d = boss36.debug(); return { state: d.state, t: d.t, intro: d.intro, hist: d.history.map(h => h.state), hp: d.combat && d.combat.hp }; });
const states = page => page.evaluate(() => boss36.debug().history.map(h => h.state));
const tap = async (page, key) => { await page.keyboard.down(key); await page.waitForTimeout(90); await page.keyboard.up(key); };

test('3-6 B04-A Boss entrance', { timeout: 600000 }, async t => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] });
  t.after(() => browser.close());
  const { context, page, errors } = await arena(browser, false);
  t.after(() => context.close());

  await t.test('arena entry: fade with controls locked, then free until 小V walks in', async () => {
    const d = await dbg(page);
    assert.equal(d.state, 'entry'); assert.equal(d.intro.locked, true); assert.equal(d.intro.mode, 'first'); assert.equal(d.intro.attempt, 1);
    const x0 = await page.evaluate(() => player.x);
    await page.keyboard.down('ArrowRight'); await page.waitForTimeout(250);
    const x1 = await page.evaluate(() => [player.x, boss36.debug().state]);
    await page.keyboard.up('ArrowRight');
    if (x1[1] === 'entry') assert.ok(Math.abs(x1[0] - x0) < 1, 'no movement during the entry fade');
    await page.waitForFunction(() => boss36.debug().state === 'dormant', undefined, { timeout: 3000 });
    assert.equal((await dbg(page)).intro.locked, false);
  });

  await t.test('entrance: controls locked (keys, phone buttons, Z grab), Boss appears at normal size', async () => {
    await page.evaluate(() => { B36.core.S.spawner = false; B36.core.S.balloons.length = 0; });
    await page.keyboard.down('ArrowRight');
    await page.waitForFunction(() => boss36.debug().state === 'intro', undefined, { timeout: 10000 });
    const xa = await page.evaluate(() => player.x);
    await page.waitForTimeout(500);                                  // still holding → right
    const r = await page.evaluate(() => ({ x: player.x, locked: boss36.debug().intro.locked, pose: boss36.debug().pose }));
    await page.keyboard.up('ArrowRight');
    assert.ok(r.locked);
    assert.ok(Math.abs(r.x - xa) < 12, 'held key does not move 小V (only the eased stop): ' + xa + ' → ' + r.x);
    assert.equal(r.pose.growth, 0); assert.ok(r.pose.visible);
    // phone buttons and Z are ignored too
    const p = await page.evaluate(() => {
      const x = player.x; mobileBtn.left = true; mobileBtn.jump = true;
      B36.core.spawnBalloon({ kind: 'blue', x: player.x + 30, y: player.y + 10 }); keys['KeyZ'] = true;
      for (let i = 0; i < 10; i++) update(1, 16.667);
      mobileBtn.left = false; mobileBtn.jump = false; keys['KeyZ'] = false;
      const out = { dx: player.x - x, vy: player.vy, hold: !!B36.core.S.hold };
      B36.core.S.balloons.length = 0; return out;
    });
    assert.ok(Math.abs(p.dx) < 2 && p.vy >= 0 && !p.hold, JSON.stringify(p));
  });

  await t.test('conversation slot: RPG pause with the labelled placeholder (no invented lines), then growth', async () => {
    await page.waitForFunction(() => rpgActive && rpgActive.id === 'rpg036_trickster_intro', undefined, { timeout: 8000 });
    const r = await page.evaluate(() => ({ gs: gameState, state: boss36.debug().state, name: document.querySelector('#rpg-overlay .rpg-name').textContent,
      text: rpgActive.pages.map(p => p.text).join(''), save: rpgActive.saveHistory, pages: rpgActive.pages.length, growth: boss36.debug().pose.growth }));
    assert.equal(r.growth, 0, 'still normal size (A23) while talking; HP bar not shown yet');
    assert.equal(r.gs, 'paused'); assert.equal(r.state, 'talk');
    assert.match(r.name, /QA 預留/); assert.match(r.text, /待 PM 提供/); assert.equal(r.save, false); assert.equal(r.pages, 1);
    if (evidence) { await mkdir(evidence, { recursive: true }); await page.screenshot({ path: evidence + '/b04-talk.png' }); }
    // the Boss does not advance while the conversation is open
    const t0 = await page.evaluate(() => boss36.debug().t); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => boss36.debug().t), t0);
    await page.waitForTimeout(200);
    await tap(page, 'Space');
    await page.waitForFunction(() => boss36.debug().state === 'grow', undefined, { timeout: 3000 });
    const d = await dbg(page);
    assert.equal(d.intro.talk.shown, true); assert.equal(d.intro.locked, true);
    assert.equal(await page.evaluate(() => rpgIsSeen('rpg036_trickster_intro')), false, 'placeholder is never stored as seen');
  });

  await t.test('pause menu during the growth freezes the presentation; resume continues', async () => {
    await page.waitForFunction(() => boss36.debug().t > 10, undefined, { timeout: 3000 });
    await page.evaluate(() => pauseGame());
    const a = await page.evaluate(() => [boss36.debug().state, boss36.debug().t, gameState]);
    await page.waitForTimeout(500);
    const b = await page.evaluate(() => [boss36.debug().state, boss36.debug().t, gameState]);
    assert.equal(a[2], 'paused'); assert.deepEqual(b, a, 'frozen while paused');
    if (evidence) await page.screenshot({ path: evidence + '/b04-grow-paused.png' });
    await page.evaluate(() => resumeGame());
    await page.waitForFunction(t0 => boss36.debug().t > t0 || boss36.debug().state !== 'grow', a[1], { timeout: 3000 });
  });

  await t.test('A01: after the growth the formal 星靈 (existing portrait / dialogue box) gives the two provisional lines', async () => {
    await page.waitForFunction(() => rpgActive && rpgActive.id === 'rpg036_spirit_tip', undefined, { timeout: 6000 });
    const r = await page.evaluate(() => ({ state: boss36.debug().state, gs: gameState, growth: boss36.debug().pose.growth,
      name: document.querySelector('#rpg-overlay .rpg-name').textContent, right: rpgActive.right, faces: rpgActive.pages.map(p => p.face), sp: rpgActive.pages.map(p => p.sp),
      texts: rpgActive.pages.map(p => p.text), portrait: rpgAssetState('star_spirit_normal') }));
    assert.equal(r.state, 'spirit'); assert.equal(r.gs, 'paused'); assert.equal(r.growth, 1, 'after the growth');
    assert.equal(r.name, '星靈'); assert.equal(r.right, 'star_spirit_normal'); assert.deepEqual(r.sp, ['spirit', 'spirit']);
    assert.equal(r.portrait, 'loaded');
    assert.deepEqual(r.texts, ['注意他武器的預警線！鎖定之後，就趕快離開攻擊範圍！', '試著利用氣球、風口和上方的火砲台，找出反擊的機會吧！']);
    assert.ok(!r.texts.join('').match(/氫|氦/), 'no hydrogen / helium answer');
    if (evidence) { await mkdir(evidence, { recursive: true }); await page.screenshot({ path: evidence + '/a01-spirit.png' }); }
    await page.waitForTimeout(300);
    await tap(page, 'Space'); await page.waitForTimeout(150); await tap(page, 'Space');
    await page.waitForTimeout(200);
    await tap(page, 'Space'); await page.waitForTimeout(150); await tap(page, 'Space');
  });

  await t.test('battle hand-off: ready banner + HP bar, then controls return and the first attack follows', async () => {
    await page.waitForFunction(() => boss36.debug().state === 'ready', undefined, { timeout: 5000 });
    const r = await page.evaluate(() => ({ locked: boss36.debug().intro.locked, hint: (document.getElementById('hint-box') || {}).textContent || '', growth: boss36.debug().pose.growth }));
    assert.ok(r.locked); assert.equal(r.growth, 1);
    if (evidence) await page.screenshot({ path: evidence + '/b04-ready.png' });
    await page.waitForFunction(() => boss36.debug().state === 'idle', undefined, { timeout: 4000 });
    assert.equal((await dbg(page)).intro.locked, false);
    const x0 = await page.evaluate(() => player.x);
    await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(300); await page.keyboard.up('ArrowLeft');
    assert.ok(await page.evaluate(x => player.x < x - 10, x0), 'controls are back');
    // A01: no QA 星靈 box before the first attack any more
    await page.waitForFunction(() => ['fireAim', 'waterAim'].includes(boss36.debug().state), undefined, { timeout: 5000 });
    assert.equal(await page.evaluate(() => !!rpgActive), false);
    const d = await dbg(page);
    assert.deepEqual(d.hist.slice(0, 8), ['entry', 'dormant', 'intro', 'talk', 'grow', 'spirit', 'ready', 'idle']);
    for (const ev of ['arenaEnter', 'introStart', 'talkStart', 'talkEnd', 'growStart', 'growMid', 'spiritStart', 'spiritEnd', 'battleReady', 'battleStart'])
      assert.ok(d.intro.events.includes(ev), ev + ' in ' + d.intro.events.join(','));
    const order = ['introStart', 'talkStart', 'talkEnd', 'growStart', 'growMid', 'spiritStart', 'spiritEnd', 'battleReady', 'battleStart'].map(e => d.intro.events.indexOf(e));
    assert.deepEqual(order, [...order].sort((a, b) => a - b), 'event order');
    assert.ok(Object.keys(d.intro.cuesMissing).length >= 5, 'missing 3-6 sounds are reported, not substituted');
  });

  await t.test('defeat → 回家整備 → 出發: retry replays the entrance, skips the conversation, resets the fight', async () => {
    await page.evaluate(() => { B36.combat.C.hp = 5; player.hp = 1; player.invincible = 0; damagePlayer(); });
    await page.waitForFunction(() => gameState === 'failed', undefined, { timeout: 3000 });
    await page.locator('#btn-go-home-failed').click();
    await page.waitForFunction(() => homeEntryMode === 'failed', undefined, { timeout: 5000 });
    await page.evaluate(() => homeGoNextLevel());                     // the home screen's 出發 button
    await page.waitForFunction(() => gameState === 'playing' && boss36.debug().state === 'entry', undefined, { timeout: 5000 });
    let d = await dbg(page);
    assert.equal(d.intro.attempt, 2); assert.equal(d.intro.mode, 'retry'); assert.equal(d.hp, 8, 'Boss HP back to full');
    assert.ok(await page.evaluate(() => player.hp > 0 && Math.abs(player.x - B36.ARENA.start.x) < 1 && !B36.core.S.hold && !B36.core.S.turret));
    await page.waitForFunction(() => boss36.debug().state === 'dormant', undefined, { timeout: 3000 });
    await page.keyboard.down('ArrowRight');
    await page.waitForFunction(() => boss36.debug().state === 'intro', undefined, { timeout: 10000 });
    await page.keyboard.up('ArrowRight');
    await page.waitForFunction(() => boss36.debug().state === 'idle', undefined, { timeout: 12000 });
    d = await dbg(page);
    assert.deepEqual(d.hist.slice(0, 8), ['entry', 'dormant', 'intro', 'talk', 'grow', 'spirit', 'ready', 'idle']);
    assert.equal(d.intro.spirit.requested, false, '星靈 not replayed on the retry (same page session, 2-4 bossIntro rule)');
    assert.equal(d.intro.talk.shown, false); assert.equal(d.intro.talk.skippedReason, 'already-shown-this-session');
    assert.equal(await page.evaluate(() => !!rpgActive), false);
  });

  await t.test('short retry option: straight to the ready banner, then the fight', async () => {
    await page.evaluate(() => { B36.actions.b04short(); B36.actions.b04retry(); });
    const d = await dbg(page);
    assert.equal(d.intro.retryMode, 'short'); assert.equal(d.state, 'ready'); assert.equal(d.intro.locked, true);
    await page.waitForFunction(() => boss36.debug().state === 'idle', undefined, { timeout: 4000 });
    await page.evaluate(() => { B36.actions.b04short(); });
  });

  await t.test('RPG display mode "off" skips the slot; PM lines would use the 2-4 bossIntro policy', async () => {
    const r = await page.evaluate(() => {
      const mode = rpgGetMode(); rpgSetMode('off');
      B36.actions.b04first();
      for (let i = 0; i < 60; i++) update(1, 16.667);                // entry
      player.x = 300;
      for (let i = 0; i < 400 && boss36.debug().state !== 'idle'; i++) update(1, 16.667);
      const out = { state: boss36.debug().state, talk: boss36.debug().intro.talk, rpg: !!rpgActive };
      rpgSetMode(mode);
      window.B36_INTRO_SCRIPT = [{ sp: 'b36qa', face: null, text: 'test' }];
      out.policy = rpgBuildScene('rpg036_trickster_intro').policy;
      delete window.B36_INTRO_SCRIPT;
      out.placeholderPolicy = rpgBuildScene('rpg036_trickster_intro').policy || null;
      return out;
    });
    assert.equal(r.state, 'idle'); assert.equal(r.rpg, false); assert.equal(r.talk.skippedReason, 'mode-off');
    assert.equal(r.policy, 'bossIntro'); assert.equal(r.placeholderPolicy, null);
    assert.deepEqual(errors, []);
  });

  await t.test('phone: entrance locks the on-screen buttons; the conversation closes by tapping', async () => {
    const { context: c2, page: p2, errors: e2 } = await arena(browser, true);
    await p2.waitForFunction(() => boss36.debug().state === 'dormant', undefined, { timeout: 4000 });
    const cdp = await c2.newCDPSession(p2);
    const b = await p2.locator('#btn-right').boundingBox();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 0, x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
    await p2.waitForFunction(() => boss36.debug().state === 'intro', undefined, { timeout: 10000 });
    const xa = await p2.evaluate(() => player.x); await p2.waitForTimeout(400);
    assert.ok(await p2.evaluate(x => Math.abs(player.x - x) < 12, xa), 'held ▶ ignored during the entrance');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p2.waitForFunction(() => rpgActive && rpgActive.id === 'rpg036_trickster_intro', undefined, { timeout: 8000 });
    await p2.waitForTimeout(400);
    await p2.locator('#rpg-overlay .rpg-next').tap({ force: true });
    await p2.waitForFunction(() => rpgActive && rpgActive.id === 'rpg036_spirit_tip', undefined, { timeout: 8000 });
    for (let i = 0; i < 6 && await p2.evaluate(() => !!rpgActive); i++) { await p2.waitForTimeout(300); await p2.locator('#rpg-overlay .rpg-next').tap({ force: true }); }
    await p2.waitForFunction(() => boss36.debug().state === 'idle', undefined, { timeout: 8000 });
    assert.deepEqual(e2, []);
    await c2.close();
  });
});
