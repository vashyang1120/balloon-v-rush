const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const read=name=>fs.readFileSync(require.resolve('../'+name),'utf8');
const temple=read('chapter3-temple.js'),dice=read('chapter3-treasure-interaction.js');
const flight=require('../chapter3-temple-flight.js'),model=require('../chapter3-treasure-dice.js');
function setup(){
  const events=[],env={floor:470,p:{x:5277,y:70,face:1,ground:true},dog:{x:0,y:0},player:{hp:3,w:40,h:64},keys:{},pressed:{},
    bringBalloonDog:true,attached:false,inflating:false,horizontalInput:()=>0,sound:k=>events.push(k),sfxPlay:k=>events.push(k),notify:()=>{},releaseFlight:()=>{},releaseAction:()=>{}};
  vm.createContext(env);
  const code=temple.slice(temple.indexOf('const exitPlatforms='),temple.indexOf('const FIRE_START='));
  vm.runInContext(code+'\nglobalThis.api={shaftPunchState,shaftFallHurt,shaftLadderNear,shaftLadderStep,updateShaftClimb,stepShaftPunches,stopShaftClimb,setClock:v=>shaftFireClock=v,read:()=>({shaftClimb,shaftClimbDogFollowing,shaftKnockFrames,shaftKnockDir,shaftHurtFrames})};',env);
  return {env,api:env.api,events};
}
test('spring glove retracts, warns, extends and hits only once without HP loss',()=>{
  const {env,api,events}=setup();
  assert.equal(api.shaftPunchState(-1).state,'idle');
  assert.equal(api.shaftPunchState(29).state,'warning');
  assert.equal(api.shaftPunchState(30).state,'extend');
  assert.equal(api.shaftPunchState(38).state,'hold');
  assert.equal(api.shaftPunchState(48).state,'retract');
  assert.equal(api.shaftPunchState(60).state,'cooldown');
  for(let tick=0;tick<65;tick++){api.setClock(tick);api.stepShaftPunches(env.p.x,env.p.y);}
  assert.equal(env.player.hp,3);assert.equal(api.read().shaftKnockDir,-1);
  assert.equal(api.read().shaftKnockFrames,24);assert.equal(api.read().shaftHurtFrames,30);
  assert.deepEqual(events,['hammerSwing','hammerHit','player_hurt']);
});
test('only a high drop to shaft floor triggers no-damage Hurt',()=>{
  const {api}=setup();
  assert.equal(api.shaftFallHurt(-166,-166),false);
  assert.equal(api.shaftFallHurt(-166,-250),false);
  assert.equal(api.shaftFallHurt(-166,-90),false);
  assert.equal(api.shaftFallHurt(394,470),false);
  assert.equal(api.shaftFallHurt(314,470),true);
  assert.equal(api.shaftFallHurt(-330,470),true);
  assert.equal(api.shaftFallHurt(null,470),false);
});
test('ladder climbs both directions, carries dog only when following, restores on dismount',()=>{
  const {env,api}=setup();env.p.x=5202;env.p.y=-810;
  env.keys.ArrowUp=true;
  assert.ok(api.updateShaftClimb());assert.equal(api.read().shaftClimbDogFollowing,true);
  for(let i=0;i<40&&api.read().shaftClimb;i++)api.updateShaftClimb();
  assert.equal(env.p.y,-890);assert.equal(env.p.ground,true);assert.equal(api.read().shaftClimbDogFollowing,false);
  env.keys.ArrowUp=false;env.keys.ArrowDown=true;env.bringBalloonDog=false;
  assert.ok(api.updateShaftClimb());assert.equal(api.read().shaftClimbDogFollowing,false);
  for(let i=0;i<80&&api.read().shaftClimb;i++)api.updateShaftClimb();
  assert.equal(env.p.y,-730);assert.equal(env.p.ground,true);assert.equal(api.read().shaftClimb,false);
  assert.match(temple,/scene!=='hall'&&!shaftClimb&&!shaftExitTravel\)drawTempleDog/);
});
test('well torch collision is checked even below full-flight threshold',()=>{
  const {env}=setup(),events=[];
  Object.assign(env,{p:{x:1050,y:350},attached:true,wellFlying:false,wellHeatSeen:new Set(),WELL_HEAT:[{level:358,side:-1},{level:237,side:1}],START:1050,WELL_TORCH_INSET:35,flightCount:3,flightGas:'H',flight,
    torchFlameBounds:({x,y})=>({left:x-15,right:x+15,top:y-55,bottom:y-13}),nearWell:()=>true,injury:gas=>events.push(gas)});
  vm.runInContext(temple.slice(temple.indexOf('function heatCheck('),temple.indexOf('function rpgLine('))+'\nglobalThis.heat=heatCheck;',env);
  env.heat(360,1050);assert.deepEqual(events,['H']);
  assert.ok(!flight.enough(flight.lift('H',[1,1,1],3),flight.well));
});
test('temple duel saves roll before animation and claims only after visible result',()=>{
  let awarded=0,rollSaved,scene,settle,inventory={coins:10,craftedItems:{balloonDice:1},balloonDiceSpent:0};
  const env={chapter3TreasureDice:model,gameState:'playing',assetGateActive:false,rpgActive:null,playerInventory:inventory,levelStartSnapshot:null,
    v395Count:()=>inventory.craftedItems.balloonDice,saveInventory:()=>true,advGuardWrite:()=>{},sfxPlay:()=>{},bringBalloonDog:true,
    Image:function(){},resolveAdventureAssetSrc:s=>s,rpgOpen:obj=>{scene=obj;return true;},rpgShowPage:()=>{}};
  vm.createContext(env);
  vm.runInContext(dice+'\nglobalThis.offer=offerDiceReward;showDiceDuel=(scene,rolls,result,cb)=>{globalThis.result=result;globalThis.settle=cb;};',env);
  env.offer({id:'3-5:shaft-bag-9',coin:{},coins:10,isClaimed:()=>awarded>0,pendingStageRoll:()=>rollSaved,saveStageRoll:r=>rollSaved=r,claimStageReward:n=>{awarded=n;return true;}});
  scene.onOption('dice-accept');assert.ok(rollSaved);assert.equal(awarded,0);assert.equal(inventory.craftedItems.balloonDice,1);
  env.settle();assert.equal(awarded,env.result.coins);assert.equal(inventory.craftedItems.balloonDice,0);
  const reveal=dice.slice(dice.indexOf('async function showDiceDuel'));
  assert.ok(reveal.lastIndexOf('rpgShowPage(0);')>reveal.indexOf('board.dataset.points'));
  assert.ok(reveal.indexOf('if(settle&&!settle())')>reveal.indexOf("scene.onOption = () => rpgClose('finished');"));
});

