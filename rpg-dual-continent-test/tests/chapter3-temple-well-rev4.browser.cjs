'use strict';
const assert = require('node:assert/strict');
const { mkdir, readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { serveCheckout } = require('./chapter3-static-fixture.cjs');

const origin = 'http://127.0.0.1:8534';
const url = origin + '/rpg-dual-continent-test/?guest=1&sandbox=1&devtools=1&ch3test=3-5';
const probe = `
window.templeWellTest = {
  state() {
    const saved=templeState();
    return {x:p.x,y:p.y,ground:p.ground,running:p.run,dogY:dog.y,floor,scene,landed,
      wellOpened:!!saved.wellOpened,firstLandingSeen:!!saved.firstLandingSeen,
      travel:wellTravel&&{...wellTravel},stock:stock.He,wellFlying,
      trap:HALL_TRAP,exit:HALL_EXIT,hayTop:WELL_HAY_TOP};
  },
  renderAudit() {
    const calls=[];
    const drawImage=g.drawImage;
    g.drawImage=function(image,...args){
      const art=['groundCenter','wellEntrance','well_hay_cover','well_landing_hay']
        .find(key=>image===img[key]);
      if(art) calls.push({art,args});
      return drawImage.call(this,image,...args);
    };
    try { window.draw(); } finally { g.drawImage=drawImage; }
    return calls;
  },
  supplyHelium() {
    // Isolate well heat from the nearby hydrogen bottle discovery dialog.
    unlocked.H=true;
    tankGas.H=TANK_MAX;
    sizes.He=Array(16).fill(1);
    stock.He=sizes.He.length;
  }
};
`;

async function screenshot(page, name) {
  const evidence = process.env.TEMPLE_EVIDENCE;
  if (!evidence) return;
  await mkdir(evidence, { recursive: true });
  await page.screenshot({ path: join(evidence, name+'.png'), animations: 'disabled' });
}

async function finishDialogue(page, id) {
  for (let i = 0; i < 32 && await page.evaluate(expected => rpgActive?.id === expected, id); i++) {
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(55);
  }
  assert.notEqual(await page.evaluate(() => rpgActive?.id), id);
}

test('Revision 4 well seams, fresh trap, landing, balloon return, and saved open well', { timeout: 95000 }, async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    let wellRequests = 0;
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith('/temple_well_entrance_integrated_v2.png') && ++wellRequests === 1)
        return route.fulfill({ status: 503 });
      if (path.endsWith('/chapter3-temple.js')) {
        const body = await readFile(require.resolve('../chapter3-temple.js'), 'utf8');
        const entry = 'window.startTempleIntegration=begin;';
        assert.ok(body.includes(entry));
        return route.fulfill({ contentType: 'application/javascript', body: body.replace(entry, probe+entry) });
      }
      return serveCheckout(route, origin);
    });
    async function boot() {
      await page.goto(url);
      await page.locator('#btn-start-gate-go').click({ timeout: 45000 });
      await page.waitForFunction(() => document.querySelector('.c35-active') && SFX.ctx?.state === 'running');
      await page.evaluate(() => { rpgSetMode('first'); SFX.logOn = true; });
    }
    const state = () => page.evaluate(() => templeWellTest.state());
    const calls = () => page.evaluate(() => templeWellTest.renderAudit());
    const soundEvents = key => page.evaluate(key => SFX.log.filter(event => event.key === key).map(event => event.type), key);
    async function approachWell() {
      await page.keyboard.down('ArrowRight');
      await page.waitForFunction(() => templeWellTest.state().x > 1040, undefined, { timeout: 15000 });
      await page.keyboard.up('ArrowRight');
      await page.waitForFunction(() => !templeWellTest.state().running);
    }

    await boot();
    assert.equal(wellRequests, 2);
    assert.equal((await state()).wellOpened, false);
    assert.equal((await state()).firstLandingSeen, false);
    await approachWell();
    const { y, dogY, floor, ground } = await state();
    assert.deepEqual([y, dogY, ground], [floor, floor, true]);
    const render = await calls();
    const scale = 110/422;
    const close = (actual,expected) => assert.ok(Math.abs(actual-expected)<.001);
    const cap = render.filter(({ art }) => art === 'wellEntrance').map(({args}) => args);
    const wings=cap.filter(args=>args[1]===48);
    const shaft=cap.filter(args=>args[1]===0);
    assert.equal(wings.length,2);
    assert.equal(shaft.length,2);
    for(const [,sy,sw,sh,,dy,dw,dh] of cap){
      close(dw,sw*scale);
      close(dh,sh*scale);
      close(dy,sy===0?floor-44*scale:floor);
    }
    const left=wings[0][4], right=wings[1][4]+wings[1][6];
    const tiles = render.filter(({ art }) => art === 'groundCenter').map(({ args }) => args);
    assert.ok(tiles.some(tile => Math.abs(tile[4]+tile[6]-left)<.001));
    assert.ok(tiles.some(tile => Math.abs(tile[4]-right)<.001));
    assert.ok(tiles.every(([,,sw,sh,dx,dy,dw,dh])=>dy===floor&&
      (dx+dw<=left+.001||dx>=right-.001)&&Math.abs(dw/sw-scale)<.001&&Math.abs(dh/sh-scale)<.001));
    assert.equal(render.filter(({ art }) => art === 'well_hay_cover').length, 1);
    await screenshot(page, '01-surface-seams-and-intact-trap');

    await page.keyboard.down('ArrowRight');
    await page.waitForFunction(() => rpgActive?.id === 'c35:trap');
    await page.keyboard.up('ArrowRight');
    const broken = await state();
    assert.ok(broken.x >= broken.trap && broken.x < broken.exit && broken.y > broken.floor);
    assert.ok(!broken.ground && broken.wellOpened);
    assert.equal((await calls()).some(({ art }) => art === 'well_hay_cover'), false);
    assert.deepEqual(await soundEvents('c35TrapBreak'), ['play']);
    await page.waitForFunction(() => rpgTypeDone);
    await screenshot(page, '02-trap-triggered');
    await finishDialogue(page, 'c35:trap');
    await page.waitForFunction(() => {
      const travel = templeWellTest.state().travel;
      return travel?.direction === 1 && travel.position >= 96;
    });
    await screenshot(page, '03-falling-through-well');
    await page.waitForFunction(() => rpgActive?.id === 'c35:landing');
    const landing = await state();
    assert.deepEqual([landing.scene, landing.landed, landing.y, landing.dogY, landing.firstLandingSeen],
      ['under', true, landing.hayTop, landing.hayTop, true]);
    assert.equal((await calls()).some(({ art }) => art === 'well_landing_hay'), true);
    assert.deepEqual(await soundEvents('c35FallScream'), ['play','voiceStop']);
    assert.deepEqual(await soundEvents('c35HayLanding'), ['play']);
    await finishDialogue(page, 'c35:landing');
    await page.evaluate(() => {
      rpgSetMode('off');
      if (rpgActive) rpgClose('finished');
      templeWellTest.supplyHelium();
    });
    await screenshot(page, '04-underground-hay-landing');

    await page.keyboard.press('7');
    await page.keyboard.down('z');
    await page.waitForFunction(() => templeWellTest.state().wellFlying && templeWellTest.state().stock === 15);
    await screenshot(page, '05-helium-ascent');
    await page.waitForFunction(() => templeWellTest.state().travel?.direction === -1);
    await page.waitForFunction(() => templeWellTest.state().travel?.position <= 126);
    await screenshot(page, '06-return-through-opening');
    await page.waitForFunction(() => rpgActive?.id === 'c35:returned');
    await page.keyboard.up('z');
    await finishDialogue(page, 'c35:returned');
    const returned = await state();
    assert.deepEqual([returned.scene, returned.y, returned.dogY, returned.ground], ['hall', floor, floor, true]);
    assert.ok(returned.x > returned.exit);
    await screenshot(page, '07-return-on-surface');

    // Reload the same guest storage, rather than reopening through a QA scenario.
    await boot();
    const saved = await state();
    assert.ok(saved.wellOpened && saved.firstLandingSeen);
    await approachWell();
    assert.equal((await calls()).some(({ art }) => art === 'well_hay_cover'), false);
    await screenshot(page, '08-saved-well-remains-open');
    await page.keyboard.down('ArrowRight');
    await page.waitForFunction(() => templeWellTest.state().travel?.direction === 1);
    await page.keyboard.up('ArrowRight');
    await page.waitForFunction(() => templeWellTest.state().scene === 'under' && !templeWellTest.state().travel);
    assert.equal(await page.evaluate(() => rpgActive), null);
    assert.deepEqual(await soundEvents('c35TrapBreak'), []);
    assert.deepEqual(await soundEvents('c35HayLanding'), ['play']);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
