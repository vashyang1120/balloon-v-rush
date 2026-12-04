'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {readFile,mkdir,writeFile}=require('node:fs/promises');
const {join}=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {serveCheckout}=require('./chapter3-static-fixture.cjs');

const origin='http://127.0.0.1:8561';
const url=origin+'/rpg-dual-continent-test/?guest=1&sandbox=1&devtools=1&ch3test=3-5';
const probe=`
window.templeAudioReview=()=>[...templeMusic.values()];
window.templeBundleReview=(gas,count,face=1)=>{
  p.face=face;p.y=454;p.vx=0;p.vy=0;p.ground=false;
  attached=true;flightGas=gas;flightCount=count;
};
window.templeNormalReview=()=>({
  x:p.x,y:p.y,ground:p.ground,scene,mode,gameState,held:Boolean(keys.float),dialogue:rpgActive?.id,stock:{...stock},
  pose:inflating?'inflate':attached?'float':flash>26?'hurt':p.run?'run':'idle',
  unlocked:{...unlocked},tankGas:{...tankGas},sizes:structuredClone(sizes),charge,inflating,
  rounds:typeof availableRounds==='function'?availableRounds():rounds,attached,
  dogFrame:dogLastDraw, hp:player.hp, carriedCoins:playerInventory.coins,
  carriedRounds:playerInventory.roundBalloon, inventory:typeof resourceView==='function'?resourceView():null,flightCount,wellFlying,wellHits:wellHeatSeen.size,
  travel:wellTravel?.direction, note:window.AdvNotes?.has(gasNoteId),
  trap:templeState().wellOpened,landing:templeState().firstLandingSeen,
  guide:WELL_BOARD_X, wellBottom:START,wellLeft:HALL_TRAP,wellRight:HALL_EXIT,
  rightEnd:HALL_END,shop:SHOP,firstWall:WALLS[0].x,
  song:[...templeMusic].map(([key,a])=>({
    key,current:a.currentTime,paused:a.paused,volume:a.volume,ready:a.readyState
  })),
});
`;
const status=page=>page.evaluate(()=>window.templeNormalReview());
const wait=(page,expr,arg)=>page.waitForFunction(expr,arg,{timeout:18000});
async function open(browser,options={},missingDogArt=false){
  const page=await browser.newPage(options);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',async route=>{
    const path=new URL(route.request().url()).pathname;
    if(missingDogArt&&path.includes('/assets/adventure/companions/dog/'))return route.abort();
    if(path.endsWith('/chapter3-temple.js')){
      const body=await readFile(process.env.TEMPLE_REFERENCE_SOURCE||require.resolve('../chapter3-temple.js'),'utf8');
      return route.fulfill({contentType:'application/javascript',
        body:body.replace('window.startTempleIntegration=begin;',probe+'window.startTempleIntegration=begin;')});
    }
    return serveCheckout(route,origin);
  });
  await page.goto(url);
  await page.locator('#btn-start-gate-go').click({timeout:65000});
  await wait(page,()=>!!window.templeNormalReview&&document.querySelector('.c35-active'));
  return {page,errors};
}
async function snap(page,name){
  if(!process.env.TEMPLE_EVIDENCE)return;
  await mkdir(process.env.TEMPLE_EVIDENCE,{recursive:true});
  await page.screenshot({path:join(process.env.TEMPLE_EVIDENCE,name+'.png')});
}
async function record(page,name,audio=false){
  const directory=process.env.TEMPLE_VIDEO;
  if(!directory)return async()=>{};
  const path=join(directory,name);
  await mkdir(path,{recursive:true});
  const cdp=await page.context().newCDPSession(page);
  const frames=[];
  const writes=[];
  cdp.on('Page.screencastFrame',frame=>{
    const file=String(frames.length).padStart(5,'0')+'.jpg';
    frames.push({file,at:frame.metadata.timestamp});
    writes.push(writeFile(join(path,file),Buffer.from(frame.data,'base64')));
    cdp.send('Page.screencastFrameAck',{sessionId:frame.sessionId}).catch(()=>{});
  });
  const audioState=audio?await page.evaluate(async()=>{
    const ctx=new AudioContext();
    await ctx.resume();
    const stream=ctx.createMediaStreamDestination();
    const elements=new Set();
    let recorder;
    const tap=()=>{
      for(const element of templeAudioReview()){
        if(elements.has(element))continue;
        elements.add(element);
        const source=ctx.createMediaElementSource(element);
        source.connect(stream);
        source.connect(ctx.destination);
      }
    };
    tap();
    const interval=setInterval(tap,35);
    const data=[];
    recorder=new MediaRecorder(stream.stream,{mimeType:'audio/webm;codecs=opus'});
    recorder.ondataavailable=event=>data.push(event.data);
    recorder.start();
    window.stopTempleAudioReview=()=>new Promise(resolve=>{
      recorder.onstop=async()=>{
        clearInterval(interval);
        const bytes=new Uint8Array(await new Blob(data).arrayBuffer());
        let binary='';
        for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
        resolve(btoa(binary));
      };
      recorder.stop();
    });
    return (performance.timeOrigin+performance.now())/1000;
  }):null;
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:67,maxWidth:800,maxHeight:570,everyNthFrame:3});
  return async()=>{
    await cdp.send('Page.stopScreencast');
    await Promise.all(writes);
    await writeFile(join(path,'frames.json'),JSON.stringify({frames,audioState}));
    if(audio){
      const contents=await page.evaluate(()=>stopTempleAudioReview());
      await writeFile(join(path,'audio.webm'),Buffer.from(contents,'base64'));
    }
    await cdp.detach();
  };
}

