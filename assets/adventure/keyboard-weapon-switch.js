// Tab belongs to Adventure during play. Focus ownership and permission to
// change equipment are separate so a locked action cannot release browser focus.
(() => {
  'use strict';
  let stage;
  let held = false;
  let pendingRelease;

  window.adventureEquipmentKeyboard = {
    registerStage(handler) { stage = handler; }
  };

  function cancelHeldTab() {
    held = false;
    pendingRelease = undefined;
    stage?.cancel();
  }

  function tabContext() {
    if (isGameStartGateActive() || h2IsOpen() || advIsBlockingGame() ||
      document.getElementById('vb-frame-wrap')?.classList.contains('is-open') ||
      document.getElementById('wam-frame-wrap')) return null;

    if (rpgIsActive()) {
      // Dice uses the same RPG overlay but owns its own input behavior.
      if (rpgActive.ui || ['balloon-dice-invite', 'chapter3-treasure-invite'].includes(rpgActive.id)) return null;
      return { focus: '#rpg-overlay .rpg-box button:not([hidden])' };
    }
    if (isDiscoveryItemModalOpen()) {
      return discoveryModalMode === 'discovery' ?
        { focus: '#discovery-item-overlay button' } : null;
    }
    if (gameState !== 'playing') return null;
    if (stage?.active()) return stage.context();
    if (screenFreezeForTest || assetGateActive ||
      orangeKingInputLocked || player.hp <= 0 || player.invincible > 0) return {};
    return { press: cycleWeapon };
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
    if (event.code !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;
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
