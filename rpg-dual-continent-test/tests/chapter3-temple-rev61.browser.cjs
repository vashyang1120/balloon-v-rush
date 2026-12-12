'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {readFile,mkdir,writeFile}=require('node:fs/promises');
const {join}=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {serveCheckout}=require('./chapter3-static-fixture.cjs');

const origin='http://127.0.0.1:'+(process.env.TEMPLE_PORT||8561);
const url=origin+'/rpg-dual-continent-test/index.html?guest=1&sandbox=1&devtools=1&ch3test=3-5';
const probe=`
window.templeAudioReview=()=>[...templeMusic.values(),ambulanceSiren];
window.templeSeedLift=(gas,values)=>{
  moveToSafe(1420);
  sizes[gas]=values;
  stock[gas]=values.length;
  selectedCount[gas]=values.length;
};
window.templeAccidentReview=()=>({
  shot:accidentShot&&structuredClone(accidentShot),
  recovery:templeState().recovery,accidents:templeState().accidents,
  phase:medical.dataset.phase, vendorIncident,
  source:recoveryArt.getAttribute('src'),
  soundAt:SFX.lastPlay.c35Explosion, siren:{playing:!ambulanceSiren.paused,offset:ambulanceSiren.currentTime},
  art:Object.fromEntries(Object.keys(accidentModel.files).map(key=>[
    key,[img[key]?.naturalWidth,img[key]?.naturalHeight]
  ]))
});
window.templeWallReview=(index,gas,count,offset=50)=>{
  moveToSafe(index===null?START:WALLS[index].x-offset);
  cam=p.x-520;
  sizes[gas]=Array(count).fill(1);
  stock[gas]=count;
  selectedCount[gas]=count;
};
window.templeBundleReview=(gas,count,face=1)=>{
  p.face=face;p.y=454;p.vx=0;p.vy=0;p.ground=false;
  attached=true;flightGas=gas;flightCount=count;
};
window.templeFlightStart=(offset)=>moveToSafe(WALLS[0].x-offset);
window.templeLiftPoints=gas=>capacity(gas,stock[gas]);
window.templeNoHeatFixture=()=>{WELL_HEAT.length=0;};
window.templeHallFilesReady=()=>Object.keys(hallArt.files).every(key=>assetReady(img[key]));
window.templeContactReview=()=>withNativePose(()=>({
  floor:p.y, grounded:player.onGround, speed:p.vx, heroX:p.x, dog:getDogWorldAnchor(), dogFrame:dogLastDraw
}));
window.templeSurfaceReview=()=>({
  ...surfaceState,liftBottom:surface.lift.low,liftTop:surface.lift.high,face:p.face,
  hammer:equippedHammer.currentDur,gear:currentGear()[0],dogFrame:dogLastDraw,
  art:Object.keys(surface.files).every(k=>assetReady(img[k])),
  prep:Object.keys(surface.readiness).every(k=>assetReady(img[k]))
});
window.templeNormalReview=()=>({
  x:p.x,y:p.y,ground:p.ground,scene,mode,gameState,held:Boolean(keys.float),dialogue:rpgActive?.id,stock:{...stock},
  readyToSwitch:canSwitch(),pose:inflating?'inflate':attached?'float':flash>26?'hurt':p.run?'run':'idle',
  unlocked:{...unlocked},tankGas:{...tankGas},sizes:structuredClone(sizes),charge,inflating,burst,face:p.face,airLeft,
  rounds:typeof availableRounds==='function'?availableRounds():rounds,attached,
  dogFrame:dogLastDraw, hp:player.hp, carriedCoins:playerInventory.coins,
  carriedRounds:playerInventory.roundBalloon, inventory:typeof resourceView==='function'?resourceView():null,flightCount,wellFlying,wellHits:wellHeatSeen.size,
  travel:wellTravel?.direction, note:window.AdvNotes?.has(gasNoteId),
  trap:templeState().wellOpened,landing:templeState().firstLandingSeen,
  guide:WELL_BOARD_X, wellBottom:START,wellLeft:HALL_TRAP,wellRight:HALL_EXIT,
  rightEnd:HALL_END,shop:SHOP,walls:WALLS,firstWall:WALLS[0].x,
  song:[...templeMusic].map(([key,a])=>({
    key,current:a.currentTime,paused:a.paused,volume:a.volume,ready:a.readyState
  })),
});
`;
const status=page=>page.evaluate(()=>window.templeNormalReview());
const wait=(page,expr,arg)=>page.waitForFunction(expr,arg,{timeout:18000});
async function open(browser,options={},missingDogArt=false,shortcut,beforeStart){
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
  await page.goto(shortcut?url+'&qago='+shortcut:url);
  await page.locator('#btn-start-gate-go').waitFor({timeout:65000});
  const evidence=await beforeStart?.(page);
  await page.locator('#btn-start-gate-go').click({timeout:65000});
  await wait(page,()=>!!window.templeNormalReview&&document.querySelector('.c35-active'));
  return {page,errors,evidence};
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
    const ctx=SFX.ctx||new AudioContext();
    await ctx.resume();
    const stream=ctx.createMediaStreamDestination();
    SFX.master?.connect(stream);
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
        try{SFX.master?.disconnect(stream);}catch{}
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
    await walk(page,await page.evaluate(()=>templeSurfaceReview().platform.x-280));
    await stop();
    assert.equal(await page.evaluate(()=>rpgActive),null);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('Normal note, four-page plan and vendor audio work without QA travel', {timeout:165000},async()=>{
  const browser=await chromium.launch();
  try{
    const phone=process.env.TEMPLE_PHONE==='1';
    const {page,errors}=await open(browser,{viewport:phone?{width:844,height:300}:process.env.TEMPLE_DESKTOP?{width:1280,height:720}:{width:1024,height:768},hasTouch:true,isMobile:phone});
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
      await board.locator('img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
      await snap(page,'05-guide-'+i);
      if(i===3){
        assert.doesNotMatch(await board.innerText(),/14|17/);
        if(!process.env.TEMPLE_REFERENCE)assert.deepEqual(
          await board.locator('[data-wall]').evaluateAll(rows=>rows.map(row=>row.dataset.wall)),['right','left']);
      }
      if(!process.env.TEMPLE_REFERENCE){
        const box=await board.evaluate(el=>({height:el.clientHeight,scroll:el.scrollHeight}));
        assert.ok(box.scroll<=box.height+1,'Guide page fits the viewport without scrolling');
      }
      await board.getByRole('button',{name:'下一頁'}).click();
    }
    const buttons=board.locator('button:visible');
    const viewport=page.viewportSize();
    for(const box of await buttons.evaluateAll(elements=>elements.map(el=>el.getBoundingClientRect().toJSON()))){
      assert.ok(box.top>=0&&box.left>=0&&box.bottom<=viewport.height&&box.right<=viewport.width,JSON.stringify(box));
    }
    const key=button=>board.locator('[data-key="'+button+'"]');
    const layout=await board.locator('.c35-guide-keys button').evaluateAll(keys=>keys.map(k=>k.getBoundingClientRect().toJSON()));
    assert.equal(new Set(layout.map(box=>box.x)).size,4);
    assert.ok(layout.every(box=>Math.abs(box.width-box.height)<=1));
    for(const [keys,answer] of [[['7','+','2','='],'9'],[['9','−','3','='],'6'],
      [['2','×','3','='],'6'],[['1','2','÷','3','='],'4']]){
      await key('清除').click();
      for(const button of keys)await key(button).click();
      assert.equal(await board.locator('[data-answer]').innerText(),'＝ '+answer);
    }
    await key('⌫').click();
    await key('2').click();
    await key('=').click();
    await snap(page,'05-guide-4-calculator');
    await board.getByRole('button',{name:'上一頁'}).click();
    await board.getByRole('button',{name:'下一頁'}).click();
    assert.equal(await board.locator('[data-expression]').innerText(),'12÷2');
    assert.equal(await board.locator('[data-answer]').innerText(),'＝ 6');
    await board.getByRole('button',{name:'返回遊戲'}).click();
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
    await page.waitForTimeout(550);
    await snap(page,'08-world-note');
    if(process.env.TEMPLE_VIDEO)await page.waitForTimeout(400);
    await stopTreasure();
    await page.getByRole('button',{name:'看完了'}).click();
    assert.equal((await status(page)).note,true);
    await track(page,'under');
    await walk(page,entry.shop-140);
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
    if(phone)await page.keyboard.press('Escape');
    else await page.locator('#btn-resume').click();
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
    await walk(page,entry.shop-105);
    await page.locator('#c35-shop').waitFor();
    const refill=page.getByRole('button',{name:'領取本關練習補給'});
    if(await refill.isVisible())await refill.click();
    assert.ok((await status(page)).rounds>=14);
    await page.getByRole('button',{name:/返回探索/}).click();
    await page.keyboard.press('Digit5');
    await walk(page,entry.wellBottom);
    for(let i=0;i<14;i++){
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
    assert.deepEqual(ready.sizes.He,Array(14).fill(1));
    const stopHeat=await record(page,'patch2c-helium-torch-loss');
    await page.keyboard.press('Digit7');
    await page.keyboard.down('KeyZ');
    await wait(page,()=>templeNormalReview().wellFlying&&templeNormalReview().wellHits===1);
    const firstTorch=await status(page);
    assert.equal(firstTorch.stock.He,13);
    await snap(page,'12-helium-13-after-first-heat');
    try{
      await wait(page,()=>templeNormalReview().wellHits===2);
    }catch(error){
      await snap(page,'12b-well-failure');
      throw new Error('Well after first torch '+JSON.stringify(await status(page)),{cause:error});
    }
    const secondTorch=await status(page);
    assert.equal(secondTorch.stock.He,12);
    console.log('Well flight:',JSON.stringify([ready,firstTorch,secondTorch].map(s=>({stock:s.stock.He,y:s.y,airLeft:s.airLeft}))));
    await snap(page,'13-helium-12-after-second-heat');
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
    await walk(page,entry.shop-105);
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
    const stopPoses=await record(page,'r7-full-star',true);
    await snap(page,'22-idle');
    await page.keyboard.down('KeyZ');
    await wait(page,()=>templeNormalReview().pose==='inflate');
    await snap(page,'23-inflate');
    await wait(page,()=>templeNormalReview().inflating&&templeNormalReview().charge>=33.65);
    await page.keyboard.up('KeyZ');
    await wait(page,()=>templeNormalReview().stock.H===1);
    const cylinders=await status(page);
    assert.deepEqual(cylinders.unlocked,{H:true,He:true});
    await page.evaluate(()=>rpgSetMode('first'));
    await page.keyboard.press('Digit8');
    await page.keyboard.down('KeyZ');
    await wait(page,()=>templeNormalReview().flightCount===40&&templeNormalReview().attached);
    await snap(page,'15-six-visible-40-in-use');
    await page.locator('#c35-medical').waitFor();
    await wait(page,()=>templeNormalReview().pose==='hurt');
    await page.keyboard.up('KeyZ');
    await wait(page,()=>templeAccidentReview().phase==='blast'&&templeAccidentReview().shot.step.ms>=205);
    await snap(page,'r7-star-blast');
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
    await wait(page,()=>rpgActive?.id==='c35:retry-U');
    await snap(page,'r7-star-retry');
    await finishDialogue(page);
    await page.evaluate(()=>rpgSetMode('off'));
    await stopPoses();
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
    await walk(page,(await status(page)).shop-105);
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

test('Patch 2C wall calibration uses game movement and flight at each measured boundary',{timeout:110000},async()=>{
  const browser=await chromium.launch();
  try{
    const {page,errors}=await open(browser,{viewport:{width:1280,height:720}});
    await page.evaluate(()=>rpgSetMode('off'));
    await normalFall(page);
    await wait(page,()=>templeNormalReview().readyToSwitch);
    const entry=await status(page);
    const measurements=[];
    for(const [index,wall] of entry.walls.entries()){
      if(process.env.TEMPLE_EVIDENCE){
        await page.evaluate(index=>templeWallReview(index,'H',1,245),index);
        await snap(page,'wall-'+(index+1)+'-board');
      }
      for(const [gas,key] of [['H','Digit6'],['He','Digit7']]){
        const count=await page.evaluate(({gas,height})=>c35FlightModel.wallCount(gas,height),{gas,height:wall.height});
        for(const balloons of [count-1,count]){
          await page.evaluate(({index,gas,balloons})=>templeWallReview(index,gas,balloons),{index,gas,balloons});
          await page.keyboard.press(key);
          await page.keyboard.down('KeyZ');
          await wait(page,()=>templeNormalReview().attached);
          await page.keyboard.down('ArrowRight');
          const result=await page.evaluate(({wall,shouldCross})=>new Promise(resolve=>{
            let first,initialY,highest=Infinity;
            function sample(now){
              const state=templeNormalReview();
              if(first===undefined){first=now;initialY=state.y;}
              highest=Math.min(highest,state.y);
              const crossed=state.x>wall.x+38;
              if(crossed||(now-first)>(shouldCross?3500:1550)){
                resolve({crossed,highest,initialY,remainingFrames:state.airLeft,elapsedMs:Math.round(now-first)});
              }else requestAnimationFrame(sample);
            }
            requestAnimationFrame(sample);
          }),{wall,shouldCross:balloons===count});
          await page.keyboard.up('ArrowRight');
          await page.keyboard.up('KeyZ');
          assert.equal(result.crossed,balloons===count,JSON.stringify({index,gas,balloons,result}));
          measurements.push({wall:index+1,height:wall.height,gas,balloons,...result});
        }
      }
    }
    console.log('Wall calibration:',JSON.stringify(measurements));
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('Patch 2C releases in orange and pops on entering red during ordinary inflation',{timeout:95000},async()=>{
  const browser=await chromium.launch();
  try{
    const {page,errors}=await open(browser,{viewport:{width:1280,height:720}});
    await page.evaluate(()=>rpgSetMode('off'));
    await normalFall(page);
    await wait(page,()=>templeNormalReview().readyToSwitch);
    const entry=await status(page);
    await walk(page,108);
    await walk(page,entry.shop-105);
    const refill=page.getByRole('button',{name:'領取本關練習補給'});
    if(await refill.isVisible())await refill.click();
    assert.ok((await status(page)).rounds>=2);
    await page.getByRole('button',{name:/返回探索/}).click();
    await walk(page,1490);
    assert.equal((await status(page)).unlocked.H,true);
    await page.keyboard.press('Digit4');
    const stock=(await status(page)).stock.H;
    const stop=await record(page,'patch2c-charge-boundaries');
    await page.keyboard.down('KeyZ');
    const orange=await page.evaluate(()=>new Promise(resolve=>{
      function sample(){
        const s=templeNormalReview();
        if(!s.inflating||s.charge<=44){requestAnimationFrame(sample);return;}
        window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyZ',key:'z'}));
        resolve(s.charge);
      }
      requestAnimationFrame(sample);
    }));
    assert.ok(orange>44&&orange<53);
    await page.keyboard.up('KeyZ');
    await wait(page,n=>templeNormalReview().stock.H===n,stock+1);
    assert.equal((await status(page)).sizes.H.at(-1),orange/34);
    await page.keyboard.down('KeyZ');
    await wait(page,()=>templeNormalReview().burst>0);
    const red=await status(page);
    assert.equal(red.charge,53);
    assert.equal(red.inflating,false);
    assert.equal(red.stock.H,stock+1);
    await snap(page,'charge-red-boundary');
    await page.keyboard.up('KeyZ');
    const bands=await page.locator('.chargeTrack').evaluate(el=>
      ['--green-end','--burst-start'].map(name=>parseFloat(el.style.getPropertyValue(name))));
    assert.ok(Math.abs((bands[1]-bands[0])-(100-bands[1]))<1e-8);
    await stop();
    console.log('Charge boundary:',JSON.stringify({orange,red:red.charge,bands,oversize:orange/34}));
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});


test('Patch 2D normal hydrogen fire records the complete accident and safe return',{timeout:175000},async()=>{
  const browser=await chromium.launch();
  try{
    const {page,errors}=await open(browser,{viewport:{width:1280,height:720}});
    await page.evaluate(()=>rpgSetMode('off'));
    await normalFall(page);
    const entry=await status(page);
    await walk(page,108);
    await walk(page,entry.shop-105);
    const refill=page.getByRole('button',{name:'領取本關練習補給'});
    if(await refill.isVisible())await refill.click();
    assert.ok((await status(page)).rounds>=10);
    await page.getByRole('button',{name:/返回探索/}).click();
    assert.equal((await status(page)).unlocked.H,true);
    await page.keyboard.press('Digit4');
    await walk(page,entry.wellBottom);
    for(let i=0;i<10;i++){
      await page.keyboard.down('KeyZ');
      await page.waitForFunction(()=>{
        const state=templeNormalReview();
        if(!state.inflating||state.charge<34)return false;
        window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyZ',key:'z'}));
        return true;
      },null,{timeout:6500});
      await page.keyboard.up('KeyZ');
      await wait(page,n=>templeNormalReview().stock.H===n,i+1);
    }
    assert.deepEqual((await status(page)).sizes.H,Array(10).fill(1));
    const art=await page.evaluate(()=>templeAccidentReview().art);
    assert.deepEqual(art.accidentSheet,[2048,1024]);
    for(const tag of ['accidentFlash','accidentWave','accidentSparks'])assert.deepEqual(art[tag],[512,512]);
    for(const tag of Object.keys(art).filter(key=>key.startsWith('ambulance')))assert.deepEqual(art[tag],[1536,1024]);
    assert.deepEqual(art.transportArt,[1920,1080]);
    assert.deepEqual(art.recoveryArt,[1920,1080]);
    await page.evaluate(()=>rpgSetMode('first'));
    const stop=await record(page,'r7-full-hydrogen',true);
    await page.keyboard.press('Digit6');
    await page.keyboard.down('KeyZ');
    await wait(page,()=>templeNormalReview().wellFlying);
    await wait(page,()=>templeAccidentReview().phase==='blast');
    const first=await page.evaluate(()=>templeAccidentReview());
    assert.equal(first.accidents.H,1);
    assert.ok(first.soundAt>0);
    assert.notEqual(first.shot.contact.x,entry.wellBottom);
    assert.equal(first.recovery.reason,'H');
    assert.equal(first.vendorIncident,false);
    assert.ok(first.shot.blastSize>360);
    await wait(page,()=>templeAccidentReview().shot.step.ms>=205);
    await snap(page,'r7-hydrogen-blast');
    assert.equal((await status(page)).stock.H,0);
    await page.keyboard.up('KeyZ');
    await page.keyboard.press('Escape');
    assert.equal((await status(page)).mode,'recovery');
    for(const phase of ['hurt','arrival','loading','departure','transport','room']){
      await wait(page,phase=>templeAccidentReview().phase===phase,phase);
      if(phase==='arrival'||phase==='loading')await wait(page,()=>templeAccidentReview().siren.playing);
      if(phase==='transport')assert.equal((await page.evaluate(()=>templeAccidentReview())).siren.playing,false);
      if(phase==='loading')await wait(page,()=>templeAccidentReview().shot.step.progress>.32);
      if(['loading','transport','room'].includes(phase))await snap(page,'patch2d-'+phase);
    }
    assert.ok((await page.locator('.recovery-art').evaluate(i=>i.naturalWidth))===1920);
    await track(page,'recovery');
    const safe=await page.locator('#c35-medical .recovery-caption').evaluate(el=>{
      const art=el.parentElement.getBoundingClientRect();
      const r=el.getBoundingClientRect();
      return [(r.x-art.x)/art.width,(r.y-art.y)/art.height,r.width/art.width,r.height/art.height];
    });
    assert.ok(safe.every((v,i)=>Math.abs(v-[420/1920,950/1080,1080/1920,90/1080][i])<.006),JSON.stringify(safe));
    await wait(page,()=>templeAccidentReview().phase==='portal');
    assert.equal((await status(page)).hp,3);
    await page.getByRole('button',{name:'回到神殿入口'}).click();
    await wait(page,()=>rpgActive?.id==='c35:retry-H'&&advCurrentStageId()==='3-4');
    await snap(page,'r7-hydrogen-retry');
    await finishDialogue(page);
    await stop();
    assert.equal(await page.evaluate(()=>c2Flow().temple.accidents.H),1);
    assert.equal(await page.evaluate(()=>c2Flow().temple.recovery),undefined);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('Batch B lift uses one standard for any green size and keeps orange bonus',{timeout:75000},async()=>{
  const browser=await chromium.launch();
  try{
    const {page,errors}=await open(browser,{viewport:{width:1280,height:720}});
    await page.evaluate(()=>rpgSetMode('off'));
    await normalFall(page);
    await wait(page,()=>templeNormalReview().readyToSwitch);
    for(const [gas,slot,values,flies] of [
      ['H','Digit6',[1,1],false],['H','Digit6',[1,1,1],true],
      ['He','Digit7',[1,1,1],false],['He','Digit7',[1,1,1,1],true],
      ['U','Digit8',[1,1],false],['U','Digit8',[1,1,1],true],
      ['He','Digit7',[.84,.84,.84,.84],true],['He','Digit7',[1.25,1.25,.9],false],
      ['H','Digit6',[1.4,1.4],false],['H','Digit6',[1.42,1.42],true]
    ]){
      await page.evaluate(({gas,values})=>templeSeedLift(gas,values),{gas,values});
      await page.keyboard.press(slot);
      await page.keyboard.down('KeyZ');
      if(flies)await wait(page,()=>templeNormalReview().attached&&templeNormalReview().y<465);
      else {
        await page.waitForTimeout(220);
        assert.equal((await status(page)).attached,false);
      }
      await page.keyboard.up('KeyZ');
      await wait(page,()=>!templeNormalReview().attached);
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('Patch 2D reloading during treatment retains the accident and does not replay the blast',{timeout:85000},async()=>{
  const browser=await chromium.launch();
  try{
    const {page,errors}=await open(browser,{viewport:{width:1280,height:720}});
    await page.evaluate(()=>rpgSetMode('off'));
    await normalFall(page);
    await wait(page,()=>templeNormalReview().readyToSwitch);
    await page.evaluate(()=>templeWallReview(null,'H',10));
    await page.keyboard.press('Digit6');
    await page.keyboard.down('KeyZ');
    await wait(page,()=>templeAccidentReview().phase==='blast');
    const before=await page.evaluate(()=>templeAccidentReview());
    await page.keyboard.up('KeyZ');
    // Backgrounding suspends the presentation clock while the original recovery deadline is kept.
    await page.evaluate(()=>{
      Object.defineProperty(document,'hidden',{configurable:true,value:true});
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(320);
    assert.equal(await page.evaluate(()=>templeAccidentReview().phase),'blast');
    await page.evaluate(()=>{
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await wait(page,()=>templeAccidentReview().phase==='room');
    await page.reload();
    await page.locator('#btn-start-gate-go').click({timeout:65000});
    await wait(page,()=>window.templeAccidentReview&&['room','portal'].includes(templeAccidentReview().phase));
    const after=await page.evaluate(()=>templeAccidentReview());
    assert.equal(after.recovery.until,before.recovery.until);
    assert.equal(after.accidents.H,1);
    assert.equal(after.shot,undefined);
    assert.equal((await status(page)).stock.H,0);
    await wait(page,()=>templeAccidentReview().phase==='portal');
    assert.equal((await status(page)).hp,3);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('Patch 2C QA shortcuts point to the current walls, guide and 14-balloon well challenge',{timeout:75000},async()=>{
  const browser=await chromium.launch();
  try{
    const {page,errors}=await open(browser,{viewport:{width:1280,height:720}});
    async function shortcut(name){
      await openResourceQa(page);
      await page.locator('#qa-tool .row').filter({hasText:name}).getByRole('button',{name:'前往'}).click();
    }
    await shortcut('練習牆和告示牌');
    await wait(page,()=>templeNormalReview().scene==='under'&&templeNormalReview().x===templeNormalReview().firstWall-155);
    await shortcut('古井四頁告示牌與計算機');
    await wait(page,()=>templeNormalReview().scene==='under'&&templeNormalReview().x===templeNormalReview().guide);
    const dialog=page.locator('#c35-flight-guide');
    await dialog.waitFor();
    await dialog.getByRole('button',{name:'返回遊戲'}).click();
    await wait(page,()=>templeNormalReview().mode==='play');
    await shortcut('用 14 顆氦氣球飛回地面');
    await wait(page,()=>templeNormalReview().stock.He===14&&templeNormalReview().x===templeNormalReview().wellBottom);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('Revision 7 walks past the relocated signs then actually crosses the three walls',{timeout:65000},async()=>{
  const browser=await chromium.launch();
  try{
    const {page,errors}=await open(browser,{viewport:{width:1280,height:720}});
    await page.evaluate(()=>c35ApplyQa('practice-walls'));
    if(await page.evaluate(()=>gameState==='paused'))await page.keyboard.press('Escape');
    await wait(page,()=>templeNormalReview().readyToSwitch);
    const {walls}=await status(page);
    await page.evaluate(()=>c35QaResources.apply({H:27}));
    await page.keyboard.press('Digit6');
    const stop=await record(page,'r7-three-walls');
    await snap(page,'r7-wall-ground-before');
    for(const [index,{x}] of walls.entries()){
      await walk(page,x-118);
      assert.equal((await status(page)).ground,true);
      await snap(page,'r7-wall-overlap-'+(index+1));
      await page.keyboard.down('KeyZ');
      await wait(page,()=>templeNormalReview().attached);
      await page.keyboard.down('ArrowRight');
      await wait(page,x=>templeNormalReview().x>x+43,x);
      await page.keyboard.up('ArrowRight');
      await page.keyboard.up('KeyZ');
      await wait(page,()=>templeNormalReview().ground);
    }
    await snap(page,'r7-wall-third-crossed');
    await stop();
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('Revision 7 mixed RPG is independent in first mode and survives the home route',{timeout:150000},async()=>{
  const browser=await chromium.launch();
  try{
    for(const [history,gas,home,expected] of [
      [{H:1},'U',false,'mixed'],[{U:1},'H',true,'mixed'],[{H:2},'H',false,null]
    ]){
      const {page,errors}=await open(browser,{viewport:{width:1280,height:720}});
      await page.evaluate(async({history,gas})=>{
        rpgSetMode('first');
        rpgMarkSeen('c35:retry','finished');
        for(const kind of Object.keys(history))rpgMarkSeen('c35:retry-'+kind,'finished');
        await c35ApplyQa(gas==='H'?'well-accident':'well-foil-accident');
        const data=c2Flow().temple;
        data.accidents=history;
        data.firstLandingSeen=true;
        data.wellOpened=true;
        saveInventory();
      },{history,gas});
      if(await page.evaluate(()=>gameState==='paused'))await page.keyboard.press('Escape');
      await wait(page,()=>templeNormalReview().readyToSwitch);
      await page.keyboard.down('KeyZ');
      await wait(page,()=>templeAccidentReview().phase==='blast');
      await page.keyboard.up('KeyZ');
      const hit=await page.evaluate(()=>templeAccidentReview());
      assert.equal(hit.vendorIncident,Boolean(history.U||gas==='U'));
      assert.equal(hit.recovery.retryKind,expected);
      await wait(page,()=>templeAccidentReview().phase==='portal');
      if(home){
        await page.getByRole('button',{name:'回小V之家補給'}).click();
        await wait(page,()=>h2IsOpen()&&c2Flow().temple.recovery?.atHome);
        await page.locator('#h2-nav-go').click();
      }else await page.getByRole('button',{name:'回到神殿入口'}).click();
      if(expected){
        await wait(page,()=>rpgActive?.id==='c35:retry-mixed'&&rpgTypeDone);
        assert.equal(await page.locator('#home-screen').isVisible(),false);
        await snap(page,'r7-mixed-'+gas);
        await finishDialogue(page);
        assert.equal(await page.evaluate(()=>rpgIsSeen('c35:retry-mixed')),true);
      }
      await wait(page,()=>!c2Flow().temple.recovery&&advCurrentStageId()==='3-4');
      assert.deepEqual(errors,[]);
      await page.close();
    }
  }finally{await browser.close();}
});

test('Batch B real helium inflation gives five-balloon clearance with mobile input', {timeout:160000},async()=>{
  const browser=await chromium.launch();
  try{
    const {page,errors}=await open(browser,{viewport:{width:844,height:390},hasTouch:true,isMobile:true});
    await page.evaluate(()=>rpgSetMode('off'));
    await normalFall(page);
    const entry=await status(page);
    await walk(page,108);
    await walk(page,entry.shop-105);
    const refill=page.getByRole('button',{name:'領取本關練習補給'});
    if(await refill.isVisible())await refill.click();
    await page.getByRole('button',{name:/返回探索/}).click();
    await page.keyboard.press('Digit5');
    const meterValues=[];
    for(const [i,limit] of [24,28,34,38,43.5].entries()){
      const before=(await status(page)).rounds;
      await page.keyboard.down('KeyZ');
      const amount=await page.waitForFunction(limit=>{
        const state=templeNormalReview();
        if(!state.inflating||state.charge<limit)return false;
        window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyZ',key:'z'}));
        return state.charge;
      },limit,{polling:'raf'});
      await page.keyboard.up('KeyZ');
      await wait(page,n=>templeNormalReview().stock.He===n,i+1);
      const sampled=await amount.jsonValue();
      assert.ok(sampled>=24&&sampled<=44);
      meterValues.push(sampled);
      assert.equal((await status(page)).rounds,before-1);
      assert.equal(await page.evaluate(()=>templeLiftPoints('He')),10*(i+1));
    }
    assert.equal(new Set(meterValues).size,5);
    const beforeReload=await status(page);
    await page.reload();
    await page.locator('#btn-start-gate-go').click({timeout:65000});
    await wait(page,()=>window.templeNormalReview&&document.querySelector('.c35-active'));
    assert.deepEqual((await status(page)).sizes.He,beforeReload.sizes.He);
    assert.equal((await status(page)).rounds,beforeReload.rounds);
    assert.equal(await page.evaluate(()=>templeLiftPoints('He')),50);
    await normalFall(page);

    const cdp=await page.context().newCDPSession(page);
    const point=async(selector,id)=>{
      const box=await page.locator(selector).boundingBox();
      assert.ok(box);
      return {x:box.x+box.width/2,y:box.y+box.height/2,id};
    };
    const lift=await point('#btn-attack',1), right=await point('#btn-right',2);
    const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    const stop=await record(page,'batch-b-mobile-five-helium');
    for(const [label,offset,verticalFirst] of [['together',110,false],['rise-first',65,true],['near-wall',13,false]]){
      await page.evaluate(offset=>templeFlightStart(offset),offset);
      await wait(page,()=>templeNormalReview().readyToSwitch);
      await page.keyboard.press('Digit7');
      if(verticalFirst){
        await touch('touchStart',[lift]);
        await wait(page,()=>templeNormalReview().y<=337);
      }
      await touch('touchStart',[lift,right]);
      await wait(page,()=>templeNormalReview().x>templeNormalReview().walls[0].x+43);
      await touch('touchEnd',[]);
      await wait(page,()=>templeNormalReview().ground&&!templeNormalReview().attached);
      assert.equal((await status(page)).stock.He,5);
      await snap(page,'batch-b-helium-'+label);
    }
    await stop();
    assert.deepEqual(errors,[]);
    console.log('Green helium meter values:',JSON.stringify(meterValues));
  }finally{await browser.close();}
});

test('Batch B hall loads the installed modules and preserves the walking and well routes', {timeout:130000},async()=>{
  const browser=await chromium.launch();
  try{
    const {page,errors}=await open(browser,{viewport:{width:1280,height:720}},false,'hall-art');
    await wait(page,()=>templeHallFilesReady()&&templeNormalReview().x===260);
    assert.equal((await status(page)).scene,'hall');
    await snap(page,'batch-b-hall-left');
    const stop=await record(page,'batch-b-hall-traverse');
    const entry=await status(page);
    await walk(page,entry.wellLeft-20);
    await snap(page,'batch-b-well-covered');
    await page.keyboard.down('ArrowRight');
    await page.keyboard.press('Space');
    await wait(page,()=>templeNormalReview().x>templeNormalReview().wellRight+24);
    await page.keyboard.up('ArrowRight');
    await wait(page,()=>templeNormalReview().ground);
    await walk(page,1630);
    await snap(page,'batch-b-hall-center');
    await walk(page,2930);
    await snap(page,'batch-b-hall-right');
    assert.equal(Boolean((await status(page)).trap),false);
    await stop();
    assert.deepEqual(errors,[]);
    await page.close();

    for(const [width,height] of [[844,390],[1024,768]]){
      const result=await open(browser,{viewport:{width,height},hasTouch:true,isMobile:true},false,'hall-art');
      await wait(result.page,()=>templeHallFilesReady());
      await snap(result.page,'batch-b-hall-'+width);
      assert.deepEqual(result.errors,[]);
      await result.page.close();
    }

    for(const [key,expected] of [['practice-walls','under'],['well-helium','under']]){
      const result=await open(browser,{viewport:{width:1280,height:720}},false,key);
      await wait(result.page,scene=>templeNormalReview().scene===scene,expected);
      const state=await status(result.page);
      if(key==='practice-walls')assert.equal(state.x,state.firstWall-155);
      else assert.equal(state.stock.He,14);
      assert.deepEqual(result.errors,[]);
      await result.page.close();
    }
  }finally{await browser.close();}
});

test('Batch B twelve standard helium balloons reach the well exit without torch loss', {timeout:65000},async()=>{
  const browser=await chromium.launch();
  try{
    const {page,errors}=await open(browser,{viewport:{width:1280,height:720}},false,'well-helium');
    await page.evaluate(()=>{
      templeNoHeatFixture();
      c35QaResources.apply({He:12});
    });
    await wait(page,()=>templeNormalReview().readyToSwitch);
    await page.keyboard.press('Digit7');
    await page.keyboard.down('KeyZ');
    await wait(page,()=>templeNormalReview().wellFlying&&templeNormalReview().flightCount===12);
    await wait(page,()=>templeNormalReview().travel===-1);
    assert.equal((await status(page)).stock.He,12);
    await page.keyboard.up('KeyZ');
    await wait(page,()=>templeNormalReview().scene==='hall');
    await finishDialogue(page);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

async function glideTo(page, target){
  await page.keyboard.down('KeyZ');
  await page.keyboard.down('ArrowRight');
  try{
    await wait(page,x=>templeNormalReview().x>=x,target);
  }catch(error){throw new Error('Flight towards '+target+': '+JSON.stringify(await status(page)),{cause:error});}
  finally{
    await page.keyboard.up('ArrowRight');
    await page.keyboard.up('KeyZ');
  }
  await wait(page,()=>templeNormalReview().ground);
}

async function jumpExit(page){
  for(const [target,landing] of [[5140,413],[5272,357],[5140,301],[5290,245]]){
    const from=(await status(page)).x;
    const key=target>from?'ArrowRight':'ArrowLeft';
    await page.keyboard.down(key);
    await page.keyboard.press('Space');
    try{
      await wait(page,({target,from})=>from<target?templeNormalReview().x>=target:templeNormalReview().x<=target,{target,from});
    }finally{await page.keyboard.up(key);}
    await wait(page,y=>templeNormalReview().ground&&templeNormalReview().y===y,landing);
  }
  await wait(page,()=>templeNormalReview().mode==='clear');
}

test('Revision 8 traverses the dungeon from the hall to the exit using normal supplies', {timeout:240000},async()=>{
  const browser=await chromium.launch();
  try{
    const {page,errors,evidence:stop}=await open(browser,{viewport:{width:1280,height:720}},false,undefined,
      page=>record(page,'r9-patch3-dungeon'));
    await page.evaluate(()=>rpgSetMode('off'));
    await wait(page,()=>Boolean(getAdventureItemIconImg('coin')));
    await normalFall(page);
    const entry=await status(page);
    await walk(page,202);
    await snap(page,'r8-temple-coin');
    await walk(page,108);
    assert.equal((await status(page)).unlocked.He,true);
    assert.ok((await status(page)).inventory.coins>(await status(page)).carriedCoins);
    await walk(page,1490);
    assert.equal((await status(page)).unlocked.H,true);
    await page.keyboard.down('ArrowRight');
    await wait(page,()=>rpgActive?.id==='rpg020_find:c35-gas-note');
    await page.keyboard.up('ArrowRight');
    await wait(page,()=>rpgTypeDone);
    await page.keyboard.press('Enter');
    await wait(page,()=>rpgActive?.id==='advnote_read:c35-gas-note');
    await page.getByRole('button',{name:'看完了'}).click();
    assert.equal((await status(page)).note,true);

    await walk(page,entry.shop-105);
    const shop=page.locator('#c35-shop');
    await shop.waitFor();
    assert.match(await shop.innerText(),/空飄氣球/);
    const refill=shop.getByRole('button',{name:'領取本關練習補給'});
    if(await refill.isVisible())await refill.click();
    await shop.getByRole('button',{name:/返回探索/}).click();
    await walk(page,2085);
    await page.keyboard.press('Digit5');
    for(let i=1;i<=14;i++){
      await page.keyboard.down('KeyZ');
      await wait(page,()=>{
        const state=templeNormalReview();
        if(!state.inflating||state.charge<34)return false;
        window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyZ',key:'z'}));
        return true;
      });
      await page.keyboard.up('KeyZ');
      await wait(page,n=>templeNormalReview().stock.He===n,i);
    }
    await page.keyboard.press('Digit7');
    await glideTo(page,2760);
    await snap(page,'r8-practice-cleared');
    await glideTo(page,3545);
    await snap(page,'r8-pits-cleared');
    assert.ok((await status(page)).stock.He<14,'First heat challenge consumed helium');
    await walk(page,3865);
    await glideTo(page,4755);
    await snap(page,'r8-east-cleared');
    await walk(page,5040);
    await snap(page,'r8-shaft-floor');
    const stopExit=await record(page,'r8-exit-jump');
    await jumpExit(page);
    await page.getByRole('heading',{name:/已抵達出口天井/}).waitFor();
    await snap(page,'r8-exit-jump-complete');
    await stopExit();
    await stop();
    assert.deepEqual(errors,[]);
    assert.equal(await page.evaluate(()=>c2Flow().stage35?.claimed),true);
  }finally{await browser.close();}
});

test('Revision 8 exit shaft accepts balloon ascent from the QA entry', {timeout:65000},async()=>{
  const browser=await chromium.launch();
  try{
    const {page,errors}=await open(browser,{viewport:{width:844,height:390},hasTouch:true,isMobile:true},false,'exit-shaft');
    const {x,stock}=await status(page);
    assert.equal(x,5032);
    assert.equal(stock.He,14);
    await snap(page,'r8-exit-phone');
    await walk(page,5198);
    const stop=await record(page,'r8-exit-float');
    const cdp=await page.context().newCDPSession(page);
    const point=async(selector,id)=>{
      const box=await page.locator(selector).boundingBox();
      return {x:box.x+box.width/2,y:box.y+box.height/2,id};
    };
    const lift=await point('#btn-attack',1);
    const right=await point('#btn-right',2);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[lift]});
    await wait(page,()=>templeNormalReview().y<244);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[lift,right]});
    await wait(page,()=>templeNormalReview().x>=5300);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await wait(page,()=>templeNormalReview().mode==='clear');
    await page.getByRole('heading',{name:/已抵達出口天井/}).waitFor();
    await snap(page,'r8-exit-float-complete');
    await stop();
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('Revision 8 opens all exploration shortcuts and displays three well quantities', {timeout:110000},async()=>{
  const browser=await chromium.launch();
  try{
    for(const [width,height] of [[1280,720],[1024,768],[844,300]]){
      const {page,errors}=await open(browser,{viewport:{width,height},hasTouch:width<1280,isMobile:width===844},false,'flight-guide');
      const board=page.locator('#c35-flight-guide');
      await board.waitFor();
      await board.getByRole('button',{name:'下一頁'}).click();
      assert.deepEqual(await board.locator('.c35-guide-number').allTextContents(),['10 顆','12 顆','10 顆']);
      assert.equal(await board.locator('img').count(),3);
      await board.locator('img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
      assert.equal(await board.evaluate(el=>el.scrollHeight<=el.clientHeight+1),true);
      await snap(page,'r8-well-'+width);
      assert.deepEqual(errors,[]);
      await page.close();
    }
    for(const [key,x] of [['dungeon-start',1050],['vendor-notes',1445],['fire-route',2750]]){
      const {page,errors}=await open(browser,{viewport:{width:1280,height:720}},false,key);
      const state=await status(page);
      assert.equal(state.x,x);
      assert.equal(state.scene,'under');
      assert.deepEqual(errors,[]);
      await page.close();
    }
  }finally{await browser.close();}
});

test('Revision 8 ground fire respawns on supported ground and the first wall torch ignites hydrogen', {timeout:75000},async()=>{
  const browser=await chromium.launch();
  try{
    const {page,errors}=await open(browser,{viewport:{width:1280,height:720}},false,'fire-route');
    const initial=await status(page);
    await page.keyboard.down('ArrowRight');
    await wait(page,hp=>templeNormalReview().hp<hp,initial.hp);
    await page.keyboard.up('ArrowRight');
    const safe=await status(page);
    assert.equal(safe.ground,true);
    assert.ok(safe.x>=2810&&safe.x<2840);
    assert.equal(safe.y,470);
    await page.evaluate(()=>c35QaResources.apply({H:14}));
    await wait(page,()=>templeNormalReview().readyToSwitch);
    await page.keyboard.press('Digit6');
    await page.keyboard.down('KeyZ');
    await page.keyboard.down('ArrowRight');
    try{
      await wait(page,()=>templeAccidentReview().phase==='blast');
      const {shot,recovery}=await page.evaluate(()=>templeAccidentReview());
      assert.equal(recovery.reason,'H');
      assert.ok(Math.abs(shot.contact.x-3240)<30);
    }finally{
      await page.keyboard.up('ArrowRight');
      await page.keyboard.up('KeyZ');
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('Revision 8 merchant purchases preserve prices, pack sizes and repeat visits', {timeout:75000},async()=>{
  const browser=await chromium.launch();
  try{
    const {page,errors}=await open(browser,{viewport:{width:1280,height:720}},false,'vendor-first');
    await page.evaluate(()=>c35QaResources.apply({coins:100,round:4,tankH:1,tankHe:1,gasH:1,gasHe:1}));
    await wait(page,()=>rpgActive?.id==='c35:vendor-first');
    await finishDialogue(page);
    const shop=page.locator('#c35-shop');
    await shop.waitFor();
    for(const [index,price,field,increase] of [[0,5,'U',10],[1,2,'rounds',3],[2,1,'H',102],[3,30,'He',102]]){
      const row=shop.locator('[data-shop-row="'+index+'"]');
      assert.match(await row.innerText(),new RegExp('合計 \\$'+price+'(?:\\D|$)'));
      const before=await status(page);
      await row.getByRole('button',{name:'購買',exact:true}).click();
      const after=await status(page);
      assert.equal(after.inventory.coins,before.inventory.coins-price);
      const amount=s=>field==='rounds'?s.rounds:field==='U'?s.stock.U:s.tankGas[field];
      assert.equal(amount(after),amount(before)+increase);
    }
    await shop.getByRole('button',{name:/返回探索/}).click();
    await walk(page,(await status(page)).shop-75);
    await page.keyboard.press('KeyE');
    await wait(page,()=>rpgActive?.id==='c35:vendor-return');
    await finishDialogue(page);
    await shop.waitFor();
    assert.equal((await status(page)).stock.U,10);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('Revision 9 Patch 3 ordinary entry: floor contact, craft, lift, gate and preserved hammer', {timeout:180000},async()=>{
  const browser=await chromium.launch();
  try{
    const ordinarySaveKeys=page=>page.evaluate(()=>[
      ADV_DEVTEST.rawGet.call(localStorage,SAVE_KEY+ADV_WS_SUFFIX),
      ADV_DEVTEST.rawGet.call(localStorage,SAVE_KEY+ADV_DEVPLAY_SUFFIX)
    ]);
    let beforeEntry;
    const {page,errors,evidence:stop}=await open(browser,{viewport:{width:1280,height:720}},false,undefined,
      async page=>{
        beforeEntry=await ordinarySaveKeys(page);
        return record(page,'r9-patch3-ordinary');
      });
    await wait(page,()=>templeSurfaceReview().art);
    const surfaceState=()=>page.evaluate(()=>templeSurfaceReview());
    async function contact(expected,name){
      await wait(page,y=>{
        const state=templeContactReview();
        return state.grounded&&state.floor===y&&Math.abs(state.speed)<.05&&state.dogFrame?.pose==='idle';
      },expected);
      const state=await page.evaluate(()=>templeContactReview());
      assert.equal(state.dogFrame.mode,'sprite');
      assert.ok(Math.abs(Math.abs(state.heroX-state.dog.x)-45)<1e-6);
      assert.equal(state.dog.y-state.floor,6);
      await snap(page,'r9-patch3-'+name);
    }
    const bag=()=>page.evaluate(()=>({
      b260:playerInventory.balloon260, round:playerInventory.roundBalloon,
      hammers:playerInventory.craftedItems.basicHammer,
      savedDur:playerInventory.equippedHammerDur, sandbox:c34.devBagStage,
      testLoadout:adventureTestLoadoutActive
    }));
    const startingBag=await bag();
    assert.equal(startingBag.sandbox,'3-5');
    assert.equal(startingBag.testLoadout,false);
    assert.equal(startingBag.hammers,1);
    assert.equal((await surfaceState()).hammer,6);
    await contact(470,'entrance');
    await page.locator('#btn-pause').click();
    await page.locator('#btn-pause-bag').click();
    const backpack=page.locator('#pause-bag-panel');
    await backpack.getByRole('button',{name:'武器・裝備',exact:true}).click();
    assert.match(await backpack.innerText(),/氣球槌/);
    assert.match(await backpack.innerText(),/6\s*\/\s*6/);
    await snap(page,'r9-patch1-backpack');
    await backpack.getByRole('button',{name:/關閉/}).click();
    await page.locator('#btn-pause-guidebook').click();
    const hammerRecipe=page.locator('#h2-panel-body [data-recipe-row="basicHammer"]');
    const craft=hammerRecipe.getByRole('button',{name:'製作',exact:true});
    assert.match(await hammerRecipe.innerText(),/基礎氣球槌/);
    await snap(page,'r9-patch1-recipe');
    await craft.click();
    await wait(page,()=>playerInventory.craftedItems.basicHammer===2);
    const crafted=await bag();
    assert.equal(crafted.b260,startingBag.b260-1);
    assert.equal(crafted.round,startingBag.round-2);
    await page.locator('#h2-panel-close').click();
    await page.locator('#btn-resume').click();
    await page.keyboard.down('Tab');
    const equipment=page.locator('#c35-equipment');
    try { await equipment.waitFor(); }
    finally { await page.keyboard.up('Tab'); }
    await equipment.getByRole('button',{name:/氣球槌/}).click();
    assert.equal((await surfaceState()).gear,'hammer');
    await page.keyboard.press('Digit1');
    await walk(page,1190);
    await snap(page,'r9-patch3-covered-well');
    await page.keyboard.down('ArrowRight');
    await page.keyboard.press('Space');
    try{await wait(page,()=>templeNormalReview().x>1370);}
    finally{await page.keyboard.up('ArrowRight');}
    assert.equal((await status(page)).trap,undefined);
    await walk(page,2410);
    await page.keyboard.down('ArrowRight');
    try{await wait(page,()=>rpgActive?.id==='rpg020_find:c35-gas-note');}
    finally{await page.keyboard.up('ArrowRight');}
    await snap(page,'r9-surface-note');
    await wait(page,()=>rpgTypeDone);
    await page.keyboard.press('Enter');
    await wait(page,()=>rpgActive?.id==='advnote_read:c35-gas-note');
    const noteZoom=page.getByRole('button',{name:/放大/});
    await noteZoom.click();
    const noteScroll=page.locator('.advn-scroll');
    const area=await noteScroll.boundingBox();
    await page.mouse.move(area.x+area.width/2,area.y+area.height/2);
    await page.mouse.wheel(220,260);
    await wait(page,()=>document.querySelector('.advn-scroll').scrollTop>0);
    assert.equal(await page.evaluate(()=>{
      const scroll=document.querySelector('.advn-scroll');
      return Math.abs(scroll.scrollWidth/scroll.clientWidth-1.8)<.01;
    }),true);
    await snap(page,'r9-patch3-note-zoom');
    await page.getByRole('button',{name:/縮小/}).click();
    await snap(page,'r9-patch3-note-fit');
    await page.getByRole('button',{name:'看完了'}).click();
    assert.equal((await status(page)).note,true);
    await walk(page,2750);
    await walk(page,3010);
    await snap(page,'r9-patch3-lower-switch');
    await walk(page,3045);
    await page.keyboard.press('Digit2');
    await page.keyboard.press('KeyZ');
    await wait(page,()=>templeSurfaceReview().platform.y===265);
    assert.equal((await surfaceState()).hammer,6);
    await page.keyboard.press('KeyZ');
    await wait(page,()=>templeSurfaceReview().platform.y===470);
    await page.keyboard.press('Digit1');
    await walk(page,3302);
    await snap(page,'r9-patch3-lift-bottom');
    await page.keyboard.press('KeyZ');
    await page.waitForTimeout(460);
    assert.equal((await surfaceState()).platform.y,470);
    await page.keyboard.press('Digit2');
    const before=(await surfaceState()).hammer;
    await page.keyboard.press('KeyZ');
    await wait(page,()=>templeSurfaceReview().platform.y<440);
    await snap(page,'r9-lift-moving');
    await wait(page,()=>templeSurfaceReview().platform.y===265);
    assert.equal((await status(page)).y,265);
    assert.equal((await surfaceState()).hammer,before);
    await contact(265,'lift-top');
    assert.ok((await surfaceState()).dogFrame.y<300);
    await page.keyboard.press('KeyZ');
    await wait(page,()=>templeSurfaceReview().platform.y===470);
    assert.equal((await status(page)).y,470);
    await page.keyboard.press('KeyZ');
    await wait(page,()=>templeSurfaceReview().platform.y===265);
    await walk(page,3538);
    await page.keyboard.press('KeyZ');
    await wait(page,()=>templeSurfaceReview().platform.y===470);
    await page.keyboard.press('KeyZ');
    await wait(page,()=>templeSurfaceReview().platform.y===265);
    assert.equal((await surfaceState()).hammer,6);
    await snap(page,'r9-patch3-upper-switch');
    await walk(page,3730);
    await contact(265,'upper-ledge');
    await walk(page,4140);
    await contact(329,'first-step');
    await walk(page,4360);
    await contact(392,'second-step');
    await walk(page,4740);
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(420);
    await page.keyboard.up('ArrowRight');
    assert.ok((await status(page)).x<4796,'the slab stops the hero at its visible edge');
    await walk(page,4642);
    await page.keyboard.down('ArrowRight');
    try{await wait(page,()=>templeSurfaceReview().face===1);}
    finally{await page.keyboard.up('ArrowRight');}
    await snap(page,'r9-gate-closed');
    await page.keyboard.press('KeyZ');
    await wait(page,()=>templeSurfaceReview().gateTravel>230);
    await snap(page,'r9-gate-moving');
    await wait(page,()=>templeSurfaceReview().gateTravel===729);
    await walk(page,5220);
    assert.ok((await status(page)).x>4910);
    await wait(page,()=>templeSurfaceReview().prep);
    await snap(page,'r9-gate-open');
    await walk(page,5965);
    await snap(page,'r9-eric');
    await page.keyboard.down('ArrowRight');
    try{await page.getByRole('heading',{name:/已抵達地面神殿出口/}).waitFor();}
    finally{await page.keyboard.up('ArrowRight');}
    await snap(page,'r9-surface-clear');
    await stop();
    assert.deepEqual(errors,[]);
    assert.equal(await page.evaluate(()=>c2Flow().stage35?.claimed),true);
    const worn=await bag();
    assert.equal(worn.savedDur,crafted.savedDur);
    assert.deepEqual(await ordinarySaveKeys(page),beforeEntry);
    await page.reload();
    await page.locator('#btn-start-gate-go').click({timeout:65000});
    await wait(page,()=>document.querySelector('.c35-active')&&templeSurfaceReview().art);
    assert.deepEqual(await bag(),worn);
    assert.equal((await surfaceState()).hammer,6);
    await page.evaluate(()=>{
      const key=c34BagKey('3-5',c34BagMode());
      const saved=JSON.parse(localStorage.getItem(key));
      saved.craftedItems.basicHammer=0;
      saved.equippedHammerDur=0;
      localStorage.setItem(key,JSON.stringify(saved));
    });
    await page.reload();
    await page.locator('#btn-start-gate-go').click({timeout:65000});
    await wait(page,()=>document.querySelector('.c35-active')&&templeSurfaceReview().art);
    assert.equal((await surfaceState()).hammer,0);
    await page.locator('#btn-pause').click();
    await page.locator('#btn-pause-guidebook').click();
    await craft.click();
    await wait(page,()=>equippedHammer.currentDur===6);
    assert.equal((await bag()).hammers,1);
  }finally{await browser.close();}
});

test('Revision 9 QA links, touch lift and well wording', {timeout:125000},async()=>{
  const browser=await chromium.launch();
  try{
    const options={viewport:{width:844,height:390},isMobile:true,hasTouch:true};
    const {page,errors}=await open(browser,options,false,'surface-lift');
    const state=()=>page.evaluate(()=>templeSurfaceReview());
    const cdp=await page.context().newCDPSession(page);
    async function tap(selector){
      const box=await page.locator(selector).boundingBox();
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[
        {x:box.x+box.width/2,y:Math.min(386,box.y+box.height/2)}
      ]});
      await page.waitForTimeout(140);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }
    await wait(page,()=>templeSurfaceReview().art);
    assert.equal((await status(page)).scene,'hall');
    assert.equal((await status(page)).x,3302);
    assert.deepEqual(await page.evaluate(()=>[playerInventory.unlockedRecipes.basicHammer,
      playerInventory.craftedItems.basicHammer,equippedHammer.currentDur,c34.devBagStage]),[true,1,6,'3-5-qa']);
    await tap('#btn-attack');
    await page.waitForTimeout(530);
    assert.equal((await state()).platform.y,470);
    await tap('#btn-switch-weapon');
    await wait(page,()=>templeSurfaceReview().gear==='hammer');
    await tap('#btn-attack');
    await wait(page,()=>templeSurfaceReview().platform.y<420);
    await snap(page,'r9-phone-lift');
    await wait(page,()=>templeSurfaceReview().platform.y===265);
    assert.equal((await status(page)).y,265);
    const dog=(await state()).dogFrame;
    assert.equal(dog.mode,'sprite');
    assert.ok(dog.y<300,'dog follows the platform to the upper floor');
    assert.equal((await state()).hammer,6);
    await page.reload();
    await page.locator('#btn-start-gate-go').click({timeout:65000});
    await wait(page,()=>!!window.templeSurfaceReview&&!!document.querySelector('.c35-active'));
    assert.equal((await state()).hammer,6);
    assert.equal((await status(page)).x,3302);
    assert.deepEqual(errors,[]);
    await page.close();

    for(const [key,x] of [['surface-route',130],['surface-strike',3040],['surface-gate',4640],['surface-note',2290]]){
      const {page,errors}=await open(browser,{viewport:{width:1024,height:768},hasTouch:true},false,key);
      const actor=await status(page);
      assert.equal(actor.x,x);
      assert.equal(actor.scene,'hall');
      await snap(page,'r9-tablet-'+key);
      if(key==='surface-gate'){
        await page.locator('#btn-switch-weapon').tap();
        await wait(page,()=>templeSurfaceReview().gear==='hammer');
        const tablet=await page.context().newCDPSession(page);
        const box=await page.locator('#btn-attack').boundingBox();
        await tablet.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[
          {x:box.x+box.width/2,y:box.y+box.height/2}
        ]});
        await page.waitForTimeout(140);
        await tablet.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        await wait(page,()=>templeSurfaceReview().gateTravel===729);
        assert.equal(await page.evaluate(()=>equippedHammer.currentDur),6);
        await snap(page,'r9-patch3-tablet-gate-open');
      }
      assert.deepEqual(errors,[]);
      await page.close();
    }
    const well=await open(browser,{viewport:{width:844,height:300},isMobile:true,hasTouch:true},false,'flight-guide');
    const board=well.page.locator('#c35-flight-guide');
    await board.getByRole('button',{name:'下一頁'}).click();
    await board.getByRole('button',{name:'下一頁'}).click();
    assert.match(await board.innerText(),/每處火把會弄破1顆氣球。/);
    assert.match(await board.innerText(),/現實安全：氫氣易燃/);
    assert.ok(await board.getByRole('img',{name:/氦氣球/}).count());
    await snap(well.page,'r9-well-guide');
    assert.deepEqual(well.errors,[]);
  }finally{await browser.close();}
});
