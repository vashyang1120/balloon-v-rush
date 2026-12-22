// Chapter 3-5 uses the Adventure canvas, controls, HUD, pause and RPG layers.
(() => {
'use strict';
if(typeof ADV_WORKSPACE==='undefined'||!ADV_WORKSPACE)return;
const wrapper=document.getElementById('game-wrapper');
const ui=document.createElement('section');
ui.id='c35-ui';ui.hidden=true;
ui.innerHTML='<div id="c35-chargeMeter" class="hidden"><div class="chargeTrack"><i class="chargeStandard" aria-hidden="true"></i><i class="chargeMark"></i></div><div class="chargeLabels"><span data-band="burst">爆裂</span><span data-band="over">偏大</span><span data-band="good">大小剛好</span><span data-band="small">太小</span></div></div><output id="c35-gearStatus" class="c35-visually-hidden"></output><output id="c35-hint" class="c35-visually-hidden" aria-live="polite"></output><aside id="c35-equipment" class="hidden" aria-label="選擇裝備"><header>裝備 <button id="c35-closeEquip" aria-label="關閉裝備">×</button></header><div id="c35-cards" class="adv-gear-grid"></div></aside><button id="c35-interact" class="ctrl-btn switch-btn" type="button" hidden>互動</button>';
ui.insertAdjacentHTML('beforeend','<div id="c35-climbControls" hidden><button type="button" class="ctrl-btn" data-climb="up" aria-label="向上爬梯">↑</button><button type="button" class="ctrl-btn" data-climb="down" aria-label="向下爬梯">↓</button></div>');
wrapper.append(ui);
let active=false;
let chargePractice=false,practiceStart=0;
function practiceReading(){
  // Mirror the normal 60 Hz ramp, with a longer green window for the first try.
  const frames=Math.max(0,Math.floor((performance.now()-practiceStart)*.06));
  const ticks=frames<87?frames:Math.max(87,frames-31);
  return Math.min(BURST_CHARGE,.13*ticks+.003*ticks*(ticks+1));
}
let wellTravel;
let tutorialTank, tutorialShown;
let finishedBalloon;
const controls=window.adventureEquipmentKeyboard;
const flight=window.c35FlightModel;
const hallArt=window.c35HallArt;
const surface=window.c35Surface;
const encounters=window.c35Encounters;
let dungeonEncounter, guardShakeUntil=0;
let rescueEffect, scarabLesson, lessonSwarmId, scarabWellBlocked, crusherKnowledgePending, parasitePainFrames=0, parasiteInspectFrames=0, parasiteFlashFrames=0, parasiteVisualAge=0;
let surfaceState, surfaceHammerQueued, scarabWarningTouch;
let noteDrag;
const zoomedNoteScroll=target=>target.closest('#rpg-overlay.advn-reading .advn-zoomed .advn-scroll');
document.addEventListener('pointerdown',event=>{
  if(!active||event.pointerType!=='mouse'||event.button!==0)return;
  const scroll=zoomedNoteScroll(event.target);
  if(!scroll)return;
  event.preventDefault();
  scroll.setPointerCapture(event.pointerId);
  noteDrag={scroll,id:event.pointerId,x:event.clientX,y:event.clientY,left:scroll.scrollLeft,top:scroll.scrollTop};
},true);
document.addEventListener('pointermove',event=>{
  if(noteDrag?.id!==event.pointerId)return;
  const {scroll,x,y,left,top}=noteDrag;
  scroll.scrollLeft=left+x-event.clientX;
  scroll.scrollTop=top+y-event.clientY;
},true);
for(const name of ['pointerup','pointercancel','lostpointercapture']){
  document.addEventListener(name,event=>{if(noteDrag?.id===event.pointerId)noteDrag=null},true);
}
document.addEventListener('click',event=>{
  if(active&&zoomedNoteScroll(event.target))event.stopPropagation();
},true);
const WELL_HEAT=[{level:358,side:-1},{level:237,side:1}];
const guide=window.createTempleFlightGuide(wrapper,WELL_HEAT,()=>{
  if(active&&mode==='flight-guide')play();
});
const qaDebug=new URLSearchParams(location.search).get('templedebug')==='1'&&advDevMode();
const templeState = () => c2Flow().temple ??= {};
const guardBlastDurationMs=1040;
const inflationTutorialEvent='c35-charge-tutorial';
function inflationTutorialComplete(saved=templeState()){
  return saved.inflationTutorialComplete===true||c2EventSeen(inflationTutorialEvent);
}
const RECOVERY_MS=13500;
const accidentModel=window.c35Accident;
const media=window.c35TempleMedia||{};
const templeTracks={
  hall:media.bgm||'chapter3-temple-assets/bgm_temple_ruins.mp3',
  under:'chapter3-temple-assets/bgm_underground_temple.mp3',
  merchant:'chapter3-temple-assets/bgm_mysterious_merchant.mp3',
  recovery:'chapter3-temple-assets/bgm_medical_recovery.mp3'
};
const templeMusic=new Map();
let currentTempleTrack;
const pendingTemplePlay=new Set();
const templeSfx={
  c35Inflation:{path:'chapter3/temple/sfx_gas_inflate_loop.mp3',vol:.72,loop:true},
  c35Explosion:{path:'chapter3/temple/sfx_hydrogen_explosion.mp3',vol:.72,minGapMs:350,maxVoices:1},
  c35TrapBreak:{path:'chapter3/temple/sfx_well_trap_break.mp3',vol:.82},
  c35HayLanding:{path:'chapter3/temple/sfx_hay_landing.mp3',vol:.82},
  c35Torch:{path:'chapter3/temple/sfx_torch_fire_loop.mp3',vol:.32,loop:true},
  // The formal fire recording is quiet (-27.5 dBFS RMS); the 9.2s
  // transient gives the shaft jet a clear start without a new source file.
  c35ShaftFire:{bufferOf:'c35Torch',vol:2.2,loop:true,loopStart:9.15,loopEnd:10.75},
  c35ScarabWalk:{...SFX_DEFS.scorpionWalk,bufferOf:'scorpionWalk',vol:.37},
  c35ParasiteWarning:{path:'chapter3/temple/sfx_scarab_parasite_loop.wav',vol:.72,loop:true},
  c35MechanismRotate:{...SFX_DEFS.wdRedirectorRotate,bufferOf:'wdRedirectorRotate',minGapMs:0,maxVoices:3},
  c35FallScream:{path:'chapter3/temple/sfx_xiaov_falling_scream.mp3',vol:.8,maxVoices:1}
};
// The supplied 22.32-second recording is cut into three short, pitch-preserving
// single contacts from its first three impacts (0.455 / 2.095 / 3.745 s).
// Only these clips are loaded, once each through the existing background queue.
const guardStepSfx=Object.fromEntries(['a','b','c'].map(variant=>[
  'c35GuardStep'+variant.toUpperCase(),
  {path:'chapter3/temple/sfx_guard_step_'+variant+'.wav',vol:.96,minGapMs:0,maxVoices:2}
]));
const guardStepKeys=Object.keys(guardStepSfx);
Object.assign(SFX_DEFS,templeSfx,guardStepSfx);
const inflationSound='c35Inflation';
let parasiteLoopOffset=0;
function rememberParasiteAudio(){
  const voice=SFX.loops.c35ParasiteWarning;
  if(voice&&voice.src.buffer?.duration&&SFX.ctx){
    parasiteLoopOffset=((voice.offset||0)+Math.max(0,SFX.ctx.currentTime-voice.at))%voice.src.buffer.duration;
  }
}
function pauseParasiteAudio(){
  rememberParasiteAudio();
  sfxLoop('c35ParasiteWarning',false);
}
function clearParasitePresentation(){
  sfxLoop('c35ParasiteWarning',false);
  parasiteLoopOffset=0;
  parasiteFlashFrames=parasitePainFrames=parasiteInspectFrames=parasiteVisualAge=0;
}
function syncParasiteAudio(playing){
  if(!active||!dungeonEncounter?.parasite||player.hp<=0){clearParasitePresentation();return;}
  if(!playing||wellTravel||screenFreezeForTest){pauseParasiteAudio();return;}
  sfxLoop('c35ParasiteWarning',true,{offset:parasiteLoopOffset});
  rememberParasiteAudio();
}
// Compare actual movement, not the requested direction: blocked gates are silent.
const mechanismVoices=new Map();
function mechanismPositions(){
  return Object.fromEntries([['crusher',surfaceState.crusher.bottom],
    ...surface.gates.map(door=>[door.id,surfaceState.gates[door.id].travel])]);
}
function syncMechanismMotion(before,after){
  for(const [id,value] of Object.entries(after)){
    const direction=Math.sign(value-before[id]);
    const prior=mechanismVoices.get(id);
    if(prior?.direction===direction)continue;
    if(prior?.voice)sfxStopVoice(prior.voice,140);
    mechanismVoices.delete(id);
    if(direction){
      const voice=sfxPlay('c35MechanismRotate',{offset:.05,vol:.85});
      mechanismVoices.set(id,{direction,voice});
    }
  }
}
function stopMechanismAudio(){
  for(const {voice} of mechanismVoices.values())if(voice)sfxStopVoice(voice,80);
  mechanismVoices.clear();
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){pauseParasiteAudio();stopMechanismAudio();stopShaftFireAudio();}});
addEventListener('pagehide',()=>{clearParasitePresentation();stopMechanismAudio();stopShaftFireAudio();});
let fallVoice;
function stopFallScream(){
  sfxStopVoice(fallVoice,65);
  fallVoice=null;
}
function syncFallScream(playing){
  if(!playing||wellTravel?.direction!==1){stopFallScream();return;}
  if(!fallVoice&&sfxCanPlay()){
    const elapsed=wellTravel.position/WELL_TRANSIT_SPEED/60;
    fallVoice=sfxPlay('c35FallScream',{offset:elapsed});
  }
}
function syncTempleMusic(){
  let track;
  if(active&&!document.hidden&&SFX.enabled!==false){
    if(mode==='recovery'&&!medical.hidden&&['room','portal'].includes(medical.dataset.phase))track='recovery';
    else if(gameState==='playing'||(rpgIsActive()&&mode.startsWith('vendor-'))){
      track=mode==='shop'||mode.startsWith('vendor-')?'merchant':scene;
    }
  }
  if(track!==currentTempleTrack){
    templeMusic.get(currentTempleTrack)?.pause();
    currentTempleTrack=track;
  }
  if(!track)return;
  let audio=templeMusic.get(track);
  if(!audio){
    audio=new Audio(templeTracks[track]);
    audio.loop=true;audio.volume=CHAPTER3_BGM_VOLUME;
    templeMusic.set(track,audio);
  }
  if(audio.paused&&!pendingTemplePlay.has(audio)){
    pendingTemplePlay.add(audio);
    audio.play().catch(()=>{}).finally(()=>pendingTemplePlay.delete(audio));
  }
}
document.addEventListener('visibilitychange',syncTempleMusic);
let recoveryTimer, recoveryFrame, accidentShot, freeRounds=0;
const collectedCoins = new Map();
const medical=document.createElement('section');
medical.id='c35-medical';
medical.hidden=true;
medical.setAttribute('aria-label','神殿療養');
medical.innerHTML='<div class="recovery-frame"><img class="recovery-art" alt="">'+
  '<div class="recovery-caption"><h2 tabindex="-1"></h2><p role="status"></p>'+
  '<div class="recovery-actions" hidden><button type="button">回到神殿入口</button>'+
  '<button type="button">回小V之家補給</button></div></div></div>';
wrapper.append(medical);
const recoveryActions=medical.querySelector('.recovery-actions');
const recoveryHeading=medical.querySelector('h2');
const recoveryStatus=medical.querySelector('p');
const recoveryArt=medical.querySelector('.recovery-art');
// Approved Pixabay #363656 cue, edited to the existing 4.29 s vehicle sequence.
const ambulanceSiren=new Audio('chapter3-temple-assets/ambulance-siren-363656-temple.mp3');
ambulanceSiren.preload='auto';
let sirenPending=false;
function sirenAudible(){
  return !document.hidden&&gameState==='failed'&&SFX.enabled!==false&&!SFX.muted&&
    ['hurt','arrival','loading','departure'].includes(accidentShot?.step.name);
}
function syncAmbulanceSound(){
  if(!sirenAudible()){
    ambulanceSiren.pause();
    if(!accidentShot||accidentShot.step.name==='transport'||accidentShot.step.name==='room')ambulanceSiren.currentTime=0;
    return;
  }
  ambulanceSiren.volume=Math.min(.68,(SFX.volume??1)*.70);
  const offset=(accidentShot.elapsed-accidentModel.blastMs)/1000;
  if(ambulanceSiren.readyState&&Math.abs(ambulanceSiren.currentTime-offset)>.23)
    ambulanceSiren.currentTime=offset;
  if(ambulanceSiren.paused&&!sirenPending){
    sirenPending=true;
    ambulanceSiren.play().then(()=>{
      sirenPending=false;
      if(!sirenAudible())ambulanceSiren.pause();
    },()=>{sirenPending=false;});
  }
}
addEventListener('pagehide',()=>ambulanceSiren.pause());
function dismissRecovery(){
  clearInterval(recoveryTimer);
  cancelAnimationFrame(recoveryFrame);
  accidentShot=null;
  syncAmbulanceSound();
  medical.hidden=true;
  wrapper.classList.remove('c35-recovering');
}
function renderRecovery(){
  const entry=templeState().recovery;
  if(!entry)return;
  const remaining=Math.max(0,entry.until-Date.now());
  const shotPhase=accidentShot?.step.name;
  const phase=shotPhase&&shotPhase!=='room'?shotPhase:remaining?'room':'portal';
  const world=['blast','hurt','arrival','loading','departure'].includes(phase);
  if(medical.dataset.phase!==phase){
    medical.dataset.phase=phase;
    medical.classList.toggle('recovery-world',world);
    const art=phase==='transport'?img.transportArt:phase==='room'?img.recoveryArt:null;
    if(assetReady(art)){
      recoveryArt.src=art.src;
      recoveryArt.alt=phase==='transport'?'小V與氣球小狗乘救護車送醫':'包紮後的小V在氣球小狗陪伴下療養';
      recoveryArt.hidden=false;
    }else recoveryArt.hidden=true;
    recoveryHeading.textContent=phase==='portal'?'風之峽谷 · 神殿入口':
      phase==='transport'?'送醫途中':phase==='room'?'小V正在醫療室療養':'';
    syncAmbulanceSound();
    syncTempleMusic();
  }
  recoveryStatus.textContent=phase==='portal'?'體力已恢復。回到神殿入口，或回小V之家補給。':
    phase==='room'?'小V休息中 · '+Math.ceil(remaining/1000)+' 秒':'';
  recoveryActions.hidden=phase!=='portal';
  if(phase==='portal'){
    player.hp=player.maxHp;
    clearInterval(recoveryTimer);
    recoveryHeading.focus();
  }
}
function animateAccident(now){
  if(!accidentShot||medical.hidden)return;
  const shot=accidentShot;
  if(!document.hidden&&shot.last!==undefined)shot.elapsed+=Math.min(80,now-shot.last);
  shot.last=now;
  const next=accidentModel.stage(shot.elapsed);
  if(next.name!==shot.step.name){
    if(next.name==='hurt')sound('player_hurt');
    shot.step=next;
    renderRecovery();
  }else shot.step=next;
  syncAmbulanceSound();
  if(next.name!=='room')recoveryFrame=requestAnimationFrame(animateAccident);
}
function showRecovery(shot){
  clearInterval(recoveryTimer);
  cancelAnimationFrame(recoveryFrame);
  accidentShot=shot;
  gameState='failed';
  mode='recovery';
  hideResultButtons();
  hideFailedOverlay();
  if(h2IsOpen())closeHomeScreen();
  if(typeof window.hidePauseBtn==='function')window.hidePauseBtn();
  wrapper.classList.add('c35-recovering');
  medical.hidden=false;
  delete medical.dataset.phase;
  renderRecovery();
  if(shot)recoveryFrame=requestAnimationFrame(animateAccident);
  if(recoveryActions.hidden)recoveryTimer=setInterval(renderRecovery,120);
}
function retryDialogue(kind, complete, preview){
  const pages=kind==='mixed'?[
    ['balloonv_panic','我怎麼一直被空飄氣球炸傷……'],
    ['balloonv_temple_hurt','要不是在遊戲裡，我早就沒命了……'],
    ['balloonv_heroic','這次我一定能通關的！！！']
  ]:[
    ['balloonv_thinking',kind==='U'?'上次不小心用了來路不明的空飄氣球……':'上次不小心用了氫氣球……'],
    ['balloonv_temple_hurt','導致我全身燒傷……'],
    ['balloonv_heroic','這次再度挑戰，絕對要小心通關！']
  ];
  const retry={
    id:'c35:retry-'+kind,requirePages:true,modeControlled:!preview,
    pages:pages.map(([face,text])=>({sp:'balloonv',face,text})),
    onEnd(result){if(result!=='reset')complete();}
  };
  const start=()=>{
    if(!rpgShouldShowScene(retry)){complete();return;}
    if(!c34Is('3-4')||active)return;
    if(document.hidden||assetGateActive||gameState!=='playing'||rpgIsActive()){
      requestAnimationFrame(start);
      return;
    }
    if(!rpgOpen(retry))requestAnimationFrame(start);
  };
  // Wait for the exterior asset gate's current callback to unwind.
  requestAnimationFrame(start);
}
function proceedAfterRecovery(toHome, preview=false){
  const data=templeState(), recovery=data.recovery;
  if(!recovery||Date.now()<recovery.until||(!medical.hidden&&recoveryActions.hidden))return;
  player.hp=player.maxHp;
  if(toHome){
    data.recovery={...recovery,atHome:true};
    dismissRecovery();
    leave();
    currentLevelIndex=getLevelIndexByStageId('3-4');
    gameState='clear';
    homeEntryMode='normal';
    saveInventory();
    openHomeScreen('normal');
    return;
  }
  recovery.returning=true;
  delete recovery.atHome;
  saveInventory();
  dismissRecovery();
  leave();
  window.c35RestorePortal(()=>{
    const complete=()=>{
      if(data.recovery!==recovery)return;
      delete data.recovery;
      saveInventory();
    };
    const kind=recovery.source==='guard-blast'?null:recovery.retryKind===undefined?
      (recovery.showRpg?(recovery.mixed?'mixed':recovery.reason):null):recovery.retryKind;
    if(kind)retryDialogue(kind,complete,preview);
    else complete();
  });
}
recoveryActions.children[0].onclick=()=>proceedAfterRecovery(false);
recoveryActions.children[1].onclick=()=>proceedAfterRecovery(true);
addEventListener('keydown',event=>{
  if(medical.hidden||(!recoveryActions.hidden&&['Tab','Enter','Space'].includes(event.code)))return;
  if(event.altKey||event.ctrlKey||event.metaKey)return;
  event.preventDefault();event.stopImmediatePropagation();
},true);
document.addEventListener('visibilitychange',()=>{
  if(accidentShot)accidentShot.last=undefined;
  syncAmbulanceSound();
  if(!document.hidden&&!medical.hidden)renderRecovery();
});
let swordVisual=0,hammerVisual=0;
let previousStage=-1;
let templeStartHp;
let previousCombatSlot;
let lastMobile={};

