'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFile, mkdir, writeFile } = require('node:fs/promises');
const { resolve } = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { serveCheckout } = require('./chapter3-static-fixture.cjs');

const origin = 'http://127.0.0.1:8487';
const url = origin + '/rpg-dual-continent-test/?guest=1&sandbox=1&devtools=1&ch3test=3-5';
const evidence = process.env.TEMPLE_EVIDENCE;

async function snap(page, name) {
  if (!evidence) return;
  await mkdir(evidence, { recursive: true });
  await page.screenshot({ path: resolve(evidence, name + '.png') });
}

test('Temple gas tutorial, touch shop, heat and reload-safe medical recovery', { timeout: 125000 }, async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  try {
    const context = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
    await context.route('**/*', async route => {
      const request = new URL(route.request().url());
      if (request.origin !== origin || !request.pathname.endsWith('/chapter3-temple.js')) return serveCheckout(route, origin);
      const source = await readFile(resolve(__dirname, '../chapter3-temple.js'), 'utf8');
      const fixture = `
        window.templeQA = {
          location(x, y=470) { scene='under';landed=true;p.x=x;p.y=y;p.vx=0;p.vy=0;p.ground=true;cam=Math.max(0,x-350); },
          positionAtWell() { p.x=(HALL_TRAP+HALL_EXIT)/2;p.y=floor+.5;p.vx=0;p.vy=2;p.ground=false; },
          canSwitchGear() { return canSwitch(); },
          vendorLocation() { this.location(SHOP+80); },
          stock(type, values) { sizes[type]=values;stock[type]=values.length; },
          get() { return { hp:player.hp, gear, mode, rounds:availableRounds(), tankGas:{...tankGas}, count:{...stock}, state:structuredClone(templeState()) }; },
          holdHeat(type) { gear='ball'+type; flightGas=type; flightCount=stock[type]; attached=true; fireSeen=new Set(); keys.float=true; heatCheck(p.y,p.x); },
          vitals(health,money) {player.hp=health;playerInventory.coins=money;},
          openRecoveredVendor() { scene='under';landed=true;play();this.vendorLocation();merchant(); },
          music() {const a=templeMusic.get(currentTempleTrack);return {track:currentTempleTrack,playing:!!a&&!a.paused,ready:a?.readyState||0};},
          supply(amount) { playerInventory.roundBalloon=amount; },
          tank(type, value) { unlocked[type]=true; tankGas[type]=value; },
          chargeAt(amount) {
            selectGear('tankH');chargePractice=false;
            beginInflate();charge=amount;finishInflate();collectInflatedBalloon();
          },
          spendLocalCoin() {
            const item=items.find(item=>item.x===125);
            const value=coinValue(item);
            collectedCoins.set(item,value);
            purchase(2,()=>true);
            return coinValue(item);
          },
          stageCoinAfterReset() { return coinValue(items.find(item=>item.x===125)); },
          goodCharge() { return GOOD_MIN+(GOOD_MAX-GOOD_MIN)/2; },
          burstCharge() { return BURST_CHARGE; }
        };
        window.playTempleTestHeat = type => {
          play();templeQA.location(3240,330);templeQA.stock(type,[1,1]);templeQA.holdHeat(type);
        };
      `;
      return route.fulfill({ contentType: 'application/javascript', body: source.replace('window.startTempleIntegration=begin;', fixture + 'window.startTempleIntegration=begin;') });
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const boot = async () => {
      await page.goto(url);
      await page.locator('#btn-start-gate-go').tap({ timeout: 45000 });
      await page.waitForFunction(() => window.templeQA && document.querySelector('.c35-active') &&
        (gameState === 'playing' || gameState === 'failed'));
    };
    const state = () => page.evaluate(() => templeQA.get());
    const dismiss = async () => {
      for (const label of [/查看氣瓶/, /開始練習/, /繼續探索/]) {
        const choice = page.getByRole('button', { name: label }).first();
        if (await choice.isVisible()) { await choice.tap({ force: true }); return; }
      }
      const close = page.locator('#btn-discovery-item-close');
      if (await close.isVisible()) { await close.tap(); return; }
      const next = page.locator('#rpg-overlay .rpg-box > .rpg-next:not([hidden])');
      if (await next.isVisible()) { await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); }
    };
    const playingTrack=track=>page.waitForFunction(track=>templeQA.music().track===track&&templeQA.music().playing&&templeQA.music().ready>=2,track,{timeout:12000});
    await boot();
    await playingTrack('hall');
    // Reach the actual new-save trap and landing before exercising the underground fixtures.
    await page.evaluate(()=>templeQA.positionAtWell());
    await page.waitForFunction(()=>rpgActive?.id==='c35:trap');
    await page.evaluate(()=>rpgClose('finished'));
    await page.waitForFunction(()=>rpgActive?.id==='c35:landing');
    assert.equal((await state()).state.firstLandingSeen,true);
    assert.equal((await state()).state.wellOpened,true);
    await page.evaluate(()=>rpgClose('finished'));
    await page.evaluate(() => { templeQA.supply(15); templeQA.location(1190); });
    await page.waitForFunction(() => rpgActive?.id?.includes('dog') || isDiscoveryItemModalOpen() || rpgActive?.id === 'c35:discovery-H');
    // Discovery RPG intentionally pauses BGM; verify the pause rather than waiting for playback before dismissing it.
    await page.waitForFunction(() => gameState === 'paused' && !templeQA.music().playing);
    let teaching = false;
    for (let i = 0; i < 28 && !teaching; i++) {
      teaching = await page.locator('#rpg-overlay .rpg-name').innerText().then(name => name.includes('星靈'));
      if (teaching) break;
      await dismiss();
      await page.waitForTimeout(70);
    }
    assert.equal(teaching, true);
    await snap(page, 'mobile-gas-tutorial');
    for (let i = 0; i < 25 && (await state()).mode !== 'play'; i++) {
      if(await page.evaluate(()=>adventureEquipmentKeyboard.lessonStep()?.event==='cycle')){
        await page.locator('#rpg-overlay .rpg-btnfocus').tap();
      }else await dismiss();
      await page.waitForTimeout(60);
    }
    assert.equal((await state()).tankGas.H > 0, true);
    assert.equal((await state()).mode, 'play');
    await playingTrack('under');
    const cdp = await context.newCDPSession(page);
    const attack = await page.locator('#btn-attack').boundingBox();
    await cdp.send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[{ x:attack.x+attack.width/2, y:attack.y+attack.height/2 }] });
    await page.waitForFunction(() => parseFloat(document.querySelector('#c35-chargeMeter .chargeMark').style.bottom)>47);
    await cdp.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
    await snap(page,'mobile-practice-inflation');
    await page.waitForFunction(()=>c2EventSeen('c35-charge-tutorial'));
    await page.evaluate(() => { rpgClose('reset'); if (isDiscoveryItemModalOpen()) closeDiscoveryItemModal(); });
    await page.evaluate(() => templeQA.vendorLocation());
    // The repositioned merchant is near a dog treasure. Resolve that discovery normally before opening the shop.
    for (let i=0; i<24; i++) {
      const id=await page.evaluate(()=>rpgActive?.id);
      if(id==='c35:vendor-first')break;
      if(id?.startsWith('rpg006') || await page.locator('#btn-discovery-item-close').isVisible()) await dismiss();
      await page.waitForTimeout(80);
    }
    await page.waitForFunction(() => rpgActive?.id === 'c35:vendor-first');
    await page.evaluate(() => rpgClose('finished'));
    await page.locator('#c35-shop').waitFor();
    await playingTrack('merchant');
    const merchantPatch=page.locator('#c35-shop .h2-row').filter({hasText:'愛心貼布'});
    assert.match(await merchantPatch.innerText(), /價格 \$20.*恢復 1 HP/);
    assert.equal(await merchantPatch.getByRole('button',{name:'生命已滿'}).isDisabled(),true);
    await page.getByRole('button',{name:/返回探索/}).tap();
    const interact=page.locator('#c35-interact');
    await interact.tap();
    await page.waitForFunction(() => rpgActive?.id === 'c35:vendor-return');
    assert.ok(!(await page.locator('#c35-hint').innerText()).includes('（E）'));
    await page.evaluate(() => {templeQA.vitals(player.maxHp-1,20);rpgClose('finished');});
    await merchantPatch.getByRole('button',{name:'購買並使用'}).tap();
    assert.equal((await state()).hp,await page.evaluate(()=>player.maxHp));
    assert.equal(await page.evaluate(()=>playerInventory.coins),0);
    await snap(page,'mobile-heart-patch');
    await page.getByRole('button',{name:/返回探索/}).tap();
    await page.waitForFunction(()=>rpgActive?.id==='c35:vendor-purchase');
    await page.evaluate(()=>rpgClose('finished'));
    await page.waitForFunction(()=>templeQA.canSwitchGear());
    const control = await page.locator('#btn-switch-weapon').boundingBox();
    await cdp.send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[{ x:control.x+control.width/2, y:control.y+control.height/2 }] });
    await page.locator('#c35-equipment').waitFor();
    await cdp.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
    await cdp.detach();
    await snap(page, 'mobile-equipment-hud');
    await page.keyboard.press('Escape');
    await snap(page, 'mobile-controls');
    const charges = await page.evaluate(() => {
      templeQA.location(1130);
      templeQA.supply(12);
      const before=templeQA.get();
      templeQA.chargeAt(0);
      const small=templeQA.get();
      templeQA.chargeAt(templeQA.goodCharge());
      const good=templeQA.get();
      templeQA.chargeAt(templeQA.burstCharge());
      const burst=templeQA.get();
      return [before.rounds-small.rounds,good.count.H-small.count.H,burst.count.H-good.count.H,burst.mode];
    });
    assert.deepEqual(charges,[1,1,0,'play']);
    assert.equal(await page.evaluate(() => templeQA.spendLocalCoin()), 22);

    // A real Tab or number event cannot equip an empty tank.
    await page.evaluate(() => templeQA.tank('He', 0));
    await page.keyboard.press('5');
    assert.notEqual((await state()).gear, 'tankHe');
    await page.evaluate(() => {
      templeQA.location(3240, 330);
      templeQA.stock('He', [1, 1]);
      templeQA.holdHeat('He');
    });
    assert.equal((await state()).count.He, 1);
    assert.notEqual((await state()).mode, 'recovery');

    await page.evaluate(() => {
      templeQA.location(3240, 330);
      templeQA.stock('H', [1, 1]);
      templeQA.holdHeat('H');
    });
    await page.waitForFunction(() => document.getElementById('c35-medical').dataset.phase === 'room');
    await playingTrack('recovery');
    await snap(page, 'mobile-medical-room');
    assert.equal((await state()).count.H, 0);
    assert.equal((await state()).state.accidents.H, 1);
    const until = (await state()).state.recovery.until;
    await boot();
    assert.equal((await state()).state.recovery.until, until);
    assert.equal(await page.evaluate(() => templeQA.stageCoinAfterReset()), 22);
    await page.locator('#c35-medical[data-phase="room"]').waitFor();
    await snap(page, 'mobile-medical-dark');
    assert.equal(await page.getByRole('button', { name: '回到神殿入口' }).isVisible(), false);
    await page.locator('#c35-medical[data-phase="portal"]').waitFor();
    await snap(page, 'mobile-recovery-portal');
    await page.getByRole('button', { name: '回到神殿入口' }).tap();
    await page.waitForFunction(() => rpgActive?.pages[0]?.text?.includes('用了氫氣球'));
    assert.equal(await page.evaluate(()=>c34Is('3-4')&&player.hp===player.maxHp),true);
    await snap(page,'mobile-retry-rpg');
    await page.evaluate(()=>rpgClose('finished'));
    await page.keyboard.down('ArrowRight');
    await page.waitForFunction(()=>document.querySelector('.c35-active'));
    await page.keyboard.up('ArrowRight');
    assert.equal((await state()).state.firstLandingSeen,true);
    await page.evaluate(() => templeQA.openRecoveredVendor());
    // An H-only accident must not disguise the merchant (Revision 7 Batch A LOCK).
    await page.waitForFunction(() => rpgActive?.id === 'c35:vendor-return');
    await page.evaluate(() => rpgClose('finished'));
    await page.locator('#c35-shop').waitFor();
    assert.equal(await page.locator('#c35-shop .h2-row').filter({hasText:'空飄氣球'}).count(),1);
    assert.ok(await page.locator('#c35-shop .h2-row').filter({hasText:'愛心貼布'}).isVisible());
    await snap(page,'mobile-normal-vendor-after-hydrogen');
    await page.getByRole('button',{name:/返回探索/}).tap();
    await page.evaluate(() => { playTempleTestHeat('U'); });
    await page.waitForFunction(() => templeQA.get().state.recovery?.reason === 'U');
    const mixed = (await state()).state;
    assert.equal(mixed.accidents.U, 1);
    assert.equal(mixed.recovery.mixed, true);
    // Only the actual U accident discloses the disguised merchant; finish the second recovery first.
    await page.locator('#c35-medical[data-phase="portal"]').waitFor();
    await page.getByRole('button', { name: '回到神殿入口' }).tap();
    await page.waitForFunction(()=>rpgActive && c34Is('3-4'));
    await page.evaluate(()=>rpgClose('finished'));
    await page.keyboard.down('ArrowRight');
    await page.waitForFunction(()=>document.querySelector('.c35-active'));
    await page.keyboard.up('ArrowRight');
    await page.evaluate(()=>templeQA.openRecoveredVendor());
    await page.waitForFunction(()=>rpgActive?.id==='c35:vendor-incident');
    await page.evaluate(()=>rpgClose('finished'));
    await page.locator('#c35-shop').waitFor();
    assert.equal(await page.locator('#c35-shop .h2-row').filter({hasText:'空飄氣球'}).count(),0);
    assert.ok(await page.locator('#c35-shop .h2-row').filter({hasText:'愛心貼布'}).isVisible());
    await snap(page,'mobile-disguised-vendor');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('3-4 requires a planned dog and settles exactly once at the temple portal', { timeout: 90000 }, async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.route('**/*', route => serveCheckout(route, origin));
    await page.goto(origin + '/rpg-dual-continent-test/?guest=1&sandbox=1&devtools=1&ch3test=3-4');
    await page.locator('#btn-start-gate-go').click({ timeout: 45000 });
    await page.waitForFunction(() => h2IsOpen());
    const departure = await page.evaluate(() => {
      playerInventory.balloonDog = { present: false, turnsLeft: 0 };
      nextBringDog = false;
      const missingDog = h2DepartCheck().fix?.focus;
      playerInventory.balloonDog = { present: true, turnsLeft: 2 };
      const missingPlan = h2DepartCheck().fix?.card;
      nextBringDog = true;
      const ready = h2DepartCheck().kind;
      h2Go();
      return [missingDog, missingPlan, ready];
    });
    assert.deepEqual(departure, ['balloonDog', 'dog', 'go']);
    await page.waitForFunction(() => !assetGateActive && c34Is() && gameState === 'playing');
    const before = await page.evaluate(() => {
      if (rpgActive) rpgClose('skipped');
      const state = { clears: c2Flow().stage34Clears || 0, turns: playerInventory.balloonDog.turnsLeft, dog: bringBalloonDog };
      SFX.logOn = true;
      SFX.log.length = 0;
      player.x = FINISH_X - player.w + 1;
      player.y = C34_LAY.y(C34_LAY.bank.h) - player.h;
      player.invincible = 0;
      cameraX = Math.min(LEVEL_LENGTH-CANVAS_W,FINISH_X-590);
      c34.camY = c34CamTarget(true);
      state.atEntrance = player.x;
      checkFinish();
      checkFinish();
      return state;
    });
    await page.waitForFunction(x => gameState==='temple-entry' && player.x>x+12 && player.vx>0, before.atEntrance);
    if(evidence){
      await mkdir(evidence,{recursive:true});
      const frame=await page.evaluate(()=>ctx.canvas.toDataURL('image/png').split(',')[1]);
      await writeFile(resolve(evidence,'desktop-portal-running.png'),Buffer.from(frame,'base64'));
    }
    await page.waitForFunction(() => document.querySelector('.c35-active'));
    assert.equal(await page.evaluate(() => SFX.log.some(entry => entry.key==='levelClear')),false);
    assert.deepEqual(await page.evaluate(() => ({
      clears: c2Flow().stage34Clears, turns: playerInventory.balloonDog.turnsLeft, dog: bringBalloonDog, home: h2IsOpen()
    })), { clears: before.clears + 1, turns: before.turns - 1, dog: true, home: false });
  } finally {
    await browser.close();
  }
});

