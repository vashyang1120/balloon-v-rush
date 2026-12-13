'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=n=>fs.readFileSync(require.resolve('../'+n),'utf8');
const src=read('chapter3-temple.js'),entry=read('chapter3-temple-entry.js'),hallSrc=read('chapter3-temple-hall.js');
const surface=require('../chapter3-temple-surface.js'),hall=require('../chapter3-temple-hall.js'),accident=require('../chapter3-temple-accident.js');
const slice=(a,b,s=src)=>{const start=s.indexOf(a),end=s.indexOf(b,start+a.length);assert.ok(start>=0&&end>start,a);return s.slice(start,end);};
const plain=o=>JSON.parse(JSON.stringify(o));
const noop=()=>{};
function run(code,env){vm.createContext(env);vm.runInContext(code,env);return env;}
const wellHelpers=slice('function vendorDisguised','function beginInflate');
const wellTravel=slice('function startWellTravel','function wellTravelerFeet');
const shaft=slice('function beginShaftExit','function horizontalInput');

test('P9 actual jump and landing branch crosses intact well and final hall aperture without taking trap',()=>{
 const saved={},events=[],g=surface.create();
 const env={surface,surfaceState:g,floor:470,scene:'hall',HALL_TRAP:surface.well.left,HALL_EXIT:surface.well.right,HALL_END:surface.end,
   HALL_SHAFT:{left:7667,right:7783},START:1050,EXIT_SHAFT:{left:5000},p:{x:surface.well.left-15,y:470,ground:true,vy:0,face:1},player:{w:60,h:64},
   pressed:{Space:true},keys:{},horizontalInput:()=>1,knocked:false,blocking:false,staggered:false,currentGear:()=>['sword'],c2Umb:{},wellFlying:false,wear:false,attached:false,landed:false,
   terrainFlightCeiling:()=>69,advanceFloatMotion:()=>false,inFinalShaft:()=>false,scarabLesson:null,encounters:{},dungeonEncounter:{swarms:[{}]},
   platforms:[{x:0,y:470,w:surface.well.left},{x:surface.well.right,y:470,w:surface.lift.x-surface.well.right}],oldDeckY:new Map(),
   previousButtonY:surface.controls.map(c=>surface.buttonY(c,g)),WELL_HAY_TOP:445,sound:k=>events.push(k),
   templeState:()=>saved,openWellFor:()=>{saved.wellOpened=true;events.push('trap');},persistTemple:noop,sfxPlay:noop,dialog:noop,enterWell:()=>events.push('enter'),enterFinalShaftFromHall:noop};
 const motion=slice('  p.vx=knocked?','  if(inFinalShaft())stepShaftPunches(oldX,oldY);');
 const trap=slice('    if(p.x>=HALL_SHAFT.left','    if(p.y>565)');
 run('function frame(){'+motion+trap+'}',env);
 for(let i=0;i<48;i++){env.frame();env.pressed={};}
 assert.ok(env.p.x>surface.well.right+20);assert.equal(env.p.y,470);assert.equal(env.p.ground,true);
 assert.equal(saved.wellOpened,undefined);assert.ok(!events.includes('trap')&&!events.includes('enter'));
 // The final aperture also uses two real support intervals; jump to direct surface goal.
 env.HALL_SHAFT={left:surface.goal-268,right:surface.goal-152};
 env.platforms=[{x:4450,y:470,w:env.HALL_SHAFT.left-4450},{x:env.HALL_SHAFT.right,y:470,w:surface.end-env.HALL_SHAFT.right}];
 env.enterFinalShaftFromHall=()=>events.push('shaft');
 env.p={x:env.HALL_SHAFT.left-15,y:470,ground:true,vy:0,face:1};env.pressed={Space:true};
 for(let i=0;i<48;i++){env.frame();env.pressed={};}
 assert.ok(env.p.x>env.HALL_SHAFT.right+20);assert.equal(env.p.y,470);assert.ok(!events.includes('shaft'));
});

