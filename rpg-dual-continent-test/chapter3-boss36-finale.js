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
 ['welcome',340], ['pet',174], ['cuddle',144,v,'蓬蓬、Eric……我好想你們！','balloonv_happy']
];
const ids='pom shield ready dash finish energy wave welcome hug1 pet1 walk1 run1 hug2 hug3 hug4 peric_blink_overlay peric_tail pet2 pet3 pet4 phero_blink_overlay ppompom_tail run2 run3 run4 walk2 walk3 walk4 weric_blink_overlay weric_tail whero_blink_overlay wpompom_tail'.split(' ');
const art={};
function preload(){
 if(!B.loadArt)return;
 for(const id of ids)if(!B.assetLog['end_'+id]||B.assetLog['end_'+id].status==='failed')
    B.loadArt('end_'+id,'boss36/finale/'+id+'.webp');
}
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
 preload();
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
 if(!beat[2] || F.frames<beat[1])return;
 if((F.phase==='threat'||F.phase==='loss') && B.assetLog && ids.some(id=>B.assetLog['end_'+id]?.status==='loading') && F.frames<900)return;
 enter(F.index+1);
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
 if(art[key]){const k=pom ? .198 : .154;ctx.drawImage(art[key],x-(pom?640:1024)*k,y-(pom?960:1160)*k,art[key].naturalWidth*k,art[key].naturalHeight*k);return;}
 ctx.save();ctx.translate(x,y-size*.46);ctx.scale(size/170,size/170);
 light(0,0,120,color);ctx.fillStyle='#16213b';
 for(const [a,b,r] of [[-36,-10,11],[-14,-30,12],[14,-30,12],[36,-10,11],[0,16,25]]){
  ctx.beginPath();ctx.arc(a,b,r,0,Math.PI*2);ctx.fill();
 }
 text(pom?'蓬蓬':'Eric',0,23,16,color);ctx.restore();
}
function reunion(key,ms){
 const ground=430, scale=.59;
 const frame=step=>[1,2,3,4,3,2][Math.floor(ms/step)%6];
 const pet=key==='pet', pre=pet?'p':'w',y=pet?617:618;
 const body=key==='cuddle'?art['hug'+frame(400)]||art.hug1:pet?art['pet'+frame(480)]||art.pet1:art.welcome;
 if(!body)return false;
 ctx.save();ctx.translate(480,ground);ctx.scale(scale,scale);ctx.translate(-400,key==='cuddle'?-614:-y);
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
function approach(ms){
 const a=smooth(ms/1680),b=smooth((ms-270)/1080);
 const idle=typeof getAdventureImage==='function' && getAdventureImage('idle');
 sprite(idle || B.images.xv_startled,480,idle?466:430,309,309);
 const step=(prefix,dt,x,flip)=>{
   const im=art[prefix+(1+Math.floor(ms/dt)%4)]||art[prefix+'1'];
   if(im)sprite(im,x,443,472,378,flip);
 };
 step('walk',180,-70+404*a,false);step('run',90,1040-414*b,true);
}
function paint(){
 syncArt();
 const [key,duration,speaker,line,face]=beats[F.index], i=F.index;
 const t=clamp(F.frames/duration),p=smooth(t),floor=GROUND_Y;
 B.drawArenaBack();
 if(i<=11){
   ctx.save();
   const k=key==='shrink'?1-p*.84:1;
   if(key==='shrink')ctx.translate(170*p,0);
   ctx.translate(480,floor);ctx.scale(k,k);ctx.translate(-480,-floor);
   B.drawBoss();ctx.restore();
 }
 B.drawFloor();
 if(i>=12&&i<=14){
   const e=B.entrance;
   ctx.save();ctx.translate(1300,0);ctx.scale(-1,1);
   e.drawForm('s2',650,floor,e.FORMS.s2.k,key==='fade'?1-p:1);ctx.restore();
 }
 if(i<15){
   sprite(B.images.xv_startled || hero('balloonv_shocked'),186,floor,145,150);
 }
 if(key==='charge'||key==='alarm'){
   const q=key==='alarm'?1:p;
   light(480,217,110+345*q,'#ff9040');
   sprite(B.images.a03_red,480,260+355*q,95+410*q,130+615*q);
   text('氫氣',480,225,18+16*q);
 }
 if(i>=5&&i<=11){
   guardian('pom',350,floor,195);
   const x=533,y=floor-115;
   if(!sprite(art.shield,x,y+167,357,350)){
    ctx.strokeStyle='#ffe69b';ctx.lineWidth=5;
    ctx.beginPath();ctx.arc(x,y,152,-1.92,1.37);ctx.stroke();
   }
 }
 if(i>=8&&i<=10){
   const a=i===8?0:i===10?1:t,x=70+495*a,y=floor-212*a-76*Math.sin(Math.PI*a);
   if(i!==8 && art.energy)sprite(art.energy,x-106,y-15,350,132);
   if(i!==8){ctx.strokeStyle='#9fefff';ctx.lineWidth=4;for(let j=-2;j<=2;j++){
     ctx.beginPath();ctx.moveTo(x-50,y-62+j*12);ctx.lineTo(x-210+j*20,y+15+j*15);ctx.stroke();
   }}
   guardian(i===10?'finish':key,x,y,151);
 }
 if(key==='impact')sprite(art.wave,565,450,170+370*p,170+370*p);
 if(key==='flash'||key==='impact'){
   ctx.save();ctx.globalAlpha=key==='flash'?1-smooth((t-.3)/.7):1-p;
   ctx.fillStyle=key==='flash'?'#fff':'#aff7ff';ctx.fillRect(0,0,960,540);ctx.restore();
 }
 if(key==='return'||key==='fade'){
   const loot=B.entrance.R.loot.length?B.entrance.R.loot:F.preview?[{k:'basicSword'},{k:'basicHammer'}]:[];
   if(key==='return')loot.forEach(({k},n)=>{
     const q=smooth((t-.065*n)*1.6),x=647-427*q,y=floor-60-170*Math.sin(q*Math.PI);
     light(x,y,42,'#ffe68e');
     try{if(typeof weaponHudImg==='function')sprite(weaponHudImg(k),x,y+20,45,45);}catch{}
   });
   text('裝備已歸還',480,105,30,'#ffe18d');
 }
 if(i>=15){
   ctx.fillStyle='rgba(15,14,49,.64)';ctx.fillRect(0,0,960,540);
   light(480,280,460,'#ffbb68');
   const ms=F.frames*1000/60;
   if(i===15 && ms<1800)approach(ms);
   else if(!reunion(key,i===15?ms-1800:ms)){
    const a=i===15?smooth(t):1;
    sprite(B.images.xv_startled,480,405,260,270);
    guardian('pom',95+226*a+(i===16?28*p:i===17?44:0),407,190);
    guardian('finish',880-240*smooth(a*1.6)-(i===17?40:0),407,182);
    text(['重逢','小V輕輕摸摸蓬蓬','又在一起了'][i-15],480,95,32,'#fff0b0');
   }
   for(let j=0;j<32;j++)light((j*137)%960,520-((j*97+F.frames*.52)%510),5+j%5,'#ffe1a0');
 }
 if(speaker && (i!==17 || F.frames>=115)){
   if(i<15 && (speaker===boss || hero(face)))sprite(hero(face),speaker===boss?785:150,434,326,350);
   ctx.fillStyle='rgba(16,18,46,.96)';ctx.strokeStyle='#edc277';ctx.lineWidth=2;
   ctx.beginPath();ctx.roundRect(39,391,882,126,20);ctx.fill();ctx.stroke();
   text(speaker,75,430,23,'#ffda85','left');text(line,75,475,26,'white','left');
   if(t===1)text((i===1||i===12)&&Object.keys(art).length<ids.length&&F.frames<900?'載入中…':i===17?'結算 ›':'繼續 ›',886,496,17,'#ffe5a4','right');
 }
 if(Object.keys(art).length<ids.length)
   text('守護與重逢素材載入中',480,30,15,'#fff0c2');
}
window.draw=function(){
 if(!isPlaying())return oldDraw.apply(this,arguments);
 ctx.save();try{paint();}finally{ctx.restore();}
};
})();
