'use strict';
const assert = require('node:assert/strict');
const { readFile, mkdir, writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { serveCheckout } = require('./chapter3-static-fixture.cjs');

const origin = 'http://127.0.0.1:8526';
const url = origin + '/rpg-dual-continent-test/?guest=1&sandbox=1&devtools=1&ch3test=3-5';
const fixture = `
window.templeMediaTest = {
  at(x,y=floor) {
    scene='under';landed=true;templeState().vendorMet=true;
    moveToSafe(x,y);cam=Math.max(0,x-420);
  },
  preloadTest(){
    return [img.mysteryBalloon?.naturalWidth,img.wallTorch?.naturalWidth,
      img.torchFlame?.naturalWidth,img.torchFlame?.naturalHeight,
      img.groundFire?.naturalWidth,img.groundFire?.naturalHeight,
      img.groundCenter?.naturalWidth,img.groundCenter?.naturalHeight];
  },
  terrainAudit(capture){
    const calls=[];
    const before={scene,cam,p,dog};
    const drawImage=g.drawImage;
    const screens=[];
    g.drawImage=function(image,...args){
      if(image===img.groundCenter)calls.push({args,scale:this.getTransform().a});
      return drawImage.call(this,image,...args);
    };
    try{
      scene='under';cam=0;
      window.draw();
      g.drawImage=drawImage;
      if(capture){
        for(const offset of [0,960,1920]){
          cam=offset;
          window.draw();
          screens.push(g.canvas.toDataURL('image/png'));
        }
      }
    }finally{
      g.drawImage=drawImage;
      ({scene,cam,p,dog}=before);
    }
    const first=calls.filter(({args})=>args[4]<2840).slice(0,7);
    return {first,screens};
  },
  flamePhase(){
    const visible=[FIRE_TORCH,...flames];
    return visible.map(({phase})=>flameFrame(phase));
  },
  returnToOpenedWell(){
    startTempleIntegration(true);
    p.x=HALL_TRAP-90;cam=p.x-380;
  },
  landedAgain(){return scene==='under'&&landed&&!wellTravel&&mode==='play'},
  seedInflation(){
    items.find(item=>item.type==='H').found=true;
    unlocked.H=true;tankGas.H=TANK_MAX;
    playerInventory.roundBalloon=20;
  },
  fundShop(){playerInventory.coins=60;},
  inflating(){return Boolean(inflating)},
  burst(){return burst>0},
  flying(){return attached&&flightGas==='U'},
  activeScream(){return Boolean(fallVoice&&!fallVoice.ended)},
  heat(type,x,y){
    this.at(x,y);play();
    sizes[type]=[1,1];stock[type]=2;
    flightGas=type;flightCount=2;attached=true;keys.float=true;
    fireSeen=new Set();hitTimer=0;
    heatCheck(p.y,p.x);
    const result={count:stock[type],recovery:mode==='recovery'};
    if(!result.recovery)releaseFlight();
    return result;
  },
  groundFrames(){
    const oldTime=t;
    const start=Math.ceil(oldTime/20)*20;
    const images=[];
    for(let index=0;index<6;index++){
      t=start+Math.ceil(index*60/9);
      window.draw();
      images.push(g.canvas.toDataURL('image/png'));
    }
    t=oldTime;
    return images;
  },
  groundContact(){
    this.at(2910,FIRE_PIT_CONTACT_Y-1);
    const before=player.hp;
    heatCheck(p.y,p.x);
    const above=player.hp;
    window.draw();
    const beforeFrame=g.canvas.toDataURL('image/png');
    p.y=FIRE_PIT_CONTACT_Y;
    heatCheck(p.y,p.x);
    const after=player.hp, safeX=p.x;
    window.draw();
    const afterFrame=g.canvas.toDataURL('image/png');
    this.at(3240,FIRE_PIT_CONTACT_Y);
    heatCheck(p.y,p.x);
    return {before,above,after,safeX,secondHp:player.hp,secondSafeX:p.x,beforeFrame,afterFrame};
  },
  torchGain(){return SFX.loops.c35Torch?.g.gain.value||0;}
};
`;

async function canvasEvidence(name, dataUrl) {
  const directory = process.env.TEMPLE_EVIDENCE;
  if (directory) {
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory,name+'.png'), Buffer.from(dataUrl.split(',')[1],'base64'));
  }
}

async function screenshot(page, name) {
  const directory = process.env.TEMPLE_EVIDENCE;
  if (!directory) return;
  await mkdir(directory, { recursive: true });
  await page.screenshot({ path: join(directory, name + '.png') });
}

