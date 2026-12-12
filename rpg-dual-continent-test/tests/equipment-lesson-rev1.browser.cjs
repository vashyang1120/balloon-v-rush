'use strict';

const assert = require('node:assert/strict');
const { mkdir } = require('node:fs/promises');
const { test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { serveCheckout } = require('./chapter3-static-fixture.cjs');

const origin = 'http://127.0.0.1:8481';
const scene = 'rpg011_equipment_controls';

for (const scenario of [
  { dir: 'rpg-continent1-universe', mobile: false, legacy: false },
  { dir: 'rpg-continent1-universe', mobile: true, legacy: true },
  { dir: 'rpg-dual-continent-test', mobile: false, legacy: true },
  { dir: 'rpg-dual-continent-test', mobile: true, legacy: false },
]) {
  const { dir, mobile, legacy } = scenario;
  const label = (dir === 'rpg-continent1-universe' ? 'universe' : 'dual') + (mobile ? '-touch' : '-keyboard');
  test('1-3 equipment lesson ' + label, { timeout: 90000 }, async () => {
    const browser = await chromium.launch({ args: ['--no-sandbox'] });
    try {
      const context = await browser.newContext(mobile
        ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }
        : { viewport: { width: 1280, height: 720 } });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await context.route('**/*', route => serveCheckout(route, origin));
      await page.goto(origin + '/' + dir + '/?guest=1&sandbox=1');
      await page.evaluate(() => { window.advIntroShouldPlay = () => false; });
      const go = page.locator('#btn-start-gate-go');
      if (mobile) await go.tap({ timeout: 45000 }); else await go.click({ timeout: 45000 });
      await page.waitForFunction(() => !assetGateActive && !gameStartGateActive);
      await page.evaluate(legacy => {
        advIntroChecked = true;
        if (rpgActive) rpgClose('reset');
        rpgOnAttemptStart();
        rpgSetMode('first');
        currentLevelIndex = getLevelIndexByStageId('1-3');
        loadLevel(currentLevelIndex);
        gameState = 'playing';
        activeSlot = 'sword';
        adventureTestLoadoutActive = false;
        Object.assign(equippedSword, { id: 'basicSword', currentDur: 10, maxDur: 10 });
        Object.assign(equippedHammer, { id: 'basicHammer', currentDur: 10, maxDur: 10 });
        if (legacy) rpgMarkSeen('rpg011_hammer_crafted', 'finished');
        elapsedSec = 1;
        lastTime = 0;
      }, legacy);
      await page.waitForFunction(id => rpgActive?.id === id, scene);
      const current = () => page.evaluate(() => adventureEquipmentKeyboard.lessonStep()?.event);
      const snap = async name => {
        if (!process.env.TEMPLE_EVIDENCE) return;
        await mkdir(process.env.TEMPLE_EVIDENCE, { recursive: true });
        await page.screenshot({ path: process.env.TEMPLE_EVIDENCE + '/lesson-' + label + '-' + name + '.png' });
      };
      const cdp = mobile ? await context.newCDPSession(page) : null;
      const switchPress = async (delay = 0) => {
        if (!mobile) {
          await page.keyboard.down('Tab');
          if (delay) await page.waitForTimeout(delay);
          await page.keyboard.up('Tab');
          return;
        }
        const focus = page.locator('#rpg-overlay .rpg-btnfocus.equipment-lesson-focus');
        await focus.waitFor({state:'visible'});
        await page.waitForFunction(() => {
          const target = document.querySelector('#rpg-overlay .rpg-btnfocus.equipment-lesson-focus');
          if (!target) return false;
          const {x,y,width,height}=target.getBoundingClientRect();
          return target.contains(document.elementFromPoint(x+width/2,y+height/2));
        });
        const control=await focus.boundingBox();
        assert.ok(control && control.width>0);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: control.x + control.width / 2, y: control.y + control.height / 2 }] });
        if (delay) await page.waitForTimeout(delay);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      };

      function waitStep(event) {
        return page.waitForFunction(event => adventureEquipmentKeyboard.lessonStep()?.event === event,event);
      }
      const advanceRpg = async () => {
        const next = page.locator('#rpg-overlay .rpg-box > .rpg-next');
        await next.waitFor();
        // The dialogue ignores input briefly to avoid consuming an action from gameplay.
        await page.waitForFunction(() => performance.now() - rpgOpenedAt >= 250);
        for(let i=0;i<2;i++) {
          if(!await next.isVisible())break;
          if(mobile)await next.tap({force:true});
          else await page.keyboard.press('Enter');
        }
      };
      assert.equal(await current(), legacy ? 'open' : undefined);
      if (!legacy) {
        await page.keyboard.press('Tab');
        assert.equal(await current(), undefined);
        await advanceRpg();
        await waitStep('cycle');
        await snap('cycle');
        if (!mobile) assert.equal(await page.locator('#rpg-overlay .rpg-hudfocus').isVisible(),true);
        await switchPress();
        await page.waitForFunction(() => activeSlot === 'hammer' && rpgPageIdx === 2);
        await advanceRpg();
        await waitStep('open');
      }
      await switchPress();
      await switchPress(160);
      assert.equal(await current(), 'open');
      await snap('hold');
      await switchPress(540);
      await waitStep('pick');
      await snap('pick');
      const cards = page.locator('#adventure-equipment-cards');
      await page.evaluate(() => window.dispatchEvent(new Event('blur')));
      assert.equal(await cards.isVisible(), true);
      assert.equal(await current(), 'pick');
      assert.deepEqual(await cards.locator('[data-gear]').evaluateAll(els => els.map(el => el.dataset.gear)), ['sword', 'hammer']);
      async function pick(id) {
        const target = cards.locator('[data-gear="' + id + '"] button');
        if (mobile) await target.tap(); else { await target.focus(); await page.keyboard.press('Enter'); }
      }
      await pick('sword');
      assert.equal(await current(), 'pick');
      if(mobile)await cards.getByRole('button',{name:'關閉裝備'}).tap();
      else await page.keyboard.press('Escape');
      assert.equal(await cards.isVisible(),false);
      assert.equal(await current(),'pick');
      await switchPress(540);
      assert.equal(await cards.isVisible(),true);
      assert.equal(await current(),'pick');
      await pick('hammer');
      assert.equal(await page.evaluate(() => activeSlot), 'hammer');
      if (!legacy) {
        await page.waitForFunction(() => rpgActive?.pages[rpgPageIdx]?.focusHud);
        await snap('durability');
      }
      for (let i = 0; i < 10 && await page.evaluate(() => !!rpgActive); i++) await page.keyboard.press('Enter');
      await page.waitForFunction(id => rpgIsSeen(id) && !rpgActive, scene);
      assert.equal(await page.evaluate(() => equippedHammer.currentDur), 10);
      assert.equal(await page.evaluate(() => { rpgOnAttemptStart(); return rpgHammerTutorialDue(); }), false);
      assert.deepEqual(errors, []);
      await cdp?.detach();
    } finally {
      await browser.close();
    }
  });
}
