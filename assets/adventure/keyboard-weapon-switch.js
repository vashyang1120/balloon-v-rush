// Tab belongs to Adventure during play. Focus ownership and permission to
// change equipment are separate so a locked action cannot release browser focus.
(() => {
  'use strict';
  let stage;
  let held = false;
  let pendingRelease;
  let pointer;
  let pointerTimer;
  let lessonTransition;
  const wrapper = document.getElementById('game-wrapper');
  const switchButton = document.getElementById('btn-switch-weapon');
  const action = document.getElementById('btn-attack');
  const cards = document.createElement('aside');
  cards.id = 'adventure-equipment-cards';
  cards.hidden = true;
  cards.setAttribute('aria-label', '選擇裝備');
  cards.className = 'adv-gear-grid adv-gear-panel';
  const style = document.createElement('style');
  style.textContent = `
    #game-wrapper{container-type:inline-size}
    .adv-gear-panel,.adv-gear-grid{--gear-size:clamp(60px,11.8cqw,116px);--gear-gap:5px}
    .adv-gear-panel{position:absolute;right:2%;bottom:20%;z-index:9501;padding:6px;border:1px solid #b7dafa;border-radius:12px;background:#172439dc;color:#fff}
    .adv-gear-grid{display:grid;grid-template-columns:repeat(var(--gear-columns,2),var(--gear-size));gap:var(--gear-gap);width:max-content}
    .adv-gear-panel[hidden]{display:none}
    .adv-gear-slot{grid-column:1/-1;display:flex;justify-content:flex-end}
    .adv-gear-close{border:0;border-radius:5px;padding:2px 8px;background:#4b6686;color:#fff;cursor:pointer}
    .adv-gear-card{aspect-ratio:1;position:relative;min-width:0;min-height:0;background:#233a55dc;border:1px solid #688fb5;border-radius:8px;display:grid;grid-template-rows:minmax(0,1fr) auto}
    .adv-gear-card.active{border-color:#ffdd83;box-shadow:inset 0 0 0 1px #ffdd83;background:#51476ad9}
    .adv-gear-card .adv-gear-pick{border:0;background:none;color:#fff;width:100%;min-height:0;padding:2px 2px 1px;display:grid;grid-template-rows:minmax(0,1fr) auto;justify-items:center;gap:1px;font:bold clamp(9px,1.5cqw,15px)/1.08 system-ui;cursor:pointer}
    .adv-gear-icon{display:block;width:94%;height:100%;min-height:0;object-fit:contain}
    .adv-gear-pick kbd{position:absolute;top:3px;right:4px;font-size:.72em;color:#d7ebff}
    .adv-gear-card.lesson-target{position:relative;border-color:#ffe494;box-shadow:0 0 10px #ffdc55}
    .adv-gear-card.lesson-target::before{content:"▼";position:absolute;top:-1em;left:46%;color:#fff185;pointer-events:none;text-shadow:0 0 7px #db8b12}
    .adv-gear-panel.touch-layout{right:16%}
    .adv-gear-panel.lesson-select{z-index:9610}
    .adv-gear-panel.lesson-select .adv-gear-card:not(.lesson-target){opacity:.62}
    #btn-switch-weapon,#rpg-overlay .rpg-btnfocus.equipment-lesson-focus{touch-action:none}
    #rpg-overlay .rpg-btnfocus.equipment-lesson-focus{pointer-events:auto;cursor:pointer}
  `;
  document.head.append(style);
  wrapper.append(cards);

  function options() {
    const boss = isOrangeKingStageActive();
    return [
      ['sword', '氣球劍', 'basicSword', equippedSword.id && equippedSword.currentDur > 0],
      ['hammer', '氣球槌', 'basicHammer', !boss && equippedHammer.id && equippedHammer.currentDur > 0],
      ['umbrella', '氣球雨傘', 'balloonUmbrella', !boss && typeof equippedUmbrella !== 'undefined' &&
        equippedUmbrella.id && equippedUmbrella.currentDur > 0]
    ];
  }

  function equip(slot) {
    if (slot === 'umbrella' && typeof c2EquipTool === 'function') c2EquipTool(slot, true);
    else activeSlot = slot;
    updateAction();
  }

  function updateAction() {
    if (!stage?.active() && action) {
      const label = activeSlot === 'umbrella' ? '撐傘' : activeSlot === 'hammer' ? '敲' : '砍';
      if (action.textContent !== label) action.textContent = label;
    }
  }

  function locked() {
    return screenFreezeForTest || assetGateActive || orangeKingInputLocked || player.hp <= 0 ||
      player.invincible > 0 || player.c2Block ||
      (typeof c2Lock !== 'undefined' && c2Lock.input && c2Is31());
  }

  function advance() {
    const usable = options().filter(item => item[3]);
    const step = lessonStep();
    if (!usable.length || lessonTransition) return;
    const slot = usable[(usable.findIndex(item => item[0] === activeSlot) + 1) % usable.length][0];
    equip(slot);
    if (step?.event === 'cycle') lessonEvent('cycle', slot);
  }

  function lessonStep() {
    return rpgIsActive() ? rpgActive.pages[rpgPageIdx]?.equipmentStep : null;
  }

  function lessonEvent(event, id) {
    const step = lessonStep();
    if (step?.event !== event || (step.gear && step.gear !== id)) return false;
    if (lessonTransition) return false;
    const scene = rpgActive;
    const page = rpgPageIdx;
    const proceed = () => {
      lessonTransition = null;
      if (rpgActive === scene && rpgPageIdx === page) rpgShowPage(page + 1);
    };
    if (event === 'cycle') {
      // Give the canvas one render between equipping and resuming the dialogue.
      lessonTransition = requestAnimationFrame(() => requestAnimationFrame(proceed));
    } else proceed();
    return true;
  }

  function switchLesson(desktop, touch, equipmentStep) {
    return {text: () => rpgIsTouchControlsShown() ? touch : desktop,
      focusSwitchBtn:true, focusHud:() => !rpgIsTouchControlsShown(), equipmentStep};
  }

  function hammerLesson(legacy, durabilityLines) {
    const line = (text, extra = {}) => ({sp:'spirit',face:'star_spirit_normal',text,...extra});
    const actionLine = (desktop, touch, equipmentStep) => line(null, switchLesson(desktop, touch, equipmentStep));
    return [
      ...(!legacy ? [
        line('成功做出氣球槌了呢！'),
        actionLine('按下 Tab 試著切換武器吧！','按下切換鍵試著切換武器吧！',{event:'cycle',gear:'hammer'}),
        line('沒錯！這樣就能切換武器囉！')
      ] : []),
      actionLine('如果想直接選擇武器，只要按住 Tab，就能打開武器選單喔！',
        '如果想直接選擇武器，只要按住切換鍵，就能打開武器選單喔！',{event:'open'}),
      line('試著從選單裡選擇氣球槌吧！',{focusSwitchBtn:true,equipmentStep:{event:'pick',gear:'hammer'}}),
      ...(!legacy ? durabilityLines.map(text => line(text,{focusHud:'durability'})) :
        [line('太好了！以後也可以長按切換鍵，直接選擇想用的武器。')])
    ];
  }

  function layoutCards(grid, count) {
    grid.style.setProperty('--gear-columns', count <= 4 ? Math.max(1, count) : Math.ceil(count / 2));
  }

  function iconSource(id) {
    const path = h2IconDef(id)?.path;
    return path ? getAssetSourceCandidates(path)[0]?.url : '';
  }

  function buildCard({id,label,src,slot,selected,onPick}) {
    const card = document.createElement('div');
    card.className = 'adv-gear-card' + (selected ? ' active' : '');
    card.dataset.gear = id;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'adv-gear-pick';
    button.setAttribute('aria-pressed', String(selected));
    button.setAttribute('aria-keyshortcuts', String(slot));
    if (src) {
      const icon = document.createElement('img');
      icon.className = 'adv-gear-icon';
      icon.alt = '';
      icon.src = src;
      button.append(icon);
    }
    const name = document.createElement('span');
    name.textContent = label;
    const key = document.createElement('kbd');
    key.textContent = slot;
    key.setAttribute('aria-hidden','true');
    button.append(name,key);
    button.onclick = onPick;
    card.append(button);
    return card;
  }

  function closeCards() {
    cards.hidden = true;
    cards.classList.remove('lesson-select');
  }

  function showCards() {
    const step = lessonStep();
    if (stage?.active() || (step ? !['open','pick'].includes(step.event) : !tabContext()?.press)) return;
    cards.replaceChildren();
    const enabled=options().filter(([slot,,,usable])=>usable&&(!step||slot!=='umbrella'));
    if (!enabled.length) return;
    layoutCards(cards,enabled.length);
    const header=document.createElement('div');
    header.className='adv-gear-slot';
    const dismiss=document.createElement('button');
    dismiss.type='button';dismiss.className='adv-gear-close';dismiss.textContent='關閉裝備';
    dismiss.onclick=closeCards;header.append(dismiss);cards.append(header);
    for (const [slot, label, art] of enabled) {
      const card = buildCard({id:slot,label,src:iconSource(art),
        slot:options().findIndex(option=>option[0]===slot)+1,selected:activeSlot===slot,onPick:()=>{
          const currentStep = lessonStep();
          if (currentStep?.event === 'pick') {
            if (currentStep.gear !== slot) return;
            equip(slot);
            closeCards();
            lessonEvent('pick',slot);
          } else {
            if (gameState === 'playing' && !locked() && options().some(item => item[0] === slot && item[3])) equip(slot);
            closeCards();
          }
        }});
      if (step && slot === 'hammer') card.classList.add('lesson-target');
      cards.append(card);
    }
    if (!cards.children.length) return;
    cards.classList.toggle('lesson-select', !!step);
    cards.classList.toggle('touch-layout',rpgIsTouchControlsShown());
    cards.hidden = false;
    if (step?.event === 'open') lessonEvent('open');
  }

  function pressNative() {
    clearTimeout(pointerTimer);
    pointerTimer = setTimeout(() => {
      pointerTimer = undefined;
      showCards();
    }, 420);
  }

  function releaseNative() {
    const tap = pointerTimer !== undefined;
    cancelPointer();
    if (tap && (lessonStep()?.event === 'cycle' || (!lessonStep() && gameState === 'playing' && !locked()))) advance();
  }

  function cancelPointer() {
    clearTimeout(pointerTimer);
    pointerTimer = undefined;
    pointer = undefined;
  }

  switchButton?.addEventListener('pointerdown', event => {
    if (stage?.active() || pointer !== undefined || !tabContext()?.press) return;
    event.preventDefault();
    pointer = event.pointerId;
    switchButton.setPointerCapture(pointer);
    pressNative();
  });
  switchButton?.addEventListener('pointerup', event => {
    if (pointer === event.pointerId) releaseNative();
  });
  switchButton?.addEventListener('pointercancel', cancelPointer);
  switchButton?.addEventListener('lostpointercapture', cancelPointer);
  for (const type of ['touchstart', 'mousedown', 'click']) {
    switchButton?.addEventListener(type, event => {
      if (stage?.active()) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (type === 'click' && event.detail === 0 && tabContext()?.press) advance();
    }, {capture:true, passive:false});
  }

  const legacyTool = document.createElement('style');
  legacyTool.textContent = '#btn-switch-tool{display:none!important}';
  document.head.append(legacyTool);
  const drawHud = window.drawWeaponDogHud;
  if (typeof drawHud === 'function') window.drawWeaponDogHud = function () {
    updateAction();
    return drawHud.apply(this, arguments);
  };

  window.adventureEquipmentKeyboard = {
    registerStage(handler) { stage = handler; },
    hammerLesson, switchLesson, lessonStep, lessonEvent, buildCard, layoutCards, iconSource
  };

  function cancelHeldTab() {
    held = false;
    pendingRelease = undefined;
    pointerLessonRelease = undefined;
    stage?.cancel();
    cancelPointer();
    // The lesson still requires a card pick after the window regains focus.
    if (lessonStep()?.event !== 'pick') closeCards();
  }

  function tabContext() {
    if (isGameStartGateActive() || h2IsOpen() || advIsBlockingGame() ||
      document.getElementById('vb-frame-wrap')?.classList.contains('is-open') ||
      document.getElementById('wam-frame-wrap')) return null;

    if (rpgIsActive()) {
      const step = lessonStep();
      if (step) {
        if (stage?.active()) return stage.context();
        if (step.event === 'pick' && !cards.hidden) return {focus:'#adventure-equipment-cards button'};
        return {press:pressNative,release:releaseNative};
      }
      // Dice uses the same RPG overlay but owns its own input behavior.
      if (rpgActive.ui || ['balloon-dice-invite', 'chapter3-treasure-invite'].includes(rpgActive.id)) return null;
      const options = document.querySelector('#rpg-overlay .rpg-options:not([hidden]) button');
      return { focus: options ? '#rpg-overlay .rpg-options button' : '#rpg-overlay .rpg-box > .rpg-next:not([hidden])' };
    }
    if (isDiscoveryItemModalOpen()) {
      return discoveryModalMode === 'discovery' ?
        { focus: '#discovery-item-overlay button' } : null;
    }
    if (gameState !== 'playing') return null;
    if (stage?.active()) return stage.context();
    if (!cards.hidden) return { focus: '#adventure-equipment-cards button' };
    if (locked()) return {};
    return { press: pressNative, release: releaseNative };
  }

  function moveModalFocus(selector, backward) {
    const buttons = [...document.querySelectorAll(selector)].filter(button =>
      !button.disabled && button.getClientRects().length > 0);
    const index = buttons.indexOf(document.activeElement);
    if (!buttons.length) return;
    const next = index < 0 ? (backward ? buttons.length - 1 : 0) :
      (index + (backward ? -1 : 1) + buttons.length) % buttons.length;
    buttons[next].focus();
  }

  window.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (lessonStep()?.event === 'pick' && cards.contains(document.activeElement) &&
      ['Enter','NumpadEnter','Space'].includes(event.code)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) document.activeElement.click();
      return;
    }
    if (event.code === 'Escape' && !cards.hidden) {
      closeCards();
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if (!stage?.active() && !cards.hidden && gameState !== 'playing' && lessonStep()?.event !== 'pick') closeCards();
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code);
    if (digit && !stage?.active() && gameState === 'playing' && !rpgIsActive() &&
      !isGameStartGateActive() && !h2IsOpen() && !isDiscoveryItemModalOpen()) {
      if (advAnyDevModeOn()) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const item = options()[Number(digit[1]) - 1];
      if (item?.[3] && !event.repeat && !locked()) { equip(item[0]); closeCards(); }
      return;
    }
    if (event.code !== 'Tab') return;
    const context = tabContext();
    if (!context) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat || held || document.hidden || !document.hasFocus()) return;
    held = true;
    if (context.focus) moveModalFocus(context.focus, event.shiftKey);
    else if (!event.shiftKey && context.press) {
      context.press();
      pendingRelease = context.release;
    }
  }, true);

  window.addEventListener('keyup', event => {
    if (event.code !== 'Tab') return;
    const release = pendingRelease;
    held = false;
    pendingRelease = undefined;
    if (release) {
      if (!document.hidden && document.hasFocus()) release();
      else stage?.cancel();
    }
  }, true);

  // RPG highlights a clone of the native switch control over its dark overlay.
  // Route the real touch gesture through the same press/release behavior as Tab.
  wrapper.addEventListener('pointerdown', event => {
    const step = lessonStep();
    const focus = event.target.closest?.('.rpg-btnfocus');
    if (!focus || !step || pointer !== undefined || !tabContext()?.press) return;
    event.preventDefault();
    pointer = event.pointerId;
    focus.setPointerCapture(pointer);
    const context = tabContext();
    context.press();
    pointerLessonRelease = context.release;
  }, true);
  let pointerLessonRelease;
  for (const type of ['touchstart','touchend','click']) {
    wrapper.addEventListener(type, event => {
      if (!event.target.closest?.('.rpg-btnfocus.equipment-lesson-focus')) return;
      event.preventDefault();
      event.stopPropagation();
    }, {capture:true,passive:false});
  }
  wrapper.addEventListener('contextmenu', event => {
    if (event.target.closest?.('#btn-switch-weapon, .rpg-btnfocus.equipment-lesson-focus')) event.preventDefault();
  });
  wrapper.addEventListener('pointerup', event => {
    if (!pointerLessonRelease || pointer !== event.pointerId) return;
    const release = pointerLessonRelease;
    pointerLessonRelease = undefined;
    pointer = undefined;
    release();
  });
  wrapper.addEventListener('lostpointercapture', event => {
    if (pointerLessonRelease && pointer === event.pointerId) cancelHeldTab();
  });
  const setFocus = window.rpgSetButtonFocus;
  window.rpgSetButtonFocus = function (button) {
    const result = setFocus.apply(this,arguments);
    document.querySelector('.rpg-btnfocus')?.classList.toggle('equipment-lesson-focus',
      button === 'btn-switch-weapon' && !!lessonStep());
    if (!button && (!rpgIsActive() || lessonStep()?.event !== 'pick')) closeCards();
    return result;
  };
  window.addEventListener('blur', cancelHeldTab);
  window.addEventListener('pagehide', cancelHeldTab);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelHeldTab();
  });
})();
