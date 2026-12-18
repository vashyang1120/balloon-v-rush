const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs');
const js=fs.readFileSync(__dirname+'/../rpg-dual-continent-test/chapter3-island-results.js','utf8');
const noop=()=>{},flow={},B={query:{get:()=>null},finale:{preview:false}};
let i=1;
const w={B36:B,ADV_SCORE_RULES:{max:{collect:3000,explore:2500,combat:2000,survival:1500,efficiency:1000}},
 advRankFor:n=>({rank:n>=9000?'S':'A'}),advRoundParts:r=>({parts:r,total:Math.round(Object.values(r).reduce((a,b)=>a+b,0))}),
 c2Flow:()=>flow,advCurrentStageId:()=> '3-'+i, c2SettleOnce:()=>true,gameState:'clear',elapsedSec:30,
 playerInventory:{unlockedRecipes:{balloonUmbrella:true,balloonVolleyball:true}},currentRunStats:{chainBonusScore:0},
 coins:[{collected:true}],balloons260:[{collected:true}],roundBalloons:[{collected:true}],enemies:[{type:'scorpion',active:false}],
 chapter3TreasureSpots:()=>i===2?[]:[{id:'gold'}],diceRewardAttempt:{claims:new Set(['gold'])},
 h2ShowSummary:noop,AdvNotes:{has:()=>true},saveInventory:noop,advNoteDamage:noop,advEndLiveAttempt:noop,console};
w.window=w;vm.runInNewContext(js,w);
function play(){for(i=1;i<=4;i++){w.currentRunStats.chainBonusScore=i===2?50:0;w.c2SettleOnce('3'+i)}
 flow.stage35={claimed:true,sec:90};w.h2ShowSummary({stageId:'3-5'});i=6}
assert.equal(B.island.preview().complete,false);play();
let s=B.island.finish(95);assert.equal(s.total,10050);assert.equal(s.rank.rank,'S');assert.ok(s.complete);
assert.equal(B.island.finish(999).total,10050);assert.equal(flow.islandBest.total,10050);
play();w.advNoteDamage(1);B.island.templeDamage(2,0);w.advEndLiveAttempt('manualRetry');
s=B.island.finish(240);assert.equal(s.scores.survival,1210);assert.equal(s.total,9677);assert.equal(flow.islandBest.total,10050);
delete flow.islandRun;assert.equal(B.island.finish(60).complete,false);
console.log('PASS six clears, 10050, repeated finish, HP loss, retry, failure, efficiency, best, shortcut');