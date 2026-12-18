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
const directBoss = query.get('ch3test') === '3-6';
const fullIntegration = ['3-1','3-2','3-3','3-4','3-5','start','pool'].includes(query.get('ch3test'));
if (query.get('guest') !== '1' || query.get('sandbox') !== '1' || query.get('devtools') !== '1' || !directBoss && !fullIntegration) return;
if (typeof ADV_WORKSPACE === 'undefined' || !ADV_WORKSPACE || typeof advDevMode !== 'function' || !advDevMode()) return;

const VERSION = 'ch3-6-boss-p02';
const STAGE_ID = '3-6';
const ASSET_DIR = 'rpg-dual-continent-test/chapter3-temple-assets/';

// ── Art inventory ──────────────────────────────────────────────────────────────────────────────
// B05 (PM 2026-12-13): A23 keeps its formal appearance (LOCK); A23 V2 / A24 V3 redraws are no longer required.
// The approved A23 and A24 V2 files are the formal Boss art. Items under `required` are still not in the repository;
// they are NOT regenerated or replaced (see docs/development/chapter3-boss36/ASSET-INVENTORY.md).
const ART = {
  required: {
    'A22 V1 Boss 密室背景': { status: 'approved-not-in-repo', note: '美術紀錄已核可 temple_boss_arena_bg.png，檔案未入庫；暫用 dungeon_bg.webp' },
    '紫色魔力特效': { status: 'missing', note: '沒有正式特效圖；暫用 Canvas 漸層光霧' },
  },
  // Formal Boss art (approved, in the repository since Revision 5). ?bossart=frame draws the old labelled frames (QA).
  boss: {
    idle: 'boss_trickster_idle.png',                       // A23, 1024×1536 — in-game (normal-size) Boss
    upperArmRight: 'boss_trickster_upper_arm_right.png',   // A24 V2, shared canvas 1792×1536 (screen left)
    forearmRightFire: 'boss_trickster_forearm_right_fire.png',
    body: 'boss_trickster_body.png',
    upperArmLeft: 'boss_trickster_upper_arm_left.png',     // screen right
    forearmLeftWater: 'boss_trickster_forearm_left_water.png',
  },
  // Existing approved temple terrain (3-5 assets, read only).
  // Existing approved temple art (3-5 assets, read only). Visual reference 2026-12-12 (圖1): arch, stone pillars,
  // deep-blue depth, golden floor. The closest delivered backdrop is dungeon_bg.webp (arch + pillars + blue hall);
  // no dedicated arena backdrop / turret / purple-magic art exists in the repository (see B01.md blockers).
  temple: {
    backdrop: 'dungeon_bg.webp',
    groundCenter: 'temple_ground_center_seamless_v2.png',
    groundLeft: 'temple_ground_left_end_v2_2.png',
    groundRight: 'temple_ground_right_end_v2_2.png',
    platform: 'sandstone-platform.webp',
  },
};
// A24 shared source canvas (all five parts are drawn at the same origin — the delivered relative positions).
const A24_CANVAS = { w: 1792, h: 1536, sole: 1522, centerX: 926 };   // sole / centre from the V2 body alpha bounds
const A23_CANVAS = { w: 1024, h: 1536, sole: 1522, centerX: 514 };
// Draw order: arms behind the body, weapons in front (A24 V2 layer order).
const A24_ORDER = ['upperArmRight', 'upperArmLeft', 'body', 'forearmRightFire', 'forearmLeftWater'];
const useReference = query.get('bossart') !== 'frame';   // formal art by default; 'v2ref' (old QA switch) = same

const images = {};
const assetLog = {};
function loadArt(key, file, dom) {   // dom: keep the blob URL alive (art shown as <img>, e.g. RPG portraits)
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
  loader.load(candidates, { priority: loader.Priority.SCENE }, blob => loader.imageFromBlob(blob, !!dom))
    .then(({ value, url }) => { images[key] = value; assetLog[key] = { file, status: 'ok', url, size: value.naturalWidth + '×' + value.naturalHeight }; })
    .catch(error => { assetLog[key] = { file, status: 'failed', error: error.message }; console.warn('[3-6] 素材載入失敗', file, error.message); });
}
const ready = key => { const im = images[key]; return !!(im && im.complete !== false && im.naturalWidth); };