const ASSETS={
  "dog_idle": "chapter3-temple-assets/dog_idle.webp",
  "dog_run_04": "chapter3-temple-assets/dog_run_04.webp",
  "hero_run_v3_05": "chapter3-temple-assets/hero_run_v3_05.webp",
  "hero_run_v3_01": "chapter3-temple-assets/hero_run_v3_01.webp",
  "wind_scorpion_idle": "chapter3-temple-assets/wind_scorpion_idle.webp",
  "dog_run_03": "chapter3-temple-assets/dog_run_03.webp",
  "tank_He": "chapter3-temple-assets/tank_He.webp",
  "hero_run_v3_04": "chapter3-temple-assets/hero_run_v3_04.webp",
  "hero_hurt": "chapter3-temple-assets/hero_hurt.webp",
  "tank_H": "chapter3-temple-assets/tank_H.webp",
  "dog_run_02": "chapter3-temple-assets/dog_run_02.webp",
  "hero_run_v3_03": "chapter3-temple-assets/hero_run_v3_03.webp",
  "hero_run_v3_02": "chapter3-temple-assets/hero_run_v3_02.webp",
  "dog_run_01": "chapter3-temple-assets/dog_run_01.webp",
  "hero_inflate": "chapter3-temple-assets/hero_inflate.webp",
  "hero_idle": "chapter3-temple-assets/hero_idle.webp",
  "dungeon_bg": "chapter3-temple-assets/dungeon_bg.webp",
  "hero_float": "chapter3-temple-assets/hero_float.webp",
  "hero_fall": getAssetSourceCandidates('assets/adventure/hero/hero_fall.png')[0].url,
  "ball_H": "chapter3-temple-assets/balloon-H.webp",
  "ball_He": "chapter3-temple-assets/balloon-He.webp",
  "ball_U": "chapter3-temple-assets/balloon-U.webp",
  "chapter3_temple_bg_mid": "chapter3-temple-assets/chapter3_temple_bg_mid.webp"
}; 
Object.assign(ASSETS,{
  well_cap:'chapter3-temple-assets/well-cap.webp',
  sandstone_middle:'chapter3-temple-assets/sandstone-middle.webp',
  sandstone_cliff:'chapter3-temple-assets/sandstone-cliff.webp',
  sandstone_platform:'chapter3-temple-assets/sandstone-platform.webp',
  well_inner:'chapter3-temple-assets/well-inner.webp',
  well_landing_hay:'chapter3-temple-assets/well-landing-hay.webp',
  merchant_stall:'chapter3-temple-assets/merchant-stall.webp',
  well_wall:'chapter3-temple-assets/well-wall.webp',
  companion_bubble:'chapter3-temple-assets/companion-bubble.webp',
  companion_curl:'chapter3-temple-assets/companion-curl.webp',
  temple_torch:'chapter3-temple-assets/temple-torch.webp',
  temple_approved:'chapter3-temple-assets/temple-approved-art.webp'
});
const img={};
img.p2RoundPickup=new Image();
img.p2RoundPickup.src=resolveAdventureAssetSrc('assets/adventure/items/balloon_round_red.png');
for(const [key,src] of Object.entries(ASSETS)){
  if(key==='tank_H'||key==='tank_He')continue;
  if(!src.startsWith('data:image')&&!/\.(png|webp|jpe?g)(?:[?#]|$)/i.test(src))continue;
  const image=new Image();
  img[key]=image;
  image.src=src;
}
// PM-approved ART-A57 ladder seam-fix; original PNG bytes, no new art.
const A57_LADDER_FILES={
  a57LadderTop:'shaft/A57/ladder-seam-fix/top.png',
  a57LadderMiddle:'shaft/A57/ladder-seam-fix/middle.png',
  a57LadderBottom:'shaft/A57/ladder-seam-fix/bottom.png'
};
const officialArt={
  ...accidentModel.files,
  ...A57_LADDER_FILES,
  a57Climb:'shaft/A57/v2.1/climb-sheet.png',a57Dog:'shaft/A57/v2.1/dog-fixed.png',
  a58Idle:'shaft/A58/idle.png',a58Warning:'shaft/A58/warning.png',a58Cooldown:'shaft/A58/cooldown.png',
  ...Object.fromEntries([['start',4],['loop',12],['end',5]].flatMap(([part,count])=>
    Array.from({length:count},(_,i)=>{const frame=part+'-'+String(i+1).padStart(2,'0');return ['a58FX-'+frame,'shaft/A58/v1.1/'+frame+'.png'];}))),
  a58Sparks:'shaft/A58/sparks.png',a58Smoke:'shaft/A58/smoke.png',
  a59Base:'shaft/A59/base.png',a59Glove:'shaft/A59/glove.png',a59SpringLong:'shaft/A59/spring-long.png',a59SpringShort:'shaft/A59/spring-short.png',
  tank_H:'tank_H.webp',tank_He:'tank_He.webp',
  ...hallArt.files,
  ...surface.files,
  mysteryBalloon:'item_mystery_floating_balloon.png',
  wallTorch:'temple_wall_torch.png',
  torchFlame:'temple_torch_flame_sheet.png',
  groundFire:'temple_ground_fire_sheet.png',
  groundCenter:'temple_ground_center_seamless_v2.png',
  wellEntrance:'temple_well_entrance_integrated_v2.png',
  well_hay_cover:'well-hay-cover.webp',
  gasNoteArt:'temple_gas_note_art_a16_v2.webp',
  merchantPortrait:'temple_merchant_rpg_normal_v2.webp',
  concernedPortrait:'temple_merchant_rpg_concerned_v1.webp',
  disguisedPortrait:'temple_merchant_rpg_disguised_v1.webp',
  hurtPortrait:'xiaov_rpg_hurt_v1.webp',
  inflatePose:'player_gas_inflate.webp',
  floatPose:'xiaov_balloon_float_v1.webp',
  hydrogenBalloon:'balloon_hydrogen_red.webp',
  heliumBalloon:'balloon_helium_blue.webp',
  trainingPillar:'temple_wall_training_pillar_v1.webp',
  scarabCrushed:'batch-b/scarab_crushed.png',
  scarabSplash:'batch-b/scarab_splash_sheet.png',
  supportTop:'temple_wall_top_v1.webp',
  supportMiddle:'temple_wall_middle_v1.webp',
  supportBottom:'temple_wall_bottom_v1.webp',
  ceilingLeft:'temple_ceiling_left_v1.webp',
  ceilingMiddle:'temple_ceiling_middle_v1.webp',
  ceilingRight:'temple_ceiling_right_v1.webp',
  firePitLeft:'temple_fire_pit_left_v1.webp',
  firePitMiddle:'temple_fire_pit_middle_v1.webp',
  firePitRight:'temple_fire_pit_right_v1.webp',
  firePlatform:'temple_fire_pit_safe_platform_v1.webp',
  noticeBoard:'temple_notice_board.webp',
  directionSign:'temple_direction_sign.webp'
};
const guardPoses={
  sword:['C-01-sword-idle','C-02-sword','C-03-sword','C-04-sword','C-05-sword'],
  hammer:['D-01-hammer-idle','D-02-hammer','D-03-hammer','D-04-hammer','D-05-hammer']
};
// V3.1 manifest anchors from its 2304×2560 source, at runtime's quarter scale.
const guardPoseArt={root:1137/4,sole:592,bodyTop:217,
  chests:{sword:[[315,303.75],[296.25,293],[394.75,334.75],[399.5,341],[385.25,324.25]],
    hammer:[[315,303.75],[290.75,292.75],[400.75,354],[406.25,362.75],[396,344.5]]}
};
const guardImpactArt={
  sword:{strike:1705/4,crack:'ART-A47-V3.1-FX-01-sword-crack.webp',rubble:'ART-A47-V3.1-FX-02-sword-rubble.webp'},
  hammer:{strike:1880/4,crack:'ART-A47-V3.1-FX-03-hammer-crack.webp',rubble:'ART-A47-V3.1-FX-04-hammer-rubble.webp'}
};
const encounterArt={
  ...Object.fromEntries(['E-head','E-torso','E-arm-fore','E-arm-upper','E-leg-shin','E-leg-thigh','A-stone-sword','A-stone-hammer']
    .map(part=>[part,'batch-b/ART-A47-V2-'+part+'.png'])),
  scarabCrawl:'batch-b/ART-A46-V2-B-crawl-sheet.png',
  scarabCrowd:'batch-b/ART-A46-V2-D-large-swarm.png',
  parasiteStart:'batch-b/ART-A51-V1-A-startled.png',
  parasitePain:'batch-b/ART-A51-V1-B-pain.png',
  parasitePortrait:'batch-b/ART-A51-V1-D-rpg-startled.png',
  guardLegL:'batch-b/ART-A47-M02.1-leg-L.png',
  guardLegR:'batch-b/ART-A47-M02.1-leg-R.png',
  swordPatrolTorso:'batch-b/ART-A47-M02.1-sword-patrol-torso.png',
  hammerPatrolTorso:'batch-b/ART-A47-M02.1-hammer-patrol-torso.png',
  ...Object.fromEntries(Object.values(guardPoses).flat().map(pose=>
    [pose,'batch-b/ART-A47-'+(pose.includes('-01-')?'V2.1-':'V3.1-')+pose+'.png'])),
  ...Object.fromEntries(Object.values(guardImpactArt).flatMap(({crack,rubble})=>
    [[crack,'batch-b/'+crack],[rubble,'batch-b/'+rubble]])),
  ...Object.fromEntries(['shirt','vest','trousers'].flatMap(part=>[1,2,3].map(i=>
    [part+i,'batch-b/ART-A51-V1-C-'+part+'-0'+i+'.png']))),
  guardianHalo:'batch-c/ART-A52-V1-guardian-halo.png',
  pompomManifest:'batch-c/ART-A53-V1-pompom-guardian-world.png',
  ericReady:'batch-c/ART-A54-V1-01-eric-ready.png'
};
// These images are also assigned to DOM <img> elements after decoding.
const templeDomArt=new Set([
  'mysteryBalloon','hydrogenBalloon','heliumBalloon','tank_H','tank_He',
  'merchantPortrait','concernedPortrait','disguisedPortrait','hurtPortrait','gasNoteArt','transportArt','recoveryArt',
  'parasitePortrait'
]);
function loadTempleArt(key,file,priority=AdventureAssetLoader.Priority.SCENE){
  const path='rpg-dual-continent-test/chapter3-temple-assets/'+file;
  const loader=AdventureAssetLoader;
  const candidates=loader.candidates(path,[],resolveAdventureAssetSrc,'chapter3-temple-it3-rev9-a-p3');
  return loader.load(candidates,{priority},
    blob=>loader.imageFromBlob(blob,templeDomArt.has(key))).then(({value})=>{
    img[key]=value;
    if(key==='mysteryBalloon')img.ball_U=value;
    if(key==='gasNoteArt'){rpgImgs.gasNoteArt=value;rpgImgStatus.gasNoteArt='ok';}
    if(key==='merchantPortrait')rpgImgs.c35Merchant=value;
    if(key==='concernedPortrait')rpgImgs.c35MerchantConcerned=value;
    if(key==='disguisedPortrait')rpgImgs.c35MerchantDisguised=value;
    if(key==='hurtPortrait')rpgImgs.balloonv_temple_hurt=value;
    if(key==='parasitePortrait')rpgImgs.balloonv_scarab_startled=value;
    if(key==='hydrogenBalloon')img.ball_H=value;
    if(key==='heliumBalloon')img.ball_He=value;
  }).catch(error=>console.warn('[Temple] 圖片載入失敗',file,error.message));
}
function prepareMerchantBalloonPortrait(){
  const portrait=img.merchantPortrait, star=img.mysteryBalloon;
  if(!assetReady(portrait)||!assetReady(star))return;
  const composite=document.createElement('canvas');
  composite.width=portrait.naturalWidth;
  composite.height=portrait.naturalHeight;
  const paint=composite.getContext('2d');
  paint.drawImage(portrait,0,0);
  // A31's upturned palm and A12's bottom knot, in natural portrait pixels.
  paint.beginPath();
  paint.moveTo(129,363);
  paint.quadraticCurveTo(124,462,96,543);
  paint.quadraticCurveTo(92,555,113,566);
  paint.lineCap='round';
  paint.strokeStyle='#6d4c2e';
  paint.lineWidth=6;
  paint.stroke();
  paint.strokeStyle='#f6dc9a';
  paint.lineWidth=3;
  paint.stroke();
  paint.drawImage(star,18,148,222,216);
  const image=new Image();
  image.src=composite.toDataURL('image/png');
  return image.decode().then(()=>{
    rpgImgs.c35MerchantHolding=image;
  }).catch(()=>{});
}
// Direct 3-5 entry does not pass through the regular level's dog preload group.
async function loadTempleDogArt(key,path){
  if(getDogArtImg(key))return;
  const loader=AdventureAssetLoader;
  try {
    const candidates=loader.candidates(path,[],resolveAdventureAssetSrc,'temple-dog-patch2a');
    const {value}=await loader.load(candidates,{priority:loader.Priority.SCENE},
      blob=>loader.imageFromBlob(blob));
    dogArtImgs[key]=value;
    dogArtStatus[key]='loaded';
  }catch(error){
    dogArtStatus[key]='failed';
    console.warn('[Temple] Dog pose uses fallback',key,error.message);
  }
}
// Shaft-only animations are not needed in the entrance hall. Start them
// after the entrance is usable. Never run shaft hazards without their sprites.
const shaftFiles=Object.entries(officialArt).filter(([key])=>/^a5[789]/.test(key));
let shaftLoaded=false;
let bootDone=0,bootTotal=0;
function showTempleProgress(){
  const progress=document.querySelector('#c35-portal-fade progress');
  if(progress&&bootTotal){progress.max=bootTotal;progress.value=bootDone}
  const gate=document.getElementById('btn-start-gate-go');
  if(gate?.disabled&&gate.textContent.includes('神殿'))gate.textContent='準備神殿素材 '+bootDone+' / '+bootTotal;
}
const openingJobs=[
 window.AdvNotes?.preload('c35-boss-weakness-note'),
  ...Object.entries(DOG_ART_ASSETS).map(([key,path])=>loadTempleDogArt(key,path)),
  ...Object.entries(officialArt).filter(([key])=>!/^a5[789]/.test(key)).map(([key,file])=>loadTempleArt(key,file)),
  ...['scarabCrawl','scarabCrowd','parasiteStart','parasitePain','parasitePortrait',
    'guardLegL','guardLegR','swordPatrolTorso','hammerPatrolTorso'].map(key=>loadTempleArt(key,encounterArt[key])),
  ...['panic','shocked','thinking','happy'].map(face=>
    loadImageRecord(getAssetRecord({path:RPG_ASSETS['balloonv_'+face],type:'image',label:'小V RPG 立繪'}))),
  prepareTempleUmbrella(),
  ...(window.B36?.sound?[window.B36.sound.batch([...Object.keys(templeSfx),'bossWallImpact','bossSwordBlock','heal',...guardStepKeys])]:
    [...Object.keys(templeSfx),'bossWallImpact','bossSwordBlock','heal'].map(sfxLoad))
];
bootTotal=openingJobs.length;
window.c35TempleMediaReady=Promise.all(openingJobs.map(job=>Promise.resolve(job).finally(()=>{bootDone++;showTempleProgress()}))).then(prepareMerchantBalloonPortrait);
window.c35TempleMediaReady.then(()=>{
  Promise.all(shaftFiles.map(([key,file])=>loadTempleArt(key,file))).then(()=>{shaftLoaded=true});
});
// Footsteps and the existing pickup cue never hold up scene readiness.
for(const key of (window.B36?.sound?['balloonPickup']:[...guardStepKeys,'balloonPickup']))void sfxLoad(key);
function prepareTempleUmbrella(){
  const loader=AdventureAssetLoader;
  return Promise.all(c2UmbArtEntries().map(async entry=>{
    const key=entry.label.slice('umbrella:'.length);
    if(c2UmbArtReady(key))return;
    // Direct 3-5 entry can restore the profile after the normal preload has run.
    // Prefer the shared first-continent assets beside this fixed-SHA page.
    const pinned=path=>new URL('../'+path,location.href).href;
    const candidates=loader.candidates(entry.path,[],pinned,GAME_VERSION);
    try{
      const {value}=await loader.load(candidates,{priority:loader.Priority.SCENE},blob=>loader.imageFromBlob(blob));
      entry.apply(value);
    }catch{
      const record=getAssetRecord(entry);
      if(record.status==='failed')resetFailedAsset(record);
      await loadImageRecord(record);
    }
  }));
}
let surfacePreparation;
function prepareSurfaceArt(){
  surfacePreparation??=Promise.all(Object.entries({...surface.readiness,...encounterArt}).map(([key,file])=>
    img[key]?.naturalWidth?img[key]:loadTempleArt(key,file,AdventureAssetLoader.Priority.BACKGROUND)));
  return surfacePreparation;
}
const surfaceHammerIcon=new Image();
surfaceHammerIcon.src=controls.iconSource('basicHammer');
img.surfaceHammerIcon=surfaceHammerIcon;
const g=ctx,$=id=>document.getElementById('c35-'+id);let keys={},pressed={},t=0,scene='hall',cam=0,camY=0,mode='title';let p,dog,balloons,gas,seen,done,checkpoint,flash,particles,toast,toastEnd,trapTime,fireHit,merchantVisited,exitReady,wear,score;const W=960,H=540, floor=470;
// Keep a full-width walking trap and a generous jump window within the normal jump arc.
const {left:HALL_TRAP,right:HALL_EXIT}=surface.well;
const HALL_RETURN=1445, HALL_END=surface.end;
const ORIGINAL_WELL_OPENING=170;
const WELL_MOUTH=(HALL_TRAP+HALL_EXIT)/2;
const HALL_SHAFT={x:surface.goal-210,left:surface.goal-268,right:surface.goal-152};
// Split only the final ground ledge; the other platforms and art anchors remain locked.
const hallPlatforms=[{x:0,y:floor,w:HALL_TRAP},{x:HALL_EXIT,y:floor,w:surface.lift.x-HALL_EXIT},
  ...surface.ledges.flatMap(deck=>deck.y===floor&&deck.x<HALL_SHAFT.left&&deck.x+deck.w>HALL_SHAFT.right?
    [{...deck,w:HALL_SHAFT.left-deck.x},{...deck,x:HALL_SHAFT.right,w:deck.x+deck.w-HALL_SHAFT.right}]:[deck]),...surface.decks];
const START=1050, SHOP=1880, WELL_HAY_TOP=floor-25;
// The old well stays at 980 px. The approved final shaft is independent.
const WELL_DEPTH=980;
const EXIT_SHAFT={left:5000,right:5410,ledgeY:floor-1360,goalX:5290,
  top:floor-1360-240,returnX:surface.goal-210};
const shaftCamX=(EXIT_SHAFT.left+EXIT_SHAFT.right-W)/2;
const inFinalShaft=()=>scene==='under'&&p.x>=EXIT_SHAFT.left;
const shaftCameraY=()=>inFinalShaft()?Math.max(EXIT_SHAFT.top,Math.min(0,p.y-300)):0;
const templeCameraX=()=>scene==='hall'?Math.max(0,Math.min(HALL_END-W,p.x-380)):
  inFinalShaft()?shaftCamX:Math.max(0,Math.min(4440,p.x-380));
let flightOrigin=null,flightElapsed=0;
const WELL_EXIT_Y=WELL_HAY_TOP-WELL_DEPTH;
const shrineSites=encounters.shrines;
// A46 runtime atlas measurements, in source pixels. All six crawl cells
// have their last visible foot edge at y=350.
const scarabCrowdArt={sourceWidth:576,left:2,right:553,sole:112,width:114};
const scarabShellArt={left:3,right:552,top:1,sole:112};
function scarabVisibleCenter(swarm){
  const {sourceWidth,width}=scarabCrowdArt;
  const recoil=swarm._c2FxT>0?swarm.face*C2_BLOCK_FX.enemyPx*Math.abs(c2BlockFxWave(swarm._c2FxT)):0;
  return swarm.x+recoil+swarm.face*((scarabShellArt.left+scarabShellArt.right)/2-sourceWidth/2)*width/sourceWidth;
}
const scarabCrawlSole=350;
const scarabHitHeight=22;
const shrineTalk={
  pompom:['蓬蓬神像','哇!!這個神獸蓬蓬給人好安心的感覺哦!'],
  eric:['Eric 神像','哇!!這個神獸Eric感覺衝勁十足耶!!']
};
let hallShrineFeedback;
const exitSummary=document.createElement('h2');
exitSummary.className='c35-exit-summary';
exitSummary.textContent='已抵達出口天井 · 後續通往 3-6';
// M04 P5: retain the 17 deck heights and alternate sides, but leave an
// 84px continuous central opening (5160..5244) for the 60px-wide player.
const exitPlatforms=[394,314,230,154,70,-10,-90,-166,-250,-330,-414,-490,-570,-654,-730,-810,-890]
  .map((y,i)=>({x:i%2?5064:5244,y,w:i%2?96:102}));
const SHAFT_DROP_CENTER=5202;
const shaftFireSites=[{id:'A',x:5070,y:195,side:1,offset:0},
  {id:'B',x:5340,y:-205,side:-1,offset:104},{id:'C',x:5070,y:-605,side:1,offset:208}];
const SHAFT_FIRE={cycle:312,warning:90,burning:90,length:89};
const SHAFT_FIRE_FX=[['start',4,65],['loop',12,70],['end',5,80]];
function shaftFireFrame(phase){
  let ms=(phase-SHAFT_FIRE.warning)*1000/60;
  if(ms<0)return null;
  for(const [part,count,duration] of SHAFT_FIRE_FX){
    if(ms<count*duration){
      const index=Math.floor(ms/duration)+1;
      return {key:'a58FX-'+part+'-'+String(index).padStart(2,'0'),visible:part!=='end'||index!==5};
    }
    ms-=count*duration;
  }
  return null;
}
// A58 manifest: preserve uniform scale and align mount (22,285) to the stone face.
const A58={scale:89/(663-20),mount:[22,285],flame:[420,130],spark:[420,168],smoke:[420,163],alpha:[20,25,663,288]};
let shaftFireClock=0,shaftFireAudioBurst=null;
const shaftFireHits=new Map();
function shaftFireState(site,clock=shaftFireClock){
  const tick=clock+site.offset, phase=tick%SHAFT_FIRE.cycle;
  return {cycle:Math.floor(tick/SHAFT_FIRE.cycle),phase,
    state:phase<SHAFT_FIRE.warning?'warning':phase<SHAFT_FIRE.warning+SHAFT_FIRE.burning?'burning':'cooldown'};
}
// Use the approved maximum range and the exact current frame's visible alpha.
const shaftFireMasks=new Map();
function shaftFireMask(frame){
  if(!frame?.visible)return null;
  const art=img[frame.key];
  if(!assetReady(art))return null;
  if(shaftFireMasks.has(frame.key))return shaftFireMasks.get(frame.key);
  try{
    const canvas=document.createElement('canvas');canvas.width=art.naturalWidth;canvas.height=art.naturalHeight;
    const painter=canvas.getContext('2d',{willReadFrequently:true});painter.drawImage(art,0,0);
    const mask={width:canvas.width,height:canvas.height,data:painter.getImageData(0,0,canvas.width,canvas.height).data};
    shaftFireMasks.set(frame.key,mask);return mask;
  }catch(error){return null;}
}
function shaftFireVisibleContact(site,phase,left,right,top,bottom){
  const mask=shaftFireMask(shaftFireFrame(phase));
  if(!mask)return null;
  const overlap=shaftFireContact(shaftFireBounds(site),left,right,top,bottom);
  if(!overlap)return null;
  const k=A58.scale,wall=site.x-site.side*7,originX=wall+site.side*(A58.flame[0]-A58.mount[0])*k,
    originY=site.y+(A58.flame[1]-A58.mount[1])*k;
  const a=(left-originX)*site.side/k,b=(right-originX)*site.side/k;
  const x0=Math.max(A58.alpha[0],Math.ceil(Math.min(a,b))),x1=Math.min(A58.alpha[2],mask.width,Math.floor(Math.max(a,b)));
  const y0=Math.max(A58.alpha[1],Math.ceil((top-originY)/k)),y1=Math.min(A58.alpha[3],mask.height,Math.floor((bottom-originY)/k));
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    if(mask.data[(y*mask.width+x)*4+3]>=40)return {x:originX+site.side*x*k,y:originY+y*k};
  }
  return null;
}
function shaftFireBounds(site){
  const k=A58.scale,wall=site.x-site.side*7,[x0,y0,x1,y1]=A58.alpha;
  const a=wall+site.side*(A58.flame[0]+x0-A58.mount[0])*k;
  const b=wall+site.side*(A58.flame[0]+x1-A58.mount[0])*k;
  return {left:Math.min(a,b),right:Math.max(a,b),top:site.y+(A58.flame[1]+y0-A58.mount[1])*k,
    bottom:site.y+(A58.flame[1]+y1-A58.mount[1])*k};
}
function shaftFireContact(bounds,left,right,top,bottom){
  const l=Math.max(bounds.left,left),r=Math.min(bounds.right,right),t=Math.max(bounds.top,top),b=Math.min(bounds.bottom,bottom);
  return l<r&&t<b?{x:(l+r)/2,y:(t+b)/2}:null;
}
// A57 V2.1 climber and P6 ladder are independent approved source layers.
const SHAFT_LADDER={x:5275,bottom:-730,top:-890,halfWidth:30,speed:2.8};
// ART-A57 V2.1 manifest: 320×410, 8 frames, 140ms, head height 150.
const A57={width:320,height:410,columns:4,frameMs:140,rootX:160,headHeight:150,dogSize:[97,125],dogAnchor:[48,45],
  backAnchors:[[157,211],[161,212],[167,212],[175,212],[183,212],[183,212],[183,212],[176,212]],
  soles:[384,383,372,372,386,388,388,388]};
function shaftClimbArtFrame(ticks){
  const frame=Math.floor(ticks*1000/60/A57.frameMs)%A57.backAnchors.length;
  const [x,y]=A57.backAnchors[frame];
  return {frame,sx:frame%A57.columns*A57.width,sy:Math.floor(frame/A57.columns)*A57.height,
    sole:A57.soles[frame],dogX:x-A57.dogAnchor[0],dogY:y-A57.dogAnchor[1]};
}
const shaftPunchSites=[{id:'P1',x:5340,y:32,side:-1},{id:'P2',x:5070,y:-370,side:1}];
const SHAFT_PUNCH={warning:30,extend:8,hold:10,retract:12,cooldown:100,reach:132};
// A59 parts share the manifest assembly canvas. Scale base & glove uniformly;
// only the spring length changes. Full extension preserves prior 132px reach.
const A59={scale:(132+7)/(1146-21),mount:[21,170],base:[0,15],springX:310,gloveGrip:25,gloveY:43,
  stored:70,warning:135,max:570,gloveAlpha:[18,21,291,234]};
let shaftClimb=false,shaftClimbFrame=0,shaftClimbDogFollowing=false,shaftFallOrigin=null,shaftHurtFrames=0,shaftKnockFrames=0,shaftKnockDir=0,shaftExitTravel=0,hallExitTravel=0;
const shaftPunchRuns=new Map();
function shaftPunchState(age){
  const {warning,extend,hold,retract,cooldown,reach}=SHAFT_PUNCH;
  if(age<0)return {state:'idle',distance:0};
  if(age<warning)return {state:'warning',distance:0};
  age-=warning;
  if(age<extend)return {state:'extend',distance:reach*(age+1)/extend};
  age-=extend;
  if(age<hold)return {state:'hold',distance:reach};
  age-=hold;
  if(age<retract)return {state:'retract',distance:reach*(1-(age+1)/retract)};
  return {state:age<retract+cooldown?'cooldown':'idle',distance:0};
}
function shaftPunchPose(distance,warning=false){
  const length=warning?A59.warning:A59.stored+(A59.max-A59.stored)*Math.max(0,Math.min(1,distance/SHAFT_PUNCH.reach));
  return {length,gloveX:A59.springX+length-A59.gloveGrip};
}
function shaftPunchContactBounds(site,distance,previous,previousWarning=false){
  const current=shaftPunchPose(distance),prior=shaftPunchPose(previous,previousWarning),k=A59.scale;
  const wall=site.x-site.side*7,[x0,y0,x1,y1]=A59.gloveAlpha;
  const a=wall+site.side*(Math.min(current.gloveX,prior.gloveX)+x0-A59.mount[0])*k;
  const b=wall+site.side*(Math.max(current.gloveX,prior.gloveX)+x1-A59.mount[0])*k;
  return {left:Math.min(a,b),right:Math.max(a,b),top:site.y+(A59.gloveY+y0-A59.mount[1])*k,bottom:site.y+(A59.gloveY+y1-A59.mount[1])*k};
}
function shaftPunchBounds(site,distance){return shaftPunchContactBounds(site,distance,0);}
// Only a substantial direct drop to the bottom hay triggers the non-HP Hurt.
const SHAFT_HAY_DROP=150;
function shaftFallHurt(origin,landing){return Number.isFinite(origin)&&landing===floor&&landing-origin>=SHAFT_HAY_DROP;}
function shaftLadderNear(x,y){return Math.abs(x-SHAFT_LADDER.x)<=SHAFT_LADDER.halfWidth&&y>=SHAFT_LADDER.top-9&&y<=SHAFT_LADDER.bottom+9;}
function shaftLadderStep(y,direction){return Math.max(SHAFT_LADDER.top,Math.min(SHAFT_LADDER.bottom,y+direction*SHAFT_LADDER.speed));}
function shaftNoDamageHurt(message,playSound=true){
  shaftHurtFrames=30;if(playSound)sound('player_hurt');if(message)notify(message);
}
function stopShaftClimb(){
  if(!shaftClimb)return;
  shaftClimb=false;shaftClimbDogFollowing=false;
  dog.x=p.x-p.face*46;dog.y=p.y;shaftFallOrigin=p.y;
}
function updateShaftClimb(){
  const direction=Number(Boolean(keys.ArrowDown||keys.KeyS))-Number(Boolean(keys.ArrowUp||keys.KeyW));
  if(shaftClimb&&(horizontalInput()||pressed.Space||shaftKnockFrames)){stopShaftClimb();return false;}
  if(!shaftClimb){
    if(!direction||!shaftLadderNear(p.x,p.y)||shaftKnockFrames||attached)return false;
    releaseAction();releaseFlight();shaftClimb=true;shaftClimbFrame=0;shaftClimbDogFollowing=Boolean(bringBalloonDog);
  }
  p.x=SHAFT_LADDER.x;p.vx=p.vy=0;p.run=false;p.ground=false;
  if(direction){p.y=shaftLadderStep(p.y,direction);shaftClimbFrame++;}
  if((direction<0&&p.y===SHAFT_LADDER.top)||(direction>0&&p.y===SHAFT_LADDER.bottom)){
    stopShaftClimb();p.x=SHAFT_LADDER.x+5;p.ground=true;shaftFallOrigin=p.y;sound('player_land');
    if(direction<0)notify('已爬到地面出口，向右前進！');
  }
  return true;
}
function stepShaftPunches(oldX,oldY){
  for(const site of shaftPunchSites){
    let run=shaftPunchRuns.get(site.id),phase=shaftPunchState(run?shaftFireClock-run.started:-1);
    if(phase.state==='idle'&&Math.abs(p.x-site.x)<155&&Math.abs(p.y-player.h/2-site.y)<55){
      run={started:shaftFireClock,hit:false,ejected:false};shaftPunchRuns.set(site.id,run);phase=shaftPunchState(0);
    }
    if(run&&!run.ejected&&phase.state==='extend'){run.ejected=true;sfxPlay('hammerSwing');}
    if(!run||run.hit||!['extend','hold'].includes(phase.state))continue;
    const previous=shaftPunchState(shaftFireClock-run.started-1);
    const contact=shaftFireContact(shaftPunchContactBounds(site,phase.distance,previous.distance,previous.state==='warning'),Math.min(oldX,p.x)-player.w/2,Math.max(oldX,p.x)+player.w/2,Math.min(oldY,p.y)-player.h,Math.max(oldY,p.y));
    if(!contact)continue;
    run.hit=true;sfxPlay('hammerHit');stopShaftClimb();if(inflating)cancelInflation();releaseFlight();releaseAction();
    shaftKnockFrames=24;shaftKnockDir=site.side;shaftNoDamageHurt('被彈簧拳套擊退！不扣生命');
  }
}
const shaftRewards=[1,4,7,12,9,15].map(n=>{
  const deck=exitPlatforms[n-1],bag=n===9||n===15;
  return {x:deck.x+deck.w/2,y:deck.y-48,type:'coin',value:bag?10:1,coinBag:bag,saveX:'shaft-'+n,
    diceId:bag?'3-5:shaft-bag-'+n:undefined};
});
// Extra coins/ordinary round balloons use stable identifiers in the existing temple save.
const hallExtraCoins=[420,970,2350,3010,4520,6010,7330].map((x,i)=>({x,y:420,type:'coin',saveX:'p2-hall-coin-'+i}));
const dungeonExtraCoins=[330,810,1540,2080,3820,4785].map((x,i)=>({x,y:420,type:'coin',saveX:'p2-under-coin-'+i}));
const templeRoundPickups=[
  ...[540,2280,3030,4480,6120,7380].map((x,i)=>({id:'hall-'+i,scene:'hall',x,y:420,count:1})),
  ...[230,840,1500,2060,3800,4800].map((x,i)=>({id:'under-'+i,scene:'under',x,y:420,count:1})),
  ...[6,11].map(n=>{const d=exitPlatforms[n-1];return {id:'shaft-'+n,scene:'under',x:d.x+d.w/2,y:d.y-48,count:4,gas:'He'};})
];
const FIRE_START=2840, FIRE_END=3550, FIRE_RETRY=2750;
const WALLS=[{x:2250,height:135},{x:2445,height:170},{x:2640,height:219}];
const WALL_WIDTH=92;
const FIRE_PITS=[{left:2840,right:3000,save:2810},{left:3120,right:3370,save:3070}];
const FIRE_PIT_CONTACT_Y=491;
const FIRE_PIT_MARGIN=8;
const GROUND_FIRE={width:724,height:362,columns:3,anchorY:311,bodyWidth:620,scaleY:.20};
const FIRE_TORCH={x:3240,y:218,phase:0};
const TORCH_SUPPORT_WIDTH=63;
const TORCH_DRAW_HEIGHT=62;
const TORCH_MOUNT_OFFSET=60;
// Official 288×218 torch: mounting plate occupies the first ~80 source pixels.
const TORCH_MOUNT_OVERLAP=24;
const TORCH_FLAME={
  cell:512, columns:3, fps:9, scale:69/512, anchorX:256, anchorY:442, bowlOffset:13,
  // Opaque flame body in each source cell. The separately drawn glow is outside these bounds.
  frames:[[144,96,390,441],[131,102,374,442],[119,40,386,442],
    [145,84,406,443],[138,144,375,443],[129,103,380,443]]
};
const underground=[
  {x:START-57,y:WELL_HAY_TOP,w:114,art:false},
  {x:0,y:470,w:FIRE_START},{x:3000,y:470,w:120},{x:3370,y:470,w:180},{x:3550,y:470,w:360},
  {x:3970,y:420,w:160},{x:4220,y:365,w:150},{x:4460,y:310,w:155},{x:4690,y:470,w:720},
  {x:160,y:370,w:180},{x:420,y:325,w:150},{x:690,y:380,w:160},
  ...WALLS.map(({x,height})=>({x,y:floor-height,w:WALL_WIDTH})),
  ...exitPlatforms
];
const items=[{x:90,y:floor-10,type:'He'},{x:125,y:420,type:'coin',value:24,coinBag:true},{x:485,y:275,type:'coin'},{x:740,y:330,type:'coin'},{x:610,y:420,type:'coin'},{x:280,y:420,type:'coin'},{x:1340,y:420,type:'coin'},{x:1190,y:floor-10,type:'H'},{x:1840,y:420,type:'coin'},{x:1720,y:420,type:'coin',saveX:2290},{x:3040,y:420,type:'coin'},{x:3475,y:420,type:'coin'},{x:3750,y:420,type:'coin'},{x:4050,y:370,type:'coin'},{x:4300,y:315,type:'coin'},{x:4530,y:260,type:'coin'},{x:4850,y:420,type:'coin'},...shaftRewards,...dungeonExtraCoins];
// A note is discoverable only after its catalog entry is registered.
// Both routes use one collection ID so they cannot award duplicate copies.
const templeNotePlaces=Object.freeze({
  gas:{id:'c35-gas-note',name:'氣體知識筆記',under:{x:1630,y:420},hall:surface.gasNote},
  bossWeakness:{id:'c35-boss-weakness-note',name:'Boss 弱點知識筆記',under:{x:5295,y:-608},hall:surface.bossNote}
});
const gasNotePlaces=templeNotePlaces.gas;
const gasNoteId=gasNotePlaces.id;
const WELL_BOARD_X=900;
const hallCylinder={x:surface.hydrogenSupply.x,y:surface.hydrogenSupply.y,type:'H'};
const hallHydrogen=surface.hydrogenSupply.balloons;
const hallHeartPatches=[{id:'sword',x:6070,y:435},{id:'hammer',x:6620,y:435}];
function drawTempleSupply(file,x,y,size){
  const art=ch3TreasureImage(file);
  if(!art)return;
  const scale=size/Math.max(art.naturalWidth,art.naturalHeight),w=art.naturalWidth*scale,h=art.naturalHeight*scale;
  g.drawImage(art,x-w/2,y-h/2,w,h);
}
function collectTempleRoundPickups(){
  const picked=templeState().roundPickups??={};
  for(const item of templeRoundPickups){
    if(item.scene!==scene||picked[item.id])continue;
    if(item.gas){
      const frame=groundedFloatPickupGeometry({x:item.x,deckY:item.y+48},item.gas);
      if(!frame||!rectsOverlap(p.x-player.w/2,p.y-player.h,player.w,player.h,frame.hit.x,frame.hit.y,frame.hit.w,frame.hit.h))continue;
      sizes[item.gas].push(...Array(item.count).fill(1));stock[item.gas]=sizes[item.gas].length;
    }else{
      if(Math.abs(p.x-item.x)>=32||Math.abs(p.y-30-item.y)>=46)continue;
      const room=v395Cap('roundBalloon')-(playerInventory.roundBalloon||0);
      if(room<item.count)continue;
      playerInventory.roundBalloon=(playerInventory.roundBalloon||0)+item.count;
    }
    picked[item.id]=true;sfxPlay('balloonPickup');persistTemple();
    if(item.gas)notify('氦氣球補給 +'+item.count);
  }
}
function drawTempleRoundPickups(){
  for(const item of templeRoundPickups){
    if(item.scene!==scene||templeState().roundPickups?.[item.id]||item.x<cam-50||item.x>cam+W+50||item.y<camY-50||item.y>camY+H+50)continue;
    if(item.gas){const frame=groundedFloatPickupGeometry({x:item.x,deckY:item.y+48},item.gas);
      if(frame){drawGroundedFloatPickup(frame);txt('×'+item.count,frame.x,frame.top-7,13);}}
    else if(assetReady(img.p2RoundPickup))sprite('p2RoundPickup',item.x,item.y+21,42);
  }
}
function collectHallHeartPatches(){
  const picked=(templeState().heartPatchPickups??={});
  for(const item of hallHeartPatches){
    if(picked[item.id]||!rectsOverlap(p.x-player.w/2,p.y-player.h,player.w,player.h,item.x-21,item.y-21,42,42))continue;
    if(player.hp<player.maxHp){
      const before=player.hp;player.hp=Math.min(player.maxHp,player.hp+.5);
      triggerAdventureHealFx(player.hp-before,false);notify('繃帶！恢復 '+(player.hp-before)+' HP');
    }else{
      ensureInventoryItems();
      if((playerInventory.items.bandage||0)>=v395Cap('bandage'))continue;
      playerInventory.items.bandage=(playerInventory.items.bandage||0)+1;
      sfxPlay('balloonPickup');notify('繃帶已收進背包');
    }
    picked[item.id]=true;
    persistTemple();
  }
}
for(const item of [hallCylinder,...items.filter(item=>item.type!=='coin')]){
  item.name=item.type==='H'?'氫氣瓶':'氦氣瓶';
  item.onDiscover=()=>cylinder(item.type);
}
let discoveries;
const flames=[[3890,245],[4170,220],[4405,160],[4650,215],[4910,240]]
  .map(([x,y],index)=>({x,y,phase:index+1}));
let stock,unlocked,inflating,inflateGas,attached,landed,burst,burstX,burstY,burstType,hitTimer,roomRoof,landingDialog,flights;
function ceiling(x){return x>=FIRE_START&&x<FIRE_END?130:x>=3910&&x<4690?125:155}
const GAS_NAMES={H:'H₂ 氫氣',He:'He 氦氣',U:'攤販空飄氣球'};
const HELIUM_PREPARATION=flight.count('He',flight.well)+WELL_HEAT.length;
const ESTIMATED_PACK=10;
const {goodMin:GOOD_MIN,goodMax:GOOD_MAX,standard:FULL_CHARGE,burst:BURST_CHARGE}=flight.inflation;
const TANK_MAX=FULL_CHARGE*24;
const METER_MAX=BURST_CHARGE+(BURST_CHARGE-GOOD_MAX);
const meter=$('chargeMeter'), track=meter.querySelector('.chargeTrack'), marker=meter.querySelector('.chargeMark');
track.style.setProperty('--green-start',(GOOD_MIN/METER_MAX*100)+'%');
track.style.setProperty('--green-end',(GOOD_MAX/METER_MAX*100)+'%');
track.style.setProperty('--burst-start',(BURST_CHARGE/METER_MAX*100)+'%');
track.style.setProperty('--standard',(FULL_CHARGE/METER_MAX*100)+'%');
for(const [band,mid] of [['small',GOOD_MIN/2],['good',(GOOD_MIN+GOOD_MAX)/2],['over',(GOOD_MAX+BURST_CHARGE)/2],['burst',(BURST_CHARGE+METER_MAX)/2]]){
  meter.querySelector('[data-band="'+band+'"]').style.bottom=(mid/METER_MAX*100)+'%';
}
let chargeTicks, standardHold, fireCheckpoint;
let tankGas, sizes, charge, flightGas, airLeft, wellFlying, wellHeatSeen, returned;
let vendorIncident=false;
function vendorDisguised(accidents){return Boolean(accidents?.U);}
function restoreWellProgress(saved){
  // Explicit modern state (including false) is authoritative. Never rewrite
  // an opened well or infer a fall from a new save that intentionally skipped it.
  if(typeof saved.wellOpened==='boolean')return false;
  // Only historical underground coin IDs count. The same stage ledger now
  // includes named hall coins, so a nonempty ledger alone proves nothing.
  const legacyUndergroundIds=new Set(['125','280','485','610','740','1340','1720','1840','2290','3040','3475','3750','4050','4300','4530','4850']);
  const undergroundCoin=id=>legacyUndergroundIds.has(id)||/^p2-under-coin-[0-5]$/.test(id)||/^shaft-(1|4|7|9|12|15)$/.test(id);
  const explored=saved.vendorMet||saved.unlocked?.He||saved.tankGas?.He>0||
    [saved.pendingStageCoins,saved.spentStageCoins].some(ledger=>Object.keys(ledger??{}).some(undergroundCoin));
  if(!explored)return false;
  saved.wellOpened=true;
  saved.wellOpenedBy='legacy-underground';
  saved.firstLandingSeen=true;
  return true;
}
function openWellFor(reason){
  const saved=templeState();
  saved.wellOpened=true;
  saved.wellOpenedBy??=reason;
  encounters.setWestSwarmTerrain(dungeonEncounter.swarms[0],true);
}
function pendingCoins(){
  let total=0;
  for(const value of collectedCoins.values())total+=value;
  return total;
}
function availableCoins(){return (Number(playerInventory.coins)||0)+pendingCoins();}
function availableRounds(){return (Number(playerInventory.roundBalloon)||0)+freeRounds;}
function stageResourceView(){
  const picked=templeState().roundPickups||{};
  return {coins:score,b260:0,round:templeRoundPickups.reduce((sum,item)=>sum+(!item.gas&&picked[item.id]?item.count:0),0)};
}
function resourceView(){
  const pending=pendingCoins();
  return {coins:(Number(playerInventory.coins)||0)+pending,round:availableRounds(),
    b260:playerInventory.balloon260,pendingCoins:pending,freeRounds};
}
function persistTemple(){
  Object.assign(templeState(),{unlocked:{...unlocked},tankGas:{...tankGas},freeRounds,
    pendingStageCoins:Object.fromEntries([...collectedCoins].map(([item,value])=>[item.saveX??item.x,value])),
    sizes:Object.fromEntries(Object.entries(sizes).map(([key,value])=>[key,[...value]]))});
  saveInventory();
}
function saveSpentRound(){
  if(freeRounds>0)freeRounds--;
  else if(playerInventory.roundBalloon>0)playerInventory.roundBalloon--;
  persistTemple();
}
function beginInflate(){
  const selected=currentGear();
  gas=selected[4]||'';
  if(!selected[0].startsWith('tank')||!unlocked[gas]){notify('請先選擇氣瓶');return}
  if(!p.ground){notify('請站在地面充氣');return}
  if(!chargePractice&&!availableRounds()){notify('圓氣球用完了，可向攤販補給');return}
  if(tankGas[gas]<=0){notify('氣瓶沒氣了，可向攤販補充');return}
  if(!chargePractice)saveSpentRound();
  inflateGas=gas;
  charge=0;
  chargeTicks=0;
  standardHold=0;
  inflating=true;
  if(chargePractice)practiceStart=performance.now();
  sfxLoop(inflationSound,true);
}
function finishInflate(outOfGas=false){
  if(!inflating)return;
  inflating=false;
  sfxLoop(inflationSound,false);
  if(!chargePractice)persistTemple();
  if(chargePractice&&(charge<GOOD_MIN||charge>GOOD_MAX)){
    if(charge>=BURST_CHARGE)inflatePop();
    notify(charge<GOOD_MIN?'太小了！再按久一點。':'太大了！下次早一點放開。');
    toastEnd=t+95;charge=0;return;
  }
  if(chargePractice){
    chargePractice=false;
    tutorialTank=null;
    const saved=templeState();
    delete saved.tutorialTank;
    saved.inflationTutorialComplete=true;
    finishedBalloon={...inflateOutlet(),type:inflateGas,age:0,size:charge/FULL_CHARGE};
    saved.pendingBalloon={type:inflateGas,size:finishedBalloon.size};
    collectInflatedBalloon();
    c2EventMark(inflationTutorialEvent);
    sound('golden_pipe_ring_get');
    notify('練習成功！'+(inflateGas==='H'?'氫':'氦')+'氣球已放進背包，沒有扣材料喔！');return;
  }
  if(charge>=BURST_CHARGE){inflatePop();notify('氣球爆掉了，已用的氣無法回收');return}
  if(charge<GOOD_MIN){notify(outOfGas?'氣瓶已空，這顆氣球太小，無法浮空':'氣球太小，無法浮空');return}
  const size=charge/FULL_CHARGE;
  finishedBalloon={...inflateOutlet(),type:inflateGas,age:0,size};
  templeState().pendingBalloon={type:inflateGas,size};
  persistTemple();
}
function collectInflatedBalloon(announce=false){
  const saved=templeState(),balloon=saved.pendingBalloon;
  if(!balloon)return;
  delete saved.pendingBalloon;
  sizes[balloon.type].push(balloon.size);
  stock[balloon.type]=sizes[balloon.type].length;
  persistTemple();
  if(announce){
    sound('golden_pipe_ring_get');
    notify(balloon.size>GOOD_MAX/FULL_CHARGE?'獲得一顆偏大的氣球':'大小剛好！獲得一顆氣球');
  }
}
function inflateOutlet(){
  return {x:p.x+p.face*38,y:p.y-55+undergroundTankOffset()};
}
function inflatePop(){
  const outlet=inflateOutlet();
  burstX=outlet.x;burstY=outlet.y-20;burstType='';burst=26;
  sound('pop');
}
function cancelInflation(){
  if(!inflating)return;
  inflating=false;
  sfxLoop(inflationSound,false);
  if(!chargePractice)persistTemple();
}
function updateInflate(){
  if(!keys.inflate){finishInflate();return}
  if(standardHold>0){standardHold--;return;}
  chargeTicks++;
  let amount=Math.min(.13+.006*chargeTicks,chargePractice?Infinity:tankGas[inflateGas],BURST_CHARGE-charge);
  // A short pause at the meter mark makes a standard balloon selectable on touch.
  if(charge<FULL_CHARGE&&charge+amount>=FULL_CHARGE){
    amount=FULL_CHARGE-charge;
    standardHold=9;
    charge=FULL_CHARGE;
  }else charge+=amount;
  if(!chargePractice)tankGas[inflateGas]=Math.max(0,tankGas[inflateGas]-amount);
  if(charge>=BURST_CHARGE||tankGas[inflateGas]<=1e-7)finishInflate(tankGas[inflateGas]<=1e-7);
}
function gaugeMarkup(k){
  const ratio=Math.max(0,Math.min(1,tankGas[k]/TANK_MAX));
  const estimate=Math.floor(tankGas[k]/FULL_CHARGE);
  const percent=Math.round(ratio*100);
  const angle=-120+240*ratio;
  return '<span class="gasGauge"><svg class="gasDial" viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="12" fill="#f2ead3" stroke="#72869a" stroke-width="2"/><path d="M6 18A9 9 0 1 1 22 18" fill="none" stroke="#48677e" stroke-width="2"/><path d="M6 18L5 13" stroke="#c65142" stroke-width="2"/><path d="M14 14V6" transform="rotate('+angle+' 14 14)" stroke="#253452" stroke-width="2" stroke-linecap="round"/><circle cx="14" cy="14" r="2" fill="#253452"/></svg><span>'+percent+'% · 約 '+estimate+' 顆</span></span>';
}
let gear='sword', selectedCount={}, flightCount=0, fireSeen, vendorConfronted=false, gearHold, actionKey;
const EQUIPMENT=[
  ['sword','氣球劍','basicSword','砍'],['hammer','氣球槌','basicHammer','敲'],['umbrella','氣球雨傘','balloonUmbrella','撐'],
  ['tankH','氫氣瓶','tank_H','充氣','H'],['tankHe','氦氣瓶','tank_He','充氣','He'],
  ['ballH','氫氣球 H₂','ball_H','浮','H'],['ballHe','氦氣球 He','ball_He','浮','He'],['ballU','攤販空飄氣球','ball_U','浮','U']
];
function gearList(){
  return EQUIPMENT.filter(([id,,,,k])=>{
    if(!k){
      const equipped=id==='sword'?equippedSword:id==='hammer'?equippedHammer:equippedUmbrella;
      return equipped?.id&&equipped.currentDur>0;
    }
    return id.startsWith('tank')?unlocked[k]&&tankGas[k]>0:stock[k]>0;
  });
}
function currentGear(){return gearList().find(item=>item[0]===gear)||gearList()[0]||['none','未裝備','','使用']}
function countFor(k){return Math.min(stock[k],selectedCount[k]??stock[k])}
function capacity(k,n){return flight.lift(k,sizes[k],n)}
function waitingForTank(){
 if(rpgActive?.id==='c35:hall-float'&&controls.lessonStep()?.event==='cycle')return true;
  return tutorialTank&&rpgActive?.id==='c35:inflation'&&controls.lessonStep()?.event==='cycle';
}
function gearSource(art){
  if((art.startsWith('ball_')||art.startsWith('tank_'))&&assetReady(img[art]))return img[art].src;
  return ASSETS[art]||controls.iconSource(art);
}
function selectGear(id){
  if(id==='umbrella'&&!c2EquipTool('umbrella',true))return;
  if(id!=='hammer')surfaceHammerQueued=false;
  if(id==='umbrella'){swordVisual=0;hammerVisual=0;}
  else activeSlot=id==='sword'||id==='hammer'?id:'none';
  gear=id;
  // Practice starts only after the explicit lesson button.
  gas=currentGear()[4]||'';
  if(waitingForTank())controls.lessonEvent('cycle',id);
}
function canSwitch(){return !hallPractice&&!chargePractice&&active&&gameState==='playing'&&mode==='play'&&scarabLesson!=='guide'&&player.hp>0&&!flash&&!attached&&!inflating&&!actionKey&&!shaftClimb&&!shaftExitTravel&&!hallExitTravel&&!shaftKnockFrames&&!wellTravel}
function nextGear(){
  if(!canSwitch()&&!waitingForTank())return;
  const list=gearList(), index=list.findIndex(item=>item[0]===currentGear()[0]);
  if(list.length)selectGear(list[(index+1)%list.length][0]);
}
function closeEquipment(){
  if(mode!=='equipment')return;
  $('equipment').classList.add('hidden');
  play();
}
function openEquipment(fromKeyboard=false){
  if(!canSwitch())return;
  mode='equipment';keys={};pressed={};
  const cards=$('cards');cards.replaceChildren();
  const gearCards=gearList();
  controls.layoutCards(cards,gearCards.length);
  for(const [id,name,icon,,k] of gearCards){
    const slot=EQUIPMENT.findIndex(item=>item[0]===id)+1;
    const card=controls.buildCard({id,label:name,src:gearSource(icon),slot,selected:currentGear()[0]===id,
      onPick:()=>{selectGear(id);closeEquipment()}});
    if(id.startsWith('ball')){
      const count=document.createElement('div');count.className='count';
      const output=document.createElement('output');
      const sync=()=>{output.textContent=countFor(k)+' / '+stock[k];output.setAttribute('aria-label','使用 '+countFor(k)+' 顆，持有 '+stock[k]+' 顆')};
      for(const delta of [-1,1]){
        const button=document.createElement('button');button.textContent=delta<0?'−':'+';
        button.setAttribute('aria-label',(delta<0?'減少':'增加')+name+'使用量');
        button.onclick=()=>{selectedCount[k]=Math.max(1,Math.min(stock[k],countFor(k)+delta));sync()};
        if(delta<0)count.append(button,output);else count.append(button);
      }
      sync();card.append(count);
    }else if(id.startsWith('tank')){
      const info=document.createElement('small');info.className='count';info.style.display='block';
      info.innerHTML=gaugeMarkup(k);card.append(info);
    }
    cards.append(card);
  }
  $('equipment').classList.toggle('c35-equipment-touch',isTouchPlayDevice()||lastInputTouch);
  $('equipment').classList.remove('hidden');
  if(fromKeyboard)(cards.querySelector('.adv-gear-card.active .adv-gear-pick')||cards.querySelector('.adv-gear-pick'))?.focus();
}
function pressEquip(fromKeyboard=false){
  if(waitingForTank()){gearHold=setTimeout(()=>{gearHold=null},420);return}
  if(!canSwitch()||gearHold)return;
  gearHold=setTimeout(()=>{gearHold=null;openEquipment(fromKeyboard===true)},420);
}
function releaseEquip(tap){
  if(!gearHold)return;
  clearTimeout(gearHold);gearHold=null;
  if(tap)nextGear();
}
function needsResupply(){
  return scene==='under'&&p.ground&&p.x>=WALLS[0].x&&
    needsPracticeSupplies();
}
function drawTempleHint(message){
  // Use the same hint renderer and mobile button style as the first continent.
  const prior=activeHint;
  activeHint={msg:message,duration:100,framesLeft:85};
  g.save();
  try{drawHintBox();}finally{g.restore();activeHint=prior;}
}
function nearGroundObject(x,distance=66){return Math.abs(p.x-x)<distance&&p.y>375;}
function contextualInteract(){
  return nearShrine()||nearWeakGuard()||(scene==='under'&&landed&&
    ((Math.abs(p.x-SHOP)<110&&p.y>350)||nearGroundObject(WELL_BOARD_X)||needsResupply()));
}
function nearShrine(){
  if(scene!=='hall')return null;
  return shrineSites.find(site=>encounters.near(p,site.x,floor,74));
}
function useShrine(site){
  const save=templeState();
  const first=encounters.visitShrine(save.surfaceShrines??={},site.id);
  hallShrineFeedback={site,at:t};
  const rescued=encounters.cure(dungeonEncounter);
  if(rescued){
    delete save.parasite;
    clearParasitePresentation();
    rescueEffect={id:site.id,frames:72};
    sfxPlay('heal');
  }
  if(first||rescued)persistTemple();
  if(first)dialog('小V',[rpgLine('surprised',shrineTalk[site.id][1])],[],'shrine-'+site.id);
}
function nearWeakGuard(){
  if(scene!=='hall')return;
  return dungeonEncounter.guards.find(guard=>guard.phase==='stuck'&&!guard.defeated&&!guard.gas&&encounters.near(p,guard.x,guard.y,77));
}
function installGuardBalloon(guard){
  const [slot,,,,type]=currentGear();
  if(!slot.startsWith('ball')||!stock[type]||!encounters.attach(guard,p,type)){
    notify('選擇一顆空飄氣球，再靠近安裝');
    return;
  }
  sizes[type].shift();
  stock[type]=sizes[type].length;
  saveGuardState(guard);
  sfxPlay('balloonPickup',{vol:.8});
  notify('已裝上氣球，快離開守衛和火源');
}
function saveGuardState(guard){
  (templeState().guards??={})[guard.id]={gas:guard.gas,defeated:guard.defeated,
    ...(guard.defeated?{x:guard.x,blastInjury:guard.blastInjury===true}:{})};
  persistTemple();
}
function encounterHurt(lethal=false,damage=1){
  sfxOnPlayerHurt();
  flash=35;
  {const beforeHit=player.hp;player.hp=lethal?0:Math.max(0,player.hp-damage); window.B36?.island?.templeDamage(beforeHit,player.hp);}
  saveQaHp();
  if(player.hp>0)return false;
  stopGuardFootsteps();
  encounters.cure(dungeonEncounter);
  clearParasitePresentation();
  delete templeState().parasite;
  persistTemple();
  releaseAction();releaseEquip(false);releaseFlight();
  mode='failed';gameState='failed';
  updateFailedPanelInfo();
  updatePrepReturnButtons();
  if(typeof window.hidePauseBtn==='function')window.hidePauseBtn();
  showFailedOverlay();
  return true;
}
// Keep the western tutorial's cue independent of the hero's facing.
// Reversing mid-jump is intentional: the two steps lead to the press.
const pressSwitch=surface.controls.find(c=>c.id==='press');
const pressDeck=surface.decks.find(d=>d.y===pressSwitch.y&&d.x<=pressSwitch.x&&pressSwitch.x<d.x+d.w);
const approachStep=surface.decks.find(d=>d.x<pressDeck.x&&d.x+d.w>=pressDeck.x-9);
function westLesson(){return (lessonSwarmId??'west')==='west'}
function overPressRoute(){
  if(!westLesson())return false;
  const jump=pressed.Space||pressed.ArrowUp||!p.ground;
  const left=jump?surface.well.right:approachStep.x-9;
  return p.x>left&&p.x<surface.crusher.right+9&&(jump||p.y<=approachStep.y+.5);
}
function onPressLevel(){
  if(!p.ground)return false;
  const moving=surface.crusherDeck(surfaceState);
  return surfaceState.standingOn==='press'||[pressDeck,moving].some(d=>
    p.x>d.x-9&&p.x<d.x+d.w+9&&Math.abs(p.y-d.y)<.5&&d.y<=approachStep.y);
}
function observePressEscape(swarm){
  swarm.face=-1;swarm.patrolOnly=true;
  finishScarabEscape();
  p.vx=0;p.run=false;
  dialog('小V',[rpgLine('surprised','呼……好險喔！不知道聖甲蟲還會不會回來……')],[],'scarab-press-safe');
}
function beginScarabLesson(swarm=dungeonEncounter.swarms[0]){
 if(swarm.id==='west'&&attached&&keys.float&&airLeft>0){
   lessonSwarmId=swarm.id;scarabLesson='chase';templeState().scarabEncounterSeen=true;
   notify(isTouchPlayDevice()||lastInputTouch?'按住「浮」，讓聖甲蟲從腳下衝過去！':'按住 Z，讓聖甲蟲從腳下衝過去！');return;
 }
  p.vx=0;p.run=false;
  lessonSwarmId=swarm.id;
  scarabLesson='intro';
  const guide=()=>{
    play();
    p.face=westLesson()?-1:1;
    scarabLesson='guide';
    lastMobile.left=!!mobileBtn.left;lastMobile.right=!!mobileBtn.right;
  };
  const save=templeState();
  if(save.scarabEncounterSeen){guide();return;}
  dialog('小V',[rpgLine('panic','哇!! 那什麼啊?! 感覺好{r:可怕}!! {g:快跑}!!')],[],'scarab-intro',()=>{
    save.scarabEncounterSeen=true;persistTemple();guide();
  });
}
function finishScarabEscape(){
  const swarm=dungeonEncounter.swarms.find(s=>s.id===lessonSwarmId);
  if(swarm){swarm.boundaryHold=0;swarm.following=false;}
  scarabLesson=null;lessonSwarmId=null;scarabWellBlocked=null;
  clearScarabWarningControls();
  templeState().scarabEscapeComplete=true;
  persistTemple();play();
}
function observeScarabShrine(){
  const save=templeState();
  const completing=scarabLesson==='chase';
  if(save.scarabShrineSeen){
    if(completing)finishScarabEscape();
    return false;
  }
  if(completing)scarabLesson='sanctuary';
  dialog('小V',[
    rpgLine('surprised','咦?! 牠們不敢過來了耶!'),
    rpgLine('happy','原來牠們會害怕{g:神獸}!!')
  ],[],'scarab-sanctuary',()=>{
    save.scarabShrineSeen=true;
    if(completing)finishScarabEscape();else{persistTemple();play();}
  });
  return true;
}
function observeScarabWell(){
  const save=templeState();
  if(save.scarabWellSeen){finishScarabEscape();return false;}
  scarabLesson='well-safe';
  dialog('小V',[rpgLine('happy','咦～牠們{g:過不來了}！')],[],'scarab-well-safe',()=>{
    save.scarabWellSeen=true;finishScarabEscape();
  });
  return true;
}
function beginScarabWarning(){
  if(westLesson())p.face=-1;
  p.vx=0;p.run=false;
  scarabWarningTouch=isTouchPlayDevice()||lastInputTouch;
  dialog('小V',[{...rpgLine('panic','快被聖甲蟲追到了！　'+(scarabWarningTouch?'點一下對話，再按住 '+(westLesson()?'← 往左逃！':'→ 往右逃！'):(westLesson()?'{g:按住 ← 或 A 往左逃！}':'{g:按住 → 或 D 往右逃！}'))),instant:true}],[],'scarab-warning',()=>{
    clearScarabWarningControls();
    play();
    scarabLesson='guide';
    // A finger already resting on the D-pad must release and press again.
    lastMobile.left=!!mobileBtn.left;lastMobile.right=!!mobileBtn.right;
  });
  if(rpgActive?.id==='c35:scarab-warning'&&!scarabWarningTouch){
    document.querySelector('#rpg-overlay .rpg-next').style.display='none';
  }
}
function clearScarabWarningControls(){
  if(scarabWarningTouch===false)document.querySelector('#rpg-overlay .rpg-next')?.style.removeProperty('display');
  scarabWarningTouch=undefined;
}
function infectFromScarab(){
  if(!encounters.infect(dungeonEncounter))return false;
  const save=templeState();
  save.parasite=dungeonEncounter.parasite;
  parasiteInspectFrames=27;parasiteFlashFrames=24;parasiteVisualAge=0;
  syncParasiteAudio(true);
  persistTemple();
  return true;
}
function showScarabInfectionDetails(){
  const save=templeState();
  if(save.scarabInfectionSeen)return false;
  save.scarabInfectionSeen=true;
  persistTemple();
  p.vx=0;p.run=false;
  dialog('小V',[
    rpgLine('panic','糟糕！{g:聖甲蟲}跑到我身上了！'),
    rpgLine('thinking',save.scarabShrineSeen?'牠們不是很怕{g:神獸}嗎？快去神獸那裡試試看！':
      '神殿裡的{g:神獸}……說不定能幫我！')
  ],[],'scarab-infection');
  return mode!=='play';
}
function updateSurfaceSwarms(){
  for(const swarm of dungeonEncounter.swarms){
    const west=swarm.id==='west';
    if(west&&!swarm.activated){
      const {sourceWidth,left,right,width}=scarabCrowdArt;
      const scale=width/sourceWidth;
      const a=swarm.x+(left-sourceWidth/2)*scale*swarm.face;
      const b=swarm.x+(right-sourceWidth/2)*scale*swarm.face;
      const nearEdge=Math.min(a,b), farEdge=Math.max(a,b);
      const visible=Math.min(cam+W,farEdge)-Math.max(cam,nearEdge);
      if(!assetReady(img.scarabCrowd)||!assetReady(img.scarabCrawl)||p.face<=0||
        p.x>=nearEdge||visible<(farEdge-nearEdge)*.75)continue;
      swarm.activated=true;
      if(scarabLesson==='pending'){
        beginScarabLesson(swarm);
        return true;
      }
    }
    if(swarm.defeated)continue;
    if(!west&&scarabLesson==='pending'&&Math.abs(p.x-swarm.x)<230&&swarm.x+62>=cam&&swarm.x-62<=cam+W){
      beginScarabLesson(swarm);return true;
    }
    const lesson=scarabLesson==='chase'&&(lessonSwarmId??'west')===swarm.id;
    if(west)encounters.setWestSwarmTerrain(swarm,templeState().wellOpened===true);
    const cross=west?null:(from,to)=>surface.crossGate(surfaceState,from,to,swarm.y,scarabHitHeight,encounters.swarmHalfWidth);
    // Above the chase path the swarm runs under the player instead of
    // stopping at their x or turning around to track the return jump.
    const airborne=lesson&&west&&!p.ground&&p.y<swarm.y-scarabHitHeight-6&&(attached||swarm.passingBelow);
if(airborne)swarm.passingBelow=true;
else if(swarm.passingBelow)swarm.passingBelow=false;
const bypass=lesson&&west&&(airborne||overPressRoute());
    const target=airborne?{...p,x:Math.max(swarm.left,swarm.x-200),vx:0}:bypass&&p.x>approachStep.x-9&&p.y<=approachStep.y+.5?{...p,x:Math.max(swarm.left,swarm.x-200),vx:0}:p;
    const sanctuary=encounters.stepSwarm(swarm,target,lesson,cross);
    if(airborne&&swarm.x+encounters.swarmHalfWidth<p.x-player.w/2){
 swarm.patrolOnly=true;swarm.face=-1;finishScarabEscape();
 notify('呼……好險！牠們從腳下跑過去了！');return true;
}
if(bypass&&onPressLevel()&&swarm.x+encounters.swarmHalfWidth<p.x-player.w/2){
      observePressEscape(swarm);
      return true;
    }
    if(lesson&&sanctuary==='well')scarabWellBlocked={side:p.x<swarm.x?-1:1,swarm};
    if(lesson&&scarabWellBlocked&&scarabWellBlocked.swarm===swarm&&templeState().wellOpened&&p.ground&&
      (scarabWellBlocked.side<0?p.x<surface.well.left-9:p.x>surface.well.right+9)){
      if(observeScarabWell())return true;
      continue;
    }
    if((sanctuary==='pompom'||sanctuary==='eric')&&swarm.x+62>=cam&&swarm.x-62<=cam+W){
      if(observeScarabShrine())return true;
      continue;
    }
    // A player who outruns the west swarm to the east may continue exploring.
    // Do not invent a shrine discovery or trap them in a tutorial beyond its patrol.
    if(lesson&&west&&p.x>swarm.right+245&&p.ground){finishScarabEscape();continue;}
    if(lesson&&!bypass&&!attached&&(isTouchPlayDevice()||lastInputTouch)&&!encounters.protectedBy(p.x)&&!horizontalInput()&&Math.abs(swarm.x-p.x)<102){
      beginScarabWarning();
      return true;
    }
    if(lesson)continue;
    if(encounters.protectedBy(p.x)){swarm.blockTouch=false;continue;}
    const width=encounters.swarmHalfWidth*2;
    const body={x:swarm.x-width/2,y:swarm.y-scarabHitHeight,w:width,h:scarabHitHeight};
    const contact=withNativePose(()=>{
      const overlapsBody=c2BodyContact(body);
      if(umbEquipped()&&c2BlockFront(body)&&c2BlockContact(body)){
        if(player.c2Block){
          if(!swarm.blockTouch){
            const box=c2BlockBox();
            const out=box.front+box.dir*(width/2-4);
            const next=box.dir>0?Math.max(swarm.x,out):Math.min(swarm.x,out);
            encounters.repelSwarm(swarm,box.dir,cross?cross(swarm.x,next):next);
            c2BlockFxStart(swarm,box);
            sfxPlay('c2UmbrellaBlock');
            c2UmbConsume('block');
          }
          swarm.blockTouch=true;
          return false;
        }
      }else swarm.blockTouch=false;
      return overlapsBody;
    });
    if(contact)infectFromScarab();
  }
  return false;
}
const guardWeaponDialogue={
  sword:rpgLine('shocked','咦?! {g:氣球劍}對他們{r:無效}?!, 那{g:氣球槌}呢?!'),
  hammer:rpgLine('shocked','咦?! {g:氣球槌}對他們{r:無效}?!, 那{g:氣球劍}呢?!')
};
function recordGuardWeapon(weapon){
  if(dungeonEncounter.guards.some(guard=>guard.defeated))return;
  const progress=(templeState().guardExploration??={});
  if(progress.firstDefeat||progress.victory||progress.firstWeapon===weapon||progress.bothWeapons)return;
  const first=!progress.firstWeapon;
  if(first)progress.firstWeapon=weapon;
  else progress.bothWeapons=true;
  persistTemple();
  const pages=first?[guardWeaponDialogue[weapon]]:[
    rpgLine('panic','{r:武器都無效}?! 那怎麼{b:擊敗}他們?!?!!'),
    rpgLine('thinking','這裡有{g:火把}..還是..用{b:氣球引爆}?!')
  ];
  dialog('小V',pages,[],first?'guard-armor-'+weapon:'guard-armor-both',play,true);
}
function hitGuardArmor(weapon,{x,y,w,h}){
  if(scene!=='hall')return;
  for(const guard of dungeonEncounter.guards){
    if(guard.defeated||x>guard.x+37||x+w<guard.x-37||y+h<guard.y-148||y>guard.y)continue;
    guard.blockedAt=t;
    sfxPlay('bossSwordBlock',{vol:.7});
    recordGuardWeapon(weapon);
    return;
  }
}
function showGuardVictory(){
  const progress=templeState().guardExploration;
  if(!progress||player.hp<=0||mode!=='play'||gameState!=='playing'||rpgActive)return false;
  const guards=dungeonEncounter.guards;
  const playing=guards.some(({blast,debrisAt})=>
    (blast&&(t-blast.at)*1000/60<guardBlastDurationMs)||(debrisAt!==undefined&&t-debrisAt<39));
  if(playing)return false;
  const visibleRemains=guard=>guard.defeated&&guard.x>cam+28&&guard.x<cam+W-28&&
    encounters.near(p,guard.x,guard.y,180);
  if(progress.safeVictory==='pending'){
    const safeGuard=guards.find(guard=>guard.id===progress.safeGuard);
    if(safeGuard&&(safeGuard.blast||visibleRemains(safeGuard))){
      progress.safeVictory='shown';
      delete progress.safeGuard;
      persistTemple();
      dialog('小V',[rpgLine('happy','太棒了! {g:找到方法}{b:擊敗}他們了!!!')],[],'guard-victory',play,true);
      return mode!=='play';
    }
  }
  if(progress.observedBlastInjury||!assetReady(img['E-head'])||!assetReady(img['E-torso']))return false;
  const nearbyRemains=guards.some(guard=>guard.blastInjury&&guard.debrisAt===undefined&&visibleRemains(guard));
  if(!nearbyRemains)return false;
  progress.observedBlastInjury=true;
  persistTemple();
  dialog('小V',[
    rpgLine('shocked','咦?! {g:守衛}也被{r:爆炸炸壞}了!'),
    rpgLine('happy',' 所以我只要{b:小心}{r:不要被炸到}就可以了!')
  ],[],'guard-blast-remains',play,true);
  return mode!=='play';
}
// Audio follows the actual rendered gait's alternating stance transitions, not a timer.
const guardStepVoices=new Map();
function guardFootVolume(guard){
  if(!active||scene!=='hall'||wellTravel||mode!=='play'||gameState!=='playing'||
     player.hp<=0||document.hidden||screenFreezeForTest||rpgIsActive()||isDiscoveryItemModalOpen()||
     guard.defeated||guard.phase!=='idle'||!guard.moving||
     !assetReady(img[guard.id+'PatrolTorso'])||!assetReady(img.guardLegL)||!assetReady(img.guardLegR)||
     guard.x+65<cam||guard.x-65>cam+W)return 0;
  const distance=Math.abs(p.x-guard.x);
  return distance>=480?0:Math.pow(1-distance/480,.65);
}
function stopGuardFootstep(id,fade=20){
  const voice=guardStepVoices.get(id);
  if(!voice)return;
  sfxStopVoice(voice,fade);
  // A suspended audio context cannot finish a fade until it resumes.
  if(document.hidden||SFX.ctx?.state!=='running'){
    try{voice.src.stop();}catch{}
  }
  guardStepVoices.delete(id);
}
function stopGuardFootsteps(){
  for(const id of guardStepVoices.keys())stopGuardFootstep(id);
}
function syncGuardFootsteps(){
  for(const [id,voice] of guardStepVoices){
    const guard=dungeonEncounter?.guards.find(g=>g.id===id);
    if(voice.ended)guardStepVoices.delete(id);
    else if(!guard||!guardFootVolume(guard))stopGuardFootstep(id);
  }
}
function playGuardFootContacts(contacts){
  // At most one current voice per guard. If both are audible, reduce the mix
  // before triggering rather than skipping either guard's real foot contact.
  const audible=contacts.map(({guard,step})=>({guard,step,vol:guardFootVolume(guard)}))
    .filter(({vol})=>vol>0);
  const mixed=dungeonEncounter.guards.filter(guard=>guardFootVolume(guard)>0).length>1?.65:1;
  for(const {guard,step,vol} of audible){
    stopGuardFootstep(guard.id,25);
    const index=(step+(guard.id==='hammer'?1:0))%guardStepKeys.length;
    const voice=sfxPlay(guardStepKeys[index],{vol:vol*mixed});
    if(voice)guardStepVoices.set(guard.id,voice);
  }
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopGuardFootsteps();});
addEventListener('pagehide',stopGuardFootsteps);
function updateSurfaceGuards(){
  const contacts=[];
  for(const guard of dungeonEncounter.guards){
    const beforeDistance=guard.distance,beforeFace=guard.face;
    const result=encounters.stepGuard(guard,p);
    const foot=encounters.guardFootContact(beforeDistance,beforeFace,guard);
    if(foot)contacts.push({guard,step:foot.step});
    if(!guardFootVolume(guard)||guard.face!==beforeFace)stopGuardFootstep(guard.id);
    if(result==='impact'){
      const frame=guardFrame(guard);
      const offset=(guardImpactArt[guard.id].strike-frame.root)*frame.scale;
      const mark={x:guard.x+guard.face*offset,y:frame.feet,face:guard.face,scale:frame.scale};
      guard.embedded=mark;
      const cracks=guard.cracks??=[];
      if(!cracks.some(crack=>Math.abs(crack.x-mark.x)<18))cracks.push(mark);
      guard.impact={...mark,at:t};
      if(Math.abs(guard.x-p.x)<400){
        sfxPlay('bossWallImpact',{vol:guard.id==='hammer'?.7:.36});
        guardShakeUntil=t+(guard.id==='hammer'?9:5);
      }
      const heroScale=player.w*HERO_DRAW_SCALE/standingHeroArt.size;
      const heroSole=p.y+standingSoleOffset();
      const center=p.x+p.face*((standingHeroArt.left+standingHeroArt.right-standingHeroArt.size)/2*heroScale+HERO_DRAW_OFFSET_X);
      const width=(standingHeroArt.right-standingHeroArt.left)*heroScale/frame.scale;
      const height=(standingHeroArt.sole-standingHeroArt.top)*heroScale/frame.scale;
      const box={x:frame.root+guard.face*(center-guard.x)/frame.scale-width/2,
        y:frame.sole+(heroSole-frame.feet)/frame.scale-height,w:width,h:height};
      if(!flash&&encounters.guardWeaponHits(guard.id,box)&&encounterHurt())return true;
    }else if(result==='released'&&guard.embedded){
      guard.impact={...guard.embedded,at:t};
      guard.embedded=null;
    }
    if(!assetReady(img.wallTorch)||!assetReady(img.torchFlame))continue;
    const balloon=guardBalloon(guard);
    const flame=encounters.igniteGuard(guard,balloon,torchFlameBounds(guard.torch));
    if(!flame)continue;
    const {contact,gas}=flame;
    if(gas==='He'){
      saveGuardState(guard);
      burstX=contact.x;burstY=contact.y;burstType='He';burst=15;
      sound('pop');
      continue;
    }
    const frame=guardFrame(guard);
    const bounds={left:guard.x-80,right:guard.x+80,
      top:frame.feet-(guardPoseArt.sole-guardPoseArt.bodyTop)*frame.scale,bottom:frame.feet};
    guard.impact={x:guard.x,y:frame.feet-25,at:t};
    guard.debrisAt=t;
    const progress=(templeState().guardExploration??={});
    progress.firstDefeat=true;
    guard.blastInjury=encounters.near(p,guard.x,guard.y,105);
    if(!guard.blastInjury&&!progress.safeVictory){
      progress.safeVictory='pending';
      progress.safeGuard=guard.id;
    }
    saveGuardState(guard);
    if(guard.blastInjury){
      releaseFlight();
      flightCount=0;
      injury(gas,contact,false,bounds,'guard-blast');
      return true;
    }
    guard.blast={contact,at:t,size:accidentModel.blastSize(contact,bounds)};
    stopGuardFootstep(guard.id);
    sfxPlay('c35Explosion');
  }
  playGuardFootContacts(contacts);
  return false;
}
function openFlightGuide(){
  releaseAction();
  keys={};pressed={};
  advClearHeldInput();
  mode='flight-guide';
  guide.open();
}
function collectTempleNote(note){
  if(!window.AdvNotes?.collect(note.id,'dog-treasure')){
    notify('冒險筆記暫時無法儲存，重新進入關卡可再尋找。');
    return;
  }
  releaseAction();
  keys={};pressed={};
  advClearHeldInput();
  if(note.id==='c35-boss-weakness-note'){
 window.AdvNotes.readWhenReady(note.id,{ui:false,stillValid:()=>gameState==='playing'});return;
}
const scene=rpgBuildScene('rpg020_find:bossNote');
  const open=()=>{
    if(window.AdvNotes.byId(note.id)?.artPending){notify('已收藏筆記，正式圖片待補。');return;}
    window.AdvNotes.readWhenReady(note.id,{ui:false,stillValid:()=>gameState==='playing'});
  };
  if(!rpgOpen({...scene,id:'rpg020_find:'+note.id,title:'發現'+note.name,
    pages:scene.pages.map(page=>({...page,text:'咦！發現了{g:'+note.name+'}！'})),
    onEnd(how){if(how==='finished'||how==='skipped')open();}
  }))open();
}
function pressAction(){
  if(gameState!=='playing'||mode!=='play'||scarabLesson==='guide'||actionKey||shaftClimb||shaftExitTravel||hallExitTravel||shaftKnockFrames)return;
  const [id,,,,type]=currentGear();
  gas=type||'';
  if(id.startsWith('tank'))actionKey='inflate';
  else if(id.startsWith('ball'))actionKey='float';
  else {
    if(id==='sword'&&equippedSword.id){
      swordVisual=30;hammerVisual=0;sfxOnAttackStart('sword');
      const w=CONFIG.BASIC_SWORD_ATTACK_RANGE,h=CONFIG.BASIC_SWORD_ATTACK_HEIGHT;
      hitGuardArmor('sword',{x:p.x+(p.face>0?player.w/2:-player.w/2-w),y:p.y-(player.h+h)/2,w,h});
    }
    if(id==='hammer'&&equippedHammer.id&&(scene!=='hall'||!hammerVisual)){
      hammerVisual=HAMMER_ATTACK_ASSETS.length*HAMMER_ATTACK_FRAME_DUR;
      swordVisual=0;
      if(scene==='hall')surfaceHammerQueued=true;
      sfxOnAttackStart('hammer');
    }
    if(id==='umbrella'&&equippedUmbrella.id)actionKey='block';
    return;
  }
  pressed[actionKey]=true;keys[actionKey]=true;
  if(chargePractice&&actionKey==='inflate'){toastEnd=0;beginInflate()}
}
function umbrellaBlocking(){
  return actionKey==='block'&&p.ground&&currentGear()[0]==='umbrella'&&!!equippedUmbrella.id;
}
function releaseAction(){
  if(inflating&&actionKey==='inflate'){
    if(chargePractice)charge=practiceReading();
    finishInflate();
  }
  sfxLoop(inflationSound,false);
  if(actionKey)keys[actionKey]=false;
  actionKey=null;
}

function releaseFlight(){
  if(attached&&p.vy<0)p.vy=0;
  flightOrigin=null;flightElapsed=0;
  attached=false;
  wear=false;
  wellFlying=false;
  flightGas='';
  airLeft=0;
}
function nearWell(){return Math.abs(p.x-START)<=86}
function startFlight(){
  if(attached||!p.ground||!keys.float||!currentGear()[0].startsWith('ball')||!stock[gas])return;
  const bundle=countFor(gas);
  const points=capacity(gas,bundle);
  if(!flight.enough(points,flight.minimum)){
    notify('這束氣球太小，無法浮空');
    return;
  }
  wellFlying=scene==='under'&&nearWell()&&!horizontalInput()&&flight.enough(points,flight.well);
  if(scene==='under'&&nearWell())wellHeatSeen=new Set();
  if(!wellFlying&&scene==='under'&&nearWell()&&!horizontalInput())notify('這束氣球還飛不出古井，可查看井底告示牌');
  airLeft=flight.flightFrames(points);
  flightOrigin=p.y;flightElapsed=0;
  attached=true;
  flightGas=gas;
  flightCount=bundle;
  fireSeen=new Set();
}
function popFlightBalloon(){
  burstType=flightGas;
  burstX=p.x;
  burstY=inFinalShaft()?p.y-123:Math.max(27,p.y-123);
  burst=24;
  sizes[flightGas].shift();
  stock[flightGas]=sizes[flightGas].length;
  persistTemple();
  flightCount--;
  const points=capacity(flightGas,flightCount);
  airLeft=flight.remainingFrames(points,flightElapsed,airLeft);
  sound('pop');
  notify(GAS_NAMES[flightGas]+'破了一顆，這束剩 '+flightCount+' 顆');
  if(!flight.enough(points,flight.minimum)||airLeft<=0)releaseFlight();
}
// One motion and airtime step for every actual flight, including the old well.
function advanceFloatMotion(top){
  const points=attached?capacity(flightGas,flightCount):0;
  wear=attached&&keys.float&&airLeft>0&&flight.enough(points,flight.minimum);
  if(attached&&!wear)releaseFlight();
  if(!wear)return false;
  airLeft--;flightElapsed++;
  const next=flight.ascentStep(p.y,p.vy,flightOrigin,points,top);
  p.y=next.y;p.vy=next.vy;p.ground=false;
  return true;
}
function terrainFlightCeiling(x=p.x){
  if(scene==='hall')return 69;
  if(wellFlying)return WELL_EXIT_Y;
  if(x>=EXIT_SHAFT.left)return EXIT_SHAFT.top+75;
  if(Math.abs(x-START)<=86)return 75;
  return attached?(x>=2150&&x<FIRE_START?225:ceiling(x)+145):ceiling(x)+75;
}
function crossingWall(oldX,nextX,nextY){
  for(const {x,height} of WALLS){
    const forward=oldX<=x-9&&nextX>x-9;
    // Assess lift relative to the practice floor, even if the player launched from an earlier wall.
    const enoughLift=attached&&flight.clearsWall(capacity(flightGas,flightCount),height);
    if(nextY<=floor-height+1&&(!forward||enoughLift))continue;
    if(oldX<=x-9&&nextX>x-9)return x-9;
    if(oldX>=x+WALL_WIDTH+9&&nextX<x+WALL_WIDTH+9)return x+WALL_WIDTH+9;
  }
  return nextX;
}
function moveToSafe(x,y=floor){
  stopShaftClimb();shaftFallOrigin=scene==='under'&&x>=EXIT_SHAFT.left?y:null;shaftKnockFrames=shaftHurtFrames=0;
  releaseFlight();
  p.x=x;p.y=y;p.vy=0;p.ground=true;
  dog.x=x-45;dog.y=y;
}
function retryFire(){
  player.hp=player.maxHp;
  saveQaHp();
  checkpoint={x:FIRE_RETRY,y:floor};
  moveToSafe(FIRE_RETRY);
  cam=FIRE_RETRY-380;camY=0;
  play();

}
// Keep the underground shaft and torch positions independent of the surface opening.
const WELL_COLUMN_WIDTH=190;
const WELL_TORCH_INSET=WELL_COLUMN_WIDTH/2-TORCH_MOUNT_OFFSET;
const WELL_TRANSIT_SPEED=12;
const LEGACY_WELL_CAP_WIDTH=WELL_COLUMN_WIDTH*1672/548;
const LEGACY_WELL_CAP_LIP=18*LEGACY_WELL_CAP_WIDTH/1000;
const WELL_TRANSIT_MOUTH=100;
function startWellTravel(direction){
  stopGuardFootsteps();
  wellTravel={direction,position:direction>0?0:WELL_DEPTH};
  if(direction>0)syncFallScream(true);
  keys={};pressed={};
}
function wellReturn(){
  const bundle=attached?{gas:flightGas,count:flightCount}:null;
  releaseFlight();
  openWellFor('underground');
  persistTemple();
  startWellTravel(-1);
  wellTravel.bundle=bundle;
}
function enterWell(){
  releaseFlight();
  openWellFor('underground');
  persistTemple();
  startWellTravel(1);
}
// The bottom viewport already covers part of the 980px well. Continue
// the SAME world position/velocity/airtime in the scrolling ascent view.
function beginWellAscentView(){
  stopGuardFootsteps();
  wellTravel={direction:-1,physical:true,position:Math.max(0,p.y-WELL_EXIT_Y)};
}
function stepWellAscent(){
  if(!advanceFloatMotion(WELL_EXIT_Y)){
    p.vy=Math.min(12,p.vy+.55);p.y+=p.vy;
  }
  wellTravel.position=Math.max(0,p.y-WELL_EXIT_Y);
  if(p.y<=WELL_EXIT_Y&&wear&&wellFlying){
    releaseFlight();releaseAction();
    openWellFor('underground');persistTemple();finishWellTravel(-1);
  }else if(p.y>=75&&p.vy>0){
    // Let a released/expired flight fall into the bottom viewport, without
    // resetting the launch or replenishing its airtime.
    wellTravel=null;
  }
}
function finishWellTravel(direction){
  wellTravel=null;
  stopFallScream();
  if(direction>0){
    scene='under';landed=true;
    p={x:START,y:WELL_HAY_TOP,vx:0,vy:0,ground:true,face:1,run:false};
    dog.x=START-46;dog.y=WELL_HAY_TOP;cam=START-380;camY=0;
    playHayLanding();
    if(!landingDialog&&!templeState().firstLandingSeen)landingTalk();
  }else{
    scene='hall';returned=true;trapTime=0;
    p={x:HALL_RETURN,y:floor,vx:0,vy:0,ground:true,face:1,run:false};
    dog.x=HALL_RETURN+45;dog.y=floor;cam=HALL_RETURN-380;camY=0;
    dialog('小V',[rpgLine('happy','太好了！我們成功飛回來了！')],[],'returned');
  }
}
function wellTravelerFeet(y){
  const ending=Math.max(0,1-(WELL_DEPTH-y)/175);
  return 300+(WELL_HAY_TOP-300)*ending;
}
function drawWellTravel(){
  const y=wellTravel.position;
  const center=W/2;
  rect(0,0,W,H,'#231513');
  const physical=wellTravel.physical;
  const feet=wellTravelerFeet(y);
  const offset=physical?feet-p.y:WELL_DEPTH-y;
  const mouth=physical?WELL_EXIT_Y+offset:WELL_TRANSIT_MOUTH-y;
  drawWellShaft(center,WELL_TRANSIT_MOUTH-mouth,floor+offset,true);
  drawHallGround(center,mouth,center-720,center+720,false);
  drawWellTorches(center,offset);
  const shade=g.createLinearGradient(0,0,0,H);
  shade.addColorStop(0,'rgba(18,11,20,'+Math.min(.56,y/WELL_DEPTH*.47)+')');
  shade.addColorStop(1,'rgba(18,11,20,'+Math.min(.65,.12+y/WELL_DEPTH*.48)+')');
  rect(0,0,W,H,shade);
  if(y>WELL_DEPTH-300){
    const ground=floor+offset;
    stone(center-360,ground,720,80,true);
    sprite('well_landing_hay',center,ground+5,45);
  }
  const ending=(feet-300)/(WELL_HAY_TOP-300);
  if(wellTravel.direction>0||(physical&&!attached))drawHeroPose('hero_fall',center,feet);
  else{
    const bundle=physical?{gas:flightGas,count:flightCount}:wellTravel.bundle;
    if(bundle)drawBalloonBundle(center,feet,1,bundle.gas,bundle.count);
    drawFloatPose(center,feet,1);
  }
  drawTempleDog({x:center,y:feet+9*(1-ending),face:1,ground:false,vx:0,vy:wellTravel.direction*4},false);
}
function injury(k,contact={x:p.x,y:p.y-105},preview=false,extraBounds,source='balloon-fire'){
  const state=templeState();
  if(state.recovery&&!state.recovery.atHome)return;
  stopGuardFootsteps();
  const shot=preview?undefined:{
    contact, x:p.x, y:p.y, face:p.face, elapsed:0, step:accidentModel.stage(0),
    blastSize:accidentModel.blastSize(contact,accidentBounds(p.x,p.y,p.face,k,flightCount,extraBounds)),
    parking:accidentModel.parking(scene==='hall'?hallPlatforms:underground,p.x,cam,W)
  };
  flash=35;
  burst=0;
  toastEnd=0;
  sizes[k].splice(0,flightCount);
  stock[k]=sizes[k].length;
  releaseFlight();
  releaseEquip(false);releaseAction();
  {const beforeHit=player.hp;player.hp=0; window.B36?.island?.templeDamage(beforeHit,player.hp);}
  encounters.cure(dungeonEncounter);delete state.parasite;clearParasitePresentation();stopMechanismAudio();
  if(shot){
    if(SFX.status.c35Explosion==='loaded')sfxPlay('c35Explosion');
    else sound('pop');
  }
  const accidents=state.accidents??={};
  const guardBlast=source==='guard-blast';
  const retryKind=guardBlast?null:accidentModel.retryKind(accidents,k);
  const ledger=guardBlast?(accidents.guardBlast??={}):accidents;
  ledger[k]=(ledger[k]||0)+1;
  if(!guardBlast)vendorIncident=vendorDisguised(accidents);
  state.recovery={source,reason:k,mixed:!guardBlast&&Boolean(accidents.H&&accidents.U),
    showRpg:Boolean(retryKind),retryKind,until:Date.now()+RECOVERY_MS};
  persistTemple();
  showRecovery(shot);
}

function flameFrame(phase){
  const {fps,frames}=TORCH_FLAME;
  return (Math.floor(t*fps/60)+phase)%frames.length;
}
function torchFlameBounds({x,y,phase}){
  const {frames,scale,anchorX,anchorY,bowlOffset}=TORCH_FLAME;
  const [left,top,right,bottom]=frames[flameFrame(phase)];
  return {
    left:x+(left-anchorX)*scale, right:x+(right-anchorX)*scale,
    top:y-bowlOffset+(top-anchorY)*scale, bottom:y-bowlOffset+(bottom-anchorY)*scale
  };
}
function balloonTorchContact(torch,oldY,oldX){
  const flame=torchFlameBounds(torch);
  const halfWidth=flightCount>1?45:22;
  const left=Math.max(flame.left,Math.min(oldX,p.x)-halfWidth);
  const right=Math.min(flame.right,Math.max(oldX,p.x)+halfWidth);
  const top=Math.max(flame.top,Math.min(oldY,p.y)-153);
  const bottom=Math.min(flame.bottom,Math.max(oldY,p.y)-101);
  return left<=right&&top<=bottom?{x:(left+right)/2,y:(top+bottom)/2}:null;
}
function wellTorchContact(level,side){
  const x=START+side*WELL_TORCH_INSET;
  const bounds=torchFlameBounds({x,y:level-82,phase:side<0?1:4});
  return {x:x-side*((bounds.left+bounds.right)/2-x),y:(bounds.top+bounds.bottom)/2};
}
// Periodic shaft jets share the existing gas consequences, but never modify global flight physics.
function checkShaftFire(oldY,oldX){
  for(const site of shaftFireSites){
    const phase=shaftFireState(site);
    if(phase.state!=='burning')continue;
    let hit=shaftFireHits.get(site.id);
    if(hit?.cycle!==phase.cycle){hit={cycle:phase.cycle,body:false,balloon:false};shaftFireHits.set(site.id,hit);}
    const l=Math.min(oldX,p.x),r=Math.max(oldX,p.x),top=Math.min(oldY,p.y),bottom=Math.max(oldY,p.y);
    if(attached&&!hit.balloon){
      const half=flightCount>1?45:22;
      const contact=shaftFireVisibleContact(site,phase.phase,l-half,r+half,top-153,bottom-101);
      if(contact){
        hit.balloon=true;
        if(flight.heatLoss[flightGas]==='accident'){injury(flightGas,contact);return;}
        popFlightBalloon();if(!flightCount)releaseFlight();
      }
    }
    if(!hit.body&&shaftFireVisibleContact(site,phase.phase,l-player.w/2,r+player.w/2,top-player.h,bottom)){
      hit.body=true;
      if(encounterHurt(false,1))return;
      notify('小心噴火！先到對側安全平台等待冷卻');
    }
  }
}
function heatCheck(oldY,oldX){
  if(attached&&nearWell()){
    for(const {level,side} of WELL_HEAT){
      const wx=START+side*WELL_TORCH_INSET,b= torchFlameBounds({x:wx,y:level-82,phase:side<0?1:4});
      const bounds=side<0?b:{...b,left:2*wx-b.right,right:2*wx-b.left};
      const half=flightCount>1?45:22;
      const contact=wellFlying?(oldY>level&&p.y<=level?wellTorchContact(level,side):null):
        shaftFireContact(bounds,Math.min(oldX,p.x)-half,Math.max(oldX,p.x)+half,Math.min(oldY,p.y)-153,Math.max(oldY,p.y)-101);
      if(contact&&!wellHeatSeen.has(level)){
        wellHeatSeen.add(level);
        if(flight.heatLoss[flightGas]==='accident'){injury(flightGas,contact);return}
        popFlightBalloon();
        if(!attached||!flightCount)return;
        if(wellFlying&&!flight.enough(capacity('He',flightCount),flight.well)){
          wellFlying=false;notify('浮力不足，落回乾草區再準備');return;
        }
      }
    }
    if(wellFlying){if(p.y<=75)beginWellAscentView();return;}
  }
  if(inFinalShaft()){checkShaftFire(oldY,oldX);return;}
  const firstContact=attached&&!fireSeen.has(FIRE_TORCH)&&balloonTorchContact(FIRE_TORCH,oldY,oldX);
  if(firstContact){
    fireSeen.add(FIRE_TORCH);
    if(flightGas!=='He'){injury(flightGas,firstContact);return}
    popFlightBalloon();
    if(!flightCount)releaseFlight();
  }
  const pit=FIRE_PITS.find(zone=>p.x>zone.left+FIRE_PIT_MARGIN&&p.x<zone.right-FIRE_PIT_MARGIN);
  if(pit&&p.y>=FIRE_PIT_CONTACT_Y){
    sound('player_hurt');
    {const beforeHit=player.hp;player.hp--; window.B36?.island?.templeDamage(beforeHit,player.hp);}
    flash=35;
    if(player.hp<=0){retryFire();return}
    saveQaHp();
    moveToSafe(pit.save);

    return;
  }
  if(!attached)return;
  const touchFlame=flames.map(f=>balloonTorchContact(f,oldY,oldX)).find(Boolean);
  if(!touchFlame||hitTimer>0)return;
  if(flightGas!=='He'){injury(flightGas,touchFlame);return}
  popFlightBalloon();
  hitTimer=30;
  if(!flightCount)releaseFlight();
}
function rpgLine(face,text){
  return {sp:'balloonv',face:'balloonv_'+face,text};
}
function landingTalk(){
  flash=35;
  landingDialog=true;
  templeState().firstLandingSeen=true;
  persistTemple();
  dialog('小V',[
    rpgLine('temple_hurt','哎唷……我的屁股好痛！'),
    rpgLine('happy','還好下面有乾草堆接住我……'),
    rpgLine('confused','奇怪……神殿下面竟然還有這麼大的空間？'),
    rpgLine('thinking','我們先到四周看看，說不定能找到離開這裡的方法！')
  ],[],'landing');
}
function reset(){hallPractice=false;flightOrigin=null;flightElapsed=0;shaftFireClock=0;shaftFireHits.clear();shaftPunchRuns.clear();shaftClimb=false;shaftClimbDogFollowing=false;shaftClimbFrame=0;shaftFallOrigin=null;shaftHurtFrames=shaftKnockFrames=shaftExitTravel=hallExitTravel=0;surfaceState=surface.create();surfaceHammerQueued=false;stopFallScream();sfxLoop('c35Torch',false);stopShaftFireAudio();wellTravel=null;p={x:130,y:floor,vx:0,vy:0,ground:true,face:1,run:false};dog={x:76,y:floor,face:1};scene='hall';cam=0;camY=0;gear='sword';selectedCount={};flightCount=0;fireSeen=new Set();vendorConfronted=false;releaseEquip(false);releaseAction();$('equipment').classList.add('hidden');balloons=0;gas='';seen=new Set();discoveries=new Map();done=false;checkpoint={x:START,y:470};stock={H:0,He:0};unlocked={H:false,He:false};stock.U=0;sizes={H:[],He:[],U:[]};tankGas={H:0,He:0};charge=0;chargeTicks=0;fireCheckpoint=false;flightGas='';airLeft=0;wellFlying=false;wellHeatSeen=new Set();returned=false;inflating=0;inflateGas="";attached=false;landed=false;landingDialog=false;burst=0;burstType='';hitTimer=0;flash=0;particles=[];toast='';toastEnd=0;trapTime=0;fireHit=0;merchantVisited=false;exitReady=false;wear=false;score=0}
function playHayLanding(){
  if(SFX.status.c35HayLanding==='loaded')sfxPlay('c35HayLanding');
  else sound('player_land');
}
function sound(key){
  const nativeKey={pop:'balloonPop',player_hurt:'playerHurt',player_land:'land',player_jump:'jump',coin:'coinPickup',golden_pipe_ring_get:'ringGet'}[key];
  if(nativeKey&&SFX_DEFS[nativeKey])sfxPlay(nativeKey);
}
function dialog(title,text,buttons=[],kind='dialog',after=play,modeControlled=false){
  stopGuardFootsteps();pauseParasiteAudio();stopMechanismAudio();stopShaftFireAudio();
  mode=kind;
  releaseEquip(false);
  releaseAction();
  $('equipment').classList.add('hidden');
  keys={};pressed={};
  const speaker=title.includes('攤販')?'c35Merchant':title==='小V'?'balloonv':'c35Narrator';
  RPG_SPEAKERS.c35Narrator.name=speaker==='c35Narrator'?title:'';
  const options=buttons.map(([label],index)=>({label,action:'c35Choice'+index}));
  let chosen=0;
  const face=speaker==='c35Merchant'?vendorFace():speaker==='balloonv'?'balloonv_thinking':null;
  const paragraphs=Array.isArray(text)?text:text.split(/\n+/);
  const pages=paragraphs.filter(Boolean).map(line=>typeof line==='string'?{sp:speaker,face,text:line}:line);
  if(options.length)pages.at(-1).options=options;
  const scene = {
    id:'c35:'+kind,requirePages:true,modeControlled,
    pages,
    onOption(action){chosen=Number(action.slice('c35Choice'.length));rpgClose('finished')},
    onEnd(reason){
      if(reason==='reset')return;
      if(buttons[chosen])buttons[chosen][1]();
      else after();
    }
  };
  if(!rpgShouldShowScene(scene)||!rpgOpen(scene))after();
}
function play(){mode='play';keys={};pressed={}}
function notify(message){toast=message;toastEnd=t+200}
const GAME_KEYS=new Set(['ArrowLeft','ArrowRight','ArrowUp','KeyA','KeyD','Space','KeyE']);
const CLIMB_KEYS=new Set(['ArrowDown','KeyW','KeyS']);
addEventListener('keydown',e=>{
  if(!active)return;
  const code=e.code;
  if(code==='F8'&&(ADVENTURE_TEST_TOOLS_ENABLED||advDevMode())){
    e.preventDefault();e.stopImmediatePropagation();
    if(!e.repeat)screenFreezeForTest=!screenFreezeForTest;
    return;
  }
  if(wellTravel&&code!=='Escape'){
    if(GAME_KEYS.has(code)||code==='KeyZ'||code==='Tab'||/^(Digit|Numpad)[1-9]$/.test(code)){
      e.preventDefault();e.stopImmediatePropagation();
    }
    return;
  }
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  if(waitingForTank()&&/^(Digit|Numpad)[1-8]$/.test(code)){
    e.preventDefault();e.stopImmediatePropagation();
    const item=EQUIPMENT[Number(code.at(-1))-1];
    if(!e.repeat&&gearList().includes(item))selectGear(item[0]);
    return;
  }
  if(code==='Escape'&&!e.repeat){
    if(mode==='shop'){e.preventDefault();closeShop();e.stopImmediatePropagation()}
    else if(mode==='equipment'){e.preventDefault();closeEquipment();e.stopImmediatePropagation()}
    else if(mode==='flight-guide'){e.preventDefault();guide.close();e.stopImmediatePropagation()}
    else return;
    return;
  }
  if((gameState!=='playing'||mode!=='play')&&mode!=='equipment')return;
  const slot=/^(?:Digit|Numpad)([1-8])$/.exec(code);
  if(slot){
    e.stopImmediatePropagation();e.preventDefault();
    if(e.repeat)return;
    const item=EQUIPMENT[Number(slot[1])-1];
    if(gearList().includes(item)){
      if(mode==='equipment'){selectGear(item[0]);closeEquipment()}
      else if(canSwitch())selectGear(item[0]);
    }
    return;
  }
  if(mode!=='play'||wellTravel)return;
  if(code==='KeyZ'){
    e.stopImmediatePropagation();e.preventDefault();
    if(!e.repeat)pressAction();
    return;
  }
  if(!GAME_KEYS.has(code)&&!(inFinalShaft()&&CLIMB_KEYS.has(code)))return;
  e.stopImmediatePropagation();e.preventDefault();
  if(!keys[code]&&!e.repeat)pressed[code]=true;
  keys[code]=true;
},true);
addEventListener('keyup',e=>{
  if(!active)return;
  keys[e.code]=false;
  if(e.code==='KeyZ')releaseAction();
});
function cancelTempleInput(){
  if(active)cancelInflation();
  releaseEquip(false);releaseAction();keys={};pressed={};lastMobile={};
}
addEventListener('blur',cancelTempleInput);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelTempleInput()});
addEventListener('pagehide',cancelTempleInput);
window.adventureEquipmentKeyboard.registerStage({
  active:()=>active,
  context(){
    if(waitingForTank())return {press:pressEquip,release:()=>releaseEquip(true)};
    if(wellTravel)return {};
    if(mode==='shop')return null;
    if(mode==='equipment')return {focus:'#c35-equipment button'};
    if(mode!=='play')return {};
    return canSwitch()?{press:()=>pressEquip(true),release:()=>releaseEquip(true)}:{};
  },
  cancel:()=>releaseEquip(false)
});
$('closeEquip').onclick=closeEquipment;
function coinValue(item){
  return Math.max(0, (item.value || 1) - (templeState().spentStageCoins?.[item.saveX??item.x] || 0));
}
function purchase(cost,apply){
  if(availableCoins()<cost){notify('金幣不足');return}
  const result=apply();
  if(result){
    const localCoins=pendingCoins();
    let remaining = Math.min(cost, localCoins);
    const spent = templeState().spentStageCoins ??= {};
    for (const [item, amount] of collectedCoins) {
      if (!remaining) break;
      const paid = Math.min(remaining, amount);
      remaining -= paid;
      const saveX=item.saveX??item.x;
      spent[saveX] = (spent[saveX] || 0) + paid;
      collectedCoins.set(item, amount - paid);
    }
    playerInventory.coins-=Math.max(0,cost-localCoins);
    persistTemple();
  }
  play();
  if(result)notify(result);
  return Boolean(result);
}
const shop=document.getElementById('h2-panel-wrap').cloneNode(true);
shop.id='c35-shop';
shop.classList.add('h2-skin');
for(const el of shop.querySelectorAll('[id]'))el.removeAttribute('id');
shop.querySelector('.h2-panel').setAttribute('aria-label','神祕攤販');
shop.querySelector('.h2-plank').textContent='神祕攤販';
shop.querySelector('.h2-close').textContent='✕ 返回探索';
shop.querySelector('.h2-tabs').remove();
shop.hidden=true;
wrapper.append(shop);
const shopBody=shop.querySelector('.h2-panel-body');
const shopQuantity={};
let shopPurchased=false;
shop.addEventListener('click',event=>{
  if(event.target.closest('.h2-close'))closeShop(true);
  else if(event.target===shop)closeShop();
});
function closeShop(thankOnReturn=false){
  const thank=thankOnReturn&&mode==='shop'&&shopPurchased;
  shopPurchased=false;
  shop.hidden=true;
  shop.classList.remove('is-open');
  if(mode==='shop'){
    play();
    syncTempleMusic();
    if(gameState==='playing')window.showPauseBtn?.();
    if(thank)dialog('神秘攤販',[vendor('謝謝{g:惠顧}！')],[],'vendor-purchase',play);
  }
}
function needsPracticeSupplies(){
  if(!unlocked.He)return false;
  const missing=Math.max(0,HELIUM_PREPARATION-capacity('He',stock.He)/flight.pointsPerBalloon.He);
  return missing>0&&(availableRounds()<Math.ceil(missing)||tankGas.He+1e-7<FULL_CHARGE*missing);
}
function openShop(message=''){
  mode='shop';
  keys={};pressed={};
  const coins=availableCoins();
  const entries=[];
  if(!vendorIncident)entries.push({name:'空飄氣球',price:5,pack:ESTIMATED_PACK,kind:'floating',held:stock.U,room:Infinity,icon:'<img class="h2-ico" alt="" src="'+gearSource('ball_U')+'">',
    apply: n=>{sizes.U.push(...Array(n*ESTIMATED_PACK).fill(1));stock.U=sizes.U.length;}});
  entries.push({name:'圓氣球',price:2,pack:3,held:availableRounds(),room:Math.max(0,Math.floor((v395Cap('roundBalloon')-playerInventory.roundBalloon)/3)),icon:h2Icon('roundBalloon'),
    apply:n=>{playerInventory.roundBalloon+=n*3;}});
  const patch=h2HeartPatchSupply(player.hp,player.maxHp,coins);
  for(const [kind,price] of [['H',1],['He',30]]){
    if(!unlocked[kind])continue;
    entries.push({name:'補充 '+GAS_NAMES[kind],price,pack:3,held:Math.floor(tankGas[kind]/FULL_CHARGE),
      room:Math.ceil((TANK_MAX-tankGas[kind])/(FULL_CHARGE*3)),
      icon:'<img class="h2-ico" alt="" src="'+gearSource('tank_'+kind)+'">',apply:n=>{tankGas[kind]=Math.min(TANK_MAX,tankGas[kind]+FULL_CHARGE*3*n);}});
  }
  const free=needsPracticeSupplies();
  const scroll=shopBody.scrollTop;
  shopBody.innerHTML=h2CoinBar(false,coins)+(message?'<p class="h2-sub" role="status">'+h2Esc(message)+'</p>':'')+
    '<div class="h2-list">'+entries.map((item,index)=>{
      const max=Math.min(item.room,Math.floor(coins/item.price));
      const q=Math.max(1,Math.min(max,shopQuantity[index]||1));
      shopQuantity[index]=q;
      return h2ShopRow({id:index,name:item.name,price:item.price,have:item.held,room:item.room,q,
        maxQty:max,poor:max<q,iconHtml:item.icon,fullLabel:'已滿',
        desc:'每份 '+item.pack+' · 持有 '+item.held});
    }).join('')+h2RowHtml({name:patch.name,price:patch.price,desc:patch.desc,iconHtml:h2Icon(patch.icon),
      side:'<button type="button" class="h2-pill h2-pill--green" data-c35-heart-patch'+(patch.off?' disabled':'')+'>'+patch.act+'</button>'})+
    '</div>'+(free?'<button class="h2-pill" type="button" data-resupply>領取本關練習補給</button>':'');
  shopBody.scrollTop=scroll;
  for(const button of shopBody.querySelectorAll('[data-h2-act]')){
    button.onclick=()=>{
      const index=Number(button.dataset.key),item=entries[index];
      if(button.dataset.h2Act==='qty'){
        shopQuantity[index]+=Number(button.dataset.d);
        openShop();
        shopBody.querySelector('[data-key="'+index+'"][data-h2-act="qty"]:not(:disabled)')?.focus();
        return;
      }
      const n=shopQuantity[index];
      if(mode!=='shop'||n>item.room||n*item.price>availableCoins())return;
      if(!purchase(n*item.price,()=>{item.apply(n);return '購買成功'}))return;
      shopQuantity[index]=1;
      shopPurchased=true;openShop('購買成功');
    };
  }
  shop.querySelector('[data-c35-heart-patch]').onclick=()=>{
    if(h2HeartPatchSupply(player.hp,player.maxHp,availableCoins()).off)return;
    if(!purchase(patch.price,()=>{player.hp=Math.min(player.maxHp,player.hp+patch.heal);return '購買成功'}))return;
    shopPurchased=true;
    openShop('購買成功');
  };
  const resupply=shop.querySelector('[data-resupply]');
  if(resupply)resupply.onclick=()=>{
    freeRounds+=Math.max(0,18-availableRounds());
    tankGas.He=Math.max(tankGas.He,FULL_CHARGE*18);
    persistTemple();
    openShop('已補充本關練習材料');
  };
  shop.hidden=false;
  shop.classList.add('is-open');
}
function vendorArt(){
  return vendorIncident?'disguisedPortrait':'merchantPortrait';
}
function vendorFace(){
  return vendorIncident?'c35MerchantDisguised':'c35Merchant';
}
const vendor=text=>({sp:'c35Merchant',face:vendorFace(),text});
function merchant(){
  if(templeState().accidents?.U&&!vendorConfronted&&!templeState().vendorConfronted){
    vendorConfronted=true;
    templeState().vendorConfronted=true;
    persistTemple();
    dialog('神祕攤販',[
      rpgLine('angry','老闆！你上次賣給我的氣球裡，到底裝了什麼氣體？'),
      rpgLine('angry','為什麼一碰到火就爆炸了？害我全身都受傷了！'),
      vendor('咦？你認錯人了吧？'),
      vendor('我這裡只有賣一般的冒險補給啊！'),
      rpgLine('confused','奇怪……明明就是他啊……')
    ],[],'vendor-incident',openShop);
    return;
  }
  const first=!templeState().vendorMet;
  merchantVisited=true;
  templeState().vendorMet=true;c2Flow().metTempleVendor=true;
  persistTemple();
  const greeting=vendorIncident?[vendor('需要一般冒險補給嗎？')]:first?[
    vendor('咦？沒見過你呢！你是從哪裡來的？'),
    {...vendor('該不會是從上面掉下來的吧？有沒有受傷啊？'),
      face:assetReady(rpgImgs.c35MerchantConcerned)?'c35MerchantConcerned':vendorFace()},
    rpgLine('confused','我們不小心掉進古井裡了。老闆，你知道怎麼離開這裡嗎？'),
    {...vendor(assetReady(rpgImgs.c35MerchantHolding)?'當然知道啊！你看看我手上的氣球！':'當然知道啊！你看看這些氣球！'),
      face:assetReady(rpgImgs.c35MerchantHolding)?'c35MerchantHolding':vendorFace()},
    vendor('這些會飄起來的氣球，可以帶著你飛上去喔！'),
    rpgLine('happy','真的嗎？太好了！'),
    vendor('旁邊就有練習的地方，你可以先試試看。'),
    vendor('來看看有沒有你需要的東西吧！')
  ]:[vendor('歡迎回來！這次需要什麼呢？')];
  dialog('神祕攤販',greeting,[],first?'vendor-first':'vendor-return',openShop);
}
function templeNoteTreasure(note,area){
  return {...note[area],type:'knowledgeNote',emoji:'📜',name:note.name,
    noteId:note.id,onDiscover:()=>collectTempleNote(note)};
}
const hallNotes=Object.values(templeNotePlaces).map(note=>templeNoteTreasure(note,'hall'));
const hallTreasures=[...hallNotes,hallCylinder];
items.push(...Object.values(templeNotePlaces).map(note=>templeNoteTreasure(note,'under')));
function availableTempleTreasure(item){
  if(!item.onDiscover||item.found)return false;
  if(item.noteId){
    return Boolean(window.AdvNotes?.available(window.AdvNotes.byId(item.noteId)))&&!window.AdvNotes.has(item.noteId);
  }
  return !unlocked[item.type];
}
function checkTempleTreasure(treasure){
  const prior=currentHiddenTreasure;
  currentHiddenTreasure=treasure;
  try{
    withNativePose(()=>{
      updateDogNose();
      rpgCheckDogTreasure();
      rpgPlayQueued();
      if(!rpgActive)checkHiddenTreasure();
    });
  }finally{currentHiddenTreasure=prior;}
}
// Same 45px formal image height, 9px sway and 3px vertical bob as guard balloons.
function groundedFloatPickupGeometry(pickup,gas){
  const image=img['ball_'+gas];if(!assetReady(image))return null;
  const w=image.naturalWidth,h=image.naturalHeight,k=45/h,anchorX=pickup.x,anchorY=pickup.deckY;
  const x=anchorX+9*Math.sin(t*.085+anchorX*.06),y=anchorY-52+3*Math.cos(t*.1+anchorX*.06);
  const left=x-77*k,top=y-144*k;
  return {image,x,y,left,top,k,w,h,anchorX,anchorY,hit:{x:left+11*k,y:top+10*k,w:112*k,h:116*k}};
}
function hallHydrogenGeometry(pickup){return groundedFloatPickupGeometry(pickup,'H');}
function drawGroundedFloatPickup(frame){
  g.save();g.strokeStyle='#e6d8bb';g.lineWidth=1.3;g.beginPath();g.moveTo(frame.x,frame.y);
  g.quadraticCurveTo(frame.x+(frame.anchorX-frame.x)*.65,frame.y+25,frame.anchorX,frame.anchorY);g.stroke();
  g.drawImage(frame.image,frame.left,frame.top,frame.w*frame.k,frame.h*frame.k);g.restore();
}
let hallPractice=false;
function hallFloatLesson(){
 const save=templeState();
 if(!p.ground||attached||actionKey||inflating||!stock.H||!Object.keys(save.hallHydrogenPickups||{}).length||save.hallFloatDone||inflationTutorialComplete()||save.firstLandingSeen||scarabLesson==='chase')return false;
 const spirit=text=>({sp:'spirit',face:'star_spirit_normal',text});
 const touch=isTouchPlayDevice()||lastInputTouch;
 const enough=flight.enough(capacity('H',stock.H),flight.minimum);
 if(!save.hallFloatIntro){
  const pages=[rpgLine('surprised','咦？！這是空飄氣球耶！'),rpgLine('confused','可以幹嘛呢？')];
  if(currentGear()[0]!=='ballH')pages.push({...spirit(''),...controls.switchLesson('按 Tab 切換裝備，直到選到氫氣球！','輕點右上角的切換鍵，直到選到氫氣球！',{event:'cycle',gear:'ballH'})});
  pages.push(spirit(touch?'集滿 3 顆這樣的氫氣球，按住右下角的「浮」就能飛起來！':'集滿 3 顆這樣的氫氣球，按住 Z 就能飛起來！'));
  dialog('小V',pages,[],'hall-float',()=>{save.hallFloatIntro=true;persistTemple();play()});return true;
 }
 if(!enough)return false;
 selectedCount.H=stock.H;
 const pages=[];
 if(currentGear()[0]!=='ballH')pages.push({...spirit(''),...controls.switchLesson('按 Tab 切換到氫氣球。','點右上角的切換鍵，選到氫氣球。',{event:'cycle',gear:'ballH'})});
 pages.push({...spirit(touch?'升力夠了！試著按住右下角的「浮」，放開就會下降。':'升力夠了！試著按住 Z，放開就會下降。'),focusUseBtn:true});
 dialog('星靈',pages,[],'hall-float',()=>{play();hallPractice=true;selectGear('ballH');lastMobile.attack=!!mobileBtn.attack});return true;
}
function collectHallHydrogen(){
  if(!assetReady(img.ball_H))return;
  const collected=(templeState().hallHydrogenPickups??={});
  let changed=false;
  for(const pickup of hallHydrogen){
    if(collected[pickup.x])continue;
    const {hit}=hallHydrogenGeometry(pickup);
    if(!rectsOverlap(p.x-player.w/2,p.y-player.h,player.w,player.h,hit.x,hit.y,hit.w,hit.h))continue;
    collected[pickup.x]=true;
    sizes.H.push(1);
    stock.H=sizes.H.length;
    sfxPlay('balloonPickup');
    changed=true;
  }
  if(changed)persistTemple();
}
function collectHallCylinder(){
  if(!availableTempleTreasure(hallCylinder))return;
  if(!encounters.near(p,hallCylinder.x,hallCylinder.y,28))return;
  hallCylinder.found=true;
  sfxPlay('secretDiscovered');
  spawnTreasurePickupEffect('找到'+hallCylinder.name+'！','');
  hallCylinder.onDiscover();
}
function cylinder(type){
  const first=!unlocked.H&&!unlocked.He;
  if(unlocked[type])return;
  if(first&&!inflationTutorialComplete())templeState().tutorialTank=type;
  unlocked[type]=true;
  tankGas[type]=TANK_MAX;
  persistTemple();
  const pages=[rpgLine('surprised',type==='H'?'咦！找到了一個標著 H₂ 的氫氣瓶！':'咦！這次找到的是標著 He 的氦氣瓶！')];
  pages.push(first?rpgLine('confused','可是..氣瓶可以怎麼用呢？'):
    rpgLine('confused','二種氣體有什麼不一樣呢...'));
  dialog('小V',pages,[],'discovery-'+type,()=>{
    play();
    if(!inflationTutorialComplete()&&rpgGetMode()!=='off'){
      tutorialTank=templeState().tutorialTank||type;tutorialShown=false;
    }
  });
}
function startTankPractice(){
  play();
  releaseFlight();releaseEquip(false);releaseAction();
  selectGear('tank'+tutorialTank);
  chargePractice=true;charge=0;burst=0;toastEnd=0;
  p.vx=0;p.run=false;
  advClearHeldInput();
}
function teachInflation(){
  const type=tutorialTank;
  const spirit=(text,focus={})=>({sp:'spirit',face:'star_spirit_normal',text,...focus});
  dialog('星靈',[
    spirit('小V！有了氣瓶，你就可以製作會飄起來的氣球囉！'),
    {sp:'spirit',face:'star_spirit_normal',...controls.switchLesson(
      '先用裝備切換鍵（Tab），切換到剛剛找到的氣瓶吧！','先用裝備切換鍵，切換到剛剛找到的氣瓶吧！',
      {event:'cycle',gear:'tank'+type})},
    spirit('右上角的氣壓計，可以讓你知道氣瓶裡還剩下多少氣體。',{focusHud:true}),
    spirit('顯示的氣球數量只是估計值喔！實際能充幾顆，還要看你充的氣球有多大。'),
    spirit('氣球充得太小，就飛不起來，會直接作廢'),
    spirit('橙色區放開會得到偏大的氣球，進入紅色區才會爆裂。'),
    spirit('按住充氣鍵，等指針進入綠色區域時再放開。我們一起來試試看吧！',{focusUseBtn:true,nextLabel:'開始練習',instant:true})
  ],[],
    'inflation',startTankPractice);
}
function lose(reason){
  sound('player_hurt');
  flash=35;
  {const beforeHit=player.hp;player.hp=Math.max(1,player.hp-1); window.B36?.island?.templeDamage(beforeHit,player.hp);}
  saveQaHp();
  releaseFlight();
  p.x=checkpoint.x;
  p.y=checkpoint.y;
  p.vy=0;
  p.ground=true;
  dog.x=p.x-45;
  dog.y=p.y;
  notify(reason);
}
function beginShaftExit(){
  stopShaftClimb();releaseFlight();releaseAction();keys={};pressed={};shaftExitTravel=1;shaftClimbDogFollowing=Boolean(bringBalloonDog);p.x=EXIT_SHAFT.goalX;p.vx=p.vy=0;p.run=false;
}
function returnFromFinalShaft(){
  shaftExitTravel=0;shaftFallOrigin=null;
  // The player physically emerges through the new X7725 aperture.
  releaseFlight();releaseAction();sfxLoop('c35Torch',false);stopShaftFireAudio();
  scene='hall';returned=true;trapTime=0;hallExitTravel=1;
  shaftClimbDogFollowing=Boolean(bringBalloonDog);
  p.x=HALL_SHAFT.x;p.y=floor+65;p.ground=false;p.face=1;p.vx=p.vy=0;p.run=false;
  cam=templeCameraX();camY=0;keys={};pressed={};prepareSurfaceArt();
}
function finishHallShaftExit(){
  hallExitTravel=0;shaftClimbDogFollowing=false;
  moveToSafe(HALL_SHAFT.right+12,floor);p.face=1;p.vx=0;p.run=false;dog.face=1;
  cam=templeCameraX();camY=0;keys={};pressed={};persistTemple();notify('已回到地面神殿！');
}
function enterFinalShaftFromHall(){
  releaseFlight();releaseAction();scene='under';landed=true;
  moveToSafe(SHAFT_LADDER.x,EXIT_SHAFT.ledgeY);cam=templeCameraX();camY=shaftCameraY();
  keys={};pressed={};notify('返回天井上層');
}
function win(){
  if(done)return;
  done=true;
  mode='clear';
  releaseEquip(false);releaseAction();releaseFlight();
  p.vx=0;p.run=false;
  gameState='clear';
  playerInventory.coins=availableCoins();
  collectedCoins.clear();
  delete templeState().spentStageCoins;
  delete templeState().retryAtHome;
  freeRounds=0;
  const progressive=c2Flow();
  progressive.stage35Clears=(progressive.stage35Clears||0)+1;
  progressive.stage35={claimed:true,sec:elapsedSec};
  persistTemple();
  sfxOnLevelClear();
  if(typeof window.hidePauseBtn==='function')window.hidePauseBtn();
  const resources=stageResourceView();
  const rows=[];
  if(resources.coins>0)rows.push({icon:'coins',text:'冒險金幣',val:'+'+resources.coins});
  if(resources.b260>0)rows.push({icon:'balloon260',text:'260 氣球',val:'+'+resources.b260});
  if(resources.round>0)rows.push({icon:'roundBalloon',text:'圓氣球',val:'+'+resources.round});
  rows.push({emoji:'⏱️',text:'通關時間 '+c2FmtSec(elapsedSec),val:''});
  rows.push({emoji:'🏛️',text:scene==='hall'?'已抵達地面神殿出口':'已抵達出口天井',val:''});
  const summary={stageId:'3-5',title:'3-5 神殿遺跡 通關！',rows};
  H2.enterPending=false;
  H2.pendingSummary=null;
  document.getElementById('result-overlay').style.display='none';
  // Use the same Home 2.0 settlement surface as the earlier canyon stages.
  // Release the custom runtime before opening home; retain the actual cleared stage as the map anchor.
  leave();
  if(!LEVELS.includes(stage))LEVELS.splice(getLevelIndexByStageId('3-4')+1,0,stage);
  currentLevelIndex=LEVELS.indexOf(stage);
  gameState='clear';
  openHomeScreen('clear');
  H2.summary=summary;
  h2ShowSummary(summary);
  h2RenderCenter();
}

