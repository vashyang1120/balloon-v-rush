// Tab belongs to Adventure during play. Focus ownership and permission to
// change equipment are separate so a locked action cannot release browser focus.
(() => {
  'use strict';
  let stage;
  let held = false;
  let pendingRelease;
  let pointer;
  let pointerTimer;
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
    .adv-gear-panel{position:absolute;right:2%;top:16%;z-index:9501;padding:6px;border:1px solid #b7dafa;border-radius:12px;background:#172439c9;color:#fff}
    .adv-gear-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}
    .adv-gear-panel.adv-gear-grid{width:min(40%,320px)}
    .adv-gear-panel[hidden]{display:none}
    .adv-gear-card{min-width:0;min-height:0;background:#233a55dc;border:1px solid #688fb5;border-radius:8px;display:grid;grid-template-rows:minmax(0,1fr) auto}
    .adv-gear-card.active{border-color:#ffdd83;background:#51476ad9}
    .adv-gear-card .adv-gear-pick{border:0;background:none;color:#fff;width:100%;min-height:34px;padding:2px 3px;display:flex;align-items:center;justify-content:center;gap:3px;font:bold clamp(9px,1.6vw,15px) system-ui;cursor:pointer}
    .adv-gear-icon{display:block;width:clamp(26px,6.4vh,58px);height:clamp(26px,6.4vh,58px);object-fit:contain;flex:none}
    .adv-gear-pick kbd{font-size:.72em;color:#d7ebff}
    .adv-gear-card.lesson-target{position:relative;border-color:#ffe494;box-shadow:0 0 10px #ffdc55}
    .adv-gear-card.lesson-target::before{content:"▼";position:absolute;top:-1em;left:46%;color:#fff185;pointer-events:none;text-shadow:0 0 7px #db8b12}
    .adv-gear-panel.lesson-select{top:10%;z-index:9610}
    .adv-gear-panel.lesson-select .adv-gear-card:not(.lesson-target){opacity:.62}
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
    if (!usable.length) return;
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
    rpgShowPage(rpgPageIdx + 1);
    return true;
  }

  function hammerLesson(legacy, durabilityLines) {
    const line = (text, extra = {}) => ({sp:'spirit',face:'star_spirit_normal',text,...extra});
    return [
      ...(!legacy ? [line('成功做出氣球槌了呢！試試看切換武器吧！',
        {focusSwitchBtn:true,equipmentStep:{event:'cycle',gear:'hammer'}})] : []),
      line('如果想直接選擇武器，只要按住切換鍵，就能打開武器選單喔！',
        {focusSwitchBtn:true,equipmentStep:{event:'open'}}),
      line('試著從選單裡選擇氣球槌吧！',{equipmentStep:{event:'pick',gear:'hammer'}}),
      ...(!legacy ? durabilityLines.map(text => line(text,{focusHud:true})) :
        [line('太好了！以後也可以長按切換鍵，直接選擇想用的武器。')])
    ];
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
    if (stage?.active() || (step ? step.event !== 'open' : !tabContext()?.press)) return;
    cards.replaceChildren();
    for (const [slot, label, art, usable] of options()) {
      if (!usable) continue;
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
    cards.hidden = false;
    if (step) lessonEvent('open');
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
    hammerLesson, lessonStep, lessonEvent, buildCard, iconSource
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
        if (step.event === 'pick') return {focus:'#adventure-equipment-cards button'};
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
    if (!stage?.active() && !cards.hidden && gameState !== 'playing') closeCards();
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
  const keyGuide = document.createElement('kbd');
  keyGuide.style.cssText = 'position:absolute;right:8%;top:24%;z-index:5;border:2px solid #ffe289;border-radius:9px;background:#233653;color:#fff8cf;padding:.4em .7em;box-shadow:0 0 16px #ffe282;font-size:clamp(13px,2.3vw,26px);pointer-events:none';
  keyGuide.textContent = '▼ Tab';
  keyGuide.hidden = true;
  const setFocus = window.rpgSetButtonFocus;
  window.rpgSetButtonFocus = function (button) {
    const result = setFocus.apply(this,arguments);
    document.querySelector('.rpg-btnfocus')?.classList.toggle('equipment-lesson-focus',
      button === 'btn-switch-weapon' && !!lessonStep());
    const step = lessonStep();
    if (step && !keyGuide.isConnected) document.getElementById('rpg-overlay')?.append(keyGuide);
    keyGuide.hidden = !step || step.event === 'pick' || rpgIsTouchControlsShown();
    if (!button && !rpgIsActive()) closeCards();
    return result;
  };
  window.addEventListener('blur', cancelHeldTab);
  window.addEventListener('pagehide', cancelHeldTab);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelHeldTab();
  });
})();
