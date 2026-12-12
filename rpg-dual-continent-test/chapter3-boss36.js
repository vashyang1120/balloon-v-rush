// Chapter 3-6 — Boss arena (B01: scene and architecture integration only).
//
// Scope of B01 (派對島總 PM 3-6 Boss B01):
//   ・an independent 3-6 scene / runtime / Boss state machine / QA entry
//   ・a Boss-arena positioning test with the approved temple terrain art
//   ・the giant Boss is drawn in the BACKGROUND layer; the player and the standable platforms stay in the foreground
//   ・Boss character's right hand (screen left) = fire cannon, left hand (screen right) = high-pressure water gun,
//     assembled from the formal layered parts on their shared source canvas
//   ・the existing player controls, equipment and balloon physics (main.js) are used as they are
// Not in B01: attack numbers, final platform layout, story, difficulty (all placeholders below are marked TBD).
//
// Isolation: this file does nothing unless the page is the dual baseline opened with
//   ?guest=1&sandbox=1&devtools=1&ch3test=3-6   (developer mode, sandbox guest)
// It never loads the 3-5 temple runtime, never edits main.js / 3-5 files, and only wraps global functions while
// the 3-6 stage is the current level.
(() => {
'use strict';
const query = new URLSearchParams(location.search);
if (query.get('guest') !== '1' || query.get('sandbox') !== '1' || query.get('devtools') !== '1' || query.get('ch3test') !== '3-6') return;
if (typeof ADV_WORKSPACE === 'undefined' || !ADV_WORKSPACE || typeof advDevMode !== 'function' || !advDevMode()) return;

const VERSION = 'ch3-6-boss-b01';
const STAGE_ID = '3-6';
const ASSET_DIR = 'rpg-dual-continent-test/chapter3-temple-assets/';

// ── Art inventory ──────────────────────────────────────────────────────────────────────────────
// Files listed under `missing` are named by the PM notice but are not in the repository on any branch.
// They are NOT regenerated or replaced: the giant Boss is drawn as a labelled frame until they arrive.
const ART = {
  required: {
    'A23 V2': { status: 'missing', note: '詐術師本體（指定 V2）— repository 只有 A23 V1 boss_trickster_idle.png' },
    'A24 V3': { status: 'missing', note: '詐術師分層持械雙臂（指定 V3）＋正式錨點清冊 — repository 只有 A24 V2 五張拆件，無錨點清冊' },
  },
  // Approved earlier versions already in the repository. Used only when the QA switch ?bossart=v2ref is on,
  // as a positioning reference for the assembly pipeline; the HUD labels them as reference art.
  reference: {
    idle: 'boss_trickster_idle.png',                       // A23 (V1), 1024×1536
    upperArmRight: 'boss_trickster_upper_arm_right.png',   // A24 V2, shared canvas 1792×1536 (screen left)
    forearmRightFire: 'boss_trickster_forearm_right_fire.png',
    body: 'boss_trickster_body.png',
    upperArmLeft: 'boss_trickster_upper_arm_left.png',     // screen right
    forearmLeftWater: 'boss_trickster_forearm_left_water.png',
  },
  // Existing approved temple terrain (3-5 assets, read only).
  temple: {
    far: 'chapter3_temple_bg_far.webp',
    near: 'chapter3_temple_bg_near.webp',
    groundCenter: 'temple_ground_center_seamless_v2.png',
    groundLeft: 'temple_ground_left_end_v2_2.png',
    groundRight: 'temple_ground_right_end_v2_2.png',
    platform: 'sandstone-platform.webp',
    wallTorch: 'temple_wall_torch.png',
    pillar: 'hall/temple_bg_support_pillar_v1.webp',
  },
};
// A24 shared source canvas (all five parts are drawn at the same origin — the delivered relative positions).
const A24_CANVAS = { w: 1792, h: 1536, sole: 1522, centerX: 926 };   // sole / centre from the V2 body alpha bounds
const A23_CANVAS = { w: 1024, h: 1536, sole: 1522, centerX: 514 };
// Draw order: arms behind the body, weapons in front (A24 V2 layer order).
const A24_ORDER = ['upperArmRight', 'upperArmLeft', 'body', 'forearmRightFire', 'forearmLeftWater'];
const useReference = query.get('bossart') === 'v2ref';

const images = {};
const assetLog = {};
function loadArt(key, file) {
  const loader = window.AdventureAssetLoader;
  assetLog[key] = { file, status: 'loading' };
  if (!loader) {
    const im = new Image();
    im.onload = () => { images[key] = im; assetLog[key].status = 'ok'; };
    im.onerror = () => { assetLog[key].status = 'failed'; };
    im.src = resolveAdventureAssetSrc(ASSET_DIR + file);
    return;
  }
  const candidates = loader.candidates(ASSET_DIR + file, [], resolveAdventureAssetSrc, VERSION);
  loader.load(candidates, { priority: loader.Priority.SCENE }, blob => loader.imageFromBlob(blob, false))
    .then(({ value, url }) => { images[key] = value; assetLog[key] = { file, status: 'ok', url, size: value.naturalWidth + '×' + value.naturalHeight }; })
    .catch(error => { assetLog[key] = { file, status: 'failed', error: error.message }; console.warn('[3-6] 素材載入失敗', file, error.message); });
}
const ready = key => { const im = images[key]; return !!(im && im.complete !== false && im.naturalWidth); };

// ── Arena (positioning test — platform layout is provisional, not final) ─────────────────────────
const ARENA = {
  length: CANVAS_W,                         // one screen; the camera stays at 0
  floor: GROUND_Y,
  // Standable foreground platforms (provisional positions for the layering test; final layout is B02+).
  platforms: [
    { id: 'L', x: 96, y: GROUND_Y - 112, w: 176 },
    { id: 'C', x: 392, y: GROUND_Y - 206, w: 176 },
    { id: 'R', x: 688, y: GROUND_Y - 112, w: 176 },
  ],
  start: { x: 60 },
  // Boss: normal size on the floor before growing; giant behind the arena afterwards.
  boss: {
    intro: { x: 800, sole: GROUND_Y, height: 170 },        // visible body height in px
    giant: { x: CANVAS_W / 2, sole: GROUND_Y + 40, height: 420 },
  },
};

// ── Boss state machine ───────────────────────────────────────────────────────────────────────────
// Durations are presentation placeholders (frames @60fps). Attack states only telegraph: no hitbox, no damage,
// no numbers — those are decided in a later batch (TBD).
const STATES = {
  dormant:       { label: '待機（未現身）' },
  intro:         { label: '登場（一般尺寸）', frames: 90, next: 'grow' },
  grow:          { label: '巨大化 → 退到背景層', frames: 110, next: 'idle' },
  idle:          { label: '巨大待機（背景層）' },
  telegraphFire: { label: '火砲預備（TBD：無判定）', frames: 75, next: 'idle', tbd: true },
  telegraphWater:{ label: '水柱槍預備（TBD：無判定）', frames: 75, next: 'idle', tbd: true },
  stagger:       { label: '硬直（TBD）', frames: 90, next: 'idle', tbd: true },
  defeated:      { label: '擊敗（TBD：無結算）', tbd: true },
};
const boss = { state: 'dormant', t: 0, history: [] };
function setState(next) {
  if (!STATES[next]) return false;
  boss.state = next; boss.t = 0;
  boss.history.push({ state: next, frame: typeof frameCount === 'number' ? frameCount : 0 });
  if (boss.history.length > 40) boss.history.shift();
  renderPanel();
  return true;
}
function stepBoss() {
  const s = STATES[boss.state];
  boss.t++;
  if (boss.state === 'dormant' && player.x > ARENA.start.x + 120) setState('intro');
  else if (s.frames && boss.t >= s.frames && s.next) setState(s.next);
}
const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
// Current placement: { x, sole, height, layer, growth 0..1 }
function bossPose() {
  const { intro, giant } = ARENA.boss;
  let g = 0;
  if (boss.state === 'grow') g = ease(boss.t / STATES.grow.frames);
  else if (!['dormant', 'intro'].includes(boss.state)) g = 1;
  return {
    x: intro.x + (giant.x - intro.x) * g,
    sole: intro.sole + (giant.sole - intro.sole) * g,
    height: intro.height + (giant.height - intro.height) * g,
    growth: g,
    visible: boss.state !== 'dormant',
    layer: 'background',
  };
}

// ── Stage definition (pushed only for this QA entry) ─────────────────────────────────────────────
const STAGE = {
  chapterId: 3, stageId: STAGE_ID, devPrototype: true, noTimeLimit: true, boss36: true,
  displayName: '3-6 詐術師 Boss 競技場（B01 定位測試）', name: '3-6 Boss 競技場', shortName: 'Boss 競技場',
  length: ARENA.length, emoji: '🎩',
  hints: [],
  buildPlatforms: () => ARENA.platforms.map(p => ({ x: p.x, y: p.y, w: p.w, h: 22, b36: true, b36Id: p.id })),
  buildWindVents: () => [], spikePits: [], cameraZones: [],
  buildCoins: () => [], buildBalloons: () => [], buildSpikes: () => [], buildTackHazards: () => [],
  buildTrees: () => [], buildEnemies: () => [], buildOranges: () => [], buildRoundBalloons: () => [],
};
if (getLevelIndexByStageId(STAGE_ID) < 0) LEVELS.push(STAGE);
const active = () => { const lv = LEVELS[currentLevelIndex]; return !!(lv && lv.boss36); };

// ── Drawing ──────────────────────────────────────────────────────────────────────────────────────
function cover(im, alpha = 1) {
  const s = Math.max(CANVAS_W / im.naturalWidth, CANVAS_H / im.naturalHeight);
  const w = im.naturalWidth * s, h = im.naturalHeight * s;
  ctx.globalAlpha = alpha;
  ctx.drawImage(im, (CANVAS_W - w) / 2, (CANVAS_H - h) / 2, w, h);
  ctx.globalAlpha = 1;
}
function drawArenaBack() {
  ctx.fillStyle = '#1d1524'; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  if (ready('far')) cover(images.far);
  // (mid layer with the 3-5 statues is not used: the giant Boss needs a quiet wall behind it)
  if (ready('near')) cover(images.near);
  // side pillars + torches frame the arena (existing hall art)
  if (ready('pillar')) {
    const im = images.pillar, h = GROUND_Y + 10, w = h * im.naturalWidth / im.naturalHeight;
    ctx.drawImage(im, -w * 0.35, 0, w, h);
    ctx.save(); ctx.translate(CANVAS_W, 0); ctx.scale(-1, 1); ctx.drawImage(im, -w * 0.35, 0, w, h); ctx.restore();
  }
  if (ready('wallTorch')) {
    const im = images.wallTorch, w = 72, h = w * im.naturalHeight / im.naturalWidth;
    ctx.drawImage(im, 40, 150, w, h);
    ctx.save(); ctx.translate(CANVAS_W, 0); ctx.scale(-1, 1); ctx.drawImage(im, 40, 150, w, h); ctx.restore();
  }
}
function drawGiantFrame(pose, label) {
  // Missing-art placeholder: the expected silhouette box (A24 shared-canvas proportions) + weapon sides.
  const k = pose.height / (A24_CANVAS.sole - 21);
  const w = (1635 - 162) * k, top = pose.sole - pose.height;
  ctx.save();
  ctx.setLineDash([10, 7]); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,214,120,.9)'; ctx.fillStyle = 'rgba(40,20,50,.45)';
  ctx.beginPath(); ctx.roundRect(pose.x - w / 2, top, w, pose.height, 18); ctx.fill(); ctx.stroke();
  ctx.setLineDash([]);
  const armY = top + (520 - 21) * k + 30 * k;
  ctx.fillStyle = 'rgba(255,120,60,.85)'; ctx.fillRect(pose.x - w / 2, armY, 120 * k * 3, 46 * k * 3);
  ctx.fillStyle = 'rgba(80,190,255,.85)'; ctx.fillRect(pose.x + w / 2 - 120 * k * 3, armY, 120 * k * 3, 46 * k * 3);
  ctx.font = 'bold ' + Math.max(12, Math.round(18 * pose.height / 440)) + 'px sans-serif';
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffe9b0';
  ctx.fillText(label, pose.x, top + pose.height * 0.42);
  ctx.font = Math.max(10, Math.round(14 * pose.height / 440)) + 'px sans-serif';
  ctx.fillText('火砲（角色右手・畫面左）', pose.x - w * 0.28, armY - 8);
  ctx.fillText('高壓水柱槍（角色左手・畫面右）', pose.x + w * 0.28, armY - 8);
  ctx.restore();
}
function drawLayered(pose) {
  // A24: five parts on one 1792×1536 canvas, drawn at the same origin (formal delivered relative positions).
  const k = pose.height / (A24_CANVAS.sole - 21);
  const w = A24_CANVAS.w * k, h = A24_CANVAS.h * k;
  const x = pose.x - A24_CANVAS.centerX * k, y = pose.sole - A24_CANVAS.sole * k;
  const bob = boss.state === 'idle' ? Math.sin((frameCount || 0) / 40) * 3 : 0;
  for (const part of A24_ORDER) {
    if (!ready(part)) continue;
    ctx.save();
    // Telegraph placeholders: highlight the weapon only (no rotation — shoulder/elbow pivots await the A24 V3 anchor sheet).
    if ((boss.state === 'telegraphFire' && part === 'forearmRightFire') || (boss.state === 'telegraphWater' && part === 'forearmLeftWater')) {
      ctx.shadowColor = part === 'forearmRightFire' ? '#ff7a2e' : '#57c8ff';
      ctx.shadowBlur = 18 + 10 * Math.sin(boss.t / 4);
    }
    ctx.drawImage(images[part], x, y + bob, w, h);
    ctx.restore();
  }
}
function drawSingle(pose) {
  const k = pose.height / (A23_CANVAS.sole - 21);
  ctx.drawImage(images.idle, pose.x - A23_CANVAS.centerX * k, pose.sole - A23_CANVAS.sole * k, A23_CANVAS.w * k, A23_CANVAS.h * k);
}
let trace = null;
function drawBoss() {
  const pose = bossPose();
  if (!pose.visible) return;
  trace?.push('boss');
  ctx.save();
  if (boss.state === 'stagger') ctx.translate(Math.sin(boss.t * 1.7) * 4, 0);
  if (boss.state === 'defeated') ctx.globalAlpha = 0.5;
  // Normal size before growing (A23), layered giant from the growth midpoint on (A24).
  const giantArt = pose.growth >= 0.5;
  if (!useReference) drawGiantFrame(pose, giantArt ? 'A24 V3 未入庫' : 'A23 V2 未入庫');
  else if (giantArt) drawLayered(pose);
  else if (ready('idle')) drawSingle(pose);
  ctx.restore();
  // Atmospheric veil: pushes the giant Boss back so the foreground (player, platforms) reads clearly.
  if (pose.growth > 0) {
    ctx.fillStyle = 'rgba(28,18,40,' + (0.28 * pose.growth).toFixed(3) + ')';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }
}
function drawFloor() {
  const center = images.groundCenter, left = images.groundLeft, right = images.groundRight;
  const s = 110 / 422;                         // same scale as the 3-5 temple floor (effective stone y=44–465)
  const y = ARENA.floor - 44 * s;
  if (!ready('groundCenter')) {
    ctx.fillStyle = '#8a6a44'; ctx.fillRect(0, ARENA.floor, CANVAS_W, CANVAS_H - ARENA.floor);
    return;
  }
  const tw = center.naturalWidth * s, th = center.naturalHeight * s;
  for (let x = 0; x < CANVAS_W; x += tw - 1) ctx.drawImage(center, x, y, tw, th);
  if (ready('groundLeft')) ctx.drawImage(left, -22 * s, y, left.naturalWidth * s, left.naturalHeight * s);
  if (ready('groundRight')) ctx.drawImage(right, CANVAS_W - 596 * s, y, right.naturalWidth * s, right.naturalHeight * s);
  ctx.fillStyle = '#2a1a14'; ctx.fillRect(0, y + 466 * s, CANVAS_W, CANVAS_H);
}
function drawPlatform(p, cx) {
  const im = images.platform;
  trace?.push('platform:' + p.b36Id);
  if (!ready('platform')) return false;
  ctx.drawImage(im, p.x - cx, p.y, p.w, p.w * im.naturalHeight / im.naturalWidth);
  return true;
}
let debugLayers = query.get('bossdebug') === '1';
function drawDebug() {
  if (!debugLayers) return;
  const pose = bossPose();
  ctx.save();
  ctx.font = 'bold 12px monospace'; ctx.lineWidth = 2;
  ctx.strokeStyle = '#ff5bd1';
  platforms.forEach(p => { ctx.strokeRect(p.x - cameraX, p.y, p.w, p.h); });
  ctx.strokeStyle = '#4dff9a'; ctx.strokeRect(player.x - cameraX, player.y, player.w, player.h);
  ctx.fillStyle = '#ff5bd1'; ctx.fillText('前景：平台（可站立）', 8, 92);
  ctx.fillStyle = '#4dff9a'; ctx.fillText('前景：玩家', 8, 108);
  ctx.fillStyle = '#ffd36b'; ctx.fillText('背景：Boss（' + boss.state + '，高 ' + Math.round(pose.height) + 'px）', 8, 124);
  ctx.restore();
}
function drawStatus() {
  ctx.save();
  ctx.font = '12px sans-serif'; ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,240,210,.9)';
  ctx.fillText('3-6 B01 · ' + STATES[boss.state].label + (useReference ? ' · 參考圖：A23 V1／A24 V2（非指定版本）' : ' · 正式 Boss 圖未入庫'), CANVAS_W - 10, CANVAS_H - 10);
  ctx.restore();
}