function horizontalInput(){
  return Number(Boolean(keys.ArrowRight||keys.KeyD))-Number(Boolean(keys.ArrowLeft||keys.KeyA));
}
function updateSurfaceHammer(){
  if(!surfaceHammerQueued||hammerVisual>Math.floor(HAMMER_ATTACK_ASSETS.length*HAMMER_ATTACK_FRAME_DUR*.56))return;
  surfaceHammerQueued=false;
  if(!equippedHammer.id)return;
  const w=CONFIG.HAMMER_ATTACK_RANGE,h=CONFIG.HAMMER_ATTACK_HEIGHT;
  const x=p.x+(p.face>0?player.w/2:-player.w/2-w);
  const y=p.y-(player.h+h)/2;
  const hit={x,y,w,h};
  if(surface.strike(surfaceState,hit))sfxPlay('hammerHit');
  else hitGuardArmor('hammer',hit);
}
function update(){
  t++;
  if(mode!=='play')return;
  if(hallPractice){
 if(keys.float){startFlight();if(attached){hallPractice=false;templeState().hallFloatDone=true;persistTemple()}}
 pressed={};if(hallPractice)return;
}
if(!shaftLoaded&&(inFinalShaft()||scene==='hall'&&p.x>=HALL_SHAFT.left&&p.x<=HALL_SHAFT.right&&p.y>floor+30)){
    notify('天井機關準備中…');toastEnd=t+3;pressed={};return;
  }
  if(chargePractice){
    if(burst>0)burst--;
    if(inflating){charge=practiceReading();if(!keys.inflate||charge>=BURST_CHARGE)finishInflate()}
    
    pressed={};frameCount++;return;
  }
  if(hallExitTravel){
    hallExitTravel++;shaftClimbFrame++;p.y=Math.max(floor-18,p.y-3.5);
    if(hallExitTravel>=31)finishHallShaftExit();return;
  }
  if(shaftExitTravel){
    shaftExitTravel++;shaftClimbFrame++;p.y=Math.max(EXIT_SHAFT.ledgeY-110,p.y-3.5);camY=shaftCameraY();
    if(shaftExitTravel>=46)returnFromFinalShaft();
    return;
  }
  if(inFinalShaft()){shaftFireClock++;if(shaftHurtFrames>0)shaftHurtFrames--;}
  else{shaftFallOrigin=null;shaftKnockFrames=shaftHurtFrames=0;stopShaftClimb();}
  if(scarabLesson==='guide'){
    if(westLesson()?!(pressed.ArrowLeft||pressed.KeyA):!(pressed.ArrowRight||pressed.KeyD)){pressed={};return;}
    pressed={};
    scarabLesson='chase';
  }
  if(scarabLesson==='chase'&&!attached&&!keys.float&&!overPressRoute()&&!(isTouchPlayDevice()||lastInputTouch)&&!horizontalInput()&&!scarabWellBlocked){
    beginScarabWarning();
    return;
  }
  if(c2BlockFx.stop>0){c2BlockFx.stop--;return;}
  if(c2BlockFx.t>0)c2BlockFx.t--;
  if(rescueEffect&&--rescueEffect.frames<=0){
    rescueEffect=null;
    notify('聖甲蟲已被驅除！');
    const save=templeState();
    if(!save.scarabRescueSeen){
      save.scarabRescueSeen=true;persistTemple();
      dialog('小V',[rpgLine('happy','太好了！原來{g:神獸}也能幫我趕走身上的{g:聖甲蟲}！')],[],'scarab-rescue-first');
      return;
    }
  }
  if(parasitePainFrames>0)parasitePainFrames--;
  if(parasiteFlashFrames>0)parasiteFlashFrames--;
  for(const swarm of dungeonEncounter.swarms)if(swarm._c2FxT>0)swarm._c2FxT--;
  const shrine=pressed.KeyE&&!wellTravel&&nearShrine();
  if(shrine){
    useShrine(shrine);pressed.KeyE=false;
    if(mode!=='play')return;
  }
  if(!wellTravel){
    if(dungeonEncounter.parasite)parasiteVisualAge++;
    const parasite=encounters.stepParasite(dungeonEncounter);
    if(parasite){
      if(encounterHurt(false,encounters.parasiteRules.damage))return;
      parasitePainFrames=16;parasiteFlashFrames=24;
      persistTemple();
    }
  }
  if(wellTravel){
    if(wellTravel.physical){stepWellAscent();return;}
    wellTravel.position+=wellTravel.direction*WELL_TRANSIT_SPEED;
    if(wellTravel.position>=WELL_DEPTH||wellTravel.position<=0)finishWellTravel(wellTravel.direction);
    return;
  }
  if(hitTimer>0)hitTimer--;
  if(burst>0)burst--;
  if(finishedBalloon&&++finishedBalloon.age>=28){
    finishedBalloon=null;
    collectInflatedBalloon(true);
  }
  if(inflating){
    if(scene==='hall'&&updateSurfaceSwarms())return;
    if(inFinalShaft()){stepShaftPunches(p.x,p.y);if(!inflating){pressed={};return;}}
    updateInflate();pressed={};return;
  }
  if(swordVisual>0)swordVisual--;
  if(hammerVisual>0)hammerVisual--;
  let platforms=underground, previousButtonY;
  const oldDeckY=new Map();
  if(scene==='hall'){
    previousButtonY=surface.controls.map(control=>surface.buttonY(control,surfaceState));
    updateSurfaceHammer();
    if(mode!=='play')return;
    const platform=surfaceState.platform;
    const previousPlatformY=platform.y, previousCrusherY=surface.crusherDeck(surfaceState).y;
    const previousPressDirection=surfaceState.crusher.direction;
    const east=dungeonEncounter.swarms[1];
    const previousMechanism=mechanismPositions();
    surface.step(surfaceState,{x:p.x,y:p.y,height:player.h,halfWidth:player.w/2},
      east.defeated?null:{x:east.x,y:east.y,height:scarabHitHeight,halfWidth:encounters.swarmHalfWidth});
    syncMechanismMotion(previousMechanism,mechanismPositions());
    if(previousMechanism.crusher<floor&&surfaceState.crusher.bottom>=floor)
      sfxPlay('bossWallImpact',{vol:.85});
    const crusherDeck=surface.crusherDeck(surfaceState);
    oldDeckY.set(platform,previousPlatformY);
    oldDeckY.set(crusherDeck,previousCrusherY);
    const buttonIndex=surface.controls.findIndex(control=>control.id===surfaceState.standingOn);
    if(p.ground&&buttonIndex>=0){
      p.y=surface.buttonY(surface.controls[buttonIndex],surfaceState);
    }else if(p.ground){
      for(const [deck,previousY] of oldDeckY){
        if(Math.abs(p.y-previousY)<.5&&p.x>deck.x-9&&p.x<deck.x+deck.w+9){
          p.y=deck.y;
          break;
        }
      }
    }
    platforms=[...hallPlatforms,platform,crusherDeck];
    if(surface.crushScarab(surfaceState,dungeonEncounter.swarms[0],encounters.swarmHalfWidth)){
      const crushed=dungeonEncounter.swarms[0];
      crushed.crushedAt=t;crushed.crushX=crushed.x;crushed.crushY=crushed.y;
      crushed.crushFace=crushed.face;
      crushed.crushCenterX=scarabVisibleCenter(crushed);
      if(scarabLesson==='chase'&&(lessonSwarmId??'west')==='west')finishScarabEscape();
      if(!templeState().crusherHitSeen)crusherKnowledgePending='hit';
      sfxPlay('hammerHit');
    }
    if(crusherKnowledgePending!=='hit'&&previousPressDirection===1&&surfaceState.crusher.direction===-1&&
       surface.crusher.right>=cam&&surface.crusher.left<=cam+W&&!templeState().crusherSeen){
      crusherKnowledgePending='empty';
    }
    const crushedAt=dungeonEncounter.swarms[0].crushedAt;
    if(crusherKnowledgePending&&(crushedAt===undefined||t-crushedAt>=36)){
      const hit=crusherKnowledgePending==='hit';
      crusherKnowledgePending=false;
      templeState().crusherSeen=true;
      if(hit)templeState().crusherHitSeen=true;
      persistTemple();
      if(hit){
        dialog('小V',[rpgLine('surprised','原來可以這樣壓扁聖甲蟲!!')],[],'crusher-hit');
        return;
      }
      dialog('小V',[rpgLine('surprised','咦！這個{g:機關}會快速下壓耶！'),
        rpgLine('confused','會有什麼用呢……？')],[],'crusher-first');
      return;
    }
  }
  if(inFinalShaft()&&(shaftClimb||shaftLadderNear(p.x,p.y))&&updateShaftClimb()){
    cam+=(templeCameraX()-cam)*.12;camY+=(shaftCameraY()-camY)*.16;pressed={};frameCount++;return;
  }
  if(inFinalShaft()&&p.ground)shaftFallOrigin=p.y;
  if(pressed.inflate&&keys.inflate&&!shaftKnockFrames){beginInflate();if(inflating){pressed={};return}}
  if(pressed.float&&!attached&&!shaftKnockFrames)startFlight();
  const checking=parasiteInspectFrames>0&&!!dungeonEncounter.parasite;
  if(checking&&--parasiteInspectFrames===0&&showScarabInfectionDetails())return;
  const blocking=umbrellaBlocking(), staggered=parasitePainFrames>0||checking;
  const knocked=inFinalShaft()&&shaftKnockFrames>0;
  p.vx=knocked?shaftKnockDir*(shaftKnockFrames>8?8.4:5.5):blocking||staggered?0:horizontalInput()*3.8;
  if(knocked)shaftKnockFrames--;
  if(currentGear()[0]==='umbrella'&&p.ground&&p.vx)c2Umb.runStep++;
  else c2Umb.runStep=0;
  if(wellFlying&&p.vx&&p.y>=380)wellFlying=false;
  p.run=!!p.vx;
  if(p.vx&&!knocked)p.face=Math.sign(p.vx);
  const oldY=p.y, oldX=p.x;
  const escapeLeap=scene==='hall'&&scarabLesson==='chase'&&encounters.escapeJump(p,HALL_EXIT,p.vx<0);
  if(!knocked&&!blocking&&!staggered&&(pressed.Space||pressed.ArrowUp||escapeLeap)&&p.ground&&!attached){p.vy=-11.4;p.ground=false;sound('player_jump')}
  p.x=Math.max(wellFlying?START-86:24,Math.min(wellFlying?START+86:scene==='hall'?HALL_END-30:5400,p.x+p.vx));
  // Do not let players leave the raised shaft through its side wall. The
  // lower opening is still freely walkable in both directions.
  if(scene==='under'&&oldX>=EXIT_SHAFT.left&&oldY<155)
    p.x=Math.max(EXIT_SHAFT.left+TORCH_SUPPORT_WIDTH+9,Math.min(EXIT_SHAFT.right-TORCH_SUPPORT_WIDTH-9,p.x));
  // Do not advance sideways into a lower solid ceiling; altitude changes
  // from gas loss are handled by the shared bounded vertical step instead.
  if(scene==='under'&&terrainFlightCeiling(p.x)>terrainFlightCeiling(oldX)&&p.y<terrainFlightCeiling(p.x))p.x=oldX;
  const top=terrainFlightCeiling();
  if(!advanceFloatMotion(top)){
    p.vy=Math.min(12,p.vy+.55);
    if(currentGear()[0]==='umbrella'&&p.vy>0)p.vy=withNativePose(()=>{
      c2UmbrellaFallCap();
      return player.vy;
    });
    p.y=Math.max(top,p.y+p.vy);
  }
  // An actual flight can reach above its launch deck. Remember its high
  // point for a subsequent hay landing, without treating ordinary jumps
  // or platform-to-platform drops as the special Hurt.
  if(inFinalShaft()&&wear)shaftFallOrigin=Math.min(shaftFallOrigin??p.y,p.y);
  if(scene==='under'&&landed)p.x=crossingWall(oldX,p.x,p.y);
  if(scene==='hall'){
    p.x=surface.crossGate(surfaceState,oldX,p.x,p.y,player.h,player.w/2);
  }
  p.ground=false;
  const button=scene==='hall'&&surface.buttonContact(surfaceState,p,oldY,previousButtonY);
  if(scene==='hall'&&!button)surfaceState.standingOn=null;
  if(button){
    p.y=button.y;
    p.vy=0;
    p.ground=true;
    if(button.entered)sound('player_land');
  }
  for(const platform of p.ground?[]:platforms){
    const landingY=Math.max(oldDeckY.get(platform)??platform.y,platform.y);
    if(p.x>platform.x-9&&p.x<platform.x+platform.w+9&&oldY<=landingY+.5&&p.y>=platform.y&&p.vy>=0){
      if(inFinalShaft()&&shaftFallHurt(shaftFallOrigin,platform.y)){
        playHayLanding();
        shaftNoDamageHurt('乾草接住了小V！',false);
      }else if(platform.y===WELL_HAY_TOP&&p.vy>.55)playHayLanding();
      else if(p.vy>5)sound('player_land');
      p.y=platform.y;
      p.vy=0;
      p.ground=true;
      if(inFinalShaft())shaftFallOrigin=p.y;
      break;
    }
  }
  if(inFinalShaft())stepShaftPunches(oldX,oldY);
  if(scene==='hall'){
    if(p.x>=HALL_SHAFT.left&&p.x<=HALL_SHAFT.right&&p.y>floor+30){enterFinalShaftFromHall();return;}
    const atWell=p.x>=HALL_TRAP-10&&p.x<=HALL_EXIT;
    if(scarabLesson==='chase'&&atWell&&p.y>floor+1&&p.vy>0){
      p.x=HALL_EXIT+14;p.y=floor;p.vy=0;p.ground=true;
      const swarm=dungeonEncounter.swarms[0];
      swarm.x=Math.max(swarm.x,p.x+105);
      pressed={};
      return;
    }
    if(!templeState().wellOpened&&atWell&&oldY<=floor+1&&p.y>floor+1&&p.vy>0){
      openWellFor('trap');
      persistTemple();
      sfxPlay('c35TrapBreak');
      dialog('小V',[rpgLine('shocked','哇啊啊啊！腳下竟然有個陷阱！')],[],'trap',()=>{
        play();
        enterWell();
      });
      return;
    }
    if(templeState().wellOpened&&atWell&&p.y>floor+12){
      enterWell();
      return;
    }
    if(p.y>565){moveToSafe(surface.lift.x-145);return;}
    if(updateSurfaceSwarms())return;
    const weak=pressed.KeyE&&nearWeakGuard();
    if(weak){installGuardBalloon(weak);pressed.KeyE=false;}
    if(updateSurfaceGuards()||showGuardVictory())return;
    if(tutorialTank&&!tutorialShown&&p.ground&&!attached){
      tutorialShown=true;
      teachInflation();
      return;
    }
    collectHallHydrogen();
if(hallFloatLesson())return;
    collectTempleRoundPickups();
    for(const a of hallExtraCoins)if(!seen.has(a)&&Math.abs(a.x-p.x)<32&&Math.abs(a.y-p.y+30)<56){seen.add(a);collectedCoins.set(a,1);score++;persistTemple();sound('coin');}
    collectHallHeartPatches();
    const treasures=bringBalloonDog?hallTreasures:hallNotes;
    const treasure=treasures.filter(availableTempleTreasure)
      .sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x))[0]||null;
    checkTempleTreasure(treasure);
    if(!bringBalloonDog&&!rpgActive)collectHallCylinder();
    if(mode!=='play'||gameState!=='playing'||rpgActive)return;
    if(p.x>=surface.gate.x)prepareSurfaceArt();
    if(p.ground&&p.x>=surface.goal)win();
  }
  if(scene==='under'){
    if(!landed){
      p.x=START;
      if(p.ground){
        landed=true;
        if(!landingDialog&&!templeState().firstLandingSeen)landingTalk();
        else notify('再次抵達古井底部');
      }
    }
    if(landed&&mode==='play'){
      if(p.y>565)lose('掉入深坑，回到安全點！');
      if(!fireCheckpoint&&p.x>=FIRE_RETRY&&p.x<FIRE_START&&p.ground){
        fireCheckpoint=true;
        checkpoint={x:FIRE_RETRY,y:floor};

      }
      heatCheck(oldY,oldX);
      if(mode!=='play'||scene!=='under')return;
      collectTempleRoundPickups();
      if(tutorialTank&&!tutorialShown&&p.ground&&!attached){
        tutorialShown=true;
        teachInflation();
        return;
      }
      const treasure=items.filter(availableTempleTreasure)
        .sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x))[0]||null;
      checkTempleTreasure(treasure);
      if(treasure&&!treasure.noteId&&dogNoseLevel>0&&!discoveries.has(treasure))discoveries.set(treasure,t+30);
      for(const a of items){
        if(a.type!=='coin'||seen.has(a)||Math.abs(a.x-p.x)>=32||Math.abs(a.y-p.y+30)>=56)continue;
        if(a.coinBag){
          const remaining=coinValue(a);
          if(remaining){
            offerDiceReward({id:a.diceId||'3-5:west-coin-bag',coin:a,coins:remaining,isClaimed:()=>seen.has(a),
              pendingStageRoll:()=>templeState().pendingShaftDice?.[a.diceId||'3-5:west-coin-bag'],
              saveStageRoll:rolls=>{(templeState().pendingShaftDice??={})[a.diceId||'3-5:west-coin-bag']=rolls;persistTemple();},
              claimStageReward:amount=>{
              if(seen.has(a))return false;
              seen.add(a);collectedCoins.set(a,amount);score+=amount;
              if(templeState().pendingShaftDice)delete templeState().pendingShaftDice[a.diceId||'3-5:west-coin-bag'];
              persistTemple();
              notify('金幣包！金幣 +'+amount);return true;
            }});
            if(rpgActive){keys={};pressed={};return;}
          }else seen.add(a);
          continue;
        }
        seen.add(a);
        const remaining = coinValue(a);
        if (!remaining) continue;
        collectedCoins.set(a,remaining);
        score+=remaining;
        persistTemple();
        sound('coin');
      }
      if(mode!=='play'||gameState!=='playing')return;
      if(p.x>=3550&&p.x<3910&&p.ground){
        checkpoint={x:3700,y:470};
      }
      if(p.x>=4690&&p.ground){checkpoint={x:4780,y:470}}
      const atVendor=Math.abs(p.x-SHOP)<110&&p.y>350;
      const automaticVendor=!templeState().vendorMet||(templeState().accidents?.U&&!templeState().vendorConfronted);
      if(atVendor&&(pressed.KeyE||automaticVendor))merchant();
      else if(pressed.KeyE&&nearGroundObject(WELL_BOARD_X))openFlightGuide();
      else if(pressed.KeyE&&needsResupply()){
        dialog('返回攤販補給','空飄氣球與可用的充氣材料已耗盡。',[['回攤販',()=>{
          checkpoint={x:SHOP,y:floor};
          moveToSafe(SHOP);
          cam=SHOP-380;camY=0;
          play();
        }],['繼續探索',play]]);
      }
      else if(p.x>=EXIT_SHAFT.goalX&&p.ground&&p.y===EXIT_SHAFT.ledgeY){
        beginShaftExit();return;
      }
    }
  }
  if(!shaftClimb&&!shaftExitTravel&&!hallExitTravel){dog.x+=(p.x-p.face*46-dog.x)*.12;dog.y+=(p.y-dog.y)*.17;dog.face=p.face;}
  cam+=(templeCameraX()-cam)*.12;
  camY+=(shaftCameraY()-camY)*.16;
  if(flash>0)flash--;
  frameCount++;
  pressed={};
}
function rect(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}function line(x1,y1,x2,y2,col,width=1){g.strokeStyle=col;g.lineWidth=width;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke()}function ellipse(x,y,rx,ry,col){g.fillStyle=col;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill()}function txt(s,x,y,size=14,col='#f6dfac',align='center'){g.font='bold '+size+'px "Noto Sans TC","Microsoft JhengHei",sans-serif';g.textAlign=align;g.fillStyle=col;g.fillText(s,x,y)}
// Source crop origins and scale from the existing 300px-wide temple WebP copies.
const templeDogCrops={
  idle:['dog_idle',79,142,373],run1:['dog_run_01',3,68,445],
  run2:['dog_run_02',15,72,410],run3:['dog_run_03',23,54,423],
  run4:['dog_run_04',22,77,455]
};
const templeDogFallbackTilts={jump:-.26,fall:.28,hurt:.1,attack:-.11};
function drawTempleDogFallback(pose){
  const anchor=getDogWorldAnchor(),dir=anchor.right?1:-1;
  const k=DOG_ART.scale;
  dogLastDraw={mode:'temple-fallback',pose:pose.key,state:pose.state,
    x:anchor.x,y:anchor.y,facingRight:anchor.right};
  if(pose.state==='hurt'&&isPlayerHurtBlinkHidden())return;
  if(player.onGround)ellipse(anchor.x+dir*4*k/.16,anchor.y-1,26*k/.16,4.5*k/.16,'rgba(40,20,10,0.28)');
  g.save();
  g.translate(anchor.x,anchor.y);
  g.scale(dir,1);
  const crop=templeDogCrops[pose.key];
  if(crop&&assetReady(img[crop[0]])){
    const [key,left,top,width]=crop, art=img[key], source=DOG_ART_SRC[pose.key];
    g.drawImage(art,(left-source.collarX)*k,(top-source.feetY)*k,
      width*k,art.naturalHeight/art.naturalWidth*width*k);
  }else{
    const tilt=templeDogFallbackTilts[pose.state]||0;
    const stride=pose.state==='run'?Math.sin((pose.frame||1)*Math.PI/2):0;
    g.scale(k/.16,k/.16);
    g.translate(0,-Math.abs(stride)*4);
    g.rotate(tilt+stride*.15);
    if(pose.state==='hurt')g.scale(1.12,.65);
    drawBalloonDog(0,-12);
    if(pose.state==='attack')drawDogAngerMark(12,-34,12);
  }
  g.restore();
}
function drawTempleDog(pose,ground){
  if(!bringBalloonDog)return;
  const priorMode=dogArtModeLock,priorHeroKey=_heroLastArtKey;
  try{
    _heroLastArtKey=hammerVisual?'hammerAttack':swordVisual?'swordAttack':'';
    withNativePose(()=>{
      const dogPose=getDogPoseKey();
      if(getDogArtImg(dogPose.key)){
        dogArtModeLock='sprite';
        drawCompanionDog(0,dogPose);
      }else drawTempleDogFallback(dogPose);
    },{...pose,ground,invincible:flash?flash+55:0});
  }finally{
    dogArtModeLock=priorMode;
    _heroLastArtKey=priorHeroKey;
  }
}
function sprite(k,x,y,h,face=1){let i=img[k];if(!i||!i.complete||!i.naturalWidth)return;let w=h*i.width/i.height;g.save();g.translate(x,y);g.scale(face,1);g.drawImage(i,-w/2,-h,w,h);g.restore()}
function layer(k,s){let i=img[k];if(!i||!i.complete||!i.naturalWidth)return;let w=960,h=540,x=-(cam*s)%w;g.drawImage(i,x,0,w,h);g.drawImage(i,x+w,0,w,h)}
function assetReady(image){return image?.complete&&image.naturalWidth>0}
// ART-A17 extends in one direction. Crop only the transparent vertical margin.
const {top:GROUND_ART_TOP,height:GROUND_ART_HEIGHT,drawHeight:GROUND_DRAW_HEIGHT,scale:STONE_ART_SCALE}=surface.ground;
function drawTerrainStrip(x,y,w,leftEdge=false,rightEdge=false,alignRight=false){
  if(w<=0)return;
  const seamless=img.groundCenter;
  const hasSeamless=assetReady(seamless);
  const middle=hasSeamless?seamless:img.sandstone_middle;
  const cliff=img.sandstone_cliff;
  if(!assetReady(middle)){stone(x,y,w,100,true);return;}
  const height=GROUND_DRAW_HEIGHT;
  const sourceTop=hasSeamless?GROUND_ART_TOP:0;
  const sourceHeight=hasSeamless?GROUND_ART_HEIGHT:middle.naturalHeight;
  const width=middle.naturalWidth*height/sourceHeight;
  // The first four rows of A17 contain a near-white stock matte. Draw
  // from the first stone row at the standing line without scaling the tile.
  const skip=hasSeamless?surface.ground.matte:0;
  const visibleHeight=height-skip*STONE_ART_SCALE;
  const edge=assetReady(cliff)?Math.min(Math.floor(w/3),80):0;
  const from=x+(leftEdge?edge:0), to=x+w-(rightEdge?edge:0);
  g.save();
  g.beginPath();g.rect(from,y,to-from,height);g.clip();
  // The tile along the left well wing must end with ART-A17's right edge.
  const start=alignRight ? to-Math.ceil((to-from)/width)*width : from;
  for(let at=start;at<to-.001;at+=width){
    g.drawImage(middle,0,sourceTop+skip,middle.naturalWidth,sourceHeight-skip,at,y,width,visibleHeight);
  }
  g.restore();
  if(leftEdge&&edge){
    g.save();g.translate(from,y);g.scale(-1,1);
    g.drawImage(cliff,0,0,edge,height);g.restore();
  }
  if(rightEdge&&edge)g.drawImage(cliff,to,y,edge,height);
}
function wellEntranceFrame(){
  const official=img.wellEntrance;
  if(assetReady(official)){
    const trim=ORIGINAL_WELL_OPENING-(HALL_EXIT-HALL_TRAP);
    return {image:official,width:official.naturalWidth*STONE_ART_SCALE-trim,trim,
      height:official.naturalHeight*STONE_ART_SCALE,top:GROUND_ART_TOP*STONE_ART_SCALE,overlap:0};
  }
  const legacy=img.well_cap;
  return {image:legacy,width:LEGACY_WELL_CAP_WIDTH,
    height:assetReady(legacy)?LEGACY_WELL_CAP_WIDTH*legacy.naturalHeight/legacy.naturalWidth:281,
    top:LEGACY_WELL_CAP_LIP,overlap:18};
}
function drawHallGround(center,y,left,right,isCovered,showGroundEnds=false){
  const {image,width,height,top,overlap,trim}=wellEntranceFrame();
  const x=center-width/2;
  const end=x+width;
  if(!showGroundEnds||overlap||!surface.drawFloor(g,img,left,y,x-left,'west')){
    drawTerrainStrip(left,y,x-left+overlap,false,false,!overlap);
  }
  if(!showGroundEnds||overlap||!surface.drawFloor(g,img,end,y,right-end,'liftBank')){
    drawTerrainStrip(end-overlap,y,right-end+overlap);
  }
  // Keep the original A17 shaft and wings. The A09 straw is the only
  // layer covering the opening until the trap is triggered.
  if(assetReady(image)){
    if(trim){
      const half=width/2, sourceHalf=half/STONE_ART_SCALE;
      const matte=surface.ground.matte;
      const matteY=GROUND_ART_TOP+matte;
      // Lift the first colored row only along the abutting stone wings.
      // The oval rim and shaft retain their original source coordinates.
      for(const [sourceX,destX,wingLeft] of [[0,x,true],[image.naturalWidth-sourceHalf,center,false]]){
        const wingWidth=Math.min(330,sourceHalf);
        const wingX=wingLeft?sourceX:sourceX+sourceHalf-wingWidth;
        const wingAt=wingLeft?destX:destX+half-wingWidth*STONE_ART_SCALE;
        const shaftWidth=sourceHalf-wingWidth;
        g.drawImage(image,wingLeft?sourceX+wingWidth:sourceX,0,shaftWidth,image.naturalHeight,
          wingLeft?destX+wingWidth*STONE_ART_SCALE:destX,y-top,shaftWidth*STONE_ART_SCALE,height);
        g.drawImage(image,wingX,matteY,wingWidth,image.naturalHeight-matteY,
          wingAt,y,wingWidth*STONE_ART_SCALE,(image.naturalHeight-matteY)*STONE_ART_SCALE);
      }
    }else g.drawImage(image,x,y-top,width,height);
  }
  if(isCovered&&assetReady(img.well_hay_cover)){
    const cover=img.well_hay_cover;
    const aperture=trim?ORIGINAL_WELL_OPENING-trim:WELL_COLUMN_WIDTH;
    const coverWidth=aperture+70;
    const coverHeight=coverWidth*cover.naturalHeight/cover.naturalWidth;
    g.drawImage(cover,center-coverWidth/2,y-coverHeight*.38,coverWidth,coverHeight);
  }
}
function stone(x,y,w,h,under){
  const art=img.temple_approved;
  if(under&&assetReady(art)&&h>0){
    g.save();
    g.beginPath();g.rect(x,y,w,h);g.clip();
    for(let row=0;row<h;row+=78){
      for(let col=0;col<w;col+=148)g.drawImage(art,482,687,296,156,x+col,y+row,148,78);
    }
    g.restore();
    return;
  }
let grad=g.createLinearGradient(0,y,0,y+h);grad.addColorStop(0,under?'#9e794e':'#e6bc80');grad.addColorStop(.18,under?'#735b43':'#be8b54');grad.addColorStop(1,under?'#292d35':'#967052');rect(x,y,w,h,grad);rect(x,y,w,5,under?'#cfab72':'#f5d59d');for(let r=0;r<Math.ceil(h/28);r++){let yy=y+8+r*28;line(x,yy,x+w,yy,'#392f2a88',1);for(let j=x+(r%2)*35;j<x+w;j+=70){line(j,yy,j,Math.min(y+h,yy+28),'#3c332b78',1)}}}
function setShaftFireMusicDuck(strength){
  const track=templeMusic.get('under');
  if(track)track.volume=CHAPTER3_BGM_VOLUME*(1-.25*strength);
}
function stopShaftFireAudio(){
  sfxLoop('c35ShaftFire',false);shaftFireAudioBurst=null;
  setShaftFireMusicDuck(0);
}
function shaftFireSoundCue(){
  const ear=p.y-62;
  for(const site of shaftFireSites){
    const state=shaftFireState(site),frame=shaftFireFrame(state.phase);
    if(state.state!=='burning'||!frame?.visible||!assetReady(img[frame.key]))continue;
    const b=shaftFireBounds(site);
    const dx=p.x-Math.max(b.left,Math.min(b.right,p.x)),dy=ear-Math.max(b.top,Math.min(b.bottom,ear));
    const distance=Math.hypot(dx,dy),strength=Math.max(0,Math.min(1,(480-distance)/300));
    if(!strength)continue;
    const envelope=({'a58FX-end-01':1,'a58FX-end-02':.78,'a58FX-end-03':.5,'a58FX-end-04':.22})[frame.key]??1;
    return {id:site.id+':'+state.cycle,strength:strength*envelope,
      offset:9.15+(state.phase-SHAFT_FIRE.warning)/60};
  }
  return null;
}
function syncShaftFireAudio(playing){
  const cue=playing&&!screenFreezeForTest&&!shaftExitTravel&&!hallExitTravel&&sfxCanPlay()?shaftFireSoundCue():null;
  if(!cue){if(shaftFireAudioBurst!==null||SFX.loops.c35ShaftFire)stopShaftFireAudio();return;}
  const key='c35ShaftFire';
  if(shaftFireAudioBurst!==cue.id){stopShaftFireAudio();shaftFireAudioBurst=cue.id;}
  let loop=SFX.loops[key];
  if(!loop){
    const scales=SFX.loopGainMul??={};
    scales[key]=cue.strength; // start at the audible gain immediately, not .001
    sfxLoop(key,true,{offset:cue.offset});
    delete scales[key];loop=SFX.loops[key];
  }
  if(loop){
    loop.g.gain.setTargetAtTime(sfxVol(key)*cue.strength,SFX.ctx.currentTime,.018);
    setShaftFireMusicDuck(SFX.muted||SFX.volume===0?0:cue.strength);
  }
}
function syncTorchAudio(playing){
  const shaft=playing&&!wellTravel&&inFinalShaft();
  syncShaftFireAudio(shaft);
  if(shaft){sfxLoop('c35Torch',false);return;}
  let distance=Infinity;
  if(playing&&wellTravel){
    const feet=wellTravelerFeet(wellTravel.position);
    const offset=wellTravel.physical?feet-p.y:WELL_DEPTH-wellTravel.position;
    const ear=feet-62;
    for(const {level} of WELL_HEAT)distance=Math.min(distance,
      Math.hypot(WELL_TORCH_INSET,ear-(level-111+offset)));
  }else if(playing&&scene==='under'){
    const ear=p.y-62;
    for(const flame of [FIRE_TORCH,...flames])distance=Math.min(distance,
      Math.hypot(p.x-flame.x,ear-(flame.y-29)));
    for(const {level,side} of WELL_HEAT)distance=Math.min(distance,
      Math.hypot(p.x-(START+side*WELL_TORCH_INSET),ear-(level-111)));
    for(const {left,right} of FIRE_PITS){
      const nearestX=Math.max(left+FIRE_PIT_MARGIN,Math.min(right-FIRE_PIT_MARGIN,p.x));
      distance=Math.min(distance,Math.hypot(p.x-nearestX,ear-(FIRE_PIT_CONTACT_Y-22)));
    }
  }
  if(playing&&scene==='hall'&&!wellTravel){
    for(const {torch} of dungeonEncounter.guards)distance=Math.min(distance,Math.hypot(p.x-torch.x,p.y-62-(torch.y-29)));
  }
  const strength=Math.min(1,Math.max(0,(360-distance)/270));
  const key='c35Torch';
  let loop=SFX.loops[key];
  if(!playing||(!strength&&(!loop||loop.g.gain.value<.002))){
    sfxLoop(key,false);
    return;
  }
  if(!loop){
    const scales=SFX.loopGainMul??={};
    scales[key]=.001; // start near silence to avoid a loud first frame at the edge
    sfxLoop(key,true);
    delete scales[key];
    loop=SFX.loops[key];
  }
  if(loop){
    const gain=loop.g.gain;
    const target=sfxVol(key)*strength*strength;
    gain.setTargetAtTime(target,SFX.ctx.currentTime,.075);
  }
}
function wallTorch(x,y,side,frameOffset){
  const art=img.temple_torch;
  if(!assetReady(art)&&(!assetReady(img.wallTorch)||!assetReady(img.torchFlame))){torch(x,y);return}
  const phase=t*.14+x*.013;
  g.save();g.translate(x,y-TORCH_FLAME.bowlOffset);g.scale(side,1);
  const glow=g.createRadialGradient(0,-12,2,0,-12,56+4*Math.sin(phase));
  glow.addColorStop(0,'#ffa43a66');glow.addColorStop(1,'#ffb44900');
  rect(-62,-74,124,124,glow);
  if(assetReady(img.wallTorch)){
    const width=TORCH_DRAW_HEIGHT*img.wallTorch.naturalWidth/img.wallTorch.naturalHeight;
    g.drawImage(img.wallTorch,-TORCH_MOUNT_OFFSET,-3,width,TORCH_DRAW_HEIGHT);
  }else{
    g.drawImage(art,65,472,438,300,-70,0,92,63);
  }
  if(assetReady(img.torchFlame)){
    const frame=flameFrame(frameOffset);
    const {cell,columns,scale,anchorX,anchorY}=TORCH_FLAME;
    g.drawImage(img.torchFlame,(frame%columns)*cell,Math.floor(frame/columns)*cell,cell,cell,
      -anchorX*scale,-anchorY*scale,cell*scale,cell*scale);
  }else{
    g.save();
    g.rotate(Math.sin(phase)*.08);g.scale(1+.065*Math.sin(phase*.77),1+.09*Math.sin(phase));
    g.drawImage(art,314,255,157,216,-17,-46,34,46);
    g.restore();
  }
  g.restore();
}
function torch(x,y){let glow=g.createRadialGradient(x,y-20,0,x,y-20,95);glow.addColorStop(0,'#ffb44966');glow.addColorStop(1,'#ffb44900');rect(x-95,y-115,190,190,glow);rect(x-4,y-12,8,34,'#ad7950');ellipse(x,y-13,11,5,'#e1b66d');g.beginPath();g.moveTo(x-8,y-14);g.quadraticCurveTo(x-14,y-29,x+Math.sin(t*.2)*6,y-48);g.quadraticCurveTo(x+16,y-24,x+7,y-14);g.fillStyle='#ff9d36';g.fill();ellipse(x,y-21,4,11,'#fff2a0')}
function drawGroundFire(left,right){
  const {firePitLeft:leftArt,firePitMiddle:middle,firePitRight:rightArt}=img;
  const spanWidth=right-left;
  if([leftArt,middle,rightArt].every(assetReady)){
    // Only the recessed sides enter the gap. Safe footing still starts at y=470.
    const edge=spanWidth*.22;
    const depth=H-floor;
    g.drawImage(leftArt,420,44,253,422,left,floor,edge,depth);
    g.drawImage(middle,0,44,605,422,left+edge,floor,spanWidth-2*edge,depth);
    g.drawImage(rightArt,0,44,253,422,right-edge,floor,edge,depth);
  }else{
    stone(left,floor,spanWidth,H-floor,true);
    rect(left,floor,spanWidth,FIRE_PIT_CONTACT_Y-floor,'#24160e5e');
  }
  const sheet=img.groundFire;
  if(!assetReady(sheet)){
    for(let x=left+12;x<right;x+=28)torch(x,494);
    return;
  }
  const {width,height,columns,anchorY,bodyWidth,scaleY}=GROUND_FIRE;
  const span=right-left-2*FIRE_PIT_MARGIN;
  const strips=Math.ceil(span/155);
  const stripWidth=span/strips;
  const drawWidth=stripWidth*width/bodyWidth;
  for(let index=0;index<strips;index++){
    const frame=flameFrame(left%6+index*2);
    const center=left+FIRE_PIT_MARGIN+(index+.5)*stripWidth;
    g.drawImage(sheet,(frame%columns)*width,Math.floor(frame/columns)*height,width,height,
      center-drawWidth/2,FIRE_PIT_CONTACT_Y-anchorY*scaleY,drawWidth,height*scaleY);
  }
}
function dungeon(){let gr=g.createLinearGradient(0,0,0,540);gr.addColorStop(0,'#151f2b');gr.addColorStop(.7,'#3c3939');gr.addColorStop(1,'#171d28');rect(0,0,960,540,gr);g.save();
const art=img.temple_approved;
if(assetReady(art)){
  const tile=568, offset=-(cam*.28)%tile;
  for(let n=-1;n<3;n++){
    g.save();g.translate(offset+n*tile,0);
    if(n%2!==0){g.translate(tile,0);g.scale(-1,1)}
    g.drawImage(art,397,100,666,585,0,0,tile,501);g.restore();
  }
}else{g.globalAlpha=.94;layer(img.dungeon_bg?'dungeon_bg':'chapter3_temple_bg_mid',.24)}
g.restore();if(!img.dungeon_bg)for(let x=-(cam*.55)%240-240;x<1100;x+=240){rect(x+10,0,220,460,'#2a2e3b55');g.strokeStyle='#8d76504d';g.lineWidth=10;g.beginPath();g.moveTo(x+30,410);g.lineTo(x+30,180);g.quadraticCurveTo(x+120,62,x+210,180);g.lineTo(x+210,410);g.stroke();rect(x+20,410,30,40,'#61503b');rect(x+199,410,30,40,'#61503b');}if(!img.dungeon_bg)for(let x=-(cam*.35)%100-100;x<1050;x+=100)for(let y=15;y<520;y+=52){line(x+(y%2)*20,y,x+100,y,'#85704b24');line(x,y,x,y+52,'#80735520')}let fog=g.createLinearGradient(0,420,0,540);fog.addColorStop(0,'#131f2900');fog.addColorStop(1,'#111622bb');rect(0,420,960,120,fog)}
function balloon(x,y,color,tether=true){if(tether)line(x,y+21,x-3,y+50,'#d5c6a7',1.3);let gr=g.createRadialGradient(x-5,y-8,2,x,y,23);gr.addColorStop(0,'#fff4e1');gr.addColorStop(.22,color);gr.addColorStop(1,'#66394a');ellipse(x,y,18,23,gr);ellipse(x-7,y-9,4,6,'#ffffff88');g.fillStyle=color;g.beginPath();g.moveTo(x,y+20);g.lineTo(x-4,y+27);g.lineTo(x+4,y+27);g.fill()}
function mysteryBalloon(x,y){
  if(!assetReady(img.mysteryBalloon)){balloon(x,y,'#d5a46f');return;}
  line(x,y+18,x-3,y+50,'#d5c6a7',1.3);
  sprite('mysteryBalloon',x,y+22,47);
}
// The two tank soles were measured on their opaque pixels, not their canvas edges.
const tankSole={H:282/287,He:241/243};
function undergroundTankOffset(){return scene==='under'&&!wellTravel&&p.ground?standingSoleOffset():0;}
function tank(x,y,type,face){
  if(type!=='H'&&type!=='He')return;
  y+=undergroundTankOffset();
  if(assetReady(img['tank_'+type]))sprite('tank_'+type,x,y+59*(1-tankSole[type]),59,face);
}
function drawInflationBalloon(x,y,type,scale){
  sprite('ball_'+type,x,y,50*scale);
}
// ART-A35 and A19 anchors are source pixels. Scale against the accepted 410px idle.
const POSE_ART={
  floatPose:{x:205,y:457,sourceHeight:410,widthBasis:410,handX:285,handY:60},
  inflatePose:{x:221,y:400,sourceHeight:410,widthBasis:410},
  hero_hurt:{x:99,y:299,sourceHeight:343,widthBasis:410},
  hero_fall:{x:213,y:384,sourceHeight:426,widthBasis:426}
};
const standingHeroArt={size:410,left:110,top:13,right:265,sole:400};
function standingSoleOffset(){
  return (standingHeroArt.sole/standingHeroArt.size-HERO_FOOT_ANCHOR_Y)*player.w*HERO_DRAW_SCALE+HERO_DRAW_OFFSET_Y;
}
function heroPoseFrame(key,x,y,face){
  const art=img[key], pose=POSE_ART[key];
  const scale=player.w*HERO_DRAW_SCALE/pose.widthBasis * pose.sourceHeight/art.naturalHeight;
  return {art,pose,scale,x,y:y+standingSoleOffset(),face};
}
function drawHeroPose(key,x,y,face=1){
  if(!assetReady(img[key]))return false;
  const {art,pose,scale,y:feet}=heroPoseFrame(key,x,y,face);
  g.save();
  g.translate(x,feet);g.scale(face,1);
  g.drawImage(art,-pose.x*scale,-pose.y*scale,art.naturalWidth*scale,art.naturalHeight*scale);
  g.restore();
  return true;
}
function drawFloatPose(x,y,face){
  if(!drawHeroPose('floatPose',x,y,face))withNativePose(()=>drawPlayer(0));
}
function bundleArt(x,y,face,gas,count){
  const key='ball_'+gas;
  if(!assetReady(img[key])||!count)return;
  const {pose,scale,y:feet}=assetReady(img.floatPose)?heroPoseFrame('floatPose',x,y,face):
    {pose:{x:205,y:457,handX:285,handY:60},scale:.26,y};
  const gripX=x+face*(pose.handX-pose.x)*scale;
  const gripY=feet+(pose.handY-pose.y)*scale;
  const image=img[key], foil=gas==='U';
  // PNG/WebP source coordinates at the ties, measured against the actual alpha silhouettes.
  const knotX=foil?116:77, knotY=foil?231:144;
  const balloons=flight.visible(count,gas).map(([dx,dy,depth])=>{
    const k=(foil?45:50)*depth/image.naturalHeight;
    return {x:gripX+dx*face,y:gripY+dy,k};
  });
  return {gripX,gripY,balloons,image,knotX,knotY};
}
function accidentBounds(x,y,face,gas,count,extra){
  const b={left:x-48,right:x+48,top:y-145,bottom:y+5};
  if(assetReady(img.floatPose)){
    const frame=heroPoseFrame('floatPose',x,y,face);
    // A35 V1 visible bounding box on its 410×470 source, excluding transparent margins.
    const sx=frame.scale*frame.art.naturalWidth/410, sy=frame.scale*frame.art.naturalHeight/470;
    const left=x+face*(84-205)*sx, right=x+face*(302-205)*sx;
    Object.assign(b,{left:Math.min(left,right),right:Math.max(left,right),
      top:frame.y+(13-457)*sy,bottom:frame.y});
  }
  const bundle=bundleArt(x,y,face,gas,count);
  if(bundle){
    for(const {x:bx,y:by,k} of bundle.balloons){
      b.left=Math.min(b.left,bx-bundle.knotX*k);
      b.right=Math.max(b.right,bx+(bundle.image.naturalWidth-bundle.knotX)*k);
      b.top=Math.min(b.top,by-bundle.knotY*k);
      b.bottom=Math.max(b.bottom,by+(bundle.image.naturalHeight-bundle.knotY)*k);
    }
  }
  if(extra){
    b.left=Math.min(b.left,extra.left);b.right=Math.max(b.right,extra.right);
    b.top=Math.min(b.top,extra.top);b.bottom=Math.max(b.bottom,extra.bottom);
  }
  return b;
}
function drawBalloonBundle(x,y,face,gas,count){
  const bundle=bundleArt(x,y,face,gas,count);
  if(!bundle)return;
  const {gripX,gripY,balloons,image,knotX,knotY}=bundle;
  g.save();
  g.strokeStyle='#e6d8bb';
  g.lineWidth=1.05;
  g.lineCap='round';
  for(const {x:bx,y:by} of balloons){
    g.beginPath();
    g.moveTo(bx,by);
    g.bezierCurveTo(bx+(gripX-bx)*.32,by+11,gripX+face*2,gripY-14,gripX,gripY);
    g.stroke();
  }
  // The originals face the same way. Mirror positions and ties, not the artwork or its lighting.
  for(const {x:bx,y:by,k} of balloons){
    g.drawImage(image,bx-knotX*k,by-knotY*k,image.naturalWidth*k,image.naturalHeight*k);
  }
  g.restore();
}
function stall(x,y){
  const fixture=img.merchant_stall;
  const height=230;
  y+=standingSoleOffset(); // fixture opaque sole: 550/550; portrait stays behind the counter
  // A31/A32 share the same framing. Place the chest behind the transparent counter opening.
  sprite(vendorArt(),x+12,y-5,148);
  if(assetReady(fixture))sprite('merchant_stall',x,y,height);
  if(!vendorIncident){
    for(let i=0;i<3;i++)mysteryBalloon(x+117+i*14,y-138-i*10);
  }
}
function drawWellShaft(center,offset,bottom,inTransit=false){
  const tile=img.well_wall;
  if(!assetReady(tile))return;
  const height=Math.round(WELL_COLUMN_WIDTH*tile.naturalHeight/tile.naturalWidth);
  const cap=img.well_cap;
  const capHeight=assetReady(cap)?LEGACY_WELL_CAP_WIDTH*cap.height/cap.width:281;
  const entrance=inTransit?wellEntranceFrame():{top:LEGACY_WELL_CAP_LIP,height:capHeight};
  const first=WELL_TRANSIT_MOUTH-entrance.top+entrance.height-5;
  g.save();
  g.beginPath();g.rect(center-WELL_COLUMN_WIDTH/2,0,WELL_COLUMN_WIDTH,bottom);g.clip();
  for(let y=first-offset;y<Math.min(H,bottom);y+=height){
    if(y+height<0)continue;
    g.drawImage(tile,center-WELL_COLUMN_WIDTH/2,y,WELL_COLUMN_WIDTH,height+1);
    if(assetReady(img.well_inner)){
      // Keep the sandstone side bricks from the existing shaft strip.
      g.save();g.globalAlpha=.34;
      const inset=39,innerWidth=WELL_COLUMN_WIDTH-2*inset;
      g.translate(center-innerWidth/2,y+(Math.round((y+offset-first)/height)%2?height:0));
      if(Math.round((y+offset-first)/height)%2)g.scale(1,-1);
      g.drawImage(img.well_inner,0,0,innerWidth,height+1);
      g.restore();
    }
  }
  g.restore();
}
function drawWellTorches(center,offset=0){
  for(const {level,side} of WELL_HEAT){
    // The flame center aligns with the bottom of the bundle at its heat crossing.
    const y=level-82+offset;
    wallTorch(center+side*WELL_TORCH_INSET,y,-side,side<0?1:4);
  }
}
function drawCeiling(x,w,height){
  const {ceilingLeft:left,ceilingMiddle:middle,ceilingRight:right}=img;
  if(![left,middle,right].every(assetReady)){
    stone(x,0,w,height,true);
    rect(x,height-5,w,5,'#b28852');
    return;
  }
  const scale=height/354;
  const leftWidth=left.naturalWidth*scale;
  const rightWidth=right.naturalWidth*scale;
  const end=x+w-rightWidth;
  g.drawImage(left,x,0,leftWidth,height);
  for(let at=x+leftWidth;at<end;){
    const width=Math.min(middle.naturalWidth*scale,end-at);
    g.drawImage(middle,0,0,width/scale,354,at,0,width,height);
    at+=width;
  }
  g.drawImage(right,end,0,rightWidth,height);
}
function drawTorchSupport(x,height,topY=0){
  g.save();g.translate(0,topY);
  const {supportTop:top,supportMiddle:middle,supportBottom:bottom}=img;
  const w=TORCH_SUPPORT_WIDTH;
  if(![top,middle,bottom].every(assetReady)){
    stone(x,0,w,height,true);
    g.restore();return;
  }
  const capHeight=44;
  g.drawImage(top,x,0,w,capHeight);
  for(let y=capHeight;y<height-capHeight;){
    const widthScale=w/middle.naturalWidth;
    const segment=Math.min(middle.naturalHeight*widthScale,height-capHeight-y);
    g.drawImage(middle,0,0,middle.naturalWidth,segment/widthScale,x,y,w,segment);
    y+=segment;
  }
  g.drawImage(bottom,x,height-capHeight,w,capHeight);
  g.restore();
}
function drawPracticeSigns(){
  // A29 notice board: opaque feet end at row 648 of 667.
  const h=55,base=floor+standingSoleOffset(),bottom=base+h*(1-648/667);
  sprite('noticeBoard',WELL_BOARD_X,bottom,h);
  txt('飛出古井',WELL_BOARD_X,bottom-h*.45,16,'#51321d');
}

