'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../chapter3-temple.js'),'utf8');
const slice=(a,b)=>{const x=source.indexOf(a),y=source.indexOf(b,x+a.length);assert.ok(x>=0&&y>x,a);return source.slice(x,y);};
const helpers=slice('function vendorDisguised','function beginInflate');
const migrate=slice('  if(restoreWellProgress(saved))','  if((retryAfterDeath||resetBattle)&&saved.parasite)');
const trap=slice('    const atWell=','    if(p.y>565)');
const plain=o=>JSON.parse(JSON.stringify(o));
const noop=()=>{};
function fixture(saved={}){
 const events=[],e={saved,templeState:()=>saved,unlocked:{H:false,He:false},tankGas:{H:0,He:0},sizes:{H:[],He:[],U:[]},freeRounds:0,
  collectedCoins:new Map(),playerInventory:{coins:20},seen:new Set(),p:{x:420,y:470,vy:0},score:0,floor:470,
  saveInventory:()=>events.push(plain(saved)),play:noop,notify:noop,sound:noop,mode:'play',bringBalloonDog:true,leave:noop,
  getLevelIndexByStageId:()=>8,openHomeScreen:noop,HALL_TRAP:1227,HALL_EXIT:1343,scarabLesson:null,
  encounters:{setWestSwarmTerrain:noop},dungeonEncounter:{swarms:[{}]},pressed:{},sfxPlay:noop,rpgLine:noop,dialog:()=>events.push('trap'),enterWell:()=>events.push('enter')};
 const coins=slice('const hallExtraCoins=','const dungeonExtraCoins=');
 const collect=slice('    for(const a of hallExtraCoins)','    collectHallHeartPatches();');
 vm.createContext(e);vm.runInContext(helpers+coins+slice('function purchase(','const shop=')+slice('function returnTempleHome','for(const [button,action]')+
  'function reenter(){'+migrate+'}function groundPickup(){'+collect+'}function trapStep(){'+trap+'}',e);
 return {e,events};
}
test('P10-A fresh begin persists explicit unopened state; actual ground pickup and return home do not open it',()=>{
 const saved={}, {e,events}=fixture(saved);e.reenter();assert.deepEqual(events[0],{wellOpened:false});
 e.groundPickup();e.groundPickup();assert.deepEqual(plain(saved.pendingStageCoins),{'p2-hall-coin-0':1});
 e.returnTempleHome();assert.equal(saved.retryAtHome,true);e.reenter();assert.equal(saved.wellOpened,false);assert.notEqual(saved.firstLandingSeen,true);
 assert.equal(e.playerInventory.coins,20);
});
test('P10-A actual ground coin spent through existing purchase ledger remains a non-underground save on reload',()=>{
 const saved={}, {e}=fixture(saved);e.reenter();e.groundPickup();assert.equal(e.purchase(1,()=>true),true);
 assert.deepEqual(plain(saved.pendingStageCoins),{'p2-hall-coin-0':0});assert.deepEqual(plain(saved.spentStageCoins),{'p2-hall-coin-0':1});
 const legacy=plain(saved);delete legacy.wellOpened;const {e:reload}=fixture(legacy);reload.reenter();
 assert.equal(legacy.wellOpened,false);assert.equal(legacy.firstLandingSeen,undefined);
});
test('P10-A ground-only old save then first downward crossing retains real trap and persistence; upward/noncrossing does not trigger',()=>{
 const saved={pendingStageCoins:{'p2-hall-coin-0':1}}, {e,events}=fixture(saved);e.reenter();assert.equal(saved.wellOpened,false);
 e.p={x:1285,y:471.6,vy:-1};e.oldY=472;e.trapStep();assert.equal(saved.wellOpened,false);
 e.oldY=470.55;e.p.vy=1;e.trapStep();assert.equal(saved.wellOpened,true);assert.equal(saved.wellOpenedBy,'trap');
 assert.equal(events.at(-1),'trap');assert.equal(events.at(-2).wellOpened,true);assert.notEqual(saved.firstLandingSeen,true);
});
test('P10-A genuine legacy underground IDs, merchant and helium migrate; mixed historical ledgers do too',()=>{
 for(const saved of [{vendorMet:true},{unlocked:{He:true}},{tankGas:{He:4}},{pendingStageCoins:{125:24,'p2-hall-coin-0':1}},
 {spentStageCoins:{2290:1}},{pendingStageCoins:{'p2-under-coin-2':1}},{spentStageCoins:{'shaft-9':10}},{pendingStageCoins:{1720:1}}]){
  const {e}=fixture(saved);assert.equal(e.restoreWellProgress(saved),true);assert.equal(saved.wellOpened,true);assert.equal(saved.firstLandingSeen,true);assert.equal(saved.wellOpenedBy,'legacy-underground');assert.equal(e.restoreWellProgress(saved),false);
 }
});
test('P10-A explicit false is authoritative even with underground-route supplies; true and older migrated records are not cleared',()=>{
 const untouched=[{wellOpened:false,vendorMet:true,unlocked:{He:true},pendingStageCoins:{125:24}},
 {wellOpened:true,wellOpenedBy:'trap',firstLandingSeen:false},{wellOpened:true,wellOpenedBy:'legacy-underground',firstLandingSeen:true,pendingStageCoins:{'p2-hall-coin-0':1}}];
 for(const saved of untouched){const before=plain(saved),{e,events}=fixture(saved);e.reenter();assert.deepEqual(plain(saved),before);assert.equal(events.length,0);}
 const ground={pendingStageCoins:{'p2-hall-coin-6':1},spentStageCoins:{'p2-hall-coin-1':1},unknown:'preserve'};
 const {e}=fixture(ground);e.reenter();assert.equal(ground.wellOpened,false);assert.equal(ground.unknown,'preserve');
});
