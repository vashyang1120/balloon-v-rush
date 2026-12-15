// Patch 6 • sandbox only. Dialogue and staging preview. No currency grants.
(() => {
'use strict';
const B = window.B36;
if (!B || !B.core || !B.entrance || !B.combat) return;
const F = B.finale = { running:false, done:false, phase:null, frames:0, returned:false, preview:false, saved:false };
let quickView=B.query.get('b36')==='ending';
const boss='詐術師', v='小V';
// Frames use the game's fixed 60 Hz clock. Spoken beats wait for a fresh tap.
const beats = [
 ['last',24,boss,'不可能……我怎麼可能會輸給你！','rpg_s3D'],
 ['threat',20,boss,'既然如此……就讓你見識我最後的力量！','rpg_s3C'],
 ['charge',114], ['alarm',22,v,'糟了！那麼大的氫氣球……！','balloonv_shocked'],
 ['flash',64], ['shield',84], ['recognize',24,v,'蓬蓬……？！','balloonv_surprised'],
 ['anger',24,boss,'什麼？！居然擋住了！','rpg_s3C'],
 ['ready',40], ['dash',32], ['impact',24], ['shrink',68],
 ['loss',24,boss,'怎麼可能……！','rpg_s3D'], ['return',96], ['fade',75],
 ['welcome',112], ['pet',112], ['cuddle',85,v,'蓬蓬、Eric……我好想你們！','balloonv_happy']
];
const images = {
 pom:'ART-A53-V1-pompom-guardian-world.png', shield:'ART-A53-V1-guardian-shield.png',
 ready:'ART-A54-V1-01-eric-ready.png', dash:'ART-A54-V1-02-eric-dash.png', finish:'ART-A54-V1-03-eric-finish.png',
 welcome:'WELCOME-life.gif', pet:'PET-life-V1.1.gif', cuddle:'REUNION-03-CUDDLE.png'
};
const art = {};
// Load only assets listed by the installed art pack. No missing requests on cold boot.
function install(pack) {
 for (const [id,file] of Object.entries(images)) if(pack[file]) {
   const im=new Image(); im.onload=()=>{art[id]=im}; im.src=pack[file];
 }
}
if (window.B36FinaleArt) install(window.B36FinaleArt);
F.install=install;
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
function reset() {
 Object.assign(F,{running:false,done:false,phase:null,frames:0,returned:false,preview:false,index:-1,saved:false});
 if(panel)panel.style.display='';
}
B.hooks.reset.push(reset);
function enter(index) {
 if(index>=beats.length){settle();return;}
 F.index=index; F.phase=beats[index][0]; F.frames=0;
 if(F.phase==='return')restore();
 if(F.phase==='flash')B.entrance.sfx('burst');
 if(F.phase==='impact')B.entrance.sfx('impact');
}
function begin() {
 if(F.running||F.done||!B.active())return;
 F.preview=B.combat.C.hp>0 || quickView;
 quickView=false;
 F.running=true;
 B.core.releaseAll('finale');
 const C=B.combat.C;
 C.shots.length=0; C.jet=null; B.boss.hurtMs=0;
 for(const key of ['drops','balloons','shells'])B.core.S[key].length=0;
 advClearHeldInput();
 if(panel)panel.style.display='none';
 enter(0);
 if(typeof stopChapter3Bgm==='function')stopChapter3Bgm();
}
B.hooks.state.push(next=>{if(next==='defeated')begin();});
B.STATES.defeated.label='神殿深處';
function settle(){
 if(F.done)return;
 restore();
 F.done=true; F.running=false; F.phase='clear';
 const rows=[{emoji:'✨',text:'蓬蓬與 Eric 守護了小V'},{emoji:'🎒',text:'裝備已歸還'}];
 if(!F.preview){
   const flow=c2Flow();
   flow.stage36={...flow.stage36,claimed:true,defeated:true};
   flow.stage36Clears=(Number(flow.stage36Clears)||0)+1;
   F.saved=!!(c34.devSnap && c34.devBagMode && saveInventory());
   if(!F.saved)rows.push({emoji:'📌',text:'本次通關僅保留於本局'});
 }
 const summary={stageId:'3-6',title:F.preview?'3-6 演出預覽完成':'3-6 神殿深處 通關！',rows};
 gameState='clear'; advClearHeldInput(); window.hidePauseBtn?.();
 H2.enterPending=false; H2.pendingSummary=null;
 openHomeScreen('clear');
 h2ShowSummary(summary,true); h2RenderCenter();
}
function advance(){
 const beat=beats[F.index];
 if(beat[2] && F.frames>=beat[1])enter(F.index+1);
}
function input(e){
 if(!isPlaying())return;
 const key=e.type==='keydown';
 if(key && !['Space','Enter','ArrowRight','KeyZ'].includes(e.code))return;
 if(!key && e.target!==canvas && !canvas.contains(e.target))return;
 e.preventDefault(); e.stopImmediatePropagation();
 if(!e.repeat && (key || e.isPrimary!==false))advance();
}
window.addEventListener('keydown',input,true);
window.addEventListener('pointerdown',input,true);
window.update=function(){
 if(isPlaying()){
   const beat=beats[F.index];
   if(++F.frames>=beat[1]&&!beat[2])enter(F.index+1);
   return;
 }
 
 if(B.active() && gameState==='playing' && quickView && !F.running && !F.done)
   B.setState('defeated');
 if(!isPlaying())return oldUpdate.apply(this,arguments);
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
 if(!im?.naturalWidth)return false;
 const k=Math.min(w/im.naturalWidth,h/im.naturalHeight);
 const a=im.naturalWidth*k,b=im.naturalHeight*k;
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
// Luminous paw markers are a timing guide until the approved sprites are installed.
function guardian(key,x,y,size){
 const pom=key==='pom',color=pom?'#ffcf69':'#7ef6ff';
 if(sprite(art[key],x,y,size*1.45,size))return;
 ctx.save();ctx.translate(x,y-size*.46);ctx.scale(size/170,size/170);
 light(0,0,120,color);ctx.fillStyle='#16213b';
 for(const [a,b,r] of [[-36,-10,11],[-14,-30,12],[14,-30,12],[36,-10,11],[0,16,25]]){
  ctx.beginPath();ctx.arc(a,b,r,0,Math.PI*2);ctx.fill();
 }
 text(pom?'蓬蓬':'Eric',0,23,16,color);ctx.restore();
}
function paint(){
 const [key,duration,speaker,line,face]=beats[F.index], i=F.index;
 const t=clamp(F.frames/duration),p=smooth(t),floor=GROUND_Y;
 B.drawArenaBack();
 if(i<=11){
   ctx.save();
   const k=key==='shrink'?1-p*.84:1;
   ctx.translate(480,floor);ctx.scale(k,k);ctx.translate(-480,-floor);
   B.drawBoss();ctx.restore();
 }
 B.drawFloor();
 if(i>=12&&i<=14){
   const e=B.entrance;
   e.drawForm('s2',650,floor,e.FORMS.s2.k,key==='fade'?1-p:1);
 }
 if(i<15){
   sprite(hero('balloonv_'+(i<6?'shocked':i<12?'surprised':'happy')),216,floor,145,168);
 }
 if(key==='charge'||key==='alarm'){
   const q=key==='alarm'?1:p;
   light(480,217,110+345*q,'#ff9040');
   sprite(B.images.a03_red,480,260+355*q,95+410*q,130+615*q);
   text('氫氣',480,225,18+16*q);
 }
 if(i>=5&&i<=11){
   guardian('pom',350,floor,195);
   const x=349,y=floor-90;
   if(!sprite(art.shield,x,y+167,357,350)){
    ctx.strokeStyle='#ffe69b';ctx.lineWidth=5;
    ctx.beginPath();ctx.arc(x,y,152,-1.92,1.37);ctx.stroke();
   }
 }
 if(i>=8&&i<=10){
   const a=i===8?0:i===10?1:t,x=70+495*a,y=floor-212*a-76*Math.sin(Math.PI*a);
   if(i!==8){ctx.strokeStyle='#9fefff';ctx.lineWidth=4;for(let j=-2;j<=2;j++){
     ctx.beginPath();ctx.moveTo(x-50,y-62+j*12);ctx.lineTo(x-210+j*20,y+15+j*15);ctx.stroke();
   }}
   guardian(i===10?'finish':key,x,y,151);
 }
 if(key==='flash'||key==='impact'){
   ctx.save();ctx.globalAlpha=key==='flash'?1-smooth((t-.3)/.7):1-p;
   ctx.fillStyle=key==='flash'?'#fff':'#aff7ff';ctx.fillRect(0,0,960,540);ctx.restore();
 }
 if(key==='return'||key==='fade'){
   const loot=B.entrance.R.loot;
   if(key==='return')loot.forEach(({k},n)=>{
     const q=smooth((t-.065*n)*1.6),x=647-427*q,y=floor-60-170*Math.sin(q*Math.PI);
     light(x,y,42,'#ffe68e');
     if(typeof weaponHudImg==='function')sprite(weaponHudImg(k),x,y+20,45,45);
   });
   text('裝備已歸還',480,105,30,'#ffe18d');
 }
 if(i>=15){
   ctx.fillStyle='rgba(15,14,49,.64)';ctx.fillRect(0,0,960,540);
   light(480,280,460,'#ffbb68');
   if(!sprite(art[key],480,489,900,460)){
    const a=i===15?smooth(t):1;
    sprite(hero('balloonv_happy'),480,405,260,270);
    guardian('pom',95+226*a+(i===16?28*p:i===17?44:0),407,190);
    guardian('finish',880-240*smooth(a*1.6)-(i===17?40:0),407,182);
    text(['重逢','小V輕輕摸摸蓬蓬','又在一起了'][i-15],480,95,32,'#fff0b0');
   }
   for(let j=0;j<32;j++)light((j*137)%960,520-((j*97+F.frames*.52)%510),5+j%5,'#ffe1a0');
 }
 if(speaker){
   if(i<15)sprite(hero(face),speaker===boss?785:150,434,326,350);
   ctx.fillStyle='rgba(16,18,46,.96)';ctx.strokeStyle='#edc277';ctx.lineWidth=2;
   ctx.beginPath();ctx.roundRect(39,391,882,126,20);ctx.fill();ctx.stroke();
   text(speaker,75,430,23,'#ffda85','left');text(line,75,475,26,'white','left');
   if(t===1)text(i===17?'結算 ›':'繼續 ›',886,496,17,'#ffe5a4','right');
 }
 if(Object.keys(art).length<Object.keys(images).length)
   text('演出預覽 · 守護與重逢美術待接入',480,30,15,'#fff0c2');
}
window.draw=function(){
 if(!isPlaying())return oldDraw.apply(this,arguments);
 ctx.save();try{paint();}finally{ctx.restore();}
};
})();