test('P9 actual well transitions: first drop persists and lands, second drop does not repeat dialogue, return restores surface and dog',()=>{
 const saved={},events=[],e={floor:470,START:1050,WELL_DEPTH:980,WELL_HAY_TOP:445,HALL_RETURN:1445,wellTravel:null,attached:false,
 p:{x:1280,y:480},dog:{},scene:'hall',keys:{left:true},pressed:{Space:true},collectedCoins:new Map(),unlocked:{},tankGas:{},freeRounds:0,sizes:{H:[],He:[],U:[]},
 playerInventory:{coins:10},templeState:()=>saved,dungeonEncounter:{swarms:[{}]},encounters:{setWestSwarmTerrain:(_,open)=>events.push('terrain:'+open)},
 saveInventory:()=>events.push('save'),releaseFlight:()=>{e.attached=false;},stopGuardFootsteps:noop,syncFallScream:()=>events.push('scream'),stopFallScream:()=>events.push('stop'),
 landingDialog:false,landingTalk:()=>{events.push('landing');saved.firstLandingSeen=true;},playHayLanding:()=>events.push('hay'),rpgLine:noop,dialog:()=>events.push('returned')};
 run(wellHelpers+wellTravel,e);
 e.enterWell();assert.equal(saved.wellOpened,true);assert.deepEqual(events.slice(0,3),['terrain:true','save','scream']);
 assert.equal(e.wellTravel.direction,1);assert.equal(e.wellTravel.position,0);assert.deepEqual(plain(e.keys),{});
 e.finishWellTravel(1);assert.equal(e.scene,'under');assert.equal(e.p.y,445);assert.equal(e.dog.y,445);
 e.enterWell();e.finishWellTravel(1);assert.equal(events.filter(x=>x==='landing').length,1);
 e.attached=true;e.flightGas='He';e.flightCount=12;e.wellReturn();assert.deepEqual(plain(e.wellTravel.bundle),{gas:'He',count:12});
 e.finishWellTravel(-1);assert.equal(e.scene,'hall');assert.equal(e.p.x,1445);assert.equal(e.p.y,470);assert.equal(e.dog.x,1490);assert.equal(e.returned,true);
});

test('P9 actual shaft exit update reaches hall aperture and dismounts on supported right bank, including no-dog case',()=>{
 for(const dogFollowing of [true,false]){
  const events=[],e={floor:470,scene:'under',p:{x:5290,y:-890,ground:true},dog:{},shaftExitTravel:0,hallExitTravel:0,shaftClimbFrame:0,t:0,mode:'play',
   EXIT_SHAFT:{goalX:5290,ledgeY:-890},SHAFT_LADDER:{x:5275},HALL_SHAFT:{x:7725,left:7667,right:7783},bringBalloonDog:dogFollowing,
   stopShaftClimb:noop,releaseFlight:noop,releaseAction:noop,sfxLoop:noop,stopShaftFireAudio:noop,templeCameraX:()=>0,shaftCameraY:()=>-890,prepareSurfaceArt:noop,
   moveToSafe:(x,y)=>{e.p={x,y,ground:true};e.dog={x:x-45,y};},persistTemple:()=>events.push('saved'),notify:msg=>events.push(msg)};
  const update=slice('function update(){','  if(inFinalShaft()){shaftFireClock++')+'}';
  run(shaft+update,e);e.beginShaftExit();assert.equal(e.shaftClimbDogFollowing,dogFollowing);
  for(let i=0;i<45;i++)e.update();assert.equal(e.scene,'hall');assert.equal(e.p.x,7725);assert.equal(e.p.y,535);assert.equal(e.hallExitTravel,1);
  for(let i=0;i<30;i++)e.update();assert.equal(e.hallExitTravel,0);assert.equal(e.p.x,7795);assert.equal(e.p.y,470);assert.equal(e.p.ground,true);assert.equal(e.shaftClimbDogFollowing,false);
  assert.ok(events.includes('saved'));e.enterFinalShaftFromHall();assert.equal(e.scene,'under');assert.equal(e.p.y,-890);
 }
});

test('P9 direct hall goal commits coins and stage35 once, exposes replay not a fabricated 3-6 launch',()=>{
 const saved={spentStageCoins:{a:5},retryAtHome:true},progress={temple:saved},events=[],retry={firstChild:{},style:{},dataset:{lockedReason:'x'},querySelector:()=>({})};
 const nodes={'btn-play-again':retry,'result-panel-body':{prepend:noop},'result-overlay':{style:{}}};
 const e={done:false,p:{vx:3.8,run:true},scene:'hall',playerInventory:{coins:20},collectedCoins:new Map([[{x:100},7]]),freeRounds:5,score:7,elapsedSec:42,
 player:{hp:2,maxHp:3},currentRunStats:{coins:0},templeState:()=>saved,c2Flow:()=>progress,availableCoins:()=>e.playerInventory.coins+7,
 persistTemple:()=>events.push('save'),sfxOnLevelClear:()=>events.push('clear'),releaseEquip:noop,releaseAction:noop,releaseFlight:noop,window:{hidePauseBtn:noop},
 populateResultPanel:()=>events.push('result'),exitSummary:{},document:{getElementById:id=>nodes[id]}};
 run(shaft,e); e.win();e.win();
 assert.equal(e.gameState,'clear');assert.equal(e.playerInventory.coins,27);assert.equal(e.collectedCoins.size,0);assert.equal(saved.spentStageCoins,undefined);
 assert.deepEqual(plain(progress.stage35),{claimed:true,sec:42});assert.equal(progress.stage35Clears,1);assert.deepEqual(events,['save','clear','result']);
 assert.equal(retry._nextLevel,false);assert.equal(nodes['result-overlay'].style.display,'flex');assert.match(e.exitSummary.textContent,/3-6/);
});

