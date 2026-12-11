const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const read=name=>fs.readFileSync(require.resolve('../'+name),'utf8');
const temple=read('chapter3-temple.js');
const dice=read('chapter3-treasure-interaction.js');
const model=require('../chapter3-treasure-dice.js');
test('crusher impact occurs on the floor crossing only',()=>{
  const code=temple.match(/if\(previousMechanism\.crusher<floor&&surfaceState\.crusher\.bottom>=floor\)\s*sfxPlay\('bossWallImpact',\{vol:\.85\}\);/)[0];
  let count=0;
  const step=new Function('previousMechanism','surfaceState','floor','sfxPlay',code);
  for(const [previous,bottom] of [[370,381],[458,469],[469,480],[480,483],[483,479],[479,468],[468,464]])
    step({crusher:previous},{crusher:{bottom}},470,()=>count++);
  assert.equal(count,1);
});
test('guard bandage heals half a heart, otherwise stores once and persists',()=>{
  const code=temple.slice(temple.indexOf('const hallHeartPatches='),temple.indexOf('for(const item of [hallCylinder'));
  const saved={}, inventory={items:{}}, player={hp:2,maxHp:3,w:40,h:64};
  let saves=0,heals=0;
  const env={player,playerInventory:inventory,p:{x:6070,y:470},templeState:()=>saved,
    rectsOverlap:(x,y,w,h,a,b,c,d)=>x<a+c&&x+w>a&&y<b+d&&y+h>b,
    triggerAdventureHealFx:n=>heals+=n,notify:()=>{},ensureInventoryItems:()=>{},v395Cap:()=>5,sfxPlay:()=>{},persistTemple:()=>saves++};
  vm.createContext(env);
  vm.runInContext(code+'\nglobalThis.collect=collectHallHeartPatches;',env);
  env.collect(); env.collect();
  assert.equal(player.hp,2.5); assert.equal(heals,.5);assert.equal(saves,1);
  player.hp=3;env.p.x=6620;env.collect();env.collect();
  assert.equal(inventory.items.bandage,1);assert.equal(saves,2);
  assert.deepEqual({...saved.heartPatchPickups},{sword:true,hammer:true});
});
test('temple bag shares existing dice payout and uses stage ledger, not prior-stage snapshot',()=>{
  let saves=0, awarded=0;
  const inventory={coins:83,craftedItems:{balloonDice:1},balloonDiceSpent:0};
  const env={chapter3TreasureDice:model,playerInventory:inventory,levelStartSnapshot:null,
    v395Count:()=>inventory.craftedItems.balloonDice,saveInventory:data=>{assert.equal(data.coins,83);saves++;return true;},
    advGuardWrite:()=>{},sfxPlay:()=>{},bringBalloonDog:true};
  vm.createContext(env);
  vm.runInContext(dice+'\nglobalThis.claim=ch3TreasureClaim;',env);
  const source={id:'3-5:west-coin-bag',coin:{},coins:24,isClaimed:()=>awarded>0,claimStageReward:n=>{awarded=n;return true;}};
  assert.equal(env.claim(source,{player:6,spirit:1}).coins,48);
  assert.equal(awarded,48);assert.equal(inventory.craftedItems.balloonDice,0);assert.equal(saves,1);
  assert.equal(env.claim(source,null),null);
  awarded=0;
  assert.equal(env.claim(source,null).coins,24);
  assert.equal(awarded,24);assert.equal(saves,1);
  assert.equal(model.payoutCoins(24,{player:1,spirit:6}).coins,12);
  assert.equal(model.payoutCoins(24,{player:3,spirit:3}).coins,24);
});
test('tank draw uses selected gear, and never substitutes geometry',()=>{
  assert.ok(temple.includes("tank(p.x+p.face*42,p.y,currentGear()[4],p.face)"));
  const draw=temple.slice(temple.indexOf('function tank(x,y,type,face)'),temple.indexOf('function tank(x,y,type,face)')+400);
  assert.match(draw,/assetReady\(img\['tank_'\+type\]\)/);
  assert.doesNotMatch(draw,/roundRect|createLinearGradient/);
});
test('torch mounting plate lies within the stone support without changing flame origins',()=>{
  const width=Number(temple.match(/const TORCH_SUPPORT_WIDTH=(\d+)/)[1]);
  const overlap=Number(temple.match(/const TORCH_MOUNT_OVERLAP=(\d+)/)[1]);
  assert.ok(overlap>=80*62/218);
  assert.ok(overlap<=width);
});
