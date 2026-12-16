// Patch 7.4 • V4.1 • isolated 3-6 runtime
(() => {
'use strict';
const B = window.B36;
if (!B || !B.core || !B.entrance || !B.combat) return;
const F = B.finale = { running:false, done:false, phase:null, frames:0, returned:false, preview:false, saved:false };
let quickView=B.query.get('b36')==='ending';
const boss='詐術師', v='小V';
const beats = [
 ['last',36,boss,'不可能……我怎麼可能會輸給你！','rpg_s3D'],
 ['threat',42,boss,'既然如此……就讓這顆氫氣球把我們一起炸飛吧！','rpg_s3C'],
 ['charge',210],['burst',25],['white',225],['reveal',165],['shield',120],['vanish',190],
 ['surprise',174],['recognize',155],['dash',36],['impact',31],['return',95],['fade',160],
 ['alone',234],['thanks',172],['wish',264],['silence',300],
 ['call',119],['walk',196],['reply',77],['run',118],['welcome',322],['pet',344],['cuddle',360,true]
];
const clips={pom:'pom.mp3',eric:'eric.mp3',music:'together.mp3'};
const tracks={};
const cue=B.query.get('ch3test')==='3-6' && quickView ? B.query.get('scene') : null;
function loadSound(){
 if(typeof Audio==='undefined')return;
 for(const [name,file] of Object.entries(clips)){
   if(tracks[name])continue;
   const a=tracks[name]=new Audio(new URL('chapter3-temple-assets/boss36/finale/'+file,document.baseURI).href);
   a.preload='auto';a.load();
 }
}
const muted=()=>typeof SFX!=='undefined' && SFX.muted;
function play(name){
 const a=tracks[name]; if(!a || muted())return;
 a.volume=name==='music' ? .30:.82;
 a.currentTime=0;
 a.play().then(()=>console.info('[3-6 finale] playing '+name)).catch(()=>{F.audioBlocked=name;console.warn('[3-6 finale] blocked '+name)});
}
let tone;
function quiet(){
 for(const a of Object.values(tracks)){a.resumeAfter=false;a.pause();a.currentTime=0;}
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
function syncPause(){
 const paused=gameState!=='playing'||document.hidden;
 for(const a of Object.values(tracks)){
   a.muted=muted();
   if(paused&&!a.paused){a.resumeAfter=true;a.pause()}
   if(!paused&&a.resumeAfter){a.resumeAfter=false;a.play().catch(()=>{})}
 }
}
document.addEventListener?.('visibilitychange',()=>{if(F.running)syncPause()});
const originalMusic=window.syncChapter3Bgm;
if(originalMusic)window.syncChapter3Bgm=function(){
 if(F.running && B.active() && F.index>=3)return;
 return originalMusic.apply(this,arguments);
};
// The battle renderer places pixel 400 of the 410 px idle image below the collision edge.
const sole=()=>GROUND_Y+(400/410-(typeof HERO_FOOT_ANCHOR_Y==='number'?HERO_FOOT_ANCHOR_Y:.883))*
 (typeof player!=='undefined'?player.w:60)*(typeof HERO_DRAW_SCALE==='number'?HERO_DRAW_SCALE:2)
 +3 // center of the rendered seam, measured at 1x and 1.43x
 +(typeof HERO_DRAW_OFFSET_Y==='number'?HERO_DRAW_OFFSET_Y:0);
const ids='right left sad pom shield ready dash finish energy wave welcome hug1 pet1 walk1 run1 hug2 hug3 hug4 peric_blink_overlay peric_tail pet2 pet3 pet4 phero_blink_overlay ppompom_tail run2 run3 run4 walk2 walk3 walk4 weric_blink_overlay weric_tail whero_blink_overlay wpompom_tail'.split(' ');
const art={};
function preload(){
 loadSound();
 if(!B.loadArt)return;
 for(const id of ids)if(!B.assetLog['end_'+id]||B.assetLog['end_'+id].status==='failed')
    B.loadArt('end_'+id,'boss36/finale/'+id+(['right','left','sad'].includes(id)?'.png':'.webp'));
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
 quiet();F.audioBlocked=null;
 Object.assign(F,{running:false,done:false,phase:null,frames:0,returned:false,preview:false,index:-1,saved:false});
 if(panel)panel.style.display='';
}
B.hooks.reset.push(reset);
function enter(index) {
 if(index>=beats.length){settle();return;}
 F.index=index; F.phase=beats[index][0]; F.frames=0;
 if(F.phase==='return')restore();
 if(F.phase==='charge')F.charge=B.entrance.sfx('charge');
 if(F.phase==='burst'){if(F.charge)window.sfxStopVoice?.(F.charge,100);window.stopChapter3Bgm?.();B.entrance.sfx('burst');}
 if(F.phase==='white')ringing();
 if(F.phase==='call')play('pom');
 if(F.phase==='walk')play('music');
 if(F.phase==='reply')play('eric');
 if(F.phase==='impact')B.entrance.sfx('impact');
}
function begin() {
 if(F.running||F.done||!B.active())return;
 F.preview=B.combat.C.hp>0 || quickView;
 quickView=false;
 F.running=true;
 if(typeof player!=='undefined')player.vx=player.vy=0;
 window.sfxStopAllLoops?.();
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
function settle(){
 if(F.done)return;
 restore();
 quiet();F.done=true; F.running=false; F.phase='clear';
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
function waiting(){
 return F.frames<1200 && ((B.assetLog && ids.some(id=>B.assetLog['end_'+id]?.status==='loading')) ||
 Object.values(tracks).some(a=>a.readyState<2&&!a.error));
}
function advance(){
 const beat=beats[F.index];
 if(!beat[2]||F.frames<beat[1]||(F.phase==='threat'&&waiting()))return;
 if(F.phase==='threat' && typeof SFX!=='undefined')SFX.ctx?.resume?.();
 if(F.phase==='threat'){
   for(const a of Object.values(tracks)){
     if(!a.readyState)continue;
     a.muted=true;
     const pending=a.play();a.pause();a.currentTime=0;
     pending?.catch(()=>{});a.muted=muted();
   }
   if(F.preview && cue==='farewell'){restore();window.stopChapter3Bgm?.();enter(14);return}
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
function petRun(id,x,ms,flip){
 const im=art[id+(1+Math.floor(ms/(flip?90:180))%4)]||art[id+'1'];
 anchor(im,x,sole(),400,619,.254,flip);
}
function heroAt(x,h,flip,shocked=false,bow=0){
 const idle=typeof getAdventureImage==='function'&&getAdventureImage('idle');
 const im=shocked?B.images.xv_startled||idle:idle||B.images.xv_startled;
 if(!im)return;
 const isIdle=im===idle;
 anchor(im,x,sole(),im.naturalWidth/2,isIdle?im.naturalHeight*400/410:310,
    h/(isIdle?im.naturalHeight*387/410:288),flip,0);
}
function chargeBoss(q){
 const k=.83,x=480,y=202;
 const part=(key,X,Y,ax,ay,rot=0)=>anchor(B.images['rig_'+key],X,Y,ax,ay,k,false,rot);
 if(!B.images.rig_body){B.drawBoss();return}
 part('body',x,y,183,22);part('headAttack',x,y,125,204,-.045);
 for(const side of [-1,1]){
   const L=side===-1, suffix=L?'R':'L';
   const sx=x+side*97, sy=y+48;
   const angle=.72+.58*q;
   part('upperArm'+suffix,sx,sy,L?78:72,62,-side*angle);
   const ex=sx+side*(114*Math.sin(angle)+(L?11:7)*Math.cos(angle));
   const ey=sy+114*Math.cos(angle)-(L?11:7)*Math.sin(angle);
   const wx=480+side*(106+134*q),wy=346-90*q;
   const a=Math.atan2(wy-ey,wx-ex)-Math.atan2(L?130:136,L?32:-30);
   const len=Math.hypot(wx-ex,wy-ey);
   ctx.save();ctx.translate(ex,ey);ctx.rotate(a);ctx.scale(.81,len/(L?130:136));
   const arm=B.images['rig_forearm'+suffix];if(arm)ctx.drawImage(arm,L?-58:-82,-30);ctx.restore();
   const hand=art[L?'right':'left'];
   if(hand){
     const wrist=L?111:415, aim=L?340:190;
     const turn=Math.atan2(289-103*q-wy,480-wx)-Math.atan2(215-406,aim-wrist);
     anchor(hand,wx,wy,wrist,406,.246,false,turn);
   }
   else {light(wx,wy,72,'#f6a6ff');light(wx,wy,39,'#fff4d0')}
 }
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
 if(key==='white'){veil('#fff',1);return}
 ctx.save();
 // Move the scenery by the same world offset as the hero, keeping his feet on one tile.
 const pan=i>=14?(i===14?p:1):i>=5&&i<=8?(i===8?1-p:1):0;
 if(pan>0){
   const zoom=1+.43*pan;
   ctx.translate(480,floor-34*(zoom-1));ctx.scale(zoom,zoom);ctx.translate(-480,-floor);
 }
 ctx.save();ctx.translate(138*pan,0);
 B.drawArenaBack();
 if(i<=3){
   if(i<2)B.drawBoss();else chargeBoss(i===2?p:1);
 }else if(i>=8&&i<=11){
   opacity(i===8?p*.65:i===9 ? .65+.35*p:1,()=>B.drawBoss());
 }
 B.drawFloor();ctx.restore();
 if(i<=2)heroAt(342,120,false,true);
 if(i===2||i===3){
   const q=i===2?p:1, cx=480,cy=289-103*q;
   light(cx,cy,125+320*q,'#ff7033');
   for(let j=0;j<28;j++){
    const a=j*2.4+q,s=(j*.61+ms/700)%1;
    light(cx+Math.cos(a)*(300*(1-s)+125*q),cy+Math.sin(a)*(240*(1-s)+127*q),6+s*10,'#ffe185');
   }
   const k=.25+1.38*q;
   anchor(B.images.a03_red,cx,cy,136,149,k);
   if(i===2&&t>.48)subtitle('那麼大的氫氣球……！',smooth((t-.48)*5),446);
   if(i===3){light(cx,cy,350+700*p,'#fff8c9');veil('#fff',smooth(t*2))}
 }
 if(i>=5&&i<=13){
   const zoom=i<=7?1:i===8?1-p:0;
   const x=342+138*zoom;
   if(i<8){
     light(x,floor-154,365,'#ffe5a0');
     const fade=i===7?p:0;
     if(fade>0)opacity(smooth(fade*2),()=>heroAt(x,134,false,true));
     opacity(1-fade,()=>{
       anchor(art.pom,x,floor,640,960,.303);
       drift(x,floor,174,ms/4300,'#fff6c9');
     });
     if(i===5)veil('#fff',1-p);
   }else heroAt(x,125+9*zoom,false,true);
   if(i===8)subtitle('咦……？我沒事？',Math.sin(Math.PI*t),204);
   if(i===9)subtitle('蓬蓬……？',Math.sin(Math.PI*t),204);
   if(i>=10){
     const d=i===10?t:1, land=i===12?p:i===13?1:0,ex=-220+820*d-51*land,ey=floor-128*d*(1-land)-92*Math.sin(Math.PI*d);
     opacity(i===13?1-p:1,()=>{
       if(i===10)anchor(art.energy,ex-173,ey-112,1024,384,.34);
       anchor(i===10?(art.dash||art.ready):art.finish,ex,ey,1024,1160,.366-.022*land);
       if(i===13)drift(ex,ey,188,p*.5,'#bcf5ff');
     });
     if(i===11){sprite(art.wave,640,487,140+p*590,140+p*590);veil('#fff7ce',.74*(1-t))}
     if(i>=12){
       opacity(i===13?1-p:1,()=>{
         const q=i===12?smooth(t*1.8):1;
         ctx.save();ctx.beginPath();ctx.rect(0,0,960,floor);ctx.clip();
         ctx.translate(712+74*q,floor+34*q);ctx.rotate(.22*q);
         const k=.45-.116*q;
         anchor(B.images.rig_body,0,0,183,349,k);
         anchor(B.images.rig_upperArmR,-117*k,-247*k,78,62,k);
         anchor(B.images.rig_upperArmL,117*k,-247*k,72,62,k);
         anchor(B.images.rig_headHurt,0,-327*k,124,201,k,false,.16);
         ctx.restore();
       });
       opacity(i===13?1-smooth((t-.48)*2):1,()=>gear(i===12?t:1));
     }
   }
 }else if(i>=14){
   const z=i===14?p:1, x=342+138*z;
   veil('#101530',.32*z);light(x,floor-119,326,i<18?'#9093c787':'#ffc066bb');
   if(i<22){
     // Feet stay planted through the change of expression and the two head turns.
     const left=i===18&&t>.36||i===19||i===20&&t<.35;
     if(art.sad && (i<18 || i===18&&t<.36)){
       anchor(art.sad,x,floor,609,1205,(122+5*z)/1156);
     }else heroAt(x,134,left,i===18||i===20&&t>.35);
     const words={alone:'蓬蓬……Eric……',thanks:'謝謝你們……',wish:'我還有好多話……想跟你們說……'};
     if(words[key])subtitle(words[key],smooth((t-(i===14 ? .34:.07))*6)*smooth((1-t)*6),248);
     if(i>=19)petRun('walk',i===19?65+193*t:i===20?258+76*t:334+80*(1-(1-t)**2),ms+([0,196,273][i-19])*1000/60,false);
     if(i===21)petRun('run',911-356*(1-(1-t)**1.5),ms,true);
   }else{
     drift(480,floor,337,(ms/8000)%1,'#ffedbd');
     reunion(key,ms);
     if(i===22)subtitle(t<.5?'蓬蓬……？Eric……？':'真的是你們……！',Math.abs(Math.sin(2*Math.PI*t)),245);
     
   }
 }
 ctx.restore();
 if(i===24&&t===1)text('回到小V之家  ›',922,514,17,'#fff3cc','right');
 if(F.audioBlocked)text('點一下開啟聲音',480,64,18);
 if(i<2){
   sprite(hero(face),785,434,326,350);
   ctx.fillStyle='rgba(16,18,46,.96)';ctx.strokeStyle='#edc277';ctx.lineWidth=2;
   ctx.beginPath();ctx.roundRect(39,391,882,126,20);ctx.fill();ctx.stroke();
   text(speaker,75,430,23,'#ffda85','left');text(line,75,475,24,'white','left');
   if(t===1)text(i===1&&waiting()?'載入中…':'繼續 ›',886,496,17,'#ffe5a4','right');
 }
}
window.draw=function(){
 if(F.running)syncPause();
 if(!isPlaying())return oldDraw.apply(this,arguments);
 ctx.save();try{paint();}finally{ctx.restore();}
};
})();