// ── Wrapping (active only while the 3-6 stage is the current level) ──────────────────────────────
function wrap(name, make) {
  const orig = window[name];
  if (typeof orig !== 'function') { console.warn('[3-6] 找不到', name); return; }
  window[name] = make(orig);
}
wrap('drawChapter3ParallaxBg', o => function () {
  if (!active()) return o.apply(this, arguments);
  drawArenaBack(); drawBoss();              // background layer (Boss behind everything below)
  return true;
});
wrap('drawChapter3Ground', o => function (cx) {
  if (!active()) return o.apply(this, arguments);
  drawFloor();
  return true;
});
wrap('drawChapter3PlatformArt', o => function (p, cx) {
  if (!active() || !p.b36) return o.apply(this, arguments);
  return drawPlatform(p, cx);
});
wrap('drawFinishFlag', o => function () { if (!active()) return o.apply(this, arguments); });
wrap('checkFinish', o => function () { if (!active()) return o.apply(this, arguments); });
wrap('getChapterDisplayTitle', o => function () { return active() ? '3-6 Boss 競技場（B01）' : o.apply(this, arguments); });
wrap('drawPlayer', o => function () { if (active()) trace?.push('player'); return o.apply(this, arguments); });
wrap('update', o => function () {
  const r = o.apply(this, arguments);
  if (active() && gameState === 'playing') stepBoss();
  return r;
});
wrap('draw', o => function () {
  const r = o.apply(this, arguments);
  if (active() && ['playing', 'paused'].includes(gameState)) { drawDebug(); drawStatus(); }
  return r;
});