test('P9 persistent temple ledger retains source IDs and copied gas arrays; failed home clears parasite and restores start HP',()=>{
 const saved={parasite:{elapsed:90},recovery:{},qaHp:1},events=[],e={templeState:()=>saved,unlocked:{H:true},tankGas:{H:10},freeRounds:4,sizes:{H:[1,1.2],He:[],U:[]},
 collectedCoins:new Map([[{x:420,saveX:'p2-hall-coin-0'},1],[{x:1630},24]]),saveInventory:()=>events.push('save'),
 mode:'failed',player:{hp:0},templeStartHp:2.5,nextBringDog:true,bringBalloonDog:true,leave:()=>events.push('leave'),
 getLevelIndexByStageId:id=>id==='3-4'?8:-1,openHomeScreen:()=>events.push('home')};
 run(wellHelpers+slice('function returnTempleHome','for(const [button,action]'),e);
 e.persistTemple();assert.deepEqual(plain(saved.pendingStageCoins),{'p2-hall-coin-0':1,'1630':24});
 e.sizes.H.push(1);assert.equal(saved.sizes.H.length,2);
 e.returnTempleHome();assert.equal(saved.parasite,undefined);assert.equal(saved.recovery,undefined);assert.equal(saved.qaHp,undefined);
 assert.equal(saved.retryAtHome,true);assert.equal(e.player.hp,2.5);assert.equal(e.nextBringDog,false);assert.equal(e.bringBalloonDog,false);assert.equal(e.currentLevelIndex,8);
 assert.deepEqual(events,['save','leave','save','home']);
});

test('P9 legitimate legacy underground migration stays intact and is idempotent',()=>{
 const e=run(wellHelpers,{});
 for(const value of [{vendorMet:true},{unlocked:{He:true}},{tankGas:{He:2}},{pendingStageCoins:{125:24}},{spentStageCoins:{125:6}}]){
  assert.equal(e.restoreWellProgress(value),true);assert.equal(value.wellOpened,true);assert.equal(value.firstLandingSeen,true);assert.equal(e.restoreWellProgress(value),false);
 }
 assert.equal(e.restoreWellProgress({}),false);
});

test('P9-D01 ground-only ledger must not open well or suppress first landing on reload',{todo:'Known regression, reproduction only; PM approval required before runtime fix'},()=>{
 const e=run(wellHelpers,{}),saved={pendingStageCoins:{'p2-hall-coin-0':1}};
 assert.equal(e.restoreWellProgress(saved),false);
 assert.notEqual(saved.wellOpened,true);assert.notEqual(saved.firstLandingSeen,true);
});