function drawWallMarkers(){
  // A29's existing small sign, drawn as one proportional image (no stretched post).
  // The official art inventory does not currently contain a blank wooden sign.
  const base=floor+standingSoleOffset(),w=126,h=w*570/788;
  WALLS.forEach(({x,height})=>{
    const center=x-70,bottom=base+h*(1-551/570),top=bottom-h;
    sprite('directionSign',center,bottom,h);
    txt('or',center,top+h*.48,14,'#633515');
    for(const [gas,dx] of [['H',-29],['He',31]]){
      sprite('ball_'+gas,center+dx-9,top+h*.54,19);
      txt(String(flight.wallCount(gas,height)),center+dx+8,top+h*.48,18,'#432512');
    }
  });
}

function drawPracticeWall(x,height){
  const art=img.trainingPillar,top=floor-height;
  if(!assetReady(art)){stone(x,top,WALL_WIDTH,height,true);return;}
  // A38 alpha bounds: x4..595, y2..868. Preserve the detailed cap/base,
  // adding full masonry courses for taller walls instead of stretching stone blocks.
  const k=WALL_WIDTH/592,cap=210*k,base=181*k;
  const bottom=floor+standingSoleOffset(),bodyH=bottom-top-cap-base;
  const courses=Math.max(2,Math.round(bodyH/(238*k)));
  g.drawImage(art,4,2,592,210,x,top,WALL_WIDTH,cap);
  for(let i=0;i<courses;i++){
    const sy=i%2?449:212,sh=i%2?239:237;
    g.drawImage(art,4,sy,592,sh,x,top+cap+i*bodyH/courses,WALL_WIDTH,bodyH/courses);
  }
  g.drawImage(art,4,688,592,181,x,bottom-base,WALL_WIDTH,base);
}
function drawAccidentHero(){
  const shot=accidentShot;
  const {step,parking}=shot;
  if(step.name==='blast'){drawFloatPose(shot.x,shot.y,shot.face);return;}
  if(step.name==='departure'||step.name==='transport'||step.name==='room'||
     step.name==='loading'&&step.progress>=.72)return;
  if(step.name==='loading'&&step.progress>.15)return;
  const settle=step.name==='hurt'?step.progress:1;
  const x=shot.x+(parking.rear-shot.x)*settle;
  const y=shot.y+(parking.y-shot.y)*settle;
  drawHeroPose('hero_hurt',x,y,shot.face);
}
function drawAccidentEffects(){
  if(!accidentShot)return;
  const {step,parking,elapsed,contact,face}=accidentShot;
  if(step.name==='blast'){accidentModel.drawBlast(g,img,contact,step.ms,accidentShot.blastSize);return;}
  if(!['arrival','loading','departure'].includes(step.name))return;
  accidentModel.drawVehicle(g,img,parking,step,cam,W,elapsed,(rear,progress)=>{
    if(progress>=.72)return;
    const load=Math.max(0,(progress-.28)/.44);
    const along=Math.min(1,load);
    const x=rear+parking.face*96*along;
    const feet=parking.y-25*Math.min(1,load*3);
    g.save();
    g.beginPath();
    const edge=rear+parking.face*26;
    if(parking.face>0)g.rect(edge-150,0,150,H);
    else g.rect(edge,0,150,H);
    g.clip();
    drawHeroPose('hero_hurt',x,feet,face);
    g.restore();
  });
}
// Reuse the approved flame atlas horizontally; dedicated jet/nozzle artwork is pending.
// The exact same rectangle drives visible flames, warning telegraph and contact.
// Temporary engineering visualization only; A57/A58/A59 will replace these layers.
// V2.1 approved Idle comparison: visible body/head-height ratio ≈ 2.48.
 // Use the actual standing visible height (not old rear-head width or old 625px sheet).