// ── Entry ────────────────────────────────────────────────────────────────────────────────────────
function loadAll() {
  for (const [key, file] of Object.entries(ART.temple)) loadArt(key, file);
  if (useReference) for (const [key, file] of Object.entries(ART.reference)) loadArt(key, file);
}
function startArena(qa) {
  const idx = getLevelIndexByStageId(STAGE_ID);
  // Isolated QA bag (existing developer test-bag system, guest sandbox only): the cumulative 3-1…3-5 equipment.
  c34DevBegin('3-5', '3-6-qa');
  adventureTestLoadoutActive = false;
  currentLevelIndex = idx;
  loadLevel(idx);
  initEquippedSword(); initEquippedHammer(); initEquippedUmbrella(); normalizeActiveWeaponSlot();
  restart({ keepHp: false, preserveBringDog: true });
  bringBalloonDog = levelStartBringDog = nextBringDog === true; nextBringDog = false;
  player.x = ARENA.start.x; player.y = GROUND_Y - player.h; player.vx = player.vy = 0;
  cameraX = 0;
  boss.history.length = 0;
  setState(qa === 'giant' ? 'idle' : 'dormant');
  gameState = 'playing'; lastTime = 0; fixedStepAccumulator = 0;
  window.showPauseBtn?.();
  advMarkTestEntry?.('c2-stage-3-6-b01');
  console.log('[3-6] B01 Boss 競技場', qa || '');
}
const startGate = window.startAdventureFromGate;
let entering = false;
window.startAdventureFromGate = function () {
  if (!gameStartGateActive || !assetBootReady || entering) return startGate.apply(this, arguments);
  if (isTouchPlayDevice() && isPortraitNow()) { renderStartGate(); return; }
  entering = true;
  gameStartGateActive = false;
  const gate = document.getElementById('start-gate-overlay');
  if (gate) { gate.style.display = 'none'; gate.dataset.key = ''; gate.replaceChildren(); }
  advIntroChecked = true; advBootHomePending = null; advResumePromptDeferred = null;
  startArena(query.get('b36'));
  entering = false;
};

