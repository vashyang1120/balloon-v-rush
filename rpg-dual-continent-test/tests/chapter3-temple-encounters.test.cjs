const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const {
  create,stepSwarm,repelSwarm,protectedBy,swarmHalfWidth,escapeJump,setWestSwarmTerrain,
  attach,igniteGuard,stepGuard,guardWeaponHits,guardGait,guardRules,infect,stepParasite,parasiteTimeLeft,cure,parasiteRules,visitShrine,shrines
} = require('../chapter3-temple-encounters.js');
const surface = require('../chapter3-temple-surface.js');

test('every attempt waits for the original visible encounter even when the escape tutorial was completed', () => {
  const encounters=require('../chapter3-temple-encounters.js');
  const runtime=fs.readFileSync(require.resolve('../chapter3-temple.js'),'utf8');
  const start=runtime.indexOf('function updateSurfaceSwarms(){');
  const end=runtime.indexOf('const guardWeaponDialogue=',start);
  const art=runtime.match(/const scarabCrowdArt=\{[^\n]+\};/)[0];
  const saved={scarabEscapeB3Seen:true,wellOpened:false};
  const p={x:130,y:470,face:1};
  let introduced=0;
  const c={encounters,surface,surfaceState:surface.create(),dungeonEncounter:create(),
    scarabLesson:null,p,cam:0,W:960,floor:470,scarabHitHeight:22,
    img:{scarabCrowd:{},scarabCrawl:{}},assetReady:Boolean,templeState:()=>saved,
    beginScarabLesson(){introduced++;c.scarabLesson='intro';},
    withNativePose:fn=>fn(),c2BodyContact:()=>false,umbEquipped:()=>false};
  vm.createContext(c);
  vm.runInContext(art+'\n'+runtime.slice(start,end),c);
  const first=c.dungeonEncounter.swarms[0];
  const spawn=first.x;
  first.activated=true;
  first.x=1800;
  encounters.infect(c.dungeonEncounter);
  encounters.cure(c.dungeonEncounter);
  c.dungeonEncounter=create();
  const west=c.dungeonEncounter.swarms[0];
  assert.equal(c.dungeonEncounter.parasite,null);
  assert.equal(west.x,spawn);
  for(let tick=0;tick<1800;tick++)c.updateSurfaceSwarms();
  assert.equal(west.x,spawn);
  assert.equal(west.activated,false);
  p.x=2380;c.cam=2180;
  c.updateSurfaceSwarms();
  assert.equal(west.activated,false,'the entire crowd is still outside the visible threshold');
  p.x=2600;c.cam=2350;
  c.updateSurfaceSwarms();
  assert.equal(west.activated,true);
  assert.ok(west.x<spawn);
  assert.equal(introduced,0);
  assert.equal(saved.scarabEscapeB3Seen,true);
  c.dungeonEncounter=create();
  c.scarabLesson='pending';
  assert.equal(c.updateSurfaceSwarms(),true);
  assert.equal(introduced,1);
  assert.equal(c.dungeonEncounter.swarms[0].activated,true);
});

test('the first chase gains and loses distance and stops at Pompom’s boundary', () => {
  const [swarm] = create().swarms;
  const player = {x:swarm.x-153,y:470,vx:-3.8};
  let lastGap=swarm.x-player.x, gaining=false, fallingBack=false, reached;
  assert.ok(swarm.left<surface.well.left);
  for(let frame=0;frame<900&&!reached;frame++){
    player.x=Math.max(248,player.x-3.8);
    reached=stepSwarm(swarm,player,true);
    const gap=swarm.x-player.x;
    if(!protectedBy(player.x)){
      assert.ok(gap>35);
      gaining ||= gap<lastGap;
      fallingBack ||= gap>lastGap;
    }
    lastGap=gap;
  }
  assert.ok(gaining&&fallingBack);
  assert.equal(reached,'pompom');
  assert.equal(protectedBy(swarm.x-swarmHalfWidth),'pompom');
  assert.equal(protectedBy(swarm.x-swarmHalfWidth+1),undefined);
  const sanctuary=swarm.x;
  for(let frame=0;frame<40;frame++)stepSwarm(swarm,player);
  assert.ok(swarm.x>sanctuary);
});

test('the west swarm crosses intact hay and stops on the sanctuary side', () => {
  const [swarm]=create().swarms;
  swarm.x=surface.well.right+100;
  const player={x:248,y:470};
  const seen=[];
  for(let frame=0;frame<400;frame++){
    setWestSwarmTerrain(swarm,false);
    stepSwarm(swarm,player);
    seen.push(swarm.x);
  }
  assert.ok(seen.some(x=>x>surface.well.left&&x<surface.well.right));
  assert.equal(Math.min(...seen),swarm.left);
  assert.equal(protectedBy(swarm.left-swarmHalfWidth),'pompom');
});

