const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=__dirname+'/../rpg-dual-continent-test/';
const surface=require(root+'chapter3-temple-surface.js'),encounters=require(root+'chapter3-temple-encounters.js');
const src=fs.readFileSync(root+'chapter3-temple.js','utf8');
const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);assert(i>=0&&j>i);return src.slice(i,j)};
const code=cut('const pressSwitch=', 'function beginScarabLesson')+cut('function finishScarabEscape','function observeScarabShrine')+
 cut('function updateSurfaceSwarms','const guardWeaponDialogue')+cut('function drawScarabGuide','function draw(){')+
 'function crusher(){'+cut('    if(surface.crushScarab','  if(inFinalShaft()&&(shaftClimb||shaftLadderNear')+'\n'+
 'function checkGuide(){'+cut("  if(scarabLesson==='guide'){\n","  if(scarabLesson==='chase'&&!overPressRoute")+'}';
function run(){
 const save={},noop=()=>{},dialogs=[];
 const w={surface,encounters,p:{x:1680,y:351,ground:true,vx:0,face:1},player:{w:60},pressed:{},floor:470,cam:1250,W:960,t:0,
   lessonSwarmId:'west',scarabLesson:'chase',scarabWellBlocked:null,mode:'play',surfaceState:surface.create(),
   dungeonEncounter:encounters.create(),crusherKnowledgePending:false,previousPressDirection:0,scarabVisibleCenter:s=>s.x,
   templeState:()=>save,dialog:(who,lines,opts,id)=>dialogs.push([id,lines]),rpgLine:(face,text)=>text,
   clearScarabWarningControls:noop,persistTemple:noop,play:noop,sfxPlay:noop,isTouchPlayDevice:()=>true,
   horizontalInput:()=>0,beginScarabWarning:()=>dialogs.push(['warning']),scarabHitHeight:22,
   g:new Proxy({scale:x=>w.scale=x},{get:(o,k)=>o[k]||noop})};
 const [west,east]=w.dungeonEncounter.swarms;west.activated=true;east.defeated=true;
 vm.runInNewContext(code,w);return {w,west,save,dialogs};
}
{
 const {w,west,dialogs,save}=run();west.x=1810;
 w.scarabLesson='guide';w.p.face=1;w.drawScarabGuide();assert.equal(w.scale,1);
 w.pressed={ArrowRight:true};w.checkGuide();assert.equal(w.scarabLesson,'guide');
 w.pressed={ArrowLeft:true};w.checkGuide();assert.equal(w.scarabLesson,'chase');
 for(let n=0;n<80&&w.scarabLesson;n++)w.updateSurfaceSwarms();
 assert.equal(save.scarabEscapeComplete,true);assert.equal(dialogs.length,1);
 assert.equal(dialogs[0][0],'scarab-press-safe');assert.equal(w.scarabLesson,null);
 assert(west.x+57<1650);assert(!west.defeated);const x=west.x;encounters.stepSwarm(west,w.p);assert(west.x<x);
}
for(const [x,y,ground] of [[1580,408,true],[1675,320,false],[1680,470,true]]){
 const {w,west,save}=run();Object.assign(w.p,{x,y,ground});west.x=x+90;
 for(let i=0;i<55;i++)w.updateSurfaceSwarms();
 assert(!save.scarabEscapeComplete);
}
for(const hit of [true,false]){
 const {w,west,save,dialogs}=run();west.x=hit?1960:2750;
 w.surfaceState.crusher.direction=1;
 for(w.t=0;w.t<65;w.t++){
   w.previousPressDirection=w.surfaceState.crusher.direction;surface.step(w.surfaceState);w.crusher();
   if(hit&&w.t<43)assert.equal(dialogs.length,0);
 }
 assert.equal(dialogs.length,1);assert.equal(dialogs[0][0],hit?'crusher-hit':'crusher-first');
 if(hit){assert.equal(dialogs[0][1][0],'原來可以這樣壓扁聖甲蟲!!');assert(save.scarabEscapeComplete)}
 else{
   west.x=1960;w.surfaceState.crusher.direction=1;
   for(;w.t<130;w.t++){w.previousPressDirection=w.surfaceState.crusher.direction;surface.step(w.surfaceState);w.crusher()}
   assert.deepEqual(dialogs.map(d=>d[0]),['crusher-first','crusher-hit']);
 }
}
console.log('PASS guide reversal, press escape, low step, jump, ground, crush, miss then hit');