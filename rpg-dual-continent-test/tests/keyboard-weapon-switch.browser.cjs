'use strict';
const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const { resolve } = require('node:path');
const { test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { serveCheckout } = require('./chapter3-static-fixture.cjs');

const origin = 'http://127.0.0.1:8482';
const query = 'guest=1&sandbox=1&devtools=1';

async function withAdventure(entry, exercise) {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] });
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin || !url.pathname.endsWith('/chapter3-temple.js')) return serveCheckout(route, origin);
      const source = await readFile(resolve(__dirname, '../chapter3-temple.js'), 'utf8');
      // Seed inventory and takeoff location without walking the whole temple for each input assertion.
      const fixture = `
        window.seedTempleTabTest = item => {
          scene='under';landed=true;
          templeState().vendorMet=true;
          p={x:SHOP+50,y:470,vx:0,vy:0,ground:true,face:1,run:false};
          playerInventory.roundBalloon=20;unlocked.He=true;tankGas.He=100;stock.He=8;sizes.He=Array(8).fill(1);
          selectGear(item);
        };
      `;
      return route.fulfill({ contentType: 'application/javascript',
        body: source.replace('window.startTempleIntegration=begin;', fixture + 'window.startTempleIntegration=begin;') });
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin + '/' + entry);
    await page.evaluate(() => { advIntroChecked = true; });
    await page.locator('#btn-start-gate-go').click({ timeout: 90000 });
    await exercise(page, context);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

function syntheticTab(page, { repeat = false, shiftKey = false } = {}) {
  return page.evaluate(opts => {
    const event = new KeyboardEvent('keydown', { code: 'Tab', key: 'Tab', bubbles: true, cancelable: true, ...opts });
    document.activeElement.dispatchEvent(event);
    return event.defaultPrevented;
  }, { repeat, shiftKey });
}

async function leaveTabHeld(page, context) {
  await page.evaluate(() => {
    window.tabTestBlurred = false;
    window.addEventListener('blur', () => { window.tabTestBlurred = true; }, { once: true });
  });
  const other = await context.newPage();
  await other.bringToFront();
  // Some headless Chrome builds do not change document focus on bringToFront.
  await page.evaluate(() => {
    if (!window.tabTestBlurred) window.dispatchEvent(new Event('blur'));
  });
  await other.keyboard.up('Tab');
  await page.bringToFront();
  await page.waitForFunction(() => document.hasFocus());
  await other.close();
}

function slot(page) { return page.evaluate(() => activeSlot); }

