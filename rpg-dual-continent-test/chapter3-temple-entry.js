// The temple runtime and its media load only when a sandbox player enters 3-5.
(() => {
  'use strict';
  const query = new URLSearchParams(location.search);
  if (query.get('guest') !== '1' || query.get('sandbox') !== '1') return;
  const direct = query.get('devtools') === '1' && query.get('ch3test') === '3-5';
  let loading;
  function loadTemple() {
    if (!loading) {
      const files = [
        Object.assign(document.createElement('link'), {
          rel: 'stylesheet', href: 'chapter3-temple.css?v=c35-baseline-regression-1'
        }),
        Object.assign(document.createElement('script'), {
          src: 'chapter3-temple.js?v=c35-baseline-regression-1'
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
  const departCheck = window.h2DepartCheck;
  window.h2DepartCheck = function () {
    if (c2Is34Clear()) return { kind: 'go', sub: '🏛️ 前往 3-5 神殿遺跡' };
    return departCheck.apply(this, arguments);
  };
  const go = window.h2Go;
  window.h2Go = function () {
    if (!c2Is34Clear()) return go.apply(this, arguments);
    if (h2Busy(900, 'c35go')) return;
    loadTemple().then(() => {
      if (c2Is34Clear()) window.startTempleIntegration();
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
  if (!direct) return;
  let entering = false;
  window.startAdventureFromGate = function () {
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