function shaftClimbScale(){return player.w*HERO_DRAW_SCALE/standingHeroArt.size*((standingHeroArt.sole-standingHeroArt.top)/2.48)/A57.headHeight;}
// Exact ART-A57-ladder-seam-fix manifest geometry. One uniform scale for
// every module and all three existing ladder instances. The 126 px
// outlet's visible span determines scale; middle pieces add two rungs.
const A57_LADDER_LAYOUT={width:887,top:1090,middle:442,bottom:826,
  topAlpha:190,bottomAlpha:824,rungPitch:221};
function officialLadderLayout(x,top,bottom){
  const m=A57_LADDER_LAYOUT,visibleBase=m.top-m.topAlpha+m.bottomAlpha;
  const k=126/visibleBase;
  const middleCount=Math.max(0,Math.round(((bottom-top)/k-visibleBase)/m.middle));
  const height=m.top+middleCount*m.middle+m.bottom;
  let y=bottom-(height-(m.bottom-m.bottomAlpha))*k;
  const parts=['Top',...Array(middleCount).fill('Middle'),'Bottom'];
  return parts.map(part=>{
    const h=m[part.toLowerCase()]*k;
    const pose={key:'a57Ladder'+part,x:x-m.width*k/2,y,w:m.width*k,h,k};
    y+=h;return pose;
  });
}
const a57LadderAssemblies=new Map();
function drawTempleLadder(x,top,bottom){
  const ready=['Top','Middle','Bottom'].every(part=>{
    const image=img['a57Ladder'+part];
    return assetReady(image)&&image.naturalWidth===A57_LADDER_LAYOUT.width&&image.naturalHeight===A57_LADDER_LAYOUT[part.toLowerCase()];
  });
  if(!ready)return; // never replace formal art with a procedural ladder
  const poses=officialLadderLayout(x,top,bottom),first=poses[0],id=poses.length;
  let canvas=a57LadderAssemblies.get(id);
  if(!canvas){
    // Stitch on the exact original integer-pixel edges before scaling once.
    // This prevents subpixel sampling from opening gaps between the modules.
    canvas=document.createElement('canvas');canvas.width=A57_LADDER_LAYOUT.width;
    canvas.height=poses.reduce((sum,pose)=>sum+img[pose.key].naturalHeight,0);
    const ctx=canvas.getContext('2d');let at=0;
    for(const pose of poses){const part=img[pose.key];ctx.drawImage(part,0,at);at+=part.naturalHeight;}
    a57LadderAssemblies.set(id,canvas);
  }
  g.drawImage(canvas,first.x,first.y,first.w,canvas.height*first.k);
}
function drawShaftLadder(){
  drawTempleLadder(SHAFT_LADDER.x,SHAFT_LADDER.top-12,SHAFT_LADDER.bottom);
  drawTempleLadder(EXIT_SHAFT.goalX,EXIT_SHAFT.ledgeY-126,EXIT_SHAFT.ledgeY);
  txt('↑ 往地面',EXIT_SHAFT.goalX,EXIT_SHAFT.ledgeY-143,14,'#fff3c9');
}
// Align the supporting sole to the nearest real rung only during interior
// climbing. This is a draw-only correction (≤ half a rung); exits retain
// the exact standing-foot position and all collision coordinates.
function shaftClimbVisualFoot(feet){
  if(!shaftClimb)return feet;
  const poses=officialLadderLayout(SHAFT_LADDER.x,SHAFT_LADDER.top-12,SHAFT_LADDER.bottom),first=poses[0];
  const count=4+(poses.length-2)*2;
  const rungs=Array.from({length:count},(_,i)=>first.y+(i===0?537:i===1?757.5:i===2?979:1200.5+(i-3)*221)*first.k-1);
  const nearest=rungs.reduce((a,b)=>Math.abs(a-feet)<=Math.abs(b-feet)?a:b);
  return Math.abs(nearest-feet)<=A57_LADDER_LAYOUT.rungPitch*first.k/2?nearest:feet;
}
function drawShaftClimber(){
  const art=img.a57Climb,carried=img.a57Dog;
  if(!assetReady(art)||art.naturalWidth!==A57.width*A57.columns||art.naturalHeight!==A57.height*2)return;
  const frame=shaftClimbArtFrame(shaftClimbFrame);
  const k=shaftClimbScale();
  const left=p.x-A57.rootX*k,top=shaftClimbVisualFoot(p.y+standingSoleOffset())-frame.sole*k;
  g.drawImage(art,frame.sx,frame.sy,A57.width,A57.height,left,top,A57.width*k,A57.height*k);
  if(shaftClimbDogFollowing&&assetReady(carried)){
    g.drawImage(carried,left+frame.dogX*k,top+frame.dogY*k,A57.dogSize[0]*k,A57.dogSize[1]*k);
  }
}
function drawShaftWarning(x,top){
  const D=CHAPTER1_SPIKE_DRAW,sz=D.warnSignSize,h=sz*.88;
  const by=top-D.warnSignLift+Math.sin(t*.06)*D.warnSignBob,ty=by-h;
  g.save();g.globalAlpha=.86+.14*Math.sin(t*.08);g.shadowColor='rgba(255,40,20,0.75)';g.shadowBlur=8;
  g.beginPath();g.moveTo(x,ty);g.lineTo(x+sz/2,by);g.lineTo(x-sz/2,by);g.closePath();
  const fg=g.createLinearGradient(0,ty,0,by);fg.addColorStop(0,'#fff07a');fg.addColorStop(1,'#ffb300');
  g.fillStyle=fg;g.fill();g.shadowBlur=0;g.lineJoin='round';g.lineWidth=2.5;g.strokeStyle='#c81e10';g.stroke();
  g.fillStyle='#b3160a';g.font='900 '+Math.round(sz*.58)+'px sans-serif';g.textAlign='center';g.textBaseline='middle';
  g.fillText('!',x,by-h*.36);g.restore();
}
function drawShaftPunches(){
  for(const site of shaftPunchSites){
    if(site.y<camY-80||site.y>camY+H+80)continue;
    const run=shaftPunchRuns.get(site.id),phase=shaftPunchState(run?shaftFireClock-run.started:-1);
    const pose=shaftPunchPose(phase.distance,phase.state==='warning'),k=A59.scale;
    if(phase.state==='warning'){
      const b=shaftPunchBounds(site,SHAFT_PUNCH.reach);
      drawShaftWarning(site.x+site.side*42,b.top);
    }
    g.save();g.translate(site.x-site.side*7,site.y);g.scale(site.side*k,k);g.translate(-A59.mount[0],-A59.mount[1]);
    if(assetReady(img.a59Base))g.drawImage(img.a59Base,...A59.base);
    const short=pose.length<=A59.warning,spring=short?img.a59SpringShort:img.a59SpringLong;
    if(assetReady(spring))g.drawImage(spring,A59.springX,short?80:70,pose.length,short?180:200);
    if(assetReady(img.a59Glove))g.drawImage(img.a59Glove,pose.gloveX,A59.gloveY);
    g.restore();
    if(qaDebug&&['extend','hold'].includes(phase.state)){
      const b=shaftPunchContactBounds(site,phase.distance,phase.distance);g.strokeStyle='#ffcf70';g.strokeRect(b.left,b.top,b.right-b.left,b.bottom-b.top);
    }
  }
}
function drawShaftFire(){
  for(const site of shaftFireSites){
    if(site.y<camY-80||site.y>camY+H+80)continue;
    const bounds=shaftFireBounds(site),{state,phase}=shaftFireState(site),w=bounds.right-bounds.left,h=bounds.bottom-bounds.top;
    if(state==='warning'){
      drawShaftWarning(site.x+site.side*44,bounds.top);
    }
    const nozzle=state==='warning'?img.a58Warning:state==='cooldown'?img.a58Cooldown:img.a58Idle;
    g.save();g.translate(site.x-site.side*7,site.y);g.scale(site.side*A58.scale,A58.scale);g.translate(-A58.mount[0],-A58.mount[1]);
    if(assetReady(nozzle))g.drawImage(nozzle,0,0);
    if(state==='warning'&&assetReady(img.a58Sparks))g.drawImage(img.a58Sparks,...A58.spark);
    const frame=shaftFireFrame(phase);
    if(state==='burning'&&frame&&assetReady(img[frame.key]))g.drawImage(img[frame.key],...A58.flame);
    if(state==='cooldown'&&assetReady(img.a58Smoke)){
      g.save();g.globalAlpha=Math.max(0,1-(phase-SHAFT_FIRE.warning-SHAFT_FIRE.burning)/40);g.drawImage(img.a58Smoke,...A58.smoke);g.restore();
    }
    g.restore();
    if(qaDebug&&state==='burning'&&shaftFireMask(frame)){g.strokeStyle='#ffbe80';g.strokeRect(bounds.left,bounds.top,w,h);}
  }
}
function drawExitShaft(){
  const {left,right,top}=EXIT_SHAFT;
  // Use the existing A42 sandstone course at native half scale, repeated
  // in both directions. The masonry outside the shaft is solid wall.
  const art=img.sandstone;
  function masonry(x,y,w,h,shade){
    if(w<=0||h<=0)return;
    g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
    rect(x,y,w,h,'#72543e');
    if(assetReady(art)){
      const tw=art.naturalWidth*.5,th=art.naturalHeight*.5;
      for(let yy=Math.floor(y/th)*th;yy<y+h;yy+=th){
        for(let xx=Math.floor(x/tw)*tw;xx<x+w;xx+=tw){
          g.drawImage(art,xx,yy,tw,th);
        }
      }
    }
    rect(x,y,w,h,shade);g.restore();
  }
  masonry(cam,top,Math.max(0,left-cam),-top,'#251b24b8');
  masonry(right,top,Math.max(0,cam+W-right),floor-top,'#251b24b8');
  masonry(left,top,right-left,floor-top,'#241c2a42');
  const light=g.createLinearGradient(0,top,0,floor);
  light.addColorStop(0,'#ffe7b9b0');light.addColorStop(.38,'#b6855220');light.addColorStop(1,'#2b1c2c90');
  rect(left,top,right-left,floor-top,light);
  drawTorchSupport(left,floor-top,top);
  drawTorchSupport(right-TORCH_SUPPORT_WIDTH,floor-top,top);
  // Open, bright upper aperture and stone landing make the surface transition legible.
  const sky=g.createLinearGradient(0,top,0,EXIT_SHAFT.ledgeY-50);
  sky.addColorStop(0,'#99d7f5');sky.addColorStop(.55,'#f9e7a8');sky.addColorStop(1,'#ffe1a000');
  rect(left+TORCH_SUPPORT_WIDTH,top,right-left-2*TORCH_SUPPORT_WIDTH,EXIT_SHAFT.ledgeY-50-top,sky);
  const ray=g.createLinearGradient(0,top,0,floor);
  ray.addColorStop(0,'#fff2b58c');ray.addColorStop(1,'#ffee9500');
  g.fillStyle=ray;
  g.beginPath();
  g.moveTo(left+95,top);g.lineTo(right-85,top);
  g.lineTo(right-20,floor);g.lineTo(left+43,floor);g.closePath();g.fill();
}
function drawUndergroundProps(){
drawWellShaft(START,WELL_DEPTH,floor);
g.save();g.fillStyle='#170f1890';g.fillRect(START-WELL_COLUMN_WIDTH/2,0,WELL_COLUMN_WIDTH,floor);g.restore();
drawWellTorches(START);
sprite('well_landing_hay',START,floor+5,45);
if(qaDebug){
  txt('古井回程・井底按住浮空',START,425,14);
  txt('← 探索舊墓室',START-240,408,17);
}
drawCeiling(FIRE_START,FIRE_END-FIRE_START,ceiling(FIRE_START));
drawCeiling(3910,780,ceiling(3910));
drawPracticeSigns();
}
// ART-A56 V1: approved independent RGBA art, reduced to 384 px for runtime.
// Each source cell's alpha-bound centre and ground row were measured after
// downsampling; the different transparent margins never move the ground anchor.
const scarabCrushArt={cell:384,remain:{center:189.5,sole:295,shellLeft:5,shellRight:374,top:119,heightRatio:.62},
  frames:[{center:195,sole:361},{center:191.5,sole:339},{center:192,sole:298},
    {center:188,sole:368},{center:192.5,sole:367},{center:192.5,sole:372}],
  duration:36,scale:156/380};