test('P9 accident recovery gate preserves exact debit, reason, clock and does not trigger duplicate accident',()=>{
 const saved={},events=[],e={templeState:()=>saved,stopGuardFootsteps:noop,accidentModel:accident,sizes:{H:[1,1,1,1],He:[],U:[1,1,1]},stock:{H:4,He:0,U:3},flightCount:3,
 releaseFlight:noop,releaseEquip:noop,releaseAction:noop,player:{hp:3,maxHp:3},encounters:{cure:noop},dungeonEncounter:{},clearParasitePresentation:noop,stopMechanismAudio:noop,
 Date:{now:()=>1000},RECOVERY_MS:Number(src.match(/const RECOVERY_MS=(\d+)/)[1]),p:{x:1280,y:400,face:1},persistTemple:()=>events.push('save'),showRecovery:()=>events.push('recovery')};
 run(slice('function vendorDisguised','function restoreWellProgress')+slice('function injury(','function flameFrame('),e);
 e.injury('H',undefined,true);assert.equal(e.player.hp,0);assert.equal(e.stock.H,1);assert.equal(saved.accidents.H,1);assert.equal(saved.recovery.until,14500);assert.equal(saved.recovery.reason,'H');assert.equal(saved.recovery.retryKind,'H');
 e.injury('H',undefined,true);assert.equal(saved.accidents.H,1);assert.deepEqual(events,['save','recovery']);
 delete saved.recovery;e.injury('U',undefined,true);assert.equal(e.vendorIncident,true);assert.equal(saved.recovery.mixed,true);assert.equal(saved.recovery.retryKind,'mixed');
});
test('P9 recovery cannot exit early; home and portal route persist the correct state and clear only after return callback',()=>{
 let now=99;const saved={recovery:{until:100,reason:'H',retryKind:'H',showRpg:true}},events=[];
 const e={templeState:()=>saved,Date:{now:()=>now},medical:{hidden:false},recoveryActions:{hidden:true},player:{hp:0,maxHp:3},
 dismissRecovery:()=>{events.push('dismiss');e.medical.hidden=true;},leave:()=>events.push('leave'),getLevelIndexByStageId:()=>8,saveInventory:()=>events.push('save'),
 openHomeScreen:()=>events.push('home'),window:{c35RestorePortal:cb=>{events.push('portal');e.portal=cb;}},retryDialogue:(kind,done)=>{events.push(kind);e.complete=done;}};
 run(slice('function proceedAfterRecovery','recoveryActions.children[0]'),e);
 e.proceedAfterRecovery(false);assert.deepEqual(events,[]);now=100;e.proceedAfterRecovery(false);assert.deepEqual(events,[]);e.recoveryActions.hidden=false;
 e.proceedAfterRecovery(true);assert.equal(saved.recovery.atHome,true);assert.equal(e.player.hp,3);assert.equal(e.gameState,'clear');
 e.proceedAfterRecovery(false);assert.equal(saved.recovery.returning,true);assert.equal(saved.recovery.atHome,undefined);assert.ok(saved.recovery);
 e.portal();assert.ok(saved.recovery);e.complete();assert.equal(saved.recovery,undefined);assert.deepEqual(events,['dismiss','leave','save','home','save','dismiss','leave','portal','H','save']);
});