// ── QA panel (this entry only) ──────────────────────────────────────────────────────────────────
const panel = document.createElement('div');
panel.id = 'b36-qa';
panel.style.cssText = 'position:absolute;right:6px;top:118px;z-index:60;font:12px/1.35 sans-serif;color:#fff;background:rgba(24,16,36,.82);border:1px solid #c9a35a;border-radius:8px;padding:6px 7px;max-width:180px;';
function renderPanel() {
  if (!panel.isConnected) return;
  const btn = (act, label) => '<button type="button" data-b36="' + act + '" style="margin:2px 2px 0 0;font:12px sans-serif;padding:2px 6px;border-radius:5px;border:1px solid #c9a35a;background:' + (boss.state === act ? '#7a4fb0' : '#3a2a52') + ';color:#fff">' + label + '</button>';
  panel.innerHTML = '<b>🧪 3-6 B01</b><div style="opacity:.85">' + STATES[boss.state].label + '</div>'
    + btn('dormant', '重置') + btn('intro', '登場') + btn('grow', '巨大化') + btn('idle', '巨大待機')
    + btn('telegraphFire', '火砲') + btn('telegraphWater', '水柱') + btn('stagger', '硬直') + btn('defeated', '擊敗')
    + '<br>' + btn('layers', debugLayers ? '圖層框 ON' : '圖層框 OFF');
}
panel.addEventListener('pointerdown', e => e.stopPropagation());
panel.addEventListener('click', e => {
  const b = e.target.closest('[data-b36]'); if (!b) return;
  e.stopPropagation();
  if (b.dataset.b36 === 'layers') { debugLayers = !debugLayers; renderPanel(); return; }
  if (b.dataset.b36 === 'dormant') { player.x = ARENA.start.x; player.vx = 0; }
  setState(b.dataset.b36);
});
document.getElementById('game-wrapper')?.append(panel);
renderPanel();

loadAll();
window.boss36 = Object.freeze({
  VERSION, ART, ARENA, STATES,
  set: setState,
  traceFrame: () => { trace = []; draw(); const t = trace; trace = null; return t; },
  debug: () => ({
    version: VERSION, active: active(), state: boss.state, t: boss.t, pose: bossPose(), history: boss.history.slice(),
    useReference, assets: JSON.parse(JSON.stringify(assetLog)),
    missing: Object.keys(ART.required),
    platforms: platforms.filter(p => p.b36).map(p => ({ id: p.b36Id, x: p.x, y: p.y, w: p.w })),
    stage: LEVELS[currentLevelIndex]?.stageId,
  }),
});
})();