test('ground, dungeon and shaft pickups use persistent unique claims and existing inventory',()=>{
  const {env}=setup(),saved={},inventory={roundBalloon:0};
  Object.assign(env,{scene:'hall',playerInventory:inventory,templeState:()=>saved,sizes:{He:[]},stock:{He:0},groundedFloatPickupGeometry:item=>({hit:{x:item.x-20,y:item.deckY-59,w:40,h:40}}),rectsOverlap:(x,y,w,h,a,b,c,d)=>x<a+c&&x+w>a&&y<b+d&&y+h>b,v395Cap:()=>99,persistTemple:()=>{},sfxPlay:()=>{}});
  vm.runInContext(temple.slice(temple.indexOf('function collectTempleRoundPickups('),temple.indexOf('function drawTempleRoundPickups('))+'\nglobalThis.collect=collectTempleRoundPickups;globalThis.pickups=templeRoundPickups;',env);
  assert.equal(new Set(env.pickups.map(p=>p.id)).size,env.pickups.length);
  env.p.x=540;env.p.y=470;env.collect();env.collect();assert.equal(inventory.roundBalloon,1);
  env.scene='under';env.p.x=230;env.collect();env.collect();assert.equal(inventory.roundBalloon,2);
  env.p.x=5130;env.p.y=-10;env.collect();env.collect();assert.equal(env.stock.He,4);
  assert.equal(saved.roundPickups['shaft-6'],true);
});