test('P9 keyboard and native mobile held/release edges: one press per gesture and cancel/blur does not retain temple key',()=>{
 const handlers={},events=[],e={active:true,gameState:'playing',mode:'play',wellTravel:null,keys:{},pressed:{},lastMobile:{},mobileBtn:{left:false,right:false,jump:false,attack:false},
 addEventListener:(k,fn)=>handlers[k]=fn,document:{addEventListener:(k,fn)=>handlers[k]=fn,hidden:false},window:{adventureEquipmentKeyboard:{registerStage:noop}},
 waitingForTank:()=>false,inFinalShaft:()=>true,pressAction:()=>events.push('press'),releaseAction:()=>events.push('release'),cancelInflation:()=>events.push('cancel'),
 releaseEquip:noop,ADVENTURE_TEST_TOOLS_ENABLED:false,advDevMode:()=>false};
 run(slice('const GAME_KEYS=','window.adventureEquipmentKeyboard.registerStage')+slice('const bindings=','const switchButton='),e);
 const event=code=>({code,preventDefault:noop,stopImmediatePropagation:noop});
 handlers.keydown(event('ArrowUp'));assert.equal(e.keys.ArrowUp,true);assert.equal(e.pressed.ArrowUp,true);handlers.keyup(event('ArrowUp'));assert.equal(e.keys.ArrowUp,false);
 handlers.keydown(event('KeyZ'));handlers.keyup(event('KeyZ'));assert.deepEqual(events,['press','release']);
 e.mobileBtn.left=true;e.mobileBtn.jump=true;e.mobileBtn.attack=true;e.pressed={};e.readNativeTouch();assert.equal(e.keys.ArrowLeft,true);assert.equal(e.pressed.Space,true);assert.equal(events.at(-1),'press');
 e.pressed={};e.readNativeTouch();assert.equal(e.pressed.Space,undefined);e.mobileBtn.left=false;e.mobileBtn.jump=false;e.mobileBtn.attack=false;e.readNativeTouch();assert.equal(e.keys.ArrowLeft,false);assert.equal(e.keys.Space,false);assert.equal(events.at(-1),'release');
 handlers.blur();assert.deepEqual(plain(e.keys),{});assert.deepEqual(plain(e.lastMobile),{});
});
test('P9 A41 real shared loader resolves approved region files, waits for six decodes and preserves live layer order',async()=>{
 const manifest={width:8085,height:540,scale:2,regions:hall.v4.zones.map(({id,start,end},i)=>({id,start,end,leftBleed:i?32:0,rightBleed:i<5?32:0,width:2*(end-start+(i?32:0)+(i<5?32:0)),height:1080,file:'hall/qa-'+id+'.png'}))};
 const vmHall={module:{exports:{}}};run(hallSrc.replace('const approvedV4Manifest=null;','const approvedV4Manifest='+JSON.stringify(manifest)+';'),vmHall);
 const h=vmHall.module.exports,records=[],img={};const e={img,templeDomArt:new Set(),resolveAdventureAssetSrc:x=>x,AdventureAssetLoader:{Priority:{SCENE:3},candidates:path=>[path],load:async candidates=>{const p=candidates[0];records.push(p);const id=p.match(/qa-(.).png/)[1],r=manifest.regions.find(r=>r.id===id);if(id==='F')throw Error('decode');return {value:{naturalWidth:r.width,naturalHeight:r.height}};},imageFromBlob:noop},console:{warn:noop}};
 run(slice('function loadTempleArt(','function prepareMerchantBalloonPortrait('),e);
 await Promise.all(Object.entries(h.files).filter(([k])=>k.startsWith('hallV4')).map(([k,p])=>e.loadTempleArt(k,p)));
 assert.equal(records.length,6);assert.equal(h.v4.ready(img),false);assert.ok(records.every(p=>p.startsWith('rpg-dual-continent-test/chapter3-temple-assets/hall/')));
 const f=manifest.regions[5];img.hallV4F={naturalWidth:f.width,naturalHeight:f.height};assert.equal(h.v4.ready(img),true);
 const d=slice('function draw(){','function begin(fresh=');const order=['hallArt.backdrop(g,img,cam,W)','g.translate(-cam,guardShake-camY)','hallArt.architecture(g,img,cam,W','drawHallGround(WELL_MOUTH','surface.draw(g,img,surfaceState','drawSurfaceGuards()','drawShaftClimber()'];
 let at=-1;for(const key of order){const next=d.indexOf(key);assert.ok(next>at,key);at=next;}
 assert.match(src,/\.\.\.hallArt\.files/);assert.match(src,/Object.entries\(officialArt\).map\(\(\[key,file\]\)=>loadTempleArt\(key,file\)\)/);
 assert.equal(Object.keys(hall.files).filter(k=>k.startsWith('hallV4')).length,0);
});