function drawSurfaceCrush(foreground=false){
  const swarm=dungeonEncounter.swarms[0];
  if(!swarm.defeated||swarm.crushedAt===undefined)return;
  const x=swarm.crushCenterX??swarm.crushX,feet=swarm.crushY+standingSoleOffset();
  if(x+100<cam||x-100>cam+W)return;
  const {cell,remain,frames,duration,scale}=scarabCrushArt;
  const age=t-swarm.crushedAt;
  if(!foreground&&assetReady(img.scarabCrushed)){
    const normalScale=scarabCrowdArt.width/scarabCrowdArt.sourceWidth;
    const kx=(scarabShellArt.right-scarabShellArt.left)*normalScale/(remain.shellRight-remain.shellLeft);
    const ky=(scarabShellArt.sole-scarabShellArt.top)*normalScale*remain.heightRatio/(remain.sole-remain.top);
    g.save();g.translate(x,feet);g.scale(swarm.crushFace??1,1);
    g.drawImage(img.scarabCrushed,-remain.center*kx,-remain.sole*ky,cell*kx,cell*ky);
    g.restore();
  }
  if(age<0||age>=duration||!assetReady(img.scarabSplash))return;
  const frame=Math.min(frames.length-1,Math.floor(age*frames.length/duration));
  const {center,sole}=frames[frame];
  g.save();
  if(foreground){
    // Only the low outward spill can overlap the front face of the descending
    // slab. The higher spray remains behind it and reveals as the slab rises.
    const bottom=Math.min(feet+2,surfaceState.crusher.bottom);
    const top=feet-34;
    if(bottom<=top){g.restore();return;}
    g.beginPath();g.rect(surface.crusher.left,top,surface.crusher.right-surface.crusher.left,bottom-top);g.clip();
  }
  g.drawImage(img.scarabSplash,(frame%3)*cell,Math.floor(frame/3)*cell,cell,cell,
    x-center*scale,feet-sole*scale,cell*scale,cell*scale);
  g.restore();
}
function drawSurfaceSwarms(){
  const crawl=img.scarabCrawl;
  const crowd=img.scarabCrowd;
  if(!assetReady(crawl)||!assetReady(crowd))return;
  for(const swarm of dungeonEncounter.swarms){
    if(swarm.defeated||swarm.x+62<cam||swarm.x-62>cam+W)continue;
    const recoil=swarm._c2FxT>0?swarm.face*C2_BLOCK_FX.enemyPx*Math.abs(c2BlockFxWave(swarm._c2FxT)):0;
    const feet=swarm.y+standingSoleOffset();
    const {width,sourceWidth,sole}=scarabCrowdArt, crowdScale=width/sourceWidth;
    g.save();
    g.translate(swarm.x+recoil,feet);
    g.scale(swarm.face,1);
    g.drawImage(crowd,-width/2,-sole*crowdScale,width,crowd.naturalHeight*crowdScale);
    g.restore();
    for(let i=0;i<6;i++){
      const sway=swarm.moving?Math.sin(t*.18+i*2.3)*3:0;
      const x=swarm.x+(i-2.5)*16+sway+recoil;
      const frame=(Math.floor(t*(swarm.moving ? .29 : .12))+i*5)%6;
      const w=17+(i*13%5), scale=w/512;
      g.save();g.translate(x,feet);g.scale(swarm.face,1);
      g.drawImage(crawl,frame%3*512,Math.floor(frame/3)*384,512,384,-w/2,-scarabCrawlSole*scale,w,384*scale);
      g.restore();
    }
  }
}
function guardFrame(guard){
  const pose=guard.phase==='warning'?1:guard.phase==='attack'?2:
    guard.phase==='stuck'?3:guard.phase==='recover'?4:0;
  const {root,sole,bodyTop,chests}=guardPoseArt;
  const torso=img[guard.id+'PatrolTorso'];
  const gait=guard.moving&&assetReady(torso)&&assetReady(img.guardLegL)&&assetReady(img.guardLegR)
    ?encounters.guardGait(guard.distance):null;
  return {key:guardPoses[guard.id][pose],feet:guard.y+standingSoleOffset(),
    scale:player.w*HERO_DRAW_SCALE*1.4/(sole-bodyTop),root,sole,chest:chests[guard.id][pose],torso,gait};
}
// Visible source bounds on the supplied 514 × 884 files, before trimming:
// L [117,156,480,814], R [51,51,378,820]. The registered anchors below
// refer to half-resolution, alpha-trimmed art and the original idle pose.
const patrolLegArt=[
  {key:'guardLegL',hip:[52.5,17],sole:[91.5,328.5],joint:[264,419],foot:252},
  {key:'guardLegR',hip:[93,40],sole:[94,384],joint:[310,424],foot:335}
];
function drawPatrolGuard(guard,frame){
  const {gait,torso,scale,root,sole,feet}=frame;
  if(!gait)return false;
  g.save();g.translate(guard.x,feet);g.scale(guard.face*scale,scale);
  // Far leg behind near leg, with both sockets behind the belt and hands.
  // Mirroring the whole coordinate system preserves those occlusions.
  patrolLegArt.forEach(({key,hip,sole:shoe,joint,foot},i)=>{
    const {offset,lift}=gait.legs[i];
    const hipX=joint[0]-root, hipY=joint[1]-sole+gait.sway/scale;
    const targetX=foot-root+offset/scale, targetY=-lift/scale;
    const sourceX=shoe[0]-hip[0], sourceY=shoe[1]-hip[1];
    const dx=targetX-hipX, dy=targetY-hipY;
    const angle=Math.atan2(dy,dx)-Math.atan2(sourceY,sourceX);
    const fit=Math.hypot(dx,dy)/Math.hypot(sourceX,sourceY);
    g.save();g.translate(targetX,targetY);g.rotate(angle);g.scale(fit,fit);
    g.drawImage(img[key],-shoe[0],-shoe[1]);g.restore();
  });
  g.drawImage(torso,-root,-sole+gait.sway/scale);
  g.restore();
  return true;
}
const guardBalloonMasks=new WeakMap();
function guardBalloon(guard){
  if(guard.defeated||!encounters.guardGases.includes(guard.gas))return null;
  const image=img['ball_'+guard.gas];
  if(!assetReady(image))return null;
  const foil=guard.gas==='U', {root,sole,chest,feet,scale,gait}=guardFrame(guard);
  const w=image.naturalWidth,h=image.naturalHeight,k=45/h;
  const anchorX=guard.x+guard.face*(chest[0]-root)*scale;
  const anchorY=feet+(chest[1]-sole)*scale+(gait?.sway??0);
  const x=anchorX+guard.face*4+9*Math.sin(t*.085+guard.distance*.06);
  const y=Math.min(anchorY-35,feet-190)+3*Math.cos(t*.1);
  const left=x-(foil?116:77)*k,top=y-(foil?231:144)*k;
  return {image,left,top,w,h,k,x,y,anchorX,anchorY,contact(flame){
    const startX=Math.max(0,Math.floor((flame.left-left)/k));
    const endX=Math.min(w,Math.ceil((flame.right-left)/k));
    const startY=Math.max(0,Math.floor((flame.top-top)/k));
    const endY=Math.min(foil?230:126,Math.ceil((flame.bottom-top)/k));
    if(startX>=endX||startY>=endY)return null;
    let alpha=guardBalloonMasks.get(image);
    if(!alpha){
      const canvas=document.createElement('canvas');
      canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(image,0,0);
      alpha=ctx.getImageData(0,0,w,h).data;
      guardBalloonMasks.set(image,alpha);
    }
    for(let y=endY-1;y>=startY;y--){
      for(let x=startX;x<endX;x++){
        if(alpha[(y*w+x)*4+3]>=32)return {x:left+(x+.5)*k,y:top+(y+.5)*k};
      }
    }
    return null;
  }};
}
function guardInteractHint(touch){
  const [slot,,,,gas]=currentGear();
  if(slot.startsWith('ball')&&stock[gas])return touch?'互動 · 安裝 1 顆':'E · 安裝 1 顆';
  return '武器卡住 · 切換空飄氣球';
}
function drawGuardChips(impact){
  const art=img.guardianChip,age=t-impact.at;
  if(age>=22||!assetReady(art))return;
  g.save();g.globalAlpha=1-age/22;
  for(let i=0;i<5;i++){
    const x=impact.x+(i-2)*(5+age*1.15);
    const y=impact.y-(2.7+i*.42)*age+age*age*.13;
    const size=6+i%3*2;
    g.drawImage(art,116,494,73,63,x-size/2,y-size,size,size*63/73);
  }
  g.restore();
}
function drawSurfaceGuards(){
  const weak=nearWeakGuard();
  for(const guard of dungeonEncounter.guards){
    if(Math.abs(guard.x-(cam+W/2))>W/2+350)continue;
    const {x,y,phase}=guard.torch;
    if(assetReady(img.wallTorch)&&assetReady(img.torchFlame)){
      drawTorchSupport(x-TORCH_MOUNT_OFFSET+TORCH_MOUNT_OVERLAP-TORCH_SUPPORT_WIDTH,y+45);
      wallTorch(x,y,1,phase);
    }
    for(const mark of guard.cracks??[])drawGuardGroundMark(guard.id,'crack',mark);
    if(!guard.defeated){
      const frame=guardFrame(guard);
      if(!drawPatrolGuard(guard,frame)){
        drawAnchoredArt(frame.key,guard.x,frame.feet,frame.root,frame.sole,frame.scale,guard.face);
      }
      const balloon=guardBalloon(guard);
      if(guard.embedded&&guard.phase!=='attack')drawGuardGroundMark(guard.id,'rubble',guard.embedded);
      if(balloon){
        const {image,left,top,w,h,k,x,y,anchorX,anchorY}=balloon;
        g.beginPath();g.moveTo(anchorX,anchorY);
        g.quadraticCurveTo((anchorX+x)/2+5,(anchorY+y)/2,x,y);
        g.lineWidth=1.6;g.strokeStyle='#e6d8bb';g.stroke();
        g.drawImage(image,left,top,w*k,h*k);
      }
      const labelY=frame.feet-(frame.sole-guardPoseArt.bodyTop)*frame.scale-14;
      if(t-guard.blockedAt<36){
        txt('武器無效',guard.x,labelY,16);
      }else if(guard.phase==='warning'){
        txt('！',guard.x-guard.face*28,labelY,25,'#ffe58b');
      }else if(guard.phase==='stuck'&&guard!==weak){
        txt('武器卡住',guard.x,labelY,15);
      }
    }else drawGuardDebris(guard);
    if(guard.blast){
      const {contact,at,size}=guard.blast,ms=(t-at)*1000/60;
      if(ms<guardBlastDurationMs)accidentModel.drawBlast(g,img,contact,ms,size);
    }
    if(guard.impact)drawGuardChips(guard.impact);
  }
}
function drawGuardGroundMark(id,kind,{x,y,face,scale}){
  const art=img[guardImpactArt[id][kind]];
  if(!assetReady(art))return;
  g.save();g.translate(x,y);g.scale(face,1);
  g.drawImage(art,-guardImpactArt[id].strike*scale,-guardPoseArt.sole*scale,576*scale,640*scale);
  g.restore();
}
function drawGuardDebris(guard){
  const pieces=[
    ['E-head',-72,113,38,-.55],['E-torso',6,69,59,.31],
    ['E-arm-upper',-47,78,29,-1.02],['E-arm-fore',44,82,32,.81],
    ['E-leg-thigh',-22,54,27,-.62],['E-leg-shin',72,52,48,1.14],
    ['A-stone-'+guard.id,94,98,86,1.44]
  ];
  const progress=guard.debrisAt===undefined?1:Math.min(1,(t-guard.debrisAt)/39);
  for(const [key,spread,height,size,tilt] of pieces){
    const art=img[key];
    if(!assetReady(art))continue;
    const angle=tilt*progress,w=size*art.naturalWidth/art.naturalHeight;
    const base=guard.y+standingSoleOffset()-Math.abs(Math.cos(angle))*size/2-Math.abs(Math.sin(angle))*w/2;
    const x=guard.x+spread*progress;
    const y=base-height*(1-progress)-32*Math.sin(Math.PI*progress);
    g.save();g.translate(x,y);g.rotate(angle);
    g.drawImage(art,-w/2,-size/2,w,size);
    g.restore();
  }
}
function drawAnchoredArt(key,x,y,anchorX,anchorY,scale,face=1){
  const art=img[key];
  if(!assetReady(art))return false;
  g.save();g.translate(x,y);g.scale(face,1);
  g.drawImage(art,-anchorX*scale,-anchorY*scale,art.naturalWidth*scale,art.naturalHeight*scale);
  g.restore();
  return true;
}
function drawParasitePose(){
  const inspecting=parasiteInspectFrames>0&&!!dungeonEncounter.parasite;
  const startled=mode==='scarab-intro'||scarabLesson==='guide';
  if(!inspecting&&!startled&&!parasitePainFrames)return false;
  return drawAnchoredArt(inspecting||startled?'parasiteStart':'parasitePain',p.x,p.y+standingSoleOffset(),
    128,310,player.w*HERO_DRAW_SCALE/300,p.face);
}
// A51's source-scale landmarks. Each leg has its own travel time.
const parasitePath=[
  ['shirt',126,141,8],['vest',110,165,12],['vest',131,190,7],
  ['trousers',109,239,10],['trousers',123,224,6],['vest',114,176,11],
  ['shirt',132,151,7],['vest',125,172,9]
];
const parasitePathLength=parasitePath.reduce((frames,point)=>frames+point[3],0);
function parasiteMotion(){
  const parasite=dungeonEncounter.parasite;
  if(!parasite||(mode!=='play'&&mode!=='scarab-infection'))return null;
  let time=parasiteVisualAge%parasitePathLength;
  const index=parasitePath.findIndex(([, , ,duration])=>{
    if(time<duration)return true;
    time-=duration;
    return false;
  });
  const [part,x,y,duration]=parasitePath[index];
  const [nextPart,nextX,nextY]=parasitePath[(index+1)%parasitePath.length];
  const partWay=time/duration;
  const frame=partWay<.19?1:partWay<.77?2:3;
  return {part,x,y,nextPart,nextX,nextY,partWay,frame,elapsed:parasiteVisualAge};
}
function drawParasiteOverlay(){
  const motion=parasiteMotion();
  if(!motion)return;
  const {part,x,y,nextPart,nextX,nextY,partWay,frame,elapsed}=motion;
  const k=player.w*HERO_DRAW_SCALE/300;
  const foot=p.y+standingSoleOffset();
  const dx=x+(nextX-x)*partWay+Math.sin(elapsed*1.9)*2;
  const dy=y+(nextY-y)*partWay+Math.sin(elapsed*1.37)*2;
  const appearance=partWay<.55?part:nextPart;
  drawAnchoredArt(appearance+frame,p.x+(dx-128)*k*p.face,foot+(dy-310)*k,64,64,53*k/128,p.face);
}
// Shirt, vest and trousers landmarks measured on each source frame mapped to 220 × 220.
const parasiteRunLandmarks={
  formal:[
    [[121,135],[96,129],[92,158]],[[120,134],[101,129],[93,157]],
    [[81,128],[102,138],[95,165]],[[86,119],[105,138],[94,163]],
    [[79,116],[103,137],[89,158]]
  ],
  legacy:[
    [[120,114],[95,117],[100,145]],[[118,100],[104,108],[94,129]],
    [[89,95],[105,112],[106,138]],[[81,95],[106,112],[115,140]],
    [[76,94],[104,116],[95,145]]
  ],
  umbrella:[
    [[127,125],[110,128],[110,155]],[[126,125],[112,129],[107,153]],
    [[96,114],[113,130],[113,153]],[[90,117],[111,134],[109,155]],
    [[73,113],[100,127],[93,152]]
  ]
};
const parasiteGarments=['shirt','vest','trousers'];
const parasiteIdleLandmarks=[[129,145],[121,176],[115,232]];
let parasiteRunMask;
function drawRunningParasite(umbrella){
  const motion=parasiteMotion();
  if(!motion)return false;
  if(flash>0&&frameCount%6<3)return true;
  const key=umbrella?c2Umb.lastKey:_lastHeroArtKey;
  const match=/^run(B?)[0]?([1-5])$/.exec(key||'');
  if(!match)return false;
  const index=Number(match[2])-1;
  const landmarks=parasiteRunLandmarks[umbrella?'umbrella':match[1]?'formal':'legacy'][index];
  let hero,left,top,width,height,anchorX=p.x;
  if(umbrella){
    const frame=UMBRELLA_ART.frames[key], pose=c2UmbPoseOf(key);
    const scale=c2UmbFrameScale(pose);
    hero=umbImgs[key];
    width=hero.naturalWidth*scale;height=hero.naturalHeight*scale;
    anchorX=Math.round(p.x+c2BlockFxHeroDx());
    left=-frame.ax*scale+(pose.dx||0);
    top=frame.feet+(pose.dy||0)+c2HoverBobY()-frame.gy*scale;
  }else{
    hero=heroAnimTestImg(key)||getAdventureImage(key);
    if(!assetReady(hero))return false;
    const rect=getHeroDrawRect(hero,1,0);
    left=rect.dX-player.w/2;top=rect.dY-player.h;width=rect.dW;height=rect.dH;
  }
  const locate=(part,x,y)=>{
    const i=parasiteGarments.indexOf(part);
    const [ax,ay]=landmarks[i], [ix,iy]=parasiteIdleLandmarks[i];
    return [left+(ax+(x-ix)*.37)*width/220,top+(ay+(y-iy)*.43)*height/220];
  };
  const {part,x,y,nextPart,nextX,nextY,partWay,frame,elapsed}=motion;
  const [ax,ay]=locate(part,x,y), [bx,by]=locate(nextPart,nextX,nextY);
  const k=player.w*HERO_DRAW_SCALE/300;
  const centerX=ax+(bx-ax)*partWay+Math.sin(elapsed*1.9)*2*k;
  const centerY=ay+(by-ay)*partWay+Math.sin(elapsed*1.37)*2*k;
  const overlay=img[(partWay<.55?part:nextPart)+frame];
  if(!assetReady(overlay))return true;
  const size=53*k, half=size/2;
  if(!parasiteRunMask){
    const mask=document.createElement('canvas');
    mask.width=mask.height=96;
    parasiteRunMask=mask.getContext('2d');
  }
  const paint=parasiteRunMask, mask=paint.canvas, resolution=mask.width/size;
  // Keep A51's approved size. Clip the overlay to the exact frame being drawn.
  paint.clearRect(0,0,mask.width,mask.height);
  paint.drawImage(overlay,0,0,mask.width,mask.height);
  paint.globalCompositeOperation='destination-in';
  paint.drawImage(hero,(left-centerX+half)*resolution,(top-centerY+half)*resolution,width*resolution,height*resolution);
  paint.globalCompositeOperation='source-over';
  g.save();
  g.translate(anchorX,p.y);
  g.scale(p.face,1);
  g.drawImage(mask,centerX-half,centerY-half,size,size);
  g.restore();
  return true;
}
function drawShrines(){
  if(scene!=='hall')return;
  for(const site of shrineSites){
    if(Math.abs(p.x-site.x)>660)continue;
    const {id,x}=site;
    if(hallShrineFeedback?.site===site&&t-hallShrineFeedback.at<90){
      rect(x-44,floor-166,88,26,'#172136ec');
      txt('✓ 已互動',x,floor-147,16,'#fff2bd');
    }else if(nearShrine()===site){
      txt((isTouchPlayDevice()||lastInputTouch?'互動 · ':'E · ')+shrineTalk[id][0],x,floor-145,16);
    }
  }
}
// Visible bounds measured on the deployed PNGs, not on the source master canvases.
const shrineRescueArt={
  pompom:{key:'pompomManifest',left:44,top:16,right:277,bottom:241},
  eric:{key:'ericReady',left:94,top:86,right:419,bottom:291},
  halo:{key:'guardianHalo',left:75,top:75,right:694,bottom:694}
};
function drawShrineRescue(){
  if(scene!=='hall'||!rescueEffect)return;
  const {id,frames}=rescueEffect;
  const elapsed=72-frames, growth=1.08+elapsed/144;
  const bodyScale=player.w*HERO_DRAW_SCALE/standingHeroArt.size;
  const bodyWidth=(standingHeroArt.right-standingHeroArt.left)*bodyScale;
  const bodyHeight=(standingHeroArt.sole-standingHeroArt.top)*bodyScale;
  const bodyX=p.x+p.face*((standingHeroArt.left+standingHeroArt.right-standingHeroArt.size)/2*bodyScale+HERO_DRAW_OFFSET_X);
  const bodyY=p.y+standingSoleOffset()-bodyHeight/2;
  const guardian=shrineRescueArt[id];
  const drawCentered=({key,left,top,right,bottom},scale,face=1)=>{
    drawAnchoredArt(key,bodyX,bodyY,(left+right)/2,(top+bottom)/2,scale*growth,face);
  };
  g.save();
  g.globalAlpha=Math.min(1,(elapsed+1)/9,frames/27);
  const halo=shrineRescueArt.halo;
  drawCentered(halo,Math.hypot(bodyWidth,bodyHeight)*1.12/(halo.bottom-halo.top));
  drawCentered(guardian,Math.max(bodyWidth/(guardian.right-guardian.left),bodyHeight/(guardian.bottom-guardian.top)),p.face);
  g.restore();
}
function parasiteHeroFilter(){
  if(!dungeonEncounter.parasite||player.hp<=0)return 'none';
  const pulse=.5+.5*Math.sin(parasiteVisualAge*Math.PI/42);
  const amount=parasiteFlashFrames>0?.9:.12+.38*pulse;
  return 'sepia('+amount+') saturate('+(1+3*amount)+') hue-rotate('+(-48*amount)+'deg) drop-shadow(0 0 2px rgba(255,35,45,'+(.28+.55*amount)+'))';
}
function drawParasitePulse(){
  const parasite=dungeonEncounter.parasite;
  if(!parasite||mode!=='play')return;
  const bodyScale=player.w*HERO_DRAW_SCALE/standingHeroArt.size;
  const x=p.x-17.5*bodyScale*p.face;
  const y=p.y+standingSoleOffset()-155*bodyScale;
  const pulse=.5+.5*Math.sin(parasiteVisualAge*Math.PI/42);
  const hurt=Math.max(parasitePainFrames/16,parasiteFlashFrames/24);
  g.save();
  g.translate(x,y);
  g.scale(82*bodyScale,115*bodyScale);
  const glow=g.createRadialGradient(0,0,0,0,0,1);
  glow.addColorStop(0,`rgba(255,53,67,${.16+.24*pulse+.47*hurt})`);
  glow.addColorStop(1,'rgba(255,53,67,0)');
  g.fillStyle=glow;
  g.beginPath();g.arc(0,0,1,0,Math.PI*2);g.fill();
  g.restore();
}
function drawScarabGuide(){
  if(scarabLesson!=='guide'&&mode!=='scarab-warning')return;
  const direction=westLesson()?-1:1;
  const x=p.x+direction*(86+Math.sin(t*.17)*9), y=p.y-95;
  g.save();
  g.translate(x,y);g.scale(-direction,1);g.translate(-x,-y);
  g.beginPath();
  g.moveTo(x-28,y);g.lineTo(x-2,y-19);g.lineTo(x-2,y-8);
  g.lineTo(x+29,y-8);g.lineTo(x+29,y+8);g.lineTo(x-2,y+8);
  g.lineTo(x-2,y+19);g.closePath();
  g.fillStyle='#ffe78a';g.strokeStyle='#533b25';g.lineWidth=3;
  g.stroke();g.fill();
  g.restore();
}
function draw(){g.clearRect(0,0,W,H);if(wellTravel){drawWellTravel();return;}
if(scene==='hall'){
  rect(0,0,W,H,'#9d703f');
  hallArt.backdrop(g,img,cam,W);
}else dungeon();
const guardShake=scene==='hall'&&t<guardShakeUntil?Math.sin(t*2.4)*(guardShakeUntil-t)*.38:0;
g.save();g.translate(-cam,guardShake-camY);
if(scene==='hall'){
  hallArt.architecture(g,img,cam,W,hallShrineFeedback?.site.id,t-hallShrineFeedback?.at,surface.eastExtension,surface.guardExtension);
  drawHallGround(WELL_MOUTH,floor,0,surface.lift.x,!templeState().wellOpened,true);
  for(const ledge of surface.ledges){
    if(ledge.x+ledge.w<cam||ledge.x>cam+W)continue;
    const split=ledge.y===floor&&ledge.x<HALL_SHAFT.left&&ledge.x+ledge.w>HALL_SHAFT.right;
    g.save();if(split){g.beginPath();g.rect(ledge.x,0,HALL_SHAFT.left-ledge.x,H+150);g.rect(HALL_SHAFT.right,0,ledge.x+ledge.w-HALL_SHAFT.right,H+150);g.clip();}
    if(!surface.drawFloor(g,img,ledge.x,ledge.y,ledge.w,ledge.x))drawTerrainStrip(ledge.x,ledge.y,ledge.w);
    g.restore();
  }
  if(HALL_SHAFT.right+240>=cam&&HALL_SHAFT.left-240<=cam+W){
    const frame=wellEntranceFrame();
    // Reuse original well rim art, not the hall backdrop. The clear opening matches collision.
    drawHallGround(HALL_SHAFT.x,floor,HALL_SHAFT.x-frame.width/2,HALL_SHAFT.x+frame.width/2,false);
    drawTempleLadder(HALL_SHAFT.x,floor-15,H+55);
    txt('天井出口',HALL_SHAFT.x,floor-44,14,'#f6e5bd');
  }
  drawSurfaceCrush();
  surface.draw(g,img,surfaceState,cam,W);
  drawSurfaceCrush(true);
  for(const control of surface.controls){
    const y=surface.switchY(control,surfaceState);
    if(Math.abs(control.x-p.x)<120&&Math.abs(y-p.y)<30){
      const hammer=img.surfaceHammerIcon;
      if(equippedHammer.id&&assetReady(hammer))g.drawImage(hammer,control.x-15,surface.strikeFoot(control,surfaceState)-151,30,30);
      txt(equippedHammer.id?'跳踩或槌擊':'跳踩按鈕',control.x,surface.strikeFoot(control,surfaceState)-112,14);
    }
  }
  for(const note of hallNotes.filter(availableTempleTreasure)){
    withNativePose(()=>drawHiddenTreasure(note.x-16,{...note,y:note.y-16}));
  }
  if(availableTempleTreasure(hallCylinder)&&(!bringBalloonDog||dogNoseLevel>0)&&Math.abs(hallCylinder.x-p.x)<400){
    sprite('tank_H',hallCylinder.x,hallCylinder.y+15+Math.sin(frameCount*.05)*4,36);
  }
  if(assetReady(img.ball_H)){
    for(const pickup of hallHydrogen){
      if(templeState().hallHydrogenPickups?.[pickup.x])continue;
      const frame=hallHydrogenGeometry(pickup);
      if(frame)drawGroundedFloatPickup(frame);
    }
  }
  for(const item of hallHeartPatches){
    if(!templeState().heartPatchPickups?.[item.id]&&item.x>=cam-40&&item.x<=cam+W+40)
      drawTempleSupply('item_bandage.png',item.x,item.y,42);
  }
  for(const a of hallExtraCoins)if(!seen.has(a)&&a.x>=cam-40&&a.x<=cam+W+40)drawCoin(a.x,a.y);
  drawTempleRoundPickups();
  const flag=ADVENTURE_ITEM_ICON;
  drawAdventureItemIcon('goalFlag',surface.goal+65+flag.goalFlagOffsetX,floor+flag.goalFlagOffsetY,flag.goalFlagScale,flag.goalFlagAlpha);
  if(qaDebug)txt('古老神殿',360,440,18,'#815a32');
}
else{
  if(cam+W>=EXIT_SHAFT.left)drawExitShaft();
  for(const a of underground){
    if(a.art===false)continue;
    if(a.y===floor){
      const leftEdge=FIRE_PITS.some(pit=>pit.right===a.x);
      const rightEdge=FIRE_PITS.some(pit=>pit.left===a.x+a.w)||a.x+a.w>=5400;
      const usesPitModules=[img.firePitLeft,img.firePitMiddle,img.firePitRight].every(assetReady);
      if(leftEdge&&assetReady(img.firePlatform)){
        const platform=img.firePlatform;
        g.drawImage(platform,0,44,714,422,a.x,a.y,a.w,a.w*422/714);
      }else drawTerrainStrip(a.x,a.y,a.w,leftEdge&&!usesPitModules,rightEdge&&(!usesPitModules||a.x+a.w>=5400));
    }else if(!WALLS.some(wall=>wall.x===a.x)){
      const platform=img.sandstone_platform;
      if(assetReady(platform))g.drawImage(platform,a.x,a.y,a.w,a.w*platform.height/platform.width);
      else stone(a.x,a.y,a.w,exitPlatforms.includes(a)?24:H-a.y,true);
    }
  }
  drawUndergroundProps();stall(SHOP,floor);
  if(cam+W>=EXIT_SHAFT.left){
    for(const x of [5098,5205,5312])sprite('well_landing_hay',x,floor+5,38);
    drawShaftLadder();drawShaftPunches();
  }
  drawTempleRoundPickups();
for(const a of items){
  if(seen.has(a)||a.found||(a.onDiscover&&!availableTempleTreasure(a)))continue;
  if(a.noteId){
    withNativePose(()=>drawHiddenTreasure(a.x-16,{...a,y:a.y-16}));
    continue;
  }
  if(a.type==='coin'){
    const amount=coinValue(a);
    if(amount){
      if(a.coinBag){drawTempleSupply('item_coin_bag.png',a.x,a.y,54);txt('+'+amount,a.x,a.y-29,13);}
      else{drawCoin(a.x,a.y);if(amount>1)txt('+'+amount,a.x,a.y-19,12);}
    }
  }
  else if(discoveries.has(a)){
    const elapsed=t-(discoveries.get(a)-30);
    const oldDog=bringBalloonDog,oldLevel=dogNoseLevel,oldGlow=dogNoseGlow;
    bringBalloonDog=true;dogNoseLevel=Math.min(3,1+Math.floor(elapsed/12));dogNoseGlow=1;
    try{
      withNativePose(()=>drawHiddenTreasure(a.x-16,{x:a.x,y:a.y-16,emoji:a.type==='note'?'📜':''}));
      if(a.type==='H'||a.type==='He')sprite('tank_'+a.type,a.x,floor+standingSoleOffset()+36*(1-tankSole[a.type]),36);
    }
    finally{bringBalloonDog=oldDog;dogNoseLevel=oldLevel;dogNoseGlow=oldGlow}
  }
}
if(qaDebug&&cam+W>EXIT_SHAFT.left){
  const note=templeNotePlaces.bossWeakness.under;
  g.save();g.strokeStyle='#55f6d2';g.lineWidth=2;g.strokeRect(note.x-50,note.y-50,100,100);g.restore();
  txt('P8 Boss Note / #13',note.x,note.y-58,14,'#55f6d2');
}
if(cam+W>EXIT_SHAFT.left){
  drawShaftFire();
  drawAdventureItemIcon('goalFlag',EXIT_SHAFT.goalX+ADVENTURE_ITEM_ICON.goalFlagOffsetX,
    EXIT_SHAFT.ledgeY+ADVENTURE_ITEM_ICON.goalFlagOffsetY,ADVENTURE_ITEM_ICON.goalFlagScale,ADVENTURE_ITEM_ICON.goalFlagAlpha);
}
for(const {x,height} of WALLS)drawPracticeWall(x,height);
for(const {left,right} of FIRE_PITS)drawGroundFire(left,right);
for(const flame of [FIRE_TORCH,...flames]){
  const wallEdge=flame.x-TORCH_MOUNT_OFFSET+TORCH_MOUNT_OVERLAP;
  drawTorchSupport(wallEdge-TORCH_SUPPORT_WIDTH,flame.y+45);
  rect(wallEdge-TORCH_SUPPORT_WIDTH,0,TORCH_SUPPORT_WIDTH,flame.y+45,'#42291838');
  wallTorch(flame.x,flame.y,1,flame.phase);
}
if(qaDebug){
  for(const flame of [FIRE_TORCH,...flames]){
    const {left,right,top,bottom}=torchFlameBounds(flame);
    rect(left,top,right-left,bottom-top,'#ffbf5155');
  }
}}
if(scene==='under')drawWallMarkers();
drawShrines();
if(scene==='hall'){
  if(!hallExitTravel)drawTempleDog(p,p.ground);
  drawSurfaceSwarms();
  drawSurfaceGuards();
}
if(attached){
  drawBalloonBundle(p.x,p.y,p.face,flightGas,flightCount);
  txt(flightCount+' 顆 · '+(airLeft/60).toFixed(1)+' 秒',p.x,p.y-12,14,'#fff');
}
let parasiteRunDrawn=false;
g.save();g.filter=parasiteHeroFilter();
if(accidentShot){
  drawAccidentHero();
}else if(shaftClimb||shaftExitTravel||hallExitTravel){
  drawShaftClimber();
}else if(inflating){
  if(!drawHeroPose('inflatePose',p.x,p.y,p.face))withNativePose(()=>drawPlayer(0));
}else if(attached){
  drawFloatPose(p.x,p.y,p.face);
}else if(inFinalShaft()&&shaftHurtFrames>0){
  if(!drawHeroPose('hero_hurt',p.x,p.y,p.face))withNativePose(()=>drawPlayer(0));
}else if(drawParasitePose()){
  // A51 art aligns with the same standing sole as the normal poses.
}else if(flash>26){
  if(!drawHeroPose('hero_hurt',p.x,p.y,p.face))withNativePose(()=>drawPlayer(0));
}else if(currentGear()[0].startsWith('tank')&&p.ground&&!p.run){
  withNativePose(()=>{const slot=activeSlot;activeSlot='none';try{drawPlayer(0)}finally{activeSlot=slot}});
}else withNativePose(()=>{
  const umbrella=activeSlot==='umbrella'&&!swordVisual&&!hammerVisual&&drawUmbrellaHero(0);
  if(umbrella){g.save();g.filter='none';drawC2BlockFxRing(0);g.restore();}
  else drawPlayer(0);
  g.filter='none';parasiteRunDrawn=drawRunningParasite(umbrella);
});
g.restore();
if(!parasiteRunDrawn)drawParasiteOverlay();
drawParasitePulse();
drawShrineRescue();
drawScarabGuide();
if(scene!=='hall'&&!shaftClimb&&!shaftExitTravel)drawTempleDog(p,p.ground);
g.filter='none';
drawAccidentEffects();
if(!accidentShot&&!inflating&&currentGear()[0].startsWith('tank'))tank(p.x+p.face*42,p.y,currentGear()[4],p.face);
if(inflating){let k=inflateGas;const outlet=inflateOutlet();tank(p.x+p.face*42,p.y,k,p.face);drawInflationBalloon(outlet.x,outlet.y,k,.22+.78*charge/FULL_CHARGE);txt(charge>GOOD_MAX?'偏大，現在可放開！':charge>=GOOD_MIN?'大小剛好，放開！':'充氣中…',p.x,p.y-115,14)}
if(finishedBalloon){
  const {x,y,type,age,size}=finishedBalloon;
  g.save();g.globalAlpha=Math.min(1,(28-age)/9);
  drawInflationBalloon(x,y-age*4.6,type,size);
  g.restore();
}
if(scene==='hall')surface.drawGateForeground(g,img,surfaceState,cam,W);
if(burst>0){let r=(36-burst)*2+10;let gr=g.createRadialGradient(burstX,burstY,0,burstX,burstY,r);gr.addColorStop(0,burstType==='H'?'#fff5bc':'#b5ebff99');gr.addColorStop(.45,burstType==='H'?'#ff9a3dcc':'#b5ebff44');gr.addColorStop(1,'#ff6d2300');ellipse(burstX,burstY,r,r,gr)}for(let a of particles){g.globalAlpha=Math.min(1,a.life/15);rect(a.x,a.y,5,5,a.color);g.globalAlpha=1}if(scene==='hall')hallArt.foreground(g,img,surface.end,cam,W);g.restore();if(scene==='under'){let vign=g.createRadialGradient(480,270,250,480,270,560);vign.addColorStop(0,'#0000');vign.addColorStop(1,'#0006');rect(0,0,W,H,vign)}
if(hallExitTravel&&hallExitTravel<=10)rect(0,0,W,H,'rgba(255,243,199,'+(.82*(1-hallExitTravel/10))+')');
if(shaftExitTravel){
  const alpha=Math.min(1,shaftExitTravel/45);
  rect(0,0,W,H,'rgba(255,243,199,'+(alpha*.82)+')');
  txt('往上爬，重返地面神殿',W/2,H*.28,26,'#634b32');
}
const [id,label,,action,k]=currentGear();
const status=$('gearStatus');
const gearText=id.startsWith('tank')?label+' · '+Math.round(tankGas[k]/TANK_MAX*100)+'% · 約 '+Math.floor(tankGas[k]/FULL_CHARGE)+' 顆':
  id.startsWith('ball')?label+' · 使用 '+countFor(k)+' / '+stock[k]+' 顆':label;
if(status.textContent!==gearText)status.textContent=gearText;
const showCharge=chargePractice||inflating||(burst>0&&!burstType&&charge>=BURST_CHARGE);
meter.classList.toggle('hidden',!showCharge||mode!=='play');
if(showCharge)marker.style.bottom=(charge/METER_MAX*100)+'%';
document.getElementById('btn-attack').textContent=action;
const context=!chargePractice&&mode==='play'&&!wellTravel&&contextualInteract();
const guardContext=context&&nearWeakGuard();
const touch=isTouchPlayDevice()||lastInputTouch;
const ladderContext=mode==='play'&&!shaftExitTravel&&inFinalShaft()&&(shaftClimb||shaftLadderNear(p.x,p.y));
$('climbControls').hidden=!touch||!ladderContext;
$('interact').hidden=!context||!touch||ladderContext;
const message=hallPractice?(touch?'按住右下「浮」起飛！':'按住 Z 起飛！'):chargePractice?(inflating?(charge<GOOD_MIN?'繼續按住…':charge<=GOOD_MAX?'綠色！現在放開！':'太大了！放開再試一次'):t<toastEnd?toast:touch?'練習：按住右下「充氣」，到綠色放開':'練習：按住 Z 充氣，到綠色放開'):scarabLesson==='guide'?(westLesson()?(touch?'按住 ← 往左逃！':'按住 ← 或 A 往左逃！'):(touch?'按住 → 往右逃！':'按住 → 或 D 往右逃！')):
  t<toastEnd?toast:ladderContext?(touch?'按住 ↑／↓ 爬梯，方向鍵離開':'↑／↓（W／S）爬梯，左右離開'):attached?
  (touch?'按住「浮」，同時按左／右移動':'按住 Z 浮空，同時按左／右移動'):
  guardContext?guardInteractHint(touch):context&&!touch?'互動（E）':'';
const hint=$('hint');
if(hint.textContent!==message)hint.textContent=message;
if(message){
  g.save();
  try{drawTempleHint(message);}finally{g.restore();}
}
}


