const assert=require('node:assert/strict'), vm=require('node:vm'),fs=require('node:fs');
const code=fs.readFileSync(require('path').join(__dirname,'../rpg-dual-continent-test/chapter3-boss36-finale.js'),'utf8');
for(const mode of ['victory','preview','failed-save','tap','slow','retry','stutter']){
 const blank=()=>{},listeners={},flow={stage35:{claimed:true}};
 let saves=0,returns=0,home=0,replays=0,live=0;
 const B={active:()=>true,query:{get:k=>mode==='preview'?'ending':null},
   core:{releaseAll:blank,unstash:()=>returns++,S:{drops:[],shells:[],balloons:[]}},
   hooks:{state:[],reset:[]},STATES:{defeated:{}},combat:{C:{hp:mode==='preview'?10:0,shots:[1]}},
   setState:s=>B.hooks.state.forEach(fn=>fn(s)),boss:{},images:{},drawArenaBack:blank,drawBoss:blank,drawFloor:blank,
   entrance:{sfx:blank,R:{loot:[{k:'basicSword'}]},FORMS:{s2:{k:1}},drawForm:blank},startArena:()=>replays++};
 const w={B36:B,document:{getElementById:()=>null},gameState:'playing',update:()=>live++,draw:blank,
   advClearHeldInput:blank,addEventListener:(n,fn)=>listeners[n]=fn,
   ctx:new Proxy({createRadialGradient:()=>({addColorStop:blank})},{get:(o,k)=>o[k]||blank}),
   GROUND_Y:450,canvas:{},c34:{devSnap:'{}',devBagMode:'cumulative'},c2Flow:()=>flow,saveInventory:()=>{saves++;return mode!=='failed-save'},
   H2:{},h2ShowSummary:()=>home++,h2RenderCenter:blank,openHomeScreen:blank,
   h2MapState:()=>({c:{id:'continent2'},ids:['3-6'],cleared:new Set(),next:0})};
 if(mode==='tap'){
   B.assetLog={};B.loadArt=(k,path)=>{B.images[k]={atlas:['end_pom10','end_eric10','end_v10'].includes(k)?k:null,naturalWidth:800,naturalHeight:640};B.assetLog[k]={status:'ok'}};
 }
 let wall=0;if(mode==='slow'||mode==='stutter')w.performance={now:()=>wall};
 let retries=0;const heard=[];w.document.baseURI='https://example.org/rpg-dual-continent-test/';w.URL=URL;
 w.Audio=class {constructor(src){this.src=src;this.volume=1;this.readyState=4;this.paused=true}load(){}pause(){this.paused=true}play(){if(mode==='retry'&&(this.volume>0||this.ticket)&&!this.muted&&!this.src.includes('?retry=1')){retries++;return {then(){return {catch(fn){fn({name:'NotSupportedError'})}}}}}this.paused=false;if(this.ticket&&!this.muted)heard.push(this.src.split('/').pop().split('?')[0]);return Promise.resolve()}};
 let summary;w.h2ShowSummary=s=>{summary=s;home++};
 if(mode==='victory')for(let i=31;i<36;i++)flow['stage'+i]={claimed:true,sec:i};
 let inflate=false,gas=false;
 w.sfxLoop=(k,on)=>{if(k==='b36Inflation'){inflate=on;if(on)gas=true}};
 const sounds=[],loops=new Set(),loopFn=w.sfxLoop;
 w.sfxLoop=(key,on)=>{loopFn(key,on);if(on)loops.add(key);else loops.delete(key)};
 w.sfxPlay=k=>{sounds.push(k)};
 B.bgm={stop:()=>sounds.push('stop'),sync:()=>assert.fail('battle resumed')};
 w.syncChapter3Bgm=()=>assert.fail('battle sync leaked');
 const registrationGround=453+(400/410-.883)*120,registered=new Set(),cues=[],beds=[],poses=new Set();
 w.ctx.drawImage=(img,...a)=>{if(img && img===B.images.end_reunion12){
   const n=a[0]/512+3*a[1]/512,k=a[6]/512;
   registered.add(n);
   assert.equal(a[6],a[7]);
   // Reference dimensions in the original 800x640 art.
   for(const [measured,ref] of [[[335,339,336,339,341,342][n],443],
     [[224,224,225,246,243,245][n],n<3?300:330],[[374,372,374,374,359,354][n],n<4?510:480]])
     assert.ok(Math.abs(measured*k/(ref*.254)-1)<.04);
   assert.ok(Math.abs(a[5]+(n<3?458:459)*k-registrationGround)<1);
  }
  if(img?.atlas&&a.length===8)poses.add(img.atlas+':'+(a[0]/640+2*a[1]/512))};

 w.SFX={buffers:{b36Desperation:{},b36Guard:{id:"guard",duration:31},b36Farewell:{id:"loss",duration:14.78},b36Refusal:{id:"intro",duration:6.9}},ctx:{state:'running',currentTime:0,createBufferSource:()=>({connect:blank,start(...a){if(this.buffer.id)beds.push(this.buffer.id);else cues.push(a)},stop:blank}),createGain:()=>({gain:{cancelScheduledValues:blank,setTargetAtTime:blank,setValueAtTime:blank,linearRampToValueAtTime:blank},connect:blank})}};
 let hidden=false;
 w.document.documentElement={classList:{toggle:(name,on)=>{assert.equal(name,'b36-cinematic');hidden=on}}};
 w.window=w;vm.runInNewContext(code,w);
 const F=B.finale;
 if(mode==='preview')w.update();else{w.update();assert.equal(live,1);B.setState('defeated');}
 assert.deepEqual(sounds,['stop','b36BurstImpact','b36Debris']);
 assert.equal(F.phase,'last');assert.equal(B.combat.C.shots.length,0);
 w.gameState='paused';w.update();assert.equal(F.frames,0);w.gameState='playing';
 const press=()=>listeners[mode==='tap'?'pointerdown':'keydown']({target:w.canvas,code:'Enter',type:mode==='tap'?'pointerdown':'keydown',preventDefault:blank,stopImmediatePropagation:blank});
 const seen=new Set(),times={};let depth=0;w.ctx.save=()=>depth++;w.ctx.restore=()=>depth--;
 for(let i=0;i<8000&&!F.done;i++){
   if(mode==='tap'&&F.phase==='charge'&&F.frames===60){
     w.gameState='paused';w.draw();w.gameState='playing';w.draw();
     assert.equal(cues[1][1],1.24);
   }
   w.syncChapter3Bgm();
   if(F.phase==='charge'&&F.frames<427)assert.ok(loops.has('b36Gather')&&loops.has('b36Inflation'));
   if(F.phase==='burst'||F.phase==='white')assert.equal(loops.size,0);
   times[F.phase]=(times[F.phase]||0)+1;seen.add(F.phase);assert.equal(hidden,true);wall+=mode==='stutter'&&i%9===3?925:100;w.draw();assert.equal(depth,0);w.update();if(F.index<2){press();press()}
 }
 if(mode==='tap')assert.equal(Object.keys(B.images).length,42);assert.equal(seen.size,37);if(mode==='stutter'){assert.ok(wall>=100000&&wall<106000,wall)}else if(mode==='slow'){assert.ok(Math.abs(times.white-35)<=1);assert.ok(Math.abs(times.silence-50)<=1);assert.ok(Math.abs(times.run-14)<=1);}else{assert.equal(times.charge,526);assert.equal(times.white,210);assert.equal(times.vanish,224);assert.equal(times.wish,308);assert.equal(times.call,119);assert.equal(times.reply,86);assert.equal(times.silence,300);assert.equal(times.kiss,210);assert.equal(times.forehead,210);assert.equal(times.cuddle,300);}assert.deepEqual(heard,['pom.mp3','together.mp3','eric.mp3']);assert.equal(w.gameState,'clear');assert.equal(hidden,false);assert.equal(returns,1);assert.equal(home,1);
 assert.equal(saves,mode==='preview'?0:1);assert.equal(F.saved,mode!=='preview'&&mode!=='failed-save');
 if(mode==='retry')assert.equal(retries,3);assert.equal(inflate,false);assert.equal(gas,true);
 if(mode!=='slow'&&mode!=='stutter'){assert.equal(times.dusk,180);assert.equal(times.black,40);}
 assert.match(summary.title,/第二大陸結算/);assert.equal(summary.rows[0].text,mode==='victory'?'已通關 6 / 6 關':mode==='preview'?'已通關 1 / 6 關':'已通關 2 / 6 關');
 assert.deepEqual(beds,['intro','guard','loss']);
 if(mode==='tap')assert.equal(registered.size,6);
 if(mode==='tap')assert.equal(poses.size,18,[...poses].join(','));
 assert.equal(cues.length,mode==='tap'?2:1);assert.equal(cues[0][1],.24);assert.equal(cues[0][2],8.94);
 assert.equal(sounds.filter(k=>k==='b36BurstImpact').length,1);
 const order=[...seen];for(const [a,b] of [['wide','push'],['reach','dash'],['searchLeft','thanks'],['listen','thanks'],['welcome','kiss'],['kiss','pet'],['pet','forehead'],['forehead','cuddle'],['cuddle','dusk']])assert.ok(order.indexOf(a)>=0&&order.indexOf(a)<order.indexOf(b));
 assert.equal(flow.stage36Clears,mode==='preview'?undefined:1);assert.equal(flow.stage35.claimed,true);
 assert.equal(w.h2MapState().cleared.has('3-6'),mode!=='preview');
 B.setState('defeated');press();assert.equal(home,1);w.h2Go();assert.equal(replays,1);
 B.hooks.reset.forEach(fn=>fn());assert.equal(F.done,false);assert.equal(hidden,false);assert.equal(F.returned,false);
 console.log('PASS',mode,seen.size);
}