test('P9 actual begin restore block keeps coin source IDs, gas, prior guard and parasite on reload; death/replay only clears appropriate state',()=>{
 const encounters=require('../chapter3-temple-encounters.js');
 const make=(retry,resetBattle)=>{
  const saved={wellOpened:true,unlocked:{H:true},tankGas:{H:17,He:5},sizes:{H:[1,.9],He:[1],U:[]},freeRounds:3,
   pendingStageCoins:{125:18,'p2-hall-coin-0':1},spentStageCoins:{125:6},guards:{sword:{defeated:true}},parasite:{elapsed:12},scarabEscapeComplete:true};
  const items=[{x:125,type:'coin',found:true},{x:130,type:'coin',found:true}],hallExtraCoins=[{x:420,type:'coin',saveX:'p2-hall-coin-0',found:true}];
  const e={templeState:()=>saved,retryAfterDeath:retry,resetBattle,encounters,saveInventory:noop,c2BlockFx:{},initEquippedUmbrella:noop,c2Umb:{},player:{},prepareSurfaceArt:noop,
   window:{},items,hallExtraCoins,hallNotes:[{found:true}],hallCylinder:{found:true},unlocked:{H:false,He:false},tankGas:{H:0,He:0},sizes:{H:[],He:[],U:[]},structuredClone,
   inflationTutorialComplete:()=>true,rpgGetMode:()=> 'off',bringBalloonDog:false,fresh:true,seen:new Set(),collectedCoins:new Map()};
  const begin=src.indexOf('function begin(fresh='),a=src.indexOf('  const saved=templeState();',begin),b=src.indexOf('  dogWasRunning=false;',a);
  run(wellHelpers+'function restore(){'+src.slice(a,b)+'}',e);e.restore();
  assert.equal(e.tankGas.H,17);assert.equal(e.unlocked.He,true);assert.equal(e.stock.H,2);assert.equal(e.stock.He,1);
  assert.deepEqual([...e.collectedCoins.values()],[18,1]);assert.equal(e.seen.has(items[1]),false);assert.equal(e.score,25);assert.equal(e.freeRounds,3);
  assert.equal(e.bringBalloonDog,true);assert.equal(e.hallNotes[0].found,false);assert.equal(e.hallCylinder.found,false);
  return {e,saved};
 };
 const reload=make(false,false);assert.equal(reload.saved.guards.sword.defeated,true);assert.ok(reload.saved.parasite);
 const death=make(true,false);assert.equal(death.saved.parasite,undefined);assert.equal(death.saved.guards.sword.defeated,true);
 const replay=make(false,true);assert.equal(replay.saved.guards,undefined);assert.equal(replay.saved.parasite,undefined);assert.equal(replay.saved.guardExploration.firstDefeat,true);
});
test('P9 actual mobile pointer switch and ladder controls release on cancel/lost capture; interact only when playing',()=>{
 const make=(dataset={})=>{const listeners={};return {dataset,listeners,addEventListener:(type,fn)=>listeners[type]=fn,setPointerCapture:noop};};
 const sw=make(),up=make({climb:'up'}),down=make({climb:'down'}),interact=make(),events=[];
 const e={document:{getElementById:()=>sw},addEventListener:noop,$:id=>id==='interact'?interact:{querySelectorAll:()=>[up,down]},active:true,mode:'play',gameState:'playing',keys:{},pressed:{},
 pressEquip:()=>events.push('press'),releaseEquip:tap=>events.push(tap)};
 run(slice("const switchButton=document.getElementById","native('update'"),e);
 const ev=(id=1)=>({pointerId:id,pointerType:'touch',preventDefault:noop,stopImmediatePropagation:noop});
 sw.listeners.pointerdown(ev());sw.listeners.pointerup(ev());assert.deepEqual(events,['press',true]);
 sw.listeners.pointerdown(ev());sw.listeners.pointercancel(ev());assert.deepEqual(events,['press',true,'press',false]);
 sw.listeners.pointerdown(ev());sw.listeners.lostpointercapture(ev());assert.equal(events.at(-1),false);
 for(const [button,key] of [[up,'ArrowUp'],[down,'ArrowDown']]){
  for(const end of ['pointerup','pointercancel','lostpointercapture']){button.listeners.pointerdown(ev());assert.equal(e.keys[key],true);button.listeners[end](ev());assert.equal(e.keys[key],false);}
 }
 interact.listeners.pointerup(ev());assert.equal(e.pressed.KeyE,true);e.pressed={};e.gameState='paused';interact.onclick();assert.equal(e.pressed.KeyE,undefined);
});
test('P9 full ground route mechanism chain: lift reaches existing upper ledge, both gate controls independently open, safe final jump gap',()=>{
 const state=surface.create(),h=60,w=30;
 const strike=id=>{const c=surface.controls.find(c=>c.id===id),y=surface.strikeFoot(c,state)-(1100-479)*.093;return surface.strike(state,{x:c.x-3,y:y-4,w:6,h:8});};
 assert.equal(strike('low'),true);
 const rider={x:surface.lift.x+10,y:surface.lift.low,height:h,halfWidth:w};
 for(let i=0;i<200&&state.platform.y!==surface.lift.high;i++)surface.step(state,rider,null);
 assert.equal(state.platform.y,surface.lift.high);assert.equal(surface.lift.x+surface.lift.w,surface.ledges[0].x);assert.equal(surface.lift.high,surface.ledges[0].y);
 for(const [control,door] of [['gate',surface.gates[0]],['rightInner',surface.gates[1]]]){
  const before=door.x-180,after=door.x+180;
  assert.ok(surface.crossGate(state,before,after,470,h,w)<after);assert.equal(strike(control),true);
  for(let i=0;i<200;i++)surface.step(state,{x:before,y:470,height:h,halfWidth:w},null);
  assert.equal(surface.crossGate(state,before,after,470,h,w),after);
 }
 assert.equal(surface.crossGate(state,4600,6000,470,h,w),6000);
 // Same real jump movement from test above crosses a 116px opening; final shaft aperture is exactly 116px.
 assert.equal((surface.goal-152)-(surface.goal-268),surface.well.right-surface.well.left);
 assert.ok(surface.goal-152+12<surface.goal&&surface.goal<surface.end);
});