test('an open well keeps the west swarm on whichever bank it occupies', () => {
  const player={x:surface.well.left-50,y:470};
  for(const startingSide of ['east','west']){
    const [swarm]=create().swarms;
    if(startingSide==='west'){swarm.x=surface.well.left-70;swarm.face=1;}
    else swarm.x=surface.well.right+70;
    let reversed=false;
    for(let frame=0;frame<140;frame++){
      setWestSwarmTerrain(swarm,true);
      stepSwarm(swarm,player);
      if(startingSide==='west'){
        assert.ok(swarm.x+swarmHalfWidth<=surface.well.left);
        reversed||=swarm.face===-1;
      }else{
        assert.ok(swarm.x-swarmHalfWidth>=surface.well.right);
        reversed||=swarm.face===1;
      }
    }
    assert.ok(reversed);
  }
});

test('open-well escape lesson detects the actual blocked swarm instead of requiring a shrine', () => {
  const [swarm]=create().swarms;
  const player={x:3000,y:470,vx:-3.8};
  let reached;
  for(let frame=0;frame<1000&&!reached;frame++){
    player.x=Math.max(248,player.x-3.8);
    setWestSwarmTerrain(swarm,true);
    reached=stepSwarm(swarm,player,true);
    assert.ok(swarm.x-swarmHalfWidth>=surface.well.right);
  }
  assert.equal(reached,'well');
  assert.equal(swarm.x, surface.well.right+swarmHalfWidth);
});

test('holding left during the lesson provides enough jump range to cross the open well', () => {
  const lip=1343, hero={x:lip+14,y:470,ground:true};
  assert.equal(escapeJump(hero,lip,false),false);
  assert.equal(escapeJump(hero,lip,true),true);
  let vy=-11.4;
  do{
    vy+=.55;
    hero.y+=vy;
    hero.x-=3.8;
  }while(hero.y<470);
  assert.ok(hero.x<1227);
});

test('the eastern swarm stays inside the two closed A45 doors and can be repelled', () => {
  const [,swarm] = create().swarms;
  const state=surface.create();
  const cross=(from,to)=>surface.crossGate(state,from,to,swarm.y,22,swarmHalfWidth);
  const start=swarm.x;
  const low=cross(start,swarm.left), high=cross(start,swarm.right);
  assert.ok(low>surface.gates[0].x&&high<surface.gates[1].x);
  for(let frame=0;frame<100;frame++)stepSwarm(swarm,{x:5460,y:470},false,cross);
  assert.ok(swarm.x<=high);
  repelSwarm(swarm,-1,swarm.x-10);
  assert.equal(swarm.boundaryHold,0);
  for(let frame=0;frame<300&&swarm.face===-1;frame++)stepSwarm(swarm,{x:5460,y:470},false,cross);
  assert.equal(swarm.x,low);
  assert.equal(swarm.face,1);
  stepSwarm(swarm,{x:5460,y:470},false,cross);
  assert.ok(swarm.x>low);
});

test('parasites remove half a heart every 480 frames until HP runs out', () => {
  const state=create();
  assert.equal(infect(state),true);
  assert.equal(infect(state),false);
  assert.equal(parasiteRules.tick,480);
  assert.equal(parasiteRules.damage,.5);
  let hp=3;
  for(let frame=0;frame<480*6;frame++){
    assert.equal(parasiteTimeLeft(state.parasite,hp),2880-frame);
    if(stepParasite(state))hp-=parasiteRules.damage;
  }
  assert.equal(hp,0);
  assert.ok(state.parasite,'encounter HP, rather than an independent timeout, ends the challenge');
  assert.equal(cure(state),true);
  assert.equal(stepParasite(state),null);
});

test('west swarm keeps crawling under the raised crusher and past a stationary target', () => {
  const state=create(),[swarm]=state.swarms;
  const player={x:2000,y:470};
  swarm.x=2270;
  assert.equal(infect(state),true);
  let min=swarm.x;
  for(let frame=0;frame<155;frame++){
    const before=swarm.x;
    stepSwarm(swarm,player);
    assert.notEqual(swarm.x,before);
    min=Math.min(min,swarm.x);
  }
  assert.ok(min<player.x-60);
});

test('an elevated player cannot pin a swarm and the patrol endpoint reverses immediately', () => {
  const [swarm]=create().swarms;
  swarm.x=swarm.left;
  const player={x:swarm.left+50,y:351};
  for(let frame=0;frame<90;frame++){
    const before=swarm.x;
    stepSwarm(swarm,player);
    assert.ok(swarm.x>before);
  }
  assert.ok(swarm.x>player.x+100);
});

test('both guards patrol independently between the M01 scarab range and Eric', () => {
  const {guards,swarms}=create();
  const eric=shrines.find(shrine=>shrine.id==='eric');
  assert.ok(guards[0].left>swarms[1].right);
  assert.ok(guards[0].right<guards[1].left);
  assert.ok(guards[1].right<eric.x);
  for(const {left,right,torch,y} of guards){
    assert.ok(torch.x>left&&torch.x<right);
    assert.equal(y,470);
  }
});

