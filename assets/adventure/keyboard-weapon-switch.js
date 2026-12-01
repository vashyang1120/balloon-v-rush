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
  cards.style.cssText = 'position:absolute;right:3%;top:24%;z-index:101;gap:8px;grid-template-columns:repeat(2,minmax(74px,1fr));background:#17203b;padding:10px;border-radius:12px';
  wrapper.append(cards);

  function options() {
    const boss = isOrangeKingStageActive();
    return [
      ['sword', '氣球劍', '🗡️', equippedSword.id && equippedSword.currentDur > 0],
      ['hammer', '氣球槌', '🔨', !boss && equippedHammer.id && equippedHammer.currentDur > 0],
      ['umbrella', '氣球雨傘', '☂️', !boss && typeof equippedUmbrella !== 'undefined' &&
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
    if (usable.length) equip(usable[(usable.findIndex(item => item[0] === activeSlot) + 1) % usable.length][0]);
  }

  function closeCards() {
    cards.hidden = true;
    cards.style.display = 'none';
  }

  function showCards() {
    if (!tabContext()?.press || stage?.active()) return;
    cards.replaceChildren();
    for (const [slot, label, art, usable] of options()) {
      if (!usable) continue;
      const card = document.createElement('button');
      card.type = 'button';
      card.textContent = art + ' ' + label;
      card.style.cssText = 'min-height:44px;border-radius:8px;font-weight:bold;color:#fff;background:#354467';
      card.onclick = () => {
        if (gameState === 'playing' && !locked() && options().some(item => item[0] === slot && item[3])) equip(slot);
        closeCards();
      };
      cards.append(card);
    }
    if (!cards.children.length) return;
    cards.hidden = false;
    cards.style.display = 'grid';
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
    pointerTimer = setTimeout(() => {
      pointerTimer = undefined;
      showCards();
    }, 420);
  });
  switchButton?.addEventListener('pointerup', event => {
    if (pointer !== event.pointerId) return;
    const tap = pointerTimer !== undefined;
    cancelPointer();
    if (tap && tabContext()?.press) advance();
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
    registerStage(handler) { stage = handler; }
  };

  function cancelHeldTab() {
    held = false;
    pendingRelease = undefined;
    stage?.cancel();
    cancelPointer();
    closeCards();
  }

  function tabContext() {
    if (isGameStartGateActive() || h2IsOpen() || advIsBlockingGame() ||
      document.getElementById('vb-frame-wrap')?.classList.contains('is-open') ||
      document.getElementById('wam-frame-wrap')) return null;

    if (rpgIsActive()) {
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
    return { press: advance };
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
  window.addEventListener('blur', cancelHeldTab);
  window.addEventListener('pagehide', cancelHeldTab);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelHeldTab();
  });
})();