async function finishDialogue(page){
  for(let i=0;i<48&&await page.evaluate(()=>Boolean(rpgActive));i++){
    await page.keyboard.press('Enter');
    await page.waitForTimeout(80);
  }
  assert.equal(await page.evaluate(()=>rpgActive?.id),undefined);
}
async function walk(page,target){
  for(let i=0;i<12;i++){
    const from=await status(page);
    if(Math.abs(target-from.x)<8)return;
    const right=target>from.x,key=right?'ArrowRight':'ArrowLeft';
    await page.keyboard.down(key);
    try {
      await wait(page,({target,right})=>{
        const pos=templeNormalReview().x;
        return (right?pos>=target-3:pos<=target+3)||Boolean(rpgActive);
      },{target,right});
    }catch(error){throw new Error('Walking to '+target+' stopped at '+JSON.stringify(await status(page)),{cause:error});}
    finally{await page.keyboard.up(key);}
    if(await page.evaluate(()=>Boolean(rpgActive)))await finishDialogue(page);
  }
  assert.fail('Walking did not reach '+target);
}
async function normalFall(page,recording=false){
  if(recording)await walk(page,(await status(page)).wellLeft-72);
  const stop=recording?await record(page,'02-walk-and-drop'):async()=>{};
  if((await status(page)).trap){
    await page.keyboard.down('ArrowRight');
    await wait(page,()=>templeNormalReview().travel===1);
    await page.keyboard.up('ArrowRight');
    await wait(page,()=>templeNormalReview().scene==='under'&&!templeNormalReview().travel);
    await finishDialogue(page);
    await stop();
    return;
  }
  await page.keyboard.down('ArrowRight');
  await wait(page,()=>rpgActive?.id==='c35:trap');
  await page.keyboard.up('ArrowRight');
  const falling=await status(page);
  assert.equal(falling.ground,false);
  assert.ok(falling.y>470&&falling.trap);
  await snap(page,'02-first-trap');
  await finishDialogue(page);
  await wait(page,()=>templeNormalReview().travel===1);
  await snap(page,'03-well-descent');
  await wait(page,()=>rpgActive?.id==='c35:landing');
  await snap(page,'04-well-hurt');
  await finishDialogue(page);
  await stop();
}
async function track(page,key){
  await wait(page,key=>{
    const songs=templeNormalReview().song;
    return songs.some(a=>a.key===key&&!a.paused&&a.ready>=2&&a.current>0)&&songs.filter(a=>!a.paused).length===1;
  },key);
}