test('guard steps alternate with a fixed world anchor for each planted foot', () => {
  for(const face of [-1,1]){
    for(let stride=0;stride<4;stride++){
      const leg=stride%2;
      const offset=guardGait(stride*13).legs[leg].offset;
      const planted=face*(stride*13+offset);
      for(let distance=stride*13;distance<(stride+1)*13;distance+=.25){
        const [stance,swing]=[guardGait(distance).legs[leg],guardGait(distance).legs[1-leg]];
        assert.equal(stance.lift,0);
        assert.equal(face*(distance+stance.offset),planted);
        if(distance>stride*13)assert.ok(swing.lift>0);
      }
    }
  }
});

test('the hall hydrogen tank remains safe and four charged pickups sit on traversable decks', () => {
  const {hydrogenSupply,decks,ledges}=surface;
  const {guards,swarms}=create();
  assert.ok(hydrogenSupply.x>decks.at(-1).x+decks.at(-1).w);
  assert.ok(hydrogenSupply.x>swarms[1].right+swarmHalfWidth);
  assert.ok(hydrogenSupply.x<guards[0].left-guardRules.detect);
  assert.equal(new Set(hydrogenSupply.balloons.map(pickup=>pickup.x)).size,4);
  for(const {x,deckY} of hydrogenSupply.balloons){
    assert.ok(x>=3500&&x<=4430);
    assert.ok(ledges.some(deck=>deck.y===deckY&&deck.x<=x-25&&deck.x+deck.w>=x+25));
  }
});

test('the crusher carries a full-width deck and the relocated A43 rests on the requested platform', () => {
  const state=surface.create();
  const deck=surface.crusherDeck(state),button=surface.controls.find(x=>x.id==='press');
  const base=surface.decks.find(x=>x.x===1648);
  assert.equal(deck.x,1763);
  assert.equal(deck.x+deck.w,2222);
  assert.equal(button.y,base.y);
  assert.ok(button.x>base.x&&button.x<base.x+base.w);
  assert.ok(!surface.decks.some(x=>x.x===1680));
  state.crusher.direction=1;
  surface.step(state);
  assert.equal(surface.crusherDeck(state).y-deck.y,11);
  while(state.crusher.direction)surface.step(state);
  assert.deepEqual(surface.crusherDeck(state),deck);
});

test('damage follows the separate V3.1 sword blade and hammer head silhouettes', () => {
  assert.ok(guardWeaponHits('sword',{x:419,y:545,w:5,h:10}));
  assert.ok(guardWeaponHits('hammer',{x:480,y:548,w:10,h:10}));
  assert.equal(guardWeaponHits('sword',{x:480,y:548,w:10,h:10}),false);
  assert.equal(guardWeaponHits('hammer',{x:480,y:390,w:10,h:10}),false);
  assert.equal(guardWeaponHits('sword',{x:286,y:508,w:28,h:80}),false);
});

for (const [i,type] of ['H','U'].entries()) {
  test(`guard ${i} exposes its weakness, resumes normal patrol, and ignites only on contact`, () => {
    const [guard,control]=[create().guards[i],create().guards[i]];
    const player={x:guard.x-45,y:guard.y};
    assert.equal(attach(guard,player,type),false);
    const seen = new Set();
    const results=[];
    const away={x:0,y:0};
    for(let frame=0;frame<=guardRules.warning+guardRules.attack;frame++){
      results.push(stepGuard(guard,player));
      stepGuard(control,player);
      seen.add(guard.phase);
    }
    assert.deepEqual([...seen],['warning','attack','stuck']);
    assert.equal(results.filter(result=>result==='impact').length,1);
    assert.equal(results.indexOf('impact'),guardRules.warning);
    assert.equal(attach(guard,player,type),true);
    assert.equal(attach(guard,player,type),false);
    const start=guard.x;
    for(let frame=0;frame<guardRules.stuck+guardRules.recover+5;frame++){
      stepGuard(guard,away);
      stepGuard(control,away);
      assert.equal(guard.x,control.x);
      seen.add(guard.phase);
    }
    assert.ok(seen.has('recover'));
    assert.ok(guard.x<start,'the attached gas does not turn the guard toward its torch');
    const fire={left:guard.torch.x-12,right:guard.torch.x+12,top:305,bottom:349};
    assert.equal(igniteGuard(guard,null,fire),false);
    while(guard.x<guard.torch.x)stepGuard(guard,away);
    assert.equal(igniteGuard(guard,{contact:()=>null},fire),false);
    const contact={x:guard.torch.x,y:332};
    assert.deepEqual(igniteGuard(guard,{contact:()=>contact},fire),{contact,gas:type});
    assert.equal(igniteGuard(guard,{contact:()=>contact},fire),false);
    assert.equal(stepGuard(guard,player),null);
  });
}