test('Temple Revision 1 retries and renders official assets with playable audio and isolated events', { timeout: 100000 }, async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    let flameRequests = 0, groundRequests = 0;
    await page.route('**/*', async route => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith('/temple_torch_flame_sheet.png') && ++flameRequests === 1)
        return route.fulfill({ status: 503 });
      if (path.endsWith('/temple_ground_fire_sheet.png') && ++groundRequests === 1)
        return route.fulfill({ status: 503 });
      if (path.endsWith('/chapter3-temple.js')) {
        const body = await readFile(require.resolve('../chapter3-temple.js'), 'utf8');
        return route.fulfill({ contentType: 'application/javascript',
          body: body.replace('window.startTempleIntegration=begin;', fixture + 'window.startTempleIntegration=begin;') });
      }
      return serveCheckout(route, origin);
    });
    await page.goto(url);
    await page.locator('#btn-start-gate-go').click({ timeout: 45000 });
    await page.waitForFunction(() => document.querySelector('.c35-active') && SFX.ctx?.state === 'running');
    const sounds = ['c35Inflation','c35Explosion','c35TrapBreak','c35HayLanding','c35Torch','c35FallScream'];
    assert.deepEqual([flameRequests,groundRequests], [2,2]);
    assert.deepEqual(await page.evaluate(() => templeMediaTest.preloadTest()), [240,288,1536,1024,2172,724,1448,520]);
    assert.ok(await page.evaluate(keys => keys.every(key => SFX.status[key] === 'loaded' && SFX.buffers[key].length > 0), sounds));
    const {first,screens} = await page.evaluate(capture=>templeMediaTest.terrainAudit(capture),!!process.env.TEMPLE_EVIDENCE);
    assert.ok(first.length>=5);
    const tileWidth=1448*110/422;
    for(const [index,{args,scale}] of first.entries()){
      assert.equal(scale,1);
      assert.deepEqual(args.slice(0,4),[0,44,1448,422]);
      assert.ok(Math.abs(args[4]-index*tileWidth)<.001);
      assert.deepEqual(args.slice(5),[470,tileWidth,110]);
    }
    await Promise.all(screens.map((screen,index)=>canvasEvidence('a17-scroll-'+index,screen)));
    const fireDuration = await page.evaluate(() => SFX.buffers.c35Torch.duration);
    assert.ok(fireDuration >= 10 && fireDuration <= 15);
    await page.evaluate(() => { SFX.logOn = true; });
    const eventsFor = key => page.evaluate(key => SFX.log.filter(event => event.key === key).map(event => event.type), key);

    // A normal surface jump must remain silent. Use the existing QA entry to approach the intact cover.
    await page.keyboard.press('Space');
    assert.deepEqual(await eventsFor('c35FallScream'), []);
    await page.evaluate(() => c35LaunchQa('well-first'));
    await screenshot(page,'a17-well-ground');
    await page.keyboard.down('ArrowRight');
    await page.waitForFunction(() => rpgActive?.id === 'c35:trap');
    await page.keyboard.up('ArrowRight');
    assert.deepEqual(await eventsFor('c35TrapBreak'), ['play']);
    assert.deepEqual(await eventsFor('c35FallScream'), []);
    await page.evaluate(() => rpgClose('finished'));
    await page.waitForFunction(() => templeMediaTest.activeScream());
    await Promise.all([
      page.waitForFunction(() => Boolean(SFX.loops.c35Torch)),
      page.waitForFunction(() => rpgActive?.id === 'c35:landing')
    ]);
    assert.deepEqual(await eventsFor('c35FallScream'), ['play','voiceStop']);
    assert.deepEqual(await eventsFor('c35HayLanding'), ['play']);
    await page.evaluate(() => { rpgSetMode('off'); rpgClose('finished'); });
    await screenshot(page,'01-well-torches');
    await page.evaluate(() => templeMediaTest.returnToOpenedWell());
    await page.keyboard.down('ArrowRight');
    await page.waitForFunction(() => templeMediaTest.activeScream());
    await page.keyboard.up('ArrowRight');
    await page.waitForFunction(() => templeMediaTest.landedAgain());
    assert.equal(await page.evaluate(() => rpgActive?.id === 'c35:landing'),false);
    assert.deepEqual(await eventsFor('c35HayLanding'), ['play','play']);
    assert.deepEqual(await eventsFor('c35TrapBreak'), ['play']);
    await page.evaluate(() => { rpgClose('finished'); rpgSetMode('off'); templeMediaTest.at(1500); templeMediaTest.seedInflation(); });

    // Keyboard interactions cover release, reaching the burst threshold, and interruption.
    await page.keyboard.press('Digit4');
    for (const ending of ['release','burst','blur']) {
      await page.keyboard.down('z');
      await page.waitForFunction(() => SFX.loops.c35Inflation && templeMediaTest.inflating());
      if (ending === 'burst') await page.waitForFunction(() => templeMediaTest.burst());
      if (ending === 'blur') await page.evaluate(() => window.dispatchEvent(new Event('blur')));
      await page.keyboard.up('z');
      await page.waitForFunction(() => !SFX.loops.c35Inflation && !templeMediaTest.inflating());
    }
    assert.deepEqual(await eventsFor('c35Inflation'), ['loopStart','loopStop','loopStart','loopStop','loopStart','loopStop']);

    // Test the actual shop purchase, equipment card and held flight.
    await page.evaluate(() => { templeMediaTest.fundShop(); templeMediaTest.at(2080); });
    await page.keyboard.press('e');
    await page.waitForFunction(() => rpgActive?.id === 'c35:vendor-return');
    await page.evaluate(() => rpgClose('finished'));
    const shop = page.locator('#c35-shop');
    await shop.waitFor();
    const image = shop.locator('[data-key="0"][data-h2-act="buy"]');
    await image.waitFor();
    assert.ok(await shop.locator('img[src^="blob:"]').first().evaluate(el => el.complete && el.naturalWidth === 240));
    await screenshot(page,'02-mystery-balloon-shop');
    await image.click();
    await shop.getByRole('button', { name: /返回探索/ }).click();
    await page.keyboard.down('Tab');
    await page.locator('#c35-cards img').first().waitFor();
    await page.keyboard.up('Tab');
    const starCard = page.locator('#c35-cards button').filter({ hasText: '攤販空飄氣球' });
    assert.ok(await starCard.locator('img').evaluate(el => el.complete && el.naturalWidth === 240));
    await screenshot(page,'03-mystery-balloon-equipment');
    await starCard.click();
    await page.evaluate(() => templeMediaTest.at(1670));
    await page.keyboard.down('z');
    await page.waitForFunction(() => templeMediaTest.flying());
    await screenshot(page,'04-mystery-balloon-flight');
    await page.keyboard.up('z');

    // Position the test player beside the underground torch, then check falloff, muting and heat.
    await page.evaluate(() => templeMediaTest.at(3240,255));
    await page.waitForFunction(() => templeMediaTest.torchGain() > .14);
    const firstFrames = await page.evaluate(() => templeMediaTest.flamePhase());
    assert.ok(new Set(firstFrames).size === 6);
    await page.waitForFunction(old => templeMediaTest.flamePhase()[0] !== old, firstFrames[0]);
    await page.evaluate(() => templeMediaTest.at(3410));
    await screenshot(page,'05-underground-torch');
    await page.evaluate(() => templeMediaTest.at(3070));
    await page.waitForFunction(() => templeMediaTest.torchGain() > .12);
    assert.equal(await page.evaluate(() => Object.keys(SFX.loops).filter(key => key==='c35Torch').length), 1);
    if (process.env.TEMPLE_EVIDENCE) {
      const frames = await page.evaluate(() => templeMediaTest.groundFrames());
      assert.equal(new Set(frames).size, 6);
      await Promise.all(frames.map((frame,index) => canvasEvidence('ground-animation-'+index,frame)));
    }
    const { beforeFrame, afterFrame, ...ground } = await page.evaluate(() => templeMediaTest.groundContact());
    assert.deepEqual(ground, { before: 3, above: 3, after: 2, safeX: 2810, secondHp: 1, secondSafeX: 3070 });
    await canvasEvidence('06-ground-fire-before',beforeFrame);
    await canvasEvidence('07-ground-fire-after',afterFrame);

    await page.evaluate(() => sfxSetMuted(true));
    assert.equal(await page.evaluate(() => SFX.master.gain.value), 0);
    await page.evaluate(() => { sfxSetMuted(false); sfxSetVolume(.51); });
    assert.ok(Math.abs(await page.evaluate(() => SFX.master.gain.value) - .51) < .0001);
    await page.evaluate(() => templeMediaTest.at(1700,455));
    await page.waitForFunction(() => !SFX.loops.c35Torch);
    assert.deepEqual(await page.evaluate(() => templeMediaTest.heat('He',3240,470)), { count: 2, recovery: false });
    assert.deepEqual(await page.evaluate(() => templeMediaTest.heat('He',3240,330)), { count: 1, recovery: false });
    const explosion = await page.evaluate(() => {
      const result = templeMediaTest.heat('H',3240,330);
      const duplicate = Boolean(sfxPlay('c35Explosion'));
      const voices = SFX.voices.filter(voice => !voice.ended && voice.key === 'c35Explosion').length;
      return { result, duplicate, voices };
    });
    assert.deepEqual(explosion, { result: { count: 0, recovery: true }, duplicate: false, voices: 1 });
    assert.deepEqual(await eventsFor('c35Explosion'), ['play']);
    await page.waitForFunction(() => !SFX.loops.c35Torch);
    assert.deepEqual(pageErrors, []);
  } finally {
    await browser.close();
  }
});
