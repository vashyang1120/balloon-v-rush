// Chapter 3: wait for decoded effects before enabling the first input.
// Retry from the same project root if an earlier background fetch timed out.
(() => {
'use strict';
const B=window.B36;
if(!B)return;
const direct=B.query.get('ch3test')==='3-6';
const common='jump land run playerHurt hammerSwing swordSwing coinPickup balloonPickup balloonPop dialogOpen dialogNext dogBark secretDiscovered levelClear'.split(' ');
const field='flyingHome c2DiscoverySurprise scorpionHurt swordHit hammerHit c2UmbrellaBlock c2WindVentLoop c2TreeHammerHit c2TreeCreaking c2TreeGroundImpact wsCharge wsFlying'.split(' ');
SFX_DEFS.b36Desperation={path:'chapter3/boss36/last-desperation.mp3',vol:.54};
for(const id of ['Guard','Refusal','Farewell'])SFX_DEFS['b36'+id]={path:'chapter3/boss36/'+id.toLowerCase()+'.mp3',vol:1};
const boss='b36Guard b36Refusal b36Farewell b36Desperation c2WindVentLoop b36H2Explosion b36BurstImpact b36Rumble b36Inflation chargeUp cannonFire c2UmbrellaBlock ringGet b36Steal b36Debris b36Reveal'.split(' ');
SFX_DEFS.b36Inflation={path:'chapter3/temple/sfx_gas_inflate_loop.mp3',vol:.74,loop:true};
SFX_DEFS.b36Air={...SFX_DEFS.c2WindVentLoop,bufferOf:'c2WindVentLoop',vol:.09};
SFX_DEFS.b36Gather={...SFX_DEFS.chargeUp,bufferOf:'chargeUp',vol:.40};
const pending=new Map();
function prepare(key){
 const k=sfxBufferKey(key);
 if(SFX.buffers[k])return Promise.resolve(true);
 if(pending.has(k))return pending.get(k);
 const task=(async()=>{
   const def=SFX_DEFS[k],c=sfxEnsureCtx();
   if(!def||!c)return false;
   if(SFX.status[k]==='loading')await SFX.status[k+'__p'];
   if(SFX.buffers[k])return true;
   for(let attempt=0;attempt<2;attempt++){
     try{
       const url=new URL(SFX_BASE_PATH+(attempt&&def.altPaths?.[0]||def.path),new URL('../',location.href));
       if(attempt)url.searchParams.set('retry','1');
       const res=await fetch(url,{signal:AbortSignal.timeout(14000)});
       if(!res.ok)throw Error(String(res.status));
       const buffer=await c.decodeAudioData(await res.arrayBuffer());
       SFX.buffers[k]=buffer;SFX.status[k]='loaded';SFX.urls[k]=url.href;
       return true;
     }catch(e){if(attempt)console.warn('[C2 sound]',k,e.message)}
   }
   return !!SFX.buffers[k];
 })().finally(()=>pending.delete(k));
 pending.set(k,task);return task;
}
async function batch(list,progress){let done=0;
 const keys=[...new Set(list)].filter(k=>SFX_DEFS[k]);
 let i=0;
 await Promise.all(Array.from({length:5},async()=>{while(i<keys.length){await prepare(keys[i++]);progress?.(++done/keys.length)}}));
 return keys.filter(k=>!SFX.buffers[sfxBufferKey(k)]);
}
const originalLoad=window.sfxLoad;
window.sfxLoad=function(key){
 const k=sfxBufferKey(key);
 if(pending.has(k))return pending.get(k).then(()=>SFX.buffers[k]);
 if(SFX.status[k]==='failed'&&!SFX.buffers[k]&&SFX_DEFS[k]&&!SFX_DEFS[k].retryDone){
   SFX_DEFS[k].retryDone=true;
   return prepare(k).then(()=>SFX.buffers[k]);
 }
 return originalLoad.apply(this,arguments);
};
const gate=window.startAdventureFromGate;
const prepareArena=async report=>{let effects=0,art=0,music=0;const show=()=>report?.((effects*8+art+music)/10);
 const [missing]=await Promise.all([batch([...boss,...B.entrance.E.stepSounds,...common],v=>{effects=v;show()}),Promise.resolve(B.bgm.prepare()).then(()=>{music=1;show()}),Promise.resolve(B.skyguard.load()).then(()=>{art=1;show()})]);
 if(B.bgm.BGM.status!=='ok')missing.push('battle');
 if(!B.skyguard.ready('icon')||!B.skyguard.ready('cutin'))missing.push('skyguard');
 return missing;
};
B.prepareArena=prepareArena;
let busy=false,initial=false,failed=[];
function button(){
 const go=document.getElementById('btn-start-gate-go');
 if(!go||initial)return;
 go.disabled=busy;
 go.textContent=busy?'正在準備畫面和音效…':failed.length?'重新載入素材（'+failed.length+'）':(islandTwo?'▶ 開始冒險':'🌳 第一大陸 · 1-1 至 2-4');
}
async function boot(){
 if(busy)return;
 busy=true;button();
 if(direct)B.finale.preload();
 try{failed=direct?await prepareArena():await batch([...common,...field])}
 catch(e){failed=['audio'];console.warn('[C2 sound]',e)}
 busy=false;button();
 initial=!failed.length;
 if(initial){document.getElementById('c2-muted-start')?.remove();const b=document.getElementById('btn-start-gate-go');if(b){b.disabled=false;b.textContent=(islandTwo?'▶ 開始冒險':'🌳 第一大陸 · 1-1 至 2-4')}}
 else if(!busy){
   const b=document.getElementById('btn-start-gate-go');
   if(b&&!document.getElementById('c2-muted-start')){
     const skip=document.createElement('button');skip.id='c2-muted-start';skip.className='hv-ui-btn';
     skip.textContent='略過未載入的素材';skip.onclick=()=>{initial=true;B.allowMissing=true;gate()};b.after(skip);
   }
 }
}
window.startAdventureFromGate=function(){
 if(initial)return gate.apply(this,arguments);
 sfxUnlock();if(!busy)boot();button();
};
const render=window.renderStartGate;
window.renderStartGate=function(){const r=render.apply(this,arguments);button();return r};
const clear=window.sfxOnLevelClear;
let lastClear;
window.sfxOnLevelClear=function(){
 const sid=advCurrentStageId();
 if(!/^3-/.test(sid))return clear.apply(this,arguments);
 const token=sid+'-'+c2Proto.attemptId+'-'+(c2Flow().stage35Clears||0);
 if(sid==='3-6'||lastClear===token)return;
 lastClear=token;
 clear.apply(this,arguments);
 const voice=sfxClearVoice;
 if(voice?.src){
   voice.src.loop=false;
   
 }
};
const play=window.sfxPlay;
window.sfxPlay=function(key){
 if(B.active()&&B.finale.running&&['levelClear','ringGet'].includes(key))return false;
 const v=play.apply(this,arguments);
 if(B.active()&&key==='ringGet'&&v?.src)setTimeout(()=>{if(!v.ended)sfxStopVoice(v,220)},1200);
 return v;
};
B.sound={batch,boss,prepare,ready:()=>boss.every(k=>!!SFX.buffers[sfxBufferKey(k)])};
B.hooks.reset.push(()=>{batch([...boss,...B.entrance.E.stepSounds]);B.bgm.prepare()});
if(!direct)B.hooks.reset.push(()=>batch(common));
const gateAssets=window.runWithAssetGate;
window.runWithAssetGate=function(groups,title,fn,retry){
 if(!groups.some(k=>k.startsWith('chapter3')||k==='c34canyon'))return gateAssets.apply(this,arguments);
 const required=common.concat(field);
 if(required.every(k=>SFX.buffers[sfxBufferKey(k)]))return gateAssets.apply(this,arguments);
 if(assetGateBusy)return;
 assetGateBusy=assetGateActive=true;
 showAssetLoadingOverlay('正在準備關卡音效…',groups);
 batch(required).finally(()=>{
   hideAssetLoadingOverlay();assetGateBusy=assetGateActive=false;
   gateAssets.call(this,groups,title,fn,retry);
 });
};
if(islandTwo&&location.hash==='#depart'){
 history.replaceState(history.state,'',location.pathname+location.search);
 const cover=document.createElement('div');cover.style.cssText='position:fixed;inset:0;z-index:2147483000;background:#140e28';document.body.append(cover);
 islandLoadingView(cover,'第二大陸　飛往風之峽谷');
 const check=setInterval(()=>{
 if(failed.length||ADV_LOAD.st?.error||!gameStartGateActive){clearInterval(check);cover.remove();return}
 if(!initial||!assetBootReady||assetGateBusy)return;cover.style.display='block';
 if(isTouchPlayDevice()&&isPortraitNow()){cover.style.display='none';return}
 clearInterval(check);cover.remove();gate();
 },80)
}
boot();
})();