test('helium pops harmlessly and allows another balloon to be attached', () => {
  const [guard]=create().guards;
  guard.phase='stuck';
  const player={x:guard.x,y:guard.y};
  const contact={x:guard.x,y:250};
  assert.equal(attach(guard,player,'He'),true);
  assert.equal(attach(guard,player,'H'),false);
  assert.deepEqual(igniteGuard(guard,{contact:()=>contact},{}),{contact,gas:'He'});
  assert.equal(guard.defeated,false);
  assert.equal(guard.gas,null);
  assert.equal(attach(guard,player,'H'),true);
});

test('either shrine can clear repeat infections without a prior visit to the other shrine', () => {
  for(const id of ['pompom','eric']){
    const state=create();
    const progress={};
    assert.equal(visitShrine(progress,id),true);
    for(let repeat=0;repeat<2;repeat++){
      assert.equal(infect(state),true);
      assert.equal(visitShrine(progress,id),false);
      assert.equal(cure(state),true);
      assert.equal(stepParasite(state),null);
    }
    assert.deepEqual(Object.keys(progress.visits),[id]);
  }
});

test('the unified A43 pressure control crushes a swarm only when the A44 deck reaches it', () => {
  const state=surface.create();
  const [swarm]=create().swarms;
  swarm.x=(surface.crusher.left+surface.crusher.right)/2;
  const control=surface.controls.find(({kind})=>kind==='crusher');
  const tops=surface.controls.map(item=>surface.buttonY(item,state));
  const top=surface.buttonY(control,state);
  assert.equal(surface.buttonContact(state,{x:control.x,y:top+1,vy:-1},top-1,tops),null);
  assert.equal(surface.buttonContact(state,{x:control.x,y:top+1,vy:2},top-1,tops).entered,true);
  surface.step(state);
  assert.equal(surface.crushScarab(state,swarm,swarmHalfWidth),false);
  assert.equal(swarm.defeated,undefined);
  for(let i=0;i<20;i++){
    surface.step(state);
    surface.crushScarab(state,swarm,swarmHalfWidth);
  }
  assert.equal(swarm.defeated,true);
  const outside={x:500};
  for(let i=0;i<50;i++){
    surface.step(state);
    surface.crushScarab(state,outside,swarmHalfWidth);
  }
  assert.equal(outside.defeated,undefined);
  assert.equal(state.crusher.bottom,surface.crusher.rest);
});

test('short and wide A44 platforms have identical thickness and unscaled end caps', () => {
  const image={naturalWidth:2172,naturalHeight:440};
  const scale=surface.lift.w/2172;
  for(const width of [99,125,459]){
    const calls=[];
    surface.drawPlatformDeck({drawImage:(...args)=>calls.push(args)}, {liftPlatform:image}, 100, 310, width);
    let edge=100;
    for(const [img,sx,sy,sw,sh,dx,dy,dw,dh] of calls){
      assert.equal(img,image);
      assert.ok(Math.abs(dx-edge)<1e-6);
      assert.equal(dy,310);
      assert.equal(dh,440*scale);
      assert.equal(sh*scale,dh);
      assert.equal(sw*scale,dw);
      edge=dx+dw;
    }
    assert.equal(calls[0][1],0);
    assert.equal(calls.at(-1)[1]+calls.at(-1)[3],2172);
    assert.ok(Math.abs(edge-100-width)<1e-6);
  }
});

test('the swarm patrols through open gates and remains on its own side when they close', () => {
  const state=surface.create();
  const [,swarm]=create().swarms;
  const [left,right]=surface.gates;
  const cross=(from,to)=>surface.crossGate(state,from,to,swarm.y,22,swarmHalfWidth);
  const actor=()=>({x:swarm.x,y:swarm.y,height:22,halfWidth:swarmHalfWidth});
  assert.ok(swarm.left+swarmHalfWidth<left.x&&swarm.right-swarmHalfWidth>right.x);
  for(let i=0;i<360;i++){
    stepSwarm(swarm,{x:0,y:0},false,cross);
    assert.ok(swarm.x>left.x&&swarm.x<right.x);
  }
  const control=surface.controls.find(item=>item.target===right.id);
  const strikeY=surface.strikeFoot(control,state)-(1100-479)*.093;
  const hit={x:control.x-8,y:strikeY-4,w:16,h:8};
  assert.equal(surface.strike(state,hit),true);
  for(let i=0;i<65;i++)surface.step(state);
  assert.equal(state.gates[left.id].travel,0);
  swarm.face=1;
  for(let i=0;i<350&&swarm.x<right.x;i++)stepSwarm(swarm,{x:0,y:0},false,cross);
  assert.ok(swarm.x>=right.x);
  assert.equal(surface.strike(state,hit),true);
  for(let i=0;i<150;i++){
    const prior=swarm.x;
    surface.step(state,null,actor());
    stepSwarm(swarm,{x:0,y:0},false,cross);
    assert.ok(Math.abs(prior-swarm.x)<=2.601);
    assert.ok(swarm.x>=right.x);
  }
  assert.equal(state.gates[right.id].travel,0);
  state.gates[left.id].target=729;
  for(let i=0;i<65;i++)surface.step(state);
  swarm.x=left.x+190;swarm.face=-1;
  for(let i=0;i<150&&swarm.x>left.x-180;i++)stepSwarm(swarm,{x:0,y:0},false,cross);
  assert.ok(swarm.x<left.x-170);
});

