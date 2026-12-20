const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=n=>fs.readFileSync(require('path').join(__dirname,'..',n),'utf8');
const dual='rpg-dual-continent-test/';
const m=read(dual+'main.js'),t=read(dual+'chapter3-temple.js');
function block(s,a,b){let i=s.indexOf(a),j=s.indexOf(b,i+1);assert(i>=0&&j>i,a);return s.slice(i,j)}
for(const path of [dual,'rpg-continent1-universe/']){
 let s=read(path+'main.js'),dog=block(s,'  const sensing = bringBalloonDog && dogNoseLevel >= 1','\n  }\n').concat('\n  }');
 const a={bringBalloonDog:true,dogNoseLevel:1,currentHiddenTreasure:{},dogScentTarget:()=>true,rpgAttempt:{queued:new Set()},rpgIsSeen:()=>false,rpgGrantNote:()=>true,advCurrentStageId:()=>'',rpgSave(){},rpgMarkSeen(){},rpgShowDogFloat(){a.count++},rpgHideDogFloat(){},count:0};
 let check=vm.runInNewContext('()=>{'+dog+'}',a);
 check();check();assert.equal(a.count,1);a.dogNoseLevel=0;check();a.dogNoseLevel=2;check();assert.equal(a.count,2);
 assert(s.includes("advCurrentStageId() !== '1-3'")&&s.includes('hammerLesson('));
}
const wind=block(m,'    const zone = c34WindLaunchZone();','    wdMovePlayer();');
for(const angle of [30,45,60])for(const [x,y,ground,ok] of [[77,0,true,true],[77,0,false,true],[77,40,false,true],[0,12,false,true],[77,235,false,false],[-60,0,false,false]]){
 let a={player:{x:x-30,y:400-y,w:60,h:70,onGround:ground},GROUND_Y:470,wd:{mech:{state:'idle'},dispAng:angle},wdPivot:()=>({x:0}),wdFlowAt:()=>1,wdStartAttempt(){a.wd.attempt=true},wdThrust:()=>1,WD_TUNING:{windSpeed:19.35,nozzleH:38},GRAVITY:.6,c34WindLaunchZone:()=>({x:66,w:22})};
 let run=vm.runInNewContext('()=>{'+wind+'}',a);run();assert.equal(!!a.wd.attempt,ok);if(ok){assert(a.wd.wdVx>0);a.wd.wdVx=1;run();assert.equal(a.wd.wdVx,1)}
}
for(const stage of ['3-1','3-2','3-3','3-4']){
 const a={advCurrentStageId:()=>stage,inp:()=>false,player:{vx:0},PLAYER_SPEED:5,windVents:[{}],windLiftAt:()=>1,frameCount:55};
 vm.runInNewContext(block(m,'function canyonJumpDrift','function applyWindToPlayer')+'canyonJumpDrift()',a);
 assert.equal(a.player.vx,stage==='3-4'?0:4);
}
const a={sizes:{H:[],He:[]},stock:{H:0,He:0},sound(){},chargePractice:true,inflating:true,keys:{},sfxLoop(){},inflationSound:'gas',GOOD_MIN:24,GOOD_MAX:44,BURST_CHARGE:53,FULL_CHARGE:34,t:0,inflatePop(){},notify(){},inflateOutlet:()=>({}),inflateGas:'H',tutorialTank:'H',saved:{},templeState:()=>a.saved,c2EventMark(){},persistTemple(){},inflationTutorialEvent:'tutorial'};
vm.runInNewContext(block(t,'function finishInflate','function inflateOutlet'),a);
for(const charge of [0,12,45,53,34]){a.charge=charge;a.inflating=true;a.finishInflate();assert.equal(a.chargePractice,charge!==34);assert.equal(!!a.saved.inflationTutorialComplete,charge===34);assert.equal(a.stock.H,charge===34?1:0)}
a.collectInflatedBalloon(true);assert.equal(a.stock.H,1);assert.equal(a.sizes.H[0],1);
assert(t.includes("nextLabel:'開始練習'")&&m.includes("p.nextLabel ||"));
console.log('PASS both scent alerts, hammer lesson, directional and vertical wind, free practice retries and completion');
let clock=0;const measure=vm.runInNewContext(block(t,'function practiceReading','let wellTravel')+';practiceReading',{BURST_CHARGE:53,practiceStart:0,performance:{now:()=>clock}});for(clock of [250,1450,1800,2600])assert.equal(measure()>=24&&measure()<=44,clock===1450||clock===1800);
