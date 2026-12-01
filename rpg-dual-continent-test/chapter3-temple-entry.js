// The temple runtime and its media load only when a sandbox player enters 3-5.
(() => {
  'use strict';
  const query = new URLSearchParams(location.search);
  if (query.get('guest') !== '1' || query.get('sandbox') !== '1') return;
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
  let loading;
  function loadTemple() {
    if (!loading) {
      const files = [
        Object.assign(document.createElement('link'), {
          rel: 'stylesheet', href: 'chapter3-temple.css?v=chapter3-temple-it1-recovery'
        }),
        Object.assign(document.createElement('script'), {
          src: 'chapter3-temple.js?v=chapter3-temple-it1-recovery'
        })
      ];
      loading = Promise.all(files.map(el => new Promise((resolve, reject) => {
        el.onload = resolve;
        el.onerror = reject;
        document.head.append(el);
      }))).catch(error => {
        files.forEach(el => el.remove());
        loading = null;
        throw error;
      });
    }
    return loading;
  }
  let crossing = false;
  const portalArt = window.c35TempleMedia?.portal ? new Image() : null;
  if (portalArt) portalArt.src = window.c35TempleMedia.portal;
  const transition = document.createElement('div');
  transition.id = 'c35-portal-fade';
  transition.setAttribute('aria-hidden', 'true');
  transition.style.cssText = 'position:absolute;inset:0;background:#080818;z-index:100;pointer-events:none;opacity:0;transition:opacity .32s';
  document.getElementById('game-wrapper').append(transition);

  const flag = window.drawFinishFlag;
  window.drawFinishFlag = function (cx) {
    if (!c34Is()) return flag.apply(this, arguments);
    const x = FINISH_X - cx;
    if (portalArt?.complete && portalArt.naturalWidth) {
      ctx.drawImage(portalArt, x - 57, GROUND_Y - 116, 114, 116);
      return;
    }
    ctx.save();
    ctx.strokeStyle = '#bd955a'; ctx.fillStyle = '#221e2e'; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(x - 34, GROUND_Y);
    ctx.lineTo(x - 34, GROUND_Y - 59);
    ctx.bezierCurveTo(x - 34, GROUND_Y - 110, x + 34, GROUND_Y - 110, x + 34, GROUND_Y - 59);
    ctx.lineTo(x + 34, GROUND_Y); ctx.fill(); ctx.stroke(); ctx.restore();
  };

  const showResult = window.showResultButtons;
  window.showResultButtons = function () {
    if (!crossing) return showResult.apply(this, arguments);
  };
  window.templePortal = function () {
    if (crossing || (!bringBalloonDog && !c34.dev)) return;
    crossing = true;
    transition.style.opacity = '1';
    const carriedDog = bringBalloonDog || c34.dev;
    c34Complete('3-4');
    H2.enterPending = false;
    hideResultButtons();
    const result = document.getElementById('result-overlay');
    if (result) result.style.display = 'none';
    Promise.all([loadTemple(), new Promise(resolve => setTimeout(resolve, 340))]).then(() => {
      bringBalloonDog = carriedDog;
      window.startTempleIntegration();
    }).catch(() => {
      openHomeScreen('normal');
      h2Toast('神殿素材載入失敗，可從小V之家重試。');
    }).finally(() => {
      crossing = false;
      transition.style.opacity = '0';
    });
  };
  const departCheck = window.h2DepartCheck;
  window.h2DepartCheck = function () {
    if (c2Is34Clear() || recovery()?.atHome) return { kind: 'go', sub: '🏛️ 前往 3-5 神殿遺跡' };
    return departCheck.apply(this, arguments);
  };
  const go = window.h2Go;
  window.h2Go = function () {
    if (!c2Is34Clear() && !recovery()?.atHome) return go.apply(this, arguments);
    if (h2Busy(900, 'c35go')) return;
    loadTemple().then(() => {
      if(recovery()?.atHome)window.resumeTempleAtEntrance();
      else if (c2Is34Clear()) window.startTempleIntegration();
    }).catch(() => h2Toast('神殿素材載入失敗，請再按一次出發。'));
  };
  const renderCenter = window.h2RenderCenter;
  window.h2RenderCenter = function () {
    const result = renderCenter.apply(this, arguments);
    if (c2Is34Clear()) {
      const next = document.getElementById('h2-nextline');
      if (next) next.textContent = 'ⓘ 下一關：3-5 神殿遺跡';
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
    if (!direct && (!recovery() || recovery().atHome)) return start.apply(this, arguments);
    if (!gameStartGateActive || !assetBootReady || entering) return;
    if (isTouchPlayDevice() && isPortraitNow()) { renderStartGate(); return; }
    entering = true;
    const button = document.getElementById('btn-start-gate-go');
    if (button) button.disabled = true;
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
      window.startTempleIntegration(true);
    }).catch(() => {
      entering = false;
      if (button) {
        button.disabled = false;
        button.textContent = '素材載入失敗，按這裡重試';
      }
    });
  };
})();