test('guard foot contacts occur only when the alternating gait enters stance, never when turning or stopped', () => {
  const {guardFootContact}=require('../chapter3-temple-encounters.js');
  const {guards}=create();
  for(const g of guards){
    // Keep the target out of detection range; stay far from patrol edges.
    g.x=(g.left+g.right)/2;
    g.face=1;
    const target={x:g.x-1000,y:g.y};
    const contacts=[];
    for(let i=0;i<65;i++){
      const before=g.distance,face=g.face;
      stepGuard(g,target);
      const event=guardFootContact(before,face,g);
      if(event){
        assert.equal(guardGait(g.distance).legs[event.leg].lift,0);
        assert.ok(guardGait(before).legs[event.leg].lift>0);
        contacts.push(event.leg);
      }
    }
    assert.deepEqual(contacts,[1,0,1,0,1]);
    const crossed={...g,distance:26.1,moving:true,phase:'idle',face:1};
    assert.equal(guardFootContact(25.9,-1,crossed),null);
    for(const phase of ['warning','attack','stuck','recover']){
      assert.equal(guardFootContact(25.9,1,{...crossed,phase}),null);
    }
    assert.equal(guardFootContact(25.9,1,{...crossed,moving:false}),null);
    assert.equal(guardFootContact(25.9,1,{...crossed,defeated:true}),null);
    assert.equal(guardFootContact(26.1,1,crossed),null);
  }
});

test('guard foot audio uses shared one-shots and stops for distance, pause, RPG and non-walking states',()=>{
  const runtime=fs.readFileSync(require.resolve('../chapter3-temple.js'),'utf8');
  const code=runtime.slice(runtime.indexOf('const guardStepVoices=new Map();'),runtime.indexOf('function updateSurfaceGuards(){'));
  const played=[],stopped=[];
  const guard={id:'sword',x:200,phase:'idle',moving:true,defeated:false};
  const other={...guard,id:'hammer',x:300};
  const context={active:true,scene:'hall',wellTravel:null,mode:'play',gameState:'playing',
    player:{hp:3},document:{hidden:false,addEventListener(){}},screenFreezeForTest:false,
    rpgIsActive:()=>false,isDiscoveryItemModalOpen:()=>false,
    img:{swordPatrolTorso:true,hammerPatrolTorso:true,guardLegL:true,guardLegR:true},
    assetReady:Boolean,cam:0,W:960,p:{x:100},dungeonEncounter:{guards:[guard,other]},
    SFX:{ctx:{state:'running'}},guardStepKeys:['A','B','C'],addEventListener(){},
    sfxPlay(key,options){const voice={key,options,ended:false};played.push(voice);return voice;},
    sfxStopVoice(voice){voice.ended=true;stopped.push(voice);}};
  vm.createContext(context);
  vm.runInContext(code,context);
  context.playGuardFootContacts([{guard,step:1},{guard:other,step:1}]);
  assert.equal(played.length,2);
  assert.notEqual(played[0].key,played[1].key);
  assert.ok(played[0].options.vol<1-100/480);
  context.syncGuardFootsteps();
  assert.equal(stopped.length,0);
  context.gameState='paused';
  context.syncGuardFootsteps();
  assert.equal(stopped.length,2);
  context.gameState='playing';
  for(const [key,value,restore] of [
    ['mode','scarab-warning','play'],['screenFreezeForTest',true,false],
    ['rpgIsActive',()=>true,()=>false],['scene','under','hall'],['wellTravel',{},null]
  ]){
    context[key]=value;
    context.playGuardFootContacts([{guard,step:2}]);
    assert.equal(played.length,2);
    context[key]=restore;
  }
  guard.x=1200;
  context.playGuardFootContacts([{guard,step:3}]);
  assert.equal(played.length,2);
  guard.x=200;
  context.playGuardFootContacts([{guard,step:3}]);
  assert.equal(played.length,3);
  guard.moving=false;
  context.syncGuardFootsteps();
  assert.equal(stopped.length,3);
});

