// Chapter 3-6 — Patch 4 scene fixes (only active in the 3-6 Boss arena).
//   P4-R04  central wind vent drawn with the formal 3-1～3-4 vent art and flow animation (no new art)
//   P4-R07  umbrella + central vent: the vent's lift (chapter3-boss36.js ARENA.vent.strength) and a 3-6-only vent glide
//   P4-R08  draw order of the foreground layers (free balloons above scene objects, event FX above balloons)
// Loaded after chapter3-boss36-core.js. Does not change 3-1～3-4, the shared umbrella / wind physics or any other stage.
(() => {
'use strict';
const B = window.B36;
if (!B || !B.combat || !B.core) return;
const P = window.B36_PARAMS;

// ── P4-R08: foreground order inside the 3-6 'frontTop' pass (lower z first) ─────────────────────────
//   (front pass: Boss attacks / warnings, shells, gun barrels, dropped items — drawn over platforms and 小V)
//   z 10 free balloons (body + string) and the helium pop · z 20 explosions · z 25 damage numbers · z 30 aim reticle
//   HUD, RPG and the QA panel are drawn after the game world, so they stay on top.
B.hooks.frontTop.sort((a, b) => (a.z || 0) - (b.z || 0));

// ── P4-R04: formal vent art ─────────────────────────────────────────────────────────────────────────
// Same files, crop, rock base, pool and flow layers as 3-1～3-4 (main.js drawC3VentArt / CHAPTER3_VENT_ART), drawn from
// the same vent box (x, w, y) — the art follows the physics, never the other way round. The 3-6 column is 490 px
// tall (3-1～3-4: 150–225 px), so the same flow art is stacked: the bottom copy is the original (with its swirl ring
// on the pool), the upper copies continue the column, each blended into the one below; all of it rises together.
const VENT = { stackOverlap: 0.30, topFade: 40, upperCropY0: 82, upperCropY1: 1240,
  // producer 2026-12-14: the column must not cover the Boss's face — quiet when unused, a bit stronger while 小V
  // stands in / rides the wind (eased ~0.3 s). Multiplies the flow layers and the pale column only (rock base unchanged).
  idleAlpha: 0.3, activeAlpha: 0.6, ease: 0.08 };
let ventMul = VENT.idleAlpha;
let ventPrepared = null;
const VS = { formal: 0, fallback: 0 };   // draw counters (QA / tests)
function prepareVentArt() {
  if (ventPrepared || typeof chapter3VentEntries !== 'function') return ventPrepared;
  const loader = window.AdventureAssetLoader;
  ventPrepared = Promise.all(chapter3VentEntries().map(async entry => {
    try {
      const pinned = path => new URL('../' + path, location.href).href;
      const { value } = await loader.load(loader.candidates(entry.path, [], pinned, GAME_VERSION), { priority: loader.Priority.SCENE }, blob => loader.imageFromBlob(blob));
      entry.apply(value);
    } catch (e) { try { entry.fail(); } catch (er) {} }
  })).catch(e => console.warn('[3-6] vent art', e));
  return ventPrepared;
}
const stackCache = {};
function flowStack(v, G) {
  // one pre-rendered canvas: original flow at the bottom + upper copies (crop without the base ring), blended
  const F = CHAPTER3_VENT_ART.flow, fs = G.fs, flow = c3VentImg('flow');
  if (!flow) return null;
  const top = v.y - v.h, bottomY = G.flow.y + G.flow.h;                 // screen y of the flow image bottom
  const key = v.id + '|' + fs.toFixed(4) + '|' + top;
  if (stackCache[key]) return stackCache[key];
  const W = Math.round(1024 * fs), H = Math.round(bottomY - (top - VENT.topFade * 0.25));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  const fullH = 1536 * fs;
  g.drawImage(flow, 0, H - fullH, W, fullH);                             // original copy, bottom aligned
  // upper copies: crop y 82..1240 (the spiral without the swirl ring), stacked with overlap, bottom edge faded in
  const segH = (VENT.upperCropY1 - VENT.upperCropY0) * fs;
  let segBottom = H - fullH + F.y0 * fs + segH * VENT.stackOverlap;      // overlap the top of the copy below
  const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = Math.ceil(segH);
  const tg = tmp.getContext('2d');
  for (let i = 0; i < 6 && segBottom > 0; i++) {
    tg.clearRect(0, 0, W, tmp.height); tg.globalCompositeOperation = 'source-over';
    tg.drawImage(flow, 0, VENT.upperCropY0, 1024, VENT.upperCropY1 - VENT.upperCropY0, 0, 0, W, segH);
    const m = tg.createLinearGradient(0, 0, 0, segH);
    m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1 - VENT.stackOverlap, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)');
    tg.globalCompositeOperation = 'destination-in'; tg.fillStyle = m; tg.fillRect(0, 0, W, tmp.height);
    g.drawImage(tmp, 0, segBottom - segH);
    segBottom -= segH * (1 - VENT.stackOverlap);
  }
  // the column ends where the lift ends: fade the art out over the last px above the vent top
  const fy = H - (bottomY - top);
  const mg = g.createLinearGradient(0, fy - VENT.topFade * 0.25, 0, fy + VENT.topFade);
  mg.addColorStop(0, 'rgba(0,0,0,0)'); mg.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = mg; g.fillRect(0, 0, W, H);
  // blue under-layer (same 'outline' tint idea as 3-1～3-4)
  const t = document.createElement('canvas'); t.width = W; t.height = H;
  const tt = t.getContext('2d'); tt.drawImage(c, 0, 0); tt.globalCompositeOperation = 'source-in';
  tt.fillStyle = 'rgb(' + F.outlineColor + ')'; tt.fillRect(0, 0, W, H);
  return (stackCache[key] = { art: c, tint: t, x: G.flow.x, y: bottomY - H, w: W, h: H });
}
function drawVent(v, cx, t) {
  const G = c3VentGeom(v), F = CHAPTER3_VENT_ART.flow;
  const base = c3VentTile('vent', G.s), st = flowStack(v, G);
  if (!base || !st) return false;
  const ox = -cx, top = v.y - v.h;
  ctx.save();
  ctx.globalAlpha = ventMul;
  // pale blue column inside the real lift width (3-1～3-4 rule), fading upward to the lift top
  if (F.tintAlpha > 0) {
    const tg = ctx.createLinearGradient(0, G.poolY, 0, top);
    tg.addColorStop(0, 'rgba(70,150,220,' + F.tintAlpha + ')'); tg.addColorStop(1, 'rgba(70,150,220,0)');
    ctx.fillStyle = tg; ctx.fillRect(Math.round(v.x + ox), Math.round(top), v.w, Math.round(G.poolY - top));
  }
  ctx.globalAlpha = F.outlineAlpha * ventMul; ctx.drawImage(st.tint, Math.round(st.x + ox) + 1, Math.round(st.y) + 1);
  ctx.globalAlpha = F.baseAlpha * ventMul; ctx.drawImage(st.art, Math.round(st.x + ox), Math.round(st.y));
  // two rising layers, sin² / cos² cross-fade (constant brightness, no seam), clipped above the pool — 3-1～3-4 rule,
  // with the rise distance scaled to the taller column so the upward flow reads clearly
  const rise = F.risePx * 2.2, p = (t % F.periodSteps) / F.periodSteps;
  ctx.beginPath(); ctx.rect(st.x + ox - 4, top - rise - 4, st.w + 8, (G.poolY - 4) - (top - rise - 4)); ctx.clip();
  [[p, Math.sin(Math.PI * p) ** 2], [(p + 0.5) % 1, Math.cos(Math.PI * p) ** 2]].forEach(([q, w]) => {
    ctx.globalAlpha = F.moveAlpha * w * ventMul;
    ctx.drawImage(st.art, Math.round(st.x + ox), Math.round(st.y - q * rise));
  });
  ctx.globalAlpha = 1;
  ctx.restore();
  // rock base + glowing pool over the root of the flow (the flow comes out of the pool)
  ctx.drawImage(base, Math.round(G.base.x + ox), Math.round(G.base.y));
  return true;
}
{
  const orig = window.drawWindVents;
  if (typeof orig === 'function') window.drawWindVents = function (cx) {
    if (!B.active()) return orig.apply(this, arguments);
    prepareVentArt();
    if (!(c3VentImg('vent') && c3VentImg('flow'))) {           // art still loading (a few seconds on a cold CDN): only the
      VS.fallback++;                                           // pale lift column — never the old arrows / grille
      ctx.save();
      for (const v of windVents) { if (!v.enabled) continue; const g = ctx.createLinearGradient(0, v.y, 0, v.y - v.h);
        g.addColorStop(0, 'rgba(70,150,220,.22)'); g.addColorStop(1, 'rgba(70,150,220,0)'); ctx.fillStyle = g; ctx.fillRect(v.x - cx, v.y - v.h, v.w, v.h); }
      ctx.restore(); return;
    }
    const t = typeof frameCount === 'number' ? frameCount : 0;
    let all = true;
    for (const v of windVents) if (v.enabled && v.dir === 'up' && !drawVent(v, cx, t)) all = false;
    if (!all) { VS.fallback++; return; }
    VS.formal++;
    if (B.query.get('bossdebug') === '1') {                               // QA only: the real lift box
      ctx.save(); ctx.setLineDash([6, 4]); ctx.strokeStyle = 'rgba(0,200,255,.8)';
      for (const v of windVents) ctx.strokeRect(v.x - cx + 0.5, v.y - v.h + 0.5, v.w - 1, v.h - 1);
      ctx.restore();
    }
  };
}
B.hooks.reset.push(() => { prepareVentArt(); ventMul = VENT.idleAlpha; });
B.hooks.step.push(() => {
  const v = windVents[0];
  const using = !!player.windInfo || (v && player.x + player.w > v.x && player.x < v.x + v.w && player.y + player.h >= v.y - v.h);
  ventMul += ((using ? VENT.activeAlpha : VENT.idleAlpha) - ventMul) * VENT.ease;
});

// ── P4-R07: 3-6-only vent glide ─────────────────────────────────────────────────────────────────────
// After the central vent has lifted 小V with the umbrella open, his fall speed is capped at ventGlide.fallMaxVy until he
// lands (or lets go of the umbrella / grabs a balloon). Everywhere else — other jumps in 3-6 and every other stage —
// the shared umbrella rule (UMBRELLA_TUNING.fallMaxVy 2.6) is untouched. Jumps and winged boots alone still cannot
// reach the ledges (the glide only slows the fall; it never adds height).
P.ventGlide = { fallMaxVy: 0.8, armWindT: 0.5 };   // 0.8 px/frame ≈ 4.75 : 1 glide → lands ≈ 40 px inside either ledge
const G = { on: false, armedAt: null, log: [] };
B.hooks.step.push(() => {
  if (!B.active()) return;
  const umb = typeof umbEquipped === 'function' && umbEquipped();
  if (!umb || B.core.S.hold || B.core.S.turret || player.onGround) { if (G.on) G.log.push({ off: frameCount, x: Math.round(player.x) }); G.on = false; }
  if (umb && !player.onGround && player.windInfo && (player.windT || 0) >= P.ventGlide.armWindT && !G.on) {
    G.on = true; G.armedAt = frameCount; G.log.push({ on: frameCount }); if (G.log.length > 20) G.log.shift();
  }
});
{
  const orig = window.c2UmbrellaFallCap;
  if (typeof orig === 'function') window.c2UmbrellaFallCap = function () {
    if (B.active() && G.on && umbEquipped() && !player.onGround && player.vy > P.ventGlide.fallMaxVy) { player.vy = P.ventGlide.fallMaxVy; return; }
    return orig.apply(this, arguments);
  };
}
B.hooks.reset.push(() => { G.on = false; G.armedAt = null; G.log.length = 0; });

// ── Layering (producer 2026-12-14): free balloons > 小V > guns he is not operating ─────────────────────
// Idle gun barrels are drawn just before 小V; the gun he operates stays in front of him (hands on the grip).
{
  const orig = window.drawPlayer;
  if (typeof orig === 'function') window.drawPlayer = function (cx) {
    if (B.active()) {
      try { for (const t of B.core.turrets()) if (!(B.core.S.turret && B.core.S.turret.p === t)) B.core.drawBarrel(t, cx); } catch (e) {}
    }
    return orig.apply(this, arguments);
  };
}


// ── Umbrella stow (producer 2026-12-14): Tab / phone switch button puts the umbrella away and takes it out ──────
// Put away, 小V is empty-handed: he still grabs balloons and operates the guns (action button 「抓」), but cannot block
// the jet and has no umbrella glide (the vent lifts him with its plain wind). Every fight attempt starts with the
// umbrella out. The awakened 蒼穹守護傘 is put away / taken out the same way. Input: chapter3-boss36-input.js.
const STOW = { on: false, log: [] };
// producer 2026-12-14: no umbrella during the entrance — 小V is empty-handed until the controls come back
// Patch 5 A02: 小V takes the umbrella out as 'ready' begins (before the name + HP bar; controls come back after)
const entrance = () => !!(B.inputLocked && B.inputLocked()) && B.boss.state !== 'ready';
const stowedNow = () => STOW.on || entrance();
function canToggle() {
  return B.active() && gameState === 'playing' && !(typeof rpgActive !== 'undefined' && rpgActive) && !(B.inputLocked && B.inputLocked())
    && !(typeof advIsBlockingGame === 'function' && advIsBlockingGame()) && player.hp > 0 && typeof equippedUmbrella !== 'undefined' && !!equippedUmbrella.id;
}
function toggleStow(src) {
  if (!canToggle()) return false;
  STOW.on = !STOW.on; player.c2Block = false;
  STOW.log.push({ on: STOW.on, src, frame: frameCount }); if (STOW.log.length > 20) STOW.log.shift();
  const name = B.combat.C.awakened ? '蒼穹守護傘' : '氣球雨傘';
  try { showHint(STOW.on ? '☂ 收起' + name + '（空手：可以抓氣球、操作火砲）' : '☂ 拿出' + name, 120); } catch (e) {}
  return true;
}
if (window.B36_INPUT) window.B36_INPUT.handler = { active: canToggle, toggle: toggleStow };
{
  const umb = window.umbEquipped;
  if (typeof umb === 'function') window.umbEquipped = function () { if (B.active() && stowedNow()) return false; return umb.apply(this, arguments); };
  const inp0 = window.inp;
  if (typeof inp0 === 'function') window.inp = function (action) { if (action === 'attack' && B.active() && stowedNow()) return false; return inp0.apply(this, arguments); };
}
B.hooks.reset.push(() => { STOW.on = false; });

// ── Phone action button label (producer 2026-12-14): 擋/抓 · next to a gun 火砲 · operating a gun / holding a balloon 放手 ──
const ACTION = { idle: '擋/抓', stowed: '抓', gun: '火砲', operating: '放手' };
function actionLabel() {
  const S = B.core.S;
  if (S.turret || S.hold) return ACTION.operating;                 // operating a gun / holding a balloon → 放手
  if (B.core.turretInReach()) return ACTION.gun;
  return stowedNow() ? ACTION.stowed : ACTION.idle;
}
{
  const orig = window.drawWeaponDogHud;        // the shared label refresh runs inside it; 3-6 sets its own label after
  if (typeof orig === 'function') window.drawWeaponDogHud = function () {
    const r = orig.apply(this, arguments);
    if (B.active()) { const b = document.getElementById('btn-attack'), l = actionLabel(); if (b && b.textContent !== l) b.textContent = l; }
    return r;
  };
}

// ── Phone 360° aim stick while operating a gun (producer 2026-12-14) ──────────────────────────────────
// Only on the gun: ◀▶ are hidden and the left control area becomes a round stick. The stick's direction is the
// barrel's direction (any of 360°); the aim point keeps its distance from the gun (≥ 220 px). Letting go keeps the
// aim. Off the gun the ◀▶ buttons are back. Desktop: arrows / mouse as before. Jump stays on 跳.
const STICK = { r: 58, knob: 26, dead: 8, minDist: 220 };
const stick = { el: null, knob: null, id: null, vec: null };
function buildStick() {
  if (stick.el) return stick.el;
  const host = document.getElementById('ctrl-left-group'); if (!host) return null;
  const el = document.createElement('div'); el.id = 'b36-aim-stick';
  el.style.cssText = 'position:absolute;left:50%;top:50%;width:' + STICK.r * 2 + 'px;height:' + STICK.r * 2 + 'px;margin:-' + (STICK.r + 26) + 'px 0 0 -' + STICK.r + 'px;' +
    'border-radius:50%;border:3px solid rgba(255,214,120,.85);background:radial-gradient(circle,rgba(255,200,90,.18),rgba(40,20,0,.35));display:none;touch-action:none;z-index:5;pointer-events:auto';
  const kn = document.createElement('div');
  kn.style.cssText = 'position:absolute;left:50%;top:50%;width:' + STICK.knob * 2 + 'px;height:' + STICK.knob * 2 + 'px;margin:-' + STICK.knob + 'px 0 0 -' + STICK.knob + 'px;' +
    'border-radius:50%;background:rgba(255,226,150,.9);box-shadow:0 0 10px rgba(255,200,90,.8);pointer-events:none';
  const lab = document.createElement('div'); lab.textContent = '瞄準';
  lab.style.cssText = 'position:absolute;left:0;right:0;top:-20px;text-align:center;font:bold 13px sans-serif;color:#ffe9a8;text-shadow:0 1px 2px #000;pointer-events:none';
  el.append(kn, lab);
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
  host.append(el); stick.el = el; stick.knob = kn;
  const move = t => {
    const r = el.getBoundingClientRect(), dx = t.clientX - (r.left + r.width / 2), dy = t.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy), m = Math.min(d, STICK.r - STICK.knob / 2);
    kn.style.transform = d > 0 ? 'translate(' + (dx / d * m) + 'px,' + (dy / d * m) + 'px)' : '';
    stick.vec = d > STICK.dead ? { x: dx / d, y: dy / d } : null;
  };
  const find = ev => [...ev.changedTouches].find(t => t.identifier === stick.id);
  el.addEventListener('touchstart', ev => { ev.preventDefault(); ev.stopPropagation(); const t = ev.changedTouches[0]; stick.id = t.identifier; move(t); }, { passive: false });
  el.addEventListener('touchmove', ev => { ev.preventDefault(); ev.stopPropagation(); const t = find(ev); if (t) move(t); }, { passive: false });
  const end = ev => { const t = find(ev); if (!t) return; stick.id = null; stick.vec = null; kn.style.transform = ''; };
  el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
  return el;
}
function applyStick() {
  const S = B.core.S, T = S.turret;
  if (!T || !stick.vec) return;
  const p = B.core.turretPivot(T.p);
  // keep the aim point on screen along that direction (the aim is clamped to the screen, which would bend it)
  const v = stick.vec, lim = Math.min(v.x > 0 ? (CANVAS_W - p.x) / v.x : v.x < 0 ? -p.x / v.x : Infinity,
    v.y > 0 ? (CANVAS_H - p.y) / v.y : v.y < 0 ? -p.y / v.y : Infinity) - 1;
  const dist = Math.min(lim, Math.max(STICK.minDist, Math.hypot(T.aim.x - p.x, T.aim.y - p.y)));
  T.aim.x = p.x + v.x * dist; T.aim.y = p.y + v.y * dist;
}
function syncStick() {
  const on = B.active() && !!B.core.S.turret;
  const el = on ? buildStick() : stick.el; if (!el) return;
  if ((el.style.display !== 'none') !== on) {
    el.style.display = on ? '' : 'none';
    ['btn-left', 'btn-right'].forEach(id => { const b = document.getElementById(id); if (b) b.style.visibility = on ? 'hidden' : ''; });
    if (!on) { stick.id = null; stick.vec = null; if (stick.knob) stick.knob.style.transform = ''; }
    else { try { mobileBtn.left = mobileBtn.right = false; } catch (e) {} }
  }
}
B.hooks.step.push(() => { syncStick(); applyStick(); });
B.hooks.overlay.push(() => syncStick());
B.hooks.reset.push(() => { stick.vec = null; syncStick(); });
B.scene = { actionLabel, ACTION, stick, STICK, syncStick, applyStick, STOW, toggleStow, stowed: stowedNow };


