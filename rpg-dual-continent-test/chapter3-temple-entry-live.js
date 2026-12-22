// The temple runtime and its media load only when a sandbox player enters 3-5.
(() => {
  'use strict';
  const query = new URLSearchParams();
  function recovery() {
    const active = c2Flow().temple?.recovery;
    if (active || !c34BagMode()) return active;
    if (!['3-4', 'start', 'pool'].includes(query.get('ch3test'))) return null;
    // A dev canyon entry keeps its inventory in the existing named test bag.
    // Restore that bag before opening a pending treatment after a reload.
    try {
      const saved = JSON.parse(localStorage.getItem(c34BagKey('3-4', c34BagMode())));
      if (!saved?.c2Flow?.temple?.recovery) return null;
      c34DevBegin('3-4');
      return c2Flow().temple.recovery;
    } catch { return null; }
  }
  const direct = query.get('devtools') === '1' && query.get('ch3test') === '3-5';
  const directQa = direct && query.get('guest') === '1' && query.get('sandbox') === '1' && [
    'teach','practice-walls','base-lift','well-accident','well-foil-accident','well-helium','hall-art',
    'vendor-first','vendor-disguised','fireMixed','dungeon-start','flight-guide',
    'vendor-notes','fire-route','exit-shaft','m04-shaft-jump','m04-p4-hall-flight','m04-p4-under-flight','m04-p4-high-flight','m04-p3-shaft-H','m04-p3-shaft-He','m04-p3-shaft-U','m04-shaft-fire-a','m04-shaft-fire-b','m04-shaft-fire-c','m04-shaft-bag-9','m04-shaft-bag-15','m04-p2-punch-right','m04-p2-punch-left','m04-p2-fall','m04-p5-drop','m04-p5-float-return','m04-p2-platform-drop','m04-p2-ladder','m04-p2-ladder-no-dog','m04-p2-supply','m04-p8-boss-note','m04-p2-well-low','m04-p2-bandage','m04-p2-bandage-full','terrain-east','m04-exit-top','m04-hall-high','m04-shaft-return',
    'surface-route','surface-strike','surface-lift','surface-gate','surface-note',
    'temple-dual-gates','temple-parasite','temple-rescue','temple-failed',
    'temple-sword-guard','temple-hammer-guard','temple-crusher','temple-ground-hydrogen',
    'p1-vendor-buy','p1-well-escape','p1-pompom-escape','p1-eric-escape','p1-infection-known','p1-infection-unknown','p1-rescue-pompom','p1-rescue-eric','p1-press-escape','p1-crusher-empty','p1-crusher-hit','p2-parasite-full','p2-parasite-one','p2-gate-motion'
  ].includes(query.get('qago')) ? query.get('qago') : null;
  window.c35HandlesQaAtGate=Boolean(directQa);
  let loading;
  function loadTemple() {
    if (!loading) {
      const files = [
        Object.assign(document.createElement('link'), {
          rel: 'stylesheet', href: 'chapter3-temple.css?v=chapter3-temple-it3-rev9-p4-bc'
        }),
        ...['chapter3-temple-flight','chapter3-temple-guide','chapter3-temple-accident','chapter3-temple-hall','chapter3-temple-surface','chapter3-temple-encounters','chapter3-temple'].map(script=>
          Object.assign(document.createElement('script'), {
            async:false,src:script+'.js?v=release-124'
          }))

      ];
      loading = Promise.all(files.map(el => new Promise((resolve, reject) => {
        el.onload = resolve;
        el.onerror = reject;
        document.head.append(el);
      }))).then(async() => {await window.c35TempleMediaReady;await window.B36?.sound?.batch(Object.keys(SFX_DEFS).filter(k=>k.startsWith('c35')).concat(['jump','land','coinPickup','balloonPickup','heal','levelClear']))}).catch(error => {
        files.forEach(el => el.remove());
        loading = null;
        throw error;
      });
    }
    return loading;
  }
  window.warmTemple=()=>loadTemple().catch(()=>{});
  function prepareTempleTest(bagStage) {
    c34DevBegin('3-5', bagStage);
    adventureTestLoadoutActive = false;
    initEquippedSword();
    initEquippedHammer();
    initEquippedUmbrella();
    normalizeActiveWeaponSlot();
  }
  if (query.get('devtools') === '1' && advDevMode()) {
    window.c35LaunchQa = async function (scenario, fromGate = false) {
      if (isGameStartGateActive()) { showHint('請先按開始冒險', 180); return; }
      await loadTemple();
      prepareTempleTest('3-5-qa');
      await window.c35ApplyQa(scenario, fromGate);
    };
  }
  let crossing = false;
  let entranceRun;
  let returningFromTreatment = false;
  window.c35RestorePortal = function (ready) {
    const index = getLevelIndexByStageId('3-4');
    runWithAssetGate(getAssetGroupsForLevel(index), '返回神殿入口…', () => {
      if (h2IsOpen()) {
        h2MapClose();
        closeHomeScreen();
      }
      currentLevelIndex = index;
      loadLevel(index);
      // The canyon has already been settled. Its endpoint is a retry corridor.
      coins.length = balloons260.length = roundBalloons.length = enemies.length = 0;
      currentHiddenTreasure = null;
      rpgOnAttemptStart();
      player.hp = player.maxHp;
      player.x = FINISH_X - 220;
      player.y = C34_LAY.y(C34_LAY.bank.h) - player.h;
      player.vx = player.vy = 0;
      player.onGround = true;
      cameraX = Math.max(0, Math.min(LEVEL_LENGTH-CANVAS_W, player.x-380));
      c34.camY = c34CamTarget(true);
      bringBalloonDog = true;
      levelStartBringDog = true;
      gameState = 'playing';
      returningFromTreatment = true;
      c2Proto.done = true;
      lastTime = 0;
      fixedStepAccumulator = 0;
      window.showPauseBtn?.();
      ready?.();
    });
  };
  const portalArt = new Image();
  portalArt.src = window.c35TempleMedia?.portal || 'chapter3-temple-assets/temple-portal.webp';
  const transition = document.createElement('div');
  transition.id = 'c35-portal-fade';
  transition.setAttribute('aria-hidden', 'true');
  transition.style.cssText = 'position:absolute;inset:0;background:#080818;z-index:100;pointer-events:none;opacity:0;transition:opacity .32s';
  transition.setAttribute('role','status');
  transition.style.cssText+=';display:grid;place-content:center;text-align:center;gap:10px;background:radial-gradient(ellipse at 50% 30%,#434074,#161530 68%);color:#fff1c9;font:bold clamp(15px,2.2vw,26px) sans-serif';
  transition.style.display='block';
transition.innerHTML='<canvas width="960" height="540" style="width:100%;height:100%;object-fit:contain"></canvas><progress hidden></progress>';
let templeFrame;
function animateTemple(){
 const meter=transition.querySelector('progress');
 const state={scene:'CHAPTER_3',title:'3-5　神殿遺跡',trivia:advLoadPickTrivia('CHAPTER_3')};
 const context=transition.querySelector('canvas').getContext('2d');
 function render(now){
   state.realP=state.dispP=Math.max(0,meter.position);
   advLoadRender(context,1,state,now);
   templeFrame=requestAnimationFrame(render);
 }
 render(performance.now());
}
  function showTempleLoad(on){
 cancelAnimationFrame(templeFrame);
 if(on)animateTemple();
    transition.style.opacity=on?'1':'0';
    transition.style.pointerEvents=on?'auto':'none';
    transition.setAttribute('aria-hidden',String(!on));
    transition.style.visibility=on?'visible':'hidden';
  }
  showTempleLoad(false);
  document.getElementById('game-wrapper').append(transition);

  function portalFrame(cx) {
    const artReady = portalArt.complete && portalArt.naturalWidth > 0;
    const custom = Boolean(window.c35TempleMedia?.portal);
    const top = custom ? 0 : 33;
    const bottom = custom ? portalArt.naturalHeight : 557;
    const height = 342;
    const width = artReady ? height * portalArt.naturalWidth / (bottom - top) : height;
    const ground = C34_LAY.y(C34_LAY.bank.h);
    return { top, bottom, height, width, ground,
      x: FINISH_X - cx - width * .42, y: ground - height + 2 };
  }

  const flag = window.drawFinishFlag;
  window.drawFinishFlag = function (cx) {
    if (!c34Is()) return flag.apply(this, arguments);
    const x = FINISH_X - cx;
    const ground = C34_LAY.y(C34_LAY.bank.h);
    if (portalArt?.complete && portalArt.naturalWidth) {
      const {top,bottom,width,height,x,y} = portalFrame(cx);
      ctx.drawImage(portalArt,0,top,portalArt.naturalWidth,bottom-top,x,y,width,height);
      return;
    }
    ctx.save();
    ctx.strokeStyle = '#bd955a'; ctx.fillStyle = '#221e2e'; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(x - 34, ground);
    ctx.lineTo(x - 34, ground - 59);
    ctx.bezierCurveTo(x - 34, ground - 110, x + 34, ground - 110, x + 34, ground - 59);
    ctx.lineTo(x + 34, ground); ctx.fill(); ctx.stroke(); ctx.restore();
  };

  // Redraw the door jamb over the running hero, using the same asset transform.
  const drawCompanion = window.drawCompanionDog;
  window.drawCompanionDog = function (cx) {
    if (!entranceRun) return drawCompanion.apply(this, arguments);
    drawCompanion.apply(this, arguments);
    if (!portalArt.complete || !portalArt.naturalWidth) return;
    const {top,bottom,width,height,x,y} = portalFrame(cx);
    ctx.save();
    ctx.beginPath();
    const edge = [[.53,.33],[.86,.33],[.98,.96],[.98,1],[.45,1],[.47,.87]];
    edge.forEach(([u,v],index) => ctx[index ? 'lineTo' : 'moveTo'](x+u*width,y+v*height));
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(portalArt,0,top,portalArt.naturalWidth,bottom-top,x,y,width,height);
    ctx.restore();
  };
  const portalStepStart = portal => portal.x + portal.width * .137;
  const update = window.update;
  window.update = function (dt,dtMs) {
    if (!entranceRun) {
      const result=update.apply(this, arguments);
      if (!crossing && gameState==='playing' && c34Is() && player.onGround && player.vx>0 &&
          player.x+player.w>=FINISH_X-160 && (bringBalloonDog || c34.dev)) {
        const threshold=portalStepStart(portalFrame(0));
        if (player.x+player.w*.66>=threshold) window.templePortal();
      }
      return result;
    }
    if (document.hidden) return;
    const run = entranceRun;
    if (run.complete) return;
    const distance = run.to-run.from;
    run.progress = Math.min(1,run.progress+(dtMs || 1000/60)/580);
    player.x = run.from+distance*run.progress;
    const frontFoot=player.x+player.w*.66;
    const climb=Math.max(0,Math.min(1,(frontFoot-run.stepStart)/(run.stepEnd-run.stepStart)));
    player.y = run.floor-player.h-17*climb;
    player.vx = run.progress<1 ? 3.8 : 0;
    player.vy = 0;
    const cameraGoal = Math.max(0,Math.min(LEVEL_LENGTH-CANVAS_W,FINISH_X-590));
    cameraX += (cameraGoal-cameraX)*.17;
    c34.camY = c34CamTarget(true);
    player.facingRight = true;
    player.onGround = true;
    frameCount++;
    if (run.progress===1) {
      run.complete = true;
      run.resolve();
    }
  };

  const draw = window.draw;
  window.draw = function () {
    if (!entranceRun) return draw.apply(this, arguments);
    const prior = gameState;
    gameState = 'playing';
    try { return draw.apply(this, arguments); }
    finally { gameState = prior; }
  };

  const levelClearSound = window.sfxOnLevelClear;
  window.sfxOnLevelClear = function () {
    if (!crossing) return levelClearSound.apply(this, arguments);
  };
  const showResult = window.showResultButtons;
  window.showResultButtons = function () {
    if (!crossing) return showResult.apply(this, arguments);
  };
  window.templePortal = function () {
    if (crossing || (!bringBalloonDog && !c34.dev)) return;
    crossing = true;
    const carriedDog = bringBalloonDog || c34.dev;
    const load = loadTemple().then(() => true, () => false);
    const run = new Promise(resolve => {
      const portal=portalFrame(0);
      entranceRun = { from:player.x, to:Math.max(player.x+55,FINISH_X+94),
        floor:portal.ground,stepStart:portalStepStart(portal),
        stepEnd:portal.x+portal.width*.31,progress:0,resolve };
    });
    advClearHeldInput();
    if (!returningFromTreatment) c34Complete('3-4');
    gameState = 'temple-entry';
    returningFromTreatment = false;
    H2.enterPending = false;
    hideResultButtons();
    const result = document.getElementById('result-overlay');
    if (result) result.style.display = 'none';
    run.then(() => {
      showTempleLoad(true);
      return Promise.all([load,new Promise(resolve => setTimeout(resolve,340))]);
    }).then(([ready]) => {
      entranceRun = null;
      if (!ready) throw new Error('Temple media could not load');
      bringBalloonDog = carriedDog;
      window.startTempleIntegration();
    }).catch(() => {
      entranceRun = null;
      openHomeScreen('normal');
      h2Toast('神殿素材載入失敗，可從小V之家重試。');
    }).finally(() => {
      crossing = false;
      showTempleLoad(false);
    });
  };
  const departCheck = window.h2DepartCheck;
  const retryTemple = () => c2Flow().temple?.retryAtHome === true;
  function templeDogDeparture() {
    const gate=c34DogDeparture();
    if(gate.kind==='blocked')return {...gate,msg:gate.msg.replace('3-4','3-5').replace('風之峽谷','神殿遺跡')};
    return {kind:'go',sub:retryTemple()?'🏛️ 重新挑戰 3-5 神殿遺跡':'🏛️ 前往 3-5 神殿遺跡'};
  }
  window.h2DepartCheck = function () {
    if (retryTemple() || c2Is34Clear() || recovery()?.atHome) return templeDogDeparture();
    return departCheck.apply(this, arguments);
  };
  const go = window.h2Go;
  function departTemple() {
    const gate=templeDogDeparture();
    if(gate.kind==='blocked'){h2Toast(gate.msg);h2ShowFix(gate.fix);return;}
    if (transition.style.opacity==='1'||h2Busy(900, 'c35go')) return;
    showTempleLoad(true);
    loadTemple().then(() => {
      const current=templeDogDeparture();
      if(current.kind==='blocked'){h2Toast(current.msg);h2ShowFix(current.fix);return;}
      bringBalloonDog=nextBringDog===true;
      levelStartBringDog=bringBalloonDog;nextBringDog=false;
      if(recovery()?.atHome)window.resumeTempleAtEntrance();
      else if(retryTemple()||c2Is34Clear())window.startTempleIntegration();
    }).catch(() => h2Toast('神殿素材載入失敗，請再按一次出發。')).finally(()=>showTempleLoad(false));
  }
  window.h2Go = function () {
    if (H2.flying) return;
    const temple = retryTemple() || c2Is34Clear() || recovery()?.atHome;
    const depart = () => temple ? departTemple() : go.apply(this, arguments);
    const id = (LEVELS[currentLevelIndex] || {}).stageId;
    if (/^3-[1-4]$/.test(id) && gameState === 'clear' && homeEntryMode !== 'failed') {
      const gate = h2DepartCheck();
      const target = '3-' + (Number(id.slice(2)) + 1);
      if (gate.kind === 'go' && (id !== '3-1' || gate.c2ready32) &&
          !(temple && (retryTemple() || recovery()?.atHome)) && c2MapAnchorId() === id) {
        const flight = h2MapDepartFlight(target);
        if (flight) return flight.then(depart);
      }
    }
    return depart();
  };
  const homeGoNext = window.homeGoNextLevel;
  window.homeGoNextLevel = function () {
    if (retryTemple() || c2Is34Clear() || recovery()?.atHome) return departTemple();
    return homeGoNext.apply(this, arguments);
  };
  const renderCenter = window.h2RenderCenter;
  window.h2RenderCenter = function () {
    const result = renderCenter.apply(this, arguments);
    if (retryTemple() || c2Is34Clear()) {
      const next = document.getElementById('h2-nextline');
      if (next) next.textContent = retryTemple()?'ⓘ 重新挑戰：3-5 神殿遺跡':'ⓘ 下一關：3-5 神殿遺跡';
    }
    return result;
  };
  const start = window.startAdventureFromGate;
  const start31 = window.c2Start31;
  window.c2Start31 = function () {
    if (c2Flow().temple) { delete c2Flow().temple; saveInventory(); }
    return start31.apply(this, arguments);
  };
  let entering = false;
  window.startAdventureFromGate = function () {
    if (!direct && !retryTemple() && (!recovery() || recovery().atHome)) return start.apply(this, arguments);
    if (!gameStartGateActive || !assetBootReady || entering) return;
    if (isTouchPlayDevice() && isPortraitNow()) { renderStartGate(); return; }
    entering = true;
    const button = document.getElementById('btn-start-gate-go');
    if (button) {button.disabled=true;button.textContent='正在準備神殿的畫面與音效…';}
    loadTemple().then(() => {
      gameStartGateActive = false;
      const gate = document.getElementById('start-gate-overlay');
      if (gate) {
        gate.style.display = 'none';
        gate.dataset.key = '';
        gate.replaceChildren();
      }
      advIntroChecked = true;
      advBootHomePending = null;
      advResumePromptDeferred = null;
      if (directQa) return window.c35LaunchQa(directQa, true);
      if (direct) prepareTempleTest('3-5');
      if (!direct && retryTemple() && (!recovery() || recovery().atHome)){
        currentLevelIndex=getLevelIndexByStageId('3-4');
        gameState='failed';
        openHomeScreen('normal');
        return;
      }
      return window.startTempleIntegration(true);
    }).catch(() => {
      entering = false;
      if (button) {
        button.disabled = false;
        button.textContent = '素材載入失敗，按這裡重試';
      }
    });
  };
})();

