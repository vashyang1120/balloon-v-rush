'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {mkdir}=require('node:fs/promises');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {serveCheckout}=require('./chapter3-static-fixture.cjs');
const origin='http://127.0.0.1:8496';
const url=origin+'/rpg-dual-continent-test/?guest=1&sandbox=1&devtools=1&ch3test=3-5';

test('fresh bag walks into the well, discovers hydrogen, and reaches the vendor', {timeout:110000},async()=>{
  const browser=await chromium.launch({args:['--no-sandbox']});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',route=>serveCheckout(route,origin));
    await page.goto(url);
    await page.locator('#btn-start-gate-go').click({timeout:45000});
    await page.waitForFunction(()=>document.querySelector('.c35-active'));
    async function snap(name){
      const dir=process.env.TEMPLE_EVIDENCE;
      if(dir){await mkdir(dir,{recursive:true});await page.screenshot({path:dir+'/'+name+'.png'});}
    }
    async function scene(id,faces){
      await page.waitForFunction(id=>rpgActive?.id===id,id,{timeout:18000});
      assert.deepEqual(await page.evaluate(()=>rpgActive.pages.map(p=>p.face)),faces);
      assert.equal(await page.evaluate(()=>rpgActive.pages.every(p=>Boolean(rpgPageText(p)?.trim()))),true);
    }
    async function next(){
      // A single press reveals the current typed line, then another advances.
      await page.keyboard.press('Enter');
      await page.keyboard.press('Enter');
    }
    async function finish(id){
      for(let i=0;i<32&&await page.evaluate(id=>rpgActive?.id===id,id);i++){
        await next();await page.waitForTimeout(55);
      }
      assert.notEqual(await page.evaluate(()=>rpgActive?.id),id);
    }
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(1250);
    await page.keyboard.up('ArrowRight');
    await snap('desktop-sandstone-walk');
    await page.keyboard.down('ArrowRight');
    await scene('c35:trap',['balloonv_shocked']);
    await page.keyboard.up('ArrowRight');
    await snap('desktop-well-mouth');
    await finish('c35:trap');
    await page.waitForTimeout(700);
    await snap('desktop-well-descent');
    await scene('c35:landing',['balloonv_temple_hurt','balloonv_happy','balloonv_confused','balloonv_thinking']);
    await next();
    await snap('desktop-well-landing');
    await finish('c35:landing');
    for(let i=0;i<12;i++){
      await page.keyboard.down('ArrowRight');
      await page.waitForTimeout(220);
      await page.keyboard.up('ArrowRight');
      const id=await page.evaluate(()=>rpgActive?.id);
      if(id==='c35:discovery-H')break;
      if(id)await finish(id);
    }
    await scene('c35:discovery-H',['balloonv_surprised','balloonv_confused']);
    assert.equal(await page.evaluate(()=>Boolean(c2Flow().temple.unlocked.H)),true);
    assert.equal(await page.evaluate(()=>isDiscoveryItemModalOpen()),false);
    await snap('desktop-treasure');
    await finish('c35:discovery-H');
    await scene('c35:inflation',Array(7).fill('star_spirit_normal'));
    await snap('desktop-inflation-tutorial');
    for(let attempts=0;attempts<8&&await page.evaluate(()=>rpgPageIdx===0);attempts++){
      await next();
      await page.waitForTimeout(100);
    }
    await page.waitForFunction(()=>adventureEquipmentKeyboard.lessonStep()?.gear==='tankH');
    await next();
    assert.equal(await page.evaluate(()=>rpgPageIdx),1);
    await snap('desktop-tutorial-waiting-tank');
    for(let attempts=0;attempts<8&&await page.evaluate(()=>adventureEquipmentKeyboard.lessonStep());attempts++){
      await page.keyboard.press('Tab');
      await page.waitForTimeout(100);
    }
    await page.waitForFunction(()=>rpgActive?.pages[rpgPageIdx]?.focusHud===true);
    await snap('desktop-tutorial-gas-gauge');
    for(let i=0;i<20&&!(await page.getByRole('button',{name:'開始練習'}).isVisible());i++)await next();
    await page.getByRole('button',{name:'開始練習'}).click({force:true});
    await page.keyboard.press('Digit4');
    await page.keyboard.down('z');
    await page.waitForFunction(()=>{
      const meter=document.getElementById('c35-chargeMeter');
      return !meter.classList.contains('hidden') && parseFloat(meter.querySelector('.chargeMark').style.bottom)>47;
    });
    await page.keyboard.up('z');
    await snap('desktop-gas-hud');
    await page.waitForFunction(()=>c2EventSeen('c35-charge-tutorial'),undefined,{timeout:3500});
    await page.keyboard.down('ArrowRight');
    await scene('c35:vendor-first',[
      'c35Merchant','c35MerchantConcerned','balloonv_confused','c35MerchantHolding','c35Merchant','balloonv_happy','c35Merchant','c35Merchant'
    ]);
    await page.keyboard.up('ArrowRight');
    await finish('c35:vendor-first');
    await page.locator('#c35-shop').waitFor();
    await snap('desktop-vendor');
    assert.equal(await page.locator('#c35-shop button').filter({hasText:'已滿'}).count()>=1,true);
    await page.getByRole('button',{name:/返回探索/}).click();
    await page.keyboard.press('e');
    await scene('c35:vendor-return',['c35Merchant']);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('fresh save can walk left to helium first with RPG disabled', {timeout:85000},async()=>{
  const browser=await chromium.launch({args:['--no-sandbox']});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',route=>serveCheckout(route,origin));
    await page.goto(url);
    await page.locator('#btn-start-gate-go').click({timeout:45000});
    await page.waitForFunction(()=>document.querySelector('.c35-active'));
    await page.evaluate(()=>rpgSetMode('off'));
    await page.keyboard.down('ArrowRight');
    await page.waitForFunction(()=>rpgActive?.id==='c35:trap');
    await page.keyboard.up('ArrowRight');
    await page.evaluate(()=>rpgClose('finished'));
    await page.waitForFunction(()=>rpgActive?.id==='c35:landing');
    await page.evaluate(()=>rpgClose('finished'));
    for(let i=0;i<25;i++){
      await page.keyboard.down('ArrowLeft');
      await page.waitForTimeout(250);
      await page.keyboard.up('ArrowLeft');
      const id=await page.evaluate(()=>rpgActive?.id);
      if(id==='c35:discovery-He')break;
      if(id?.startsWith('rpg006'))await page.evaluate(()=>rpgClose('finished'));
    }
    await page.waitForFunction(()=>rpgActive?.id==='c35:discovery-He',undefined,{timeout:5000});
    assert.equal(await page.evaluate(()=>rpgActive.pages[0].text),'咦！這次找到的是標著 He 的氦氣瓶！');
    await page.evaluate(()=>rpgClose('finished'));
    assert.deepEqual(await page.evaluate(()=>[c2Flow().temple.unlocked.He,c2Flow().temple.unlocked.H,isDiscoveryItemModalOpen()]),[true,false,false]);
    await page.waitForTimeout(250);
    assert.equal(await page.evaluate(()=>rpgActive),null);
    assert.equal(await page.evaluate(()=>window.qaTestTool.SHORTCUTS.filter(s=>['helium','temple-door','fireMixed','mobile'].includes(s.key)).length),4);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('vertical vent lifts an umbrella user with Z held and restores Fall after release', {timeout:85000},async()=>{
  const browser=await chromium.launch({args:['--no-sandbox']});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    await page.route('**/*',route=>serveCheckout(route,origin));
    await page.goto(origin+'/rpg-dual-continent-test/?guest=1&sandbox=1&devtools=1&ch3test=start');
    await page.locator('#btn-start-gate-go').click({timeout:45000});
    await page.waitForFunction(()=>c34Is()&&!assetGateActive);
    await page.evaluate(()=>{
      rpgSetMode('off');
      if(rpgActive)rpgClose('finished');
      rpgQueue.length=0;
      activeSlot='umbrella';
      const vent=windVents.find(v=>v.id==='3-4-left-bank');
      player.x=vent.x+vent.w/2-player.w/2;
      player.y=vent.y-player.h-35;
      player.vx=0;player.vy=-1;player.onGround=false;player.invincible=0;
      cameraX=Math.max(0,player.x-350);
    });
    await page.keyboard.down('z');
    await page.waitForFunction(()=>c2UmbInVerticalVent()&&player.c2Block&&c2UmbArtKey()==='block',undefined,{timeout:5000});
    const first=await page.evaluate(()=>player.y);
    await page.waitForFunction(()=>Math.abs(c2HoverBobY())>.1);
    await page.waitForFunction(y=>player.y<y-2,first,{timeout:5000});
    await page.keyboard.up('z');
    await page.waitForFunction(()=>c2UmbInVerticalVent()&&!player.c2Block&&c2UmbArtKey()==='fall',undefined,{timeout:5000});
    assert.equal(await page.evaluate(()=>activeSlot),'umbrella');
  }finally{await browser.close();}
});