test('guard balloon installation sound triggers exactly once on each successful gas attachment',()=>{
  const runtime=fs.readFileSync(require.resolve('../chapter3-temple.js'),'utf8');
  const code=runtime.slice(runtime.indexOf('function installGuardBalloon('),runtime.indexOf('function saveGuardState('));
  const played=[], saved=[];
  const context={currentGear:()=>['ballH',null,null,null,'H'],stock:{H:1,He:1,U:1},sizes:{H:[1],He:[1],U:[1]},
    p:{x:100,y:470},encounters:{attach},notify(){},saveGuardState(g){saved.push(g.gas);},
    sfxPlay(key){played.push(key);}};
  vm.createContext(context);
  vm.runInContext(code,context);
  for(const gas of ['H','He','U']){
    context.currentGear=()=>['ball'+gas,null,null,null,gas];
    const g={x:100,y:470,phase:'idle',defeated:false,gas:null};
    context.installGuardBalloon(g);
    assert.equal(g.gas,null);
    g.phase='stuck';
    context.installGuardBalloon(g);
    assert.equal(g.gas,gas);
    assert.equal(context.stock[gas],0);
    context.installGuardBalloon(g);
    assert.equal(played.length,saved.length);
  }
  assert.deepEqual(saved,['H','He','U']);
  assert.deepEqual(played,['balloonPickup','balloonPickup','balloonPickup']);
});

test('legacy escape knowledge is migrated independently without inventing new well or rescue discoveries',()=>{
  const {scarabKnowledge}=require('../chapter3-temple-encounters.js');
  const legacy=scarabKnowledge({scarabEscapeB3Seen:true,scarabInfectionSeen:true});
  assert.equal(legacy.scarabEscapeComplete,true);
  assert.equal(legacy.scarabEncounterSeen,true);
  assert.equal(legacy.scarabShrineSeen,true);
  assert.equal(legacy.scarabWellSeen,undefined);
  assert.equal(legacy.scarabRescueSeen,undefined);
  const fresh=scarabKnowledge({scarabInfectionSeen:true});
  assert.equal(fresh.scarabEncounterSeen,true);
  assert.equal(fresh.scarabEscapeComplete,false);
  assert.equal(fresh.scarabShrineSeen,false);
  const crossed=scarabKnowledge({scarabEscapeComplete:true,scarabWellSeen:true,scarabShrineSeen:false});
  assert.equal(crossed.scarabShrineSeen,false);
});

test('Eric sees a genuine pursuing east swarm stop at his actual shrine, while the idle patrol range stays unchanged',()=>{
  const [,s]=create().swarms;
  const naturalRight=s.right;
  s.x=naturalRight-90;s.face=1;
  const p={x:s.x+120,y:470,vx:3.8};
  let event;
  for(let i=0;i<1000&&!event;i++){
    p.x=Math.min(shrines[1].x,p.x+3.8);
    event=stepSwarm(s,p,false);
  }
  assert.equal(event,'eric');
  assert.equal(protectedBy(s.x+swarmHalfWidth),'eric');
  assert.equal(s.right,naturalRight);
  let before=s.x;
  for(let i=0;i<1000&&s.x>naturalRight;i++){
    stepSwarm(s,{x:0,y:470});
    assert.ok(Math.abs(s.x-before)<=5.7);
    before=s.x;
  }
  assert.ok(s.x<=naturalRight);
});

test('intact hay never yields a well-blocked result and open well does',()=>{
  for(const opened of [false,true]){
    const [s]=create().swarms;
    s.x=surface.well.right+85;
    setWestSwarmTerrain(s,opened);
    let blocked;
    const p={x:surface.well.left-20,y:470,vx:-3.8};
    for(let i=0;i<100&&!blocked;i++)blocked=stepSwarm(s,p,true);
    assert.equal(blocked,opened?'well':null);
  }
});

test('first infection uses one shared event with the correct prior shrine knowledge',()=>{
  const runtime=fs.readFileSync(require.resolve('../chapter3-temple.js'),'utf8');
  const code=runtime.slice(runtime.indexOf('function showScarabInfectionDetails(){'),runtime.indexOf('function updateSurfaceSwarms(){'));
  for(const known of [false,true]){
    const save={scarabShrineSeen:known},lines=[];
    const c={templeState:()=>save,persistTemple(){},p:{vx:1,run:true},mode:'play',
      rpgLine:(face,text)=>({face,text}),dialog(_,pages){lines.push(...pages);c.mode='dialog';}};
    vm.createContext(c);vm.runInContext(code,c);
    assert.equal(c.showScarabInfectionDetails(),true);
    assert.equal(lines[0].face,'panic');assert.equal(lines[1].face,'thinking');
    assert.equal(lines[1].text.includes('不是很怕'),known);
    assert.equal(lines[1].text.includes('神殿裡的'),!known);
    assert.equal(save.scarabInfectionSeen,true);
    assert.equal(c.showScarabInfectionDetails(),false);
    assert.equal(lines.length,2);
  }
});