test('Ordinary 3-4 portal preserves a learned recipe without granting a hammer', { timeout: 90000 }, async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.route('**/*', route => serveCheckout(route, origin));
    await page.goto(origin + '/rpg-dual-continent-test/index.html?guest=1&sandbox=1');
    await page.locator('#btn-start-gate-go').waitFor({ timeout: 65000 });
    await page.evaluate(() => {
      window.advIntroShouldPlay = () => false;
    });
    await page.locator('#btn-start-gate-go').click();
    await page.evaluate(async () => {
      if (rpgActive) rpgClose('qa');
      const index = getLevelIndexByStageId('3-4');
      const assets = await ensureAssetsForStage(index);
      if (!assets.ok) throw new Error('3-4 fixture failed to load');
      currentLevelIndex = index;
      loadLevel(index);
      closeHomeScreen();
      rpgOnAttemptStart();
      gameState = 'playing';
      playerInventory.unlockedRecipes.basicHammer = true;
      playerInventory.chapter1Flow.hammerRecipeDiscovered = true;
      playerInventory.craftedItems.basicHammer = 0;
      playerInventory.equippedHammerDur = 0;
      playerInventory.balloon260 = 9;
      playerInventory.roundBalloon = 7;
      playerInventory.balloonDog = { present: true, turnsLeft: 2 };
      bringBalloonDog = levelStartBringDog = true;
      initEquippedHammer();
      saveInventory();
      player.x = FINISH_X - player.w + 1;
      player.y = C34_LAY.y(C34_LAY.bank.h) - player.h;
      checkFinish();
    });
    await page.waitForFunction(() => document.querySelector('.c35-active'));
    assert.deepEqual(await page.evaluate(() => [
      c34.devBagStage, playerInventory.unlockedRecipes.basicHammer,
      playerInventory.craftedItems.basicHammer, equippedHammer.id
    ]), [undefined, true, 0, null]);
    await page.locator('#btn-pause').click();
    await page.locator('#btn-pause-guidebook').click();
    await page.locator('[data-h2-act="craft"][data-key="basicHammer"]').click();
    await page.waitForFunction(() => equippedHammer.currentDur === 6);
    assert.deepEqual(await page.evaluate(() => {
      const saved = loadInventory();
      return [saved.unlockedRecipes.basicHammer, saved.craftedItems.basicHammer, saved.balloon260, saved.roundBalloon];
    }), [true, 1, 8, 5]);
  } finally {
    await browser.close();
  }
});