// The integration keeps stage resources local to this playtest.

RPG_SPEAKERS.c35Merchant={name:'神祕攤販',side:'right'};
RPG_SPEAKERS.c35Narrator={name:'',side:'left'};
rpgImgs.balloonv_temple_hurt=img.hero_hurt;
const stage={stageId:'3-5',chapterId:3,name:'神殿遺跡',noTimeLimit:true,devPrototype:true};
const native=(name,make)=>{window[name]=make(window[name])};

function begin(fresh=false,resetBattle=false){
  stopGuardFootsteps();clearParasitePresentation();stopMechanismAudio();
  clearScarabWarningControls();
  screenFreezeForTest=false;
  hallShrineFeedback=null;
  const retryAfterDeath=mode==='failed';
  exitSummary.remove();
  if(!active){
    previousStage=currentLevelIndex;
    previousCombatSlot=activeSlot;
    if(!LEVELS.includes(stage))LEVELS.splice(getLevelIndexByStageId('3-4')+1,0,stage);
  }
  active=true;
  stopChapter3Bgm();
  wrapper.classList.add('c35-active');
  h2MapClose();h2ClosePanel();h2HideSummary();closeHomeScreen();
  advHideResumePrompt();
  hideResultButtons();
  for(const id of ['result-overlay','failed-overlay','pause-overlay']){
    const el=document.getElementById(id);if(el)el.style.display='none';
  }
  currentLevelIndex=LEVELS.indexOf(stage);
  rpgOnAttemptStart();
  reset();play();
  finishedBalloon=null;
  collectedCoins.clear();
  const saved=templeState();
  if(resetBattle&&saved.guards){
    if(Object.values(saved.guards).some(guard=>guard.defeated)){
      (saved.guardExploration??={}).firstDefeat=true;
    }
    if(saved.guardExploration?.safeVictory==='pending'){
      delete saved.guardExploration.safeVictory;
      delete saved.guardExploration.safeGuard;
    }
    delete saved.guards;
    saveInventory();
  }
  if(restoreWellProgress(saved))saveInventory();
  else if(typeof saved.wellOpened!=='boolean'){
    // Mark a current, unvisited well before any new stage reward can be saved.
    saved.wellOpened=false;saveInventory();
  }
  if((retryAfterDeath||resetBattle)&&saved.parasite){
    delete saved.parasite;
    saveInventory();
  }
  dungeonEncounter=encounters.create(saved.guards,saved.parasite);guardShakeUntil=0;
  rescueEffect=null;parasitePainFrames=0;parasiteInspectFrames=0;parasiteVisualAge=dungeonEncounter.parasite?.elapsed??0;
  encounters.scarabKnowledge(saved);
  hallPractice=false;lessonSwarmId=null;scarabWellBlocked=null;crusherKnowledgePending=false;
  scarabLesson=saved.scarabEscapeComplete?null:'pending';
  c2BlockFx.stop=0;c2BlockFx.t=0;
  initEquippedUmbrella();
  c2Umb.runStep=0;
  player.c2Block=false;
  if(dungeonEncounter.parasite)saved.parasite=dungeonEncounter.parasite;
  prepareSurfaceArt();
  if(saved.gasNoteRead)window.AdvNotes?.collect(gasNoteId,'legacy-read');
  for(const item of items)item.found=false;
  for(const note of hallNotes)note.found=false;
  hallCylinder.found=false;
  unlocked={...unlocked,...saved.unlocked};
  tankGas={...tankGas,...saved.tankGas};
  // Earlier saves can record gas without a separate acquisition flag.
  for(const type of ['H','He']){
    if(!Object.hasOwn(saved.unlocked||{},type)&&tankGas[type]>0)unlocked[type]=true;
  }
  sizes={...sizes,...structuredClone(saved.sizes||{})};
  stock=Object.fromEntries(Object.entries(sizes).map(([key,value])=>[key,value.length]));
  vendorIncident=vendorDisguised(saved.accidents);
  if(inflationTutorialComplete(saved)&&(!saved.inflationTutorialComplete||saved.tutorialTank)){
    saved.inflationTutorialComplete=true;
    delete saved.tutorialTank;
    saveInventory();
  }
  tutorialTank=inflationTutorialComplete(saved)||rpgGetMode()==='off'?null:saved.tutorialTank;
  tutorialShown=false;
  bringBalloonDog=bringBalloonDog||fresh;
  chargePractice=false;swordVisual=0;hammerVisual=0;
  elapsedSec=0;
  freeRounds=Number(saved.freeRounds)||0;
  for(const item of [...items,...hallExtraCoins]){
    if(item.type!=='coin'||!Object.hasOwn(saved.pendingStageCoins||{},item.saveX??item.x))continue;
    seen.add(item);
    collectedCoins.set(item,saved.pendingStageCoins[item.saveX??item.x]);
  }
  score=pendingCoins()+Object.values(saved.spentStageCoins||{}).reduce((sum,value)=>sum+value,0);
  dogWasRunning=false;
  if(retryAfterDeath&&Number.isFinite(saved.qaHp))saved.qaHp=player.maxHp;
  player.hp=Math.min(player.maxHp,Math.max(.5,saved.qaHp??(fresh?player.maxHp:player.hp)));
  templeStartHp=player.hp;
  collectInflatedBalloon();
  lastMobile={};
  Object.keys(mobileBtn).forEach(button=>{mobileBtn[button]=false});
  advMarkTestEntry('chapter3-temple-integration');
  gameState='playing';
  lastTime=0;fixedStepAccumulator=0;
  ui.hidden=false;
  if(typeof window.showPauseBtn==='function')window.showPauseBtn();
  if(saved.recovery&&!saved.recovery.atHome){
    if(saved.recovery.returning)proceedAfterRecovery(false);
    else showRecovery();
  }
}