test('crushed A56 remains stay at the actual contact point, with exactly six grounded splash frames',()=>{
  const runtime=fs.readFileSync(require.resolve('../chapter3-temple.js'),'utf8');
  const code=runtime.slice(runtime.indexOf('const scarabCrushArt='),runtime.indexOf('function drawSurfaceSwarms(){'));
  const swarm={defeated:true,crushedAt:100,crushX:1990,crushY:470},draws=[];
  const splash={},remains={};
  const c={dungeonEncounter:{swarms:[swarm]},t:100,standingSoleOffset:()=>8,cam:1600,W:960,
    scarabCrowdArt:{width:114,sourceWidth:576},scarabShellArt:{left:3,right:552,top:1,sole:112},assetReady:Boolean,img:{scarabCrushed:remains,scarabSplash:splash},
    g:{drawImage(...a){draws.push(a)},save(){},restore(){},translate(){},scale(){}}};
  vm.createContext(c);vm.runInContext(code,c);
  const soles=[361,339,298,368,367,372],k=156/380;
  for(let i=0;i<6;i++){
    c.t=100+i*6;draws.length=0;c.drawSurfaceCrush();
    assert.equal(draws.length,2);
    assert.equal(draws[0][0],remains);
    assert.equal(draws[1][0],splash);
    assert.equal(draws[1][1],i%3*384);
    assert.equal(draws[1][2],Math.floor(i/3)*384);
    assert.equal(draws[1][6]+soles[i]*k,478);
  }
  c.t=136;draws.length=0;c.drawSurfaceCrush();
  assert.equal(draws.length,1);
  assert.equal(draws[0][0],remains);
  c.dungeonEncounter=create();draws.length=0;c.drawSurfaceCrush();
  assert.equal(draws.length,0);
});

test('the first escape knowledge is completed independently of discovering a shrine',()=>{
  const runtime=fs.readFileSync(require.resolve('../chapter3-temple.js'),'utf8');
  const code=runtime.slice(runtime.indexOf('function finishScarabEscape(){'),runtime.indexOf('function beginScarabWarning(){'));
  const save={},calls=[],c={dungeonEncounter:create(),scarabLesson:'chase',lessonSwarmId:'west',scarabWellBlocked:{},
    templeState:()=>save,clearScarabWarningControls(){},persistTemple(){},play(){},rpgLine:(face,text)=>({face,text}),
    dialog(_,pages,buttons,id,after){calls.push(id);after()}};
  vm.createContext(c);vm.runInContext(code,c);
  assert.equal(c.observeScarabWell(),true);
  assert.equal(save.scarabEscapeComplete,true);
  assert.equal(save.scarabWellSeen,true);
  assert.equal(save.scarabShrineSeen,undefined);
  assert.equal(c.scarabLesson,null);
  c.observeScarabShrine();
  assert.equal(save.scarabShrineSeen,true);
  assert.deepEqual(calls,['scarab-well-safe','scarab-sanctuary']);
  assert.equal(c.observeScarabShrine(),false);
  assert.equal(calls.length,2);
});

test('merchant debits and delivers each successful purchase; thanks only once on explicit return',()=>{
  const runtime=fs.readFileSync(require.resolve('../chapter3-temple.js'),'utf8');
  const purchase=runtime.slice(runtime.indexOf('function purchase(cost,apply){'),runtime.indexOf('const shop=document'));
  const close=runtime.slice(runtime.indexOf('function closeShop('),runtime.indexOf('function needsPracticeSupplies('));
  const start=runtime.indexOf("      if(mode!=='shop'||n>item.room");
  const end=runtime.indexOf('\n    };',start);
  const click='function click(item,index,n){'+runtime.slice(start,end)+'}';
  const save={},purchases=[],grants=[];
  const c={mode:'shop',gameState:'playing',playerInventory:{coins:20},collectedCoins:new Map(),shopQuantity:{0:1},
    availableCoins:()=>c.playerInventory.coins,pendingCoins:()=>0,templeState:()=>save,persistTemple(){},play(){c.mode='play';},notify(){},
    shop:{hidden:false,classList:{remove(){}}},syncTempleMusic(){},window:{},vendor:text=>({text}),
    dialog(_,pages,buttons,id,after){purchases.push({id,pages,after});c.mode=id;},openShop(){c.mode='shop';}};
  vm.createContext(c);vm.runInContext('let shopPurchased=false;'+purchase+close+click,c);
  const item={kind:'floating',price:5,room:Infinity,apply:n=>grants.push(n)};
  c.click(item,0,1);
  c.click(item,0,2);
  assert.equal(c.playerInventory.coins,5);
  assert.deepEqual(grants,[1,2]);
  assert.equal(purchases.length,0);
  c.click(item,0,2); // unaffordable, neither delivery nor charge
  assert.equal(c.playerInventory.coins,5);
  assert.deepEqual(grants,[1,2]);
  c.closeShop(true);
  assert.equal(purchases.length,1);
  assert.equal(purchases[0].id,'vendor-purchase');
  purchases[0].after();c.openShop();c.closeShop(true);
  assert.equal(purchases.length,1);
  c.openShop();c.click(item,0,1);c.closeShop(false);
  assert.equal(c.playerInventory.coins,0);
  assert.deepEqual(grants,[1,2,1]);
  assert.equal(purchases.length,1);
});