for (const [name, entry] of [
  ['Universe Adventure entry', 'rpg-continent1-universe/?' + query],
  ['Standalone 3-4 entry', 'rpg-dual-continent-test/?' + query + '&ch3test=start'],
]) for (const fullscreen of [true, false]) {
  const mode = fullscreen ? 'fullscreen' : 'windowed';
  test(name + ' / ' + mode, { timeout: 150000 }, () => withAdventure(entry, async (page, context) => {
    await page.waitForFunction(() => {
      if (assetGateActive || isGameStartGateActive()) return false;
      if (rpgActive) rpgClose('skipped');
      return gameState === 'playing' || h2IsOpen();
    }, undefined, { timeout: 90000 });
    await page.evaluate(() => {
      if (rpgActive) rpgClose('skipped');
      // Fix the level and inventory after the real entry gate, with no live backend.
      if (h2IsOpen()) closeHomeScreen();
      // This fixture opens its own explicit RPG scenes below.
      rpgOnAttemptStart();
      window.rpgUpdate = () => {};
      gameState = 'playing';
      equippedSword.id = equippedSword.id || 'test-sword';
      equippedHammer.id = equippedHammer.id || 'test-hammer';
      equippedSword.currentDur = equippedHammer.currentDur = 10;
      equippedUmbrella.id = null;
      activeSlot = 'sword';
      player.hp = 3;
      player.invincible = 0;
      const sentinel = document.createElement('button');
      sentinel.id = 'focus-before';
      sentinel.textContent = 'Test focus';
      document.getElementById('game-wrapper').prepend(sentinel);
    });
    if (fullscreen) {
      await page.evaluate(() => document.getElementById('focus-before').onclick = () =>
        document.getElementById('game-wrapper').requestFullscreen());
      await page.locator('#focus-before').click();
      await page.waitForFunction(() => document.fullscreenElement?.id === 'game-wrapper');
    }
    await page.locator('#focus-before').focus();
    await page.keyboard.down('Tab');
    assert.equal(await slot(page), 'sword', JSON.stringify(await page.evaluate(() => ({
      gameState, rpg: rpgActive?.id, gate: assetGateActive, focus: document.hasFocus(), hp: player.hp,
      sword: equippedSword.id, hammer: equippedHammer.id, invincible: player.invincible, home: h2IsOpen()
    }))));
    await page.keyboard.down('Tab');
    assert.equal(await slot(page), 'sword');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'focus-before');
    await page.keyboard.up('Tab');
    assert.equal(await slot(page), 'hammer');
    await page.keyboard.press('Digit1');
    assert.equal(await slot(page), 'sword');
    await page.keyboard.down('z');
    assert.equal(await page.evaluate(() => !!keys.KeyZ), true);
    await page.keyboard.up('z');

    // Fix a blocking state and dispatch in the same task, before the game advances.
    for (const playerState of [{ hp: 0 }, { invincible: 90 }]) {
      assert.deepEqual(await page.evaluate(state => {
        const original = { hp: player.hp, invincible: player.invincible };
        Object.assign(player, state);
        const down = new KeyboardEvent('keydown', { code: 'Tab', bubbles: true, cancelable: true });
        document.activeElement.dispatchEvent(down);
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Tab' }));
        Object.assign(player, original);
        return [down.defaultPrevented, activeSlot];
      }, playerState), [true, 'sword']);
    }
    await page.evaluate(() => rpgOpen({ id: 'test-tab-rpg', requirePages: true, pages: [
      { sp: 'balloonv', text: 'Test', instant: true, options: [{ action: 'a', label: 'A' }, { action: 'b', label: 'B' }] }
    ] }));
    for (const [key, expected] of [['Tab', 'a'], ['Tab', 'b'], ['Tab', 'a'], ['Shift+Tab', 'b']]) {
      await page.keyboard.press(key);
      assert.equal(await page.evaluate(() => document.activeElement.dataset.act), expected);
    }
    assert.equal(await slot(page), 'sword');
    await page.evaluate(() => { rpgClose('skipped'); pauseGame(); });
    assert.equal(await syntheticTab(page), false);
    await page.evaluate(() => resumeGame());
    for (const id of ['vb-frame-wrap', 'wam-frame-wrap']) {
      await page.evaluate(id => {
        const overlay = document.createElement('div');
        overlay.id = id;
        overlay.className = 'is-open';
        document.body.append(overlay);
      }, id);
      assert.equal(await syntheticTab(page), false);
      await page.evaluate(id => document.getElementById(id).remove(), id);
    }
    await page.evaluate(() => rpgOpen({ id: 'balloon-dice-invite', pages: [
      { sp: 'balloonv', text: 'Dice', instant: true, options: [{ action: 'dice', label: 'Roll' }] }
    ] }));
    assert.equal(await syntheticTab(page), false);
    await page.evaluate(() => rpgClose('skipped'));

    await page.keyboard.down('Tab');
    assert.equal(await slot(page), 'sword');
    await leaveTabHeld(page, context);
    assert.equal(await slot(page), 'sword');
    await page.evaluate(() => { if (gameState === 'paused' && !rpgActive) resumeGame(); });
    assert.equal(await syntheticTab(page, { repeat: true }), true);
    assert.equal(await slot(page), 'sword');
    await page.keyboard.up('Tab');
    await page.keyboard.press('Tab');
    assert.equal(await slot(page), 'hammer');
    await page.evaluate(() => openHomeScreen('normal'));
    assert.equal(await syntheticTab(page), false);
  }));
}

test('3-5 tap, long press, card focus and tab restoration', { timeout: 140000 }, () =>
  withAdventure('rpg-dual-continent-test/?' + query + '&ch3test=3-5', async (page, context) => {
    await page.waitForFunction(() => document.getElementById('game-wrapper').classList.contains('c35-active'));
    const gear = page.locator('#c35-gearStatus');
    const equipment = page.locator('#c35-equipment');
    const initial = await gear.innerText();
    await page.keyboard.down('Tab');
    await page.keyboard.up('Tab');
    await page.waitForFunction(initial => document.getElementById('c35-gearStatus').innerText !== initial, initial);
    await page.keyboard.press('1');
    await page.waitForFunction(initial => document.getElementById('c35-gearStatus').innerText === initial, initial);

    await page.keyboard.down('Tab');
    await leaveTabHeld(page, context);
    assert.equal(await syntheticTab(page, { repeat: true }), true);
    await page.keyboard.up('Tab');
    assert.equal(await gear.innerText(), initial);
    assert.equal(await equipment.isVisible(), false);

    await page.keyboard.down('Tab');
    await equipment.waitFor();
    await page.keyboard.down('Tab');
    await page.keyboard.up('Tab');
    assert.equal(await gear.innerText(), initial);
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.getElementById('c35-equipment').contains(document.activeElement)), true);
    await page.keyboard.press('Escape');
    assert.equal(await equipment.isVisible(), false);
    await page.evaluate(() => pauseGame());
    assert.equal(await syntheticTab(page), false);
    await page.evaluate(() => resumeGame());

    for (const [item, action] of [['tankHe', '充氣'], ['ballHe', '浮']]) {
      await page.evaluate(item => window.seedTempleTabTest(item), item);
      await page.waitForFunction(action => document.getElementById('btn-attack').textContent === action, action);
      await page.keyboard.down('z');
      if (item === 'tankHe') await page.locator('#c35-chargeMeter').waitFor();
      await page.keyboard.press('Tab');
      assert.equal(await equipment.isVisible(), false);
      assert.equal(await page.locator('#btn-attack').innerText(), action);
      await page.keyboard.up('z');
    }
  }));
