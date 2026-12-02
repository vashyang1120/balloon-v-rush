'use strict';

const assert = require('node:assert/strict');
const { readFile, mkdir, writeFile } = require('node:fs/promises');
const { test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { serveCheckout } = require('./chapter3-static-fixture.cjs');
const origin = 'http://127.0.0.1:8482';
const root = origin + '/rpg-dual-continent-test/?guest=1&sandbox=1&devtools=1&ch3test=';

async function snap(page, name) {
  if (!process.env.TEMPLE_EVIDENCE) return;
  await mkdir(process.env.TEMPLE_EVIDENCE, { recursive: true });
  await page.screenshot({ path: process.env.TEMPLE_EVIDENCE + '/revision1-' + name + '.png' });
}

test('renders three shower poses, umbrella impact, vent poses and the canyon portal', { timeout: 80000 }, async () => {
  const browser = await chromium.launch({args:['--no-sandbox']});
  try {
    const page = await browser.newPage({viewport:{width:1280,height:720}});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',route=>serveCheckout(route,origin));
    await page.goto(root+'start');
    await page.locator('#btn-start-gate-go').click();
    await page.waitForFunction(()=>c34Is()&&!assetGateActive);
    const enterWaterfall = async (umbrella=false) => {
      await page.evaluate(umbrella=>{
        rpgSetMode('off');
        if(rpgActive) rpgClose('reset');
        rpgQueue.length=0;
        currentHiddenTreasure=null;
        window.rpgCheckDogTreasure=()=>{};
        c34.taught.add('c34_first_wet');
        c34.taught.add('c34_first_dry_wind');
        activeSlot=umbrella?'umbrella':'sword';
        bringBalloonDog=true;
        const f=c34Falls()[0];
        const y=c34FallBase(f);
        Object.assign(player,{x:f.x-player.w/2,y:y-player.h,vx:0,vy:0,invincible:0,onGround:true});
        cameraX=Math.max(0,player.x-440);
      },umbrella);
    };
    await enterWaterfall();
    await page.waitForFunction(()=>c34HeroWater.shower(),undefined,{timeout:9000});
    for(let i=1;i<=3;i++){
      await snap(page,'waterfall-wet-'+i);
      await page.waitForTimeout(280);
    }
    await enterWaterfall(true);
    await page.waitForFunction(()=>c34Falls().some(f=>c34.falls.get(f.id)?.canopy));
    await snap(page,'waterfall-umbrella-impact');

    for(const item of ['sword','umbrella','block']){
      await page.evaluate(item=>{
        const vent=windVents.find(v=>v.id==='3-4-left-bank');
        if(rpgActive)rpgClose('reset');
        rpgQueue.length=0;
        activeSlot=item==='sword'?'sword':'umbrella';
        Object.assign(player,{x:vent.x+vent.w/2-player.w/2,y:vent.y-player.h-vent.h*.35,vx:0,vy:-3,onGround:false,invincible:0});
        cameraX=Math.max(0,player.x-350);
      },item);
      if(item==='block')await page.keyboard.down('z');
      await page.waitForFunction(item=>Math.abs(c2HoverBobY())>.1&&
        (item==='sword'||c2UmbArtKey()===(item==='block'?'block':'fall')),item,{timeout:4500}).catch(async error=>{
        const state=await page.evaluate(()=>({q:rpgActive?.id,gameState,slot:activeSlot,bob:c2HoverBobY(),y:player.y,wind:player.windInfo,wd:wd.inFlow}));
        throw new Error(item+' '+JSON.stringify(state),{cause:error});
      });
      await snap(page,'vent-'+item);
      if(item==='block')await page.keyboard.up('z');
    }

    await page.evaluate(()=>{
      const y=C34_LAY.y(C34_LAY.bank.h);
      enemies.length=0;
      Object.assign(player,{x:FINISH_X-122,y:y-player.h,vx:0,vy:0,onGround:true,invincible:0});
      cameraX=Math.min(LEVEL_LENGTH-CANVAS_W,FINISH_X-590);
      bringBalloonDog=true;
      c34.camY=c34CamTarget(true);
    });
    await snap(page,'temple-portal');
    await page.keyboard.down('ArrowRight');
    await page.waitForFunction(()=>document.querySelector('.c35-active'));
    await page.keyboard.up('ArrowRight');
    await page.waitForFunction(()=>Number(getComputedStyle(document.querySelector('#c35-portal-fade')).opacity)===0);
    await snap(page,'temple-portal-entry');
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

const fixture = `
const flightFrames = [];
const drawBalloonFrame = drawInflationBalloon;
drawInflationBalloon = function(x,y,...args) {
  drawBalloonFrame(x,y,...args);
  if (!finishedBalloon || inflating) return;
  const age=finishedBalloon.age;
  if ((age >= 1 && flightFrames.length===0) || (age>=14&&flightFrames.length===1)){
    const frame={x,y};
    flightFrames.push(frame);
    if (revisionRender.recording) queueMicrotask(()=>{frame.png=g.canvas.toDataURL('image/png');});
  }
};
window.revisionRender = {
  flightFrames,
  at(x){ scene='under';landed=true; moveToSafe(x); p.vx=p.vy=0; p.ground=true; cam=Math.max(0,x-420); },
  state(){ return {gear,charge,finished:finishedBalloon?.age,position:finishedBalloon&&{x:finishedBalloon.x,y:finishedBalloon.y-finishedBalloon.age*2.1},burst,stock:{...stock}}; },
  seed(type){
    unlocked[type]=true;tankGas[type]=TANK_MAX;
    items.find(item=>item.type===type).found=true;
    sizes[type]=Array(type==='H'?12:16).fill(1);stock[type]=sizes[type].length;
    playerInventory.roundBalloon=rounds=20;
  },
  seedVendor(){sizes.U=[1,1];stock.U=2},
  finishRpg(){ if(rpgActive)rpgClose('finished'); },
  second(first){
    for(const type of ['H','He']){
      unlocked[type]=type===first;tankGas[type]=type===first?TANK_MAX:0;
      items.find(item=>item.type===type).found=type===first;
    }
    this.at(first==='H'?90:1190);
  },
  fixFacing(face){p.face=face;},
  ignoresCheckpoint(){return toast.includes('重試點');}
};
`;

for(const mobile of [false,true]){
  test('temple visible controls, valid picks and well heat ' + (mobile?'touch':'keyboard'), {timeout:115000},async()=>{
    const browser=await chromium.launch({args:['--no-sandbox']});
    try{
      const context=await browser.newContext(mobile?{viewport:{width:844,height:390},hasTouch:true,isMobile:true}:{viewport:{width:1280,height:720}});
      await context.route('**/*',async route=>{
        if(!new URL(route.request().url()).pathname.endsWith('/chapter3-temple.js'))return serveCheckout(route,origin);
        const body=await readFile(require.resolve('../chapter3-temple.js'),'utf8');
        return route.fulfill({contentType:'application/javascript',body:body.replace('window.startTempleIntegration=begin;',fixture+'window.startTempleIntegration=begin;')});
      });
      const page=await context.newPage();
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      await page.goto(root+'3-5');
      const go=page.locator('#btn-start-gate-go');
      if(mobile)await go.tap();else await go.click();
      await page.waitForFunction(()=>window.revisionRender&&document.querySelector('.c35-active'));
      const device=mobile?'touch':'keyboard';
      await page.evaluate(()=>{
        rpgSetMode('off');
        revisionRender.at(1050);
        revisionRender.seed('H');
        revisionRender.seed('He');
        revisionRender.seedVendor();
      });
      await snap(page,'well-bottom-'+device);
      if(!mobile){
        await page.evaluate(()=>revisionRender.at(550));
        await page.waitForTimeout(80);
        await snap(page,'sandstone-platform');
        await page.evaluate(()=>revisionRender.at(1950));
        await page.waitForTimeout(80);
        await snap(page,'merchant-stall');
        await page.evaluate(()=>revisionRender.at(1050));
      }
      await page.evaluate(()=>Object.assign(equippedHammer,{id:'basicHammer',currentDur:10,maxDur:10}));
      for(const [slot,name] of [[1,'sword'],[2,'hammer'],[3,'umbrella'],[4,'tank-H'],[5,'tank-He'],[6,'ball-H'],[7,'ball-He'],[8,'ball-vendor']]){
        await page.keyboard.press(String(slot));
        if(!mobile){await page.waitForTimeout(470);await snap(page,'hud-'+name);}
      }
      if(mobile){
        const control=await page.locator('#btn-switch-weapon').boundingBox();
        const cdp=await context.newCDPSession(page);
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:control.x+control.width/2,y:control.y+control.height/2}]});
        await page.locator('#c35-equipment').waitFor();
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        await cdp.detach();
      }else{
        await page.keyboard.down('Tab');
        await page.locator('#c35-equipment').waitFor();
        await page.keyboard.up('Tab');
      }
      const cards=page.locator('#c35-cards .adv-gear-card');
      assert.equal(await cards.count(),8);
      assert.ok(await cards.evaluateAll(els=>els.every(el=>el.querySelector('img')?.naturalWidth>0)));
      const bounds=await page.locator('#c35-cards').boundingBox();
      const last=await cards.last().boundingBox();
      assert.ok(last.y+last.height<=bounds.y+bounds.height+1);
      assert.ok(Math.abs(last.width-last.height)<=2);
      if(mobile){
        const controls=await page.locator('#btn-switch-weapon').boundingBox();
        assert.ok(bounds.y+bounds.height<controls.y || bounds.x+bounds.width<controls.x,
          'equipment cards leave the switch control uncovered');
      }
      await snap(page,'equipment-cards-'+device);
      await page.keyboard.press('Escape');

      if(!mobile){
        await page.evaluate(recording=>{revisionRender.recording=recording;revisionRender.at(1580);},Boolean(process.env.TEMPLE_EVIDENCE));
        await page.keyboard.press('4');
        await page.keyboard.down('z');
        await page.waitForFunction(()=>revisionRender.state().charge>4);
        await page.keyboard.up('z');
        await snap(page,'inflation-small');
        assert.equal(await page.evaluate(()=>revisionRender.state().stock.H),12);
        await page.evaluate(()=>revisionRender.fixFacing(-1));
        await page.keyboard.down('z');
        await page.waitForFunction(()=>revisionRender.state().charge>26);
        await page.keyboard.up('z');
        await page.waitForFunction(()=>revisionRender.flightFrames.length===2,null,{timeout:4000});
        const [release,flight]=await page.evaluate(()=>revisionRender.flightFrames);
        assert.equal(flight.x,release.x);
        assert.ok(flight.y<release.y-16);
        if(process.env.TEMPLE_EVIDENCE){
          for(const [frame,name] of [[release,'inflation-success'],[flight,'inflation-success-vertical']]){
            await writeFile(process.env.TEMPLE_EVIDENCE+'/revision1-'+name+'.png',Buffer.from(frame.png.split(',')[1],'base64'));
          }
        }
        await page.waitForFunction(()=>revisionRender.state().stock.H===13);
        await page.keyboard.down('z');
        await page.waitForFunction(()=>revisionRender.state().burst>15);
        await snap(page,'inflation-overflow');
        await page.keyboard.up('z');
        assert.equal(await page.evaluate(()=>revisionRender.state().stock.H),13);

        await page.evaluate(()=>revisionRender.at(2755));
        await snap(page,'checkpoint-normal');
        assert.equal(await page.evaluate(()=>revisionRender.ignoresCheckpoint()),false);
        await page.evaluate(()=>revisionRender.at(1050));
        await page.keyboard.press('7');
        await page.keyboard.down('z');
        await page.waitForFunction(()=>revisionRender.state().stock.He===15);
        await snap(page,'well-helium-pop');
        await page.waitForFunction(()=>rpgActive?.id==='c35:returned');
        await page.keyboard.up('z');
        await page.evaluate(()=>revisionRender.finishRpg());
        await snap(page,'well-return-ground');
        await page.evaluate(()=>revisionRender.at(1050));
        await page.keyboard.press('6');
        await page.keyboard.down('z');
        await page.waitForFunction(()=>document.querySelector('#c35-medical').dataset.phase==='blast');
        await page.keyboard.up('z');
        await snap(page,'well-hydrogen-blast');
        await page.evaluate(()=>{openHomeScreen('normal');h2OpenPanel('shop');});
        await page.locator('#h2-panel-wrap.is-open').waitFor();
        await snap(page,'home-shop');
      }
      if(mobile){
        for(const [first,second] of [['H','He'],['He','H']]){
          await page.evaluate(first=>revisionRender.second(first),first);
          for(let i=0;i<40;i++){
            const id=await page.evaluate(()=>rpgActive?.id);
            if(id==='c35:discovery-'+second)break;
            if(id)await page.evaluate(()=>revisionRender.finishRpg());
            await page.waitForTimeout(85);
          }
          await page.waitForFunction(second=>rpgActive?.id==='c35:discovery-'+second,second,{timeout:4500});
          const lines=await page.evaluate(()=>rpgActive.pages.map(p=>[p.face,p.text]));
          assert.deepEqual(lines.at(-1),['balloonv_confused','二種氣體有什麼不一樣呢...']);
          await page.evaluate(()=>rpgShowPage(1));
          await page.waitForTimeout(500);
          await snap(page,'second-bottle-'+second);
          await page.evaluate(()=>revisionRender.finishRpg());
        }
      }
      assert.deepEqual(errors,[]);
    }finally{await browser.close();}
  });
}