test('crusher completes the downstroke independently of hitting a swarm',()=>{
  const a=surface.create(), [swarm]=create().swarms;
  swarm.x=surface.crusher.right+200;
  const button=surface.controls.find(c=>c.id==='press');
  const y=surface.strikeFoot(button,a)-(1100-479)*.093;
  assert.ok(surface.strike(a,{x:button.x-3,y:y-3,w:6,h:6}));
  assert.equal(a.crusher.direction,1);
  let completion=0, kills=0;
  for(let i=0;i<75;i++){
    const before=a.crusher.direction;
    surface.step(a,{x:0,y:470,height:60,halfWidth:20});
    if(before===1&&a.crusher.direction===-1)completion++;
    if(surface.crushScarab(a,swarm,swarmHalfWidth))kills++;
  }
  assert.equal(completion,1);
  assert.equal(kills,0);
  assert.equal(a.crusher.direction,0);
});

test('parasite survival HUD follows actual HP and partial tick, never a fixed death timer',()=>{
  const {parasiteTimeLeft}=require('../chapter3-temple-encounters.js');
  assert.equal(parasiteTimeLeft({elapsed:0},3)/60,48);
  assert.equal(parasiteTimeLeft({elapsed:0},1)/60,16);
  assert.equal(parasiteTimeLeft({elapsed:120},2.5)/60,38);
  assert.equal(parasiteTimeLeft({elapsed:479},.5),1);
  assert.equal(parasiteTimeLeft({elapsed:479},0),0);
});

test('crusher and each gate use one rotate sound for every actual movement edge',()=>{
  const runtime=fs.readFileSync(require.resolve('../chapter3-temple.js'),'utf8');
  const code=runtime.slice(runtime.indexOf('const mechanismVoices=new Map();'),runtime.indexOf("document.addEventListener('visibilitychange'"));
  const starts=[],stops=[];
  const c={sfxPlay(key,options){const v={key,options};starts.push(v);return v;},sfxStopVoice(v){stops.push(v);}};
  vm.createContext(c);vm.runInContext(code,c);
  c.syncMechanismMotion({crusher:370,westGate:0},{crusher:381,westGate:0});
  c.syncMechanismMotion({crusher:381,westGate:0},{crusher:392,westGate:0});
  assert.equal(starts.length,1);
  c.syncMechanismMotion({crusher:483,westGate:0},{crusher:479,westGate:12});
  assert.equal(starts.length,3);
  assert.equal(stops.length,1);
  c.syncMechanismMotion({crusher:479,westGate:12},{crusher:479,westGate:12});
  assert.equal(stops.length,3);
  c.syncMechanismMotion({crusher:479,westGate:12},{crusher:479,westGate:0});
  assert.equal(starts.length,4);
  c.stopMechanismAudio();
  assert.equal(stops.length,4);
  assert.ok(starts.every(v=>v.key==='c35MechanismRotate'));
});

test('parasite warning has one resumable shared loop and resets on cure or death',()=>{
  const runtime=fs.readFileSync(require.resolve('../chapter3-temple.js'),'utf8');
  const code=runtime.slice(runtime.indexOf('let parasiteLoopOffset=0;'),runtime.indexOf('// Compare actual movement'));
  let starts=0;
  const c={active:true,dungeonEncounter:{parasite:{}},player:{hp:3},wellTravel:null,screenFreezeForTest:false,
    parasiteFlashFrames:1,parasitePainFrames:1,parasiteInspectFrames:1,parasiteVisualAge:9,
    SFX:{loops:{},ctx:{currentTime:0}}};
  c.sfxLoop=(key,on,opts)=>{
    if(!on){delete c.SFX.loops[key];return}
    if(!c.SFX.loops[key]){starts++;c.SFX.loops[key]={offset:opts.offset,at:c.SFX.ctx.currentTime,src:{buffer:{duration:7.385}}};}
  };
  vm.createContext(c);vm.runInContext(code,c);
  c.syncParasiteAudio(true);
  c.SFX.ctx.currentTime=2.25;c.syncParasiteAudio(true);
  assert.equal(starts,1);
  c.syncParasiteAudio(false);
  assert.equal(c.SFX.loops.c35ParasiteWarning,undefined);
  c.SFX.ctx.currentTime=5;c.syncParasiteAudio(true);
  assert.equal(c.SFX.loops.c35ParasiteWarning.offset,2.25);
  assert.equal(starts,2);
  c.dungeonEncounter.parasite=null;c.syncParasiteAudio(true);
  assert.equal(c.SFX.loops.c35ParasiteWarning,undefined);
  assert.equal(c.parasiteVisualAge,0);
  c.dungeonEncounter.parasite={};c.syncParasiteAudio(true);
  assert.equal(c.SFX.loops.c35ParasiteWarning.offset,0);
});