test('Normal rightward jump crosses the dry hay gap on the surface', {timeout:50000},async()=>{
  const browser=await chromium.launch();
  try{
    const {page,errors}=await open(browser,{viewport:{width:1280,height:720}});
    const start=await status(page);
    await walk(page,start.wellLeft-20);
    await snap(page,'01-well-covered');
    const stop=await record(page,'01-jump-across');
    await page.keyboard.down('ArrowRight');
    await page.keyboard.press('Space');
    await wait(page,()=>templeNormalReview().x>templeNormalReview().wellRight+24);
    await page.keyboard.up('ArrowRight');
    await wait(page,()=>templeNormalReview().ground);
    const right=await status(page);
    assert.equal(right.scene,'hall');
    assert.equal(Boolean(right.trap),false);
    assert.equal(Boolean(right.landing),false);
    await snap(page,'01-jump-right-bank');
    await walk(page,right.rightEnd-72);
    await stop();
    assert.equal(await page.evaluate(()=>rpgActive),null);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('Normal note, four-page plan and vendor audio work without QA travel', {timeout:165000},async()=>{
  const browser=await chromium.launch();
  try{
    const phone=process.env.TEMPLE_PHONE==='1';
    const {page,errors}=await open(browser,{viewport:phone?{width:844,height:390}:{width:1024,height:768},hasTouch:true,isMobile:phone});
    await page.evaluate(()=>rpgSetMode('off'));
    await normalFall(page,true);
    const entry=await status(page);
    assert.deepEqual(entry.unlocked,{H:false,He:false});
    if(process.env.TEMPLE_EVIDENCE){
      await walk(page,1190);
      await snap(page,'19-well-right-direction');
    }
    await walk(page,entry.guide);
    await page.keyboard.press('KeyE');
    const board=page.locator('#c35-flight-guide');
    await board.waitFor();
    for(let i=1;i<=3;i++){
      await snap(page,'05-guide-'+i);
      if(i===3){
        assert.doesNotMatch(await board.innerText(),/17/);
        if(!process.env.TEMPLE_REFERENCE)assert.deepEqual(
          await board.locator('[data-wall]').evaluateAll(rows=>rows.map(row=>row.dataset.wall)),['right','left']);
      }
      if(!process.env.TEMPLE_REFERENCE){
        const box=await board.evaluate(el=>({height:el.clientHeight,scroll:el.scrollHeight}));
        assert.ok(box.scroll<=box.height+1,'Guide page fits the viewport without scrolling');
      }
      await board.getByRole('button',{name:'下一頁'}).click();
    }
    await board.getByRole('textbox').fill('23');
    await board.getByRole('button',{name:'計算機',exact:true}).click();
    for(const key of ['1','5','0','÷','1','0','='])await board.locator('[data-key="'+key+'"]').click();
    assert.equal(await board.locator('[data-answer]').innerText(),'＝ 15');
    await snap(page,'06-calculator');
    await board.getByRole('button',{name:'返回告示牌'}).click();
    assert.equal(await board.getByRole('textbox').inputValue(),'23');
    await snap(page,'07-flight-plan');
    await board.getByRole('button',{name:'計算機',exact:true}).click();
    assert.equal(await board.locator('[data-expression]').innerText(),'150÷10');
    assert.equal(await board.locator('[data-answer]').innerText(),'＝ 15');
    await board.getByRole('button',{name:'關閉'}).click();
    await wait(page,()=>templeNormalReview().mode==='play');
    assert.deepEqual((await status(page)).stock,{H:0,He:0,U:0});
    await walk(page,1490);
    assert.equal((await status(page)).unlocked.H,true);
    assert.equal((await status(page)).note,false);
    const stopTreasure=await record(page,'patch2b-dog-treasure');
    await snap(page,'08a-dog-treasure-glow');
    const bank=(await status(page)).carriedCoins;
    await page.keyboard.down('ArrowRight');
    await wait(page,()=>rpgActive?.id==='rpg020_find:c35-gas-note');
    await page.keyboard.up('ArrowRight');
    await snap(page,'08b-dog-treasure-found');
    assert.equal((await status(page)).carriedCoins,bank);
    await wait(page,()=>rpgTypeDone);
    await page.keyboard.press('Enter');
    await wait(page,()=>rpgActive?.id==='advnote_read:c35-gas-note'&&document.querySelector('.rpg-showcase-img')?.naturalWidth===1448);
    await snap(page,'08-world-note');
    if(process.env.TEMPLE_VIDEO)await page.waitForTimeout(400);
    await stopTreasure();
    await page.getByRole('button',{name:'看完了'}).click();
    assert.equal((await status(page)).note,true);
    await track(page,'under');
    await walk(page,1738);
    await snap(page,'20-practice-before-stall');
    await walk(page,1940);
    const stop=await record(page,'03-vendor-music',true);
    await page.keyboard.down('ArrowRight');
    await wait(page,()=>rpgActive?.id==='c35:vendor-first');
    await page.keyboard.up('ArrowRight');
    await track(page,'merchant');
    await snap(page,'09-vendor-normal');
    if(process.env.TEMPLE_VIDEO)await page.waitForTimeout(1100);
    for(let i=0;i<3;i++){
      await wait(page,()=>rpgTypeDone);
      await page.keyboard.press('Enter');
      await wait(page,index=>rpgPageIdx===index,i+1);
    }
    await wait(page,()=>rpgActive?.pages[rpgPageIdx]?.face==='c35MerchantHolding');
    await snap(page,'10-vendor-holding');
    if(process.env.TEMPLE_VIDEO)await page.waitForTimeout(900);
    if(!process.env.TEMPLE_REFERENCE){
      const start=(await status(page)).song.find(a=>a.key==='merchant').current;
      // Emulate the visibility state while the Chromium test page stays observable.
      await page.evaluate(()=>Object.defineProperty(document,'hidden',{configurable:true,value:true}));
      await wait(page,()=>templeNormalReview().song.every(a=>a.paused));
      const stopped=(await status(page)).song.find(a=>a.key==='merchant').current;
      assert.ok(stopped>=start);
      if(process.env.TEMPLE_VIDEO)await page.waitForTimeout(800);
      assert.equal((await status(page)).song.find(a=>a.key==='merchant').current,stopped);
      await page.evaluate(()=>delete document.hidden);
      await track(page,'merchant');
      assert.ok((await status(page)).song.find(a=>a.key==='merchant').current>=stopped);
    }
    const before=(await status(page)).song.find(a=>a.key==='merchant').current;
    await finishDialogue(page);
    await page.locator('#c35-shop').waitFor();
    assert.ok((await status(page)).song.find(a=>a.key==='merchant').current>=before);
    await track(page,'merchant');
    if(process.env.TEMPLE_VIDEO)await page.waitForTimeout(950);
    await page.getByRole('button',{name:/返回探索/}).click();
    await track(page,'under');
    await snap(page,'24-all-practice-signs');
    await page.keyboard.press('KeyE');
    await wait(page,()=>rpgActive?.id==='c35:vendor-return');
    await track(page,'merchant');
    await finishDialogue(page);
    await track(page,'merchant');
    if(process.env.TEMPLE_VIDEO)await page.waitForTimeout(950);
    await page.getByRole('button',{name:/返回探索/}).click();
    await track(page,'under');
    const beforePause=(await status(page)).song;
    assert.equal(beforePause.find(a=>a.key==='merchant').volume,beforePause.find(a=>a.key==='under').volume);
    await page.locator('#btn-pause-ingame:visible, #btn-pause:visible').first().click({timeout:8000});
    await wait(page,()=>templeNormalReview().gameState==='paused'&&templeNormalReview().song.every(a=>a.paused));
    await snap(page,'21-music-paused');
    if(process.env.TEMPLE_VIDEO)await page.waitForTimeout(900);
    const pauseTime=(await status(page)).song.find(a=>a.key==='under').current;
    await page.locator('#btn-resume').click();
    await track(page,'under');
    assert.ok((await status(page)).song.find(a=>a.key==='under').current>=pauseTime);
    if(process.env.TEMPLE_VIDEO)await page.waitForTimeout(1000);
    await stop();
    await page.evaluate(()=>openHomeScreen('normal'));
    await page.locator('#h2-notes-btn').click();
    await page.locator('[data-advn-read="c35-gas-note"]').click();
    await wait(page,()=>rpgActive?.id==='advnote_read:c35-gas-note');
    await snap(page,'08c-adventure-notes-reader');
    await page.getByRole('button',{name:'看完了'}).click();
    const savedNote=await page.evaluate(()=>AdvNotes.record('c35-gas-note'));
    await page.reload();
    await page.locator('#btn-start-gate-go').click({timeout:65000});
    await wait(page,()=>document.querySelector('.c35-active')&&Boolean(window.AdvNotes));
    assert.deepEqual(await page.evaluate(()=>AdvNotes.record('c35-gas-note')),savedNote);
    await normalFall(page);
    await walk(page,1640);
    assert.equal(await page.evaluate(()=>rpgActive?.id?.includes('c35-gas-note')??false),false);
    assert.deepEqual(await page.evaluate(()=>AdvNotes.record('c35-gas-note')),savedNote);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('Charge the helium from the normal shop and fly out after both torch losses', {timeout:215000},async()=>{
  const browser=await chromium.launch();
  try{
    const {page,errors}=await open(browser,{viewport:{width:1280,height:720}});
    await page.evaluate(()=>rpgSetMode('off'));
    await normalFall(page);
    const entry=await status(page);
    await walk(page,108);
    assert.equal((await status(page)).unlocked.He,true);
    await walk(page,1973);
    await page.locator('#c35-shop').waitFor();
    const refill=page.getByRole('button',{name:'領取本關練習補給'});
    if(await refill.isVisible())await refill.click();
    assert.ok((await status(page)).rounds>=17);
    await page.getByRole('button',{name:/返回探索/}).click();
    await page.keyboard.press('Digit5');
    await walk(page,entry.wellBottom);
    for(let i=0;i<17;i++){
      await page.keyboard.down('KeyZ');
      await page.evaluate(()=>new Promise(resolve=>{
        function waitForStandard(){
          const state=templeNormalReview();
          if(!state.inflating||state.charge<34){requestAnimationFrame(waitForStandard);return;}
          // Use the same key-release handler at the standard tick without a round trip through CDP.
          window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyZ',key:'z'}));
          resolve();
        }
        requestAnimationFrame(waitForStandard);
      }));
      await page.keyboard.up('KeyZ');
      try {await wait(page,n=>templeNormalReview().stock.He===n,i+1);}
      catch(error){throw new Error('Balloon '+(i+1)+' '+JSON.stringify(await status(page)),{cause:error});}
    }
    const ready=await status(page);
    assert.deepEqual(ready.sizes.He,Array(17).fill(1));
    const stopHeat=await record(page,'patch2b-helium-torch-loss');
    await page.keyboard.press('Digit7');
    await page.keyboard.down('KeyZ');
    await wait(page,()=>templeNormalReview().wellFlying&&templeNormalReview().wellHits===1);
    const firstTorch=await status(page);
    assert.equal(firstTorch.stock.He,16);
    await snap(page,'12-helium-16-after-first-heat');
    try{
      await wait(page,()=>templeNormalReview().wellHits===2);
    }catch(error){
      await snap(page,'12b-well-failure');
      throw new Error('Well after first torch '+JSON.stringify(await status(page)),{cause:error});
    }
    assert.equal((await status(page)).stock.He,15);
    await snap(page,'13-helium-15-after-second-heat');
    await wait(page,()=>templeNormalReview().travel===-1);
    await wait(page,()=>rpgActive?.id==='c35:returned');
    await snap(page,'14-well-ascent');
    await stopHeat();
    await page.keyboard.up('KeyZ');
    await finishDialogue(page);
    assert.equal((await status(page)).scene,'hall');
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('Buy 40 foil balloons, meet real well heat, and return with the same cylinders', {timeout:150000},async()=>{
  const browser=await chromium.launch();
  try{
    const {page,errors}=await open(browser,{viewport:{width:844,height:390},hasTouch:true,isMobile:true});
    await page.evaluate(()=>rpgSetMode('off'));
    await normalFall(page);
    const entry=await status(page);
    await walk(page,108);
    assert.equal((await status(page)).unlocked.He,true);
    await walk(page,1973);
    const shop=page.locator('#c35-shop');
    await shop.waitFor();
    const refill=page.getByRole('button',{name:'領取本關練習補給'});
    if(await refill.isVisible())await refill.click();
    for(let i=0;i<3;i++)await shop.locator('[data-h2-act="qty"][data-key="0"][data-d="1"]').tap();
    await shop.locator('[data-key="0"]:not([data-h2-act="qty"])').tap();
    assert.equal((await status(page)).stock.U,40);
    await shop.getByRole('button',{name:/返回探索/}).tap();
    await page.keyboard.press('Digit4');
    await walk(page,entry.wellBottom);
    await wait(page,()=>templeNormalReview().pose==='idle');
    const stopPoses=await record(page,'05-idle-inflate-float-hurt');
    await snap(page,'22-idle');
    await page.keyboard.down('KeyZ');
    await wait(page,()=>templeNormalReview().pose==='inflate');
    await snap(page,'23-inflate');
    await wait(page,()=>templeNormalReview().inflating&&templeNormalReview().charge>=33.65);
    await page.keyboard.up('KeyZ');
    await wait(page,()=>templeNormalReview().stock.H===1);
    const cylinders=await status(page);
    assert.deepEqual(cylinders.unlocked,{H:true,He:true});
    await page.keyboard.press('Digit8');
    await page.keyboard.down('KeyZ');
    await wait(page,()=>templeNormalReview().flightCount===40&&templeNormalReview().attached);
    await snap(page,'15-six-visible-40-in-use');
    await page.locator('#c35-medical').waitFor();
    await wait(page,()=>templeNormalReview().pose==='hurt');
    await page.keyboard.up('KeyZ');
    await stopPoses();
    await snap(page,'16-accident-countdown');
    assert.equal(await page.evaluate(()=>c2Flow().temple.accidents.U),1);
    assert.deepEqual((await status(page)).tankGas,cylinders.tankGas);
    try{
      await page.waitForFunction(()=>document.querySelector('#c35-medical').dataset.phase==='portal',null,{timeout:24000});
      await snap(page,'16b-recovery-complete');
      await page.getByRole('button',{name:'回到神殿入口'}).click({timeout:5000});
    }catch(error){
      await snap(page,'16c-recovery-failure');
      throw new Error(JSON.stringify(await page.evaluate(()=>({
        phase:document.querySelector('#c35-medical').dataset.phase,
        display:getComputedStyle(document.querySelector('#c35-medical .recovery-actions')).display,
        state:c2Flow().temple.recovery,now:Date.now()
      }))),{cause:error});
    }
    await wait(page,()=>advCurrentStageId()==='3-4'&&gameState==='playing'||Boolean(rpgActive));
    await finishDialogue(page);
    const stopPortal=await record(page,'04-portal-reentry');
    await page.evaluate(()=>{
      window.templeEntranceSteps=[];
      function sample(){
        if(gameState==='temple-entry'||(gameState==='playing'&&c34Is()&&player.x>=FINISH_X-220)){
          templeEntranceSteps.push({x:player.x,feet:player.y+player.h,ground:player.onGround});
        }
        if(!document.querySelector('.c35-active'))requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    });
    await page.keyboard.down('ArrowRight');
    await wait(page,()=>document.querySelector('.c35-active')&&templeNormalReview().scene==='hall');
    await page.keyboard.up('ArrowRight');
    const steps=await page.evaluate(()=>templeEntranceSteps);
    const high=Math.min(...steps.map(step=>step.feet)),low=Math.max(...steps.map(step=>step.feet));
    assert.ok(low-high>=16&&steps.some(step=>step.feet>high+1&&step.feet<low-1),
      'The foot climbs the 17 px threshold progressively before the scene changes '+JSON.stringify(steps));
    assert.ok(steps.every(step=>step.ground));
    await page.keyboard.down('ArrowRight');
    await stopPortal();
    await wait(page,()=>templeNormalReview().travel===1);
    await page.keyboard.up('ArrowRight');
    await wait(page,()=>templeNormalReview().scene==='under'&&!templeNormalReview().travel);
    assert.equal(await page.evaluate(()=>rpgActive),null);
    await page.keyboard.down('ArrowRight');
    try{await wait(page,()=>rpgActive?.id==='c35:vendor-incident');}
    catch(error){
      await snap(page,'17b-incident-failure');
      throw new Error('Vendor approach '+JSON.stringify(await status(page)),{cause:error});
    }finally{await page.keyboard.up('ArrowRight');}
    await track(page,'merchant');
    for(let i=0;i<2;i++){
      await wait(page,()=>rpgTypeDone);
      await page.locator('#rpg-overlay .rpg-next').click({force:true});
    }
    await wait(page,()=>rpgActive?.pages[rpgPageIdx]?.face==='c35MerchantDisguised');
    await snap(page,'17-accident-vendor');
    await finishDialogue(page);
    await shop.waitFor();
    assert.equal(await shop.getByText('空飄氣球',{exact:true}).count(),0);
    assert.deepEqual((await status(page)).tankGas,cylinders.tankGas);
    await page.reload();
    await page.locator('#btn-start-gate-go').click({timeout:65000});
    await wait(page,()=>document.querySelector('.c35-active')&&Boolean(window.templeNormalReview));
    const saved=await status(page);
    assert.deepEqual(saved.unlocked,cylinders.unlocked);
    assert.deepEqual(saved.tankGas,cylinders.tankGas);
    assert.ok(saved.landing);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

async function openResourceQa(page){
  if(await page.locator('#qa-tool').evaluate(el=>el.classList.contains('on')))return;
  await page.locator('#btn-pause-ingame:visible, #btn-pause:visible').first().click();
  await page.locator('#qa-tool-btn').click();
}

async function resumeResourceQa(page){
  await page.locator('#qa-tool [data-qa="close"]').click();
  await page.locator('#btn-resume').click();
  await wait(page,()=>templeNormalReview().gameState==='playing');
}

async function fillQa(page,values){
  for(const [key,value] of Object.entries(values))await page.locator('#qa-res-'+key).fill(String(value));
}

async function checkPauseBag(page,{coins,round,b260}){
  await page.locator('#btn-pause-ingame:visible, #btn-pause:visible').first().click();
  await page.locator('#btn-pause-bag').click();
  const bag=page.locator('#pause-bag-panel');
  const balances=await bag.locator('.pb2-status > span').allTextContents();
  assert.deepEqual(balances.slice(2).map(text=>Number(text.trim())),[coins,b260,round]);
  await bag.getByRole('button',{name:'材料',exact:true}).click();
  for(const name of ['氫氣球','氦氣球','空飄氣球'])assert.ok(await bag.getByText(name,{exact:true}).isVisible());
}

test('Patch 2A applies QA balances immediately and spends them in real play', {timeout:140000},async()=>{
  const browser=await chromium.launch();
  try{
    const tablet=process.env.TEMPLE_QA_TABLET==='1';
    const {page,errors}=await open(browser,{viewport:tablet?{width:1024,height:768}:{width:844,height:390},
      hasTouch:true,isMobile:!tablet});
    const baseline=Boolean(process.env.TEMPLE_REFERENCE_SOURCE);
    await page.evaluate(()=>{
      ADV_DEVTEST.rawSet.call(localStorage,'balloonV_inventory','patch-2a-normal-save');
      ADV_DEVTEST.rawSet.call(localStorage,'balloonV_inventory__c2','patch-2a-formal-workspace-save');
      rpgSetMode('off');
    });
    const stop=await record(page,'patch2a-qa-spend');
    await openResourceQa(page);
    await fillQa(page,{coins:31});
    await page.locator('[data-qa="res"][data-k="coins"]').click();
    assert.equal((await status(page)).carriedCoins,31);
    if(baseline){
      await resumeResourceQa(page);
      await snap(page,'qa-baseline-after-resume');
      await stop();
      return;
    }
    await fillQa(page,{coins:30,b260:17,round:6,hp:2,bag:2,umbrella:1,dice:2,
      gasH:10,gasHe:18,H:2,He:3,U:4});
    await page.locator('[data-qa="res-all"]').click();
    await snap(page,'qa-sandbox-fields');
    assert.deepEqual(await page.evaluate(()=>[playerInventory.bagLevel,playerInventory.craftedItems.balloonUmbrella,
      playerInventory.craftedItems.balloonDice]),[2,1,2]);
    await resumeResourceQa(page);
    let after=await status(page);
    assert.deepEqual([after.inventory.coins,after.inventory.round,after.inventory.b260,after.hp],[30,6,17,2]);
    assert.deepEqual(after.unlocked,{H:true,He:true});
    assert.deepEqual(after.stock,{H:2,He:3,U:4});
    await snap(page,'qa-patch-after-resume');
    await normalFall(page);
    assert.equal((await status(page)).hp,2);
    await walk(page,1977);
    const shop=page.locator('#c35-shop');
    await shop.waitFor();
    const before=await status(page);
    await shop.locator('button[data-key="1"]:not([data-h2-act="qty"])').click();
    const purchased=await status(page);
    assert.equal(purchased.inventory.round,before.inventory.round+3);
    assert.equal(purchased.inventory.coins,before.inventory.coins-2);
    assert.equal(purchased.carriedCoins,before.carriedCoins-Math.max(0,2-before.inventory.pendingCoins));
    await snap(page,'qa-shop-actual-purchase');
    await shop.getByRole('button',{name:/返回探索/}).click();
    await page.keyboard.press('Digit4');
    await page.keyboard.down('KeyZ');
    await wait(page,()=>templeNormalReview().inflating&&templeNormalReview().charge>=33.65);
    await page.keyboard.up('KeyZ');
    await wait(page,()=>templeNormalReview().stock.H===3);
    after=await status(page);
    assert.equal(after.inventory.round,purchased.inventory.round-1);
    assert.equal(after.carriedRounds,purchased.carriedRounds-1);
    assert.ok(after.tankGas.H<purchased.tankGas.H);
    await checkPauseBag(page,{coins:after.inventory.coins,round:8,b260:17});
    await snap(page,'qa-bag-after-spending');
    await page.locator('#pause-bag-panel button').first().click();
    await page.locator('#btn-resume').click();
    await stop();
    await page.reload();
    await page.locator('#btn-start-gate-go').click({timeout:65000});
    await wait(page,()=>document.querySelector('.c35-active')&&Boolean(window.templeNormalReview));
    const reloaded=await status(page);
    assert.deepEqual(reloaded.inventory,after.inventory);
    assert.deepEqual(reloaded.tankGas,after.tankGas);
    assert.deepEqual(reloaded.stock,after.stock);
    assert.equal(reloaded.hp,after.hp);
    assert.deepEqual(await page.evaluate(()=>['balloonV_inventory','balloonV_inventory__c2']
      .map(key=>ADV_DEVTEST.rawGet.call(localStorage,key))),['patch-2a-normal-save','patch-2a-formal-workspace-save']);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

for(const fallback of [false,true]){
  test('Patch 2A dog runs, stops, turns, jumps and cheers '+(fallback?'in fallback':'with official art'),{timeout:60000},async()=>{
    const browser=await chromium.launch();
    try{
      const {page,errors}=await open(browser,{viewport:{width:1280,height:720}},fallback);
      await page.evaluate(()=>{
        window.dogFramesSeen=[];
        function sample(){
          const frame=templeNormalReview().dogFrame;
          if(frame){
            const row=[frame.mode,frame.pose,frame.facingRight];
            if(JSON.stringify(row)!==JSON.stringify(dogFramesSeen.at(-1)))dogFramesSeen.push(row);
          }
          requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      });
      const stop=await record(page,fallback?'patch2a-dog-fallback':'patch2a-dog-official');
      await snap(page,'dog-idle-'+fallback);
      await page.keyboard.down('ArrowRight');
      await page.waitForTimeout(1250);
      await snap(page,'dog-running-'+fallback);
      await page.keyboard.up('ArrowRight');
      await page.waitForTimeout(280);
      await page.keyboard.down('ArrowLeft');
      await page.waitForTimeout(780);
      await page.keyboard.press('Space');
      await page.waitForTimeout(270);
      await page.keyboard.up('ArrowLeft');
      await wait(page,()=>templeNormalReview().ground);
      await page.keyboard.press('KeyZ');
      await page.waitForTimeout(700);
      await stop();
      if(process.env.TEMPLE_REFERENCE_SOURCE)return;
      const seen=await page.evaluate(()=>window.dogFramesSeen);
      const mode=fallback?'temple-fallback':'sprite';
      const rows=seen.filter(row=>row[0]===mode);
      const sequence=rows.filter(([,key,right])=>right&&/^run[1-4]$/.test(key)).slice(0,4).map(row=>row[1]);
      assert.deepEqual(sequence,['run1','run2','run3','run4'],JSON.stringify(seen));
      for(const state of ['idle','jumpUp','jumpFall','angry']){
        assert.ok(rows.some(row=>row[1]===state),state+' '+JSON.stringify(seen));
      }
      assert.ok(rows.some(([,key,right])=>!right&&key.startsWith('run')),JSON.stringify(seen));
      assert.deepEqual(errors,[]);
    }finally{await browser.close();}
  });
}


test('Patch 2B captures all official balloon silhouettes and a real steering turn',{timeout:90000},async()=>{
  const browser=await chromium.launch();
  try{
    const {page,errors}=await open(browser,{viewport:{width:1280,height:720}});
    await page.evaluate(()=>rpgSetMode('off'));
    await normalFall(page);
    await walk(page,1500);
    await page.locator('#btn-pause-ingame:visible, #btn-pause:visible').first().click();
    // The flight threshold precludes 1–6 balloons in normal flight. Observe the actual
    // canvas renderer at those display counts without changing the physics model.
    for(const gas of ['H','He','U'])for(let count=1;count<=6;count++){
      if(process.env.TEMPLE_EVIDENCE){
        const png=await page.evaluate(([gas,count])=>{
          templeBundleReview(gas,count);
          const paused=gameState;
          gameState='playing';
          window.draw();
          const image=document.getElementById('gameCanvas').toDataURL('image/png').split(',')[1];
          gameState=paused;
          return image;
        },[gas,count]);
        await mkdir(process.env.TEMPLE_EVIDENCE,{recursive:true});
        await writeFile(join(process.env.TEMPLE_EVIDENCE,'bundle-'+gas+'-'+count+'.png'),Buffer.from(png,'base64'));
      }
    }
    await page.reload();
    await page.locator('#btn-start-gate-go').click({timeout:65000});
    await wait(page,()=>document.querySelector('.c35-active')&&Boolean(window.templeNormalReview));
    await normalFall(page);
    await walk(page,1500);
    await openResourceQa(page);
    await fillQa(page,{He:16});
    await page.locator('[data-qa="res"][data-k="He"]').click();
    await resumeResourceQa(page);
    await page.keyboard.press('Digit7');
    const stop=await record(page,'patch2b-balloon-steering');
    await page.keyboard.down('KeyZ');
    await wait(page,()=>templeNormalReview().attached&&templeNormalReview().flightCount===16);
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(680);
    await page.keyboard.up('ArrowRight');
    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(850);
    await page.keyboard.up('ArrowLeft');
    await snap(page,'bundle-16-helium-steering');
    await page.keyboard.up('KeyZ');
    await stop();
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('Patch 2B leaves both continents’ existing dog treasure and reward paths working',{timeout:80000},async()=>{
  const browser=await chromium.launch();
  try{
    for(const continent of [1,2]){
      const directory=continent===1?'rpg-continent1-universe':'rpg-dual-continent-test';
      const page=await browser.newPage({viewport:{width:1280,height:720}});
      await page.route('**/*',route=>serveCheckout(route,origin));
      await page.goto(origin+'/'+directory+'/?guest=1&sandbox=1');
      await page.evaluate(()=>{window.advIntroShouldPlay=()=>false;});
      await page.locator('#btn-start-gate-go').click({timeout:65000});
      await page.waitForFunction(()=>!assetGateActive&&!gameStartGateActive);
      await page.evaluate(continent=>{
        if(rpgActive)rpgClose('reset');
        rpgOnAttemptStart();rpgSetMode('first');advIntroChecked=true;
        currentLevelIndex=getLevelIndexByStageId(continent===1?'2-3':'3-4');
        loadLevel(currentLevelIndex);
        bringBalloonDog=true;gameState='playing';elapsedSec=1;lastTime=0;
        if(continent===1){
          player.x=currentHiddenTreasure.x-138;
          player.y=GROUND_Y-player.h;player.onGround=true;
          cameraX=player.x-380;
        }else{
          const chest=chapter3TreasureSpots('3-4')[0];
          resetDiceRewardAttempt();
          playerInventory.unlockedRecipes.balloonDice=true;
          playerInventory.craftedItems.balloonDice=1;
          player.x=chest.x-player.w/2;
          player.y=chest.y-player.h/2;
          cameraX=player.x-380;
          checkChapter3Treasure();
        }
      },continent);
      if(continent===1){
        await page.waitForFunction(()=>dogNoseLevel>=1);
        await snap(page,'c1-dog-discovery');
        await finishDialogue(page);
        await page.keyboard.down('ArrowRight');
        await page.waitForFunction(()=>currentHiddenTreasure?.found);
        await page.keyboard.up('ArrowRight');
        await snap(page,'c1-note-found');
        assert.equal(await page.evaluate(()=>currentRunStats.pendingKeyItems.orangeKingWeaknessNote01.id),'orangeKingWeaknessNote01');
      }else{
        await page.waitForFunction(()=>rpgActive?.pages.some(p=>p.text?.includes('是一個寶箱')));
        await snap(page,'c2-treasure-chest');
        assert.equal(await page.evaluate(()=>v395Count('balloonDice')),1);
        const decline=page.getByRole('button',{name:'否',exact:true});
        for(let i=0;i<10&&!await decline.isVisible();i++){
          await page.waitForFunction(()=>rpgTypeDone);
          await page.keyboard.press('Enter');
        }
        await decline.click();
        assert.equal(await page.evaluate(()=>diceRewardAttempt.claims.has(chapter3TreasureSpots('3-4')[0].id)),true);
        assert.equal(await page.evaluate(()=>v395Count('balloonDice')),1);
      }
      await page.close();
    }
  }finally{await browser.close();}
});
