// Second continent test run. Stored in the current bag only, separate from official challenges.
(() => {
'use strict';
const B=window.B36;
if(!B)return;
const names=['風之峽谷','雨傘試煉','蠍群岩道','風之峽谷・飛行挑戰','神殿遺跡','神殿深處'];
const targets=[60,80,100,150,240,120];
const rules=ADV_SCORE_RULES, max=rules.max;
const blank=()=>({stages:{},lost:0,failures:0,retries:0});
const data=()=>c2Flow().islandRun??=blank();
const restart=window.restart;
if(restart)window.restart=Object.assign(function(){
 const result=restart.apply(this,arguments);
 if(stage()===1&&c2Flow().islandRun?.finished)c2Flow().islandRun=blank();
 return result;
},restart);
const stage=()=>/^3-[1-6]$/.test(advCurrentStageId())?Number(advCurrentStageId()[2]):0;
const ratio=(n,d)=>d>0?Math.min(1,Math.max(0,n/d)):0;
function calculate(run){
 const rows=targets.map((target,i)=>{
   const r=run.stages[i+1];
   return {...r,target,name:names[i],rate:r?.sec>0?Math.min(1,target/r.sec):0};
 });
 const sum=k=>rows.reduce((a,r)=>a+(r[k]||0),0);
 const n=rows.filter(r=>r.cleared).length;
 const collection=['coin','long','round'].map(k=>[sum(k),sum(k+'Max')]);
 const weights=[1200,1200,600];
 const weight=collection.reduce((s,[,d],i)=>s+(d?weights[i]:0),0);
 const collect=weight?3000*collection.reduce((s,[a,d],i)=>s+weights[i]*ratio(a,d),0)/weight:0;
 const explore=1000*ratio(sum('chests'),3)+1000*ratio(sum('recipes'),2)+500*ratio(sum('notes'),2);
 const combat=1400*ratio(sum('kills'),sum('foes'))+(rows[5].boss?600:0);
 const survival=Math.max(0,600-run.lost*30)+Math.max(0,900-run.failures*150-run.retries*50);
 const efficiency=1000*sum('rate')/6;
 const parts=advRoundParts({collect,explore,combat,survival,efficiency});
 const bonus=sum('chain'),total=parts.total+bonus;
 const complete=n===6&&rows[5].boss&&rows.every(r=>r.sec>0)&&!run.shortcut;
 return {complete,rows,n,collection,chests:sum('chests'),recipes:sum('recipes'),notes:sum('notes'),kills:sum('kills'),foes:sum('foes'),
   lost:+run.lost.toFixed(2),failures:run.failures,retries:run.retries,scores:parts.parts,bonus,total,rank:advRankFor(total)};
}
function record(i,r){
 const flow=c2Flow();
 if(i===1&&flow.islandRun?.finished)flow.islandRun=blank();
 const run=data();
 if(advPlayMode!=='official'||advDevMode())run.shortcut=true;
 if(i>1&&!run.stages[i-1]?.cleared)run.shortcut=true;
 if(B.query.get('ch3test')==='pool'||B.query.get('qago')||B.query.get('b36'))run.shortcut=true;
 run.stages[i]={...r,cleared:true};
 const key='stage3'+i;
 if(flow[key])flow[key].dev=false;
 flow[key+'LastSec']=r.sec;
}
const settle=window.c2SettleOnce;
window.c2SettleOnce=function(key){
 const ok=settle.apply(this,arguments);
 const i=Number(key)-30;
 if(!ok||i<1||i>4)return ok;
 try{
   const stats=currentRunStats;
   const items=[coins,balloons260.filter(x=>x.v395Kind!=='roundBundle'),roundBalloons.concat(balloons260.filter(x=>x.v395Kind==='roundBundle'))];
   const r={sec:+elapsedSec.toFixed(2),chain:stats.chainBonusScore||0,
     chests:chapter3TreasureSpots('3-'+i).filter(c=>diceRewardAttempt.claims.has(c.id)).length,
     kills:enemies.filter(e=>e.type==='scorpion'&&e.active===false).length,foes:enemies.filter(e=>e.type==='scorpion').length};
   ['coin','long','round'].forEach((k,j)=>{r[k]=items[j].filter(x=>x.collected).length;r[k+'Max']=items[j].length});
   const recipe=['','balloonUmbrella','balloonVolleyball'][i];
   r.recipes=recipe&&(stats.pendingRecipeUnlocks?.[recipe]||playerInventory.unlockedRecipes?.[recipe]||currentHiddenTreasure?.found&&currentHiddenTreasure.recipeKey===recipe)?1:0;
   record(i,r);
 }catch(e){console.warn('[C2 score] stage',i,e)}
 return ok;
};
const summary=window.h2ShowSummary;
window.h2ShowSummary=function(s){
 if(s?.stageId==='3-5'&&stage()===5&&gameState==='clear'&&c2Flow().stage35?.claimed){
   const f=c2Flow();
   record(5,{sec:f.stage35.sec,notes:['c35-gas-note','c35-boss-weakness-note'].filter(id=>window.AdvNotes?.has(id)).length});
   saveInventory();
 }
 return summary.apply(this,arguments);
};
const damage=window.advNoteDamage,end=window.advEndLiveAttempt;
window.advNoteDamage=function(loss){
 if(stage()&&stage()!==5&&loss>0&&!B.finale.preview&&!data().finished)data().lost+=loss;
 return damage.apply(this,arguments);
};
window.advEndLiveAttempt=function(reason){
 if(stage()&&!B.finale.preview&&!data().finished){
   if(reason==='death'||reason==='timeout')data().failures++;
   if(reason==='manualRetry')data().retries++;
 }
 return end.apply(this,arguments);
};
function templeDamage(before,after){
 if(before>after&&!data().finished){const r=data();r.lost+=before-Math.max(0,after);if(after<=0)r.failures++}
}
function finish(sec){
 if(data().result)return data().result;
 record(6,{sec,boss:true});
 const f=c2Flow(),run=data(),s=calculate(run);
 run.finished=true;
 if(s.complete&&!run.result){
   const best=f.islandBest;
   s.badge=!best?'首次完成':s.total>best.total?'新紀錄':s.total===best.total?'追平最佳':'挑戰完成';
   if(!best||s.total>best.total)f.islandBest={total:s.total,rank:s.rank.rank};
   run.result=s;
 }
 return run.result||s;
}
function show(s,preview,saved){
 const valid=!preview&&s.complete;
 const best=c2Flow().islandBest;
 let el=document.getElementById('adv-final-overlay');
 if(!el){el=document.createElement('div');el.id='adv-final-overlay';document.body.appendChild(el)}
 const id=getPlayerIdentityForResult(), avatar=resolveAdventureAvatarSrc(id.displayAvatarKey||id.avatarKey||id.baseAvatarKey||'boy1');
 const label=preview?'演出預覽，未計分':valid?s.badge:'本次缺少完整六關紀錄，未評級';
 const bar=(k,title)=>'<div class="adv-cat"><div class="adv-cat-head"><span class="adv-cat-name">'+title+'</span><span class="adv-cat-num"><b>'+(valid?advFmt(s.scores[k]):'—')+'</b> / '+advFmt(max[k])+'</span></div><div class="adv-cat-bar"><div class="adv-cat-fill adv-cat-fill--'+k+'" style="width:'+(valid?100*s.scores[k]/max[k]:0)+'%"></div></div></div>';
 const row=(l,v)=>'<div class="adv-row"><span>'+l+'</span><b>'+v+'</b></div>';
 const card=(name,body)=>'<div class="adv-card"><div class="adv-card-title">'+name+'</div>'+body+'</div>';
 const rank=valid?s.rank.rank:'—';
 el.innerHTML='<div class="adv-final-scroll"><div class="adv-final-panel">'+
 '<div class="adv-final-top"><div class="adv-final-player"><div class="adv-avatar-wrap"><img class="adv-avatar" alt="" src="'+escapeHtml(avatar)+'"></div><div class="adv-player-name">'+escapeHtml(playerProfile?.name||id.name||'小V')+'</div></div>'+
 '<div class="adv-final-head"><div class="adv-final-title">第二大陸成績結算</div><div class="adv-final-sub">'+label+'　'+s.n+' / 6 關</div>'+
 '<div class="adv-score-line"><span class="adv-score-total">'+(valid?advFmt(s.total):'—')+'</span><span class="adv-score-max"> / 10,000</span></div>'+
 '<div class="adv-best-line">'+(valid&&s.bonus?'含連鎖加分 +'+s.bonus+'　':'')+(best?'個人最佳 '+advFmt(best.total)+'（'+best.rank+'）':'')+(!preview&&!saved?' 成績僅保留於本局':'')+'</div></div>'+
 '<div class="adv-rank adv-rank--'+(valid?rank:'D')+'"><div class="adv-rank-letter">'+rank+'</div><div class="adv-rank-title">'+(valid?s.rank.title:'未評級')+'</div></div></div>'+
 '<div class="adv-section-title">五大分項</div><div class="adv-cats">'+bar('collect','🪙 收集')+bar('explore','🗺️ 探索')+bar('combat','⚔️ 戰鬥')+bar('survival','❤️ 生存')+bar('efficiency','⏱️ 效率')+'</div>'+
 '<div class="adv-section-title">冒險紀錄</div><div class="adv-details">'+
 card('🪙  峽谷收集',s.collection.map(([a,b],i)=>row(['金幣','260 氣球','圓氣球'][i],b?a+' / '+b:'—')).join('')+'<div class="adv-card-note">3-1 至 3-4 按拾取點計算，組合包算一處。無配置的項目由其他項目分攤。</div>')+
 card('🗺️  探索',row('隱藏寶箱',s.chests+' / 3')+row('雨傘、排球秘笈',s.recipes+' / 2')+row('神殿知識筆記',s.notes+' / 2'))+
 card('⚔️  戰鬥',row('峽谷蠍子',s.foes?s.kills+' / '+s.foes:'—')+row('詐術師',s.rows[5].boss?'已擊敗':'—')+row('連鎖加分','+'+s.bonus))+
 card('❤️  生存',row('損失 HP',s.lost)+row('戰敗或逾時',s.failures+' 次')+row('主動重試',s.retries+' 次'))+
 '<div class="adv-card adv-card--wide"><div class="adv-card-title">⏱️  效率</div>'+s.rows.map((r,i)=>'<div class="adv-eff-row"><span>3-'+(i+1)+' '+r.name+'</span><span>'+(r.sec?advSecFmt(r.sec):'—')+'</span><span>基準 '+r.target+' 秒</span><span>'+(r.sec?Math.round(100*r.rate)+'%':'—')+'</span></div>').join('')+
 '<div class="adv-card-note">結局不計時。'+(!valid?'從 3-1 依序通過六關才能評級。':'')+'</div></div></div>'+
 '<div class="adv-final-btns"><button type="button" class="hv-ui-btn hv-ui-btn--primary">🏠 回到小V的家</button></div><div class="adv-final-foot">第二大陸獨立計分 · 訪客成績只保存在本機</div></div></div>';
 const flow=c2Flow();
 if(valid&&islandTwo&&flow.officialId&&!flow.islandRun.sent&&advPlayMode==='official'&&!advDevMode()&&window.C1UOfficial&&c1uIsUniversePlayer()){
   const stages=s.rows.map((_,i)=>'3-'+(i+1));
   const islandScore={continentId:2,scoreVersion:'island-2-v1',stages,complete:true,bossDefeated:s.rows[5].boss===true,
     stageClearSec:Object.fromEntries(stages.map((k,i)=>[k,s.rows[i].sec])),parts:s.scores,total:s.total,rank:s.rank.rank,chainBonus:s.bonus};
   flow.islandRun.sent=true;
   window.C1UOfficial.submitSnapshot({challengeId:flow.officialId,islandScore}).catch(()=>{flow.islandRun.sent=false});
 }
 el.style.display='block';el.querySelector('.adv-final-scroll').scrollTop=0;
 el.querySelector('button').onclick=()=>{advHideFinalResults();h2RenderCenter()};
}
B.island={calculate,finish,show,templeDamage,preview:()=>calculate(blank())};
})();