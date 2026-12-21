// Patch 12.1 • V6 • isolated 3-6 runtime
(() => {
'use strict';
const B = window.B36;
if (!B || !B.core || !B.entrance || !B.combat) return;
const F = B.finale = { running:false, done:false, phase:null, frames:0, returned:false, preview:false, saved:false };
F.fightFrames=0;
let quickView=B.query.get('b36')==='ending';
const boss='詐術師', v='小V';
const beats = [
 ['last',98,boss,'不可能……我怎麼可能會輸給你！','rpg_s3D'],
 ['threat',90,boss,'既然如此……就讓這顆氫氣球把我們一起炸飛吧！','rpg_s3C'],
 ['charge',526],['burst',27],['white',210],
 ['reveal',93],['wide',135],['push',142],['shield',98],['vanish',224],
 ['surprise',171],['reach',232],['hold',95],
 ['dash',64],['impact',33],['return',107],['kneel',91],['fade',171],
 ['alone',178],['searchRight',165],['searchLeft',176],['listen',154],
 ['thanks',174],['memory',274],['wish',308],['silence',300],
 ['call',119],['walk',216],['reply',86],['run',84],
 ['welcome',180],['kiss',210],['pet',150],['forehead',210],['cuddle',300],['dusk',180],['black',40]
];
const at=key=>beats.findIndex(b=>b[0]===key);
const during=(start,end)=>F.index>=at(start)&&F.index<=at(end);
const span=(start,end)=>{
 const ms=beats.slice(at(start),F.index).reduce((a,b)=>a+b[1],F.frames);
 return ms/beats.slice(at(start),at(end)+1).reduce((a,b)=>a+b[1],0);
};
const clips={pom:'pom.mp3',eric:'eric.mp3',music:'together.mp3'};
const tracks={};
const cue=B.query.get('ch3test')==='3-6' && quickView ? B.query.get('scene') : null;
function loadSound(){
 if(typeof Audio==='undefined')return;
 for(const [name,file] of Object.entries(clips)){
   if(tracks[name])continue;
   const a=tracks[name]=new Audio(new URL('chapter3-temple-assets/boss36/finale/'+file,document.baseURI).href);
   a.loop=false;a.preload='auto';a.load();
 }
}
const muted=()=>typeof SFX!=='undefined' && SFX.muted;
function inCue(name){
 return F.running && ({pom:during('call','walk'),eric:during('reply','run'),music:during('walk','dusk')})[name];
}
function play(name,retry=false){
 const a=tracks[name]; if(!a || muted())return;
 a.volume=name==='music' ? .30:.82;
 a.currentTime=0;
 const ticket=a.ticket=(a.ticket||0)+1;
 a.play().then(()=>console.info('[3-6 finale] playing '+name)).catch(err=>{
   if(ticket!==a.ticket||!inCue(name)||a.resumeAfter)return;
   if(err?.name==='NotAllowedError'){F.audioBlocked=name;return}
   if(!retry){
     a.src=a.src.split('?')[0]+'?retry=1';a.load();play(name,true);return;
   }
   console.warn('[3-6 finale] audio failed',name,err?.name,a.error?.code);
 });
}
let tone;
function quiet(){
 endBed();
 for(const a of Object.values(tracks)){a.ticket=(a.ticket||0)+1;a.resumeAfter=false;a.pause();a.currentTime=0;}
 if(tone){try{tone.stop()}catch{}tone=null;}
}
function ringing(){
 if(typeof SFX==='undefined'||!SFX.ctx||!SFX.master||muted())return;
 const c=SFX.ctx, n=c.currentTime,g=c.createGain();
 tone=c.createOscillator();tone.frequency.value=2910;
 g.gain.setValueAtTime(0,n);g.gain.linearRampToValueAtTime(.019,n+.11);
 g.gain.exponentialRampToValueAtTime(.0001,n+2.25);
 tone.connect(g);g.connect(SFX.master);tone.start(n);tone.stop(n+2.3);
}
// Last Desperation: excerpt starts at MP3 frame 4130, including reservoir preroll.
// 99.36 start, 106.48 drum cut, 108.12 accent. Resume at the current picture.
let score=null;
function stopScore(){
 if(score){try{score.stop()}catch{}score=null}
}
// Optional ending preview diagnostics. These taps never connect to the speakers.
let probe;
function measureMix(){
 if(!F.preview||B.query.get('meter')!=='1'||typeof SFX==='undefined'||!SFX.master)return;
 const c=SFX.ctx,master=c.createAnalyser(),music=c.createAnalyser();
 SFX.master.connect(master);probe=music;
 const a=new Float32Array(2048);
 function peak(node){node.getFloatTimeDomainData(a);let m=0;for(const v of a)m=Math.max(m,Math.abs(v));return m}
 let k='',peakMix=0,peakMusic=0;
 const timer=setInterval(()=>{
   const key=F.phase+(F.phase==='charge'?Math.floor(F.frames/60):'');
   if(k!==key){
     if(k)console.info('[3-6 levels]',k,c.state,'mix',peakMix.toFixed(4),'score',peakMusic.toFixed(4));
     k=key;peakMix=peakMusic=0;
   }
   if(!F.running||F.phase==='call'||probe!==music){
     clearInterval(timer);SFX.master.disconnect(master);if(probe===music)probe=null;return;
   }
   peakMix=Math.max(peakMix,peak(master));peakMusic=Math.max(peakMusic,peak(music));
 },30);
}
function syncScore(){
 const on=F.running&&(F.phase==='charge'||F.phase==='burst')&&gameState==='playing'&&!document.hidden&&!muted();
 if(!on){stopScore();return}
 if(score||typeof SFX==='undefined')return;
 const c=SFX.ctx,buf=SFX.buffers?.b36Desperation;
 if(!buf||!c||c.state!=='running')return;
 const pos=(F.frames+(F.phase==='burst'?526:0))/60;
 const remaining=8.94-pos;
 if(remaining<=0)return;
 const n=c.currentTime,g=c.createGain(),src=c.createBufferSource();
 src.buffer=buf;src.connect(g);g.connect(SFX.master);if(probe)g.connect(probe);
 g.gain.setValueAtTime(0,n);
 g.gain.linearRampToValueAtTime(.54,n+Math.min(.042,remaining*.25));
 g.gain.setValueAtTime(.54,n+Math.max(remaining*.3,remaining-.14));
 g.gain.linearRampToValueAtTime(0,n+remaining);
 src.start(n,.24+pos,remaining);score=src;
}
// Only excerpts from the two supplied recordings. A reading pause must not
// advance the fixed-length explosion cue. Resume from the current scene clock.
let bed;
function endBed(){
 if(!bed)return;
 const {src,g,c}=bed;bed=null;
 g.gain.cancelScheduledValues(c.currentTime);
 g.gain.setTargetAtTime(.0001,c.currentTime,.026);src.stop(c.currentTime+.14);
}
function underscore(){
 if(typeof SFX==='undefined')return;
 const c=SFX.ctx;
 const intro=during('last','threat'),guard=during('reveal','fade'),loss=during('alone','wish');
 const name=intro?'b36Refusal':guard?'b36Guard':loss?'b36Farewell':null;
 const elapsed=first=>beats.slice(at(first),F.index).reduce((sum,b)=>sum+b[1],F.frames)/60;
 const sec=intro?(F.phase==='last'?F.frames/60-.92:Math.max(0,F.readTime-.92)+F.frames/60):guard?elapsed('reveal'):loss?elapsed('alone'):0;
 if(!name||!F.running||gameState!=='playing'||document.hidden||muted()||sec<0||c?.state!=='running'){endBed();return}
 const buf=SFX.buffers?.[name];if(!buf)return;
 if(bed?.name!==name){
   endBed();
   const src=c.createBufferSource(),g=c.createGain();
   src.buffer=buf;src.connect(g);g.connect(SFX.master);if(probe)g.connect(probe);g.gain.value=0;
   const start=.12, rate=loss ? .88:1;
   if(src.playbackRate)src.playbackRate.value=rate;
   let offset=start+sec*rate;
   if(!guard){
     src.loop=true;src.loopStart=intro ? .45:1.5;src.loopEnd=intro?6.56:13.98;
     if(offset>=src.loopEnd)offset=src.loopStart+(offset-src.loopStart)%(src.loopEnd-src.loopStart);
   }
   if(offset>=buf.duration)return;
   src.start(c.currentTime,offset);bed={src,g,c,name};
 }
 const vol=intro?(F.phase==='last' ? .26:.38)*smooth(sec/.48):
   guard?(.32-.14*smooth((sec-7.3)/3)+.18*smooth((sec-17.3)/3))*smooth(sec/1.4)*(1-smooth(span('reveal','fade')*8-7)):
   .47*smooth(sec/1.4)*(1-smooth(span('alone','wish')*6-5));
 bed.g.gain.setTargetAtTime(vol,c.currentTime,.07);
}
function syncPause(){
 underscore();
 syncScore();
 const paused=gameState!=='playing'||document.hidden;
 if(paused){F.stamp=null;window.sfxLoop?.('b36Air',false)}
 if(F.phase==='threat'||F.phase==='charge')pressure(!paused&&!muted());
 for(const a of Object.values(tracks)){
   a.muted=muted();
   if(paused&&!a.paused){a.resumeAfter=true;a.pause()}
   if(!paused&&a.resumeAfter){a.resumeAfter=false;a.play().catch(()=>{})}
 }
}
document.addEventListener?.('visibilitychange',()=>{if(F.running)syncPause()});
const originalMusic=window.syncChapter3Bgm;
if(originalMusic)window.syncChapter3Bgm=function(){
 if(F.running && B.active())return;
 return originalMusic.apply(this,arguments);
};
// The battle renderer places pixel 400 of the 410 px idle image below the collision edge.
const sole=()=>GROUND_Y+(400/410-(typeof HERO_FOOT_ANCHOR_Y==='number'?HERO_FOOT_ANCHOR_Y:.883))*
 (typeof player!=='undefined'?player.w:60)*(typeof HERO_DRAW_SCALE==='number'?HERO_DRAW_SCALE:2)
 +3 // center of the rendered seam, measured at 1x and 1.43x
 +(typeof HERO_DRAW_OFFSET_Y==='number'?HERO_DRAW_OFFSET_Y:0);
const ids='reunion12 pom10 eric10 v10 reach look loss right left sad pom shield ready dash finish energy wave welcome hug1 pet1 walk1 run1 hug2 hug3 hug4 peric_blink_overlay peric_tail pet2 pet3 pet4 phero_blink_overlay ppompom_tail run2 run3 run4 walk2 walk3 walk4 weric_blink_overlay weric_tail whero_blink_overlay wpompom_tail'.split(' ');
const art={};
function preload(){
 if(typeof SFX_DEFS!=='undefined' && typeof sfxLoad==='function'){
   SFX_DEFS.b36Inflation={path:'chapter3/temple/sfx_gas_inflate_loop.mp3',vol:.70,loop:true};
   sfxLoad('b36Inflation');
 }
 loadSound();
 if(!B.loadArt)return;
 for(const id of ids)if(!B.assetLog['end_'+id]||B.assetLog['end_'+id].status==='failed')
    B.loadArt('end_'+id,'boss36/finale/'+id+(['right','left','sad','reunion12'].includes(id)?'.png':'.webp'));
}
F.preload=preload;
B.hooks.reset.push(preload);
function syncArt(){
 for(const id of ids)if(B.images['end_'+id])art[id]=B.images['end_'+id];
}
const panel=document.getElementById('b36-qa');
const isPlaying=()=>B.active() && F.running && gameState==='playing';
const oldUpdate=window.update,oldDraw=window.draw;
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
function restore() {
 if(F.returned)return;
 B.core.unstash();
 B.entrance.R.stolen=false;
 F.returned=true;
}
function cinematic(on){
 document.documentElement?.classList.toggle('b36-cinematic',on);
}
function reset() {
 cinematic(false);
 stopScore();quiet();F.audioBlocked=null;F.fightFrames=0;
 Object.assign(F,{running:false,done:false,phase:null,frames:0,returned:false,preview:false,index:-1,saved:false});
 if(panel)panel.style.display='';
}
B.hooks.reset.push(reset);
function stopFight(){
 window.sfxLoop?.('b36Air',false);
 window.sfxLoop?.('b36Gather',false);
 B.bgm?.stop();window.stopChapter3Bgm?.();
 if(typeof sfxLoop==='function')sfxLoop('b36Inflation',false);
}
function mix(){
 underscore();
 const k=F.phase;
 if(during('reveal','wish')&&typeof SFX!=='undefined'&&SFX.loops){
   window.sfxLoop?.('b36Air',true);
   const air=SFX.loops.b36Air;
   if(air){
     const gain=k==='reveal'?smooth(F.frames/93):during('alone','wish')?1-smooth(span('alone','wish')):1;
     air.g.gain.setTargetAtTime(.09*gain,SFX.ctx.currentTime,.07);
   }
 }
 if(k==='charge'&&F.frames>=126&&!F.rumbled){
   F.rumbled=true;window.sfxPlay?.('b36Rumble',{vol:.74});
 }
 if(tracks.music&&during('dusk','black'))tracks.music.volume=.30*(1-smooth(span('dusk','black')));
}
// Sync pressure to the dialogue click, even when the player spends a long time reading.
function pressure(on){
 const charge=F.phase==='charge';
 const rise=charge?smooth(F.frames/427):0;
 const filling=charge&&F.frames<427;
 function layer(key,enabled,level){
   window.sfxLoop?.(key,enabled);
   const loop=typeof SFX!=='undefined'&&SFX.loops?.[key];
   if(loop&&enabled)loop.g.gain.setTargetAtTime(level,SFX.ctx.currentTime,.055);
 }
 layer('b36Air',on,charge ? (filling ? .12:.025):.10*smooth(F.frames/48));
 layer('b36Gather',on&&filling,.16+.19*rise);
 layer('b36Inflation',on&&filling,.24+.20*rise);
}
function finalHit(){
 // Distinct from Eric's later magic impact. Keep the attack transient and drop the tail.
 if(muted())return;
 // Dedicated finishing accent bypasses the regular combat voice cap and sample cooldown.
 // A short crack, a descending midrange thump for phone speakers and a resonant tail.
 if(typeof SFX!=='undefined' && SFX.master && SFX.ctx?.createOscillator && SFX.ctx.state!=='closed'){
   const c=SFX.ctx, at=c.currentTime+.025;
   if(c.state==='suspended')c.resume()?.catch(()=>{});
   // Schedule even while the browser is resuming the audio clock.
   const meter=F.preview&&B.query.get('meter')==='1'?c.createAnalyser():null;
   if(meter){
     meter.fftSize=32768;
     const data=new Float32Array(meter.fftSize);
     const check=()=>{
       meter.getFloatTimeDomainData(data);
       let peak=0;for(const v of data)peak=Math.max(peak,Math.abs(v));
       console.info('[3-6 strike]',c.state,'peak',peak.toFixed(3));
     };
     setTimeout(check,240);setTimeout(check,520);
   }
   const note=(type,from,to,volume,delay,len)=>{
     const o=c.createOscillator(),g=c.createGain(),start=at+delay;
     o.type=type;
     o.frequency.setValueAtTime(from,start);
     o.frequency.exponentialRampToValueAtTime(to,start+len*.65);
     g.gain.setValueAtTime(.0001,start);
     g.gain.linearRampToValueAtTime(volume,start+.004);
     g.gain.exponentialRampToValueAtTime(.0001,start+len);
     o.connect(g);g.connect(SFX.master);if(meter)g.connect(meter);
     o.onended=()=>{o.disconnect();g.disconnect()};
     o.start(start);o.stop(start+len+.01);
   };
   note('triangle',1670,510,.26,0,.15);
   note('triangle',485,118,.64,.012,.57);
   note('sine',157,49,.43,.026,.82);
   note('sine',936,698,.15,.06,.74);
   note('sine',1400,1047,.08,.065,.69);
 }
 const strike=window.sfxPlay?.('b36BurstImpact',{vol:.76});
 const rubble=window.sfxPlay?.('b36Debris',{vol:.54});
 if(strike?.src?.playbackRate)strike.src.playbackRate.value=.78;
 if(typeof SFX==='undefined'||!SFX.ctx)return;
 const now=SFX.ctx.currentTime;
 for(const v of [strike,rubble]){
   if(!v?.g)continue;
   const g=v.g.gain;
   g.setValueAtTime(g.value,now+.23);
   g.exponentialRampToValueAtTime(.0001,now+.87);
   v.src.stop(now+.9);
 }
}
function enter(index){
 if(index>=beats.length){settle();return}
 F.stamp=typeof performance==='undefined'?null:performance.now();
 if(F.phase==='last')F.readTime=F.frames/60;
 F.index=index;F.phase=beats[index][0];F.frames=0;
 if(F.preview&&typeof performance!=='undefined'&&typeof console!=='undefined'){
   if(F.phase==='charge')F.startMs=F.stamp;
   if(F.startMs!=null && ['reveal','impact','silence','call','walk','reply','dusk','black'].includes(F.phase)){
     const sound=Object.entries(tracks).filter(([,a])=>!a.paused).map(([k,a])=>k+' '+a.currentTime.toFixed(2)+'s @'+a.volume.toFixed(2)+(a.muted?' muted':''));
     console.info('[3-6 cue]',F.phase,((F.stamp-F.startMs)/1000).toFixed(2),sound.join(', '));
   }
 }
 if(F.audioBlocked&&!inCue(F.audioBlocked))F.audioBlocked=null;
 switch(F.phase){
 case 'last':measureMix();finalHit();break;
 case 'threat':pressure(!muted());break;
 case 'charge':syncScore();F.rumbled=false;pressure(!muted());break;
 case 'burst':stopFight();B.entrance.sfx('burst',{vol:1.18});break;
 case 'white':stopScore();ringing();break;
 case 'reveal':window.sfxPlay?.('b36Debris',{vol:.20});break;
 case 'dash':window.sfxPlay?.('b36Steal',{vol:.42});break;
 case 'impact':B.entrance.sfx('impact');break;
 case 'return':restore();break;
 case 'silence':window.sfxStopAllLoops?.();break;
 case 'call':play('pom');break;
 case 'walk':play('music');break;
 case 'reply':play('eric');break;
 }
 mix();
}
function begin() {
 if(F.running||F.done||!B.active())return;
 F.autoRetry=false;F.preview=B.combat.C.hp>0 || quickView;
 quickView=false;
 F.running=true;
 stopFight();
 cinematic(true);
 if(typeof player!=='undefined')player.vx=player.vy=0;
 window.sfxStopAllLoops?.();
 window.sfxStopLevelClear?.();window.stopOrangeKingVictoryJingle?.();
 window.v395StarEnd?.('finale');window.v396ThemeStop?.('finale');
 if(typeof SFX!=='undefined')for(const voice of SFX.voices||[])if(!voice.ended)window.sfxStopVoice?.(voice,100);
 if(typeof weaponHudImg==='function')for(const k of ['basicSword','basicHammer'])weaponHudImg(k);
 preload();
 B.core.releaseAll('finale');
 const C=B.combat.C;
 C.shots.length=0; C.jet=null; B.boss.hurtMs=0;
 for(const key of ['drops','balloons','shells'])B.core.S[key].length=0;
 advClearHeldInput();
 if(panel)panel.style.display='none';
 enter(0);

}
B.hooks.state.push(next=>{if(next==='defeated')begin();});
B.STATES.defeated.label='神殿深處';
// Second-continent test records are independent of the seven-stage official first continent.
function islandSummary(flow){
 const names=['風之峽谷','雨傘試煉','蠍群岩道','風之峽谷・飛行挑戰','神殿遺跡','神殿深處'];
 let cleared=0,timed=0,total=0;
 const rows=names.map((name,j)=>{
   const key='stage3'+(j+1),rec=flow[key],sample=!!rec?.dev;
   const ok=!sample && !!(rec?.claimed || flow[key+'Clears']>0);
   const sec=flow[key+'LastSec']??rec?.sec;
   if(ok)cleared++;
   const measured=ok&&Number.isFinite(sec)&&sec>0;
   if(measured){total+=sec;timed++}
   return {emoji:ok?'✓':'·',text:'3-'+(j+1)+'　'+name,
    val:measured?clock(sec):ok?'通關':sample?'測試配備':'未記錄'};
 });
 const complete=cleared===6;
 rows.unshift({emoji:complete?'🏆':'🏝️',text:'已通關 '+cleared+' / 6 關',val:timed===6?'合計 '+clock(total):''});
 if(!F.preview&&!F.saved)rows.push({emoji:'📌',text:'本次紀錄僅保留於本局'});
 return {stageId:'3-6',title:'第二大陸結算'+(F.preview?'・演出預覽':complete?'・全關通關！':''),rows};
}
function clock(s){
 const n=Math.round(s);
 return Math.floor(n/60)+' 分 '+String(n%60).padStart(2,'0')+' 秒';
}
function settle(){
 if(F.done)return;
 restore();quiet();stopFight();F.done=true;F.running=false;F.phase='clear';
 const flow=c2Flow();
 if(!F.preview){
   const sec=+(F.fightFrames/60).toFixed(2);
   flow.stage36={...flow.stage36,dev:false,claimed:true,defeated:true,sec};
   flow.stage36LastSec=sec;
   flow.stage36Clears=(Number(flow.stage36Clears)||0)+1;
   F.score=B.island?.finish(sec);
   F.saved=!!((!c34.devSnap || c34.devBagMode) && saveInventory());
 }
 const summary=islandSummary(flow);
 gameState='clear';cinematic(false);advClearHeldInput();window.hidePauseBtn?.();
 H2.enterPending=false;H2.pendingSummary=null;
 openHomeScreen('clear');
 if(B.island){
   window.h2HideSummary?.();h2RenderCenter();
   B.island.show(F.preview?B.island.preview():F.score,F.preview,F.saved);
   return;
 }
 h2ShowSummary(summary,true);h2RenderCenter();
 const body=document.getElementById('h2-sum-body');
 if(body?.scrollTo)body.scrollTo(0,0);
}
const required=()=>[...ids.map(id=>'end_'+id),'backdrop','groundCenter','rig_body','rig_headAttack','rig_headIdle','rig_headHurt','a03_red','ent_s3','xv_startled','rpg_s3C','rpg_s3D'];
function missing(){
 if(!B.sound)return [];
 const list=required().filter(id=>!B.ready(id));
 if(!muted()&&!B.allowMissing){
   for(const [name,a] of Object.entries(tracks))if(a.error||a.readyState<3)list.push(name);
   if(!B.sound.ready())list.push('effects');

 }
 return list;
}
function retryMissing(){
 for(const id of missing()){
   const entry=B.assetLog[id];
   if(entry?.status==='failed')B.loadArt(id,entry.file,id.startsWith('rpg_'));
   const a=tracks[id];if(a&&(a.error||a.readyState<3)){
     a.src=a.src.split('?')[0]+'?retry='+Date.now();a.load();
   }
 }
 B.sound.batch(B.sound.boss);
}
function waiting(){
 const list=missing();
 if(!list.length)return false;
 if(F.frames>=600&&!F.autoRetry){F.autoRetry=true;retryMissing()}
 return true;
}
function advance(){
 const beat=beats[F.index];
 if(!beat[2]||F.frames<beat[1])return;
 if(F.phase==='threat'&&waiting()){
   if(F.frames>=1200){retryMissing();F.frames=90;F.autoRetry=false}
   return;
 }
 if(F.phase==='threat' && typeof SFX!=='undefined')SFX.ctx?.resume?.();
 if(F.phase==='threat'){
   for(const a of Object.values(tracks)){
     if(a.error){a.src=a.src.split('?')[0]+'?reload=1';a.load()}
     if(!a.readyState||typeof a.volume!=='number')continue;
     a.volume=0;a.muted=muted();
     const pending=a.play();a.pause();a.currentTime=0;
     pending?.catch(()=>{});
   }
   if(F.preview && cue==='farewell'){restore();stopFight();enter(at('alone'));return}
   if(F.preview && cue==='counter'){stopFight();enter(at('reach'));return}
   if(F.preview && cue==='reunion'){restore();stopFight();enter(at('call'));return}
 }
 enter(F.index+1);
}
function input(e){
 if(!isPlaying())return;
 const key=e.type==='keydown';
 if(key && !['Space','Enter','ArrowRight','KeyZ'].includes(e.code))return;
 if(!key && e.target!==canvas && !canvas.contains(e.target))return;
 e.preventDefault(); e.stopImmediatePropagation();
 if(F.audioBlocked){const key=F.audioBlocked;F.audioBlocked=null;play(key);return;}
 if(!e.repeat && (key || e.isPrimary!==false))advance();
}
window.addEventListener('keydown',input,true);
window.addEventListener('pointerdown',input,true);
window.update=function(){
 if(isPlaying()){
   if(document.hidden)return;
   mix();
   // Use elapsed foreground time even if a render stalls for more than 500 ms.
   const now=typeof performance==='undefined'?null:performance.now();
   const delta=F.stamp==null?1:Math.max(0,Math.min(150,(now-F.stamp)*.06));
   F.stamp=now;F.frames+=delta;
   if(F.running && !beats[F.index][2] && F.frames>=beats[F.index][1]){
     const extra=F.frames-beats[F.index][1];
     enter(F.index+1);
     if(!F.running)return;
     F.frames=extra;
     // Carry excess time to the next tick, drawing every short beat at least once.
     if(F.phase==='impact' && extra>=33){F.frames=21;F.stamp-= (extra-21)/.06;}
   }
   return;
 }
 
 if(B.active() && gameState==='playing' && quickView && !F.running && !F.done)
   B.setState('defeated');
 if(!isPlaying()){
   if(B.active()&&gameState==='playing'&&!F.done&&!(B.inputLocked&&B.inputLocked()))F.fightFrames++;
   return oldUpdate.apply(this,arguments);
 }
};
const map=window.h2MapState;
window.h2MapState=function(){
 const st=map.apply(this,arguments);
 if(st.c.id==='continent2' && c2Flow().stage36?.defeated){
   st.cleared.add('3-6');
   if(st.next===st.ids.indexOf('3-6'))st.next=-1;
 }
 return st;
};
const go=window.h2Go, check=window.h2DepartCheck;
const replay=()=>F.done && B.active() && gameState==='clear';
window.h2DepartCheck=function(){return replay()?{kind:'go',sub:'再次挑戰詐術師'}:check.apply(this,arguments)};
window.h2Go=function(){if(replay()){B.startArena(null,true);return;}return go.apply(this,arguments)};

function sprite(im,x,y,w,h,flip=false){
 if(!(im?.naturalWidth||im?.width))return false;
 const iw=im.naturalWidth||im.width,ih=im.naturalHeight||im.height;
 const k=Math.min(w/iw,h/ih);
 const a=iw*k,b=ih*k;
 ctx.save();ctx.translate(x,y);if(flip)ctx.scale(-1,1);
 ctx.drawImage(im,-a/2,-b,a,b);ctx.restore();return true;
}
function text(s,x,y,size,color='#fff',align='center'){
 ctx.fillStyle=color;ctx.font='bold '+size+'px "Microsoft JhengHei",sans-serif';ctx.textAlign=align;
 ctx.fillText(s,x,y);
}
function light(x,y,r,color){
 const g=ctx.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,color);g.addColorStop(1,'transparent');
 ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
}
function hero(key){
 return typeof rpgImgs!=='undefined' && rpgImgs[key] || B.images[key];
}
function reunion(key,ms){
 const ground=sole(), scale=.254;
 if((key==='kiss'||key==='forehead')&&art.reunion12){
   // Both rows use the paws as the registration line. Preserve aspect and direction.
   const kiss=key==='kiss';
   const frame=kiss?(ms<510?0:ms<1020?1:ms<1230?0:ms<1840?1:2)
                   :(ms<810?3:ms<1480?4:5);
   // Original Eric ear-to-paw = 443px, Pom = 300px, V = 510px.
   // Atlas equivalents ~333/224/375. Register by paws even when V bows.
   const k=scale*443/333,ax=[265,264,261,262,253,253][frame];
   const bottom=frame<3?458:459;
   ctx.drawImage(art.reunion12,(frame%3)*512,frame<3?0:512,512,512,
      480-ax*k,ground-bottom*k,512*k,512*k);
   return true;
 }
 const frame=step=>[1,2,3,4,3,2][Math.floor(ms/step)%6];
 const pet=key==='pet', pre=pet?'p':'w',y=pet?618:619;
 const body=key==='cuddle'?art['hug'+frame(400)]||art.hug1:pet?art['pet'+frame(480)]||art.pet1:art.welcome;
 if(!body)return false;
 ctx.save();ctx.translate(480,ground);ctx.scale(scale,scale);ctx.translate(-400,key==='cuddle'?-615:-y);
 const draw=id=>{if(art[id])ctx.drawImage(art[id],0,0)};
 if(key!=='cuddle'){
   const swing=[0,1,0,-1][Math.floor(ms/120)%4];
   for(const [dog,x,py,deg] of [['pompom',pet?105:98,pet?446:430,4],['eric',pet?719:715,455,10]]){
     ctx.save();ctx.translate(x,py);ctx.rotate(swing*deg*Math.PI/180);ctx.translate(-x,-py);
     draw(pre+dog+'_tail');ctx.restore();
   }
 }
 ctx.drawImage(body,0,0);
 if(key!=='cuddle'){
   const blink=Math.floor(ms/120)%(pet?24:32);
   if(blink===(pet?7:8))draw(pre+'hero_blink_overlay');
   if(blink===(pet?17:22))draw(pre+'eric_blink_overlay');
 }
 ctx.restore();return true;
}
function anchor(im,x,y,ax,ay,k,flip=false,rot=0){
 if(!im)return;
 ctx.save();ctx.translate(x,y);ctx.rotate(rot);ctx.scale(flip?-k:k,k);ctx.drawImage(im,-ax,-ay);ctx.restore();
}
function opacity(a,fn){ctx.save();ctx.globalAlpha*=clamp(a);fn();ctx.restore()}
function veil(color,a){opacity(a,()=>{ctx.fillStyle=color;ctx.fillRect(0,0,960,540)})}
function subtitle(s,a=1,y=100){
 if(!s)return;
 opacity(a,()=>{ctx.shadowBlur=8;ctx.shadowColor='#100f25';ctx.lineWidth=5;ctx.lineJoin='round';
 ctx.font='bold 25px "Microsoft JhengHei",sans-serif';ctx.textAlign='center';ctx.strokeStyle='#171630d9';
 ctx.strokeText(s,480,y);text(s,480,y,25,'#fff7df')});
}
function heroAt(x,h,flip,shocked=false,bow=0){
 const idle=typeof getAdventureImage==='function'&&getAdventureImage('idle');
 const im=shocked?B.images.xv_startled||idle:idle||B.images.xv_startled;
 if(!im)return;
 const isIdle=im===idle;
 anchor(im,x,sole(),im.naturalWidth/2,isIdle?im.naturalHeight*400/410:310,
    h/(isIdle?im.naturalHeight*387/410:288),flip,0);
}
// Boss local pixels, based on FINAL-HANDS wrist anchors. Keep the gap between palms centered.
const neckY=202, rigScale=.78;
const chest={x:492,y:neckY+25};
function chargeBoss(q,hurt=false){
 const k=rigScale,x=480,y=neckY;
 const part=(key,X,Y,ax,ay,rot=0)=>anchor(B.images['rig_'+key],X,Y,ax,ay,k,false,rot);
 if(!B.images.rig_body){B.drawBoss();return}
 part('body',x,y,183,22);
 if(hurt)part('headHurt',x,y,124,201,.09);
 else if(q<.68)part('headIdle',x,y,128,203);
 else part('headAttack',x,y,125,204,-.035);
 for(const side of [-1,1]){
   const L=side===-1,suffix=L?'R':'L';
   const sx=x+117*side*k,sy=y+58*k,angle=.7+.45*q;
   const ex=sx+side*k*(138*Math.sin(angle)+(L?14:8)*Math.cos(angle));
   const ey=sy+k*(138*Math.cos(angle)-(L?14:8)*Math.sin(angle));
   part('upperArm'+suffix,sx,sy,L?78:72,62,-side*angle);
   const wx=480+side*(118+112*q),wy=340-69*q;
   const a=Math.atan2(wy-ey,wx-ex)-Math.atan2(L?130:136,L?32:-30);
   const len=Math.hypot(wx-ex,wy-ey);
   ctx.save();ctx.translate(ex,ey);ctx.rotate(a);ctx.scale(.77,len/(L?130:136));
   const arm=B.images['rig_forearm'+suffix];if(arm)ctx.drawImage(arm,L?-58:-82,-30);ctx.restore();
   const hand=art[L?'right':'left'];
   if(hand)anchor(hand,wx,wy,L?111:415,406,.247,false,side*.04*q);
 }
}
function gas(t){
 const q=smooth((t-.08)/(.812-.08)),cx=480,cy=296-q*77;
 chargeBoss(q);
 light(cx,cy,98+310*q,'#ff883daa');
 for(let j=0;j<32;j++){
  const a=j*2.4+q,s=(j*.61+t*6)%1;
  light(cx+Math.cos(a)*(270*(1-s)+138*q),cy+Math.sin(a)*(232*(1-s)+132*q),4+s*8,'#ffeda5');
 }
 if(t>.08)anchor(B.images.a03_red,cx,cy,136,149,.12+1.49*q);
}
function action(id,x,flip=false){
 const foot={look:[602,1219,1206],reach:[536,1214,1194],sad:[609,1205,1156]}[id];
 if(!art[id])return heroAt(x,125,flip,true);
 anchor(art[id],x,sole(),foot[0],foot[1],(id==='sad'?125:133)/foot[2],flip);
}
function approach(kind,start,end,progress,cycles){
 // One cycle is four exposures. Phase is derived from ground distance, including deceleration.
 const x=start+(end-start)*progress;
 const travelled=Math.abs(x-start),stride=Math.abs(end-start)/cycles;
 const frame=1+Math.floor(travelled/stride*4)%4;
 anchor(art[kind+frame]||art[kind+'1'],x,sole(),400,619,.254,kind==='run');
}
// Cell bounds and contacts measured on the transparent 640 x 512 atlas cells.
function pose(id,j,x,y,k,ax=320,ay=496,flip=false){
 const im=art[id];if(!im)return;
 ctx.save();ctx.translate(x,y);ctx.scale(flip?-k:k,k);
 ctx.drawImage(im,j%2*640,(j>>1)*512,640,512,-ax,-ay,640,512);
 ctx.restore();
}
function boy(j,x,left=false){
 const ax=[306,312,269,265,308,294][j];
 pose('v10',j,x,sole(),.278,ax,496,left);
}
function protect(x,f,key,t){
 const sec=beats.slice(at('reveal'),F.index).reduce((n,b)=>n+b[1],F.frames)/60;
 const force=1-smooth((sec-1.38)/1.76);
 const recoil=12*(1-smooth((sec-1.05)/1.6));
 const j=sec<.34?0:sec<.89?1:sec<1.35?2:sec<1.57?1:sec<2.54?2:sec<3.36?1:sec<4.17?3:sec<4.58?1:sec<5.48?3:sec<6.62?4:5;
 const fade=key==='vanish'?smooth((t-.09)/.91):0;
 const gx=x-recoil+force*Math.sin(sec*39)*1.55;
 const edge=gx+196,mid=f-135;
 if(force>0){
   // The protected pocket grades into the same white as the flash.
   // Keep a soft penumbra on the fur side even at maximum pressure.
   opacity(force,()=>{
     ctx.save();ctx.translate(edge,mid);
     const pulse=Math.sin(sec*9)*4+Math.sin(sec*16)*2;
     ctx.scale(1,.46);
     const field=ctx.createRadialGradient(-525,-16,0,-525,-16,789+pulse);
     for(const [r,c] of [[0,'#ffeab000'],[.50,'#ffeab000'],[.56,'#ffeab02a'],
         [.625,'#fff1c891'],[.685,'#fffbe9e4'],[.77,'#fffef8'],[1,'#ffffff']])
       field.addColorStop(r,c);
     ctx.fillStyle=field;ctx.fillRect(-625,-990,1180,1580);
     ctx.restore();
   });
 }
 light(gx,f-122,257,'#ffd48883');
 if(fade>0)opacity(smooth(fade*2),()=>heroAt(x,134,false,true));
 opacity(1-fade,()=>{
   ctx.save();ctx.shadowColor='#ffe69a';ctx.shadowBlur=13;
   pose('pom10',j,gx,f,.61,320,496);ctx.restore();
   if(j===5)drift(gx,f,165,sec*.28,'#fff6c9');
 });
 if(sec<4.02)opacity(1-smooth((sec-2.98)/1.04),()=>{
   ctx.save();ctx.translate(edge,mid);ctx.rotate(-.14+.018*force*Math.sin(sec*20));
   light(0,0,169,'#6dfad850');
   if(art.shield)ctx.drawImage(art.shield,-57,-161,114,321);
   
   ctx.restore();
 });
 if(force>0)opacity(force,()=>{
   // Light escapes over the shield. Overlapping lobes travel away from
   // the impact, bending behind the shield and spilling across the paws.
   const flare=(x,y,w,h,angle,color)=>{
     ctx.save();ctx.translate(edge+x,mid+y);ctx.rotate(angle);ctx.scale(w,h);
     const g=ctx.createRadialGradient(0,0,0,0,0,1);
     g.addColorStop(0,color);g.addColorStop(.52,color.slice(0,7)+'75');
     g.addColorStop(1,'#fffcef00');ctx.fillStyle=g;
     ctx.fillRect(-1,-1,2,2);ctx.restore();
   };
   flare(52,-8,155,211,-.12,'#fffbe4ef');
   flare(80,-4,109,175,-.12,'#fffffff9');
   for(const side of [-1,1]){
     for(let i=0;i<5;i++){
       const u=(sec*.91+i*.2+(side>0 ? .08 : 0))%1;
       const a=u*1.66,tail=Math.sin(Math.PI*u);
       opacity(tail*.69,()=>flare(28-179*(1-Math.cos(a)),
          side*(183*Math.sin(a)+6*Math.sin(13*sec+i))-8,
          87+u*60,36+u*58,side*(Math.PI/2+a),'#fffce9f5'));
     }
     flare(-112,side*157,183,98,-side*.17,'#ffedbb87');
   }
 });
 if(sec>2.85&&sec<5.3){
   for(let i=0;i<48;i++){
     const u=clamp((sec-2.85-(i%9)*.083)/1.76);
     const v=(i*17%47)/47;
     if(u>0&&u<1)opacity(Math.sin(Math.PI*u),()=>{
       const px=edge+35*Math.sin(v*Math.PI)-19-76*u*Math.sin(i*4.12);
       const py=mid+285*(v-.5)-u*(41+i%11*5);
       light(px,py,4+i%7,'#ffcf5c');
       ctx.fillStyle='#fff3b5';ctx.beginPath();ctx.arc(px,py,1+i%3*.45,0,Math.PI*2);ctx.fill();
     });
   }
 }
 if(key==='reveal')veil('#fff',1-smooth(t));
}
function search(key,t,x,left){
 if(key==='alone'){boy(2,x-58*(1-smooth(t)));return}
 if(key==='searchRight'||key==='searchLeft'){
   const d=key==='searchRight'?1:-1;
   const u=clamp((t-.09)/.31),start=d===1?0:70;
   const spot=x+start+(d===1?70:-70)*smooth(u);
   if(u>0&&u<1)boy(Math.floor(u*4)%2,spot,left);
   else action('look',spot,left);
   return;
 }
 if(key==='listen'){if(t<.24)action('look',x,true);else boy(t<.58?2:3,x,true);return}
 if(key==='thanks'&&t<.25){boy(3,x,true);return}
 const wipe=key==='memory'&&t>.54||key==='wish'&&t<.3;
 boy(wipe?5:4,x,true);
}
function counter(key,t){
 const f=sole(),p=smooth(t);
 if(key==='dash'||key==='impact'){
   if(key==='dash'&&t<.43){
     const launch=smooth((t-.27)/.16);
     pose('eric10',t<.27?0:1,107+22*launch,f,.60);
     return;
   }
   const d=key==='impact'?1:clamp((t-.43)/.57);
   const px=285+(chest.x-285)*d,py=f-128+(chest.y-f+128)*d-39*Math.sin(Math.PI*d);
   if(key==='dash'){
     opacity(.66,()=>anchor(art.energy,px-282,py+28,1024,384,.24));
     pose('eric10',2,px,py,.64,606,349);
   }else{
     const bend=t>.14;
     pose('eric10',bend?3:2,px,py,.64,bend?565:606,bend?316:349);
     opacity(1-t,()=>anchor(art.wave,chest.x,chest.y,512,512,.12+.52*p));
     veil('#fff7ce',.76*(1-smooth(t*2.4)));
   }
   return;
 }
 const fall=key==='return'?smooth(t*1.6):1;
 const e=B.entrance;
 const x=631+84*fall;
 opacity(key==='fade'?1-smooth(t*2):1,()=>{
    if(key==='return'&&t<.36&&e.FORMS.s3){
      ctx.save();ctx.translate(x,f-35*(1-fall));ctx.scale(-1,1);
      anchor(B.images.ent_s3,0,0,216,857,202/845);ctx.restore();
    }else anchor(art.loss,x,f-35*(1-fall),428,1693,164/1584,true);
 });
 if(key==='return')veil('#ffe7b3',.78*(1-smooth(t*5)));
 const fade=key==='fade'?smooth((t-.18)/.82):0;
 opacity(1-fade,()=>{
   const land=key==='return'?smooth(t*2.9):1;
   ctx.save();ctx.shadowColor='#99efff';ctx.shadowBlur=12;
   if(land<1)pose('eric10',3,492+155*land,227+(f-116-227)*land,.64,565,316);
   else pose('eric10',key==='return'&&t<.81?4:5,490,f,.64);
   ctx.restore();
   if(fade)drift(466,f,205,fade*.53,'#bcf5ff');
 });
 opacity(key==='fade'?1-smooth(t*1.8):1,()=>gear(key==='return'?p:1));
}
function gear(p){
 const list=B.entrance.R.loot.length?B.entrance.R.loot:F.preview?[{k:'basicSword'},{k:'basicHammer'}]:[];
 list.forEach(({k},j)=>{
  const t=clamp((p-j*.038)/.78),x=719-(95+82*j)*t;
  const y=sole()-90*(1-t)-175*Math.sin(Math.PI*t)-9*Math.abs(Math.sin(5*Math.PI*t));
  light(x,y-15,32,'#ffd98d');
  let im;try{im=weaponHudImg(k)}catch{}
  if(im) {ctx.save();ctx.translate(x,y-21);ctx.rotate((1-t)*5);sprite(im,0,21,46,42);ctx.restore()}
 });
}
function drift(x,y,r,t,col){
 for(let j=0;j<25;j++){
 const s=(j*.618+t)%1;
 opacity(Math.sin(Math.PI*s),()=>light(x+r*Math.sin(j*2.41+s*.55),y-s*r*1.65,4+j%6,col));
 }
}
function paint(){
 syncArt();
 const [key,duration,speaker,line,face]=beats[F.index],i=F.index,ms=F.frames*1000/60;
 const t=clamp(F.frames/duration),p=smooth(t),floor=sole();
 if(key==='white'||key==='black'){veil(key==='white'?'#fff':'#080718',1);return}
 const close=key==='push'?p:during('shield','reach')?1:key==='hold'?1-p:0;
 const end=key==='alone'?p:during('searchRight','dusk')?1:0;
 const pan=Math.max(close,end),zoom=1+.43*pan,x=342+138*pan;
 ctx.save();
 ctx.translate(480,floor-34*(zoom-1));ctx.scale(zoom,zoom);ctx.translate(-480,-floor);
 ctx.save();ctx.translate(138*pan,0);
 B.drawArenaBack();
 if(i<2)B.drawBoss();
 if(key==='charge'||key==='burst')gas(key==='charge'?t:1);
 if(key==='hold'||key==='dash'||key==='impact'){
   opacity(key==='hold'?p:1,()=>chargeBoss(.65,key==='impact'));
 }
 B.drawFloor();ctx.restore();
 if(i<=2)heroAt(342,120,false,true);
 if(key==='charge'&&t>.38)subtitle('那麼大的氫氣球……！',smooth((t-.38)*6)*(1-smooth((t-.72)/.09)),425);
 if(key==='burst'){light(480,219,350+700*p,'#fff8c9');veil('#fff',smooth(t*2))}
 if(during('reveal','vanish'))protect(x,floor,key,t);
 if(key==='surprise'){
   heroAt(x,134,false,true);subtitle('咦……我沒事？',Math.sin(Math.PI*t),226);
 }
 if(key==='reach'||key==='hold'){
   if(key==='reach'&&t<.26)boy(3,x);else boy(2,x);
   if(key==='reach')subtitle(t<.58?'蓬蓬……是你保護了我？':'等等，別走！',smooth(t*8)*smooth((1-t)*7),216);
 }
 if(during('dash','fade')){
   if(during('dash','impact'))heroAt(x,125,false,true);
   counter(key,t);
   if(during('return','fade'))action(key==='return'?'look':'reach',x-58*smooth(span('return','fade')*4));
   if(key==='fade')opacity(smooth(t*8)*smooth((1-t)*5),()=>text('Eric！你也回來了！',224,210,25,'#fff7df'));
 }
 if(during('alone','dusk')){
   veil('#101530',.32*end);light(x,floor-119,326,during('alone','silence')?'#9093c787':'#ffc066bb');
   if(during('alone','run')){
     const left=key==='searchLeft'||key==='listen'||key==='walk'||(key==='call'&&t>.36)||(key==='reply'&&t<.35);
     if(during('alone','silence')||key==='call'&&t<.36)search(key,t,x,left);
     else heroAt(x,134,left,key==='call'||key==='walk'&&t<.55||key==='reply'&&t>.35);
     const words={searchRight:'Eric……？',searchLeft:'蓬蓬……？',thanks:'謝謝你們……',memory:'以前我一喊，你們就會跑過來……',wish:t<.4?'我好想你們……':'還有好多話想跟你們說……'};
     if(words[key])subtitle(words[key],smooth((t-.08)*6)*smooth((1-t)*6),248);
     if(during('walk','run')){
       const u=span('walk','run');
       approach('walk',65,414,u,9);
     }
     if(key==='run')approach('run',911,555,t<.8?t/.9:1-(1-t)**2/.36,4);
   }else{
     drift(480,floor,337,span('welcome','dusk')*3,'#ffedbd');
     reunion(key==='dusk'?'cuddle':key,ms+(key==='dusk'?beats[at('cuddle')][1]*1000/60:0));
     if(key==='welcome'||key==='kiss')subtitle(key==='welcome'?'蓬蓬……？Eric……？':'真的是你們……！',smooth(t*7)*smooth((1-t)*5),245);
   }
 }
 ctx.restore();
 if(key==='dusk')veil('#080718',p);
 if(F.audioBlocked)text('點一下開啟聲音',480,64,18);
 if(i<2){
   sprite(hero(face),785,434,326,350);
   ctx.fillStyle='rgba(16,18,46,.96)';ctx.strokeStyle='#edc277';ctx.lineWidth=2;
   ctx.beginPath();ctx.roundRect(39,391,882,126,20);ctx.fill();ctx.stroke();
   text(speaker,75,430,23,'#ffda85','left');text(line,75,475,24,'white','left');
   if(t===1)text(i===1&&waiting()?(F.frames>=1200?'點此重試・尚缺 '+missing().length:'載入中・尚缺 '+missing().length):'繼續 ›',886,496,17,'#ffe5a4','right');
 }
}
window.draw=function(){
 if(F.running){
   cinematic(B.active());
   syncPause();
 }
 if(!isPlaying() && !(F.running&&B.active()&&gameState==='paused'))return oldDraw.apply(this,arguments);
 ctx.save();try{paint();}finally{ctx.restore();}
};
})();