function leave(){
  if(!active)return;
  stopGuardFootsteps();stopMechanismAudio();
  clearScarabWarningControls();
  screenFreezeForTest=false;
  exitSummary.remove();
  guide.close();
  collectInflatedBalloon();
  dismissRecovery();
  active=false;
  closeShop();
  syncTempleMusic();
  hideResultButtons();
  sfxLoop('run',false);
  sfxLoop('c35ScarabWalk',false);
  clearParasitePresentation();
  sfxLoop('c35Torch',false);stopShaftFireAudio();
  stopFallScream();
  releaseEquip(false);releaseAction();
  currentLevelIndex=previousStage;
  activeSlot=previousCombatSlot;
  const idx=LEVELS.indexOf(stage);
  if(idx>=0&&mode!=='clear')LEVELS.splice(idx,1);
  wrapper.classList.remove('c35-active');
  ui.hidden=true;
  document.getElementById('btn-attack').textContent='砍';
}

function returnTempleHome(){
  const saved=templeState();
  if(mode==='failed'){
    delete saved.parasite;
    delete saved.recovery;
    delete saved.qaHp;
    player.hp=templeStartHp;
    nextBringDog=false;
  }
  saved.retryAtHome=true;
  bringBalloonDog=false;
  leave();
  currentLevelIndex=getLevelIndexByStageId('3-4');
  gameState='failed';
  saveInventory();
  openHomeScreen('normal');
  return true;
}

for(const [button,action] of [['btn-go-home',()=>openHomeScreen('normal')],['btn-play-again',()=>begin(true,true)]]){
  for(const event of ['click','touchstart'])document.getElementById(button)?.addEventListener(event,e=>{
    if(!active||mode!=='clear')return;
    e.preventDefault();e.stopImmediatePropagation();action();
  },{capture:true,passive:false});
}

const bindings={left:'ArrowLeft',right:'ArrowRight',jump:'Space'};
function readNativeTouch(){
  for(const [button,code] of Object.entries(bindings)){
    const held=!!mobileBtn[button];
    if(held)keys[code]=true;
    else if(lastMobile[button])keys[code]=false;
    if(held&&!lastMobile[button])pressed[code]=true;
    lastMobile[button]=held;
  }
  if(mobileBtn.attack&&!lastMobile.attack)pressAction();
  else if(!mobileBtn.attack&&lastMobile.attack)releaseAction();
  lastMobile.attack=!!mobileBtn.attack;
}

const switchButton=document.getElementById('btn-switch-weapon');
let switchPointer;
let lastInputTouch=false;
addEventListener('pointerdown',event=>{if(active)lastInputTouch=event.pointerType==='touch'},{capture:true});
switchButton.addEventListener('pointerdown',event=>{
  if(!active||switchPointer!==undefined)return;
  event.preventDefault();
  switchPointer=event.pointerId;switchButton.setPointerCapture(switchPointer);
  pressEquip();
});
function stopSwitch(event,tap){
  if(event.pointerId!==switchPointer)return;
  switchPointer=undefined;releaseEquip(tap);
}
switchButton.addEventListener('pointerup',event=>stopSwitch(event,true));
switchButton.addEventListener('pointercancel',event=>stopSwitch(event,false));
switchButton.addEventListener('lostpointercapture',event=>stopSwitch(event,false));
for(const type of ['touchstart','mousedown','click']){
  switchButton.addEventListener(type,event=>{
    if(active){event.preventDefault();event.stopImmediatePropagation()}
  },true);
}
$('interact').addEventListener('pointerup',event=>{if(event.pointerType==='touch'){event.preventDefault();if(active&&gameState==='playing'&&mode==='play')pressed.KeyE=true}});
$('interact').onclick=()=>{if(active&&gameState==='playing'&&mode==='play')pressed.KeyE=true};
for(const button of $('climbControls').querySelectorAll('button')){
  const code=button.dataset.climb==='up'?'ArrowUp':'ArrowDown';
  button.addEventListener('pointerdown',event=>{if(!active||mode!=='play')return;event.preventDefault();button.setPointerCapture(event.pointerId);keys[code]=true;});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,event=>{event.preventDefault();keys[code]=false;});
}

native('update',base=>function(dt,dtMs){
  if(!active)return base.apply(this,arguments);
  if(gameState!=='playing'||isDiscoveryItemModalOpen())return;
  readNativeTouch();
  if(mode==='play'&&!chargePractice)elapsedSec+=(dtMs||16.667)/1000;
  update();
});
native('getChapterDisplayTitle',base=>function(){
  return active?'神殿遺跡':base.apply(this,arguments);
});
native('rpgHandleAction',base=>function(){
  if(active&&rpgActive?.id==='c35:scarab-warning'&&!scarabWarningTouch)return;
  return base.apply(this,arguments);
});
native('rpgHandleKey',base=>function(event){
  if(!active||rpgActive?.id!=='c35:scarab-warning'||scarabWarningTouch)return base.apply(this,arguments);
  event.preventDefault();
  if(!event.repeat&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&
    ((westLesson()?['ArrowLeft','KeyA']:['ArrowRight','KeyD']).includes(event.code))){
    rpgClose('finished');
    keys[event.code]=pressed[event.code]=true;
  }
  return true;
});
function withNativePose(render,character=p){
  const pose={x:character.x-player.w/2,y:character.y-player.h,onGround:character.ground,facingRight:character.face>0,
    vx:character.vx,vy:character.vy,invincible:character.invincible??flash,swordAnimTimer:swordVisual,swordAnimTotal:30,
    hammerAnimTimer:hammerVisual,popScare:0,c2Block:character===p&&umbrellaBlocking()};
  const prior=Object.fromEntries(Object.keys(pose).map(k=>[k,player[k]]));
  const priorSlot=activeSlot;
  const selected=currentGear()[0];
  if(['sword','hammer','umbrella'].includes(selected))activeSlot=selected;
  else activeSlot='none';
  Object.assign(player,pose);
  try{return render()}finally{Object.assign(player,prior);activeSlot=priorSlot}
}
native('drawWeaponDogHud',base=>function(){
  if(!active)return base.apply(this,arguments);
  const [id,name,art,,k]=currentGear();
  if(!k)return withNativePose(()=>base.apply(this,arguments));
  const isTank=id.startsWith('tank'), current=isTank?tankGas[k]:attached&&flightGas===k?flightCount:countFor(k), max=isTank?TANK_MAX:stock[k];
  return base(arguments[0],{id,name:id==='ballU'?'空飄氣球':name,currentDur:current,maxDur:max,
    image:assetReady(img[art])?img[art]:null,
    quantity:isTank?Math.round(current/max*100)+'%':current+'/'+max,
    gauge:isTank?'約 '+Math.floor(current/FULL_CHARGE)+' 顆':null});
});
native('sfxSyncFrame',base=>function(){
  if(!active)return base.apply(this,arguments);
  const playing=gameState==='playing'&&mode==='play'&&!document.hidden;
  const running=playing&&p.ground&&
    !inflating&&!attached&&!!(horizontalInput()||mobileBtn.left||mobileBtn.right)&&Math.abs(p.vx)>.5;
  syncTempleMusic();
  syncGuardFootsteps();
  syncFallScream(playing);
  syncTorchAudio(playing);
  const scarabsAudible=playing&&scene==='hall'&&!wellTravel&&scarabLesson!=='guide'&&
    dungeonEncounter.swarms.some(swarm=>swarm.moving&&Math.abs(p.x-swarm.x)<440);
  sfxLoop('c35ScarabWalk',scarabsAudible);
  const scarabVoice=SFX.loops.c35ScarabWalk;
  if(scarabVoice)scarabVoice.src.playbackRate.value=1.5;
  syncParasiteAudio(playing);
  if(!playing||scene!=='hall'||wellTravel)stopMechanismAudio();
  sfxLoop('run',running);
  sfxLoop(inflationSound,gameState==='playing'&&inflating&&!!keys.inflate&&!document.hidden);
});
function parasiteFraction(parasite){
  return Math.max(0,Math.min(1,encounters.parasiteTimeLeft(parasite,player.hp)/
    (Math.ceil(player.maxHp/encounters.parasiteRules.damage)*encounters.parasiteRules.tick)));
}
function drawParasiteHud(){
  const parasite=dungeonEncounter.parasite;
  if(!parasite||!['play','scarab-infection'].includes(mode))return;
  const left=encounters.parasiteTimeLeft(parasite,player.hp);
  const fraction=parasiteFraction(parasite);
  const urgent=fraction<=.25;
  const color=urgent?'#ff6577':fraction<=.5?'#ff9c80':'#ffd18e';
  const x=12,y=67,w=218,h=60;
  ctx.save();
  ctx.textBaseline='middle';
  const bg=ctx.createLinearGradient(0,y,0,y+h);
  bg.addColorStop(0,urgent?'#6d243e':'#42294c');
  bg.addColorStop(1,'#22122d');
  ctx.fillStyle=bg;ctx.strokeStyle=color;ctx.lineWidth=2.5;
  ctx.shadowColor=color;ctx.shadowBlur=urgent?10:3;
  ctx.beginPath();ctx.roundRect(x,y,w,h,13);ctx.fill();ctx.stroke();
  ctx.shadowBlur=0;
  ellipse(x+26,y+30,20,20,'rgba(255,255,255,.13)');
  const icon=img.parasiteIcon;
  if(assetReady(icon))ctx.drawImage(icon,x+7,y+11,38,38);
  txt('聖甲蟲入侵中！',x+53,y+25,16,'#fff1ea','left');
  txt(Math.ceil(left/60)+' 秒',x+w-12,y+25,16,color,'right');
  ctx.fillStyle='#1d1526';
  ctx.beginPath();ctx.roundRect(x+53,y+37,w-65,9,4.5);ctx.fill();
  if(fraction>0){
    ctx.fillStyle=color;
    ctx.beginPath();ctx.roundRect(x+53,y+37,(w-65)*fraction,9,4.5);ctx.fill();
  }
  ctx.restore();
}
native('draw',base=>function(){
  if(!active)return base.apply(this,arguments);
  if(screenFreezeForTest)return;
  draw();
  withNativePose(()=>drawHUD(stageResourceView()));
  drawParasiteHud();
  drawVersionInfo();
  drawTreasurePickupEffects();
  if(gameState==='paused'&&!rpgIsActive()){
    ctx.fillStyle='rgba(0,0,20,0.45)';ctx.fillRect(0,0,CANVAS_W,CANVAS_H);
  }
  ui.hidden=(gameState!=='playing'&&!(rpgActive?.id==='c35:dialog'&&tutorialTank&&tutorialShown))||isDiscoveryItemModalOpen();
});
native('pauseGame',base=>function(){
  if(active){
    stopGuardFootsteps();
    cancelInflation();
    closeEquipment();
    stopFallScream();
    sfxLoop('c35ScarabWalk',false);
    pauseParasiteAudio();stopMechanismAudio();
    sfxLoop('c35Torch',false);stopShaftFireAudio();
    releaseEquip(false);releaseAction();keys={};pressed={};lastMobile={};
  }
  return base.apply(this,arguments);
});
native('restart',base=>function(){
  if(!active)return base.apply(this,arguments);
  if(mode!=='recovery')begin(true,mode!=='failed');
});
native('loadLevel',base=>function(index){
  if(active&&LEVELS[index]!==stage)leave();
  return base.apply(this,arguments);
});
native('openHomeScreen',base=>function(){
  if(active&&mode!=='clear'&&mode!=='recovery')return returnTempleHome();
  if(active){leave();gameState='clear'}
  return base.apply(this,arguments);
});
native('hasValidPrepCheckpoint',base=>function(){
  return active&&mode==='failed'?false:base.apply(this,arguments);
});
native('v396ReturnHome',base=>function(){
  if(active&&mode!=='clear'&&mode!=='recovery')return returnTempleHome();
  return base.apply(this,arguments);
});
window.c35ResourceView=includeExtras=>{
  if(!active)return null;
  const view=resourceView();
  if(includeExtras)view.extras=[
    ...['H','He'].filter(type=>unlocked[type]).map(type=>({
      icon:'<img class="h2-ico" alt="" src="'+ASSETS['tank_'+type]+'">',
      value:Math.round(tankGas[type]/TANK_MAX*100)+'%',name:GAS_NAMES[type]+'瓶'
    })),
    ...['H','He','U'].filter(type=>stock[type]>0).map(type=>({
      icon:'<img class="h2-ico" alt="" src="'+gearSource('ball'+type)+'">',
      value:stock[type],name:{H:'氫氣球',He:'氦氣球',U:'空飄氣球'}[type]
    }))
  ];
  return view;
};
function saveQaHp(){
  if(Number.isFinite(templeState().qaHp))saveInventory();
}
native('saveInventory',base=>function(data){
  if(active&&(data===undefined||data===playerInventory)&&Number.isFinite(templeState().qaHp)){
    templeState().qaHp=player.hp;
  }
  return base.apply(this,arguments);
});
if(advDevMode()&&window.c35LaunchQa){
  window.c35QaResources={
    read(){
      if(!active||mode==='recovery'||mode==='clear')return null;
      return {...resourceView(),tankH:Number(unlocked.H),tankHe:Number(unlocked.He),
        gasH:tankGas.H/FULL_CHARGE,gasHe:tankGas.He/FULL_CHARGE,...stock};
    },
    apply(changes){
      if(!this.read())return false;
      if('coins' in changes)playerInventory.coins=Math.max(0,changes.coins-pendingCoins());
      if('round' in changes)playerInventory.roundBalloon=Math.max(0,changes.round-freeRounds);
      if('hp' in changes)templeState().qaHp=player.hp;
      for(const type of ['H','He']){
        const flag=changes['tank'+type],amount=changes['gas'+type];
        if(flag===0){unlocked[type]=false;tankGas[type]=0;}
        else {
          if(flag===1||amount>0)unlocked[type]=true;
          if(amount!==undefined&&amount!==tankGas[type]/FULL_CHARGE){
            tankGas[type]=Math.max(0,Math.min(TANK_MAX,amount*FULL_CHARGE));
          }
        }
      }
      for(const type of ['H','He','U']){
        if(!(type in changes))continue;
        const count=Math.min(changes[type],Math.max(999,stock[type]));
        sizes[type].length=Math.min(count,stock[type]);
        while(sizes[type].length<count)sizes[type].push(1);
        stock[type]=count;
      }
      if(currentGear()[0]!==gear)selectGear(currentGear()[0]);
      persistTemple();
      return true;
    }
  };
  window.c35ApplyQa=async function(scenario, fromGate=false){
    const surfaceLocation=Object.hasOwn(surface.locations,scenario)?surface.locations[scenario]:null;
    // URL reloads restore the surface bag. Other shortcuts explicitly stage a scene.
    if(!surfaceLocation||!fromGate)c2Flow().temple={};
    begin(true);
    if(scenario==='p2-parasite-full'||scenario==='p2-parasite-one'){
      scarabLesson=null;templeState().scarabEscapeComplete=true;
      dungeonEncounter.swarms[0].activated=true;
      player.hp=scenario==='p2-parasite-full'?Math.min(3,player.maxHp):1;
      moveToSafe(2300);cam=p.x-380;
      infectFromScarab();saveQaHp();return;
    }
    if(scenario==='p2-gate-motion'){
      scarabLesson=null;templeState().scarabEscapeComplete=true;
      const control=surface.controls.find(control=>control.id==='gate');
      moveToSafe(control.x-32,control.y);cam=p.x-380;
      playerInventory.craftedItems.basicHammer=Math.max(1,playerInventory.craftedItems.basicHammer||0);
      initEquippedHammer();gear='hammer';return;
    }
    if(scenario==='m04-p2-bandage'||scenario==='m04-p2-bandage-full'){
      scarabLesson=null;templeState().scarabEscapeComplete=true;
      moveToSafe(6028);cam=Math.max(0,Math.min(HALL_END-W,p.x-380));
      player.hp=scenario.endsWith('-full')?player.maxHp:Math.max(.5,player.maxHp-1);
      return;
    }
    if(scenario.startsWith('p1-')){
      const save=templeState(),[west,east]=dungeonEncounter.swarms;
      const at=(x,y=floor)=>{moveToSafe(x,y);cam=Math.max(0,Math.min(HALL_END-W,x-380));};
      if(scenario==='p1-vendor-buy'){
        scene='under';landed=true;at(SHOP-80);playerInventory.coins=Math.max(50,playerInventory.coins);
        openShop();return;
      }
      if(scenario==='p1-press-escape'){
        at(pressDeck.x+26,pressDeck.y);p.face=1;west.activated=true;
        west.x=surface.crusher.right;west.face=-1;lessonSwarmId='west';scarabLesson='chase';
        return;
      }
      if(scenario==='p1-well-escape'||scenario==='p1-pompom-escape'){
        if(scenario==='p1-well-escape')openWellFor('underground');
        at(west.x-560);return;
      }
      if(scenario==='p1-eric-escape'){
        scarabLesson='pending';east.x=shrineSites[1].x-500;east.face=1;
        west.activated=false;at(east.x+155);return;
      }
      scarabLesson=null;save.scarabEscapeComplete=true;west.activated=true;
      if(scenario==='p1-infection-known'||scenario==='p1-infection-unknown'){
        save.scarabShrineSeen=scenario.endsWith('-known');
        at(2300);infectFromScarab();return;
      }
      if(scenario==='p1-rescue-pompom'||scenario==='p1-rescue-eric'){
        const site=shrineSites[scenario.endsWith('eric')?1:0];
        at(site.x);encounters.infect(dungeonEncounter);return;
      }
      if(scenario==='p1-crusher-empty'||scenario==='p1-crusher-hit'){
        const control=surface.controls.find(control=>control.id==='press');
        at(control.x-32,control.y);
        west.x=scenario.endsWith('-hit')?(surface.crusher.left+surface.crusher.right)/2:west.right;
        playerInventory.craftedItems.basicHammer=Math.max(1,playerInventory.craftedItems.basicHammer||0);
        initEquippedHammer();gear='hammer';
        return;
      }
    }
    if(scenario==='temple-crusher'||scenario==='temple-ground-hydrogen'){
      scarabLesson=null;
      templeState().scarabEscapeComplete=true;
      dungeonEncounter.swarms[0].activated=true;
      if(scenario==='temple-crusher'){
        const control=surface.controls.find(control=>control.id==='press');
        moveToSafe(control.x-32,control.y);
      }else{
        moveToSafe(surface.ledges[0].x+35,surface.ledges[0].y);
      }
      cam=Math.max(0,Math.min(HALL_END-W,p.x-300));
      return;
    }
    if(['temple-sword-guard','temple-hammer-guard'].includes(scenario)){
      scarabLesson=null;
      templeState().scarabEscapeComplete=true;
      dungeonEncounter.swarms[0].activated=true;
      const id=scenario==='temple-sword-guard'?'sword':'hammer';
      const guard=dungeonEncounter.guards.find(guard=>guard.id===id);
      moveToSafe(guard.x-165);
      cam=Math.max(0,Math.min(HALL_END-W,p.x-320));
      for(const type of ['H','He','U']){
        sizes[type]=Array(4).fill(1);
        stock[type]=sizes[type].length;
      }
      for(const id of ['basicSword','basicHammer','balloonUmbrella']){
        playerInventory.craftedItems[id]=Math.max(1,playerInventory.craftedItems[id]||0);
      }
      initEquippedSword();
      initEquippedHammer();
      initEquippedUmbrella();
      gear='sword';
      return;
    }
    if(['temple-dual-gates','temple-parasite','temple-rescue','temple-failed'].includes(scenario)){
      scarabLesson=null;
      const saved=templeState();
      saved.scarabEscapeComplete=true;
      dungeonEncounter.swarms[0].activated=true;
      const betweenGates=scenario==='temple-dual-gates';
      const safeDeck=surface.decks.find(deck=>deck.x>surface.gates[0].x&&deck.y<400);
      const x=betweenGates?safeDeck.x+safeDeck.w/2:
        scenario==='temple-rescue'?shrineSites[0].x:surface.gates[0].x-255;
      moveToSafe(x,betweenGates?safeDeck.y:floor);
      cam=Math.max(0,Math.min(HALL_END-W,x-(betweenGates?W/2:250)));
      if(scenario==='temple-dual-gates'){
        for(const door of surface.gates){
          const button=surface.controls.find(control=>control.target===door.id);
          const y=surface.strikeFoot(button,surfaceState)-(1100-479)*.093;
          surface.strike(surfaceState,{x:button.x-3,y:y-3,w:6,h:6});
        }
      }else{
        encounters.infect(dungeonEncounter);
        dungeonEncounter.parasite.elapsed=scenario==='temple-parasite'?encounters.parasiteRules.tick-120:120;
        saved.parasite=dungeonEncounter.parasite;
        if(scenario==='temple-parasite')player.hp=Math.max(.5,player.maxHp-.5);
        if(scenario==='temple-rescue')encounters.visitShrine(saved.surfaceShrines??={},shrineSites[0].id);
        if(scenario==='temple-failed')encounterHurt(true);
      }
      persistTemple();
      return;
    }
    if(surfaceLocation){
      const {x,y}=surfaceLocation;
      moveToSafe(x,y);
      cam=Math.max(0,Math.min(HALL_END-W,x-380));
      return;
    }
    if(scenario==='m04-shaft-return'){
      returnFromFinalShaft();return;
    }
    if(['m04-p4-hall-flight','m04-p4-under-flight','m04-p4-high-flight'].includes(scenario)){
      scarabLesson=null;templeState().scarabEscapeComplete=true;
      scene=scenario==='m04-p4-under-flight'?'under':'hall';landed=scene==='under';
      moveToSafe(scenario==='m04-p4-high-flight'?3750:scene==='hall'?260:1370,scenario==='m04-p4-high-flight'?surface.lift.high:floor);
      for(const type of ['H','He','U']){sizes[type]=Array(flight.count(type,flight.well)).fill(1);stock[type]=sizes[type].length;}
      gear='ballH';cam=templeCameraX();camY=shaftCameraY();return;
    }
    if(scenario==='hall-art'||scenario==='m04-hall-high'){
      moveToSafe(scenario==='hall-art'?260:3750,scenario==='hall-art'?floor:surface.lift.high);
      cam=Math.max(0,Math.min(HALL_END-W,p.x-380));
      return;
    }
    if(scenario==='well-first'){
      p.x=HALL_TRAP-120;cam=p.x-380;
      return;
    }
    if(scenario==='well-open'){
      templeState().wellOpened=true;
      p.x=HALL_TRAP-90;cam=p.x-380;
      persistTemple();
      return;
    }
    scene='under';landed=true;
    const locations={hydrogen:1065,helium:230,teach:1100,empty:SHOP-150,
      'vendor-first':SHOP-120,'vendor-return':SHOP-120,fireH:FIRE_TORCH.x,
      fireU:FIRE_TORCH.x,fireMixed:FIRE_TORCH.x,portal:START,surface:START,mobile:SHOP-120,
      'terrain-west':530,'practice-walls':WALLS[0].x-155,'fire-pits':3060,'terrain-east':4310,
      'flight-guide':WELL_BOARD_X,'base-lift':START+320,'well-accident':START,'well-foil-accident':START,
      'inflate-art':START+185,'float-hydrogen':SHOP+50,'float-helium':SHOP+50,'float-foil':SHOP+50,
      'well-helium':START,'vendor-disguised':SHOP-80,'hurt-art':FIRE_RETRY,'gas-note-art':gasNotePlaces.under.x-290,
      'dungeon-start':START,'vendor-notes':gasNotePlaces.under.x-185,'fire-route':FIRE_RETRY,
      'exit-shaft':EXIT_SHAFT.left+32,'m04-exit-top':EXIT_SHAFT.goalX-30,'m04-p2-well-low':START};
    moveToSafe(locations[scenario]??START,scenario==='terrain-east'?365:(scenario==='dungeon-start'||scenario.startsWith('well-')&&['well-helium','well-accident','well-foil-accident'].includes(scenario))?WELL_HAY_TOP:scenario==='m04-exit-top'?EXIT_SHAFT.ledgeY:floor);
    const shaftQa={
      'm04-shaft-jump':{x:5277,y:floor},'m04-p3-shaft-H':{x:5202,y:floor,gas:'H'},'m04-p3-shaft-He':{x:5202,y:floor,gas:'He'},'m04-p3-shaft-U':{x:5202,y:floor,gas:'U'},'m04-shaft-fire-a':{deck:3,fire:0},
      'm04-shaft-fire-b':{deck:8,fire:1},'m04-shaft-fire-c':{deck:13,fire:2},
      'm04-shaft-bag-9':{deck:9,bag:true},'m04-shaft-bag-15':{deck:15,bag:true},
      'm04-p2-punch-right':{deck:5},'m04-p2-punch-left':{deck:10},'m04-p2-fall':{x:SHAFT_DROP_CENTER,y:-330,fall:true},'m04-p5-drop':{x:SHAFT_DROP_CENTER,y:-330,fall:true},'m04-p2-platform-drop':{deck:7},'m04-p5-float-return':{x:5295,y:-730,gas:'He'},
      'm04-p2-ladder':{x:SHAFT_LADDER.x,y:SHAFT_LADDER.bottom},'m04-p2-ladder-no-dog':{x:SHAFT_LADDER.x,y:SHAFT_LADDER.bottom},'m04-p2-supply':{deck:6},'m04-p8-boss-note':{deck:12},
    }[scenario];
    if(shaftQa){
      const deck=shaftQa.deck&&exitPlatforms[shaftQa.deck-1];
      moveToSafe(shaftQa.x??(deck.x+deck.w/2-(shaftQa.bag?50:0)),shaftQa.y??deck.y);
      if(scenario==='m04-p2-ladder-no-dog')bringBalloonDog=false;
      if(shaftQa.fall){p.ground=false;shaftFireClock=190;}
      if(shaftQa.fire!==undefined)shaftFireClock=(SHAFT_FIRE.cycle-shaftFireSites[shaftQa.fire].offset)%SHAFT_FIRE.cycle;
      if(shaftQa.bag){playerInventory.unlockedRecipes.balloonDice=true;playerInventory.craftedItems.balloonDice=Math.max(1,v395Count('balloonDice'));}
    }
    cam=templeCameraX();camY=shaftCameraY();
    if(scenario==='teach'){
      unlocked.H=true;tankGas.H=TANK_MAX;tutorialTank='H';tutorialShown=true;
      teachInflation();
    }
    if(scenario==='empty'){
      unlocked.H=true;tankGas.H=0;playerInventory.coins=Math.max(playerInventory.coins,5);
    }
    if(['vendor-return','mobile','empty'].includes(scenario))templeState().vendorMet=true;
    if(['terrain-west','practice-walls','fire-pits','terrain-east'].includes(scenario)){
      unlocked.He=true;
      tankGas.He=TANK_MAX;
      freeRounds+=Math.max(0,18-availableRounds());
      if(scenario==='practice-walls'){
        unlocked.H=true;tankGas.H=TANK_MAX;
        freeRounds+=Math.max(0,24-availableRounds());
      }
    }
    if(scenario==='fire-route'||scenario==='exit-shaft'||shaftQa){
      unlocked.He=true;
      tankGas.He=TANK_MAX;
      sizes.He=Array(scenario==='m04-shaft-jump'?0:scenario==='exit-shaft'||shaftQa?10:14).fill(1);
      stock.He=sizes.He.length;
      if(scenario==='exit-shaft'){
        unlocked.H=true;tankGas.H=TANK_MAX;sizes.H=Array(9).fill(1);stock.H=9;
      }
      gear=scenario==='m04-shaft-jump'?'sword':'ballHe';
      if(scenario==='m04-shaft-jump'){sizes.H=[];sizes.U=[];stock.H=stock.U=0;tankGas.He=0;}
      if(shaftQa?.gas){const type=shaftQa.gas;unlocked[type]=true;sizes[type]=Array(flight.count(type,flight.well)).fill(1);stock[type]=sizes[type].length;gear='ball'+type;}
      checkpoint=shaftQa?{x:5277,y:floor}:{x:p.x,y:p.y};
    }
    if(scenario==='m04-p2-well-low'){
      moveToSafe(START,WELL_HAY_TOP);unlocked.H=true;sizes.H=[1,1,1];stock.H=3;gear='ballH';templeState().vendorMet=true;
    }
    if(scenario==='inflate-art'){
      unlocked.H=true;
      tankGas.H=TANK_MAX;
      freeRounds+=Math.max(0,5-availableRounds());
      gear='tankH';
    }
    const previewGas={'float-hydrogen':'H','float-helium':'He','float-foil':'U','well-helium':'He','well-accident':'H','well-foil-accident':'U'}[scenario];
    if(previewGas){
      if(scenario!=='well-helium')templeState().vendorMet=true;
      if(scenario==='well-helium'){
        for(const type of ['H','He']){unlocked[type]=true;tankGas[type]=TANK_MAX;}
      }
      const count=scenario==='well-helium'?HELIUM_PREPARATION:scenario.startsWith('well-')?flight.count(previewGas,flight.well):11;
      stock[previewGas]=count;
      sizes[previewGas]=Array(count).fill(1);
      gear='ball'+previewGas;
    }
    if(scenario==='base-lift'){
      for(const type of ['H','He','U']){
        const count=flight.count(type,flight.minimum);
        sizes[type]=Array(count).fill(1);
        stock[type]=count;
      }
      gear='ballH';
    }
    if(scenario==='vendor-disguised'){
      templeState().accidents={U:1};
      templeState().vendorMet=true;
      vendorIncident=vendorDisguised(templeState().accidents);
      merchant();
    }

    if(scenario==='hurt-art'){
      flash=35;
      dialog('小V',[rpgLine('temple_hurt','哎唷……好痛！')],[],'hurt-art');
    }
    if(scenario==='surface'){
      templeState().wellOpened=true;
      wellReturn();
    }
    if(['fireH','fireU','fireMixed','portal'].includes(scenario)){
      const type=scenario==='fireH'||scenario==='portal'?'H':'U';
      if(scenario==='fireMixed')templeState().accidents={H:1};
      flightCount=2;sizes[type]=[1,1];stock[type]=2;
      injury(type,undefined,scenario==='portal'||scenario==='fireMixed');
      if(scenario==='portal'||scenario==='fireMixed'){
        templeState().recovery.until=Date.now();persistTemple();
        renderRecovery();
        if(scenario==='fireMixed')proceedAfterRecovery(false,true);
      }
    }else persistTemple();
    if(scenario==='flight-guide')openFlightGuide();
    if(scenario==='vendor-first')merchant();
  };
}
window.startTempleIntegration=begin;
window.resumeTempleAtEntrance=()=>proceedAfterRecovery(false);
})();