// ── Music (Patch 4 Batch G, brought forward 2026-12-14): no stage BGM in 3-6; the fight plays the 2-4 橘子王 Boss BGM ──
// Same file, volume, loop and pause / RPG / fail rules as main.js syncOrangeKingBgm (own <audio>, so 2-4 is untouched).
// Not during the entrance (event sounds only) — it starts when the fight starts.
const BGM = { a: null, status: 'idle', blocked: false, restart: true, plays: 0 };
function bgmInit() {
  if (BGM.a || typeof Audio === 'undefined') return BGM.a;
  const a = BGM.a = new Audio(); a.loop = true; a.preload = 'auto'; a.volume = ORANGE_KING_BGM_VOLUME; BGM.status = 'loading';
  BGM.ready=AdventureAssetLoader.media(a, getAssetSourceCandidates(ORANGE_KING_BGM_PATH, ORANGE_KING_BGM_FALLBACK_PATHS)).then(ok => { BGM.status = ok ? 'ok' : 'error'; });
  return a;
}
function bgmStop() { const a = BGM.a; if (!a) return; try { if (!a.paused) a.pause(); a.currentTime = 0; } catch (e) {} BGM.restart = true; }
function bgmFight() { return B.active() && !(B.inputLocked && B.inputLocked()) && !['dormant', 'entry'].includes(B.boss.state); }
function bgmSync() {
  if (!B.active()) { bgmStop(); return; }
  const a = bgmInit(); if (!a || BGM.status === 'error') return;
  if (gameState === 'failed' || gameState === 'clear' || gameState === 'gameover' || !bgmFight()) { bgmStop(); return; }
  if (assetGateActive || (gameState !== 'playing' && !isRpgDialogKeepingBgm())) { try { if (!a.paused) a.pause(); } catch (e) {} return; }
  if (BGM.restart) { BGM.restart = false; try { a.currentTime = 0; } catch (e) {} }
  if (a.paused && !BGM.blocked) {
    try {
      BGM.plays++;
      const pr = a.play();
      if (pr && pr.catch) pr.catch(err => { if (err && err.name === 'NotAllowedError') { BGM.blocked = true; const r = () => { BGM.blocked = false; }; window.addEventListener('pointerdown', r, { once: true }); window.addEventListener('keydown', r, { once: true }); } });
    } catch (e) {}
  }
}
{
  const c3 = window.syncChapter3Bgm;          // the chapter-3 stage BGM stays silent in the 3-6 arena
  if (typeof c3 === 'function') window.syncChapter3Bgm = function () {
    if (B.active()) { try { stopChapter3Bgm(); } catch (e) {} bgmSync(); return; }
    bgmStop();
    return c3.apply(this, arguments);
  };
}
B.hooks.reset.push(() => { bgmStop(); });
B.bgm = { BGM, prepare:async()=>{
  if(BGM.status==='error'){bgmStop();BGM.a=null}
  bgmInit();await BGM.ready;
  if(BGM.status==='error'){
    const a=BGM.a;
    await new Promise(resolve=>{
      const stop=setTimeout(()=>done(false),15000);
      function done(ok){clearTimeout(stop);a.oncanplay=a.onerror=null;BGM.status=ok?'ok':'error';resolve()}
      a.oncanplay=()=>done(true);a.onerror=()=>done(false);
      a.src=new URL('../'+ORANGE_KING_BGM_PATH,location.href).href;a.load();
    });
  }
}, sync: bgmSync, stop: bgmStop, playing: () => !!(BGM.a && !BGM.a.paused) };

B.hooks.debug.push(() => ({ scene: { ventGlide: { on: G.on, cap: P.ventGlide.fallMaxVy, log: G.log.slice() }, vent: windVents.map(v => ({ x: v.x, w: v.w, h: v.h, strength: v.strength, maxUp: v.maxUp })),
  ventArt: { alpha: +ventMul.toFixed(3), formalDraws: VS.formal, fallbackDraws: VS.fallback, vent: !!(typeof c3VentImg === 'function' && c3VentImg('vent')), flow: !!(typeof c3VentImg === 'function' && c3VentImg('flow')) },
  bgm: { playing: !!(BGM.a && !BGM.a.paused), status: BGM.status, plays: BGM.plays, src: BGM.a ? (BGM.a.currentSrc || BGM.a.src || '').split('/').pop() : null }, frontTop: B.hooks.frontTop.map(f => f.z || 0), action: (B.core ? actionLabel() : null), stowed: stowedNow(), stowLog: STOW.log.slice(), stick: { shown: !!(stick.el && stick.el.style.display !== 'none'), vec: stick.vec } } }));
})();
