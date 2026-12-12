const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib'),path=require('node:path');
const source=fs.readFileSync(require.resolve('../chapter3-temple.js'),'utf8');
const entry=fs.readFileSync(require.resolve('../chapter3-temple-entry.js'),'utf8');
const flight=require('../chapter3-temple-flight.js');
const artDir=path.join(__dirname,'../chapter3-temple-assets/shaft/A58/v1.1');
const manifest=JSON.parse(fs.readFileSync(path.join(artDir,'manifest.json')));
function decodePng(file){
  const data=fs.readFileSync(path.join(artDir,file)),w=data.readUInt32BE(16),h=data.readUInt32BE(20);
  assert.equal(data[24],8);assert.equal(data[25],6);assert.equal(data[28],0);
  const parts=[];for(let pos=8;pos<data.length;){const n=data.readUInt32BE(pos);if(data.toString('ascii',pos+4,pos+8)==='IDAT')parts.push(data.subarray(pos+8,pos+8+n));pos+=12+n;}
  const raw=zlib.inflateSync(Buffer.concat(parts)),rgba=new Uint8Array(w*h*4),stride=w*4;
  function paeth(a,b,c){const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;}
  for(let y=0;y<h;y++){const f=raw[y*(stride+1)];for(let x=0;x<stride;x++){const i=y*stride+x,a=x>=4?rgba[i-4]:0,b=y?rgba[i-stride]:0,c=y&&x>=4?rgba[i-stride-4]:0;
    rgba[i]=raw[y*(stride+1)+1+x]+([0,a,b,(a+b)>>1,paeth(a,b,c)][f]);}}
  return {naturalWidth:w,naturalHeight:h,data:rgba};
}
function setup(){
  const img={};let painted;
  const env={floor:470,flight,img,assetReady:a=>Boolean(a),document:{createElement:()=>({getContext:()=>({drawImage:a=>{painted=a;},getImageData:()=>({data:painted.data})})})}};
  vm.createContext(env);
  vm.runInContext(source.slice(source.indexOf('const exitPlatforms='),source.indexOf('const FIRE_START='))+
    source.slice(source.indexOf('function shaftAscentHeight('),source.indexOf('const shrineSites='))+
    '\nglobalThis.api={shaftFireFrame,shaftFireVisibleContact,shaftFireBounds,shaftFireSites,shaftAscentHeight};',env);
  return env;
}
test('21 official flame frames play in manifest order and real alpha gates harm',()=>{
  const e=setup(),api=e.api;let ms=0;
  assert.equal(api.shaftFireFrame(89),null);
  for(const f of manifest.frames){
    const art=decodePng(f.file);e.img['a58FX-'+f.file.replace('.png','')]=art;
    const tick=90+(ms+f.duration_ms/2)*60/1000;
    assert.equal(api.shaftFireFrame(tick).key,'a58FX-'+f.file.replace('.png',''));
    assert.deepEqual([art.naturalWidth,art.naturalHeight],manifest.canvas);
    ms+=f.duration_ms;
  }
  assert.equal(ms,1500);assert.equal(api.shaftFireFrame(180),null);
  for(const site of api.shaftFireSites){
    const b=api.shaftFireBounds(site),far=site.side===1?b.right-8:b.left;
    assert.equal(api.shaftFireVisibleContact(site,91,far,far+8,b.top,b.bottom),null);
    assert.ok(api.shaftFireVisibleContact(site,110,b.left,b.right,b.top,b.bottom));
    assert.equal(api.shaftFireVisibleContact(site,178,b.left,b.right,b.top,b.bottom),null);
    assert.equal(api.shaftFireVisibleContact(site,180,b.left,b.right,b.top,b.bottom),null);
  }
});
test('1360px shaft full ascent uses unchanged speed, airtime and well lift ratio',()=>{
  const {api}=setup(),required=1360*flight.well/flight.equivalent;
  for(const [gas,count] of [['H',14],['He',17],['U',14]]){
    assert.equal(flight.count(gas,required),count);
    const points=flight.lift(gas,Array(count).fill(1),count);
    assert.equal(api.shaftAscentHeight(points,1360),1360);
    assert.ok(api.shaftAscentHeight(points-flight.pointsPerBalloon[gas],1360)<=250);
    // Isolated vertical movement, not a whole-stage or hazard navigation playthrough.
    let y=470,vy=0,frames=0;const speed=gas==='He'?2.9:4.3;
    while(y>-890&&frames<flight.flightFrames(points)){vy=Math.max(-speed,vy-.78);y=Math.max(-890,y+vy);frames++;}
    assert.equal(y,-890);assert.ok(frames<flight.flightFrames(points));
  }
  assert.equal(api.shaftAscentHeight(40,1360),flight.normalHeight(40));
  assert.equal(api.shaftAscentHeight(40,160),160);
  assert.equal(flight.well,120);assert.equal(flight.normalHeight(170),250);
});
test('3-5 home departure reuses mandatory dog gate and action prompt',()=>{
  let gate={kind:'blocked',msg:'3-4 需要氣球小狗同行。',fix:{card:'recipes'}};
  const env={c34DogDeparture:()=>gate,retryTemple:()=>false};vm.createContext(env);
  vm.runInContext(entry.slice(entry.indexOf('  function templeDogDeparture()'),entry.indexOf('  window.h2DepartCheck ='))+'\nglobalThis.check=templeDogDeparture;',env);
  assert.equal(env.check().kind,'blocked');assert.equal(env.check().msg,'3-5 需要氣球小狗同行。');assert.equal(env.check().fix.card,'recipes');
  gate={kind:'blocked',msg:'請先安排氣球小狗同行，再前往風之峽谷。',fix:{card:'dog'}};
  assert.equal(env.check().fix.card,'dog');assert.match(env.check().msg,/神殿遺跡/);
  gate={kind:'go'};assert.equal(env.check().kind,'go');
  assert.match(entry,/bringBalloonDog=nextBringDog===true;\s*levelStartBringDog=bringBalloonDog;nextBringDog=false/);
});
test('merchant only thanks once at explicit return after transaction',()=>{
  const events=[],env={mode:'shop',gameState:'playing',shop:{hidden:false,classList:{remove:()=>{}}},play:()=>{env.mode='play';},syncTempleMusic:()=>{},window:{},vendor:x=>x,dialog:(...a)=>events.push(a[1][0])};
  vm.createContext(env);vm.runInContext('let shopPurchased=false;'+source.slice(source.indexOf('function closeShop('),source.indexOf('function needsPracticeSupplies('))+'\nglobalThis.close=closeShop;globalThis.bought=()=>shopPurchased=true;',env);
  env.close(true);assert.equal(events.length,0);
  env.mode='shop';env.bought();env.bought();assert.equal(events.length,0);
  env.close(true);assert.deepEqual(events,['謝謝{g:惠顧}！']);env.close(true);assert.equal(events.length,1);
  env.mode='shop';env.bought();env.close(false);assert.equal(events.length,1);
  assert.match(source,/shopPurchased=true;openShop\('購買成功'\)/);
  assert.match(source,/closest\('\.h2-close'\)\)closeShop\(true\)/);
});
test('climb head scale, feet and dog use the same transform and exit aligns with ladder',()=>{
  const env={player:{w:40},HERO_DRAW_SCALE:3,standingHeroArt:{size:410,top:13,sole:400}};vm.createContext(env);
  vm.runInContext(source.slice(source.indexOf('function shaftClimbScale('),source.indexOf('function drawEngineeringLadder('))+'\nglobalThis.k=shaftClimbScale;',env);
  assert.ok(Math.abs(env.k()*149-120*387/300*120/410)<1e-10);
  assert.match(source,/const left=p.x-A57.root\[0\]\*k,top=p.y\+standingSoleOffset\(\)-A57.root\[1\]\*k/);
  assert.match(source,/left\+frame.dogX\*k,top\+frame.dogY\*k,A57.dogSize\[0\]\*k,A57.dogSize\[1\]\*k/);
  assert.match(source,/shaftExitTravel=1;shaftClimbDogFollowing=Boolean\(bringBalloonDog\);p.x=EXIT_SHAFT.goalX/);
});