// ── Arena (positioning test — platform layout is provisional, not final) ─────────────────────────
const ARENA = {
  length: CANVAS_W,                         // fixed single-screen camera (cameraX stays 0)
  floor: GROUND_Y,
  // D01 elements, provisional positions (final layout is a later batch):
  //   left / right cannon-turret platforms, stone platforms at different heights, central wind vent, dog safe zone
  // Patch 1: ordinary stone platforms are reachable by jumping; only the two cannon-turret ledges are not
  // (plain jumps / platform chains, winged boots included). Every stone platform top is ≥ 245 px below the ledges
  // (boots apex 221 px in 3-6 + landing tolerance). The ledges sit right beside the central wind vent, whose
  // column lifts 小V (with the umbrella) above them — the legal ways up are the vent and the red / blue balloons.
  // Patch 4 (producer, 2026-12-14): the four low stone platforms are removed; the two cannon-turret ledges move into
  // the empty left / right spaces and come down to 250 px above the floor — still out of reach of any jump
  // (plain apex 154 px, winged boots 221 px; the ≥ 245 px rule of Patch 1), reached by the wind vent / balloons.
  platforms: [
    { id: 'TL', x: 30,  y: GROUND_Y - 250, w: 140, turret: 'left' },
    { id: 'TR', x: 790, y: GROUND_Y - 250, w: 140, turret: 'right' },
  ],
  // central wind vent: the column reaches above the gun ledges (provisional strength / height, tuned by test)
  // P4-R07 (2026-12-14): strength 1 → 0.9: 小V (umbrella) hovers with his feet at y ≈ 151, ≈ 59 px above the ledges and
  // just under the HP bar (at 1.0 he hovered behind the HP bar / timer). The 3-6-only vent glide
  // (chapter3-boss36-scene.js) then carries him onto either ledge. Position / width / height / max rise speed unchanged.
  vent: { id: '3-6-center', x: CANVAS_W / 2 - 40, w: 80, h: 490, maxUp: 2.5, strength: 0.9 },
  dogSafe: { x: 0, w: 132 },                // floor under the left turret platform (behaviour TBD)
  start: { x: 60 },
  // Boss (visual reference 圖1): giant upper body behind the arena, hat near the top, weapons at mid height,
  // legs hidden behind the floor.
  boss: {
    intro: { x: 800, sole: GROUND_Y, height: 170 },        // visible body height in px
    giant: { x: CANVAS_W / 2, sole: 34 + 1501 * 0.5, height: 1501 * 0.5 },   // hat top just under the HUD row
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
  stagger:       { label: '硬直（TBD）', frames: 90, next: 'idle', tbd: true },
  defeated:      { label: '擊敗（TBD：無結算）', tbd: true },
};
const boss = { state: 'dormant', t: 0, history: [], glow: null, hurtMs: 0 };   // glow: 'fire' | 'water' (set by B02 telegraphs)
// Extension points for the B02 combat and B03 core-gameplay modules (same QA entry only).
const hooks = { state: [], boss: [], step: [], front: [], frontTop: [], back: [], overlay: [], reset: [], debug: [], panel: [], status: [], playerHit: [], bossDamaged: [], unfreeze: [] };
const run = (list, ...args) => { for (const fn of hooks[list]) { try { fn(...args); } catch (e) { console.warn('[3-6] hook ' + list, e); } } };
function setState(next) {
  if (!STATES[next]) return false;
  boss.state = next; boss.t = 0;
  boss.history.push({ state: next, frame: typeof frameCount === 'number' ? frameCount : 0 });
  if (boss.history.length > 40) boss.history.shift();
  run('state', next);
  renderPanel();
  return true;
}
function stepBoss() {
  const s = STATES[boss.state];
  boss.t++;
  if (boss.state === 'dormant' && player.x > ARENA.start.x + 120) setState('intro');
  else if (s.frames && boss.t >= s.frames && s.next) setState(s.next);
  else run('boss', boss.state, boss.t);
}
const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
// Current placement: { x, sole, height, layer, growth 0..1 }
function bossPose() {
  const { intro, giant } = ARENA.boss;
  let g = 0;
  if (boss.state === 'grow') g = ease(boss.t / STATES.grow.frames);
  else if (!['entry', 'dormant', 'intro', 'talk'].includes(boss.state)) g = 1;   // B04: entry / talk are pre-growth beats
  const pose = {
    x: intro.x + (giant.x - intro.x) * g,
    sole: intro.sole + (giant.sole - intro.sole) * g,
    height: intro.height + (giant.height - intro.height) * g,
    growth: g,
    visible: boss.state !== 'dormant' && boss.state !== 'entry',
    layer: 'background',
  };
  // Patch 4 Batch D (chapter3-boss36-entrance.js): the formal entrance states decide visibility / growth / fade-in
  const o = typeof B36.poseOverride === 'function' ? B36.poseOverride(boss.state, boss.t) : null;
  return o ? Object.assign(pose, o) : pose;
}

// ── Stage definition (pushed only for this QA entry) ─────────────────────────────────────────────
const STAGE = {
  chapterId: 3, stageId: STAGE_ID, devPrototype: true, noTimeLimit: true, boss36: true,
  displayName: '3-6 詐術師 Boss 競技場（B01 定位測試）', name: '3-6 Boss 競技場', shortName: 'Boss 競技場',
  length: ARENA.length, emoji: '🎩',
  hints: [],
  buildPlatforms: () => ARENA.platforms.map(p => ({ x: p.x, y: p.y, w: p.w, h: 22, b36: true, b36Id: p.id, b36Turret: p.turret || null })),
  buildWindVents: () => [makeWindVent({ id: ARENA.vent.id, x: ARENA.vent.x, w: ARENA.vent.w, h: ARENA.vent.h, y: GROUND_Y, maxUp: ARENA.vent.maxUp, strength: ARENA.vent.strength })],
  spikePits: [], cameraZones: [],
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
  ctx.fillStyle = '#0f1a3a'; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  if (ready('backdrop')) {
    cover(images.backdrop);
    // Rendering grade only (file untouched): pull the warm hall toward the reference's deep blue until a formal
    // arena backdrop is delivered.
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = 'rgb(70,105,190)'; ctx.fillRect(0, 0, CANVAS_W, GROUND_Y);
    ctx.restore();
  }
}
function drawAura(pose) {
  // Temporary canvas glow for the purple magic in the visual reference (no formal FX art delivered).
  if (pose.growth <= 0) return;
  const t = (frameCount || 0) / 60, top = pose.sole - pose.height;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 7; i++) {
    const a = t * 0.6 + i * 0.9;
    const x = pose.x + Math.cos(a) * 230 * pose.growth;
    const y = top + 260 + Math.sin(a * 1.3) * 90;
    const r = 120 + 40 * Math.sin(a * 2);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(170,80,255,' + (0.20 * pose.growth).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(120,40,220,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.restore();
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
  const bob = 0;   // B05: natural static idle — no breathing / looping motion (existing character animation rule)
  for (const part of A24_ORDER) {
    if (!ready(part)) continue;
    ctx.save();
    // Telegraph placeholders: highlight the weapon only (no rotation — shoulder/elbow pivots await the A24 V3 anchor sheet).
    if ((boss.glow === 'fire' && part === 'forearmRightFire') || (boss.glow === 'water' && part === 'forearmLeftWater')) {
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

// ── P0-02 formal Boss rig (producer-approved sheet, 2026-12-13) ────────────────────────────────────
// Replaces the old merchant-look A24 background Boss (A24 stays only as the fallback while the parts load, and the
// small pre-growth A23 is unchanged). Geometry / layering: chapter3-boss36-rig.js; anchors: boss36/P0-02-V1/rig.json.
// The rig never changes attack timing or damage: combat asks it where the real muzzle is and which way the barrel
// points, so telegraphs, charge glow and attack origins sit on the drawn weapon.
const RIGLIB = window.B36Rig;
// Patch 4 A01 (producer, 2026-12-14): bigger and lower — the hat top sits under the HP bar (y 100, 方案三), the
// hands / weapons always stay in the frame (rig bounds below); the coat continues behind the floor.
const RIG_PLACE = { scale: 0.9, hatTopY: 100 };
const rig = { st: { fire: {}, water: {} }, sol: null, hurtFrames: 0, snapNext: {}, anchors: query.get('b36anchors') === '1', goal: null };
const rigParts = RIGLIB ? Object.keys(RIGLIB.RIG.parts).filter(k => !RIGLIB.RIG.unused.includes(k)) : [];
if (useReference) for (const k of rigParts) loadArt('rig_' + k, RIGLIB.RIG.dir + RIGLIB.RIG.parts[k].file);   // not in ?bossart=frame
const rigImages = {};
function rigReady() {
  if (!RIGLIB || !useReference) return false;
  for (const k of rigParts) { if (!ready('rig_' + k)) return false; rigImages[k] = images['rig_' + k]; }
  return true;
}
function rigTf(pose = bossPose()) {
  const G = ARENA.boss.giant, r = pose.height / G.height, k = RIG_PLACE.scale * r;
  const B0 = RIGLIB.RIG.parts.body, headTop = B0.neck[1] - RIGLIB.RIG.parts.headIdle.neck[1];   // rig y of the hat top
  const giantBottom = RIG_PLACE.hatTopY + (B0.h - headTop) * RIG_PLACE.scale;                  // coat hem at the giant pose
  const bottom = pose.sole - (G.sole - giantBottom) * r;
  return { x: pose.x - B0.neck[0] * k, y: bottom - B0.h * k, k };
}
function rigHead() {
  const s = boss.state;
  if (s === 'stagger') return 'stagger';
  if (s === 'defeated' || rig.hurtFrames > 0) return 'hurt';
  if (['fireAim', 'fireCharge', 'fireShoot', 'waterAim', 'waterLock', 'waterJet'].includes(s)) return 'attack';
  return 'idle';
}
function rigStep() {
  if (!RIGLIB) return;
  if (window.B36 && B36.combat && B36.combat.frozen && B36.combat.frozen() && rig.sol) return;   // Patch 4 C: Boss frozen
  if (rig.hurtFrames > 0) rig.hurtFrames--;
  const tf = rigTf(), sol = { arms: {}, head: null };
  // hands / weapons stay on screen and above the floor line (rig px)
  RIGLIB.setBounds({ x0: (10 - tf.x) / tf.k, x1: (CANVAS_W - 10 - tf.x) / tf.k, y0: (10 - tf.y) / tf.k, y1: (GROUND_Y - 14 - tf.y) / tf.k });
  for (const kind of ['fire', 'water']) {
    let g = rig.goal ? rig.goal(kind) : null;                                         // set by the combat module
    if (g && g.point) g = { point: [(g.point[0] - tf.x) / tf.k, (g.point[1] - tf.y) / tf.k] };
    if (rig.snapNext[kind]) { rig.snapNext[kind] = false; if (g && g.point) g.snap = true; }
    sol.arms[kind] = RIGLIB.stepArm(rig.st[kind], kind, g);
  }
  sol.head = RIGLIB.solve({ head: rigHead() }).head;
  rig.sol = sol;
}
function rigSolution() { if (!rig.sol) rigStep(); else rig.sol.head = RIGLIB.solve({ head: rigHead() }).head; return rig.sol; }
function drawRig(pose) {
  const sol = rigSolution(), tf = rigTf(pose);
  const glowKind = boss.glow === 'fire' || boss.glow === 'water' ? boss.glow : null;
  const glow = glowKind ? { part: sol.arms[glowKind].weapon.part, color: glowKind === 'fire' ? '#ff7a2e' : '#57c8ff', blur: (18 + 10 * Math.sin(boss.t / 4)) } : null;
  RIGLIB.draw(ctx, rigImages, sol, tf, { glow });
  trace?.push('boss-rig');
}
// P4-R03: 小V's umbrella animation set (idle / run ×5 / jump / fall / hurt / block). The 3-6 test entry starts after
// the shared asset boot, when the normal c2umbrella group would only be applied at the next level change — so,
// exactly like the 3-5 direct entry (chapter3-temple.js prepareTempleUmbrella), load and apply the same entries now.
// The existing c2UmbArtKey / drawUmbrellaHero rules then pick the pose from the real state; nothing new is drawn.
let umbPrepared = null;
function prepareUmbrellaHero() {
  if (umbPrepared || typeof c2UmbArtEntries !== 'function') return umbPrepared;
  const loader = window.AdventureAssetLoader;
  umbPrepared = Promise.all(c2UmbArtEntries().map(async entry => {
    const key = entry.label.slice('umbrella:'.length);
    if (c2UmbArtReady(key)) return;
    try {
      const pinned = path => new URL('../' + path, location.href).href;
      const { value } = await loader.load(loader.candidates(entry.path, [], pinned, GAME_VERSION), { priority: loader.Priority.SCENE }, blob => loader.imageFromBlob(blob));
      entry.apply(value);
    } catch (e) {
      const record = getAssetRecord(entry);
      if (record.status === 'failed') resetFailedAsset(record);
      await loadImageRecord(record); applyAssetRecord(record);
    }
  })).catch(e => console.warn('[3-6] umbrella hero art', e));
  return umbPrepared;
}
hooks.reset.push(() => { rig.st = { fire: {}, water: {} }; rig.sol = null; rig.hurtFrames = 0; });
hooks.state.push(next => { if (next === 'dormant') { rig.st = { fire: {}, water: {} }; rig.sol = null; } });
const rigScreen = (p, tf = rigTf()) => ({ x: tf.x + p[0] * tf.k, y: tf.y + p[1] * tf.k });
let trace = null;
function drawBoss() {
  const pose = bossPose();
  if (!pose.visible) { run('back', pose); return; }
  trace?.push('boss');
  ctx.save();
  if (boss.state === 'stagger') ctx.translate(Math.sin(boss.t * 0.45) * 9, 0);
  if (boss.state === 'defeated' && !window.B36?.finale?.running) ctx.globalAlpha = 0.5;
  if (pose.alpha != null) ctx.globalAlpha *= pose.alpha;   // entrance: the background Boss fades in
  // Patch 5 A02: the background giant grows out of the gathered magic — the locked rig itself, scaled about its sole
  // (below the floor line, so it rises from behind the floor). Locked size / position at scale 1.
  if (pose.scale != null && pose.scale !== 1) { ctx.translate(pose.x, pose.sole); ctx.scale(pose.scale, pose.scale); ctx.translate(-pose.x, -pose.sole); }
  drawAura(pose);
  // Normal size before growing (A23), layered giant from the growth midpoint on (A24).
  const giantArt = pose.growth >= 0.5;
  if (!useReference) drawGiantFrame(pose, giantArt ? 'QA 框：A24 位置' : 'QA 框：A23 位置');
  else if (giantArt) { if (rigReady()) drawRig(pose); else drawLayered(pose); }
  else if (ready('idle')) drawSingle(pose);
  // B05: hurt flash, same rule as the 2-4 橘子王 (260 ms, white 'lighter' pass at 0.55 on alternate 60 ms steps)
  if (useReference && boss.hurtMs > 0 && Math.floor(boss.hurtMs / 60) % 2 === 0) {
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55;
    if (giantArt) { if (rigReady()) drawRig(pose); else drawLayered(pose); } else if (ready('idle')) drawSingle(pose);
    trace?.push('boss-flash');
  }
  ctx.restore();
  run('back', pose);                              // entrance: the growing / TRANS-06 giant (behind the floor, under the veil)
  // Atmospheric veil: pushes the giant Boss back so the foreground (player, platforms) reads clearly.
  const veil = pose.veil != null ? pose.veil : pose.growth;
  if (veil > 0) {
    ctx.fillStyle = 'rgba(20,14,48,' + (0.16 * veil).toFixed(3) + ')';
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
  if (p.b36Turret) drawTurretFrame(p, cx);
  return true;
}
function drawTurretFrame(p, cx) {
  // P0-01 V1 formal cannon base (drawn by core). The old labelled "素材未入庫" frame is removed; if the art fails to
  // load the ledge simply shows no base (the barrel still has a plain fallback line).
  if (window.B36 && B36.drawTurretBase) B36.drawTurretBase(p, cx);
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
  ctx.strokeStyle = '#7fe6ff'; ctx.strokeRect(ARENA.vent.x, GROUND_Y - ARENA.vent.h, ARENA.vent.w, ARENA.vent.h);
  ctx.fillStyle = '#7fe6ff'; ctx.fillText('中央風口', ARENA.vent.x + 4, GROUND_Y - ARENA.vent.h - 4);
  ctx.fillStyle = 'rgba(120,255,160,.25)'; ctx.fillRect(ARENA.dogSafe.x, GROUND_Y - 60, ARENA.dogSafe.w, 60);
  ctx.fillStyle = '#9dffb8'; ctx.fillText('小狗安全區', ARENA.dogSafe.x + 6, GROUND_Y - 64);
  ctx.fillStyle = '#ff5bd1'; ctx.fillText('前景：平台（可站立）', 8, 92);
  ctx.fillStyle = '#4dff9a'; ctx.fillText('前景：玩家', 8, 108);
  ctx.fillStyle = '#ffd36b'; ctx.fillText('背景：Boss（' + boss.state + '，高 ' + Math.round(pose.height) + 'px）', 8, 124);
  ctx.restore();
}
function drawStatus() {
  ctx.save();
  ctx.font = '12px sans-serif'; ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,240,210,.9)';
  const extra = []; run('status', extra);
  ctx.fillText(extra.join(' · ') + (extra.length ? ' · ' : '') + '3-6 · ' + STATES[boss.state].label + (useReference ? '' : ' · QA 判定框模式'), CANVAS_W - 10, CANVAS_H - 10);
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
  if (active() && gameState === 'playing') { prepareUmbrellaHero(); stepBoss(); run('step'); rigStep(); }
  return r;
});
wrap('drawChapter2ForegroundProps', o => function () {
  const r = o.apply(this, arguments);
  if (active()) { run('front', cameraX); run('frontTop', cameraX); }   // foreground: scene objects, then (P4-R08) free balloons + event FX; HUD above
  return r;
});
wrap('draw', o => function () {
  const r = o.apply(this, arguments);
  if (active() && ['playing', 'paused'].includes(gameState)) {
    if (rig.anchors && rigReady() && bossPose().growth >= 0.5) RIGLIB.drawAnchors(ctx, rigSolution(), rigTf());   // QA only
    run('overlay'); drawDebug(); drawStatus();
  }
  return r;
});

// ── Entry ────────────────────────────────────────────────────────────────────────────────────────
function loadAll() {
  for (const [key, file] of Object.entries(ART.temple)) loadArt(key, file);
  if (useReference) for (const [key, file] of Object.entries(ART.boss)) loadArt(key, file);
}
function startArena(qa, continuous = false, prepared = false) {
  if(continuous && !prepared && B36.prepareArena){
    if(document.getElementById('c36-prepare'))return;
    const overlay=document.createElement('div');
    overlay.id='c36-prepare';overlay.className='hv-ui-overlay';overlay.style.cssText='display:flex;z-index:15000';
    const box=document.createElement('div');box.className='hv-ui-card';overlay.append(box);document.body.append(overlay);
    const proceed=()=>{overlay.remove();startArena(qa,true,true)};
    const prepare=async()=>{
      box.textContent='正在準備神殿深處的畫面和音效…';
      const missing=await B36.prepareArena().catch(()=>['audio']);
      if(!missing.length){proceed();return}
      box.textContent='尚有 '+missing.length+' 項素材未載入';
      for(const [name,action] of [['重新載入',prepare],['略過缺少的素材',()=>{B36.allowMissing=true;proceed()}]]){
        const btn=document.createElement('button');btn.type='button';btn.className='hv-ui-btn';btn.textContent=name;btn.onclick=action;box.append(btn)
      }
    };
    prepare();return;
  }
  const idx = getLevelIndexByStageId(STAGE_ID);
  // Isolated QA bag (existing developer test-bag system, guest sandbox only): the cumulative 3-1…3-5 equipment.
  if (!continuous) c34DevBegin('3-5', '3-6-qa');
  if (continuous) { h2MapClose(); h2ClosePanel(); h2HideSummary(); closeHomeScreen(); hideResultButtons(); document.getElementById('result-overlay').style.display = 'none'; advClearHeldInput(); }
  adventureTestLoadoutActive = false;
  currentLevelIndex = idx;
  loadLevel(idx);
  initEquippedSword(); initEquippedHammer(); initEquippedUmbrella(); normalizeActiveWeaponSlot();
  restart({ keepHp: false, preserveBringDog: true });
  bringBalloonDog = levelStartBringDog = nextBringDog === true; nextBringDog = false;
  player.x = ARENA.start.x; player.y = GROUND_Y - player.h; player.vx = player.vy = 0;
  cameraX = 0;
  boss.history.length = 0;
  run('reset', qa);
  setState(qa === 'giant' ? 'idle' : 'dormant');
  gameState = 'playing'; lastTime = 0; fixedStepAccumulator = 0;
  window.showPauseBtn?.();
  advMarkTestEntry?.('c2-stage-3-6-b01');
  console.log('[3-6] B01 Boss 競技場', qa || '');
}
const startGate = window.startAdventureFromGate;
let entering = false;
window.startAdventureFromGate = function () {
  if (!directBoss || !gameStartGateActive || !assetBootReady || entering) return startGate.apply(this, arguments);
  if (isTouchPlayDevice() && isPortraitNow()) { renderStartGate(); return; }
  entering = true;
  gameStartGateActive = false;
  const gate = document.getElementById('start-gate-overlay');
  if (gate) { gate.style.display = 'none'; gate.dataset.key = ''; gate.replaceChildren(); }
  advIntroChecked = true; advBootHomePending = null; advResumePromptDeferred = null;
  startArena(query.get('b36') === 'ending' ? 'giant' : query.get('b36'));
  entering = false;
};

// ── QA panel (this entry only) ──────────────────────────────────────────────────────────────────
const panel = document.createElement('div');
panel.id = 'b36-qa';
panel.style.cssText = 'position:absolute;right:6px;top:168px;max-height:calc(100% - 176px);overflow-y:auto;z-index:200;font:12px/1.35 sans-serif;color:#fff;background:rgba(24,16,36,.82);border:1px solid #c9a35a;border-radius:8px;padding:6px 7px;max-width:180px;';
let panelCollapsed = (() => { try { return isTouchPlayDevice(); } catch (e) { return false; } })();   // phones: folded so it never covers the controls
function renderPanel() {
  if (!panel.isConnected) return;
  const btn = (act, label) => '<button type="button" data-b36="' + act + '" style="margin:2px 2px 0 0;font:12px sans-serif;padding:2px 6px;border-radius:5px;border:1px solid #c9a35a;background:' + (boss.state === act ? '#7a4fb0' : '#3a2a52') + ';color:#fff">' + label + '</button>';
  const head = '<button type="button" data-b36="collapse" style="font:bold 12px sans-serif;background:none;border:0;color:#fff;padding:0">🧪 3-6 QA ' + (panelCollapsed ? '▸' : '▾') + '</button>';
  if (panelCollapsed) { panel.innerHTML = head; return; }
  panel.innerHTML = head + '<div style="opacity:.85">' + STATES[boss.state].label + '</div>'
    + btn('dormant', '重置') + btn('intro', '登場') + btn('grow', '巨大化') + btn('idle', '巨大待機')
    + btn('stagger', '硬直') + btn('defeated', '擊敗')
    + '<br>' + btn('layers', debugLayers ? '圖層框 ON' : '圖層框 OFF') + btn('rigAnchors', rig.anchors ? '骨架錨點 ON' : '骨架錨點 OFF')
    + hooks.panel.map(fn => { try { return fn(btn); } catch (e) { return ''; } }).join('');
}
panel.addEventListener('pointerdown', e => e.stopPropagation());
panel.addEventListener('click', e => {
  const b = e.target.closest('[data-b36]'); if (!b) return;
  e.stopPropagation();
  if (b.dataset.b36 === 'collapse') { panelCollapsed = !panelCollapsed; renderPanel(); return; }
  if (b.dataset.b36 === 'layers') { debugLayers = !debugLayers; renderPanel(); return; }
  if (b.dataset.b36 === 'rigAnchors') { rig.anchors = !rig.anchors; renderPanel(); return; }
  if (B36.actions[b.dataset.b36]) { B36.actions[b.dataset.b36](); renderPanel(); return; }
  if (b.dataset.b36 === 'dormant') { player.x = ARENA.start.x; player.vx = 0; }
  setState(b.dataset.b36);
});
if (directBoss) document.getElementById('game-wrapper')?.append(panel);
if (fullIntegration) {
  const ready = () => !active() && gameState === 'clear' && homeEntryMode !== 'failed' && c2MapAnchorId() === '3-5' && c2Flow().stage35?.claimed && !c2Flow().temple?.retryAtHome && !c2Flow().temple?.recovery;
  const check = window.h2DepartCheck;
  window.h2DepartCheck = function () { return ready() ? {kind:'go',sub:'前往 3-6 神殿深處（Boss 測試）'} : check.apply(this, arguments); };
  const go = window.h2Go;
  let departing = false;
  function depart() { if (departing || H2.flying) return; departing = true; h2ClosePanel(); h2HideSummary(); const fly = h2MapDepartFlight('3-6'); const enter = () => { try { startArena(null, true); } finally { departing = false; } }; if (fly) fly.then(enter); else enter(); }
  window.h2Go = function () { if (ready()) return depart(); return go.apply(this, arguments); };
  const legacy = window.homeGoNextLevel;
  window.homeGoNextLevel = function () { if (ready()) return depart(); return legacy.apply(this, arguments); };
  const render = window.h2RenderCenter;
  window.h2RenderCenter = function () { const result = render.apply(this, arguments); if (ready()) { const line = document.getElementById('h2-nextline'); if (line) line.textContent = 'ⓘ 下一關：3-6 神殿深處'; } return result; };
  const map = window.h2MapState;
  window.h2MapState = function () { const st = map.apply(this, arguments); if (st.c.id === 'continent2' && st.cleared.has('3-5')) st.next = st.ids.indexOf('3-6'); return st; };
}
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
    platforms: platforms.filter(p => p.b36).map(p => ({ id: p.b36Id, x: p.x, y: p.y, w: p.w, turret: p.b36Turret })),
    vents: windVents.map(v => ({ id: v.id, x: v.x, w: v.w, h: v.h })), dogSafe: ARENA.dogSafe, camera: cameraX,
    stage: LEVELS[currentLevelIndex]?.stageId,
    rig: rig.sol && rigReady() ? {
      head: rigHead(), anchorsShown: rig.anchors,
      arms: Object.fromEntries(['fire', 'water'].map(k => { const a = rig.sol.arms[k]; return [k, { pose: a.pose, aim: a.aim, weapon: a.weapon.part,
        shoulder: rigScreen(a.shoulder), elbow: rigScreen(a.elbow), wrist: rigScreen(a.wrist), muzzle: rigScreen(a.muzzle), lengths: a.lengths, switches: rig.st[k].switches || 0 }]; })),
    } : null,
    ...Object.assign({}, ...hooks.debug.map(fn => fn())),
  }),
});
// Internal namespace for the B02 / B03 modules (loaded after this file, same QA entry only).
const B36 = window.B36 = {
  VERSION, ARENA, ART, STATES, boss, hooks, actions: {}, setState, bossPose, active, images, ready, loadArt, query, assetLog,
  A24_CANVAS, renderPanel, run,
  prepareUmbrellaHero, drawFloor, drawArenaBack, drawBoss, startArena,
  rig: {
    lib: RIGLIB, state: rig, place: RIG_PLACE, ready: rigReady, tf: rigTf, step: rigStep, solution: rigSolution, screen: rigScreen, head: rigHead,
    setGoal: fn => { rig.goal = fn; },
    muzzle: kind => rigScreen(rigSolution().arms[kind].muzzle),
    aim: kind => rigSolution().arms[kind].aim,
    inFrame: kind => RIGLIB.inFrame(rigSolution().arms[kind]),
    // lock safety: if the weapon is still mid-swing outside the frame, settle it on its hold for the aim point now
    settle: (kind, point) => { if (RIGLIB.inFrame(rigSolution().arms[kind])) return false; rig.snapNext[kind] = true; const keep = rig.goal; rig.goal = k => k === kind ? { point } : keep(k); rigStep(); rig.goal = keep; return true; },
    hurt: frames => { rig.hurtFrames = Math.max(rig.hurtFrames, frames); },
    toggleAnchors: () => { rig.anchors = !rig.anchors; },
  },
  // A24 shared-canvas point → screen point at the current Boss pose (formal canvas coordinates)
  canvasToScreen(cx, cy, pose = bossPose()) {
    const k = pose.height / (A24_CANVAS.sole - 21);
    return { x: pose.x + (cx - A24_CANVAS.centerX) * k, y: pose.sole + (cy - A24_CANVAS.sole) * k, k };
  },
};
})();
